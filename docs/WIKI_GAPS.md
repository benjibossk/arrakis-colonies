# WIKI_GAPS - what the Dune wiki has and the modpack does not

Written 2026-12-24. We compared 123 exported pages of the Dune fandom wiki, `GAMEPLAY_DESIGN.md`, `GAPS.md` and the code. `GAPS.md` lists the state per House; this page lists **ideas from the source that nobody had written down, or that exist only as text**.

How sure is it: the state of each line comes from reading and searching the code, not from playing. Descriptions are in our own words; the wiki pages used are named in the "Source" column. The export now holds 215 pages, Guild Navigator, Ghola and Face Dancer among them. Still without a text of their own (a redirect or nothing): Gom jabbar, Voice, Suk Medical School, Holtzman Effect, Suspensors, Atomics, Spice addiction, Eyes of Ibad.

Effort: S = an evening, M = a few sessions, L = a project of its own.

## Already well covered

Worm sizes, hooks, riding and its trial; thumper; shield and slow blade; lasgun against shield; stillsuit and water; Coriolis storms; windtraps; hunter-seeker; the Voice; Guild travel; House war, treason and oath; colony styles; patrols, camps and raids.

## First batch: big effect, short work

| Idea | Source | State | What the player gets | Effort |
|---|---|---|---|---|
| The worm is seen coming | Sandworm | Done (the wake seen in game with one player, faint at night; the rest not yet seen) | A wake seen from afar (`dune_wormsign.js`), the worm half out of the sand as it comes and a funnel of sand where it strikes (dune-worms: `surface_approach`, `sand_funnels`) | M |
| Thumper as a decoy | Thumper | Done (seen in game with one player) | A thumper starts 30 s after it is planted (`ThumperBlock.java`); one beating 80 to 400 blocks from a patrol harvester draws its worm off once (`dune_harvest.js`) | M |
| Spotter | Spotter | Done (seen in game with one player; the amount of standing not checked) | Whoever flies over the harvester sees the wake first; everybody is warned and the spotter gains standing (`dune_harvest.js`) | M |
| Sardaukar in Harkonnen livery | Sardaukar, Desert War | Done (not yet tested in game) | In a Harkonnen raid some soldiers hit much harder; what they drop proves the Emperor's hand and is worth something at the Landsraad | S |
| Ritual duel | Amtal Rule, Kanly, Jamis | Done (a duel between two players seen in game; a champion fight not yet) | A circle, blades only, a stake; between players, or against a champion in a sietch or a House | S-M |
| Glowglobes | Glowglobe | Done (seen in game with one player) | A floating lamp that follows its owner or stays where it is put (`dune_glowglobe.js`) | S |
| Death still | Deathstill | Done (seen in game with one player; the refusal to Harkonnen and Corrino not yet) | The sietch takes the fallen body: standing, and a literjon on every third (`dune_deathstill.js`). Each body also gives 4 buckets to the cistern of the living sietch (`dune_sietchrooms.js`) | M |

## Second batch: one system each

| Idea | Source | State | What the player gets | Effort |
|---|---|---|---|---|
| Carryall that really lifts the harvester | Carryall | Done | The best two-player moment of the books: hook it and leave before the worm | L |
| Living sietch | Sietch | Done, seen in game by one player | Common cistern, one for the server: the naib opens a ladder hatch to a hall dug in natural rock under the sietch; water by Create pipes into the intake tank, by bucket, or 4 buckets for each death-still body. 24, 48 and 96 buckets dig a workshop (cheaper mending at the naib), a garden and quarters (ripe crops and beds, not regrown by script); each brings one choice: keep, plant or lend the water. The naib menu by reputation (workshop, water store, garden, quarters) is unchanged and needs no cistern | L |
| Kanly, the war of assassins | Kanly, War of Assassins | Done (not yet tested in game) | A formal declaration between Houses, legal targets, a penalty for the rest | M |
| Night of the betrayal | Yueh, Desert War | Partial (seen in game with one player) | Atreides only: at the wreck in the desert, at night, three waves of Harkonnen, then the flight. The falling shield is only sparks; no House base is attacked (`dune_acts.js`) | M |
| Officers taken alive | Desert War | Done (seen in game with one player; release after three minutes and execution not yet) | A captain struck to his last quarter yields; ransom him, turn him to your House, or execute him | M |
| Great Convention and family atomics | Great Convention | Done (seen in game with one player) | One charge per House, allowed on rock, forbidden on people | M |
| Landsraad votes, CHOAM shares | Landsraad, CHOAM | Done (a vote seen in game with one player; dividends not yet) | Players vote an embargo or a sanction; dividends follow the spice fields held | M |
| Poison and snooper | Poison snooper | Done (not yet tested in game) | Poisoned food and drink, detector, antidote, contracts, the House banquet | M |
| Truthsayer | Truthsayer | Done (seen in game with two players; free hearing for the Bene Gesserit not yet) | Some smuggler contracts are traps or false cargo; a Truthsayer (30 solari at the boss, free for the Bene Gesserit) hears which | M |
| Prana-bindu as actions | Weirding Way | Done (seen in game with one player) | Bene Gesserit school: Reflexes gives a sidestep (sneak twice), Silent Step a stillness that makes a coming worm lose you | M |
| Playable arena on Giedi Prime | Giedi Prime | Done (seen in game with one player) | In the triangular arena: three waves ending on the drugged gladiator, bets on oneself in solari | M |

## Third batch: the long goals

| Idea | Source | State | What the player gets | Effort |
|---|---|---|---|---|
| Water of Life and spice agony | Water of Life, Reverend Mother | Done (seen in game with one player) | Take and drown a small worm, drink, survive; feast of the sietch | L |
| Green Arrakis | Liet-Kynes | Done (seen in game with one player; stages 2 and 3 not yet reached by real planting): mesquite planted and literjons poured on it turn a 96-block region green in 3 stages (moss on the sand, up to 64 regions); spice blows rarer, never at stage 3, no harvest patrol; the water dries up day by day. Worms still hear the moss. Not tied to the war regions, which are not places | Planting and stored water turn a region green and make spice rarer there | L |
| Aboard the Heighliner | Heighliner | Done (tested in game with one player): a paid passage can be made in the hold (toggle in the Guild menu, about 90 s): a porthole where the destination grows, the Navigator's tank (spice for a boon on arrival), envoys of the Houses under the Guild's truce (one bargain a day), `dune_heighliner.js` | The hold, the porthole, the Navigator in the tank, rival Houses under truce | L |
| Jihad after a Fremen or Atreides triumph | Jihad | Done (seen in game with two players): ten war days; Fremen and Atreides players break a garrison on Enfeil (Caladan was spared), Giedi Prime, Kaitain, Salusa or Wallach (/dune_jihad march), the other Houses are hunted there and hold their ground; one fight a day and a player, the first win of the day on each side moves the war; colony raids of the victor come from the war as before. No NPC battles without a player | Ten days of commandos on the other worlds | L |
| Tleilaxu: face dancers, gholas | Bene Tleilax | Done (tested in game with one player): at a spaceport a known person stands there twice (two questions, then name the face dancer, who fights); an executed captain, or Jamis, can be bought back as a ghola and woken by blades or given water, `dune_tleilax.js` | An infiltrator with a known face, a dead character who comes back | M-L |

Smaller ones (ideas and what became of them; "done" means in the code; what has been seen in game is said line by line):

- Done (not yet seen in game): stillsuit fit and filters, baliset, desert plants with creosote (`dune_wikidesert*.js`); cutteray, solido projector, Ixian damper, spice kitchen (`dune_wikitools.js`); Suk doctor, baradye pistol, fleeing into a storm, hunter-seeker sent back (`dune_wikipeople_*.js`).
- Done (seen in game with one player): the look of the paracompass (`dune_wikidesert.js`), the pre-spice mass and its blow (`dune_presage.js`), distrans (`dune_distrans.js`).
- Done (seen in game with two players): Judge of the Change (`dune_arbiter.js`).
- Done (not yet seen in game): Orange Catholic Bible and two short filmbooks (written books, made or found in chests), notes of Sister Chenoeh (chests only); dictatel, Ecaz fogwood (sold by smugglers and Corrino caravans), spice silo, hiereg and imperial tents (ornaments); whale fur and pundi rice out of the trade crates (`dune_wikismall.js`).
- Done (seen in game with one player): the two moons in the sky, the large one with a fist and the small one with a kangaroo mouse (`planet_renderers/arrakis.json`, no shader, no phases).
- Done (seen in game with one player): a fremkit that holds its tools (`dune-worms/kit`); the raw Water of Life kills without the rite, is drawn again once a day and sold (`dune_water_poison.js`); thumpers set far apart bring several worms, capped (`ThumperChorus.java`); the sand snorkel (`dune_snork.js`).
- Partial: filmbooks are books in chests, not pages of the guide.
- Done (seen in game with one player): the kulon has its own model and a smuggler sells it (`dune_wikipeople_kulon.js`).
- Done (seen in game with one player): rooms in the sietch behind a ladder hatch, and its cistern (`dune_sietchrooms.js`). The walled doors and the choice asked by the naib are not yet seen.
- Done (seen in game with one player): water used against a worm (`dune_waterline.js`); a ridden worm tires and a thumper gives it new breath (`dune_wormcrew.js`). The second rider and the soldier riding along are not yet seen.
- Not done: the riders' calls.

## The six final goals feel alike

The goal of every House fills the same gauge to 100. The third batch gives each one a last act of its own: green Arrakis (Fremen), the duel before the Emperor (Atreides), the quota and the arena (Harkonnen), the vote of the Landsraad (Corrino), the smuggled Navigator cargo (Smugglers), the spice agony (Bene Gesserit).

Several characters of the books now stand in the world under their own name (Stilgar, Gurney Halleck, the Baron, Feyd-Rautha, Rabban, Fenring, Jamis, Gaius Helen Mohiam: presets in `data/dune_peuples`, placed by `dune_acts.js` among others). Stilgar has been seen in game; the others not yet.

## Mistakes against the lore

Fixed with this page, in the 11 languages:

- The Water of Life is the bile of a drowned young worm, not transformed spice; the secret name Usul is given when the tribe takes Paul in, before it.
- Sardaukar who fight for the Baron wear Harkonnen livery; "no colours" was wrong (English text only).
- The Mentat who gives an order after the fall of Arrakeen is Thufir Hawat, taken by the Baron. Piter de Vries dies that night.
- Guild exports are interstellar, not intergalactic.
- The ice pumps of the Polar Cap belong to Staban Tuek (2026-12-30). Esmar, his father, is dead when the game begins; the polar base was his (page Esmar Tuek).
- The Bene Gesserit receive the team at the Mother School (Wallach IX); Chapter House belongs to a much later time.

To decide or to do:

- Arrakeen and Carthag behind the Shield Wall (#249): Done (seen in game with one player). Both stand in the `shield_wall` biome only, at the nearest fitting spot to where their ring stood (placement `dune_creatures:one_site`, so the rebuilt dune-creatures jar is needed on server and clients). New worlds only.
- "Build the rocket engine" after the Guild licence: in the books only the Guild leaves a system. It stays because Ad Astra needs it.
- Bene Gesserit start on Kaitain (issue #43).
- The people of the first eras after their death: done (`dune_memory.js`, `tools/test_memory.js`), not seen in game. The era of the world decides. Jamis, Rabban, the Baron and Feyd-Rautha leave after era 1, Farok after 2, Gurney and Fenring after 3; a player who still needs one meets a memory of him, named as such. Mohiam (after era 2) and Staban Tuek (after era 3) hold a seat that players use: an heir takes it (made up, plausible). Left: Stilgar as naib, with the villages; Shaddam and Irulan in the Emperor's camp.
- Mission `wx_embassy`, way Openly: done, not seen in game. Page Dortujla: Odrade had her carry the offer to the Honored Matres. One of the three Sisters is now Dortujla; she must arrive alive.
- The friends of Siona: decided and done. Ten friends and Siona, eleven in all. Page Siona Atreides gives ten lost companions, page Forbidden Forest eleven who left; both now fit "The stolen journals" and `q4_wood` ("Ten Names"), in the 11 languages.

## Second audit: what is left, most useful first

Written 2026-12-30, from the English texts, the scripts and the 215 pages. Each absence was searched in the code; nothing was tried in game. A name with no hit in the export is not proposed as a fact: Hagal is only named on the page Poison snooper, Tarahell only on the pages Otheym and Muad'Dib's Jihad.

| # | Gap | Wiki page | Where | Proposal | Effort |
|---|---|---|---|---|---|
| 1 | Done, see above: The Baron, Feyd-Rautha, Rabban and Jamis are placed beside the officers in every era, long after their deaths; nothing takes Mohiam (Wallach IX) or Farok away either | Vladimir Harkonnen, Feyd-Rautha Harkonnen, Gaius Helen Mohiam, Farok | `dune_acts.js` (`ACT_PEOPLE`, `actPeople`), which does not read the era | A last era for each of them. A player whose story still needs one meets a "memory" of him, as Jamis already is after the Amtal | M |
| 2 | No sietch changes its naib | Naib, Stilgar, Jamis | nothing in `dune_sietch.js`, `dune_challenge.js` | One usually had to kill the last naib; Stilgar took Sietch Tabr that way. Standing first, then the call before the tribe, then a duel without shield. Living villages are being written on their own branch | L |
| 3 | Done as a social rule (`dune_shield_ban.js`, not seen in game): Personal shields still work under Leto II | Leto Atreides II | `dune_shield.js`, `dune_quota_engine.js` | The fourth era forbids them: a worn shield raises the suspicion of the Fish Speakers. Written in LIVING_STORY.md, not in the code | S |
| 4 | The other naibs have no name | Naib | names of sietches and camps, `dune_camps.js` | Ghadhean al-Fali, Rajifiri, Saajid, Tasmin, Bikouros, Hobars and others, one for each sietch | S |
| 5 | The Amtal gives two rings and no duty | Jamis | `dune_acts.js` (`actAmtal`) | The winner inherits the household: Harah, Kaleff, Orlop, a coffee service. A home in the sietch to feed for some days, then a friend there | M |
| 6 | Done (`dune_agony.js`, not seen in game): the feast after the rite was already there (`/dune_agony feast`), this list had missed it; the changed water now goes round and all who are there have a short vision, one for each era. It may be held at any hour. Before: the sietch does not share the Water of Life | Water of Life, Sietch | `dune_acts.js` (last act of the Sisterhood), `dune_sietchrooms.js` | After a successful rite the changed water is shared: a night feast in the sietch, a short vision for all who are there | S |
| 7 | Done (`dune_wensicia.js`, not seen in game): in the third era she is at the shigawire workshop on Salusa, once an operator has opened it (`/dune_salusafolk on`); after the mission `e3_faradn` she is banished there. The workshop as the place is made up; the wiki only says an isolated place on Salusa. Before: only spoken of, in three texts | Wensicia Corrino | `dune_salusa.js`, chapter of the third era | Meet her at Salusa, then see Farad'n banish her | S |
| 8 | Done (`dune_edric.js`, not seen in game): in the second era the creature in the upper hall of the Guild house is Edric; being hidden beside him is only told, no rule of the game uses it. Before: Edric has a name and few words, no body | Edric, Guild Navigator | `dune_story_d2b.js`, `dune_navigator_model.js` | Show him in his tank of orange gas in the second era: oracles hardly see one another, so whoever stands near him is hidden from Paul | M |
| 9 | Done (`dune_rsd.js`, not seen in game): the closed wet garden was already there (`tools/place_rsd.py`), this list had missed it; in the first era her note is now under its great leaves, and a Sister reads the dots. Before: Lady Fenring's warning is one line, without the room | Margot Fenring | mission `c1_house` | A closed wet garden in the Residency of Arrakeen, with her note to find | S |
| 10 | The Great Spice War is not told: no Beakkal, no Korona, no Zanovar | Great Spice War (expanded books) | `dune_d5x.js` (memories) | One more "memory": spice hoards seized by Sardaukar before the game begins | M |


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
