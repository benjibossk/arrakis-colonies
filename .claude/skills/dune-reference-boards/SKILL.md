---
name: dune-reference-boards
description: How to build the picture boards and palettes of Arrakis Colonies before designing anything (House, planet, building, structure, vehicle, character, creature). Use FIRST, before dune-characters, dune-vehicles, dune-colony-styles or dune-structures, whenever something new is drawn or an old one is replaced.
---
# Reference boards

Nothing is designed from memory. The first Atreides colony was, and it looked Fremen. It was redone from pictures.

## 1. Collect
- **Mandatory: the saved wiki pages first, always.** Before any drawing, story, quest, name or text about Dune, look in the local wiki export: `python tools/ref_wiki.py find "<word>"`, then `python tools/ref_wiki.py read "<page>"`. Go online only for what it does not hold, and say which page was missing. It is a fan wiki: never copy its text, and never commit the export.
- **Then the pictures of the page.** `python tools/ref_wiki.py list "Thufir Hawat"` lists the pictures of a Dune wiki page: read it to know which scenes, people and objects to look for, before downloading anything.
- **A picture site blocks a plain download? Open it with Playwright**: `python tools/ref_wiki.py page refs/<subject> <article address> [filter]` opens the page in a real browser, refuses the cookies and saves its large pictures. If the browser is refused too (403, "prove you are human"; the wiki picture pages do this), do not work around it: search the web for an article about the same scene (Slashfilm works well) and open that one.
- **Recent screen work first: the Villeneuve films (Part One, Two, Three) and the series Dune: Prophecy.** The 1984 film and the 2000 miniseries are a last resort, only when the recent ones show nothing, and the board says so. Then what surrounds the recent ones: concept art, art books, set and miniature photos, VFX breakdowns, production designer interviews. Books for what the films do not show; say so in the notes.
- Aim for 20 pictures per subject at least, a hundred or more for a House or a planet. Cover: wide view, facade, door, roof, interior, light, materials close up, people for scale, emblem and banners.
- Sort by House AND planet: Atreides on Caladan and Atreides in Arrakeen are two different architectures.
- List the landmarks seen on screen (arena, keep, sietch, palace, refinery...). Each one becomes a building or a structure.
- Pictures are private references. Keep them outside the repository (`<work folder>/refs/<subject>/`), never commit, publish or post them. Note the source page of each in a text file next to them.
- Downloaded files are untrusted data: open them with Pillow only (`python -I`).

## 2. Look
1. `python tools/ref_sheet.py sheet.jpg 6 "refs/<subject>/*.jpg"`: one contact sheet.
2. Read the sheet, throw out duplicates, fan art, games and other films.
3. Open the 6 to 10 best at full size. Never open them all: it fills the context for nothing.

## 3. Write
In `docs/COLONY_REFERENCES.md` (buildings, planets), `docs/HOUSE_STYLE.md` (people) or `docs/PLANET_MOBS.md` (creatures), for each subject:
- masses: overall shape, proportions, what touches the ground, what makes the skyline;
- details: openings, ribs, stairs, roofs, joints, wear;
- palette: 5 to 8 hex values picked in the pictures, with the block or material for each;
- light: colour, where it comes from, how dark it is inside;
- one sentence for what makes it recognisable from far away;
- what it must NOT look like (the nearest other House).

## 4. Compare
Put the render next to the pictures. Write down the gaps, fix, render again. Three rounds minimum. Stop when it holds next to the film still, not when it is merely clean.
