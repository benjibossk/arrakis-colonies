# Ships: what flies where

## Rule of the setting

Only the Spacing Guild crosses space. Airships and other contraptions fly inside one planet and
stay behind when their owner takes passage. The House frigates and the Guild shuttle parked on the
spaceports are scenery: static blocks, not flyable.

## Guild travel

- Every planet has one spaceport, next to the arrival point (on Arrakis, about 80 blocks east of the
  crash site). Right-click the lodestone terminal of the Guild booth.
- Pay in solari, never in spice ([SPICE_PAYMENTS.md](SPICE_PAYMENTS.md)). Arrakis 30, Caladan 40, Giedi Prime 40, Kaitain 80.
- Ten seconds of boarding; players within 16 blocks of the terminal can join and pay their own fare.
  Combat, riding, leaving the booth or missing funds cancels the passage. Nothing is charged before
  departure.
- Stranded without money: the terminal offers a free passage back to Arrakis (30 seconds, not in
  combat). `/dune_voyage rescue` does the same from anywhere on another planet.
- One free passage to your House's world after the oath: Atreides to Caladan, Harkonnen to Giedi Prime,
  Corrino and Bene Gesserit to Kaitain. Optional, usable once, now or later (`/dune_voyage home` or
  the terminal), so friends of different Houses can start together. Fremen and smugglers already live
  on Arrakis.

## The first ship: the shuttle

`dune_ships:shuttle`, a ship made of blocks that is unfolded from a kit. It is not the suspensor shuttle of `dune-vehicles`
(`dune_vehicles:suspensor_shuttle`), a small hovering vehicle with its own plan.

- Plan: `dune:schematic_shuttle`, sold by the chief of the smugglers from reputation 25, button "The shuttle". Prices and
  rules of the payments: `docs/BALANCE.md`.
- Kit: the recipe of the other ships without the ornithopter. The plan is kept.
- The Guild plan also builds it. A world that already has a shuttle kit can turn a paper into the new plan. A shuttle already
  unfolded does not give the plan: use the Guild plan, or buy the new one.

## Building your own airship (Create Aeronautics 1.3.3, Sable 2.0.6)

Block names and steps come from the shipped jars (in-game Ponder texts). A small balloon was flown on
a dedicated server; see "Flight test" below for what that covers.
Hold the Ponder key (W) on any of these blocks for the animated tutorial.

1. Build the hull, then select it with Super Glue or Honey Glue (Honey Glue avoids unwanted links).
   Only glued blocks leave the ground: cover the deck, the engines, the burner and the envelope.
2. Place a Physics Assembler, hold right-click and pull its lever: the glued blocks become a
   physics contraption you can walk on. Blocks have different weights.
3. Lift, pick one or combine:
   - Balloon: envelope blocks enclosing an airtight volume, fed by a Hot Air Burner (redstone
     powered) or a Steam Vent (needs a boiler). Burner lift weakens with altitude.
   - Levitite: keeps a contraption afloat but cannot make it climb on its own.
   - Gyroscopic Propeller Bearing: helicopter style, keeps the rotor upright.
4. Thrust: to move forward, a Propeller Bearing with at least two sail-like blocks (more sails, more
   thrust) or an Andesite / Wooden Propeller. Reversing rotation reverses thrust. A Smart Propeller
   turns itself to push upwards, so it helps with lift, not with forward speed.
5. Controls: Steering Wheel (precise rotation), Throttle Lever (analog redstone), Altitude Sensor,
   Gimbal and Velocity sensors.
6. Extras: Docking Connectors (two lock together), Rope Winch, and the bundled Offroad wheels and
   bores for ground vehicles.

### Flight test (2026-12-22, dedicated server, one player)

Craft: 7x7 oak deck, hollow envelope, one Hot Air Burner powered by a redstone block, all glued.

- It climbs from y=111 to about y=287 with the player standing on the deck.
- Breaking the redstone block in flight cuts the burner: the craft sinks and lands softly in about
  25 seconds, player still on board. Putting the block back makes it take off again.
- The server averaged 6 ms per tick during the flight.
- A craft left in the air is still there, and still moving, after a server restart.

Second craft, placed with commands: same 7x7 deck and envelope, a Throttle Lever on the burner, two
Portable Engines and Andesite Propellers.

- The player standing on the deck is carried along, and the craft flies straight. In the first
  attempt it climbed away without the player: be on the deck before raising the throttle.
- Throttle 10 climbs from y=111 to about y=286 in under 2.5 minutes; throttle 4 holds about y=274.
- Two propellers at 32 RPM (straight from the engines): about 0.7 blocks per second. One propeller
  geared up to 128 RPM: about 1.4 blocks per second. Gear the propellers up.
- Some mesas are taller than that cruising altitude. Hitting one stops or turns the craft; no broken
  block was seen in two collisions.
- Cutting the throttle to 0 at altitude drops this heavier craft at about 10 blocks per second. It
  stayed whole but came to rest on its side. Lower the throttle step by step instead.
- Taking the craft apart puts it back upright as ordinary blocks, lined up with the grid.

Not tested yet: pulling the assembler lever by hand (the tests triggered the same action from the
server), steering with the wheel, two players on board, a craft built and flown in survival.

The "First Flight" quest (ships chapter) sums up these steps in game.

## Dune vehicles

The sandbike, the buggy and the ornithopter are ready-made vehicles crafted as items; they burn fuel
and, like every other craft, stay on their planet. Sneak and hit one empty-handed to pack it up.

## What the worm hears of your own crafts

Any craft built with Create Aeronautics is heard on open sand like the ready-made vehicles, whether its passengers sit
or stand. Played on the dedicated server with a car and a balloon.

| What it does | What happens |
|---|---|
| Rolls or slides on the sand, at 2 blocks per second or more | raises the worm sign of everybody aboard |
| Takes off (more than 3 blocks up for 3 seconds) or lands | calls the worm, like an ornithopter |
| Engine on, up to 12 blocks above the sand, not rolling | warning after 15 seconds, worm after 30 |
| Flies higher, stands with the engine off, or is on rock | nothing; running on the deck in flight is silent too |

- "Engine on" means that something of Create turns aboard (engine, shaft, propeller, wheel; an overloaded shaft does
  not turn), or that a hot air burner or a steam vent is lit. A creative motor turns all the time, even parked.
- The engine is only heard while somebody is aboard.
- A craft in several parts joined by a bearing is judged by the part the player is on.
- `sable:sub_level` in the vehicle blacklist of the `dune_worms` config silences the rolling, not the other noises.

## Crews and decks (planned)

Decided on 2026-12-24 from the reference study (books, films, games). The ships of the pack today stay as they are.
In parallel, each one is being rebuilt out of blocks so that it can be assembled with Create Aeronautics,
walked on and used as a mobile base. A colony (MineColonies) stays on the ground.
Cards: #39 (planet travel), #41 (ship designs for each House).

| Ship | Crew | Walk on board | Notes |
|---|---|---|---|
| Ornithopter, scout | 2 | no, seated | pilot, spotter |
| Ornithopter, assault | 4 | no, seated | pilot, gunner, two passengers |
| Ornithopter, transport | 8 | no, seated | pilot and seven passengers, the 2021 film rescue once the shields are dropped |
| Carryall | 6 stations | yes | about 40 x 12 x 30 blocks, lifts the patrol harvester (key U) and flies it to the spaceport |
| Harvester | 5 | to be tested | the 27 x 21 x 53 structure of the pack |
| House frigate | 5 to 10 | yes, and a base once landed | 40 to 80 blocks, one design per House |
| Guild heighliner | a place to visit | yes | a structure or an interior of its own, never a flying ship |

No source found gives eight seats for an ornithopter: the 2021 film gives six free places, seven once stripped.

Walking on a ship in flight relies on Sable and Create Aeronautics, both already in the pack. It was only seen to
work with one player on a small balloon. Before building anything large, on a copy of the world:

- two players, then five, walking on a moving deck, jumping, leaving and coming back;
- server load (`tick query`) with one frigate in the air, then two;
- landing on claimed land and next to a MineColonies colony;
- a restart with players on board.

## Limits

- Do not try to carry a contraption to another planet: the Guild only takes people and what is in
  their inventory. Dismount before boarding.
- Park away from the spaceport pad. Blocks inside it are protected from breaking.
- Servers must run with `allow-flight=true` (set in the shipped `server.properties`), otherwise the
  game kicks pilots and passengers.
- Operators: `/dune_voyage <planet> [player]` (free, instant), `/dune_voyage port <planet>`,
  `/dune_voyage port <planet> here` (rebuild the spaceport around you).

## The hold of the Heighliner

- Off by default. The Guild menu has a toggle; with it on, a paid passage (not the free way home, not the rescue) goes through the hold for 90 seconds.
- The hold is the void dimension `dune:heighliner`, one bay per destination, placed once from `block_heighliner.nbt`.
- Truce: no damage, no building, no containers; striking someone costs 20 Solari (once per crossing).
- `/dune_heighliner leave` disembarks at once. A disconnection or a restart resumes the crossing.
- Operators: `/dune_heighliner go <planet>`, `left <seconds>`, `build <planet>`, `reset` (a new day: bargain, Navigator and fine).
