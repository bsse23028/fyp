// READING YOUR TURN SCREEN - the child reads the sentence aloud and the app checks every word.
//
// What happens:
//   1. The sentence is shown with the first word glowing (the speaker can read the whole sentence).
//   2. The child taps the big microphone and reads the sentence, then taps it again (or it stops by itself
//      after SPEECH_CHECK.MAX_RECORD_MS). While the child reads, the glow moves along with the voice
//      (../voiceFollower.js, numbers in POINTER). The recording goes to the server (../speechCheck.js).
//   3. Every word gets a colour: soft green = read, soft blue = practise it again (never red).
//        all read     -> "You read every word!" + Next sentence / Finish
//        some missed  -> "Let's practise: sat, mat" + Try again / Next sentence
//        nothing      -> "I couldn't hear you." + Try again
//   The child can always move on: Next sentence never waits for a perfect reading.
//   The words to practise are saved for the parent (Struggle words list), once per visit of a sentence.
//   Short words and "nothing heard" are not saved (see trickyWordsToSave in ../speechCheck.js).
//
// When the check cannot run (Urdu, Preview mode, no server, speech service off), the screen works like
// before: the child says it aloud and taps "I said it".
//
//   more sentences left -> next Reading Along sentence
//   last sentence       -> "Nice reading!" summary
//
// Numbers are in ../readingConfig.js (READING, SPEECH_CHECK).
// Route params: { index }
// Props: { navigation, route }

import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import * as Speech from 'expo-speech';
import Text from '../../../shared/components/AppText';
import Screen from '../../../shared/components/Screen';
import Button from '../../../shared/components/Button';
import ChildHeader from '../../../shared/components/ChildHeader';
import ChildInstruction from '../../../shared/components/ChildInstruction';
import SpeakButton from '../../../shared/components/SpeakButton';
import ReadingWord from '../components/ReadingWord';
import NothingToRead from '../components/NothingToRead';
import MicButton from '../components/MicButton';
import { READING, SPEECH_CHECK } from '../readingConfig';
import { translate } from '../../../shared/i18n/translate';
import { useLanguage } from '../../../app/context/LanguageContext';
import { selectPreviewActive } from '../../../app/store/previewSlice';
import { useChild } from '../../../app/store/useChild';
import { reportStruggleWord, selectSentences } from '../store/englishSlice';
import { cleanWord, getSentence } from '../readingData';
import { canCheckSpeech, summarise, trickyWordsToSave } from '../speechCheck';
import { useSpeechRecorder } from '../useSpeechRecorder';
import { speakUi } from '../../../shared/utils/speech';
import { BUTTON, COLORS, FONTS, PALETTE } from '../../../shared/theme/theme';

export default function ReadingYourTurnScreen({ navigation, route }) {
  const index = route.params && route.params.index ? route.params.index : 0;
  const { language } = useLanguage();
  const dispatch = useDispatch();
  const { activeChild } = useChild();
  const topicId = useSelector((state) => state.english.topicId); // 'animals' ... (saved with a tricky word)
  const preview = useSelector(selectPreviewActive);
  const sentences = useSelector(selectSentences); // the sentences of the picked topic + level
  const sentence = getSentence(sentences, index, language); // English or Urdu words (null = nothing to read)
  const focusWord = sentence ? cleanWord(sentence.words[sentence.focus]) : ''; // "soft", without the full stop
  const isLast = index >= sentences.length - 1;

  // fallback = the check cannot run: the "I said it" button (Urdu, Preview, no server ...)
  const [fallback, setFallback] = useState(!canCheckSpeech({ language, preview }));
  const [labels, setLabels] = useState(null); // [{ word, label }] after a check
  const savedWords = useRef([]); // tricky words already saved on this visit (lower case)
  const mic = useSpeechRecorder({ onResult: showResult, onUnavailable: () => setFallback(true) });

  function showResult(newLabels) {
    setLabels(newLabels);
    const summary = summarise(newLabels);
    saveTrickyWords(summary);
    if (summary.allRight && SPEECH_CHECK.CHEER_ALL_RIGHT) speakUi('You read every word!');
    else if (summary.nothingHeard) speakUi('I couldn’t hear you. Let’s try again.');
  }

  // Tells the server about the words to practise. A failure is only logged: the child never sees it.
  function saveTrickyWords(summary) {
    if (!activeChild) return;
    trickyWordsToSave(summary, savedWords.current).forEach((word) => {
      savedWords.current.push(word.toLowerCase());
      dispatch(reportStruggleWord(activeChild.id, word, topicId || undefined));
    });
  }

  function handleMic() {
    if (mic.phase === 'recording') {
      mic.stop();
    } else if (mic.phase === 'ready') {
      setLabels(null);
      mic.start(sentence.words);
    }
  }

  function handleDone() {
    Speech.stop();
    if (isLast) navigation.navigate('ReadingSummary');
    else navigation.push('ReadingAlong', { index: index + 1 });
  }

  if (!sentence) {
    return (
      <Screen scroll mode="child" scene="lesson">
        <NothingToRead onBack={() => navigation.navigate('ReadingTopics')} />
      </Screen>
    );
  }

  const summary = labels ? summarise(labels) : null;
  const nextTitle = isLast ? 'Finish' : 'Next sentence';

  // Which word glows: while recording the word the child is reading (it follows the voice), before that
  // the first word (where to start), or with "I said it" the focus word. After a check: none (colours).
  function isLit(i) {
    if (labels) return false;
    if (mic.phase === 'recording') return i === mic.pointer;
    if (mic.phase === 'checking') return false;
    return i === (fallback ? sentence.focus : 0);
  }

  // The colour of one word after a check: green / blue.
  function resultOf(i) {
    if (!labels || !labels[i]) return undefined;
    return labels[i].label === 'correct' ? 'correct' : 'practise';
  }

  return (
    <Screen scroll mode="child" scene="lesson">
      <View style={styles.body}>
        <ChildHeader title="Your turn" onBack={() => navigation.goBack()} speakText="Your turn" />

        <Text style={styles.count}>{translate('Sentence {n} of {total}', { n: index + 1, total: sentences.length })}</Text>

        <View style={styles.instruction}>
          <ChildInstruction
            text={fallback ? 'Listen, then say the glowing word' : 'Tap the microphone and read the sentence'}
          />
        </View>

        <View style={styles.card}>
          {/* the sentence: the focus word lit up, or after a check the colour of every word */}
          <View style={styles.sentence}>
            {sentence.words.map((word, i) => (
              <ReadingWord
                key={i}
                word={word}
                lit={isLit(i)}
                result={resultOf(i)}
                size={READING.TURN_WORD_SIZE}
                lineHeight={READING.TURN_WORD_SIZE * READING.LINE_HEIGHT}
              />
            ))}
          </View>

          {/* after a check: the message. Before: the speaker (the focus word with "I said it", else the
              whole sentence). It is hidden while the microphone listens, so it is not recorded. */}
          {summary ? (
            <ResultMessage summary={summary} />
          ) : mic.phase === 'ready' ? (
            <SpeakButton text={fallback ? focusWord : sentence.words.join(' ')} style={styles.speaker} />
          ) : null}
        </View>

        {fallback ? (
          <Pressable onPress={handleDone} accessibilityRole="button" style={styles.button}>
            <Text style={styles.buttonText}>I said it</Text>
          </Pressable>
        ) : (
          <View style={styles.actions}>
            <MicButton phase={mic.phase} label={labels ? 'Try again' : 'Tap to read'} onPress={handleMic} />
            {labels && mic.phase === 'ready' ? (
              <Button
                title={nextTitle}
                variant={summary && summary.allRight ? 'primary' : 'secondary'}
                onPress={handleDone}
                style={styles.next}
              />
            ) : null}
          </View>
        )}
      </View>
    </Screen>
  );
}

// The message under the sentence after a check.
function ResultMessage({ summary }) {
  if (summary.allRight) {
    return <Text style={[styles.message, styles.messageHappy]}>You read every word!</Text>;
  }
  if (summary.nothingHeard) {
    return <Text style={styles.message}>I couldn’t hear you. Let’s try again.</Text>;
  }
  return (
    <Text style={styles.message}>
      {translate('Let’s practise: {words}', { words: summary.practise.join(', ') })}
    </Text>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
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
    paddingVertical: 28,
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
  sentence: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
  },
  speaker: {
    marginVertical: 18,
    width: 84,
    height: 84,
    borderRadius: 42,
  },
  message: {
    marginTop: 22,
    fontFamily: FONTS.nunitoBlack,
    fontSize: 20,
    color: COLORS.warmText,
    textAlign: 'center',
  },
  messageHappy: {
    color: PALETTE.mintDeep,
  },
  actions: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: READING.ACTIONS_GAP,
  },
  next: {
    flex: 1,
    height: READING.NEXT_HEIGHT,
  },
  button: {
    marginTop: 18,
    minHeight: 68,
    borderRadius: 22,
    backgroundColor: BUTTON.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontFamily: FONTS.nunitoBlack,
    fontSize: 20,
    color: BUTTON.text,
  },
});
