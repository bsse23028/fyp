// NOTHING TO READ - shown by the Read Along screens when there is no sentence to show
// (the topics are still loading, could not be loaded, or a level is empty). It replaces a crash
// with a calm message, the buddy, and one button back to the topics.
//
//   <NothingToRead onBack={() => navigation.navigate('ReadingTopics')} />

import React from 'react';
import { StyleSheet, View } from 'react-native';
import Text from '../../../shared/components/AppText';
import Mascot from '../../../shared/components/Mascot';
import Button from '../../../shared/components/Button';
import { COLORS, FONTS } from '../../../shared/theme/theme';

export default function NothingToRead({ onBack }) {
  return (
    <View style={styles.body}>
      <Mascot size={120} />
      <Text style={styles.title}>Nothing to read yet</Text>
      <Text style={styles.copy}>Let's pick another topic.</Text>
      <Button title="Go back" onPress={onBack} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  title: {
    marginTop: 18,
    fontFamily: FONTS.nunitoBlack,
    fontSize: 26,
    color: COLORS.heading,
    textAlign: 'center',
  },
  copy: {
    marginTop: 8,
    fontFamily: FONTS.nunitoExtraBold,
    fontSize: 17,
    color: COLORS.warmMuted,
    textAlign: 'center',
  },
  button: {
    marginTop: 24,
    alignSelf: 'stretch',
  },
});
