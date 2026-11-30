# Speech server (Read Along speech check)

A small Python web service on the PC. It gets a recording plus the sentence the app showed, and
answers with one label per word: `correct`, `wrong` or `skipped`.

- Model: chosen with `ENGINE` in `config.py`. Default `wav2vec2-base` = `facebook/wav2vec2-base-960h`
  (English, adult read speech; not trained on children). Others to compare: Whisper (tiny.en, base.en,
  small.en via faster-whisper) and Vosk (small, lgraph). Each model is one small file in `engines/`.
- The recording is checked in memory and **never saved**, unless `DEBUG = True` in `config.py`
  (then a copy goes to `debug_recordings\`, ignored by Git, for testing; switch it off when done).
- It listens on `127.0.0.1:5005` only. The phone will reach it through the Node backend (step 3).
- All numbers are in `config.py` (port, limits, and how forgiving the word match is).
- The word rules are in `../read_along_test/scripts/matching.py` (with its own tests).

## Set up (once)
From `D:\fyp\ml\speech_server`, with Python 3.13:

```powershell
py -3.13 -m venv .venv
.venv\Scripts\python.exe -m pip install torch --index-url https://download.pytorch.org/whl/cpu
.venv\Scripts\python.exe -m pip install transformers fastapi uvicorn python-multipart av numpy
```

Download the model files (`config.json`, `preprocessor_config.json`, `tokenizer_config.json`,
`special_tokens_map.json`, `vocab.json`, `model.safetensors`) from
https://huggingface.co/facebook/wav2vec2-base-960h into `models\wav2vec2-base-960h\`.
`.venv\` and `models\` are ignored by Git.

Other models (only for comparing, or to switch `ENGINE`):

```powershell
.venv\Scripts\python.exe -m pip install faster-whisper vosk
```
- Whisper: `Systran/faster-whisper-tiny.en`, `-base.en`, `-small.en` from Hugging Face into
  `models\whisper-tiny.en\` (and so on).
- Vosk: `vosk-model-small-en-us-0.15` and `vosk-model-en-us-0.22-lgraph` from https://alphacephei.com/vosk/models,
  unzipped into `models\`.

## Run
```powershell
.venv\Scripts\python.exe server.py
```
Ready when it prints `Uvicorn running on http://127.0.0.1:5005`. Check: http://127.0.0.1:5005/health

With another model (names in `config.py` ENGINES; the default is `wav2vec2-base`):
```powershell
$env:SPEECH_ENGINE = "whisper-base.en"; .venv\Scripts\python.exe server.py
```
It prints `Speech model: whisper-base.en` at the start. The app needs no change.

## Test
- Word labels, no model needed: `.venv\Scripts\python.exe test_checker.py`
- End to end with the Windows computer voice (service running, second window):
  `powershell -ExecutionPolicy Bypass -File smoke_test.ps1`
  This only shows the pieces work. It says nothing about how well children are understood.

## Compare the models (benchmark)
```powershell
.venv\Scripts\python.exe bench\make_clips.py     # once: 135 computer-voice clips with known answers
.venv\Scripts\python.exe bench\benchmark.py      # every downloaded model; or name some: bench\benchmark.py vosk-small
```
The report goes to `bench\RESULTS.md`: labels right, mistakes caught, false alarms (clean and with noise),
speed, and what each model heard on the real phone recordings in `debug_recordings\` (when `DEBUG = True`).

## Known limits
- English only. Numbers written as digits ("2") will not match the spoken word ("two").
- The forgiving match (`SPELLING_SLIPS`) accepts one-letter slips, so a mistake that is one letter
  away ("bad" for "bed") is not caught. Set it to 0 for exact matching.
- Accuracy for children, Pakistani accents and noisy rooms is untested.
