// Soldiers who follow a player and stay blocked (server/kubejs/server_scripts/dune_follow.js), and the way home of the
// wounded (dune_ops.js), played with a small stand-in for the game.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const DIR = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts'), read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const DIM = 'dune:arrakis', FLOOR = 70

class Tags {
  constructor(l) { this.l = new Set(l) }
  contains(t) { return this.l.has(t) }
  isEmpty() { return this.l.size == 0 }
}
let next = 0
function world() {
  const w = { tick: 0, players: [], entities: [], rays: 0, said: [], walks: 0, erg: false }
  w.level = {
    dimension: { toString: () => DIM }, isLoaded: () => true, getHeight: () => FLOOR,
    getUncachedNoiseBiome: () => ({ getRegisteredName: () => w.erg ? 'dune:erg' : 'dune:rock' }),
    getEntities: () => { w.walks++; return w.entities.slice() },
    getBlock: (x, y, z) => ({ blockState: { blocksMotion: () => y < FLOOR || !!(w.wall && w.wall(x, y, z)), isAir: () => y >= FLOOR && !(w.wall && w.wall(x, y, z)) } })
  }
  return w
}
function man(w, x, z, tags, y) {
  const en = { uuid: 'e' + (++next), x, y: y || FLOOR, z, t: new Tags(tags || []), order: 'follow', target: null, moved: 0, alive: true,
    getTags() { return this.t }, isAlive() { return this.alive }, frontOrderName() { return this.order }, getTarget() { return this.target },
    frontOrder(o, a, b, c, who) { this.order = o; this.leader = who }, teleportTo(a, b, c) { this.x = a; this.y = b; this.z = c; this.moved++ }, discard() { w.entities = w.entities.filter(e => e != en) } }
  w.entities.push(en)
  return en
}
// looks toward +x
function leader(w, x, z) {
  const p = { uuid: 'u' + (++next), username: 'p' + next, x, y: FLOOR, z, level: w.level, look: [1, 0, 0], ground: true, riding: false, told: [], sees: true,
    getLookAngle() { return { x: () => this.look[0], y: () => this.look[1], z: () => this.look[2] } }, onGround() { return this.ground }, isPassenger() { return this.riding },
    isAlive: () => true, hasLineOfSight() { w.rays++; return this.sees }, tell(t) { this.told.push(t.key) } }
  w.players.push(p)
  return p
}
function boot(w) {
  const none = new Proxy({}, { get: () => () => {} }), text = k => ({ key: k, color() { return this }, append() { return this } })
  const s = { get tickCount() { return w.tick }, getLevel: () => w.level, persistentData: { getString: () => '', putString() {}, getInt: () => 0 }, tell: t => w.said.push(t.key), players: w.players,
    runCommandSilent: c => {
      const m = /summon dune_creatures:(\S+) (\S+) (\S+) (\S+) \{Tags:\[([^\]]*)\].*DuneOrder:"(\w+)",DunePost:\[I;(-?\d+),(-?\d+),(-?\d+)\]/.exec(c)
      if (!m) return
      const en = man(w, +m[2], +m[4], m[5].split(',').map(t => t.replace(/"/g, '')))
      Object.assign(en, { order: m[6], post: { x: +m[7], z: +m[9] } })
    } }
  const hurts = []
  const ctx = vm.createContext({ Math, console, joueurs: () => w.players.slice(), TR: text, TO: text, TJ: k => k, ServerEvents: none, BlockEvents: none, EntityEvents: { beforeHurt: fn => hurts.push(fn), death() {}, spawned() {} }, PlayerEvents: none, ItemEvents: none,
    CampHeightmap: {}, FrontPos: function () {}, frontMem: { follow: {} }, frontLevel: () => w.level, FRONT_DIM: DIM, frontOnline: (sv, id) => w.players.filter(p => p.uuid == id)[0] })
  const safe = /function dvSafe\([\s\S]*?\n}\n/.exec(read('dune_voyages.js'))[0]
  vm.runInContext(safe + read('dune_follow.js') + '\n;this.a = { followHelp, followFront, followMem, followAhead }', ctx, { filename: 'dune_follow.js' })
  vm.runInContext(read('dune_ops_engine.js') + '\n' + read('dune_ops.js') + '\n;this.o = { opsStart, opsRoute, opsEscort, opsNow, opsMem }', ctx, { filename: 'dune_ops.js' })
  // true: the blow lands
  const hit = (entity, actual) => { let lands = true; hurts.forEach(fn => fn({ entity, source: { actual }, cancel() { lands = false } })); return lands }
  return { s, a: ctx.a, o: ctx.o, mem: ctx.frontMem, hit }
}
const pass = (w, n, fn) => { for (let i = 0; i < n; i++) { w.tick += 20; fn(i) } }

// blocked behind the leader: brought back after six seconds, on the ground, behind him
{
  const w = world(), g = boot(w), p = leader(w, 0, 0), en = man(w, -25, 0)
  pass(w, 6, () => g.a.followHelp(g.s, p, [en], []))
  assert.strictEqual(en.moved, 0, 'not before six seconds')
  pass(w, 2, () => g.a.followHelp(g.s, p, [en], []))
  assert.strictEqual(en.moved, 1)
  assert(en.x < -2 && en.x > -7 && Math.abs(en.z) < 4 && en.y == FLOOR, 'behind the leader: ' + [en.x, en.y, en.z])
  assert(en.order == 'follow' && en.leader == p.uuid)
}
// each reason to leave him alone
const quiet = (name, change) => {
  const w = world(), g = boot(w), p = leader(w, 0, 0), en = man(w, -25, 0), foes = []
  const each = change({ w, p, en, foes }) || (() => {})
  pass(w, 30, i => { each(i); g.a.followHelp(g.s, p, [en], foes) })
  assert.strictEqual(en.moved, 0, name)
}
quiet('he walks', c => i => { c.en.z = i * 2 % 20 })
quiet('close enough', c => { c.en.x = -10 })
quiet('left far behind', c => { c.en.x = -120 })
quiet('he fights', c => { c.en.target = {} })
quiet('an enemy near him', c => { c.foes.push(man(c.w, -30, 5)) })
quiet('an enemy near the leader', c => { c.foes.push(man(c.w, 10, 0)) })
quiet('the leader sees him', c => { c.p.look = [-1, 0, 0] })
quiet('another player sees him', c => { leader(c.w, -45, 0) })
quiet('another player sees the arrival', c => { const q = leader(c.w, -14, 0); q.sees = false })
quiet('the leader flies', c => { c.p.ground = false })
quiet('the leader rides', c => { c.p.riding = true })
quiet('no room behind the leader', c => { c.w.wall = () => true })
// a wall hides him: in front of the leader, but not in sight
{
  const w = world(), g = boot(w), p = leader(w, 0, 0), en = man(w, 25, 0)
  p.sees = false
  pass(w, 9, () => g.a.followHelp(g.s, p, [en], []))
  assert.strictEqual(en.moved, 1)
}
// beyond 32 blocks the soldier has dropped the order: he gets it back when he is near again, or is brought
{
  const w = world(), g = boot(w), p = leader(w, 0, 0), near = man(w, -28, 0), far = man(w, -60, 0)
  near.order = far.order = 'hold'
  g.a.followHelp(g.s, p, [near, far], [])
  assert.deepStrictEqual([near.order, far.order], ['follow', 'hold'])
  pass(w, 12, () => g.a.followHelp(g.s, p, [near, far], []))
  assert(far.moved == 1 && far.order == 'follow')
}
// 120 soldiers all blocked: one a second at most, few lines of sight, and nobody waits for ever behind one in sight
{
  const w = world(), g = boot(w), p = leader(w, 0, 0), men = []
  for (let i = 0; i < 120; i++) men.push(man(w, i % 4 == 0 ? 30 : -30, i % 30 - 15))
  let most = 0, start = process.hrtime.bigint()
  pass(w, 220, () => {
    const before = men.reduce((n, m) => n + m.moved, 0), rays = w.rays
    g.a.followHelp(g.s, p, men, [])
    most = Math.max(most, w.rays - rays)
    assert(men.reduce((n, m) => n + m.moved, 0) - before <= 1)
  })
  const ms = Number(process.hrtime.bigint() - start) / 1e6 / 220
  assert(most <= 4, most + ' lines of sight')
  assert.strictEqual(men.filter((m, i) => i % 4 && !m.moved).length, 0, 'those out of sight all come')
  assert.strictEqual(men.filter((m, i) => i % 4 == 0 && m.moved).length, 0, 'those in sight stay')
  console.log(`  120 followers: ${ms.toFixed(3)} ms a call in node (not the game)`)
}
// the front: only the squads told to follow, and the world is not walked when there are none
{
  const w = world(), g = boot(w), p = leader(w, 0, 0)
  const one = man(w, -25, 0, ['dune_front_ours', 'dfq1']), two = man(w, -25, 3, ['dune_front_ours', 'dfq2'])
  const f = { id: 7, squads: [{ id: 1, men: [1] }, { id: 2, men: [1] }] }
  pass(w, 3, () => g.a.followFront(g.s, f))
  assert.strictEqual(w.walks, 0)
  g.mem.follow['7:1'] = p.uuid
  pass(w, 9, () => g.a.followFront(g.s, f))
  assert(one.moved == 1 && two.moved == 0)
}
// the wounded: they follow, one ambush for each stretch, coming at them, and arrive at the halt
{
  const w = world(), g = boot(w), p = leader(w, 300, 0), post = { dim: DIM, x: 0, z: 0 }, cave = { dim: DIM, x: 300, z: 0 }
  const run = g.o.opsStart('wounded', 'force', 1, 'standard', 1)
  run.step = 4
  run.places = Object.assign({ post, cave }, g.o.opsRoute(post, cave, 1))
  const hurt = [0, 1, 2, 3].map(i => man(w, 300 + i, 0, ['dop', 'dop_hurt'])), goal = run.places.halt_a
  hurt.forEach(en => { en.order = 'hold' })
  const ambush = () => w.entities.filter(e => e.t.contains('dop_ambush'))
  g.o.opsEscort(g.s, run, [p])
  assert(hurt.every(en => en.order == 'follow') && !ambush().length)
  let arrived = 0
  for (let k = 0; k <= 20; k++) {
    w.tick += 20
    p.x = 300 + (goal.x - 300) * k / 20
    p.z = goal.z * k / 20
    hurt.forEach((en, i) => { en.x = p.x + 2 + i; en.z = p.z })
    arrived = g.o.opsEscort(g.s, run, [p])
  }
  assert.strictEqual(arrived, 4)
  assert.strictEqual(ambush().length, 3, 'one ambush')
  assert(ambush().every(e => e.order == 'attack' && Math.hypot(e.post.x - (300 + goal.x) / 2, e.post.z - goal.z / 2) < 20), 'it comes at the column')
}
// those led by a mission: a patrol of the world cannot hurt them, everything else can
{
  const w = world(), g = boot(w), of = (type, tags, player) => ({ type, isPlayer: () => !!player, getTags: () => new Tags(tags) })
  const led = of('dune_creatures:fremen_warrior', ['dop', 'dops1', 'dopr1', 'dop_hurt']), stray = of('dune_creatures:sardaukar', [])
  assert(!g.hit(led, stray), 'a passing patrol killed the escorted')
  assert(g.hit(led, of('dune_creatures:sardaukar', ['dop', 'dop_ambush', 'dop_foe'])), 'the ambush no longer bites')
  assert(g.hit(led, of('dune_creatures:sardaukar', ['dune_front_theirs'])), 'the front')
  assert(g.hit(led, of('minecraft:player', [], true)), 'a player')
  assert(g.hit(led, of('dune_worms:sandworm', [])), 'the worm')
  assert(g.hit(led, null), 'a fall')
  assert(g.hit(of('dune_creatures:fremen_warrior', ['dop', 'dop_friend']), stray), 'only those who are led')
  assert(g.hit(of('minecraft:player', [], true), stray), 'the players')
}
console.log('follow rules: ok')
