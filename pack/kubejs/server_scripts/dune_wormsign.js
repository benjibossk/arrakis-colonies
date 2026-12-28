// priority: 10
// Worm sign: a worm that has heard somebody is seen coming from afar, and only then strikes.
// The wake is drawn by the dune_worms mod (WormWakes.java): on the server it is only a point that moves, so no chunk is
// loaded for it. At about 120 blocks from its prey it becomes a real worm, which swims the rest of the way in sight.
// The worm goes to the last noise it heard: silence, distance and rock all save whoever uses them in time.
// Thumpers do not go through here: the mod calls their worm itself, within a minute, for those who want to ride it.

// Everything there is to tune. s: seconds between the alert and the strike. far: blocks the wake covers in sight.
// near: how far from the last noise the worm still finds its prey.
const WORMSIGN = {
  walk: { s: 40, far: 360, near: 40 },        // on foot, drum sand, shield, spice blow
  drive: { s: 60, far: 500, near: 40 },       // a ground vehicle on the move
  takeoff: { s: 45, far: 400, near: 40 },
  engine: { s: 60, far: 500, near: 40 },      // engines left running close to the sand
  land: { s: 90, far: 700, near: 40 },        // time to walk back aboard and take off
  drill: { s: 120, far: 900, near: 96 },
  harvester: { s: 270, far: 1900, near: 64 }  // time to fetch a carryall and hook the machine (dune_harvest.js)
}
const WORM_STRIKE = 8       // seconds a real worm needs from where the wake ends to the bite, within s
const WORM_SAFE = 10        // seconds out of its reach before it gives up
const WORM_LATE = 60        // seconds a wake runs after somebody who keeps ahead of it
const WORM_REST = 1200      // ticks: one worm per player and per minute
const WORM_LAST = 15        // seconds before the strike: last warning

let duneWakes = null
try {
  duneWakes = Java.loadClass('fr.dune.worms.wake.WormWakes')
  duneWakes.giveUpAll()     // those of the scripts before a reload
} catch (err) { console.warn('[dune] dune_worms jar older than the pack: worms strike without a wake') }

let wormPending = {}        // player uuid -> true while a worm is on its way or has just struck
let wormRuns = {}           // player uuid -> the wake that comes for them
let wormUp = {}             // player uuid -> 1: the worm that came up for them was called by their steps, not by a machine

// Starts a wake towards a place, for that many seconds (at most those of the kind). Returns its number, or null
function wakeStart(level, kind, x, y, z, seconds, angle) {
  if (duneWakes == null) return null
  const w = WORMSIGN[kind], ticks = Math.max(20, Math.round((seconds - WORM_STRIKE) * 20))
  return duneWakes.start(level, x, y, z, ticks, w.far * Math.min(1, seconds / w.s), angle == null ? NaN : angle)
}

// Where a wake is, seen by a player: direction and distance, for the messages
function wakeSeen(id, p) {
  const dx = duneWakes.x(id) - p.x, dz = duneWakes.z(id) - p.z
  return { way: direction(dx, dz), d: String(Math.round(Math.sqrt(dx * dx + dz * dz) / 10) * 10) }
}

function wakeDrop(id) { if (id != null) duneWakes.giveUp(id) }

// A worm has heard this player. reach(p): may it still take them? By default, whoever is over the sand.
// loud: a machine or a command calls it, not the steps of the player: the thumpers of a battle (dune_lands_calm.js) change nothing.
// story: a mission calls it, so the shield lure (dune_lure.js) cannot take it away
function callWorm(player, kind, reach, loud, story) {
  const k = String(player.uuid), level = player.level
  if (!wormWorld(player) || wormPending[k] || awaitingOath(player) || wormSpares(player) || immInBase(player)) return
  if (kind == 'walk' && !loud && typeof landsCalm == 'function' && landsCalm(player)) return
  const w = WORMSIGN[kind]
  wormPending[k] = true
  let run = { kind: kind, dim: String(level.dimension), reach: reach || null, x: player.x, z: player.z, end: player.server.tickCount + w.s * 20, safe: 0, told: 0, loud: loud === true }
  run.id = wakeStart(level, kind, player.x, player.y, player.z, w.s, null)
  if (story && run.id != null) try { duneWakes.story(run.id) } catch (err) {}
  wormRuns[k] = run
  if (run.id == null) { if (!reach) player.tell(TR('surv.worm_near').color('red')); return }
  let seen = wakeSeen(run.id, player)
  player.tell(TR('wake.seen', seen.way, seen.d, String(w.s)).color('red'))
  soundAt(level, player.x, player.y, player.z, 'minecraft:entity.warden.dig', 'hostile', 0.6, 0.5)
}

// The hunted player made noise again: the worm aims there
function wormHear(p) {
  const run = wormRuns[String(p.uuid)]
  if (run == null) return
  run.x = p.x
  run.z = p.z
  if (run.id != null) duneWakes.aim(run.id, p.x, p.y, p.z)
}

// The end of a wake without a strike. key: what the player is told, or null
function wormLost(server, k, p, key) {
  wakeDrop(wormRuns[k].id)
  delete wormRuns[k]
  delete wormPending[k]
  if (p != null && key != null) p.tell(TR(key).color('green'))
}

// With an older jar: the worm comes up at once, near its prey, as it used to
function wormSummon(p, machine) {
  const a = Math.random() * Math.PI * 2, x = Math.floor(p.x + Math.cos(a) * 48), z = Math.floor(p.z + Math.sin(a) * 48)
  p.server.runCommandSilent(`execute in ${p.level.dimension} run summon ${WORM} ${x} ${Math.floor(machine ? wormSand(p.level, p.x, p.z) : p.y) - 4} ${z}`)
  return true
}

function wormRest(server, k) { server.scheduleInTicks(WORM_REST, () => { delete wormPending[k]; delete wormUp[k] }) }

function wormRun(server, k, run, t) {
  let p = server.players.find(q => String(q.uuid) == k)
  if (!p || !p.isAlive() || p.isCreative() || p.isSpectator() || String(p.level.dimension) != run.dim) { wormLost(server, k, null, null); return }
  const lost = run.reach ? 'noise.lost' : 'surv.worm_lost'
  const open = (run.reach ? run.reach(p) : overSand(p)) && !immInBase(p)
  run.safe = open ? 0 : run.safe + 1
  if (run.safe >= WORM_SAFE * 2) { wormLost(server, k, p, lost); return }
  const left = (run.end - t) / 20       // seconds before the strike, as announced
  if (run.id != null && !duneWakes.running(run.id) || left < -WORM_LATE) { wormLost(server, k, p, 'wake.gone'); return }
  if (run.id == null ? left <= 0 : duneWakes.arrived(run.id)) {
    if (!open) { wormLost(server, k, p, lost); return }
    if (pranaStill(p)) { wormLost(server, k, p, 'prana.worm_blind'); return }
    let dx = p.x - run.x, dz = p.z - run.z, near = WORMSIGN[run.kind].near
    if (dx * dx + dz * dz > near * near) { wormLost(server, k, p, 'wake.gone'); return }
    if (!(run.id == null ? wormSummon(p, run.reach != null) : duneWakes.surface(run.id, p))) { wormLost(server, k, p, 'wake.gone'); return }
    if (run.kind == 'walk' && !run.reach && !run.loud) wormUp[k] = 1
    else delete wormUp[k]
    delete wormRuns[k]
    wormRest(server, k)
    return
  }
  if (run.id == null) return
  // two reminders above the hotbar, no more: halfway, and when it is about to dive
  if (run.told == 0 && left <= WORMSIGN[run.kind].s / 2) {
    run.told = 1
    let seen = wakeSeen(run.id, p)
    p.setStatusMessage(TR('wake.track', seen.way, seen.d).color('gold'))
  } else if (run.told == 1 && left <= WORM_LAST) {
    run.told = 2
    p.setStatusMessage(TR('surv.worm_near').color('red'))
  }
}

let wormError = ''
ServerEvents.tick(e => {
  const t = e.server.tickCount
  if (t % 10 != 3) return
  Object.keys(wormRuns).forEach(k => {
    try { wormRun(e.server, k, wormRuns[k], t) } catch (err) {
      if (String(err) !== wormError) console.error('[dune] worm sign: ' + err)
      wormError = String(err)
      delete wormRuns[k]
      delete wormPending[k]
    }
  })
})

// The worm sign of the mod (sprint, regular jumps, driving) calls its worm the same way
if (duneWakes != null) duneWakes.setCaller(p => {
  if (!wormWorld(p)) return false
  const rides = p.vehicle != null || noiseAboard(p)      // seated, or standing on a craft built by players
  callWorm(p, rides ? 'drive' : 'walk', rides ? noiseReach : null)
  return true
})

// /dune_wormsign <kind>: for operators, a worm hears you now, in survival, on the sand. stop: every worm on its way gives up
ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event
  let root = Commands.literal('dune_wormsign').requires(s => s.hasPermission(2))
  Object.keys(WORMSIGN).filter(kind => kind != 'harvester').forEach(kind => {
    root = root.then(Commands.literal(kind).executes(c => {
      let p = c.source.player
      if (p == null) return 0
      delete wormPending[String(p.uuid)]
      if (wormRuns[String(p.uuid)]) wormLost(p.server, String(p.uuid), null, null)
      callWorm(p, kind, kind == 'walk' ? null : noiseReach, true)
      if (wormRuns[String(p.uuid)]) return 1
      c.source.sendFailure(Component.literal('No worm here: not on Arrakis, in a base, or spared'))
      return 0
    }))
  })
  event.register(root.then(Commands.literal('stop').executes(c => {
    Object.keys(wormRuns).forEach(k => wormLost(c.source.server, k, null, null))
    c.source.sendSuccess(Component.literal('No worm on its way'), false)
    return 1
  })))
})
