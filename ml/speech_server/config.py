# CONFIG - every number of the speech service, each with a comment. Change them here only.

import os
from pathlib import Path

HERE = Path(__file__).resolve().parent

PORT = 5005  # the port the speech service listens on (the Node backend talks to it here)
HOST = "127.0.0.1"  # only this computer can reach it; the phone goes through the Node backend

# ----- the speech model -----
# ENGINE = which model the server uses. Every model is a small file in engines/ with the same job:
# 16 kHz audio -> the text it heard. benchmark.py compares all of them on the same recordings.
# To try another one without changing this file, start the server with SPEECH_ENGINE set:
#   $env:SPEECH_ENGINE = "whisper-base.en"; .venv\Scripts\python.exe server.py
ENGINE = os.environ.get("SPEECH_ENGINE", "wav2vec2-base")

MODELS = HERE / "models"  # the downloaded model files (ignored by Git)
ENGINES = {
    # name: (kind = the file in engines/, folder of the model files)
    "wav2vec2-base": ("wav2vec2", MODELS / "wav2vec2-base-960h"),  # facebook/wav2vec2-base-960h, 360 MB
    "whisper-tiny.en": ("whisper", MODELS / "whisper-tiny.en"),  # Systran/faster-whisper-tiny.en, 75 MB
    "whisper-base.en": ("whisper", MODELS / "whisper-base.en"),  # Systran/faster-whisper-base.en, 140 MB
    "whisper-small.en": ("whisper", MODELS / "whisper-small.en"),  # Systran/faster-whisper-small.en, 460 MB
    "vosk-small": ("vosk", MODELS / "vosk-model-small-en-us-0.15"),  # alphacephei, 70 MB
    "vosk-lgraph": ("vosk", MODELS / "vosk-model-en-us-0.22-lgraph"),  # alphacephei, 205 MB
}

WHISPER_BEAM_SIZE = 5  # how many guesses Whisper keeps while decoding (1 = fastest, 5 = usual)

SAMPLE_RATE = 16000  # the model expects 16,000 audio samples per second
MAX_SECONDS = 20  # longer recordings are refused (a sentence takes a few seconds)
MAX_UPLOAD_MB = 5  # bigger uploads are refused before they are read
MAX_WORDS = 40  # a sentence with more words than this is refused
MIN_SECONDS = 0.3  # shorter than this counts as "nothing was said"

# Forgiving match: the model writes words by their sound and often slips one letter ("kat" for
# "cat"), which would wrongly mark a correct word. These two numbers decide how forgiving it is.
SPELLING_SLIPS = 1  # letters that may differ and the word still counts as correct (0 = exact)
SLIP_MIN_LETTERS = 3  # only words at least this long get that slack ("on", "is", "a" must match)

# Debugging only: True = print what was expected and heard, and keep each recording in
# debug_recordings/ (ignored by Git) so it can be checked again. Set to False when done.
DEBUG = False
DEBUG_DIR = HERE / "debug_recordings"
