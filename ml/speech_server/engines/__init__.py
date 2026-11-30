# ENGINES - one file per speech model. Each has a class with the same two parts:
#   Engine(folder)        loads the model once (takes a few seconds)
#   engine.hear(audio)    16 kHz mono float32 numbers -> the text it heard ("the cat sat")
# load(name) picks the model by its name in config.ENGINES.

import importlib

import config


def load(name=None):
    name = name or config.ENGINE
    if name not in config.ENGINES:
        raise ValueError(f"Unknown engine {name!r}. Choose one of: {', '.join(config.ENGINES)}")
    kind, folder = config.ENGINES[name]
    if not folder.exists():
        raise FileNotFoundError(f"The model files for {name} are missing: {folder} (see README.md)")
    engine = importlib.import_module(f"engines.{kind}").Engine(folder)
    engine.name = name
    return engine
