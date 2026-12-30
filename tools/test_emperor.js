// The Emperor's camp on Arrakis (tools/place_emperor.py, dune_emperor.js) and the mission of the audience
// (dune_story_z_emperor.js): the column between the hall and the ship, the court and its markers, the switch, the refusal,
// the coat given once, the two ways of the mission and the texts.
// It sees nothing of Minecraft: the look, the generation, the right-clicks and the fights are only known in game.
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib'), assert = require('assert')
const kjs = path.join(__dirname, '../server/kubejs'), read = f => fs.readFileSync(path.join(kjs, f), 'utf8').replace(/\r/g, '')
const json = f => JSON.parse(read(f))
const script = f => read('server_scripts/' + f), EMP = script('dune_emperor.js'), STORY = script('dune_story_z_emperor.js')
const OPS = script('dune_ops.js'), ERAS = script('dune_eras.js')
const cut = (src, name) => { const a = src.indexOf('function ' + name + '('); assert(a >= 0, name); return src.slice(a, src.indexOf('\n}\n', a) + 3) }
const swap = (src, defect) => { if (!defect) return src; assert(src.includes(defect[0]), 'defect not found: ' + defect[0]); return src.replace(defect[0], () => defect[1]) }
const caught = (what, fn) => { let failed = false; try { fn() } catch (e) { if (!(e instanceof assert.AssertionError)) throw e; failed = true } assert(failed, 'the test does not see: ' + what) }
// ---------- the template ----------
function template(name) {
  const b = zlib.gunzipSync(fs.readFileSync(path.join(kjs, 'data/dune/structure', name + '.nbt')))
  let at = 0
  const i16 = () => (at += 2, b.readInt16BE(at - 2)), i32 = () => (at += 4, b.readInt32BE(at - 4))
  const str = () => { const n = i16(); at += n; return b.toString('utf8', at - n, at) }
  const value = t => {
    if (t == 1) return b[at++]
    if (t == 2) return i16()
    if (t == 3) return i32()
    if (t == 5) return (at += 4, 0)
    if (t == 4 || t == 6) return (at += 8, 0)
    if (t == 8) return str()
    if (t == 9) { const of = b[at++], n = i32(); return Array.from({ length: n }, () => value(of)) }
    if (t == 10) { const o = {}; for (;;) { const k = b[at++]; if (!k) return o; const key = str(); o[key] = value(k) } }
    const n = i32(); at += n * (t == 7 ? 1 : t == 11 ? 4 : 8); return 0
  }
  at++; str()
  const root = value(10), names = root.palette.map(p => p.Name.replace('minecraft:', ''))
  const blocks = new Map(root.blocks.map(k => [k.pos.join(), names[k.state]]))
  const marks = root.entities.map(e => ({ at: e.blockPos, tags: e.nbt.Tags }))
  return { size: root.size, blocks, marks }
}
const T = template('imperial_hutment')
const OPEN = /^(air|end_rod|chain|light)$|carpet$|sign$|torch$|button$|_door$/
const who = ['shaddam', 'irulan', 'reverend_mother', 'fenring', 'sardaukar_bashar', 'sardaukar_guard']
const num = name => { const m = EMP.match(new RegExp('const ' + name + ' *= *\\[?(-?\\d+)(?:, *(-?\\d+))?')); assert(m, name); return [+m[1], +m[2]] }
const RISE = num('EMP_RISE')[0], SPOT = num('EMP_SPOT')

// ---------- the template: the court, the way to the throne, the column ----------
function camp(blocks, rise) {
  const block = (x, y, z) => blocks.get([x, y, z].join()) || 'air'
  const free = (x, y, z) => OPEN.test(block(x, y, z))
  const standing = (x, y, z) => free(x, y, z) && free(x, y + 1, z) && !free(x, y - 1, z)
  const start = T.marks.filter(m => m.tags.includes('emp_camp'))[0].at
  assert(standing(...start), 'nobody can stand at the way in')
  const walked = new Set([start.join()]), queue = [start]
  for (let i = 0; i < queue.length; i++) {
    const [x, y, z] = queue[i]
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const dy of [0, 1, -1]) {
      const q = [x + dx, y + dy, z + dz]
      if (walked.has(q.join()) || q[0] < 0 || q[0] >= T.size[0] || q[2] < 0 || q[2] >= T.size[2] || !standing(...q)) continue
      if ((dy == 1 && !free(x, y + 2, z)) || (dy == -1 && !free(q[0], q[1] + 2, q[2]))) continue
      walked.add(q.join()); queue.push(q)
    }
  }
  assert([...walked].some(k => { const [x, , z] = k.split(',').map(Number); return x == SPOT[0] && z == SPOT[1] }), 'the foot of the throne is not reached')
  const pads = [...blocks].filter(([, n]) => n == 'lodestone').map(([p]) => p.split(',').map(Number)).sort((a, b) => a[1] - b[1])
  assert.strictEqual(pads.length, 2, 'two pads')
  const [low, high] = pads
  assert(low[0] == high[0] && low[2] == high[2] && high[1] - low[1] == rise, 'the pads are not ' + rise + ' apart on one axis')
  // the axis of the template: a turned piece keeps the two pads one above the other
  pads.forEach(p => { assert(free(p[0], p[1] + 1, p[2]) && free(p[0], p[1] + 2, p[2]), 'no room on the pad ' + p) })
  assert([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, k]) => [0, 1].some(h => walked.has([low[0] + i, low[1] + h, low[2] + k].join()))), 'the pad of the hall is not reached')
  assert(standing(high[0] + 1, high[1] + 1, high[2]) || standing(high[0] - 1, high[1] + 1, high[2]) || standing(high[0] + 1, high[1], high[2]), 'no deck beside the upper pad')
  return walked
}
const walked = camp(T.blocks, RISE)
assert.deepStrictEqual([...new Set(T.marks.flatMap(m => m.tags))].sort(), ['emp', 'emp_camp'].concat(who.map(w => 'emp_' + w)).sort())
assert(T.marks.every(m => !m.tags.includes('dune_spawn')), 'dune_camps.js would sweep the markers away')
who.forEach(w => T.marks.filter(m => m.tags.includes('emp_' + w)).forEach(m => {
  const [x, y, z] = m.at
  assert(OPEN.test(T.blocks.get(m.at.join()) || 'air') && OPEN.test(T.blocks.get([x, y + 1, z].join()) || 'air'), w + ' stands in a block: ' + m.at)
  assert(!OPEN.test(T.blocks.get([x, y - 1, z].join()) || 'air'), w + ' stands on nothing: ' + m.at)
}))
assert.strictEqual(T.marks.filter(m => m.tags.includes('emp_sardaukar_guard')).length, 8)
const broken = change => { const b = new Map(T.blocks); change(b); return () => camp(b, RISE) }
caught('EMP_RISE one off', () => camp(T.blocks, RISE - 1))
caught('the upper pad gone', broken(b => [...b].forEach(([p, n]) => { if (n == 'lodestone' && +p.split(',')[1] > 20) b.set(p, 'stone') })))
caught('a wall before the throne', broken(b => { for (let x = 0; x < T.size[0]; x++) for (let y = 1; y < 12; y++) b.set([x, y, SPOT[1] + 3].join(), 'stone') }))

// ---------- the column, the switch, the court, the reward ----------
function boot(defect) {
  const on = {}, box = { console, Math, String,
    BlockEvents: { rightClicked: (id, f) => { on.use = f }, broken: (id, f) => { on.broken = f } },
    LevelEvents: { beforeExplosion: f => { on.boom = f } }, ItemEvents: { entityInteracted: f => { on.talk = f } },
    ServerEvents: { tick: f => { on.tick = f }, commandRegistry: f => { on.commands = f } },
    Item: { of: id => id }, TR: k => ({ key: k, color: () => ({ key: k }) }),
    dvKeyOfDim: d => d == 'minecraft:overworld' ? 'arrakis' : 'other', resultat: () => 1,
    getRep: p => p.rep || 0, addRep: (p, n) => { p.rep = (p.rep || 0) + n },
    opsTeam: run => run.team, opsLoad: () => ({ done: box.done }), done: {}, sietchSays: (p, w, t) => p.said.push(w + ':' + t.key) }
  vm.createContext(box)
  vm.runInContext(swap(EMP, defect) + ';this.api={empPlace,empWake,empShut,empClose,empReward,empTalk,empLanding}', box)
  const data = {}, cmds = [], players = []
  const s = { tickCount: 37, players, runCommandSilent: c => cmds.push(c), persistentData: {
    getInt: k => data[k] || 0, putInt: (k, v) => { data[k] = v }, getString: k => data[k] || '', putString: (k, v) => { data[k] = v } } }
  box.playerNamed = (server, name) => players.filter(p => p.username == name)[0] || null
  const player = name => { const p = { username: name, persistentData: {}, told: [], said: [], given: [], level: { dimension: 'minecraft:overworld' }, server: s }
    p.tell = m => p.told.push(m.key); p.give = i => p.given.push(i); players.push(p); return p }
  return { box, on, s, cmds, data, player, api: box.api }
}

function column(defect) {
  const { api } = boot(defect), blocks = { '0,70,0': 'minecraft:lodestone', ['0,' + (70 + RISE) + ',0']: 'minecraft:lodestone' }
  const level = { getBlock: (x, y, z) => ({ id: blocks[[x, y, z].join()] || 'minecraft:air' }) }
  assert.strictEqual(api.empLanding(level, 0, 70, 0), 70 + RISE, 'up')
  assert.strictEqual(api.empLanding(level, 0, 70 + RISE, 0), 70, 'down')
  blocks['0,' + (72 + RISE) + ',0'] = 'minecraft:stone'
  assert.strictEqual(api.empLanding(level, 0, 70, 0), null, 'into a block')
  assert.strictEqual(api.empLanding(level, 0, 200, 0), null, 'no other pad')
}
column()
caught('a blocked landing taken', () => column(['return free ? to : null', 'return to']))

function court(defect) {
  const { box, on, s, cmds, data, player, api } = boot(defect)
  const a = player('alia'), b = player('bijaz')
  const made = {}, lit = name => { const n = { name, kids: [], requires: f => { n.gate = f; return n }, then: k => { n.kids.push(k); return n }, executes: f => { n.run = f; return n } }; return n }
  on.commands({ commands: { literal: lit }, register: n => { made.root = n } })
  assert(made.root.name == 'dune_emperor' && !made.root.gate({ hasPermission: () => false }), 'not an op command')
  const type = word => made.root.kids.filter(k => k.name == word)[0].run({ source: { server: s, sendSystemMessage: () => {} } })
  // never opened: nothing is woken, nothing is said, the mission is not offered
  on.tick({ server: s })
  assert.strictEqual(cmds.length + a.told.length, 0, 'closed, and someone woke')
  assert(api.empShut(s, 'emp_audience') && !api.empShut(s, 'sbo_rail'), 'the switch')
  assert.strictEqual(api.empPlace(s, {}, 'emp_camp', { x: 0, z: 0 }, {}, 'd'), false, 'closed, and the camp is used')
  type('on')
  assert(!api.empShut(s, 'emp_audience'))
  b.rep = -20
  on.tick({ server: s })
  assert.deepStrictEqual([a.told[0], b.told[0]], ['emp.seen', 'emp.refused'], 'the place is told')
  who.forEach(w => assert(cmds.some(c => c.includes(`preset/humanoid/${w}.npc.snbt`)), 'not woken: ' + w))
  cmds.filter(c => c.includes('run kill @s')).forEach(c => assert(c.includes('if entity @e[tag=emp_who_'), 'a marker gone with nobody there'))
  api.empTalk(a, 'shaddam'); api.empTalk(b, 'shaddam'); api.empTalk(b, 'sardaukar_guard')
  box.done.emp_audience = 1; api.empTalk(a, 'shaddam')
  assert.deepStrictEqual(a.said, ['shaddam:emp.say.shaddam', 'shaddam:emp.say.shaddam.won'])
  assert.deepStrictEqual(b.said, ['shaddam:emp.refused.court', 'sardaukar_guard:emp.refused.guard'], 'an enemy is heard')
  // lost: standing lost; won: the coat once, held back from an enemy until peace
  a.rep = 0; b.rep = 0
  const run = { id: 'emp_audience', team: ['alia', 'bijaz'] }
  api.empClose(s, run, false, false)
  assert.deepStrictEqual([a.rep, b.rep], [-10, -10], 'nothing lost')
  a.rep = 0; b.rep = -30
  api.empClose(s, run, true, true)
  assert.strictEqual(a.given.length, 4, 'no coat')
  assert.strictEqual(b.given.length, 0, 'an enemy is dressed')
  b.rep = 0
  on.tick({ server: s })
  assert.strictEqual(b.given.length, 4, 'the coat is lost for who was away or held as an enemy')
  api.empClose(s, run, true, true); api.empClose(s, run, true, false); on.tick({ server: s })
  assert.deepStrictEqual([a.given.length, b.given.length], [4, 4], 'a second coat')
  cmds.length = 0; type('off'); on.tick({ server: s })
  assert(cmds.length && cmds.every(c => c.includes('summon minecraft:marker') || c.endsWith('run kill @s')), 'closed, and not put away')
}
court()
caught('the switch ignored by the tick', () => court(["if (!s.persistentData.getInt('emp_used') ||", 'if (']))
caught('a second coat', () => court(['if (p.persistentData.empCoat) return', '']))
caught('an enemy rewarded', () => court(['|| empEnemy(p)) return\n  s.persistentData', ') return\n  s.persistentData']))
caught('nothing lost', () => court(["addRep(p, -10, 'mission', 'corrino')", '0']))

const hooks = (ops, eras) => {
  const hook = ops.indexOf("typeof empPlace == 'function' && empPlace(s, places, name, from, run, port.dim)) return")
  assert(hook > 0 && hook < ops.indexOf('if (def.find) places[name] = opsFind'), 'dune_ops.js does not ask for the camp')
  assert(ops.includes("typeof empClose == 'function') empClose(s, run, won, first)"), 'dune_ops.js does not tell the end')
  assert(/const eraShows = .*empShut\(s, id\)/.test(eras), 'dune_eras.js does not ask the switch')
}
hooks(OPS, ERAS)
caught('the mission shown while closed', () => hooks(OPS, swap(ERAS, ["&& !(typeof empShut == 'function' && empShut(s, id))", ''])))

// ---------- the mission, the texts, the court's files ----------
function mission(defect) {
  const box = { OPS: {}, OPS_PLACES: {}, CHAPTERS: [], M3_THIEVES: ['brigand'], OPS_WATER: 'water',
    opsStep: (id, kind, place, roles, minutes, more) => Object.assign({ id, kind, place, roles, minutes }, more) }
  vm.createContext(box)
  vm.runInContext(swap(STORY, defect), box)
  const op = box.OPS.emp_audience, weight = s => (s.count || 0) + (s.loads || 0) * 9 + (s.guards || 0) * 3 + s.minutes
  assert.deepStrictEqual(Object.keys(box.OPS), ['emp_audience'])
  assert(op.ways.tribute.map(s => s.kind).join() != op.ways.plea.map(s => s.kind).join(), 'the two ways are alike')
  Object.entries(op.ways).forEach(([w, steps]) => {
    assert(steps[steps.length - 1].place == 'emp_camp', w + ': no audience')
    assert(steps.some(s => ['escort', 'clear', 'carry'].includes(s.kind)), w + ': nothing to lose')
    steps.forEach(s => assert(box.OPS_PLACES[s.place], 'unknown place ' + s.place))
    const turns = op.turns[w]
    assert.strictEqual(turns.length, 3)
    turns.forEach(t => {
      const i = steps.findIndex(s => s.id == t.at)
      assert(i > steps.findIndex(s => s.kind == t.when.split('.')[0]) && i >= 0, 'turn before its cause: ' + t.when)
      assert(t.step.id == steps[i].id && t.step.kind == steps[i].kind && weight(t.step) < weight(steps[i]), 'not lighter: ' + t.when)
    })
    assert.strictEqual(new Set(turns.map(t => t.at)).size, 3, 'two turns on one step')
  })
  assert(box.CHAPTERS[0].free && box.CHAPTERS[0].era == 1)
  assert(!('lose' in op) || op.lose.aim.harkonnen > 0)
  return box
}
const box2 = mission()
caught('a turn that lightens nothing', () => mission(["{ troops: M3_THIEVES, guards: 3 }) },", "{ troops: M3_THIEVES, guards: 9 }) },"]))

const op = box2.OPS.emp_audience
const keys = ['seen', 'open', 'closed', 'coat', 'refused', 'refused.guard', 'refused.court', 'say.shaddam.won'].concat(who.map(w => 'say.' + w)).map(k => 'dune.emp.' + k)
  .concat(['herald', 'irulan', 'bashar'].map(w => 'dune.era.who.emp_' + w), ['a', 'b'].map(w => 'dune.m7.side.emp_audience.' + w), ['name', 'about', 'won'].map(w => 'dune.op.emp_audience.' + w))
Object.entries(op.ways).forEach(([w, steps]) => { keys.push(`dune.op.emp_audience.way.${w}`); steps.forEach(s => keys.push(`dune.op.emp_audience.step.${s.id}`)) })
Object.entries(box2.CHAPTERS[0].voices.emp_audience).forEach(([s, v]) => { keys.push(`dune.era.line.emp_audience.${s}`); assert(keys.includes('dune.era.who.' + v), v) })
const gear = ['helmet', 'chestplate', 'leggings', 'boots'].map(k => 'item.dune.emperor_' + k)
const names = ['shaddam', 'irulan', 'sardaukar_guard', 'reverend_mother', 'fenring', 'sardaukar_bashar'].map(w => 'entity.dune.npc_' + w)
const langs = fs.readdirSync(path.join(kjs, 'assets/dune/lang'))
assert.strictEqual(langs.length, 11)
langs.forEach(f => {
  const l = json('assets/dune/lang/' + f), l2 = json('assets/dune_peuples/lang/' + f)
  keys.forEach(k => assert(l[k], f + ': ' + k))
  names.concat(gear).forEach(k => assert(l2[k], f + ': ' + k))
})
who.forEach(w => {
  const preset = read(`data/dune_peuples/easy_npc/preset/humanoid/${w}.npc.snbt`)
  assert(preset.includes('dune_npc_' + w), 'the tag the script waits for: ' + w)
  assert(/insertion\W+dune:/.test(preset), 'no relief outfit: ' + w)
})
console.log(`ok: camp ${T.size.join('x')}, ${walked.size} cells walked, ${T.marks.length} markers, ${keys.length + names.length + gear.length} texts in 11 languages`)
