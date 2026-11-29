# TESTS for label_sentence (no model needed).   Run:  .venv\Scripts\python.exe test_checker.py

import unittest

from checker import label_sentence


def labels(words, heard):
    return [item["label"] for item in label_sentence(words, heard)]


class LabelSentenceTests(unittest.TestCase):
    def test_keeps_the_shown_words(self):
        self.assertEqual([i["word"] for i in label_sentence(["The", "cat", "sat."], "THE CAT SAT")], ["The", "cat", "sat."])

    def test_perfect(self):
        self.assertEqual(labels(["The", "cat", "sat."], "THE CAT SAT"), ["correct"] * 3)

    def test_skipped_and_wrong(self):
        self.assertEqual(labels(["I", "see", "a", "red", "bird."], "I A RED BED"), ["correct", "skipped", "correct", "correct", "wrong"])

    def test_word_with_parts(self):
        self.assertEqual(labels(["play", "hide-and-seek"], "PLAY HIDE AND SEEK"), ["correct", "correct"])
        self.assertEqual(labels(["play", "hide-and-seek"], "PLAY HIDE SEEK"), ["correct", "wrong"])
        self.assertEqual(labels(["play", "hide-and-seek"], "PLAY"), ["correct", "skipped"])

    def test_punctuation_only_word(self):
        self.assertEqual(labels(["Yes", "—", "please"], "YES PLEASE"), ["correct", "correct", "correct"])

    def test_nothing_heard(self):
        self.assertEqual(labels(["The", "cat"], ""), ["skipped", "skipped"])


if __name__ == "__main__":
    unittest.main()
