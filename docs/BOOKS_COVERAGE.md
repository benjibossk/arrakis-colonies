# The books against the pack: what is covered, what can be added

Written 2026-12-25. The owner asked three things: compare the plan of [LIVING_STORY.md](LIVING_STORY.md) with the whole history told in the books, make the game much longer than the 95 hours of that plan, and treat **200 hours as a minimum**, with no maximum. This page answers them. Part A is the comparison, part B the extension, part C the hours.

This is an unofficial fan project. Facts are summarised in our own words. No text of a book or a wiki is copied, and no book was downloaded.

## 0. How to read this page

**Two groups of books.** They do not always agree, so every table says which one it uses.

- **FH**: the six novels of Frank Herbert. They win when there is a conflict.
- **BH/KJA**: the novels of Brian Herbert and Kevin J. Anderson. Optional content, never needed to finish the story.

**State**: *in* = code or models exist in the pack, often not yet tested in play; *part* = something exists but not this event; *planned* = in LIVING_STORY; *absent*.

**Value**: how much it adds to play, high, medium or low. **Cost**: small (a script or a table), medium (a new system on existing files), large (new places, models, voices or Java).

**(E)** estimated hours. Nobody has played them. **(u)** unverified: from general knowledge, not confirmed on a page we could read.

**(W)** the claim comes from the owner's offline export of the Dune wiki, 139 pages, read on 2026-12-25. The export stays out of the repository and nothing is copied from it. Look there first, with `tools/ref_wiki.py` (`find`, then `read`). The wiki mixes book, film and game content on some pages, and its own dates do not always agree.

**Other sources.** What is not marked (W) comes from the Wikipedia page of each book, LitCharts and the official reading order, plus facts already in the project (`lore/connaissance`, [WIKI_GAPS.md](WIKI_GAPS.md)). The export has almost nothing on eras 4 to 6 or on the BH/KJA books: no page for Leto II, Siona, Honored Matres or Chapterhouse. **Before any text is written for a chapter, a person should read the wiki page or the book for that chapter.**

## 1. In short

1. The pack covers the first novel well and *Dune Messiah* in part. *Children of Dune* to *Chapterhouse* are planned only. The BH/KJA books are almost absent.
2. The plan of six eras was right in its shape, but had eight mistakes of fact (section 2). The main ones: no battle at the Keep in *Children*, no worms and no rebel army in *God Emperor*, and Rakis is lost on purpose in *Heretics*.
3. Nine chapters are worth adding, plus forty shared operations (section 6), many of them found in the wiki export. They use the worlds we have, plus **one** new shared world for all the distant places.
4. **200 hours is a floor, for a quick group of four.** Counted that way, the pack gives about 14 to 25 hours today, and the plan with nine chapters gives only 118 to 122 after era 6. The first count of 200 was an average, not a minimum.
5. The additions of section 6 bring the quick group to about 200 (E), with no margin. An ordinary group would need more than 300.
6. **Eras 4 to 6 are part of the plan.** They come out one at a time, and hours are measured after era 3 to correct the rest, not to decide whether to continue.
7. The endless game should not wait for era 6. A new cycle with changed rules can open after era 2.
8. Batch 1 (the front) and batch 2 (the great battle) do not move.

# Part A. Comparison

## 2. Mistakes found in the plan

| # | The plan said | The books say | What we do |
| --- | --- | --- | --- |
| 1 | *Messiah* is 12 years later | Paul has **reigned** 12 years when it starts. The wiki dates his crown to 10196, after the Desert War ends (W), so this is about 10208, some **17 years after the landing** (calculated). Our first correction said 14 and was wrong | Text corrected |
| 2 | *Children*: battle of the Keep against Alia's guard | No such battle. Alia, held by the memory of the Baron, takes her own life. The real violence is the Fremen revolt, the tigers sent at the twins, and the broken qanats | The battle becomes the **Fremen civil war**; the Keep is kept as our own branch |
| 3 | *Children*: green land simply spreads | Leto first breaks the qanats to slow the change, and it continues later under his rule | Becomes a hinge |
| 4 | *God Emperor*: worms not mentioned | The worms are gone from Arrakis except Leto. The wiki says nearly extinct, with some smaller ones sent off the planet (W). This changes spice, thumpers and riding | World rule corrected |
| 5 | *God Emperor*: a rebel army | No large battle in the book. Face Dancers attack his procession at Onn, then he falls at the bridge near Tuono through Siona, Duncan and Nayla | The ambush is the book path. The army is marked as our branch |
| 6 | *Heretics*: defend Rakis and save it | Rakis is destroyed, and Teg's fight there is a **deliberate provocation**. One worm leaves | "Hold until the worm leaves". Saving Rakis is marked as our branch |
| 7 | *Heretics*: only Rakis | Much of the book is on **Gammu, the former Giedi Prime** | New chapter, on a world we already have |
| 8 | *Chapterhouse*: assault on "the stronghold" | Two battles, **Gammu then Junction**. The orders merge through Murbella, after a trap | Named and corrected |

Also to know:

- **Dates in the export (W)**: landing 10191; battle of Arrakeen, December 10193; Paul crowned 10196; he leaves for the desert in 10210; Alia falls in 10219; Leto dies in 13728; *Heretics* 15229; end of *Chapterhouse* 15240.
- **The wiki contradicts itself**: one page puts the crown in 10193, another puts Paul's departure in 10207. Other sources give 13724 or 13725 for Leto's death. **Do not show a date in game after era 1.** "About 3,500 years" and "about ten years" are safe.
- "House armies forbidden" under Leto was **not found in the export**. What it does say: Farad'n handed him the Sardaukar, he used them for a time, his Fish Speakers were led by Duncan, and he outlawed Mentats (W).
- The feud of **Grumman** in FH is between House Moritani and House **Ginaz**, with the Atreides on the side of Ginaz (W). The Ecaz version is BH/KJA.
- The name **Enfeil is nowhere in the export**. Our battle there uses film content (House Synoche, Okimora). `FREMEN_WAR.md` says the name is in *Dune Messiah*; still unconfirmed.
- Leto and the Preacher opened the water stores of the sietches (W). The broken qanats come from our other sources; both can be used.
- D-wolves appear in the wiki's list of animals of Arrakis (W). Their part in Siona's story is still (u).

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
| Raid on the secret spice store of Giedi Prime, before the fall (W) | Battle | absent | high | medium |
| Hawat and his wounded in a cave; Fremen beat Sardaukar and ram a troop carrier (W) | Battle | absent | high | medium |
| Duncan's last stand at the testing station (W) | Battle | absent | high | small |
| Hawat's plot in the arena against Feyd (W) | Event | part: the arena exists | medium | small |
| Sardaukar raid on a sietch, driven off by those who stayed at home (W) | Battle | absent | high | medium |
| War between Ginaz and Moritani, before the landing (W) | War | absent | medium | medium |
| Fenring governs Caladan after the Atreides leave (W) | Event, place | absent | medium | small |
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
| Ix refuses a tax and is starved by a Guild blockade until it yields (W) | Event, economy | absent | high for builders | medium |
| Treaty of Tupile (W) | Event, place | absent | medium | small |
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
| Earlier Duncans who served, then tried to kill Leto (W) | Characters | absent | high, one story each | medium |
| Hidden Mentat school closed on Wallach IX (W) | Event | absent, the world exists | high | small |
| Museum Fremen (W) | Faction | absent | medium | small |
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
| Famine Times: machines replace Navigators, cheap no-ships, people leave (W) | Event, economy | absent | high for builders and traders | medium |
| Attack on the Keep of Gammu (W) | Battle | absent | high | medium |
| Tleilax burned from orbit; its masters blow up what they value (W) | Event | absent | high | medium |
| Priests of Rakis, Tleilaxu Master Waff | Factions | absent | medium | small |

### 3.6 Chapterhouse: Dune

Source: [Chapterhouse: Dune](https://en.wikipedia.org/wiki/Chapterhouse:_Dune).

| Element | Kind | State | Value | Cost |
| --- | --- | --- | --- | --- |
| A green world turned into desert | World change | planned: `dune_green.js` reversed, on Wallach IX | high | medium |
| Battle of Gammu, then Junction | Battles | absent by name | high | medium |
| Junction, a Guild world: landing fields, Heighliner docks, the only school of Navigators (W) | Place | absent | high | medium |
| Fall of Wallach IX (W) | Battle | absent, the world exists | high | medium |
| The trap: a weapon that kills without a wound | Event | absent | high, a good twist | small |
| Murbella joins both orders | Event | planned | high | small |
| Lampadas lost, Lucilla with it (W) | Event | absent | medium, as a rescue | small |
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

### Forty shared operations

They fill the gap to the floor (section 9). Hours are **quick-group hours** for four players (E). Each operation has its own aim, and none is a second visit to the same fight.

| Set | When | Operations | Books | Hours | Cost |
| --- | --- | --- | --- | --- | --- |
| D1 Around the first novel | Era 1 | **Eight.** Raid the hidden spice store of Giedi Prime. Bring Hawat's wounded out of the cave. Hold the testing station while the thopter is made ready. Restart the stations of Kynes. Turn Hawat's arena plot for or against Feyd. Defend a sietch with those who cannot march. Fight for Ginaz against Moritani, as a memory. Help Caladan under Fenring | FH (W); the Caladan plot is ours | 12 | medium |
| D2 The Jihad | Era 2 | **Seven campaigns, each with another aim.** A landing from the sea. A siege won by water. Run or enforce the blockade of Ix. Find Tupile, then treat with it. Stop Shaddam's last officers on Salusa. Protect a conquered city from our own soldiers. Bring the legions home | FH frame (W for Ix and Tupile); the rest is ours | 14 | medium |
| D3 Between the ages | Before eras 4 and 5 | **Four lives of Duncan**: close the Mentat school or let it flee; a plot with an Ixian lasgun; a bomb he regrets; a family in a village. **Four of the Famine Times**: the last cargo of spice; a city without trade; the first machine that steers a ship; a colony that leaves | FH (W for the frame) | 14 | medium |
| D4 The war of the Matres | Eras 5 and 6 | **Six.** The fall of Wallach IX. The Keep of Gammu. Leave Tleilax before it burns. Save the records of Lampadas. Bring the Navigators' pupils out of Junction. Shelter the hidden community of the Rabbi | FH places (W); the rescues are ours | 12 | medium |
| D5 The long road | After the Water of Life | **Five memories of the Zensunni**, the ancestors of the Fremen, from world to world until Arrakis: flight, slavery, crossing, thirst, first sietch | FH: descent from the Zensunni Wanderers and end of the migration on Arrakis (W); the stages (u) | 8 | medium |
| D6 Plots of the great | One per era | **Six written intrigues**, each with two solutions: a marriage, a false heir, a stolen seal, a vote bought, a hostage, a truce with an enemy | ours | 8 | small |
| | **Total: 40 operations** | | | **68** | |

D5 is the FH answer to C3: a group that refuses the BH/KJA books still has memories to live.

### One great work per era, for each profile

Six per profile, about 14 quick hours in all (E). Each is used in the last battle of its era, so nobody works for a trophy.

| Era | Builder | Explorer and trader | Fighter | Colony builder |
| --- | --- | --- | --- | --- |
| 1 | Hidden refinery that a worm cannot hear | Map of the south, on worm back | Train a Fremen troop for one task | A sietch that lives a season alone |
| 2 | Workshop for lost eyes | Pilgrim route between two worlds | Guard that finds false faces | Quarter for the veterans |
| 3 | Water network that survives a cut | The road to Jacurutu | School of worm riders in war | A town on the edge of the green |
| 4 | Room that hides from prescience | Black market under quota | A cell of rebels, or a guard of Leto | A village under one law |
| 5 | Spice tanks | Catalogue of Leto's stores | Answer to the speed of the Matres | Refuge for a whole people |
| 6 | The no-ship | Chart of the first course | Joint troop of both orders | A desert made to order, and its settlers |

Some of these take up lines already named for a profile in section 9.1 (no-ship, tank spice, Ixian lines). The 14 hours are for the work itself, on top of learning the system; the overlap must be checked when the first one is timed.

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

**The owner's rule: 200 hours is a minimum, the maximum does not matter.** So the count that decides is the one of a quick group.

### 9.1 The ordinary count, before the additions

For **a group of four, one full pass, at the table**. The four profiles play the same evenings: the hours do not add up between them. **Unique** is seen once. **Renewing** is House war, orders, expeditions and contracts inside the six eras. **Endless** is fresh hours after the last era. "For this profile" means no-ship, tank spice and Ixian lines for the builder; records, hoards and routes for the explorer; champions and era bosses for the fighter; one new use of the colony per era. All (E). The first two columns split the 80 to 95 hours of LIVING_STORY; the split is ours.

| Profile | Planned: unique | Planned: renewing | New: chapters | New: for this profile | New: renewing | **Unique** | **Renewing** | **Total** | Endless |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Builder | 62 | 23 | 62 | 14 | 39 | **138** | **62** | **200** | 40-60 |
| Explorer | 67 | 18 | 62 | 12 | 42 | **141** | **60** | **201** | 50-60 |
| Fighter | 61 | 19 | 62 | 12 | 46 | **135** | **65** | **200** | 40-60 |
| Colony | 80 | 15 | 62 | 10 | 35 | **152** | **50** | **202** | 30-40 |

### 9.2 The quick group

Hypotheses, all to be replaced by a watch:

- Unique hours are played in **70 %** of the ordinary time: they share the tasks and do not get lost.
- Only **half** of the renewing hours count: they stop when an order teaches nothing new.
- The four BH/KJA memories (C3, 13 hours) count for **zero**, because they are optional.
- Today: the low end of the present estimate, times 70 %.

| Quick group of four, hours (E) | Builder | Explorer | Fighter | Colony |
| --- | --- | --- | --- | --- |
| Today | 14 | 18 | 14 | 25 |
| After era 3, nine chapters only | about 70 | about 70 | about 70 | about 70 |
| After era 6, nine chapters only | 118 | 120 | 118 | 122 |
| **Missing to 200** | **82** | **80** | **82** | **78** |
| Added: forty shared operations | 68 | 68 | 68 | 68 |
| Added: six great works | 14 | 14 | 14 | 14 |
| **After era 6, with the additions** | **200** | **202** | **200** | **204** |

After era 3 the additions give about 45 hours (D1, D2, D5, half of D6 and of the great works), so the quick group stands near **115**. The figures after era 3 are an average of the profiles.

### 9.3 What this floor is worth

- **There is no margin.** At 60 % instead of 70 %, the same content gives about 175. The optional memories add about 9 hours for those who play them. Do not promise 200 before the measure after era 3.
- **A floor only holds for what is required.** The operations and the great works of an era must be needed for its last battle. Those who only want the story will still find the shortest way.
- **An ordinary group will take more than 300 hours** (E): the 200 of 9.1, plus about 115 for the additions at normal pace.
- **What never counts**: waiting, larger quantities, a fight repeated with more health, a journey made longer.
- **Correction rule.** After each era, the time of the quickest profile is measured. If it is under the target, new operations are written for the next era. Quantities do not move.

| Measured at the end of | Target of the quick group (E) |
| --- | --- |
| Era 1 | 45 |
| Era 2 | 80 |
| Era 3 | 115 |
| Era 4 | 145 |
| Era 5 | 172 |
| Era 6 | 200 |

### 9.4 What we must build to get there

| Step | Work |
| --- | --- |
| Batches 0 to 6: front, great battle, leaders, eras 1 and 2 | as planned |
| C1, C2, C4, first new cycle, D1, D2 | 2 medium and 2 small, 15 operations |
| Era 3, C5, D5, two optional memories (Salusa, Selim) | 4 medium, 1 cymek model, 5 operations |
| D3 first half, era 4, C6, the Far Worlds | 2 large, 1 world, 2 outfits, Leto's model, 4 operations |
| D3 second half, era 5, C7, D4 first half | 1 large, 1 medium, 2 outfits, 7 operations |
| Era 6, C8, C9, D4 second half | 1 large, 2 medium, 3 operations |
| D6 and the great works | 6 intrigues and 24 works, spread over the eras |
| Two optional memories (Grumman, Ix), Scattering lists | 2 medium, 1 large, then small additions |

**Frankly.** The additions are the largest part of the plan: 40 operations and 24 works. They are affordable only if operations are **data** on shared systems (front, memory, escort, siege, trade), not forty scripts. Build that frame with the first three operations of D1, and time them, before writing the others. Eras 4 to 6 also need models, voices and at least one large system each. The game must have a real ending after each era.

**The first three are built** (`server/kubejs/server_scripts/dune_ops*.js`, `/dune_mission`, called "joint missions" in game because the front already says "operation"): the hidden spice hoard of Giedi Prime, the stations of Kynes, Hawat's wounded. Each has two approaches. Their estimates are **46 to 76 minutes** for a quick group, not the 90 minutes this plan assumes (8 operations, 12 hours), and they were not padded to reach it. The frame is its own list of steps that reuses the soldiers, the war, the voyages and the eco-stations; it does not run through the front or the siege waves. `/dune_mission times` gives the real time of each step. **Time them before trusting the 68 hours of section 9.2**: at one hour each, forty operations give about 40 hours, not 68.

## 10. Three hours a week

At three hours a week, the 200 hours of a quick group are about 67 weeks, or fifteen months. An ordinary group should count two years. An era lasts eleven to eighteen evenings. That works only if each evening has an end.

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

The rest of the shared story will be known. Say so to the players, and let a second game skip it by a vote.

## 13. Proposed order

Batches 0 to 6 of LIVING_STORY keep their place and content.

| Step | Content | Why here |
| --- | --- | --- |
| Batch 1, 2 | Front, great battle | **Not moved** |
| Batch 3 to 6 | Leaders, convoys, plans, eras 1 and 2 | Not moved |
| 6b | C1, C2, C4, new cycle, card of the evening; then D1 and D2 | FH, mostly existing systems, and it opens the endless game early |
| 7a | Era 3 with C5; D5; memories of Salusa and Selim | Salusa, tigers, worms and green land exist |
| | **Play and measure the quick group** | Corrects the number of operations in the next eras. Eras 4 to 6 are built in any case |
| 7b | First half of D3, era 4 with C6, the Far Worlds | Opens the shared world used by all that follows |
| 7c | Second half of D3, era 5 with C7, first half of D4 | Giedi Prime becomes Gammu |
| 7d | Era 6 with C8, C9, second half of D4; memories of Grumman and Ix | Needs the great battle in its best form |
| 8 | Scattering | Needs the Far Worlds |

Each era also brings its intrigue (D6) and its great works.

If the owner wants one BH/KJA chapter early, take the liberation of Ix: it is the strongest for Create.

## 14. Not verified

- Every hour on this page, and above all the 70 % and the half of section 9.2.
- Not found in the wiki export: the Harkonnen sabotage left for the Duke, the name Enfeil, a ban on House armies under Leto II, the part of the wolves in Siona's story, the stages of the Zensunni migration (D5), and the Rabbi's community beyond the name.
- Eras 4 to 6 and the BH/KJA books: the export has only passing mentions, so most of it still rests on short pages.
- Exact years: the wiki contradicts itself (section 2).
- The end of *Navigators of Dune* and the plot of *The Duke of Caladan*: the pages have too little detail.
- In code: borrowed equipment that never touches the player's own, saving a battle between phases, operations written as data, and the cost of the Far Worlds on a small server.
