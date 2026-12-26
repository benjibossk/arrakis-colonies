// The beasts of Salusa: the rules alone (dune_hunt_engine.js), then the seven hunts (dune_hunt.js) on the false server
// of tools/fake_game.js. The hunters here know only what the fresh signs tell; the beast walks each tick toward where it is led.
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path')
const { makeWorld, Entity, boot, player, seconds, kill, tagged, read, GROUND, DIM } = require('./fake_game')
const LANG = JSON.parse(fs.readFileSync(path.join(__dirname, '../server/kubejs/assets/dune/lang/en_us.json'), 'utf8'))
const plain = x => JSON.parse(JSON.stringify(x))

// ---------- the rules ----------
const E = vm.createContext({})
vm.runInContext(read('dune_ops_engine.js') + '\n' + read('dune_hunt_engine.js') +
  '\n;this.g = { HNT, HNT_BEASTS, HNT_ACTS, HNT_WINDS, hntDraw, hntDeduce, hntMore, hntRandom, hntSignKey, hntGaps, hntTrail, hntPay, hntMinutes, hntCount, hntHealth, hntBeat, hntSmelt, hntTurn, opsRow }', E)
const R = E.g, IDS = Object.keys(R.HNT_BEASTS)
assert.deepStrictEqual(IDS, ['tiger', 'wolves', 'scorpion', 'bull', 'hound', 'lion', 'trout'])
assert.strictEqual(new Set(IDS.map(id => R.HNT_BEASTS[id].act)).size, 7, 'each beast asks for another act')
const SEEDS = 2000
IDS.forEach(id => {
  const seen = {}, orders = new Set(), lies = {}
  for (let seed = 1; seed <= SEEDS; seed++) {
    const d = R.hntDraw(id, seed * 7919), n = Object.keys(d.nature).length
    assert.deepStrictEqual(plain(R.hntDeduce(id, d.signs)), plain(d.nature), id + ': the fresh signs tell all')
    assert.strictEqual(d.signs.length, 2 * n + 1)
    Object.keys(d.nature).forEach(h => {
      const mine = d.signs.filter(x => x.habit == h)
      assert(mine.filter(x => x.fresh).every(x => x.value == d.nature[h]), 'two fresh signs never disagree')
      assert(mine.some(x => !x.fresh && x.value != d.nature[h]), 'and the old one always does')
    })
    d.signs.forEach(x => {
      assert(LANG['dune.' + R.hntSignKey(id, x)], R.hntSignKey(id, x))
      assert(LANG['dune.hnt.a.' + (x.fresh ? 'fresh' : 'old') + '.' + x.age])
    })
    // who believes the first sign met, whatever its age, is often wrong
    if (Object.keys(d.nature).some(h => d.signs.find(x => x.habit == h).value != d.nature[h])) lies.n = (lies.n || 0) + 1
    seen[JSON.stringify(d.nature)] = (seen[JSON.stringify(d.nature)] || 0) + 1
    orders.add(d.signs.map(x => x.habit + x.fresh).join())
    const more = R.hntMore(id, d.nature, R.hntRandom(seed))
    assert(more.fresh && more.value == d.nature[more.habit])
    // the ground
    const gaps = id == 'tiger' ? R.hntGaps(seed) : [], trail = R.hntTrail(seed, d.signs.length, gaps)
    assert.strictEqual(new Set(gaps.map(g => g.width + g.height)).size, gaps.length)
    trail.forEach((a, i) => {
      assert(Math.hypot(a[0], a[1]) <= R.HNT.ground, 'a sign out of the ground')
      gaps.forEach(g => g.stones.forEach(b => assert(Math.hypot(a[0] - b[0], a[1] - b[1]) > 2, 'a sign on a stone')))
      if (i) assert(Math.hypot(a[0] - trail[i - 1][0], a[1] - trail[i - 1][1]) < 45, 'the next sign is a short walk away')
    })
    assert.strictEqual(new Set(trail.map(String)).size, trail.length, 'two signs at one place')
  }
  const all = Object.values(R.HNT_BEASTS[id].habits).reduce((n, v) => n * v.length, 1)
  assert.strictEqual(Object.keys(seen).length, all, id + ': every nature is met')
  assert(Math.max(...Object.values(seen)) < SEEDS / all * 1.4, id + ': one answer comes too often')
  assert(orders.size > 20, 'the signs come in another order each time')
  assert(lies.n > SEEDS * 0.6, 'the age of the signs matters: ' + lies.n)
  assert(R.hntPay(id, 0) > R.hntPay(id, 1) && R.hntPay(id, 1) > R.hntPay(id, 2) && R.hntPay(id, 2) > 0)
  assert(R.hntHealth(id, R.opsRow(8), 1.25) > R.hntHealth(id, R.opsRow(1), 0.75) && R.hntCount(id, R.opsRow(8), 1.25) <= 8)
})
for (let k = 0; k < 8; k++) for (let i = 1; i < 50; i++) { const d = Math.abs(R.hntTurn(k, R.hntRandom(i)) - k); assert(Math.min(d, 8 - d) >= 2, 'the wind really turns') }
assert.strictEqual(R.hntBeat([5]), null)
assert.deepStrictEqual(plain(R.hntBeat([0, 8, 16])), { beat: 3, pace: 'quick' })
assert.deepStrictEqual(plain(R.hntBeat([0, 20])), { beat: 2, pace: 'slow' })
// the wind blows east: who stands east of the bait is not smelt, who stands west is
assert(!R.hntSmelt(2, { x: 10, z: 0 }, [0, 0]) && R.hntSmelt(2, { x: -10, z: 0 }, [0, 0]))

// ---------- the game ----------
Object.assign(Entity.prototype, {
  getNavigation() { return { moveTo: (x, y, z, speed) => { assert([x, y, z, speed].every(isFinite)); this.nav = [x, z, speed] }, stop: () => { this.nav = null } } },
  setNoAi() { this.nav = null }, getLookControl: () => ({ setLookAt() {} }), getLastHurtByMob() { return this.hurtBy || null }
})
;['goalSelector', 'targetSelector'].forEach(k => Object.defineProperty(Entity.prototype, k, { get() { return { removeAllGoals: () => { this.tame = true } } } }))
const FILES = ['dune_ops_engine.js', 'dune_hunt_engine.js', 'dune_hunt.js']
const NAMES = ['HNT', 'HNT_BEASTS', 'hntMem', 'hntDeduce', 'hntChargeEnd', 'hntWind', 'hntBlind', 'hntGo', 'hntSet', 'hntDrop', 'hntShow', 'hntRead', 'hntOps', 'hntTimes', 'hntCounter', 'hntPay']
const OPS = (() => {
  const code = read('dune_ops.js').replace(/\r/g, '')
  const line = n => { const m = new RegExp('^const ' + n + ' = .*$', 'm').exec(code); assert(m, n); return m[0] }
  const fn = n => { const m = new RegExp('^function ' + n + '\\([\\s\\S]*?\\n}\\n', 'm').exec(code); assert(m, n); return m[0] }
  return ['opsCmd', 'opsLoaded', 'opsHigh', 'OPS_SHARE', 'opsTime', 'opsFar', 'OPS_HANDS'].map(line).concat(['opsSoldiers', 'opsRoom', 'opsWhere', 'opsHandsOff'].map(fn),
    "const OPS_ARRAKIS = 'dune:arrakis', OPS_GIEDI = 'dune:giedi_prime'",
    "const opsBlockId = (s, dim, x, y, z) => y < 64 ? 'minecraft:stone' : String(s.getLevel(dim).getBlock(x, y, z).id)").join('\n')
})()
const extra = w => ({
  Date: { now: () => w.tick * 50 }, console: { warn: t => w.bad.push(String(t)), error: t => w.errors.push(String(t)), info() {}, log() {} },
  FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, ImmChunkPos: function (l, at) { this.at = at },
  ImmClaims: { api: () => ({ isManagerLoaded: () => true, getManager: () => ({ getChunk: c => w.claim(c.at.x, c.at.z) ? {} : null }) }) },
  ImmColonies: { getInstance: () => ({ getColonies: () => w.towns.map(t => ({ getCenter: () => ({ getX: () => t[0], getZ: () => t[1] }) })) }) },
  Text: { of: k => { const t = { component: true, key: k, args: [], color: () => t, append: x => { t.args.push(x); return t } }; return t } },
  planTeam: p => p.team, routesPay: (p, n) => { p.paid = (p.paid || 0) + n; p.pays = (p.pays || 0) + 1 }
})
function up(game) {
  const { w } = game
  game.api = boot(w, FILES, NAMES, extra(w))
  vm.runInContext(OPS, game.api.ctx)
  game.g = game.api.g
  game.s = game.api.s
  const run = game.api.s.runCommandSilent
  game.s.runCommandSilent = t => { const m = /damage (\S+) (\d+)/.exec(t); if (m) game.hits.push(m[1]); return run(t) }
  game.P.forEach(p => { p.server = game.s })
  // before the scripts: beasts and hunters move a little each tick
  game.api.on['ServerEvents.tick'].unshift([() => {
    w.entities.forEach(en => { if (en.nav) step(en, en.nav, 0.2 * en.nav[2]) })
    if (game.bot) game.bot(game)
  }])
}
function step(it, to, speed) {
  const dx = to[0] - it.x, dz = to[1] - it.z, far = Math.hypot(dx, dz)
  if (far > 0.05) { it.x += dx / far * Math.min(speed, far); it.z += dz / far * Math.min(speed, far) }
}
function start(seed, names) {
  const w = makeWorld(seed)
  Object.assign(w, { errors: [], claim: () => false, towns: [] })
  const game = { w, hits: [], P: names.map((n, i) => hunter(w, n, i * 2, 0)) }
  game.P.forEach(p => { p.team = game.P.map(q => q.uuid) })
  up(game)
  return game
}
const BAG = () => ({ 'minecraft:mutton': 5, 'minecraft:chicken': 5, 'minecraft:porkchop': 5, 'minecraft:white_wool': 8, 'minecraft:torch': 8, 'minecraft:chain': 8, 'minecraft:iron_bars': 8, 'minecraft:lead': 4, 'minecraft:bone': 8, 'minecraft:leather': 8, 'minecraft:coal': 8, 'minecraft:cauldron': 2, 'minecraft:sugar': 20, 'minecraft:cactus': 20, 'minecraft:dried_kelp': 20 })
function hunter(w, name, x, z) {
  const p = player(w, name, x, z)
  Object.assign(p, { crouch: false, items: BAG() })
  p.isCrouching = () => p.crouch
  p.isPlayer = () => true
  // all that is written to them, with the words inside the sentences
  const flat = x => x && x.key ? [x.key].concat(...(x.args || []).map(flat)) : []
  p.tell = x => { p.told.push(...flat(x)) }
  p.level.canSeeSky = () => true
  Object.defineProperty(p, 'block', { get: () => ({ pos: { x: p.x, y: p.y, z: p.z } }) })
  return p
}
const data = game => JSON.parse(game.w.data.dune_hunt || '{"runs":[],"trash":[],"done":{},"owed":{}}')
const runOf = game => data(game).runs[0]
function click(game, p, x, y, z) {
  let stopped = false
  game.api.fire('BlockEvents.rightClicked', { server: game.s, player: p, block: { x, y, z, level: { dimension: DIM } }, cancel: () => { stopped = true } })
  return stopped
}
function strike(game, p, x, y, z, action) {
  let stopped = false
  p.server = game.s
  game.api.fire('NativeEvents.onEvent', { getAction: () => action, getEntity: () => p, getPos: () => ({ getX: () => x, getY: () => y, getZ: () => z }), setCanceled: v => { stopped = v } })
  return stopped
}
const beasts = game => tagged(game.w, 'hnt')
const heart = list => [list.reduce((n, e) => n + e.x, 0) / list.length, list.reduce((n, e) => n + e.z, 0) / list.length]
const away = (p, x, z) => Math.hypot(p.x - x, p.z - z)
const told = (p, key) => p.told.indexOf('hnt.' + key) >= 0
const WALK = 0.22, RUN = 0.28, CREEP = 0.065

// ---------- hunters who read ----------
// follow the prints, touch each sign; then the plan of the beast. wrong: what they do badly on purpose
function hunt(game, wrong) {
  wrong = wrong || {}
  const t = {}
  game.bot = () => {
    const run = runOf(game), { P, g, s, w } = game
    if (!run || run.caught) { P.forEach(p => { p.crouch = false }); return }
    if (!run.ready) { P.forEach(p => step(p, [run.x, run.z], RUN)); return }
    if (run.rage) { P.forEach(p => { p.crouch = run.id == 'bull' }); t.set = t.done = null; return }
    const next = run.signs.findIndex(x => !x.by)
    if (next >= 0 && !run.act) {
      const at = run.signs[next]
      P.forEach((p, i) => { if (away(p, at.x + 0.5, at.z + 0.5) > 2 + i) step(p, [at.x + 0.5, at.z + 0.5], RUN) })
      if (at.y !== undefined && away(P[0], at.x + 0.5, at.z + 0.5) < 3) assert(click(game, P[0], at.x, at.y, at.z), 'a sign answers the hand')
      return
    }
    // only the fresh signs, as the game tells them
    const know = g.hntDeduce(run.id, run.signs.filter(x => x.by)), n = run.misses + ' ' + run.log.length
    if (t.round !== n) { t.round = n; t.set = null; t.done = null; t.knock = 0; t.from = 0 }
    PLANS[run.id](game, run, know, t, wrong)
  }
}
const wind = (game, run) => game.g.hntWind(run.wind)
const PLANS = {
  tiger(game, run, know, t, wrong) {
    const { P, g, s } = game, lead = P[0]
    let gap = run.gaps.find(x => x.width == know.width && x.height == know.height)
    if (wrong.gap) gap = run.gaps.find(x => x.width != know.width)
    const meat = wrong.meat ? ['goat', 'bird', 'pig'].find(m => m != know.meat) : know.meat, at = [gap.x + 0.5, gap.z + 0.5], v = wind(game, run)
    if (!t.set) {
      P.forEach(p => { p.crouch = false; step(p, at, RUN) })
      if (away(lead, at[0], at[1]) > 1) return
      g.hntSet(game.s, lead, meat)
      t.set = true
      assert(runOf(game).trap, 'the trap is set: ' + lead.told.slice(-2))
      return
    }
    const side = wrong.smelt ? -1 : 1
    let ready = true
    P.forEach((p, i) => { const to = [at[0] + side * v[0] * 14 - v[1] * i * 2, at[1] + side * v[1] * 14 + v[0] * i * 2]; if (away(p, to[0], to[1]) > 0.5) { ready = false; step(p, to, WALK) } })
    const eats = run.act && run.act.stage == 'eat'
    P.forEach(p => { p.crouch = ready && !(eats && !wrong.eaten) })
    if (wrong.seen && run.act && run.act.stage == 'come') P[P.length - 1].crouch = false
  },
  wolves(game, run, know, t, wrong) {
    const { P, g, s } = game, lead = P[0], v = wind(game, run), pen = [run.x + 0.5 + v[0] * 32, run.z + 0.5 + v[1] * 32], list = beasts(game)
    const fear = wrong.fear ? ['cloth', 'fire', 'noise'].find(m => m != know.fear) : know.fear
    if (!t.set) {
      P.forEach(p => step(p, pen, RUN))
      if (away(lead, pen[0], pen[1]) > 1) return
      g.hntSet(s, lead, fear)
      t.set = true
      assert(runOf(game).trap, 'the pen is set: ' + lead.told.slice(-2))
      return
    }
    if (!list.length) return
    const c = heart(list), trap = run.trap.at, from = Math.atan2(c[1] - trap[1], c[0] - trap[0]), r = know.nerve == 'shy' ? 17 : 9.5
    P.forEach((p, i) => {
      if (wrong.close) { step(p, c, RUN); return }
      const goal = (wrong.away ? Math.atan2(-v[1], -v[0]) + 1.1 : from) + (i - (P.length - 1) / 2) * 0.35, now = Math.atan2(p.z - c[1], p.x - c[0]), turn = Math.atan2(Math.sin(goal - now), Math.cos(goal - now))
      // wide around the pack first, then behind it
      const far = Math.abs(turn) > 0.3 ? 29 : r, a = now + Math.max(-0.3, Math.min(0.3, turn))
      step(p, [c[0] + Math.cos(a) * far, c[1] + Math.sin(a) * far], RUN)
    })
  },
  scorpion(game, run, know, t, wrong) {
    const { P, g, s, w } = game, lead = P[0], at = [run.x + 6.5, run.z + 0.5]
    if (!t.set) {
      P.forEach((p, i) => step(p, [at[0], at[1] + i * 3], RUN))
      if (P.some((p, i) => away(p, at[0], at[1] + i * 3) > 0.5)) return
      g.hntSet(s, lead, 'post')
      t.set = true
      assert(runOf(game).trap, 'the post is set: ' + lead.told.slice(-2))
      return
    }
    const post = Object.keys(run.spots).find(k => run.spots[k] == 'post').split(' ').map(Number)
    const stage = run.act && run.act.stage
    if (!stage || stage == 'wait') {
      if (run.rest > 0) return
      const beat = know.beat + (wrong.beat ? 1 : 0), gap = know.pace == 'quick' ? 8 : 20
      if (t.knock < beat && w.tick >= t.from + gap) {
        // one blow in two with the left button: the press is a blow, the release is not
        if (t.knock % 2) { assert(strike(game, lead, post[0], post[1], post[2], 'START')); assert(!strike(game, lead, post[0], post[1], post[2], 'ABORT')) }
        else assert(click(game, lead, post[0], post[1], post[2]))
        t.knock++; t.from = w.tick
      }
      return
    }
    if (wrong.felt && run.act.t > 4) step(P[P.length - 1], [at[0] + 40, at[1]], WALK)
    if (wrong.early && run.act.t > 3 && !t.done) { t.done = true; click(game, lead, post[0], post[1], post[2]) }
    if (stage == 'under' && !wrong.gone && !t.done) { t.done = true; click(game, lead, post[0], post[1], post[2]) }
  },
  bull(game, run, know, t, wrong) {
    const { P, g, s } = game, lead = P[0], b = [run.x + 0.5, run.z + 0.5], v = [run.x + 8.5, run.z + 0.5], stage = run.act && run.act.stage
    const end = g.hntChargeEnd(b, v, wrong.rope ? { run: know.run == 12 ? 20 : 12, hook: know.hook } : know).end
    P.forEach((p, i) => { p.crouch = true; if (i) step(p, [b[0] - 14, b[1] - 14 - i * 2], WALK) })
    if (!t.set) {
      step(lead, end, WALK)
      if (away(lead, end[0], end[1]) > 0.5) return
      g.hntSet(s, lead, 'rope')
      t.set = true
      assert(runOf(game).trap, 'the rope is set: ' + lead.told.slice(-2))
      return
    }
    if (stage == 'run') { if (!wrong.gored) step(lead, [v[0], v[1] + (know.hook == 'left' ? 6 : -6)], RUN); return }
    if (away(lead, v[0], v[1]) > 0.3) { step(lead, v, WALK); return }
    const list = beasts(game)
    if (list.length && away(list[0], b[0], b[1]) < 1) lead.crouch = false
  },
  // the cage upwind of the heart, so that one road serves both noses: past the cage, straight on
  hound(game, run, know, t, wrong) {
    const { P, g, s } = game, lead = P[0], v = wind(game, run), way = wrong.cold ? 1 : -1, on = d => [run.x + 0.5 + way * v[0] * d, run.z + 0.5 + way * v[1] * d], cage = on(30)
    const rag = wrong.rag ? ['bone', 'hide', 'coal'].find(m => m != know.rag) : know.rag
    P.forEach((p, i) => { if (i) step(p, [run.x + v[1] * 30, run.z - v[0] * 30 + i * 2], RUN) })
    if (!t.set) {
      if (away(lead, cage[0], cage[1]) > 1 || P.some((p, i) => i && away(p, run.x, run.z) < 24)) { step(lead, cage, RUN); return }
      g.hntSet(s, lead, rag)
      t.set = true
      assert(runOf(game).trap, 'the cage is set: ' + lead.told.slice(-2))
      return
    }
    const stage = run.act && run.act.stage
    if (!stage || stage == 'wait') { if (run.rest <= 0) step(lead, on(8), WALK); return }
    if (wrong.caught_you) return
    step(lead, wrong.cold ? [lead.x + way * v[0] * 3, lead.z + way * v[1] * 3].map((n, k) => away(lead, run.x, run.z) > 55 ? [lead.x, lead.z][k] : n) : on(42), WALK)
  },
  lion(game, run, know, t, wrong) {
    const { P, g, s } = game, lead = P[0], bowl = run.trap ? run.trap.at : [run.x + 6.5, run.z + 0.5], stage = run.act && run.act.stage, list = beasts(game)
    if (!t.set) {
      P.forEach(p => { p.crouch = false })
      step(lead, bowl, RUN)
      if (away(lead, bowl[0], bowl[1]) > 0.3) return
      g.hntSet(s, lead, 'bowl')
      t.set = true
      assert(runOf(game).trap, 'the bowl is set: ' + lead.told.slice(-2))
      return
    }
    if (!stage || stage == 'wait') {
      t.abreast = false
      let ready = true
      P.forEach((p, i) => { const to = [bowl[0] + 13 + i, bowl[1] + i * 3]; if (away(p, to[0], to[1]) > 0.5) { ready = false; step(p, to, WALK) } })
      P.forEach(p => { p.crouch = ready })
      return
    }
    if (wrong.seen && stage == 'drink') { lead.crouch = false; return }
    if (wrong.drunk) return
    if (stage != 'drink') { t.look = 0; if (wrong.moved && stage == 'look') step(lead, [lead.x + 9, lead.z], CREEP); return }
    if (wrong.loud) { step(lead, [lead.x, lead.z + 9], WALK); return }
    // counts the seconds itself, and stops one early
    t.look = (t.look || 0) + 1
    if (!list.length || t.look > (know.calm - 1) * 20) return
    const b = list[0], n = Math.hypot(bowl[0] - b.x, bowl[1] - b.z), d = [(bowl[0] - b.x) / n, (bowl[1] - b.z) / n], left = (know.eye == 'left') != !!wrong.eye ? 1 : -1
    // first abreast of it on the blind side, out of its good eye, then in
    const side = [d[1] * left, -d[0] * left], off = (lead.x - b.x) * side[0] + (lead.z - b.z) * side[1], to = !(t.abreast = t.abreast || off > 1) ? [b.x + d[0] * 9 + side[0] * 7, b.z + d[1] * 9 + side[1] * 7] : [b.x + side[0] * 1.5, b.z + side[1] * 1.5]
    step(lead, to, CREEP)
  },
  // lowers a hand by one trout, away from the two others, and walks it to the pot
  trout(game, run, know, t, wrong) {
    const { P, g, s } = game, lead = P[0], pot = run.trap ? run.trap.at : [run.x + 0.5, run.z + 0.5], list = beasts(game)
    P.forEach((p, i) => { if (i) { p.crouch = false; step(p, [pot[0] + 25, pot[1] + 25 + i], RUN) } })
    if (!t.set) {
      lead.crouch = false
      step(lead, pot, RUN)
      if (away(lead, pot[0], pot[1]) > 0.3) return
      g.hntSet(s, lead, wrong.drop ? ['sweet', 'green', 'salt'].find(m => m != know.drop) : know.drop)
      t.set = true
      assert(runOf(game).trap, 'the pot is set: ' + lead.told.slice(-2))
      return
    }
    if (!list.length || wrong.dried) return
    if (wrong.joined) {
      const one = list[0], other = list[1], mark = [one.x + (other.x - one.x) * 0.1, one.z + (other.z - one.z) * 0.1]
      lead.crouch = away(lead, one.x, one.z) < know.reach
      step(lead, lead.crouch ? [other.x, other.z] : mark, lead.crouch ? CREEP : WALK)
      return
    }
    const one = list.slice().sort((a, b) => away(a, lead.x, lead.z) - away(b, lead.x, lead.z))[0]
    if (t.one != one.uuid && away(lead, one.x, one.z) > 2) { lead.crouch = false; step(lead, [one.x, one.z], WALK); return }
    t.one = one.uuid
    lead.crouch = true
    if (away(lead, one.x, one.z) < know.reach - 1.5) step(lead, pot, CREEP)
  }
}
const quiet = game => { assert.deepStrictEqual(game.w.bad.filter(x => x != 'soldier without a side'), []); assert.deepStrictEqual(game.w.errors, []) }
// until the hunt is over, or stop says so
function play(game, wrong, max, stop) {
  hunt(game, wrong)
  let n = 0
  seconds(game.w, game.api, max || 900, () => { n++; return !!runOf(game) && !(stop && stop(runOf(game))) })
  return n
}
// everybody walks away: the ground is as it was
function gone(game, kept) {
  game.bot = null
  assert.strictEqual(beasts(game).length, 0, 'no beast is left behind')
  game.P.forEach(p => { p.x += 100 })
  seconds(game.w, game.api, 30)
  // what was out of sight goes when somebody comes by
  for (let i = 0; i < 12; i++) {
    const left = Object.keys(game.w.blocks).find(k => !(kept || {})[k])
    if (!left) break
    const at = left.split(',').map(Number)
    game.P[0].x = at[0] + 20
    game.P[0].z = at[2]
    seconds(game.w, game.api, 5)
    game.P[0].x = at[0] - 20
    seconds(game.w, game.api, 5)
  }
  assert.deepStrictEqual(Object.keys(game.w.blocks).filter(k => !(kept || {})[k]), [], 'every block of the hunt is taken back')
  assert.strictEqual(data(game).trash.length, 0)
}

const tale = {}
IDS.forEach(id => {
  for (let seed = 1; seed <= 12; seed++) for (const names of [['Ada'], ['Ada', 'Bel', 'Cyr']]) {
    const game = start(seed * 101, names), pay = R.hntPay(id, 0)
    game.w.diff = ['standard', 'story', 'harsh'][seed % 3]
    game.g.hntGo(game.s, game.P[0], id, true)
    assert(runOf(game), 'the hunt begins')
    assert.strictEqual(runOf(game).m.length, names.length, 'the team comes along')
    const n = play(game)
    const st = data(game)
    assert(!st.runs.length, `${id} ${seed}: never ended ` + JSON.stringify(runOf(game) && runOf(game).act))
    assert(st.history[0].won, `${id} ${seed} ${names.length}: lost ` + JSON.stringify(st.history[0].log))
    assert.strictEqual(st.history[0].log.length, 1, `${id} ${seed} ${names.length}: who reads the signs does not spoil a trap ` + JSON.stringify(st.history[0].log))
    game.P.forEach(p => { assert.strictEqual(p.paid, pay, 'the full pay'); assert.strictEqual(p.pays, 1); assert(told(p, 'caught') && told(p, 'done')) })
    tale[id] = Math.max(tale[id] || 0, n)
    gone(game)
    quiet(game)
  }
})

// each way to spoil a trap, its reason told, the hunt goes on; the third time it is lost and nobody is paid
const SPOIL = { tiger: ['gap', 'meat', 'seen', 'smelt', 'eaten'], wolves: ['fear', 'close', 'away'], scorpion: ['beat', 'early', 'felt', 'gone'], bull: ['gored', 'rope'],
  hound: ['rag', 'caught_you', 'cold'], lion: ['seen', 'moved', 'loud', 'eye', 'drunk'], trout: ['joined', 'drop', 'dried'] }
IDS.forEach(id => SPOIL[id].forEach(why => {
  let game = null
  // only a nose in the wind can lose the scent
  for (let seed = 77; !game; seed++) { game = start(seed, ['Ada', 'Bel']); game.g.hntGo(game.s, game.P[0], id, true); if (why == 'cold' && runOf(game).nature.nose != 'wind') game = null }
  play(game, { [why]: true }, 900, run => run.misses > 0)
  let run = runOf(game)
  assert(run && run.misses == 1, `${id} ${why}: nothing was spoiled`)
  assert.strictEqual(run.log[1].why, why)
  assert(told(game.P[0], 'miss.' + why) && told(game.P[1], 'miss.' + why) && told(game.P[0], 'again'))
  const own = R.hntDraw(id, run.seed)
  assert.strictEqual(run.signs.length, own.signs.length + 1, 'one more fresh sign')
  assert.notStrictEqual(run.wind, own.wind)
  if (why == 'gored') assert(game.hits.indexOf('id-Ada') >= 0, 'the horns hurt')
  // they learn: caught at the second try, for less
  const other = start(77, ['Ada', 'Bel'])
  Object.assign(other.w.data, plain(game.w.data))
  other.P.forEach((p, i) => { p.x = game.P[i].x; p.z = game.P[i].z })
  other.w.blocks = Object.assign({}, game.w.blocks)
  other.w.tick = game.w.tick
  play(other)
  assert(data(other).history[0].won, `${id} ${why}: not caught after a failure ` + JSON.stringify(data(other).history[0].log))
  assert.strictEqual(other.P[0].paid, R.hntPay(id, 1), `${id} ${why}`)
  gone(other)
  // they do not
  play(game, { [why]: true }, 2500)
  assert(!runOf(game) && !data(game).history[0].won, `${id} ${why}: three failures end the hunt`)
  assert(told(game.P[0], 'lost'))
  assert(!game.P[0].paid)
  gone(game)
  quiet(game)
}))

const begin = (id, seed, names) => { const game = start(seed || 5, names || ['Ada']); game.g.hntGo(game.s, game.P[0], id, true); return game }
const out = game => play(game, {}, 900, run => run.act && run.act.stage != 'wait' && beasts(game).length > 0)

// a stop of the server in the middle of each act: the beast of before is swept, the trap stays, nothing counts, then it is caught
IDS.forEach(id => {
  const game = begin(id, 31)
  out(game)
  const trap = plain(runOf(game).trap), saved = game.w.entities
  game.w.entities = []
  game.w.later = []
  up(game)
  saved.forEach(en => game.api.join(en))
  assert.strictEqual(beasts(game).length, 0, 'a beast does not come back with its ground')
  game.P[0].crouch = true
  seconds(game.w, game.api, 2)
  assert.deepStrictEqual(plain(runOf(game).trap), trap)
  assert.strictEqual(runOf(game).misses, 0)
  play(game)
  assert.strictEqual(game.P[0].paid, R.hntPay(id, 0), id + ' after a stop')
  gone(game)
  quiet(game)
})

// a hunter who dies, leaves the world or the game in the middle: no failure, and the hunt waits
;[p => { p.alive = false }, (p, w) => { p.level.dimension = { toString: () => 'dune:caladan' } }, (p, w) => { w.players = [] }, p => { p.x += 400 }].forEach((cut, i) => {
  const game = begin(IDS[i], 8), { w } = game, p = game.P[0], was = { alive: true, dim: p.level.dimension, x: p.x }
  out(game)
  was.x = p.x
  game.bot = null
  cut(p, w)
  seconds(w, game.api, 40)
  assert.strictEqual(beasts(game).length, 0, 'the beast does not wait alone')
  assert.strictEqual(runOf(game).misses, 0)
  Object.assign(p, { alive: true, x: was.x })
  p.level.dimension = was.dim
  if (!w.players.length) w.players.push(p)
  play(game)
  assert.strictEqual(p.paid, R.hntPay(IDS[i], 0), 'back, and the beast is caught')
  gone(game)
  quiet(game)
})
// nobody for a week: the hunt is given up and the ground cleaned
{
  const game = begin('wolves', 4), { w } = game
  out(game)
  game.bot = null
  w.players = []
  seconds(w, game.api, 5)
  w.tick += 8 * 86400 * 20 - (8 * 86400 * 20) % 20
  seconds(w, game.api, 3)
  assert(!runOf(game))
  w.players = game.P
  assert.strictEqual(beasts(game).length, 0)
  gone(game)
  quiet(game)
}
// the net is closed and the server stops: paid once
{
  const game = begin('bull', 12), p = game.P[0]
  play(game, {}, 900, run => run.caught > 0)
  const saved = game.w.entities
  game.w.entities = []
  up(game)
  saved.forEach(en => game.api.join(en))
  seconds(game.w, game.api, 10)
  assert.strictEqual(p.pays, 1)
  up(game)
  seconds(game.w, game.api, 45)
  assert.strictEqual(p.pays, 1)
  // the same beast again: hunted, never paid twice
  game.g.hntRead(game.s, p, 'bull')
  assert(told(p, 'no_pay'))
  game.P.forEach(q => { q.items = BAG() })
  game.g.hntGo(game.s, p, 'bull', true)
  play(game)
  assert(data(game).history.length == 2 && data(game).history[0].won)
  assert.strictEqual(p.pays, 1)
  assert(told(p, 'done_none'))
  gone(game)
  quiet(game)
}
// who was away when the beast was taken is paid on coming back
{
  const game = begin('scorpion', 9, ['Ada', 'Bel']), [a, b] = game.P
  play(game, {}, 900, run => run.caught > 0)
  game.w.players = [a]
  seconds(game.w, game.api, 10)
  assert(a.pays == 1 && !b.pays)
  game.w.players = [a, b]
  seconds(game.w, game.api, 45)
  assert.strictEqual(b.pays, 1)
  quiet(game)
}
// the beast struck: it turns; killed: the hunt is lost, unpaid
{
  const game = begin('tiger', 6), p = game.P[0]
  out(game)
  beasts(game)[0].hurtBy = p
  play(game, {}, 5, run => run.misses > 0)
  assert.strictEqual(runOf(game).log[1].why, 'hurt')
  assert(beasts(game).every(en => en.tame), 'it has no will but ours')
  kill(game.w, game.api, beasts(game)[0])
  seconds(game.w, game.api, 2)
  assert(!runOf(game) && told(p, 'dead') && !p.paid)
  gone(game)
  quiet(game)
}
// a soldier who stands by struck it: nobody's fault
{
  const game = begin('tiger', 6)
  out(game)
  beasts(game)[0].hurtBy = { isPlayer: () => false }
  play(game, {}, 5, run => run.misses > 0)
  assert(!runOf(game) || !runOf(game).log.some(l => l.why == 'hurt'), 'the blow of a soldier counts against the hunter')
}
// what players built stays: chests where the signs and the stones should go, then all around the trap
{
  const game = begin('tiger', 14), { w, g } = game, run = runOf(game), kept = {}
  for (let x = -70; x <= 70; x += 2) for (let z = -70; z <= 70; z += 2) { const k = (run.x + x) + ',' + GROUND + ',' + (run.z + z); w.blocks[k] = { id: 'minecraft:chest' }; kept[k] = 1 }
  play(game)
  assert(data(game).history[0].won)
  gone(game, kept)
  assert(Object.keys(kept).every(k => w.blocks[k] && w.blocks[k].id == 'minecraft:chest'), 'a chest was touched')
  quiet(game)
}
// grass everywhere: signs, stones and traps take its place, and it is back when the hunt is over
IDS.forEach(id => {
  const game = begin(id, 14), { w } = game, run = runOf(game), kept = {}
  for (let x = -70; x <= 70; x++) for (let z = -70; z <= 70; z++) { const k = (run.x + x) + ',' + GROUND + ',' + (run.z + z); w.blocks[k] = { id: 'minecraft:short_grass' }; kept[k] = 1 }
  play(game)
  assert(data(game).history[0].won, id + ': grass is no reason to lose')
  assert(!told(game.P[0], 'no.ground'), id + ': a trap goes on grass')
  gone(game, kept)
  assert(Object.keys(kept).every(k => w.blocks[k] && w.blocks[k].id == 'minecraft:short_grass'), id + ': the grass is not back')
  quiet(game)
})
// blocks of the hunt: not to be broken; one that a player replaced is theirs
{
  const game = begin('tiger', 15), { w } = game, p = game.P[0]
  play(game, {}, 60, run => run.marks.length > 6)
  const run = runOf(game), m = run.marks[0]
  let stopped = false
  const at = { x: m[1], y: m[2], z: m[3], level: { dimension: DIM } }
  game.api.fire('BlockEvents.broken', { server: game.s, player: p, block: at, cancel: () => { stopped = true } })
  assert(stopped && told(p, 'no.touch'))
  const k = [m[1], m[2], m[3]].join()
  w.blocks[k] = { id: 'minecraft:gold_block' }
  game.api.fire('BlockEvents.placed', { server: game.s, player: p, block: at, cancel() {} })
  game.bot = null
  game.g.hntDrop(game.s, p, false)
  assert(runOf(game) && told(p, 'drop_sure'))
  game.g.hntDrop(game.s, p, true)
  assert(!runOf(game) && !p.paid)
  gone(game, { [k]: 1 })
  assert.strictEqual(w.blocks[k].id, 'minecraft:gold_block')
  assert.strictEqual(click(game, p, 1, GROUND, 1), false, 'the blocks of others are not ours')
  quiet(game)
}
// one hunt breaks, the other goes on
{
  const game = start(21, ['Ada', 'Bel'])
  game.P.forEach(p => { p.team = [p.uuid] })
  game.P[1].x += 900
  game.g.hntGo(game.s, game.P[0], 'tiger', true)
  game.g.hntGo(game.s, game.P[1], 'scorpion', true)
  const st = data(game)
  assert.strictEqual(st.runs.length, 2)
  st.runs[0].signs = null
  st.runs[0].ready = true
  game.w.data.dune_hunt = JSON.stringify(st)
  const own = Object.assign({}, game, { P: [game.P[1]] })
  own.w = Object.create(game.w, { data: { get: () => ({ dune_hunt: JSON.stringify({ runs: data(game).runs.filter(r => r.id == 'scorpion') }) }) } })
  hunt(own)
  game.bot = () => own.bot()
  game.P[0].x = st.runs[0].x
  game.P[0].z = st.runs[0].z
  seconds(game.w, game.api, 600, () => data(game).runs.length > 1)
  assert.strictEqual(game.P[1].paid, R.hntPay('scorpion', 0))
  assert.strictEqual(game.w.errors.length, 1, 'said once, not each second')
  game.w.errors.length = 0
  quiet(game)
}
// where a hunt may be held, what the trap costs and where it goes
{
  const game = start(3, ['Ada']), { g, s, w } = game, p = game.P[0]
  g.hntGo(s, p, 'tiger', false)
  assert(!runOf(game) && told(p, 'no.world'))
  w.claim = () => true
  g.hntGo(s, p, 'tiger', true)
  w.claim = () => false
  w.towns = [[0, 0]]
  g.hntGo(s, p, 'tiger', true)
  assert(!runOf(game) && told(p, 'no.place'))
  w.towns = []
  g.hntSet(s, p, 'goat')
  assert(told(p, 'no.hunt'))
  const walks = w.walks, commands = w.commands
  seconds(w, game.api, 60)
  assert(w.walks - walks <= 4 && w.commands == commands, 'no hunt (one look in each of the four worlds at the start), no work ' + [w.walks - walks, w.commands - commands])
  g.hntGo(s, p, 'wolves', true)
  g.hntSet(s, p, 'cloth')
  assert(told(p, 'no.far'))
  play(game, {}, 60, run => run.ready)
  game.bot = null
  let run = runOf(game)
  p.x = run.x; p.z = run.z
  g.hntSet(s, p, 'cloth')
  assert(told(p, 'no.pen'))
  p.x = run.x + 30
  p.items = { 'minecraft:white_wool': 3 }
  g.hntSet(s, p, 'cloth')
  assert(!runOf(game).trap && p.items['minecraft:white_wool'] == 3, 'nothing is taken for nothing')
  p.items = { 'minecraft:white_wool': 4 }
  g.hntSet(s, p, 'cloth')
  assert.strictEqual(p.items['minecraft:white_wool'], 0)
  g.hntSet(s, p, 'cloth')
  assert(runOf(game).trap, 'moved for free')
  // no sign and no text gives the answer away before the signs are read
  g.hntShow(s, p)
  assert.deepStrictEqual(p.told.filter(k => /^hnt\.s\./.test(k)), [])
  g.hntOps(s, p, 'signs')
  assert(p.told.some(k => /^hnt\.s\.wolves/.test(k)))
  g.hntOps(s, p, 'answer')
  g.hntOps(s, p, 'skip')
  seconds(w, game.api, 10)
  assert.strictEqual(p.pays, 1)
  assert(g.hntTimes(s, p))
  g.hntShow(s, p)
  g.hntCounter(s, p)
  IDS.forEach(id => g.hntRead(s, p, id))
  g.hntGo(s, p, 'bull', true)
  g.hntShow(s, p)
  g.hntOps(s, p, 'reset')
  assert(!runOf(game) && !Object.keys(data(game).done).length)
  gone(game)
  quiet(game)
}
console.log('test_hunt: 7 beasts, ' + SEEDS + ' draws each, every failure, stops and absences: ok (longest hunt of the false game, seconds: ' + JSON.stringify(tale) + ')')
