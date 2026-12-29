// The guerrilla (dune_ambush_engine.js, dune_ambush.js): node tools/test_ambush.js
// First the rules alone, then the game side on the false server (fake_game.js) with the real front and command tree.
// The false server does not fight: it walks soldiers, and its /damage kills those the test chose.
// At the end, the same checks on scripts broken on purpose: each defect must be seen.
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path')
const { makeWorld, boot, player, seconds, kill, tagged, read, GROUND, DIM } = require('./fake_game.js')

// ---------- the rules ----------
function engine() {
  const E = vm.createContext({ Math, Object, JSON })
  vm.runInContext(read('dune_ambush_engine.js') + '\n;this.api = { AMB_SPAN, AMB_CARGO, AMB_KINDS, AMB_CHARGES, ambMemory, ambLoads, ambSize, ambAllies, ambSections, ambNew, ambTakeLoad, ambGiveBack, ' +
    'ambWay, ambRead, ambGuess, ambSite, ambExit, ambCharge, ambLookout, ambThumper, ambFuse, ambMarch, ambStun, ambStep, ambCartAt, ambPoint, ambAlong, ambCanOpen, ambOpen, ambArrived, ambResult, ambRecord }', E)
  return E.api
}
const O = { x: 0, z: 0 }
// a hunt with the road guessed right and a charge where the fuse cart will pass
function laid(R, seed, wrong) {
  const a = R.ambNew(R.ambMemory(), 'atreides', 'harkonnen', 1, seed, O, 0)
  R.ambRead(a, 0); R.ambRead(a, 1)
  assert.strictEqual(R.ambGuess(a, wrong ? (a.real + 1) % 3 : a.real), '')
  return a
}
const onRoad = (R, a, d) => { const r = a.routes[a.real], p = R.ambPoint(r, d); return { x: Math.floor(p.x) + 0, z: Math.floor(p.z) + 0 } }
function march(R, a, stop, limit) {
  R.ambMarch(a)
  const seen = []
  for (let i = 0; i < (limit || 400); i++) {
    const ev = R.ambStep(a)
    seen.push(...ev)
    if (ev.some(e => e.k == stop)) break
  }
  return seen
}

function rules() {
  const R = engine()
  assert.strictEqual([1, 2, 3, 5, 8, 40].map(R.ambSize).join(), '16,18,20,24,24,24')
  assert.strictEqual([1, 2].map(R.ambAllies).join(), '2,0')
  const s = R.ambSections(20, 'head')
  assert.strictEqual(s.head + s.carts + s.tail, 20)
  assert(s.head > s.tail + 4)

  // the stock of the enemy: three loads, one back every two days, never more than three
  const mem = R.ambMemory(), a0 = R.ambNew(mem, 'atreides', 'harkonnen', 1, 5, O, 10)
  for (let i = 0; i < 3; i++) assert(R.ambTakeLoad(mem, a0, 10))
  assert.strictEqual(R.ambNew(mem, 'atreides', 'harkonnen', 1, 6, O, 11), null)
  assert.strictEqual(R.ambLoads(mem, 'harkonnen', 12), 1)
  assert.strictEqual(R.ambLoads(mem, 'harkonnen', 400), 3)

  const cargos = {}
  for (let seed = 1; seed < 200; seed++) {
    const m = R.ambMemory()
    m.routes = [1]; m.parts = ['head', 'head']; m.done = 2
    const a = R.ambNew(m, 'atreides', 'harkonnen', 1, seed, O, 0)
    cargos[a.cargo] = 1
    assert(a.men.head > a.men.tail, 'the struck section is not reinforced')
    assert.notStrictEqual(a.cargoAt, 0, 'the cargo rides where it was robbed')
    assert.strictEqual(a.tracks.filter(t => t.route != a.real).length, 1, 'no false trail after two ambushes')
  }
  assert.strictEqual(Object.keys(cargos).sort().join(), [...R.AMB_KINDS].sort().join())
  let again = 0
  for (let seed = 1; seed < 400; seed++) {
    const m = R.ambMemory()
    m.routes = [1]
    if (R.ambNew(m, 'atreides', 'harkonnen', 1, seed, O, 0).real == 1) again++
  }
  assert(again < 60, 'the column takes the struck road too often: ' + again)

  // tracks, then terrain and charges
  const a = R.ambNew(R.ambMemory(), 'atreides', 'harkonnen', 1, 9, O, 0)
  assert.strictEqual(R.ambGuess(a, 0), 'unread')
  assert.strictEqual(R.ambRead(a, 0).load, '')
  assert.strictEqual(R.ambRead(a, 0), null)
  assert.strictEqual(R.ambRead(a, 1).load, a.cargo)
  assert.strictEqual(R.ambGuess(a, a.real), '')
  assert.strictEqual(R.ambGuess(a, a.real), 'late')
  const mid = onRoad(R, a, 70), r = a.routes[a.real]
  assert.strictEqual(R.ambSite(a, r.x + 500, r.z, true, 0), 'far')
  assert.strictEqual(R.ambExit(a, mid.x, mid.z, true), 'near')
  assert.strictEqual(R.ambCharge(a, r.x + 500, r.z), 'road')
  assert.strictEqual(R.ambCharge(a, mid.x, mid.z), '')
  assert.strictEqual(R.ambCharge(a, mid.x, mid.z), 'there')
  for (const d of [30, 100]) { const p = onRoad(R, a, d); assert.strictEqual(R.ambCharge(a, p.x, p.z), '') }
  const p4 = onRoad(R, a, 120)
  assert.strictEqual(R.ambCharge(a, p4.x, p4.z), 'full')

  // the blow: the fuse cart passes over a charge
  for (const fuse of ['head', 'carts', 'tail']) {
    const b = laid(R, 21), c = onRoad(R, b, 60)
    R.ambSite(b, c.x, c.z, true, 5)
    assert.strictEqual(R.ambCharge(b, c.x, c.z), '')
    R.ambFuse(b, fuse)
    const ev = march(R, b, 'blast')
    const blast = ev.filter(e => e.k == 'blast')[0]
    assert(blast && blast.cart == ['head', 'carts', 'tail'].indexOf(fuse), fuse + ' not blown')
    assert.strictEqual(b.phase, 'fight')
    assert.strictEqual(R.ambStun(b), 8)
  }
  // the wrong road: no stun, and no blast from a charge that is not on the real one
  const w = laid(R, 21, true), g = R.ambPoint(w.routes[w.guess], 30)
  assert.strictEqual(R.ambCharge(w, Math.floor(g.x), Math.floor(g.z)), '')
  assert(!march(R, w, 'lost').some(e => e.k == 'blast'))
  assert.strictEqual(R.ambStun(w), 0)

  // the carts: only a halted one, not under guard; only the loaded one gives
  const b = laid(R, 33), c = onRoad(R, b, 60)
  R.ambCharge(b, c.x, c.z); R.ambFuse(b, 'head')
  R.ambMarch(b)
  assert.strictEqual(R.ambCanOpen(b, 0, 0), 'moving')
  march(R, b, 'blast')
  assert.strictEqual(R.ambCanOpen(b, 0, 3), 'guarded')
  const empty = [0, 1, 2].filter(i => i != b.cargoAt)[0]
  assert.strictEqual(R.ambOpen(b, empty, 0, 'take', 'ann'), 'empty')
  assert.strictEqual(b.phase, 'fight')
  assert.strictEqual(R.ambOpen(b, b.cargoAt, 0, 'take', 'ann'), '')
  assert.strictEqual(b.phase, 'flee')
  b.exit = { x: 500, z: 0 }
  assert(!R.ambArrived(b, 480, 0))
  assert(R.ambArrived(b, 500, 3))
  assert(R.ambResult(b).items.length > 0)
  b.taken = 'burn'
  assert.strictEqual(R.ambResult(b).items.length, 0)
  assert(R.ambResult(b).supply > 0)

  // the head walks on when the tail is blown: a walking cart stays shut
  const h = laid(R, 33), hc = onRoad(R, h, 40)
  R.ambCharge(h, hc.x, hc.z); R.ambFuse(h, 'tail')
  march(R, h, 'blast')
  assert.strictEqual(h.phase, 'fight')
  assert.strictEqual(R.ambCanOpen(h, 0, 0), 'moving')

  // the column remembers only what struck it
  const m2 = R.ambMemory()
  R.ambRecord(m2, a)
  assert.strictEqual(m2.done, 0)
  R.ambRecord(m2, b)
  assert.strictEqual(JSON.stringify([m2.done, m2.routes, m2.parts]), JSON.stringify([1, [b.real], ['head']]))

  // left standing, the carts get away
  const l = laid(R, 4)
  assert(march(R, l, 'lost').some(e => e.k == 'escaped'))
}

// ---------- the game side ----------
const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_sixfronts_engine.js', 'dune_sixfronts.js', 'dune_convoy.js',
  'dune_lands.js', 'dune_lands_engine.js', 'dune_lands_fight.js', 'dune_lands_habbanya.js', 'dune_lands_retake.js', 'dune_lands_calm.js', 'dune_lands_seek.js', 'dune_outpost.js',
  'dune_campaign_general.js', 'dune_campaign_engine.js', 'dune_campaign.js', 'dune_wormsign.js', 'dune_noise.js', 'dune_ambush_engine.js', 'dune_ambush.js']
const NAMES = ['warGet', 'warPut', 'frontMem', 'cmpGet', 'cmpPut', 'ambGet', 'ambPut', 'ambMem', 'ambCartAt', 'ambPoint', 'frontLevel']
const NATURAL = id => id == 'minecraft:sand' || id == 'minecraft:air' || id == 'minecraft:sandstone'
const SPICE = 'dune:solari'

function game(seed, names) {
  const w = makeWorld(seed || 1), t = { w }
  w.soil = () => 'minecraft:sand'
  const extra = { deepNatural: NATURAL, deepRock: () => false, leadName: h => 'lead ' + h, sixBuilt: () => false, drdLoad: () => ({ run: null }), drdLive: d => d.run, drdStartCmd: () => {},
    // of dune_survival.js, dune_welcome.js, dune_landing.js and dune_immersion.js: what the worm asks about a player
    wormWorld: p => String(p.level.dimension) == DIM, awaitingOath: () => false, wormSpares: () => false, immInBase: () => false, noiseCrafts: () => {}, pranaStill: () => false, WORM: 'dune_worms:worm_chain', overSand: p => w.soil(p.x, p.z) == 'minecraft:sand', console: { log: () => {}, info: () => {}, warn: () => {}, error: e => { throw new Error(e) } },
    wormSand: (level, x, z) => w.soil(x, z) == 'minecraft:sand' ? GROUND : null,
    // the jars of the worm and of the ships are not there
    Java: { loadClass: n => { assert(!/WormWakes|ships\.Noise/.test(n), 'no jar'); return n.indexOf('BlockPos') >= 0 || n.indexOf('phys.Vec3') >= 0 ? function (x, y, z) { this.x = x; this.y = y; this.z = z } : n.indexOf('IColonyManager') >= 0 ? { getInstance: () => ({ getColonies: () => [] }) } : {} } } }
  t.api = boot(w, FILES, NAMES, extra)
  const join = (name, x, z) => { const p = player(w, name, x, z, 'atreides'); p.server = t.api.s; p.hasPermissions = () => false; return p }
  t.p = join(names ? names[0] : 'ann', 1000, 1000)
  t.q = names && names[1] ? join(names[1], 1003, 1000) : null
  // the server's list of players answers find, a level has its players too
  t.api.s.players.find = fn => w.players.find(fn)
  t.api.g.frontLevel(t.api.s).players = t.api.s.players
  t.g = () => t.api.g
  t.a = () => t.api.g.ambGet(t.api.s)
  t.mem = () => t.api.g.ambMem(t.api.s)
  t.handler = name => { const own = t.api.on[name]; return own[own.length - 1][own[own.length - 1].length - 1] }
  t.tree = root_ => {
    const node = name => ({ name, kids: [], then(n) { this.kids.push(n); return this }, executes(fn) { this.run = fn; return this }, requires(fn) { this.need = fn; return this } })
    let root = null
    const own = t.api.on['ServerEvents.commandRegistry']
    for (const h of own) {
      let got = null
      // other files' trees need argument types: not ours
      try { h[0]({ commands: { literal: node }, register: n => { got = n } }) } catch (e) { continue }
      if (got && got.name == root_) root = got
    }
    assert(root, 'no command ' + root_)
    return root
  }
  t.cmd = (p, line, op) => {
    const words = line.split(' ')
    let n = t.tree(words.shift().substring(1))
    const source = { player: p, server: t.api.s, hasPermission: () => op !== false }
    words.forEach(word => {
      n = n.kids.filter(k => k.name == word)[0]
      assert(n, 'no such command: ' + line)
      assert(!n.need || n.need(source), 'forbidden: ' + line)
    })
    assert(n.run, 'a command that does nothing: ' + line)
    p.told = []
    n.run({ source })
    seconds(w, t.api, 1)
  }
  t.wait = n => seconds(w, t.api, n)
  t.heard = (p, key) => p.told.indexOf('gue.' + key) >= 0
  t.put = (p, x, z) => { p.x = x; p.z = z; p.y = GROUND }
  t.theirs = () => tagged(w, 'dune_field_theirs')
  t.ours = () => tagged(w, 'dune_field_ours')
  t.carts = () => tagged(w, 'dune_field_cart')
  t.charge = (p, x, z) => {
    p.items['dune:front_charge'] = (p.items['dune:front_charge'] || 0) + 1
    let stopped = false
    t.handler('BlockEvents.rightClicked')({ player: p, hand: 'MAIN_HAND', item: { id: 'dune:front_charge' }, block: { x, y: GROUND - 1, z, level: p.level }, cancel: () => { stopped = true } })
    return stopped
  }
  t.cart = i => t.api.g.ambCartAt(t.a(), i)
  seconds(w, t.api, 2)
  return t
}
// up to the setup phase: two tracks read, the real road chosen
function tracked(t, wrong) {
  t.cmd(t.p, '/dune_guerrilla hunt')
  assert(t.a(), 'no hunt: ' + t.p.told.join())
  for (let i = 0; i < 2; i++) {
    const q = t.a().tracks[i]
    t.put(t.p, q.x, q.z)
    t.wait(2)
  }
  const a = t.a()
  t.cmd(t.p, '/dune_guerrilla route ' + 'abc'[wrong ? (a.real + 1) % 3 : a.real])
  assert.strictEqual(t.a().phase, 'setup', t.p.told.join())
}
// charge 60 blocks along the road, meeting place 80 off it, fuse as told, then the column
function set(t, fuse) {
  const a = t.a(), r = a.routes[a.real], at = t.g().ambPoint(r, 60)
  const x = Math.floor(at.x), z = Math.floor(at.z), ox = Math.sign(r.x - a.o.x), len = Math.hypot(r.x - a.o.x, r.z - a.o.z)
  const off = (d, k) => ({ x: Math.round(at.x - (r.x - a.o.x) / len * d), z: Math.round(at.z - (r.z - a.o.z) / len * d) })
  t.put(t.p, x + 2, z + 2)
  t.cmd(t.p, '/dune_guerrilla site')
  assert(t.a().site, 'no site: ' + t.p.told.join())
  assert(t.charge(t.p, x, z), 'the charge is not taken by the guerrilla')
  assert.strictEqual(t.a().charges.length, 1)
  const exit = off(80)
  t.put(t.p, exit.x, exit.z)
  t.cmd(t.p, '/dune_guerrilla escape')
  assert(t.a().exit, 'no meeting place: ' + t.p.told.join())
  t.put(t.p, x, z)
  t.cmd(t.p, '/dune_guerrilla fuse ' + (fuse || 'head'))
  t.cmd(t.p, '/dune_guerrilla ready')
  assert.strictEqual(t.a().phase, 'march', t.p.told.join())
  // stand off the road, near enough to see
  const by = off(20)
  t.put(t.p, by.x, by.z)
}
function blown(t) {
  for (let i = 0; i < 140 && t.a() && t.a().phase == 'march'; i++) t.wait(1)
  assert(t.a() && t.a().phase == 'fight', 'no blast: ' + (t.a() ? t.a().phase : t.p.told.join()))
}
// the player walks to the loaded cart, the guards around it are dead
function reach(t) {
  const c = t.cart(t.a().cargoAt)
  for (const en of t.theirs()) if (Math.hypot(en.x - c.x, en.z - c.z) <= 12) kill(t.w, t.api, en)
  t.put(t.p, c.x + 1, c.z + 1)
}

function play() {
  // the names are taken by these files only
  const dir = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
  assert.deepStrictEqual(fs.readdirSync(dir).filter(f => /literal\(['"]dune_guerrilla['"]\)/.test(read(f))), ['dune_ambush.js'])
  const flat = read('dune_field.js').replace(/\r/g, '')
  ;['ambShown(s)', 'ambSecond(s, ix)', '&& !raid) fieldPeace'].forEach(q => assert(flat.indexOf(q) >= 0, 'dune_field.js lost ' + q))

  // closed until opened, and only an operator opens
  let t = game(3)
  t.cmd(t.p, '/dune_guerrilla hunt')
  assert(!t.a() && t.heard(t.p, 'closed'))
  assert.throws(() => t.cmd(t.p, '/dune_guerrilla on', false), /forbidden/)
  t.cmd(t.p, '/dune_guerrilla on')

  // the hunt takes one load; one column at a time; nothing in the world before it marches
  tracked(t)
  assert.strictEqual(t.mem().stock.harkonnen.loads, 2)
  t.cmd(t.p, '/dune_guerrilla hunt')
  assert(t.heard(t.p, 'busy'))
  assert.strictEqual(t.theirs().length, 0)
  { // while the charges are laid, the Fedaykin already keep up with their leader
    const at = { x: t.p.x, z: t.p.z }, r = t.a().routes[Math.max(0, t.a().guess)]
    t.put(t.p, r.x, r.z)
    t.wait(2)
    assert.strictEqual(t.ours().length, 2, 'no Fedaykin during the preparation')
    t.put(t.p, r.x + 80, r.z)
    t.wait(2)
    assert(t.ours().every(en => Math.hypot(en.x - t.p.x, en.z - t.p.z) < 6), 'the Fedaykin are left behind during the preparation')
    t.put(t.p, at.x, at.z)
    t.wait(2)
  }
  set(t)
  t.wait(3)
  const size = 16
  assert.strictEqual(t.theirs().length, size, 'soldiers: ' + t.theirs().length)
  assert.strictEqual(t.ours().length, 2, 'alone, two Fedaykin')
  t.ours().forEach(en => assert(en.order == 'hold' && (Math.hypot(en.to.x - en.x, en.to.z - en.z) < 2 || Math.hypot(en.to.x - t.p.x, en.to.z - t.p.z) < 5), 'the Fedaykin walk away: ' + JSON.stringify(en.to)))
  assert.strictEqual(t.carts().length, 3)
  assert(t.theirs().concat(t.ours()).every(e => /^dune_creatures:/.test(e.type)))

  // the leader moves on: they walk to him, told once; he drives off: they are beside him, not left behind
  {
    const from = { x: t.p.x, z: t.p.z }, off = en => Math.hypot(en.x - t.p.x, en.z - t.p.z)
    const aim = en => Math.hypot(en.to.x - t.p.x, en.to.z - t.p.z)
    t.put(t.p, from.x - 20, from.z)
    t.ours().forEach(en => { en.told = 0 })
    t.wait(1)
    assert(t.ours().every(en => en.order == 'hold' && aim(en) < 5), 'the Fedaykin do not walk to their leader')
    t.wait(3)
    assert(t.ours().every(en => en.told == 1), 'the Fedaykin are stopped each second: ' + t.ours().map(en => en.told))
    t.put(t.p, from.x - 80, from.z)
    t.wait(2)
    assert.strictEqual(t.ours().length, 2)
    assert(t.ours().every(en => off(en) < 6), 'the Fedaykin are left behind: ' + t.ours().map(off))
    t.put(t.p, from.x, from.z)
    t.wait(2)
    t.ours().forEach(en => { en.x = t.p.x + 3; en.z = t.p.z; en.order = 'follow' })
    t.wait(1)
    t.ours().forEach(en => assert(en.order == 'hold' && Math.hypot(en.to.x - en.x, en.to.z - en.z) < 2, 'beside their leader the Fedaykin walk away: ' + JSON.stringify(en.to)))
  }

  // far away, nothing is left in the world; back, the same men are there
  const where = { x: t.p.x, z: t.p.z }
  t.put(t.p, where.x + 3000, where.z)
  t.wait(3)
  assert.strictEqual(t.theirs().length + t.carts().length, 0)
  t.put(t.p, where.x, where.z)
  t.wait(2)
  assert.strictEqual(t.theirs().length, size)
  assert.strictEqual(t.ours().length, 2, 'the Fedaykin did not come back')

  // the blast kills at once, as /damage does: the dead must stay dead
  let dead = 0
  const real = t.api.s.runCommandSilent
  t.api.s.runCommandSilent = cmd => {
    if (/ damage @e/.test(cmd)) t.theirs().slice(0, 3).forEach(en => { dead++; kill(t.w, t.api, en) })
    return real(cmd)
  }
  blown(t)
  t.wait(3)
  t.api.s.runCommandSilent = real
  assert.strictEqual(dead, 3)
  assert.strictEqual(t.theirs().length, size - 3, 'the dead came back: ' + t.theirs().length)
  const men = t.a().men
  assert.strictEqual(men.head + men.carts + men.tail, size - 3)

  // once awake they all attack; a man at grips with a foe is left alone, one who lost him is sent again
  for (let i = 0; i < 60 && t.a().stun > 0; i++) t.wait(1)
  t.wait(2)
  assert(t.theirs().every(en => en.order == 'attack'), 'guards without an order: ' + t.theirs().map(en => en.order).join())
  t.theirs().forEach(en => { en.target = t.p; en.order = 'hold'; en.told = 0 })
  t.put(t.p, t.p.x - 12, t.p.z)
  t.wait(4)
  assert(t.theirs().every(en => en.target && !en.told), 'an order each second makes the guards forget their foe')
  t.theirs().forEach(en => { en.target = null })
  t.wait(2)
  t.theirs().forEach(en => { en.told = 0 })
  t.wait(3)
  assert(t.theirs().every(en => !en.told), 'the same order again and again stops the guards')
  t.put(t.p, t.p.x + 12, t.p.z)
  t.wait(1)
  assert(t.theirs().filter(en => en.told == 1).length > 0, 'nobody follows the player')

  // the loaded cart, taken and carried to the meeting place
  const cargo = t.a().cargo, items = engine().AMB_CARGO[cargo].items
  reach(t)
  const held = items.map(q => t.p.items[q[0]] || 0), pool = t.g().warGet(t.api.s).pool.harkonnen || 0
  t.cmd(t.p, '/dune_guerrilla take')
  assert.strictEqual(t.a().phase, 'flee', t.p.told.join())
  assert.deepStrictEqual(items.map(q => t.p.items[q[0]] || 0), held, 'the loot comes before the escape')
  const exit = t.a().exit
  t.put(t.p, exit.x, exit.z)
  t.wait(2)
  assert(!t.a(), 'the hunt goes on: ' + t.p.told.join())
  assert(t.heard(t.p, 'won.take'))
  assert.deepStrictEqual(items.map((q, i) => (t.p.items[q[0]] || 0) - held[i]), items.map(q => q[1]))
  assert((t.g().warGet(t.api.s).pool.harkonnen || 0) <= pool)
  assert.strictEqual(t.theirs().length + t.ours().length + t.carts().length, 0)
  assert.strictEqual(t.mem().done, 1)
  assert.strictEqual(t.mem().stock.harkonnen.loads, 2)
  assert.deepStrictEqual(t.w.bad, [])

  // burnt: no loot, faster, the enemy still loses it
  t = game(4)
  t.cmd(t.p, '/dune_guerrilla on')
  tracked(t); set(t); blown(t); reach(t)
  const before = JSON.stringify(t.p.items), used = []
  const run = t.api.s.runCommandSilent
  t.api.s.runCommandSilent = cmd => { used.push(cmd); return run(cmd) }
  t.cmd(t.p, '/dune_guerrilla burn')
  t.api.s.runCommandSilent = run
  assert(t.heard(t.p, 'burnt'), t.p.told.join())
  assert(used.some(c => /minecraft:speed/.test(c)))
  const home = t.a().exit
  t.put(t.p, home.x, home.z)
  t.wait(2)
  assert(!t.a() && t.heard(t.p, 'won.burn'))
  assert.strictEqual(JSON.stringify(t.p.items), before)

  // the carrier dies: nothing, and the enemy keeps the load
  t = game(5)
  t.cmd(t.p, '/dune_guerrilla on')
  tracked(t); set(t); blown(t); reach(t)
  t.cmd(t.p, '/dune_guerrilla take')
  const carried = JSON.stringify(t.p.items)
  t.p.server = t.api.s
  kill(t.w, t.api, Object.assign(t.p, { type: 'minecraft:player' }))
  assert(!t.a(), 'the dead still carry')
  assert.strictEqual(JSON.stringify(t.p.items), carried)
  assert.strictEqual(t.mem().stock.harkonnen.loads, 3)

  // the wrong road: told so, no charge under the column
  t = game(6)
  t.cmd(t.p, '/dune_guerrilla on')
  tracked(t, true)
  t.cmd(t.p, '/dune_guerrilla ready')
  assert(t.heard(t.p, 'march.wrong'))

  // abandoned: the unused charge comes back, the load too; a stranger cannot
  t = game(7, ['ann', 'bob'])
  t.cmd(t.p, '/dune_guerrilla on')
  tracked(t)
  assert.strictEqual(t.a().allies, 0, 'two players have no Fedaykin')
  assert.strictEqual(t.a().men.head + t.a().men.carts + t.a().men.tail, 18)
  const at = t.g().ambPoint(t.a().routes[t.a().real], 40)
  t.charge(t.p, Math.floor(at.x), Math.floor(at.z))
  t.cmd(t.q, '/dune_guerrilla abandon')
  assert(t.a() && t.heard(t.q, 'no.owner'))
  t.cmd(t.p, '/dune_guerrilla abandon')
  assert(!t.a())
  assert.strictEqual(t.p.items['dune:front_charge'], 1)
  assert.strictEqual(t.mem().stock.harkonnen.loads, 3)

  // three ambushes pushed through empty the stock; off ends the hunt; reset forgets
  t = game(8)
  t.cmd(t.p, '/dune_guerrilla on')
  for (let i = 0; i < 3; i++) {
    tracked(t); set(t); blown(t); reach(t)
    t.cmd(t.p, '/dune_guerrilla burn')
    t.put(t.p, t.a().exit.x, t.a().exit.z)
    t.wait(2)
  }
  t.cmd(t.p, '/dune_guerrilla hunt')
  assert(!t.a() && t.heard(t.p, 'nostock'), 'the loot has no end: ' + t.p.told.join())
  t.cmd(t.p, '/dune_guerrilla reset')
  t.cmd(t.p, '/dune_guerrilla hunt')
  assert(t.a())
  t.cmd(t.p, '/dune_guerrilla off')
  assert(!t.a())
  t.cmd(t.p, '/dune_guerrilla hunt')
  assert(t.heard(t.p, 'closed'))

  // test mode: charges and thumper given, the stock untouched
  t = game(9)
  t.cmd(t.p, '/dune_guerrilla test on')
  t.cmd(t.p, '/dune_guerrilla hunt')
  assert(t.a() && t.heard(t.p, 'test.route'))
  assert.strictEqual(t.p.items['dune:front_charge'], 6)
  assert.strictEqual(t.p.items['dune_worms:thumper'], 1)
  assert.strictEqual(t.mem().stock.harkonnen.loads, 3)
  assert.deepStrictEqual(t.w.bad, [])
}

const DEFECTS = [
  ['no leader given', 'dune_ambush.js', "en.frontOrder(order, x, y, z, '')\n  })", "en.frontOrder(order, x, y, z, null)\n  })"],
  ['foe forgotten each second', 'dune_ambush.js', 'if (en.getTarget()) return', ''],
  ['stopped each second', 'dune_ambush.js', 'if (last && Math.abs(last.x - x) + Math.abs(last.z - z) < 4) return', ''],
  ['Fedaykin sent to 0 0', 'dune_ambush.js', "'hold', Math.floor(en.x), Math.floor(en.y), Math.floor(en.z)", "'hold', 0, 0, 0"],
  ['Fedaykin left behind', 'dune_ambush.js', 'if (far > AMB_LOST) en.teleportTo(x + 0.5, y, z + 0.5)', 'if (0) return'],
  ['Fedaykin planted before the column', 'dune_ambush.js', 'if (t.length) ambBeside(s, a, t)', ''],
  ['Fedaykin stay planted', 'dune_ambush.js', 'if (far <= AMB_NEAR) {', 'if (true) {'],
  ['Fedaykin stopped each second', 'dune_ambush.js', 'else if (last && Math.abs(last.x - x) + Math.abs(last.z - z) < 4) return', ''],
  ['no supply lost', 'dune_ambush.js', 'c.gen.supply = Math.max(0, c.gen.supply - r.supply)', ''],
  ['empty depot', 'dune_ambush.js', 'cmpStore(c, k, r.depot[k])', '0'],
  ['no one joins', 'dune_ambush.js', 'if (r.force) c.force.ready', 'if (0) c.force.ready'],
  ['jumping carts', 'dune_field.js', "if (typeof ambRoll == 'function') ambRoll(e.server)", ''],
  ['silent carts', 'dune_ambush.js', '  ambWorm(s, a)\n', ''],
  ['loads never end', 'dune_ambush_engine.js', 'mem.stock[a.foe].loads--', ''],
  ['same road again', 'dune_ambush_engine.js', 'filter(i => i != last)', 'filter(i => true)'],
  ['no reinforcement', 'dune_ambush_engine.js', 'men[habit] += 4', 'men[habit] += 0'],
  ['guess unread', 'dune_ambush_engine.js', "if (ambReadCount(a) < 2) return 'unread'", ''],
  ['charges without limit', 'dune_ambush_engine.js', "if (a.charges.length >= AMB_CHARGES) return 'full'", ''],
  ['stun on the wrong road', 'dune_ambush_engine.js', 'a.guess != a.real ? 0 :', ''],
  ['open a moving cart', 'dune_ambush_engine.js', "if (!(i >= 0 && i < 3) || !a.halted[i] || a.burnt[i]) return 'moving'", ''],
  ['every cart is loaded', 'dune_ambush_engine.js', 'if (i != a.cargoAt) {', 'if (false) {'],
  ['memory without a blow', 'dune_ambush_engine.js', 'if (!a.struck) return', ''],
  ['open by default', 'dune_ambush.js', "return s.persistentData.getBoolean('dune_guerrilla_on')", 'return true'],
  ['anyone opens', 'dune_ambush.js', 'const op = src => src.hasPermission(2)', 'const op = src => true'],
  ['not wired to the field', 'dune_field.js', 'ambSecond(s, ix)', 'false'],
  ['soldiers far from all', 'dune_ambush.js', "if (!near) {", 'if (false) {'],
  ['no Fedaykin', 'dune_ambush.js', 'ambAllyShow(s, a, ix)\n  for', 'for'],
  ['the dead come back', 'dune_ambush.js', 's.scheduleInTicks(1, () => frontRun(s, `execute positioned', ';((fn) => fn())(() => frontRun(s, `execute positioned'],
  ['loot at once', 'dune_ambush.js', "  } else ambTell(s, a, TR('gue.loaded'), 'gold')", "  } else ambResult(a).items.forEach(q => fieldGive(s, frontId(p), q[0], q[1]))"],
  ['the dead carry', 'dune_ambush.js', "ambEnd(e.server, a, false, 'fallen')", 'void 0'],
  ['charges lost', 'dune_ambush.js', "if (owner && unused) fieldGive(s, frontId(owner), 'dune:front_charge', unused)", ''],
  ['anyone abandons', 'dune_ambush.js', "if (String(p.username) != a.owner && !p.hasPermissions(2))", 'if (false)'],
  ['load kept from the enemy', 'dune_ambush.js', "if (!won && a.taken != 'burn' && !a.test) ambGiveBack(mem, a)", ''],
  ['two columns', 'dune_ambush.js', "if (ambGet(s)) return ambSay(p, TR('gue.busy'), 'red')", ''],
  ['test eats the stock', 'dune_ambush.js', 'if (!test) ambTakeLoad(mem, a, day)', 'ambTakeLoad(mem, a, day)']
]

// ---------- with a campaign of the desert open: the full loop, then what the campaign loses ----------
function campaign() {
  const R = engine()
  for (const cargo of ['rations', 'arms', 'spice']) {
    const t = game(3)
    t.cmd(t.p, '/dune_guerrilla on')
    t.cmd(t.p, '/dune_campaign on')
    t.cmd(t.p, '/dune_campaign start')
    let c = t.g().cmpGet(t.api.s)
    assert(c && c.house == 'atreides', 'no campaign: ' + t.p.told.join())
    // room to see what arrives
    for (const k of Object.keys(c.stock)) c.stock[k] = 0
    c.force.ready = 10
    t.g().cmpPut(t.api.s, c)
    const was = t.g().cmpGet(t.api.s), pool = JSON.stringify(t.g().warGet(t.api.s).pool)
    tracked(t)
    assert.strictEqual(t.a().foe, was.foe, 'the column is not the campaign\'s enemy')
    const a = t.a()
    a.cargo = cargo
    t.g().ambPut(t.api.s, a)
    set(t)
    blown(t)
    reach(t)
    t.cmd(t.p, '/dune_guerrilla take')
    const exit = t.a().exit
    t.put(t.p, exit.x, exit.z)
    for (let i = 0; i < 5 && t.a(); i++) t.wait(1)
    assert(t.heard(t.p, 'won.take'), cargo + ': ' + t.p.told.join())
    assert(t.heard(t.p, 'result.cmp.' + cargo), 'the campaign is not told')
    const now = t.g().cmpGet(t.api.s), want = R.AMB_CARGO[cargo]
    assert.strictEqual(now.gen.supply, was.gen.supply - want.supply, cargo + ': supply of the enemy general')
    for (const k of Object.keys(now.stock)) assert.strictEqual(now.stock[k], want.depot[k] || 0, cargo + ': depot ' + k)
    assert.strictEqual(now.force.ready, 10 + want.force, cargo + ': reinforcements')
    assert.strictEqual(JSON.stringify(t.g().warGet(t.api.s).pool), pool, 'the war is paid twice')
  }
  // the enemy general has nothing left: no more column to rob
  const t = game(3)
  t.cmd(t.p, '/dune_guerrilla on')
  t.cmd(t.p, '/dune_campaign on')
  t.cmd(t.p, '/dune_campaign start')
  const c = t.g().cmpGet(t.api.s)
  c.gen.supply = 0
  t.g().cmpPut(t.api.s, c)
  t.cmd(t.p, '/dune_guerrilla hunt')
  assert(!t.a() && t.heard(t.p, 'nostock'), t.p.told.join())
}

// ---------- the carts move between two seconds, and the worm hears them on sand ----------
function road() {
  for (const sand of [true, false]) {
    const t = game(3)
    if (!sand) t.w.soil = () => 'minecraft:stone'
    t.cmd(t.p, '/dune_guerrilla on')
    tracked(t)
    set(t)
    t.wait(3)
    // several places within one second
    const cart = () => t.carts().filter(e => e.getTags().contains('damb0'))[0], at = new Set()
    for (let i = 0; i < 20; i++) {
      t.w.tick++
      t.api.fire('ServerEvents.tick', { server: t.api.s })
      at.add(cart().x.toFixed(3) + ' ' + cart().z.toFixed(3))
    }
    assert(at.size >= 5, 'the cart jumps: ' + at.size + ' places in a second')
    // a fuse on the tail and no charge met for half a minute: the column rolls on
    const a = t.a()
    a.charges = []
    t.g().ambPut(t.api.s, a)
    let heard = false
    for (let i = 0; i < 45 && t.a() && t.a().phase == 'march'; i++) { t.wait(1); heard = heard || t.heard(t.p, 'worm') }
    assert.strictEqual(heard, sand, sand ? 'the carts on sand draw no worm' : 'a worm heard on rock')
  }
}

const all = () => { rules(); play(); campaign(); road() }
all()
const realRead = fs.readFileSync
let missed = 0
DEFECTS.forEach(d => {
  const name = d[0], file = d[1], from = d[2], to = d[3]
  const src = read(file).replace(/\r/g, '')
  assert(src.indexOf(from) >= 0, `defect "${name}": the line has changed in ${file}`)
  fs.readFileSync = (p, ...a) => String(p).replace(/\\/g, '/').endsWith('/' + file) ? src.replace(from, () => to) : realRead(p, ...a)
  let caught = ''
  try { all() } catch (e) { caught = String(e.message || e).split('\n')[0].slice(0, 120) }
  fs.readFileSync = realRead
  if (process.argv[2] == '-v' || !caught) console.log(`  defect "${name}": ${caught || 'NOT SEEN'}`)
  if (!caught) missed++
})
assert.strictEqual(missed, 0, missed + ' defects not seen')
console.log(`ambush ok, ${DEFECTS.length} defects put back and all seen`)
