// PERSONAL READING SCREEN (Parent Mode) - "Reading about {name}": Read Along sentences made from the
// child's story answers ("Personalize my child's stories"). Opened from Parent Home -> Plan -> Personal reading.
//
// What the parent sees:
//   - the sentences, by level (Easy / Medium / Hard), in the app's language, the child's own word glowing
//   - "Add to Read Along": saves them as a custom topic for this child (saveCustomTopic). The child then
//     finds "{name}'s world" on Pick a topic, with the normal reading, speech check and tricky words.
//   - "Add more answers": opens Personalize my child's stories (more answers = more sentences)
// A topic with the same title that was already added is shown as "Already in Read Along" (the server
// cannot change or delete a custom topic yet, so it is not added twice).
//
// The sentences are built in ../personalSentences.js (fixed templates, English + Urdu).
// Props: { navigation }

import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import Text from '../../../shared/components/AppText';
import Screen from '../../../shared/components/Screen';
import Button from '../../../shared/components/Button';
import Chip from '../../../shared/components/Chip';
import ReadingWord from '../components/ReadingWord';
import { api } from '../../../shared/api/client';
import { translate } from '../../../shared/i18n/translate';
import { useChild } from '../../../app/store/useChild';
import { useLanguage } from '../../../app/context/LanguageContext';
import { selectPreviewActive } from '../../../app/store/previewSlice';
import { saveCustomTopic } from '../store/englishSlice';
import { buildPersonalTopic, countSentences } from '../personalSentences';
import { COLORS, FONTS } from '../../../shared/theme/theme';

const LEVEL_NAMES = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const FEW_SENTENCES = 4; // fewer than this: suggest adding more story answers

export default function PersonalReadingScreen({ navigation }) {
  const dispatch = useDispatch();
  const { childProfiles, activeChild } = useChild();
  const { language } = useLanguage();
  const preview = useSelector(selectPreviewActive);

  const [childId, setChildId] = useState(activeChild ? activeChild.id : null);
  const child = childProfiles.find((c) => c.id === childId) || activeChild;
  const topic = useMemo(() => (child ? buildPersonalTopic(child) : null), [child]);

  // Is this topic already in Read Along? (the child's topics, asked from the server)
  const [added, setAdded] = useState(null); // null = not known yet, true / false
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setAdded(null);
    setError('');
    if (!child || !topic || preview) {
      setAdded(false);
      return undefined;
    }
    let cancelled = false;
    api
      .get(`/api/reading/topics?childId=${child.id}`)
      .then((data) => {
        if (!cancelled) setAdded(data.topics.some((t) => t.isCustom && t.title === topic.title));
      })
      .catch((e) => {
        if (!cancelled) {
          setAdded(false);
          setError(e.message);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [child ? child.id : null, topic ? topic.title : null, preview]);

  async function handleAdd() {
    setSaving(true);
    setError('');
    try {
      await dispatch(saveCustomTopic({ childId: child.id, topic })).unwrap();
      setAdded(true);
    } catch (e) {
      setError(e && e.message ? e.message : translate('Something went wrong. Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  const count = countSentences(topic);

  return (
    <Screen scroll mode="parent">
      <View style={styles.body}>
        <Text style={styles.heading}>Personal reading</Text>
        <Text style={styles.subheading}>
          Read Along sentences about your child’s own world, made from their story answers.
        </Text>

        {/* more than one child: choose whose sentences to see */}
        {childProfiles.length > 1 && (
          <View style={styles.chips}>
            {childProfiles.map((c) => (
              <View key={c.id} style={styles.chipWrap}>
                <Chip label={c.name} selected={child && c.id === child.id} onPress={() => setChildId(c.id)} />
              </View>
            ))}
          </View>
        )}

        {!topic ? (
          <Note title="No child yet" copy="Add a child profile first." />
        ) : (
          <>
            {count < FEW_SENTENCES && (
              <Note
                title="Only a few sentences"
                copy="Answer more questions in “Personalize my child’s stories” to get more sentences."
              />
            )}

            {Object.keys(LEVEL_NAMES)
              .filter((level) => topic.levels[level])
              .map((level) => (
                <View key={level} style={styles.level}>
                  <Text style={styles.levelTitle}>{LEVEL_NAMES[level]}</Text>
                  {topic.levels[level].map((sentence, i) => {
                    const shown = language === 'ur' ? sentence.ur : sentence;
                    return (
                      <View key={i} style={styles.sentence}>
                        {shown.words.map((word, w) => (
                          <ReadingWord key={w} word={word} lit={w === shown.focus} size={18} lineHeight={28} />
                        ))}
                      </View>
                    );
                  })}
                </View>
              ))}

            {error ? <Text style={styles.error}>{error}</Text> : null}

            {preview ? (
              <Note title="Preview" copy="Log in to add these sentences to Read Along." />
            ) : added === null ? (
              <ActivityIndicator color={COLORS.primary} style={styles.spinner} />
            ) : added ? (
              <Note
                title="Already in Read Along"
                copy={translate('{name} can read “{title}” on Pick a topic.', { name: child.name, title: topic.title })}
              />
            ) : (
              <Button
                title={translate('Add to Read Along ({n} sentences)', { n: count })}
                onPress={handleAdd}
                loading={saving}
                style={styles.button}
              />
            )}

            <Button
              title="Add more answers"
              variant="secondary"
              onPress={() => navigation.navigate('PersonalizeStories', { childId: child.id })}
              style={styles.button}
            />
          </>
        )}
      </View>
    </Screen>
  );
}

function Note({ title, copy }) {
  return (
    <View style={styles.note}>
      <Text style={styles.noteTitle}>{title}</Text>
      <Text style={styles.noteCopy}>{copy}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    paddingBottom: 24,
  },
  heading: {
    fontFamily: FONTS.interBold,
    fontSize: 24,
    color: COLORS.heading,
  },
  subheading: {
    marginTop: 3,
    fontFamily: FONTS.interRegular,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textMuted,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 14,
  },
  chipWrap: {
    marginEnd: 8,
    marginBottom: 8,
  },
  level: {
    marginTop: 16,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  levelTitle: {
    marginBottom: 6,
    fontFamily: FONTS.interBold,
    fontSize: 14,
    color: COLORS.primary,
  },
  sentence: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginVertical: 2,
  },
  note: {
    marginTop: 14,
    padding: 14,
    borderRadius: 16,
    backgroundColor: COLORS.primaryPale,
  },
  noteTitle: {
    fontFamily: FONTS.interBold,
    fontSize: 13,
    color: COLORS.primary,
  },
  noteCopy: {
    marginTop: 3,
    fontFamily: FONTS.interRegular,
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.text,
  },
  error: {
    marginTop: 14,
    fontFamily: FONTS.interSemiBold,
    fontSize: 13,
    color: COLORS.error,
  },
  spinner: {
    marginTop: 20,
  },
  button: {
    marginTop: 16,
  },
});
