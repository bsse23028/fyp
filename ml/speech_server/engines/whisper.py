# WHISPER (OpenAI, run with faster-whisper on the CPU) - a large model that writes whole sentences.
# It has a strong language model inside: it may write what SHOULD have been said ("bird" when the child
# said "bed"), so it can miss reading mistakes. No prompt with the sentence is given, so it is not helped.

from faster_whisper import WhisperModel

import config


class Engine:
    def __init__(self, folder):
        self.model = WhisperModel(str(folder), device="cpu", compute_type="int8")

    def hear(self, audio):
        segments, _ = self.model.transcribe(
            audio,
            language="en",
            beam_size=config.WHISPER_BEAM_SIZE,
            condition_on_previous_text=False,
            without_timestamps=True,
            vad_filter=False,
        )
        return " ".join(segment.text.strip() for segment in segments).strip()
