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

let compiled = null
// ---------- the false world: it outlives a restart, the scripts do not ----------
function newWorld(find) {
  const w = { now: 1e12, blocks: {}, mobs: [], players: [], saved: {}, unloaded: false, find, deeds: [], missing: {}, paid: 0, cmds: 0, asked: {} }
  w.key = (d, x, y, z) => [d, x, y, z].join('|')
  return w
}
function mob(w, dim, type, x, y, z, tags) {
  const m = { uuid: 'm' + w.now + (w.born = (w.born || 0) + 1), type, x, y, z, dim, alive: true, order: 'hold', target: null, driver: null, nbt: null, ejectPassengers: () => { m.driver = null }, getControllingPassenger: () => m.driver,
    getPassengers: () => ({ isEmpty: () => !m.driver }), teleportTo: (a, b, c) => { m.x = a; m.y = b; m.z = c },
    isPlayer: () => false, getTags: () => ({ contains: t => tags.indexOf(t) >= 0 }), isAlive: () => m.alive, discard: () => { m.alive = false; w.mobs.splice(w.mobs.indexOf(m), 1) },
    frontOrderName: () => m.order, getMaxHealth: () => 20, frontOrder: (o, a, b, c) => { m.order = o; m.goal = [a, c]; m.orders = (m.orders || 0) + 1; if (o == 'attack') { m.x = a; m.z = c } },
    hasLineOfSight: () => true, getTarget: () => m.target, setTarget: t => { m.target = t }, addTag: t => { if (tags.indexOf(t) < 0) tags.push(t) }, potionEffects: { add: e => { m.effects = (m.effects || []).concat([e]) } }, distanceToEntity: p => p.dim == m.dim ? Math.hypot(p.x - m.x, p.z - m.z) : 1e9, tags }
  w.mobs.push(m)
  return m
}
function player(w, name) {
  const p = { username: name, uuid: 'u-' + name, dim: 'dune:arrakis', x: 0, y: 65, z: 0, alive: true, sneak: false, yaw: 0, hand: 'minecraft:air', bag: {}, told: [], got: [], own: {},
    persistentData: { getString: k => p.own[k] || '', putString: (k, v) => { p.own[k] = v }, getInt: k => Number(p.own[k] || 0) }, give: id => { p.got.push(id) },
    isAlive: () => p.alive, isCreative: () => false, isSpectator: () => p.ghost === true, isCrouching: () => p.sneak, isPassenger: () => false, hasLineOfSight: () => true, stopRiding() {}, getHealth: () => 20, teleportTo: (a, b, c) => { p.x = a; p.y = b; p.z = c }, getLookAngle: () => ({ x: () => (p.look || [1, 0])[0], y: () => (p.look || [])[2] || 0, z: () => (p.look || [1, 0])[1] }), isPlayer: () => true, potionEffects: { add() {} }, onGround: () => false /* no recall of a lost friend here: test_follow.js plays it */, tell: m => p.told.push(m), setStatusMessage: m => { p.status = m },
    get level() { return w.level ? w.level(p.dim) : { dimension: p.dim } }, get mainHandItem() { return { id: p.hand } } }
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
    dimension: dim, isLoaded: pos => !w.unloaded && !(w.edge !== undefined && pos && pos.x > w.edge), getHeight: (_, x, z) => w.slope ? w.slope(x, z) : 65,
    getBlock: (x, y, z) => ({ x, y, z, forced: w.edge !== undefined && x > w.edge ? w.forced = (w.forced || 0) + 1 : 0, id: w.blocks[w.key(dim, x, y, z)] || (y < (w.slope ? w.slope(x, z) : 65) ? (w.water ? 'minecraft:water' : 'dune:sand') : 'minecraft:air'), level: { dimension: dim },
      entity: w.engines && w.engines[w.key(dim, x, y, z)] || (w.full && w.full[w.key(dim, x, y, z)] ? {} : null), getInventory: () => ({ getSlots: () => 1, getStackInSlot: () => ({ isEmpty: () => false }) }),
      blockState: { canBeReplaced: () => y >= (w.slope ? w.slope(x, z) : 65) && (w.blocks[w.key(dim, x, y, z)] || 'minecraft:air') == 'minecraft:air', blocksMotion: () => !!w.blocks[w.key(dim, x, y, z)] || y < (w.slope ? w.slope(x, z) : 65) } }),
    // the machines of Create, as their chunk knows them
    getChunkSource: () => ({ getChunkNow: (cx, cz) => ({ getBlockEntities: () => ({ forEach: fn => Object.keys(w.engines || {}).forEach(k => {
      const [d, x, y, z] = k.split('|').map((v, i) => i ? +v : v)
      if (d == dim && x >> 4 == cx && z >> 4 == cz) fn({ getX: () => x, getY: () => y, getZ: () => z }, w.engines[k])
    }) }) }) }),
    getEntities: () => w.mobs.filter(m => m.dim == dim), getUncachedNoiseBiome: (x, y, z) => ({ getRegisteredName: () => w.biome ? w.biome(x * 4, z * 4) : 'dune:rock' }),
    findNearestMapStructure: (tag, at) => { w.asked[tag] = dim; const apart = 700 + 600 * Object.keys(w.asked).indexOf(tag); return w.find ? { getX: () => at.x + apart, getZ: () => at.z + 700 } : null }
  })
  w.level = level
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
      if (m[5].indexOf('"dop"') >= 0) {
        const kind = m[1], look = on.spawned.filter(h => h.type == 'dune_creatures:' + kind)
        assert(look.length, kind + ' is not in OPS_KINDS: it would come back after a restart')
        look.forEach(h => h.fn({ entity: { getTags: () => ({ contains: t => m[5].indexOf('"' + t + '"') >= 0 }) }, cancel: () => assert.fail(kind + ' of this session was refused') }))
      }
      mob(w, dim, m[1], +m[2], +m[3], +m[4], m[5].replace(/"/g, '').split(',')).name = (c.match(/CustomName:'([^']*)'/) || [])[1] || ''
    }
  }
  const s = { overworld: () => ({ dayTime: () => 6000 }), persistentData: { getString: k => w.saved[k] || '', putString: (k, v) => { w.saved[k] = v }, getInt: k => k == 'dune_front_soldiers' ? 0 : 1 }, getLevel: level, runCommandSilent: run,
    tell: () => {}, scheduleInTicks: (n, fn) => late.push(fn), getTickCount: () => 7, get tickCount() { return Math.floor(w.now / 50) } }
  const chain = new Proxy(function () {}, { get: () => chain, apply: () => chain })
  const box = { Math, Object, JSON, Array, String, Number, console: { info() {}, warn: x => assert.fail(x) }, Date: { now: () => w.now },
    TR: (k, ...a) => text(w, k, a), TO: (k, ...a) => (text(w, k, a), { translate: k }), TJ: k => (text(w, k, []), '{}'),
    joueurs: () => w.players.slice(), playerNamed: (_, n) => w.players.find(p => p.username == n) || null, soundAt() {}, frontGive: (_, p, n) => { w.paid += n }, addRep() {},
    warGet: () => ({ aim: { atreides: 25, harkonnen: 25, corrino: 25, fremen: 25 }, pool: { atreides: 9, harkonnen: 9, corrino: 9, fremen: 9 } }), warPut() {},
    dvButton: (k, _c, _r, ...a) => text(w, k, a), dvTellraw() {}, dvCount: (p, i) => p.bag[i] || 0, dvTake: (p, i, n) => { assert((p.bag[i] || 0) >= n, 'took what was not there: ' + i); p.bag[i] -= n },
    dvTravelOpen: () => true, dvShut: (_, k) => k == w.shut, frontPlayerCount: () => w.players.length, difficultyName: () => 'standard', Item: { of: i => ({ getHoverName: () => i }) },
    FrontPos: function (x) { this.x = x }, CampHeightmap: {}, ArkPos: function (x, y, z) { this.x = x; this.z = z }, ArkRegistries: {}, ArkRL: { parse: x => x }, ArkTagKey: { create: (_, x) => x },
    eraDeed: (_, d) => w.deeds.push(d), eraShows: () => true,
    BlockEvents: { rightClicked: hook('click'), placed: hook('placed'), broken: hook('broken') }, EntityEvents: { spawned: hook('spawned'), death: hook('death'), beforeHurt: hook('hurt') }, PlayerEvents: { loggedIn: hook('login') },
    ItemEvents: { entityInteracted: hook('talk') }, ServerEvents: { tick: hook('tick'), commandRegistry() {} } }
  // read and compiled once: a world is begun some thousands of times
  if (!compiled) compiled = new Function(...Object.keys(box), planets + '\n' + ['dune_facing.js', 'dune_eras_engine.js', 'dune_ops_engine.js'].concat(stories, ['dune_follow.js', 'dune_ops.js', 'dune_ops_acts.js', 'dune_ops_acts4.js', 'dune_ops_acts5.js', 'dune_ops_acts6.js', 'dune_ops_acts7.js']).map(src).join('\n') +
    '\nthis.X = { opsLantern, opsClear, opsGuards, m10Spares, m10Road, M10_WAIT, M10_RAID, M10_AGAIN, M10_LINES, M10_MEN, M10_BREATH, M10_EXPOSED, M10_DOME, M10_QUICK, M10_WORK, M10_LULL, M10_WARN, M10_GUST, M10_WRONG, M10_STAKES, M10_SPOTS, M10_CELL, m10State, m10Point, m10LineAt, m10Post, m10Press, m10Order, m10Pressing, m10Pinned, m10Fell, m10Dome, m10Need, m10Inside, m10Shields, m10Refused, m10Doming, m10Gale, m10Blowing, m10Caught, m10Working, m10Shelter, m10Misses, m10Ready, m10Upwind, m10Cells, m10Map, m10Side, m10Survey, m10Stake, m10Fits, m10SendCmd, m10StakeCmd, M9_WINDS, M9_LEGS, M9_TRIES, M9_ROAD, M9_GONE, M9_QUICK, M9_COVER, M9_NEAR, M9_CALL, M9_HIDE, M9_MARK, m9Course, m9North, m9Reads, m9Mark, m9MarkCmd, m9Chase, m9Links, m9Post, m9Running, m9Rope, m9Ambush, m9Along, m9Road, m9Marching, m9Signal, m9Column, m9Group, m9Trio, m9Men, m9Outs, m9Rings, m9Standing, m9Covered, m9Fell, m9Alive, OPS, OPS_PLACES, CHAPTERS, DV_PLANETS, opsLoad, opsNow, opsReach, opsOrigin, opsStartCmd, opsGiveCmd, opsStopCmd, opsOperator, opsLoads, opsMissing, opsCard, opsAround, m3Shows, m3Dir, m3Work, m7TermsCmd, m7Terms, m7Offer, m7Set, m7Slip, m7Wanted, m7Bury, m7Rod, M7_OFFERS, M7_CLAUSES, opsSteps, m7Refuses, m7Share, m7Hand, m7Relay, m7Light, m7Dark, m7Tail, m7Watch, m7Power, m7Turning, m7Done, m8SendCmd, m8SpoilCmd, m8ThumpCmd, m8Side, m8Faces, m8Knows, m8Coming, m8Loud, m8Need, m8Stare, m8Sentries, m8Walking, m8Reach, m8Drum, m8Cross, m8Posts, m8Spy, m8Bout, m8Accept, m8Fencing, m8Strike, m8Thump, m8OnWay, m8Stand, m8Fighting, m8Waiting, m8Waves, M8_SPOILS, M8_KNOWN }')
  compiled.apply(box, Object.keys(box).map(k => box[k]))
  // those saved in the world come in again: a soldier of a mission of before the restart is refused
  w.mobs.slice().forEach(m => on.spawned.filter(h => h.type == 'dune_creatures:' + m.type).forEach(h => h.fn({ entity: m, cancel: () => m.discard() })))
  assert(!w.mobs.some(m => m.tags.indexOf('dop') >= 0), 'a soldier of before the restart is still there')
  const g = { w, s, X: box.X, on, last: w.mobs.map(m => m.uuid) }
  g.flush = () => { while (late.length) late.shift()() }
  g.second = n => { for (let i = 0; i < (n || 1); i++) { w.now += 1000; on.tick.forEach(h => h.fn({ server: s })); g.flush(); headcount(g) } }
  g.run = () => g.X.opsLoad(s).run
  g.kill = (m, by) => { m.alive = false; w.mobs.splice(w.mobs.indexOf(m), 1); m.server = s; m.getTags = () => ({ contains: t => m.tags.indexOf(t) >= 0 }); on.death.filter(h => !h.type).forEach(h => h.fn({ entity: m, source: { player: by === undefined ? w.players[0] : by } })) }
  g.fall = p => { p.getTags = () => ({ contains: () => false }); p.server = s; on.death.forEach(h => h.fn({ entity: p })) }
  g.click = (p, x, y, z) => {
    let stopped = false
    const e = { player: p, server: s, hand: 'MAIN_HAND', block: level(p.dim).getBlock(x, y, z), cancel: () => { stopped = true } }
    on.click.forEach(h => { if (!stopped) h.fn(e) })
  }
  g.hit = (p, m, shot) => { let stopped = false; m.server = s; on.hurt.forEach(h => h.fn({ entity: m, source: { actual: p, immediate: shot ? { uuid: 'arrow' } : p }, cancel: () => { stopped = true } })); g.flush(); return stopped }
  g.talk = (p, m) => on.talk.forEach(h => h.fn({ player: p, server: s, hand: 'MAIN_HAND', target: m, cancel() {} }))
  g.place = (p, id, x, y, z) => { w.blocks[w.key(p.dim, x, y, z)] = id; on.placed.forEach(h => h.fn({ player: p, server: s, block: { id, x, y, z, level: { dimension: p.dim } } })) }
  return g
}
const goTo = (p, at) => { p.dim = at.dim; p.x = at.x; p.z = at.z }
const BLOCK = { _bed: 'minecraft:red_bed', furnace: 'minecraft:furnace', ladder: 'minecraft:ladder', campfire: 'minecraft:campfire', chest: 'minecraft:chest', _rod: 'minecraft:lightning_rod', brass_casing: 'create:brass_casing',
  lantern: 'minecraft:lantern', _banner: 'minecraft:red_banner', iron_bars: 'minecraft:iron_bars', _wall: 'minecraft:sandstone_wall', cauldron: 'minecraft:cauldron', bookshelf: 'minecraft:bookshelf',
  _fence: 'minecraft:oak_fence', _slab: 'minecraft:oak_slab', _stairs: 'minecraft:oak_stairs', glass: 'minecraft:glass', fluid_pipe: 'create:fluid_pipe', note_block: 'minecraft:note_block' }
// a machine of Create at y 70, turned by an engine `gap` blocks away (none: gap -1)
function machine(g, p, id, x, z, speed, gap) {
  const pos = (a, b) => ({ getX: () => a, getZ: () => b }), w = g.w
  w.engines = w.engines || {}
  w.engines[w.key(p.dim, x, 70, z)] = { getSpeed: () => speed, hasNetwork: () => gap >= 0, getBlockPos: () => pos(x, z),
    getOrCreateNetwork: () => ({ sources: { keySet: () => [{ getBlockPos: () => pos(x + gap, z) }] } }) }
  g.place(p, id, x, 70, z)
}
// those who walk do it: up to n blocks towards where their order sends them
const walk = (w, tag, n) => w.mobs.filter(m => m.tags.indexOf(tag) >= 0 && m.goal).forEach(m => {
  const d = Math.hypot(m.goal[0] - m.x, m.goal[1] - m.z), k = Math.min(n, d) / Math.max(1, d)
  m.x += (m.goal[0] - m.x) * k
  m.z += (m.goal[1] - m.z) * k
})
const person = (w, i) => w.mobs.find(m => m.tags.indexOf('dop_m7_' + i) >= 0)

const champion = w => w.mobs.find(m => m.tags.indexOf('dop_champ') >= 0)
// thirty-two blocks before the person number i, eyes on him
function watch(g, p, i) {
  const st = g.run().m8, a = g.X.m8Faces(st, i), spot = st.spots[i]
  p.x = spot[0] + Math.cos(a) * 32
  p.z = spot[2] + Math.sin(a) * 32
  if (g.w.slope) p.y = g.w.slope(Math.floor(p.x), Math.floor(p.z))
  const up = spot[1] + 1.2 - (p.y + 1.6), far = Math.hypot(32, up)
  p.look = [-Math.cos(a) * 32 / far, -Math.sin(a) * 32 / far, up / far]
}
// the acts of lot 7, every second: never more people than the plan, and nobody called again and again
function headcount(g) {
  const run = g.run(), st = run && run.state == 'run' && run.m10, ids = g.w.mobs.filter(m => m.tags.indexOf('dop') >= 0).map(m => m.uuid), before = g.last
  g.last = ids
  if (!st || st.step != run.step) { g.count = null; return }
  const { X, w } = g, step = X.opsNow(run), key = run.id + '/' + run.way + '/' + run.step, has = tag => w.mobs.filter(m => m.tags.indexOf(tag) >= 0).length
  const guards = X.opsGuards(step, run.n, run.diff), extra = step.kind == 'dome' ? Math.ceil(guards / 2) : 0, patrol = step.ambush ? X.opsGuards({ guards: step.ambush }, run.n, run.diff) : 0
  if (step.kind == 'press') {
    assert(has('dop_line') <= st.left, `${key}: ${has('dop_line')} on a line of ${st.left}`)
    st.squads.forEach((q, i) => assert(has('dop_sq' + i) <= q.men, `${key}: ${has('dop_sq' + i)} in a squad of ${q.men}`))
  }
  if (step.kind == 'dome') assert(has('dop_dome') <= st.left, `${key}: ${has('dop_dome')} under a shield for ${st.left}`)
  if (!g.count || g.count.key != key) g.count = { key: key, old: before, seen: {} }
  ids.filter(id => g.count.old.indexOf(id) < 0).forEach(id => { g.count.seen[id] = true })
  const seen = Object.keys(g.count.seen).length, plan = step.kind == 'press' ? guards * X.M10_LINES + 2 * (X.M10_MEN + X.M10_LINES - 1) : step.kind == 'dome' ? guards + extra : patrol
  heads[step.kind] = Math.max(heads[step.kind] || 0, seen)
  assert(seen <= plan, `${key}: ${seen} people called for a plan of ${plan}`)
}
const heads = {}
// the right answer to the guard of this second
function fence(g, p) {
  const st = g.run().m8, en = champion(g.w), far = st.phase == 'guard' && st.guard == 'low' ? 6 : 2
  p.x = en.x + far
  p.z = en.z
  p.sneak = st.phase == 'guard' && st.guard == 'high'
}

// One player and two ropes: the middle, then the station opposite to him; what is left is a line, and it is walked from one end
function hunter(X, st, at, him, me) {
  const to = (c, low) => ({ x: c[0], z: c[1], low: low === true && Math.hypot(c[0] - me.x, c[1] - me.z) < 2 })
  if (st.ropes.indexOf(6) < 0) return to(X.m9Post(at, 6), true)
  if (st.ropes.length < 2) return to(X.m9Post(at, (st.node + 3) % 6), true)
  const shut = st.ropes.filter(i => i != 6)[0], place = (st.node - shut + 6) % 6, before = X.m9Post(at, (shut + Math.max(1, place - 1)) % 6), d = Math.hypot(him[0] - me.x, him[1] - me.z)
  if (st.corner || place <= 1 || d <= 25) return to(him)
  // by the middle, so as not to push him the wrong way
  const mine = Math.hypot(before[0] - me.x, before[1] - me.z), middle = Math.hypot(at.x - me.x, at.z - me.z)
  return mine > 26 && middle > 3 ? to([at.x, at.z]) : to(before)
}
const step9 = (p, c, n) => { const d = Math.hypot(c.x - p.x, c.z - p.z), k = Math.min(n, d) / Math.max(1, d); p.x += (c.x - p.x) * k; p.z += (c.z - p.z) * k }
const runner = w => w.mobs.find(m => m.tags.indexOf('dop_runner') >= 0)
// flat on the ground, ten blocks beside the mark
function lie(g, p, at) {
  const a = g.run().m9.turn
  p.x = at.x - Math.sin(a) * 10
  p.z = at.z + Math.cos(a) * 10
  p.sneak = true
}
const trioOf = (w, i) => w.mobs.find(m => m.tags.indexOf('dop_trio' + i) >= 0)

// on the ground of the map, wherever its hills are
const foot = (g, p, x, z) => { p.x = x; p.z = z; p.y = g.w.slope ? g.w.slope(Math.floor(x), Math.floor(z)) : 65 }
// low behind one block, on the side the wind comes from; the block goes with the gust
function shelter(g, p, spot) {
  const st = g.run().m10, c = g.X.m10Upwind(st.wind, 1), key = g.w.key(p.dim, spot[0] + c[0], p.y, spot[1] + c[1]), stood = g.w.blocks[key]
  p.sneak = true
  g.w.blocks[key] = 'minecraft:stone'
  for (let i = 0; i < 20 && g.run() && g.run().m10 && g.run().m10.phase == 'warn'; i++) g.second()
  if (stood) g.w.blocks[key] = stood
  else delete g.w.blocks[key]
  p.sneak = false
}
// a cell of the map where the stake asked for can stand
function ground(g, at) {
  const { X, w } = g, st = g.run().m10, want = st.wants[st.got.length], map = X.m10Map(at, (x, z) => w.slope ? w.slope(x, z) : 65)
  for (let i = 0; i < map.length; i++) for (let j = 0; j < map.length; j++) {
    const dx = (i - X.m10Cells) * X.M10_CELL, dz = (j - X.m10Cells) * X.M10_CELL
    if (X.m10Side(dx, dz) == want[1] && X.m10Fits(map, st, want[0], i, j)) return [at.x + dx, at.z + dz]
  }
  assert.fail('a stake nobody can plant: ' + want)
}

// What the players do during one step. until: stops there, the step begun but not over.
function play(g, p, run, until) {
  const { X, w } = g, step = X.opsNow(run), at = run.places[step.place]
  const same = () => { const r = g.run(); return !!r && r.num == run.num && r.step == run.step }
  const foes = () => w.mobs.filter(m => m.tags.indexOf('dop_foe') >= 0)
  const fight = () => foes().forEach(m => g.kill(m))
  let guard = 0
  p.y = 65 // the step before may have left them on a hill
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
  } else if (step.kind == 'relay') {
    g.second(2)
    while (same() && guard++ < 40) {
      const from = run.places[step.from], l = g.run().m7.lamps, e = l.length ? l[l.length - 1] : [from.x, 0, from.z], d = Math.hypot(at.x - e[0], at.z - e[2]), k = Math.min(34, d) / d
      const next = [Math.floor(e[0] + (at.x - e[0]) * k), Math.floor(e[2] + (at.z - e[2]) * k)]
      goTo(p, { dim: at.dim, x: next[0], z: next[1] })
      g.place(p, BLOCK.lantern, next[0], 70, next[1])
      if (until) return
      g.second()
      fight()
    }
  } else if (step.kind == 'share') {
    g.second(2)
    p.sneak = true
    while (same() && guard++ < 20) {
      const i = g.run().m7.men.findIndex(m => m.got < m.need)
      assert(person(w, i), run.id + ': nobody asks')
      g.talk(p, person(w, i))
      if (until) break
    }
    p.sneak = false
    g.second()
  } else if (step.kind == 'tail') {
    let left = 4
    while (same() && guard++ < 900) {
      const m = person(w, 0), st = g.run().m7
      p.x = (m ? m.x : st ? st.man[0] : p.x) + 25
      p.z = m ? m.z : st ? st.man[1] : p.z
      p.sneak = !!st && st.phase != 'walk'
      g.second()
      walk(w, 'dop_m7_0', 4)
      if (until && !left--) break
    }
    p.sneak = false
  } else if (step.kind == 'sound') {
    g.second(2)
    g.place(p, 'minecraft:lightning_rod', at.x, 70, at.z)
    if (until) return
    const hid = g.run().m7.hid
    g.place(p, 'minecraft:lightning_rod', hid[0] + 1, 70, hid[1])
    g.second()
  } else if (step.kind == 'lure') {
    g.second(3)
    assert(w.mobs.some(m => m.tags.indexOf('dop_prey') >= 0), run.id + ': nobody to lure')
    if (until) return
    while (same() && guard++ < 80) {
      const pen = g.run().m7.pen, k = Math.max(0, 1 - guard / 20)
      goTo(p, { dim: at.dim, x: at.x + (pen[0] - at.x) * k, z: at.z + (pen[1] - at.z) * k })
      g.second()
      walk(w, 'dop_prey', 5)
    }
  } else if (step.kind == 'terms') {
    g.second(2)
    ;[0, 1].forEach(i => g.talk(p, person(w, i)))
    const st = g.run().m7, say = (c, l) => { X.m7TermsCmd(g.s, p, c, l); g.flush() }
    if (until) { say('water', 2); return }
    st.list.forEach((c, i) => say(X.M7_CLAUSES[i], c.low + 1))
    say(null, 0)
    g.second()
  } else if (step.kind == 'power') {
    g.second(2)
    machine(g, p, step.block, at.x + 2, at.z, 32, step.gap + 2)
    if (until) { g.second(12); return }
    while (same() && guard++ < step.sec * 2) { g.second(); fight() }
  } else if (step.kind == 'hold' || step.kind == 'guard') {
    if (until) { g.second(20); return }
    while (same() && guard++ < step.sec * 2) { g.second(); fight() }
  } else if (step.kind == 'posts') {
    g.second(3)
    if (until) { X.m8SendCmd(g.s, p, 0, 1); X.m8SendCmd(g.s, p, -1, 0); g.second(3); return }
    while (same() && guard++ < 200) {
      if (g.run().m8.phase == 'ready') X.m8SendCmd(g.s, p, -1, 0)
      g.second(2)
      fight()
    }
  } else if (step.kind == 'spy') {
    g.second(2)
    p.sneak = true
    for (let i = 0; same() && g.run().m8.known.length < 4 && guard++ < 15; i = (i + 1) % 5) {
      watch(g, p, i)
      g.second(5)
      fight()
      if (until) break
    }
    p.sneak = false
    if (until) return
    X.m8SpoilCmd(g.s, p, w.spoil || 'guards')
  } else if (step.kind == 'cross') {
    let still = false
    g.second(2)
    while (same() && guard++ < 900) {
      // straight on, ducking, and still for a while each time it listens
      const st = g.run().m8, c = st.stops[st.at][0], d = Math.hypot(c[0] - p.x, c[1] - p.z)
      still = st.noise >= 80 || (still && st.noise > 30)
      const k = still ? 0 : Math.min(1.3, d) / Math.max(1, d)
      p.sneak = true
      p.x += (c[0] - p.x) * k
      p.z += (c[1] - p.z) * k
      p.y = w.slope ? w.slope(Math.floor(p.x), Math.floor(p.z)) : 65
      g.second()
      fight()
      if (until && guard > 12) break
    }
    p.sneak = false
  } else if (step.kind == 'bout') {
    g.second(2)
    const en = champion(w)
    assert(en, run.id + ': no champion')
    g.talk(p, en)
    while (same() && guard++ < 300) {
      fence(g, p)
      g.second()
      if (same() && g.run().m8.phase == 'open') { g.hit(p, champion(w)); if (until) break }
    }
    p.sneak = false
  } else if (step.kind == 'course') {
    g.second(2)
    while (same() && guard++ < 10) {
      const st = g.run().m9, c = st.points[st.at + 1]
      p.x = c[0]; p.z = c[1]
      if (until && st.at == 2) { g.second(2); return }
      X.m9MarkCmd(g.s, p)
      if (same()) { g.second(3); fight() }
    }
  } else if (step.kind == 'chase') {
    g.second(3)
    while (same() && guard++ < 280) {
      const m = runner(w), st = g.run().m9
      if (!m) { g.second(); continue }
      const c = hunter(X, st, at, [m.x, m.z], p)
      p.sneak = c.low
      if (!c.low) step9(p, c, 5.6)
      walk(w, 'dop_runner', 8.5)
      g.second()
      if (same()) fight()
      if (until && g.run().m9.ropes.length == 2) break
    }
    p.sneak = false
  } else if (step.kind == 'ambush') {
    const st0 = () => g.run().m9
    p.x = at.x + 24
    if (!run.m9 || run.m9.step != run.step) g.second()
    lie(g, p, at)
    while (same() && st0().phase != 'fight' && guard++ < 200) {
      if (st0().phase == 'walk' && Math.abs(X.m9Along(st0(), st0().chief)) <= 3) { g.click(p, Math.floor(p.x), 64, Math.floor(p.z)); g.flush() } else g.second()
      if (same()) assert(w.mobs.filter(m => m.tags.indexOf('dop_col') >= 0).length <= X.m9Column(run, step), 'the column came twice')
      if (until && guard > 62) return
    }
    p.sneak = false
    while (same() && guard++ < 300) { w.mobs.filter(m => m.tags.indexOf('dop_col') >= 0).forEach(m => { if (same()) g.kill(m) }); if (same()) g.second() }
  } else if (step.kind == 'trio') {
    g.second(3)
    while (same() && guard++ < 400) {
      const st = g.run().m9
      if (st.sec > 0) { g.second(); continue }
      p.x = st.spot[0] + 11; p.z = st.spot[1]
      walk(w, 'dop_trio', 6)
      const alone = X.m9Alive(g.run()).length == 1, i = alone ? X.m9Alive(g.run())[0] : (st.out[0] || {}).i, m = i === undefined ? null : trioOf(w, i)
      if (m) {
        m.x = p.x - 2; m.z = p.z
        assert(!g.hit(p, m), run.id + ': the one who came out cannot be hurt')
        g.kill(m)
        if (until) return
      }
      if (same()) g.second()
    }
  } else if (step.kind == 'press') {
    // one squad covers, the other goes round, and they change places when the first is out of breath
    const line = () => w.mobs.filter(m => m.tags.indexOf('dop_line') >= 0)
    g.second(2)
    assert(line().length > 0, run.id + ' ' + step.id + ': no line')
    let gunner = 0
    while (same() && guard++ < 400) {
      const st = g.run().m10
      if (st.squads[gunner].job != 'cover') {
        if (st.squads[gunner].breath < 10) gunner = 1 - gunner
        g.X.m10SendCmd(g.s, p, 1 - gunner, 'rest')
        g.X.m10SendCmd(g.s, p, gunner, 'cover')
      }
      ;['dop_sq0', 'dop_sq1'].forEach(tag => walk(w, tag, 5))
      g.second()
      if (until && guard > 6) return
      const m = line()[0]
      if (guard % 3 == 0 && m && same()) { g.kill(m); g.flush() }
    }
  } else if (step.kind == 'dome') {
    if (!run.m10 || run.m10.step != run.step) g.second(2)
    const spot = g.run().m10.spot
    foot(g, p, spot[0] + 12.5, spot[2] + 0.5)
    g.second()
    // crouched, two blocks a second
    while (p.x > spot[0] + 1.5) { foot(g, p, p.x - 2, p.z); g.second(); assert.strictEqual(p.told.filter(t => t.key == 'm10.dome.fast').length, 0, 'a slow step is refused') }
    if (until) return
    while (same() && guard++ < 120) {
      g.second()
      if (same() && !g.run().m10.up) w.mobs.filter(m => m.tags.indexOf('dop_dome') >= 0).forEach(m => { if (same()) g.kill(m) })
    }
  } else if (step.kind == 'gale') {
    g.second(2)
    while (same() && guard++ < 400) {
      const st = g.run().m10, spot = st.spots[st.work.findIndex(n => n < X.M10_WORK)]
      foot(g, p, spot[0] + 0.5, spot[1] + 0.5)
      if (st.phase == 'warn') shelter(g, p, spot)
      else g.second()
      if (same()) fight()
      if (until && guard > 25) return
    }
  } else if (step.kind == 'survey') {
    g.second(2)
    while (same() && guard++ < 12) {
      const c = ground(g, at)
      foot(g, p, c[0], c[1])
      g.X.m10StakeCmd(g.s, p)
      if (until) return
      if (same()) g.second()
      if (same()) fight()
    }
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
// node tools/test_story.js 2/4: the second of four parts, which run side by side (tools/ci_checks.py). Each plays its own ways,
// the first also does all the rest. Without an argument: everything
const [PART, PARTS] = (process.argv[2] || '1/1').split('/').map(Number)
assert(PART >= 1 && PART <= PARTS, 'part ' + process.argv[2])
const mine = ways.filter((w, i) => i % PARTS == PART - 1)
const missing = {}, asked = {}
// a mark that falls on the lantern of another step stands above it, and the lantern is left alone
{
  const g = boot(newWorld(false)), run = { marks: [] }, at = { dim: 'dune:arrakis', x: 0, z: 0 }, spot = [2, 65, 2]
  g.X.opsLantern(g.s, run, at)
  g.X.opsClear(g.s, at.dim, spot)
  assert.deepStrictEqual(spot, [2, 69, 2], 'a mark inside a lantern')
  assert.strictEqual(g.w.blocks[g.w.key(at.dim, 2, 68, 2)], 'minecraft:lantern')
}
// the road of an escort or a load is never a few steps long, wherever the dice fall
mine.forEach(([id, way]) => X.OPS[id].ways[way].filter(step => step.from && X.OPS_PLACES[step.from] && X.OPS_PLACES[step.place]).forEach(step => {
  if (X.OPS_PLACES[step.place].from == step.from || X.OPS_PLACES[step.from].from == step.place) return
  for (let i = 0; i < 40; i++) {
    const at = begin(id, way, false)[0].run().places, a = at[step.from], b = at[step.place]
    assert(a.dim != b.dim || Math.hypot(a.x - b.x, a.z - b.z) >= 90, id + '/' + way + '/' + step.id + ': ' + step.from + ' and ' + step.place + ' side by side')
  }
}))
mine.forEach(([id, way]) => [false, true].forEach(find => {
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
mine.forEach(([id, way]) => X.OPS[id].ways[way].forEach((step, n) => {
  if (['hold', 'calm', 'guard', 'judge', 'tail', 'lure', 'terms', 'posts', 'spy', 'cross', 'bout', 'course', 'chase', 'ambush', 'press', 'gale', 'survey'].indexOf(step.kind) < 0 && !step.limit) return
  const [g, p] = begin(id, way, false)
  for (let i = 0; i < n; i++) play(g, p, g.run())
  if (step.kind == 'calm') {
    goTo(p, g.run().places[step.place])
    g.second(2)
    g.w.mobs.slice().forEach(m => { if (m.tags.indexOf('dop_angry') >= 0) g.kill(m) })
  } else if (step.kind == 'tail') {
    // four times under his nose; the third is still forgiven
    goTo(p, g.run().places[step.from])
    for (let i = 0, n = 0; i < 400 && g.run(); i++) {
      const m = person(g.w, 0), st = g.run().m7
      const close = !!m && !!st && st.phase == 'walk'
      if (m) { p.x = m.x + (close ? 5 : 25); p.z = m.z }
      g.second()
      if (close) assert(++n >= 4 ? !g.run() : g.run().m7.seen == n, `${id}/${way}/${step.id}: seen ${n}`)
    }
  } else if (step.kind == 'lure') {
    goTo(p, g.run().places[step.place])
    for (let i = 0; i < 6 && g.run(); i++) { g.second(2); g.w.mobs.slice().forEach(m => { if (m.tags.indexOf('dop_prey') >= 0) g.kill(m) }) }
    g.second()
  } else if (step.kind == 'terms') {
    goTo(p, g.run().places[step.place])
    g.second(2)
    const c = g.run().m7.list[0]
    // a level one side refuses, again and again
    g.X.m7TermsCmd(g.s, p, 'water', c.low > 0 ? 1 : 4)
    for (let i = 1; i < X.M7_OFFERS; i++) g.X.m7TermsCmd(g.s, p, null, 0)
    assert(g.run() && g.run().step == n, `${id}/${way}/${step.id}: lost too early`)
    g.X.m7TermsCmd(g.s, p, null, 0)
  } else if (step.kind == 'posts') {
    goTo(p, g.run().places[step.place])
    g.second(2)
    g.X.m8SendCmd(g.s, p, -1, 0)
    g.second(20)
    assert(g.run() && g.run().step == n, 'the place holds a while')
    g.second(40)
  } else if (step.kind == 'spy') {
    goTo(p, g.run().places[step.place])
    g.second(2)
    for (let i = 0; i < 80 && g.run(); i++) g.second()
  } else if (step.kind == 'cross') {
    goTo(p, g.run().places[step.from])
    g.second(2)
    // running down the middle, always
    for (let i = 0; i < 200 && g.run() && g.run().step == n; i++) {
      const st = g.run().m8, a = Math.atan2(st.to[1] - st.from[1], st.to[0] - st.from[0])
      p.x = st.from[0] + Math.cos(a) * (22 + (i % 2) * 5)
      p.z = st.from[1] + Math.sin(a) * (22 + (i % 2) * 5)
      g.second()
    }
  } else if (step.kind == 'bout') {
    goTo(p, g.run().places[step.place])
    g.second(2)
    g.talk(p, champion(g.w))
    for (let i = 0; i < 60 && g.run(); i++) { p.x = champion(g.w).x + 3.4; p.z = champion(g.w).z; g.second() }
  } else if (step.kind == 'course') {
    goTo(p, g.run().places[step.place])
    g.second(2)
    for (let i = 1; i <= X.M9_TRIES; i++) { assert(g.run() && g.run().step == n, 'a wrong mark too many'); g.X.m9MarkCmd(g.s, p) }
  } else if (step.kind == 'chase') {
    goTo(p, g.run().places[step.place])
    g.second(3)
    // always at his heels, without a rope
    for (let i = 0; i < 400 && g.run(); i++) { const m = runner(g.w); if (m) { walk(g.w, 'dop_runner', 8.5); step9(p, m, 5.6) } g.second(); if (g.run() && g.run().step != n) break }
  } else if (step.kind == 'ambush') {
    goTo(p, g.run().places[step.place])
    p.x += 24
    g.second()
    lie(g, p, g.run().places[step.place])
    for (let i = 0; i < 300 && g.run(); i++) g.second()
    p.sneak = false
  } else if (step.kind == 'press') {
    goTo(p, g.run().places[step.place])
    g.second(2)
    // both squads round the line, and nobody to keep the heads down
    for (let i = 0; i < 60 && g.run(); i++) { [0, 1].forEach(k => { if (g.run() && g.run().m10.squads[k].job != 'flank') g.X.m10SendCmd(g.s, p, k, 'flank') }); g.second() }
  } else if (step.kind == 'gale') {
    goTo(p, g.run().places[step.place])
    // standing in the open, whatever the wind
    for (let i = 0; i < 400 && g.run(); i++) g.second()
  } else if (step.kind == 'survey') {
    goTo(p, g.run().places[step.place])
    g.second(2)
    for (let i = 1; i <= X.M10_WRONG; i++) { assert(g.run() && g.run().step == n, 'a wrong stake too many'); g.X.m10StakeCmd(g.s, p) }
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
  const [g] = begin(id, way, find), run = g.run()
  Object.assign(asked, g.w.asked)
  X.OPS[id].ways[way].forEach((step, n, all) => {
    const from = ['carry', 'trail', 'drive'].indexOf(step.kind) >= 0 ? step.from : step.limit && n ? all[n - 1].place : null
    if (from) assert(dist(run.places[from], run.places[step.place]) <= 600, `${id}/${way}/${step.id}: ${Math.round(dist(run.places[from], run.places[step.place]))} blocks to go`)
  })
}))
mine.forEach(([id, way]) => X.OPS[id].ways[way].forEach((step, n) => {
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
    assert(all >= X.opsNow(g.run()).count, name + ': what was built is not known ' + all + ' of ' + X.opsNow(g.run()).count)
    goTo(p, g.run().places[step.place])
    // the work only: blocks of another step may stand at the same height
    const up = () => g.run().work.filter(k => g.w.blocks[p.dim + '|' + k.replace(/,/g, '|')])
    for (let i = 0; i < 300 && up().length >= X.m3Work(g.run()); i++) g.second()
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
if (PART > 1) {
  console.log(`stories, part ${PART} of ${PARTS}: ${mine.length} ways played, cut and lost`)
  process.exit(0)
}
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

// ---------- the four kinds of dune_story_p0: a fair chance, a real choice, and no way round ----------
{
  const all = [].concat(...ways.map(([id, way]) => X.OPS[id].ways[way].map((step, n) => ({ id, way, step: n, kind: step.kind, n: 1, diff: 'standard' }))))
  const of = kind => Object.assign({}, all.filter(r => r.kind == kind)[0])
  // posts: a third of the enemy never comes where it is awaited for nothing, one side is told, two are in doubt until somebody looks
  for (let i = 0; i < 60; i++) {
    const run = of('posts'), st = X.m8Posts(run, Math.random)
    assert.strictEqual(st.plan.slice().sort().join(), '0,1,2')
    ;[4, 7, 12].forEach(total => { const c = X.m8Coming(st, total); assert.strictEqual(c.reduce((a, b) => a + b, 0), total); assert.strictEqual(c.filter(n => n == 0).length, 1) })
    assert.strictEqual([0, 1, 2].filter(side => X.m8Knows(st, side) < 0).length, 2)
    assert.strictEqual(X.m8Waiting(run, 1, [st.told], false), '', 'the side already told teaches nothing')
    assert.strictEqual(X.m8Waiting(run, 1, [(st.told + 1) % 3], false), 'seen')
    assert([0, 1, 2].every(side => X.m8Knows(st, side) == st.plan[side]))
    X.m8Waiting(run, 0, [], true)
    // the heart held for 39 seconds is not lost, and an enemy driven out gives the time back
    for (let k = 0; k < 39; k++) assert(X.m8Fighting(run, 1, 3, 1, Math.random) != 'lost')
    for (let k = 0; k < 30; k++) X.m8Fighting(run, 1, 3, 0, Math.random)
    for (let k = 0; k < 30; k++) assert(X.m8Fighting(run, 1, 3, 1, Math.random) != 'lost')
    // a squad thrown away gets one man back, not three
    st.squads[0].men = 0
    let end = ''
    for (let k = 0; k < 6 && !end; k++) end = X.m8Fighting(run, 1, 0, 0, Math.random)
    assert.strictEqual(end, 'beaten')
    assert.strictEqual(st.squads[0].men, 1)
    assert(st.phase == 'ready' && !st.seen && st.wave == 1)
  }
  // spy: ducking far away is never seen, standing is seen during the sweep only, and close by always
  {
    const eye = (d, low) => [{ d, low, clear: true }], out = (d, low) => { const run = of('spy'); X.m8Spy(run, Math.random); let n = 0; for (let i = 0; i < 200; i++) { const o = X.m8Sentries(run, 1, eye(d, low)); if (o == 'seen' || o == 'lost') n++; if (o == 'lost') break } return n }
    assert.strictEqual(out(30, true), 0)
    assert.strictEqual(out(60, false), 0)
    assert.strictEqual(out(30, false), 4)
    assert.strictEqual(out(8, true), 4)
  }
  // cross: the ground decides. Seconds and worms for somebody who runs, walks or ducks, in a straight line or by the side
  const cross = (pace, low, careful, len) => {
    const run = of('cross'), st = X.m8Cross(run, { x: 0, z: 0 }, { x: len, z: 0 }, Math.random)
    let x = 0, z = 0, t = 0, worms = 0, still = false
    while (!st.over && t++ < 1500) {
      const c = st.stops[st.at][careful == 'aside' && st.stops[st.at].length > 1 ? 1 : 0], d = Math.hypot(c[0] - x, c[1] - z)
      still = !!careful && (st.noise >= 80 || (still && st.noise > 30))
      const go = still ? 0 : Math.min(pace, d)
      x += (c[0] - x) * go / Math.max(1, d); z += (c[1] - z) * go / Math.max(1, d)
      const o = X.m8Walking(run, 1, [{ x, z, speed: go, low, ride: false }])
      if (o) worms += o == 'half' ? 0 : 1
      if (o == 'lost') return { lost: true, t }
      if (o == 'worm') { x = st.last[0]; z = st.last[1] }
      X.m8Reach(run, x, z)
    }
    return { lost: false, t, worms }
  }
  ;[160, 220, 300].forEach(len => {
    assert(cross(5.6, false, '', len).lost, len + ': running straight on gets through')
    ;[[1.3, true, 'yes'], [4.3, false, 'yes'], [4.3, false, 'aside']].forEach(how => { const r = cross(how[0], how[1], how[2], len); assert(!r.lost && r.worms == 0 && r.t < 420, len + ' ' + how + ': ' + JSON.stringify(r)) })
  })
  {
    // whoever works far from the way is not part of it, even in the middle of it; both ways and both ends are
    const st = X.m8Cross(of('cross'), { x: 0, z: 0 }, { x: 240, z: 0 }, Math.random)
    st.stops.forEach(list => list.forEach(c => assert(X.m8OnWay(st, c[0], c[1]))))
    assert(X.m8OnWay(st, 0, 0) && X.m8OnWay(st, -20, 10))
    ;[[120, 90], [120, -150], [-100, 0], [330, 0]].forEach(c => assert(!X.m8OnWay(st, c[0], c[1]), String(c)))
    // spy: nobody at the bottom of a hole or on top of a roof
    assert.strictEqual(X.m8Stand([[0, 60, 0], [1, 70, 0], [2, 71, 0], [3, 95, 0]])[1], 71)
    assert.strictEqual(X.m8Stand([[0, 60, 0]])[1], 60)
  }
  {
    // two thumpers, never at the same time
    const run = of('cross'), st = X.m8Cross(run, { x: 0, z: 0 }, { x: 200, z: 0 }, Math.random)
    assert.strictEqual(X.m8Thump(run), 'ok'); assert.strictEqual(X.m8Thump(run), 'no')
    for (let i = 0; i < 15; i++) X.m8Walking(run, 1, [{ x: 100, z: 0, speed: 6, low: false, ride: false }])
    assert.strictEqual(st.noise, 0)
    assert.strictEqual(X.m8Thump(run), 'ok')
    st.quiet = 0
    assert.strictEqual(X.m8Thump(run), 'no')
  }
  // bout: who answers wins, who stands there loses, and a group has more to do but never without end
  const bout = (n, right, greedy) => {
    const run = Object.assign(of('bout'), { n }), st = X.m8Bout(run)
    X.m8Accept(run, 'Ana')
    assert.strictEqual(X.m8Accept(run, 'Bo'), 'no', 'one at a time')
    for (let t = 0; t < 600; t++) {
      const foe = !right ? { d: 3.4, low: false } : st.guard == 'high' ? { d: 2, low: true } : st.guard == 'low' ? { d: 6, low: false } : { d: 2, low: false }
      const o = X.m8Fencing(run, 1, foe, Math.random)
      if (o == 'lost') return 'lost'
      if (st.phase == 'open') for (let k = 0; k < (greedy ? 5 : 1); k++) if (X.m8Strike(run, 'Ana') == 'won') return t
    }
    return 'endless'
  }
  for (let i = 0; i < 40; i++) {
    ;[1, 4, 12].forEach(n => [false, true].forEach(greedy => { const r = bout(n, true, greedy); assert(typeof r == 'number' && r < 240, 'bout of ' + n + ': ' + r) }))
    assert.strictEqual(bout(1, false), 'lost')
  }
  assert.strictEqual(X.m8Need({ n: 1 }), 5)
  assert.strictEqual(X.m8Need({ n: 40 }), 8)
}

// ---------- the four kinds in the world: hills, choices, and who may do what ----------
{
  const list = kind => [].concat(...ways.map(([id, way]) => X.OPS[id].ways[way].map((step, n) => ({ id, way, step, n })))).filter(q => q.step.kind == kind)
  const hills = (x, z) => 70 + Math.floor(7 * Math.sin(x / 6) + 6 * Math.cos(z / 7))
  // the lamps of a relay are set on tops, which the player of this test does not look for
  const start = (q, slope) => { const [g, p] = begin(q.id, q.way, false); for (let i = 0; i < q.n; i++) { if (slope && g.X.opsNow(g.run()).kind != 'relay') g.w.slope = hills; play(g, p, g.run()) } if (slope) g.w.slope = hills; return [g, p] }
  const squad = (g, i) => g.w.mobs.filter(m => m.tags.indexOf('dop_m8g' + i) >= 0)
  // everything stands on the ground of a hill, and the step is won there as on the flat
  ;['posts', 'spy', 'cross', 'bout', 'course', 'chase', 'ambush', 'trio', 'press', 'dome', 'gale', 'survey'].forEach(kind => list(kind).forEach(q => {
    const [g, p] = start(q, true)
    play(g, p, g.run(), true)
    g.w.mobs.filter(m => !m.orders && m.tags.some(t => /^dop_(m8|m9|m10$|champ)/.test(t))).forEach(m => assert(Math.abs(m.y - hills(Math.floor(m.x), Math.floor(m.z))) <= 3, `${q.id}/${kind}: somebody at ${m.y}, ground ${hills(Math.floor(m.x), Math.floor(m.z))}`))
    play(g, p, g.run())
    assert(!g.run() || g.run().step == q.n + 1, q.id + '/' + q.way + ': ' + kind + ' cannot be won on a slope')
  }))
  // posts: an order moves one squad and is given once; a fallen man is missed until the wave is beaten
  {
    const q = list('posts')[0], [g, p] = start(q), at = g.run().places[q.step.place]
    goTo(p, at)
    g.second(3)
    assert([0, 1, 2].every(i => squad(g, i).length == 3))
    const before = squad(g, 1)[0].orders || 0
    g.X.m8SendCmd(g.s, p, 1, 0)
    const c = g.X.m8Side(g.run().m8, at, 0, 14), goal = squad(g, 1)[0].goal
    assert(Math.hypot(goal[0] - c.x, goal[1] - c.z) < 6, 'the squad goes elsewhere')
    g.X.m8SendCmd(g.s, p, 1, 0)
    assert.strictEqual((squad(g, 1)[0].orders || 0) - before, 1)
    p.x = at.x + 900
    g.X.m8SendCmd(g.s, p, 1, 2)
    assert.strictEqual(g.run().m8.squads[1].side, 0, 'orders from the other end of the world')
    goTo(p, at)
    g.X.m8SendCmd(g.s, p, -1, 0)
    g.second(3)
    g.kill(squad(g, 2)[0], null)
    g.second(8)
    assert.strictEqual(squad(g, 2).length, 2, 'a dead man came back at once')
    assert.strictEqual(g.run().m8.squads[2].men, 2)
  }
  // spy: nothing is chosen before four people are known, a spectator sees nothing, the choice changes the steps after it
  list('spy').forEach(q => X.M8_SPOILS.forEach(what => {
    const [g, p] = start(q), at = g.run().places[q.step.place], steps = () => JSON.stringify(g.X.opsSteps(g.run()))
    goTo(p, at)
    g.second(2)
    g.X.m8SpoilCmd(g.s, p, what)
    assert(g.run().step == q.n && !g.run().m8.spoil, 'chosen without looking')
    p.ghost = true
    watch(g, p, 0)
    g.second(6)
    assert.strictEqual(g.run().m8.known.length, 0, 'a spectator spies')
    p.ghost = false
    g.w.spoil = what
    const old = steps()
    play(g, p, g.run())
    assert.strictEqual(g.run().step, q.n + 1)
    assert.notStrictEqual(steps(), old, `${q.id}/${q.way}: ${what} changes nothing`)
  }))
  // each of the three choices has a step of its own, or two of them would be worth the same
  list('spy').forEach(q => {
    const turns = X.OPS[q.id].turns[q.way]
    const hit = X.M8_SPOILS.map(what => turns.filter(t => t.when == 'spy.' + what).map(t => t.at || t.before).join())
    assert.strictEqual(new Set(hit).size, hit.length, `${q.id}/${q.way}: two choices change the same step (${hit.join(' / ')})`)
  })
  // a man watched beforehand asks for fewer touches
  {
    const q = list('spy').find(o => o.id == 'wx_grumman')
    if (q) {
      const [g] = start(q), run = g.run()
      run.step = g.X.opsSteps(run).findIndex(o => o.id == 'master')
      const plain = g.X.m8Need(run)
      run.flags = ['spy.guards']
      assert(g.X.m8Need(run) < plain, 'watching the master changes nothing to the bout')
    }
  }
  // bout: an arrow, a friend and a blow against his guard do nothing; he cannot be killed
  {
    const q = list('bout')[0], [g, p] = start(q), bo = g.w.players.find(o => o != p)
    goTo(p, g.run().places[q.step.place])
    goTo(bo, p)
    g.second(2)
    const en = champion(g.w)
    assert(g.hit(p, en), 'he can be hurt before the bout')
    g.talk(p, en)
    let guard = 0
    while (g.run().m8.phase != 'open' && guard++ < 60) { assert(g.hit(p, champion(g.w)), 'hurt behind his guard'); fence(g, p); g.second() }
    assert.strictEqual(g.run().m8.phase, 'open')
    g.hit(p, champion(g.w), true)
    g.hit(bo, champion(g.w))
    assert.strictEqual(g.run().m8.given, 0, 'an arrow or a friend counts')
    assert(g.hit(p, champion(g.w)), 'the blow really hurts him')
    assert.strictEqual(g.run().m8.given, 1)
    // the one who fights leaves: the bout begins again, for anybody
    g.w.players = [bo]
    g.second(24)
    assert(g.run() && g.run().m8.who == '' && g.run().m8.given == 0)
    g.talk(bo, champion(g.w))
    assert.strictEqual(g.run().m8.who, 'Bo')
  }
}

// ---------- the seven kinds of dune_story_n0: a fair chance, and no way round ----------
{
  const all = [].concat(...ways.map(([id, way]) => X.OPS[id].ways[way].map((step, n) => ({ id, way, step: n, kind: step.kind, n: 1, diff: 'standard' }))))
  const of = kind => Object.assign({}, all.filter(r => r.kind == kind)[0]), flat = () => 70
  // terms: whoever listens and keeps count signs before the last offer, whatever the two sides want
  const secrets = []
  ;[0, 1, 2].forEach(low => [0, 1].forEach(w => secrets.push({ low, high: low + w })))
  let most = 0
  for (let k = 0; k < 300; k++) {
    const run = of('terms'), st = X.m7Terms(run, Math.random)
    let open = [[]]
    st.list.forEach((c, i) => { open = [].concat(...open.map(o => secrets.map(q => o.concat([{ low: q.low, high: q.high, more: c.more }])))) })
    const told = [0, 1].map(side => X.m7Slip(st, side))
    open = open.filter(list => told.every(([i, level], side) => (list[i].more == side ? list[i].low : list[i].high) == level))
    const says = (list, offer) => [0, 1].map(side => list.filter((c, i) => X.m7Refuses(c, side, offer[i])).length).join()
    let out = '', n = 0
    while (out != 'signed') {
      let best = null, most1 = -1
      for (let o = 0; o < 64; o++) {
        const offer = [o & 3, o >> 2 & 3, o >> 4], good = open.filter(list => says(list, offer) == '0,0').length
        if (good > most1) { most1 = good; best = offer }
      }
      best.forEach((l, i) => X.m7Set(run, X.M7_CLAUSES[i], l))
      out = X.m7Offer(run)
      n++
      assert(out != 'lost', 'terms: lost by somebody who kept count')
      const heard = st.last.join()
      open = open.filter(list => says(list, best) == heard)
    }
    most = Math.max(most, n)
  }
  assert(most > 1 && most <= X.M7_OFFERS, 'terms: ' + most + ' offers')
  // sound: the distances are enough to find it before the first patrol, wherever it is
  for (let k = 0; k < 60; k++) {
    const run = of('sound'), at = { x: 0, z: 0 }, spread = X.opsNow(run).spread, st = X.m7Bury(run, at, Math.random)
    let open = []
    for (let x = -spread - 1; x <= spread + 1; x++) for (let z = -spread - 1; z <= spread + 1; z++) if (Math.hypot(x, z) <= spread + 1) open.push([x, z])
    let out = '', n = 0, rod = [0, 0]
    while (out != 'found') {
      out = X.m7Rod(run, rod[0], rod[1])
      assert(['heard', 'deaf', 'found'].indexOf(out) >= 0 && n < 12, 'sound: ' + out + ' after ' + n)
      n++
      open = open.filter(q => { const d = Math.hypot(rod[0] - q[0], rod[1] - q[1]); return out == 'deaf' ? d > 109 : d > 3 && Math.max(3, Math.round(d / 3) * 3) == st.last })
      if (out != 'found') rod = open[Math.floor(open.length / 2)]
    }
  }
  // share: any two of the three in full, never all, and each one served makes a step of that way lighter
  const pairs = {}
  for (let k = 0; k < 60; k++) {
    const run = of('share'), st = X.m7Share(run, Math.random), two = [[0, 1], [0, 2], [1, 2]][k % 3]
    run.flags = []
    assert(st.men.reduce((n, m) => n + m.need, 0) > st.stock, 'share: enough for all')
    two.forEach(i => { while (st.men[i].got < st.men[i].need) assert(X.m7Hand(run, i) != 'no', 'share: two of them do not fit') })
    assert.deepStrictEqual(run.flags, two.map(i => 'share.' + st.men[i].role))
    pairs[run.flags.slice().sort().join()] = 1
  }
  assert.strictEqual(Object.keys(pairs).length, 3)
  all.filter(r => r.kind == 'share').forEach(r => ['smiths', 'bearers', 'scouts'].forEach(role => {
    const plain = X.OPS[r.id].ways[r.way], less = X.opsSteps(Object.assign({}, r, { flags: ['share.' + role] })), changed = less.filter((s, i) => s != plain[i])
    const weight = s => (s.count || 0) + (s.loads || 0) * 9 + (s.guards || 0) * 3 + (s.sec || 0) / 60
    assert(less.length == plain.length && changed.length == 1, r.id + ': ' + role + ' changes nothing')
    const was = plain[less.indexOf(changed[0])]
    assert(was.id == changed[0].id && was.kind == changed[0].kind && weight(changed[0]) < weight(was), r.id + ': ' + role + ' does not help')
  }))
  // relay: too far, behind a hill, one put out in the middle and put back
  {
    const run = of('relay'), from = { x: 0, z: 0 }, at = { x: 100, z: 0 }, hill = x => x > 45 && x < 55 ? 90 : 70
    const st = X.m7Relay(run)
    assert.strictEqual(X.m7Light(run, from, at, [60, 70, 0], flat), 'far')
    assert.strictEqual(X.m7Light(run, from, at, [36, 71, 0], hill), 'ok')
    assert.strictEqual(X.m7Light(run, from, at, [70, 71, 0], hill), 'hidden')
    assert.strictEqual(X.m7Light(run, from, at, [70, 71, 0], flat), 'ok')
    assert.strictEqual(X.m7Light(run, from, at, [95, 71, 0], flat), 'ok')
    assert(st.home && X.m7Done(run))
    assert(X.m7Dark(run, 70, 71, 0) && !st.home && st.lamps.length == 1 && st.spare.length == 1)
    assert.strictEqual(X.m7Light(run, from, at, [68, 71, 0], flat), 'ok')
    assert(st.home, 'relay: the lights still standing are forgotten')
  }
  // tail: crouched he passes, upright he is seen; nobody near and the man is found again one stop back, without a loss
  {
    const run = of('tail'), st = X.m7Tail(run, { x: 0, z: 0 }, { x: 200, z: 0 }, () => 0.5), eye = (d, low) => [{ d, low }]
    assert.strictEqual(X.m7Watch(run, 1, eye(5, true), false), '', 'he walks under the nose of somebody')
    assert.strictEqual(X.m7Watch(run, 1, eye(30, false), false), 'walk')
    assert.strictEqual(X.m7Watch(run, 1, eye(30, false), true), 'warn')
    let out = ''
    for (let i = 0; i < 9 && out != 'look'; i++) out = X.m7Watch(run, 1, eye(30, true), false)
    assert.strictEqual(out, 'look')
    assert.strictEqual(X.m7Watch(run, 1, eye(30, true), false), '', 'seen while crouched')
    assert.strictEqual(X.m7Watch(run, 1, eye(30, false), false), 'seen')
    for (let i = 0; i < 30 && st.phase != 'walk'; i++) X.m7Watch(run, 1, eye(30, true), false)
    const at = st.at
    for (let i = 0, end = ''; i < 40 && end != 'gone'; i++) { end = X.m7Watch(run, 1, eye(100, false), false); assert(i < 30, 'he never waits') }
    assert(st.seen == 1 && st.phase == 'rest' && st.at == Math.max(1, at - 1))
  }
  // power: no machine, one that stands still, an engine beside it: the clock does not move
  {
    const run = of('power'), st = X.m7Power(run), gap = X.opsNow(run).gap
    ;[[null, 'none'], [{ speed: 0, gap: 40 }, 'still'], [{ speed: 64, gap: -1 }, 'still'], [{ speed: 64, gap: gap - 1 }, 'close']].forEach(([m, why]) => assert.strictEqual(X.m7Turning(run, 5, m), why))
    assert.strictEqual(st.sec, 0)
    assert.strictEqual(X.m7Turning(run, 5, { speed: -16, gap }), 'ok')
    assert.strictEqual(st.sec, 5)
  }
}

// ---------- the seven kinds in the world: what the rules alone cannot tell ----------
{
  const at = kind => { const r = [].concat(...ways.map(([id, way]) => X.OPS[id].ways[way].map((step, n) => ({ id, way, step, n })))); return r.filter(q => q.step.kind == kind) }
  const start = q => { const [g, p] = begin(q.id, q.way, false); for (let i = 0; i < q.n; i++) play(g, p, g.run()); return [g, p] }
  // tail: a spectator under his nose is nobody, and an order is not repeated every second (each one stops him)
  {
    const [g, p] = start(at('tail')[0]), ghost = player(g.w, 'ghost')
    ghost.ghost = true
    const from = g.run().places[at('tail')[0].step.from]
    goTo(p, { dim: from.dim, x: from.x + 25, z: from.z })
    for (let i = 0; i < 12; i++) {
      const m = person(g.w, 0)
      if (m) { goTo(ghost, { dim: p.dim, x: m.x, z: m.z }); p.x = m.x + 25; p.z = m.z }
      g.second()
      walk(g.w, 'dop_m7_0', 2)
    }
    assert(g.run().m7.phase != 'rest' && g.run().m7.seen == 0, 'tail: a spectator stops the man or gives the others away')
    assert(person(g.w, 0).orders < 8, 'tail: an order every second')
  }
  // the dress of a job: people, suspects
  at('tail').concat(at('share')).filter(q => /@/.test(q.step.people)).forEach(q => {
    const [g, p] = start(q), pl = g.run().places[q.step.from || q.step.place]
    goTo(p, { dim: pl.dim, x: pl.x + 25, z: pl.z })
    g.second(3)
    assert(person(g.w, 0).name.indexOf('dune:' + q.step.people.split('@')[1].replace(/^(?!.*\/)/, 'errants/')) > 0, q.id + ': ' + q.step.people + ' has no dress')
  })
  // power: the machine is found at any height, and not outside of the place
  {
    const q = at('power')[0], [g, p] = start(q), pl = g.run().places[q.step.place]
    goTo(p, pl)
    g.second(2)
    machine(g, p, q.step.block, pl.x + 12, pl.z, 32, 40)
    g.second(10)
    assert.strictEqual(g.run().m7.why, 'none')
    const k = Object.keys(g.w.engines)[0], e = g.w.engines[k], low = g.w.key(p.dim, pl.x - 9, 40, pl.z + 9)
    g.w.engines = { [low]: e }
    g.w.blocks[low] = q.step.block
    g.second(10)
    assert.strictEqual(g.run().m7.why, 'ok', 'power: a machine under a roof is not seen')
  }
  // lure: a planet full of soldiers sends them four by four, and that does not use up the groups
  {
    const q = at('lure')[0], [g, p] = start(q), pl = g.run().places[q.step.place]
    for (let i = 0; i < 200; i++) mob(g.w, pl.dim, 'x', 9999, 65, 9999, ['dune_front'])
    const run = g.run()
    run.n = 6
    run.diff = 'harsh'
    g.w.saved[Object.keys(g.w.saved).find(k => g.w.saved[k].indexOf('"run"') >= 0)] = JSON.stringify(Object.assign(JSON.parse(g.w.saved[Object.keys(g.w.saved).find(k => g.w.saved[k].indexOf('"run"') >= 0)]), { run }))
    goTo(p, pl)
    g.second(6)
    const st = g.run().m7
    assert(X.m7Wanted(g.run()) > 4, 'lure: this case needs a large group')
    assert(st.live >= X.m7Wanted(g.run()) && st.groups == 1, `lure: ${st.live} came, ${st.groups} groups gone`)
  }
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
  ;[].concat(step.people || []).forEach(t => assert(java.indexOf('"' + t.split('@')[0] + '"') >= 0, name + ': ' + t))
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
// ---------- the four plays of lot 6: rules only ----------
{
  const all = [].concat(...ways.map(([id, way]) => X.OPS[id].ways[way].map((step, n) => ({ id, way, step: n, kind: step.kind }))))
  const of = (kind, n, diff) => { const c = all.filter(r => r.kind == kind)[0]; return { id: c.id, way: c.way, step: c.step, n: n || 1, diff: diff || 'standard', flags: [] } }
  const seeds = fn => { for (let i = 0; i < 300; i++) fn(i) }
  // course: the way that the needle and the chart give, corrected by the sun, always leads to the cairn; followed blindly it never does
  seeds(() => {
    const run = of('course'), at = { x: 100, z: -50 }, st = X.m9Course(run, at, Math.random)
    assert.strictEqual(st.points.length, X.M9_LEGS + 1)
    st.legs.forEach((leg, i) => {
      const from = st.points[i], to = st.points[i + 1], north = X.M9_WINDS.indexOf(X.m9North(leg)), reads = X.M9_WINDS.indexOf(X.m9Reads(leg))
      const walk = head => [from[0] + Math.sin(head * Math.PI / 4) * leg.far, from[1] - Math.cos(head * Math.PI / 4) * leg.far]
      const good = walk((reads + north) % 8), blind = walk(reads)
      assert(Math.hypot(good[0] - to[0], good[1] - to[1]) <= 2, 'the corrected bearing leads to the cairn')
      assert(Math.hypot(blind[0] - to[0], blind[1] - to[1]) > 7, 'the needle alone never does')
      assert.strictEqual(X.m9Mark(run, good[0], good[1]), i == X.M9_LEGS - 1 ? 'over' : 'found')
    })
    assert(run.flags.indexOf('course.clean') >= 0)
  })
  {
    const run = of('course'), st = X.m9Course(run, { x: 0, z: 0 }, Math.random), out = []
    for (let i = 0; i < X.M9_TRIES; i++) out.push(X.m9Mark(run, 900, 900))
    assert.strictEqual(out.join(), 'miss,miss,miss,miss,miss,lost')
    assert(run.flags.length == 0 && st.at == 0)
  }
  // chase: running after him is useless for one, two ropes always end it, and nobody is caught by a player who does nothing
  const chase = (speed, ropes, n) => {
    const run = of('chase', n), at = { x: 0, z: 0 }, st = X.m9Chase(run, Math.random), him = { x: X.m9Post(at, st.node)[0], z: X.m9Post(at, st.node)[1] }, a = Math.random() * 6.28, me = { x: Math.cos(a) * 40, z: Math.sin(a) * 40 }
    let low = 0
    for (let t = 1; t < 400; t++) {
      const c = ropes ? hunter(X, st, at, [him.x, him.z], me) : { x: him.x, z: him.z }
      if (c.low) { if (++low == 2) X.m9Rope(run, at, me.x, me.z) } else { low = 0; step9(me, c, speed) }
      const out = X.m9Running(run, 1, at, [him.x, him.z], [me])
      if (out == 'caught' || out == 'lost') return { out, sec: st.sec, quick: run.flags.indexOf('chase.quick') >= 0 }
      if (out == 'drag') { him.x = X.m9Post(at, st.node)[0]; him.z = X.m9Post(at, st.node)[1] }
      if (st.next >= 0) step9(him, { x: X.m9Post(at, st.next)[0], z: X.m9Post(at, st.next)[1] }, 8.5)
    }
    return { out: 'endless' }
  }
  let bare = 0
  seeds(() => {
    ;[4.3, 5.6].forEach(v => { const r = chase(v, true); assert.strictEqual(r.out, 'caught', 'ropes at ' + v); assert(r.sec < 200) })
    if (chase(5.6, false).out == 'caught') bare++
  })
  assert(bare <= 6, `caught ${bare} times of 300 without a rope`)
  {
    const run = of('chase'), at = { x: 0, z: 0 }, st = X.m9Chase(run, Math.random), free = [0, 1, 2, 3, 4, 5].filter(i => i != st.node), tie = i => X.m9Rope(run, at, X.m9Post(at, i)[0], X.m9Post(at, i)[1])
    assert.strictEqual(tie(st.node), 'his')
    assert.strictEqual(X.m9Rope(run, at, 300, 300), 'far')
    assert.strictEqual([tie(free[0]), tie(free[1]), tie(free[2]), tie(free[0]), tie(free[2])].join(), 'set,set,none,taken,set')
    for (let i = 0; i < 1000; i++) assert.strictEqual(X.m9Running(run, 1, at, X.m9Post(at, st.node), [{ x: 90, z: 0 }]), '', 'the time only runs once he is awake')
  }
  // ambush: the signal is good when the chief is at the mark, and at no other moment
  ;[0, 1, 2].forEach(chief => {
    const seen = {}
    for (let wait = 0; wait < 90; wait++) {
      const run = of('ambush'), at = { dim: 'dune:arrakis', x: 0, z: 0 }, st = X.m9Ambush(run, () => (chief + 0.5) / 3), me = [{ x: -Math.sin(st.turn) * 10, z: Math.cos(st.turn) * 10, low: true }]
      let out = ''
      assert.strictEqual(X.m9Signal(run), 'no')
      for (let i = 0; i < X.M9_HIDE; i++) X.m9Marching(run, 1, at, me)
      for (let i = 0; i < wait && out != 'lost'; i++) { out = X.m9Marching(run, 1, at, me); assert(out != 'seen', 'who lies ten blocks away is never seen') }
      if (out == 'lost') { seen.lost = 1; continue }
      const s = X.m9Along(st, st.chief), got = X.m9Signal(run)
      seen[got] = (seen[got] || 0) + 1
      assert.strictEqual(got, Math.abs(s) <= X.M9_MARK ? 'clean' : s < 0 ? 'early' : 'late')
      assert.strictEqual(run.flags.indexOf('ambush.clean') >= 0, got == 'clean')
    }
    assert(seen.clean >= 4 && seen.early && seen.late && seen.lost, 'the moment lasts at least four seconds: ' + JSON.stringify(seen))
  })
  {
    const run = of('ambush'), at = { dim: 'dune:arrakis', x: 0, z: 0 }, st = X.m9Ambush(run, Math.random)
    let out = ''
    for (let i = 0; i < 200 && out != 'seen' && out != 'lost'; i++) out = X.m9Marching(run, 1, at, [{ x: -Math.sin(st.turn) * 10, z: Math.cos(st.turn) * 10, low: false }])
    assert.strictEqual(out, 'seen', 'who stands is seen')
    assert(!st.clean && st.shock == 0 && run.flags.length == 0)
  }
  // trio: side by side nobody can be hurt; one comes out for who stands back, never the same twice in a row, and the last is alone
  ;[1, 2, 3, 5, 8].forEach(n => {
    const run = of('trio', n), st = X.m9Trio(run), men = X.m9Men(run), at = { x: 0, z: 0 }
    assert(men >= 3 && men <= 6 && X.m9Outs(run) < men - 1)
    const all = () => X.m9Alive(run).map(i => ({ i, x: Math.cos(i * Math.PI * 2 / men) * 1.5, z: Math.sin(i * Math.PI * 2 / men) * 1.5 }))
    assert(all().every(m => X.m9Covered(all(), m.i)))
    for (let k = 0; k < 60; k++) assert(!X.m9Standing(run, 1, at, all(), [{ id: 'a', x: 4, z: 0 }]).out, 'too close draws nobody')
    for (let k = 0; k < 60; k++) assert(!X.m9Standing(run, 1, at, all(), [{ id: 'a', x: 30, z: 0 }]).out, 'too far draws nobody')
    const picks = []
    for (let k = 0; k < 120; k++) { const d = X.m9Standing(run, 1, at, all(), [{ id: 'a', x: 11, z: 0 }]); if (d.out) picks.push(d.out.i); assert(st.out.length <= X.m9Outs(run)) }
    assert(picks.length >= 5 && picks.every((c, i) => !i || c != picks[i - 1]), 'n ' + n + ': ' + picks.join())
    for (let r = 0; r < X.m9Rings({}); r++) for (let i = 0; i < men; i++) assert.strictEqual(X.m9Fell(run, i), i < men - 1 ? '' : r ? 'over' : 'ring')
    assert(!X.m9Covered([{ i: 2, x: 0, z: 0 }], 2))
  })
  // what is done well lightens a later step
  ways.forEach(([id, way]) => {
    ;((X.OPS[id].turns || {})[way] || []).filter(t => /^(course|chase|ambush|press|dome|gale|survey)\./.test(t.when)).forEach(t => {
      const run = { id, way, step: 0, n: 1, diff: 'standard', flags: [] }, sum = () => X.opsSteps(run).reduce((a, s) => a + s.min, 0), before = sum()
      run.flags.push(t.when)
      assert(sum() < before, `${id}/${way}: ${t.when} gives nothing`)
    })
  })
}
// in the world: the covered man is not hurt, a shot at the column warns it, and a restart keeps what was done
{
  const first = kind => { const [id, way] = ways.filter(([i, w]) => X.OPS[i].ways[w][0].kind == kind)[0]; return begin(id, way, false) }
  let [g, p] = first('trio')
  p.x = g.run().places[X.opsNow(g.run()).place].x + 14
  p.z = g.run().places[X.opsNow(g.run()).place].z
  g.second(4)
  assert(trioOf(g.w, 0) && g.hit(p, trioOf(g.w, 0)), 'side by side they cannot be hurt')
  ;[g, p] = first('ambush')
  const at = g.run().places[X.opsNow(g.run()).place]
  p.x = at.x + 24
  p.z = at.z
  g.second(2)
  lie(g, p, at)
  for (let i = 0; i < 90 && !g.w.mobs.some(m => m.tags.indexOf('dop_col') >= 0); i++) g.second()
  const man = g.w.mobs.find(m => m.tags.indexOf('dop_col') >= 0)
  assert(man, 'the column comes')
  g.hit(p, man)
  g.second(2)
  assert.strictEqual(g.run().m9.phase, 'fight')
  assert(!g.run().m9.clean, 'a shot is not the signal')
  // under the sand with the tube: standing in the middle of the road, nobody sees you
  const buried = under => {
    let [h, q] = first('ambush'), spot = h.run().places[X.opsNow(h.run()).place]
    q.x = spot.x; q.z = spot.z; q.sneak = false
    if (under) q.vehicle = { type: 'dune_worms:sandsnork' }
    for (let i = 0; i < 90 && (!h.run().m9 || h.run().m9.phase == 'hide'); i++) h.second()
    h.second(16)
    return [h.run().m9.phase, q]
  }
  assert.strictEqual(buried(false)[0], 'fight', 'who stands on the road is seen')
  assert.strictEqual(buried(true)[0], 'walk', 'who is buried is not')
}
// lot 7, in the world: the orders are obeyed, a shield lets the slow in and no blow through, and nothing goes on alone after a restart
{
  const first = kind => { const [id, way] = ways.filter(([i, w]) => X.OPS[i].ways[w][0].kind == kind)[0], [g, p] = begin(id, way, false); goTo(p, g.run().places[X.opsNow(g.run()).place]); return [g, p] }
  const again = (g, p) => { const w = g.w; g = boot(w); g.second(3); return g }
  const tagged = (g, tag) => g.w.mobs.filter(m => m.tags.indexOf(tag) >= 0)
  let [g, p] = first('press')
  g.second(2)
  assert.strictEqual(tagged(g, 'dop_sq0').length, X.M10_MEN)
  assert(tagged(g, 'dop_line').length > 0)
  // a covering squad does not hurt, a squad that goes round does; nobody asks for three blows of the one who goes round a pinned line
  g.X.m10SendCmd(g.s, p, 0, 'cover')
  g.X.m10SendCmd(g.s, p, 1, 'flank')
  for (let i = 0; i < 10; i++) { ['dop_sq0', 'dop_sq1'].forEach(tag => walk(g.w, tag, 5)); g.second() }
  const foe = tagged(g, 'dop_line')[0]
  assert(g.hit(tagged(g, 'dop_sq0')[0], foe) && !g.hit(tagged(g, 'dop_sq1')[0], foe), 'cover pins, the flank strikes')
  assert(!g.hit(p, foe), 'a pinned line takes every blow')
  // the worm leaves the fight alone, and the act says so to whoever calls it
  assert(g.X.m10Spares(p), 'the worm is not told to leave the fight alone')
  // who covers, and the guards of the line in play, fight from where they stand: called back, then held
  const slowed = m => (m.effects || []).some(e => e == 'minecraft:slowness' || JSON.stringify(e).indexOf('slowness') >= 0)
  for (const man of [tagged(g, 'dop_sq0')[0], tagged(g, 'dop_line')[0]]) {
    g.second()
    const home = [man.x, man.z]
    man.x += 20
    man.target = tagged(g, 'dop_sq1')[0]
    g.second()
    assert.strictEqual(man.target, null, 'a man who must stand runs after the enemy: ' + man.tags)
    man.x = home[0]
    man.z = home[1]
    man.effects = []
    g.second()
    assert(slowed(man), 'a man at his post is not held there: ' + man.tags)
  }
  // the flank strikes hard at a pinned guard, and the guards do not reach who covers
  const blow = (from, to) => { let stopped = false; const e = { entity: to, source: { actual: from, immediate: from }, damage: 3, cancel: () => { stopped = true } }; to.server = g.s; g.on.hurt.forEach(h => h.fn(e)); g.flush(); return stopped ? 0 : e.damage }
  const guard = tagged(g, 'dop_line')[0]
  assert.strictEqual(blow(tagged(g, 'dop_sq1')[0], guard), 6, 'the flank does not strike hard')
  const three = man => blow(guard, man) + blow(guard, man) + blow(guard, man)
  assert.strictEqual(three(tagged(g, 'dop_sq0')[0]), 0, 'who covers from his post is hit')
  // men of the cover who have stepped out after the enemy, 11 blocks from their post, still pin the line
  {
    const post = g.X.m10Post(g.run().m10, g.run().places[X.opsNow(g.run()).place], 0), men = tagged(g, 'dop_sq0'), home = men.map(m => [m.x, m.z])
    men.forEach(m => { m.x = post.x + 11; m.z = post.z })
    g.second()
    assert.strictEqual(blow(tagged(g, 'dop_sq1')[0], guard), 6, 'a cover that stepped forward pins nothing')
    men.forEach((m, k) => { m.x = home[k][0]; m.z = home[k][1] })
  }
  assert(three(tagged(g, 'dop_sq1')[0]) > 0, 'who goes round is out of reach')
  // a man of a squad who dies is announced
  p.told.length = 0
  g.s.tell = c => p.told.push(c)
  g.kill(tagged(g, 'dop_sq1')[0], null)
  assert(p.told.some(t => t.key == 'm10.press.fell'), 'a man dies and nothing is said')
  g.X.m10SendCmd(g.s, p, 0, 'rest')
  g.X.m10SendCmd(g.s, p, 1, 'rest')
  for (let i = 0; i < X.M10_WAIT + 10; i++) g.second()
  assert(g.run().m10.idle > X.M10_WAIT, 'the wait is not counted')
  g = again(g, p)
  assert(g.run().m10.squads.every(q => q.job == 'rest'), 'the squads wait for a new order')
  assert(g.run().m10.idle < 10, 'the guards find the squads as soon as the server is back')
  // no order at all: warned, then found by the guards, and the mission is over
  ;[g, p] = first('press')
  p.told.length = 0
  g.s.tell = c => p.told.push(c)
  for (let i = 0; i < X.M10_RAID + 8 * X.M10_AGAIN && g.run(); i++) g.second()
  assert(!g.run(), 'somebody who gives no order does not lose')
  assert(p.told.some(t => t.key == 'm10.press.idle') && p.told.some(t => t.key == 'm10.press.raid'), 'nothing is said to who gives no order')
  assert(!g.X.m10Spares(p), 'the worm stays away after the act')
  // the act keeps the worm away through wormSpares
  assert(/function wormSpares\(p\) \{[^\n]*m10Spares\(p\)/.test(src('dune_landing.js')), 'the worm does not ask the act')
  ;[g, p] = first('dome')
  g.second(2)
  const spot = g.run().m10.spot, fast = () => p.told.filter(t => t.key == 'm10.dome.fast').length
  foot(g, p, spot[0] + 16, spot[2])
  g.second()
  const man = tagged(g, 'dop_dome')[0]
  man.x = spot[0]
  man.z = spot[2]
  assert(g.hit(p, man), 'no blow goes in')
  foot(g, p, spot[0], spot[2])
  g.second()
  assert(fast() == 1 && p.x == spot[0] + 16, 'who runs is pushed back')
  foot(g, p, spot[0], spot[2])
  g = again(g, p)
  assert(fast() == 1 && p.x == spot[0], 'who was inside at the restart stays there')
  assert(!g.hit(p, tagged(g, 'dop_dome').find(m => Math.hypot(m.x - spot[0], m.z - spot[2]) < 8)), 'inside, the blows count')
  // inside the shield is not at the projector (it was said to be, with the count stuck at 0)
  ;[g, p] = first('dome')
  g.second(2)
  const mid = g.run().m10.spot
  foot(g, p, mid[0] + 6.5, mid[2] + 0.5)
  g = again(g, p)
  g.second()
  assert.strictEqual(p.status.key, 'm10.dome.out', 'six blocks from the projector: ' + p.status.key)
  foot(g, p, mid[0] + 4.5, mid[2] + 0.5)
  g.second()
  foot(g, p, mid[0] + 2.5, mid[2] + 0.5)
  g.second()
  assert.strictEqual(p.status.key, 'm10.dome.in', 'at the projector: ' + p.status.key)
  ;[g, p] = first('gale')
  g.second(2)
  foot(g, p, g.run().m10.spots[0][0], g.run().m10.spots[0][1])
  for (let i = 0; i < 60 && g.run().m10.phase != 'warn'; i++) g.second()
  assert.strictEqual(g.run().m10.phase, 'warn')
  g = again(g, p)
  assert(g.run().m10.phase == 'lull' && g.run().m10.miss == 0, 'nobody is caught by a gust announced before the restart')
  // one wrong stake: one patrol comes, and only one
  ;[g, p] = first('survey')
  g.second(2)
  g.X.m10StakeCmd(g.s, p)
  g.second(40)
  const patrol = tagged(g, 'dop_ambush').length
  assert(patrol > 0 && patrol == g.X.opsGuards({ guards: g.X.opsNow(g.run()).ambush }, g.run().n, g.run().diff), 'one patrol: ' + patrol)
}
assert(['press', 'dome', 'gale', 'survey'].every(kind => heads[kind] > 0), 'nobody was counted in an act of lot 7: ' + JSON.stringify(heads))
assert(farMen > 0, 'no suspect was ever on land that is out')
console.log(`stories: ${ways.length} ways of ${Object.keys(X.OPS).length} operations played, cut and lost; kinds ${Object.keys(used).join(', ')}`)
