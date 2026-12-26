// Commissions off the game: each of the fourteen is built, measured and tried on a small fake world, then built wrong,
// cheated on, and cut by a restart. node tools/test_commissions.js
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

// ---------- a small world: sand up to y 63, feet at y 64 ----------
const DIM = 'minecraft:overworld'
const stack = (id, n) => ({ id: id, n: n, isEmpty() { return this.n <= 0 }, getCount() { return this.n } })
function store(size) {
  const slots = Array.from({ length: size || 27 }, () => stack('minecraft:air', 0))
  return {
    getSlots: () => slots.length,
    getStackInSlot: i => slots[i],
    extractItem(i, n) { const id = slots[i].id, got = Math.min(n, slots[i].n); slots[i] = stack(id, slots[i].n - got); return stack(id, got) },
    insertItem(i, st) {
      if (!slots[i].isEmpty() && slots[i].id != st.id) return st
      slots[i] = stack(st.id, (slots[i].isEmpty() ? 0 : slots[i].n) + st.n)
      return stack(st.id, 0)
    },
    count: id => slots.reduce((s, x) => s + (!x.isEmpty() && (!id || x.id == id) ? x.n : 0), 0),
    add(id, n) { this.insertItem(slots.findIndex(x => x.isEmpty() || x.id == id), stack(id, n)) },
    take(id, n) { slots.forEach((x, i) => { if (x.id == id && n > 0) n -= this.extractItem(i, n).n }) }
  }
}
const EMPTY = /^minecraft:(air|water|.*torch|ladder|vine|wheat|dead_bush|.*_carpet)$/
function tops(id, state) {
  if (EMPTY.test(id) || /open=true/.test(state)) return 0
  if (/_slab$/.test(id)) return /type=(top|double)/.test(state) ? 1 : 0.5
  if (/_bed$/.test(id)) return 0.5625
  if (/lantern$/.test(id)) return 0.5625
  if (/chest$/.test(id)) return 0.875
  if (/(fence|wall|fence_gate)$/.test(id)) return 1.5
  return 1
}
const whole = id => !EMPTY.test(id) && !/(slab|stairs|bed|lantern|chest|fence|wall|gate|door|pane|bars|farmland)$/.test(id)
const glow = id => /lantern$|glowstone$/.test(id) ? 15 : /torch$/.test(id) ? 14 : 0

function game() {
  const G = { now: 1e6, ticks: 0, time: 1000, queue: [], commands: [], told: [], paid: 0, data: {}, world: {}, on: { tick: [], commands: [], click: [], placed: [], broken: [] }, players: [], entities: [], light: null, touched: 0 }
  const key = (x, y, z) => x + ',' + y + ',' + z
  const ground = (x, y, z) => G.chasm && G.chasm(x, y, z) || (y <= 63 ? 'minecraft:sand' : 'minecraft:air')
  G.id = (x, y, z) => { const b = G.world[key(x, y, z)]; return b ? b.id : ground(x, y, z) }
  G.at = (x, y, z) => {
    const b = G.world[key(x, y, z)] || { id: ground(x, y, z), state: '' }
    const text = `Block{${b.id}}` + (b.state ? `[${b.state}]` : '')
    return {
      id: b.id, x: x, y: y, z: z, level: level, entity: b.inv || b.turn ? Object.assign({}, b.turn || {}) : null, getInventory: () => b.inv || null,
      hasTag: t => t == 'minecraft:crops' && b.id == 'minecraft:wheat',
      blockState: {
        toString: () => text, getLightEmission: () => glow(b.id), isCollisionShapeFullBlock: () => whole(b.id),
        getCollisionShape: () => ({ isEmpty: () => tops(b.id, b.state) == 0, max: () => tops(b.id, b.state) }),
        getFluidState: () => ({ isSource: () => b.id == 'minecraft:water' || /waterlogged=true/.test(b.state) })
      }
    }
  }
  G.put = (x, y, z, id, more) => {
    const o = typeof more == 'string' ? { state: more } : more || {}
    G.light = null
    if (id == null) delete G.world[key(x, y, z)]
    else G.world[key(x, y, z)] = { id: id.indexOf(':') < 0 ? 'minecraft:' + id : id, state: o.state || '', inv: o.inv, turn: o.turn }
    return o.inv
  }
  G.fill = (x1, y1, z1, x2, y2, z2, id, state) => { for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) G.put(x, y, z, id, state) }
  const lights = () => {
    if (G.light) return G.light
    const l = G.light = {}, q = []
    Object.keys(G.world).forEach(k => { const v = glow(G.world[k].id); if (v) { l[k] = v; q.push(k.split(',').map(Number)) } })
    for (let n = 0; n < q.length; n++) {
      const c = q[n], v = l[key(c[0], c[1], c[2])] - 1
      if (v <= 0) continue
      ;[[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(d => {
        const e = [c[0] + d[0], c[1] + d[1], c[2] + d[2]], k = key(e[0], e[1], e[2])
        if (whole(G.id(e[0], e[1], e[2])) || (l[k] || 0) >= v) return
        l[k] = v
        q.push(e)
      })
    }
    return l
  }
  const level = {
    dimension: DIM, isLoaded: () => G.unloaded !== true,
    getBlock: (x, y, z) => G.at(x, y, z),
    canSeeSky: p => { for (let y = p.y + 1; y < 110; y++) { const id = G.id(p.x, y, p.z); if (whole(id) || /_slab|_stairs/.test(id)) return false } return true },
    getBrightness: (layer, p) => lights()[key(p.x, p.y, p.z)] || 0,
    getHeight: (h, x, z) => { let y = 110; while (y > 0 && G.id(x, y - 1, z) == 'minecraft:air') y--; return y },
    getEntities: () => G.entities.slice(), spawnParticles: () => {}
  }
  const actor = (type, x, y, z, tags) => {
    const en = { type: type, x: x, y: y, z: z, tags: { contains: t => tags.indexOf(t) >= 0 }, discard: () => { G.entities = G.entities.filter(o => o !== en) }, setPositionAndRotation: (a, b, c) => { en.x = a; en.y = b; en.z = c } }
    G.entities.push(en)
    return en
  }
  G.drop = (x, y, z, id, n) => { actor('minecraft:item', x, y, z, []).item = stack(id, n) }
  G.server = {
    persistentData: { getString: k => G.data[k] || '', putString: (k, v) => { assert.ok(Buffer.byteLength(v) < 65535, 'state too long'); G.data[k] = v } },
    getLevel: () => level, overworld: () => ({ time: G.time }),
    scheduleInTicks: (n, fn) => G.queue.push({ at: G.ticks + n, fn: fn }),
    runCommandSilent: c => {
      G.commands.push(c)
      const m = c.match(/run summon (\S+) (\S+) (\S+) (\S+) .*Tags:(\[[^\]]*\])/)
      if (m) actor(m[1], Number(m[2]), Number(m[3]), Number(m[4]), JSON.parse(m[5]))
      if (/fill |setblock /.test(c)) G.touched++
    },
    getTickCount: () => G.ticks
  }
  const text = (k, args) => ({ key: k, args: args || [], color() { return this }, append(o) { this.more = (this.more || []).concat([o]); return this } })
  // every key shown must exist in English, with as many arguments as it asks for
  const known = (k, args) => {
    const en = EN['dune.' + k]
    if (en === undefined) { if (!process.env.NOLANG) assert.fail('missing text dune.' + k) } else {
      const want = Math.max(0, ...(en.match(/%(\d)\$s/g) || []).map(x => Number(x[1])))
      assert.ok(want <= args.length, k + ' asks for ' + want + ' values and gets ' + args.length)
      args.slice(0, want).forEach(a => assert.ok(a !== undefined && String(a) != 'undefined' && String(a) != 'null', k + ' shows ' + a))
    }
  }
  const TR = function (k) { const args = Array.prototype.slice.call(arguments, 1).filter(a => a !== undefined); known(k, args); return text(k, args) }
  const ctx = {
    console: { info: () => {}, warn: m => { throw new Error(m) }, error: m => { throw new Error(m) } },
    Date: { now: () => G.now },
    Java: { loadClass: () => ({ Y: 'y', BLOCK: 'block' }) },
    Text: { translate: k => text(k), of: k => text(String(k)) },
    Item: { of: (id, n) => stack(id, n) },
    FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z },
    TR: TR, TO: function (k) { known(k, Array.prototype.slice.call(arguments, 1)); return { translate: k } },
    ServerEvents: { tick: fn => G.on.tick.push(fn), commandRegistry: fn => G.on.commands.push(fn) },
    BlockEvents: { rightClicked: fn => G.on.click.push(fn), placed: fn => G.on.placed.push(fn), broken: fn => G.on.broken.push(fn) },
    ItemEvents: { entityInteracted: () => {} },
    joueurs: () => G.players, planTeam: p => p.team || [String(p.uuid)], planParty: id => (G.party || {})[id] || null,
    eraLoad: () => ({ era: G.era || 4 }), eraDeed: () => {},
    routesPay: (p, n) => { G.paid += n; p.paid = (p.paid || 0) + n },
    dvCount: () => 0, dvTake: () => {},
    dvButton: function (k, c, command) { known(k, Array.prototype.slice.call(arguments, 3)); return { command: command } },
    dvTellraw: (s, p, parts) => parts.forEach(b => { if (b.command) G.buttons.push(b.command) }),
    soundAt: () => {}, smugNear: () => true, opsTime: s => String(Math.floor(s)),
    frontHigh: (l, x, z) => l.getHeight(0, x, z),
    enfClear: (l, a, b) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = Math.ceil(Math.hypot(d[0], d[1], d[2]) * 5)
      for (let k = 1; k < n; k++) if (whole(G.id(Math.floor(a[0] + d[0] * k / n), Math.floor(a[1] + d[1] * k / n), Math.floor(a[2] + d[2] * k / n)))) return false
      return true
    }
  }
  G.buttons = []
  G.boot = () => {
    G.on = { tick: [], commands: [], click: [], placed: [], broken: [] }
    G.queue = []
    G.tree = {}
    vm.createContext(ctx)
    const src = ['dune_tender_engine.js', 'dune_tender.js', 'dune_commission_engine.js', 'dune_roster.js', 'dune_commission.js'].map(read).join('\n')
    G.api = vm.runInNewContext('(function () {' + src + '\n;return { CMS_CARDS, CMS_RULES, CMS_LIVE, cmsGrid, cmsPut, cmsRule, cmsPay, cmsPlot, cmsPack, cmsUnpack, cmsMem, cmsTimes, cmsCounter, cmsLoadVerdict, cmsOpen } })()', ctx)
    const node = name => ({ name: name, kids: [], requires() { return this }, executes(f) { this.run = f; return this }, then(k) { this.kids.push(k); return this } })
    G.on.commands.forEach(fn => fn({ commands: { literal: node, argument: node }, arguments: { INTEGER: {}, STRING: {}, WORD: {} }, register: n => { G.tree[n.name] = n } }))
  }
  G.player = (name, team) => {
    const p = { username: name, uuid: 'u-' + name, team: team, x: 0.5, y: 64, z: 0.5, level: level, server: G.server, isSpectator: () => false, tell: t => { p.told.push(t); G.told.push(t) }, told: [], rayTrace: () => ({ block: p.look ? G.at(p.look[0], p.look[1], p.look[2]) : null }) }
    G.players.push(p)
    return p
  }
  G.run = (p, line) => {
    let n = G.tree.dune_commission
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
  G.state = () => JSON.parse(G.data.dune_commission || '{"teams":[],"taken":[],"owed":[],"stray":[],"history":[]}')
  G.team = p => G.state().teams.find(t => t.m.indexOf(p.uuid) >= 0)
  G.keys = from => G.told.slice(from || 0).map(t => t.key)
  G.said = k => G.told.some(t => t.key == k || (t.more || []).some(o => o.key == k || (o.more || []).some(q => q.key == k)))
  // the rule lines of the last measure that failed: { rule: why }
  G.bad = from => {
    const out = {}
    G.told.slice(from || 0).forEach(t => {
      const m = t.more || [], r = m.find(o => /^cms\.r\./.test(o.key))
      if (t.key == '- ' && r && m.some(o => o.key == 'cms.got' || /^cms\.w\./.test(o.key) || o.key == 'cms.where')) { const w = m.find(o => /^cms\.w\./.test(o.key)); out[r.key.slice(6)] = w ? w.key.slice(6) : ''; if (process.env.DEBUG) console.log('     ', m.filter(o => o.key != ' ').map(o => o.key + ' ' + o.args.join('|')).join('  ')) }
    })
    return out
  }
  G.boot()
  return G
}
const go = (p, x, y, z) => { p.x = x + 0.5; p.y = y; p.z = z + 0.5 }

// ---------- the fourteen works. Each: the two corners, what is built, the marks, one way to build it wrong ----------
// bad: [what is done to the good one, the rule that must catch it]
const DOOR = (G, x, z, y) => { G.put(x, y || 64, z, 'oak_door', 'half=lower,open=false'); G.put(x, (y || 64) + 1, z, 'oak_door', 'half=upper,open=false') }
const BED = (G, x, z, dz, y) => { G.put(x, y || 64, z, 'white_bed', 'part=head'); G.put(x, y || 64, z + dz, 'white_bed', 'part=foot') }
const CHEST = () => ({ inv: store(27) })
const WORKS = {
  dormitory: {
    to: [11, 11],
    build(G) {
      G.fill(0, 64, 0, 11, 66, 11, 'mud_bricks')
      G.fill(1, 64, 1, 10, 66, 10, null)
      G.fill(0, 67, 0, 11, 67, 11, 'mud_bricks')
      G.fill(1, 64, 5, 9, 66, 5, 'mud_bricks')
      for (let x = 2; x <= 10; x += 2) { G.fill(x, 64, 1, x, 66, 3, 'mud_bricks'); G.fill(x, 64, 8, x, 66, 10, 'mud_bricks') }
      for (let x = 1; x <= 9; x += 2) { BED(G, x, 1, 1); BED(G, x, 10, -1) }
      ;[[3, 4], [8, 4], [3, 7], [8, 7]].forEach(c => G.put(c[0], 66, c[1], 'lantern'))
      G.fill(0, 64, 4, 0, 65, 4, null)
    },
    bad: [[G => G.fill(2, 64, 1, 2, 66, 3, null), 'bed_private'], [G => G.put(8, 66, 7, null), 'bed_light'], [G => G.fill(0, 64, 4, 0, 65, 4, 'mud_bricks'), 'bed_walk'], [G => G.put(3, 67, 1, null), 'bed_roof'], [G => { for (let x = 4; x < 8; x++) G.put(x, 66, 4, 'lantern') }, 'lamps_max'], [G => { G.put(1, 64, 1, null); G.put(1, 64, 2, null) }, 'beds']]
  },
  stormcourt: {
    to: [19, 19],
    build(G) {
      G.fill(4, 64, 2, 4, 67, 13, 'mud_bricks')
      G.fill(10, 64, 2, 10, 67, 13, 'mud_bricks')
      ;[2, 6, 10].forEach((z, k) => { G.fill(5, 64, z, 9, 67, z, 'mud_bricks'); if (k) G.fill(7, 64, z, 7, 65, z, null) })
    },
    bad: [[G => G.fill(5, 64, 2, 9, 67, 2, null), 'court'], [G => G.put(4, 68, 5, 'mud_bricks'), 'wall_high'], [G => G.fill(12, 64, 2, 13, 67, 19, 'mud_bricks'), 'max_laid']]
  },
  causeway: {
    to: [33, 7], ground: (x, y, z) => y <= 63 ? x >= 9 && x <= 24 && y >= 55 ? 'minecraft:air' : y < 55 || (x > 2 && x < 31) ? 'minecraft:stone' : null : null,
    build(G) {
      [3, 4].forEach(z => {
        G.fill(9, 63, z, 24, 63, z, 'mud_bricks')
        for (let s = 1; s <= 4; s++) [8 + s, 25 - s].forEach(x => G.fill(x, 63 - 6 + s, z, x, 63 - 5 + s, z, 'mud_bricks'))
      })
    },
    marks: { from: [4, 64, 3], to: [29, 64, 3] },
    bad: [[G => { for (let x = 9; x < 25; x++) for (let y = 55; y < 63; y++) [3, 4].forEach(z => G.put(x, y, z, null)) }, 'holds'], [G => G.fill(9, 63, 4, 24, 63, 4, null), 'route'], [G => G.fill(16, 55, 3, 17, 62, 4, 'mud_bricks'), 'span'], [G => G.put(1, 64, 1, 'mud_bricks'), 'off_sand']]
  },
  basin: {
    to: [14, 14],
    build(G) {
      G.fill(2, 64, 2, 10, 67, 10, 'mud_bricks')
      G.fill(3, 64, 3, 9, 66, 9, null)
      G.fill(3, 63, 3, 8, 63, 8, 'water')
      G.fill(11, 64, 8, 12, 66, 10, 'mud_bricks')
      G.fill(11, 64, 9, 11, 65, 9, null)
      DOOR(G, 10, 9)
      DOOR(G, 12, 9)
    },
    marks: { heart: [9, 64, 9] },
    bad: [[G => G.put(5, 67, 5, null), 'tight'], [G => G.fill(12, 64, 9, 12, 65, 9, null), 'lock'], [G => G.fill(12, 64, 9, 12, 65, 9, 'mud_bricks'), 'reach'], [G => G.fill(3, 63, 3, 8, 63, 4, null), 'water_held'],
      [G => G.put(13, 63, 13, 'water'), 'water_held'], [G => G.put(5, 67, 5, 'glass'), 'no_glass'], [G => G.put(5, 67, 5, 'iron_block'), 'no_metal']]
  },
  dewfield: {
    to: [13, 13],
    build(G) {
      G.fill(4, 63, 1, 6, 63, 12, 'farmland')
      G.fill(4, 64, 1, 6, 64, 12, 'wheat')
      ;[2, 6, 10].forEach(z => { G.put(5, 63, z, 'water'); G.put(5, 64, z, null) })
      G.fill(2, 67, 0, 7, 67, 13, 'mud_bricks')
      G.fill(2, 64, 0, 2, 66, 0, 'mud_bricks')
      G.fill(2, 64, 13, 2, 66, 13, 'mud_bricks')
    },
    bad: [[G => G.fill(8, 67, 0, 10, 67, 13, 'mud_bricks'), 'morning'], [G => G.fill(2, 67, 0, 5, 67, 13, null), 'noon'], [G => [2, 6].forEach(z => G.put(5, 63, z, 'mud')), 'plant_water'], [G => G.put(11, 63, 5, 'water'), 'water_shade'], [G => G.fill(0, 63, 0, 0, 63, 9, 'water'), 'water_max']]
  },
  infirmary: {
    to: [13, 13],
    build(G) {
      G.fill(0, 64, 0, 13, 66, 13, 'mud_bricks')
      G.fill(1, 64, 1, 12, 66, 9, null)
      G.fill(1, 64, 11, 12, 66, 12, null)
      G.fill(11, 64, 10, 12, 65, 10, null)
      G.fill(1, 64, 13, 2, 65, 13, null)
      G.fill(0, 67, 0, 13, 67, 13, 'mud_bricks')
      ;[3, 6, 9].forEach(x => { BED(G, x, 1, 1); BED(G, x, 9, -1) })
      G.put(6, 63, 5, 'water')
    },
    bad: [[G => G.fill(12, 64, 10, 12, 65, 10, 'mud_bricks'), 'stretcher'], [G => G.fill(1, 64, 10, 12, 66, 10, null), 'bed_hidden'], [G => G.put(6, 63, 5, 'mud'), 'bed_water'], [G => G.fill(9, 64, 8, 9, 64, 9, null), 'beds']]
  },
  watchtower: {
    to: [6, 6],
    build(G) {
      const ring = [[2, 2], [3, 2], [4, 2], [4, 3], [4, 4], [3, 4], [2, 4], [2, 3]]
      for (let k = 0; k < 12; k++) G.put(ring[k % 8][0], 64 + k, ring[k % 8][1], 'mud_bricks')
      G.fill(3, 64, 3, 3, 75, 3, 'mud_bricks')
      G.fill(0, 79, 0, 6, 79, 6, 'mud_bricks')
      G.fill(6, 64, 6, 6, 78, 6, 'mud_bricks')
    },
    marks: { lookout: [4, 76, 3] },
    bad: [[G => G.fill(1, 76, 1, 5, 78, 1, 'mud_bricks') || G.fill(5, 76, 1, 5, 78, 5, 'mud_bricks'), 'tower_view'], [G => G.put(4, 79, 3, null), 'tower_roof'], [G => G.fill(0, 64, 0, 0, 78, 0, 'ladder'), 'no_ladder'], [G => G.fill(0, 79, 0, 3, 79, 6, null), 'tower_stair']]
  },
  refuge: {
    to: [15, 15],
    build(G) {
      // two winding lanes between fences, one a side; both end in the room at the east, and the posts see over every fence
      const half = z => {
        [0, 2, 4, 6].forEach(d => G.fill(0, 64, z(d), 13, 65, z(d), 'oak_fence'))
        for (let d = 0; d <= 4; d++) G.fill(13, 64, z(d), 13, 65, z(d), 'oak_fence')
        for (let d = 2; d <= 5; d++) G.fill(0, 64, z(d), 0, 65, z(d), 'oak_fence')
        G.fill(12, 64, z(2), 12, 65, z(2), null)
        G.fill(1, 64, z(4), 1, 65, z(4), null)
      }
      half(d => d)
      half(d => 15 - d)
      G.fill(13, 64, 4, 15, 66, 11, 'mud_bricks')
      G.fill(13, 64, 5, 14, 65, 10, null)
      G.fill(12, 64, 6, 12, 65, 9, 'oak_fence')
      ;[3, 6, 9].forEach(x => { G.put(x, 65, 7, 'target') })
    },
    marks: { heart: [14, 64, 7] },
    bad: [[G => G.fill(5, 64, 10, 5, 65, 10, 'mud_bricks'), 'two_ways'], [G => G.put(14, 66, 7, null), 'heart_roof'], [G => G.put(5, 65, 8, 'target'), 'posts'], [G => { G.fill(0, 64, 0, 12, 65, 15, null); G.fill(12, 64, 5, 12, 65, 10, 'mud_bricks'); G.fill(12, 64, 5, 12, 65, 5, null); G.fill(12, 64, 10, 12, 65, 10, null); G.fill(0, 64, 0, 0, 65, 15, 'mud_bricks'); G.fill(0, 64, 5, 0, 65, 5, null); G.fill(0, 64, 10, 0, 65, 10, null); [3, 6, 9].forEach(x => G.put(x, 65, 7, 'target')) }, 'raid']]
  },
  sorter: {
    to: [8, 8],
    build(G) { [[4, 68, 4], [1, 64, 4], [4, 64, 1], [7, 64, 4]].forEach(c => G.put(c[0], c[1], c[2], 'barrel', CHEST())); G.fill(4, 65, 4, 4, 67, 4, 'hopper') },
    marks: { in: [4, 68, 4], a: [1, 64, 4], b: [4, 64, 1], c: [7, 64, 4] },
    live(G) { const s = this.stores(G), k = ['minecraft:sand', 'minecraft:red_sand', 'minecraft:gravel']; [s.a, s.b, s.c].forEach((x, i) => { if (s.in.count(k[i])) { s.in.take(k[i], 8); x.add(k[i], 8) } }) },
    bad: [[G => G.world['1,64,4'].inv.add('minecraft:sand', 32), 'stores_empty'], [G => G.drop(3, 64, 3, 'minecraft:gravel', 5), 'clean'], [G => G.put(4, 66, 4, 'dirt', { turn: turning([[4, 66, 4]]) }), 'no_turn']]
  },
  assembly: {
    to: [17, 17],
    build(G) {
      G.fill(0, 64, 0, 17, 70, 17, 'mud_bricks')
      G.fill(1, 64, 1, 16, 69, 16, null)
      G.fill(1, 64, 7, 16, 64, 16, 'mud_bricks')
      G.fill(1, 65, 9, 16, 65, 16, 'mud_bricks')
      G.fill(8, 64, 1, 9, 64, 1, 'mud_bricks')
      for (let r = 0; r < 3; r++) for (let x = 5; x <= 12; x++) G.put(x, 64 + r, 6 + 2 * r, 'mud_brick_stairs', 'half=bottom')
      DOOR(G, 0, 3)
      DOOR(G, 17, 3)
    },
    marks: { rostrum: [8, 65, 1] },
    bad: [[G => { for (let r = 1; r < 3; r++) for (let x = 5; x <= 12; x++) { G.put(x, 64 + r, 6 + 2 * r, null) } }, 'seats_see'], [G => G.put(5, 70, 5, null), 'hall_tight'], [G => G.fill(17, 64, 3, 17, 65, 3, 'mud_bricks'), 'hall_doors'], [G => G.fill(2, 64, 3, 2, 67, 4, 'mud_bricks') || G.fill(1, 64, 2, 2, 67, 2, 'mud_bricks') || G.fill(1, 64, 4, 1, 67, 4, 'mud_bricks'), 'evacuate'], [G => G.put(5, 73, 5, 'mud_bricks'), 'wall_high']]
  },
  lift: {
    to: [6, 6],
    build(G) { G.put(1, 64, 1, 'barrel', CHEST()); G.put(5, 75, 5, 'barrel', CHEST()); G.fill(3, 64, 3, 3, 76, 3, 'andesite_casing', { turn: turning([[3, 64, 3]]) }) },
    marks: { in: [1, 64, 1], out: [5, 75, 5] },
    live(G) { const s = this.stores(G); if (s.in.count()) { s.in.take('minecraft:sand', 4); s.out.add('minecraft:sand', 4) } },
    bad: [[G => G.fill(3, 64, 3, 3, 76, 3, 'andesite_casing', { turn: turning([[30, 64, 3]]) }), 'own_power'], [G => G.world['5,75,5'].inv.add('minecraft:sand', 96), 'stores_empty'], [G => G.put(3, 70, 4, 'water'), 'no_water']]
  },
  strongroom: {
    to: [13, 13],
    build(G) {
      G.fill(0, 64, 0, 13, 68, 13, 'mud_bricks')
      G.fill(5, 64, 5, 8, 66, 8, null)
      G.fill(5, 64, 2, 5, 65, 4, null)
      G.fill(8, 64, 9, 8, 65, 11, null)
      G.fill(9, 64, 5, 11, 65, 5, null)
      G.fill(2, 64, 8, 4, 65, 8, null)
      G.fill(8, 64, 0, 8, 65, 4, null)
      DOOR(G, 8, 1)
      ;[[5, 2], [8, 11], [11, 5], [2, 8]].forEach(c => G.put(c[0], 64, c[1], 'barrel', CHEST()))
    },
    marks: { guard1: [5, 64, 8], guard2: [8, 64, 5] },
    bad: [[G => G.fill(3, 64, 3, 4, 65, 3, null), 'guards'], [G => { G.put(6, 64, 5, 'barrel', CHEST()) }, 'crates_apart'], [G => G.fill(0, 64, 0, 13, 68, 0, null), 'thick'], [G => { G.fill(0, 64, 6, 4, 65, 6, null); DOOR(G, 1, 6) }, 'one_door'], [G => G.put(5, 64, 2, null), 'crates']]
  },
  hangar: {
    to: [19, 19],
    build(G) {
      G.fill(2, 64, 4, 12, 69, 4, 'mud_bricks')
      G.fill(2, 64, 14, 12, 69, 14, 'mud_bricks')
      G.fill(2, 69, 5, 12, 69, 8, 'mud_bricks')
      G.fill(2, 69, 10, 12, 69, 13, 'mud_bricks')
      G.fill(2, 70, 8, 12, 70, 10, 'mud_bricks')
    },
    marks: { bay: [7, 64, 9] },
    bad: [[G => { G.fill(2, 70, 8, 12, 70, 10, null); G.fill(2, 69, 9, 12, 69, 9, 'mud_bricks') }, 'holds'], [G => { G.put(7, 64, 7, 'mud_bricks') }, 'bay_clear'], [G => G.fill(2, 70, 9, 12, 70, 9, null), 'bay_roof'], [G => G.put(1, 64, 4, 'oak_planks'), 'no_wood']]
  },
  beacon: {
    to: [8, 8],
    build(G) {
      G.fill(0, 66, 3, 2, 68, 5, 'mud_bricks')
      G.fill(5, 64, 3, 7, 66, 5, 'mud_bricks')
      G.put(1, 67, 4, 'lantern'); G.put(2, 67, 4, null)
      G.put(6, 65, 4, 'lantern'); G.put(7, 65, 4, null)
    },
    bad: [[G => G.put(7, 65, 4, 'mud_bricks'), 'beacon_ahead'], [G => G.put(6, 65, 3, null), 'beacon_sides'], [G => G.put(1, 68, 4, null), 'beacon_above'], [G => G.put(4, 64, 0, 'lantern'), 'beacon_two'], [G => G.put(1, 68, 4, 'glass'), 'no_glass']]
  }
}
function turning(at) {
  return { network: 7, getTheoreticalSpeed: () => 16, getSpeed: () => 16, hasNetwork: () => true,
    getOrCreateNetwork: () => ({ sources: { keySet: () => at.map(a => ({ getBlockPos: () => ({ getX: () => a[0], getY: () => a[1], getZ: () => a[2] }) })) } }) }
}
Object.keys(WORKS).forEach(id => {
  WORKS[id].stores = function (G) { const o = {}; Object.keys(this.marks).forEach(k => { o[k] = G.world[this.marks[k].join(',')].inv }); return o }
})

// ---------- playing one ----------
function mark(G, p, id, marks) {
  Object.keys(marks || {}).forEach(k => {
    const c = marks[k]
    if (G.api.CMS_CARDS[id].marks[k] == 'store') { go(p, 3, 64, 5); p.look = c } else go(p, c[0], c[1], c[2])
    G.run(p, 'mark ' + k)
  })
}
function open(id, G, p) {
  const w = WORKS[id]
  G = G || game()
  if (w.ground) G.chasm = w.ground
  p = p || G.player('Ana')
  G.run(p, 'take ' + id)
  go(p, 0, 64, 0)
  G.run(p, 'corner')
  go(p, w.to[0], 64, w.to[1])
  G.run(p, 'corner')
  G.tick(60)
  assert.ok(G.team(p).t.base, id + ': the plot was not taken')
  return { G: G, p: p, w: w }
}
function built(id, wrong) {
  const o = open(id)
  o.w.build(o.G)
  if (wrong) wrong(o.G)
  mark(o.G, o.p, id, o.w.marks)
  go(o.p, -4, 64, -4)
  return o
}
function measure(o) {
  const from = o.G.told.length
  o.G.run(o.p, 'measure')
  o.G.tick(80)
  return o.G.bad(from)
}
// the trial, up to its end; the machines of the player turn once a second
function trial(o, seconds) {
  const from = o.G.told.length
  o.G.run(o.p, 'trial')
  for (let s = 0; s < (seconds || 220) && o.G.team(o.p).run; s++) {
    if (o.w.live && !o.idle && o.G.team(o.p).run.phase == 'live') o.w.live(o.G)
    o.G.tick(20)
  }
  return o.G.bad(from)
}
const frozen = G => JSON.stringify(Object.keys(G.world).map(k => [k, G.world[k].id, G.world[k].state]))

Object.keys(WORKS).forEach(id => {
  const w = WORKS[id]
  test(id + ': a good work passes, by the measure and by the trial', () => {
    const o = built(id), pay = o.G.api.cmsPay(id)
    const failing = measure(o)
    assert.deepStrictEqual(failing, {})
    assert.ok(o.G.said('cms.ready'), 'not ready')
    const before = frozen(o.G), bad = trial(o)
    assert.deepStrictEqual(bad, {})
    const st = o.G.state()
    assert.ok(o.G.team(o.p).done[id], 'not accepted: ' + o.G.keys().slice(-4))
    assert.strictEqual(o.G.paid, Math.floor(pay / 2))
    assert.strictEqual(st.taken.length, 1)
    assert.strictEqual(frozen(o.G), before, 'a block was changed')
    assert.strictEqual(o.G.entities.length, 0, 'figures left behind')
    if (w.live) Object.values(w.stores(o.G)).forEach(s => assert.strictEqual(s.count(), 0, 'goods left behind'))
    // the second look, a day later
    o.G.time += 24001
    o.G.tick(420)
    assert.strictEqual(o.G.paid, pay)
    assert.strictEqual(o.G.state().owed.length, 0)
  })
  w.bad.forEach(b => test(id + ': caught by ' + b[1], () => {
    const o = built(id, b[0]), bad = measure(o)
    if (b[1] == 'raid') assert.deepStrictEqual(bad, {})
    else assert.ok(bad[b[1]] !== undefined, 'only ' + JSON.stringify(bad))
    const res = trial(o)
    assert.ok(res[b[1]] !== undefined, 'trial: ' + JSON.stringify(res))
    assert.strictEqual(o.G.paid, 0)
    assert.ok(!o.G.team(o.p).done[id] && !o.G.team(o.p).run && o.G.team(o.p).t.tries == 1)
    assert.strictEqual(o.G.entities.filter(e => e.type != 'minecraft:item').length, 0)
  }))
  test(id + ': an empty plot does not pass', () => {
    const o = open(id)
    if (Object.values(o.G.api.CMS_CARDS[id].marks).indexOf('store') >= 0) return
    mark(o.G, o.p, id, w.marks && Object.keys(w.marks).reduce((m, k) => { m[k] = [w.marks[k][0], 64, w.marks[k][2]]; return m }, {}))
    go(o.p, -4, 64, -4)
    assert.ok(Object.keys(measure(o)).length > 0)
  })
  test(id + ': a restart in the trial costs nothing', () => {
    const o = built(id)
    o.idle = true
    o.G.run(o.p, 'trial')
    const live = !!o.G.api.CMS_CARDS[id].live
    for (let k = 0; live && k < 90 && o.G.team(o.p).run && o.G.team(o.p).run.phase == 'scan'; k++) o.G.tick(2)
    if (live) { o.G.tick(30); assert.strictEqual(o.G.team(o.p).run.phase, 'live') }
    o.G.boot()
    o.G.tick(60)
    const team = o.G.team(o.p)
    assert.ok(o.G.said('cms.abort.restart'))
    assert.ok(!team.run && team.t.tries == 0 && team.t.base)
    assert.strictEqual(o.G.entities.length, 0)
    if (w.live) Object.values(w.stores(o.G)).forEach(s => assert.strictEqual(s.count(), 0))
    o.idle = false
    assert.deepStrictEqual(trial(o), {})
    assert.ok(o.G.team(o.p).done[id])
  })
})
// ---------- cheats and accidents ----------
const refused = (o, k) => assert.ok(o.G.said('cms.no.' + k), k + ': ' + o.G.keys().slice(-4))
test('cheat: a building that already stands is not a commission', () => {
  const G = game(), p = G.player('Ana')
  WORKS.stormcourt.build(G)
  G.run(p, 'take stormcourt')
  go(p, 0, 64, 0); G.run(p, 'corner'); go(p, 19, 64, 19); G.run(p, 'corner'); G.tick(60)
  refused({ G: G }, 'built')
  assert.ok(!G.team(p).t.base && !G.team(p).t.b)
  G.run(p, 'measure')
  refused({ G: G }, 'plot')
})
test('cheat: an accepted work does not serve twice, nor to another team; a commission is done once', () => {
  const o = built('stormcourt')
  assert.deepStrictEqual(trial(o), {})
  Object.keys(o.G.world).forEach(k => { delete o.G.world[k] })
  const q = o.G.player('Bo')
  ;[o.p, q].forEach(p => {
    const from = o.G.told.length
    o.G.run(p, 'take dewfield')
    go(p, 10, 64, 10); o.G.run(p, 'corner'); go(p, 22, 64, 22); o.G.run(p, 'corner'); o.G.tick(60)
    assert.ok(o.G.keys(from).indexOf('cms.no.taken') >= 0)
    o.G.run(p, 'drop')
  })
  o.G.run(o.p, 'take stormcourt')
  assert.ok(!o.G.team(o.p).t)
  o.G.run(q, 'take stormcourt')
  assert.strictEqual(o.G.team(q).t.id, 'stormcourt')
})
test('cheat: the open plot of another team is not to be had', () => {
  const o = open('stormcourt'), q = o.G.player('Bo')
  o.G.run(q, 'take stormcourt')
  go(q, 5, 64, 5); o.G.run(q, 'corner'); go(q, 21, 64, 21); o.G.run(q, 'corner')
  refused(o, 'taken')
})
test('cheat: a work taken down after the trial loses the other half, after three looks', () => {
  const o = built('stormcourt'), half = Math.floor(o.G.api.cmsPay('stormcourt') / 2)
  trial(o)
  const kept = Object.assign({}, o.G.world)
  o.G.fill(4, 64, 2, 9, 67, 13, null)
  for (let k = 0; k < 2; k++) { o.G.time += 24001; o.G.tick(420) }
  assert.ok(o.G.said('cms.second_gone') && !o.G.said('cms.second_lost') && o.G.paid == half)
  // built again in time, it is paid
  const again = o.G.data.dune_commission
  Object.assign(o.G.world, kept); o.G.time += 24001; o.G.tick(420)
  assert.strictEqual(o.G.paid, o.G.api.cmsPay('stormcourt'))
  o.G.data.dune_commission = again
  o.G.fill(4, 64, 2, 9, 67, 13, null); o.G.time += 24001; o.G.tick(420)
  assert.ok(o.G.said('cms.second_lost'))
  assert.strictEqual(o.G.state().owed.length, 0)
})
test('cheat: the plot is sealed during the trial, and only then', () => {
  const o = built('stormcourt'), hit = (list, x) => { let stop = false; list.forEach(fn => fn({ server: o.G.server, player: o.p, block: o.G.at(x, 64, 5), cancel: () => { stop = true } })); return stop }
  assert.ok(!hit(o.G.on.broken, 4))
  o.G.run(o.p, 'trial')
  ;['click', 'placed', 'broken'].forEach(k => { assert.ok(hit(o.G.on[k], 4), k); assert.ok(!hit(o.G.on[k], 40), k + ' outside') })
  // sealed after a restart as well, up to the moment it is given up
  o.G.boot()
  assert.ok(hit(o.G.on.broken, 4))
  o.G.tick(40)
  assert.ok(!hit(o.G.on.broken, 4))
})
test('cheat: hands in the plot, a store fed from outside, a wall taken out under the trial', () => {
  let o = built('lift')
  o.G.run(o.p, 'trial'); o.G.tick(30); go(o.p, 3, 64, 5); o.G.tick(40)
  assert.ok(o.G.said('cms.abort.hands') && !o.G.team(o.p).run)
  Object.values(o.w.stores(o.G)).forEach(s => assert.strictEqual(s.count(), 0))
  o = built('lift')
  o.w.live = G => { if (!o.w.stores(G).out.count()) o.w.stores(G).out.add('minecraft:sand', 60) }
  const keep = o.w, mine = Object.assign({}, keep)
  delete keep.live
  keep.live = G => { const s = keep.stores(G); if (s.in.count()) { s.in.take('minecraft:sand', 4); s.out.add('minecraft:sand', 4) } }
  o.w = mine
  assert.strictEqual(trial(o).lift_run, 'too_many')
  o = built('refuge')
  o.G.run(o.p, 'trial')
  for (let k = 0; k < 400 && o.G.team(o.p).run.phase != 'live'; k++) o.G.tick(1)
  assert.strictEqual(o.G.entities.filter(e => e.type == 'dune_creatures:brigand').length, 8)
  o.G.put(14, 66, 7, null)
  for (let k = 0; k < 200 && o.G.team(o.p).run; k++) o.G.tick(20)
  assert.ok(!o.G.team(o.p).done.refuge && o.G.said('cms.refused'))
})
test('loads: a lift too slow and a sorter that mixes say so', () => {
  let o = built('lift'); o.idle = true
  assert.strictEqual(trial(o).lift_run, 'short')
  Object.values(o.w.stores(o.G)).forEach(s => assert.strictEqual(s.count(), 0))
  const v = o.G.api.cmsLoadVerdict
  assert.strictEqual(v('sorter', { in: {}, a: { 'minecraft:sand': 5, 'minecraft:gravel': 1 }, b: {}, c: {} }, false).why, 'mixed')
  assert.strictEqual(v('sorter', { in: {}, a: { 'minecraft:sand': 5 }, b: { 'minecraft:sand': 5 }, c: {} }, false).why, 'mixed')
  assert.strictEqual(v('sorter', { in: {}, a: { 'minecraft:sand': 32 }, b: { 'minecraft:gravel': 31 }, c: { 'minecraft:red_sand': 32 } }, false).over, false)
  o = built('lift')
  o.G.put(1, 64, 1, 'barrel', { inv: store(1) })
  trial(o)
  assert.ok(o.G.said('cms.abort.small'))
})
test('loads: what is on a belt or on the ground at the end of a trial goes back too, and nothing of the player', () => {
  const run = cut => {
    const o = built('lift'), belt = o.G.put(5, 64, 1, 'barrel', { inv: store(4) })
    o.idle = true
    o.G.run(o.p, 'trial')
    for (let k = 0; k < 400 && o.G.team(o.p).run.phase != 'live'; k++) o.G.tick(1)
    o.G.tick(2)
    belt.add('minecraft:cobblestone', 5)
    const s = o.w.stores(o.G)
    assert.strictEqual(s.in.count('minecraft:sand'), 96)
    s.in.take('minecraft:sand', 50); belt.add('minecraft:sand', 30); o.G.drop(1.5, 65, 1.5, 'minecraft:sand', 20)
    cut(o)
    assert.ok(!o.G.team(o.p).run)
    assert.strictEqual(belt.count('minecraft:sand'), 0, 'sand left on the way')
    assert.strictEqual(belt.count('minecraft:cobblestone'), 5)
    assert.strictEqual(s.in.count(), 0)
    assert.strictEqual(o.G.entities.length, 0, 'sand left on the ground')
    assert.strictEqual(o.G.state().back.length, 0)
  }
  run(o => o.G.run(o.p, 'stop'))
  // the land goes out in the middle, or the server stops: taken when it is there again
  run(o => { o.G.unloaded = true; o.G.tick(40); assert.strictEqual(o.G.state().back.length, 1); o.G.unloaded = false; o.G.tick(40) })
  run(o => { o.G.unloaded = true; o.G.boot(); o.G.tick(40); o.G.unloaded = false; o.G.tick(40) })
  // the blocks are there again some seconds before what lies on the ground
  run(o => {
    const lying = o.G.entities.splice(0)
    o.G.unloaded = true; o.G.tick(40); o.G.unloaded = false; o.G.tick(60)
    assert.strictEqual(o.G.state().back.length, 1)
    lying.forEach(en => o.G.entities.push(en))
    o.G.tick(40)
  })
  // never waits for ever for goods that a machine has used up
  const o = built('lift')
  o.idle = true
  o.G.run(o.p, 'trial')
  for (let k = 0; k < 400 && o.G.team(o.p).run.phase != 'live'; k++) o.G.tick(1)
  const s = o.w.stores(o.G)
  s.in.take('minecraft:sand', 50)
  o.G.unloaded = true; o.G.run(o.p, 'stop'); o.G.tick(40); o.G.unloaded = false; o.G.tick(40)
  assert.strictEqual(o.G.state().back.length, 1)
  // sand that a player puts in the emptied store meanwhile is the player's
  s.in.add('minecraft:sand', 7); o.G.tick(300)
  assert.strictEqual(s.in.count('minecraft:sand'), 7)
  assert.strictEqual(o.G.state().back.length, 0)
})
test('accidents: the end of a trial leaves the figures of the plot beside it', () => {
  const o = built('refuge')
  o.G.run(o.p, 'trial')
  for (let k = 0; k < 400 && o.G.team(o.p).run.phase != 'live'; k++) o.G.tick(1)
  const mine = o.G.entities.filter(e => e.type == 'dune_creatures:brigand').length
  assert.ok(mine > 0)
  o.G.server.runCommandSilent('execute in minecraft:overworld run summon minecraft:villager 45 64 5 {Tags:["cms_figure","cms99_0"]}')
  o.G.run(o.p, 'stop')
  assert.strictEqual(o.G.entities.length, 1)
})
test('accidents: everybody leaves, the land goes out, the player gives up', () => {
  ;[[o => { o.G.players.length = 0 }, 'left', o => { o.G.players.push(o.p) }], [o => { o.G.unloaded = true }, 'unloaded', o => { o.G.unloaded = false }], [o => { o.G.run(o.p, 'stop') }, 'stopped', () => {}]].forEach(c => {
    const o = built('refuge')
    o.G.run(o.p, 'trial')
    for (let k = 0; k < 400 && o.G.team(o.p).run.phase != 'live'; k++) o.G.tick(1)
    c[0](o)
    o.G.tick(40)
    assert.ok(!o.G.team(o.p).run && o.G.team(o.p).t.tries == 0, c[1])
    if (c[1] != 'left') assert.ok(o.G.said('cms.abort.' + c[1]), c[1])
    c[2](o)
    o.G.tick(40)
    assert.strictEqual(o.G.entities.length, 0, c[1] + ': figures left behind')
    assert.deepStrictEqual(trial(o), {})
  })
})
test('plot: size, slope, a second corner far away, and no new reading over a work', () => {
  const G = game(), p = G.player('Ana'), at = (x, y, z) => { go(p, x, y, z); G.run(p, 'corner') }
  G.run(p, 'take causeway')
  at(0, 64, 0); at(20, 64, 20); assert.ok(G.said('cms.no.size'))
  at(20, 70, 5); assert.ok(G.said('cms.no.slope'))
  at(20, 64, 5); G.tick(60)
  assert.ok(G.team(p).t.base)
  at(30, 64, 5); assert.ok(G.said('cms.no.fixed'))
  G.run(p, 'mark from'); assert.ok(G.said('cms.no.outside'))
  G.run(p, 'measure'); assert.ok(G.said('cms.no.mark'))
  G.run(p, 'drop'); assert.ok(G.team(p).t && G.said('cms.drop_sure'))
  G.run(p, 'drop sure'); assert.ok(!G.team(p).t)
})
test('together: the pay is shared, one may mark and another try, the times are kept', () => {
  const G = game(), team = ['u-Ana', 'u-Bo'], a = G.player('Ana', team), b = G.player('Bo', team)
  const o = open('stormcourt', G, a)
  o.w.build(G)
  go(a, -4, 64, -4)
  G.tick(100)
  const r = { G: G, p: b, w: o.w }
  assert.deepStrictEqual(trial(r), {})
  assert.strictEqual(a.paid, b.paid)
  assert.strictEqual(a.paid, Math.floor(Math.floor(G.api.cmsPay('stormcourt') / 2) / 2))
  assert.ok(G.api.cmsTimes(G.server, a))
  assert.deepStrictEqual(G.state().history[0].log.map(x => x.step), ['design', 'build', 'proof'])
})
test('teams: who leaves is no longer paid, a new team does not pay twice', () => {
  const G = game(), team = ['u-Ana', 'u-Bo', 'u-Cy'], a = G.player('Ana', team), b = G.player('Bo', team), c = G.player('Cy', team)
  G.party = { 'u-Ana': 'P', 'u-Bo': 'P', 'u-Cy': 'P' }
  const o = open('stormcourt', G, a), half = Math.floor(G.api.cmsPay('stormcourt') / 2)
  o.w.build(G)
  go(a, -4, 64, -4)
  G.tick(100)
  // Cy leaves during the building: no first half
  G.party['u-Cy'] = 'u-Cy'; c.team = ['u-Cy']; a.team = b.team = ['u-Ana', 'u-Bo']
  assert.deepStrictEqual(trial({ G: G, p: b, w: o.w }), {})
  assert.strictEqual(c.paid || 0, 0, 'paid after leaving')
  assert.strictEqual(a.paid, Math.floor(half / 2))
  // Bo leaves before the second look: no other half
  G.party['u-Bo'] = 'u-Bo'; b.team = ['u-Bo']; a.team = ['u-Ana']
  G.time += 24001; G.tick(420)
  assert.strictEqual(b.paid, Math.floor(half / 2), 'the other half after leaving')
  assert.strictEqual(a.paid, Math.floor(half / 2) + G.api.cmsPay('stormcourt') - half)
  // alone, Bo has a new record: what Bo was paid for is not offered there. Cy was not paid, and may do it
  G.run(b, 'take stormcourt')
  assert.ok(!G.team(b).t, 'the same commission again in a new team')
  G.run(c, 'take stormcourt')
  assert.strictEqual(G.team(c).t.id, 'stormcourt')
  // Ana joins Cy, who does it: only Cy is paid
  G.run(c, 'drop')
  G.party['u-Ana'] = G.party['u-Cy'] = 'Q'; c.team = ['u-Cy', 'u-Ana']; a.team = ['u-Ana', 'u-Cy']
  const st = G.state(), mine = st.teams.find(x => x.m.indexOf('u-Cy') >= 0)
  st.teams = st.teams.filter(x => x.m.indexOf('u-Ana') < 0); mine.m.push('u-Ana'); st.taken = []
  G.data.dune_commission = JSON.stringify(st)
  Object.keys(G.world).forEach(k => { delete G.world[k] })
  const before = a.paid, r = open('stormcourt', G, c)
  r.w.build(G)
  go(c, -4, 64, -4)
  G.tick(100)
  assert.deepStrictEqual(trial({ G: G, p: c, w: r.w }), {})
  assert.strictEqual(a.paid, before, 'paid twice through another team')
  assert.strictEqual(c.paid, half)
})
test('teams: a team that takes another name keeps its commission and its pay', () => {
  const G = game(), team = ['u-Ana', 'u-Bo'], a = G.player('Ana', team), b = G.player('Bo', team)
  G.party = { 'u-Ana': 'P', 'u-Bo': 'P' }
  const o = open('stormcourt', G, a)
  o.w.build(G); go(a, -4, 64, -4); G.tick(100)
  G.party = { 'u-Ana': 'N', 'u-Bo': 'N' }
  assert.deepStrictEqual(trial({ G: G, p: b, w: o.w }), {})
  G.party = { 'u-Ana': 'M', 'u-Bo': 'M' }
  G.time += 24001; G.tick(420)
  assert.ok(a.paid > 0 && a.paid === b.paid && a.paid >= Math.floor(G.api.cmsPay('stormcourt') / 2) - 1)
})
test('list: by era, one at a time, the card says every rule before anything is built', () => {
  const G = game(), p = G.player('Ana')
  G.era = 1
  G.run(p, '')
  assert.deepStrictEqual(G.buttons, ['dormitory', 'stormcourt', 'causeway'].map(id => '/dune_commission read ' + id))
  G.run(p, 'take beacon'); assert.ok(!G.team(p).t)
  G.era = 4
  Object.keys(G.api.CMS_CARDS).forEach(id => {
    const from = G.told.length
    G.run(p, 'read ' + id)
    const shown = G.told.slice(from).reduce((l, t) => l.concat((t.more || []).map(o => o.key)), [])
    G.api.CMS_CARDS[id].rules.forEach(r => { assert.ok(G.api.CMS_RULES[r[0]], r[0]); assert.ok(shown.indexOf('cms.r.' + r[0]) >= 0, id + ' hides ' + r[0]) })
    if (G.api.CMS_LIVE[G.api.CMS_CARDS[id].live]) assert.ok(shown.indexOf('cms.r.' + G.api.CMS_LIVE[G.api.CMS_CARDS[id].live][0]) >= 0)
  })
  G.api.cmsCounter(G.server, p)
  G.run(p, 'test beacon'); G.run(p, 'take lift')
  assert.strictEqual(G.team(p).t.id, 'beacon')
  G.run(p, 'look'); G.run(p, 'reset')
  assert.strictEqual(G.state().teams.length, 0)
})
test('cards: no two share more than half of their rules, each has its own trial, the kept plot is small', () => {
  const G = game(), C = G.api.CMS_CARDS, ids = Object.keys(C)
  assert.ok(ids.length >= 12)
  ids.forEach((a, i) => ids.slice(i + 1).forEach(b => {
    const x = C[a].rules.map(r => r[0]).filter(k => ['min_laid', 'max_laid', 'stores_empty', 'clean'].indexOf(k) < 0), y = C[b].rules.map(r => r[0]), both = x.filter(k => y.indexOf(k) >= 0)
    assert.ok(both.length <= x.length / 2, a + ' and ' + b + ': ' + both)
  }))
  ids.forEach(id => {
    const c = C[id], n = (c.side + 2) * ((c.narrow || c.side) + 2) * (c.high + c.down + 2)
    assert.ok(n / 6 < 3500, id + ' keeps ' + Math.round(n / 6) + ' letters')
  })
  const flags = [true, false, false, true, true, false, true, false]
  assert.deepStrictEqual(Array.from(G.api.cmsUnpack(G.api.cmsPack(flags), 8)), flags)
})
// every text the engine can show is written, in English at least (the ten others: tools/i18n_check.py)
test('texts: every rule, reason, place, client and commission has its words', () => {
  const G = game(), src = read('dune_commission_engine.js'), lost = []
  const need = k => { if (EN['dune.cms.' + k] === undefined) lost.push(k) }
  Object.keys(G.api.CMS_CARDS).forEach(id => { const c = G.api.CMS_CARDS[id]; need('n.' + id); need('d.' + id); need('client.' + c.client); Object.keys(c.marks).forEach(k => need('mark.' + k)); c.rules.forEach(r => need('r.' + r[0])) })
  ;['raid', 'lift_run', 'sort_run'].forEach(k => need('r.' + k))
  ;(src.match(/'(no_way|leak|door|water_out|dark|burnt|dry|seen|narrow|blind|none|shut|one_way|unseen|thin|hidden|no_store|in_way|shows_up|post_lost|raid_in|too_many|short|mixed)'/g) || []).forEach(k => need('w.' + k.replace(/'/g, '')))
  ;['wind_west', 'wind_north', 'wind_east', 'shows_east', 'shows_west', 'shows_north', 'shows_south'].forEach(k => need('w.' + k))
  assert.deepStrictEqual(Array.from(new Set(lost)), [])
})
console.log(failed ? `${failed} test(s) failed` : 'all tests passed')
process.exit(failed ? 1 : 0)
