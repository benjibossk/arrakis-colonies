# Arrakis Colonies: mobs per planet (research, 2026-12-24)

## How to read this
- CANON = Frank Herbert. EXPANDED = Brian Herbert and Kevin J. Anderson, the Dune Encyclopedia, games, films. INVENTED = our idea; the lore says nothing.
- "Checked" = read on a fan wiki page that cites the book. The books themselves were not opened. "Unverified" = from memory or a search summary only.
- Size: in blocks. Priority: M = must have, N = nice to have. Skeleton = closest vanilla model and animation to reuse.
- Drops are proposals.

## In the game (dune-creatures mod, 2026-12-24)
No vanilla monster is left on any planet. Farm animals and vanilla fish stay: MineColonies needs them.

| Planet | People | Animals |
|---|---|---|
| Arrakis | Harkonnen, Fremen and brigand patrols | muad'dib, desert fox, scorpion, sandtrout, cielago, desert hawk |
| Caladan | brigands, highlands only | Caladan bull, sea bird, panther fish |
| Giedi Prime | Harkonnen patrols and overseers | war hound, foundry rat, smog crow |
| Kaitain | Sardaukar on guard | peacock, park deer, imperial lion |
| Salusa Secundus | Sardaukar and brigands | Laza tiger, smog crow |
| Wallach IX | the Sisters of the Mother School, no patrol | moor goat, sea bird |

A patrol is one leader who brings one to three comrades. Who attacks a player (`Relations.java`):
- Harkonnen: everybody, except their own House, House Corrino and a Harkonnen reputation of 25 or more.
- Brigands: everybody, except the smugglers.
- Fremen: a Fremen reputation of -10 or less, or a Harkonnen or Corrino player below 25. Neutral to the others.
- Sardaukar: a Corrino reputation of -25 or less.
- Anyone answers when hit. Brigands and Fremen fight every other House.

Code: `mods-src/dune-creatures`. Models: `tools/creatures_dune.py`. Spawns: `server/kubejs/data/neoforge/neoforge/biome_modifier/dune_mobs_*.json`. The tables below are the research; some rows are ideas only.

## Arrakis
Human patrols (decided by the owner; no new model needed): Harkonnen patrol (hostile), brigands or smugglers (neutral, hostile if attacked), Fremen (neutral, depends on reputation). M.

| Creature | Status | Kind | Where / when | Behaviour | Size | Drop | Skeleton | Pri |
|---|---|---|---|---|---|---|---|---|
| Muad'Dib (kangaroo mouse) | CANON, checked | ambient | rock edges, night | hops, flees | 0.4 | small water, quest item | rabbit | M |
| Cielago (bat) | CANON, checked | ambient | caves, sietch, dusk/night | circles, ignores you; Fremen messenger | 0.5 | message quest item | bat | M |
| Messenger cielago (bat) | the bat is CANON, its harness is ours | ambient | never by itself: called by `/dune_distrans` | flies where the script sends it, sits, folds its wings; never saved | 0.5 | nothing | bat | S |
| Sandtrout | CANON, checked (about 9 m in the books; shrink it for play) | neutral | open sand, any time | slides away, splits from sand when disturbed | 0.8 | water, pre-spice | silverfish or slime | M |
| Desert hawk | CANON (Kynes appendix), checked | ambient | day, sky over rock | circles over carcasses, shows where loot is | 0.8 | feather (arrows) | parrot or phantom | N |
| Kit fox | CANON, checked | neutral | rock and sand edge, night | hunts mice, shy | 0.6 | hide | fox | N |
| Kulon (wild ass) | CANON (Terminology), checked | neutral, tameable | Shield Wall, day | slow pack or mount, drinks water | 1.4 | leather | own model, dune_creatures:kulon | N |
| Scorpion | CANON animal; a large hostile one is INVENTED | hostile | rock, night | small ambush, poison | 0.8 | venom (poison blade) | spider | N |

The kulon is done: sold by the smugglers (dune_wikipeople_kulon.js), no natural spawn, no breeding; skins, stillsuit and nose filter on the model, bales shown only with its chest.

Also named in the lore if more are wanted (CANON, checked unless said): desert hare, sand terrapin, desert owl, trapdoor spider, centipede, vulture, wormfly. D-wolves are God Emperor era: wrong period.

## Caladan
| Creature | Status | Kind | Where / when | Behaviour | Size | Drop | Skeleton | Pri |
|---|---|---|---|---|---|---|---|---|
| Caladan bull | Bullfighting and the Old Duke's death by a bull: CANON (wiki shows it; the wiki calls it a Salusan bull) | neutral | highlands, day | charges when hit | 1.8 | hide, horn trophy | ravager or cow | M |
| Panther-fish | EXPANDED (House Atreides), checked | hostile | bogs and shallows, stronger at night | pack, bites in water | 1.0 | scales, meat | guardian or salmon | M |
| Harkonnen infiltrator | presence is INVENTED | hostile patrol | coast, night, rare | scouts, calls one friend | 1.9 | solari, blade | existing Harkonnen | M |
| Fisher / villager | people CANON, this role INVENTED | neutral | hamlet, day | trades fish | 1.9 | fish | villager | N |
| Butterfish | EXPANDED, checked | ambient | sea | school | 0.5 | food | cod or salmon | N |
| Fur whale | whale fur from Caladan appears on the wiki (book not confirmed); the whale as a mob is unverified | ambient | deep ocean | surfaces, harmless | 5+ | whale fur (trade) | squid or dolphin, scaled | N |
| Sea birds | INVENTED | ambient | cliffs, day | fly, scatter | 0.6 | feather | parrot | N |
| Elecran | EXPANDED (Legends), checked; rare sea monster, mostly thought a myth | hostile, event | storm, deep sea | electric tentacles | 6+ | rare part | squid or guardian | N |

Pundi rice (crop, unverified) can give the farm biome its own look.

## Giedi Prime
Native fauna is not documented in anything read. All animals below are our own ideas. Human side: heavy industry and slave labour (checked in search summaries), inkvine whip used in slave pens (search summary), arena gladiators (CANON, from memory, unverified).

| Creature | Status | Kind | Where / when | Behaviour | Size | Drop | Skeleton | Pri |
|---|---|---|---|---|---|---|---|---|
| Harkonnen patrol and foundry guard | CANON people | hostile | everywhere, denser at night | replaces pillager and vindicator | 1.9 | solari, ammunition | existing Harkonnen | M |
| War hound | INVENTED | hostile | patrols, outposts | runs ahead of guards; replaces ravager role | 1.0 | collar (trade) | wolf | M |
| Slave worker | CANON context | neutral | factories | works, flees, can give a quest | 1.9 | hint, scrap | villager | M |
| Overseer with inkvine whip | INVENTED person, inkvine from lore | hostile mini boss | factories | long reach, slows you; replaces evoker | 2.0 | inkvine, key | vindicator | N |
| Foundry rat | INVENTED | ambient / weak hostile | industrial, night | swarms | 0.4 | scrap | silverfish or rabbit | N |
| Smog crow | INVENTED | ambient | chimneys | caws near patrols | 0.5 | feather | parrot | N |

Nice extra: arena gladiator (hostile, arena only). Slig (slug-pig farm animal, CANON in Heretics, checked) exists in the lore but is Tleilaxu and much later: placing it here is our choice.

## Kaitain
Fauna not documented in anything read. The lore gives a palace capital with gardens, and the Imperial court.

| Creature | Status | Kind | Where / when | Behaviour | Size | Drop | Skeleton | Pri |
|---|---|---|---|---|---|---|---|---|
| Sardaukar palace guard | CANON | neutral, hostile if you trespass or steal | palace, day and night | patrols in pairs | 1.9 | elite blade (rare) | existing Sardaukar | M |
| Courtier / official | CANON people | neutral | gardens, day | walks, trades, gossip quests | 1.9 | none | villager | M |
| Palace peacock | INVENTED | ambient | gardens | struts, calls | 0.8 | feather (decor, trade) | chicken | N |
| Swan and pool carp | INVENTED | ambient | waters | swim | 0.8 / 0.4 | food | chicken / salmon | N |
| Park deer | INVENTED | ambient | meadows | flees | 1.3 | leather | goat or horse | N |
| Menagerie lion | lion is the Corrino emblem (checked); a live menagerie is INVENTED | hostile if freed | quest arena | pounces | 1.5 | trophy | ocelot scaled | N |

## Salusa Secundus
Known: prison planet and Sardaukar training ground, harsh, wild beasts (CANON, checked).

| Creature | Status | Kind | Behaviour | Size | Drop | Skeleton | Pri |
|---|---|---|---|---|---|---|---|
| Sardaukar trainee patrol | CANON context | hostile | squad drills, hunts you | 1.9 | blade | existing Sardaukar | M |
| Prisoner | CANON context | neutral or hostile | gangs, begs or attacks | 1.9 | food, hint | villager | M |
| Laza tiger | CANON (Children of Dune, checked): control implant | hostile | stalks, pounces | 1.6 | hide, control implant | ocelot scaled | M |
| Salusan bull | CANON name; spines and several horns on the wiki (source unverified) | neutral | charges | 2.0 | hide, horn | ravager | N |
| Salusan tiger | EXPANDED (Battle of Corrin), checked | hostile | use Laza model, other coat | 1.6 | hide | same | N |
| Rya wolf | EXPANDED (Dune Encyclopedia), checked | hostile, night | pack | 1.1 | fang | wolf | N |

## Wallach IX
Known: Bene Gesserit Mother School (CANON, checked). Fauna and climate not documented in anything read.

| Creature | Status | Kind | Behaviour | Size | Drop | Skeleton | Pri |
|---|---|---|---|---|---|---|---|
| Sister / Reverend Mother | CANON | neutral | teaches, trades | 1.9 | none | existing Bene Gesserit | M |
| Acolyte | INVENTED role | neutral | trains in courtyards | 1.9 | book | villager | N |
| School guard | INVENTED | neutral, hostile to intruders | weirding-style strikes | 1.9 | training blade | existing | N |
| Intruder / spy | INVENTED | hostile, night | stalks, poison | 1.9 | poison | player model | N |
| Owl, raven, cat, mountain goat | INVENTED | ambient | cold hills and cloister | 0.4 to 1.2 | small | parrot, cat, goat | N |

## Decisions needed
1. Vanilla enemies (pillager, vindicator, evoker, ravager): keep them reskinned until the new patrols exist, or remove now?
2. Keep vanilla farm and water animals on Caladan and Kaitain?
3. "Brigands": the friendly-or-neutral smugglers, or a separate always hostile bandit faction?
4. Accept invented fauna for Giedi Prime and Kaitain, or keep them humans only?
5. Done 2026-12-24: Wallach IX and Salusa Secundus are in the game.
6. Official stills and concept art: view them by the links below; they were not collected.

## Rough size of the work
M set for the four live planets: new animal models are muad'dib, cielago, sandtrout, Caladan bull, panther-fish, war hound (6). The humans reuse existing House outfits or the villager body.

## Reference files (private, keep out of the repo)
(local file) and <planet>/sources.txt (URL, licence, author of each image). 10 to 13 images per planet. Weak analogues, use with care: acolyte (1823 fashion plate), intruder (ancient statuette), war hound armour (bulldog with spiked collar), Muad'Dib hop pose (jumping mouse, not hopping). Swatches are automatic from all images of a sheet, so backgrounds weigh in: pick final colours by eye and check them against the House palettes in tools/habitants_dune.py.

## Sources read
- https://dune.fandom.com : pages Desert hawk, Cielago, Kit fox, Kangaroo mouse, Sandtrout, Desert hare, Desert owl, Scorpion, Kulon, Trapdoor spider, Centipede, Vulture, Salusan Bull, Bull, Laza tiger, Salusan tiger, Butterfish, Panther-fish, Elecran, Rya Wolf, Slig, Gaze Hound, Lion, Caladan, Salusa Secundus, Kaitain, Wallach IX
- https://dune.fandom.com/wiki/Category:Fauna_of_Arrakis and /wiki/Category:Fauna_of_Caladan
- https://awakening.wiki/Wildlife
Search summaries only (unverified): https://dune.fandom.com/wiki/Giedi_Prime
Not found or not read: anything specific from Spice Wars, Prophecy or Lynch on fauna of Giedi Prime, Kaitain or Wallach IX.

## Official art to look at (not copied)
- https://dune.fandom.com/wiki/Cielago
- https://dune.fandom.com/wiki/Desert_hawk
- https://dune.fandom.com/wiki/Slig
- https://awakening.wiki/Wildlife
- https://dune.fandom.com/wiki/Kaitain
