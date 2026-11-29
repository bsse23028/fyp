// TRICKY WORDS SCREEN (Child Mode) - practise the words the speech check saved, a few at a time.
// Opened from the "Tricky words" card on Pick a topic (ReadingTopics).
//
// What happens:
//   1. Today's words are picked by spaced revision (../trickyRevision.js): words not practised yet,
//      words read wrong last time and words that are due again. At most TRICKY.SESSION_WORDS.
//   2. One word at a time, big. The speaker says it (slowly, the English teaching voice).
//   3. The child taps the microphone and says it. Soft green = "You got it!", soft blue = "Let's hear it
//      again" (the voice says it once more). Try again or Next word; nothing is ever red.
//   4. The FIRST try of each word decides when it comes back (right: later, wrong: tomorrow).
//   5. At the end: "Great practice!" with how many were right on the first try.
//
// No speech check (Preview, no server, speech service off): the child says the word and taps
// "I said it"; that counts as practised. In Preview the sample words are used and nothing is saved.
// The words are English, so the check also runs when the app is in Urdu.
//
// Numbers are in ../readingConfig.js (TRICKY, SPEECH_CHECK).
// Props: { navigation }

import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import * as Speech from 'expo-speech';
import Text from '../../../shared/components/AppText';
import Screen from '../../../shared/components/Screen';
import Button from '../../../shared/components/Button';
import Mascot from '../../../shared/components/Mascot';
import ChildHeader from '../../../shared/components/ChildHeader';
import ChildInstruction from '../../../shared/components/ChildInstruction';
import SpeakButton from '../../../shared/components/SpeakButton';
import ReadingWord from '../components/ReadingWord';
import MicButton from '../components/MicButton';
import { TRICKY } from '../readingConfig';
import { translate } from '../../../shared/i18n/translate';
import { useChild } from '../../../app/store/useChild';
import { selectPreviewActive } from '../../../app/store/previewSlice';
import { fetchStruggleWords } from '../store/englishSlice';
import { canCheckSpeech } from '../speechCheck';
import { useSpeechRecorder } from '../useSpeechRecorder';
import { afterPractice, loadPlan, pickWords, savePlan } from '../trickyRevision';
import { speak, speakUi } from '../../../shared/utils/speech';
import sampleWords from '../data/sampleStruggleWords.json';
import { BUTTON, COLORS, FONTS, PALETTE } from '../../../shared/theme/theme';

export default function TrickyWordsScreen({ navigation }) {
  const dispatch = useDispatch();
  const { activeChild } = useChild();
  const childId = activeChild ? activeChild.id : null;
  const preview = useSelector(selectPreviewActive);
  const serverWords = useSelector((state) => (childId ? state.english.struggleWords[childId] : null));
  const status = useSelector((state) => (childId ? state.english.struggleStatus[childId] : null));

  const [words, setWords] = useState(null); // today's words (picked once when the screen opens)
  const [at, setAt] = useState(0); // which word
  const [result, setResult] = useState(null); // null | 'correct' | 'practise' (the last check of this word)
  const [rightFirstTime, setRightFirstTime] = useState(0);
  const [fallback, setFallback] = useState(!canCheckSpeech({ language: 'en', preview }));
  const plan = useRef(null); // the revision plan of this child (trickyRevision.js)
  const tried = useRef(false); // has the current word had its first try?
  const mic = useSpeechRecorder({ onResult: showResult, onUnavailable: () => setFallback(true) });

  // Load the child's words (the server list) and the plan (on the phone), then pick today's words once.
  useEffect(() => {
    if (!preview && childId) dispatch(fetchStruggleWords(childId));
  }, [childId, preview]);

  useEffect(() => {
    if (words) return;
    if (preview || !childId) {
      plan.current = {};
      setWords(pickWords(sampleWords, {}));
      return;
    }
    if (!serverWords) return; // still loading
    let cancelled = false;
    loadPlan(childId).then((saved) => {
      if (cancelled) return;
      plan.current = saved;
      setWords(pickWords(serverWords, saved));
    });
    return () => {
      cancelled = true;
    };
  }, [serverWords, childId, preview]);

  const word = words && words[at] ? words[at].word : null;

  // Say each new word once when it appears.
  useEffect(() => {
    if (!word) return undefined;
    const timer = setTimeout(() => speak(word), 400);
    return () => {
      clearTimeout(timer);
      Speech.stop();
    };
  }, [word]);

  // The first try of a word decides when it comes back.
  function remember(gotIt) {
    if (tried.current) return;
    tried.current = true;
    if (gotIt) setRightFirstTime((n) => n + 1);
    if (preview || !childId) return;
    plan.current = afterPractice(plan.current, word, gotIt);
    savePlan(childId, plan.current);
  }

  function showResult(labels) {
    const gotIt = labels.length > 0 && labels.every((item) => item.label === 'correct');
    remember(gotIt);
    setResult(gotIt ? 'correct' : 'practise');
    if (gotIt) speakUi('You got it!');
    else speak(word); // hear it once more
  }

  function handleMic() {
    if (mic.phase === 'recording') mic.stop();
    else if (mic.phase === 'ready') {
      setResult(null);
      mic.start([word]);
    }
  }

  function nextWord() {
    Speech.stop();
    if (!tried.current && fallback) remember(true); // "I said it" counts as practised; skipping does not
    tried.current = false;
    setResult(null);
    setAt((n) => n + 1);
  }

  const header = (
    <ChildHeader title="Tricky words" onBack={() => navigation.goBack()} speakText="Tricky words" />
  );

  // ----- loading / failed / nothing to practise / finished -----
  if (!words) {
    return (
      <Screen scroll mode="child" scene="lesson">
        {header}
        {status !== 'failed' ? (
          <ActivityIndicator color={COLORS.warmText} style={styles.spinner} />
        ) : (
          <Message title="Could not connect" copy="Let's try again in a moment." button="Retry" onPress={() => dispatch(fetchStruggleWords(childId))} />
        )}
      </Screen>
    );
  }
  if (words.length === 0) {
    return (
      <Screen scroll mode="child" scene="lesson">
        {header}
        <Message title="No tricky words today" copy="Great reading! Come back after your next reading." button="Go back" onPress={() => navigation.goBack()} />
      </Screen>
    );
  }
  if (at >= words.length) {
    return (
      <Screen scroll mode="child" scene="lesson">
        {header}
        <Message
          title="Great practice!"
          copy={
            fallback
              ? translate('You practised {n} words.', { n: words.length })
              : translate('{n} of {total} right on the first try', { n: rightFirstTime, total: words.length })
          }
          button="Finish"
          onPress={() => navigation.goBack()}
        />
      </Screen>
    );
  }

  // ----- practising one word -----
  const isLastWord = at === words.length - 1;
  return (
    <Screen scroll mode="child" scene="lesson">
      <View style={styles.body}>
        {header}
        <Text style={styles.count}>{translate('Word {n} of {total}', { n: at + 1, total: words.length })}</Text>

        <View style={styles.instruction}>
          <ChildInstruction text={fallback ? 'Listen, then say the word' : 'Listen, then tap the microphone and say the word'} />
        </View>

        <View style={styles.card}>
          <ReadingWord word={word} lit={!result} result={result || undefined} size={TRICKY.WORD_SIZE} lineHeight={TRICKY.WORD_SIZE * 1.4} />
          <SpeakButton text={word} onPress={() => speak(word)} style={styles.speaker} />
          {result === 'correct' ? <Text style={[styles.message, styles.happy]}>You got it!</Text> : null}
          {result === 'practise' ? <Text style={styles.message}>Let’s hear it again.</Text> : null}
        </View>

        {fallback ? (
          <Pressable onPress={nextWord} accessibilityRole="button" style={styles.saidIt}>
            <Text style={styles.saidItText}>I said it</Text>
          </Pressable>
        ) : (
          <View style={styles.actions}>
            <MicButton phase={mic.phase} label={result ? 'Try again' : 'Tap to say it'} onPress={handleMic} />
            {mic.phase === 'ready' ? (
              <Button
                title={isLastWord ? 'Finish' : 'Next word'}
                variant={result === 'correct' ? 'primary' : 'secondary'}
                onPress={nextWord}
                style={styles.next}
              />
            ) : null}
          </View>
        )}
      </View>
    </Screen>
  );
}

// The buddy with a title, a line and one button (no words, finished, no connection).
function Message({ title, copy, button, onPress }) {
  return (
    <View style={styles.messageBox}>
      <Mascot size={130} />
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.copy}>{copy}</Text>
      <Button title={button} onPress={onPress} style={styles.messageButton} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
  },
  spinner: {
    marginTop: 40,
  },
  count: {
    marginTop: 10,
    fontFamily: FONTS.nunitoExtraBold,
    fontSize: 16,
    color: COLORS.warmText,
    textAlign: 'center',
  },
  instruction: {
    marginTop: 10,
  },
  card: {
    flex: 1,
    marginTop: 18,
    paddingVertical: 32,
    paddingHorizontal: 24,
    borderRadius: 30,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  speaker: {
    marginTop: 22,
    width: 84,
    height: 84,
    borderRadius: 42,
  },
  message: {
    marginTop: 18,
    fontFamily: FONTS.nunitoBlack,
    fontSize: 20,
    color: COLORS.warmText,
    textAlign: 'center',
  },
  happy: {
    color: PALETTE.mintDeep,
  },
  actions: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  next: {
    flex: 1,
    height: 60,
  },
  saidIt: {
    marginTop: 18,
    minHeight: 68,
    borderRadius: 22,
    backgroundColor: BUTTON.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saidItText: {
    fontFamily: FONTS.nunitoBlack,
    fontSize: 20,
    color: BUTTON.text,
  },
  messageBox: {
    marginTop: 30,
    alignItems: 'center',
  },
  title: {
    marginTop: 16,
    fontFamily: FONTS.nunitoBlack,
    fontSize: 26,
    color: COLORS.warmText,
    textAlign: 'center',
  },
  copy: {
    marginTop: 8,
    fontFamily: FONTS.nunitoExtraBold,
    fontSize: 17,
    lineHeight: 24,
    color: COLORS.warmMuted,
    textAlign: 'center',
  },
  messageButton: {
    marginTop: 24,
    alignSelf: 'stretch',
  },
});
