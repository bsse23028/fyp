// READING WORD - one word of a Read Along sentence. The glowing word (`lit`) gets a soft yellow background
// with a gold line under it. Every word keeps the same space around it, so nothing jumps when it lights up.
// After the speech check, `result` colours the word instead (never red, children should not feel "wrong"):
//   'correct'  soft green        'practise'  soft blue with a blue line (a word to try again)
//
//   <ReadingWord word="soft" lit size={36} lineHeight={54} />
//   <ReadingWord word="soft" result="practise" size={32} lineHeight={48} />

import React from 'react';
import { StyleSheet, View } from 'react-native';
import Text from '../../../shared/components/AppText';
import { READING } from '../readingConfig';
import { FONTS, PALETTE } from '../../../shared/theme/theme';

export default function ReadingWord({ word, lit = false, result, size, lineHeight }) {
  const look = result === 'correct' ? styles.boxCorrect : result === 'practise' ? styles.boxPractise : lit && styles.boxLit;
  return (
    <View style={[styles.box, look]}>
      <Text style={[styles.word, { fontSize: size, lineHeight }]}>{word}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginHorizontal: 2,
    marginVertical: 3,
    paddingHorizontal: READING.WORD_PADDING,
    borderRadius: READING.WORD_RADIUS,
    borderBottomWidth: READING.UNDERLINE,
    borderColor: 'transparent',
  },
  boxLit: {
    backgroundColor: PALETTE.pastelYellow,
    borderColor: PALETTE.sunny,
  },
  boxCorrect: {
    backgroundColor: PALETTE.pastelGreen,
  },
  boxPractise: {
    backgroundColor: PALETTE.pastelBlue,
    borderColor: PALETTE.blue,
  },
  word: {
    fontFamily: FONTS.nunitoExtraBold,
    color: PALETTE.deepPlum,
  },
});
