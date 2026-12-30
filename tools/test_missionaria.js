// The Missionaria Protectiva (dune_missionaria_engine.js, dune_missionaria.js): the rules, then the whole of it on the
// false server of tools/fake_game.js: two sisters, a death, a disconnection, a restart, the call, the guides, the storm,
// the betrayal, and the size of the save.
const assert = require('assert')
const { makeWorld, Entity, boot, player, seconds, kill, tagged, restart, read, GROUND, DIM } = require('./fake_game')
const ENGINE = ['MPR', 'mprSeed', 'mprBelief', 'mprFit', 'mprClue', 'mprFull', 'mprNeed', 'mprLevel', 'mprHear', 'mprStep', 'mprChoose', 'mprSign', 'mprTell', 'mprMayCall', 'mprCall', 'mprCup', 'mprBetray', 'mprStale']
const E = new Function(read('dune_missionaria_engine.js') + ';return { ' + ENGINE.join(', ') + ' }')()
const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_sixfronts_engine.js', 'dune_sixfronts.js', 'dune_convoy.js',
  'dune_lands.js', 'dune_lands_engine.js', 'dune_lands_fight.js', 'dune_lands_habbanya.js', 'dune_lands_retake.js', 'dune_lands_calm.js', 'dune_lands_seek.js', 'dune_outpost.js', 'dune_missionaria.js', 'dune_missionaria_engine.js']
const NAMES = ['mprLoad', 'mprSave', 'mprMen', 'mprStormSafe', 'mprPlaceAt', 'fieldScan']
let done = 0
const test = (name, fn) => { try { fn(); done++ } catch (err) { console.error('FAIL ' + name); throw err } }
const DAY = 24000
const keyFor = (tale, fit, kind) => { for (let i = 0; ; i++) { const k = (kind || 'sietch') + ':' + i + ',7'; if (E.mprFit(k, tale) == fit) return k } }

// ---------- the rules ----------
test('each place hopes for one tale and fears another; three people tell both', () => {
  const seen = {}
  for (let i = 0; i < 400; i++) {
    const k = 'fremen_village:' + (i * 37 - 5000) + ',' + (i * 11 - 900), fits = E.MPR.tales.map(t => E.mprFit(k, t)).sort()
    assert.deepStrictEqual(fits, [-1, 0, 1])
    const clues = [0, 1, 2].map(n => E.mprClue(k, n)), hope = E.MPR.tales.find(t => E.mprFit(k, t) == 1), fear = E.MPR.tales.find(t => E.mprFit(k, t) == -1)
    assert(clues.includes('mpr.hope.' + hope) && clues.includes('mpr.fear.' + fear), clues.join())
    seen[hope] = (seen[hope] || 0) + 1
  }
  assert(E.MPR.tales.every(t => seen[t] > 80), JSON.stringify(seen))
})
test('strength: the place, what it hopes for, and patience', () => {
  const full = (big, fit) => E.mprFull(keyFor('water', fit), big, 'water')
  assert.deepStrictEqual([full(true, 1), full(true, 0), full(true, -1), full(false, 1), full(false, 0), full(false, -1)], [3, 2, 1, 2, 1, 0])
  const k = keyFor('water', 1), need = E.mprNeed(k, 'water', false)
  assert(E.mprNeed(k, 'water', true) < need && need < E.mprNeed(keyFor('water', -1), 'water', false))
  const r = { k, big: true, tale: 'water', s: 'g', t: 0, need }
  assert.deepStrictEqual([0, E.MPR.green, need - 1, need].map(t => E.mprLevel(r, t)), [-1, 0, 0, 3])
  ;['reps', 'water', 'men', 'minutes', 'storm'].forEach(n => assert(E.MPR[n].length == 4 && E.MPR[n].every((v, i, a) => !i || v >= a[i - 1]), n))
})
test('the fullest save there can be is read again', () => {
  const st = { open: true, places: [] }
  for (let i = 0; i < 1000; i++) {
    const id = '00000000-0000-4000-8000-' + String(i).padStart(12, '0'), place = { k: 'sietch_jacurutu:-187' + (1000 + i) + ',-1875000', big: true, r: 150, x: -29999999, z: -29999999 }
    for (let n = 0; n < 3; n++) E.mprHear(st, place, id, [id], 'abcdef' + (10 + n), 99999999999)
    const r = st.places[i]
    if (r) { r.tale = 'water'; r.at = [-29999999, -64, -29999999] }
  }
  assert.strictEqual(st.places.length, E.MPR.most)
  const n = Buffer.byteLength(JSON.stringify(st))
  assert(n < 65535, n + ' bytes')
  // and once growing, which takes other fields
  st.places.forEach(r => { r.s = 'g'; delete r.heard; r.pub = 1; r.need = 120000; r.told = 1 })
  assert(Buffer.byteLength(JSON.stringify(st)) < 65535)
})

// ---------- the game ----------
const SITES = [{ id: 'sietch', x: 1000, z: 1000, half: 40 }, { id: 'fremen_village', x: 3000, z: 1000, half: 30 }, { id: 'sietch_tabr', x: 5000, z: 1000, half: 40 }, { id: 'sietch', x: 7000, z: 1000, half: 40 }, { id: 'sietch', x: 9000, z: 1000, half: 40 }]
const uid = n => 'a0000000-0000-4000-8000-' + String(n).padStart(12, '0')
function sister(t, name, x, z, house) {
  const p = player(t.w, name, x, z, house || 'bene_gesserit')
  p.uuid = uid(++t.count)
  p.server = t.api.s
  p.said = []
  p.tell = m => { p.told.push(m.key); p.said.push(m) }
  p.data = p.data || {}
  p.persistentData = { getInt: k => p.data[k] || 0, putInt: (k, v) => { p.data[k] = v }, getString: k => p.data[k] || '', putString: (k, v) => { p.data[k] = v } }
  p.level = { dimension: { toString: () => p.dim || DIM },
    structureManager: () => ({ 'getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)': (pos, tag) => {
      const q = SITES.find(o => 'dune:' + o.id == tag.id && Math.abs(o.x - pos.x) <= o.half && Math.abs(o.z - pos.z) <= o.half)
      // the game gives back a start which is not valid, never null
      return { isValid: () => !!q, getChunkPos: () => ({ x: q.x >> 4, z: q.z >> 4 }), getBoundingBox: () => ({ minX: () => q.x - q.half, maxX: () => q.x + q.half, minZ: () => q.z - q.half, maxZ: () => q.z + q.half }) }
    } }),
    getEntitiesWithin: b => t.w.entities.filter(en => Math.abs(en.x - b.x) <= b.r && Math.abs(en.z - b.z) <= b.r) }
  Object.defineProperty(p, 'boundingBox', { get: () => ({ inflate: r => ({ x: p.x, z: p.z, r }) }) })
  return p
}
const extraOf = t => ({
  console: { warn: m => t.w.bad.push(String(m)), error: m => t.w.bad.push(String(m)), info() {}, log() {} },
  ArkPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, ArkRegistries: { STRUCTURE: 's' }, ArkRL: { parse: x => x }, ArkTagKey: { create: (r, id) => ({ id }) },
  OPS_ARRAKIS: DIM, opsWhere: (p, at, key) => t.api.ctx.TR(key, String(Math.round(Math.hypot(at.x - p.x, at.z - p.z))), 'n'), opsCmd: (s, dim, c) => { t.sparks.push(c); if (/NaN|undefined/.test(c)) t.w.bad.push(c) },
  planTeam: p => (t.teams.find(l => l.includes(p.username)) || [p.username]).map(n => (t.all[n] || {}).uuid).filter(Boolean),
  hydrate: (p, n) => { p.drunk = (p.drunk || 0) + n }
})
function start(open) {
  const w = makeWorld(3), t = { w, count: 0, teams: [], all: {}, sparks: [] }
  t.api = boot(w, FILES, NAMES, extraOf(t))
  t.join = (name, x, z, house) => (t.all[name] = sister(t, name, x, z, house))
  t.root = () => {
    const node = name => ({ name, kids: [], then(k) { this.kids.push(k); return this }, executes(fn) { this.run = fn; return this }, requires(r) { this.need = r; return this } })
    let root = null
    t.api.on['ServerEvents.commandRegistry'].forEach(h => { try { h[0]({ commands: { literal: node }, register: n => { if (n.name == 'dune_legend') root = n } }) } catch (e) { if (!root) return } })
    return root
  }
  // the answer: the texts told to this player
  t.say = (p, text) => {
    let at = t.root()
    for (const word of text ? text.split(' ') : []) { at = at.kids.find(k => k.name == word); assert(at, text); if (at.need && !at.need({ hasPermission: () => !!p.op })) return 'forbidden' }
    p.told = []; p.said = []
    at.run({ source: { player: p } })
    seconds(w, t.api, 1)
    return p.told
  }
  t.folk = (x, z, n, more) => Array.from({ length: n }, (_, i) => {
    const en = new Entity(w, 'minecraft:villager', x + i, GROUND, z, more)
    en.uuid = 'b0000000-0000-4000-8000-' + String(++t.count).padStart(12, '0')
    en.isBaby = () => false
    en.level = { dimension: DIM }
    w.entities.push(en)
    return en
  })
  t.wait = ticks => { w.tick += Math.floor(ticks / 40) * 40 }   // the sun moves, nothing else
  t.st = () => t.api.g.mprLoad(t.api.s)
  t.at = (p, x, z) => { p.x = x; p.z = z; p.y = GROUND }
  t.off = p => { w.players = w.players.filter(q => q !== p) }
  t.on = p => { w.players.push(p); p.server = t.api.s }
  t.restart = () => { t.api = restart(w, FILES, NAMES, extraOf(t)); w.players.forEach(p => { p.server = t.api.s }) }
  t.murder = (p, en) => {
    en.server = t.api.s
    t.api.fire('EntityEvents.death', { entity: en, server: t.api.s, source: { player: p } }, en.type)
    w.entities = w.entities.filter(o => o !== en)
  }
  t.op = t.join('op', 0, 0); t.op.op = true
  if (open !== false) t.say(t.op, 'on')
  return t
}
const has = (told, key) => assert(told.includes(key), key + ' not in ' + told)
// a whole sowing at the place of index i, by p
function sow(t, p, i, tale, how) {
  const at = SITES[i]
  if (!t.w.entities.some(e => e.type == 'minecraft:villager' && Math.abs(e.x - at.x) < 10)) {
    const men = t.folk(at.x, at.z, 3)
    if (at.id != 'fremen_village') men[0].tags.set.add('dune_npc_fremen_naib')
  }
  t.at(p, at.x, at.z)
  for (let n = 0; n < 3; n++) has(t.say(p, 'listen'), 'mpr.says')
  t.say(p, 'choose ' + tale)
  t.at(p, at.x + 20, at.z)
  p.items['dunemm:spice'] = (p.items['dunemm:spice'] || 0) + 2
  has(t.say(p, 'sign'), 'mpr.signed')
  t.at(p, at.x, at.z)
  has(t.say(p, 'tell ' + (how || 'whisper')), how == 'aloud' ? 'mpr.told_aloud' : 'mpr.told_whisper')
}
const place = (t, i) => t.st().places.find(r => r.x == SITES[i].x)
const clean = t => assert.deepStrictEqual(t.w.bad, [])

test('closed until an operator opens it, and for the Bene Gesserit only', () => {
  const t = start(false), p = t.join('ann', 1000, 1000)
  t.folk(1000, 1000, 3)
  ;['', 'listen', 'choose water', 'sign', 'tell aloud', 'call', 'cup'].forEach(c => assert.deepStrictEqual(t.say(p, c), ['mpr.no.closed']))
  assert.strictEqual(t.say(p, 'on'), 'forbidden')
  assert.strictEqual(t.say(p, 'ripen'), 'forbidden')
  assert.strictEqual(t.st().places.length, 0)
  t.say(t.op, 'on')
  const q = t.join('duke', 1000, 1000, 'atreides')
  assert.deepStrictEqual(t.say(q, 'listen'), ['mpr.no.house'])
  has(t.say(p, ''), 'mpr.intro')
  clean(t)
})
test('a sowing step by step, with what is refused at each', () => {
  const t = start(), p = t.join('ann', 1000, 1000), men = t.folk(1000, 1000, 3)
  has(t.say(p, 'choose water'), 'mpr.no.none')
  has(t.say(p, 'listen'), 'mpr.says')
  has(t.say(p, 'choose water'), 'mpr.step.hear')
  assert.strictEqual(place(t, 0).tale, '')
  has(t.say(p, 'listen'), 'mpr.says'); has(t.say(p, 'listen'), 'mpr.says')
  assert.strictEqual(new Set(place(t, 0).heard).size, 3)
  assert(place(t, 0).heard.every(h => h.length == 8))   // what the size of the fullest save counts on
  has(t.say(p, 'sign'), 'mpr.step.choose')
  has(t.say(p, 'choose water'), 'mpr.step.sign')
  p.items['dunemm:spice'] = 5
  has(t.say(p, 'sign'), 'mpr.no.seen')
  t.at(p, 1020, 1000); p.items['dunemm:spice'] = 1
  has(t.say(p, 'sign'), 'mpr.no.spice')
  t.at(p, 1200, 1000); p.items['dunemm:spice'] = 5
  has(t.say(p, 'sign'), 'mpr.no.away')
  t.at(p, 1020, 1000)
  has(t.say(p, 'sign'), 'mpr.signed')
  assert.strictEqual(p.items['dunemm:spice'], 3)
  has(t.say(p, 'sign'), 'mpr.step.tell')
  assert.deepStrictEqual(t.say(p, 'call'), ['f30.sign_untold'])   // the sign is there, the tale is not told
  assert.strictEqual(p.items['dunemm:spice'], 3)
  t.at(p, 1000, 1000)
  has(t.say(p, 'tell aloud'), 'mpr.no.naib')
  men[0].tags.set.add('dune_npc_fremen_naib')
  has(t.say(p, 'tell aloud'), 'mpr.told_aloud')
  assert.strictEqual(place(t, 0).s, 'g')
  has(t.say(p, 'listen'), 'mpr.no.sown')
  t.at(p, 1500, 1500); t.folk(1500, 1500, 1)
  has(t.say(p, 'listen'), 'mpr.no.place')
  clean(t)
})
test('one person heard once; a sowing given up; one forgotten', () => {
  const t = start(), p = t.join('ann', 1000, 1000)
  t.folk(1000, 1000, 1)
  t.say(p, 'listen')
  has(t.say(p, 'listen'), 'mpr.no.heard')
  has(t.say(p, 'drop'), 'mpr.drop_sure')
  assert.strictEqual(t.st().places.length, 1)
  has(t.say(p, 'drop sure'), 'mpr.dropped')
  assert.strictEqual(t.st().places.length, 0)
  t.say(p, 'listen')
  t.wait(E.MPR.stale); p.told = []
  seconds(t.w, t.api, 4)
  has(p.told, 'mpr.stale')
  assert.strictEqual(t.st().places.length, 0)
  clean(t)
})
test('two sisters: one place one legend; a team sows and calls together', () => {
  const t = start(), p = t.join('ann', 1000, 1000), q = t.join('bea', 1000, 1000)
  t.folk(1000, 1000, 3)
  t.say(p, 'listen')
  has(t.say(q, 'listen'), 'mpr.no.other')
  t.teams = [['ann', 'bea']]
  has(t.say(q, 'listen'), 'mpr.says'); has(t.say(p, 'listen'), 'mpr.says')
  assert.strictEqual(t.st().places.length, 1)
  t.say(q, 'choose storm'); t.at(q, 1020, 1000); q.items['dunemm:spice'] = 2; t.say(q, 'sign'); t.at(q, 1000, 1000); t.say(q, 'tell whisper')
  t.say(t.op, 'ripen')
  t.at(p, 1020, 1000); t.at(q, 1022, 1000)
  has(t.say(p, 'call'), 'mpr.call.storm')
  assert(p.data.mpr_storm > 0 && q.data.mpr_storm == p.data.mpr_storm)
  has(t.say(q, 'call'), 'mpr.no.sign')
  clean(t)
})
test('a call pays once, whoever is first; aloud, any sister may be', () => {
  const t = start(), p = t.join('ann', 0, 0), q = t.join('bea', 0, 0)
  sow(t, p, 1, 'water', 'aloud')
  t.at(p, 3020, 1000); t.at(q, 3020, 1000)
  has(t.say(p, 'call'), 'mpr.no.green')
  t.wait(E.MPR.green)
  has(t.say(q, 'call'), 'f30.sign_unripe')           // not ripe: it is still the sower's, and it says so
  t.wait(DAY * 5); t.sparks = []
  seconds(t.w, t.api, 4)
  assert(t.sparks.some(c => / bea$/.test(c)) && t.sparks.some(c => / ann$/.test(c)))
  has(t.say(q, ''), 'mpr.rumour')
  // both in the same tick
  const root = t.root().kids.find(k => k.name == 'call')
  p.told = []; q.told = []
  root.run({ source: { player: q } }); root.run({ source: { player: p } })
  seconds(t.w, t.api, 1)
  has(q.told, 'mpr.got.water'); has(p.told, 'mpr.no.sign')
  const level = E.mprFull(place(t, 1).k, false, 'water')
  assert.strictEqual(q.items['legendarysurvivaloverhaul:purified_water_bottle'], E.MPR.water[level])
  assert.strictEqual(q.rep, E.MPR.reps[level])
  assert(!p.items['legendarysurvivaloverhaul:purified_water_bottle'] && !p.rep)
  assert.strictEqual(place(t, 1).o, q.uuid)
  clean(t)
})
test('a whispered legend shows itself to nobody else', () => {
  const t = start(), p = t.join('ann', 0, 0), q = t.join('bea', 0, 0)
  sow(t, p, 0, 'water')
  t.say(t.op, 'ripen')
  t.at(p, 1020, 1000); t.at(q, 1020, 1000); t.sparks = []
  seconds(t.w, t.api, 4)
  assert(t.sparks.some(c => / ann$/.test(c)) && !t.sparks.some(c => / bea$/.test(c)))
  assert(!t.say(q, '').includes('mpr.rumour'))
  has(t.say(q, 'call'), 'f30.sign_whisper')
  t.at(q, 1027, 1000)                               // no sign within reach: that is all that is said
  assert.deepStrictEqual(t.say(q, 'call'), ['mpr.no.sign'])
  clean(t)
})
test('death, disconnection and restart lose nothing', () => {
  const t = start(), p = t.join('ann', 0, 0)
  t.folk(1000, 1000, 3)
  t.at(p, 1000, 1000)
  t.say(p, 'listen'); t.say(p, 'listen')
  p.alive = false; t.say(p, 'listen'); p.alive = true
  assert.strictEqual(place(t, 0).heard.length, 2)
  t.off(p); t.restart(); t.on(p)
  t.say(p, 'listen'); t.say(p, 'choose guide'); t.at(p, 1020, 1000); p.items['dunemm:spice'] = 2
  t.say(p, 'sign'); t.off(p); t.restart(); seconds(t.w, t.api, 3); t.on(p)
  t.at(p, 1000, 1000)
  has(t.say(p, 'tell whisper'), 'mpr.told_whisper')
  t.off(p); t.wait(DAY * 6); t.restart(); t.on(p); p.told = []
  seconds(t.w, t.api, 5)
  assert.strictEqual(p.told.filter(k => k == 'mpr.ripe').length, 1)
  t.restart(); p.told = []; seconds(t.w, t.api, 5)
  assert(!p.told.includes('mpr.ripe'))
  t.at(p, 1020, 1000)
  has(t.say(p, 'call'), 'mpr.got.guide')
  clean(t)
})
test('the guides: they follow, wait, die, and go for good', () => {
  const t = start(), p = t.join('ann', 0, 0)
  sow(t, p, 0, 'guide')
  t.say(t.op, 'ripen'); t.at(p, 1020, 1000); t.say(p, 'call')
  const men = () => tagged(t.w, 'dune_field_ours'), m = () => t.api.g.mprMen(t.api.s).list[0], n = m().n
  seconds(t.w, t.api, 3)
  assert.strictEqual(men().length, n)
  assert(men().every(e => /dune_creatures:fremen/.test(e.type) && e.order == 'follow'))
  t.at(p, 1300, 1000); seconds(t.w, t.api, 3)
  assert(men().every(e => Math.hypot(e.x - p.x, e.z - p.z) < 32))
  // left behind in an unloaded chunk, others take their place; the first ones do not double them when they come back
  const lost = men()
  lost.forEach(e => t.w.entities.splice(t.w.entities.indexOf(e), 1))
  seconds(t.w, t.api, 2); assert.strictEqual(men().length, n)
  lost.forEach(e => t.w.entities.push(e))
  seconds(t.w, t.api, 2); assert.strictEqual(men().length, n, 'the guides are doubled')
  // away from Arrakis, dead or gone: the time stops and nobody stays in the world
  const left = m().left
  p.dim = 'dune:caladan'; seconds(t.w, t.api, 5)
  assert(!men().length && m().left >= left - 1)
  p.dim = ''; p.alive = false; seconds(t.w, t.api, 5); assert(!men().length); p.alive = true
  t.off(p); seconds(t.w, t.api, 5); assert(!men().length && m().left >= left - 2); t.on(p)
  t.restart(); seconds(t.w, t.api, 3)
  assert.strictEqual(men().length, n)
  kill(t.w, t.api, men()[0]); seconds(t.w, t.api, 3)
  if (n > 1) assert.strictEqual(men().length, n - 1)
  else has(p.told, 'mpr.guide.dead')
  seconds(t.w, t.api, 16 * 60)
  assert(!men().length && !t.api.g.mprMen(t.api.s).list.length)
  clean(t)
})
test('the storm: only time in it counts, and it ends', () => {
  const t = start(), p = t.join('ann', 0, 0)
  assert.strictEqual(t.api.g.mprStormSafe(t.api.s, p), false)
  sow(t, p, 0, 'storm'); t.say(t.op, 'ripen'); t.at(p, 1020, 1000); t.say(p, 'call')
  const had = p.data.mpr_storm
  assert.strictEqual(had, E.MPR.storm[E.mprFull(place(t, 0).k, true, 'storm')] * 20)
  seconds(t.w, t.api, 60)
  assert.strictEqual(p.data.mpr_storm, had)
  let n = 0
  while (t.api.g.mprStormSafe(t.api.s, p)) n++
  assert.strictEqual(n * 10, had)
  const storms = read('dune_storms.js')
  assert(/if \(!stormExposed\(p\)\) return[\s\S]{0,400}mprStormSafe\(server, p\)\) return[\s\S]*potionEffects/.test(storms))
  clean(t)
})
test('the cup, once a day for the team; the betrayal, once and for ever', () => {
  const t = start(), p = t.join('ann', 0, 0), q = t.join('bea', 0, 0)
  t.teams = [['ann', 'bea']]
  sow(t, p, 0, 'water'); t.say(t.op, 'ripen'); t.at(p, 1020, 1000); t.say(p, 'call')
  t.at(p, 1000, 1000); t.at(q, 1000, 1000)
  has(t.say(p, 'cup'), 'mpr.no.cup')
  t.wait(DAY)
  has(t.say(q, 'cup'), 'mpr.cup'); has(t.say(p, 'cup'), 'mpr.no.cup')
  const rep = p.rep, men = t.w.entities.filter(e => e.type == 'minecraft:villager')
  const far = t.folk(1500, 1500, 1)[0]
  t.murder(p, far); assert.strictEqual(p.rep, rep)
  t.murder(p, men[0]); assert.strictEqual(p.rep, rep + E.MPR.rep)
  t.murder(p, men[1]); assert.strictEqual(p.rep, rep + E.MPR.rep)
  assert.strictEqual(place(t, 0).s, 'b')
  t.wait(DAY); has(t.say(p, 'cup'), 'mpr.no.stranger')
  has(t.say(p, 'listen'), 'mpr.no.betrayed')
  // a stranger who kills there does not undo the work of a sister
  sow(t, p, 1, 'water')
  const x = t.join('duke', 3000, 1000, 'harkonnen')
  t.murder(x, t.w.entities.find(e => e.type == 'minecraft:villager' && e.x >= 3000 && e.x < 3010))
  assert.strictEqual(place(t, 1).s, 'g')
  clean(t)
})
test('three growing at most, and closing keeps all', () => {
  const t = start(), p = t.join('ann', 0, 0)
  ;[0, 1, 2].forEach(i => sow(t, p, i, 'water'))
  t.folk(7000, 1000, 1); t.at(p, 7000, 1000)
  has(t.say(p, 'listen'), 'mpr.no.many')
  t.say(t.op, 'off')
  assert.deepStrictEqual(t.say(p, 'call'), ['mpr.no.closed'])
  t.say(t.op, 'on')
  assert.strictEqual(t.st().places.length, 3)
  t.say(t.op, 'reset')
  assert.strictEqual(t.st().places.length, 0)
  clean(t)
})
test('every kind of place has its tag and its structure', () => {
  const fs = require('fs'), path = require('path'), data = path.join(__dirname, '../server/kubejs/data/dune')
  const kinds = /MPR_SPOTS = \[([^\]]*)\]/.exec(read('dune_missionaria.js'))[1].match(/[a-z_]+/g)
  assert.strictEqual(kinds.length, 4)
  kinds.forEach(k => {
    const all = JSON.parse(fs.readFileSync(path.join(data, 'tags/worldgen/structure', k + '.json'))).values
    // the first village stays for the worlds made before the colonies (tools/gen_colony_villages.py)
    assert.deepStrictEqual(all, ['dune:' + k].concat(k == 'fremen_village' ? [1, 2, 3].map(i => 'dune:colony_fremen_' + i) : []))
    all.forEach(id => assert(fs.existsSync(path.join(data, 'worldgen/structure', id.replace('dune:', '') + '.json')), id))
  })
})
console.log('missionaria: ' + done + ' tests')
