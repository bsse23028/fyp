# MAKE CLIPS - builds the benchmark recordings with the Windows computer voices (run once).
#
#   .venv\Scripts\python.exe bench\make_clips.py
#
# For each chosen Read Along sentence (src/modules/english/data/readingTopics.json) the voices read it
# three ways, so the right answer for every word is known:
#   right    the sentence as shown                       -> every word correct
#   skip     one word left out                           -> that word skipped
#   swap     one word replaced by another real word      -> that word wrong
# Voices: every installed Windows voice (David, Zira, Hazel ...). The clips go to bench/clips/
# (ignored by Git) with clips.json, which holds what was shown, what was said and the right labels.
# A computer voice is an ADULT voice: this compares the models fairly, but says little about children.

import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import config  # noqa: E402

sys.path.insert(0, str(config.HERE.parent / "read_along_test" / "scripts"))
from matching import label_words, split_words  # noqa: E402

TOPICS = config.HERE.parents[1] / "src" / "modules" / "english" / "data" / "readingTopics.json"
CLIPS = HERE / "clips"
SENTENCES_PER_LEVEL = 1  # from every topic: this many easy, medium and hard sentences
RATE = -1  # Windows voice speed (-10 slow ... 10 fast); -1 = a little slower, like careful reading
SWAPS = ["bat", "pen", "big", "sun", "top", "fish", "tree", "book", "ball", "milk"]  # the wrong words


def pick_sentences():
    topics = json.loads(TOPICS.read_text(encoding="utf-8"))
    chosen = []
    for topic in topics:
        for level in ("easy", "medium", "hard"):
            for sentence in topic["levels"].get(level, [])[:SENTENCES_PER_LEVEL]:
                chosen.append({"topic": topic["id"], "level": level, "words": sentence["words"]})
    return chosen


def variants(words):
    """The sentence read right, with a word skipped and with a word swapped (the longest middle word)."""
    plain = [w for w in (split_words(" ".join(words)))]
    middle = max(range(1, len(plain)), key=lambda i: len(plain[i])) if len(plain) > 1 else 0
    swap = next(s for s in SWAPS if s not in plain)
    yield "right", plain
    yield "skip", plain[:middle] + plain[middle + 1:]
    yield "swap", plain[:middle] + [swap] + plain[middle + 1:]


def main():
    CLIPS.mkdir(exist_ok=True)
    voices = subprocess.run(
        ["powershell", "-NoProfile", "-Command",
         "Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer)"
         ".GetInstalledVoices() | % { $_.VoiceInfo.Name }"],
        capture_output=True, text=True, check=True).stdout.split("\n")
    voices = [v.strip() for v in voices if v.strip()]

    clips, jobs = [], []
    for n, sentence in enumerate(pick_sentences()):
        shown = split_words(" ".join(sentence["words"]))
        for kind, said in variants(sentence["words"]):
            truth = label_words(shown, said)
            for voice in voices:
                name = f"{n:02d}-{kind}-{voice.split()[1].lower()}.wav"
                clips.append({"file": name, "topic": sentence["topic"], "level": sentence["level"], "kind": kind,
                              "voice": voice, "shown": sentence["words"], "said": " ".join(said), "truth": truth})
                jobs.append({"file": str(CLIPS / name), "voice": voice, "text": " ".join(said)})

    plan = CLIPS / "_plan.json"
    plan.write_text(json.dumps(jobs), encoding="utf-8")
    script = (
        "Add-Type -AssemblyName System.Speech; $jobs = Get-Content -Raw -Encoding UTF8 '" + str(plan) + "' | ConvertFrom-Json; "
        "foreach ($j in $jobs) { $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SelectVoice($j.voice); "
        f"$s.Rate = {RATE}; $s.SetOutputToWaveFile($j.file); $s.Speak($j.text); $s.Dispose() }}"
    )
    subprocess.run(["powershell", "-NoProfile", "-Command", script], check=True)
    plan.unlink()
    (CLIPS / "clips.json").write_text(json.dumps(clips, indent=1), encoding="utf-8")
    print(f"{len(clips)} clips ({len(voices)} voices) in {CLIPS}")


if __name__ == "__main__":
    main()
