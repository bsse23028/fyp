// TRICKY REVISION - which tricky words a child practises today (spaced revision, "Leitner boxes").
//
// The tricky words themselves are on the server (the Struggle words list, saved by the speech check).
// WHEN each word comes back is kept on this phone, per child (KEYS.trickyWords in shared/utils/storage.js):
//   { lightning: { box: 2, due: '2026-12-03', practisedAt: '2026-11-30T10:00:00.000Z' } }
//
//   box  0 = new or read wrong last time, 1, 2, 3 ... = read right that many times in a row
//   due  the first day it is shown again (YYYY-MM-DD, the phone's own calendar)
//
// Rules (the numbers are TRICKY in readingConfig.js):
//   - a word nobody practised yet is due today
//   - read right on the first try  -> one box up, back after REVIEW_DAYS[box - 1] days
//   - read wrong                   -> box 0, back after RETRY_DAYS days
//   - missed AGAIN while reading after its last practice -> due today again (box 0)
//   - today's practice = the due words, lowest box first, then the most missed, at most SESSION_WORDS

import { KEYS, loadData, saveData } from '../../shared/utils/storage';
import { TRICKY } from './readingConfig';

// 'YYYY-MM-DD' of a date on the phone's calendar (not UTC, so "today" changes at the child's midnight).
export function dayOf(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function addDays(day, days) {
  const [y, m, d] = day.split('-').map(Number);
  return dayOf(new Date(y, m - 1, d + days));
}

const keyOf = (word) => String(word).toLowerCase();

// The plan entry of one word, taking a new miss in Read Along into account.
function entryFor(plan, item, today) {
  const entry = plan[keyOf(item.word)];
  if (!entry) return { box: 0, due: today };
  const missedSince = item.lastMissedAt && entry.practisedAt && new Date(item.lastMissedAt) > new Date(entry.practisedAt);
  return missedSince ? { ...entry, box: 0, due: today } : entry;
}

// serverWords = [{ word, count, lastMissedAt }]  ->  the words to practise today (same objects).
export function pickWords(serverWords, plan, today = dayOf()) {
  const due = serverWords
    .map((item) => ({ item, entry: entryFor(plan, item, today) }))
    .filter(({ entry }) => entry.due <= today);
  due.sort((a, b) => a.entry.box - b.entry.box || (b.item.count || 0) - (a.item.count || 0));
  return due.slice(0, TRICKY.SESSION_WORDS).map(({ item }) => item);
}

// After one word was practised: the new plan (a copy, the old one is not changed).
export function afterPractice(plan, word, gotIt, now = new Date()) {
  const today = dayOf(now);
  const old = plan[keyOf(word)] || { box: 0 };
  const box = gotIt ? old.box + 1 : 0;
  const wait = gotIt ? TRICKY.REVIEW_DAYS[Math.min(box, TRICKY.REVIEW_DAYS.length) - 1] : TRICKY.RETRY_DAYS;
  return { ...plan, [keyOf(word)]: { box, due: addDays(today, wait), practisedAt: now.toISOString() } };
}

// How many of the words are due today (for the "Tricky words" tile).
export function countDue(serverWords, plan, today = dayOf()) {
  return serverWords.filter((item) => entryFor(plan, item, today).due <= today).length;
}

export function loadPlan(childId) {
  return loadData(KEYS.trickyWords(childId), {});
}

export function savePlan(childId, plan) {
  return saveData(KEYS.trickyWords(childId), plan);
}
