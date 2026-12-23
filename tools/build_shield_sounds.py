#!/usr/bin/env python3
"""Synthesize the Holtzman shield sounds and textures (original material, fixed seed).

Usage:  FFMPEG=/path/to/ffmpeg python tools/build_shield_sounds.py
Needs numpy and ffmpeg (FFMPEG, or "ffmpeg" on the PATH). Sounds are mono so that the game can place them.
"""
import os
import struct
import subprocess
import zlib

import numpy as np

ASSETS = os.path.join(os.path.dirname(__file__), '..', 'mods-src', 'dune-pillards', 'src', 'main', 'resources',
                      'assets', 'dune_pillards')
SR = 44100
RNG = np.random.default_rng(10191)


def time(seconds):
    return np.arange(int(seconds * SR)) / SR


def noise(n, low, high):
    """Band-limited noise built in the frequency domain: it repeats exactly every n samples."""
    f = np.fft.rfftfreq(n, 1 / SR)
    gain = 1 / (1 + (f / high) ** 4) * (f / (f + low)) ** 2
    spectrum = gain * np.exp(2j * np.pi * RNG.random(len(f)))
    x = np.fft.irfft(spectrum, n)
    return x / np.abs(x).max()


def tone(t, freq):
    """Sine following a frequency that may vary over time."""
    return np.sin(2 * np.pi * np.cumsum(np.broadcast_to(freq, t.shape)) / SR)


def hum(t, pitch=1.0):
    """The body of the shield: low partials, a slow throb, a rough buzz and a little grain.
    Every frequency is a multiple of 1/3 Hz, so three seconds loop without a seam."""
    partials = ((52, .9), (86, 1.0), (116, .7), (172, .35), (232, .22), (348, .08))
    x = sum(a * tone(t, f * pitch) for f, a in partials) / 3
    x *= 1 + .28 * tone(t, 7) + .12 * tone(t, 43)
    grain = noise(len(t), 150, 800) * (.6 + .4 * tone(t, 29)) ** 2
    return x + .35 * grain


def ramp(t, attack, release):
    return np.minimum(1, t / attack) * np.minimum(1, (t[-1] - t) / release)


def sounds():
    t = time(3)
    yield 'loop', hum(t), .5

    t = time(1.1)
    rise = .35 + .65 * np.minimum(1, t / .35)
    x = hum(t, rise) + 1.1 * noise(len(t), 300, 2500) * np.exp(-t / .12) + .25 * tone(t, 200 + 900 * rise) * np.exp(-t / .25)
    yield 'on', x * ramp(t, .02, .5), .8

    t = time(.55)
    x = 1.2 * tone(t, 45 + 60 * np.exp(-t / .05)) * np.exp(-t / .14)
    x += noise(len(t), 500, 3500) * np.exp(-t / .045) + .6 * noise(len(t), 120, 700) * np.exp(-t / .16)
    x += .5 * hum(t, 1.4) * np.exp(-t / .2)
    yield 'hit', x * ramp(t, .003, .1), .9

    t = time(1.0)
    grind = (.5 + .5 * tone(t, 89)) ** 2
    whine = tone(t, 700 + 1100 * t) * .22 + tone(t, 1040 + 1500 * t) * .12
    x = hum(t, 1 + .6 * t) * .7 + (noise(len(t), 400, 4000) + whine) * grind
    yield 'pierce', x * ramp(t, .12, .35), .8

    t = time(.8)
    fall = .25 + .75 * np.exp(-t / .22)
    x = hum(t, fall) + .2 * tone(t, 900 * fall)
    yield 'off', x * np.exp(-t / .3) * ramp(t, .01, .15), .7


def png(path, pixels):
    h, w, _ = pixels.shape
    raw = b''.join(b'\0' + pixels[y].tobytes() for y in range(h))

    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))

    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


def textures():
    # tiling noise: the shell shimmers as it scrolls
    y, x = np.mgrid[0:32, 0:32] / 32 * 2 * np.pi
    wave = np.sin(2 * x + 3 * y) + np.sin(5 * x - 2 * y) + np.sin(x + 7 * y)
    shell = np.full((32, 32, 4), 255, np.uint8)
    shell[..., 3] = np.clip(205 + 14 * wave + RNG.integers(-12, 12, (32, 32)), 0, 255)
    png(os.path.join(ASSETS, 'textures', 'entity', 'shield.png'), shell)
    # empty slot icon: a ring, grey like the other Curios slots
    y, x = np.mgrid[0:16, 0:16] - 7.5
    r = np.hypot(x, y)
    icon = np.zeros((16, 16, 4), np.uint8)
    icon[(r > 4.5) & (r < 6.5)] = (85, 85, 85, 255)
    icon[r < 2] = (85, 85, 85, 255)
    png(os.path.join(ASSETS, 'textures', 'slot', 'holtzman.png'), icon)


def main():
    ffmpeg = os.environ.get('FFMPEG', 'ffmpeg')
    out = os.path.join(ASSETS, 'sounds', 'shield')
    os.makedirs(out, exist_ok=True)
    for name, x, peak in sounds():
        data = (x / np.abs(x).max() * peak * 32767).astype('<i2').tobytes()
        subprocess.run([ffmpeg, '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-',
                        '-c:a', 'libvorbis', '-q:a', '4', '-map_metadata', '-1', os.path.join(out, name + '.ogg')],
                       input=data, check=True)
        print(name, f'{len(x) / SR:.2f} s', f'seam {abs(x[0] - x[-1]) / np.abs(x).max():.3f}',
              f'largest step {np.abs(np.diff(x)).max() / np.abs(x).max():.3f}')
    textures()


if __name__ == '__main__':
    main()
