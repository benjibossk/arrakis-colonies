// Trials of flying machines off the game: each one is flown by a made-up craft that moves by a script, then flown badly,
// cheated on, given up and cut by a restart. The physics is not tested here, only what is read and judged.
// node tools/test_trials.js [part of a name]
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '..', 'server', 'kubejs')
const read = f => fs.readFileSync(path.join(root, 'server_scripts', f), 'utf8')
const EN = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'dune', 'lang', 'en_us.json'), 'utf8'))
const only = process.argv[2]

let failed = 0
function test(name, fn) {
  if (only && name.indexOf(only) < 0) return
  try { fn(); console.log('ok   ' + name) } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.stack.split('\n').slice(0, 5).join('\n     ')) }
}
const DIM = 'minecraft:overworld'
const yaw = deg => [0, Math.sin(-deg * Math.PI / 360), 0, Math.cos(deg * Math.PI / 360)]
const roll = deg => [0, 0, Math.sin(deg * Math.PI / 360), Math.cos(deg * Math.PI / 360)]
const vec = (x, y, z, w) => ({ x: () => x, y: () => y, z: () => z, w: () => w })
const box = (a, b) => ({ minX: () => a[0], minY: () => a[1], minZ: () => a[2], maxX: () => b[0], maxY: () => b[1], maxZ: () => b[2] })

function world() {
  const G = { data: {}, ticks: 0, now: 1e12, queue: [], players: [], told: [], commands: [], buttons: [], bodies: [], ropes: [], paid: 0, looks: 0, ground: () => 64, era: 4 }
  const level = {
    dimension: DIM, getHeight: () => 64,
    getBlock: (x, y, z) => {
      const b = G.bodies.find(o => o.in(x, y, z))
      return { id: b ? b.blocks[[x - b.plot[0], y - b.plot[1], z - b.plot[2]].join(',')] || 'minecraft:stone' : 'minecraft:air' }
    }
  }
  // a body: size in blocks, y is the height of its bottom
  G.body = o => {
    const b = Object.assign({ id: 'b' + (G.bodies.length + 1), x: 0.5, y: 64, z: 0.5, q: [0, 0, 0, 1], size: [5, 3, 5], mass: 400, engines: [], gas: 0, float: false, blocks: {}, gone: false }, o)
    b.plot = [100000 + G.bodies.length * 1000, 128, 5000]
    b.in = (x, y, z) => x >= b.plot[0] && x < b.plot[0] + b.size[0] && y >= b.plot[1] && y < b.plot[1] + b.size[1] && z >= b.plot[2] && z < b.plot[2] + b.size[2]
    const pos = at => ({ getX: () => b.plot[0] + at[0], getY: () => b.plot[1] + at[1], getZ: () => b.plot[2] + at[2] })
    b.props = b.engines.map((push, i) => ({ on: true, push: push, getScaledThrust() { return this.on ? this.push * 11 : 0 }, isActive() { return this.on }, getBlockPos: () => pos([i, 0, 0]), getBlockDirection: () => ({ getNormal: () => ({ getX: () => 0, getY: () => 1, getZ: () => 0 }) }) }))
    const others = [{ getBlockPos: () => pos([0, 0, 0]) }]
    for (let i = 0; i < b.gas; i++) others.push({ getBlockPos: () => pos([0, 0, i]), getGasOutput: () => 100 })
    b.getUniqueId = () => b.id
    b.isRemoved = () => b.gone
    b.getPlot = () => ({
      getBoundingBox: () => box(b.plot, b.plot.map((v, i) => v + b.size[i] - 1)), getBlockEntityActors: () => b.props,
      getLoadedChunks: () => [{ getChunk: () => ({
        getBlockEntities: () => ({ values: () => others }),
        getSections: () => [{ hasOnlyAir: () => true }, { hasOnlyAir: () => false, getStates: () => ({ count: f => { f('Block{minecraft:stone}', 9); Object.keys(b.blocks).forEach(k => f('Block{' + b.blocks[k] + '}[axis=y]', 1)) } }) }]
      }) }]
    })
    b.logicalPose = () => ({ position: () => vec(b.x, b.y + b.size[1] / 2, b.z), orientation: () => vec(b.q[0], b.q[1], b.q[2], b.q[3]), rotationPoint: () => vec(b.plot[0] + b.size[0] / 2, b.plot[1] + b.size[1] / 2, b.plot[2] + b.size[2] / 2) })
    b.boundingBox = () => box([b.x - b.size[0] / 2, b.y, b.z - b.size[2] / 2], [b.x + b.size[0] / 2, b.y + b.size[1], b.z + b.size[2] / 2])
    b.getMassTracker = () => ({ getMass: () => b.mass })
    b.getFloatingBlockController = () => ({ needsTicking: () => b.float })
    G.bodies.push(b)
    return b
  }
  G.tie = (a, b) => G.ropes.push([a, b])
  G.loose = () => { G.ropes = [] }
  const chain = b => { const out = [b]; for (let i = 0; i < out.length; i++) G.ropes.forEach(r => { [[0, 1], [1, 0]].forEach(d => { if (r[d[0]] === out[i] && out.indexOf(r[d[1]]) < 0) out.push(r[d[1]]) }) }); return out }
  const helper = {
    getContaining: (l, p) => { G.looks++; return G.bodies.find(b => !b.gone && !b.far && b.in(p.x, p.y, p.z)) || null },
    getTrackingOrVehicleSubLevel: p => p.on || null
  }
  G.server = {
    persistentData: { getString: k => G.data[k] || '', putString: (k, v) => { assert.ok(Buffer.byteLength(v) < 65535, 'state too long'); G.data[k] = v } },
    getLevel: d => { assert.strictEqual(d, DIM); return level },
    scheduleInTicks: (n, fn) => G.queue.push({ at: G.ticks + n, fn: fn }),
    runCommandSilent: c => { assert.ok(/ run particle /.test(c), 'the craft must not be touched: ' + c); G.commands.push(c) }, getTickCount: () => G.ticks
  }
  const text = (k, args) => ({ key: k, args: args || [], color() { return this }, append(o) { assert.ok(o); this.more = (this.more || []).concat([o]); return this } })
  // every key shown must exist in English, with as many arguments as it asks for
  const known = (k, args) => {
    const en = EN['dune.' + k]
    assert.ok(en !== undefined, 'missing text dune.' + k)
    const want = Math.max(0, ...(en.match(/%(\d)\$s/g) || []).map(x => Number(x[1])))
    assert.ok(want <= args.length, k + ' asks for ' + want + ' values and gets ' + args.length)
    args.forEach(a => assert.ok(!/undefined|null|NaN/.test(String(a)), k + ' shows ' + a))
  }
  const TR = function (k) { const args = Array.prototype.slice.call(arguments, 1).filter(a => a !== undefined); known(k, args); return text(k, args) }
  const ctx = {
    console: { info: () => {}, warn: m => { throw new Error(m) }, error: m => { if (!G.broken) throw new Error(m) } },
    Date: { now: () => G.now },
    Java: { loadClass: n => { if (n == 'dev.ryanhcode.sable.Sable') return { HELPER: helper }; if (n == 'dev.ryanhcode.sable.api.SubLevelHelper') return { getConnectedChain: b => { if (G.broken) throw new Error('no chain'); return chain(b) } }; throw new Error(n) } },
    Text: { of: k => text(String(k)) },
    FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z },
    TR: TR,
    ServerEvents: { tick: fn => G.on.tick.push(fn), commandRegistry: fn => G.on.commands.push(fn) },
    joueurs: () => G.players, planTeam: p => p.team || [String(p.uuid)], planParty: () => null, eraLoad: () => ({ era: G.era }),
    routesPay: (p, n) => { G.paid += n; p.paid = (p.paid || 0) + n },
    dvButton: function (k, c, command) { known(k, Array.prototype.slice.call(arguments, 3)); return { command: command } },
    dvTellraw: (s, p, parts) => parts.forEach(b => { if (b.command) G.buttons.push(b.command) }),
    soundAt: (l, x, y, z, id) => { G.sound = id }, opsTime: s => String(Math.floor(s)), frontHigh: (l, x, z) => G.ground(x, z)
  }
  G.boot = () => {
    G.on = { tick: [], commands: [] }
    G.queue = []
    G.tree = {}
    G.api = vm.runInNewContext('(function () {' + ['dune_trials_engine.js', 'dune_roster.js', 'dune_trials.js'].map(read).join('\n') + '\n;return { FLY, FLY_CARDS, FLY_RULES, FLY_LOOKS, flyPay, flyMem, flyTimes, flyCounter, flyTilt, flyHead, flyRules, flyOpen, flyWorld } })()', ctx)
    const node = name => ({ name: name, kids: [], op: false, requires(f) { this.op = !f({ hasPermission: () => false }); return this }, executes(f) { this.run = f; return this }, then(k) { this.kids.push(k); return this } })
    G.on.commands.forEach(fn => fn({ commands: { literal: node }, register: n => { G.tree[n.name] = n } }))
  }
  G.player = (name, team) => {
    const p = { username: name, uuid: 'u-' + name, team: team, x: 0.5, y: 64, z: 0.5, level: level, server: G.server, on: null, mainHandItem: { id: 'minecraft:air' }, offHandItem: { id: 'minecraft:air' }, isSpectator: () => false, told: [], bar: null, tell: t => { p.told.push(t); G.told.push(t) }, setStatusMessage: t => { p.bar = t } }
    G.players.push(p)
    return p
  }
  G.run = (p, line) => {
    let n = G.tree.dune_trials
    line.split(' ').filter(w => w).forEach(w => { n = n.kids.find(k => k.name == w); assert.ok(n, 'no command: ' + line) })
    n.run({ source: { player: p } })
    G.tick(3)
  }
  G.tick = n => {
    for (let k = 0; k < n; k++) {
      G.ticks++
      G.now += 50
      const due = G.queue.filter(q => q.at <= G.ticks)
      G.queue = G.queue.filter(q => q.at > G.ticks)
      due.forEach(q => q.fn())
      G.on.tick.forEach(fn => fn({ server: G.server }))
    }
  }
  // the bodies move by fn(seconds) until the time is over, the trial ends, or it returns true
  G.fly = (sec, fn) => { for (let k = 1; k <= sec * 20; k++) { const end = fn(k / 20); G.tick(1); if (end || !Object.keys(G.api.flyMem.runs).length) return } }
  G.state = () => JSON.parse(G.data.dune_trials || '{"teams":[],"used":[],"history":[]}')
  G.team = p => G.state().teams.find(t => t.m.indexOf(p.uuid) >= 0)
  G.run0 = () => { const k = Object.keys(G.api.flyMem.runs)[0]; return k ? G.api.flyMem.runs[k].run : null }
  G.phase = () => { const r = G.run0(); return r && r.now ? r.now.k : null }
  G.said = k => G.told.some(t => t.key == k || (t.more || []).some(o => o.key == k))
  G.clear = () => { G.told = [] }
  // the rules refused in what was just said
  G.bad = () => G.told.filter(t => t.key == '- ' && t.more && /^fly\.r\./.test(t.more[0].key)).map(t => t.more[0].key.slice(6))
  G.boot()
  return G
}

// ---------- the ten machines, good for four players ----------
const ease = (from, to, speed, t) => from + Math.sign(to - from) * Math.min(Math.abs(to - from), speed * t)
const pair = (o, l) => G => { const c = G.body(Object.assign({ gas: 2 }, o)), a = G.body(Object.assign({ size: [3, 2, 3], mass: 380 }, l)); G.tie(c, a); return { c: c, a: a } }
const both = (b, dy) => { b.c.y = b.c0 + dy; b.a.y = b.a0 + dy }
const CRAFT = {
  haul: { make: pair({ y: 70 }, {}), go: (G, b) => G.fly(60, t => both(b, ease(0, 14, 2, t))) },
  spotter: { make: G => ({ c: G.body({ gas: 1 }) }), go: (G, b) => G.fly(120, t => { b.c.y = ease(64, 95, 3, t) }) },
  perch: {
    make: G => { G.ground = (x, z) => x >= -1 && x <= 2 && z >= -1 && z <= 2 ? 80 : 64; return { c: G.body({ size: [19, 3, 3], y: 80, engines: [100, 100] }) } },
    go: (G, b) => { G.fly(25, () => G.phase() == 'up'); G.fly(20, t => { b.c.y = ease(80, 88, 2, t); return G.phase() == 'back' }); G.fly(30, t => { b.c.y = ease(88, 80, 2, t); b.c.x = 1.3 }) }
  },
  cradle: { make: pair({ y: 74, size: [15, 3, 5] }, { x: 6 }), go: (G, b) => G.fly(60, t => both(b, ease(0, 6, 1, t))) },
  turn: {
    make: G => ({ c: G.body({ size: [21, 3, 3], engines: [50, 50] }) }),
    go: (G, b) => { G.fly(40, t => { b.c.y = ease(64, 72, 2, t); return G.phase() == 'turn' }); G.fly(40, t => { b.c.q = yaw(ease(0, 185, 7, t)) }) }
  },
  courier: { make: G => ({ c: G.body({ engines: [40, 40] }) }), go: (G, b) => { G.fly(10, t => { b.c.y = ease(64, 74, 4, t) }); G.fly(60, t => { b.c.x = 0.5 + 3 * t; b.c.z = 0.5 + 1.5 * t }) } },
  drop: {
    make: pair({ y: 70 }, {}),
    go: (G, b) => { G.fly(40, t => { both(b, ease(0, 5, 2, t)); return G.phase() == 'release' }); G.loose(); G.fly(40, t => { b.a.y = ease(69, 64, 6, t); b.c.y = ease(75, 77, 1, t) }) }
  },
  rescue: { make: pair({ y: 70 }, {}), go: (G, b) => { G.fly(60, () => G.phase() == 'alarm'); G.fly(60, t => both(b, ease(0, 14, 1, t))) } },
  glass: {
    make: pair({ y: 72 }, {}),
    go: (G, b) => {
      G.fly(60, t => { both(b, ease(0, 9, 1, t)); return G.phase() == 'lower' })
      const h = b.a.y - 64
      G.fly(60, t => { both(b, ease(h, 0, 1, t)); return G.phase() == 'free' })
      G.loose()
      G.fly(60, t => { b.c.y = ease(72, 80, 2, t) })
    }
  },
  spare: {
    make: G => ({ c: G.body({ engines: [90, 90, 95, 90, 90, 90, 90, 1] }) }),
    go: (G, b) => { G.fly(60, t => { b.c.y = ease(64, 74, 2, t); return G.phase() == 'cut' }); G.fly(10, t => { if (t > 4) b.c.props[2].on = false }); G.fly(60, t => { b.c.y = ease(74, 73, 0.5, t) }) }
  }
}
const IDS = Object.keys(CRAFT)
// a player with the trial taken and the craft presented
function ready(id, opts) {
  const o = opts || {}, G = o.G || world(), p = o.p || G.player('ann'), b = CRAFT[id].make(G)
  G.run(p, 'take ' + id)
  p.on = b.c
  G.run(p, 'craft')
  if (b.a) { p.on = b.a; G.run(p, 'load') }
  p.on = null
  b.c0 = b.c.y
  if (b.a) b.a0 = b.a.y
  return { G: G, p: p, b: b }
}
const fly = (id, o) => { o.G.clear(); o.G.run(o.p, 'trial'); CRAFT[id].go(o.G, o.b) }

test('the made-up machines cover every card', () => assert.deepStrictEqual(Object.keys(world().api.FLY_CARDS).sort(), IDS.slice().sort()))
IDS.forEach(id => test(id + ': the good machine passes, is paid once and stays', () => {
  const o = ready(id), G = o.G
  G.clear()
  G.run(o.p, 'measure')
  assert.deepStrictEqual(G.bad(), [])
  assert.ok(G.said('fly.read'))
  fly(id, o)
  assert.ok(G.told.some(t => (t.more || []).some(m => (m.more || []).concat([m]).some(k => k.key == 'fly.won'))), 'refused: ' + G.bad() + ' ' + G.phase())
  assert.strictEqual(G.paid, G.api.flyPay(id))
  assert.ok(!G.team(o.p).t && G.team(o.p).done[id])
  G.run(o.p, 'take ' + id)
  assert.ok(!G.team(o.p).t, 'a second time')
  assert.deepStrictEqual(Object.keys(G.api.flyMem.runs), [])
}))
IDS.forEach(id => test(id + ': a craft that stays on the ground is refused', () => {
  const o = ready(id), G = o.G
  G.clear()
  G.run(o.p, 'trial')
  G.tick(20 * 700)
  assert.ok(G.said('fly.refused') || G.told.some(t => (t.more || []).some(m => m.key == 'fly.refused' || (m.more || []).some(k => k.key == 'fly.refused'))))
  assert.ok(G.bad().length, 'nothing explains')
  assert.strictEqual(G.paid, 0)
  assert.strictEqual(G.team(o.p).t.tries, 1)
  // corrected, the same craft passes
  fly(id, o)
  assert.ok(G.paid > 0, 'refused: ' + G.bad())
}))

// ---------- before the start ----------
const before = [
  ['haul', o => { o.b.a.mass = 100 }, 'load'], ['haul', o => { o.b.c.mass = 5000 }, 'ratio'], ['haul', o => o.G.loose(), 'linked'],
  ['haul', o => { o.b.a.blocks['1,1,1'] = 'aeronautics:levitite' }, 'plain'], ['haul', o => { o.b.a.size = [40, 20, 40] }, 'plain'],
  ['haul', o => { const st = o.G.state(); st.teams[0].t.load = st.teams[0].t.craft; o.G.data.dune_trials = JSON.stringify(st) }, 'plain'],
  ['spotter', o => { o.b.c.blocks['0,0,0'] = 'dune_ships:helm' }, 'built'],
  ['spotter', o => { const e = o.G.body({ engines: [10] }); o.G.tie(o.b.c, e) }, 'no_props'],
  ['spotter', o => { o.b.c.float = true; o.b.c.blocks['1,1,1'] = 'aeronautics:pearlescent_levitite' }, 'no_float'],
  ['cradle', o => { o.b.a.x = 1 }, 'arm'], ['perch', o => { o.G.ground = () => 80 }, 'narrow'], ['perch', o => { o.b.c.size = [7, 3, 3] }, 'span'],
  ['courier', o => { o.b.c.mass = 20 }, 'mass'], ['spare', o => { o.b.c.props.length = 3 }, 'props'], ['spare', o => { o.b.c.float = true; o.b.c.blocks['1,1,1'] = 'minecraft:end_stone_bricks' }, 'no_float'],
  ['spare', o => { const e = o.G.body({ gas: 1 }); o.G.tie(o.b.c, e) }, 'no_gas']
]
before.forEach((c, i) => test('before the start ' + (i + 1) + ': ' + c[0] + ' without ' + c[2], () => {
  const o = ready(c[0])
  c[1](o)
  o.G.clear()
  o.G.run(o.p, 'trial')
  assert.ok(o.G.bad().indexOf(c[2]) >= 0, 'got ' + o.G.bad())
  assert.strictEqual(o.G.run0(), null)
  assert.strictEqual(o.G.team(o.p).t.tries, 0, 'nothing is counted')
}))

test('a balloon is not a floating block: its envelopes only drag', () => {
  const o = ready('spotter')
  o.b.c.float = true
  o.b.c.blocks['1,1,1'] = 'aeronautics:white_envelope'
  o.G.clear()
  o.G.run(o.p, 'trial')
  assert.ok(o.G.run0(), 'the trial starts: ' + o.G.bad())
})

// ---------- in the air ----------
const air = [
  ['spotter', 'a pilot aboard', o => { o.p.on = o.b.c }, 'crewless'], ['spotter', 'a remote in hand', o => { o.p.offHandItem = { id: 'create:linked_controller' } }, 'crewless'],
  ['spotter', 'on top of a thin pillar', o => { o.G.ground = (x, z) => x == 2 && z == -2 ? 95 : 64 }, 'high'],
  ['cradle', 'leaning over', o => { o.b.c.q = roll(15) }, 'tilt'],
  ['courier', 'turned about', o => Object.defineProperty(o.b.c, 'q', { get: () => yaw(o.G.ticks * 0.15) }), 'head'],
  ['haul', 'emptied in flight', o => { o.b.a.mass = 40 }, 'load']
]
air.forEach(c => test('in the air: ' + c[0] + ', ' + c[1], () => {
  const o = ready(c[0]), G = o.G
  G.clear()
  G.run(o.p, 'trial')
  c[2](o)
  CRAFT[c[0]].go(G, o.b)
  G.tick(20 * 400)
  assert.strictEqual(G.paid, 0)
  assert.ok(G.bad().indexOf(c[3]) >= 0, 'got ' + G.bad())
}))
test('drop: a craft that rolls over at the release is refused at once', () => {
  const o = ready('drop'), G = o.G
  G.clear()
  G.run(o.p, 'trial')
  G.fly(40, t => { both(o.b, ease(0, 5, 2, t)); return G.phase() == 'release' })
  G.loose()
  G.fly(40, t => { o.b.a.y = ease(69, 64, 6, t); o.b.c.q = roll(Math.min(60, 20 * t)) })
  assert.deepStrictEqual(G.bad(), ['tilt'])
})
test('drop: the pilot has three seconds to put the remote away, no more', () => {
  [[2, 1], [30, 0]].forEach(c => {
    const o = ready('drop'), G = o.G
    G.run(o.p, 'trial')
    o.p.mainHandItem = { id: 'create:linked_controller' }
    G.fly(40, t => { both(o.b, ease(0, 5, 2, t)); return G.phase() == 'release' })
    G.loose()
    G.fly(40, t => { o.b.a.y = ease(69, 64, 6, t); if (G.phase() == 'after' && !o.t) o.t = t; if (o.t && t > o.t + c[0]) o.p.mainHandItem = { id: 'minecraft:air' } })
    assert.strictEqual(G.paid > 0, c[1] == 1)
  })
})
test('glass: a jolt of the load is refused at once', () => {
  const o = ready('glass')
  o.G.clear()
  o.G.run(o.p, 'trial')
  o.G.fly(60, t => both(o.b, ease(0, 9, 4, t)))
  assert.deepStrictEqual(o.G.bad(), ['soft'])
})
test('turn: a craft that travels while it turns is refused', () => {
  const o = ready('turn')
  o.G.clear()
  o.G.run(o.p, 'trial')
  o.G.fly(40, t => { o.b.c.y = ease(64, 72, 2, t); return o.G.phase() == 'turn' })
  o.G.fly(40, t => { o.b.c.q = yaw(7 * t); o.b.c.x = 0.5 + t })
  assert.deepStrictEqual(o.G.bad(), ['drift'])
})
test('turn: going back and forth is not a turn', () => {
  const o = ready('turn')
  o.G.clear()
  o.G.run(o.p, 'trial')
  o.G.fly(40, t => { o.b.c.y = ease(64, 72, 2, t); return o.G.phase() == 'turn' })
  o.G.fly(60, t => { o.b.c.q = yaw(80 * Math.sin(t)) })
  assert.ok(o.G.bad().indexOf('turned') >= 0)
})
test('spare: the strongest engine is named and shown, a weak one stopped does not count, nor one started again', () => {
  const o = ready('spare'), G = o.G
  G.run(o.p, 'trial')
  G.fly(60, t => { o.b.c.y = ease(64, 74, 2, t); return G.phase() == 'cut' })
  assert.strictEqual(G.run0().drawn, [o.b.c.plot[0] + 2, 128, 5000].join(' '))
  G.tick(40)
  assert.ok(G.commands.length > 0)
  o.b.c.props[7].on = false
  G.tick(100)
  assert.strictEqual(G.phase(), 'cut')
  o.b.c.props[2].on = false
  G.tick(100)
  assert.strictEqual(G.phase(), 'limp')
  o.b.c.props[2].on = true
  G.clear()
  G.tick(20 * 130)
  assert.strictEqual(G.paid, 0)
  assert.ok(G.bad().indexOf('cut') >= 0)
})
test('rescue: the moment of the bell is not shown before it rings', () => {
  const o = ready('rescue'), G = o.G
  G.run(o.p, 'trial')
  G.tick(60)
  assert.ok(o.p.bar && !o.p.bar.more.some(m => m.key == 'fly.held'))
  G.fly(60, () => G.phase() == 'alarm')
  assert.strictEqual(G.sound, 'minecraft:block.bell.use')
})

// ---------- around the trial ----------
test('two squads cannot present the same craft, before nor after', () => {
  const o = ready('spotter'), G = o.G, q = G.player('bob')
  const ask = () => { G.clear(); G.run(q, 'measure'); return G.bad().filter(k => k == 'own').length }
  G.run(q, 'take courier')
  q.on = o.b.c
  G.run(q, 'craft')
  q.on = null
  assert.strictEqual(ask(), 1)
  G.run(q, 'drop sure')
  fly('spotter', o)
  assert.ok(G.paid > 0)
  G.run(q, 'take courier')
  q.on = o.b.c
  G.run(q, 'craft')
  assert.strictEqual(ask(), 1)
  // its own squad may use it again
  o.p.on = o.b.c
  G.run(o.p, 'take courier')
  G.run(o.p, 'craft')
  G.run(q, 'drop sure')
  G.clear()
  G.run(o.p, 'measure')
  assert.strictEqual(G.bad().indexOf('own'), -1)
})
test('two players: larger figures, one trial, the pay shared and given once', () => {
  const G = world(), team = ['u-ann', 'u-bob'], p = G.player('ann', team), q = G.player('bob', team)
  assert.notDeepStrictEqual(JSON.stringify(G.api.flyRules('haul', 2)), JSON.stringify(G.api.flyRules('haul', 1)))
  const o = ready('haul', { G: G, p: p })
  assert.strictEqual(G.state().teams.length, 1)
  assert.strictEqual(G.team(q).t.n, 2)
  o.b.a.mass = 200
  G.clear()
  G.run(q, 'measure')
  assert.ok(G.bad().indexOf('load') >= 0)
  o.b.a.mass = 230
  fly('haul', o)
  const half = Math.floor(G.api.flyPay('haul') / 2)
  assert.deepStrictEqual([p.paid, q.paid], [half, half])
})
test('every machine is still possible for four players', () => IDS.forEach(id => {
  const G = world(), team = ['u-a', 'u-b', 'u-c', 'u-d'], ps = ['a', 'b', 'c', 'd'].map(n => G.player(n, team))
  const o = ready(id, { G: G, p: ps[0] })
  fly(id, o)
  assert.ok(G.paid > 0, id + ' refused: ' + G.bad())
}))
test('a restart in the middle stops the trial, costs nothing and keeps the craft', () => {
  const o = ready('haul'), G = o.G
  G.run(o.p, 'trial')
  G.tick(100)
  G.boot()
  G.clear()
  G.tick(40)
  assert.ok(G.told.length > 0)
  assert.ok(!G.team(o.p).run && G.team(o.p).t.craft && G.team(o.p).t.tries == 0)
  fly('haul', o)
  assert.ok(G.paid > 0)
})
test('a craft gone, a player gone, a reader broken: stopped without a count', () => {
  [o => { o.b.c.gone = true }, o => { o.b.a.far = true }, o => { o.G.players = [] }, o => { o.G.broken = true }].forEach(spoil => {
    const o = ready('haul'), G = o.G
    G.run(o.p, 'trial')
    G.tick(20)
    spoil(o)
    G.tick(60)
    assert.strictEqual(G.run0(), null)
    assert.ok(!G.team(o.p).run && G.team(o.p).t.tries == 0)
  })
})
test('stop and give up: the trial can be taken again, a click asks first', () => {
  const o = ready('haul'), G = o.G
  G.run(o.p, 'trial')
  G.tick(20)
  G.run(o.p, 'drop')
  assert.ok(G.team(o.p).run, 'not while it is judged')
  G.run(o.p, 'stop')
  assert.strictEqual(G.run0(), null)
  G.run(o.p, 'drop')
  assert.ok(G.team(o.p).t)
  G.run(o.p, 'drop sure')
  assert.ok(!G.team(o.p).t)
  G.run(o.p, 'take haul')
  assert.ok(G.team(o.p).t && !G.team(o.p).t.craft)
})
test('nothing under the feet, no trial, no load: said, never a crash', () => {
  const G = world(), p = G.player('ann')
  ;['craft', 'load', 'measure', 'trial', 'stop', 'drop', 'drop sure'].forEach(c => G.run(p, c))
  assert.ok(G.said('fly.none'))
  G.run(p, 'take haul')
  ;['craft', 'load', 'measure', 'trial'].forEach(c => G.run(p, c))
  assert.ok(G.said('fly.no.craft') && G.said('fly.no.load'))
})
test('cards open with the eras; tests and reset are for operators', () => {
  const G = world(), p = G.player('ann')
  G.era = 1
  G.run(p, '')
  assert.strictEqual(G.buttons.length, 3)
  G.run(p, 'take spare')
  assert.ok(!G.team(p).t)
  assert.deepStrictEqual(G.tree.dune_trials.kids.filter(k => k.op).map(k => k.name).sort(), ['reset', 'test'])
  G.run(p, 'test spare')
  assert.strictEqual(G.team(p).t.id, 'spare')
  G.run(p, 'reset')
  assert.strictEqual(G.state().teams.length, 0)
  IDS.forEach(id => { G.era = 4; G.run(p, 'read ' + id) })
})
test('nothing is read nor saved while no trial is taken; no craft is looked at outside a trial', () => {
  const G = world(), p = G.player('ann')
  G.run(p, '')
  G.tick(40)
  let saves = 0, reads = 0
  const d = G.server.persistentData, put = d.putString, get = d.getString
  d.putString = (k, v) => { saves++; put(k, v) }
  d.getString = k => { reads++; return get(k) }
  G.tick(2000)
  assert.deepStrictEqual([saves, reads, G.looks], [0, 0, 0])
  const o = ready('haul', { G: G, p: p }), looks = G.looks
  G.tick(2000)
  assert.strictEqual(G.looks, looks)
  assert.ok(o)
})
test('times: the steps of the open trial and of the last ones', () => {
  const o = ready('haul'), G = o.G
  G.tick(20 * 60)
  fly('haul', o)
  G.clear()
  assert.strictEqual(G.api.flyTimes(G.server, o.p), true)
  assert.strictEqual(G.told.filter(t => t.key == 'tender.time.line').length, 3)
  const E = world()
  assert.strictEqual(E.api.flyTimes(E.server, E.player('bob')), false)
})
test('no two cards ask for the same thing in the air', () => {
  const C = world().api.FLY_CARDS, sets = IDS.map(id => C[id].rules.concat(...C[id].phases.map(f => f.need.concat(f.never || []))).map(r => r[0]).filter((k, i, a) => a.indexOf(k) == i))
  sets.forEach((a, i) => sets.forEach((b, j) => { if (i < j) assert.ok(a.concat(b.filter(k => a.indexOf(k) < 0)).length - a.filter(k => b.indexOf(k) >= 0).length >= 3, IDS[i] + ' is like ' + IDS[j]) }))
})
test('a place of the craft is found in the world', () => {
  const G = world(), b = G.body({ x: 50, z: 9, size: [5, 3, 5] }), at = G.api.flyWorld(b, [b.plot[0] + 5, b.plot[1] + 1.5, b.plot[2] + 2.5])
  assert.deepStrictEqual(Array.from(at).map(v => Math.round(v * 10) / 10), [52.5, 65.5, 9])
  b.q = yaw(90)
  assert.ok(Math.abs(Math.abs(G.api.flyHead(b.q)) - 90) < 0.01 && Math.abs(G.api.flyTilt(roll(30)) - 30) < 0.01)
})

console.log(failed ? failed + ' failed' : 'all good')
process.exit(failed ? 1 : 0)
