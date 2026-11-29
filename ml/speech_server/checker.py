# CHECKER - turns a recording + the expected sentence into one label per word.
#
#   1. read_audio(): the uploaded file (.m4a, .wav ...) -> 16 kHz mono numbers, in memory only
#   2. Checker.hear(): the wav2vec2 model -> what it heard, as text ("THE CAT SAT")
#   3. label_sentence(): compares that with the sentence the app showed, word by word
#      (the rules are in ../read_along_test/scripts/matching.py, which has its own tests)
#
# Labels: correct | wrong | skipped. Nothing is saved: the audio never touches the disk.

import io
import sys

import av
import numpy as np

import config

sys.path.insert(0, str(config.HERE.parent / "read_along_test" / "scripts"))
from matching import close_enough, label_words, split_words  # noqa: E402

SAME_WORD = close_enough(config.SPELLING_SLIPS, config.SLIP_MIN_LETTERS)


class AudioError(ValueError):
    """The upload could not be used (not audio, too long, too short)."""


def read_audio(data):
    """Bytes of an audio file -> a float32 array at config.SAMPLE_RATE, one channel."""
    try:
        container = av.open(io.BytesIO(data))
    except Exception as error:
        raise AudioError("This is not an audio file.") from error
    with container:
        streams = container.streams.audio
        if not streams:
            raise AudioError("The file has no sound in it.")
        resampler = av.AudioResampler(format="flt", layout="mono", rate=config.SAMPLE_RATE)
        parts = []
        limit = config.MAX_SECONDS * config.SAMPLE_RATE
        count = 0
        for frame in container.decode(streams[0]):
            for out in resampler.resample(frame):
                part = out.to_ndarray().reshape(-1)
                parts.append(part)
                count += part.size
                if count > limit:
                    raise AudioError(f"The recording is longer than {config.MAX_SECONDS} seconds.")
        for out in resampler.resample(None):  # what is left inside the resampler
            parts.append(out.to_ndarray().reshape(-1))
    audio = np.concatenate(parts) if parts else np.zeros(0, dtype=np.float32)
    return audio.astype(np.float32)


def label_sentence(expected_words, heard_text):
    """The words the app showed (with punctuation) -> [{ word, label }], one per shown word.

    A shown word can hold more than one spoken word ("hide-and-seek"): it is correct only when
    all of its parts are, skipped when all of them are, and wrong otherwise. A shown word with no
    letters at all (a lone dash) is always correct."""
    pieces, owner = [], []
    for i, word in enumerate(expected_words):
        for piece in split_words(word):
            pieces.append(piece)
            owner.append(i)
    piece_labels = label_words(pieces, split_words(heard_text), SAME_WORD)

    grouped = [[] for _ in expected_words]
    for i, label in zip(owner, piece_labels):
        grouped[i].append(label)

    result = []
    for word, labels in zip(expected_words, grouped):
        if not labels or all(label == "correct" for label in labels):
            label = "correct"
        elif all(label == "skipped" for label in labels):
            label = "skipped"
        else:
            label = "wrong"
        result.append({"word": word, "label": label})
    return result


class Checker:
    """Loads the model ONCE (it takes a few seconds), then checks many recordings."""

    def __init__(self):
        import torch
        from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor

        self.torch = torch
        self.processor = Wav2Vec2Processor.from_pretrained(config.MODEL_DIR)
        self.model = Wav2Vec2ForCTC.from_pretrained(config.MODEL_DIR).eval()

    def hear(self, audio):
        """16 kHz audio -> the text the model heard (capital letters, no punctuation)."""
        if audio.size < config.MIN_SECONDS * config.SAMPLE_RATE:
            return ""
        inputs = self.processor(audio, sampling_rate=config.SAMPLE_RATE, return_tensors="pt")
        with self.torch.inference_mode():
            logits = self.model(inputs.input_values).logits
        ids = self.torch.argmax(logits, dim=-1)
        return self.processor.batch_decode(ids)[0].strip()
