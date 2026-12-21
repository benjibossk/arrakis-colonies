# Arrakis Colonies (working title)

![Banner](docs/img/banner.png)

A cooperative, desert-planet modpack for Minecraft 1.21.1 (NeoForge 21.1.268), inspired by Frank Herbert's *Dune*.

**Unofficial fan project. Not affiliated with, endorsed by or sponsored by Herbert Properties, Legendary Entertainment, Mojang or Microsoft.**

**NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.**

Free and non-commercial. Work in progress, not a finished release.

## The vision

A co-op (or solo) adventure where you found a colony for a Great House on a waterless desert planet, grow it with MineColonies, build machines and flying craft with Create, and travel between the worlds of the Houses. Full text: [docs/VISION.md](docs/VISION.md).

- **Pick a House.** It decides your spawn world, your look, your quest chapter and your skill tree (skills are per player).
- **One world per House.** Arrakis is the hub. Caladan, Giedi Prime and Kaitain are the home worlds. Travel is by ship, and the Spacing Guild sells safe routes and portals for spice.
- **Spice is the economy.** Tribute, schematics bought with spice, raids if the tribute is late.
- **Machines and flight.** Create builds water, power and spice harvesting. Create Aeronautics builds ornithopters and ships.
- **Stories.** Quests (FTB Quests) follow the books first, then the recent films and the TV series, adapted so the game stays playable.
- **People first.** We look for real artists, designers and mappers. AI is a stopgap.

## Current state, honestly

![State](docs/img/status.png)

**Almost everything finished so far is Harkonnen.** The other Houses have a first pass of 3D outfits and banners that is not yet verified in game, and nothing else. Scores below are 0 (nothing) to 3 (finished), taken from the files, not from play tests. Details and the full task list per House: [docs/GAPS.md](docs/GAPS.md).

| House | Citizens | Armour | Weapons | Banners | Buildings, camps | Quests | World | Ships |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Harkonnen | 3 | 3 | 3 | 3 | 2 | 2 | 1 | 0 |
| Atreides | 1 | 1 | 2 | 2 | 0 | 2 | 1 | 0 |
| Fremen | 1 | 1 | 2 | 2 | 2 | 2 | 2 | 0 |
| Corrino / Sardaukar | 1 | 1 | 2 | 2 | 0 | 0 | 1 | 0 |
| Smugglers | 1 | 1 | 2 | 2 | 0 | 0 | 0 | 0 |
| Bene Gesserit | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Guild, Mentats, CHOAM, Saluskans | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Also missing everywhere: the home worlds are probably stubs, quests exist only in English, skills are not tied to Houses, and the colony loop (combat, work, spice blows, reputation) is written but not verified. Server load with several players is not measured.

## The Houses (what exists today)

Each House has its own palette, banner and gear, drawn in 3D layers over the vanilla models. The visual rules are in [CONTRIBUTING.md](CONTRIBUTING.md#house-visual-charter). Every sheet shows the 12 colonist types, front and back.

### Harkonnen (the only House that is mostly done)

![Harkonnen](docs/img/houses_hk.png)

Random faces: each citizen gets a variant from its UUID. We have 4 so far and are building at least 20 per House (issue 44).

![Faces](docs/img/faces_hk.png)

![Harkonnen armour](docs/img/armure_harkonnen.png)
![Harkonnen fort](docs/img/fort_harkonnen.png)

### Atreides

![Atreides](docs/img/houses_at.png)

### Fremen

![Fremen](docs/img/houses_fr.png)

### Corrino

![Corrino](docs/img/houses_co.png)

### Smugglers

![Smugglers](docs/img/houses_ct.png)

### Bene Gesserit (prototype, to redo)

![Bene Gesserit](docs/img/houses_bg.png)

### Banners and weapons

![Banners](docs/img/drapeaux.png)
![Weapons](docs/img/armes.png)

## What must change in the pack

The pack was assembled from general mods, so many items do not belong to the setting. The full per-mod audit is in [docs/MOD_AUDIT.md](docs/MOD_AUDIT.md) (66 mods). Main findings, not yet applied:

- **Two competing Arrakis dimensions**: `dunemm:arrakis` next to `dune:arrakis`. Its ores (diamond, emerald) bypass the spice and water economy. Keep one.
- **Ad Astra** has no disabled planets: Moon, Mars, Venus, Mercury and Glacio are reachable, with off-theme mobs. Restrict it to our worlds.
- **Cataclysm**: about a hundred fantasy mobs and 15 structures. Remove or hide.
- **TaCZ**: modern firearms (AK, M16, Glock) that the lore does not support. Replace by lore weapons (crysknife, maula pistol, lasgun, stunner) or remove.
- **MineColonies**: raiders are pirates, pharaohs, amazons and norsemen, and the 13 Stylecolonies styles are fantasy or non-Dune. Replace by House raiders and Dune styles.
- **Waystones** (free teleport) and **Diesel Generators** (oil) conflict with the economy. Remove or rework.
- **Packaging**: our own jars (`dunemm`, `dune-pillards`, `dune-guide`) have no packwiz entry, so a packwiz install loses them. Two mods have duplicate version entries.
- **Home worlds** use vanilla biomes, so villages, pillagers and Cataclysm structures can appear there.
- **Missing for the vision**: Create Aeronautics and Dimensional Sable are not installed yet (tracked in the issues). Ad Astra already covers oxygen, rockets and planets, to be reconciled with them.

Unverified points are marked as such in the audit. All of this is tracked as issues in the project board.

## What is in this repository

- KubeJS scripts and data, configuration files, the desert dimension data pack
- Java source of our own client mod (`dune-pillards`: layered 3D reliefs on raiders and inhabitants)
- Python tools that generate our models, textures and structures (`tools/`)
- A list of the third-party mods with their official download pages
- `ai/`: a guide for people who help with an AI assistant

It contains no Minecraft files, no third-party mod jars, no film or game images and no text from the novels.

## Installing

The pack is a packwiz pack (`pack/pack.toml`: Minecraft 1.21.1, NeoForge 21.1.268, Java 21). There is no packaged release yet.

1. Install Java 21 and a launcher such as Prism Launcher, with a NeoForge 21.1.268 instance.
2. Add the packwiz installer as a pre-launch command, pointing to the pack URL: [TO COMPLETE: public URL of `pack.toml`]
3. Some mods forbid third-party download and must be fetched by hand once: packwiz-installer tells you which.
4. Server: install NeoForge 21.1.268, run packwiz-installer in server mode, start the server. [TO COMPLETE: tested on a clean machine?]

If a step fails, open an issue: that is the most useful report you can make.

## Helping

![Contributing](docs/img/contribute.png)

**We are above all looking for real artists, designers and mappers.** The project owner is not a skilled artist, has no budget to pay anyone, and AI is only a stopgap to save time: it never replaces talented people, and everything it produced here is meant to be redone or improved by them. If you draw, model, texture, build or map, you are the person this project needs most.

We do not have time to do everything ourselves. See [CONTRIBUTING.md](CONTRIBUTING.md) for roles and starter tasks.

## AI assistance

![AI](docs/img/ia.png)

Part of the code, scripts and generated assets was made with the help of an AI assistant (Claude). Contributions made with AI are accepted if you say so and have checked them. See [ai/README.md](ai/README.md).

## Licences

- Code and scripts: GPL-3.0, see `LICENSE`
- Our original assets: CC BY-SA 4.0, see `LICENSE-ASSETS`
- Third-party mods: each keeps its own licence
- *Dune* names and settings belong to their owners. Our licences grant no right to them.

## Rights holders

If something here should not be, open an issue or use the "Rights holders" issue template or contact the repository owner through GitHub. We will deal with it promptly.
