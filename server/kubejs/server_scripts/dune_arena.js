// The arena of Giedi Prime (#242), in the triangular arena of the worldgen (tools/place_giedi.py).
// Walk to the middle of the sand: a menu offers three waves, with or without a bet on oneself.
//   1. two pit slaves   2. three pit slaves   3. the drugged gladiator
// The bouts are duels (dune_duel.js): blades only, no shield, nobody else can strike the fighter, leaving the ring or
// dying loses the fight and the stake.
//   /dune_arena fight <0|20|50>    (the buttons of the menu)
//   /dune_arena here               operator: an arena generated before this change has no middle left, set it
// Pay: a purse of 40 solari (within the daily cap of fighting money, KILL_CAP), and a winning bet pays twice the stake.
// One bet per game day.
const ARENA_WAVES = ['pit1', 'pit2', 'drugged']
const ARENA = { purse: 40, stakes: [20, 50], rest: 100, reach: 8, stray: 16 }
let arenaRuns = {}   // uuid -> { wave, stake, x, y, z, dim, restUntil }
let arenaSeen = {}   // uuid -> true while the menu has been shown for this visit

const arenaNear = (s, p) => resultat(s, `execute at ${p.username} if entity @e[type=marker,tag=giedi_arene,distance=..${ARENA.reach}]`)

function arenaMenu(s, p) {
  p.tell(TR('arena.welcome').color('red'))
  p.tell(TR('arena.rules', ARENA.purse).color('gray'))
  dvTellraw(s, p, [dvButton('arena.fight', 'gold', '/dune_arena fight 0')].concat(
    ARENA.stakes.map(n => dvButton('arena.bet', 'red', '/dune_arena fight ' + n, n))))
}

function arenaWave(s, p) {
  const run = arenaRuns[String(p.uuid)]
  p.tell(TR('arena.wave_' + ARENA_WAVES[run.wave]).color('gold'))
  const ok = duelStart(s, p, ARENA_WAVES[run.wave], (sv, q) => arenaNext(sv, q), run)
  if (ok) return
  // the wave could not start (a shield on, no room): the stake goes back, unless a wave was already fought
  if (run.wave == 0 && run.stake > 0) {
    p.give(Item.of('dune:solari', run.stake))
    ledNote(p, 'back.arena', run.stake)
    p.persistentData.putInt('arena_bet_day', 0)
  }
  delete arenaRuns[String(p.uuid)]
}

function arenaNext(s, p) {
  const k = String(p.uuid), run = arenaRuns[k]
  if (!run) return
  run.wave++
  if (run.wave < ARENA_WAVES.length) {
    p.tell(TR('arena.next').color('gray'))
    run.restUntil = s.tickCount + ARENA.rest + 5
    s.scheduleInTicks(ARENA.rest, () => {
      const q = s.players.find(o => String(o.uuid) == k)
      if (!q || arenaRuns[k] !== run || duelOf(q)) return
      // the ring is wider than the reach of the marker, and people push: whoever stayed on the sand is put back in the middle
      let strays = String(q.level.dimension) != run.dim || Math.hypot(q.x - run.x, q.z - run.z) > ARENA.stray
      if (!q.isAlive() || strays) { delete arenaRuns[k]; q.tell(TR('arena.gone').color('red')); return }
      q.teleportTo(run.x, run.y, run.z)
      arenaWave(s, q)
    })
    return
  }
  delete arenaRuns[k]
  const purse = killAllowed(p, 'solari', ARENA.purse, KILL_CAP.solari), pay = purse + run.stake * 2
  if (pay > 0) { p.give(Item.of('dune:solari', pay)); ledNote(p, 'arena', pay) }
  p.tell(TR('arena.won', pay).color('gold'))
  s.players.forEach(o => { if (String(o.uuid) != k) o.tell(TR('arena.champion', String(p.username)).color('gray')) })
}

function arenaFight(s, p, stake) {
  if (duelOf(p)) return
  const marker = p.level.getEntities().find(en => en.getTags().contains('giedi_arene') &&
    Math.abs(en.x - p.x) < ARENA.reach && Math.abs(en.z - p.z) < ARENA.reach)
  if (!marker || !arenaNear(s, p)) { p.tell(TR('arena.far').color('red')); return }
  if (stake != 0 && !ARENA.stakes.includes(stake)) return
  const day = Math.floor(Number(s.overworld().time) / 24000) + 1
  if (stake > 0) {
    if (p.persistentData.getInt('arena_bet_day') == day) { p.tell(TR('arena.bet_done').color('red')); return }
    if (dvCount(p, DV_MONEY.solari) < stake) { p.tell(TR('arena.poor', stake).color('red')); return }
    if (BOUCLIER.isOn(p)) { p.tell(TR('duel.shield_off').color('red')); return }
    dvTake(p, DV_MONEY.solari, stake, 'arena')
    p.persistentData.putInt('arena_bet_day', day)
  }
  arenaRuns[String(p.uuid)] = { wave: 0, stake: stake, x: marker.x, y: marker.y, z: marker.z, dim: String(p.level.dimension), restUntil: 0 }
  arenaWave(s, p)
}

// Between two waves the guards of the arena keep their blades down, as they do during the bout (dune_duel.js)
EntityEvents.beforeHurt(e => {
  const v = e.entity
  if (!v.isPlayer() || !e.source.actual) return
  const run = arenaRuns[String(v.uuid)]
  if (run && v.server.tickCount < run.restUntil) e.cancel()
})

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 40 != 7) return
  s.players.forEach(p => {
    const k = String(p.uuid)
    if (p.isSpectator() || duelOf(p)) return
    if (arenaRuns[k] && s.tickCount < arenaRuns[k].restUntil) return   // between two waves
    if (!arenaNear(s, p)) { delete arenaSeen[k]; return }
    if (arenaSeen[k]) return
    arenaSeen[k] = true
    arenaMenu(s, p)
  })
})

ServerEvents.commandRegistry(e => {
  const C = e.commands, A = e.arguments
  const cmd = C.literal('dune_arena')
  cmd.then(C.literal('fight').then(C.argument('stake', A.INTEGER.create(e)).executes(c => {
    const p = c.source.player, s = c.source.server, n = A.INTEGER.getResult(c, 'stake')
    s.scheduleInTicks(1, () => arenaFight(s, p, n))
    return 1
  })))
  cmd.then(C.literal('here').requires(src => src.hasPermission(2)).executes(c => {
    const p = c.source.player, s = c.source.server
    s.scheduleInTicks(1, () => {
      s.runCommandSilent(`execute at ${p.username} run summon minecraft:marker ~ ~ ~ {Tags:["giedi_arene"]}`)
      p.tell(TR('arena.set').color('green'))
    })
    return 1
  }))
  e.register(cmd)
})
