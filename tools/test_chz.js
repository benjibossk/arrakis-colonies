// Chusuk and Ecaz: the rules and the scripts, against a small false server.  node tools/test_chz.js
const fs = require('fs'), vm = require('vm'), path = require('path')
const ROOT = path.join(__dirname, '..', 'server', 'kubejs')
const DIR = path.join(ROOT, 'server_scripts')
const read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const LANG = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'dune', 'lang', 'en_us.json'), 'utf8'))
let fails = 0, count = 0
function ok(cond, what) { count++; if (!cond) { fails++; console.log('FAIL ' + what) } }

// ---------- the false server: it does only what the command or the call really says ----------
function world() {
  const w = { time: 1000, players: [], later: [], blocks: {}, npcs: {}, events: {}, commands: {}, recipes: [], keys: [], log: [] }
  const data = () => {
    const m = {}
    return {
      getInt: k => m[k] | 0, putInt: (k, v) => { m[k] = v | 0 }, getString: k => m[k] === undefined ? '' : String(m[k]),
      putString: (k, v) => { m[k] = String(v) }, getBoolean: k => m[k] === true, putBoolean: (k, v) => { m[k] = v === true }, raw: m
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
      getBlock: (x, y, z) => ({ id: w.blocks[[dim, x, y, z].join('|')] || 'minecraft:air', x, y, z, popItem: () => {} }),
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
    BlockEvents: { placed: on('placed'), broken: on('broken'), rightClicked: on('block') },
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
  vm.createContext(ctx)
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
  w.click = (p, npc) => (w.events.interact || []).forEach(fn => fn({ player: p, server, hand: 'MAIN_HAND', target: { type: 'easy_npc:humanoid', tags: { contains: t => t == 'dune_npc_' + npc } }, cancel: () => {} }))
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


TESTS.forEach(t => t())
console.log(fails ? fails + ' FAILED of ' + count : 'test_chz ok: ' + count + ' checks')
process.exit(fails ? 1 : 0)
