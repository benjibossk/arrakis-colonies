# Arrakis Colonies (working title)

![Banner](docs/img/banner.png)

A cooperative, desert-planet modpack for Minecraft 1.21.1 (NeoForge 21.1.268), inspired by Frank Herbert's *Dune*.

**Unofficial fan project. Not affiliated with, endorsed by or sponsored by Herbert Properties, Legendary Entertainment, Mojang or Microsoft.**

**NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.**

Free and non-commercial. Work in progress, not a finished release. Version francaise : [README.fr.md](README.fr.md).

## The idea

A PvE co-op adventure on a waterless desert planet.

- You found and run colonies with MineColonies, and build machines with Create.
- Spice is the currency of progression: tribute, schematics bought with spice, and raids if the tribute is late.
- Quests (FTB Quests) are organised by Great House, and follow different versions of the story of Dune (book, films), chosen at the start.
- Raiders, inhabitants and guards wear the look of their House, drawn in 3D layers over the vanilla models.

## Current state

![State](docs/img/etat.png)

| Part | State |
| --- | --- |
| Harkonnen village "Giedi" | 23 of 23 buildings placed, 25 inhabitants |
| Harkonnen and Sardaukar raiders with 3D armour | Checked in game |
| Harkonnen inhabitants with 3D outfits and roleplay names | Done for Harkonnen |
| Banners and flagpoles (pennants, standards) | Done |
| 3D weapons built in layers | Done, one JSON per weapon [TO VERIFY: in-game check status per weapon] |
| Colony combat, colonist work, spice blows, reputation | Written, not verified |
| Server load with several players | Not measured |
| Buildings for the other Houses (Atreides, Fremen, Corrino, smugglers) | Not started |

Planned features are in `ROADMAP.md`. Do not read them as finished.

## The Houses

![Houses](docs/img/maisons.png)

Each House has its own palette, banner and gear. The visual rules are in [CONTRIBUTING.md](CONTRIBUTING.md#house-visual-charter).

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

![Contributing](docs/img/contribuer.png)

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
