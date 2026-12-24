"""Music of the pack: converts the source tracks and writes sounds.json.

    python tools/build_music.py [folder with the .mp3 files]

A source is named after its number in the brief ("07 Arrakis le jour.mp3",
or "25 - 07 Arrakis le jour.mp3" in a Suno archive). Two files with the same number are two
versions of the same track: the game picks one at random. Without a folder, only sounds.json is rebuilt from the .ogg files.
Then run tools/sync_pack_kubejs.py. Needs ffmpeg (PATH or the FFMPEG variable). Only the volume is lowered, the dynamics are untouched.
"""
import json
import os
import re
import subprocess
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'server/kubejs/assets/dune_music'
# number: (event read by Musique.java, loudness in LUFS)
TRACKS = {
    1: ('house_atreides', -20), 2: ('house_harkonnen', -20), 3: ('house_corrino', -20),
    4: ('house_fremen', -20), 5: ('house_smugglers', -20), 6: ('house_bene_gesserit', -20),
    7: ('arrakis_day', -22), 8: ('arrakis_night', -22), 9: ('caladan', -22), 10: ('giedi_prime', -22), 11: ('kaitain', -22),
    12: ('menu', -18), 13: ('worm', -16), 14: ('ride', -17), 15: ('combat', -18), 16: ('trance', -20),
    17: ('victory', -18), 18: ('defeat', -20), 19: ('building', -22),
    20: ('storm', -18), 21: ('credits', -18),
    22: ('sietch', -22), 23: ('arrakeen', -22), 24: ('salusa_secundus', -22), 25: ('wallach_ix', -22), 26: ('voyage', -20),
    27: ('harvest', -19), 28: ('flight', -18), 29: ('duel', -18), 30: ('funeral', -20), 31: ('council', -20),
}


def loudness(ffmpeg, src):
    log = subprocess.run([ffmpeg, '-hide_banner', '-nostats', '-i', str(src), '-vn', '-af', 'ebur128', '-f', 'null', '-'],
                         capture_output=True, text=True, encoding='utf8', errors='replace').stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', log)[-1])


def convert(folder):
    ffmpeg = os.environ.get('FFMPEG', 'ffmpeg')
    found = {}
    for src in sorted(Path(folder).glob('*.mp3')):
        m = re.match(r'(?:\d\d - )?(\d\d) (?!- )', src.name)
        if m and int(m[1]) in TRACKS:
            found.setdefault(int(m[1]), []).append(src)
    (OUT / 'sounds').mkdir(parents=True, exist_ok=True)
    for number, sources in found.items():
        event, target = TRACKS[number]
        for old in (OUT / 'sounds').glob(f'{event}_[0-9].ogg'):
            old.unlink()
        for i, src in enumerate(sources, 1):
            gain = min(0, target - loudness(ffmpeg, src))
            dst = OUT / 'sounds' / f'{event}_{i}.ogg'
            subprocess.run([ffmpeg, '-v', 'error', '-y', '-i', str(src), '-vn', '-map_metadata', '-1',
                            '-af', f'volume={gain:.2f}dB', '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '3',
                            '-metadata', 'comment=AI-generated music (Suno)', str(dst)], check=True)
            print(f'{dst.name}  {gain:+.1f} dB  {dst.stat().st_size / 1e6:.1f} MB  <- {src.name}')


def index():
    events = {}
    for ogg in sorted((OUT / 'sounds').glob('*.ogg')):
        event = re.sub(r'_\d+$', '', ogg.stem)
        events.setdefault(event, {'sounds': []})['sounds'].append({'name': f'dune_music:{ogg.stem}', 'stream': True})
    (OUT / 'sounds.json').write_text(json.dumps(events, indent=2) + '\n', encoding='utf8', newline='\n')
    print(len(events), 'events:', ', '.join(events))


if len(sys.argv) > 1:
    convert(sys.argv[1])
index()
