![Arrakis Colonies](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/header.jpg)

**A cooperative desert-planet pack for Minecraft 1.21.1 (NeoForge). Crash in the deep desert, find water, swear an oath to a House, and grow a colony with your friends while the worms circle outside.**

![A crash site at sunset, with fires around the wreck](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/arrival.jpg)

## One click to play

Press **Install** in the CurseForge App, then **Play**. The app downloads every mod for you, DuneCraft included. There is nothing to fetch by hand.

## Survive the desert

Heat and thirst matter, and shade is worth fighting for. Sandworms hunt on the open sand: stay on the rock, or be quick.

![A giant sandworm bursting out of the sand](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/sandworm.jpg)

## Harvest the spice

Drive out to a spice field, gather what you can, and leave before something hears you. Trade it, or spend it on a Guild fare.

![A player and a buggy in an orange spice field](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/spice.jpg)

## Found a colony

Start with a wreck and a few supplies. With MineColonies you recruit citizens, guards and caravans, and build with Create.

![A desert colony with blue domes, awnings and citizens in the street](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/colony.jpg)

## Choose your side

Swear your oath in the quest book. Reputation with each faction unlocks trades and gear. Each one has its own people, armour, weapons, banners, camps and quest chapter.

![House Atreides](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/house_at.jpg)

![House Harkonnen](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/house_hk.jpg)

![The Fremen](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/house_fr.jpg)

![House Corrino](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/house_co.jpg)

![The Smugglers](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/house_ct.jpg)

![Bene Gesserit](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/house_bg.jpg)

![Harkonnen guards lined up on the rocks at dusk](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/guards.jpg)

## Arm yourself

![Rifles, blades and faction armour](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/gear.jpg)

## Cross the sand, or fly over it

![Sandbike, dune buggy and ornithopter](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/vehicles.jpg)

![An ornithopter flying over the desert](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/flight.jpg)

## Leave the planet

Pay the Guild in Solari or spice and visit Caladan, Giedi Prime and Kaitain. Build your own ships with Create Aeronautics to fly within a planet; only the Guild travels between worlds.

![Ships of the Spacing Guild, Atreides, Harkonnen, Corrino and Smugglers](https://raw.githubusercontent.com/benjibossk/arrakis-colonies/main/docs/curseforge/img/ships.jpg)

---

**Unofficial fan project. Not affiliated with, endorsed by or sponsored by Herbert Properties, Legendary Entertainment or any other rights holder of *Dune*.**

**NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.**

## Honest state of the beta

This is version 0.1.0, a first public test. Expect rough edges.

- Six factions have their own outfits, armour, weapons, banners, camps and quest chapter. House Harkonnen is the most detailed; the others still need polish.
- Caladan, Giedi Prime and Kaitain can be visited by Guild ship, for a fare in Solari or spice. They have terrain, a port and local dangers, but few buildings beyond the port.
- Ships you build with Create Aeronautics fly within one planet. Only the Guild travels between worlds.
- The quest book is available in 11 languages. The translations need review by native speakers, and the guide book title is still in French.
- The colony loop (combat, work, spice blows, reputation) has had little play testing.
- Performance with many players has not been measured.
- Worlds from this beta may not carry over to later versions. Back up before updating.

## Requirements

- Minecraft 1.21.1 through the CurseForge App
- Allocate 8 GB of memory to the pack
- Playing with friends: see the guide below

## Installing

1. In the CurseForge App, search for **Arrakis Colonies** and press **Install**.
2. In the app settings for the pack, set the memory to about 8192 MB.
3. Press **Play** and create a new world. You start on Arrakis and receive a guide book.

## Optional shaders

Two shaders are listed as optional files, and neither is turned on by default. Both keep the ochre sky of Arrakis.

- **MakeUp - Ultra Fast**: the lightest, for modest graphics cards
- **Complementary Shaders - Reimagined**: medium to high cost, soft light and haze

To turn one on: Options, Video Settings, Shader Packs. If something looks wrong, turn the shader off first.

## Playing with friends

**Small group, no server:** one player opens their world to LAN. Friends outside your network need a port forward or a virtual network tool of your choice.

**Dedicated server:**

1. Download the **server pack** listed under the additional files of the same release.
2. Unzip it into an empty folder. You need Java 21.
3. DuneCraft: if this pack is installed on the same computer through the CurseForge App, the installer copies the file from there. Otherwise, download `dunemm` 1.1.0 from [its CurseForge page](https://www.curseforge.com/minecraft/mc-mods/dune-minecraft-mod) and put it in the `mods` folder.
4. Read the Minecraft EULA, then set `eula=true` in `eula.txt`.
5. Run `start.bat` (Windows) or `sh start.sh` (Linux). The first run downloads the mods and installs NeoForge.
6. Open TCP port 25565. For voice chat, also open UDP port 24454.

Everyone must use the same pack version as the server. The pack is made for co-op: the server pack turns player-versus-player combat off (`pvp` in `server.properties`).

## AI assistance

Part of this project (code, scripts, configuration, translations, textures, 3D shapes, this page and its artwork) was made with the help of AI. Problems may remain: please report them. Artists, builders and translators are welcome to improve or replace anything.

## Credits and licences

- Code and scripts: GPL-3.0. Original assets: CC BY-SA 4.0.
- **Music:** generated with Suno (AI) for this pack. It is not covered by the CC BY-SA licence above.
- **NPC voices:** AI-generated with ElevenLabs. They are not covered by the CC BY-SA licence above.
- Every mod in the pack belongs to its authors and keeps its own licence. The full list is on the pack's dependencies page.
- **DuneCraft** is All Rights Reserved. Many thanks to its author. The pack lists it as a dependency, so the CurseForge App downloads it from [its own page](https://www.curseforge.com/minecraft/mc-mods/dune-minecraft-mod); we do not redistribute it.
- **Dune - Sandworms** is our modified fork, under GPL-3.0, of [Desert Behemoths: Sandworms!](https://github.com/frozenhamburgers/desert-behemoths-sandworms) by frozenhamburgers and JellyCarbonara. They made the worm, its movement, models and sounds; they neither made nor support our version. [Source and list of changes](https://github.com/benjibossk/arrakis-colonies/tree/main/mods-src/dune-worms).
- **Our own mods** (creatures, vehicles, ships, interface, House outfits and shields, guide book, world data) by the Arrakis Colonies team, GPL-3.0 code and CC BY-SA 4.0 assets. [Source](https://github.com/benjibossk/arrakis-colonies/tree/main/mods-src).
- **Optional shaders**, unmodified and downloaded from their own pages: [Complementary Shaders - Reimagined](https://www.curseforge.com/minecraft/shaders/complementary-reimagined) by EminGT and [MakeUp - Ultra Fast](https://www.curseforge.com/minecraft/shaders/makeup-ultra-fast-shader) by XavierFST. We do not redistribute them, and any problem that comes from using them in this pack is our responsibility, not theirs: report it to us.
- *Dune* names and settings belong to their owners. Our licences grant no right to them.

## Help and feedback

- Discord: https://discord.gg/n4HpGjGFJe
- Source and bug reports: https://github.com/benjibossk/arrakis-colonies

If you hold rights to something here and want it changed or removed, open an issue on GitHub and we will act promptly.
