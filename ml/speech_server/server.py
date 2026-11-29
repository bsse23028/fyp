# SPEECH SERVER - the Read Along speech check, as a small web service on this computer.
#
#   GET  /health   -> { ok: true }   (is the service running and the model loaded?)
#   POST /check    form fields:
#                    audio     the recording (.m4a from the phone, or .wav)
#                    words     the sentence as a JSON list, exactly as the app shows it:
#                              ["The","cat","sat."]
#                    language  "en" (English only for now)
#                  -> { heard: "THE CAT SAT", words: [ { word: "The", label: "correct" }, ... ] }
#
# Labels: correct | wrong | skipped. The recording is checked in memory and never saved.
# Only the Node backend should call this (it listens on 127.0.0.1, see config.py).
#
# Start it (from ml/speech_server):   .venv\Scripts\python.exe server.py

import json
import time
from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI, File, Form, HTTPException, UploadFile

import config
from checker import AudioError, Checker, label_sentence, read_audio

checker = None  # loaded at start-up


@asynccontextmanager
async def lifespan(app):
    global checker
    checker = Checker()  # load the model once, before the first request
    yield


app = FastAPI(title="KidBuddy speech check", lifespan=lifespan)


@app.get("/health")
def health():
    return {"ok": checker is not None}


@app.post("/check")
async def check(audio: UploadFile = File(...), words: str = Form(...), language: str = Form("en")):
    if language != "en":
        raise HTTPException(400, "Only English can be checked for now.")
    try:
        expected = json.loads(words)
    except ValueError:
        raise HTTPException(400, "words must be a JSON list of words.")
    if not isinstance(expected, list) or not expected or not all(isinstance(w, str) for w in expected):
        raise HTTPException(400, "words must be a JSON list of words.")
    if len(expected) > config.MAX_WORDS:
        raise HTTPException(400, f"A sentence can have at most {config.MAX_WORDS} words.")

    data = await audio.read(config.MAX_UPLOAD_MB * 1024 * 1024 + 1)
    if len(data) > config.MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(413, f"The recording is bigger than {config.MAX_UPLOAD_MB} MB.")

    started = time.perf_counter()
    try:
        samples = read_audio(data)
    except AudioError as error:
        raise HTTPException(400, str(error))
    finally:
        del data  # the recording is never kept

    heard = checker.hear(samples)
    return {
        "heard": heard,
        "words": label_sentence(expected, heard),
        "seconds": round(time.perf_counter() - started, 2),
    }


if __name__ == "__main__":
    uvicorn.run(app, host=config.HOST, port=config.PORT)
