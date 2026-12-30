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

**(W)** the claim comes from the owner's three offline exports of the Dune wiki, 239 pages in all, read on 2026-12-25. They stay out of the repository and nothing is copied from them. Look there first, with `tools/ref_wiki.py` (`find`, then `read`). The wiki mixes book, film and game content on some pages, and its own dates do not always agree.

**Other sources.** What is not marked (W) comes from the Wikipedia page of each book, LitCharts and the official reading order, plus facts already in the project (`lore/connaissance`, [WIKI_GAPS.md](WIKI_GAPS.md)). The second and third exports cover the people, places and wars of eras 2 to 6, so their chapters can be written from them. How the people speak is in [VOICES_LATER_ERAS.md](VOICES_LATER_ERAS.md). The plots of most BH/KJA books still rest on short pages. Every line of dialogue in the game is our own.

## 1. In short

1. The pack covers the first novel well and *Dune Messiah* in part. *Children of Dune* to *Chapterhouse* are planned only. The BH/KJA books are almost absent.
2. The plan of six eras was right in its shape, but had eight mistakes of fact (section 2). The main ones: no battle at the Keep in *Children*, no worms and no rebel army in *God Emperor*, and Rakis is lost on purpose in *Heretics*.
3. Nine chapters are worth adding, plus **64 shared operations** (section 6): 40 from the first reading, 24 from the second. They use the worlds we have, plus **one** new shared world for all the distant places.
4. **200 hours is a floor, for a quick group of four.** Counted that way, the pack gives about 14 to 25 hours today, and the plan with nine chapters gives only 118 to 122 after era 6. The first count of 200 was an average, not a minimum.
5. The additions of section 6 bring the quick group to about **196 to 200** (E), not 240 as first written: the first three operations built were estimated at about one hour each, not 90 minutes. A first time taken in the game shows that even this is too long: read the correction in 9.2, which brings the total to about **163 to 167** (E). At 60 % of the normal time instead of 70 %, it gets about 173 to 175. **So the floor is not reached yet.** 34 unused events (section 6) could bring it back, with no margin worth the name.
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
| 5 | *God Emperor*: a rebel army | No large battle in the book. Face Dancers attack his procession at the crossing of the Idaho River, on the way to Onn (W), then he falls at the bridge on the way to Tuono through Siona, Duncan and Nayla (W) | The ambush is the book path. The army is marked as our branch |
| 6 | *Heretics*: defend Rakis and save it | Rakis is destroyed, and Teg's fight there is a **deliberate provocation**. One worm leaves | "Hold until the worm leaves". Saving Rakis is marked as our branch |
| 7 | *Heretics*: only Rakis | Much of the book is on **Gammu, the former Giedi Prime** | New chapter, on a world we already have |
| 8 | *Chapterhouse*: assault on "the stronghold" | Two battles, **Gammu then Junction**. The orders merge through Murbella, after a trap | Named and corrected |

Also to know:

- **Dates in the export (W)**: landing 10191; battle of Arrakeen, December 10193; Paul crowned 10196; he leaves for the desert in 10210; Alia falls in 10219; Leto dies in 13728; *Heretics* 15229; end of *Chapterhouse* 15240.
- **The wiki contradicts itself**: one page puts the crown in 10193, another puts Paul's departure in 10207. Other sources give 13724 or 13725 for Leto's death. **Do not show a date in game after era 1.** "About 3,500 years" and "about ten years" are safe.
- "House armies forbidden" under Leto is **still not found**. What the wiki does say (W): he took the atomics and the spice of every House, banned personal shields and Mentats, and reduced travel. Fremen and Sardaukar enforced his rule at first, then the Fish Speakers, led by Duncan.
- The feud of **Grumman** in FH is between House Moritani and House **Ginaz**, with the Atreides on the side of Ginaz (W). The Ecaz version is BH/KJA.
- The name **Enfeil is confirmed** (W): it is a battle of the Jihad in FH, where the veteran Farok saw a sea for the first time. Our battle there still uses film content (House Synoche, Okimora).
- Leto, and later the Preacher with him, broke the qanats of sietches and villages for months, and opened their water stores (W).
- D-wolves guard the Forbidden Forest around the Sareer, and kill ten companions of Siona during the theft of the journals; eleven were left at the edge of the forest and she alone crossed the river (W).
- **Chapterhouse is not Wallach IX** (W). Our use of Wallach IX land is a stand-in, to be said in game.
- The Jihad (W): twelve years, 61 billion dead, 90 worlds sterilised, 500 broken, 40 religions destroyed. Battles with a name: Enfeil, Naraj, Sembou, Molitor, Tarahell, Zabulon. The last three are little more than names: do not build on them.
- **Ix after the attack on Leto** (W): almost the whole Ixian embassy had been replaced by Face Dancers. Anteac then leads the Fish Speakers against Ix, takes Malky and dies there. Siona and Duncan lead the Fish Speakers after Leto.
- **Who made the Futars** is not settled: one page says the Lost Tleilaxu, another the enemy of the Matres (W). Leave it open in game.
- Where Leto's hoard lies: one page says old Sietch Tabr, another the Shield Wall (W). We take Sietch Tabr.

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
| Conspiracy of the Sisterhood, Guild, Tleilaxu and Irulan, with the high priest Korba and some Fedaykin (W) | Event | planned | high | medium |
| Hayt, the ghola: a whistled command from Bijaz orders him to kill Paul; he refuses, and Duncan's memory returns (W) | Characters | planned, Bijaz absent | high | medium |
| Edric, a Navigator who hides plotters from prescience | Character | part: a Navigator exists | medium | small |
| Farok, his blinded son, Otheym who falls ill at Tarahell (W) | Characters | absent | medium | small |
| Scytale takes the face of Otheym's daughter, then offers a ghola of Chani for the throne (W) | Event | absent | high | small |
| Naraj, Sembou, Zabulon: battles with a name (W) | Battles | absent, now in D7 | high | medium |
| Trials after Paul leaves: the plotters executed by order of Alia, Irulan spared (W) | Event | absent | high, a hinge | small |
| Caladan refuses warriors and pilgrims (W) | Event | absent, now in D7 | medium | small |
| Dune Tarot, which blurs prescience (W) | Object | absent | low | small |
| Ix refuses a tax and is starved by a Guild blockade until it yields (W) | Event, economy | absent | high for builders | medium |
| Treaty of Tupile (W) | Event, place | absent | medium | small |
| Blind Paul leaves for the desert | Event | absent | high, as an ending | small |

### 3.3 Children of Dune

Sources: [Children of Dune](https://en.wikipedia.org/wiki/Children_of_Dune), [LitCharts](https://www.litcharts.com/lit/children-of-dune/summary).

| Element | Kind | State | Value | Cost |
| --- | --- | --- | --- | --- |
| Green regions | World change | in: `dune_green.js` | high | done |
| Laza tigers sent at the twins | Creature, event | part: **the tiger exists** in `dune-creatures` | high | small |
| Wensicia, Farad'n and their officer Tyekanik on Salusa Secundus; a spy near Alia; Farad'n trained by Jessica, then sends his mother away (W) | Characters, place | absent, the world exists | high | medium |
| Jacurutu, also called Fondak: a camp of outcasts and smugglers, with a poisoned cistern to keep others away (W) | Place | planned | high | medium |
| Shuloch: a prison with captive worms and a sandtrout farm (W) | Place | absent, now in D7 | high | medium |
| Gurney tests Leto with spice; Muriz and Namri (W) | Event, characters | absent | medium | small |
| The Preacher and his guide Assan Tariq; killed in the square of Arrakeen (W) | Character | planned, now in D7 | high | small |
| Fremen civil war, Stilgar drawn in | War | absent | high | medium, uses the front |
| Broken qanats, by the "Desert Demon" (W) | War on water | absent | high | small |
| Sandtrout skin of Leto | Power | absent, sandtrout exist | medium | medium |
| Fremen device that maddens a worm with a false shield | Technology | absent | medium | small |
| Fall of Alia | Event | planned, corrected in section 2 | high | medium |

### 3.4 God Emperor of Dune

Sources: [God Emperor of Dune](https://en.wikipedia.org/wiki/God_Emperor_of_Dune), [Leto II Atreides](https://en.wikipedia.org/wiki/Leto_II_Atreides).

| Element | Kind | State | Value | Cost |
| --- | --- | --- | --- | --- |
| Green planet, last desert (Sareer, walled, about 1,500 by 500 km), no worms (W) | World rule | planned, corrected | high | medium |
| Spice only by the ruler's gift | Economy | planned | high for traders | small |
| Fish Speakers | Faction | planned | high | large: outfit, voices |
| Leto II, man and worm | Character | planned | high | large: one model |
| Siona's theft in the Citadel with the D-wolves behind her, her test in the desert (W) | Event | absent | high | medium |
| Idaho River, on the way to Onn: attack by Face Dancers dressed as Museum Fremen, who then take Duncan's face (W) | Battle | absent | high | medium |
| Bridge on the way to Tuono, cut by Nayla with a lasgun (W) | Final event | absent | high | medium |
| Ixians and Hwi Noree, raised in a room that hides from prescience, from the cells of Malky (W) | Faction, technology | absent | high for builders | medium |
| Atomics and spice taken from the Houses; shields banned (W) | Event, world rule | absent, now in D8 | high | small |
| Nine historians burned with their books (W) | Event | absent, now in D8 | medium | small |
| Moneo, tested in a maze under the Citadel (W) | Character, place | absent, now in D8 | high | medium |
| Sister Chenoeh, Anteac and Luyseyal (W) | Characters | absent, now in D8 | medium | small |
| Earlier Duncans who served, then tried to kill Leto (W) | Characters | absent | high, one story each | medium |
| Hidden Mentat school closed on Wallach IX (W) | Event | absent, the world exists | high | small |
| Museum Fremen (W) | Faction | absent | medium | small |
| Hidden spice hoard; the dying Leto says where (W) | Place, treasure | planned | high for explorers | small |

### 3.5 Heretics of Dune

Sources: [Heretics of Dune](https://en.wikipedia.org/wiki/Heretics_of_Dune), [Arrakis](https://en.wikipedia.org/wiki/Arrakis).

| Element | Kind | State | Value | Cost |
| --- | --- | --- | --- | --- |
| Rakis, desert again, worms back from Leto's sandtrout | World rule | planned | high | small |
| Sheeana, whose village a worm destroyed when she was eight, and who rode it to Keen (W) | Character | built, 6.7 | high | small |
| Honored Matres, very fast fighters | Faction | built, 6.7 | high | large: outfit, voices, combat |
| Miles Teg: speed and sight of hidden ships after a probe; veterans who still answer him; famous for truces (W) | Character | built, 6.7 | high | medium |
| Gammu and the sealed Harkonnen no-globe | Place | absent, the world exists | high | medium |
| Leto's hoard and message, found through Sheeana, then shared between three powers (W) | Event | absent | high for explorers | small |
| Spice made in tanks | Technology | built as a cargo, 6.7 | high for builders | small |
| No-ship | Machine | told, 6.7 | high for builders | medium |
| Destruction of Rakis, one worm saved | Battle | built, 6.7 | high | large |
| Famine Times: machines replace Navigators, cheap no-ships, people leave (W) | Event, economy | absent | high for builders and traders | medium |
| Attack on the Keep of Gammu (W) | Battle | built, 6.7 | high | medium |
| Tleilax burned from orbit; its masters blow up what they value (W) | Event | absent | high | medium |
| City of Keen: priests led by Hedley Tuek, replaced by a Face Dancer; Tleilaxu Master Waff (W) | Factions, place | built, 6.7 | high | medium |
| Taraza held on a Heighliner and freed by wits (W) | Event | absent, now in D9 | medium | small |
| Ysai, a Matre town on Gammu; Lucilla in disguise, Burzmali (W) | Place, event | absent, now in D9 | medium | small |
| Leto's Citadel pulled down by hoard hunters (W) | Event | absent, now in D9 | medium | small |

### 3.6 Chapterhouse: Dune

Source: [Chapterhouse: Dune](https://en.wikipedia.org/wiki/Chapterhouse:_Dune).

| Element | Kind | State | Value | Cost |
| --- | --- | --- | --- | --- |
| A green world turned into desert, hidden by a ring of no-ships and run by weather satellites (W) | World change | planned: `dune_green.js` reversed, on Wallach IX land | high | medium |
| Battle of Gammu, then Junction | Battles | absent by name | high | medium |
| Junction, a Guild world: landing fields, Heighliner docks, the only school of Navigators (W) | Place | absent | high | medium |
| Fall of Wallach IX (W) | Battle | absent, the world exists | high | medium |
| The trap: a weapon that kills without a wound, stolen, with few charges left (W) | Event | absent | high, a good twist | small |
| Murbella lands as an escaped Matre, kills Logno, leads both orders (W) | Event | planned | high | small |
| Dama, the "Spider Queen", poisoned by Logno; Lucilla in her cage (W) | Characters | told in C8 and D10, no model | high | small |
| Buzzell, cold sea, soostones, exiled Sisters (W) | Place, economy | in C8 and D10, on the shore of Caladan | high for explorers | medium |
| Rebecca, who carries the memories of Lampadas, and the Rabbi's hidden community on Gammu (W) | Characters | absent, in D4 | high | small |
| Lampadas lost, Lucilla with it (W) | Event | absent | medium, as a rescue | small |
| Scytale, ten years a prisoner in the no-ship; gives the method of gholas, not that of tank spice (W) | Character | told in D10, no model | medium | small |
| Escape of the no-ship with worms | Event | told, end of C8 | high, opens the endless game | medium |
| Futars, half man half beast, made to hunt Matres; they obey a Handler (W) | Creature | absent | medium | medium |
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

**Details from the second export (W), for the optional memories:**

- **Selim**: an orphan blamed for a theft of water by Naib Dhartha and left in the desert. He rides the first worm with a metal staff, finds an old botanical station with stored water, then raids the first spice traders. Last scene: alone, with a drum that calls the worms.
- **Grumman**: second planet of Niushe. House Moritani beats Ginaz. FH says so too, with the Atreides behind Ginaz and the Corrino behind Moritani.
- **Ix and the false spice**: House Corrino pays for an artificial spice made on conquered Ix; the war that follows burns Zanovar, blinds part of Richese, starves Beakkal, and ends with the Emperor's fleet left stranded at Arrakis by the Guild.
- **Corrin**: a Harkonnen accused of cowardice by an Atreides, then exiled. That is the origin of the feud in these books. Told, not played.
- **After Chapterhouse**: Murbella's New Sisterhood fights rebel Matres for years, with a stronghold at Bandalong on Tleilax, and Buzzell retaken first. Useful as one state of the endless game, never as its only truth.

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
2. **One new world at most: the Far Worlds.** One dimension with bounded sites far from each other: the caves of Ix, a field on Grumman, a moon of Naraj, a gate of Sembou, Junction, an island of Buzzell, and later the worlds of the Scattering. One set of files instead of five planets. Same principle as Enfeil: arrive, play the site, leave.
3. **The past is played as a memory, not as an era.** In FH, a Reverend Mother carries the lives of her ancestors. The pack already has the Water of Life. After it, a Reverend Mother may open one of these lives to the group: a bounded event of 30 to 60 minutes, played in several parts, with borrowed equipment. Dates stay correct, the base is not touched, and a group that dislikes the BH/KJA books skips it. Sharing it with a whole group is our own licence.

## 6. Nine chapters

Hours are unique story for a group of four (E). Sites, enemies and prices are new; systems are reused.

| # | Chapter | When | Books | Hours | Cost |
| --- | --- | --- | --- | --- | --- |
| C1 | The poisoned gift | Era 1, start | FH | 4 | small |
| C2 | The years of the desert | Era 1, before the last battle | FH | 5 | medium |
| C3 | Four memories | From the Water of Life on | BH/KJA | 13 | medium each |
| C4 | The hidden face | Era 2 | FH | 6 | medium |
| C5 | The lion's prison | Era 3 | FH | 6 (built: 1 to 2.5, LIVING_STORY 6.5) | medium |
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

### Chapters C1 to C5: people and places to use

Checked against the 239 pages. All (W), except C3 which is BH/KJA (W) and stays optional.

| # | People | Places | To respect |
| --- | --- | --- | --- |
| C1 | Hawat, Gurney, Doctor Yueh, the Shadout Mapes, Margot Fenring, Liet-Kynes, Esmar Tuek | Arrakeen, Carthag, a testing station, the smugglers' polar base | The sabotage itself is ours. Tuek already deals with the Fremen in secret; the Duke tolerates him for a share |
| C2 | Stilgar, Chani, Jessica, Otheym, Korba, Gurney, Staban Tuek, Rabban | Sietch Tabr, the southern sietches, the smugglers' camp | Staban, son of Esmar, shelters Gurney and thinks the Fremen are a few ragged bands. Rabban, cut off by the Baron, tries to make peace and fails |
| C3 | Selim and Naib Dhartha; the Titans; the Moritani and the swordmasters of Ginaz; the workers of Ix | Arrakis before the Fremen, Salusa, Grumman, Ix | Never required, counts for zero in section 9 |
| C4 | Paul, Chani, Irulan, Alia, Hayt, Bijaz, Scytale, Edric, Mohiam, Korba, Farok, Otheym and his daughter Lichna | Arrakeen, its Keep and Temple; Farok's house; Otheym's street | Farok's son was to marry Lichna; Scytale kills her and takes her face, then kills Farok. Edric hides the plot from prescience. Irulan secretly keeps Chani from bearing a child. Stilgar executes Korba |
| C5 | Leto and Ghanima, Alia, Jessica, Duncan, Stilgar, Irulan, Gurney, Farad'n, Wensicia, Tyekanik, Javid, Namri, Sabiha, Muriz, Assan Tariq, the Preacher | Sietch Tabr, Jacurutu, Shuloch, Salusa, Arrakeen | Jacurutu is led by Namri, Shuloch by Muriz. Javid, son of Namri, is Alia's lover and spies for Wensicia |

**A better hinge for the civil war of C5 (W).** Stilgar wants to stay neutral. Duncan kills Javid on the neutral ground of Sietch Tabr, then insults Stilgar until he must strike. Duncan dies, and Stilgar can no longer stand aside: he leaves for the desert with Ghanima and Irulan. Use this to open the war, instead of a simple attack on a qanat. Gurney believes that his orders at Jacurutu come from Jessica; they come from Alia, through Namri.

### The four late chapters in detail

Places, people and events are (W) unless marked. The steps, the choices offered to players and the roles are ours: the books have heroes, not a group of four. A step fits in one evening.

#### C6. The last desert and the makers of Ix (era 4)

*Built in short form, 1 to 2.3 h: LIVING_STORY 6.6. In: the journals, the order, the river, Siona's friends, the bridge, our branch where he reigns on, the embassy, Goygoa. Not in: the Citadel and the walled Sareer as places, Kobat, Malky, Luyseyal and Topri, the ban on shields and atomics, the reader of the journals as an ally of era 5.*

- **Place.** The Sareer, a walled desert of about 1,500 by 500 km in the book, one bounded region here. Inside it the Citadel; at its edge the Forbidden Forest, the Idaho River and its bridge; beyond, Onn, built where Arrakeen stood, and the village of Tuono. **Goygoa**, a village of black stone and orchard terraces on the site of old Shuloch, is where the family of the Duncan before this one lives; Siona takes the new one there.
- **People.** Leto II; Moneo, once a rebel, now his steward; his daughter Siona; Nayla, a Fish Speaker with orders to obey Siona; the latest Duncan; Hwi Noree, ambassador of Ix. Also Kobat, the ambassador before her, who gave Duncan the lasgun and carried copies of the journals to Ix; Malky, her "uncle", killed by Moneo; the Reverend Mothers Anteac and Luyseyal; Topri, the contact between the rebels and the embassy; Irti, wife of the last Duncan.
- **Fish Speakers.** Women only under Leto. They are soldiers, and also judges, priests, clerks and spies. Dark blue with a hawk on the left breast; Atreides green for the guard; black and gold with a mask for commanders. Stun clubs, whips and long knives; lasguns only for special troops.
- **Steps.** 1. Take Leto's journals and the plans of the Citadel, and leave through the forest, where D-wolves hunt; in the book ten of Siona's friends die there. 2. Have the journals read, by the Guild, the Sisterhood or Ix. 3. Build the Ixian order. 4. The river crossing on the road to Onn: Face Dancers dressed as Museum Fremen attack, then all take Duncan's face. 5. The bridge, cut on the way to Tuono.
- **Choice.** Who reads the journals first; then serve or rebel.
- **Roles.** Builder: the Ixian order, and a way to tell the true Duncan from the copies. Explorer: paths and hiding places of the forest, then the hoard to which the dying Leto points. Fighter: rear guard against the wolves, then the crossing. Colony: hide Siona's friends in a village that Fish Speakers inspect.
- **Consequence.** The reader of the journals becomes the ally of era 5. If the group serves, it falls to them to keep the peace after the bridge, and the hoard is shared; if it rebels, they hold the hoard, and are hunted for it.
- **World rule.** Shields and private atomics are banned, travel is mostly by ground car. Fights are won by numbers, cover and water. Water is also Leto's weakness.

#### C7. Gammu (era 5)

- **Place.** Gammu, the former Giedi Prime: the Keep, forests partly cut in the Famine Times, the town of Ysai, the sealed no-globe of the Harkonnens. Then Rakis: the city of Keen, its Temple, the desert.
- **People.** Miles Teg and his old companion Patrin; the young Duncan ghola; Lucilla; Burzmali; Sheeana; Odrade; Taraza, head of the Sisterhood, who dies on Rakis and leaves her memories to Odrade; Schwangyu, commander of the Keep, who is against the ghola and dies in the attack; Waff, Master of the Tleilaxu, drawn into an alliance by Odrade's claim to share his faith.
- **Steps.** 1. Leave the Keep under attack while Teg covers the retreat. 2. Live hidden in the no-globe. 3. Teg is taken; a probe wakes in him a speed close to that of the Matres, and the sight of hidden ships. 4. Seize a no-ship. 5. Rakis: Sheeana leads Odrade and Waff to old Sietch Tabr, where Leto left the Sisterhood a message beside the spice. Then she calls a worm, the group loads it, and Teg's last stand draws the fire that destroys the planet.
- **Choice.** Wake the ghola's memory early, which gives a stronger ally who trusts nobody, or late; then let Rakis go, or *our branch*, save it.
- **Roles.** Builder: open and restart the no-globe, then a hold where a worm survives. Explorer: the way through the forest, then the call of the worm with Sheeana. Fighter: hold the Keep, then the last line on Rakis. Colony: load the people of Keen, with fewer places than families.
- **Consequence.** The families saved become settlers of era 6. If the ghola was woken early, he leads a company at Junction.

*Built: LIVING_STORY 6.7. In: the Keep, the ghola, Sheeana and the message, the captive ship, the council, both ends, and the Exodus as the long work of the four roles. Not in: the no-globe to open and restart, Burzmali and Schwangyu, the settlers of era 6.*

#### C8. Buzzell and Junction (era 6)

- **Place.** Chapterhouse, a hidden world being dried on purpose (**another planet than Wallach IX**, which only lends us its land); Buzzell, a cold sea with a few rocks and the stones called soostones; Junction, the Guild world held by the Matres.
- **People.** Odrade; Murbella, a Matre who became a Sister; the ghola of Teg, still a child; Dama, the Great Honored Matre; Logno, who poisons her to take her place; Bellonda, who keeps the archives; Dortujla, head of the exiles of Buzzell, sent to arrange the meeting of Junction and killed there; Streggi, the acolyte who carries the child Teg on her shoulders and dies in the battle.
- **Steps.** 1. Move the sand and the worms while the orchards die. 2. Open the soostone trade. 3. Feint on Gammu. 4. Junction: the child Teg sees the hidden ships, and the attack wins. 5. The Matres fire a weapon that kills without a wound; the victory is lost: Logno's surrender was the trap, and Odrade is killed by the Matre Elpek. 6. Murbella lands as if she had escaped, kills Elpek and Logno, and leads both orders.
- **Choice.** Who goes down with Murbella: a guard, which warns the Matres, or nobody, which leaves the group outside with the wounded.
- **Roles.** Builder: water and weather plant that dries a region without killing the town. Explorer: soostones, then the landing fields of Junction. Fighter: feint, assault, and the retreat under the weapon. Colony: move the orchard villages.
- **Consequence.** The orders join, or split into two states with their own prices and patrols in the endless game.

*Built: LIVING_STORY 6.8. In: the desert and the worms as the long work of the four roles, the stones, the feint, Junction with its trap and its Weapon as a great battle, Murbella, both ends, the close of the six eras. In since (LIVING_STORY 6.16): the stones as a money, prices and patrols of two states. Not in: a planet of its own for Buzzell or Junction. Who made the Futars stays open.*

#### C9. The ship without a name (after era 6)

- **Place.** The great no-ship grounded on Chapterhouse, where Duncan and Scytale have been kept for years.
- **People.** Duncan, Sheeana, the child Teg, Scytale, Rebecca and the Rabbi's people, four Futars, and the young worms. Garimi and Stokes, Sisters who refuse the union with the Matres, leave with Sheeana.
- **Steps.** 1. Prepare it in secret from the Sisterhood. 2. Choose who comes aboard. 3. Leave under fire: Duncan erases the navigation records, so that nobody can follow, and nobody aboard knows where they are.
- **Choice.** Tell Murbella, who may let you go or stop you, or go without a word. Take Scytale, or leave him.
- **Roles.** Builder: the hold, sand and air. Explorer: the first course. Fighter: the ramp. Colony: the list of those who leave.
- **Consequence.** The people taken aboard are the first crew of the Scattering (section 7). Those left behind keep the base.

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

### Forty operations from the first reading

They fill most of the gap to the floor (section 9). Hours are **quick-group hours** for four players (E), at **one hour per operation**. That was the middle of the 46 to 76 minutes first estimated for the three ones built; the estimate is now 22 to 37 minutes (correction in 9.2). Each operation has its own aim, and none is a second visit to the same fight.

| Set | When | Operations | Books | Hours | Cost |
| --- | --- | --- | --- | --- | --- |
| D1 Around the first novel | Era 1 | **Eight.** Raid the hidden spice store of Giedi Prime. Bring Hawat's wounded out of the cave. Hold the testing station while the thopter is made ready. Restart the stations of Kynes. Turn Hawat's arena plot for or against Feyd. Defend a sietch with those who cannot march. Fight for Ginaz against Moritani, as a memory. Help Caladan under Fenring | FH (W); the Caladan plot is ours | 8 | medium |
| D2 The Jihad | Era 2 | **Seven campaigns, each with another aim.** A landing from the sea. A siege won by water. Run or enforce the blockade of Ix. Find Tupile, then treat with it. Stop Shaddam's last officers on Salusa. Protect a conquered city from our own soldiers. Bring the legions home | FH frame (W for Ix and Tupile); the rest is ours | 7 | medium |
| D3 Between the ages | Before eras 4 and 5 | **Four lives of Duncan**: close the Mentat school or let it flee; a plot with an Ixian lasgun; a bomb he regrets; a family in the village of Goygoa. **Four of the Famine Times**: the last cargo of spice; a city without trade; the first machine that steers a ship; a colony that leaves | FH (W for the frame) | 8 | medium |
| D4 The war of the Matres | Eras 5 and 6 | **Six.** The fall of Wallach IX. The Keep of Gammu. Leave Tleilax before it burns. Save the records of Lampadas. Bring the Navigators' pupils out of Junction. Shelter the hidden community of the Rabbi | FH places (W); the rescues are ours | 6 | medium |
| D5 The long road | After the Water of Life | **Five memories of the Zensunni**, the ancestors of the Fremen, from world to world until Arrakis: flight, slavery, crossing, thirst, first sietch | FH: descent from the Zensunni Wanderers and end of the migration on Arrakis (W); the stages named by the wiki are Poritrin, Salusa Secundus, Bela Tegeuse, Harmonthep, Arrakis among others, not always in one line (W); what happens in each is ours | 5 | medium |
| D6 Plots of the great | One per era | **Six written intrigues**, each with two solutions: a marriage, a false heir, a stolen seal, a vote bought, a hostage, a truce with an enemy | ours | 6 | small |
| | **Total: 40 operations** | | | **40** | |

D5 is the FH answer to C3: a group that refuses the BH/KJA books still has memories to live.

In D4, Lampadas is the school and library lost with 7.6 million Reverend Mothers (W), and the Rabbi's people shelter Lucilla, whose memories Rebecca then carries (W). A Navigator helps the Matres search for them (W): that is the pursuer of the operation.

### Twenty-four operations from the second reading

The 60 new pages gave enough places and people for four more sets. They were meant as the margin of section 9; at one hour each they are part of the floor. Same rules as above: quick-group hours (E), one aim each. The place and people columns are (W); aims, choices, roles and consequences are ours.

In the role column, **B** is the builder, **E** the explorer and trader, **F** the fighter, **C** the colony builder.

**D7. The price of the Jihad (eras 2 and 3), 6 operations, 6 hours, cost medium**

| Operation | Place and people | Aim | Choice | Four roles | Consequence |
| --- | --- | --- | --- | --- | --- |
| The blind of Naraj | Naraj and its moons. Farok commanded there; his son lost his eyes to a stone burner | Bring a blinded company down from a moon before the enemy returns | Save the men, or first take the burner that proves who sold it | B: a guide line with sounds. E: path between the craters. F: walk at the head of men who cannot see. C: beds and work for them | The proof opens a trial, the men fill a veterans' quarter |
| The treaty of Sembou | Sembou, whose war ended by a treaty | End a siege without an assault | Terms that feed the city, or terms that please the army | B: repair what the city asks for as a pledge. E: learn what each side hides. F: keep our own troops from firing. C: grain and lodging | A world that trades, or one that must be guarded |
| Bijaz and the names | Otheym, a sick veteran, and Bijaz, who carries the names of the plotters; Korba, high priest | Get Bijaz out of a watched street, then prepare the hearing of Korba before the Naibs | Accuse in public with weak proof, or wait and lose the surprise | B: a room where nobody can listen. E: check each name against trade records. F: the street. C: guests of ten tribes under one roof | Fewer Face Dancers in era 2, or an ally at the Naibs' table |
| Caladan closes its ports | Caladan, where Jessica refuses Paul's warriors and pilgrims | Turn away ships full of believers without a dead man | Obey Jessica, or let the sick land | B: harbour chain and a floating quay. E: another port for them. F: board without killing. C: a camp off the coast | Caladan's trust, or the pilgrims' |
| The prison of Shuloch | Shuloch, where outcasts keep captive worms and breed sandtrout; Muriz, their chief, father of Assan Tariq | Enter as buyers and learn who pays for the worms | Free the worms, or keep the farm working for the green land | B: the water ditch that holds a worm. E: the buyer's story. F: the way out. C: take in the prisoners | Wild worms return to one region, or water does |
| The Preacher in the square | Arrakeen; the Preacher and his young guide Assan Tariq; Alia's guards | Bring him to the square and let him finish | Pull him out alive, *our branch*, or save the crowd | B: open an old passage. E: read the guards' rounds. F: hold a line without starting a riot. C: hide the witnesses | The civil war starts with the city, or with the desert, on our side |

**D8. Under the God Emperor (era 4), 7 operations, 7 hours, cost medium, after Leto's model and the Fish Speakers' outfit**

| Operation | Place and people | Aim | Choice | Four roles | Consequence |
| --- | --- | --- | --- | --- | --- |
| The surrender of the old weapons | Early reign. Leto takes the atomics and the spice of every House | Hand over the family store, or make it disappear | Give all, give part, or hide it | B: false bottoms and seals. E: buy an inspector, or a map. F: escort through other Houses. C: what the town loses without spice | Sets the quota and the suspicion for the whole era |
| The nine historians | Nine scholars burned on fires made of their own books | Save what can be saved in one night | The scholars, or the books: there is time for one | B: copy pages with a press. E: find the hidden shelves. F: no killing near the fire. C: a new life under another name | A scholar who teaches, or a library that opens plans |
| Moneo's maze | The maze under the Citadel, where Leto tests those who may serve him. Food, and a vial of spice essence | Find the way out together, separated at the start | Drink, and see the way at a cost, or walk in the dark | B: doors and weights. E: marks and memory. F: the thing that follows. C: share the food | Rank in Leto's service, or a secret way in for C6 |
| The walk with Siona | The Sareer, on foot. She does not close her mouth flap, then must drink from Leto | Cross with too little water; no thopter, no worm | Teach her and lose time, or let her fail once | B: repair suits with what is there. E: read the dunes. F: carry, not fight. C: caches placed the day before | She trusts the group, or not. The rain at the end shows Leto's weakness |
| The warning | Anteac, Reverend Mother and secret Mentat, is warned by Othwi Yake, assistant at the embassy of Ix, who is then replaced by a Face Dancer; a guard captain does not believe her | Bring proof through the city in time | Break the peace to be heard, or ask for an audience | B: open an Ixian lock. E: the short way through Onn. F: a duel without a death. C: hospitality for the right witness | The crossing of C6 starts with guards ready, or not |
| The origin of Hwi Noree | Raised by Ix in a room hidden from prescience, from the cells of Malky, a former ambassador | Follow deliveries back to a room that no one admits | Tell Leto, tell her, or sell it | B: what the machines in the crates were for. E: the delivery trail. F: get out with one witness. C: win the confidence of workers | Ix as an ally or a debtor |
| Chenoeh's message | Sister Chenoeh walks beside Leto and carries his words to her order | Take her home past those who want the message | Read it, or respect the seal | B: a hidden place in a slow cart. E: two routes, one false. F: an escort that must look harmless. C: safe houses | The Sisterhood trusts the group in era 5, or fears it |

**D9. Rakis and Gammu (era 5), 6 operations, 6 hours, cost medium**

| Operation | Place and people | Aim | Choice | Four roles | Consequence |
| --- | --- | --- | --- | --- | --- |
| The Citadel taken apart | The Famine Times. Hoard hunters pull down the Citadel stone by stone | Search it before the crowd does, while it falls | Stop them, lead them, or trade with them | B: hold up a floor, or bring it down. E: read plans from C6. F: keep two bands apart. C: feed people who came for treasure and need bread | Stone and machine parts, or the thanks of a hungry region |
| Sheeana's village | A desert village destroyed by a worm; one girl of eight survives and rides it | Find her before the priests do, and follow the worm to Keen | Hand her to the priests, or hide her | B: a sand sled. E: worm signs. F: draw another worm away. C: the few who were absent that day | Where she stands at the start of C7 |
| The false priest | Keen. Hedley Tuek, vain head of the priests, killed by a dart from Waff's sleeve and replaced by a Face Dancer who comes to believe he is Tuek | Discover the exchange, survive the attack on the Temple terrace | Expose him, or keep a false priest who does as told | B: a detector in the Temple. E: compare his words. F: the terrace. C: calm the pilgrims | The city of Keen opens its gates in the last stand, or closes them |
| Taraza on the Heighliner | Taraza, head of the Sisterhood, held on a Guild ship; Teg frees her by wits | Free her without a shot | Which debt to call: Guild, Matres or Teg | B: a fault that only we can mend. E: papers and prices. F: stay still, armed, in full view. C: passengers as witnesses | The Guild is neutral in C7, or not |
| The old soldiers | Gammu. Teg's retired veterans live there and come when called | Find them, equip them, make them one company | Take the willing only, or all who are able | B: weapons from farm tools. E: names and villages. F: train tactics, not strength. C: who looks after their farms | This company takes the no-ship in C7 |
| Two strangers in Ysai | Lucilla passes for a Matre, with Burzmali beside her | Cross a town held by the enemy without a fight | Keep the disguise while someone is beaten, or step in | B: clothes and a false pass. E: rules of the street. F: hands off the weapon. C: a family that hides them | First knowledge of Matre customs, or a warned enemy |

*Built: Sheeana's village, the false priest, the old soldiers, and a drill of our own against the speed of the Matres (LIVING_STORY 6.7). Since then, in short form (LIVING_STORY 6.16): the Citadel without removing a block, Taraza from the loading field, Ysai.*

**D10. The war of the Sisterhoods (era 6), 5 operations, 5 hours, cost medium, on the Far Worlds**

| Operation | Place and people | Aim | Choice | Four roles | Consequence |
| --- | --- | --- | --- | --- | --- |
| The ring of Chapterhouse | A ring of no-ships and weather satellites hides and dries the planet | A search party comes close: go dark without losing the crops | Lose a satellite, or lose a village's harvest | B: shut down and restart weather in order. E: false trail. F: a crew that must not report. C: a week without rain | Time gained before Gammu, or a more advanced desert |
| The exiles of Buzzell | Rocks in a cold sea; Sisters sent there in disgrace, led by Dortujla, exiled for a love affair; Matres take the world for its soostones | Live under occupation, then get the exiles out | Pay in stones, or stop work together | B: boats and a diving bell. E: count the stones and those who lie. F: one landing, in fog. C: heat and food on bare rock | A free Buzzell pays in stones; an abandoned one pays the enemy |
| The cage on Junction | Dama keeps Lucilla in a cage of cutting wire and talks with her. A Futar nearby obeys only a Handler. One page puts the cage on Lampadas: we take Junction | Bring out what Lucilla knows; in the book she dies there | Use the Futar, or leave it caged | B: open wire that cuts. E: imitate a Handler's call. F: a guard faster than you. C: servants who want to leave | The plan of Junction for C8, or a Futar in the colony |
| Scytale's price | The last known Tleilaxu Master, prisoner in the no-ship, with hidden cells of the dead | Get the making of gholas from him, piece by piece | Give him what he asks, or find the cells first | B: a tank that works from half a method. E: catch a lie by comparing three talks. F: a guard who may be a Face Dancer. C: what the town accepts | One lost character returns in C9, or none |
| Two battles of Teg | Memories of Teg: Arbelough, three days against Face Dancers; Andioyu, almost a battle | Give the child Teg his past: win the first, avoid the second | Show him the worst, or the best | B: works that make a battle useless. E: scouts who must be seen. F: hold three days in three phases. C: the town between two armies | How the child commands at Junction: bold, or careful |

*Built: all five, in short form (LIVING_STORY 6.8). The cage stays on Junction. Nobody comes back in C9 yet, and no Futar walks in the colony: its model does not exist.*

### Unused events that could be played

Found in the 239 pages and used by no chapter or operation above. The event is FH and (W); what the group does in it is ours. One line each, and **no detailed sheet before the first three operations are timed**. Hours are quick-group hours (E), one by default. "Serves" is the profile that gains most; the three others still need a task. **(thin)** means that the pages give only a sentence or two, so most of it would be invented.

| Era | Event | Place | What is at stake | Serves | Hours |
| --- | --- | --- | --- | --- | --- |
| 1 | The youths of Windsack **built: `m1_windsack`** | Rocks near Windsack, as a memory | Pardot Kynes steps in alone against six armed thugs; then keep his new friends from silencing him | Fighter | 1 |
| 1 | The first secret garden **built: `m1_garden`** | Same years, a hidden sietch | Plant and catch water under the eyes of the Harkonnens, with borrowed or stolen tools | Builder | 1 |
| 1 | The cave-in of Plaster Basin (thin) | Plaster Basin | The roof falls on Kynes and his helpers: he is lost, the others and his plan can be saved | Builder | 1 |
| 1 | The family atomics (thin) | Atreides stores, now in enemy land | Find them and carry them out before the Harkonnens understand what they hold | Explorer | 1 |
| 1 | Spies in Gurney's band **built: `m1_spies`** | A smugglers' camp | Find the Emperor's men, then let them escape with the story we want told | Explorer | 1 |
| 1 | Margot's warning | The great house of Arrakeen | A coded note says a trap waits for the family: find it before night | Builder | 1 |
| 1 | Rabban wants peace (thin) | Neutral rock between two lines | The Baron has cut him off and he offers a truce: use it, refuse it, or turn him | Colony | 1 |
| 1 | The water that could end the spice (thin) | A very large pre-spice mass | Guard Otheym and the Water of Life, a threat that must be believed and never carried out | Fighter | 1 |
| 2 | The daughter who came home **built: `m2_lichna`** | Farok's house, then Otheym's street | Lichna has been killed and replaced: find out before she reaches Paul | Explorer | 1 |
| 2 | Chani's food **built: `m2_kitchen`** | The Keep of Arrakeen | Someone keeps her from having a child: find who, and decide what to do with Irulan | Colony | 1 |
| 2 | The trial of the plotters **built: `m2_trial`** | Arrakeen, after Paul leaves | Alia wants heads: bring proof, save the one who can still be useful | Colony | 1 |
| 3 | Leto before the judges (thin) | A public place in Arrakeen | Fire and knives do not mark him: keep the tribes from panic or from killing each other | Colony | 1 |
| 3 | The two cloaks | Sietch Tabr, then the trade road | A gift hides a signal that calls the tigers: trace it back to who sent it | Builder | 1 |
| 3 | Jessica disappears **built: `m3_abduction`** | From Arrakis to Salusa | A false abduction, so that she leaves alive: fool Alia's guards without killing them | Fighter | 1 |
| 3 | The lessons of Farad'n | The palace of Salusa | Jessica teaches the heir of the enemy; the court of his mother must not break it | Explorer | 1 |
| 3 | Gurney's test | Jacurutu | He thinks he obeys Jessica, but the orders are Alia's: show him before Leto is lost | Fighter | 1 |
| 3 | Stilgar takes a side **built: `m3_stilgar`** | Sietch Tabr, neutral ground | Duncan kills Javid there and forces Stilgar's hand: keep the sietch together afterwards | Colony | 1 |
| 3 | Hide the princess | Camps of the open desert | Ghanima and Irulan move with Stilgar while Alia searches | Explorer | 1 |
| 3 | The faith of Tyekanik **built: `m3_tyekanik`** | A Sardaukar camp on Salusa | Ordered to adopt the Fremen religion, he begins to believe: win him or expose him | Fighter | 1 |
| 4 | Ten years without spice (thin) **built: `m4_nunepi`** | Onn | The envoy Duro Nunepi is shamed in public and his people get nothing: who sells to them now | Explorer | 1 |
| 4 | Siaynoq (thin) | Onn, once in ten years | Leto's captains gather around Paul's knife: get in, keep order, and learn what binds them | Colony | 1 |
| 4 | The embassy of false faces | Embassy of Ix in Onn | Almost everyone there has been replaced: get out Othwi Yake's warning, then empty the house | Explorer | 1 |
| 4 | Anteac takes Ix **built: `m4_anteac`** | Ix, on the Far Worlds | Lead the Fish Speakers through the factories to Malky; she does not come back | Fighter | 2 |
| 4 | The hidden cult of Alia (thin) **built: `m4_cult`** | Giedi Prime | A forbidden faith 35 centuries old: report it, protect it, or use it | Colony | 1 |
| 5 | The manifesto (thin) **built: `m5_manifesto`** | Presses on several worlds | Copy and spread a text that shakes every faith, without a trace back to Odrade | Builder | 1 |
| 5 | One faith, two liars **built: `m5_waff`** | A sealed room on Rakis | Waff believes the Sisterhood shares his religion: keep the alliance alive while each side cheats | Explorer | 1 |
| 5 | Schwangyu's doubt **built: `m5_schwangyu`** | The Keep of Gammu | The commander works against the ghola she guards: answer her without breaking the garrison | Colony | 1 |
| 5 | The child by the sea (thin) | Gammu coast, as a memory | Odrade is taken from her foster family; choose what she may keep of it | Colony | 1 |
| 6 | The hard school (thin) | Al Dhanab | A training world kept cruel on purpose: finish the course with everyone | Fighter | 1 |
| 6 | A dinner with Dama | Junction | A meal where the wine is a weapon and the guest needs a day more | Explorer | 1 |
| 6 | Three Futars loose (thin) **built: `m6_futars`** | Junction | They hunt their own keepers: catch, free or follow them | Fighter | 1 |
| 6 | The offer of the Handlers **built: `m6_handlers`** | Buzzell | They bring Futars as a gift: Dortujla smells a master behind it | Colony | 1 |
| 6 | Dortujla's embassy | Buzzell to Junction | Carry the request for a meeting to the Matres, and bring back who can be brought back | Explorer | 1 |
| 6 | Streggi's maps (thin) **built: `m6_streggi`** | The growing desert of Chapterhouse | Chart how fast the sand moves and tell the next village in time | Builder | 1 |
| | **34 events** | | 21 with enough matter (22 hours), 13 thin | | **35** |

*Built: 18 of these events, three an era, two ways each (LIVING_STORY 6.9). Counted from their steps, they add 2.9 h (low) to 6.8 h (probable) to each profile, not the 19 h that this table gives them: a mission lasts about 10 to 23 minutes. Ix is played on Giedi Prime, Junction on Kaitain, Chapterhouse on Wallach IX and Buzzell on Caladan, as in the other missions; the cards say so.*

*Built since: 12 more missions for eras 3 to 6, three an era, two ways each (LIVING_STORY 6.10), not played yet. Counted the same way, they add 1.4 h (low) to 2.9 h (probable).*

**What this is worth.** All 34 give 35 hours: the floor of 200 then holds at 60 % of the normal time, by 3 to 5 hours only. With the 21 solid ones alone it does not (about 191 to 194). The old target of 240 is out of reach in both cases. The pages do not offer more without invention.

**Not counted:**

- Names without a story: the battles of Renditai, Acline, Kroinin, Markon and Ponciard, the revolt of Cerbol, the incident of Barandiko, the last battles of Molitor and Zabulon, the disease of Tarahell, the Matre hold on Bela Tegeuse.
- Too close to something already planned: Kobat's crates (C6), the machine that replaces Navigators (D3), Scytale's flight (D4), the message at Sietch Tabr (C7), Garimi's group (C9).
- Optional, BH/KJA, zero toward the floor: the Great Spice War, the revolt of the Suboids (made 2026-12-30: chapter `sbo`, closed until `/dune_sbo on`, zero hours counted), the raids of Selim.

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
| Corrin as a battle | It rests on hostages used as a shield. Told, not played (section 4) |
| Drug trade of the Caladan trilogy | A smuggling contract with another name. Perhaps one contract |
| A quest for every short story | Filler. Some may become notes to find |
| Bandalong, the Tleilaxu home city (W) | Large. One laboratory in C4 and the flight of D4 are enough |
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
| Added: forty shared operations, one hour each | 40 | 40 | 40 | 40 |
| Added: six great works | 14 | 14 | 14 | 14 |
| Subtotal, first reading | 172 | 174 | 172 | 176 |
| Added: 24 operations of the second reading (D7 to D10) | 24 | 24 | 24 | 24 |
| **After era 6, everything required** | **196** | **198** | **196** | **200** |
| **The same at 60 % of the normal time** | **173** | **174** | **173** | **175** |
| **Still missing to 200**, at 70 % / at 60 % | **4 / 27** | **2 / 26** | **4 / 27** | **0 / 25** |
| Missing to the old target of 240, at 70 % / at 60 % | 44 / 67 | 42 / 66 | 44 / 67 | 40 / 65 |
| With the 34 unused events of section 6, at 70 % / at 60 % | 231 / 203 | 233 / 204 | 231 / 203 | 235 / 205 |

At 60 %, unique hours and additions are both shortened; the renewing half stays the same.

**The hour per operation is a quick time**, so it is not cut by 70 % again. It replaces the 90 minutes to two hours of the first version, which nobody had checked. The first three operations built are estimated at 46 to 76 minutes for a quick group: an estimate, not a measure. If the 60 minutes turned out to be a normal time, the total would fall to about 177 to 181; if every operation took 46 minutes, to about 181 to 185. The great works (14 hours) and the chapters are just as untimed.

**Correction after the first play test.**

- **Measured**: one step, once. The way home of the wounded (*Hawat's wounded*) took 3 min 11 s, against 12 minutes estimated. It was 300 to 420 blocks in a straight line with one ambush, so about 2 blocks a second.
- **Changed**: this way home now has two halts away from the straight line, a barrier to clear (approach by force) and an ambush on each stretch. It is about 1.5 times longer to walk and has three or four fights instead of one. Estimated again at 12 minutes (9 with the Fremen), not timed.
- **Estimated again (E)**: every other step, from its real distance at 5 blocks a second on foot instead of a guess. Fights and gathering are still guesses. The three operations fall from 46 to 76 minutes to **22 to 37** (hoard 27 and 22, stations 31 and 37, wounded 27 and 32).
- **What it means**: the tables here still count one hour for each of the 64 operations. At half an hour, about the middle of the new estimates, the total is about 32 hours lower: **163 to 167** instead of 196 to 200 at 70 %. The 34 unused events, at the same pace, would give back about 17 hours: not enough for 200. Time whole operations with `/dune_mission times` before planning more, and lengthen the next ones with stages, not with waiting or quantities.

After era 3 the additions give about 36 hours (D1, D2, D5, D7, half of D6 and of the great works), so the quick group stands near **106**. The figures after era 3 are an average of the profiles.

**Built so far (batch 6b and the second set of D1 and D2, not yet played).** The table counts what the plan promises, not what exists.

| Set | Plan (hours) | Built | Sum of the step estimates | Prudent, quick group (60 %) |
| --- | --- | --- | --- | --- |
| C2 | 5 | 3 operations: the southern sietch, the harvester, Rabban | 3.3 | 2.0 |
| C4 | 6 | 2 operations: the veterans' quarter, the feast of the temple | 2.4 | 1.4 |
| D1 | 8 | 8 of 8. The testing station, the arena, the sietch of those who cannot march, Caladan under Fenring, the memory of Ginaz (the three first operations are not in the sums here: 2.7 h, or 1.6 h) | 3.4 | 2.3 |
| D2 | 7 | 7 of 7: the siege won by water or force, the city protected from our own soldiers, the landing from the sea, the blockade of Ix, Tupile, Shaddam's officers on Salusa, the legions brought home | 4.1 | 2.8 |
| **Total** | **26** | **17 operations, two ways each** | **13.2** | **8.5** |

- One way of each operation is counted. Only the first win pays.
- The eight operations of the second set (`dune_story_d1b.js`, `dune_story_d2b.js`) are counted from distances, speeds and numbers, not from the plan: 12 to 31 minutes a way, 2.5 hours in all where the plan hoped for one hour each. Their first figure is the mean of the two ways, the prudent one the shorter way. The older operations, of 60 to 90 minutes on paper, were never counted this way and are probably shorter too.
- With the three first operations, about 10 hours of these four sets are still to be written (16 if the prudent figure is the true one). Every scene of D1 and D2 now exists: the hours that are missing need new scenes, not longer steps. The totals above hold only when they are.
- Missing in C2: the hidden workshop as a place that lasts, travel by worm. Missing in C4: detectors for false faces, the Tleilaxu trade line, the ghola as an opponent, Scytale with a stolen face.
- D1 is complete as a list. Ginaz is a memory told by Idaho, on borrowed ground: the world has no Ginaz. The spice store, Hawat's wounded and the stations of Kynes are the three first operations.
- D2 is complete as a list. Ix and Tupile have no world: the blockade is played at the Guild house on Arrakis, and Tupile is never shown, since only the Guild knows where it is.

### 9.3 What this floor is worth

- **There is no margin, and the floor is not reached.** At 70 % the total stops at 196 to 200. At 60 % it misses the floor by 25 to 27 hours.
- **What would close the gap**: the 34 unused events of section 6, and nothing else we have found. They leave 31 to 35 hours of margin at 70 %, and 3 to 5 at 60 %.
- If a third of the renewing hours count instead of half, take off about 10 hours more.
- The optional memories add about 9 hours for those who play them. They are not counted. Do not promise 200 before the measure after era 3.
- **A floor only holds for what is required.** The operations and the great works of an era must be needed for its last battle. Those who only want the story will still find the shortest way.
- **An ordinary group will take about 310 hours** (E): the 200 of 9.1, plus about 110 for the additions at normal pace.
- **The price of a higher floor**: more steps before each last battle. If players find an era too long, cut operations and accept a lower total. Do not make them faster and empty.
- **What never counts**: waiting, larger quantities, a fight repeated with more health, a journey made longer.
- **Correction rule.** After each era, the time of the quickest profile is measured. If the total is heading under 200, new operations are written for the next era. Quantities do not move.

| Measured at the end of | Expected for the quick group, without the unused events (E) |
| --- | --- |
| Era 1 | 41 |
| Era 2 | 72 |
| Era 3 | 106 |
| Era 4 | 140 |
| Era 5 | 166 |
| Era 6 | 196, or 231 with the unused events |

### 9.4 What we must build to get there

| Step | Work |
| --- | --- |
| Batches 0 to 6: front, great battle, leaders, eras 1 and 2 | as planned |
| C1, C2, C4, first new cycle, D1, D2, D7 first four | 2 medium and 2 small, 19 operations |
| Era 3, C5, D5, D7 last two, two optional memories (Salusa, Selim) | 4 medium, 1 cymek model, 7 operations |
| D3 first half, era 4, C6, D8, the Far Worlds | 2 large, 1 world, 2 outfits, Leto's model, 11 operations |
| D3 second half, era 5, C7, D4 first half, D9 | 1 large, 1 medium, 2 outfits, 13 operations |
| Era 6, C8, C9, D4 second half, D10 | 1 large, 2 medium, 8 operations |
| D6 and the great works | 6 intrigues and 24 works, spread over the eras |
| Two optional memories (Grumman, Ix), Scattering lists | 2 medium, 1 large, then small additions |

**Frankly.** The additions are the largest part of the plan: 64 operations and 24 works. They are affordable only if operations are **data** on shared systems (front, memory, escort, siege, trade, trial, escape), not 64 scripts. Build that frame with the first three operations of D1, and time them, before writing the others. Eras 4 to 6 also need models, voices and at least one large system each. The game must have a real ending after each era.

**The first three are built** (`server/kubejs/server_scripts/dune_ops*.js`, `/dune_mission`, called "joint missions" in game because the front already says "operation"): the hidden spice hoard of Giedi Prime, the stations of Kynes, Hawat's wounded. Each has two approaches. Their estimates are **22 to 37 minutes** for a quick group (first written 46 to 76, corrected in 9.2), not the 90 minutes this plan assumes (8 operations, 12 hours). The frame is its own list of steps that reuses the soldiers, the war, the voyages and the eco-stations; it does not run through the front or the siege waves. `/dune_mission times` gives the real time of each step. **Time them before trusting the 68 hours of section 9.2**: at one hour each, forty operations give about 40 hours, not 68.

## 10. Three hours a week

At three hours a week, the 200 hours of a quick group are about 66 weeks, or fifteen months. An ordinary group should count about two years. An era lasts about ten to fourteen evenings for a quick group. That works only if each evening has an end.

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
| 6b | C1, C2, C4, new cycle, card of the evening; then D1, D2 and the first four of D7 | FH, mostly existing systems, and it opens the endless game early |
| 7a | Era 3 with C5; D5; last two of D7; memories of Salusa and Selim | Salusa, tigers, worms and green land exist |
| | **Play and measure the quick group** | Corrects the number of operations in the next eras. Eras 4 to 6 are built in any case |
| 7b | First half of D3, the Far Worlds, era 4 with C6 and D8 | Opens the shared world used by all that follows |
| 7c | Second half of D3, era 5 with C7 and D9, first half of D4 | Giedi Prime becomes Gammu |
| 7d | Era 6 with C8, C9, second half of D4, D10; memories of Grumman and Ix | Needs the great battle in its best form |
| 8 | Scattering | Needs the Far Worlds |

Each era also brings its intrigue (D6) and its great works.

If the owner wants one BH/KJA chapter early, take the liberation of Ix: it is the strongest for Create.

## 14. Not verified

- Every hour on this page, and above all the 70 %, the half and the hour per operation of section 9.2.
- Not found in the three exports: the Harkonnen sabotage left for the Duke, and a ban on House armies under Leto II.
- What we invent on known places: the steps, choices and rescues of C6 to C9 and D7 to D10, and what happens in each stage of D5.
- The full plots of most BH/KJA books: the exports cover Selim, Corrin, the false spice, Grumman and the New Sisterhood; the rest stands on short pages.
- Exact years, the place of Leto's hoard, and that of Lucilla's cage: the wiki contradicts itself (section 2).
- The end of *Navigators of Dune* and the plot of *The Duke of Caladan*: the pages have too little detail.
- In code: borrowed equipment that never touches the player's own, saving a battle between phases, operations written as data, and the cost of the Far Worlds on a small server.
