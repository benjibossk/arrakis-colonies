"""Worn version of the Holtzman shield: the item model with its strap made deep enough to go around a waist.

    python tools/build_shield_belt.py

Reads server/kubejs/assets/dune/models/item/holtzman_shield.json, writes the model drawn by CoucheCeinture (dune-pillards).
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "server/kubejs/assets/dune/models/item/holtzman_shield.json"
TARGET = ROOT / "mods-src/dune-pillards/src/main/resources/assets/dune_pillards/models/item/shield_belt.json"
BACK = 5   # pixels added between the front and the back of the strap

model = json.loads(SOURCE.read_text(encoding="utf8"))
for box in model["elements"]:
    if box["from"][2] >= 11.9:                              # back of the strap
        box["from"][2] += BACK
        box["to"][2] += BACK
    elif box["from"][2] >= 7.9 and box["to"][2] >= 11.9:    # sides
        box["to"][2] += BACK
    elif box["from"][2] >= 9:                               # side buckles
        box["from"][2] += BACK / 2
        box["to"][2] += BACK / 2
model.pop("display", None)
TARGET.parent.mkdir(parents=True, exist_ok=True)
TARGET.write_text(json.dumps(model, separators=(",", ":")) + "\n", encoding="utf8", newline="\n")
