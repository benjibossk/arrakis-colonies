#!/usr/bin/env python3
"""Check that every layered weapon is wired end to end.

A weapon only renders in relief when three pieces agree: the KubeJS item
uses the builtin/entity model so the custom renderer runs, the relief
geometry arme_<item>.json exists, and its texture arme_<item>.png exists
with the size the geometry declares. This walks the LAMES and FUSILS lists
in dune_items.js weapon by weapon so a missing piece is named, not found
by holding each weapon in game.

Usage:  python tools/check_weapon_relief.py
"""
import json
import pathlib
import re
import struct
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
ITEMS_JS = ROOT / 'pack/kubejs/startup_scripts/dune_items.js'
MODELS = ROOT / 'pack/kubejs/assets/dune/models/item'
RELIEF = (ROOT / 'mods-src/dune-pillards/src/main/resources/assets'
          '/dune_pillards/relief')
TEXTURES = (ROOT / 'mods-src/dune-pillards/src/main/resources/assets'
            '/dune_pillards/textures/relief')


def weapon_names():
    text = ITEMS_JS.read_text(encoding='utf-8')
    names = []
    for const, prefix in (('LAMES', 'lame_'), ('FUSILS', 'fusil_')):
        found = re.search(r'const %s = \[([^\]]*)\]' % const, text)
        if not found:
            raise SystemExit('%s: no %s list, update this check'
                             % (ITEMS_JS.name, const))
        names += [prefix + name
                  for name in re.findall(r"'([a-z_]+)'", found[1])]
    return names


def check_weapon(name):
    errors = []
    model = MODELS / (name + '.json')
    if not model.exists():
        errors.append('%s: no item model, the relief renderer never runs'
                      % name)
    elif json.loads(model.read_text(encoding='utf-8')).get('parent') != 'builtin/entity':
        errors.append('%s: item model parent is not builtin/entity' % name)
    geometry = RELIEF / ('arme_' + name + '.json')
    texture = TEXTURES / ('arme_' + name + '.png')
    if not geometry.exists():
        errors.append('%s: no relief geometry %s' % (name, geometry.name))
    if not texture.exists():
        errors.append('%s: no relief texture %s' % (name, texture.name))
    if errors:
        return errors
    data = json.loads(geometry.read_text(encoding='utf-8'))
    size = data.get('texture')
    if not (isinstance(size, list) and len(size) == 2
            and all(isinstance(v, int) and v > 0 for v in size)):
        return ['%s: relief texture size is not [width, height]' % name]
    png = texture.read_bytes()
    if png[:8] != b'\x89PNG\r\n\x1a\n' or list(struct.unpack('>II', png[16:24])) != size:
        errors.append('%s: texture PNG size does not match %s' % (name, size))
    if bool(data.get('fusil')) != name.startswith('fusil_'):
        errors.append('%s: fusil flag does not match the item name' % name)
    for key in ('longueur', 'bas'):
        if not isinstance(data.get(key), (int, float)):
            errors.append('%s: relief %s is not a number' % (name, key))
    parts = data.get('parts')
    if not parts:
        errors.append('%s: relief geometry has no parts' % name)
        return errors
    for index, part in enumerate(parts):
        uv = part.get('uv', [])
        if len(uv) != 4 or not (0 <= uv[0] < uv[2] <= size[0]
                                and 0 <= uv[1] < uv[3] <= size[1]):
            errors.append('%s: part %d uv %s is outside the texture'
                          % (name, index, uv))
        for key in ('de', 'a'):
            if len(part.get(key, [])) != 3:
                errors.append('%s: part %d %s is not a 3D point'
                              % (name, index, key))
    return errors


def main():
    names = weapon_names()
    errors = []
    for name in names:
        found = check_weapon(name)
        print('%s %s' % ('FAIL' if found else 'ok  ', name))
        errors += found
    known = {'arme_' + name + '.json' for name in names}
    for path in sorted(RELIEF.glob('arme_*.json')):
        if path.name not in known:
            errors.append('%s: relief geometry with no weapon item'
                          % path.name)
    for error in errors:
        print('FAIL: ' + error)
    print('%d weapon(s), %d problem(s)' % (len(names), len(errors)))
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main())
