# TESTS for matching.py.   Run:  python scripts/test_matching.py

import unittest

from matching import close_enough, label_words, letter_changes, split_words


def labels(expected, heard):
    return label_words(split_words(expected), split_words(heard))


class MatchingTests(unittest.TestCase):
    def test_capitals_and_punctuation_do_not_matter(self):
        self.assertEqual(split_words("Mom's CAT, sat."), ["mom's", "cat", "sat"])

    def test_perfect_reading(self):
        self.assertEqual(labels("The cat sat.", "THE CAT SAT"), ["correct"] * 3)

    def test_skipped_word(self):
        self.assertEqual(
            labels("the cat sat on the mat", "the cat on the mat"),
            ["correct", "correct", "skipped", "correct", "correct", "correct"],
        )

    def test_wrong_word(self):
        self.assertEqual(labels("a red bird", "a red bed"), ["correct", "correct", "wrong"])

    def test_self_correction_is_accepted(self):
        self.assertEqual(labels("my bag is blue", "my bag is black blue"), ["correct"] * 4)

    def test_repeat_is_accepted(self):
        self.assertEqual(labels("the cat sat", "the the cat sat"), ["correct"] * 3)

    def test_nothing_heard(self):
        self.assertEqual(labels("the cat", ""), ["skipped", "skipped"])

    def test_nothing_expected(self):
        self.assertEqual(labels("", "the cat"), [])

    def test_later_words_stay_matched_after_a_mistake(self):
        self.assertEqual(
            labels("we see a red bird", "we a bed bird"),
            ["correct", "skipped", "correct", "wrong", "correct"],
        )

    def test_letter_changes(self):
        self.assertEqual(letter_changes("cat", "kat"), 1)
        self.assertEqual(letter_changes("bird", "bed"), 2)
        self.assertEqual(letter_changes("", "on"), 2)

    def test_forgiving_match_accepts_small_slips(self):
        same = close_enough(1, 3)
        self.assertEqual(label_words(["the", "cat", "sat"], ["the", "kat", "sant"], same), ["correct"] * 3)

    def test_forgiving_match_still_finds_mistakes(self):
        same = close_enough(1, 3)
        self.assertEqual(label_words(["a", "red", "bird"], ["a", "red", "bed"], same), ["correct", "correct", "wrong"])
        self.assertEqual(label_words(["on", "the"], ["in", "the"], same), ["wrong", "correct"])

    def test_forgiving_match_blames_the_right_word(self):
        same = close_enough(1, 3)
        self.assertEqual(
            label_words(split_words("the cat sat on the mat"), split_words("the cat on them mat"), same),
            ["correct", "correct", "skipped", "correct", "correct", "correct"],
        )


if __name__ == "__main__":
    unittest.main()
