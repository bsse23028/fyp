# BENCHMARK - compares the speech models (engines/) on the same recordings, the same way the app uses them.
#
#   .venv\Scripts\python.exe bench\make_clips.py      (once: the computer-voice clips)
#   .venv\Scripts\python.exe bench\benchmark.py       (all engines whose model files are downloaded)
#   .venv\Scripts\python.exe bench\benchmark.py whisper-base.en vosk-small     (only these)
#
# Two kinds of recordings:
#   1. bench/clips/  computer voices, the right label of every word is known (right / skip / swap).
#      Each clip is checked twice: clean, and with room noise added (NOISE_SNR_DB).
#   2. debug_recordings/  real phone recordings from the app (DEBUG = True in config.py). The right
#      answer is not known, so the report only shows what every model heard, side by side.
#
# What is measured (computer voices):
#   word labels right   every word's label (correct / wrong / skipped) is the right one
#   mistakes caught     a skipped or swapped word was marked wrong or skipped (the app: "practise")
#   false alarms        a word that was read right was marked wrong or skipped (bad: the child did well)
#   seconds per check   the time to hear one recording on this computer's CPU
# The report is written to bench/RESULTS.md.

import json
import sys
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import config  # noqa: E402
import engines  # noqa: E402
from checker import label_sentence, read_audio  # noqa: E402

CLIPS = HERE / "clips"
REAL = config.HERE / "debug_recordings"
REPORT = HERE / "RESULTS.md"
NOISE_SNR_DB = 10  # the noisy copy: voice this many dB louder than the noise (lower = noisier room)
SEED = 7  # the same noise every run


def add_noise(audio, snr_db, rng):
    voice = np.sqrt(np.mean(audio ** 2)) or 1e-9
    noise = rng.standard_normal(audio.size).astype(np.float32)
    noise = np.convolve(noise, np.ones(8) / 8, mode="same")  # a softer, room-like hiss
    noise *= voice / (np.sqrt(np.mean(noise ** 2)) * 10 ** (snr_db / 20))
    return np.clip(audio + noise, -1, 1).astype(np.float32)


def load_clips():
    if not (CLIPS / "clips.json").exists():
        sys.exit("No clips yet: run  .venv\\Scripts\\python.exe bench\\make_clips.py  first.")
    clips = json.loads((CLIPS / "clips.json").read_text(encoding="utf-8"))
    rng = np.random.default_rng(SEED)
    for clip in clips:
        clip["audio"] = read_audio((CLIPS / clip["file"]).read_bytes())
        clip["noisy"] = add_noise(clip["audio"], NOISE_SNR_DB, rng)
    return clips


def load_real():
    real = []
    for audio_file in sorted(REAL.glob("*.m4a")) if REAL.exists() else []:
        words_file = audio_file.with_suffix(".json")
        if words_file.exists():
            real.append({"file": audio_file.name, "shown": json.loads(words_file.read_text(encoding="utf-8")),
                         "audio": read_audio(audio_file.read_bytes())})
    return real


def score(clips, engine, key):
    """Hears every clip (clean or noisy) and compares the labels with the right ones."""
    right = words = caught = mistakes = alarms = good = 0
    seconds = []
    for clip in clips:
        started = time.perf_counter()
        heard = engine.hear(clip[key])
        seconds.append(time.perf_counter() - started)
        got = [item["label"] for item in label_sentence(clip["shown"], heard)]
        for want, label in zip(clip["truth"], got):
            words += 1
            right += want == label
            if want == "correct":
                good += 1
                alarms += label != "correct"
            else:
                mistakes += 1
                caught += label != "correct"
    return {"right": right / words, "caught": caught / max(mistakes, 1), "alarms": alarms / max(good, 1),
            "seconds": sum(seconds) / len(seconds)}


def main():
    names = sys.argv[1:] or [name for name, (_, folder) in config.ENGINES.items() if folder.exists()]
    clips, real = load_clips(), load_real()
    print(f"{len(clips)} computer-voice clips (x2: clean + noisy), {len(real)} real recordings")

    results, heard_real = [], {}
    for name in names:
        started = time.perf_counter()
        engine = engines.load(name)
        load_seconds = time.perf_counter() - started
        engine.hear(clips[0]["audio"])  # warm up (the first check is always slower)
        clean, noisy = score(clips, engine, "audio"), score(clips, engine, "noisy")
        heard_real[name] = [engine.hear(item["audio"]) for item in real]
        results.append({"name": name, "load": load_seconds, "clean": clean, "noisy": noisy})
        print(f"{name:18} clean {clean['right']:.0%} right, {clean['caught']:.0%} caught, {clean['alarms']:.0%} alarms"
              f" | noisy {noisy['right']:.0%} / {noisy['caught']:.0%} / {noisy['alarms']:.0%}"
              f" | {clean['seconds']:.2f} s per check", flush=True)
        del engine

    write_report(results, real, heard_real, len(clips))
    print(f"Report: {REPORT}")


def pct(x):
    return f"{x:.0%}"


def write_report(results, real, heard_real, clip_count):
    lines = [
        "# Speech model benchmark (Read Along)",
        "",
        f"Made by `bench/benchmark.py` on {time.strftime('%Y-%m-%d %H:%M')}, on this computer's CPU.",
        f"{clip_count} computer-voice clips (Windows voices, adult): every sentence read right, with one word "
        f"skipped and with one word swapped. Each clip is checked clean and with room noise ({NOISE_SNR_DB} dB SNR).",
        "",
        "- **Labels right**: every word's label (correct / wrong / skipped) is the right one.",
        "- **Mistakes caught**: a skipped or swapped word was marked for practice. Higher is better.",
        "- **False alarms**: a word read right was marked for practice. Lower is better (the child did well).",
        "",
        "| Model | Labels right | Mistakes caught | False alarms | Noisy: right / caught / alarms | Seconds per check | Load (s) |",
        "|---|---|---|---|---|---|---|",
    ]
    for r in results:
        c, n = r["clean"], r["noisy"]
        lines.append(f"| {r['name']} | {pct(c['right'])} | {pct(c['caught'])} | {pct(c['alarms'])} | "
                     f"{pct(n['right'])} / {pct(n['caught'])} / {pct(n['alarms'])} | {c['seconds']:.2f} | {r['load']:.1f} |")
    if real:
        lines += ["", "## Real phone recordings (what each model heard)", "",
                  "The right answer is not known here: compare with what was really said.", ""]
        for i, item in enumerate(real):
            lines.append(f"**{item['file']}** — shown: *{' '.join(item['shown'])}*")
            lines.append("")
            for name, heard in heard_real.items():
                lines.append(f"- {name}: `{heard[i] or '(nothing)'}`")
            lines.append("")
    lines += ["## Limits", "",
              "- Computer voices are adult and very clear: real children (and accents) will score lower.",
              "- Whisper may write the expected word even when another was said (its language model), "
              "which shows up as fewer mistakes caught.", ""]
    REPORT.write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    main()
