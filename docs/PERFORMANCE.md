# Performance

Written 2026-12-24 for Minecraft 1.21.1, NeoForge 21.1.268. Target case: five players, server and client
on the same machine (Ryzen 3800X, RX 9070 XT, 32 GB RAM, commit charge already close to the limit).

**Measured in game on 2026-12-24**, on that machine, one player flying over Arrakis, 1600x900, view distance 10,
no shaders, frame rate capped at 120 by vsync:

| | Without Distant Horizons | With Distant Horizons |
| --- | --- | --- |
| Client frame rate | 119 | 102 to 118 |
| Client memory (process) | not compared | 5.6 GB |
| Server tick, terrain already generated | 7.4 ms (P95 14.4, P99 16.1) | 8.2 ms (P95 17.9, P99 27.8) |

While the far terrain is being generated the server tick rises to 7 to 12 ms, with a peak of 34 ms just after arrival.
In both columns the server had the mod installed; only the client changed. With Lithium, a propeller bearing assembles and turns
(2.3 ms per tick). A storm hides the far terrain and it comes back afterwards. Not measured: five players, shaders,
Dynamic FPS. The choices below come from the mods' metadata, the jars and the public issue trackers;
stability was preferred over frame rate.

## Performance mods in the pack

| Mod | Version | Side | Note |
| --- | --- | --- | --- |
| Sodium | 0.8.13 | client | already there |
| Iris | 1.8.14-beta.1 | client | shaders, already there |
| ModernFix | 5.28.0 | both | already there |
| FerriteCore | 7.0.3 | both | already there |
| spark | 1.10.124 | both | profiler, already there |
| Chunky | 1.4.23 | both | pregeneration, already there |
| [Lithium](https://modrinth.com/mod/lithium) | 0.15.4 | both | **added**, server tick optimisations |
| [Dynamic FPS](https://modrinth.com/mod/dynamic-fps) | 3.11.4 | client | **added**, lowers the frame rate of an unfocused or hidden window |
| [Distant Horizons](https://modrinth.com/mod/distanthorizons) | 3.4.1 | both | **added, optional, off by default** |

### Lithium: the first thing to remove if something breaks

Sable 2.0.6 ships its own Lithium compatibility block (in `neoforge.mods.toml`) that turns off the four
Lithium rules it conflicts with. One report is still open:
[Simulated-Project #463](https://github.com/Creators-of-Aeronautics/Simulated-Project/issues/463),
a dedicated server crash when assembling a propeller bearing with Lithium installed. See also
[sable #308](https://github.com/ryanhcode/sable/issues/308).
Before a session, assemble a ship with propeller bearings on the server. If it crashes, delete
`mods/lithium-*.jar` on the server (or `pack/mods/lithium.pw.toml`, then `packwiz refresh`).

### Dynamic FPS

Defaults are kept: 1 fps and 25 % volume when unfocused, 0 fps and muted when hidden. That helps when the
server runs on the same machine. It can download a small native library for battery detection on first
start; the battery tracker itself is off by default.

## Not added

| Mod | Reason |
| --- | --- |
| EntityCulling | open reports of vanishing entities and broken contraptions on Sable sub-levels: [sable #1414](https://github.com/ryanhcode/sable/issues/1414), [sable #1107](https://github.com/ryanhcode/sable/issues/1107), [Simulated-Project #1347](https://github.com/Creators-of-Aeronautics/Simulated-Project/issues/1347) |
| ImmediatelyFast | open reports: [#284](https://github.com/RaphiMC/ImmediatelyFast/issues/284) (voice chat UI), [Simulated-Project #229](https://github.com/Creators-of-Aeronautics/Simulated-Project/issues/229), [#512](https://github.com/Creators-of-Aeronautics/Simulated-Project/issues/512) |
| More Culling | 1.0.11 declares Minecraft `[1.21,1.21.1)`, which excludes 1.21.1; small gain over Sodium |
| BadOptimizations | small, unmeasured gain |
| C2ME | only alpha builds for NeoForge 1.21.1; open [sable #634](https://github.com/ryanhcode/sable/issues/634), [sable #1548](https://github.com/ryanhcode/sable/issues/1548) |
| ScalableLux | Sable 2.0.6 declares it incompatible |
| Async, Krypton Foxified | alpha |
| Noisium | worldgen only, not updated since 2024-08; pregeneration with Chunky covers the need |
| ServerCore | changes activation and spawning (colonies, sandworms, NPCs) |
| Clumps, Let Me Despawn, Alternate Current | change item pickup, despawning or redstone order |
| Saturn | overlaps FerriteCore, last release 2025-01 |
| Sodium Extra, Reese's Sodium Options | options screens, not performance |
| Packet Fixer, Neruina, Structure Layout Optimizer, Get It Together Drops | no measured problem to solve |

## Distant Horizons (optional)

Draws simplified terrain beyond the normal view distance. It costs memory, video memory, CPU time and
disk space. **Leave it off if the machine is already short of memory.** The Modrinth page advises 6 to
8 GB of allocated memory and a concurrent garbage collector (ZGC); this pack's own cost was not measured.

### Turning it on

The release archives built by `tools/build_release.py` leave it out.

- packwiz installer: tick it when asked.
- CurseForge app or by hand: add Distant Horizons **3.4.1** to the client's mods.
- Alone, the client only draws far terrain it has already explored on a multiplayer server. To see sand to
  the horizon at once, the host must also put the same jar in the **server** `mods` folder.

### Settings shipped (`config/DistantHorizons.toml`, ignored without the mod)

| Setting | Value | Mod default |
| --- | --- | --- |
| render distance radius | 96 chunks | 256 |
| `generatorPlan` | `SURFACE_ONLY` | surface, then full chunks |
| threads / run time ratio | 2 / 0.5 | scales with the CPU |
| auto updater | off | on |
| server `maxGenerationRequestDistance` | 256 chunks | 4096 |

A host that shares the machine with a client can set `numberOfThreads = 1` in the server's copy. The server
also sends the far terrain over the network; `playerBandwidthLimit` caps it. The level of detail database
is stored with the world (server) and per server (client); its size was not measured.

If 96 chunks is too heavy, try 64.

### Sand to the horizon

No add-on of ours is needed in principle. Distant Horizons 3.3.0 and later has a built-in surface
generator: it samples the noise density and the biome source, and takes the usual surface block of each
biome, so the Arrakis biomes should come out as sand (read from the jar's bytecode, **not seen in game**).
Spires, arches and other placed features only appear once the real chunks have been loaded.

If the result is wrong, an add-on could register an `IDhApiWorldGenerator`
(`DhApi.worldGenOverrides.registerWorldGeneratorOverride`, on `DhApiLevelLoadEvent`) that reads the height
from the `dune:arrakis` noise router and writes sand columns with `DhApiTerrainDataPoint`. It is not
written. Rough estimate: one to two days plus in-game testing; the main risk is visible seams.

### Storms

Far terrain would let players see through a Coriolis storm.
`kubejs/client_scripts/dune_distant_storm.js` turns Distant Horizons rendering off while it thunders on
`dune:arrakis` and then restores the player's setting. **Not tested.**

### Known limits

- Shaders: Complementary Reimagined r5.10.1 and MakeUp 9.6b both contain Distant Horizons programs, but
  [DH #1316](https://gitlab.com/distant-horizons-team/distant-horizons/-/issues/1316) reports flat, untextured
  far terrain with Iris 1.10 and earlier when shaders are on.
- Sable: distant airships can be hidden behind the far terrain
  ([sable #376](https://github.com/ryanhcode/sable/issues/376)); see also
  [sable #441](https://github.com/ryanhcode/sable/issues/441), a crash that was not reproduced consistently.

## Measuring before and after

Same world, same seed, same place, five minutes of warm-up, one change at a time.

1. Server: `/spark health`, `/spark tps`, then `/spark profiler start --timeout 300`. Note median and 95th
   percentile tick time, with the colony loaded and a sandworm active.
2. Client: frames per second on F3 at three fixed spots (open desert, colony, aboard a ship), shaders off
   then on.
3. Machine: in Task Manager, note committed memory, free memory and dedicated video memory.
4. Disk: size of the world folder and of the client's Distant Horizons data, before and after ten minutes of
   flight.
5. Lithium: repeat 1 with and without the jar.

## To test

- [ ] Server and client start with the three new mods.
- [ ] A ship with propeller bearings assembles, flies and disassembles (Lithium).
- [ ] Sandworms, colonists and NPCs behave as before (Lithium).
- [ ] Dynamic FPS: alt-tab and back.
- [ ] Distant Horizons: sand appears far away, settings above are still in the file after the first start.
- [ ] A distant airship stays visible enough with Distant Horizons on.
- [ ] A storm hides the far terrain and it comes back afterwards.
- [ ] Shaders with Distant Horizons.
