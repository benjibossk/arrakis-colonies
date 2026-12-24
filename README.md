# Arrakis Colonies (working title)

![Banner](docs/img/banner.png)

**[Join us on Discord](https://discord.gg/n4HpGjGFJe)** to follow the project, ask questions, show your work or pick a task.

[Project page](https://benjibossk.github.io/arrakis-colonies/) | [GitHub discussions](https://github.com/benjibossk/arrakis-colonies/discussions)

A cooperative, desert-planet modpack for Minecraft 1.21.1 (NeoForge 21.1.268), inspired by Frank Herbert's *Dune*.

**Unofficial fan project. Not affiliated with, endorsed by or sponsored by Herbert Properties, Legendary Entertainment, Mojang or Microsoft.**

**NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.**

Free and non-commercial. Work in progress, not a finished release.

## The vision

> Found a colony for a Great House on Arrakis, grow it, build machines and craft, and travel between the worlds of Dune, the Minecraft way.

A co-op (or solo) PvE adventure. The full text, with the open questions, is in [docs/VISION.md](docs/VISION.md). Play time, locks, landing sites and difficulty per House are designed in [docs/GAMEPLAY_DESIGN.md](docs/GAMEPLAY_DESIGN.md). Everything below the vision (state, gaps, tasks) is measured against it.

![The vision](docs/img/vision.png)

### Seven pillars

1. **Co-op first.** A shared colony and a team. Solo works too. PvE only.
2. **The colony is the loop.** MineColonies is the spine: citizens, guards, tribute.
3. **House identity.** The House you pick changes your look, buildings, skills and quests.
4. **Machines and flight.** Create for spice, water and power. Create Aeronautics for craft.
5. **Several worlds.** Arrakis is home. Other worlds are reached by ship and through the Spacing Guild.
6. **Minecraft reading of Dune.** Same themes, built from Minecraft rules so it stays playable.
7. **People first.** AI saves time. It never replaces real artists, designers and mappers.

### The loop

Survive, found the colony, gather spice, pay tribute or trade, unlock, defend, build craft, reach a new world, do the House quest, then back to the colony.

### One world per House

![One world per House](docs/img/worlds.png)

| House | Start world | Feel |
| --- | --- | --- |
| Harkonnen | Giedi Prime | Industrial, dark, hard |
| Atreides | Caladan | Sea, green, calm start |
| Corrino | Kaitain | Palace, politics, Sardaukar |
| Fremen | Arrakis, sietch | Deep desert survival |
| Smugglers | Arrakis | Trade, fast craft |
| Bene Gesserit | Kaitain for now, Wallach IX **[proposal]** | Knowledge, influence |

**Travel.** Two kinds of ships, two jobs. Craft you build yourself (Create Aeronautics, or our sandbike, buggy and ornithopter) fly and drive inside one world. Going from one world to another is the business of the Spacing Guild: you board at a spaceport and pay in solari or spice. Worms attack ground machines and vibrations, not flying craft. The reasons are in [docs/SHIPS.md](docs/SHIPS.md).

**Order of work.** Arrakis first, then Caladan and Giedi Prime, then the rest.

### Decisions made (2026-12-21)

1. Skills are per player.
2. Each House spawns in its own world. Travel is by ship. The Guild can be paid for portals and safe routes.
3. Each House has its own story (quest chapter).
4. The books come first, adapted so it plays well. The recent films and the series are visual and event references.

### Still open

1. The start world of the Bene Gesserit: Kaitain, as today, or a Wallach IX of their own.
2. Balance of the Guild fares, once several players have used them.

## Current state, honestly

![State](docs/img/status.png)

*Early screenshots. The weapons have been redrawn since.*

**Harkonnen is the most advanced House. The five others are now usable from start to finish, but less polished.** Scores go from 0 (nothing) to 3 (finished); 2 means usable. They come from the files and from checks in a running game by one player. Nobody has played a full campaign with friends yet, so expect balance problems. Details and the task list per House: [docs/GAPS.md](docs/GAPS.md).

| House | Citizens | Armour | Weapons | Banners | Buildings, camps | Quests | World | Ships |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Harkonnen | 3 | 3 | 3 | 3 | 2 | 2 | 2 | 2 |
| Atreides | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| Fremen | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 1 |
| Corrino / Sardaukar | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 1 |
| Smugglers | 2 | 2 | 2 | 2 | 2 | 2 | 1 | 2 |
| Bene Gesserit | 2 | 2 | 2 | 2 | 2 | 2 | 1 | 1 |
| Guild, Mentats, CHOAM, Saluskans | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Each House now has a start world, a building style, a story, a skill tree and an aim in the war of the Houses. Checked with four simulated players on one server: about 7 ms per tick. Still missing: an evening with real players, tuned quest costs, voice lines. There is no surface water on Arrakis, by design: dig for buried ice or trade for it.

## The Houses (what exists today)

Each House has its own palette, banner and gear, drawn in 3D layers over the vanilla models. The visual rules are in [CONTRIBUTING.md](CONTRIBUTING.md#house-visual-charter). Every sheet shows the 12 colonist types, front and back.

### Harkonnen (the most advanced)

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

### Bene Gesserit

![Bene Gesserit](docs/img/houses_bg.png)

### Banners and weapons

![Banners](docs/img/drapeaux.png)
![Weapons](docs/img/armes.png)

## Off-theme content

The pack is assembled from general mods. What does not belong to the setting is now blocked; details and the remaining points are in [docs/MOD_AUDIT.md](docs/MOD_AUDIT.md).

- Generic dimensions, portals, vanilla villages and dungeons, vanilla raids, wandering traders, phantoms and off-theme mobs are blocked. Blocked resources have a spice-based recipe.
- Ad Astra rockets only reach the Dune worlds. Cataclysm only serves the ancient desert quest.
- Waystones, Balm, Create Diesel Generators and Stylecolonies are removed.
- Still open: MineColonies building styles, and our own jars, which must be published or approved on CurseForge. Release files are built by `tools/build_release.py`.

## What is in this repository

- KubeJS scripts and data, configuration files, the desert dimension data pack
- Java source of our own mod (`dune-pillards`, needed on the client and the server: layered 3D reliefs on raiders and inhabitants, shields, music)
- Python tools that generate our models, textures and structures (`tools/`)
- A list of the third-party mods with their official download pages
- `ai/`: a guide for people who help with an AI assistant

It contains no Minecraft files, no third-party mod jars, no film or game images and no text from the novels.

## Installing

The pack is in early beta. Until the first release is approved on CurseForge, you can only build it yourself (see below).

### Players

1. In the CurseForge App, search for **Arrakis Colonies** and install it (available once the project is approved).
2. Set the memory for the pack to about 8192 MB.
3. Press Play and create a new world: you arrive on Arrakis with a guide book.

If you import the pack from a zip file instead (Create Custom Profile > Import):

- "Invalid file" means the CurseForge App is too old. A fresh download of the app can start on an old version: let it update, restart it, then import again.
- The app warns about files that are not on CurseForge: these are our configuration files and our own mods. Tick the box, then choose **All Files**. "CurseForge Files Only" gives a broken pack.

To play together, open your world to LAN, or join a dedicated server running the same pack version. Create a team from the inventory screen (FTB Teams): teammates share quest progress and become officers of each other's colonies while online. They may swear to different Houses.

### Server owners

1. Install Java 21.
2. Download the server pack of the release (listed under the additional files on CurseForge) and unzip it into an empty folder.
3. DuneCraft is All Rights Reserved: download `dunemm` 1.1.0 from [its CurseForge page](https://www.curseforge.com/minecraft/mc-mods/dune-minecraft-mod) into the `mods` folder.
4. Read the Minecraft EULA, then set `eula=true` in `eula.txt`.
5. Run `start.bat` (Windows) or `sh start.sh` (Linux). The first run downloads the mods, checks their hashes and installs NeoForge 21.1.268.
6. Memory is set in `user_jvm_args.txt` (4 to 8 GB by default). Open TCP port 25565, and UDP port 24454 for voice chat.

If a step fails, open an issue: that is the most useful report you can make.

### Building the release files

`python tools/build_release.py --out <folder outside the repo>` builds and checks the CurseForge zip and the server pack. It needs Python 3.11+ and takes our compiled jars with `--jar` and the music folder with `--music` (made by `tools/build_music.py`, not in git). The publication steps are in [docs/curseforge/README.md](docs/curseforge/README.md).

For development, `pack/pack.toml` is a regular [packwiz](https://packwiz.infra.link/) pack. A plain packwiz install does not include our own jars or the Arrakis dimensions data pack.

### How to play

The [player guide](docs/PLAYER_GUIDE.md) covers the first hour, the Houses, the tribute, the war and travel on one page.

### Difficulty of a server

`/dune_difficulty` shows the setting; an operator changes it at any time, and it is kept with the world.

| Setting | Days played between two tributes | Sardaukar squad | Chance of a camp every 5 min | Noise on the sand | Length of storms |
|---|---|---|---|---|---|
| `story` | 8 | 1 | 20 % | x0.6 | x0.5 |
| `standard` (default) | 5 | 2 to 5, with the players nearby | 35 % | x1 | x1 |
| `harsh` | 3 | one more | 50 % | x1.25 | x1.25 |

Heat is a separate setting, read when the server starts: `Temperature Difficulty Mode` in `config/legendarysurvivaloverhaul-common.toml`. We suggest `EASY` with `story`, `NORMAL` (default) with `standard`, `HARD` with `harsh`.

## Reporting a bug

In game, type `/bug` followed by what happened, then click the link in chat. Your browser opens a new GitHub issue already filled in with your description, the pack, Minecraft and NeoForge versions, the dimension and the type of server. Read it, then submit it with your own GitHub account. `/bug coords <what happened>` also adds your position.

Issues are public: do not write names or personal data. The pack contains no GitHub token and sends nothing by itself.

No GitHub account? Tell us on [Discord](https://discord.gg/n4HpGjGFJe).

## Helping

[![What we are looking for: join the Discord](docs/img/discord_wanted.png)](https://discord.gg/n4HpGjGFJe)

**Start here: [join the Discord](https://discord.gg/n4HpGjGFJe).** Say what you like to make and we will find you a task. No GitHub experience needed.

![Contributing](docs/img/contribute.png)

**We are above all looking for real artists, designers and mappers.** The project owner is not a skilled artist, has no budget to pay anyone, and AI is only a stopgap to save time: it never replaces talented people, and everything it produced here is meant to be redone or improved by them. If you draw, model, texture, build or map, you are the person this project needs most.

We do not have time to do everything ourselves. See [CONTRIBUTING.md](CONTRIBUTING.md) for roles and starter tasks.

## Shaders and controllers

- **Shaders**: Sodium and Iris come with the pack. In game, open Options > Video Settings > Shader Packs (default key: O) and pick one. The two packs listed below are optional downloads, both off by default; they keep the ochre sky of Arrakis.
- **Far terrain** (optional, off by default): Distant Horizons draws the desert beyond the view distance. It is heavy; read [docs/PERFORMANCE.md](docs/PERFORMANCE.md) first.
- **Controllers**: Controlify is included. Plug in a gamepad and it is picked up; bindings are under Options > Controls.

## AI assistance

![AI](docs/img/ia.png)

Part of the code, scripts and generated assets was made with the help of an AI assistant (Claude). Contributions made with AI are accepted if you say so and have checked them. See [ai/README.md](ai/README.md).

## Licences

- Code and scripts: GPL-3.0, see `LICENSE`
- Our original assets: CC BY-SA 4.0, see `LICENSE-ASSETS`
- NPC voice files: AI-generated, not covered by the two licences above, see `server/kubejs/assets/dune_voice/NOTICE.txt`
- Third-party mods: each keeps its own licence
- **Optional shaders**, unmodified and downloaded from their own pages: [Complementary Shaders - Reimagined](https://www.curseforge.com/minecraft/shaders/complementary-reimagined) by EminGT and [MakeUp - Ultra Fast](https://www.curseforge.com/minecraft/shaders/makeup-ultra-fast-shader) by XavierFST. We do not redistribute them, and any problem that comes from using them in this pack is our responsibility, not theirs: report it to us.
- **Controller support**: [Controlify](https://modrinth.com/mod/controlify) and its library [YACL](https://modrinth.com/mod/yacl), by isXander, unmodified.
- *Dune* names and settings belong to their owners. Our licences grant no right to them.

## Rights holders

If something here should not be, open an issue or use the "Rights holders" issue template or contact the repository owner through GitHub. We will deal with it promptly.
