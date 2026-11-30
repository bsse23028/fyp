// USE SPEECH RECORDER - records the child and asks the server to check the words (used by Your turn and
// Tricky words). It holds everything that is the same on both screens: the microphone permission, start,
// stop (by a tap or by itself after SPEECH_CHECK.MAX_RECORD_MS), the upload, and the clean-up when the
// screen closes.
//
//   const mic = useSpeechRecorder({
//     onResult: (labels) => ...,   // [{ word, label }]  (a tap that was too short = every word 'skipped')
//     onUnavailable: () => ...,    // the check cannot run: show the "I said it" button instead
//   });
//   mic.phase       'ready' | 'recording' | 'checking'
//   mic.pointer     while recording: the index of the word the child is reading (follows the voice,
//                   see voiceFollower.js); null otherwise
//   mic.start(['The', 'cat', 'sat.'])   the words to check
//   mic.stop()                          stop and check
//
// Numbers are in readingConfig.js (SPEECH_CHECK). The recording is never kept on the server.

import { useEffect, useRef, useState } from 'react';
import * as Speech from 'expo-speech';
import { RecordingPresets, getRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { ensureMicrophone } from '../../shared/utils/permissions';
import { POINTER, SPEECH_CHECK } from './readingConfig';
import { checkRecording } from './speechCheck';
import { createFollower } from './voiceFollower';

// The normal good-quality recording, plus the voice level (metering) for the moving glow.
const RECORDING = { ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true };

// Back to the app's normal sound settings (recording changes them on iPhones).
function playbackMode() {
  return setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch(
    () => {}
  );
}

export function useSpeechRecorder({ onResult, onUnavailable }) {
  const recorder = useAudioRecorder(RECORDING);
  const [phase, setPhase] = useState('ready');
  const [pointer, setPointer] = useState(null);
  const followTimer = useRef(null);
  const alive = useRef(true); // false once the screen has closed (answers that come late are ignored)
  const recording = useRef(false);
  const words = useRef([]);
  const startedAt = useRef(0);
  const stopTimer = useRef(null);
  // Always call the newest callbacks (the screen gives new ones on every render).
  const callbacks = useRef({ onResult, onUnavailable });
  callbacks.current = { onResult, onUnavailable };

  // Leaving the screen stops the voice and the microphone.
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(stopTimer.current);
      clearInterval(followTimer.current);
      Speech.stop();
      if (recording.current) {
        recording.current = false;
        recorder.stop().catch(() => {});
      }
      playbackMode();
    };
  }, []);

  function unavailable() {
    setPhase('ready');
    callbacks.current.onUnavailable();
  }

  async function start(wordsToCheck) {
    if (phase !== 'ready' || recording.current) return;
    Speech.stop();
    words.current = wordsToCheck;
    try {
      const permission = await getRecordingPermissionsAsync();
      if (!permission.granted && !(await ensureMicrophone())) return; // explains how to turn it on
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (error) {
      console.warn('Speech recorder: could not start', error && error.message);
      playbackMode();
      if (alive.current) unavailable();
      return;
    }
    if (!alive.current) return;
    recording.current = true;
    startedAt.current = Date.now();
    setPhase('recording');
    startFollowing(wordsToCheck);
    stopTimer.current = setTimeout(stop, SPEECH_CHECK.MAX_RECORD_MS);
  }

  // Reads the voice level every POINTER.TICK_MS and moves the glowing word with it.
  function startFollowing(wordsToFollow) {
    setPointer(0);
    if (!POINTER.FOLLOW_VOICE) return;
    const follower = createFollower(wordsToFollow);
    let shown = 0;
    followTimer.current = setInterval(() => {
      let level;
      try {
        level = recorder.getStatus().metering;
      } catch (error) {
        return; // no level this time
      }
      const index = follower.hear(level, Date.now());
      if (index !== shown && alive.current) {
        shown = index;
        setPointer(index);
      }
    }, POINTER.TICK_MS);
  }

  async function stop() {
    clearTimeout(stopTimer.current);
    if (!recording.current) return; // already stopped (the timer and a tap at the same moment)
    recording.current = false;
    clearInterval(followTimer.current);
    setPointer(null);
    const tooShort = Date.now() - startedAt.current < SPEECH_CHECK.MIN_RECORD_MS;
    setPhase('checking');
    let uri = null;
    try {
      await recorder.stop();
      uri = recorder.uri;
    } catch (error) {
      console.warn('Speech recorder: could not stop', error && error.message);
    }
    await playbackMode();
    if (!alive.current) return;
    if (!uri) {
      unavailable();
      return;
    }
    if (tooShort) {
      setPhase('ready');
      callbacks.current.onResult(words.current.map((word) => ({ word, label: 'skipped' })));
      return;
    }
    try {
      const answer = await checkRecording(uri, words.current);
      if (!alive.current) return;
      setPhase('ready');
      callbacks.current.onResult(answer.words);
    } catch (error) {
      console.warn('Speech recorder: check failed', error && error.message);
      if (!alive.current) return;
      if (error.unavailable) unavailable();
      else setPhase('ready');
    }
  }

  return { phase, pointer, start, stop };
}
