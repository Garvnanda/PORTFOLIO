"""Speaks a line into public/audio/voice/<name>.wav, filtered like a radio.

Uses Piper, which runs offline. The voice the callouts were made with is
en_US-ljspeech-medium: its training data (LJ Speech) is public domain, so the
output needs no credit line.

    pip install piper-tts
    # .onnx and .onnx.json from huggingface.co/rhasspy/piper-voices (en/en_US/ljspeech/medium)
    python scripts/build-voice.py <voice.onnx> <name> "the line"

For an ATC line, run it once per line and set `audio: '<name>'` beside that
line's text in src/content/radio.ts.
"""
import sys
import wave

import numpy as np
from piper import PiperVoice

LOW, HIGH = 320, 3300  # Hz, the band an airband radio actually passes
DRIVE = 2.2  # soft clipping: a carbon mic, not a studio
HISS = 0.006

voice_path, name, text = sys.argv[1:4]
voice = PiperVoice.load(voice_path)
chunks = list(voice.synthesize(text))
rate = chunks[0].sample_rate
x = np.concatenate([c.audio_float_array for c in chunks])

spectrum = np.fft.rfft(x)
freq = np.fft.rfftfreq(len(x), 1 / rate)
spectrum *= 1 / (1 + (LOW / np.maximum(freq, 1)) ** 6) / (1 + (freq / HIGH) ** 8)
x = np.fft.irfft(spectrum, len(x))
x = np.tanh(x / np.abs(x).max() * DRIVE) + np.random.default_rng(1).normal(0, HISS, len(x))
x = x / np.abs(x).max() * 0.85

path = f"public/audio/voice/{name}.wav"
with wave.open(path, "wb") as out:
    out.setnchannels(1)
    out.setsampwidth(2)
    out.setframerate(rate)
    out.writeframes((x * 32767).astype("<i2").tobytes())
print(path, f"{len(x) / rate:.2f}s")
