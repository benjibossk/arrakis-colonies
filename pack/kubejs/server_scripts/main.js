// i18n helpers shared by all server scripts (function declarations are visible across files).
// Texts live in kubejs/assets/dune/lang/<locale>.json under the "dune." prefix and are
// resolved on each player's client, so everyone reads their own language.

// Translatable chat component: TR('welcome.header') or TR('camp.signalled', 120, TR('dir.3'))
function TR(key) {
  const a = []
  // an undefined argument cannot be sent: the player who reads it is disconnected
  for (let i = 1; i < arguments.length; i++) if (arguments[i] !== undefined) a.push(typeof arguments[i] === 'number' ? String(arguments[i]) : arguments[i])
  return Text.translate('dune.' + key, a)
}
// Plain-object form of a translation, usable inside JSON text for commands.
function TO(key) {
  const o = { translate: 'dune.' + key }
  if (arguments.length > 1) o.with = Array.prototype.slice.call(arguments, 1).map(a => typeof a === 'number' ? String(a) : a)
  return o
}
// JSON string for /title, /tellraw, CustomName: TJ('imperium.sardaukar_title', 'red', arg1, ...)
function TJ(key, color) {
  const o = TO.apply(null, [key].concat(Array.prototype.slice.call(arguments, 2)))
  if (color) o.color = color
  return JSON.stringify(o)
}

// Plays a sound at a position. Level.playSound() is ambiguous for Rhino (it throws), so this uses the command.
function soundAt(level, x, y, z, sound, source, volume, pitch) {
  level.server.runCommandSilent(`execute in ${level.dimension} positioned ${x} ${y} ${z} run playsound ${sound} ${source} @a[distance=..${16 * Math.max(1, volume)}] ~ ~ ~ ${volume} ${pitch}`)
}

// server.getPlayer(name) only takes a UUID in KubeJS: a name throws, and silently inside a scheduled task
function playerNamed(server, name) {
  let found = null
  server.players.forEach(p => { if (String(p.username) === String(name)) found = p })
  return found
}

// World events pick one player: the one who has waited longest for that kind of event, so that nobody is left out.
// weight (optional): how fast each player's turn comes back, 1 by default.
function fairPick(list, what, weight) {
  let best = null, most = 0
  list.forEach(p => {
    let waited = (p.server.overworld().time - p.persistentData.getLong('fair_' + what) + Math.random()) * (weight ? weight(p) : 1)
    if (best == null || waited > most) { best = p; most = waited }
  })
  if (best) best.persistentData.putLong('fair_' + what, best.server.overworld().time)
  return best
}

// Splits players into groups: same world, each one within dist blocks of another of the group
function playerGroups(list, dist) {
  const groups = []
  list.forEach(p => {
    const near = groups.filter(g => g.some(q => String(q.level.dimension) == String(p.level.dimension) && Math.hypot(q.x - p.x, q.z - p.z) < dist))
    if (near.length == 0) { groups.push([p]); return }
    near[0].push(p)
    near.slice(1).forEach(g => { g.forEach(q => near[0].push(q)); groups.splice(groups.indexOf(g), 1) })
  })
  return groups
}

// Runs a command silently and returns its result (0 when it fails). runCommandSilent itself returns nothing.
function resultat(s, cmd) {
  let n = 0
  const source = s.createCommandSourceStack().withSuppressedOutput().withCallback((ok, r) => { if (ok) n = r })
  s.getCommands().performPrefixedCommand(source, cmd)
  return n
}

// Common starting point on Arrakis: crash site, first spawn and spaceport are placed around it.
// Chosen once per world so that nobody lands on the polar cap or against the shield wall.
// Reads the biome noise only, no chunk is generated.
const ORIGIN_SAND = ['dune:erg', 'dune:deep_desert', 'dune:salt_flats']
function duneOriginFits(lvl, cx, cz) {
  var x, z
  if (String(lvl.getUncachedNoiseBiome(cx >> 2, 20, cz >> 2).getRegisteredName()) !== 'dune:erg') return false
  for (x = -240; x <= 320; x += 40) {
    for (z = -240; z <= 240; z += 40) {
      if (ORIGIN_SAND.indexOf(String(lvl.getUncachedNoiseBiome((cx + x) >> 2, 20, (cz + z) >> 2).getRegisteredName())) < 0) return false
    }
  }
  return true
}
// Places of Arrakis that must not fall on the arrival site, and the distance kept, in chunks.
// Reads where the generator would put them, no chunk is generated.
const ORIGIN_CLEAR = ['arrakis_sites', 'carryall_drop', 'crashed_ornithopter', 'fremen_village', 'harvester_harkonnen', 'harvester_smugglers',
  'harvester_wreck', 'thopter_landing', 'arrakeen', 'carthag', 'alia_temple', 'imperial_keep', 'veterans_district', 'terraformer', 'guild_house', 'sietch_tabr', 'oath_field', 'rbr_bridge',
  'imperial_hutment']
const ORIGIN_CLEAR_CHUNKS = 5
function duneOriginSets(state) {
  const sets = []
  state.possibleStructureSets().forEach(h => { if (ORIGIN_CLEAR.indexOf(String(h.getRegisteredName()).replace('dune:', '')) >= 0) sets.push(h) })
  return sets
}
function duneOriginClear(state, sets, x, z) {
  return !sets.some(h => state.hasStructureChunkInRange(h, x >> 4, z >> 4, ORIGIN_CLEAR_CHUNKS))
}
function duneOrigin(server) {
  const d = server.persistentData
  if (d.getBoolean('dune_origin_done')) return { x: d.getInt('dune_origin_x'), z: d.getInt('dune_origin_z') }
  const lvl = server.getLevel('dune:arrakis')
  if (!lvl) return { x: 0, z: 0 }
  let found = null
  var r, i, j
  // worlds started before this rule keep their crash site at 0,0
  if (d.getBoolean('dune_crash_done')) found = { x: 0, z: 0 }
  let sandOnly = null   // open sand, but with a place nearby
  const state = lvl.getChunkSource().getGeneratorState()
  const sets = found ? [] : duneOriginSets(state)
  for (r = 0; r <= 40 && !found; r++) {
    for (i = -r; i <= r && !found; i++) {
      for (j = -r; j <= r && !found; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue
        if (!duneOriginFits(lvl, i * 160, j * 160)) continue
        if (duneOriginClear(state, sets, i * 160, j * 160)) found = { x: i * 160, z: j * 160 }
        else if (!sandOnly) sandOnly = { x: i * 160, z: j * 160 }
      }
    }
  }
  if (!found) found = sandOnly
  if (!found) found = { x: 0, z: 0 }
  d.putBoolean('dune_origin_done', true)
  d.putInt('dune_origin_x', found.x)
  d.putInt('dune_origin_z', found.z)
  console.info(`[dune] arrival site on Arrakis: ${found.x} ${found.z}`)
  return found
}
