// SPEECH CHECK - sends the child's recording of a sentence to the server and reads the answer.
//
//   const result = await checkRecording(uri, ['The', 'cat', 'sat.']);
//   result.words      [{ word: 'The', label: 'correct' }, ...]   label = correct | wrong | skipped
//   summarise(result.words)  -> { allRight, practise: ['sat'], nothingHeard }
//   trickyWordsToSave(summary, alreadySaved) -> ['sat']   the words to save for the parent
//
// The server is backend POST /api/reading/check, which passes the recording to the Python speech service
// (ml/speech_server). The recording is checked in memory and never saved.
//
// It throws an Error with  error.unavailable = true  when the check cannot run right now (no server,
// speech service off, no Wi-Fi). The screen then shows the "I said it" button instead.

import { api } from '../../shared/api/client';
import { SPEECH_CHECK } from './readingConfig';
import { cleanWord } from './readingData';

// Only English can be checked for now (the model does not know Urdu), and Preview mode has no login.
export function canCheckSpeech({ language, preview }) {
  return SPEECH_CHECK.ENABLED && language !== 'ur' && !preview;
}

export async function checkRecording(uri, words) {
  const form = new FormData();
  // React Native reads the file from `uri` and uploads it.
  form.append('audio', { uri, name: 'reading.m4a', type: 'audio/mp4' });
  form.append('words', JSON.stringify(words));
  form.append('language', 'en');

  try {
    const answer = await api.upload('/api/reading/check', form, SPEECH_CHECK.UPLOAD_TIMEOUT_MS);
    if (!answer || !Array.isArray(answer.words) || answer.words.length !== words.length) {
      throw new Error('The speech check gave an answer we cannot read.');
    }
    return answer;
  } catch (error) {
    // 0 = no server / no Wi-Fi, 503 = speech service off, 404 = an old backend without this route.
    // 400 / 413 = the recording itself was not usable: also nothing the child can fix, so fall back too.
    error.unavailable = error.status !== 401;
    throw error;
  }
}

// The labels -> what the screen shows.
//   allRight      every word was read
//   practise      the words to try again (wrong or skipped), without punctuation, each once
//   nothingHeard  not one word was heard (silence, or the child said something else entirely)
export function summarise(labels) {
  const missed = labels.filter((item) => item.label !== 'correct');
  const practise = [];
  missed.forEach((item) => {
    const word = cleanWord(item.word);
    const already = practise.some((seen) => seen.toLowerCase() === word.toLowerCase()); // "The" = "the"
    if (word && !already) practise.push(word);
  });
  return {
    allRight: missed.length === 0,
    practise,
    nothingHeard: labels.length > 0 && labels.every((item) => item.label !== 'correct'),
  };
}

// Which practise words go to the parent's Struggle words list (see SPEECH_CHECK in readingConfig.js).
//   - nothing when nothing was heard (silence is not a tricky word)
//   - only words with at least SAVE_MIN_LETTERS letters
//   - each word once per visit of the sentence (Try again does not count it twice): `alreadySaved`
//     holds the lower-case words saved so far
export function trickyWordsToSave(summary, alreadySaved = []) {
  if (!SPEECH_CHECK.SAVE_TRICKY_WORDS || summary.allRight || summary.nothingHeard) return [];
  return summary.practise.filter(
    (word) => word.length >= SPEECH_CHECK.SAVE_MIN_LETTERS && !alreadySaved.includes(word.toLowerCase())
  );
}
