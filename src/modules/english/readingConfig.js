// READING CONFIG - the sizes of the Read Along screens (Reading Time and Your turn), each with a comment.
// Sizes are in screen points. The look follows the website's reading page, in the app's own colours.

export const READING = {
  // ----- the passage on Reading Time -----
  WORD_SIZE: 36, // size of the words
  WORD_SIZE_SMALL: 30, // size of the words on a small phone
  SMALL_PHONE_HEIGHT: 720, // a screen lower than this counts as a small phone
  LINE_HEIGHT: 1.5, // line height as a part of the word size (bigger = more room between lines)

  // ----- the sentence on Your turn -----
  TURN_WORD_SIZE: 32, // size of the words

  // ----- the glowing word (both screens) -----
  WORD_RADIUS: 12, // rounded corners of the glow
  WORD_PADDING: 8, // space left and right inside the glow (every word has it, so words never jump)
  UNDERLINE: 6, // thickness of the gold line under the glowing word

  // ----- the progress bars at the top (one per sentence) -----
  BAR_WIDTH: 44, // widest one bar can be (they get narrower when there are many sentences)
  BAR_HEIGHT: 10, // height of a bar
  BAR_GAP: 8, // space between two bars

  // ----- the buttons under the passage -----
  NEXT_HEIGHT: 60, // height of the Next sentence button
  ACTIONS_GAP: 20, // space between the microphone and the Next sentence button
};

// SPEECH CHECK - Your turn records the child reading the sentence and the server checks every word
// (backend POST /api/reading/check -> ml/speech_server). Times are in milliseconds.
export const SPEECH_CHECK = {
  ENABLED: true, // false = no recording, always the "I said it" button (as before)
  MAX_RECORD_MS: 12000, // the recording stops by itself after 12 seconds
  MIN_RECORD_MS: 700, // a tap shorter than this is too short to check ("I couldn't hear you")
  UPLOAD_TIMEOUT_MS: 25000, // wait this long for the answer before giving up (upload + check)
  MIC_SIZE: 96, // the round microphone / stop button
  PULSE_MS: 900, // how fast the button glows while it is listening
  CHEER_ALL_RIGHT: true, // the buddy says "You read every word!" aloud when all words are right

  // Tricky words: a word to practise is saved for the parent (Struggle words list, + 1 each time).
  SAVE_TRICKY_WORDS: true, // false = never save them
  SAVE_MIN_LETTERS: 3, // shorter words ("a", "on", "is") are not saved: the check misses them most often
};

// TRICKY WORDS - the child's practice of the words saved by the speech check (spaced revision).
// A word moves up one "box" each time it is read right on the first try, and then comes back later:
// box 1 after 1 day, box 2 after 3 days ... A word read wrong goes back to box 0 (practise again soon).
export const TRICKY = {
  SESSION_WORDS: 5, // at most this many words in one practice
  REVIEW_DAYS: [1, 3, 7, 14, 30], // days until the next practice after box 1, 2, 3, 4, 5 (and beyond)
  RETRY_DAYS: 1, // a word read wrong comes back after this many days (0 = straight away next time)
  WORD_SIZE: 56, // size of the word on the practice card
};

