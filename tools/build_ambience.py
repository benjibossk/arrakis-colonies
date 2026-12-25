#!/usr/bin/env python3
"""Synthesize the ambience of every planet and bind it to the biomes (original material, fixed seed).

Usage:  FFMPEG=/path/to/ffmpeg python tools/build_ambience.py [--bind]
Loops are built in the frequency domain, so they repeat without a seam. --bind only rewrites the biomes.
"""
import glob
import json
import os
import subprocess
import sys

import numpy as np

ROOT = os.path.join(os.path.dirname(__file__), '..', 'server', 'kubejs')
OUT = os.path.join(ROOT, 'assets', 'dune_ambience')
SR = 44100
LOOP = 24  # seconds
N = LOOP * SR
T = np.arange(N) / SR

# biome prefix -> loop, occasional sound, chance per tick
BIOMES = {
    'erg': ('arrakis_sand', 'gust', 0.0012), 'deep_desert': ('arrakis_sand', 'gust', 0.0018),
    'salt_flats': ('arrakis_sand', 'gust', 0.0008), 'shield_wall': ('arrakis_rock', 'gust', 0.0008),
    'polar_cap': ('arrakis_ice', 'gust', 0.0010),
    'caladan_coast': ('caladan_sea', None, 0), 'caladan_ocean': ('caladan_sea', None, 0),
    'caladan_deep_ocean': ('caladan_sea', None, 0), 'caladan_': ('caladan_land', None, 0),
    'giedi_': ('giedi', 'groan', 0.0008), 'salusa_': ('salusa', 'thunder', 0.0007), 'kaitain_': ('kaitain', None, 0),
    'wallach_': ('wallach', None, 0), 'enfeil_': ('enfeil', 'gust', 0.0006),
}


def noise(rng, n, low, high, slope=0.0):
    """Band-limited noise that repeats exactly every n samples."""
    f = np.fft.rfftfreq(n, 1 / SR)
    g = 1 / (1 + (f / high) ** 4) * (f / (f + low)) ** 2 * np.maximum(f, 20) ** -slope
    x = np.fft.irfft(g * np.exp(2j * np.pi * rng.random(len(f))), n)
    return x / x.std()


def swell(rng, depth, cycles):
    """Slow random movement between 1 - depth and 1, periodic over the loop."""
    x = sum(np.sin(2 * np.pi * (k * T / LOOP + rng.random())) / np.sqrt(k) for k in range(1, cycles + 1))
    x = (x - x.min()) / (x.max() - x.min())
    return 1 - depth + depth * x


def howl(rng, freq, width):
    """A wind that whistles around rock: a narrow band whose strength wanders."""
    return band(rng, freq, width) * swell(rng, 1.0, 7) ** 2


def band(rng, freq, width):
    f = np.fft.rfftfreq(N, 1 / SR)
    x = np.fft.irfft(np.exp(-((f - freq) / width) ** 2) * np.exp(2j * np.pi * rng.random(len(f))), N)
    return x / x.std()


def hum(freq):
    f = round(freq * LOOP) / LOOP  # whole number of turns in the loop
    return np.sin(2 * np.pi * f * T)


def side(name, rng):
    """One channel of a loop."""
    wind = lambda lo, hi, depth, c: noise(rng, N, lo, hi, 0.5) * swell(rng, depth, c)
    if name == 'arrakis_sand':
        grains = noise(rng, N, 3000, 9000) * swell(rng, 0.9, 9) ** 2
        return wind(60, 420, 0.6, 5) + 0.16 * grains
    if name == 'arrakis_rock':
        return wind(60, 350, 0.6, 5) + 0.30 * howl(rng, 330, 35) + 0.18 * howl(rng, 520, 45)
    if name == 'arrakis_ice':
        return 0.8 * wind(120, 700, 0.6, 6) + 0.22 * howl(rng, 760, 60)
    if name == 'caladan_sea':
        # three breakers per loop, foam later than the body of the wave
        roll = lambda late: (0.5 + 0.5 * np.sin(2 * np.pi * (3 * T / LOOP - late))) ** 3
        return 0.4 * wind(50, 500, 0.3, 4) + noise(rng, N, 80, 900, 0.4) * roll(0) + 0.4 * noise(rng, N, 1200, 6000) * roll(0.12)
    if name == 'caladan_land':
        leaves = noise(rng, N, 1500, 5000) * swell(rng, 0.9, 6) ** 2
        return 0.7 * wind(80, 500, 0.6, 4) + 0.22 * leaves
    if name == 'giedi':
        engine = hum(48) + 0.5 * hum(96.5) + 0.25 * hum(144) + 0.12 * hum(217)
        return 0.9 * engine * (0.75 + 0.25 * hum(1.5)) + 0.5 * wind(40, 260, 0.4, 4)
    if name == 'salusa':
        return wind(50, 520, 0.7, 7) + 0.20 * noise(rng, N, 2000, 8000) + 0.18 * howl(rng, 410, 40)
    if name == 'kaitain':
        return 0.8 * wind(120, 700, 0.5, 4) + 0.10 * noise(rng, N, 2500, 7000) * swell(rng, 0.8, 5)
    if name == 'wallach':
        return wind(50, 380, 0.7, 4) + 0.16 * howl(rng, 280, 25)
    if name == 'enfeil':
        roll = (0.5 + 0.5 * np.sin(2 * np.pi * 2 * T / LOOP)) ** 2
        return wind(40, 300, 0.6, 6) + 0.6 * noise(rng, N, 60, 700, 0.4) * roll
    raise ValueError(name)


def once(name, rng):
    """One channel of a sound heard now and then."""
    n = {'gust': 7, 'groan': 6, 'thunder': 8}[name] * SR
    t = np.arange(n) / SR
    x = t / t[-1]
    fade = np.minimum(1, (1 - x) / 0.15)
    if name == 'gust':
        return (noise(rng, n, 80, 600, 0.5) + 0.25 * noise(rng, n, 2500, 8000)) * np.sin(np.pi * x) ** 2
    if name == 'groan':
        bend = np.cumsum(70 + 18 * np.sin(2 * np.pi * 0.21 * t)) / SR
        metal = sum(np.sin(2 * np.pi * bend * k) / k for k in (1, 2.76, 5.4))
        return (metal + 0.5 * noise(rng, n, 60, 400, 0.5)) * np.sin(np.pi * x) ** 1.5
    roll = np.exp(-t / 2.2) * np.minimum(1, t / 0.25) + 0.6 * np.exp(-((t - 2.4) / 0.9) ** 2)
    return noise(rng, n, 25, 160, 0.6) * roll * fade


# loudness of the file (RMS for the loops, peak for the others): the ambience stays under the game
LEVEL = {'giedi': 0.06, 'salusa': 0.08, 'kaitain': 0.035, 'caladan_land': 0.045}


def encode(name, x):
    os.makedirs(os.path.join(OUT, 'sounds'), exist_ok=True)
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run([os.environ.get('FFMPEG', 'ffmpeg'), '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2',
                    '-i', '-', '-c:a', 'libvorbis', '-q:a', '1', '-map_metadata', '-1', '-fflags', '+bitexact',
                    '-flags:a', '+bitexact', os.path.join(OUT, 'sounds', name + '.ogg')], input=pcm, check=True)


def build():
    loops = sorted({b[0] for b in BIOMES.values()})
    events = {}
    for i, name in enumerate(loops):
        rng = np.random.default_rng(10191 + i)
        common, left, right = side(name, rng), side(name, rng), side(name, rng)
        x = np.stack([common + 0.6 * left, common + 0.6 * right], axis=1)
        encode(name, x / x.std() * LEVEL.get(name, 0.055))
        events[name] = {'sounds': [{'name': 'dune_ambience:' + name, 'stream': True}]}
    for i, name in enumerate(('gust', 'groan', 'thunder')):
        events[name] = {'sounds': []}
        for take in (1, 2):
            rng = np.random.default_rng(1965 + 10 * i + take)
            x = np.stack([once(name, rng), once(name, rng)], axis=1)
            encode(f'{name}_{take}', x / np.abs(x).max() * 0.35)
            events[name]['sounds'].append('dune_ambience:%s_%d' % (name, take))
    with open(os.path.join(OUT, 'sounds.json'), 'w', encoding='utf8', newline='\n') as f:
        f.write(json.dumps(events, indent=2) + '\n')


def bind():
    for path in glob.glob(os.path.join(ROOT, 'data', 'dune', 'worldgen', 'biome', '*.json')):
        biome = os.path.basename(path)[:-5]
        key = biome if biome in BIOMES else next(k for k in BIOMES if k.endswith('_') and biome.startswith(k))
        loop, extra, chance = BIOMES[key]
        data = json.load(open(path, encoding='utf8'))
        data['effects']['ambient_sound'] = {'sound_id': 'dune_ambience:' + loop}
        if extra:
            data['effects']['additions_sound'] = {'sound': {'sound_id': 'dune_ambience:' + extra}, 'tick_chance': chance}
        with open(path, 'w', encoding='utf8', newline='\n') as f:
            f.write(json.dumps(data, indent=1, ensure_ascii=False) + '\n')


if __name__ == '__main__':
    if '--bind' not in sys.argv:
        build()
    bind()
