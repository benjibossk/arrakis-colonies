// The new memories of D5 and D7, the memory of Salusa and the evening by the time one has (dune_story_x5d.js, dune_d5x.js):
// node tools/test_dfive.js
// The missions are played on the false world of test_story.js: its harness is read and run here for these missions only
// (the whole of it takes several gigabytes; this takes a small part of one).
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const scripts = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const src = name => fs.readFileSync(path.join(scripts, name), 'utf8').replace(/\r/g, '')
const IDS = ['d5x_flight', 'd5x_chains', 'd5x_crossing', 'd5x_thirst', 'd5x_sietch', 'd5x_salusa', 'd5x_pens']

// ---------- 1. every way played to the end, lost, cut and started again ----------
{
  const story = fs.readFileSync(path.join(__dirname, 'test_story.js'), 'utf8').replace(/\r/g, '')
  const at = text => { const n = story.indexOf(text); assert(n > 0, 'test_story.js has changed: ' + text); return n }
  let code = story.slice(0, at('// a place may ask for a biome')) +
    story.slice(at('// losing: a held place left empty'), at("ways.forEach(([id, way]) => { if (X.OPS[id].ways[way].some(s => s.kind == 'clear'))"))
  const swap = (from, to) => { assert(code.indexOf(from) >= 0, 'test_story.js has changed: ' + from); code = code.replace(from, to) }
  // what the data names exists: troops, blocks, items, planets, two courses (the same checks as the whole test)
  code += '\n' + story.slice(at('// ---------- what the data names exists'), at('// two ways that are played differently'))
    .replace('Object.keys(X.OPS_PLACES).forEach', `Object.keys(X.OPS_PLACES).filter(k => /^d5x_/.test(k)).forEach`)
    .replace('X.OPS[id].ways[way].forEach(step => {', 'X.OPS[id].ways[way].concat(((X.OPS[id].turns || {})[way] || []).map(t => t.step)).forEach(step => {')
    .replace('X.CHAPTERS.forEach', `X.CHAPTERS.filter(c => /^d5x/.test(c.id)).forEach`) + '}))\n'
  swap('Object.keys(X.OPS).forEach(id => Object.keys', `;${JSON.stringify(IDS)}.forEach(id => Object.keys`)
  swap("'dune_ops_acts7.js']", "'dune_ops_acts7.js', 'dune_d5x.js']")
  // a mission won through the engine leaves its way behind (the hook of dune_ops.js)
  swap("name + ' not won')", "name + ' not won')\n  assert.strictEqual((JSON.parse(g.w.saved.dune_d5x || '{}').ways || {})[id], way, name + ': way not remembered')")
  new Function('require', '__dirname', code)(require, __dirname)
}

// ---------- the scripts alone ----------
const stories = fs.readdirSync(scripts).filter(f => /^dune_story_.*\.js$/.test(f)).sort()
const voyages = src('dune_voyages.js'), from = voyages.indexOf('const DV_PLANETS = {')
const told = [], saved = {}
const TR = (k, ...a) => { const o = { k: k, a: a, color: () => o }; return o }
const box = { Math, Object, JSON, TR: TR, dvButton: (k, _c, cmd) => ({ k: k, cmd: cmd }), dvTellraw: (s, p, row) => row.forEach(x => { if (x.cmd) p.told.push(x) }),
  dvTravelOpen: () => box.travel, dvShut: (s, k) => k == box.shut, travel: true, shut: '', ServerEvents: { commandRegistry() {} } }
vm.createContext(box)
vm.runInContext(voyages.slice(from, voyages.indexOf('\n}', from) + 2) + '\n' + ['dune_eras_engine.js', 'dune_ops_engine.js'].concat(stories, ['dune_d5x.js']).map(src).join('\n') +
  '\nconst opsLoad = s => JSON.parse(s.persistentData.getString("ops") || \'{"done":{}}\'), opsHistory = s => s.history, opsLive = d => !!d.run;' +
  'const eraShows = (s, id) => eraGate(s.era, id, opsLoad(s).done) && !d5xShut(s, id);' +
  'this.X = { OPS, OPS_PLACES, CHAPTERS, DV_PLANETS, opsSteps, opsEstimate, erasNew, eraGate, d5xShut, d5xRead, d5xWrite, d5xStart, d5xClose, d5xPlan, d5xSum, d5xMinutes, d5xEveningStart, d5xEveningStop, d5xEveningCard, d5xCard }', box)
const X = box.X
const player = drunk => ({ told: [], tell(t) { this.told.push(t) }, persistentData: { getBoolean: () => drunk } })
function server(drunk, era) {
  const data = {}, p = player(drunk)
  const s = { p: p, told: [], history: [], era: Object.assign(X.erasNew(), { era: era || 1 }),
    persistentData: { getString: k => data[k] || '', putString: (k, v) => { data[k] = v } },
    players: [p], tell(t) { s.told.push(t) },
    done: ids => s.persistentData.putString('ops', JSON.stringify({ done: ids })) }
  return s
}
const open = (s, what) => { const x = X.d5xRead(s); x[what || 'open'] = true; X.d5xWrite(s, x) }
const said = (list, key) => list.filter(t => t.k == key)
const win = (s, id, way, sec, first) => X.d5xClose(s, { id: id, way: way, log: [{ sec: sec || 60 }] }, true, first !== false)

// ---------- 2. shut until opened, the Water of Life, one memory after the other ----------
{
  const s = server(false)
  IDS.forEach(id => assert(X.d5xShut(s, id), id + ' is open on a new server'))
  open(s)
  IDS.slice(0, 5).forEach(id => assert(X.d5xShut(s, id), id + ' without the Water of Life'))
  assert(!X.d5xShut(s, 'd5x_salusa') && !X.d5xShut(s, 'd5x_pens') && !X.d5xShut(s, 'c1_water'))
  s.p.persistentData.getBoolean = () => true
  IDS.forEach(id => assert(!X.d5xShut(s, id), id))
  const done = {}
  IDS.slice(0, 5).forEach((id, n) => {
    assert.deepStrictEqual(IDS.slice(0, 5).filter(k => X.eraGate(s.era, k, done) && !done[k]), [id], 'one at a time, in order')
    done[id] = true
  })
  assert(!X.eraGate(s.era, 'd5x_salusa', done) && !X.eraGate(s.era, 'd5x_pens', done), 'later eras')
  assert(X.eraGate(Object.assign(X.erasNew(), { era: 2 }), 'd5x_salusa', {}))
  assert(X.eraGate(Object.assign(X.erasNew(), { era: 3 }), 'd5x_pens', {}))
}

// ---------- 3. what comes back later ----------
const course = (id, way, flags) => X.opsSteps({ id: id, way: way, flags: flags }).map(x => JSON.stringify(x))
const changed = (id, way, flag) => {
  const a = course(id, way, []), b = course(id, way, [flag])
  const plain = X.opsSteps({ id: id, way: way, flags: [] }), after = X.opsSteps({ id: id, way: way, flags: [flag] })
  // the steps that are not the same any more, by name
  return plain.map(x => x.id).concat(after.map(x => x.id)).filter((v, i, all) => all.indexOf(v) == i && a[plain.findIndex(x => x.id == v)] !== b[after.findIndex(x => x.id == v)])
}
let turned = 0
IDS.forEach(id => Object.keys(X.OPS[id].ways).forEach(way => {
  const steps = X.OPS[id].ways[way], turns = (X.OPS[id].turns || {})[way] || []
  turns.forEach(t => { assert(changed(id, way, t.when).length >= 1, `${id}/${way}: ${t.when} changes nothing`); turned++ })
  steps.forEach((step, n) => {
    if (step.kind != 'spy') return
    const what = ['guards', 'road', 'stores'].map(c => {
      const list = changed(id, way, 'spy.' + c)
      assert.strictEqual(list.length, 1, `${id}/${way}: spy.${c} changes ${list.join()}`)
      assert(steps.findIndex(x => x.id == list[0]) > n, `${id}/${way}: spy.${c} changes a step before the watch`)
      return list[0]
    })
    assert.strictEqual(new Set(what).size, 3, `${id}/${way}: ${what.join()}`)
  })
}))
assert(turned >= 16, turned + ' turns')
// a way remembered at the first win only, and handed to the next memories after a restart
{
  const s = server(true)
  open(s)
  win(s, 'd5x_flight', 'stand')
  win(s, 'd5x_flight', 'night', 60, false)
  const run = { id: 'd5x_chains', way: 'rise', flags: [] }
  X.d5xStart(s, run)
  assert.deepStrictEqual(run.flags, ['d5x.flight.stand'])
  assert.strictEqual(said(s.told, 'd5x.flag.flight_stand').length, 1)
  assert.notDeepStrictEqual(course('d5x_chains', 'rise', run.flags), course('d5x_chains', 'rise', []))
  // a lost mission is not remembered
  X.d5xClose(s, { id: 'd5x_chains', way: 'rise', log: [] }, false, false)
  assert.strictEqual(X.d5xRead(s).ways.d5x_chains, undefined)
  // other missions are left alone
  const other = { id: 'c1_water', way: 'x', flags: ['a'] }
  X.d5xStart(s, other)
  assert.deepStrictEqual(other.flags, ['a'])
  // Shuloch found before this switch existed: the history says how
  s.history = [{ id: 'n3_shuloch', way: 'lights', won: true }]
  const pens = { id: 'd5x_pens', way: 'farm' }
  X.d5xStart(s, pens)
  assert(pens.flags.indexOf('d5x.n3.lights') >= 0, pens.flags.join())
  Object.keys(X.OPS.n3_shuloch.ways).forEach(way => assert(['word', 'lights'].indexOf(way) >= 0, 'a way of Shuloch with no turn: ' + way))
}

// ---------- 4. the evening by the time one has ----------
{
  const s = server(true, 1)
  X.d5xEveningStart(s, s.p, 60)
  assert.strictEqual(X.d5xRead(s).evening, null, 'shut on a new server')
  assert.strictEqual(said(s.p.told, 'd5x.eve.closed').length, 1)
  open(s, 'evenings')
  X.d5xEveningStart(s, s.p, 30)
  const ev = X.d5xRead(s).evening
  assert(ev && ev.list.length && X.d5xSum(ev.list) <= 30, JSON.stringify(ev))
  ev.list.forEach(e => assert(e.min > 0 && IDS.indexOf(e.id) < 0, 'a shut mission in the list: ' + e.id))
  for (const t of [30, 60, 90]) assert(X.d5xSum(X.d5xPlan(s, s.p, t)) <= t)
  assert(X.d5xPlan(s, s.p, 90).length >= X.d5xPlan(s, s.p, 30).length)
  assert.strictEqual(X.d5xPlan(s, s.p, 1).length, 0)
  // no travel yet: only what is played on Arrakis
  box.travel = false
  X.d5xPlan(s, s.p, 90).forEach(e => Object.keys(X.OPS[e.id].ways).length && assert(X.d5xMinutes(s, s.p, e.id) == e.min))
  assert.strictEqual(X.d5xMinutes(s, s.p, 'd5x_flight'), 0)
  box.travel = true
  box.shut = 'caladan'
  assert.strictEqual(X.d5xMinutes(s, s.p, 'd5x_flight'), 0)
  box.shut = ''
  // the card after a restart (the list is read from the world) and for a second player who comes in
  const late = player(false)
  X.d5xEveningCard(s, late)
  assert.strictEqual(said(late.told, 'd5x.eve.plan').length, 1)
  assert.strictEqual(said(late.told, 'd5x.eve.note').length, 1, 'no word that these are estimates')
  assert(late.told.some(b => b.cmd && b.cmd.indexOf('/dune_mission start ' + ev.list[0].id + ' ') == 0), 'no button for the next mission')
  // a mission outside the list changes nothing
  win(s, 'd5x_salusa', 'towers', 6000)
  assert.strictEqual(X.d5xRead(s).evening.sec, 0)
  // lost: stays in the list, its time counts
  X.d5xClose(s, { id: ev.list[0].id, way: 'x', log: [{ sec: 30 }] }, false, false)
  assert.strictEqual(X.d5xRead(s).evening.list[0].done, false)
  assert.strictEqual(X.d5xRead(s).evening.sec, 30)
  // all won: it ends by itself, once
  ev.list.forEach(e => win(s, e.id, 'x', 30))
  assert.strictEqual(X.d5xRead(s).evening, null)
  assert.strictEqual(said(s.told, 'd5x.eve.done').length, 1)
  const sum = said(s.told, 'd5x.eve.sum')[0].a
  assert.strictEqual(sum[0], sum[1])
  assert.strictEqual(sum[2], String(X.d5xSum(ev.list)))
  assert.strictEqual(sum[3], String(Math.round((ev.list.length + 1) * 30 / 60)))
  // the time given is used up
  s.told.length = 0
  X.d5xEveningStart(s, s.p, 90)
  const long = X.d5xRead(s).evening
  assert(long.list.length >= 2, 'the test wants two missions')
  win(s, long.list[0].id, 'x', 90 * 60)
  assert.strictEqual(X.d5xRead(s).evening, null)
  assert.strictEqual(said(s.told, 'd5x.eve.over').length, 1)
  // stopped by hand
  X.d5xEveningStart(s, s.p, 60)
  X.d5xEveningStop(s, X.d5xRead(s), 'stopped')
  assert.strictEqual(X.d5xRead(s).evening, null)
  // everything already won: the list is made of replays
  const all = {}
  Object.keys(X.OPS).forEach(id => { all[id] = true })
  s.done(all)
  assert(X.d5xPlan(s, s.p, 60).length, 'nothing left to replay')
}

// ---------- 5. the texts, in the eleven languages ----------
const langDir = path.join(scripts, '..', 'assets', 'dune', 'lang')
const langs = fs.readdirSync(langDir).filter(f => f.endsWith('.json'))
assert.strictEqual(langs.length, 11)
const all = langs.map(f => [f, JSON.parse(fs.readFileSync(path.join(langDir, f), 'utf8'))])
const en = all.find(x => x[0] == 'en_us.json')[1]
const mine = Object.keys(en).filter(k => k.indexOf('d5x') >= 0)
const holes = text => (String(text).match(/%(\d\$)?s/g) || []).sort().join()
all.forEach(([f, l]) => mine.forEach(k => {
  assert(l[k], f + ': ' + k)
  assert.strictEqual(holes(l[k]), holes(en[k]), f + ': ' + k)
}))
IDS.forEach(id => Object.keys(X.OPS[id].ways).forEach(way => {
  const need = ['name', 'about', 'won', 'way.' + way]
  const all = X.OPS[id].ways[way].slice()
  ;((X.OPS[id].turns || {})[way] || []).forEach(t => { if (t.step && t.step.id) all.push(t.step) })
  all.forEach(s => need.push('step.' + s.id))
  need.forEach(k => assert(en[`dune.op.${id}.${k}`], `dune.op.${id}.${k}`))
}))
X.CHAPTERS.filter(c => /^d5x/.test(c.id)).forEach(c => Object.keys(c.voices).forEach(op => Object.keys(c.voices[op]).forEach(step => {
  assert(en[`dune.era.line.${op}.${step}`], op + '.' + step)
  assert(en[`dune.era.who.${c.voices[op][step]}`], c.voices[op][step])
  assert(Object.keys(X.OPS[op].ways).some(w => X.OPS[op].ways[w].some(s => s.id == step)), 'a voice for no step: ' + op + '.' + step)
})))

// the page of the guide says the numbers of the game, and the button of the evening follows its own switch
{
  const read = f => fs.readFileSync(path.join(scripts, f), 'utf8')
  const long = read('dune_d5x.js').match(/const D5X_LONG = \[(.*?)\]/)[1].split(',').length
  const times = read('dune_d5x.js').match(/const D5X_TIMES = \[(.*?)\]/)[1].split(',').map(Number)
  const want = [long].concat(times).join()
  langs.forEach(f => {
    const book = path.join(scripts, '..', 'assets', 'dune', 'patchouli_books', 'guide', f.replace('.json', ''), 'entries', 'quetes.json')
    const page = JSON.parse(fs.readFileSync(book, 'utf8')).pages.find(q => q.anchor == 'memories')
    assert(page, f + ': no page of the memories')
    assert.strictEqual(page.text.match(/\$\(l\)\d+\$\(\)/g).map(m => m.replace(/\D/g, '')).join(), want, f + ': other numbers than the game')
  })
  assert(/\['dune_dfive',[^\n]*d5xRead\(s\)\.open\]/.test(read('dune_counsel.js')) && /\['dune_evening',[^\n]*d5xRead\(s\)\.evenings\]/.test(read('dune_counsel.js')), 'a button for what is closed')
}

// ---------- 6. no way walks the road of another ----------
const roads = {}
Object.keys(X.OPS).forEach(id => Object.keys(X.OPS[id].ways).forEach(way => {
  const k = X.OPS[id].ways[way].map(s => s.kind).join(' ')
  ;(roads[k] = roads[k] || []).push(id + '/' + way)
}))
Object.values(roads).forEach(list => assert(list.length < 2 || !list.some(n => IDS.indexOf(n.split('/')[0]) >= 0), 'the same course: ' + list.join(' = ')))
// every place is on a planet of the pack, and none of them needs a war won
Object.keys(X.OPS_PLACES).filter(n => n.indexOf('d5x_') == 0).forEach(n => assert(X.DV_PLANETS[X.OPS_PLACES[n].planet] && X.OPS_PLACES[n].planet != 'enfeil', n))
console.log('dfive: ok')
