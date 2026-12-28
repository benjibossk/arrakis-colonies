# WIKI_GAPS - what the Dune wiki has and the modpack does not

Written 2026-12-24. We compared 123 exported pages of the Dune fandom wiki, `GAMEPLAY_DESIGN.md`, `GAPS.md` and the code. `GAPS.md` lists the state per House; this page lists **ideas from the source that nobody had written down, or that exist only as text**.

How sure is it: the state of each line comes from reading and searching the code, not from playing. Descriptions are in our own words; the wiki pages used are named in the "Source" column. Pages that were not in the export and would help next: Gom jabbar, Voice, Guild Navigator, Suk Medical School, Holtzman Effect, Suspensors, Ghola, Face Dancer, Atomics, Spice addiction, Eyes of Ibad.

Effort: S = an evening, M = a few sessions, L = a project of its own.

## Already well covered

Worm sizes, hooks, riding and its trial; thumper; shield and slow blade; lasgun against shield; stillsuit and water; Coriolis storms; windtraps; hunter-seeker; the Voice; Guild travel; House war, treason and oath; colony styles; patrols, camps and raids.

## First batch: big effect, short work

| Idea | Source | State | What the player gets | Effort |
|---|---|---|---|---|
| The worm is seen coming | Sandworm | In work | Half the body out of the sand when it charges, a wake seen from afar, a funnel of sand when it strikes | M |
| Thumper as a decoy | Thumper | Partial | A running thumper pulls a worm away from the harvester it hunts; delayed start | M |
| Spotter | Spotter | Text only | A player in an ornithopter sees the wake and warns the harvester crew earlier than anyone on the ground | M |
| Sardaukar in Harkonnen livery | Sardaukar, Desert War | Done (not yet tested in game) | In a Harkonnen raid some soldiers hit much harder; what they drop proves the Emperor's hand and is worth something at the Landsraad | S |
| Ritual duel | Amtal Rule, Kanly, Jamis | Done (not yet tested in game) | A circle, blades only, a stake; between players, or against a champion in a sietch or a House | S-M |
| Glowglobes | Glowglobe | Absent | A floating lamp that follows its owner or stays where it is put | S |
| Death still | Deathstill | Done (not yet tested in game) | A fallen fighter leaves a body; the death-still beside a sietch's water seller takes it for the tribe (standing, and water on every third) | M |

## Second batch: one system each

| Idea | Source | State | What the player gets | Effort |
|---|---|---|---|---|
| Carryall that really lifts the harvester | Carryall | Done | The best two-player moment of the books: hook it and leave before the worm | L |
| Living sietch | Sietch | Done, not tested in game | Common cistern, one for the server: the naib opens a ladder hatch to a hall dug in natural rock under the sietch; water by Create pipes into the intake tank, by bucket, or 4 buckets for each death-still body. 24, 48 and 96 buckets dig a workshop (cheaper mending at the naib), a garden and quarters (ripe crops and beds, not regrown by script); each brings one choice: keep, plant or lend the water. The naib menu by reputation (workshop, water store, garden, quarters) is unchanged and needs no cistern | L |
| Kanly, the war of assassins | Kanly, War of Assassins | Done (not yet tested in game) | A formal declaration between Houses, legal targets, a penalty for the rest | M |
| Night of the betrayal | Yueh, Desert War | Done | The House shield goes down from the inside, attack by night, flight into the desert | M |
| Officers taken alive | Desert War | Done (not yet tested in game) | A captain struck to his last quarter yields; ransom him, turn him to your House, or execute him | M |
| Great Convention and family atomics | Great Convention | Done | One charge per House, allowed on rock, forbidden on people | M |
| Landsraad votes, CHOAM shares | Landsraad, CHOAM | Done (not yet tested in game) | Players vote an embargo or a sanction; dividends follow the spice fields held | M |
| Poison and snooper | Poison snooper | Done (not yet tested in game) | Poisoned food and drink, detector, antidote, contracts, the House banquet | M |
| Truthsayer | Truthsayer | Done (not yet tested in game) | Some smuggler contracts are traps or false cargo; a Truthsayer (30 solari at the boss, free for the Bene Gesserit) hears which | M |
| Prana-bindu as actions | Weirding Way | Done (not yet tested in game) | Bene Gesserit school: Reflexes gives a sidestep (sneak twice), Silent Step a stillness that makes a coming worm lose you | M |
| Playable arena on Giedi Prime | Giedi Prime | Done (not yet tested in game) | In the triangular arena: three waves ending on the drugged gladiator, bets on oneself in solari | M |

## Third batch: the long goals

| Idea | Source | State | What the player gets | Effort |
|---|---|---|---|---|
| Water of Life and spice agony | Water of Life, Reverend Mother | Done | Take and drown a small worm, drink, survive; feast of the sietch | L |
| Green Arrakis | Liet-Kynes | Done (not yet tested in game): mesquite planted and literjons poured on it turn a 96-block region green in 3 stages (moss on the sand, up to 64 regions); spice blows rarer, never at stage 3, no harvest patrol; the water dries up day by day. Worms still hear the moss. Not tied to the war regions, which are not places | Planting and stored water turn a region green and make spice rarer there | L |
| Aboard the Heighliner | Heighliner | Done (tested in game with one player): a paid passage can be made in the hold (toggle in the Guild menu, about 90 s): a porthole where the destination grows, the Navigator's tank (spice for a boon on arrival), envoys of the Houses under the Guild's truce (one bargain a day), `dune_heighliner.js` | The hold, the porthole, the Navigator in the tank, rival Houses under truce | L |
| Jihad after a Fremen or Atreides triumph | Jihad | Done (not yet tested in game): ten war days; Fremen and Atreides players break a garrison on Caladan, Giedi Prime, Kaitain, Salusa or Wallach (/dune_jihad march), the other Houses are hunted there and hold their ground; one fight a day and a player, the first win of the day on each side moves the war; colony raids of the victor come from the war as before. No NPC battles without a player | Ten days of commandos on the other worlds | L |
| Tleilaxu: face dancers, gholas | Bene Tleilax | Done (tested in game with one player): at a spaceport a known person stands there twice (two questions, then name the face dancer, who fights); an executed captain, or Jamis, can be bought back as a ghola and woken by blades or given water, `dune_tleilax.js` | An infiltrator with a known face, a dead character who comes back | M-L |

Smaller ones, when a neighbouring system is being worked on: fremkit complete with paracompass, stillsuit quality (Fremen make against copies), water as a poison for the worm, the maker's rider calls and the worm's fatigue, two moons, filmbooks as guide pages to find, baliset, Suk doctor in the colony, Judge of the Change, pre-spice mass, distrans.

## The six final goals feel alike

The goal of every House fills the same gauge to 100. The third batch gives each one a last act of its own: green Arrakis (Fremen), the duel before the Emperor (Atreides), the quota and the arena (Harkonnen), the vote of the Landsraad (Corrino), the smuggled Navigator cargo (Smugglers), the spice agony (Bene Gesserit).

No character of the books stands in the world under their own name either: they are only mentioned in quests.

## Mistakes against the lore

Fixed with this page, in the 11 languages:

- The Water of Life is the bile of a drowned young worm, not transformed spice; the secret name Usul is given when the tribe takes Paul in, before it.
- Sardaukar who fight for the Baron wear Harkonnen livery; "no colours" was wrong (English text only).
- The Mentat who gives an order after the fall of Arrakeen is Thufir Hawat, taken by the Baron. Piter de Vries dies that night.
- Guild exports are interstellar, not intergalactic.
- The Bene Gesserit receive the team at the Mother School (Wallach IX); Chapter House belongs to a much later time.

To decide or to do:

- Arrakeen and Carthag behind the Shield Wall (#249): Done (not yet tested in game). Both stand in the `shield_wall` biome only, at the nearest fitting spot to where their ring stood (placement `dune_creatures:one_site`, so the rebuilt dune-creatures jar is needed on server and clients). New worlds only.
- "Build the rocket engine" after the Guild licence: in the books only the Guild leaves a system. It stays because Ad Astra needs it.
- Bene Gesserit start on Kaitain (issue #43).

## Carryall lift: the plan it was built from (#232, done)

The code is in `mods-src/dune-ships` (`Lifts.java`, `Cargo.java`) and `dune_lift.js`. Scripts alone cannot do it. The patrol harvester (dune_harvest.js) is plain blocks in the world, 42 x 20 at the
base, and only the carryall is a Sable craft (dune-ships). Steps, the first one deciding whether the rest is worth it:

1. Prototype in dune-ships: an operator command that assembles the harvester under a hovering carryall with
   SubLevelAssemblyHelper (as ShipBuilder does) and joins the two crafts with a fixed constraint (HelmBlockEntity
   already anchors a craft to the world). Measure: server time of the assembly, flight with that mass, chest and
   decorations surviving, a restart while hooked (the constraint has to be made again from saved data).
2. A winch block in the carryall floor and a hook key for the pilot: it takes only a harvester of a patrol,
   marked by its site, never blocks of a claim, a colony or a player build.
3. Game: the crew calls for the lift at worm sign; a second player holds the hatch or rides the harvester; hooked in
   time, the hold is saved and paid at a spaceport; too late, the worm takes the harvester and breaks the hook.
4. Setting the harvester down, or removing it at the port: never leave a Sable craft adrift.

If step 1 is too heavy for the server, fall back on a smaller dedicated harvester, a new model.
