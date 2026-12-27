# Dune - Sandworms

Giant sandworms for NeoForge 1.21.1. They hunt by vibration: running, rhythmic jumping and
vehicles raise your worm sign, and thumpers call a worm on purpose.

This is a **modified fork** of [Desert Behemoths: Sandworms!](https://github.com/frozenhamburgers/desert-behemoths-sandworms)
by **JellyCarbonara / frozenhamburgers** (Forge 1.20.1). All credit for the worm, its movement,
its models, textures and sounds goes to them. Please report bugs of this fork
[here](https://github.com/benjibossk/arrakis-colonies/issues), never to the original author.

An unofficial NeoForge port of the original by another person also exists. No code of that
port was used here: this fork was made from the original source.

- Licence: GPL-3.0, like the original. See `LICENSE` and `NOTICE`.
- Needs: NeoForge 1.21.1 and GeckoLib 4. It replaces `sandworm_mod`; do not install both.
  Thumpers and worm teeth saved in a world by `sandworm_mod` are converted.

## Changes made in December 2026

- Ported from Forge 1.20.1 to NeoForge 1.21.1. New mod id `dune_worms` and package `fr.dune.worms`.
- Crafts built with Create Aeronautics raise worm sign when they roll on sand (Sable is optional).
- Worm sign is a NeoForge data attachment; brewing, advancements and config follow the 1.21.1 APIs.
- Lodestone and AAA Particles are no longer needed: the sand bursts, the closing spiral and the
  shock wave use vanilla particles, and the camera shake is our own (client option
  `screenshake_strength`).
- Four worm sizes, drawn at random when a worm is born (weights in `dune_worms-common.toml`),
  each with its own speed, dive, leap, tremor, voice, damage and health.
  Operators can use `/dune_worms spawn <small|adult|large|giant|random> [pos]`, or
  `/summon dune_worms:worm_chain ~ ~ ~ {size:"giant"}`.
- Removed: worm hook and worm rod, seismometer, spice, shaders and Effekseer effects.
- Fixed: worms could crash a server when their controller was not loaded, and a rider could be
  hurt by the worm it rides.

| Size | Width | Length | Top speed | Damage | Health | Tremor felt at |
| --- | --- | --- | --- | --- | --- | --- |
| small | 3.75 blocks | about 60 | 30 blocks/s | x0.5 | x0.5 | 60 blocks |
| adult | 7.5 | about 160 | 26 | x1 | x1 | 100 |
| large | 11 | about 165 | 24 | x1.6 | x1.7 | 150 |
| giant | 16.5 | about 175 | 22 | x2.5 | x3 | 240 |

## Build

JDK 21, then `./gradlew build`. The jar is written to `build/libs`.
