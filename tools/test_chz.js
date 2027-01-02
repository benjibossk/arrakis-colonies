// Chusuk and Ecaz: the rules and the scripts, against a small false server.  node tools/test_chz.js
const fs = require('fs'), vm = require('vm'), path = require('path')
const ROOT = path.join(__dirname, '..', 'server', 'kubejs')
const DIR = path.join(ROOT, 'server_scripts')
// CHZ_DEFECT='file|text|replacement' puts a fault back on purpose, to see that the test catches it
const read = f => {
  let s = fs.readFileSync(path.join(DIR, f), 'utf8')
  const d = (process.env.CHZ_DEFECT || '').split('~')
  if (d[0] == f) { if (s.indexOf(d[1]) < 0) throw new Error('defect not found: ' + d[1]); s = s.replace(d[1], d[2]) }
  return s
}
const LANG = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'dune', 'lang', 'en_us.json'), 'utf8'))
let fails = 0, count = 0
function ok(cond, what) { count++; if (!cond) { fails++; console.log('FAIL ' + what) } }

// ---------- the false server: it does only what the command or the call really says ----------
function world() {
  const w = { time: 1000, players: [], later: [], blocks: {}, popped: [], npcs: {}, events: {}, commands: {}, recipes: [], keys: [], log: [] }
  const data = () => {
    const m = {}
    return {
      getInt: k => m[k] | 0, putInt: (k, v) => { m[k] = v | 0 }, getString: k => m[k] === undefined ? '' : String(m[k]),
      putString: (k, v) => { m[k] = String(v) }, getBoolean: k => m[k] === true, putBoolean: (k, v) => { m[k] = v === true }, getDouble: k => Number(m[k] || 0), putDouble: (k, v) => { m[k] = Number(v) }, raw: m
    }
  }
  const server = w.server = {
    persistentData: data(),
    get players() { return w.players },
    overworld: () => ({ time: w.time }),
    scheduleInTicks: (n, fn) => w.later.push({ at: w.time + n, fn }),
    runCommandSilent: cmd => run(cmd),
    getLevel: dim => level(dim)
  }
  function run(cmd) {
    w.log.push(cmd)
    let m = cmd.match(/^clear (\S+) (\S+) (\d+)$/)
    if (m) { const p = w.players.find(q => q.username == m[1]); p.inv[m[2]] = Math.max(0, (p.inv[m[2]] || 0) - Number(m[3])); return 1 }
    m = cmd.match(/^execute in (\S+) run setblock (-?\d+) (-?\d+) (-?\d+) (\S+)/)
    if (m) { w.blocks[[m[1], m[2], m[3], m[4]].join('|')] = m[5]; return 1 }
    return 1
  }
  function level(dim) {
    return w.levels[dim] || (w.levels[dim] = {
      dimension: dim, server,
      getBlock: (x, y, z) => ({ id: w.blocks[[dim, x, y, z].join('|')] || 'minecraft:air', x, y, z, popItem: s => w.popped.push(s.id) }),
      isLoaded: () => w.loaded !== false,
      getEntities: () => Object.assign([], { find: Array.prototype.find })
    })
  }
  w.levels = {}
  w.player = (name, dim) => {
    const p = {
      username: name, uuid: 'id-' + name, x: 0, y: 64, z: 0, server, inv: {}, said: [], effects: [], near: {}, persistentData: data(),
      get level() { const l = level(dim || 'dune:caladan'); return Object.assign({}, l, { getEntities: () => ({ find: fn => Object.keys(p.near).map(n => ({ tags: { contains: t => t == 'dune_npc_' + n }, distanceToSqr: () => 1 })).find(fn) }) }) },
      tell: m => p.said.push(m), setStatusMessage: m => p.said.push(m), give: s => { p.inv[s.id] = (p.inv[s.id] || 0) + s.count },
      potionEffects: { add: (id, ticks, amp) => p.effects.push([id, ticks, amp]) }, isCrouching: () => false, isCreative: () => false
    }
    w.players.push(p)
    return p
  }
  w.level = dim => level(dim)
  w.block = (dim, x, y, z) => String(w.blocks[[dim, x, y, z].join('|')] || 'minecraft:air')
  // a block event as the game gives it; true when a handler refused it (the block then stays as it was)
  w.act = (kind, p, id, x, y, z) => {
    let refused = false
    const dim = 'dune:caladan', key = [dim, x, y, z].join('|'), before = w.blocks[key]
    if (kind == 'placed') w.blocks[key] = id
    const e = { player: p, hand: 'MAIN_HAND', level: level(dim), block: { id, x, y, z, popItem: s => w.popped.push(s.id), hasTag: t => t == 'minecraft:crops' && id == 'minecraft:wheat' }, cancel: () => { refused = true } }
    ;(w.events[kind == 'block' ? 'block' : kind] || []).forEach(fn => { if (!fn.id || fn.id == id) fn(e) })
    if (kind == 'placed' && refused) { if (before) w.blocks[key] = before; else delete w.blocks[key] }
    if (kind == 'broken' && !refused) delete w.blocks[key]
    return refused
  }
  w.use = (p, item, target) => {
    let taken = false
    ;(w.events.interact || []).forEach(fn => fn({ player: p, server, hand: 'MAIN_HAND', item, target, cancel: () => { taken = true } }))
    return taken
  }
  w.run = n => {
    for (let i = 0; i < n; i++) {
      w.time++
      const due = w.later.filter(l => l.at <= w.time)
      w.later = w.later.filter(l => l.at > w.time)
      due.forEach(l => l.fn())
      ;(w.events.tick || []).forEach(fn => fn({ server: { ...server, tickCount: w.time, persistentData: server.persistentData, getLevel: server.getLevel, runCommandSilent: run, get players() { return w.players }, overworld: server.overworld, scheduleInTicks: server.scheduleInTicks } }))
    }
  }
  const on = name => (a, b) => { const fn = b || a, id = b ? a : null; (w.events[name] = w.events[name] || []).push(id ? Object.assign(e => fn(e), { id }) : fn) }
  const text = key => {
    w.keys.push(key)
    const t = { key, color: () => t, append: () => t }
    return t
  }
  const ctx = {
    console, Math, JSON, Object, Number, String, Array,
    Java: { loadClass: () => function (x, y, z) { this.x = x; this.y = y; this.z = z } },
    Text: { translate: k => text(k), of: () => text('') },
    Item: { of: (id, n) => ({ id, count: n || 1 }) },
    TR: (k, ...a) => { const s = LANG['dune.' + k]; ok(s !== undefined, 'text dune.' + k); ok(!s || (s.match(/%s/g) || []).length == a.length, 'arguments of dune.' + k + ': ' + a.length); return text('dune.' + k) },
    TO: (k, ...a) => { ok(LANG['dune.' + k] !== undefined, 'text dune.' + k); return { translate: 'dune.' + k } },
    ItemEvents: { rightClicked: on('item'), entityInteracted: on('interact') },
    EntityEvents: { death: on('death') }, BlockEvents: { placed: on('placed'), broken: on('broken'), rightClicked: on('block') },
    ServerEvents: {
      tick: on('tick'),
      recipes: fn => {
        const add = r => ({ id: id => w.recipes.push(Object.assign({ name: id }, r)) })
        fn({ custom: add, shapeless: (out, ins) => add({ type: 'shapeless', out, ins }) })
      },
      commandRegistry: fn => {
        const node = name => ({ name, kids: {}, run: null, gate: null,
          then(k) { this.kids[k.name] = k; return this }, executes(f) { this.run = f; return this }, requires(g) { this.gate = g; return this } })
        fn({ commands: { literal: node }, register: n => merge(w.commands, n) })
      }
    },
    smugNear: (p, who) => p.near[who] === true,
    dvCount: (p, id) => p.inv[id] || 0,
    dvButton: (k, color, cmd) => { ok(LANG['dune.' + k] !== undefined, 'text dune.' + k); return { button: cmd } },
    dvTellraw: (s, p, parts) => parts.forEach(q => { if (q && q.button) p.buttons = (p.buttons || []).concat([q.button]) }),
    soundAt: (l, x, y, z, sound, source, vol, pitch) => w.log.push('sound ' + sound + ' ' + pitch),
    addRep: (p, n, why, f) => { ok(LANG['dune.why.' + why] !== undefined, 'text dune.why.' + why); p.rep = (p.rep || 0) + n },
    wkdPitch: n => Math.round(Math.pow(2, (n - 12) / 12) * 1000) / 1000,
    wkdNear: (p, q, d) => Math.hypot(p.x - q.x, p.z - q.z) <= d, WKD: { hear: 12 }, wkdPlay: () => {},
    DV_PLANETS: { caladan: { dim: 'dune:caladan' }, kaitain: { dim: 'dune:kaitain' } },
    dvPlaceStaff: (s, key, port, staff, group) => { Object.keys(staff).forEach(n => { w.npcs[n] = key }); s.persistentData.putBoolean(`dune_port_${key}_${group}`, true) }
  }
  function merge(into, n) {
    const have = into[n.name]
    if (!have) { into[n.name] = n; return }
    have.run = have.run || n.run
    Object.values(n.kids).forEach(k => merge(have.kids, k))
  }
  vm.createContext(Object.assign(ctx, require('./fake_ledger.js')))
  const files = ['dune_chz_engine.js', 'dune_chz.js', 'dune_chz_vine.js', 'dune_chz_fog.js'].filter(f => fs.existsSync(path.join(DIR, f)))
  vm.runInContext(files.map(read).join('\n'), ctx)
  w.js = code => vm.runInContext(code, ctx)
  // /dune_chz ... as typed by a player; returns false when the node is missing or the permission refuses
  w.cmd = (p, line, level) => {
    let n = null, kids = w.commands
    for (const word of line.split(' ')) {
      n = kids[word]
      if (!n || (n.gate && !n.gate({ hasPermission: l => (level || 0) >= l }))) return false
      kids = n.kids
    }
    n.run({ source: { server, player: p } })
    w.run(2)
    return true
  }
  w.click = (p, npc) => (w.events.interact || []).forEach(fn => fn({ player: p, server, hand: 'MAIN_HAND', item: { id: 'minecraft:air' }, target: { type: 'easy_npc:humanoid', tags: { contains: t => t == 'dune_npc_' + npc } }, cancel: () => {} }))
  return w
}
const TESTS = []
module.exports = { TESTS, ok, world }

// ---------- lot a: the gate and the luthier ----------
TESTS.push(() => {
  const w = world(), p = w.player('Ana'), port = { x: 0, y: 64, z: 0 }
  p.near.chz_luthier = true
  w.js('chzPost')(w.server, 'caladan', port)
  ok(!w.npcs.chz_luthier, 'closed: nobody is placed')
  ok(!w.cmd(p, 'dune_chz open', 0), 'open is for operators')
  p.inv['minecraft:spruce_planks'] = 6
  w.cmd(p, 'dune_chz order')
  ok(!p.inv['dune:chz_billet'] && p.inv['minecraft:spruce_planks'] == 6, 'closed: no order')
  w.click(p, 'chz_luthier')
  ok(!p.buttons, 'closed: no menu')
  ok(w.cmd(p, 'dune_chz open', 2), 'an operator opens')
  w.js('chzPost')(w.server, 'caladan', port)
  ok(w.npcs.chz_luthier == 'caladan', 'open: the luthier is at Caladan')
  w.cmd(p, 'dune_chz close', 2)
  w.js('chzPost')(w.server, 'caladan', port)
  ok(w.log.some(c => c.indexOf('run kill @e[type=easy_npc:humanoid,tag=dune_npc_chz_luthier,x=') > 0), 'closed again: the luthier is taken away')
  ok(!w.server.persistentData.getBoolean('dune_port_caladan_chz'), 'and can be placed again')
})
// makes one instrument and hands it over, as a player would
function craft(w, p, assert) {
  const done = p.persistentData.getInt('chz_done'), order = w.js('CHZ_ORDERS')[done % 4], wood = 'minecraft:' + order.wood + '_planks'
  p.inv[wood] = 7
  w.cmd(p, 'dune_chz order')
  if (assert) ok(p.inv[wood] == 1 && p.inv['dune:chz_billet'] >= 1, 'order ' + done + ': six planks for a billet')
  p.inv['dune:chz_billet'] = 0
  p.inv['dune:chz_untuned'] = 1
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 20; k++) {
      const pos = Number(p.persistentData.getString('chz_s').split(',')[i]), note = order.notes[i]
      if (pos == note) break
      w.cmd(p, `dune_chz tune ${i + 1} ${pos > note ? 'down' : 'up'}`)
    }
  }
  w.cmd(p, 'dune_chz deliver')
}
TESTS.push(() => {
  const w = world(), p = w.player('Ana')
  w.cmd(p, 'dune_chz open', 2)
  p.inv['minecraft:spruce_planks'] = 6
  w.cmd(p, 'dune_chz order')
  ok(!p.inv['dune:chz_billet'], 'far from the luthier: no order')
  p.near.chz_luthier = true
  p.inv['minecraft:spruce_planks'] = 5
  w.cmd(p, 'dune_chz order')
  ok(!p.inv['dune:chz_billet'] && p.inv['minecraft:spruce_planks'] == 5, 'five planks are not enough, and none is taken')
  p.inv['minecraft:spruce_planks'] = 6
  w.cmd(p, 'dune_chz order')
  const start = p.persistentData.getString('chz_s').split(',').map(Number)
  ok(start.every((v, i) => v != w.js('CHZ_ORDERS')[0].notes[i] && Math.abs(v - w.js('CHZ_ORDERS')[0].notes[i]) <= 4), 'every string starts off, by at most four steps')
  p.inv['minecraft:spruce_planks'] = 6
  w.cmd(p, 'dune_chz order')
  ok(p.inv['dune:chz_billet'] == 1 && p.inv['minecraft:spruce_planks'] == 6, 'no second billet while the first is there')
  p.inv['dune:chz_billet'] = 0
  w.cmd(p, 'dune_chz order')
  ok(p.inv['dune:chz_billet'] == 1 && !p.inv['minecraft:spruce_planks'], 'a lost billet costs the wood again')
  w.cmd(p, 'dune_chz tune 1 up')
  ok(p.persistentData.getString('chz_s').split(',').map(Number)[0] == start[0], 'no tuning without the instrument')
  p.inv['dune:chz_billet'] = 0
  p.inv['dune:chz_untuned'] = 1
  w.cmd(p, 'dune_chz deliver')
  ok(!p.inv['dune:solari'] && p.inv['dune:chz_untuned'] == 1, 'a false instrument is not taken')
  w.log = []
  w.cmd(p, 'dune_chz tune 1 hear')
  w.run(20)
  ok(w.log.filter(c => c.indexOf('sound ') == 0).length == 2, 'listen: the string, then the luthier\'s own')
  p.inv['dune:chz_untuned'] = 0
  p.persistentData.putInt('chz_order', 0)
  for (let n = 0; n < 4; n++) craft(w, p, true)
  ok(p.persistentData.getInt('chz_done') == 4 && p.inv['dune:solari'] == 20 + 24 + 28 + 32, 'four orders, paid once each')
  ok(p.rep == 4, 'four points with the Atreides')
  ok(p.inv['dune:chz_baliset'] == 1 && ['helmet', 'chestplate', 'leggings', 'boots'].every(s => p.inv['dune:chz_luthier_' + s] == 1), 'the fourth gives the baliset and the clothes')
  craft(w, p, false)
  ok(p.inv['dune:solari'] == 104 + 12 && p.inv['dune:chz_baliset'] == 1, 'a repeat order pays less and gives no second baliset')
  craft(w, p, false)
  ok(p.inv['dune:solari'] == 116, 'one repeat order a day')
  w.time += 24000
  p.inv['dune:chz_untuned'] = 0
  craft(w, p, false)
  ok(p.inv['dune:solari'] == 128, 'another the next day')
})
TESTS.push(() => {
  const w = world(), p = w.player('Ana'), q = w.player('Bo'), far = w.player('Cy')
  far.x = 100
  w.cmd(p, 'dune_chz open', 2)
  w.cmd(p, 'dune_chz air march')
  ok(p.persistentData.getString('chz_air') == '', 'an air not learned cannot be chosen')
  p.persistentData.putInt('chz_done', 3)
  w.cmd(p, 'dune_chz air vigil')
  q.persistentData.putInt('wkd_song_day', 1)
  w.js('chzHeard')(w.server, p, null, 1)
  ok(p.effects.length == 1 && p.effects[0][0] == 'minecraft:regeneration' && p.effects[0][1] == 400, 'the vigil, alone')
  ok(!q.effects.length, 'who has rested today gets nothing more')
  ok(!far.effects.length, 'too far to hear')
  ok(p.persistentData.getInt('wkd_song_day') == 1, 'the rest of the day is taken')
  w.js('chzHeard')(w.server, p, q, 2)
  ok(p.effects[1][1] == 600, 'longer as a duet')
  w.cmd(p, 'dune_chz close', 2)
  w.js('chzHeard')(w.server, p, null, 3)
  ok(p.effects.length == 2, 'closed: no air')
})
TESTS.push(() => {
  const w = world()
  const made = w.recipes.map(r => r.name)
  ;['dune:chz_shell', 'dune:chz_pegs', 'dune:chz_strings', 'dune:chz_untuned', 'dune:chz_pegstock'].forEach(n => ok(made.indexOf(n) >= 0, 'recipe ' + n))
  const items = fs.readFileSync(path.join(ROOT, 'startup_scripts', 'dune_chz_items.js'), 'utf8')
  const seq = w.recipes.find(r => r.name == 'dune:chz_untuned')
  ok(seq.ingredient.item == 'dune:chz_shell' && seq.results[0].id == 'dune:chz_untuned' && seq.sequence.length == 3, 'the deployer line: pegs, strings, press')
  ok(items.indexOf("'untuned'") > 0 && LANG['item.dune.chz_untuned'], 'items exist and are named')
})

// ---------- lot b: the envoy, the vine, the snare ----------
const vineWorld = () => {
  const w = world(), p = w.player('Ana'), q = w.player('Bo')
  w.cmd(p, 'dune_chz open', 2)
  return { w, p, q }
}
const trellis = (w, x, z) => { w.blocks[['dune:caladan', x, 71, z].join('|')] = 'dune:chz_trellis' }
const vines = w => Object.keys(JSON.parse(w.server.persistentData.getString('dune_chz_v') || '{}')).length
TESTS.push(() => {
  const { w, p } = vineWorld()
  p.inv['dune:solari'] = 7
  w.cmd(p, 'dune_chz buy cutting')
  ok(p.inv['dune:solari'] == 7 && !p.inv['dune:chz_vine'], 'far from the envoy: nothing sold')
  p.near.chz_envoy = true
  w.click(p, 'chz_envoy')
  ok(p.said.length > 0 && (p.buttons || []).indexOf('/dune_chz buy cutting') >= 0, 'the envoy offers a cutting')
  w.cmd(p, 'dune_chz buy cutting')
  ok(p.inv['dune:solari'] == 1 && p.inv['dune:chz_vine'] == 1, 'six solari a cutting')
  w.cmd(p, 'dune_chz buy cutting')
  ok(p.inv['dune:solari'] == 1 && p.inv['dune:chz_vine'] == 1, 'too poor: nothing')
})
TESTS.push(() => {
  const { w, p, q } = vineWorld()
  ok(w.act('placed', p, 'dune:chz_vine', 0, 70, 0), 'no trellis: refused')
  ok(vines(w) == 0, 'and not recorded')
  trellis(w, 0, 0)
  ok(!w.act('placed', p, 'dune:chz_vine', 0, 70, 0) && vines(w) == 1, 'planted under a trellis')
  w.run(100)
  ok(w.block('dune:caladan', 0, 70, 0) == 'dune:chz_vine', 'still young')
  w.act('block', p, 'dune:chz_vine', 0, 70, 0)
  ok(!p.inv['dune:chz_stems'], 'nothing to take yet')
  w.time += 8000
  w.run(100)
  ok(w.block('dune:caladan', 0, 70, 0) == 'dune:chz_vine_grow', 'growing')
  w.loaded = false
  w.time += 8000
  w.run(100)
  ok(w.block('dune:caladan', 0, 70, 0) == 'dune:chz_vine_grow' && vines(w) == 1, 'an unloaded chunk is left alone')
  w.loaded = true
  w.run(100)
  ok(w.block('dune:caladan', 0, 70, 0) == 'dune:chz_vine_ripe', 'ripe')
  ok(w.act('block', q, 'dune:chz_vine_ripe', 0, 70, 0) && !q.inv['dune:chz_stems'], 'another player takes nothing')
  ok(w.act('broken', q, 'dune:chz_vine_ripe', 0, 70, 0) && vines(w) == 1, 'nor breaks it')
  ok(w.act('broken', q, 'dune:chz_trellis', 0, 71, 0), 'nor its trellis')
  w.act('block', p, 'dune:chz_vine_ripe', 0, 70, 0)
  ok(p.inv['dune:chz_stems'] == 3 && w.block('dune:caladan', 0, 70, 0) == 'dune:chz_vine', 'three stems, and it starts again')
  w.act('block', p, 'dune:chz_vine_ripe', 0, 70, 0)
  ok(p.inv['dune:chz_stems'] == 3, 'not twice')
  ok(!w.act('broken', p, 'dune:chz_vine', 0, 70, 0) && vines(w) == 0 && w.popped.join() == 'dune:chz_vine', 'the planter takes the cutting back')
  ok(!w.act('broken', q, 'dune:chz_trellis', 0, 71, 0), 'a trellis without a vine is anybody\'s')
})
TESTS.push(() => {
  const { w, p } = vineWorld()
  trellis(w, 0, 0)
  w.act('placed', p, 'dune:chz_vine', 0, 70, 0)
  w.act('broken', p, 'dune:chz_trellis', 0, 71, 0)
  w.run(100)
  ok(w.block('dune:caladan', 0, 70, 0) == 'minecraft:air' && vines(w) == 0 && w.popped.indexOf('dune:chz_vine') >= 0, 'no trellis, no vine: the cutting falls')
  for (let i = 0; i < 16; i++) { trellis(w, i, 5); w.act('placed', p, 'dune:chz_vine', i, 70, 5) }
  trellis(w, 16, 5)
  ok(w.act('placed', p, 'dune:chz_vine', 16, 70, 5) && vines(w) == 16, 'sixteen vines each')
  w.blocks['dune:caladan|0|70|5'] = 'minecraft:stone'
  w.run(100)
  ok(vines(w) == 15, 'a vine that is gone is forgotten')
  const all = {}
  for (let i = 0; i < 300; i++) all['dune:caladan|' + i + '|10|0'] = ['id-x', 0]
  w.server.persistentData.putString('dune_chz_v', JSON.stringify(all))
  trellis(w, 20, 5)
  ok(w.act('placed', p, 'dune:chz_vine', 20, 70, 5), 'three hundred on the server')
  w.cmd(p, 'dune_chz close', 2)
  w.server.persistentData.putString('dune_chz_v', '{}')
  ok(w.act('placed', p, 'dune:chz_vine', 20, 70, 5), 'closed: no planting')
})
const prey = o => {
  const e = Object.assign({ uuid: 'z1', type: 'minecraft:zombie', maxHealth: 20, living: true, monster: true, alive: true, x: 0, z: 0, marks: [], isPlayer: () => false }, o || {})
  e.tags = { contains: t => e.marks.indexOf(t) >= 0 }
  e.amps = []
  e.potionEffects = { add: (id, ticks, amp) => e.amps.push(amp) }
  return e
}
const snare = () => ({ id: 'dune:chz_snare', count: 3 })
TESTS.push(() => {
  const { w, p, q } = vineWorld()
  ;[['a player', { isPlayer: () => true }], ['a boss', { type: 'minecraft:warden' }], ['a great beast', { maxHealth: 200 }],
    ['a duellist', { marks: ['dune_duel'] }], ['a sheep', { monster: false }]].forEach(c => {
    const item = snare(), e = prey(c[1])
    w.use(p, item, e)
    ok(item.count == 3 && !e.amps.length, 'the snare does nothing to ' + c[0])
  })
  const item = snare(), e = prey()
  ok(w.use(p, item, e) && item.count == 2 && e.amps.length == 1 && e.amps[0] == 0, 'it takes hold, one snare spent')
  w.use(p, item, prey({ uuid: 'z2' }))
  ok(item.count == 2, 'twenty seconds between two')
  const other = snare()
  w.use(q, other, e)
  ok(other.count == 3, 'not twice on the same prey')
  for (let i = 0; i < 40; i++) { e.x += 0.1; w.run(1) }
  const pulled = e.amps[e.amps.length - 1]
  ok(pulled >= 3, 'it tightens while the prey pulls')
  w.run(40)
  ok(e.amps[e.amps.length - 1] == 0, 'and gives way when it holds still')
  w.run(200)
  const n = e.amps.length
  e.x += 5
  w.run(20)
  ok(e.amps.length == n, 'ten seconds, then nothing')
  w.cmd(p, 'dune_chz close', 2)
  w.run(500)
  const last = snare()
  w.use(p, last, prey({ uuid: 'z3' }))
  ok(last.count == 3, 'closed: no snare')
})
TESTS.push(() => {
  const w = world(), made = w.recipes.map(r => r.name)
  ;['dune:chz_trellis', 'dune:chz_retted', 'dune:chz_fibre', 'dune:chz_rope', 'dune:chz_snare', 'dune:chz_strings_rope'].forEach(n => ok(made.indexOf(n) >= 0, 'recipe ' + n))
  ;['chz_trellis', 'chz_vine', 'chz_vine_grow', 'chz_vine_ripe'].forEach(n => ok(fs.existsSync(path.join(ROOT, 'assets', 'dune', 'blockstates', n + '.json')) && LANG['block.dune.' + n], 'block ' + n + ' has a model and a name'))
})
// ---------- lot c: fogwood ----------
const boxes = w => JSON.parse(w.server.persistentData.getString('dune_chz_b') || '{}')
const boxAt = (w, x) => boxes(w)['dune:caladan|' + x + '|64|0']
const kill = (w, p, monster) => (w.events.death || []).forEach(fn => fn({ source: { player: p }, entity: { monster } }))
TESTS.push(() => {
  const { w, p, q } = vineWorld()
  p.near.chz_envoy = true
  p.inv['dune:solari'] = 8
  w.cmd(p, 'dune_chz buy sapling')
  ok(p.inv['dune:chz_box'] == 1 && p.inv['dune:solari'] == 0, 'a sapling for eight solari')
  ok(!w.act('placed', p, 'dune:chz_box', 0, 64, 0) && boxAt(w, 0), 'planted and recorded')
  w.act('block', p, 'dune:chz_box', 0, 64, 0)
  ok(p.said.some(m => m.key == 'dune.chz.fog.new') && p.said.some(m => m.key == 'dune.chz.fog.still'), 'a hint at planting')
  kill(w, p, false)
  kill(w, q, true)
  ok(!boxAt(w, 0).pts.blade, 'not from a sheep, nor from another\'s fight')
  kill(w, p, true)
  ok(boxAt(w, 0).pts.blade == 3, 'a fight nearby')
  w.act('broken', p, 'minecraft:wheat', 3, 64, 0)
  w.act('broken', p, 'minecraft:stone', 3, 64, 0)
  ok(boxAt(w, 0).pts.sheaf == 1, 'a crop, not a stone')
  w.act('placed', p, 'minecraft:stone', 3, 64, 0)
  w.act('placed', p, 'minecraft:stone', 30, 64, 0)
  ok(boxAt(w, 0).pts.arch == 1, 'a block built within eight')
  w.act('placed', p, 'dune:chz_trellis', 3, 65, 0)
  ok(boxAt(w, 0).pts.arch == 1, 'our own blocks do not count')
  p.persistentData.putInt('chz_done', 1)
  w.js('chzHeard')(w.server, p, null, 1)
  ok(boxAt(w, 0).pts.spiral == 12, 'an air played beside it')
  w.time += 24000
  w.run(100)
  ok(w.block('dune:caladan', 0, 64, 0) == 'dune:chz_box_young', 'young after a day')
  w.act('block', p, 'dune:chz_box_young', 0, 64, 0)
  ok(p.said.some(m => m.key == 'dune.chz.fog.young') && p.said.some(m => m.key == 'dune.chz.fog.lean'), 'a hint and the shape at the young stage')
  w.time += 24000
  w.run(100)
  ok(w.block('dune:caladan', 0, 64, 0) == 'dune:chz_box_spiral' && boxAt(w, 0).done, 'grown to the leading shape')
  for (let i = 0; i < 30; i++) kill(w, p, true)
  ok(boxAt(w, 0).pts.blade == 3, 'a grown one never changes again')
  ok(w.act('block', q, 'dune:chz_box_spiral', 0, 64, 0) && !q.inv['dune:chz_sculpt_spiral'], 'another player lifts nothing')
  ok(w.act('broken', q, 'dune:chz_box_spiral', 0, 64, 0) && boxAt(w, 0), 'nor breaks it')
  w.act('block', p, 'dune:chz_box_spiral', 0, 64, 0)
  ok(p.inv['dune:chz_sculpt_spiral'] == 1 && !boxAt(w, 0) && w.block('dune:caladan', 0, 64, 0) == 'minecraft:air', 'the keeper lifts the sculpture')
})
TESTS.push(() => {
  const { w, p, q } = vineWorld()
  for (let i = 0; i < 4; i++) w.act('placed', p, 'dune:chz_box', i * 20, 64, 0)
  ok(w.act('placed', p, 'dune:chz_box', 80, 64, 0) && Object.keys(boxes(w)).length == 4, 'four boxes each')
  ok(!w.act('placed', q, 'dune:chz_box', 100, 64, 0), 'the other has their own four')
  ok(!w.act('broken', p, 'dune:chz_box', 0, 64, 0) && w.popped.join() == 'dune:chz_box' && !boxAt(w, 0), 'the keeper takes the sapling back')
  for (let i = 0; i < 100; i++) w.act('placed', p, 'minecraft:stone', 20, 65, 0)
  ok(boxAt(w, 20).pts.arch == 48, 'capped')
  w.time += 24000
  w.run(100)
  w.time += 24000
  w.loaded = false
  w.run(100)
  ok(w.block('dune:caladan', 20, 64, 0) == 'dune:chz_box_young', 'unloaded: left alone')
  w.loaded = true
  w.blocks['dune:caladan|40|64|0'] = 'minecraft:stone'
  w.run(100)
  ok(!boxAt(w, 40) && w.block('dune:caladan', 40, 64, 0) == 'minecraft:stone', 'a box that is gone is forgotten, the block stays')
  w.popped = []
  w.act('broken', p, 'dune:chz_box_arch', 20, 64, 0)
  ok(w.popped.join() == 'dune:chz_sculpt_arch', 'broken when grown: the sculpture')
  w.cmd(p, 'dune_chz close', 2)
  ok(w.act('placed', p, 'dune:chz_box', 200, 64, 0), 'closed: no planting')
})
TESTS.push(() => {
  const { w, p } = vineWorld()
  p.near.chz_envoy = true
  w.cmd(p, 'dune_chz offer atreides')
  ok(!p.rep, 'nothing to offer')
  p.inv['dune:chz_sculpt_blade'] = 4
  w.click(p, 'chz_envoy')
  ok(['atreides', 'harkonnen', 'corrino'].every(f => (p.buttons || []).indexOf('/dune_chz offer ' + f) >= 0), 'three Houses offered')
  w.cmd(p, 'dune_chz offer atreides')
  ok(p.rep == 3 && p.inv['dune:chz_sculpt_blade'] == 3 && p.inv['dune:chz_envoy_helmet'] == 1, 'first gift: points and the clothes')
  w.cmd(p, 'dune_chz offer atreides')
  ok(p.rep == 3 && p.inv['dune:chz_sculpt_blade'] == 3, 'once per House')
  w.cmd(p, 'dune_chz offer corrino')
  ok(p.rep == 6 && p.inv['dune:chz_envoy_helmet'] == 1, 'the clothes only once')
})
TESTS.push(() => {
  const names = ['box', 'box_young'].concat(['spiral', 'blade', 'sheaf', 'arch'].reduce((a, k) => a.concat(['box_' + k, 'sculpt_' + k]), []))
  names.forEach(n => ok(fs.existsSync(path.join(ROOT, 'assets', 'dune', 'models', 'block', 'chz_' + n + '.json')) && LANG['block.dune.chz_' + n], 'fogwood ' + n + ' has a model and a name'))
})

TESTS.forEach(t => t())
console.log(fails ? fails + ' FAILED of ' + count : 'test_chz ok: ' + count + ' checks')
process.exit(fails ? 1 : 0)
