![Dune - Defenses](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/head_dune-defenses.jpg)

**An anti-air turret you build block by block with Create. It waits underground behind steel doors, comes up when a flying enemy is near, fires missiles and hides again.**

![The Atreides turret fires at a phantom](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/dune-defenses_2.jpg)

## The turret

- **Two models:** Atreides, in dark prismarine, brass and quartz, and Harkonnen, in polished blackstone and industrial iron.
- **A real multiblock:** 197 blocks on a 5x5 base, 12 layers high, made of Create, Create Deco and vanilla blocks around one Turret Control.
- **Powered by Create:** at least 16 RPM on the low shaft, and 8 SU per RPM.
- **Homing missiles:** range 48 blocks, one missile every 1.5 seconds, 12 hearts of damage each. Range, pace, damage and power can be changed in the configuration file.

![The doors open and the head comes up](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/dune-defenses_3.jpg)

## How it plays

- Place the Turret Control and click it: the plan appears layer by layer, and a message names the next block to place. Sneak-click to change model.
- When the plan is complete, click once more to assemble the turret. Put the missiles in the two barrels at its base.
- It fires by itself at phantoms, ghasts, vexes and withers that are in the air and in sight.
- **It never aims at players**, at anything that carries a player, or at a tamed or owned creature.
- **Missiles do not break builds.** They hurt only their target and stop at the first wall.
- A lever, or any steady redstone signal on the control, holds the turret out, ready to fire. Without it, the turret must first come up and aim, and can be too late against something fast.
- Sneak-click an assembled turret to take it apart: every block is given back.

![The plan of the Atreides turret: pale blocks are still to be placed](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/dune-defenses_1.jpg)

## Good to know before you build

- Keep the space above the doors free, or the head cannot come up.
- The turret brings no walls for its pit. Sunk in the ground it needs none; on a roof above a room, wall the pit yourself or you will see through it.
- It does not work aboard a ship.

## Outside the modpack

The Turret Control and the missiles have their recipes in this file, and these use only Create and vanilla items. So far the turret has been tested inside the [Arrakis Colonies](https://www.curseforge.com/minecraft/modpacks/arrakis-colonies) modpack only: tell us how it goes elsewhere.

## Requirements

Minecraft 1.21.1, NeoForge. Required: Create 6.0.10 or a later 6.0 version, Create Deco, Sable.

## Questions

- **Can it shoot at ships?** Only at a Sable ship that a script has declared hostile, and never at one with a player aboard. Nothing in this file declares one.
- **Can I add other targets?** Yes, with a data pack: add flying creatures to the entity tag `dune_defenses:air_foes`.
- **Does it work on a server?** Yes. Install it on the server and on every client.

## Links

- **Questions, ideas, bugs:** [our Discord](https://discord.gg/n4HpGjGFJe) or [GitHub](https://github.com/benjibossk/arrakis-colonies/issues)
- **More videos:** [YouTube](https://www.youtube.com/@arrakiscolonies) and [Instagram](https://www.instagram.com/arrakiscolonies/)
- **Source:** [GitHub](https://github.com/benjibossk/arrakis-colonies/tree/main/mods-src/dune-defenses). Code: GNU GPL v3. Original assets: CC BY-SA 4.0.

---

Made for [Arrakis Colonies](https://www.curseforge.com/minecraft/modpacks/arrakis-colonies), a Minecraft Dune modpack. Early beta.

**Unofficial fan project. Not affiliated with, endorsed by or sponsored by Herbert Properties, Legendary Entertainment or any other rights holder of *Dune*.**

**NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.**

Made with the help of AI.
