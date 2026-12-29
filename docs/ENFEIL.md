# Enfeil: House Synoche and the night landing

A fight for Fremen players after the war is won (`dune_war_won_fremen`): a troop
transport lands under fire, a stone burner is carried under a tower full of automatic
guns, the tower falls, the rest is hand to hand. Player versus environment.

**Status: assets, world and design.** Enfeil is a world of the pack, `dune:enfeil`, with its
battlefield standing on it (section 7). No ship goes there and the battle is not coded: today
only an operator can visit it. The other worlds do not change.

## 1. What we know, and what we made up

No film picture is stored in this repository. Three levels of trust are used below.

### Confirmed (written by at least one source that saw the footage or the film)

| Point | Source |
| --- | --- |
| House Synoche, led by Count Gorlu Synoche, on the planet Enfeil | [ScreenRant](https://screenrant.com/all-9-great-houses-factions-in-dune-3-explained/) |
| The tower is called the Okimora: a giant black oval monolith that comes out of the ground, floats, is shielded and carries several levels of automatic guns | [All The Tropes](https://allthetropes.org/wiki/Dune:_Part_Three), [Dune News Net](https://dunenewsnet.com/2026/07/dune-part-three-global-imax-fan-event/), [Gizmodo](https://gizmodo.com/dune-part-three-cinemacon-footage-description-trailer-2000746648) |
| Laser turrets on the beach that close and sink into the ground | [Dexerto](https://www.dexerto.com/tv-movies/weve-seen-the-start-of-dune-part-three-and-its-like-a-sci-fi-saving-private-ryan-3384549/) |
| The "light bomb" is a stone burner, carried in a case; its light blinds | [Nerdist](https://nerdist.com/article/dune-part-three-exclusive-footage-cinemacon-2026-breakdown/), [Ted Talks Film](https://tedtalksfilm.substack.com/p/dune-part-three-2026-full-review) |
| Two carriers walk slowly through the shield and set it off under the tower | [All The Tropes](https://allthetropes.org/wiki/Dune:_Part_Three) |
| Black beach, rain, night, heavy Fremen transport | [Yahoo UK](https://uk.news.yahoo.com/dune-part-three-opening-battle-230228167.html) |

| A black surface that seems endless, extremely flat, with low clouds and one strip of light where the sun breaks through at the horizon; a swampy planet, close to the sea | the director of photography, quoted by [UNIAN](https://www.unian.info/en/light/where-the-final-dune-was-filmed-the-filmmakers-revealed-loca-3590) |
| Filmed at Ingólfshöfði, Iceland (a black plain by the sea and a cape about 75 m high) | [Movie Locations](https://movie-locations.com/movies/d/Dune-Part-Three.php) |
| Also filmed on a black sand stage in Hungary, in front of a screen | [DuneInfo](https://bsky.app/profile/duneinfo.com/post/3n3etkg6n72cl) |

### Deduced from published production pictures

- Foot soldier: very wide ribbed conical hat, dark half mask, high padded collar, burnt
  straw cuirass, worn steel shoulder cap, laminated sleeves and skirt, black sabre.
- Officer: two long thin antennae in a V, a fan of points behind a round helmet, stepped
  shoulders that rise to a point, thin waist, short curved sabre.
- Ground: flat black sand, sheets of water, no plants, no buildings.

### Invented by us

- The outside detail and the whole inside of the tower: no picture of it is public.
- The marksman's gun and kit, the tower guard, the officer's blue back panel.
- The trenches and the outpost: no source shows any on Enfeil.
- The lit seam of the stone burner case, shown only while it is armed and counting down. Closed, the case
  has no light and no marking, as in the film.
- Handing the case to two Fremen soldiers, and their walk: the players may also carry it themselves.
- The emblem (a mantis under a conical hat, over a wave). No source describes one.
- Of the planet: the cape as a place of the story, its thin grass and basalt columns, the flats with
  channels of water, the needles in the sea. No wide view of Enfeil and no concept art of it is public.
- The pale rain blue used as the third colour of the House.

## 2. What is in the repository

| Asset | Where | State |
| --- | --- | --- |
| Four soldiers: `knight` (line soldier, sabre), `archer` (marksman, long gun), `guard` (tower guard), `officer` | marker `dune:synoche/<job>` in the custom name, drawn by `dune-pillards`; made by `tools/synoche_dune.py` | drawn, never summoned by a script |
| Sabre `lame_synoche` and gun `fusil_synoche` | 3D reliefs only | not registered as items |
| Emblem and banner pattern `dune:maison_synoche_toile` | `tools/drapeaux.py` | banner names and the `Drapeau.java` House list do not know it yet |
| `dune:enfeil_okimora` 72x57x72 | the tower over its pit, 40 twin guns on six rows, two ladder masts, four chains, core, command room | `tools/gen_enfeil.py` |
| `dune:enfeil_okimora_fallen` 72x57x72 | the same ground with the tower lying broken | same origin as the tower: placing it replaces everything |
| `dune:enfeil_trenches` 72x16x56 | two lines, two communication trenches, two bunkers, two posts, four sinking beach turrets | |
| `dune:enfeil_landing` 72x13x48 | black sand, dry pad for the transport, two tide pools behind it, wrecks for cover | |

### Laying the pieces edge to edge

Every file has its ground surface in layer 7, so people walk at `y + 8`. The attack goes
from south (+z) to north. With one origin `X Y Z`:

```
place template dune:enfeil_okimora  X Y Z
place template dune:enfeil_trenches X Y Z+72
place template dune:enfeil_landing  X Y Z+128
```

The whole field is 72 x 176 blocks (at most 72 chunks), about 116 blocks from the pad to
the tower: every fight fits in a normal view distance.

### Markers

Invisible `minecraft:marker` entities, tag `dune_enfeil` plus a role. They never carry
`dune_spawn`: `dune_camps.js` turns those into camp guards or deletes them.

| Role | Piece | Use |
| --- | --- | --- |
| `landing`, `muster`, `respawn`, `burner_case`, `counter_attack` | landing | ship, start line, return after death, bomb pick-up, last wave |
| `beach_turret` + `south` | trenches | the four turrets that sink |
| `guard`, `archer`, `officer` | trenches | defenders |
| `turret` + face (`north`, `south`, `east`, `west`) | tower | one per twin gun |
| `piercer` | tower | the three places where a shield piercer is planted |
| `burner` | tower | bottom of the pit, straight under the tower |
| `core`, `knight`, `guard`, `officer` | tower | the inside, for a later assault variant |
| `melee`, `officer` | fallen tower | hand to hand |

A template adds its markers each time it is placed. Always kill the old ones in the box
first (`kill @e[type=marker,tag=dune_enfeil,x=..,dx=..]`), or guns and waves double.

In a world the jigsaw blocks buried at the bottom of the foundations join the three pieces. With a turned
field `place template` turns a piece around its origin block, so the origin of the next one turns
too: from the tower at `X Z`, the trenches start at `X Z+72`, `X-72 Z`, `X Z-72`, `X+72 Z` for `none`,
`clockwise_90`, `180`, `counterclockwise_90`; the landing at 128 in the same direction.

## 3. How it plays

**Departure (#286).** The expedition leaves from the esplanade of the Keep of Muad'Dib (marker `keep_pad`, within 32
blocks). The script keeps the place of the marker the first time a player comes near it; until then, and in worlds
where the Keep was never generated, the war party is called beside a Fremen Naib or at a spaceport as before. Once the
place is known, the Naib and the refusal message give its coordinates, and a sworn Fremen who steps onto it gets the
call button. A warrior already in the party who died can also come back by the old places.

About 15 minutes. It is the "crossing" and "landing" part of the expedition proposed in
`docs/FREMEN_WAR.md`; the call, the war dress and the choice about the defeated belong there.

| Step | What the players do | What ends it |
| --- | --- | --- |
| 1. The crossing | One minute in the hold of the transport: prayer, amber light, briefing in three lines. The ship does not fly; it stands on the pad and the players are moved into it | the ramp opens |
| 2. Under fire | Cross the beach from cover to cover. Beach turrets and the lower rows of the tower fire. A turret sinks for a few seconds after a burst: that is the moment to run | first player in the front trench |
| 3. The trenches | Clear two lines hand to hand. An officer holds the second one. Once it is taken the beach turrets stay down and the return point moves up | officer dead |
| 4. The shield | Plant the three piercers at the foot of the tower, eight seconds each. A stone awning over each one hides the worker from the guns; the first two piercers each bring out reinforcements. The upper rows now fire at the foot too | three piercers planted |
| 5. The stone burner | Bring the case under the tower, at walking pace: anyone who runs is pushed back by the shield. Arm it for eight seconds in the pit (no gun points straight down, but the soldiers follow), then leave | burner armed |
| 6. The fall | Twenty seconds to get out. White light, no crater. Whoever stands in the open facing it is blind for ten seconds; behind a wall or with the back turned, nothing | tower down |
| 7. Hand to hand | No more guns. Three waves come out of the wreck and one from the beach behind, with the last officer | last officer dead |

**Failure is a delay, not a loss.** A dead player comes back at the current return point,
gear kept and wounds healed, after 10 seconds. Each step after the beach starts with eight seconds of regeneration. The case dropped by a dead carrier lies where it fell and goes back to
the last return point after 60 seconds. The attempt fails after 30 minutes, or when
nobody is left alive or connected for 60 seconds; the finished steps are kept for the next try that
evening. Nothing is taken from the players.

**Rewards**, once per player for the first victory: 64 solari, 32 spice, the Synoche
sabre, a Synoche banner, and a story line. Later victories: 16 solari and one roll of
`dune:chests/enfeil`, at most once per Minecraft day. The two chests of the tower use that
same table, so the first implementation must empty them or refill them once per victory.

### Alone and with five

Count the players at the start of each step, so that somebody leaving does not block it.

| | 1 player | 5 players | Rule |
| --- | --- | --- | --- |
| Guns firing at the same time | 2 | 6 | `1 + n` |
| Hits to die at full iron armour | about 6 | about 6 | never scaled |
| Trench defenders | 6 + officer | 14 + officer | `4 + 2n` |
| Waves after the fall | 3 x 3 | 3 x 9 (cap 10 alive) | see section 4 |
| Officer health | 80 | 200 | `50 + 30n` |
| Carrying the case | one carrier, slower | two carriers within six blocks, normal walk | the film needs two; one must be enough |
| Piercers | one after the other | up to three at once | |

These numbers are starting points on paper. None was played.

## 4. How to code it

One new script, `dune_enfeil.js`, and one state object in `server.persistentData`
(`enfeil`: step, attempt start, return point, piercers, case holder). KubeJS scripts share
one scope: prefix every name with `enf`.

### Place: the planet itself

Decided by the owner of the pack: the battle takes place on Enfeil, a real world like Caladan or
Wallach IX, not in a small private dimension. Everybody shares it, so:

- **Where.** The world generator puts one battlefield in each world, structure
  `dune:enfeil_battlefield`, about 200 to 600 blocks from 0, 0, on the black plain. The script finds it once
  (`locate structure`, or `StructureManager` from a loaded chunk) and stores origin and rotation.
- **Rotation.** The game may turn the field by quarter turns. The words `north`, `south`, `east`,
  `west` on the markers are those of the file. Read the real direction from the `landing` marker to
  the `burner` marker (it is `north` in the file), and turn everything else by the same angle.
- **If there is none.** In about one world in twelve no plain lies in reach and the game leaves the field
  out. The script then looks for level ground in `enfeil_plain` and lays the three pieces itself.
- **One battle at a time.** One state for the server. A second group is told that the assault is under
  way and may join it until step 3; after that it waits. A new attempt is refused for 10 minutes after the last one.
- **Reset**, at the start of an attempt and never at the end, so that the winners can walk through the wreck:
  1. refuse if a player who is not in the group stands in the box; warn that player;
  2. `forceload` the box, wait for the chunks, one piece per second;
  3. kill the soldiers, dropped items and old markers, then
     place tower, trenches and landing with `placeInWorld`. Not with `/place template`: its loading check forgets the
     rotation and refuses a turned field ("not loaded"). Origins of a turned field: section 2;
  4. empty or refill the two chests, then remove the `forceload`.
- **Safe zone.** No claim, no colony and no block change in the box plus 32 blocks. The rest of the
  planet follows the ordinary rules, or is refused as a whole: see section 6.

### Going there without the quest

| Who | What happens |
| --- | --- |
| War not won by the Fremen | No ship sells the trip: the line is shown greyed, "the Guild does not fly to Enfeil". A player who gets there another way (operator, another mod) sees an empty beach and a silent tower: markers do nothing without the script |
| War won, no attempt running | The planet can be visited. Guns are cold, the shield is down, no soldier. The tower stands if the last attempt failed or never took place, or lies broken after a victory |
| An attempt is running and the visitor is not in it | A title warns at 96 blocks. Inside the box the visitor is moved back to its edge; guns only aim at the group |
| A player logs out during the battle | A member comes back into it (a fallen one waits for the count). If it ended or the server restarted meanwhile, they are sent to the port |

The template of the trenches, the tower and the landing carry markers and no living soldier, so nothing
fights before the script exists.

### Access

The lock is `server.persistentData.getInt('dune_war_won_fremen') > 0`, set by `warCrown` in
`dune_war.js`. A sworn Fremen opens the attempt; friends from any House may join. PvP is off
inside the box only: cancel player against player in `EntityEvents.beforeHurt`.

The voyage has a wider door (`dvShut`): it also opens with the second era, whoever won the war, so that every
House can play the missions there. The great battle keeps the lock above.

**Proposed connection, not coded.** One line in `DV_PLANETS` (`dune_voyages.js`):

```js
enfeil: { dim: 'dune:enfeil', x: 0, z: 0, solari: 100, spice: 40, ships: ['guild:1:1'], needs: 'dune_war_won_fremen' },
```

- `needs` is new. It must be read in three places: the list of destinations, the start of the
  boarding, and **the construction of the spaceports**. Adding the line without the lock opens the
  planet and builds a 55x55 port on it at once.
- A port at 0, 0 can fall into water or on the cape, like on every planet: `dune_voyages.js` levels the ground.
- The same file and `dune_camps.js`, `dune_factions.js`, `Musique.java`, `tools/build_music.py`
  and `tools/check_quests.py` hold lists of planets. Enfeil is in none of them, on purpose:
  no camps, no faction, the music of the overworld until a track is chosen.
- `voyage.dest.enfeil` in the eleven languages, when the line is added.

### The tower moves

One description of the preview footage ends with the tower floating right above the Fremen
([Dune News Net](https://dunenewsnet.com/2026/07/dune-part-three-global-imax-fan-event/)). So it must not stand still:
it rises out of the sand, then drifts slowly over the beach while its guns fire.

- First choice: carry it with Sable, as the block ships are. To measure before anything else: the
  tick time with five players, since the tower is far bigger than any ship.
- If it is too heavy: a hollow shell for the moving part, and the full tower with its inside only once it has fallen.
- Shield, gun markers and the place of the stone burner must follow the tower, not fixed positions.

### Turrets

Do not use a real Create Big Cannons autocannon: its shells break blocks and 40 of them cost too much.
The barrels are decoration; the script fires.

- Every 10 ticks, only during steps 2 to 5: take the turret markers within 64 blocks of a
  player, keep those whose face looks at them, pick at most `1 + n`.
- Each one goes through **warning** (1.5 s, a thin red line and a rising sound), **burst**
  (3 shots, 5 ticks apart, aimed at where the player was at the end of the warning) and
  **rest** (4 s). Moving sideways or a wall is a full defence.
- A shot is a ray from the marker: `level.clip` with `ClipContext` (loaded with `Java.loadClass`). If a block stops
  it, only sparks. If it reaches the player, `damage <player> 4`. No projectile, no block touched.
- Drawing: particles first. The beam of `Tirs.java` only follows arrows shot by a living
  shooter; reusing it for a marker needs a small packet in `dune-pillards`.
- Beach turrets: during rest, clear the head blocks and put them back afterwards. Keep the head's blocks in
  a list in the script; the shaft under each one is already empty. Never raise a head while a player stands on it.

### Shield and piercers

- A cylinder around the tower, radius 20 from its centre, drawn with sparse particles.
- Outside, it stops every projectile. Someone who crosses faster than a walk is pushed
  back one block; sneaking or walking goes through. It is the rule of the slow
  blade already used by the Harkonnen warden (`wardenSlowBlade`, `dune_boss.js`).
- Read positions every 2 ticks: `player.deltaMovement` is not reliable on the server for players.
- A piercer is a held right click near a `piercer` marker, eight seconds, reset by a hit. Third one: red
  particles, red bossbar.

### Stone burner

- One item, `dune:stone_burner`, never craftable, stack of one, given at `burner_case` and
  deleted at the end of the attempt and on leaving the dimension. It does nothing elsewhere.
- Carrier: Slowness I alone, normal walk with a partner within six blocks, no sprint, and no
  weapon since the case must stay in the hand.
- The model is a closed case, long and low, dark brown-black and worn, with chamfered edges, thick end
  collars with a grip slot, a top rim and framed sides (`assets/dune/models/item/stone_burner.json`). Its
  armed state (`custom_model_data` 1) adds the lit seam, which is our invention. On the ground it is an
  item display with an interaction box, never a placed block.
- **Two bearers** (`server_scripts/dune_enfeil_case.js`): whoever takes the case may hand it to two
  `dune_creatures:fremen_warrior`, with a chat button or by sneak-clicking the case on the ground, once
  per take. They walk a way computed once from there to the pit, one at each end, the case between them at
  hip height, at the pace of a player under Slowness I. They wait when no fighter is within 16 blocks or an
  enemy within 3, and the enemy aims at them. One down, the other goes on slower; both down, the case lies
  where they fell and anyone may take it up and hand it over again. In the pit they arm it in the same
  eight seconds, then go back. There is never more than one case.
- The carriers have no AI and are stepped along their way by the script, so the pace is exact and nothing
  draws them off.
- When the light goes up, each enemy soldier who faces the tower with a clear view stops aiming and
  moving for ten seconds. It is worked out once, at that moment.
- **No explosion at all**, neither `/summon tnt` nor `level.explode`. The light is a title,
  particles, a sound and `effect give ... blindness 10`.

### The fall

1. Move every player still inside the tower box to the nearest `melee` place, before any block changes.
2. Kill the soldiers, dropped items and `dune_enfeil` markers in the box.
3. Place `dune:enfeil_okimora_fallen` at the same origin, under the white light.
4. Give everyone Resistance for three seconds and check that nobody stands in a block.

The template is 72x57x72, about 295,000 positions in one tick. **Measure this on the test
server first.** If it stalls, clear the tower alone (28x18) from top to bottom, a few
layers per tick, then place the wreck.

### Waves

Reuse the MineColonies camp raiders, like every other enemy of the pack.

- Add to `PILLARDS_MAISONS` (`dune_pillards.js`):
  `synoche: { dossier: 'synoche', metier: 'knight', lame: 'dune:lame_synoche', nom: 'entity.dune.pillard_synoche' }`,
  and the tag `synoche` on each summon. Without it the sweep hands them the Harkonnen blade.
- For `guard` and `officer`, write `"insertion":"dune:synoche/<job>"` in the custom name at the summon:
  `pillardMarquer` keeps a name that already has one.
- Archers keep their bow, which their AI needs. `PnjRenderer` draws a lasgun for every House but the
  Harkonnen: one more case is needed to show `fusil_synoche`.
- Do not give them the tags `dune_camp` or `dune_boss`, other scripts act on them. Use `dune_enfeil_troop`.
- Size of a wave: `min(10, 1.5n + 1.5)` rounded, never more than 10 alive. The next one starts
  when two or fewer are left, or after 90 seconds. Teleport back a soldier that is stuck for 30 seconds.

### No broken block

The field belongs to nobody, so everything is refused in its box plus 32 blocks, outside creative mode:

- `BlockEvents.broken` and `BlockEvents.placed` cancelled there, as `dune_voyages.js`
  does for spaceports; also buckets, and Create contraptions brought by players.
- Explosions: keep the entities, empty the list of blocks. The script itself makes none.
- Every `fill`, `setblock`, `kill` and `place` goes through one helper that checks the
  dimension and the 72x176 box (turned with the field), and refuses otherwise.

### To register

- `dune:lame_synoche` in `dune_items.js` and in `DUNE_LAME_GARDE` (`dune_colonies.js`);
  `dune:stone_burner`; texts in every language file.
- Banner names `block.dune.banner.synoche.<colour>` and, for a House flag, `synoche` in
  `Drapeau.java`.
- `StyleLock.java`: Synoche is an enemy, not a House to join. Nothing to unlock.

## 5. Order of work and tests

Nothing below is done. The four templates were checked by script (floor, headroom, water, falling
blocks) and looked at in renders, **not in the game**.

1. The world: visit as an operator (section 7). Then the lock, the port, the reset. Test: no trip before the victory; two attempts in a row leave one set of markers, for each of the four rotations.
2. Turrets on the beach. Test: a wall always protects; tick time with five players.
3. Trenches and waves. Test: soldiers climb out of the trenches and reach the players.
4. Shield, piercers, burner. Test: a sprinting player is stopped, a walking one never is, with 150 ms of delay; the carrier disconnects.
5. The fall. Test: tick time, nobody buried, nobody killed by it.
6. Rewards, failure, return. Test: death at each step, server restart in the middle of an attempt.
7. One full run alone, then one with five, before it is announced to anybody.

## 6. Decisions left

- Name shown in the game: "Warrior of Enfeil" (used by `docs/FREMEN_WAR.md`) or "House Synoche". Suggested: warriors of Enfeil for soldiers, House Synoche for the officer and the banner.
- The pale blue of the House (the emblem, the mantis, is accepted; the battle on the planet itself too).
- Whether players may build and settle on Enfeil outside the battlefield. Suggested: no, the plain stays empty.
- Whether allies from other Houses get the sabre too.

## 7. The world

Written by `tools/gen_planets.py` like the other planets; the look comes from a private reference board.

| Biome | Share | Ground |
| --- | --- | --- |
| `enfeil_plain` | about half | black sand, level to within a block or two, short grey streaks, sheets of rain water. The battlefield stands here |
| `enfeil_shore` | about a fifth | the same sand near the sea and the cape, with veins of basalt and boulders |
| `enfeil_flats` | about a seventh | two blocks lower: half water, half sand and mud |
| `enfeil_sea` | about a tenth | a long shallow beach, basalt bottom, needles of black rock |
| `enfeil_cape` | rare | a flat top 25 to 35 blocks up under thin grass, sides of basalt columns |

- **The hour never changes**: 0, the break of day, a pale grey sky and a golden band low in the
  east. At 23000 (until 2026-12-29) it was still night: stars, and black sand hard to read. The price: the light cannot change during the battle, and no bed skips a night there.
- **Ambient light 0.16**: without it the black sand is hard to read. Seen in the game on 2026-12-24, at 23000.
- **Rain**: pale flecks of spray are part of the air of the biomes (the rain particle of the game is a bright blue square). Real rain falls when it rains in the other
  worlds, since the weather is shared; no script touches `/weather`.
- No animals and no monsters in the biomes. No ore of its own.
- No loose powder is generated under water. Powder beside water turns to concrete when touched: same colour, no fall.
- `python tools/preview_planet.py enfeil out_dir seed` draws the ground of a seed without the game;
  `--stats 90` counts how often the field finds level ground. Run it with the seed of a new server before opening it.

To check in the game: the field in one piece without a step at its edges, the light at 0 with shaders and
without, the density of the drops, the tick time of the first visit.
