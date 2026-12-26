// Quarters off the game: a small fake town is read, spoilt in every way a rule must catch, mended, compared, paid once.
// node tools/test_quarters.js [part of a name]
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '..', 'server', 'kubejs')
const read = f => fs.readFileSync(path.join(root, 'server_scripts', f), 'utf8')
const EN = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'dune', 'lang', 'en_us.json'), 'utf8'))
const only = process.argv[2]
let failed = 0
function test(name, fn) {
  if (only && name.indexOf(only) < 0) return
  try { fn(); console.log('ok   ' + name) } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.stack.split('\n').slice(0, 6).join('\n     ')) }
}
const same = (a, b, why) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), why)

// ---------- a flat world: sand up to y 63, feet at y 64 ----------
const EMPTY = /:(air|water|ladder|.*_carpet)$/
const high = (id, st) => EMPTY.test(id) || /open=true/.test(st) ? 0 : /_slab$/.test(id) ? 0.5 : /(fence|wall)$/.test(id) ? 1.5 : 1
const whole = id => !EMPTY.test(id) && !/(slab|fence|door)$/.test(id)
const PATHS = /:(stone_bricks|stone_brick_slab|red_carpet)$/

function game() {
  const G = { now: 1e6, ms: 0, ticks: 0, queue: [], commands: [], told: [], buttons: [], data: {}, world: {}, on: { tick: [], commands: [] }, players: [], colonies: [], away: () => false, reads: 0, council: {}, bumps: [], errors: [] }
  const key = (x, y, z) => x + ',' + y + ',' + z
  G.id = (x, y, z) => { const b = G.world[key(x, y, z)]; return b ? b.id : y <= 63 ? 'minecraft:sand' : 'minecraft:air' }
  G.put = (x, y, z, id, state) => { if (id == null) delete G.world[key(x, y, z)]; else G.world[key(x, y, z)] = { id: 'minecraft:' + id, state: state || '' } }
  G.fill = (x1, y1, z1, x2, y2, z2, id, state) => { for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) G.put(x, y, z, id, state) }
  const loaded = (x, z) => !G.away(x, z)
  const level = {
    dimension: 'minecraft:overworld', isLoaded: p => loaded(p.x, p.z),
    getBlock: (x, y, z) => {
      assert.ok(loaded(x, z), 'a chunk was loaded by the reading')
      G.reads++
      const st = (G.world[key(x, y, z)] || {}).state || '', id = G.id(x, y, z), text = 'Block{' + id + '}' + (st ? '[' + st + ']' : '')
      return { id: id, hasTag: t => t == 'minecolonies:pathblocks' && PATHS.test(id), blockState: { toString: () => text,
        getCollisionShape: () => ({ isEmpty: () => high(id, st) == 0, max: () => high(id, st) }), getFluidState: () => ({ isSource: () => id == 'minecraft:water' && st.indexOf('level=') < 0 }) } }
    },
    getHeight: (x, z) => { assert.ok(loaded(x, z), 'a chunk was loaded by the reading'); let y = 110; while (y > 0 && G.id(x, y - 1, z) == 'minecraft:air') y--; return y }
  }
  G.server = {
    persistentData: { getString: k => G.data[k] || '', putString: (k, v) => { assert.ok(Buffer.byteLength(v) < 65535, 'state too long'); G.data[k] = v } },
    getLevel: () => level, scheduleInTicks: (n, fn) => G.queue.push({ at: G.ticks + n, fn: fn }), getTickCount: () => G.ticks,
    runCommandSilent: c => { assert.ok(/run particle /.test(c), 'the world was touched: ' + c); G.commands.push(c) }
  }
  const text = (k, args) => ({ key: k, args: args || [], color() { return this }, append(o) { this.more = (this.more || []).concat([o]); return this } })
  const known = (k, args) => {
    const en = EN['dune.' + k]
    assert.ok(en !== undefined, 'missing text dune.' + k)
    const want = Math.max(0, ...(en.match(/%(\d)\$s/g) || []).map(x => Number(x[1])))
    assert.ok(want <= args.length, k + ' asks for ' + want + ' values and gets ' + args.length)
    args.forEach(a => assert.ok(a !== undefined && a !== null && ['undefined', 'null', 'NaN'].indexOf(String(a)) < 0, k + ' shows ' + a))
  }
  const ctx = {
    console: { info: () => {}, warn: m => { throw new Error(m) }, error: m => G.errors.push(m) },
    Date: { now: () => G.now + (G.ms ? G.clock += G.ms : 0) },
    Text: { translate: k => text(k), of: k => text(String(k)) },
    FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, CmsAxis: { Y: 'y' },
    TR: function (k) { const args = Array.prototype.slice.call(arguments, 1); known(k, args); return text(k, args) },
    ServerEvents: { tick: fn => G.on.tick.push(fn), commandRegistry: fn => G.on.commands.push(fn) },
    joueurs: () => G.players, routesPay: (p, n) => { p.paid += n },
    dvButton: (k, c, command) => { known(k, []); return { command: command } }, dvTellraw: (s, p, parts) => parts.forEach(b => { if (b.command) G.buttons.push(b.command) }),
    soundAt: () => {}, opsTime: s => String(Math.floor(s)), frontHigh: (l, x, z) => l.getHeight(x, z), cmsPoint: (s, dim, list) => { G.lights = list },
    enfClear: (l, a, b) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = Math.ceil(Math.hypot(d[0], d[1], d[2]) * 5)
      for (let k = 1; k < n; k++) if (whole(G.id(Math.floor(a[0] + d[0] * k / n), Math.floor(a[1] + d[1] * k / n), Math.floor(a[2] + d[2] * k / n)))) return false
      return true
    },
    councilHere: p => G.colonies.find(c => Math.abs(p.x - c.x) < 200) || null, councilRank: (c, p) => c.run.indexOf(p.username) >= 0,
    councilManagers: (s, c) => G.players.filter(p => c.run.indexOf(p.username) >= 0), councilKey: c => 'o#' + c.n, councilByKey: k => G.colonies.find(c => 'o#' + c.n == k) || null,
    councilTell: (s, c, parts) => G.players.filter(p => c.run.indexOf(p.username) >= 0).forEach(p => parts.forEach(t => p.tell(t))),
    councilTeam: c => c.team, councilData: () => G.council, councilState: (d, k) => d[k] || (d[k] = {}), councilKeep: () => {}, councilBump: (col, up) => G.bumps.push(up)
  }
  G.boot = () => {
    G.on = { tick: [], commands: [] }
    G.queue = []
    G.tree = {}
    G.api = vm.runInNewContext('(function () {' + read('dune_quarters_engine.js') + '\n' + read('dune_quarters.js') +
      '\n;return { QTR, QTR_PLANS, qtrClosed, qtrShare, qtrSteps, qtrEnough, qtrWind, qtrKind, qtrPay, qtrShares, qtrMem, qtrTimes, qtrLoad, qtrFacts, qtrThere } })()', ctx)
    const node = name => ({ name: name, kids: [], requires(f) { this.gate = f; return this }, executes(f) { this.run = f; return this }, then(k) { this.kids.push(k); return this } })
    G.on.commands.forEach(fn => fn({ commands: { literal: node }, register: n => { G.tree[n.name] = n } }))
  }
  G.player = (name, x) => {
    const p = { username: name, uuid: 'u-' + name, x: x || 0, y: 64, z: 0, level: level, server: G.server, paid: 0, told: [], tell: t => { p.told.push(t); G.told.push(t) } }
    G.players.push(p)
    return p
  }
  G.tick = n => {
    for (let k = 0; k < n; k++) {
      G.ticks++
      G.now += 50
      G.clock = 0
      const due = G.queue.filter(q => q.at <= G.ticks)
      G.queue = G.queue.filter(q => q.at > G.ticks)
      due.forEach(q => q.fn())
      G.on.tick.forEach(fn => fn({ server: G.server }))
    }
  }
  // types a command, and waits for the end of the reading unless told not to
  G.run = (p, line, ticks) => {
    let n = G.tree.dune_quarters
    line.split(' ').filter(w => w).forEach(w => { n = n.kids.find(k => k.name == w); assert.ok(n, 'no command: ' + line) })
    G.told = []
    G.buttons = []
    n.run({ source: { player: p } })
    G.tick(ticks || 2)
    if (!ticks) for (let i = 0; i < 4000 && Object.keys(G.api.qtrMem.jobs).length; i++) G.tick(1)
    if (!G.fails) same(G.errors, [])
  }
  G.state = () => JSON.parse(G.data.dune_quarters || '{"towns":{},"paid":[],"history":[]}')
  G.said = k => G.told.some(t => t.key == k)
  // the rules missed at the last reading: { rule: [faults] }
  G.bad = () => {
    const out = {}
    let at = null
    G.told.forEach(t => {
      const m = t.more || [], r = m.find(o => /^qtr\.r\./.test(o.key))
      if (r) { at = t.key == '- ' && m.some(o => o.key == 'cms.got') ? r.key.slice(6) : null; if (at) out[at] = [] }
      const w = m.find(o => /^qtr\.w\./.test(o.key))
      if (w) { G.last = w; assert.ok(m.some(o => o.key == 'qtr.where' || o.key == 'qtr.here'), 'a fault without a place'); if (at) out[at].push(w.key.slice(6)) }
    })
    return out
  }
  G.boot()
  return G
}

// ---------- a fake colony ----------
const pos = (x, y, z) => ({ getX: () => x, getY: () => y, getZ: () => z })
function colony(G, n, x, run) {
  const c = { n: n, x: x, run: run, team: 'team-' + n, list: [], folk: [], getCenter: () => pos(x, 64, 0), getDimension: () => ({ location: () => 'minecraft:overworld' }), getID: () => n,
    getServerBuildingManager: () => ({ getBuildings: () => ({ values: () => c.list.filter(b => !b.gone) }) }), getCitizenManager: () => ({ getCitizens: () => c.folk.filter(d => !d.gone) }) }
  // half: from the hut to the wall; tall: height; side: 1 the door looks south, -1 north
  c.hut = (type, hx, hz, o) => {
    o = o || {}
    const half = 2, up = 63 + (o.tall || 4), side = o.side || 1
    const b = { type: type, x: hx, z: hz, level: 1, getPosition: () => pos(b.x, 64, b.z), getBuildingLevel: () => b.level, getBuildingDisplayName: () => o.name || 'b.' + type,
      getBuildingType: () => ({ getTranslationKey: () => 'b.' + type, getRegistryName: () => ({ getPath: () => type }) }), getCorners: () => ({ getA: () => pos(b.x - half, 64, b.z - half), getB: () => pos(b.x + half, 70, b.z + half) }) }
    b.build = () => {
      G.fill(b.x - 2, 64, b.z - 2, b.x + 2, up, b.z + 2, 'mud_bricks')
      G.fill(b.x - 1, 64, b.z - 1, b.x + 1, up - 1, b.z + 1, null)
      G.put(b.x, 64, b.z, 'oak_planks')
      G.put(b.x, 64, b.z + 2 * side, 'oak_door', 'half=lower,open=false')
      G.put(b.x, 65, b.z + 2 * side, 'oak_door', 'half=upper,open=false')
    }
    b.raze = () => G.fill(b.x - 2, 64, b.z - 2, b.x + 2, up, b.z + 2, null)
    b.move = (nx, nz) => { b.raze(); b.x = nx; b.z = nz; b.build() }
    b.build()
    c.list.push(b)
    return b
  }
  c.man = (name, home, work, child) => { const d = { home: home, work: work, getName: () => name, getHomeBuilding: () => d.home || null, getWorkBuilding: () => d.work || null, isChild: () => !!child }; c.folk.push(d); return d }
  G.colonies.push(c)
  return c
}
// four homes, two loud trades, two fields, a tower at each end: every plan is met
function village(x, run, G) {
  G = G || game()
  const c = colony(G, G.colonies.length + 1, x || 0, run || ['Anna'])
  x = x || 0
  const T = { G: G, c: c }
  T.hall = c.hut('townhall', x, -20)
  T.homes = [0, 10, 24, 34].map((dx, i) => c.hut('residence', x + dx, 0, { name: 'House ' + (i + 1) }))
  T.smith = c.hut('blacksmith', x, 30, { side: -1 })
  T.saw = c.hut('sawmill', x + 10, 30, { side: -1 })
  T.farm = c.hut('farmer', x + 24, 30, { side: -1 })
  T.wood = c.hut('lumberjack', x + 34, 30, { side: -1 })
  T.works = [T.smith, T.saw, T.farm, T.wood]
  T.towers = [-12, 46].map(dx => c.hut('guardtower', x + dx, 10, { tall: 12 }))
  T.road = (i, id) => G.fill(x + [0, 10, 24, 34][i], 63, 3, x + [0, 10, 24, 34][i], 63, 27, id)
  T.basin = (dx, dz, roof) => { G.put(x + dx, 63, dz, 'water'); G.put(x + dx, 67, dz, roof == false ? null : 'oak_planks') }
  T.men = []
  T.homes.forEach((h, i) => { T.road(i, 'stone_bricks'); T.men.push(c.man('Man ' + i + 'a', h, T.works[i]), c.man('Man ' + i + 'b', h, T.works[i])); c.man('Child ' + i, h, null, true) })
  T.far = z => { T.farm.move(x + 24, z); T.wood.move(x + 34, z) }
  T.guards = T.towers.map((t, i) => c.man('Guard ' + i, t, t))
  T.basin(5, 6)
  T.basin(29, 6)
  return T
}
const start = () => { const T = village(); T.p = T.G.player('Anna'); return T }
const PLANS = ['ways', 'water', 'watch', 'smoke', 'ranks']
// how to spoil the town, the rule that must see it and what it must tell, how to mend it
const SPOIL = {
  ways: [
    ['two fields at the end of the world', T => T.far(95), T => T.far(30), 'near', 'way'],
    ['a wall without a gate', T => { T.G.fill(20, 64, -4, 38, 66, 4, 'mud_bricks'); T.homes[2].build(); T.homes[3].build() }, T => { T.G.fill(20, 64, -4, 38, 66, 4, null); T.homes[2].build(); T.homes[3].build() }, 'near', 'noway'],
    ['no street', T => [0, 1, 2, 3].forEach(i => T.road(i, null)), T => [0, 1, 2, 3].forEach(i => T.road(i, 'stone_bricks')), 'street', 'bare']
  ],
  water: [
    ['a dry well', T => { T.G.put(5, 63, 6, null); T.G.put(29, 63, 6, null) }, T => { T.basin(5, 6); T.basin(29, 6) }, 'wet', 'dry'],
    ['a basin in the sun', T => { T.basin(5, 6, false); T.basin(29, 6, false) }, T => { T.basin(5, 6); T.basin(29, 6) }, 'wet', 'sun'],
    ['running water', T => [5, 29].forEach(x => T.G.put(x, 63, 6, 'water', 'level=3')), T => { T.basin(5, 6); T.basin(29, 6) }, 'wet', 'dry'],
    ['a basin at each door', T => { T.G.put(5, 63, 6, null); T.G.put(29, 63, 6, null); [[-3, 4], [13, 4], [27, 4], [37, 4]].forEach(b => T.basin(b[0], b[1])) }, T => { [[-3, 4], [13, 4], [27, 4], [37, 4]].forEach(b => { T.G.put(b[0], 63, b[1], null); T.G.put(b[0], 67, b[1], null) }); T.basin(5, 6); T.basin(29, 6) }, 'basins', 'basin']
  ],
  watch: [
    ['a tower without a guard', T => { T.guards[1].work = null }, T => { T.guards[1].work = T.towers[1] }, 'posts', 'unmanned'],
    ['two towers side by side', T => T.towers[1].move(-2, 12), T => T.towers[1].move(46, 10), 'posts', 'close'],
    ['a wall between the towers', T => T.G.fill(17, 64, -30, 17, 90, 60, 'mud_bricks'), T => { T.G.fill(17, 64, -30, 17, 90, 60, null) }, 'linked', 'alone'],
    ['homes behind a cliff', T => T.G.fill(-8, 64, -6, 42, 85, -6, null) || T.G.fill(-5, 64, 4, 40, 90, 4, 'sandstone') || T.G.fill(-5, 64, -5, -5, 90, 4, 'sandstone') || T.G.fill(39, 64, -5, 39, 90, 4, 'sandstone'),
      T => { T.G.fill(-5, 64, 4, 40, 90, 4, null); T.G.fill(-5, 64, -5, -5, 90, 4, null); T.G.fill(39, 64, -5, 39, 90, 4, null) }, 'seen', 'blind']
  ],
  smoke: [
    ['a forge under the windows', T => T.smith.move(0, 9), T => T.smith.move(0, 30), 'apart', 'smoke'],
    ['a sawmill alone', T => T.saw.move(60, 60), T => T.saw.move(10, 30), 'gather', 'lone'],
    ['trades too far to walk', T => { T.smith.move(0, 120); T.saw.move(10, 120) }, T => { T.smith.move(0, 30); T.saw.move(10, 30) }, 'haul', 'noway']
  ],
  ranks: [
    ['two ranks in two homes', T => { T.men[0].home = T.homes[2]; T.men[4].home = T.homes[0]; T.men[2].home = T.homes[3]; T.men[6].home = T.homes[1] }, T => { T.men[0].home = T.homes[0]; T.men[4].home = T.homes[2]; T.men[2].home = T.homes[1]; T.men[6].home = T.homes[3] }, 'pure', 'mixed'],
    ['one home in two', T => { [2, 3].forEach(i => { T.men[i].home = T.homes[2] }); [4, 5].forEach(i => { T.men[i].home = T.homes[1] }) }, T => { [2, 3].forEach(i => { T.men[i].home = T.homes[1] }); [4, 5].forEach(i => { T.men[i].home = T.homes[2] }) }, 'beside', 'stranger'],
    ['a stranger before the hall', T => { [2, 3].forEach(i => { T.men[i].home = T.homes[2] }); [4, 5].forEach(i => { T.men[i].home = T.homes[1] }) }, T => { [2, 3].forEach(i => { T.men[i].home = T.homes[1] }); [4, 5].forEach(i => { T.men[i].home = T.homes[2] }) }, 'hall', 'hall']
  ]
}

// ---------- each plan, won and lost ----------
PLANS.forEach(id => SPOIL[id].forEach(s => test(id + ': ' + s[0] + ' is seen, mended, accepted', () => {
  const T = start(), G = T.G, p = T.p
  s[1](T)
  G.run(p, 'take ' + id)
  assert.ok(G.said('qtr.not_ready'), 'told what is missing')
  let bad = G.bad()
  assert.ok(bad[s[3]], s[3] + ' was not seen: ' + JSON.stringify(bad))
  assert.ok(bad[s[3]].indexOf(s[4]) >= 0, 'expected ' + s[4] + ': ' + JSON.stringify(bad))
  assert.ok(G.lights.length > 0, 'the fault is shown')
  G.run(p, 'submit')
  assert.ok(G.said('qtr.refused'))
  assert.strictEqual(p.paid, 0)
  s[2](T)
  G.run(p, 'measure')
  same(G.bad(), {})
  assert.ok(G.said('qtr.ready') && G.said('qtr.against_first'))
  G.run(p, 'submit')
  assert.ok(G.said('qtr.accepted'), Object.keys(G.bad()).join())
  assert.strictEqual(p.paid, G.api.qtrPay(id))
  assert.strictEqual(G.bumps.length, 1)
  same(G.state().towns['o#1'].done, { [id]: 1 })
})))

test('a trade too far, with a street: the steps are told', () => {
  const T = start(), G = T.G
  T.smith.move(0, 81)
  T.saw.move(10, 81)
  G.run(T.p, 'take smoke')
  same(G.bad().haul, ['way', 'way', 'way', 'way'])
  assert.ok(G.last.args[3] > 71 && G.last.args[3] < 82, 'steps ' + G.last.args[3])
})
test('the five plans, one after the other, in one town', () => {
  const T = start(), G = T.G
  PLANS.forEach(id => { SPOIL[id][0][1](T); G.run(T.p, 'take ' + id); SPOIL[id][0][2](T); G.run(T.p, 'submit'); assert.ok(G.said('qtr.accepted'), id + JSON.stringify(G.bad())) })
  assert.strictEqual(T.p.paid, PLANS.reduce((n, id) => n + G.api.qtrPay(id), 0))
  same(G.bumps.map(b => Object.keys(b)[0]), ['trade', 'water', 'order', 'health', 'trade'])
  G.run(T.p, '')
  same(G.buttons, ['/dune_quarters measure'])
})

// ---------- the honest measure ----------
test('what moves nothing in the world: only looks and lights', () => {
  const T = start(), G = T.G, before = JSON.stringify(G.world)
  PLANS.forEach(id => { G.run(T.p, 'test ' + id); G.run(T.p, 'measure'); G.run(T.p, 'drop sure') })
  assert.strictEqual(JSON.stringify(G.world), before)
})
test('water inside a home does not count', () => {
  const T = start(), G = T.G
  T.G.put(5, 63, 6, null)
  T.G.put(29, 63, 6, null)
  T.homes.forEach(h => G.put(h.x + 1, 63, h.z, 'water'))
  G.run(T.p, 'take water')
  same(G.bad().wet, ['dry', 'dry', 'dry', 'dry'])
})
test('a raised street, stairs, slabs and a ladder are walked', () => {
  const T = start(), G = T.G
  // a wall across the four roads, passed by a slab and a block, or by a ladder
  G.fill(-30, 64, 15, 60, 65, 15, 'sandstone')
  G.fill(-30, 64, 14, 60, 64, 14, 'sandstone')
  G.fill(-30, 64, 13, 60, 64, 13, 'oak_slab', 'type=bottom')
  G.fill(-30, 64, 16, 60, 65, 16, 'ladder')
  G.run(T.p, 'take ways')
  assert.strictEqual(G.bad().near, undefined)
  G.fill(-90, 64, 15, 120, 66, 15, 'sandstone')
  G.run(T.p, 'measure')
  assert.ok(G.bad().near)
})
test('a fence stops the way, a door does not', () => {
  const T = start(), G = T.G
  G.fill(-90, 64, 15, 130, 64, 15, 'oak_fence')
  G.run(T.p, 'take ways')
  same(G.bad().near.slice(0, 1), ['noway'])
  ;[0, 10, 24, 34].forEach(x => { G.put(x, 64, 15, 'oak_door', 'open=false'); G.put(x, 65, 15, 'oak_door', 'open=false') })
  G.run(T.p, 'measure')
  same(G.bad(), {})
})
test('a place that is not loaded is said, never judged', () => {
  const T = start(), G = T.G
  G.away = (x, z) => x >= 48 && z >= 0
  T.towers[1].move(52, 10)
  G.run(T.p, 'take watch')
  assert.ok(G.told.some(t => (t.more || []).some(o => o.key == 'qtr.w.unread')))
  assert.strictEqual((G.bad().posts || []).indexOf('unmanned'), -1)
  G.away = () => false
  G.run(T.p, 'measure')
  same(G.bad(), {})
})
test('half of the town out of sight: no first reading, no plan accepted', () => {
  const T = start(), G = T.G
  G.away = x => x >= 16
  G.run(T.p, 'take ways')
  const bad = G.bad()
  assert.ok(bad.read && bad.read.indexOf('unread') >= 0)
  assert.strictEqual(G.state().towns['o#1'].cur.first, null)
  G.away = () => false
  G.run(T.p, 'submit')
  assert.ok(!G.said('qtr.accepted'), 'the first reading is never the last')
  G.run(T.p, 'submit')
  assert.ok(G.said('qtr.already'))
})
test('chunks that go between two ticks: nothing breaks, nothing is loaded', () => {
  const T = start(), G = T.G
  G.run(T.p, 'take ways', 4)
  G.away = x => x >= 16
  G.tick(400)
  same(G.errors, [])
  same(Object.keys(G.api.qtrMem.jobs), [])
})
test('the work is spread over the ticks', () => {
  const T = start(), G = T.G
  G.ms = 3
  G.run(T.p, 'take ways', 2)
  let most = 0, ticks = 0
  while (Object.keys(G.api.qtrMem.jobs).length && ticks < 5000) { const n = G.reads; G.tick(1); most = Math.max(most, G.reads - n); ticks++ }
  assert.ok(ticks > 10, ticks + ' ticks')
  assert.ok(most < 2500, most + ' blocks read in a tick')
})
test('nothing is read when nobody asks', () => {
  const T = start(), G = T.G
  G.run(T.p, 'take ways')
  const n = G.reads
  G.tick(2000)
  assert.strictEqual(G.reads, n)
})

// ---------- small, empty, big ----------
test('an empty colony: every plan is closed, with the reason', () => {
  const G = game(), p = G.player('Anna')
  colony(G, 1, 0, ['Anna'])
  G.run(p, '')
  same(G.buttons, ['/dune_quarters measure'])
  const why = G.told.map(t => (t.more || []).map(o => o.key).find(k => /^qtr\.closed/.test(k))).filter(k => k)
  same(why, ['qtr.closed.walkers', 'qtr.closed.homes', 'qtr.closed.homes', 'qtr.closed.loud', 'qtr.closed.residences'])
  PLANS.forEach(id => { G.run(p, 'take ' + id); assert.ok(!G.state().towns['o#1'] || !G.state().towns['o#1'].cur, id) })
  G.run(p, 'measure')
  assert.ok(G.said('qtr.free'))
  PLANS.forEach(id => { G.run(p, 'test ' + id); G.run(p, 'submit'); G.run(p, 'submit'); assert.ok(G.said('qtr.refused') || G.said('qtr.not_ready'), id); assert.strictEqual(p.paid, 0); G.run(p, 'drop sure') })
})
test('a colony of three: three plans can be won', () => {
  const G = game(), p = G.player('Anna'), c = colony(G, 1, 0, ['Anna'])
  c.hut('townhall', 0, -20)
  const a = c.hut('residence', 0, 0), b = c.hut('residence', 10, 0), f = c.hut('farmer', 0, 20, { side: -1 }), w = c.hut('builder', 10, 20, { side: -1 })
  c.man('A', a, f); c.man('B', a, w); c.man('C', b, w)
  const t = [c.hut('guardtower', -14, 0, { tall: 12 }), c.hut('guardtower', 24, 0, { tall: 12 })]
  t.forEach((x, i) => c.man('G' + i, x, x))
  ;['ways', 'water', 'watch'].forEach(id => assert.strictEqual(G.api.qtrClosed(id, G.api.qtrFacts(c, () => true)), null))
  G.run(p, 'take ways')
  G.fill(0, 63, 3, 0, 63, 17, 'stone_bricks')
  G.fill(10, 63, 3, 10, 63, 17, 'stone_bricks')
  G.fill(0, 63, 10, 10, 63, 10, 'stone_bricks')
  G.run(p, 'submit')
  assert.ok(G.said('qtr.accepted'), JSON.stringify(G.bad()))
  G.run(p, 'take water')
  G.put(5, 63, 5, 'water')
  G.put(5, 66, 5, 'oak_slab')
  G.run(p, 'submit')
  assert.ok(G.said('qtr.accepted'), JSON.stringify(G.bad()))
  G.run(p, 'take watch')
  G.run(p, 'submit')
  assert.ok(G.said('qtr.already'), JSON.stringify(G.bad()))
})
test('the steps and the share follow the town and the players', () => {
  const A = game().api
  same([4, 40, 84, 300].map(A.qtrSteps), [50, 68, 90, 90])
  same([1, 2, 3, 4, 9].map(A.qtrShare), [70, 75, 80, 80, 80])
  same([[1, 2], [2, 2], [2, 3], [3, 4], [6, 10], [7, 10]].map(x => A.qtrEnough(x[0], x[1], 70)), [false, true, true, true, false, true])
  same([[10, 0], [10, 10], [0, 10], [-10, 10], [-10, 0], [-10, -10], [0, -10], [10, -10]].map(d => A.qtrWind({ x: 0, z: 0 }, { x: d[0], z: d[1] })), ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'])
})
test('a big town: the reading ends and the state stays short', () => {
  const T = start(), G = T.G
  for (let i = 0; i < 40; i++) { const h = T.c.hut('residence', 60 + (i % 8) * 8, -60 + Math.floor(i / 8) * 9); for (let k = 0; k < 4; k++) T.c.man('X' + i + k, h, T.works[k]) }
  const t0 = Date.now()
  G.run(T.p, 'take ways')
  assert.ok(!Object.keys(G.api.qtrMem.jobs).length, 'still reading')
  assert.ok(G.data.dune_quarters.length < 4000)
  if (process.env.DEBUG) console.log('     ', G.ticks, 'ticks', Date.now() - t0, 'ms', G.reads, 'blocks')
})

// ---------- two readings ----------
test('two layouts are compared on every figure, against the first or against the one kept', () => {
  const T = start(), G = T.G
  T.farm.move(24, 60)
  G.run(T.p, 'take ways')
  T.farm.move(24, 45)
  G.run(T.p, 'measure')
  assert.ok(G.said('qtr.against_first'))
  const way = G.told.find(t => t.key == 'qtr.fig.way').args[0].split(' > ').map(Number)
  assert.ok(way[0] > way[1], way.join())
  G.run(T.p, 'keep')
  assert.ok(G.said('qtr.kept'))
  T.farm.move(24, 60)
  G.run(T.p, 'measure')
  assert.ok(G.said('qtr.against_kept'))
  const back = G.told.find(t => t.key == 'qtr.fig.way').args[0].split(' > ').map(Number)
  same(back, [way[1], way[0]])
  G.run(T.p, 'measure')
  G.run(T.p, 'keep')
  G.run(T.p, 'measure')
  assert.strictEqual(G.told.filter(t => /^qtr\.fig/.test(t.key)).length, 0, 'nothing moved, nothing told')
})
test('nothing to keep before a reading, nothing to submit or drop without a plan', () => {
  const T = start(), G = T.G
  G.run(T.p, 'keep')
  assert.ok(G.said('qtr.nothing'))
  G.run(T.p, 'submit')
  assert.ok(G.said('qtr.none'))
  G.run(T.p, 'drop sure')
  assert.ok(G.said('qtr.none'))
})

// ---------- cheats ----------
test('a town already so is paid a quarter and moves no gauge', () => {
  const T = start(), G = T.G
  G.run(T.p, 'take ways')
  assert.ok(G.said('qtr.ready'))
  G.run(T.p, 'submit')
  assert.ok(G.said('qtr.already'))
  assert.strictEqual(T.p.paid, Math.floor(G.api.qtrPay('ways') / 4))
  assert.strictEqual(G.bumps.length, 0)
})
test('sending people away does not win: the count at the first reading is kept, also after a drop', () => {
  const T = start(), G = T.G
  T.farm.move(24, 95)
  T.wood.move(34, 95)
  G.run(T.p, 'take ways')
  T.men.slice(4).forEach(d => { d.home = null })
  G.run(T.p, 'submit')
  assert.ok(G.bad().walkers)
  G.run(T.p, 'drop sure')
  G.run(T.p, 'take ways')
  G.run(T.p, 'submit')
  assert.ok(G.bad().walkers, 'dropping does not lower the count')
  assert.strictEqual(T.p.paid, 0)
})
test('a plan already accepted must hold while the next is made', () => {
  const T = start(), G = T.G
  SPOIL.water[0][1](T)
  G.run(T.p, 'take water')
  SPOIL.water[0][2](T)
  G.run(T.p, 'submit')
  T.smith.move(0, 9)
  G.run(T.p, 'take smoke')
  T.smith.move(0, 30)
  G.put(5, 63, 6, null)
  G.put(29, 63, 6, null)
  G.run(T.p, 'submit')
  same(Object.keys(G.bad()), ['hold'])
  T.basin(5, 6)
  T.basin(29, 6)
  G.run(T.p, 'submit')
  assert.ok(G.said('qtr.accepted'))
})
test('paid once: same colony, same team, same player', () => {
  const T = start(), G = T.G
  const win = (T2, p) => { T2.far(95); G.run(p, 'test ways'); T2.far(30); G.run(p, 'submit'); assert.ok(G.said('qtr.accepted'), JSON.stringify(G.bad())) }
  win(T, T.p)
  const once = T.p.paid
  assert.ok(once > 0)
  win(T, T.p)
  assert.strictEqual(T.p.paid, once, 'same colony')
  // a second colony of the same team, then of another team with the same player
  const U = village(1000, ['Anna', 'Ben'], G)
  U.c.team = 'team-1'
  T.p.x = 1000
  win(U, T.p)
  assert.strictEqual(T.p.paid, once, 'same team')
  const V = village(2000, ['Anna', 'Ben'], G), ben = G.player('Ben', 2000)
  T.p.x = 2000
  win(V, T.p)
  assert.strictEqual(T.p.paid, once, 'same player')
  assert.strictEqual(ben.paid, Math.floor(once / 2), 'the newcomer has their share, no more')
})

// ---------- players, rights, restarts ----------
test('two managers: the share asked is higher, the pay is split, a visitor does nothing', () => {
  const T = village(0, ['Anna', 'Ben']), G = T.G, a = G.player('Anna'), b = G.player('Ben'), v = G.player('Zed')
  G.run(v, 'take ways')
  assert.ok(G.said('council.no_colony'))
  T.far(95)
  G.run(a, 'take ways')
  assert.strictEqual(G.state().towns['o#1'].cur.n, 2)
  T.far(30)
  G.run(b, 'submit')
  assert.ok(G.said('qtr.accepted'))
  same([a.paid, b.paid, v.paid], [100, 100, 0].map(n => n ? Math.floor(G.api.qtrPay('ways') / 2) : 0))
})
test('two clicks: one reading at a time', () => {
  const T = start(), G = T.G
  G.ms = 3
  G.run(T.p, 'take ways', 2)
  G.run(T.p, 'measure', 2)
  assert.ok(G.said('qtr.busy'))
  G.run(T.p, 'drop sure', 2)
  assert.ok(G.said('qtr.busy'))
})
test('a restart in the middle of a reading: the plan is kept, the next reading is the first', () => {
  const T = start(), G = T.G
  G.ms = 3
  T.far(95)
  G.run(T.p, 'take ways', 3)
  assert.ok(Object.keys(G.api.qtrMem.jobs).length)
  G.boot()
  G.tick(50)
  assert.strictEqual(G.state().towns['o#1'].cur.id, 'ways')
  G.run(T.p, 'submit')
  assert.ok(G.said('qtr.not_ready') && G.state().towns['o#1'].cur.first)
  T.far(30)
  G.boot()
  G.run(T.p, 'submit')
  assert.ok(G.said('qtr.accepted'))
  assert.strictEqual(T.p.paid, G.api.qtrPay('ways'))
})
test('everybody leaves during a reading: it is dropped, nothing is lost', () => {
  const T = start(), G = T.G
  G.run(T.p, 'take ways', 3)
  G.players = []
  G.tick(5)
  same(Object.keys(G.api.qtrMem.jobs), [])
  G.players = [T.p]
  G.run(T.p, 'measure')
  assert.ok(G.said('qtr.ready'))
})
test('a fault inside the reading is told, the plan stays', () => {
  const T = start(), G = T.G
  G.fails = true
  G.run(T.p, 'take ways', 2)
  const id = G.id
  G.server.getLevel = null
  T.c.hut('residence', 0, 0)
  G.away = () => { throw new Error('boom') }
  G.tick(5)
  assert.ok(G.said('qtr.stopped') && G.errors.length)
  assert.strictEqual(G.state().towns['o#1'].cur.id, 'ways')
})
test('the time is counted while a manager is there, and told to the operators', () => {
  const T = start(), G = T.G
  T.far(95)
  G.run(T.p, 'take ways')
  G.tick(1200)
  const sec = G.state().towns['o#1'].cur.sec
  assert.ok(sec > 50 && sec < 70, 'seconds ' + sec)
  T.p.x = 900
  G.tick(1200)
  assert.strictEqual(G.state().towns['o#1'].cur.sec, sec, 'away: not counted')
  T.p.x = 0
  T.far(30)
  G.run(T.p, 'measure')
  G.run(T.p, 'submit')
  same(G.state().history[0].log.map(l => l.step), ['design', 'build'])
  assert.strictEqual(G.api.qtrTimes(G.server, T.p), true)
})
test('the commands for the tests are for the operators', () => {
  const G = game(), n = G.tree.dune_quarters
  n.kids.forEach(k => assert.strictEqual(!!k.gate && k.gate({ hasPermission: () => false }) === false, ['test', 'reset'].indexOf(k.name) >= 0, k.name))
})
test('no plan announces more than the hour it was counted at', () => {
  const P = game().api.QTR_PLANS
  same(Object.keys(P).map(id => P[id].min.reduce((a, b) => a + b, 0)), [51, 23, 54, 48, 50])
})

if (failed) { console.log(failed + ' failed'); process.exit(1) }
console.log('all the plans of the town hold')
