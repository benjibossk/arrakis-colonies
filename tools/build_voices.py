#!/usr/bin/env python3
"""Put the NPC voice lines of tools/voices/lines.json into the game.

Usage:  python tools/build_voices.py --dry-run [--batch all] [--locale fr_fr]
        python tools/build_voices.py AUDIO_DIR [--batch all] [--locale fr_fr] [--partial]

AUDIO_DIR holds one file per line, named after its id (fremen_naib.sietch.naib_rider.mp3; mp3, wav, ogg or flac).
Each file becomes a mono OGG Vorbis at the same loudness (mono, so that the game can place it at the NPC), and
sounds.json and server_scripts/dune_voice_ready.js are rewritten from what is there. A line with no file stays
silent in game. Then: git add server/kubejs, python tools/sync_pack_kubejs.py, packwiz refresh in pack/.

No account, key or network is used. Needs ffmpeg (the FFMPEG variable, or "ffmpeg" on the PATH).
The metadata of the source files is kept: the ElevenLabs use policy forbids removing provenance data.
"""
import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LINES = ROOT / 'tools' / 'voices' / 'lines.json'
EXTENSIONS = ('.mp3', '.wav', '.ogg', '.flac')
LOUDNESS = -18.0   # LUFS
PEAK = 0.89        # about -1 dBFS


def check_text(lines, kubejs):
    """The spoken text must be the chat text: list the lines that drifted from the language files."""
    wrong = []
    for locale in sorted({lo for line in lines for lo in line['text']}):
        path = kubejs / 'assets' / 'dune' / 'lang' / f'{locale}.json'
        lang = json.loads(path.read_text(encoding='utf-8-sig'))
        wrong += [f"{line['id']} ({locale})" for line in lines
                  if locale in line['text'] and lang.get(line['key']) != line['text'][locale]]
    return wrong


def run(ffmpeg, *args):
    return subprocess.run([ffmpeg, '-hide_banner', '-nostdin', '-nostats', *args], check=True, capture_output=True,
                          encoding='utf-8', errors='replace').stderr


def convert(ffmpeg, source, target):
    log = run(ffmpeg, '-i', str(source), '-vn', '-af', 'aformat=channel_layouts=mono,ebur128', '-f', 'null', '-')
    found = re.findall(r'I:\s+(-?[\d.]+) LUFS', log)
    measured = float(found[-1]) if found else -70.0
    if measured <= -69.0 or math.isnan(measured):
        raise ValueError(f'{source.name}: silent or shorter than half a second')
    target.parent.mkdir(parents=True, exist_ok=True)
    run(ffmpeg, '-y', '-i', str(source), '-vn', '-map_metadata', '0', '-ac', '1',
        '-af', f'volume={LOUDNESS - measured:.2f}dB,alimiter=limit={PEAK}:level=false',
        '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '4', str(target))


def ticks(ffmpeg, path):
    log = run(ffmpeg, '-i', str(path), '-f', 'null', '-')
    h, m, s = re.findall(r'time=(\d+):(\d+):([\d.]+)', log)[-1]
    return math.ceil((int(h) * 3600 + int(m) * 60 + float(s)) * 20)


def sound_path(line):
    return f"{line['npc']}/{line['key'].removeprefix('dune.').replace('.', '_')}"


def write_index(ffmpeg, lines, kubejs):
    """sounds.json and the server list, from the .ogg files present for every locale."""
    assets = kubejs / 'assets' / 'dune_voice'
    sounds, ready = {}, {}
    for folder in sorted(p for p in (assets / 'sounds').glob('*') if p.is_dir()):
        for line in lines:
            ogg = folder / (sound_path(line) + '.ogg')
            if ogg.is_file():
                name = f"{folder.name}.{line['id']}"
                sounds[name] = {'subtitle': f"subtitles.dune_voice.{line['npc']}",
                                'sounds': [f'dune_voice:{folder.name}/{sound_path(line)}']}
                ready[name] = ticks(ffmpeg, ogg)
    index = assets / 'sounds.json'
    if sounds:
        index.write_text(json.dumps(sounds, indent=2, sort_keys=True) + '\n', encoding='utf-8', newline='\n')
    elif index.exists():
        index.unlink()
    body = ''.join(f"  '{k}': {v},\n" for k, v in sorted(ready.items())).rstrip(',\n')
    (kubejs / 'server_scripts' / 'dune_voice_ready.js').write_text(
        '// Written by tools/build_voices.py, do not edit: the voice lines that have a sound file, with their length\n'
        '// in ticks. Read by dune_npc_voice.js. Empty until the voices are generated.\n'
        'const VOICE_READY = {' + (f'\n{body}\n' if body else '') + '}\n', encoding='utf-8', newline='\n')
    return len(ready)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('audio', nargs='?', type=Path, help='folder of generated audio files')
    ap.add_argument('--dry-run', action='store_true', help='list the lines and the characters, write nothing')
    ap.add_argument('--batch', choices=('pilot', 'all', 'local'), default='pilot',
                    help='all: every ElevenLabs line; local: the lines of synth_voices.py')
    ap.add_argument('--locale', default='en_us')
    ap.add_argument('--partial', action='store_true', help='convert what is there even if files are missing')
    ap.add_argument('--kubejs', type=Path, default=ROOT / 'server' / 'kubejs', help='for tests')
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')

    data = json.loads(LINES.read_text(encoding='utf-8'))
    lines = [l for l in data['lines'] if (l['batch'] != 'local' if args.batch == 'all' else l['batch'] == args.batch)]
    if any(args.locale not in l['text'] for l in lines):
        sys.exit(f'no text for {args.locale} in {LINES.name}')
    drift = check_text(data['lines'], ROOT / 'server' / 'kubejs')
    if drift:
        sys.exit('text differs from the language files: ' + ', '.join(drift))

    files, unknown = {}, []
    if args.audio:
        if not args.audio.is_dir():
            sys.exit(f'not a folder: {args.audio}')
        known = {l['id'] for l in data['lines']}
        for path in sorted(args.audio.iterdir()):
            if path.suffix.lower() not in EXTENSIONS:
                continue
            if path.stem not in known:
                unknown.append(path.name)
            elif path.stem in files:
                sys.exit(f'two files for {path.stem}')
            else:
                files[path.stem] = path
    missing = [l['id'] for l in lines if l['id'] not in files]

    if args.dry_run:
        for l in lines:
            text = l['text'][args.locale]
            state = ('  [ok]' if l['id'] in files else '  [missing]') if args.audio else ''
            print(f"{l['id']}  ({len(text)}){state}\n    {text}")
        total = sum(len(l['text'][args.locale]) for l in lines)
        print(f"\n{len(lines)} lines, {len({l['npc'] for l in lines})} voices, {total} characters ({args.locale}). "
              f'About {total} credits for one take at 1 credit per character, {total * 3} for three takes, '
              'voice previews not counted.')
    for name in unknown:
        print(f'unknown file name: {name}')
    if args.dry_run:
        return 0
    if not args.audio:
        ap.error('give the audio folder, or --dry-run')
    for name in missing:
        print(f'missing: {name}')
    if (missing or unknown) and not args.partial:
        print('nothing written (--partial converts what is there)')
        return 1

    ffmpeg = os.environ.get('FFMPEG') or shutil.which('ffmpeg')
    if not ffmpeg:
        sys.exit('ffmpeg not found: set the FFMPEG variable')
    done = 0
    for l in lines:
        if l['id'] in files:
            target = args.kubejs / 'assets' / 'dune_voice' / 'sounds' / args.locale / (sound_path(l) + '.ogg')
            convert(ffmpeg, files[l['id']], target)
            done += 1
    total = write_index(ffmpeg, data['lines'], args.kubejs)
    print(f'{done} converted, {total} lines ready in game')
    return 0


if __name__ == '__main__':
    sys.exit(main())
