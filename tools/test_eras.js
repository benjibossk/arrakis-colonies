// Tests of the ages of the story (dune_eras_engine.js) and of the chapter data: node tools/test_eras.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')

const root = path.join(__dirname, '..', 'server', 'kubejs')
const src = name => fs.readFileSync(path.join(root, 'server_scripts', name), 'utf8')
const stories = fs.readdirSync(path.join(root, 'server_scripts')).filter(f => /^dune_story_.*\.js$/.test(f)).sort()
const ctx = vm.createContext({ Math, Object, JSON })
vm.runInContext(['dune_war_engine.js', 'dune_front_engine.js', 'dune_eras_engine.js', 'dune_ops_engine.js'].concat(stories).map(src).join('\n') +
  '\n;Object.assign(this, { ERAS, CHAPTERS, LEGACIES, OPS, opsRoute, OPS_PLACES, opsEstimate, ERA_VOTE_HOURS, erasNew, erasState, eraOf, eraGate, eraFacts, eraProgress, eraReady, eraBegin, eraOpen, eraVote, eraDue, eraLeft, eraClose, eraQuestions, eraLast, eraWar, eraMissed, eraHalfway, eraLegacies, opsEstimate, eraOwed, eraKeep, frontRecent })', ctx)
const { ERAS, CHAPTERS, LEGACIES, OPS, opsRoute, ERA_VOTE_HOURS, erasNew, erasState, eraGate, eraFacts, eraProgress, eraReady, eraBegin, eraOpen, eraVote, eraDue, eraLeft, eraClose, eraQuestions, eraLast, eraWar, eraMissed, eraHalfway, eraOwed, eraKeep, frontRecent } = ctx

let count = 0
const test = (name, fn) => { fn(); count++ }
const qs = st => st.vote.questions.map(q => q.id)
const all = { mission: 3, warden: 2, last_act: 1, enfeil_won: 1, crown_muaddib: 1, c5fall: 1, c6falls: 1, c7lost: 1, c8joined: 1 }
const T0 = 1e12, HOUR = 3600000
const answer = (st, who, go) => qs(st).forEach(q => eraVote(st, who, q, q == 'go' ? go : st.vote.questions.filter(x => x.id == q)[0].options[0]))
const same = (a, b) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b))

test('an old save without eras starts at the first one and keeps what was done', () => {
  const st = erasState('')
  assert.strictEqual(st.era, 1)
  assert.strictEqual(st.cycle, 1)
  assert.ok(eraReady(st, all))
  assert.strictEqual(erasState('{"era":2}').past.length, 0)
})

test('nothing moves while a milestone is missing, and a passive war is not one', () => {
  const st = erasNew()
  assert.ok(!eraOpen(st, {}, T0))
  assert.ok(!eraOpen(st, { mission: 3, warden: 1, crown_other: 5 }, T0))
  assert.ok(eraOpen(st, { mission: 3, last_act: 1 }, T0))
  assert.ok(!eraOpen(st, all, T0), 'one council at a time')
})

test('progress counts since the era began', () => {
  const st = erasNew()
  eraBegin(st, all)
  assert.ok(eraProgress(st, all).every(m => !m.done))
  assert.ok(eraReady(st, { mission: 6, warden: 3, last_act: 2, enfeil_won: 2 }))
})

test('a hinge settled by a deed is not asked', () => {
  const st = erasNew()
  eraOpen(st, all, T0)
  same(qs(st), ['spice', 'legacy', 'go'])
  const other = erasNew()
  eraOpen(other, { mission: 3, last_act: 1 }, T0)
  same(qs(other), ['throne', 'spice', 'legacy', 'go'])
})

test('alone on the server: settled as soon as everything is answered', () => {
  for (const go of ['yes', 'no']) {
    const st = erasNew()
    eraOpen(st, all, T0)
    eraVote(st, 'a', 'go', go)
    assert.ok(!eraDue(st, ['a'], T0 + 1), 'the other questions are still open')
    answer(st, 'a', go)
    assert.ok(eraDue(st, ['a'], T0 + 1))
    assert.strictEqual(eraClose(st, all), go == 'yes' ? 'next' : 'stay')
  }
})

test('one player online does not decide for the group, more than half does at once', () => {
  const st = erasNew(), active = ['a', 'b', 'c', 'd']
  eraOpen(st, all, T0)
  answer(st, 'a', 'yes')
  assert.ok(!eraDue(st, active, T0 + HOUR))
  answer(st, 'b', 'yes')
  assert.ok(!eraDue(st, active, T0 + 2 * HOUR), 'half is not more than half')
  answer(st, 'c', 'no')
  assert.ok(!eraDue(st, active, T0 + 3 * HOUR))
  answer(st, 'd', 'yes')
  assert.ok(eraDue(st, active, T0 + 4 * HOUR), 'the absent one voted at the next visit')
  assert.strictEqual(eraClose(st, all), 'next')
  assert.ok(!eraVote(st, 'a', 'go', 'yes'), 'closed')
})

test('a wrong answer is refused', () => {
  const st = erasNew()
  eraOpen(st, all, T0)
  assert.ok(!eraVote(st, 'a', 'go', 'maybe'))
  assert.ok(!eraVote(st, 'a', 'nothing', 'yes'))
})

test('an era waits 24 real hours, then the votes cast decide, those of the absent too', () => {
  const st = erasNew(), active = ['a', 'b', 'c', 'd', 'e']
  eraOpen(st, all, T0)
  answer(st, 'a', 'yes')
  answer(st, 'b', 'yes')
  answer(st, 'c', 'no')
  assert.ok(!eraDue(st, active, T0 + 24 * HOUR - 1))
  assert.ok(eraDue(st, active, T0 + 24 * HOUR))
  assert.strictEqual(eraClose(st, all), 'next')
})

test('a new cycle waits 72 real hours', () => {
  const st = erasNew(), active = ['a', 'b', 'c']
  st.era = ERAS.length
  eraOpen(st, all, T0)
  assert.strictEqual(eraLeft(st.vote, T0), 72 * HOUR)
  answer(st, 'a', 'cycle')
  assert.ok(!eraDue(st, active, T0 + 72 * HOUR - 1))
  assert.ok(eraDue(st, active, T0 + 72 * HOUR))
  assert.strictEqual(eraClose(st, all), 'cycle')
})

test('when both are offered: 24 hours for the era, 72 as long as the cycle may win', () => {
  const st = erasNew(), active = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
  st.completed = 2
  eraOpen(st, all, T0)
  assert.strictEqual(eraLeft(st.vote, T0), 24 * HOUR)
  answer(st, 'a', 'cycle')
  assert.ok(!eraDue(st, active, T0 + 25 * HOUR))
  answer(st, 'b', 'yes')
  assert.ok(!eraDue(st, active, T0 + 25 * HOUR), 'even')
  answer(st, 'c', 'yes')
  assert.ok(eraDue(st, active, T0 + 25 * HOUR), 'the era has the majority of the votes cast')
  assert.strictEqual(eraClose(st, all), 'next')
})

test('active: seen in the last seven real days, online included', () => {
  const day = 24 * HOUR
  same(Object.keys(frontRecent({ old: T0 - 7 * day, b: T0 - 6 * day }, T0, ['a'])).sort(), ['a', 'b'])
  same(frontRecent({ a: T0 - day }, T0, ['a']), { a: T0 })
})

test('nobody voted: the council closes at its time and nothing changes', () => {
  const st = erasNew()
  eraOpen(st, all, T0)
  assert.ok(!eraDue(st, ['a'], T0 + HOUR))
  assert.ok(eraDue(st, ['a'], T0 + 24 * HOUR))
  assert.strictEqual(eraClose(st, all), 'lapsed')
  assert.strictEqual(st.era, 1)
  assert.strictEqual(st.vote, null)
  assert.ok(eraOpen(st, all, T0), 'and can be opened again')
})

test('no and a tie both stay in the era', () => {
  const st = erasNew()
  eraOpen(st, all, T0)
  eraVote(st, 'a', 'go', 'yes')
  eraVote(st, 'b', 'go', 'no')
  assert.strictEqual(eraClose(st, all), 'stay')
  assert.strictEqual(st.past.length, 0)
  same(st.legacy, [])
})

test('next era: the hinges are written, one legacy is kept', () => {
  const st = erasNew()
  eraOpen(st, all, T0)
  eraVote(st, 'a', 'go', 'yes')
  eraVote(st, 'a', 'spice', 'spared')
  eraVote(st, 'a', 'legacy', 'caravan')
  assert.strictEqual(eraClose(st, all, { day: 42 }), 'next')
  assert.strictEqual(st.era, 2)
  same(st.past[0].hinges, { throne: 'muaddib', spice: 'spared' })
  assert.strictEqual(st.past[0].day, 42)
  same(st.legacy, ['caravan'])
  assert.strictEqual(eraLast(st, 'spice'), 'spared')
  assert.ok(eraWar(st.past[0]).some(m => m[0] == 'aim' && m[1] == 'corrino'))
  eraBegin(st, all)
  assert.ok(!eraReady(st, all), 'the second era starts from nothing')
})

test('at the last written era the group stays or starts a new cycle, with its legacies', () => {
  const st = erasNew()
  st.era = ERAS.length
  st.completed = ERAS.length - 1
  st.legacy = ['caravan']
  eraOpen(st, all, T0)
  same(st.vote.questions.filter(q => q.id == 'go')[0].options, ['no', 'cycle'])
  assert.ok(st.vote.questions.filter(q => q.id == 'legacy')[0].options.indexOf('caravan') < 0)
  eraVote(st, 'a', 'go', 'cycle')
  assert.strictEqual(eraClose(st, all), 'cycle')
  assert.strictEqual(st.era, 1)
  assert.strictEqual(st.cycle, 2)
  same(st.legacy, ['caravan', 'squad'])
  assert.ok(eraQuestions(st, {}).filter(q => q.id == 'go')[0].options.indexOf('cycle') >= 0, 'open from now on')
})

test('no new cycle before the second era', () => {
  assert.ok(eraQuestions(erasNew(), {}).filter(q => q.id == 'go')[0].options.indexOf('cycle') < 0)
})

test('a legacy that helps nothing yet is not offered', () => {
  assert.ok(ctx.eraLegacies(erasNew()).indexOf('fragment') >= 0)
  LEGACIES.fragment.off = true
  assert.ok(ctx.eraLegacies(erasNew()).indexOf('fragment') < 0)
  delete LEGACIES.fragment.off
})

test('those away lose half their reputation per cycle missed, newcomers nothing', () => {
  const st = erasNew()
  assert.strictEqual(eraMissed(st, 0), 0)
  st.cycle = 3
  assert.strictEqual(eraMissed(st, 0), 2)
  assert.strictEqual(eraMissed(st, 3), 0)
  assert.strictEqual(eraHalfway(75, 1), 37)
  assert.strictEqual(eraHalfway(-75, 2), -18)
  assert.strictEqual(eraHalfway(1, 1), 0)
})

test('the parts of a chapter come in order', () => {
  const st = erasNew()
  assert.ok(eraGate(st, 'c1_house', {}))
  assert.ok(!eraGate(st, 'c1_harvester', {}))
  assert.ok(eraGate(st, 'c1_harvester', { c1_house: true }))
  assert.ok(eraGate(st, 'hoard', {}), 'other operations are not concerned')
  assert.strictEqual(eraFacts({ c1_house: true, c1_harvester: true, c1_officer: true }, {}).c1, 1)
  assert.strictEqual(eraFacts({ c1_house: true }, {}).c1, 0)
})

test('data: hinges have two options, milestones have ways, only the first era has a year', () => {
  ERAS.forEach((e, i) => {
    assert.strictEqual(e.n, i + 1)
    assert.strictEqual(e.milestones.length, 3)
    assert.strictEqual(e.hinges.length, 2)
    e.hinges.forEach(h => assert.strictEqual(h.options.length, 2))
    assert.ok(i == 0 || !e.year)
  })
})

const MEASURED = ['wx1', 'wx2', 'wx3', 'wx4', 'wx5', 'wx5b', 'wx6', 'd1b', 'd2b', 'd2n', 'd4t', 'c5', 'c5fall', 'c5saved', 'd3', 'c6', 'c6falls', 'c6stands', 'd4', 'c7', 'c7lost', 'c7saved', 'c8', 'c8joined', 'c8war', 'd9', 'd10', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'n3', 'n4', 'n5', 'n6', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'd5x', 'd5xs', 'd5xw', 'sbo', 'emp'] // chapters whose step times come from distances, not from a plan
test('chapters: their operations exist, each fits one evening, C1 is about four hours in all', () => {
  const seen = {}
  CHAPTERS.forEach(c => {
    let total = 0
    assert.ok(ERAS.some(e => e.n == c.era) && (!c.after || CHAPTERS.some(x => x.id == c.after && x.era <= c.era)), c.id)
    c.parts.forEach(id => {
      assert.ok(OPS[id] && !seen[id], id)
      seen[id] = true
      const ways = Object.keys(OPS[id].ways)
      assert.strictEqual(ways.length, 2)
      ways.forEach(w => {
        const min = ctx.opsEstimate(id, w)
        // the two later sets count real distances, speeds and numbers (a 12 minute escort took 3 min 11): shorter than the first plans, never padded
        const [low, high] = MEASURED.indexOf(c.id) >= 0 ? [10, 60] : [60, 90]
        assert.ok(min >= low && min <= high, id + ' ' + w + ' ' + min)
        ;['builder', 'explorer', 'fighter', 'colony'].forEach(r => assert.ok(OPS[id].ways[w].some(s => s.roles.indexOf(r) >= 0), id + ' ' + w + ' ' + r))
        assert.ok(OPS[id].ways[w].some(s => c.voices[id][s.id]), id + ' ' + w + ': nobody speaks')
      })
      total += ctx.opsEstimate(id, ways[0])
      Object.keys(c.voices[id]).forEach(step => assert.ok(ways.some(w => OPS[id].ways[w].concat(((OPS[id].turns || {})[w] || []).map(t => t.step || {})).some(s => s.id == step)), id + ' voice ' + step))
      Object.keys(OPS[id].deeds || {}).forEach(w => assert.ok(OPS[id].ways[w] && ERAS[c.era - 1].hinges.some(h => (h.deed || []).some(d => d[0] == OPS[id].deeds[w])), id + ' deed ' + w))
    })
    if (c.id == 'c1') assert.ok(total >= 210 && total <= 270, 'total ' + total)
    console.log('  ' + c.id + ': ' + total + ' min estimated')
  })
})

test('a chapter waits for its age and for the one before, a free one gives its operations in any order', () => {
  const st = erasNew(), done = {}
  assert.ok(!eraGate(st, 'c2_south', done))
  ;['c1_house', 'c1_harvester', 'c1_officer'].forEach(x => { done[x] = true })
  assert.ok(eraGate(st, 'c2_south', done) && !eraGate(st, 'c2_spice', done))
  CHAPTERS.forEach(c => c.parts.forEach((id, i) => {
    if (c.free) assert.ok(eraGate({ era: c.era }, id, done), id)
    if (c.era > 1) assert.ok(!eraGate(st, id, done), id)
  }))
})

test('texts: every key of the eras, the council and the chapter is in the 11 languages, without a date', () => {
  const dir = path.join(root, 'assets', 'dune', 'lang')
  const keys = []
  CHAPTERS.forEach(c => c.parts.forEach(id => {
    ;['name', 'about', 'won'].forEach(k => keys.push(`dune.op.${id}.${k}`))
    Object.keys(OPS[id].ways).forEach(w => {
      keys.push(`dune.op.${id}.way.${w}`)
      OPS[id].ways[w].forEach(s => keys.push(`dune.op.${id}.step.${s.id}`))
    })
    Object.keys(c.voices[id]).forEach(step => keys.push(`dune.era.who.${c.voices[id][step]}`, `dune.era.line.${id}.${step}`))
  }))
  ERAS.forEach(e => {
    keys.push(`dune.era.name.${e.id}`)
    e.milestones.forEach(m => { keys.push(`dune.era.goal.${e.id}.${m.id}`) })
    e.hinges.forEach(h => {
      keys.push(`dune.era.hinge.${h.id}`)
      h.options.forEach(o => keys.push(`dune.era.option.${h.id}.${o}`))
    })
  })
  Object.keys(LEGACIES).forEach(l => keys.push(`dune.era.option.legacy.${l}`))
  ;['yes', 'no', 'cycle'].forEach(o => keys.push(`dune.era.option.go.${o}`))
  const code = src('dune_eras.js')
  ;(code.match(/T[ROJ]\('era\.[a-z0-9_.]+'[,)]/g) || []).forEach(m => keys.push('dune.' + m.split("'")[1]))
  fs.readdirSync(dir).forEach(file => {
    const lang = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'))
    keys.forEach(k => assert.ok(lang[k], file + ' misses ' + k))
    Object.keys(lang).filter(k => k.indexOf('dune.era.') == 0 || /^dune\.op\.[cd]\d/.test(k))
      .forEach(k => assert.ok(!/10[0-9]{3}|13[0-9]{3}/.test(lang[k]) || k == 'dune.era.year', file + ' date in ' + k))
  })
  assert.strictEqual(fs.readdirSync(dir).length, 11)
})

test('the answers of the council are buttons in brackets, and the one given is told in words', () => {
  const code = src('dune_eras.js')
  assert.ok(/mine == o \? 'era\.choice\.mine' : 'era\.choice'/.test(code))
  const dir = path.join(__dirname, '../server/kubejs/assets/dune/lang')
  fs.readdirSync(dir).forEach(file => {
    const lang = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'))
    ;['choice', 'choice.mine', 'button.council', 'button.chronicle', 'button.card', 'button.leaders'].forEach(k =>
      assert.ok(/^\[.+\]$/.test(lang['dune.era.' + k] || ''), file + ' ' + k))
    assert.ok(lang['dune.era.choice.mine'].length > lang['dune.era.choice'].length + 1, file)
  })
})

test('the reset of a new cycle names nothing of a base or a colony', () => {
  const code = src('dune_eras.js'), reset = code.slice(code.indexOf('function eraReset('), code.indexOf('// end of the reset'))
  assert.ok(reset.length > 100)
  assert.ok(!/colony|base|minecolonies|setblock|fill |dune_oaths|House\b.*=|addStage|removeStage/i.test(reset))
})

test('the reset gives new days to what waits for a day of the war', () => {
  const code = src('dune_eras.js'), reset = code.slice(code.indexOf('function eraReset('), code.indexOf('// end of the reset'))
  assert.ok(/cwPut\(s, cwRestart\(cwGet\(s\), old\.day\)\)/.test(reset))
})

test('banners: one per age even after a long chronicle, and nothing blocked after a forget', () => {
  same(erasState('{"past":[{"era":1},{"era":2}]}').pages, 2)
  const st = erasNew()
  for (let i = 0; i < 30; i++) {
    st.vote = { questions: [{ id: 'go', options: ['no', 'cycle'] }], votes: { a: { go: 'cycle' } }, at: T0 }
    same(eraClose(st, {}, {}), 'cycle')
  }
  same([st.pages, st.past.length], [30, 24])
  same([eraOwed(st, 30).length, eraOwed(st, 29).length, eraOwed(st, 0).length], [0, 1, 24])
  same(eraOwed(erasNew(), 5).length, 0)
})

test('the chronicle keeps facts, never a plan nor a factory order, and reads without the war', () => {
  const lines = [[1, 'plan.factory', 'corrino', '', ''], [1, 'begins.factory', 'corrino', '', ''], [2, 'end.truce', 'atreides', 'fremen', '']]
  same(eraKeep(lines), [lines[2]])
  const code = src('dune_leaders.js'), at = code.indexOf('function leadFact(')
  const box = vm.createContext({ TR: k => k, warHouse: h => h, leadThing: x => x })
  vm.runInContext(code.slice(at, code.indexOf('\n}', at) + 2), box)
  lines.forEach(n => assert.ok(box.leadFact(null, n)))
})

test('every place of the chapter exists for both ways, and every soldier is a known troop', () => {
  const code = src('dune_ops.js'), at = code.indexOf('function opsPlaces(')
  const spot = () => ({ x: 9, z: 9 })
  const world = { getLevel: () => ({ getUncachedNoiseBiome: () => ({ getRegisteredName: () => 'dune:erg' }) }) }
  const box = vm.createContext({ Math, Array, OPS_ARRAKIS: 'a', OPS_GIEDI: 'g', OPS_PLACES: ctx.OPS_PLACES, DV_PLANETS: { arrakis: { x: 0, z: 0 }, giedi: { x: 0, z: 0 }, kaitain: { x: 0, z: 0 }, caladan: { x: 0, z: 0 }, salusa: { x: 0, z: 0 }, wallach: { x: 0, z: 0 }, enfeil: { x: 0, z: 0 } }, opsFind: () => null, opsAround: spot, opsSteps: run => OPS[run.id].ways[run.way], opsRoute })
  vm.runInContext(code.slice(at, code.indexOf('\n}', at) + 2), box)
  const troops = fs.readdirSync(path.join(__dirname, '..', 'mods-src', 'dune-creatures'), { recursive: true }).filter(f => /Troop\.java$/.test(f))[0]
  const java = fs.readFileSync(path.join(__dirname, '..', 'mods-src', 'dune-creatures', troops), 'utf8')
  Object.keys(OPS).forEach(id => Object.keys(OPS[id].ways).forEach(way => {
    const places = box.opsPlaces(world, { x: 0, y: 0, z: 0 }, { id, way })
    OPS[id].ways[way].forEach(s => {
      assert.ok(places[s.place], id + ' ' + way + ' has no place ' + s.place)
      // a beast takes no order: it may only be hunted, or wait on the road of an escort
      ;(s.troops || []).forEach(k => assert.ok(java.indexOf('"' + k.split('@')[0] + '"') >= 0 || ['laza_tiger', 'd_wolf'].indexOf(k) >= 0 && ['clear', 'escort'].indexOf(s.kind) >= 0, 'no troop ' + k))
    })
  }))
})

test('a council never closes during a fight, by the operator either', () => {
  const code = src('dune_eras.js')
  assert.ok(/function eraSettle\(s\) \{\n  if \(eraBusy\(s\)\)/.test(code.replace(/\r/g, '')))
  const at = code.indexOf('function eraBusy('), box = vm.createContext({ Object, opsLive: () => false, opsLoad: () => ({}), warGet: () => ({}), frontMem: { muster: null },
    enfRun: null, actSieges: {}, actFlights: {}, actCargos: {}, actAgonies: {}, duels: {} })
  vm.runInContext(code.slice(at, code.indexOf('\n}', at) + 2), box)
  assert.ok(!box.eraBusy({}))
  ;['actSieges', 'actFlights', 'actCargos', 'actAgonies', 'duels'].forEach(k => { box[k].x = 1; assert.ok(box.eraBusy({}), k); delete box[k].x })
  box.enfRun = {}
  assert.ok(box.eraBusy({}))
})

console.log('eras: ' + count + ' tests passed')
