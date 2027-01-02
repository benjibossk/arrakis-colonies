# Named NPCs (Easy NPC)

Fourteen original 64x64 player-format skins with ready-made Easy NPC presets. Generator:
`python tools/pnj_skins_dune.py [--preview out.png]` (skins in `server/kubejs/assets/dune/textures/entity/npc/`,
presets in `server/kubejs/data/dune_peuples/easy_npc/preset/humanoid/`). Skins are client assets (they travel with
the pack); presets are server data (`/reload` after changing them).

In game the players see the relief clothes, in the same style as the House people: `tools/pnj_dune.py` draws one unique
outfit per person (`python tools/pnj_dune.py <assets/dune_pillards> <assets/minecolonies> [--preview out.png]`). The preset
name carries the marker `dune:pnj/<job>`; `dune_npcs.js` adds it to the NPCs already placed in older worlds. The flat skin
is only the fallback. A new NPC needs both a skin and an entry in `GENS`.

Spoken lines: see [VOICES.md](VOICES.md).

Each preset gives a named, invulnerable, persistent humanoid NPC that looks at players. Each carries the tag
`dune_npc_<name>`, which scripts use to recognise it.

Nine of them have a job:

- `choam_factor` trades (`CHOAM_OFFERS` in the generator): it buys spice, wheat, leather and glass for solaris, and
  sells building materials, food, purified water and a few rarer goods. Each offer restocks after 30 minutes.
- `guild_agent` opens the travel menu on click (`dune_voyages.js`). Passages are still sold only at a spaceport.
- `smuggler_boss` (Arrakis port) hands out contracts (`dune_smugglers.js`): a sealed crate against a deposit, to be
  carried to another planet within three days. `smuggler_contact` waits at the three other ports and pays on delivery.
  Giedi Prime and Kaitain search travellers, so a crate may cost a fight. `/dune_contract drop` gives up the contract.
- `atreides_officer` stands in the great hall of Arrakeen (`dune_arrakeen.js`) and gives one order a day: bread, spice,
  plasteel or a Harkonnen captain. He pays solaris and reputation, and a Holtzman shield after four orders. The city is
  a structure (`dune:arrakeen`); the Guild agent on Arrakis gives its coordinates. `/dune_orders drop` gives up the order.
- `harkonnen_officer` stands in the keep of Carthag (same script, table `DUNE_CITIES`): coal, spice, plasteel or an Atreides or
  Fremen captain, and a Harkonnen rifle after four orders. He refuses Atreides, Fremen and anyone in bad standing. The guards of both
  cities leave neutral visitors alone, and fight sworn enemies, players with -20 reputation or less, and whoever hits them.
- `planetologist` works in the laboratory of every ecological station (same script, table `DUNE_CITIES`, `many: true`): fertile soil, copper,
  desert plants or glass, one request a day. Four requests give a windtrap. Harkonnen players are turned away.
- `sardaukar_bashar` collects the imperial tribute (`dune_imperium.js`): on click he tells how many days are left before
  the Sardaukar come, and takes 64 spice to clear the count.
- `fremen_naib` leads a sietch (`dune_sietch.js`): what he says depends on the Fremen reputation of the player and on
  the trial.
- `worm_master` gives the trial of the worm to players with 10 Fremen reputation: a maker hook and a thumper, then
  300 blocks to ride on a worm. The reward is a crysknife and 10 reputation. `/dune_trial reset <player>` (operator)
  starts it over.
- `water_seller` trades (`WATER_OFFERS` in the generator): purified water, a literjon and farm sand for solari, solaris
  or leather.

The first two are placed automatically, once, at every spaceport, and the Bashar at the Kaitain spaceport only, when a player comes within 48 blocks, including spaceports
built before this feature. Rebuilding a spaceport with `port here` places them again. The three Fremen are placed once
in every sietch when a player comes near; sietches already visited before this feature keep their villagers. The other NPCs have no dialogue
or trade: add them in game with the Easy NPC wand.

## Spawn

As an operator, standing where the NPC should appear:

    /easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/<name>.npc.snbt ~ ~ ~

| `<name>` | Who |
|---|---|
| `reverend_mother` | Gaius Helen Mohiam, Reverend Mother |
| `sister_a` | Bene Gesserit sister, veiled |
| `sister_b` | Bene Gesserit sister |
| `guild_agent` | Spacing Guild agent |
| `choam_factor` | CHOAM factor |
| `smuggler_boss` | Staban Tuek, head of the smugglers |
| `smuggler_contact` | Smuggler contact, at the ports |
| `fremen_naib` | Stilgar, Fremen naib |
| `worm_master` | Fremen worm master |
| `water_seller` | Fremen water seller |
| `atreides_officer` | Atreides officer |
| `harkonnen_officer` | Harkonnen officer |
| `planetologist` | Imperial planetologist |
| `sardaukar_bashar` | Sardaukar Bashar |
| `gurney` | Gurney Halleck, beside Staban Tuek at the spaceport of Arrakis |
| `rabban` | Glossu Rabban, beside the Harkonnen officer on Arrakis |
| `baron` | Baron Vladimir Harkonnen, on Giedi Prime |
| `feyd` | Feyd-Rautha Harkonnen, on Giedi Prime |
| `fenring` | Count Hasimir Fenring, on Kaitain |
| `mentat_master` | Mentat master: olive tunic, sapho mark, pale parasol |
| `jamis` | Jamis, in the sietch of Stilgar |
| `farok` | Farok, veteran of the Jihad, in his house of the veterans' quarter |
| `sand_watcher` | Fremen in a jubba over the stillsuit, hood up: third guard of a sietch |

## Looking at the player
Villagers with no AI (chiefs, factors, officers, seat guards) turn their head to the nearest player within 6 blocks, and
look ahead again once left alone (`server/kubejs/server_scripts/dune_look.js`, rules in `tools/test_look.js`). Their own
yaw is never changed. A figure whose pose matters goes in `LOK_STILL`, by tag. Spectators and invisible players are not seen.
