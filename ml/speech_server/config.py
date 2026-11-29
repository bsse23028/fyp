# CONFIG - every number of the speech service, each with a comment. Change them here only.

from pathlib import Path

HERE = Path(__file__).resolve().parent

PORT = 5005  # the port the speech service listens on (the Node backend talks to it here)
HOST = "127.0.0.1"  # only this computer can reach it; the phone goes through the Node backend

MODEL_DIR = HERE / "models" / "wav2vec2-base-960h"  # the downloaded model files

SAMPLE_RATE = 16000  # the model expects 16,000 audio samples per second
MAX_SECONDS = 20  # longer recordings are refused (a sentence takes a few seconds)
MAX_UPLOAD_MB = 5  # bigger uploads are refused before they are read
MAX_WORDS = 40  # a sentence with more words than this is refused
MIN_SECONDS = 0.3  # shorter than this counts as "nothing was said"

# Forgiving match: the model writes words by their sound and often slips one letter ("kat" for
# "cat"), which would wrongly mark a correct word. These two numbers decide how forgiving it is.
SPELLING_SLIPS = 1  # letters that may differ and the word still counts as correct (0 = exact)
SLIP_MIN_LETTERS = 3  # only words at least this long get that slack ("on", "is", "a" must match)
