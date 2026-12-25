# The books against the pack: what is covered, what can be added

Written 2026-12-25. The owner asked two things: compare the plan of [LIVING_STORY.md](LIVING_STORY.md) with the whole history told in the books, and make the game much longer than the 95 hours of that plan. This page answers both. Part A is the comparison, part B the extension, part C the hours.

This is an unofficial fan project. Facts are summarised in our own words. No text of a book or a wiki is copied, and no book was downloaded.

## 0. How to read this page

**Two groups of books.** They do not always agree, so every table says which one it uses.

- **FH**: the six novels of Frank Herbert. They win when there is a conflict.
- **BH/KJA**: the novels of Brian Herbert and Kevin J. Anderson. Optional content, never needed to finish the story.

**State**: *in* = code or models exist in the pack, often not yet tested in play; *part* = something exists but not this event; *planned* = in LIVING_STORY; *absent*.

**Value**: how much it adds to play, high, medium or low. **Cost**: small (a script or a table), medium (a new system on existing files), large (new places, models, voices or Java).

**(E)** estimated hours. Nobody has played them. **(u)** unverified: from general knowledge, not confirmed on a page we could read.

**Sources, honestly.** The Dune wiki on Fandom refused our automated reader (error 402). We did not try to get around it. The comparison therefore uses the Wikipedia page of each book, LitCharts and the official reading order, plus the facts the project had already taken from the wiki (`lore/connaissance`, [WIKI_GAPS.md](WIKI_GAPS.md)). SuperSummary and TV Tropes also refused later requests. These pages are short, so small events of each book are missing here. **Before any text is written for a chapter, a person should read the wiki page or the book for that chapter.**

## 1. In short

1. The pack covers the first novel well and *Dune Messiah* in part. *Children of Dune* to *Chapterhouse* are planned only. The BH/KJA books are almost absent.
2. The plan of six eras was right in its shape, but had eight mistakes of fact (section 2). The main ones: no battle at the Keep in *Children*, no worms and no rebel army in *God Emperor*, and Rakis is lost on purpose in *Heretics*.
3. Nine chapters are worth adding. They use the worlds we have, plus **one** new shared world for all the distant places.
4. **200 hours per profile with four players can be reached, but only when everything is built**: about 135 to 150 hours of story seen once, and 50 to 65 hours of systems that renew themselves. Without eras 4 to 6 the honest figure is 110 to 125.
5. The endless game should not wait for era 6. A new cycle with changed rules can open after era 2.
6. Batch 1 (the front) and batch 2 (the great battle) do not move.

# Part A. Comparison

## 2. Mistakes found in the plan

| # | The plan said | The books say | What we do |
| --- | --- | --- | --- |
| 1 | *Messiah* is 12 years later | Paul has **reigned** 12 years when it starts. The first novel already covers more than two years after the landing, so this is about 14 years after 10191 (calculated) | Text corrected |
| 2 | *Children*: battle of the Keep against Alia's guard | No such battle. Alia, held by the memory of the Baron, takes her own life. The real violence is the Fremen revolt, the tigers sent at the twins, and the broken qanats | The battle becomes the **Fremen civil war**; the Keep is kept as our own branch |
| 3 | *Children*: green land simply spreads | Leto first breaks the qanats to slow the change, and it continues later under his rule | Becomes a hinge |
| 4 | *God Emperor*: worms not mentioned | There are **no worms left** except Leto. This changes spice, thumpers and riding | World rule corrected |
| 5 | *God Emperor*: a rebel army | No large battle in the book. Face Dancers attack his procession at Onn, then he falls at the bridge near Tuono through Siona, Duncan and Nayla | The ambush is the book path. The army is marked as our branch |
| 6 | *Heretics*: defend Rakis and save it | Rakis is destroyed, and Teg's fight there is a **deliberate provocation**. One worm leaves | "Hold until the worm leaves". Saving Rakis is marked as our branch |
| 7 | *Heretics*: only Rakis | Much of the book is on **Gammu, the former Giedi Prime** | New chapter, on a world we already have |
| 8 | *Chapterhouse*: assault on "the stronghold" | Two battles, **Gammu then Junction**. The orders merge through Murbella, after a trap | Named and corrected |

Also to know:

- The date of Leto's death differs between sources: 13724, 13725 or 13728 AG. **Do not show a date in game.** "About 3,500 years" is safe.
- The gap between *Heretics* and *Chapterhouse* is not given by one agreed figure. "Soon after" is safe.
- "House armies forbidden" under Leto was not confirmed. The confirmed facts are that the Houses lost their power and that the Fish Speakers replaced the Sardaukar.
- Our Enfeil battle uses film content (House Synoche, Okimora). `FREMEN_WAR.md` says the name itself is in *Dune Messiah*; we could not confirm it again.

## 3. The six novels (FH)

### 3.1 Dune

Sources: [Dune (novel)](https://en.wikipedia.org/wiki/Dune_(novel)), [Sardaukar](https://en.wikipedia.org/wiki/Sardaukar), `lore/connaissance`.

| Element | Kind | State | Value | Cost |
| --- | --- | --- | --- | --- |
| Fall of Arrakeen, Yueh's betrayal | Event, battle | in: `dune_acts.js` | high | done |
| Amtal duel, Jamis, name in the tribe | Event | in: `dune_duel.js`, `dune_acts.js` | high | done |
| Worm riding and its trial | Event, creature | in: `dune_sietch.js`, `dune-worms` | high | done |
| Water of Life | Event | in: `dune_agony.js` | high | done |
| Harvester saved by a carryall | Event, machine | in: `dune_lift.js` | high | done |
| Banquet, poison, hunter-seeker | Event, technology | in: `dune_banquet.js`, `dune_poison.js` | medium | done |
| Shield, lasgun, atomics on rock | Technology | in | high | done |
| Four schools | Factions | in: `dune_schools.js` | medium | done |
| Duel with Feyd-Rautha | Character, boss | in: last acts | high | done |
| Desert raids that cut the spice, two years | War | **planned**: the front | high | medium |
| Plain of Arrakeen: storm, broken wall, worms, Sardaukar | Battle | **planned**: great battle | high | large |
| Harkonnen sabotage left for the Duke (u), Judge of the Change | Event, character | absent | high | small |
| Liet-Kynes and the ecological stations | Character, place | part: structure and quest text | medium | small |
| Gurney among the smugglers | Character | part: present, no story of his own | medium | small |
| Hawat, captive and misled | Character | part | medium | small |
| Southern sietches | Place | absent | medium | medium |
| Two moons, filmbooks, baliset, fremkit | Details | absent or part | low | small each |

### 3.2 Dune Messiah

Source: [Dune Messiah](https://en.wikipedia.org/wiki/Dune_Messiah).

| Element | Kind | State | Value | Cost |
| --- | --- | --- | --- | --- |
| The Jihad across the worlds | War | in: `dune_jihad.js`, ten war days | high | done, to enlarge |
| Stone burner | Technology | in: `dune_enfeil.js` | high | done |
| Face Dancer hidden among people | Faction | in: `dune_tleilax.js` | high | done |
| Ghola from the tanks | Technology | in: `dune_tleilax.js` | medium | done |
| Temple of Muad'Dib, pilgrims | Place | in: `dune_temple.js` | medium | done |
| Conspiracy of the Sisterhood, Guild, Tleilaxu and Irulan | Event | planned | high | medium |
| Hayt, the ghola who may turn on Paul; Bijaz | Characters | planned, Bijaz absent | high | medium |
| Edric, a Navigator who hides plotters from prescience | Character | part: a Navigator exists | medium | small |
| Farok and other tired veterans of the Jihad | Characters | absent | medium | small |
| Blind Paul leaves for the desert | Event | absent | high, as an ending | small |

### 3.3 Children of Dune

Sources: [Children of Dune](https://en.wikipedia.org/wiki/Children_of_Dune), [LitCharts](https://www.litcharts.com/lit/children-of-dune/summary).

| Element | Kind | State | Value | Cost |
| --- | --- | --- | --- | --- |
| Green regions | World change | in: `dune_green.js` | high | done |
| Laza tigers sent at the twins | Creature, event | part: **the tiger exists** in `dune-creatures` | high | small |
| Wensicia and Farad'n on Salusa Secundus | Characters, place | absent, the world exists | high | medium |
| Jacurutu, a sietch of outcasts | Place | planned | high | medium |
| The Preacher | Character | planned | high | small |
| Fremen civil war, Stilgar drawn in | War | absent | high | medium, uses the front |
| Broken qanats | War on water | absent | high | small |
| Sandtrout skin of Leto | Power | absent, sandtrout exist | medium | medium |
| Fremen device that maddens a worm with a false shield | Technology | absent | medium | small |
| Fall of Alia | Event | planned, corrected in section 2 | high | medium |

### 3.4 God Emperor of Dune

Sources: [God Emperor of Dune](https://en.wikipedia.org/wiki/God_Emperor_of_Dune), [Leto II Atreides](https://en.wikipedia.org/wiki/Leto_II_Atreides).

| Element | Kind | State | Value | Cost |
| --- | --- | --- | --- | --- |
| Green planet, last desert (Sareer), no worms | World rule | planned, corrected | high | medium |
| Spice only by the ruler's gift | Economy | planned | high for traders | small |
| Fish Speakers | Faction | planned | high | large: outfit, voices |
| Leto II, man and worm | Character | planned | high | large: one model |
| Siona's theft in the Citadel, her test in the desert | Event | absent | high | medium |
| Onn, attack by many Face Dancers with Duncan's face | Battle | absent | high | medium |
| Bridge near Tuono | Final event | absent | high | medium |
| Ixians and Hwi Noree, a device that hides from prescience | Faction, technology | absent | high for builders | medium |
| Museum Fremen | Faction | absent | medium | small |
| Hidden spice hoard | Place, treasure | planned | high for explorers | small |

### 3.5 Heretics of Dune

Sources: [Heretics of Dune](https://en.wikipedia.org/wiki/Heretics_of_Dune), [Arrakis](https://en.wikipedia.org/wiki/Arrakis).

| Element | Kind | State | Value | Cost |
| --- | --- | --- | --- | --- |
| Rakis, desert again, worms back from Leto's sandtrout | World rule | planned | high | small |
| Sheeana, the girl whom worms obey | Character | planned | high | small |
| Honored Matres, very fast fighters | Faction | planned | high | large: outfit, voices, combat |
| Miles Teg | Character | planned | high | medium |
| Gammu and the sealed Harkonnen no-globe | Place | absent, the world exists | high | medium |
| Leto's hoard and message, found through Sheeana | Event | absent | high for explorers | small |
| Spice made in tanks | Technology | planned | high for builders | small |
| No-ship | Machine | absent | high for builders | medium |
| Destruction of Rakis, one worm saved | Battle | planned, corrected | high | large |
| Priests of Rakis, Tleilaxu Master Waff | Factions | absent | medium | small |

### 3.6 Chapterhouse: Dune

Source: [Chapterhouse: Dune](https://en.wikipedia.org/wiki/Chapterhouse:_Dune).

| Element | Kind | State | Value | Cost |
| --- | --- | --- | --- | --- |
| A green world turned into desert | World change | planned: `dune_green.js` reversed, on Wallach IX | high | medium |
| Battle of Gammu, then Junction | Battles | absent by name | high | medium |
| The trap: a weapon that kills without a wound | Event | absent | high, a good twist | small |
| Murbella joins both orders | Event | planned | high | small |
| Lampadas lost | Event | absent | low, told only | small |
| Scytale and his hidden cells | Character | absent | medium | small |
| Escape of the no-ship with worms | Event | absent | high, opens the endless game | medium |
| Futars, half man half beast, made to hunt Matres | Creature | absent | medium | medium |
| Daniel and Marty | Mystery | absent | low, keep as a mystery | small |

## 4. The other books (BH/KJA)

Official order: [dunenovels.com](https://dunenovels.com/chronological-order-of-dune-books/).

| Book | Playable material | State | Value | Cost |
| --- | --- | --- | --- | --- |
| [The Butlerian Jihad](https://en.wikipedia.org/wiki/Dune:_The_Butlerian_Jihad) | Cymeks attack Salusa Secundus; slave revolt on Poritrin; Selim, first worm rider; Titans; Earth destroyed | absent. **Salusa, worms and the riding trial exist** | high | medium |
| [The Machine Crusade](https://en.wikipedia.org/wiki/Dune:_The_Machine_Crusade) | Ix freed from the machines; swordmasters trained by a machine; first space folding | absent | medium | medium |
| [The Battle of Corrin](https://en.wikipedia.org/wiki/Dune:_The_Battle_of_Corrin) | Plague, where spice helps; last machine world, hostages; start of the Atreides and Harkonnen feud | absent | medium | large as a battle, small as a story |
| [Sisterhood](https://en.wikipedia.org/wiki/Sisterhood_of_Dune), [Mentats](https://en.wikipedia.org/wiki/Mentats_of_Dune), [Navigators of Dune](https://en.wikipedia.org/wiki/Navigators_of_Dune) | Crowds who destroy machines against a shipping company; raid on the Mentat school; Sisters move to Wallach IX; Valya Harkonnen | absent. Wallach IX and schools exist | medium: "machine or no machine" suits Create | medium |
| [House Atreides](https://en.wikipedia.org/wiki/Dune:_House_Atreides) | Ix taken by the Tleilaxu; invisible Harkonnen ship; Leto's trial; Duncan hunted; Pardot Kynes | absent | high | medium |
| [House Harkonnen](https://en.wikipedia.org/wiki/Dune:_House_Harkonnen) | Swordmaster training on Ginaz; resistance under Ix; Gurney's escape | part: the Swordmaster school | medium | medium |
| [House Corrino](https://en.wikipedia.org/wiki/Dune:_House_Corrino) | False spice that kills Navigators; liberation of Ix | absent | high | medium |
| [Caladan trilogy](https://en.wikipedia.org/wiki/The_Caladan_Trilogy) | Drug trade on Caladan; pest in the fishing waters; Jaxson Aru's revolt; hidden spice refinery | absent. Caladan exists | medium | small to medium |
| [Princess of Dune](https://en.wikipedia.org/wiki/Princess_of_Dune) | Irulan and Chani, two years before *Dune* | absent | low | small |
| [Paul of Dune](https://en.wikipedia.org/wiki/Paul_of_Dune) | War of Assassins between Ecaz and Moritani, on Grumman; a great bomb to disarm; rebels of the Jihad | part: `dune_kanly.js`, House names in votes | high | medium |
| [The Winds of Dune](https://en.wikipedia.org/wiki/The_Winds_of_Dune) | Jessica's return; Bronso, who writes against the legend | absent | medium | small |
| [Hunters of Dune](https://en.wikipedia.org/wiki/Hunters_of_Dune) | No-ship lost in space; Matre rebels; Face Dancers inside every power | absent | medium | large |
| [Sandworms of Dune](https://en.wikipedia.org/wiki/Sandworms_of_Dune) | Worms of the sea on Buzzell; plague; machine city | absent | low to medium | large |
| [Short stories](https://en.wikipedia.org/wiki/Tales_of_Dune) | Small scenes. Useful: *The Waters of Kanly* (Gurney's revenge), *Blood of the Sardaukar* | absent | low | small, as notes to find |

### Where the two groups disagree

| Subject | FH | BH/KJA | Rule for the pack |
| --- | --- | --- | --- |
| Butlerian Jihad | Distant past, few details; a revolt against machines and the habit of leaning on them | A long war against an army of robots and cymeks | Shown only as a legend in a "memory" chapter |
| No-ships | Come after Leto II | An invisible ship exists before Paul is born | The machine opens in era 5. The early ship is told, never built |
| Daniel and Marty | A mystery, hinted to be Face Dancers | Old machine minds | No answer given |
| Enemy beyond the Scattering | Unknown | The machines | Unknown, and different in each endless game |

# Part B. The extension

## 5. Three rules that keep it possible

1. **Worlds we have first.** Eight exist: Arrakis, Caladan, Giedi Prime, Kaitain, Salusa Secundus, Wallach IX, Enfeil and the Heighliner. Giedi Prime becomes Gammu, a part of Wallach IX becomes Chapterhouse, Arrakis becomes Rakis.
2. **One new world at most: the Far Worlds.** One dimension with bounded sites far from each other: the caves of Ix, a field on Grumman, Junction, an island of Buzzell, and later the worlds of the Scattering. One set of files instead of five planets. Same principle as Enfeil: arrive, play the site, leave.
3. **The past is played as a memory, not as an era.** In FH, a Reverend Mother carries the lives of her ancestors. The pack already has the Water of Life. After it, a Reverend Mother may open one of these lives to the group: a bounded event of 30 to 60 minutes, played in several parts, with borrowed equipment. Dates stay correct, the base is not touched, and a group that dislikes the BH/KJA books skips it. Sharing it with a whole group is our own licence.

## 6. Nine chapters

Hours are unique story for a group of four (E). Sites, enemies and prices are new; systems are reused.

| # | Chapter | When | Books | Hours | Cost |
| --- | --- | --- | --- | --- | --- |
| C1 | The poisoned gift | Era 1, start | FH | 4 | small |
| C2 | The years of the desert | Era 1, before the last battle | FH | 5 | medium |
| C3 | Four memories | From the Water of Life on | BH/KJA | 13 | medium each |
| C4 | The hidden face | Era 2 | FH | 6 | medium |
| C5 | The lion's prison | Era 3 | FH | 6 | medium |
| C6 | The last desert and the makers of Ix | Era 4 | FH | 10 | large |
| C7 | Gammu | Era 5 | FH | 8 | medium |
| C8 | Buzzell and Junction | Era 6 | FH | 7 | medium |
| C9 | The ship without a name | After era 6 | FH | 3 | medium |
| | **Total** | | | **62** | |

### What each taste does

| # | Create builder | Explorer and trader | Fighter | Colony builder |
| --- | --- | --- | --- | --- |
| C1 | Repair sabotaged harvesters and find which part was changed | Find hidden Harkonnen stores; bargain with the smugglers | Clear the last Harkonnen cells | House the workers who were left behind |
| C2 | Hidden workshop in a sietch: small, quiet, short of water | Paths to the southern sietches, by worm | Raids that cut the spice; find Gurney's band | Hide and feed families in the south |
| C3 | Build a trap for a cymek; restart a line under Ix | Find what opens each memory | Four short battles, two bosses | Shelter a city during the attack |
| C4 | Detectors for false faces; a clinic for burned eyes | Follow a Tleilaxu trade line back to its source | Guard a procession; face the ghola | Veterans come home: work or trouble |
| C5 | Fix qanats faster than they are broken | Reach Farad'n's court; find Jacurutu | Hunt the tigers and those who guide them | Choose fields or desert for each region |
| C6 | Ixian orders: precise parts, forbidden machines, a hidden room | Search the Citadel records; trade under quota | Break into the Citadel; Onn; the bridge | Live under quota, with Fish Speakers as guests |
| C7 | First no-ship parts from the globe; spice from tanks | Open the Harkonnen no-globe; find Leto's hoard | Escape Gammu with Teg; first Honored Matres | Take in refugees from Rakis |
| C8 | Move worms and sand, keep a desert running | Buzzell stones, a new money | Gammu again, then Junction | Turn a green region into desert, move the people |
| C9 | Finish the no-ship | Choose the first course | Defend the launch | Decide who leaves and who stays |

### Battle, boss and reuse

| # | Main battle | Boss | Reuses |
| --- | --- | --- | --- |
| C1 | None: an ambush at a harvester | A Harkonnen officer who left the traps | `dune_harvest.js`, `dune_officers.js`, ecological station |
| C2 | A convoy caught in a storm | Rabban | Front, `dune_storms.js`, worms, `dune_smugglers.js` |
| C3 | Cymeks at the gates (Salusa); first ride of Selim (Arrakis); War of Assassins (Grumman); liberation of Ix | A cymek Titan; a Moritani swordmaster | `dune_sietch.js`, `dune_kanly.js`, great battle |
| C4 | Enfeil, already planned | The ghola, or the Face Dancer who took a friend's face | `dune_tleilax.js`, `dune_temple.js`, `dune_enfeil.js` |
| C5 | Fremen civil war around the qanats | Pair of tigers, then the Sardaukar who trains them | `laza_tiger`, `salusa_prison`, `dune_green.js`, front |
| C6 | Onn: the attackers all wear one face | Leto II: an event to survive, not a health bar to empty | `dune_choam.js`, `dune_imperium.js`, Face Dancers |
| C7 | Break out of Gammu; then hold Rakis until the worm leaves | A Honored Matre, as fast as our prana-bindu | Giedi Prime, `dune_prana.js`, `dune_lift.js` |
| C8 | Junction: won, then the trap closes | The Great Honored Matre, or Murbella's trial | Great battle, `dune_atomics.js`, Far Worlds |
| C9 | Launch under fire | None | `dune-ships`, `dune_heighliner.js` |

The Ix memory is the best one for Create: the group enters through the tunnels, restarts one production line in secret, equips the workers, then opens the gates to the allied army. Its battle depends on what was built.

### Aim of each House

A House of era 1 cannot simply exist 5,000 years later. From era 4 on, players lead **the heirs** of their House. Heirs marked * are our invention.

| House | C1, C2 | C4 | C5 | C6 | C7, C8 |
| --- | --- | --- | --- | --- | --- |
| Atreides | Survive the gift, then come back | Protect Paul, or the truth | Save the twins | Siona's line: rebel, or serve | Teg's side: get the worm out |
| Harkonnen | Leave traps, keep the profit | Sell to both sides | Use the Baron's voice inside Alia | A name erased: a secret family* | Take back the no-globe on Gammu |
| Corrino | Hide the Emperor's hand | Pay the plot, or betray it | Put Farad'n on the throne | Keep the memory of the Sardaukar* | Lead an army for hire* |
| Fremen | Hold the south | Judge the cost of the war | Win the civil war | Museum Fremen who learn again | The people of Rakis: save the worms |
| Smugglers | Keep the routes under any master | Carry the plotters or sell them | Water and seed, both forbidden | Break the quota with Ix | Run the no-ships |
| Bene Gesserit | Prepare the legend | Save the bloodline | Recognise Alia's fall | Know what Leto wants | Merge the orders, or refuse |

## 7. The endless game: the Scattering

FH says that people left in great numbers for unknown space and that some came back changed. It does not say where they went. We are free there without breaking the books.

**A course.** The group chooses one of three destinations. Each is drawn from four lists, and the same combination does not return until half of the list has been used:

| Drawn | Examples |
| --- | --- |
| Land | Black sand, moor, salt, ruins, gardens gone wild, caves |
| People there | A lost colony, Face Dancers, Matres, smugglers' heirs, handlers with Futars, nobody |
| Need | Trade, war, rescue, repair a great machine, found a colony, learn why it is empty |
| Rule | No shields, no spice, one storm every quarter hour, a truce that must not break, no engine |

**Other loops, all with a reason to differ:**

- House war with leaders whose temper, mood and memory change (LIVING_STORY section 5).
- A **new cycle**: back to era 1 with another first ruler and the hinges of the last cycle.
- **Mixed rules**: one law of another era enters a cycle, for example the quota of Leto during the war of Muad'Dib.
- Memories played again from the other side: hold Ix, or attack the gates.

**Rule against repetition.** The same place, enemy and plan never come together twice in one era. If the lists cannot give a new combination, the leader proposes something else or nothing. No daily tasks, no larger numbers in place of new ideas, no waiting timer.

**Frankly**: "endless" means that the game always has a next goal, not that it surprises for ever. We estimate 40 to 60 fresh hours (E) before a group recognises the parts. Each new line in the four lists adds some, at small cost.

## 8. Ideas set aside

| Idea | Why not |
| --- | --- |
| Butlerian Jihad as a full era | Another enemy, other weapons, other worlds, and the farthest from FH. Two memories give the best of it |
| One planet for each world of the books | Each needs land, air, life and sites, for one visit. The Far Worlds replace them |
| War in space | No system for it, and FH shows almost none |
| Final war of *Hunters* and *Sandworms*, machine city | Very large, only BH/KJA, and it closes a mystery that feeds the endless game |
| Corrin as a battle | It rests on hostages used as a shield. Told, not played |
| Drug trade of the Caladan trilogy | A smuggling contract with another name. Perhaps one contract |
| A quest for every short story | Filler. Some may become notes to find |
| Tleilaxu home city | Large. One laboratory in C4 is enough |
| Control by seduction, torture, breeding | Not for this pack |

# Part C. Hours

## 9. How long, for each profile

For **a group of four, one full pass, at the table**. "Builder" means an evening seen by the player who mostly builds. The four profiles play the same evenings: the hours do not add up between them.

- **Unique**: seen once. Quests, chapters, final battles, first builds.
- **Renewing**: House war, factory orders, expeditions, contracts and rare plans, inside the six eras.
- **Endless**: fresh hours after the last era.

All (E). The first two columns split the 80 to 95 hours of LIVING_STORY; the split is ours.

| Profile | Planned: unique | Planned: renewing | New: chapters | New: for this profile | New: renewing | **Unique** | **Renewing** | **Total** | Endless |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Builder | 62 | 23 | 62 | 14 | 39 | **138** | **62** | **200** | 40-60 |
| Explorer | 67 | 18 | 62 | 12 | 42 | **141** | **60** | **201** | 50-60 |
| Fighter | 61 | 19 | 62 | 12 | 46 | **135** | **65** | **200** | 40-60 |
| Colony | 80 | 15 | 62 | 10 | 35 | **152** | **50** | **202** | 30-40 |

"For this profile" means: no-ship, tank spice and Ixian lines for the builder; records, hoards and routes for the explorer; champions and era bosses for the fighter; one new use of the colony per era for the colony builder.

**What these figures are worth.** The renewing hours were chosen to reach 200: about ten hours per era. They are a budget to deserve, not a forecast. Real play could give 130 to 240. A group that only follows the story could finish in about 120. A player alone should count about a quarter more.

### What we must build to get there

| After | Average of the profiles, four players (E) | Work |
| --- | --- | --- |
| Batches 0 to 3: front, great battle, leaders | 35-50 | as planned |
| Batches 4 to 6: plus eras 1 and 2 | 50-65 | as planned |
| C1, C2, C4, first new cycle | 75-90 | 2 medium, 2 small |
| Era 3, C5, two memories (Salusa, Selim) | 110-125 | 4 medium, 1 cymek model |
| Era 4, C6, the Far Worlds | 140-155 | 2 large, 1 world, 2 outfits, Leto's model |
| Era 5, C7 | 165-180 | 1 large, 1 medium, 2 outfits |
| Era 6, C8, C9 | 190-205 | 1 large, 2 medium |
| Last two memories (Grumman, Ix) | 200-215 | 2 medium |
| Scattering lists | endless | 1 large, then small additions |

**Our advice.** Up to 110-125 hours, the work mostly reuses what exists. Past that, each step of 25 to 30 hours asks for models, voices and at least one large system. Stop after era 3, play, measure, then decide. The game must have a real ending after each era, so that stopping is never a failure.

## 10. Three hours a week

At three hours a week, 200 hours are about 67 weeks, or fifteen months. An era lasts around eleven evenings. That works only if each evening has an end.

1. **The card of the evening.** At login: where the story stands, and three proposals, each with a length: one of about 30 minutes, one of 90, one that prepares the next milestone. The group picks one.
2. **One evening, one result.** Every step of a chapter fits in 60 to 90 minutes and ends with something visible: a post taken, a plan found, a page in the chronicle.
3. **Long things stop cleanly.** Great battles and memories are saved between their phases.
4. **Nothing is lost between two evenings.** The war day already stops when nobody is online. Orders and leaders must follow the same rule.
5. **A summary in five lines** when the last session is more than three days old.

A milestone every three evenings and a hinge about every five is the pace to aim for (E).

## 11. Joining midway

- **One evening of welcome.** The oath and the House landing as today, then the chronicle told in pages, then a first task that the group needs now.
- **The level of the era.** Equipment lent by the House to the group's average, and the plans already open for the team. A team unlocks acts together today (`GAMEPLAY_DESIGN.md`).
- **Nothing to repeat.** Past chapters are not required. Those who want them play them as memories, with friends, for a banner and the story, not for power.
- **A role at once.** A gun, a squad or a workshop order in the first operation.
- **A new House in the group** joins as an ally, and receives the aim of its House for the current era only.

To check first: what FTB Quests shows to a player who enters an advanced team, and whether a changed House keeps its old chapter.

## 12. Starting again

Today a second game with another House brings 6 to 8 new hours. With the extension we estimate **35 to 45** (E):

| What changes | New hours (E) |
| --- | --- |
| House chapter and last act | 6-8 |
| Aim of the House in each era, with its own milestone | 15-18 |
| The other side of the hinges: other ruler, other boss, green or desert | 10-12 |
| Memories from the other side | 4-7 |

What the player should see at once:

- **Another first evening**: House landing, neighbours, allies and debts.
- **Another enemy**: the leaders draw new tempers, and the strongest House is not the same.
- **Another map**: if the desert was kept last time, green it now. Worms, water and spice prices follow.
- **Another end**: the throne, Alia, Leto, Rakis and the two orders each have two outcomes. The chronicle keeps both games side by side.

The rest, about 100 hours of shared story, will be known. Say so to the players, and let a second game skip it by a vote.

## 13. Proposed order

Batches 0 to 6 of LIVING_STORY keep their place and content.

| Step | Content | Why here |
| --- | --- | --- |
| Batch 1, 2 | Front, great battle | **Not moved** |
| Batch 3 to 6 | Leaders, convoys, plans, eras 1 and 2 | Not moved |
| 6b | C1, C2, C4, new cycle, card of the evening | Cheap, FH only, and it opens the endless game early |
| 7a | Era 3 with C5; memories of Salusa and Selim | Salusa, tigers, worms and green land exist |
| | **Stop, play, measure** | Decide on the rest with real hours |
| 7b | Era 4 with C6, the Far Worlds | Opens the shared world used by all that follows |
| 7c | Era 5 with C7 | Giedi Prime becomes Gammu |
| 7d | Era 6 with C8, C9; memories of Grumman and Ix | Needs the great battle in its best form |
| 8 | Scattering | Needs the Far Worlds |

If the owner wants one BH/KJA chapter early, take the liberation of Ix: it is the strongest for Create.

## 14. Not verified

- Every hour on this page.
- Details marked (u), and small events missing from the short pages we could read.
- The name Enfeil in *Dune Messiah*, a ban on House armies under Leto II, and the wolves of Leto's forest.
- Exact years: end of Leto's reign, gap between the last two FH novels.
- The end of *Navigators of Dune* and the plot of *The Duke of Caladan*: the pages have too little detail.
- In code: borrowed equipment that never touches the player's own, saving a battle between phases, and the cost of the Far Worlds on a small server.
