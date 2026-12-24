# Publication checklist

Nothing here is published yet. Do the steps in order. Do not send the Sandworm approval form again: it was sent on 2026-12-22.

## Rules that apply (read on 2026-12-24)

| Rule | Source |
| --- | --- |
| A pack is a CurseForge App export: valid zip, `manifest.json`, `overrides`. The manifest must not be edited by hand | [Moderation policies](https://support.curseforge.com/en/support/solutions/articles/9000197279), [modpack requirements](https://support.curseforge.com/support/solutions/articles/9000197908) |
| Mods hosted on CurseForge are referenced in the manifest, never copied into `overrides/mods` | [Modpack requirements](https://support.curseforge.com/support/solutions/articles/9000197908) |
| A mod that is neither on CurseForge nor on the approved non-CurseForge list gets the pack rejected. The list asks for a public host, an MIT/GPL-like licence, an official unmodified jar or a documented licensed fork | [Modpack requirements](https://support.curseforge.com/support/solutions/articles/9000197908), [non-CurseForge mods](https://support.curseforge.com/support/solutions/articles/9000197913-non-curseforge-mods) |
| Approved non-CurseForge mods are listed in the description with their authors | [Modpack requirements](https://support.curseforge.com/support/solutions/articles/9000197908) |
| Square avatar of at least 400x400, one-line summary, description that explains the pack | [Modpack requirements](https://support.curseforge.com/support/solutions/articles/9000197908) |
| No copyrighted imagery in the avatar. Music only if the author owns it or may redistribute it. Forks credit and link the original. No external download links for files. AI-altered showcase images that could mislead need a visible disclaimer | [Moderation policies](https://support.curseforge.com/en/support/solutions/articles/9000197279) |
| Suno: songs made on a paid plan belong to the user; songs made on the free plan belong to Suno, non-commercial use only | [Suno help](https://help.suno.com/en/articles/2416769) |

No page read covers fan works of a book or film, or a server pack that downloads mods itself. Both remain the moderator's call.

## 0. Decisions before anything

1. **Harkonnen banner.** Settled: the ram and chevrons are drawn by `tools/drapeaux.py`, no reference picture is used any more.
2. **Music.** Settled: the author confirmed on 2026-12-24 that the 38 tracks come from a paid Suno plan.
3. **Sandworms.** See step 3.
4. **Beta before the test evening.** Decided on 2026-12-24: publish as Beta to get more testers. The pack page says so.

State checked on 2026-12-24: the sandworm port is not on the approved non-CurseForge list, so a pack holding it is rejected. The plan is our own GPL-3.0 fork, published like our other mods.

Once a project exists, files can be sent with `tools/upload_curseforge.py` (official Upload API; it cannot create projects). Avatars: `avatars/<slug>.png`, drawn by `make_mod_art.py`.

## 1. Before the first file

1. Fix what the evening found and set the version.
2. Build the three code mods, from each of `mods-src/dune-creatures`, `dune-vehicles` and `dune-pillards`: `gradlew jar` (Java 21).
3. Write the two data jars, from the repository root:
   `python -c "import sys,pathlib; sys.path.insert(0,'tools'); import build_release as b; [pathlib.Path('..',n).write_bytes(d) for n,d in (b.guide_jar(), b.world_jar('0.1.0'))]"`
4. Keep the five jars in one folder. These exact files are uploaded and later used in the pack.

## 2. Publish our mods (issue #173)

For each mod, in this order: `dune-guide`, `dune-world`, `dune-pillards`, `dune-creatures`, `dune-vehicles`.

1. Create a Minecraft mod project with the texts of `mods.md`, licence GNU GPL v3, source and issues links to the GitHub repository.
2. Upload the jar: Beta, 1.21.1, NeoForge. Set the relations given in `mods.md`.
3. Wait for approval, then note the project ID and file ID.

`dune-guide` and `dune-world` are very small data mods; a moderator may refuse them as having too little content. If so, ask for them on the approved list, or merge them into another of our mods (the guide needs its mod id `dune`).

## 3. Sandworms (issue #172)

Wait for the answer to the form already sent.

- **Accepted:** keep the jar in `overrides/mods`.
- **Refused:** do not publish the pack with this jar. Either ship without sandworms, or publish a fork.

State on 2026-12-24: no fork code exists in this repository. The [original](https://github.com/frozenhamburgers/desert-behemoths-sandworms) is GPL-3.0 (Forge 1.20.1) and [on CurseForge](https://www.curseforge.com/minecraft/mc-mods/desert-behemoths-sandworms) for 1.20.1 only. The [NeoForge port](https://modrinth.com/mod/sandworms-unofficial) we ship declares LGPL, and its source host `git.tilera.org` does not resolve, so the source of that exact jar cannot be offered. A fork therefore means porting the GPL-3.0 original ourselves, under GPL-3.0, with our own name and pictures.

## 4. Point the pack at the published mods

1. For each published mod add `pack/mods/<slug>.pw.toml` (slug = `dune-guide`, `dune-world`, ...), then run `packwiz refresh` in `pack/`:

   ```toml
   name = "Dune - Vehicles"
   filename = "dune-vehicles-1.0.0.jar"
   side = "both"

   [download]
   hash-format = "sha1"
   hash = "<sha1 of the uploaded jar>"
   mode = "metadata:curseforge"

   [update.curseforge]
   file-id = 0
   project-id = 0
   ```

2. Build, without `--jar` for published mods (`dune-guide` and `dune-world` stop being embedded once their file exists):
   `python tools/build_release.py --out <folder outside the repo> --mods-dir <mods folder> --music <dune_music folder>`
   The only warning left should be the sandworm jar.

## 5. Make the file CurseForge accepts

1. Import the built zip into the CurseForge App, start it, create a world, check the guide book, a House oath and the music.
2. From the app, export that profile. Include `config`, `kubejs`, `licenses` and `mods`. Leave out saves, logs, screenshots, crash reports, `options.txt` and server lists.
3. Open the export: the manifest lists our projects; `overrides/mods` holds only the sandworm jar; no jar name starts with `zz_`; no `dune-testplayers`; the 38 `.ogg` files are there.
4. Do not edit the manifest.

## 6. Upload the pack (project 1893445)

1. Page: `summary.txt`, `description.md`, `logo.png`; licence GNU GPL v3; source and issues links. Replace any older Discord link still on the page with the one in `description.md`.
2. Gallery: `banner.png` and in-game screenshots (`screenshots.md`).
3. File: the app export, Beta, 1.21.1, NeoForge, changelog `changelog-0.1.0.md`.
4. On that file, "Upload Additional File": `arrakis-colonies-0.1.0-server.zip` from step 4. Its installer downloads mods itself; if moderation objects, publish without it and attach it to a GitHub release.
5. After approval: install from the CurseForge App on a clean machine, then announce.
