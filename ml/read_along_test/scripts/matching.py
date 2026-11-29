# MATCHING - compares what a model heard with the sentence that was expected.
#
# Every EXPECTED word gets one label:
#   correct  the same word was heard (in its place in the sentence)
#   wrong    a different word was heard in its place
#   skipped  nothing was heard in its place
# Extra heard words are ignored, so repeats ("the the cat") and self-corrections
# ("black ... blue") do not count against the reader.
#
# This file uses only plain Python. The Read Along app could later copy these rules.

import re


def split_words(text):
    """'The cat sat.' -> ['the', 'cat', 'sat']  (capitals and punctuation do not matter)."""
    text = text.lower().replace("’", "'")
    words = (word.strip("'") for word in re.findall(r"[a-z0-9']+", text))
    return [word for word in words if word]


def label_words(expected, heard, same=None):
    """Both arguments are lists of words. Returns one label per expected word.

    `same(expected_word, heard_word)` decides when two words count as the same word.
    Leave it out for an exact match; pass a forgiving test (see close_enough) to accept
    small spelling slips of the speech model ("kat" for "cat")."""
    if same is None:
        same = lambda a, b: a == b
    rows, cols = len(expected) + 1, len(heard) + 1

    # best[i][j] = (edits, -exact, -matches) for the first i expected and first j heard words.
    # Fewest edits wins; on a tie, more EXACT matches win (so "the cat on the mat" for "the cat
    # sat on the mat" skips "sat", not "cat"), then more matches of any kind.
    best = [[(0, 0, 0)] * cols for _ in range(rows)]
    for i in range(1, rows):
        best[i][0] = (i, 0, 0)
    for j in range(1, cols):
        best[0][j] = (j, 0, 0)

    def diagonal(i, j):
        edits, exact, matches = best[i - 1][j - 1]
        match = same(expected[i - 1], heard[j - 1])
        is_exact = expected[i - 1] == heard[j - 1]
        return (edits + (not match), exact - is_exact, matches - match)

    def skip(i, j):  # an expected word with nothing heard for it
        edits, exact, matches = best[i - 1][j]
        return (edits + 1, exact, matches)

    def extra(i, j):  # a heard word that was not expected
        edits, exact, matches = best[i][j - 1]
        return (edits + 1, exact, matches)

    for i in range(1, rows):
        for j in range(1, cols):
            best[i][j] = min(diagonal(i, j), skip(i, j), extra(i, j))

    # Walk back from the end to see which choice was made for every expected word.
    labels = [None] * len(expected)
    i, j = len(expected), len(heard)
    while i > 0:
        if j > 0 and best[i][j] == diagonal(i, j):
            labels[i - 1] = "correct" if same(expected[i - 1], heard[j - 1]) else "wrong"
            i, j = i - 1, j - 1
        elif best[i][j] == skip(i, j):
            labels[i - 1] = "skipped"
            i -= 1
        else:
            j -= 1
    return labels


def letter_changes(a, b):
    """How many letters must be added, removed or swapped to turn word a into word b."""
    previous = list(range(len(b) + 1))
    for i, char_a in enumerate(a, 1):
        current = [i]
        for j, char_b in enumerate(b, 1):
            current.append(min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (char_a != char_b)))
        previous = current
    return previous[-1]


def close_enough(max_changes, min_letters):
    """A `same` test that accepts up to `max_changes` letter changes, but only for words of at
    least `min_letters` letters (short words like "a", "is", "on" must match exactly)."""

    def same(expected_word, heard_word):
        if expected_word == heard_word:
            return True
        if len(expected_word) < min_letters:
            return False
        return letter_changes(expected_word, heard_word) <= max_changes

    return same
