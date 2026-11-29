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


def label_words(expected, heard):
    """Both arguments are lists of words. Returns one label per expected word."""
    rows, cols = len(expected) + 1, len(heard) + 1

    # best[i][j] = (edits, -matches) for the first i expected and first j heard words.
    # Fewest edits wins; when two ways tie, the one with more matching words wins.
    best = [[(0, 0)] * cols for _ in range(rows)]
    for i in range(1, rows):
        best[i][0] = (i, 0)
    for j in range(1, cols):
        best[0][j] = (j, 0)

    def diagonal(i, j):
        edits, matches = best[i - 1][j - 1]
        same = expected[i - 1] == heard[j - 1]
        return (edits + (not same), matches - same)

    def skip(i, j):  # an expected word with nothing heard for it
        edits, matches = best[i - 1][j]
        return (edits + 1, matches)

    def extra(i, j):  # a heard word that was not expected
        edits, matches = best[i][j - 1]
        return (edits + 1, matches)

    for i in range(1, rows):
        for j in range(1, cols):
            best[i][j] = min(diagonal(i, j), skip(i, j), extra(i, j))

    # Walk back from the end to see which choice was made for every expected word.
    labels = [None] * len(expected)
    i, j = len(expected), len(heard)
    while i > 0:
        if j > 0 and best[i][j] == diagonal(i, j):
            labels[i - 1] = "correct" if expected[i - 1] == heard[j - 1] else "wrong"
            i, j = i - 1, j - 1
        elif best[i][j] == skip(i, j):
            labels[i - 1] = "skipped"
            i -= 1
        else:
            j -= 1
    return labels
