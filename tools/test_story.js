// The operations of every chapter, played from end to end on a small false world: node tools/test_story.js
// Every way is finished by what players do (walk, hand in, place, fight, open, calm), never by a skip; then the same ways are
// abandoned, cut by a restart, by an empty server and by a disconnection, and nothing may stay in the world.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const kube = path.join(__dirname, '..', 'server', 'kubejs'), scripts = path.join(kube, 'server_scripts')
const src = name => fs.readFileSync(path.join(scripts, name), 'utf8').replace(/\r/g, '')
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'))
const lang = read(path.join(kube, 'assets', 'dune', 'lang', 'en_us.json'))
const stories = fs.readdirSync(scripts).filter(f => /^dune_story_.*\.js$/.test(f)).sort()
const voyages = src('dune_voyages.js'), planets = voyages.slice(voyages.indexOf('const DV_PLANETS = {'), voyages.indexOf('\n}', voyages.indexOf('const DV_PLANETS = {')) + 2)

// ---------- the false world: it outlives a restart, the scripts do not ----------
function newWorld(find) {
  const w = { now: 1e12, blocks: {}, mobs: [], players: [], saved: {}, unloaded: false, find, deeds: [], missing: {}, paid: 0, cmds: 0, asked: {} }
  w.key = (d, x, y, z) => [d, x, y, z].join('|')
  return w
}
function mob(w, dim, type, x, y, z, tags) {
  const m = { uuid: 'm' + w.now + (w.born = (w.born || 0) + 1), type, x, y, z, dim, alive: true, order: 'hold', target: null, driver: null, nbt: null, ejectPassengers: () => { m.driver = null }, getControllingPassenger: () => m.driver,
    getPassengers: () => ({ isEmpty: () => !m.driver }), teleportTo: (a, b, c) => { m.x = a; m.y = b; m.z = c },
    getTags: () => ({ contains: t => tags.indexOf(t) >= 0 }), isAlive: () => m.alive, discard: () => { m.alive = false; w.mobs.splice(w.mobs.indexOf(m), 1) },
    frontOrderName: () => m.order, frontOrder: (o, a, b, c) => { m.order = o; if (o == 'attack') { m.x = a; m.z = c } },
    getTarget: () => m.target, setTarget: t => { m.target = t }, distanceToEntity: p => p.dim == m.dim ? Math.hypot(p.x - m.x, p.z - m.z) : 1e9, tags }
  w.mobs.push(m)
  return m
}
function player(w, name) {
  const p = { username: name, uuid: 'u-' + name, dim: 'dune:arrakis', x: 0, y: 65, z: 0, alive: true, sneak: false, hand: 'minecraft:air', bag: {}, told: [],
    isAlive: () => p.alive, isCreative: () => false, isSpectator: () => false, isCrouching: () => p.sneak, isPassenger: () => false, onGround: () => false /* no recall of a lost friend here: test_follow.js plays it */, tell: m => p.told.push(m), setStatusMessage: () => {},
    get level() { return { dimension: p.dim } }, get mainHandItem() { return { id: p.hand } } }
  w.players.push(p)
  return p
}
function text(w, key, args) {
  const full = 'dune.' + key
  if (!lang[full]) w.missing[full] = 'missing'
  else if ((lang[full].match(/%(\d\$)?s/g) || []).length > args.length) w.missing[full] = args.length + ' arguments'
  const t = { key, color: () => t, args }
  return t
}
function boot(w) {
  const on = {}, late = []
  const hook = name => (a, b) => { (on[name] = on[name] || []).push(b ? { type: a, fn: b } : { fn: a }) }
  const level = dim => ({
    dimension: dim, isLoaded: pos => !w.unloaded && !(w.edge !== undefined && pos && pos.x > w.edge), getHeight: () => 65,
    getBlock: (x, y, z) => ({ x, y, z, forced: w.edge !== undefined && x > w.edge ? w.forced = (w.forced || 0) + 1 : 0, id: w.blocks[w.key(dim, x, y, z)] || (y < 65 ? (w.water ? 'minecraft:water' : 'dune:sand') : 'minecraft:air'), level: { dimension: dim },
      entity: w.full && w.full[w.key(dim, x, y, z)] ? {} : null, getInventory: () => ({ getSlots: () => 1, getStackInSlot: () => ({ isEmpty: () => false }) }),
      blockState: { canBeReplaced: () => y >= 65 && (w.blocks[w.key(dim, x, y, z)] || 'minecraft:air') == 'minecraft:air' } }),
    getEntities: () => w.mobs.filter(m => m.dim == dim), getUncachedNoiseBiome: (x, y, z) => ({ getRegisteredName: () => w.biome ? w.biome(x * 4, z * 4) : 'dune:rock' }),
    findNearestMapStructure: (tag, at) => { w.asked[tag] = dim; const apart = 700 + 600 * Object.keys(w.asked).indexOf(tag); return w.find ? { getX: () => at.x + apart, getZ: () => at.z + 700 } : null }
  })
  const run = cmd => {
    w.cmds++
    if (/summon minecraft:item /.test(cmd)) w.items = (w.items || 0) + 1
    let m = cmd.match(/^execute in (\S+) run (.*)$/), dim = m ? m[1] : '', c = m ? m[2] : cmd
    if (w.unloaded) return
    if (m = c.match(/^setblock (\S+) (\S+) (\S+) ([a-z_:]+)/)) {
      const k = w.key(dim, m[1], m[2], m[3])
      assert(!/undefined|NaN/.test(c), c)
      if (/ keep$/.test(c) && w.blocks[k]) return
      if (m[4] == 'minecraft:air') delete w.blocks[k]
      else w.blocks[k] = m[4]
    } else if (m = c.match(/^summon dune_(?:creatures|vehicles):(\S+) (\S+) (\S+) (\S+) \{Tags:\[([^\]]*)\]/)) {
      assert(!/undefined|NaN/.test(c), c)
      mob(w, dim, m[1], +m[2], +m[3], +m[4], m[5].replace(/"/g, '').split(','))
    }
  }
  const s = { persistentData: { getString: k => w.saved[k] || '', putString: (k, v) => { w.saved[k] = v }, getInt: k => k == 'dune_front_soldiers' ? 0 : 1 }, getLevel: level, runCommandSilent: run,
    tell: () => {}, scheduleInTicks: (n, fn) => late.push(fn), getTickCount: () => 7, get tickCount() { return Math.floor(w.now / 50) } }
  const chain = new Proxy(function () {}, { get: () => chain, apply: () => chain })
  const box = { Math, Object, JSON, Array, String, Number, console: { info() {}, warn: x => assert.fail(x) }, Date: { now: () => w.now },
    TR: (k, ...a) => text(w, k, a), TO: (k, ...a) => (text(w, k, a), { translate: k }), TJ: k => (text(w, k, []), '{}'),
    joueurs: () => w.players.slice(), playerNamed: (_, n) => w.players.find(p => p.username == n) || null, soundAt() {}, frontGive: (_, p, n) => { w.paid += n }, addRep() {},
    warGet: () => ({ aim: { atreides: 25, harkonnen: 25, corrino: 25, fremen: 25 }, pool: { atreides: 9, harkonnen: 9, corrino: 9, fremen: 9 } }), warPut() {},
    dvButton: k => text(w, k, []), dvTellraw() {}, dvCount: (p, i) => p.bag[i] || 0, dvTake: (p, i, n) => { assert((p.bag[i] || 0) >= n, 'took what was not there: ' + i); p.bag[i] -= n },
    dvTravelOpen: () => true, dvShut: (_, k) => k == w.shut, frontPlayerCount: () => w.players.length, difficultyName: () => 'standard', Item: { of: i => ({ getHoverName: () => i }) },
    FrontPos: function (x) { this.x = x }, CampHeightmap: {}, ArkPos: function (x, y, z) { this.x = x; this.z = z }, ArkRegistries: {}, ArkRL: { parse: x => x }, ArkTagKey: { create: (_, x) => x },
    eraDeed: (_, d) => w.deeds.push(d), eraShows: () => true,
    BlockEvents: { rightClicked: hook('click'), placed: hook('placed'), broken: hook('broken') }, EntityEvents: { death: hook('death') }, PlayerEvents: { loggedIn: hook('login') },
    ItemEvents: { entityInteracted: hook('talk') }, ServerEvents: { tick: hook('tick'), commandRegistry() {} } }
  vm.createContext(box)
  vm.runInContext(planets + '\n' + ['dune_eras_engine.js', 'dune_ops_engine.js'].concat(stories, ['dune_follow.js', 'dune_ops.js', 'dune_ops_acts.js']).map(src).join('\n') +
    '\nthis.X = { OPS, OPS_PLACES, CHAPTERS, DV_PLANETS, opsLoad, opsNow, opsReach, opsOrigin, opsStartCmd, opsGiveCmd, opsStopCmd, opsOperator, opsLoads, opsMissing, opsCard, opsAround, m3Shows, m3Dir, m3Work }', box)
  const g = { w, s, X: box.X, on }
  g.flush = () => { while (late.length) late.shift()() }
  g.second = n => { for (let i = 0; i < (n || 1); i++) { w.now += 1000; on.tick.forEach(h => h.fn({ server: s })); g.flush() } }
  g.run = () => g.X.opsLoad(s).run
  g.kill = (m, by) => { m.alive = false; w.mobs.splice(w.mobs.indexOf(m), 1); m.server = s; m.getTags = () => ({ contains: t => m.tags.indexOf(t) >= 0 }); on.death.filter(h => !h.type).forEach(h => h.fn({ entity: m, source: { player: by === undefined ? w.players[0] : by } })) }
  g.fall = p => { p.getTags = () => ({ contains: () => false }); p.server = s; on.death.forEach(h => h.fn({ entity: p })) }
  g.click = (p, x, y, z) => {
    let stopped = false
    const e = { player: p, server: s, hand: 'MAIN_HAND', block: level(p.dim).getBlock(x, y, z), cancel: () => { stopped = true } }
    on.click.forEach(h => { if (!stopped) h.fn(e) })
  }
  g.talk = (p, m) => on.talk.forEach(h => h.fn({ player: p, server: s, hand: 'MAIN_HAND', target: m, cancel() {} }))
  g.place = (p, id, x, y, z) => { w.blocks[w.key(p.dim, x, y, z)] = id; on.placed.forEach(h => h.fn({ player: p, server: s, block: { id, x, y, z, level: { dimension: p.dim } } })) }
  return g
}
const goTo = (p, at) => { p.dim = at.dim; p.x = at.x; p.z = at.z }
const BLOCK = { _bed: 'minecraft:red_bed', furnace: 'minecraft:furnace', ladder: 'minecraft:ladder', campfire: 'minecraft:campfire', chest: 'minecraft:chest', _rod: 'minecraft:lightning_rod', brass_casing: 'create:brass_casing',
  lantern: 'minecraft:lantern', _banner: 'minecraft:red_banner', iron_bars: 'minecraft:iron_bars', _wall: 'minecraft:sandstone_wall', cauldron: 'minecraft:cauldron', bookshelf: 'minecraft:bookshelf',
  _fence: 'minecraft:oak_fence', _slab: 'minecraft:oak_slab', glass: 'minecraft:glass', fluid_pipe: 'create:fluid_pipe' }

// What the players do during one step. until: stops there, the step begun but not over.
function play(g, p, run, until) {
  const { X, w } = g, step = X.opsNow(run), at = run.places[step.place]
  const same = () => { const r = g.run(); return !!r && r.num == run.num && r.step == run.step }
  const foes = () => w.mobs.filter(m => m.tags.indexOf('dop_foe') >= 0)
  const fight = () => foes().forEach(m => g.kill(m))
  let guard = 0
  if (step.kind == 'go' && until) { goTo(p, { dim: at.dim, x: at.x + 900, z: at.z }); g.second(2); return }
  if (step.from && step.kind != 'escort') goTo(p, run.places[step.from])
  else if (step.kind != 'escort') goTo(p, at)
  if (step.kind == 'give') {
    X.opsMissing(run).forEach(i => { p.bag[i[0]] = (p.bag[i[0]] || 0) + i[1] })
    if (until) { g.second(2); return }
    X.opsGiveCmd(g.s, p)
  } else if (step.kind == 'build') {
    for (let i = 0; i < step.count && same(); i++) { if (until && i == step.count - 1) return; g.place(p, BLOCK[step.block], at.x + i, 70, at.z + 3) }
    g.second()
  } else if (step.kind == 'use' || step.kind == 'search') {
    g.second(2)
    const caches = g.run().caches
    assert.strictEqual(caches.at.length, step.caches, run.id + ' ' + step.id + ': marks')
    assert.strictEqual(new Set(caches.at.map(String)).size, step.caches, 'two marks on one spot')
    if (until) return
    p.sneak = !!step.sneak
    if (step.item) { p.hand = step.item; p.bag[step.item] = (p.bag[step.item] || 0) + step.caches }
    caches.at.slice().reverse().forEach(c => { if (same()) g.click(p, c[0], c[1], c[2]) })
    p.sneak = false
    g.second()
  } else if (step.kind == 'carry') {
    g.second(2)
    while (same() && guard++ < 40) {
      goTo(p, run.places[step.from])
      g.second(6)
      const now = g.run(), i = now.caches.at.findIndex((c, k) => now.used.indexOf(k) < 0)
      // after a restart the load is still in the arms
      if (now.carry[p.username] === undefined) {
        g.click(p, ...now.caches.at[i])
        assert.strictEqual(g.run().carry[p.username], i)
      }
      if (until) return
      g.second(2)
      fight()
      goTo(p, at)
      g.second()
    }
  } else if (step.kind == 'calm') {
    g.second(2)
    const men = w.mobs.filter(m => m.tags.indexOf('dop_angry') >= 0)
    assert(men.length > 0, 'nobody to calm')
    if (until) return
    p.hand = step.item
    p.bag[step.item] = (p.bag[step.item] || 0) + men.length
    men.forEach(m => g.talk(p, m))
    g.second()
  } else if (step.kind == 'escort') {
    // a second stretch begins where the column stopped, not at its first place
    const from = Object.assign({}, run.places.hurt || run.places[X.opsOrigin(step)])
    goTo(p, from)
    g.second(3)
    const hurt = () => w.mobs.filter(m => m.tags.indexOf('dop_hurt') >= 0)
    assert(hurt().length >= step.wounded / 2, run.id + ': nobody to escort')
    if (until) return
    for (let k = 1; k <= 20 && same(); k++) {
      p.x = from.x + (at.x - from.x) * k / 20
      p.z = from.z + (at.z - from.z) * k / 20
      hurt().forEach(m => { assert.strictEqual(m.order, 'follow'); m.x = p.x; m.z = p.z })
      g.second()
      fight()
    }
  } else if (step.kind == 'trail') {
    g.second(2)
    if (until) return
    while (same() && guard++ < 20) {
      const st = g.run().m3
      goTo(p, { dim: st.dim, x: st.points[st.at][0], z: st.points[st.at][1] })
      g.second()
      const m = g.run().m3.marks[X.m3Shows(g.run().m3, 0) == st.look ? 0 : 1]
      p.sneak = true
      g.click(p, m[0], m[1], m[2])
      p.sneak = false
      g.second()
      fight()
    }
  } else if (step.kind == 'judge') {
    g.second(2)
    const st = g.run().m3
    assert.strictEqual(st.marks.length, 3)
    st.marks.forEach((m, i) => { if (!m[3] && !(until && i)) g.click(p, m[0], m[1], m[2]) })
    if (until) return
    // the three clues leave one person
    const men = st.men.map((m, i) => i).filter(i => !st.men[i].out && st.men[i].t.join() == st.truth.join())
    assert.strictEqual(men.length, 1)
    p.sneak = true
    g.talk(p, suspect(w, men[0]))
    p.sneak = false
    g.second()
  } else if (step.kind == 'drive') {
    g.second(3)
    if (until) return
    while (same() && guard++ < 200) {
      const c = cartOf(w), d = Math.hypot(at.x - c.x, at.z - c.z), k = Math.min(6, d) / Math.max(1, d)
      c.driver = p
      c.x += (at.x - c.x) * k
      c.z += (at.z - c.z) * k
      goTo(p, { dim: c.dim, x: c.x, z: c.z })
      g.second()
      fight()
    }
  } else if (step.kind == 'hold' || step.kind == 'guard') {
    if (until) { g.second(20); return }
    while (same() && guard++ < step.sec * 2) { g.second(); fight() }
  } else {
    g.second(2)
    if (until) return
    if (step.kind == 'clear') { assert(foes().length > 0, run.id + ' ' + step.id + ': no enemy'); fight(); g.second() }
  }
}
let farMen = 0
const suspect = (w, i) => w.mobs.find(m => m.tags.indexOf('dop_sus' + i) >= 0)
const cartOf = w => w.mobs.find(m => m.tags.indexOf('dop_cart') >= 0)
const begin = (id, way, find) => {
  const g = boot(newWorld(find)), p = player(g.w, 'Ana')
  player(g.w, 'Bo').x = 9000
  g.X.opsStartCmd(g.s, p, id, way)
  assert(g.run(), id + '/' + way + ' does not start')
  return [g, p]
}
// nothing of the mission is left: neither soldier nor block, but what the players built themselves
function clean(g, name) {
  const { w } = g
  const run = g.X.opsLoad(g.s)
  w.unloaded = false
  g.second(61)
  assert.strictEqual(run.run, null, name + ': still running')
  assert.strictEqual(w.mobs.length, 0, name + ': ' + w.mobs.length + ' soldiers left')
  const left = Object.keys(w.blocks).filter(k => w.blocks[k] == 'minecraft:barrel' || /^[^|]+\|[^|]+\|6[5-8]\|/.test(k))
  assert.deepStrictEqual(left, [], name + ': blocks left')
  const before = w.cmds
  g.second(120)
  assert.strictEqual(w.cmds, before, name + ': commands at rest')
}

const X = boot(newWorld(false)).X
const ways = []
Object.keys(X.OPS).forEach(id => Object.keys(X.OPS[id].ways).forEach(way => ways.push([id, way])))
const missing = {}, asked = {}
// the road of an escort or a load is never a few steps long, wherever the dice fall
ways.forEach(([id, way]) => X.OPS[id].ways[way].filter(step => step.from && X.OPS_PLACES[step.from] && X.OPS_PLACES[step.place]).forEach(step => {
  if (X.OPS_PLACES[step.place].from == step.from || X.OPS_PLACES[step.from].from == step.place) return
  for (let i = 0; i < 40; i++) {
    const at = begin(id, way, false)[0].run().places, a = at[step.from], b = at[step.place]
    assert(a.dim != b.dim || Math.hypot(a.x - b.x, a.z - b.z) >= 90, id + '/' + way + '/' + step.id + ': ' + step.from + ' and ' + step.place + ' side by side')
  }
}))
ways.forEach(([id, way]) => [false, true].forEach(find => {
  const name = id + '/' + way
  // won by playing it
  let [g, p] = begin(id, way, find), turns = 0
  while (g.run() && turns++ < 12) {
    const run = g.run(), at = run.step
    X.OPS[id].ways[way].forEach(step => assert(run.places[step.place] && run.places[step.place].dim, name + ': no place ' + step.place))
    g.X.opsCard(g.s, p, false)
    play(g, p, run)
    assert(!g.run() || g.run().step == at + 1, name + '/' + g.X.opsNow(run).id + ' cannot be finished')
  }
  const past = JSON.parse(g.w.saved.dune_ops_history)[0]
  assert(past.won && !past.log.some(l => l.skipped || l.failed), name + ' not won')
  assert(g.w.paid > 0)
  if (X.OPS[id].deeds) assert.deepStrictEqual(g.w.deeds, [X.OPS[id].deeds[way]])
  clean(g, name + ' won')
  Object.assign(missing, g.w.missing)
  Object.assign(asked, g.w.asked)
  // cut in the middle of each step, in each manner
  X.OPS[id].ways[way].forEach((step, n) => ['stop', 'fail', 'reset', 'restart', 'away'].forEach(how => {
    let [g, p] = begin(id, way, find)
    for (let i = 0; i < n; i++) play(g, p, g.run())
    play(g, p, g.run(), true)
    assert(g.run() && g.run().step == n, name + '/' + step.id + ' did not wait: ' + p.told.slice(-6).map(t => t.key).join(' '))
    const cut = name + '/' + step.id + ' ' + how
    if (how == 'restart') {
      // everybody leaves, the server stops; the soldiers were saved with the world
      const w = g.w, all = w.players.slice()
      w.players = []
      const cmds = w.cmds
      g.second(300)
      assert(w.cmds - cmds <= 60, cut + ': ' + (w.cmds - cmds) + ' commands on an empty server')
      g = boot(w)
      w.players = all
      g.second(6)
      assert.strictEqual(g.run().step, n, cut)
      assert(new Set(w.mobs.map(m => m.tags.find(t => /^dops\d+$/.test(t))).filter(t => t)).size <= 1, cut + ': soldiers of two sessions')
      play(g, p, g.run())
      assert(!g.run() || g.run().step == n + 1, cut + ': cannot be finished afterwards')
      if (g.run()) { g.X.opsOperator(g.s, p, 'fail'); g.flush() }
    } else if (how == 'away') {
      // the one who acted leaves: the load is back, the mission goes on with the others, and is given up far from its places
      g.w.players = g.w.players.filter(q => q != p)
      g.second(3)
      assert(g.run() && !Object.keys(g.run().carry).length, cut)
      g.w.unloaded = true
      const bo = g.w.players[0]
      g.X.opsStopCmd(g.s, bo)
      g.X.opsStopCmd(g.s, bo)
    } else if (how == 'stop') {
      g.X.opsStopCmd(g.s, p)
      assert(g.run(), 'one click must not give up')
      g.X.opsStopCmd(g.s, p)
    } else g.X.opsOperator(g.s, p, how)
    clean(g, cut)
    Object.assign(missing, g.w.missing)
  }))
}))
assert.deepStrictEqual(missing, {}, 'texts')

// a place may ask for a biome by its name (the landing of Enfeil), or for anything but the sand
{
  const [g] = begin('d2_landing', 'tide', false), biome = (x, z) => ['dune:enfeil_plain', 'dune:enfeil_shore', 'dune:enfeil_sea', 'dune:erg'][((Math.floor(x / 32) % 4) + 4) % 4]
  g.w.biome = biome
  for (let i = 0; i < 50; i++) {
    const at = name => { const c = g.X.opsAround(g.s, 'dune:enfeil', 0, 0, 100, 400, name); return biome(c.x >> 2 << 2, c.z) }
    ;['dune:enfeil_shore', 'dune:enfeil_sea'].forEach(b => assert.strictEqual(at(b), b))
    assert.notStrictEqual(at(true), 'dune:erg')
  }
}

// losing: a held place left empty, a limit passed, angry men killed
ways.forEach(([id, way]) => X.OPS[id].ways[way].forEach((step, n) => {
  if (['hold', 'calm', 'guard', 'judge'].indexOf(step.kind) < 0 && !step.limit) return
  const [g, p] = begin(id, way, false)
  for (let i = 0; i < n; i++) play(g, p, g.run())
  if (step.kind == 'calm') {
    goTo(p, g.run().places[step.place])
    g.second(2)
    g.w.mobs.slice().forEach(m => { if (m.tags.indexOf('dop_angry') >= 0) g.kill(m) })
  } else if (step.kind == 'judge') {
    goTo(p, g.run().places[step.place])
    g.second(2)
    const st = g.run().m3, wrong = [0, 1, 2, 3].filter(i => st.men[i].t.join() != st.truth.join())
    p.sneak = true
    g.talk(p, suspect(g.w, wrong[0]))
    g.second(8)
    assert(g.run() && g.run().step == n && !suspect(g.w, wrong[0]), 'one mistake is allowed')
    assert(!step.ambush || g.w.mobs.some(m => m.tags.indexOf('dop_foe') >= 0), `${id}/${way}/${step.id}: a mistake costs nothing`)
    g.talk(p, suspect(g.w, wrong[1]))
    g.second()
  } else {
    if (step.kind == 'hold' || step.kind == 'guard') play(g, p, g.run(), true)
    g.w.players.forEach(q => { q.x += 9000 }) // far away in the same world: a place may be on any planet
    g.w.mobs.slice().forEach(m => g.kill(m))
    g.second(20 * 60)
  }
  assert(!g.run(), `${id}/${way}/${step.id} cannot be lost`)
  assert(!JSON.parse(g.w.saved.dune_ops_history)[0].won)
  clean(g, id + '/' + way + ' lost')
}))

// ---------- a hostile world ----------
const dist = (a, b) => a.dim == b.dim ? Math.hypot(a.x - b.x, a.z - b.z) : 0
// a load is carried on foot and a limit runs from the step before: both ends stay within reach, wherever the sites are
ways.forEach(([id, way]) => [false, true].forEach(find => {
  const run = begin(id, way, find)[0].run()
  X.OPS[id].ways[way].forEach((step, n, all) => {
    const from = ['carry', 'trail', 'drive'].indexOf(step.kind) >= 0 ? step.from : step.limit && n ? all[n - 1].place : null
    if (from) assert(dist(run.places[from], run.places[step.place]) <= 600, `${id}/${way}/${step.id}: ${Math.round(dist(run.places[from], run.places[step.place]))} blocks to go`)
  })
}))
ways.forEach(([id, way]) => X.OPS[id].ways[way].forEach((step, n) => {
  const name = `${id}/${way}/${step.id}`
  const upTo = () => { const [g, p] = begin(id, way, false); for (let i = 0; i < n; i++) play(g, p, g.run()); return [g, p] }
  if (step.caches) {
    // water everywhere: every mark still has its own spot
    let [g, p] = upTo()
    g.w.water = true
    play(g, p, g.run())
    assert(!g.run() || g.run().step == n + 1, name + ': not finished on water')
    // half of the place is not loaded: no mark goes there (unless they stand already, set with the step before)
    ;[g, p] = upTo()
    const from = g.run().places[step.kind == 'carry' ? step.from : step.place]
    const early = g.run().caches && g.run().caches.step == step.id
    g.w.edge = from.x
    play(g, p, g.run(), true)
    if (!early && step.spread) g.run().caches.at.forEach(c => assert(c[0] <= from.x, name + ': a mark on ground that is not loaded'))
    // a block set on a mark: the mark climbs over it, and the block can be broken
    ;[g, p] = upTo()
    goTo(p, g.run().places[step.kind == 'carry' ? step.from : step.place])
    g.second(2)
    const run = g.run(), c = run.caches.at[0].slice(), key = g.w.key(p.dim, c[0], c[1], c[2])
    const broken = () => { let stopped = false; g.on.broken.forEach(h => h.fn({ player: p, server: g.s, block: { id: g.w.blocks[key], x: c[0], y: c[1], z: c[2], level: { dimension: p.dim } }, cancel: () => { stopped = true } })); return stopped }
    if (g.w.blocks[key] == 'minecraft:barrel') assert(broken(), name + ': a mark can be broken')
    g.w.blocks[key] = 'minecraft:stone'
    assert(!broken(), name + ': a block nobody can break')
    g.second(6)
    assert.strictEqual(g.run().caches.at[0][1], c[1] + 1, name + ': the mark stays under the block')
    play(g, p, g.run())
    assert(!g.run() || g.run().step == n + 1, name + ': not finished after a block was set on a mark')
    if (g.run()) { g.X.opsOperator(g.s, p, 'fail'); g.flush() }
    delete g.w.blocks[key]
    clean(g, name + ' block on a mark')
    // a mark blown up, and a full barrel of a player there at once, before the mission looks again: never taken, by a click or by the end
    ;['click', 'end'].forEach(how => {
      ;[g, p] = upTo()
      goTo(p, g.run().places[step.kind == 'carry' ? step.from : step.place])
      g.second(2)
      const c = g.run().caches.at[0].slice(), key = g.w.key(p.dim, c[0], c[1], c[2])
      g.w.blocks[key] = 'minecraft:barrel'
      g.w.full = { [key]: true }
      if (how == 'click') play(g, p, g.run())
      if (g.run()) { g.X.opsOperator(g.s, p, 'fail'); g.flush() }
      g.second(61)
      assert.strictEqual(g.w.blocks[key], 'minecraft:barrel', name + ': the full barrel of a player was taken, ' + how)
    })
    // the barrel of a player on the spot of a cache: never taken, and the cache is above
    ;[g, p] = upTo()
    goTo(p, g.run().places[step.kind == 'carry' ? step.from : step.place])
    g.second(2)
    {
      const c = g.run().caches.at[0].slice(), key = g.w.key(p.dim, c[0], c[1], c[2])
      g.w.blocks[key] = 'minecraft:stone'
      g.second(6)
      g.w.blocks[key] = 'minecraft:barrel'
      play(g, p, g.run())
      if (g.run()) { g.X.opsOperator(g.s, p, 'fail'); g.flush() }
      g.second(61)
      assert.strictEqual(g.w.blocks[key], 'minecraft:barrel', name + ': the barrel of a player was taken')
    }
  }
  if (step.kind == 'trail' || step.kind == 'judge') {
    // a player's own barrel on the spot of a mark blown up: never taken, opened as his, and the mark is above
    {
      const [g, p] = upTo()
      goTo(p, g.run().places[step.from || step.place])
      g.second(2)
      if (step.kind == 'trail') { const to = g.run().m3.points[0]; p.x = to[0]; p.z = to[1]; g.second() }
      const c = g.run().m3.marks[0].slice(), key = g.w.key(p.dim, c[0], c[1], c[2])
      g.w.blocks[key] = 'minecraft:stone'
      g.second(6)
      g.w.blocks[key] = 'minecraft:barrel'
      play(g, p, g.run())
      if (g.run()) { g.X.opsOperator(g.s, p, 'fail'); g.flush() }
      g.second(61)
      assert.strictEqual(g.w.blocks[key], 'minecraft:barrel', name + ': the barrel of a player was taken')
    }
    ;['click', 'end'].forEach(how => {
      const [g, p] = upTo()
      goTo(p, g.run().places[step.from || step.place])
      g.second(2)
      if (step.kind == 'trail') { const to = g.run().m3.points[0]; p.x = to[0]; p.z = to[1]; g.second() }
      const c = g.run().m3.marks[0].slice(), key = g.w.key(p.dim, c[0], c[1], c[2])
      g.w.blocks[key] = 'minecraft:barrel'
      g.w.full = { [key]: true }
      if (how == 'click') play(g, p, g.run())
      if (g.run()) { g.X.opsOperator(g.s, p, 'fail'); g.flush() }
      g.second(61)
      assert.strictEqual(g.w.blocks[key], 'minecraft:barrel', name + ': the full barrel of a player was taken, ' + how)
    })
    // on water, then with a block set on a mark: it climbs, nobody can break it, and the step can still be finished
    let [g, p] = upTo()
    g.w.water = true
    play(g, p, g.run())
    assert(!g.run() || g.run().step == n + 1, name + ': not finished on water')
    ;[g, p] = upTo()
    goTo(p, g.run().places[step.from || step.place])
    g.second(2)
    if (step.kind == 'trail') { const to = g.run().m3.points[0]; p.x = to[0]; p.z = to[1]; g.second() }
    const m = g.run().m3.marks[0], c = m.slice(), key = g.w.key(p.dim, c[0], c[1], c[2])
    let stopped = false
    g.on.broken.forEach(h => h.fn({ player: p, server: g.s, block: { id: g.w.blocks[key], x: c[0], y: c[1], z: c[2], level: { dimension: p.dim } }, cancel: () => { stopped = true } }))
    assert(stopped, name + ': a mark can be broken')
    g.w.blocks[key] = 'minecraft:stone'
    g.second(6)
    assert.strictEqual(g.run().m3.marks[0][1], c[1] + 1, name + ': the mark stays under the block')
    play(g, p, g.run())
    assert(!g.run() || g.run().step == n + 1, name + ': not finished after a block was set on a mark')
    if (g.run()) { g.X.opsOperator(g.s, p, 'fail'); g.flush() }
    delete g.w.blocks[key]
    clean(g, name + ' block on a mark')
  }
  if (step.kind == 'trail') {
    // a plain click only reads; the false sign goes, and somebody comes: at the one who is there, not at the first of the list
    const [g, p] = upTo()
    g.w.players.reverse()
    g.w.players[0].dim = g.run().places[step.place].dim
    goTo(p, g.run().places[step.from])
    g.second(2)
    const to = g.run().m3.points[0]
    p.x = to[0]; p.z = to[1]
    g.second()
    const bad = X.m3Shows(g.run().m3, 0) == g.run().m3.look ? 1 : 0, m = g.run().m3.marks[bad]
    g.click(p, m[0], m[1], m[2])
    assert(!m[3] && g.run().m3.at == 0)
    p.sneak = true
    g.click(p, m[0], m[1], m[2])
    p.sneak = false
    g.second(8)
    assert(g.run().m3.marks[bad][3] && g.run().m3.at == 0 && g.run().m3.marks.filter(q => !q[3]).length == 1, name + ': the false sign')
    assert(!step.ambush || g.w.mobs.some(q => q.tags.indexOf('dop_foe') >= 0), name + ': a false trail costs nothing')
    if (step.ambush) assert(g.w.mobs.filter(q => q.tags.indexOf('dop_ambush') >= 0).every(q => Math.abs(q.x - p.x) < 200), name + ': the patrol comes at somebody who is far away')
    play(g, p, g.run())
    assert(!g.run() || g.run().step == n + 1, name + ': not finished after a false trail')
  }
  if (step.kind == 'guard') {
    // with nobody to fight them, the soldiers pull the work down; put back in time, it still counts
    const [g, p] = upTo(), all = g.run().work.length
    assert(all >= step.count, name + ': what was built is not known')
    goTo(p, g.run().places[step.place])
    for (let i = 0; i < 300 && Object.keys(g.w.blocks).filter(k => /\|70\|/.test(k)).length >= X.m3Work(g.run()); i++) g.second()
    const up = () => g.run().work.filter(k => g.w.blocks[p.dim + '|' + k.replace(/,/g, '|')])
    assert(up().length < all, name + ': nobody touches the work')
    if (step.block == 'glass') assert.strictEqual(g.w.items, all - up().length, name + ': glass pulled down is lost')
    const held = g.run().held
    g.second(5)
    assert(g.run().held <= held + 1, name + ': time counts while too little stands')
    g.w.mobs.slice().forEach(m => g.kill(m))
    // a block of their own, set close by meanwhile: it does not count, and nobody goes for it
    const at = g.run().places[step.place], work = g.run().work.slice()
    g.place(p, BLOCK[step.block], at.x, 70, at.z - 3)
    assert.deepStrictEqual(g.run().work, work, name + ': a block of the players becomes a target')
    // the fallen ones, back in their places
    work.filter(k => up().indexOf(k) < 0).forEach(k => { const b = k.split(',').map(Number); g.place(p, BLOCK[step.block], b[0], b[1], b[2]) })
    play(g, p, g.run())
    assert(!g.run() || g.run().step == n + 1, name + ': not finished after building again')
  }
  if (step.kind == 'judge') {
    // a suspect whose ground is out is not made a second time, and an extra one goes
    const [g, p] = upTo(), at = g.run().places[step.place]
    goTo(p, at)
    g.second(2)
    const all = i => g.w.mobs.filter(m => m.tags.indexOf('dop_sus' + i) >= 0), away = [0, 1, 2, 3].filter(i => all(i)[0].x > at.x)
    for (let i = 0; i < 4; i++) assert.strictEqual(all(i).length, 1, name + ': suspect ' + i)
    // the ground east of the place is out, with those who stand there (they are drawn at random: often one at least)
    const k = away.length ? away[0] : 0, man = all(k)[0]
    const gone = away.map(i => all(i)[0])
    gone.concat(gone.length ? [] : [man]).forEach(m => g.w.mobs.splice(g.w.mobs.indexOf(m), 1))
    if (away.length) {
      farMen++
      g.w.edge = at.x
      g.second(12)
      away.forEach(i => assert.strictEqual(all(i).length, 0, name + ': a suspect on land that is out is made again'))
      delete g.w.edge
    }
    g.second(12)
    assert.strictEqual(all(k).length, 1, name + ': a lost suspect does not come back')
    g.w.mobs.push(man)
    g.second(12)
    for (let i = 0; i < 4; i++) assert.strictEqual(all(i).length, 1, name + ': two of suspect ' + i)
    play(g, p, g.run())
    assert(!g.run() || g.run().step == n + 1, name + ': not finished after a suspect came back')
  }
  if (step.kind == 'guard') {
    // the far half of the work is on land that is out: it is not read, and counts as standing
    const [g, p] = upTo(), at = g.run().places[step.place]
    goTo(p, at)
    g.w.edge = at.x
    g.second(5)
    assert(!g.w.forced, name + ': land that is out is read')
    assert.strictEqual(g.run().m3.standing, g.run().work.length)
  }
  if (step.kind == 'drive') {
    const [g, p] = upTo()
    goTo(p, g.run().places[step.from])
    g.second(3)
    const st = () => g.run().m3, to = g.run().places[step.place]
    // too fast: a jar for every two seconds, then a new load at the start
    const jars = st().jars
    for (let i = 0; i < 2; i++) { cartOf(g.w).x += 9; g.second() }
    assert.strictEqual(st().jars, jars - 1, name + ': speed breaks nothing')
    cartOf(g.w).y += 10; g.second(); cartOf(g.w).y -= 10; g.second()
    assert.strictEqual(st().jars, jars - 2, name + ': a fall breaks nothing')
    for (let i = 0; i < 20 && st().jars < jars; i++) { if (cartOf(g.w)) cartOf(g.w).x += 9; g.second() }
    assert.strictEqual(st().jars, jars, name + ': no new load')
    g.second(12)
    assert.strictEqual(g.w.mobs.filter(m => m.tags.indexOf('dop_cart') >= 0).length, 1, name + ': not one buggy')
    // carried a little way when it is empty, never with somebody in it, and not twice at once
    const c = cartOf(g.w), far = () => Math.hypot(to.x - c.x, to.z - c.z), before = far()
    p.sneak = true
    c.driver = p; g.talk(p, c); assert.strictEqual(far(), before)
    c.driver = null; g.talk(p, c); assert(before - far() > 8, name + ': not carried')
    const once = far(); g.talk(p, c); assert.strictEqual(far(), once)
    p.sneak = false
    g.second(2)
    assert.strictEqual(st().jars, jars, name + ': carrying breaks a jar')
    // a worm takes it: another one comes
    c.discard()
    g.second(12)
    assert.strictEqual(g.w.mobs.filter(m => m.tags.indexOf('dop_cart') >= 0).length, 1, name + ': the buggy did not come back')
    play(g, p, g.run())
    assert(!g.run() || g.run().step == n + 1, name + ': not finished with the second buggy')
  }
  if (step.kind == 'calm') {
    // men killed by a worm or a fall are not held against the players
    const [g, p] = upTo()
    goTo(p, g.run().places[step.place])
    g.second(2)
    g.w.mobs.slice().forEach(m => { if (m.tags.indexOf('dop_angry') >= 0) g.kill(m, null) })
    g.second(3)
    assert(g.run() && g.run().step == n + 1 || !g.run() && JSON.parse(g.w.saved.dune_ops_history)[0].won, name + ': lost without a player to blame')
  }
}))
// a mission with soldiers to fight sends them at the players
ways.forEach(([id, way]) => { if (X.OPS[id].ways[way].some(s => s.kind == 'clear')) assert(X.OPS[id].hunt, id + ': its enemies only answer blows') })
// killing Fremen costs reputation, but for the enemies of a mission
assert(/!ent\.tags\.contains\('dop_foe'\)\) killReps/.test(src('dune_factions.js')))
// Enfeil: closed in the first era until the Fremen win, open to all from the second
{
  const at = voyages.indexOf('const dvShut'), box = { era: 1, won: 0 }
  vm.createContext(Object.assign(box, { eraLoad: () => ({}), eraOf: () => ({ n: box.era }), server: { persistentData: { getInt: () => box.won } } }))
  vm.runInContext(planets + '\n' + voyages.slice(at, voyages.indexOf('\n', at)) + '\nthis.shut = k => dvShut(server, k)', box)
  assert(box.shut('enfeil') && !box.shut('giedi'))
  box.won = 1; assert(!box.shut('enfeil'))
  box.won = 0; box.era = 2; assert(!box.shut('enfeil'))
}

// ---------- what the data names exists ----------
const java = src2('mods-src/dune-creatures', /Troop\.java$/), tags = path.join(kube, 'data', 'dune', 'tags', 'worldgen', 'structure'), built = path.join(kube, 'data', 'dune', 'worldgen', 'structure')
function src2(dir, name) {
  const base = path.join(__dirname, '..', dir), file = fs.readdirSync(base, { recursive: true }).filter(f => name.test(f))[0]
  return fs.readFileSync(path.join(base, file), 'utf8')
}
const beasts = src2('mods-src/dune-creatures', /Species\.java$/), quests = fs.readFileSync(path.join(__dirname, '..', 'pack', 'config', 'ftbquests', 'quests', 'chapters', 'c02.snbt'), 'utf8')
const others = fs.readdirSync(scripts).filter(f => !/^dune_(ops|story)/.test(f)).map(src).join('\n') + fs.readdirSync(path.join(kube, 'startup_scripts')).map(f => fs.readFileSync(path.join(kube, 'startup_scripts', f), 'utf8')).join('\n')
Object.keys(asked).forEach(tag => {
  const file = path.join(tags, tag.replace('dune:', '') + '.json')
  assert(fs.existsSync(file), 'no structure tag ' + tag)
  read(file).values.forEach(v => { if (v.indexOf('dune:') == 0) assert(fs.existsSync(path.join(built, v.replace('dune:', '') + '.json')), tag + ': no structure ' + v) })
})
Object.keys(X.OPS_PLACES).forEach(k => {
  const def = X.OPS_PLACES[k]
  assert(X.DV_PLANETS[def.planet] && lang['dune.op.planet.' + def.planet] || def.planet == 'arrakis', 'planet of ' + k)
  assert(!def.find || asked['dune:' + def.find] == X.DV_PLANETS[def.planet].dim, k + ': no operation goes there')
})
const used = {}
ways.forEach(([id, way]) => X.OPS[id].ways[way].forEach(step => {
  const name = `${id}/${way}/${step.id}`
  // since the troops of the late eras have their own dress, nobody plays an Honored Matre or her men in the uniform of Giedi Prime
  if (X.OPS[id].era > 5) (step.troops || []).concat(step.people || []).forEach(t => assert(!/^harkonnen_[a-z]+$/.test(t), name + ': ' + t))
  if (step.people) assert(java.indexOf('"' + step.people.split('@')[0] + '"') >= 0, name + ': ' + step.people)
  ;(step.troops || []).forEach(t => assert(java.indexOf('"' + t.split('@')[0] + '"') >= 0 || beasts.indexOf('"' + t + '"') >= 0 && ['clear', 'escort'].indexOf(step.kind) >= 0, name + ': ' + t))
  if (step.kind == 'build') assert(BLOCK[step.block], name + ': ' + step.block)
  ;(step.items || []).map(i => i[0]).concat(step.item || []).forEach(i => {
    assert(i.indexOf('minecraft:') == 0 || others.indexOf(i.replace('dune:', '')) >= 0 || quests.indexOf('"' + i + '"') >= 0, name + ': nothing else knows ' + i)
  })
  if (step.kind == 'search') assert(step.need < step.caches && step.spread, name)
  if (step.kind == 'hold') assert(step.waves > 0 && step.troops && step.guards, name)
  used[step.kind] = true
}))
X.CHAPTERS.forEach(c => c.parts.forEach(id => {
  const names = Object.keys(X.OPS[id].ways)
  assert.strictEqual(X.OPS[id].era, c.era, id + ': era')
  assert.strictEqual(names.length, 2, id)
  // two ways that are played differently, and no two operations with the same course
  const course = w => X.OPS[id].ways[w].map(s => s.kind + '@' + s.place).join(' ')
  assert.notStrictEqual(course(names[0]), course(names[1]), id)
}))
const courses = ways.map(([id, way]) => X.OPS[id].ways[way].map(s => s.kind).join(' '))
courses.forEach((c, i) => assert(courses.indexOf(c) == i || i < 6, ways[i].join('/') + ' has the same course as ' + ways[courses.indexOf(c)].join('/')))
assert(farMen > 0, 'no suspect was ever on land that is out')
console.log(`stories: ${ways.length} ways of ${Object.keys(X.OPS).length} operations played, cut and lost; kinds ${Object.keys(used).join(', ')}`)
