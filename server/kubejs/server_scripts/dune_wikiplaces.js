// The places of tools/place_wikiplaces.py: the keep of Gammu, Onn square and its bridge, the Desert Watch station, a
// no-chamber and the tomb under its dome. Their templates carry markers tagged wpl_* (never dune_spawn:
// dune_camps.js would sweep them away); the people are woken when a player comes near.
// Missions that name these places are played there; in a world generated before, at a point drawn as before.

// points of the templates (x east, z south, as saved): SPOTS of tools/place_wikiplaces.py
const WPL_SPOTS = { square: [23, 20], bridge: [23, 57], keep: [22, 36], watch: [13, 19] }
// min and max: distance in blocks from the place the mission measures this one from
const WPL_AT = {
  e4_onn: { find: 'onn_square', spot: 'square', min: 100, max: 500, cart: true },   // loads are carried from the temple
  e4_bridge: { find: 'onn_square', spot: 'bridge', min: 0, max: 1200, cart: true },
  e5_keep: { find: 'gammu_keep', spot: 'keep', min: 0, max: 3000 },
  e6_edge: { find: 'desert_watch', spot: 'watch', min: 0, max: 1500, run: 'r6_watch' }
}
const WPL_JOBS = ['copyist', 'weigher', 'signaller', 'usher', 'drummer', 'ringer', 'cistern', 'skywatcher']
const WPL_SEEN = [['gammu', 'red'], ['onn', 'gold'], ['watch', 'aqua'], ['tomb', 'gray']]
const WPL_SPEAKER = job => 'summon dune_creatures:atreides_trooper ~ ~ ~ {Tags:["wpl_npc"],PersistenceRequired:1b,' +
  `CustomName:'{"translate":"dune.errant.${job}","insertion":"dune:errants/${job}"}'}`

// called by opsPlaces (dune_ops.js); false: the place is drawn as if this file did not exist
function wplPlace(s, places, name, from, run, dim) {
  let w = WPL_AT[name]
  if (!w || (w.run && run.id != w.run)) return false
  let at = opsFind(s, w.find, from.x, from.z, dim)
  if (!at) return false
  let start = stpStart(s, w.find, at)
  if (!start) return false
  stpMove(at, start, WPL_SPOTS[w.spot])
  let away = Math.hypot(at.x - from.x, at.z - from.z)
  if (away < w.min || away > w.max) return false
  // the cart of opsScene stands on the spot: beside it, it would be in the river
  if (w.cart) at.cart = [at.x - 1, at.z - 2]
  places[name] = at
  // the report of the station is run back to the orchards: they stay a road away from it
  if (name == 'e6_edge' && (away < 120 || away > 500)) places.e6_grove = opsAround(s, dim, at.x, at.z, 140, 220)
  return true
}

function wplWake(s, p) {
  const at = `execute at ${p.username} as @e[type=marker,distance=..48,tag=`
  if (!resultat(s, `${at}wpl,limit=1] if entity @s`)) return
  const once = (tag, cmd) => {
    s.runCommandSilent(`${at}${tag}] at @s run ${cmd}`)
    s.runCommandSilent(`${at}${tag}] at @s run kill @s`)
  }
  WPL_JOBS.forEach(job => once('wpl_' + job, WPL_SPEAKER(job)))
  once('wpl_guard', garde('atreides', '~ ~ ~', '', Math.random() < 0.5))

  const near = (tag, d) => resultat(s, `execute at ${p.username} if entity @e[type=marker,tag=${tag},distance=..${d}]`)
  WPL_SEEN.forEach(l => {
    if (p.persistentData['wplSeen_' + l[0]] || !near(`wpl_${l[0]}_seen`, 16)) return
    p.persistentData['wplSeen_' + l[0]] = 1
    p.tell(TR('wpl.seen.' + l[0]).color(l[1]))
  })
  // the clue to the hidden room: in the archive of Gammu, and under the dome
  if (!p.persistentData.wplClue && near('wpl_clue', 5)) {
    let here = dvKeyOfDim(p.level.dimension) == 'arrakis'
    let room = opsFind(s, 'no_chamber', here ? Math.floor(p.x) : 0, here ? Math.floor(p.z) : 0, OPS_ARRAKIS)
    if (room) {
      p.persistentData.wplClue = 1
      p.tell(TR('wpl.clue', String(room.x), String(room.z)).color('light_purple'))
    }
  }
  // what was left in the room: once for each player
  if (!p.persistentData.wplChamber && near('wpl_chamber', 4)) {
    p.persistentData.wplChamber = 1
    s.runCommandSilent(`give ${p.username} dunemm:spice 8`)
    s.runCommandSilent(`give ${p.username} dune:literjon 1`)
    p.tell(TR('wpl.chamber').color('light_purple'))
  }
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 40 != 13) return
  s.players.forEach(p => {
    if (['arrakis', 'giedi', 'wallach'].indexOf(dvKeyOfDim(p.level.dimension)) >= 0) wplWake(s, p)
  })
})
