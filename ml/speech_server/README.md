# Speech server (Read Along speech check)

A small Python web service on the PC. It gets a recording plus the sentence the app showed, and
answers with one label per word: `correct`, `wrong` or `skipped`.

- Model: `facebook/wav2vec2-base-960h` (English, adult read speech; not trained on children).
- The recording is checked in memory and **never saved**.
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

## Run
```powershell
.venv\Scripts\python.exe server.py
```
Ready when it prints `Uvicorn running on http://127.0.0.1:5005`. Check: http://127.0.0.1:5005/health

## Test
- Word labels, no model needed: `.venv\Scripts\python.exe test_checker.py`
- End to end with the Windows computer voice (service running, second window):
  `powershell -ExecutionPolicy Bypass -File smoke_test.ps1`
  This only shows the pieces work. It says nothing about how well children are understood.

## Known limits
- English only. Numbers written as digits ("2") will not match the spoken word ("two").
- The forgiving match (`SPELLING_SLIPS`) accepts one-letter slips, so a mistake that is one letter
  away ("bad" for "bed") is not caught. Set it to 0 for exact matching.
- Accuracy for children, Pakistani accents and noisy rooms is untested.
