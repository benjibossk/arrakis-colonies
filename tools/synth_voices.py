#!/usr/bin/env python3
"""Speak the voice lines that are made offline (speakers with a "local" entry in tools/voices/lines.json).

Usage:  python tools/synth_voices.py MODEL_DIR OUT_DIR [--locale fr_fr]
        python tools/build_voices.py OUT_DIR --batch local [--locale fr_fr]

MODEL_DIR holds the Piper models (<name>.onnx and <name>.onnx.json, from huggingface.co/rhasspy/piper-voices).
OUT_DIR receives one WAV per line, to keep outside the repository. No account, key or network is used.
Needs piper-tts and numpy (pip), and ffmpeg (the FFMPEG variable, or "ffmpeg" on the PATH).
Two runs do not give the same take: Piper draws noise.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from piper import PiperVoice, SynthesisConfig

LINES = Path(__file__).resolve().parent / 'voices' / 'lines.json'
RATE = 44100


def speak(voice, text, take):
    """The sentences of a line, with a pause between them."""
    ids = voice.config.speaker_id_map
    config = SynthesisConfig(speaker_id=ids[take['speaker']] if 'speaker' in take else None,
                             length_scale=take['length_scale'])
    parts, rate = [], voice.config.sample_rate
    for chunk in voice.synthesize(text, config):
        if parts:
            parts.append(np.zeros(int(take['pause'] * rate), dtype=np.int16))
        parts.append(chunk.audio_int16_array)
    return np.concatenate(parts), rate


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('models', type=Path)
    ap.add_argument('out', type=Path)
    ap.add_argument('--locale', default='en_us')
    args = ap.parse_args()
    ffmpeg = os.environ.get('FFMPEG') or shutil.which('ffmpeg')
    if not ffmpeg:
        sys.exit('ffmpeg not found: set the FFMPEG variable')
    data = json.loads(LINES.read_text(encoding='utf-8'))
    args.out.mkdir(parents=True, exist_ok=True)
    loaded = {}
    for line in data['lines']:
        take = data['voices'][line['npc']].get('local', {}).get(args.locale)
        if not take:
            continue
        name = take['model']
        if name not in loaded:
            loaded[name] = PiperVoice.load(args.models / f'{name}.onnx')
        audio, rate = speak(loaded[name], line['text'][args.locale], take)
        # lower the pitch by playing slower, then give back the speed
        pitch = take['pitch']
        target = args.out / f"{line['id']}.wav"
        subprocess.run([ffmpeg, '-hide_banner', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(rate), '-ac', '1',
                        '-i', 'pipe:0', '-af', f'asetrate={rate * pitch:.0f},aresample={RATE},atempo={1 / pitch:.4f}',
                        str(target)], input=audio.tobytes(), check=True)
        with wave.open(str(target)) as w:
            print(f"{line['id']} ({args.locale})  {w.getnframes() / w.getframerate():.1f} s")
    return 0


if __name__ == '__main__':
    sys.exit(main())
