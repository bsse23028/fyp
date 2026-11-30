// VOICE FOLLOWER - moves the glowing word along the sentence while the child reads aloud (Your turn).
//
// Expo Go cannot turn speech into words while the child is still speaking, but the recorder can say how
// LOUD the voice is, many times a second. Every syllable is a small burst of loudness ("hap-py" = two
// bursts), so the follower COUNTS THE BURSTS and knows how many syllables of the sentence were said:
//   "The fluffy cat" = The (1) + fluf-fy (2) + cat (1): after burst 4 the glow is on "cat".
//   - it learns how quiet the room is (the "floor"); only sound clearly louder than that is voice
//   - a burst = the voice rises at least RISE_DB above the dip before it
//   - one sound that goes on very long counts as one more syllable (a burst that was missed)
// The glow only moves forward, one word at a time (at least MIN_WORD_MS on each), and stops on the last
// word. It follows the VOICE, not the words: very fast reading can blur bursts together (the glow then
// stays a little behind). The real check of every word
// still happens on the server afterwards.
//
//   const follow = createFollower(['The', 'cat', 'sat.']);
//   follow.hear(-32, Date.now())   // a loudness in dB (from the recorder) -> the index of the glowing word
//
// Numbers are in readingConfig.js (POINTER).

import { POINTER } from './readingConfig';

// "banana" -> 3, "the" -> 1, "cake" -> 1 (a silent e at the end does not count)
export function syllables(word) {
  const letters = String(word).toLowerCase().replace(/[^a-z]/g, '');
  if (!letters) return 1;
  let count = (letters.match(/[aeiouy]+/g) || []).length;
  if (count > 1 && /[^aeiouy]e$/.test(letters)) count -= 1;
  return Math.max(1, count);
}

export function createFollower(words, settings = POINTER) {
  // after[i] = how many syllables have been said once word i is finished
  const after = [];
  let total = 0;
  words.forEach((word) => {
    total += syllables(word);
    after.push(total);
  });

  let floor = null; // how loud the room is without voice (dB)
  let bursts = 0; // syllables heard so far
  let waiting = true; // true = between two bursts, waiting for the voice to rise again
  let dip = Infinity; // the quietest level since the last burst
  let top = -Infinity; // the loudest level of the current burst
  let burstMs = 0; // how long the current burst has lasted
  let lastTime = null;
  let shown = 0; // the word that glows now
  let movedAt = null; // when the glow last moved

  // The word the bursts point to, but one step at a time and never sooner than MIN_WORD_MS.
  function wordIndex(now) {
    let target = after.findIndex((count) => count >= bursts);
    if (target < 0) target = words.length - 1;
    if (target > shown && (movedAt === null || now - movedAt >= settings.MIN_WORD_MS)) {
      shown += 1;
      movedAt = now;
    }
    return shown;
  }

  function hear(db, now) {
    const dt = lastTime === null ? settings.TICK_MS : Math.min(now - lastTime, 4 * settings.TICK_MS);
    lastTime = now;
    if (typeof db !== 'number' || !isFinite(db) || db < settings.IGNORE_BELOW_DB) return wordIndex(now);

    // The room's floor: drops at once to a quieter sound, rises only slowly (so voice does not become "room").
    if (floor === null || db < floor) floor = db;
    else floor = Math.min(db, floor + (settings.FLOOR_RISE_DB_PER_S * dt) / 1000);
    floor = Math.max(floor, settings.FLOOR_LOWEST_DB);
    const voiced = db > floor + settings.VOICE_ABOVE_FLOOR_DB;

    if (waiting) {
      dip = Math.min(dip, db);
      if (voiced && db >= dip + settings.RISE_DB) {
        bursts += 1; // a new syllable starts
        waiting = false;
        top = db;
        burstMs = 0;
      }
    } else {
      top = Math.max(top, db);
      burstMs += dt;
      if (!voiced || db <= top - settings.FALL_DB) {
        waiting = true; // the burst is over: wait for the next rise
        dip = db;
      } else if (burstMs > settings.LONG_SOUND_MS) {
        bursts += 1; // a very long sound: one more syllable
        burstMs = 0;
      }
    }
    return wordIndex(now);
  }

  return { hear };
}
