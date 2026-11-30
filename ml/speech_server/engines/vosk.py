# VOSK (Kaldi, alphacephei.com) - small, fast, works offline. It only knows the words in its own
# dictionary, so a misread word is written as the nearest real word.

import json

import numpy as np
from vosk import KaldiRecognizer, Model, SetLogLevel

import config

SetLogLevel(-1)  # no Kaldi messages in the terminal


class Engine:
    def __init__(self, folder):
        self.model = Model(str(folder))

    def hear(self, audio):
        recognizer = KaldiRecognizer(self.model, config.SAMPLE_RATE)
        pcm = (np.clip(audio, -1, 1) * 32767).astype(np.int16).tobytes()
        recognizer.AcceptWaveform(pcm)
        return json.loads(recognizer.FinalResult()).get("text", "").strip()
