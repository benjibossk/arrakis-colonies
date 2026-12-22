# Named NPCs (Easy NPC)

Eight original 64x64 player-format skins with ready-made Easy NPC presets. Generator:
`python tools/pnj_skins_dune.py [--preview out.png]` (skins in `server/kubejs/assets/dune/textures/entity/npc/`,
presets in `server/kubejs/data/dune_peuples/easy_npc/preset/humanoid/`). Skins are client assets (they travel with
the pack); presets are server data (`/reload` after changing them).

Each preset gives a named, invulnerable, persistent humanoid NPC that looks at players. Each carries the tag
`dune_npc_<name>`, which scripts use to recognise it.

Two of them have a job:

- `choam_factor` trades (`CHOAM_OFFERS` in the generator): it buys spice, wheat, leather and glass for solaris, and
  sells building materials, food, purified water and a few rarer goods. Each offer restocks after 30 minutes.
- `guild_agent` opens the travel menu on click (`dune_voyages.js`). Passages are still sold only at a spaceport.

Both are placed automatically, once, at every spaceport when a player comes within 48 blocks, including spaceports
built before this feature. Rebuilding a spaceport with `port here` places them again. The other NPCs have no dialogue
or trade: add them in game with the Easy NPC wand.

## Spawn

As an operator, standing where the NPC should appear:

    /easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/<name>.npc.snbt ~ ~ ~

| `<name>` | Who |
|---|---|
| `reverend_mother` | Bene Gesserit Reverend Mother |
| `sister_a` | Bene Gesserit sister, veiled |
| `sister_b` | Bene Gesserit sister |
| `guild_agent` | Spacing Guild agent |
| `choam_factor` | CHOAM factor |
| `smuggler_boss` | Smuggler boss |
| `fremen_naib` | Fremen naib |
| `atreides_officer` | Atreides officer |
