# Create in the life of Arrakis

What Create and its add-ons bring to the player today, what was useless, and three loops that feed each other: farms, exploration, combat. The inventory was read in the installed jars and in our scripts on 2026-12-30. Ideas are marked **built** (coded and tested outside the game, not yet played), **exists** (already in the pack) or **idea**.

Rules kept for every idea: a machine does the work, a person or a place takes the product, nothing pays forever, nothing destroys a player's build, and an hour counts only when the player is doing something. Waiting for a crop, walking and repeating are not counted.

## 1. What was there

| Family | Blocks | Used today by a recipe, order or mission | Useless before this work |
| --- | --- | --- | --- |
| Create | 643 | press, mixer, drill, pump, tanks, fan, vault, steam engine, bearing, tracks, precision mechanism | all of the parcel logistics (packager, frogport, postbox, stock link, requester, gauge, chain conveyor), harvester, plough, roller, tree fertiliser, haunting, mechanical arm, sturdy sheet, copper diving set, potato cannon, elevator, display boards |
| Aeronautics (with Simulated and Offroad) | 141 | burner, propellers, envelopes, borehead, wheels, rope winch, throttle, typewriter, assembler | optical and laser sensors, docking connector, portable engines, auger, plunger launcher, steam vent, levitite, mounted potato cannon |
| Big Cannons | 139 | loader, powder, proximity fuze, quick-firing mechanism | most shells and rounds, bronze and steel casting, timed fuze |
| Steam 'n' Rails | 1440 | nothing | everything; a train was only decoration |
| Crafts & Additions | 25 | wire, capacitor, accumulator, interface, seed oil | biomass, bioethanol, tesla coil, motor, alternator, rolling mill |
| Deco, Copycats, Interiors | 488 | one iron sheet | the rest is decoration, which is its purpose |
| Ornithopter glider | 0 (34 items) | nothing | everything |

Four things could not be made at all in survival, and closed whole families behind them:

- **Netherrack** exists on no world. Without it: no cinder flour, no blaze burner, no blaze cake, no cannon bronze, no bioethanol.
- **Tree fertiliser** asks for coral.
- **The glider** asks for an elytra piece.
- **Amethyst** exists on no world. Without it: no optical or laser sensor, no pulse timer, no Ixian damper.

Five recipes open them, and 55 items with them (`dune_createlife_engine.js`). They are open for everybody, whatever the switch of the works says:

| Made | From | Machine |
| --- | --- | --- |
| netherrack | magma block | fan through a soul fire |
| 2 tree fertiliser | biomass, bone meal, poverty grass, water | mixer |
| glider wing | 4 sails, 2 membranes, 2 plastic fibres | press on a basin |
| amethyst shard | 2 quartz, 1 spice | heated mixer |
| pulp (cardboard) | 4 mesquite saplings, water | mixer |

Still closed: melon and chocolate (no seed or bean outside a gift), sugar cane outside Caladan and Kaitain. Nothing may require them.

## 2. The works: built, closed by default

An operator opens them with `/dune_works on`. The player reads `/dune_works`: twelve orders, each filled **once**. Most ask for a Create **parcel**: put the goods in a chest, set a packager against it, write the world's name on a sign placed on the packager, give it power, and hand the parcel over at the terminal of that world's port. A wrong address, a wrong port or a foreign good is refused and the parcel stays in the hand. Several parcels add up. Friends within 16 blocks share the delivery; only the one who hands it over gets the gift.

| Order | Loop | Asked | Opens |
| --- | --- | --- | --- |
| fuel | farm | 16 biomass pellets, Arrakis | soil, rails, steel |
| soil | farm | 16 tree fertiliser, Caladan | rations |
| rations | farm | 64 bread, Arrakis | wing |
| wing | explore | 2 glider wings, Giedi Prime | survey |
| survey | explore | a flight past four marks, by glider or airship | eyes |
| eyes | explore | 2 optical sensors, 8 electron tubes, Kaitain | |
| rails | explore | 64 tracks, 4 railway casings, Giedi Prime | |
| steel | fight | 16 cannon steel, Giedi Prime | rounds, shells |
| rounds | fight | 64 machine gun rounds, Caladan | armour, hold |
| shells | fight | 4 explosive shells, 4 timed fuzes, Kaitain | |
| armour | fight | 8 sturdy sheets, Arrakis | |
| hold | fight | two waves of raiders held off at your packager | |

How they feed each other: the farm gives the fuel (blaze cakes) that casts the steel; the last farm order gives the membranes of the first wing; the survey brings back the crystals of the sensors; steel makes the rounds that defend the farm.

The gifts are useful goods, never solari, so the works add no money to the economy (`docs/BALANCE.md`).

## 3. Farms

The books give the frame. Pardot Kynes planted in an order: poverty grass, then chenopod, amaranth, broom and lupine, then creosote and saguaro, then animals, then food plants such as dates, cotton, melon and coffee. Dew collectors stand around each plant. Fremen and smugglers keep kulons. No herd of cattle or sheep is described on Arrakis, so herds belong to Caladan.

| Idea | What you do | Why do it again | Difficulty | Alone / group | Active hours |
| --- | --- | --- | --- | --- | --- |
| Biomass line, **built** | Press plants into pellets, burn them instead of coal | It is the fuel of the workshop | Easy | one line / one builds, one plants | 0.5 to 1.75 |
| Fertiliser line, **built** | Mix biomass, bone and poverty grass | Trees and crops under glass grow faster | Medium | same | 0.5 to 1.25 |
| Sealed sietch farm, **built** | A harvester or plough on a contraption over a covered field, bread and fertiliser sent in a parcel to the naib, water taken from the common cistern | The tribe eats 16 rations a game day; thanks after 3, 7 and 14 fed days | Medium | small ring / four hands on one farm | 1 to 2.5 to build, then 0.1 per fed day |
| Order of Kynes, **idea** | Fix a dune, then plant each step; a step opens only when the last one lives | Each new dune gives a different crop | Medium | one dune / one each | 1 to 2, then new dunes only |
| Caladan fields, **idea** | Rice in water, fish, wine; shipped to Arrakis as parcels | Goods Arrakis cannot grow | Easy | | 0.5 to 1.5 |
| Kulon yard, **idea** | Water and feed the kulons bought from smugglers; they carry parcels | Freight where no vehicle dares to go | Easy | | 0.3 to 0.8 |
| Spice cracking, **exists** | Harvester, carryall, refinery | See industry and freight | Hard | | counted elsewhere |

**The sietch farm** (`/dune_sietchfarm`; it opens by itself for a player who has a colony and one mission done, and an operator closes it with `/dune_sietchfarm off`; the counsellor and the naib have the buttons, the Fremen chapter of the guide has two pages on it, written by `tools/sietchfarm_guide.py`). The game looks at the machine, not at a promise: every five seconds, a harvester or a plough that has really moved on a field within 24 blocks of the packager is worth one ration of work. A parcel is taken only when the work, the soil (one tree fertiliser for 8 rations), the water (one bucket of the cistern for 8 rations), the day (32 rations for a farm) and the store of the sietch (128) all allow it; a refused parcel stays in the hand. It pays no solaris, and nothing the sietch gives back is a ration, so there is no loop. What it does not prove: that the bread was baked from this very field.

## 4. Exploration

| Idea | What you do | Why do it again | Difficulty | Alone / group | Active hours |
| --- | --- | --- | --- | --- | --- |
| The wing and the survey, **built** | Make a glider wing, fly past four marks | The glider stays: the fastest way off a cliff | Medium | same | 0.6 to 1.5 |
| Sensors, **built** | Grow crystals, make optical sensors | They stop doors, lifts and airships by themselves | Medium | same | 0.5 to 1 |
| Rails, **built** | Automate tracks and casings | First stock for a real line | Medium | same | 0.5 to 1.25 |
| The rock line, **built** | A train between two rock shelves; the order is a cargo that no person could carry | Each colony is another line, and worms cannot reach rock | Hard | short line / a whole one | 2 to 5, once per line |
| Lost botanical stations, **exists in part** (network) | Find a station, repair its pump and its fan with your parts | Each holds another seed or plan | Medium | | 0.5 each, the first time |
| Buried machines, **built** | Drill out the wreck of an old harvester with a Create drill between two worms | Its engine has no recipe: it saves metal on the next harvester or crawler | Hard | hard alone / one watches the sand | 0.5 each, the first time |
| Airship freight, **idea** | Dock at a sietch in the deep desert with the docking connector | The only way to supply it | Hard | small ship / crew | 1 to 3 |

**The rock line** (`/dune_rockline`, open: the smugglers ask for it by themselves once a player has a colony and three missions done). The player builds a real line and names its two stations. Both must stand on the rock of the Shield Wall or of the polar cap, at least 160 blocks apart, with open sand on a third of the way. The smugglers ask for 2,560 of one raw good (cobblestone, red sand, gravel, andesite, in turn), one order a game day at most. Only what stood on the train at the departure counts, and only the order leaves the train at the arrival. On every second delivery, once a day at most, raiders come, but only if a player of the line is near the arrival, away from colonies and not in peaceful. They hold the cargo, not the train: a lost raid (3 minutes, or nobody left) costs a quarter of that cargo. No solaris: three presents, given once, after 3, 7 and 14 orders.

**The buried harvester** (`/dune_buriedrig`, closed until an operator types `/dune_buriedrig on`). A wreck lies in the deep desert, one at a time. The way to its engine is plugged by 27 blocks of sand fused by the heat, which only a Create drill opens. The first block drilled wakes the worm: it passes two minutes later, then leaves three minutes of calm. A drill still heard in the last thirty seconds before the passage makes six blocks fuse again, so the drill has to be stopped in time. After 12 blocks the engine comes loose. It replaces the engine metal in the workshop kit of a harvester or a crawler. The dune is saved before the wreck is placed and put back ten minutes after the engine is taken, or after two hours; if players built there, the wreck is left to them. No film and no page of the wiki shows a harvester engine: its shape is ours, with the surfaces of the thumper of Dune: Part Two.

## 5. Combat

| Idea | What you do | Why do it again | Difficulty | Alone / group | Active hours |
| --- | --- | --- | --- | --- | --- |
| Steel, rounds, shells, armour, **built** | Cast steel, press rounds, fill shells, roll sturdy sheets | The same lines supply your own cannons | Hard | same lines / one line each | 2 to 5.5 |
| Hold the works, **built** | Call raiders on your packager and hold two waves | Once; it teaches how to place turrets | Medium | 7 raiders alone, 4 more per extra player | 0.2 to 0.75 |
| Wargoods, **exists** | Munition lines asked by the House war | Each front asks for other goods | Hard | | counted elsewhere |
| Repair yard, **built** | A deployer set to use, with iron ingots or plasteel sheets, mends the vehicle two blocks in front of it, a quarter a stroke | After each battle | Medium | | 0.5 to 1.25 |
| Supply under fire, **built** | Parcels sent to a front by hand, train or aircraft; the front loses a wave of guards without them | Every operation has another place | Hard | one load / convoy | 0.5 per new place |
| Diving copper set against gas, **idea** | A tank of air for the poison attacks of the assassins | Prepares a known danger | Easy | | 0.2 to 0.5 |

**Supply under fire** (`/dune_supply`; opens by itself for a player with a town hall and three missions done, once the front is open; the guide has a page about it in the entry *The front*). An operation of the front that holds posts can get two waves of relief guards, with its second and third waves of battle. The first asks for rations (bread and purified water), the second for arms (gunpowder and iron sheets), more with more players. The goods come in Create parcels with the address `front`: in the hand on the depot barrel, into that barrel by a machine, or dropped within 12 blocks from the air. Part of a load is accepted; a parcel with anything else, or too much, is refused and kept. A relief fills the empty places, or adds a squad, or treats the soldiers of a full army. Without its parcels that relief does not march, and the battle goes on as it does today. A player who carries such a parcel on the ground, 60 to 170 blocks from the depot, is met by three to six soldiers, at most once for each load. Trains and aircraft pass over. Each completed load gives one point of standing, no solari.

## 6. Hours, honestly

Estimates with the rates of `docs/HOURS.md` (first production line 0.5 to 1.75 h, the next 0.5 to 1.25 h), not a measure:

| | Low | Probable |
| --- | --- | --- |
| The twelve orders, once | 5.5 | 13 |
| The fourteen quests plugged in | 0.5 | 1.5 |
| **Total built here** | **6** | **14.5** |

A group of four that shares the lines gets about 4 h each, not 14.5. Part of these hours overlaps the munition lines already counted for a player who fights the House war. The ideas are in no total.

## 7. For the villages

The living villages are another piece of work, with its own reputation. Two functions of `dune_createlife.js` let it take Create parcels without knowing Create:

- `clParcel(stack)` returns `{ address, goods: { id: count } }`, or `null` when the stack is not a parcel or is empty.
- `clParcelTake(player, address, wants)` takes the parcel in the hand if it bears this address and holds nothing beyond `wants`, and returns its goods; otherwise it returns `null` and takes nothing.

They work even when the works are closed. Address: the village's short name, compared without capitals. Good things to ask, by place: a sietch wants fertiliser, bread, pipes and cloth; a Caladan village wants tools and machine parts and gives rice and fish; Giedi Prime wants food and wood and gives steel. One request each day for each village, not an endless counter. **Built**: the need of the day of any village can be handed over as one parcel, twice the goods, addressed to the village's name; it gives 12 points instead of 8 and is the only gift of that player that day (`vilParcel`, `dune_villages.js`).

## 8. Limits

- Not yet seen in game, repair yard: the vehicle already took the sheets; `dune_repairyard.js` only stops a deployer from climbing into a vehicle that is whole. It has no switch of its own. The reach was read in the code of Create, not measured. A `dune_vehicles` vehicle only: Aeronautics ships are not concerned.
- Not yet seen in game, the buried harvester: the real speed of a drill on fused sand (computed: about 9 seconds a block at 64 turns a minute), how the wreck sits in the dune, and the sound of the worm. Tested on a model of the game only (`tools/test_buriedrig.js`).
- Supply under fire was seen on a test server with a scripted player: parcels by hand, through the depot barrel and from the air, wrong address and wrong goods refused, both reliefs, and the ambush, which kills a player who stands still without armour in under ten seconds. Not yet seen: a train that unloads into the depot barrel, and a real person carrying a load. The amounts and the number of soldiers are our choice.
- Nothing here has been played yet. To see first: reading a parcel held in the hand, the height test on an Aeronautics airship (the player stands on a moving structure), and whether the raiders attack at once.
- The defence refuses to start on Peaceful, underground, or within 110 blocks of a colony. Raiders never break blocks through our script. It is forgotten at a server restart; raiders left behind disappear.
- `tools/test_createlife.js` proves from a snapshot of the recipes (`tools/createlife_recipes.json`) that each asked good can be made and that the five recipes make no loop that gains goods. The snapshot must be made again when Create or an add-on changes version.
- One gap predates this work and is untouched: some Simulated engine recipes look cheap in the cost model. It is not caused by the five recipes.

## 9. Objects that deserve a model

Drawn by `tools/gen_props5_relief.py`, not yet seen in game:

- Parcel crate with the mark of each House (`dune:parcel_crate_<house>`, eight): furniture, nothing is kept inside. The dye in the recipe makes the House.
- Survey beacon (`dune:survey_beacon`): furniture, and it stands five blocks high at the next mark of a flight once that ground is loaded. It goes when the mark is passed.
- Breaching tool (`dune:breaching_tool`): in the left hand of the first raider of each wave of the defence. Players cannot make it and it does not drop.
- Fremen seed box (`dune:seed_box`): furniture.
- The engine of the buried harvester (`dune:harvester_engine`).

The dew collector already existed (`dune:dew_collector`) and stays as it is. The recent films show none of the other things as such: the crate, beacon and tool borrow shapes from them, the use is ours.
