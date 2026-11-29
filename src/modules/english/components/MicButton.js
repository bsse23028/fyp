// MIC BUTTON - the big round button of the speech check (Your turn, Tricky words).
//   ready      🎤 + `label` ("Tap to read", "Try again" ...)
//   recording  ⏹️ with a soft glowing ring (motion.js usePulse) + "Listening… tap when you are done"
//   checking   a spinner + "Checking your reading…" (cannot be tapped)
//
//   <MicButton phase={mic.phase} label="Tap to read" onPress={...} />
//
// Sizes are in ../readingConfig.js (SPEECH_CHECK.MIC_SIZE, PULSE_MS).

import React from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, View } from 'react-native';
import Text from '../../../shared/components/AppText';
import { translate } from '../../../shared/i18n/translate';
import { usePulse } from '../../../shared/utils/motion';
import { SPEECH_CHECK } from '../readingConfig';
import { BUTTON, COLORS, FONTS, PALETTE } from '../../../shared/theme/theme';

export default function MicButton({ phase, label = 'Tap to read', onPress }) {
  const listening = phase === 'recording';
  const checking = phase === 'checking';
  const glow = usePulse(listening, { duration: SPEECH_CHECK.PULSE_MS });
  const ring = glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
  const shown = listening ? 'Listening… tap when you are done' : checking ? 'Checking your reading…' : label;

  return (
    <View style={styles.wrap}>
      <View style={styles.holder}>
        {listening ? <Animated.View style={[styles.ring, { transform: [{ scale: ring }], opacity: glow }]} /> : null}
        <Pressable
          onPress={checking ? undefined : onPress}
          accessibilityRole="button"
          accessibilityLabel={translate(shown)}
          accessibilityState={{ busy: checking }}
          style={({ pressed }) => [styles.mic, listening && styles.micListening, pressed && styles.micPressed]}
        >
          {checking ? (
            <ActivityIndicator color={BUTTON.text} size="large" />
          ) : (
            <Text style={styles.icon}>{listening ? '⏹️' : '🎤'}</Text>
          )}
        </Pressable>
      </View>
      <Text style={styles.label}>{shown}</Text>
    </View>
  );
}

const SIZE = SPEECH_CHECK.MIC_SIZE;

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    maxWidth: 170,
  },
  holder: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: PALETTE.pastelLilac,
  },
  mic: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: BUTTON.fill,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: BUTTON.fill,
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  micListening: {
    backgroundColor: PALETTE.purple,
  },
  micPressed: {
    opacity: 0.85,
  },
  icon: {
    fontSize: 40,
  },
  label: {
    marginTop: 8,
    fontFamily: FONTS.nunitoExtraBold,
    fontSize: 15,
    color: COLORS.warmMuted,
    textAlign: 'center',
  },
});
