# House character style (reference)

This is the approved look for every character of the pack. New characters, jobs and
Houses start from these tools and are compared with these images before a merge.

![Smugglers, Corrino, Atreides](style/houses_1.jpg)
![Bene Gesserit, Harkonnen, Fremen](style/houses_2.jpg)

The House banners are the first reference: `docs/curseforge/img/house_{at,co,ct,fr,hk,bg}.jpg`.

## Rules

- Same body build for everyone: layered boxes over a plain skin, few colours, no fine detail.
- Two or three colours per House, taken from the palette `P` in `tools/habitants_dune.py`.
- One outfit, one haircut and one headgear per job. The job must be readable from afar.
- Variants stay discreet: natural hair shades, women's hairstyles, a rare scar or wrinkles.
- No beards, mohawks, jewels, tattoos or headgear in a colour outside the House palette.
- Harkonnen are bald and pale. Fremen keep the turban and blue eyes. Bene Gesserit are
  veiled (sisters) or wear the gold-trimmed hood (Reverend Mother). Guards wear closed helmets.

## Tools

| File | Role |
| --- | --- |
| `tools/relief_pillards.py` | Box and texture engine, shared materials (`MAT`) |
| `tools/habitants_dune.py` | House palettes, clothes and bodies per job |
| `tools/tetes_dune.py` | Heads: cuts, headgear, variants (`NV` must equal `DunePillards.NB_TETES`) |
| `tools/pnj_dune.py` | Named NPCs (CHOAM factor, Guild agent, officers...): one unique outfit each, own palettes |
| `tools/synoche_dune.py` | Army of Enfeil (House Synoche): foot soldier, marksman, officer, tower guard. Not summoned yet, see `docs/ENFEIL.md` |
| `tools/apercu_relief.py` | Contact sheet without starting the game |

Do not edit the generated files in `relief/` by hand: change the generator and run it again.

A named NPC gets a House look with an `insertion` in its `CustomName`, for example
`"insertion":"dune:benegesserit/noble"`. Never rely on the translated name.

## Check before a merge

1. Contact sheet with `apercu_relief.py`, men and women, next to the House banner.
2. In game: at least one row per House, several characters per job.
