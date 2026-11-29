// PERSONAL SENTENCES - builds a Read Along topic about the child from "Personalize my child's stories"
// (child.story, see shared/utils/storyOptions.js), so the child reads about their own world:
//   "My name is Zara."  "My mother is Ayesha."  "We go to the park together."
//
//   const topic = buildPersonalTopic(child);   // null when there is nothing to build from
//   dispatch(saveCustomTopic({ childId: child.id, topic }))
//
// Fixed templates (no AI): every sentence is short, correct and has an Urdu version. A template is only
// used when its answer was filled in. The glowing word is the child's own word (the name, the animal ...).
// Words chosen from the lists are written in small letters ("the park"); names and towns stay as typed.
// To add a sentence: add a line to TEMPLATES (English + Urdu, with the same {answer}).

import { toUrdu } from '../../shared/i18n/translate';
import { withDefaults } from '../../shared/utils/storyOptions';

export const PERSONAL_TOPIC = {
  icon: '🌟',
  tint: 'purplePale', // a COLORS name in theme.js
  title: (name) => `${name}'s world`, // the topic title (the child's name is in it, so it is not translated)
};

// level: which Read Along level it goes in. answer: which story answer fills {answer}.
const TEMPLATES = [
  // easy: short, one personal word
  { level: 'easy', answer: 'name', en: 'My name is {answer}.', ur: 'میرا نام {answer} ہے۔' },
  { level: 'easy', answer: 'food', en: 'I like {answer}.', ur: 'مجھے {answer} پسند ہے۔' },
  { level: 'easy', answer: 'colour', en: 'I like the colour {answer}.', ur: 'مجھے {answer} رنگ پسند ہے۔' },
  { level: 'easy', answer: 'animal', en: 'The {answer} is my friend.', ur: '{answer} میرا دوست ہے۔' },
  // medium: family and play
  { level: 'medium', answer: 'mother', en: 'My mother is {answer}.', ur: 'میری امی {answer} ہیں۔' },
  { level: 'medium', answer: 'father', en: 'My father is {answer}.', ur: 'میرے ابو {answer} ہیں۔' },
  { level: 'medium', answer: 'sibling', en: '{answer} and I play together.', ur: '{answer} اور میں مل کر کھیلتے ہیں۔' },
  { level: 'medium', answer: 'toy', en: 'I play with my {answer}.', ur: 'مجھے {answer} سے کھیلنا پسند ہے۔' },
  { level: 'medium', answer: 'game', en: '{name} loves {answer}.', ur: '{name} کو {answer} بہت پسند ہے۔' },
  // hard: places and everyday life
  { level: 'hard', answer: 'place', en: 'We go to the {answer} together.', ur: 'ہم مل کر {answer} جاتے ہیں۔' },
  { level: 'hard', answer: 'hometown', en: '{name} has a home in {answer}.', ur: '{name} کا گھر {answer} میں ہے۔' },
  { level: 'hard', answer: 'hobby', en: '{name} enjoys {answer}.', ur: '{name} کو {answer} پسند ہے۔' },
  { level: 'hard', answer: 'activity', en: 'Every day, {name} likes {answer}.', ur: '{name} کو روز {answer} پسند ہے۔' },
];

// Answers that come from a list ("Park", "Toy car"): written in small letters inside an English sentence.
const FROM_A_LIST = ['food', 'colour', 'animal', 'toy', 'game', 'place', 'hobby', 'activity'];

const MAX_ANSWER_WORDS = 4; // a longer typed answer is left out (it would make a hard sentence)

const clean = (value) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');
const first = (list) => (Array.isArray(list) ? clean(list.find((item) => clean(item))) : '');

// child -> { name: 'Zara', food: 'Mango', ... } (only the answers that were filled in)
export function storyAnswers(child) {
  const story = withDefaults(child && child.story);
  const answers = {
    name: clean(story.people.preferredName) || clean(child && child.name),
    mother: clean(story.people.mother),
    father: clean(story.people.father),
    sibling: first(story.people.siblings),
    food: clean(story.favourites.food),
    colour: clean(story.favourites.colour),
    animal: clean(story.favourites.animal),
    toy: clean(story.favourites.toy),
    game: clean(story.favourites.game),
    place: clean(story.interests.place),
    hobby: first(story.interests.hobbies),
    hometown: clean(story.everyday.hometown),
    activity: clean(story.everyday.activity),
  };
  Object.keys(answers).forEach((key) => {
    const words = answers[key].split(' ');
    if (!answers[key] || words.length > MAX_ANSWER_WORDS || words.some((w) => w.length > 40)) delete answers[key];
  });
  return answers;
}

// 'I like {answer}.' + { answer: 'Mango' } -> { words: ['I','like','Mango.'], focus: 2 }
// focus = the first word of {answer} (the child's own word glows).
function fill(template, values) {
  const words = [];
  let focus = null;
  template.split(' ').forEach((part) => {
    const match = part.match(/^(.*)\{(\w+)\}(.*)$/);
    if (!match) {
      words.push(part);
      return;
    }
    const [, before, key, after] = match;
    const valueWords = values[key].split(' ');
    if (key === 'answer' && focus === null) focus = words.length;
    valueWords.forEach((word, i) => {
      let text = word;
      if (i === 0) text = before + text;
      if (i === valueWords.length - 1) text += after;
      words.push(text);
    });
  });
  return { words, focus: focus === null ? 0 : focus };
}

// child -> a topic for saveCustomTopic, or null when there is not even a name.
export function buildPersonalTopic(child) {
  const answers = storyAnswers(child);
  if (!answers.name) return null;

  const levels = {};
  TEMPLATES.forEach((template) => {
    const value = answers[template.answer];
    if (!value) return;
    const enValue = FROM_A_LIST.includes(template.answer) ? value.toLowerCase() : value;
    const english = fill(template.en, { answer: enValue, name: answers.name });
    const urdu = fill(template.ur, { answer: toUrdu(value), name: answers.name });
    if (!levels[template.level]) levels[template.level] = [];
    levels[template.level].push({ ...english, ur: urdu });
  });

  return { title: PERSONAL_TOPIC.title(answers.name), icon: PERSONAL_TOPIC.icon, tint: PERSONAL_TOPIC.tint, levels };
}

// How many sentences a topic has (for "12 sentences" on the parent screen).
export function countSentences(topic) {
  return topic ? Object.values(topic.levels).reduce((sum, list) => sum + list.length, 0) : 0;
}
