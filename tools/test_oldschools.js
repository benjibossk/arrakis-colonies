// The Forbidden Forest and the school of Ginaz (tools/place_oldschools.py, tools/gen_oldschools.py, dune_oldschools.js):
// their markers, texts and people, and the missions played there, or at a drawn point when they are closed, absent or too far.
// It sees nothing of Minecraft: the look and the generation are only known in game.
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib'), assert = require('assert')
const kjs = path.join(__dirname, '../server/kubejs'), read = f => fs.readFileSync(path.join(kjs, f), 'utf8').replace(/\r/g, '')
const script = f => read('server_scripts/' + f), OSC = script('dune_oldschools.js'), OPS = script('dune_ops.js'), STP = script('dune_storyplaces.js')
const cut = (src, name) => { const a = src.indexOf('function ' + name + '('); assert(a >= 0, name); return src.slice(a, src.indexOf('\n}\n', a) + 3) }
const swap = (src, defect) => { if (!defect) return src; assert(src.includes(defect[0]), 'defect not found: ' + defect[0]); return src.replace(defect[0], () => defect[1]) }

// ---------- the templates ----------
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
  const root = value(10), blocks = new Map(root.blocks.map(c => [c.pos.join(), root.palette[c.state].Name.replace('minecraft:', '')]))
  return { size: root.size, blocks, marks: root.entities.map(e => ({ at: e.blockPos, tags: e.nbt.Tags || [] })) }
}
const T = { osc_wood: template('osc_wood'), osc_ginaz: template('osc_ginaz') }
const block = (t, x, y, z) => T[t].blocks.get([x, y, z].join()) || 'air'
const soft = id => /^(air|short_grass|fern|large_fern|tall_grass|dead_bush)$/.test(id)
// what the height map without leaves gives: over the highest block that stops somebody
const high = (t, x, z) => { for (let y = T[t].size[1] - 1; y >= 0; y--) { const id = block(t, x, y, z); if (!soft(id) && !/leaves|carpet|torch|button/.test(id)) return y + 1 } return 0 }
const standing = (t, x, y, z) => soft(block(t, x, y, z)) && soft(block(t, x, y + 1, z)) && !soft(block(t, x, y - 1, z)) && !/water|leaves/.test(block(t, x, y - 1, z))

// every marker is woken by the script, and every one the script waits for is in a template
const tags = Array.from(new Set(Object.keys(T).flatMap(n => T[n].marks.flatMap(m => m.tags)))).sort()
assert.deepStrictEqual(tags, ['osc', 'osc_friend', 'osc_heart', 'osc_heart_ginaz', 'osc_heart_wood', 'osc_master', 'osc_pupil', 'osc_wolf'])
Object.keys(T).forEach(n => T[n].marks.forEach(m => {
  assert(m.tags.includes('osc'), n + ': a marker without the common tag')
  assert(standing(n, m.at[0], m.at[1], m.at[2]), n + ': somebody would wake inside a block at ' + m.at)
}))

// ---------- the missions, on a world made of nothing ----------
const STORY = ['dune_story_c6.js', 'dune_story_d1b.js'].map(f => { const src = script(f), a = src.indexOf('Object.assign(OPS_PLACES'); return src.slice(a, src.indexOf('\n})\n', a) + 4) })
function boot(world, defect) {
  const on = {}, box = { console, Math, on, OPS_PLACES: {}, OPS_ARRAKIS: 'arrakis', OPS_GIEDI: 'giedi',
    DV_PLANETS: Object.fromEntries(['arrakis', 'giedi', 'caladan', 'kaitain', 'wallach'].map(d => [d, { dim: d, x: 0, z: 0 }])),
    ServerEvents: { tick: f => { on.tick = f }, commandRegistry: f => { on.commands = f } }, dvKeyOfDim: d => String(d),
    TR: k => ({ key: k, color() { return this } }), opsSteps: run => run.steps, eraLoad: () => ({ era: world.era || 0 }),
    opsFind: (s, name, x, z, dim) => { const f = (world.found || {})[name]; return f ? { dim: dim, x: f[0], z: f[1] } : null },
    stpStart: (s, name, at) => (world.old ? null : { box: [at.x, 60, at.z, at.x + 63, 90, at.z + 63], rot: world.rot || 0 }),
    resultat: (s, cmd) => ((world.near || []).some(t => cmd.includes('tag=' + t + ',')) ? 1 : 0), opsLoad: () => ({ run: world.run || null }) }
  vm.createContext(box)
  vm.runInContext(STORY.concat([cut(OPS, 'opsAround'), cut(OPS, 'opsPlaces'), cut(STP, 'stpAt'), cut(STP, 'stpMove'), script('dune_residents.js'), swap(OSC, defect)]).join('\n') +
    '\n;out = { opsPlaces, oscPlace, oscWake, OSC_AT, OSC_WHO }', box)
  return Object.assign(box.out, { on })
}
const level = { getUncachedNoiseBiome: () => ({ getRegisteredName: () => 'dune:erg' }) }
const server = open => ({ level, commands: [], kept: { osc_open: open }, getLevel: () => level, runCommandSilent(c) { this.commands.push(c) },
  persistentData: { getInt(k) { return this.kept[k] || 0 }, putInt(k, v) { this.kept[k] = v }, kept: { osc_open: open } }, tickCount: 23 })
const me = { x: 0, y: 70, z: 0 }
const WOOD = { id: 'e4_journals', steps: [{ place: 'e4_wood' }, { place: 'e4_river', from: 'e4_wood' }] }
const GINAZ = { id: 'd1_ginaz', steps: [{ place: 'castle' }, { place: 'boats', from: 'castle' }] }
const KEEP = { id: 'd1_caladan', steps: [{ place: 'castle' }] }
const found = { osc_wood: [400, 300], osc_ginaz: [-300, 500], caladan_keep: [200, 0], bks_citadel: [500, 100] }
const places = (world, run, open = 1, defect) => boot(world, defect).opsPlaces(server(open), me, run)
const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

let p = places({ found }, WOOD)
assert(p.e4_wood.osc == 'osc_wood' && p.e4_wood.x == 430 && p.e4_wood.z == 330, 'the wood is not where the mission is played')
assert(p.e4_wood.spots.length >= 16 && p.e4_wood.spots.every(c => c[1] == 65), 'the barrels are not on the ground of the wood')
assert(away(p.e4_wood, p.e4_river) >= 120, 'the escort starts where it ends')
p = places({ found, rot: 2 }, WOOD)
assert(p.e4_wood.x == 463 - 30 && p.e4_wood.spots[0][0] == 463 - 6, 'the wood turned round is read as if it were not')
p = places({ found }, GINAZ)
assert(p.castle.osc == 'osc_ginaz' && p.castle.x == -272 && p.castle.z == 535 && p.castle.dim == 'caladan', 'the memory is not played in the school')
assert(away(p.castle, p.boats) > 243 && away(p.castle, p.boats) < 322, 'the boats are not measured from the school') // 245 to 320, and the rounding to whole blocks
assert(places({ found }, KEEP).castle.x == 200, 'another mission has lost the castle')

// closed, absent, unread or too far: the points of before
const far = Object.assign({}, found, { osc_wood: [1300, 0], osc_ginaz: [0, 1300] })
const none = { caladan_keep: [200, 0] }
const older = (world, open, defect) => {
  const w = places(world, WOOD, open, defect), g = places(world, GINAZ, open, defect)
  assert(w.e4_wood && !w.e4_wood.osc && !w.e4_wood.spots && away(w.e4_wood, me) >= 259 && away(w.e4_wood, me) <= 361, 'the wood is not drawn as before')
  assert(w.e4_river, 'no river')
  assert(g.castle && !g.castle.osc && g.castle.x == 200 && g.boats, 'the memory has left the castle')
}
older({ found }, 0); older({ found: none }, 1); older({ found, old: true }, 1); older({ found: far }, 1)
assert.throws(() => older({ found }, 0, ['|| !oscOpen(s)', '']), /drawn as before/)
assert.throws(() => older({ found: far }, 1, ['> w.max', '> 1e9']), /drawn as before/)
assert.throws(() => older({ found: none }, 1, ['if (!at) return false', '']), /Cannot read prop/)
assert.throws(() => older({ found, old: true }, 1, ['if (!start) return false', '']), /Cannot read prop/)
assert.throws(() => assert(places({ found }, KEEP, 1, ['(w.run && run.id != w.run) || ', '']).castle.x == 200, 'castle'), /castle/)

// ---------- the ground of the missions ----------
const at = boot({}).OSC_AT, CACHES = at.e4_wood.caches, bad = c => !standing('osc_wood', c[0], c[1], c[2]) || high('osc_wood', c[0], c[2]) != c[1]
assert.deepStrictEqual(Array.from(CACHES.filter(bad)), [], 'a barrel in a trunk, in the river or in the air')
assert(bad([30, 5, 40]) && bad([31, 5, 8]), 'the river and the wall pass for ground')
assert.strictEqual(new Set(CACHES.map(c => c.join())).size, CACHES.length)
// people come at the lowest of eight places around the spot (opsSpot): never at the top of a trunk
function crowd(name, w, sharp) {
  let r = 7
  const box = { Math: Object.assign(Object.create(Math), { random: () => (r = (r * 16807) % 2147483647) / 2147483647, floor: Math.floor }), opsLoaded: () => true,
    opsHigh: (s, a, x, z) => high(name, x, z), String }
  vm.createContext(box)
  vm.runInContext(swap(cut(OPS, 'opsSpot'), sharp && ['i < 8', 'i < 1']), box)
  const s = { getLevel: () => ({ getBlock: (x, y, z) => ({ id: 'minecraft:' + block(name, x, y, z) }) }) }
  for (let i = 0; i < 4000; i++) { const c = box.opsSpot(s, { dim: 'd', x: w.spot[0], z: w.spot[1] }, 6); assert(c[1] >= 4 && c[1] <= 7, name + ': somebody comes at the top of a trunk, height ' + c[1]) }
}
crowd('osc_wood', at.e4_wood); crowd('osc_ginaz', at.castle)
assert.throws(() => crowd('osc_wood', at.e4_wood, true), /top of a trunk/)
// all the missions of the wood and the memory call their people that way
const hunts = ['dune_story_c6.js', 'dune_story_q2.js', 'dune_story_d1b.js'].map(script).join('\n')
Array.from(['e4_journals', 'e4_guard', 'q4_wood', 'd1_ginaz']).forEach(id => assert(new RegExp('\\n  ' + id + ': \\{\\n[^\\n]*hunt: true').test(hunts), id + ': its people come anywhere'))

// ---------- what happens near a player ----------
function visit(world, open = 1, defect) {
  const out = boot(world, defect), s = server(open), said = []
  s.players = [{ username: 'P', x: world.x || 0, y: 70, z: 0, level: { dimension: 'arrakis' }, persistentData: {}, tell: t => said.push(t.key) }]
  out.on.tick({ server: s }); s.tickCount += 40; out.on.tick({ server: s })
  return { said, n: what => s.commands.filter(c => c.includes(what)).length }
}
const near = ['osc', 'osc_heart_wood', 'osc_heart_ginaz']
let v = visit({ near, era: 1 })
assert.deepStrictEqual(v.said, ['osc.seen.wood', 'osc.seen.ginaz'], 'the places are not told once each')
assert(v.n('d_wolf') == 0 && v.n('who.friend') == 0, 'the wolves are there before their era')
assert(v.n('who.master') && v.n('who.pupil'), 'the school is empty')
v = visit({ near, era: 4 })
assert(v.n('d_wolf') && v.n('who.friend'), 'nobody in the wood in its era')
assert(visit({ near, era: 1 }, 1, ['>= OSC_ERA', '>= 0']).n('d_wolf'), 'the defect put back is not seen (era)')
v = visit({ near, era: 4 }, 0)
assert(!v.said.length && !v.n(''), 'closed, the places still act')
assert(visit({ near, era: 4 }, 0, ['|| !oscOpen(s)) return\n  s.players', ') return\n  s.players']).said.length, 'the defect put back is not seen (closed)')
// a mission there: its people step aside, and come back after it
const run = { state: 'run', id: 'd1_ginaz', places: { castle: { osc: 'osc_ginaz', dim: 'arrakis', x: 0, z: 0 } } }
v = visit({ near, era: 4, run })
assert(!v.n('summon dune_creatures'), 'people are woken in the middle of the mission')
assert(v.n('tag=osc_who_master') && v.n('{Tags:["osc","osc_master"]}'), 'the people do not step aside')
assert(visit({ near, era: 4, run, x: 500 }).n('summon dune_creatures'), 'a mission far away empties the places')
assert(visit({ near, era: 4, run: Object.assign({}, run, { places: { castle: { dim: 'arrakis', x: 0, z: 0 } } }) }).n('summon dune_creatures'), 'a mission at the old castle empties the school')

// ---------- the command ----------
{
  const out = boot({}), s = server(0), tree = {}
  const node = name => ({ name, kids: [], requires(f) { this.rule = f; return this }, then(k) { this.kids.push(k); return this }, executes(f) { this.run = f; return this } })
  out.on.commands({ commands: { literal: node }, register: n => { tree[n.name] = n } })
  const cmd = tree.dune_osc, source = { server: s, said: [], sendSystemMessage(t) { this.said.push(t.key) } }
  assert(cmd.rule({ hasPermission: n => n <= 2 }) && !cmd.rule({ hasPermission: n => n <= 1 }), 'anybody opens the places')
  cmd.kids[0].run({ source }); assert.strictEqual(s.persistentData.getInt('osc_open'), 1)
  cmd.kids[1].run({ source }); assert.strictEqual(s.persistentData.getInt('osc_open'), 0)
  assert.deepStrictEqual(source.said, ['osc.open', 'osc.closed'])
}

// ---------- the texts ----------
const keys = ['open', 'closed', 'seen.wood', 'seen.ginaz'].concat(Object.keys(boot({}).OSC_WHO).map(w => 'who.' + w)), langs = fs.readdirSync(path.join(kjs, 'assets/dune/lang'))
assert.strictEqual(langs.length, 11)
langs.forEach(f => { const l = JSON.parse(read('assets/dune/lang/' + f)); keys.forEach(k => assert(l['dune.osc.' + k], f + ': ' + k)) })
assert(OPS.includes('oscPlace(s, places, name, from, run, port.dim)'), 'dune_ops.js does not ask for the places')

console.log('test_oldschools: OK')
