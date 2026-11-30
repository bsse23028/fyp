# WAV2VEC2 (facebook/wav2vec2-base-960h) - writes letters by their sound, frame by frame (CTC).
# No language model: it does not "fix" a wrong word into the expected one, which is good for reading checks.

import torch
from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor

import config


class Engine:
    def __init__(self, folder):
        self.processor = Wav2Vec2Processor.from_pretrained(folder)
        self.model = Wav2Vec2ForCTC.from_pretrained(folder).eval()

    def hear(self, audio):
        inputs = self.processor(audio, sampling_rate=config.SAMPLE_RATE, return_tensors="pt")
        with torch.inference_mode():
            logits = self.model(inputs.input_values).logits
        ids = torch.argmax(logits, dim=-1)
        return self.processor.batch_decode(ids)[0].strip()
