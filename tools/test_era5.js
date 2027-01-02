// The fifth era (dune_story_c7.js) and its exodus (dune_exodus_engine.js), played as a campaign: node tools/test_era5.js
// Whatever the group chooses, builds, loads, skips or loses, with a restart after each mission, a mission is open and the era can end.
// How each mission is played, step by step, is in test_story.js: here its turns, the four works, and what the ships carry.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const root = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const src = name => fs.readFileSync(path.join(root, name), 'utf8').replace(/\r/g, '')
const stories = fs.readdirSync(root).filter(f => /^dune_story_.*\.js$/.test(f)).sort()
const RULES = ['dune_war_engine.js', 'dune_front_engine.js', 'dune_eras_engine.js', 'dune_ops_engine.js', 'dune_exodus_engine.js']
const X = vm.createContext({ Math, Object, JSON })
vm.runInContext(RULES.concat(stories).map(src).join('\n') +
  '\n;Object.assign(this, { eraReady, opsNow, opsGuards, exodusSide, exodusOwed, exodusGrown, ERAS, ERA_DEEDS, CHAPTERS, OPS, OPS_PLACES, OPS_SCENES, EXODUS, EXODUS_WORKS, EXODUS_CARGO, exodusIn, exodusPlans, exodusDone, exodusCount, exodusDeeds, exodusTurns })', X)

let count = 0
const test = (name, fn) => { try { fn() } catch (err) { err.message = name + ': ' + err.message; throw err } count++ }
const plain = x => JSON.parse(JSON.stringify(x))
const T0 = 1e12, ERA = 5
const MAIN = ['e5_keep', 'e5_ghola', 'e5_sheeana', 'e5_captive', 'e5_council'], FREE = ['d4_tleilax', 'e5_village', 'e5_drill', 'e5_soldiers', 'e5_priest', 'm5_manifesto', 'm5_waff', 'm5_schwangyu', 'n5_hoard', 'n5_keen', 'n5_alive', 'p5_famine', 'p5_balat', 'q5_charts', 'q5_hunters', 'r5_globe', 'r5_burzmali', 'wx_probe', 'wx_tabr', 'wx_ysai', 'wx_field', 'wx_citadel']
const OWN = { course: 'clean', chase: 'quick', ambush: 'clean', press: 'clean', dome: 'quick', gale: 'clean', survey: 'clean' }
const ENDS = { leave: 'e5_last', stand: 'e5_saved' }
const mine = Object.keys(X.OPS).filter(id => X.OPS[id].era == ERA)
const langs = path.join(root, '..', 'assets', 'dune', 'lang')
const texts = JSON.parse(fs.readFileSync(path.join(langs, 'en_us.json'), 'utf8'))
const ways = id => Object.keys(X.OPS[id].ways)
const WORKS = Object.keys(X.EXODUS_WORKS)
const SHIP = { factory: 'hull', colony: 'camp', trade: 'charter', arms: 'escort' }
const WALL = { factory: 'shields', colony: 'refuge', trade: 'stores', arms: 'line' }
const MIXED = { factory: 'hull', colony: 'refuge', trade: 'charter', arms: 'line' }

// A group in the fifth era: what dune_eras.js, dune_ops.js and dune_exodus.js keep, and what they do around a mission
function group() {
  const g = { st: Object.assign(X.erasNew(), { era: ERA, completed: 4 }), done: {}, x: X.exodusState('') }
  g.facts = () => X.eraFacts(g.done, g.st.tally)
  g.open = () => mine.filter(id => X.eraGate(g.st, id, g.done))
  g.todo = () => g.open().filter(id => !g.done[id] && FREE.indexOf(id) < 0)
  g.restart = () => { g.st = X.erasState(JSON.stringify(g.st)); g.done = plain(g.done); g.x = X.exodusState(JSON.stringify(g.x)) }
  // takes the plans and finishes `stages` stages of each
  g.build = (plans, stages) => Object.keys(plans).forEach(work => {
    assert.ok(X.exodusPick(g.x, work, plans[work]))
    for (let i = 0; i < stages; i++) { assert.ok(X.exodusStage(g.x, work)); X.exodusNext(g.x, work) }
  })
  g.win = (id, way) => {
    assert.ok(g.open().indexOf(id) >= 0, id + ' is closed')
    const run = X.opsStart(id, way, 1, 'standard', 1)
    run.flags = X.exodusFlags(g.x, g.st.era)
    const steps = X.opsSteps(run)
    steps.forEach(step => {
      assert.strictEqual(X.opsNow(run), step)
      assert.strictEqual(X.opsNow(plain(run)).id, step.id, 'the same step after a restart')
      X.opsNext(run)
    })
    assert.strictEqual(run.state, 'won', id + ' ' + way)
    const first = !g.done[id], deed = (X.OPS[id].deeds || {})[way], chapter = X.CHAPTERS.filter(c => c.parts.indexOf(id) >= 0)[0]
    g.done[id] = true
    g.st.tally.mission = (g.st.tally.mission || 0) + 1
    if (first && deed) g.st.tally[deed] = (g.st.tally[deed] || 0) + 1
    if (first) X.exodusWon(g.x, g.st.era, id, way)
    assert.ok(chapter)
    g.restart()
    return steps
  }
  g.council = go => {
    assert.ok(X.eraOpen(g.st, g.facts(), T0), 'the council does not open')
    g.restart()
    const asked = g.st.vote.questions.map(q => q.id)
    g.st.vote.questions.forEach(q => X.eraVote(g.st, 'a', q.id, q.id == 'go' ? go : q.options[0]))
    const out = X.eraClose(g.st, g.facts())
    if (out == 'cycle') { g.done = {}; X.eraBegin(g.st, X.eraFacts(g.done, g.st.tally)); g.x = X.exodusState('') }
    g.restart()
    return { out, asked }
  }
  return g
}

test('the era is closed before its time, and opens on one mission of the story and its free ones', () => {
  const g = group()
  assert.deepStrictEqual(g.open().sort(), FREE.concat('e5_keep').sort())
  g.st.era = 4
  assert.strictEqual(g.open().length, 0)
  assert.deepStrictEqual(mine.slice().sort(), MAIN.concat(FREE, 'e5_last', 'e5_saved').sort())
})

let paths = 0
const courses = {}
// what the group has built: nothing, all for the ships, all for the wall, some of both, or works left half done
const BUILT = [[{}, 0, []], [SHIP, 3, ['families', 'library', 'tanks', 'trout']], [WALL, 3, ['library']], [MIXED, 3, ['families', 'veterans']], [MIXED, 1, ['tanks']]]
test('every path ends: 5 choices, 2 ways to end, 5 states of the exodus', () => {
  ways('e5_keep').forEach(a => ways('e5_ghola').forEach(b => ways('e5_sheeana').forEach(c => ways('e5_captive').forEach(d => Object.keys(ENDS).forEach(e => ways(ENDS[e]).forEach(f => BUILT.forEach((built, n) => {
    const g = group(), way = { e5_keep: a, e5_ghola: b, e5_sheeana: c, e5_captive: d, e5_council: e }, seen = []
    // the free missions are done or left, in turn
    if (n % 2) { g.win('e5_drill', 'see'); g.win('e5_soldiers', n == 1 ? 'all' : 'willing'); g.win('e5_priest', 'expose'); g.win('e5_village', 'priests') }
    g.build(built[0], built[1])
    built[2].forEach(cargo => assert.ok(X.exodusLoad(g.x, cargo), cargo))
    MAIN.forEach(id => {
      assert.deepStrictEqual(g.todo(), [id], 'the story offers one next mission')
      assert.ok(!X.eraReady(g.st, g.facts()), 'the end is not there yet')
      seen.push(g.win(id, way[id]).map(s => s.id).join())
    })
    assert.deepStrictEqual(g.todo(), [ENDS[e]])
    seen.push(g.win(ENDS[e], f).map(s => s.id).join())
    assert.ok(X.eraReady(g.st, g.facts()))
    assert.deepStrictEqual(plain(g.x.saved), built[2], 'the ships leave with what was loaded')
    assert.ok(!X.exodusLoad(g.x, 'library'), 'nothing goes aboard after')
    const end = g.council('cycle')
    assert.strictEqual(end.out, 'cycle')
    assert.ok(end.asked.indexOf('matres') < 0 && end.asked.indexOf('rakis') < 0, 'a deed is not asked again')
    assert.deepStrictEqual(plain(g.st.past[g.st.past.length - 1].hinges), { matres: d == 'seize' ? 'refused' : 'treaty', rakis: e == 'leave' ? 'lost' : 'saved' })
    assert.strictEqual(g.st.era, 1)
    assert.strictEqual(g.st.cycle, 2)
    assert.deepStrictEqual(plain(g.x), plain(X.exodusState('')))
    courses[seen.join('|')] = true
    paths++
  })))))))
  assert.strictEqual(paths, 320)
  assert.ok(Object.keys(courses).length > 200, Object.keys(courses).length + ' courses')
})

test('the first ending counts: a mission played again moves neither the memory nor the cargo', () => {
  const g = group()
  MAIN.forEach(id => g.win(id, ways(id)[0]))
  g.win('e5_last', 'worm')
  g.x.load.push('library')
  g.win('e5_last', 'whirl')
  assert.deepStrictEqual(plain(g.x.saved), [])
})

test('without a mission: hunters and the battle of Arrakeen end the era, and the council settles both questions', () => {
  const g = group()
  Object.assign(g.st.tally, { warden: 2, battle_arrakeen: 1 })
  assert.ok(X.eraReady(g.st, g.facts()))
  const end = g.council('cycle')
  assert.ok(end.asked.indexOf('matres') >= 0 && end.asked.indexOf('rakis') >= 0)
  assert.deepStrictEqual(plain(g.st.past[0].hinges), { matres: 'refused', rakis: 'lost' }, 'the first option is the book')
})

test('the group may stay, and play the rest', () => {
  const g = group()
  MAIN.forEach(id => g.win(id, ways(id)[0]))
  g.win('e5_last', 'worm')
  assert.strictEqual(g.council('no').out, 'stay')
  assert.strictEqual(g.st.era, ERA)
  FREE.forEach(id => g.win(id, ways(id)[0]))
})

test('the fourth era leads here', () => {
  const g = group()
  g.st.era = 4; g.st.completed = 3
  Object.assign(g.st.tally, { mission: 3, warden: 2, battle_arrakeen: 1, c6falls: 1, c6stands: 1 })
  assert.strictEqual(g.council('yes').out, 'next')
  assert.strictEqual(g.st.era, ERA)
  assert.ok(g.open().indexOf('e5_keep') >= 0)
})

const FLAGS = Object.values(SHIP).concat(Object.values(WALL), ['thin', 'few'], Object.keys(X.EXODUS_CARGO))
const used = {}
test('turns: every flag exists, has its text, and changes a real step', () => {
  mine.forEach(id => Object.keys(X.OPS[id].turns || {}).forEach(w => {
    const base = X.OPS[id].ways[w].map(s => s.id), own = {}
    X.OPS[id].turns[w].forEach(t => {
      const [op, way] = t.when.split('.')
      used[t.when] = true
      // share.<role>: a group served in this very mission (dune_story_n0.js), told on the spot
      if (op == 'spy') assert.ok(['guards', 'road', 'stores'].indexOf(way) >= 0 && X.OPS[id].ways[w].findIndex(s => s.kind == 'spy') >= 0 && X.OPS[id].ways[w].findIndex(s => s.kind == 'spy') < base.indexOf(t.at || t.before), id + ' ' + t.when) // the camp watched before the step it changes (dune_story_p0.js)
      else if (OWN[op]) assert.ok(way == OWN[op] && X.OPS[id].ways[w][0].kind == op, id + ' ' + t.when) // the act just played (dune_story_q0.js, dune_story_r0.js)
      else if (op == 'share') assert.ok(['smiths', 'bearers', 'scouts'].indexOf(way) >= 0 && X.OPS[id].ways[w].some(x => x.kind == 'share'), id + ' ' + t.when)
      else if (FLAGS.indexOf(t.when) < 0) assert.ok(X.OPS[op].ways[way] && (FREE.indexOf(op) >= 0 || (MAIN.indexOf(op) >= 0 && (MAIN.indexOf(id) < 0 || MAIN.indexOf(op) < MAIN.indexOf(id)))), id + ' ' + t.when)
      if (op != 'share' && op != 'spy' && !OWN[op]) assert.ok(texts['dune.e5_flag.' + t.when.replace('.', '_')], t.when)
      assert.ok(base.indexOf(t.at || t.before) >= 0, id + ' ' + w + ' ' + (t.at || t.before))
      assert.ok(!(t.at && t.before))
      if (!t.step) return assert.ok(t.at)
      assert.ok((op == 'share' || op == 'spy' || OWN[op] ? t.step.id == t.at : base.indexOf(t.step.id) < 0) && !own[t.step.id], id + ' ' + t.step.id + ': a new step has its own name')
      own[t.step.id] = true
      assert.ok(texts['dune.op.' + id + '.step.' + t.step.id], id + ' ' + t.step.id)
      if (['clear', 'hold', 'calm'].indexOf(t.step.kind) >= 0) assert.ok(t.step.troops.length && t.step.guards)
    })
  }))
  // every finished plan and every cargo is met again in a mission
  FLAGS.forEach(f => assert.ok(used[f], f + ' changes nothing'))
  // a flag that no mission reads would be a text for nothing
  Object.keys(texts).filter(k => k.indexOf('dune.e5_flag.') == 0).forEach(k => assert.ok(Object.keys(used).some(f => 'dune.e5_flag.' + f.replace('.', '_') == k), k))
})

test('any set of flags leaves a mission that can be played, with the four tastes and without a hole', () => {
  let made = 0
  const holes = []
  mine.forEach(id => ways(id).forEach(w => {
    const whens = Array.from(new Set(((X.OPS[id].turns || {})[w] || []).map(t => t.when)))
    for (let mask = 0; mask < 1 << whens.length; mask++) {
      const flags = whens.filter((x, i) => mask >> i & 1)
      // both ways of one mission, or both plans of one work, never come together
      if (flags.some(a => flags.some(b => a != b && a.indexOf('.') > 0 && a.split('.')[0] == b.split('.')[0]))) continue
      const steps = X.opsSteps({ id, way: w, flags })
      assert.ok(steps.length >= 4 && steps.length <= 9 && steps.every(s => s && s.min > 0), id + ' ' + w + ' ' + flags + ' ' + steps.length)
      assert.strictEqual(new Set(steps.map(s => s.id)).size, steps.length)
      ;['builder', 'explorer', 'fighter', 'colony'].forEach(r => { if (!steps.some(s => s.roles.indexOf(r) >= 0)) holes.push([id, w, flags, r].join(' ')) })
      made++
    }
  }))
  assert.deepStrictEqual(holes, [])
  assert.ok(made > 60)
  assert.strictEqual(X.opsSteps({ id: 'e5_ghola', way: 'wake' }), X.OPS.e5_ghola.ways.wake)
})

test('places: every one exists, on Rakis or on Gammu', () => {
  mine.forEach(id => ways(id).forEach(w => X.OPS[id].ways[w].concat(((X.OPS[id].turns || {})[w] || []).map(t => t.step).filter(Boolean)).forEach(s => [s.place, s.from].filter(Boolean).forEach(p =>
    assert.ok(X.OPS_PLACES[p] ? ['arrakis', 'giedi'].indexOf(X.OPS_PLACES[p].planet) >= 0 : /^(sietch|village|temple|quarter)$/.test(p), id + ' ' + p)))))
})

test('soldiers: never more than 120, and more for more players', () => {
  mine.forEach(id => ways(id).forEach(w => X.OPS[id].ways[w].concat(((X.OPS[id].turns || {})[w] || []).map(t => t.step).filter(Boolean)).filter(s => s.guards).forEach(s => {
    const one = X.opsGuards(s, 1, 'standard'), many = X.opsGuards(s, 8, 'hard')
    assert.ok(one > 0 && many > one && many <= 120, id + ' ' + s.id + ' ' + many)
  })))
})

test('the soldiers of Gammu serve the Honored Matres: nobody wears the plain dress of the Harkonnen', () => {
  mine.forEach(id => ways(id).forEach(w => X.OPS[id].ways[w].concat(((X.OPS[id].turns || {})[w] || []).map(t => t.step).filter(Boolean)).forEach(s => (s.troops || []).forEach(t =>
    assert.ok(!/^harkonnen/.test(t) || /@/.test(t), id + ' ' + s.id + ': ' + t)))))
})

test('the scene of the ship: off the ground, one block a spot', () => {
  const ship = X.OPS_SCENES.e5_ship
  assert.strictEqual(new Set(ship.map(b => b.slice(0, 3).join())).size, ship.length)
  assert.ok(ship.every(b => b[1] >= 1))
  assert.ok(mine.some(id => ways(id).some(w => X.OPS[id].ways[w].some(s => s.scene == 'e5_ship'))))
})

// ---------- the exodus ----------
test('works: one plan of two, open to change only before its first stage', () => {
  WORKS.forEach(work => {
    const [a, b] = X.exodusPlans(work), x = X.exodusState('')
    assert.strictEqual(X.exodusPlans(work).length, 2)
    assert.ok(X.exodusSide(a) != X.exodusSide(b), work)
    assert.ok(X.exodusPick(x, work, a) && !X.exodusPick(x, work, a) && X.exodusPick(x, work, b) && X.exodusPick(x, work, a))
    assert.strictEqual(X.exodusNext(x, work), 'stage')
    assert.ok(!X.exodusPick(x, work, b), 'the other plan is closed')
    X.exodusNext(x, work)
    assert.strictEqual(X.exodusNext(x, work), 'plan')
    assert.strictEqual(X.exodusStage(x, work), null)
    assert.ok(X.exodusDone(x, work))
  })
  assert.ok(!X.exodusPick(X.exodusState(''), 'nothing', 'hull') && !X.exodusPick(X.exodusState(''), 'factory', 'camp'))
})

test('cargo: never all of it, and a choice even with the best ships', () => {
  const all = Object.values(X.EXODUS_CARGO).reduce((n, c) => n + c, 0), g = group()
  g.build(SHIP, 3)
  assert.ok(X.exodusTotals(g.x).berths < all)
  Object.keys(X.EXODUS_CARGO).forEach(c => X.exodusLoad(g.x, c))
  const t = X.exodusTotals(g.x)
  assert.ok(t.used <= t.berths && g.x.load.length < 5)
  const first = g.x.load[0]
  assert.ok(X.exodusLoad(g.x, first) && g.x.load.indexOf(first) < 0, 'it can be put ashore again')
  assert.ok(!X.exodusLoad(g.x, 'gold'))
  // with nothing built, one small cargo still fits
  assert.ok(X.exodusLoad(X.exodusState(''), 'library') && !X.exodusLoad(X.exodusState(''), 'families'))
})

test('a line: a full chest is one beat, a running line is worth all of them', () => {
  const stage = X.EXODUS_WORKS.factory.hull[1], parts = Object.keys(stage.parts), w = { got: {} }
  const held = {}
  parts.forEach(id => { held[id] = 640 })
  let take = X.exodusBeat(stage, w, held)
  assert.ok(take)
  parts.forEach(id => { held[id] -= take[id] })
  for (let i = 0; i < 50; i++) assert.strictEqual(X.exodusBeat(stage, w, held), null, 'nothing new has come')
  assert.strictEqual(w.got.beat, 1)
  let looks = 0
  while (w.got.beat < X.EXODUS.beat) {
    parts.forEach(id => { held[id] += stage.parts[id] })
    take = X.exodusBeat(stage, w, held)
    assert.ok(take && ++looks < 100)
    parts.forEach(id => { held[id] -= take[id] })
  }
  assert.strictEqual(looks, X.EXODUS.beat - 1)
  // one part alone is not a machine
  const y = { got: {} }
  for (let i = 1; i < 30; i++) assert.strictEqual(X.exodusBeat(stage, y, { [parts[0]]: i * 10 }), null)
})

test('a site: what a mod calls its blocks, a bed is two, the sky is asked', () => {
  const use = { 'minecraft:red_bed': 'bed', 'create:mechanical_arm': 'crane', 'create:andesite_casing': 'casing', 'createaddition:alternator': 'power', 'minecraft:lantern': 'light', 'minecraft:barrel': 'store', 'minecraft:cauldron': 'water', 'minecraft:stone': '' }
  Object.keys(use).forEach(id => assert.strictEqual(X.exodusUse(id), use[id], id))
  const camp = X.EXODUS_WORKS.colony.camp[0], hall = X.EXODUS_WORKS.colony.refuge[0], found = { bed: 24, kitchen: 9, water: 9, store: 9, light: 9 }
  assert.strictEqual(X.exodusLacks(camp, found, true).length, 0)
  assert.deepStrictEqual(plain(X.exodusLacks(camp, found, false)), [['sky_open', 1]])
  assert.strictEqual(X.exodusLacks(hall, found, false).length, 0)
  assert.deepStrictEqual(plain(X.exodusLacks(hall, Object.assign({}, found, { bed: 12 }), false)), [['bed', 6]])
  // every need of every site is something a block can answer
  WORKS.forEach(work => X.exodusPlans(work).forEach(plan => X.EXODUS_WORKS[work][plan].filter(s => s.kind == 'site').forEach(s => Object.keys(s.needs).forEach(k =>
    assert.ok(texts['dune.e5_ex.need.' + k], k)))))
})

test('goods and deeds: more for a group, counted from the opening of the stage', () => {
  const stage = X.EXODUS_WORKS.colony.camp[2], w = { got: {} }
  const total = n => X.exodusOwed(stage, w, n).reduce((t, i) => t + i[1], 0)
  assert.ok(total(1) < total(4) && total(4) < total(8))
  stage.items.forEach(i => { w.got[i[0]] = i[1] * 99 })
  assert.strictEqual(X.exodusOwed(stage, w, 1).length, 0)
  // the goods follow the group, the money asked never does: the contract of the Guild has one price
  const deal = X.EXODUS_WORKS.trade.charter[2], owed = (n, id) => X.exodusOwed(deal, { got: {} }, n).filter(i => i[0] == id)[0][1]
  ;[1, 2, 4, 8].forEach(n => assert.strictEqual(owed(n, 'dune:solari'), 200, 'the price of the contract for ' + n))
  // a contract half paid before 2027-01-02, when it asked 120 solari and 32 spice
  const old = X.exodusState(JSON.stringify({ works: { trade: { plan: 'charter', stage: 2, got: { 'dune:solari': 120, 'dunemm:spice': 20 }, kept: { stores: { 'dunemm:spice': 2 } } } }, spare: { 'dunemm:spice': 4 } }))
  assert.deepStrictEqual(plain([X.exodusOwed(deal, old.works.trade, 1).length, old.works.trade.got, old.works.trade.kept.stores, old.spare]), [2, { 'dune:solari': 170 }, { 'dune:solari': 5 }, { 'dune:solari': 10 }])
  const d = { got: {} }
  assert.strictEqual(X.exodusSince(d, 7), 0, 'a deed done before does not count')
  assert.strictEqual(X.exodusSince(d, 8), 1)
  // a new town has to grow, a large one is taken as it is
  const col = X.EXODUS_WORKS.colony.camp[1], town = { got: {} }
  assert.ok(!X.exodusGrown(col, town, 4) && !X.exodusGrown(col, town, 6) && X.exodusGrown(col, town, 7))
  assert.ok(X.exodusGrown(col, { got: {} }, col.most))
})

test('deeds that the works ask for are deeds that the game counts', () => {
  const engine = src('dune_eras_engine.js')
  WORKS.forEach(work => X.exodusPlans(work).forEach(plan => X.EXODUS_WORKS[work][plan].filter(s => s.kind == 'deed').forEach(s => s.deeds.forEach(d =>
    assert.ok(X.ERA_DEEDS.indexOf(d) >= 0 || engine.indexOf("'" + d + "'") >= 0, plan + ' ' + d)))))
})

test('goods that the works ask for exist in the pack', () => {
  const all = fs.readdirSync(root).filter(f => f != 'dune_exodus_engine.js').map(src).join('\n') + fs.readdirSync(path.join(root, '..', 'startup_scripts')).map(f => fs.statSync(path.join(root, '..', 'startup_scripts', f)).isFile() ? fs.readFileSync(path.join(root, '..', 'startup_scripts', f), 'utf8') : '').join('\n')
  WORKS.forEach(work => X.exodusPlans(work).forEach(plan => X.EXODUS_WORKS[work][plan].forEach(s =>
    Object.keys(s.parts || {}).concat((s.items || []).map(i => i[0])).filter(id => /^dune(mm)?:/.test(id)).forEach(id =>
      assert.ok(all.indexOf(id) >= 0 || all.indexOf("'" + id.split(':')[1] + "'") >= 0 || all.indexOf(id.split(':')[1].replace('wg_', '')) >= 0, id)))))
})

test('the Honored Matres: swift, unless the drill has answered it', () => {
  const x = X.exodusState('')
  assert.deepStrictEqual(plain(X.exodusFoe(x, 5)), { swift: true, seen: false })
  x.ways.e5_drill = 'see'
  assert.deepStrictEqual(plain(X.exodusFoe(x, 5)), { swift: true, seen: true })
  x.ways.e5_drill = 'pace'
  assert.deepStrictEqual(plain(X.exodusFoe(x, 5)), { swift: false, seen: false })
})

test('neutral in every other era, whatever is left in its state', () => {
  const g = group()
  g.build(SHIP, 3)
  g.x.load.push('tanks')
  g.x.ways.e5_drill = 'see'
  ;[1, 2, 3, 4].forEach(era => {
    assert.strictEqual(X.exodusFlags(g.x, era).length, 0)
    assert.strictEqual(X.exodusWon(g.x, era, 'e5_last', 'worm'), null)
    assert.deepStrictEqual(plain(X.exodusFoe(g.x, era)), { swift: false, seen: false })
  })
  assert.strictEqual(X.exodusWon(g.x, 5, 'e4_order', 'copy'), null)
  assert.strictEqual(g.x.saved, null)
})

// The game side, with a small server: a world of blocks, a barrel, a bag and the messages
function world() {
  const w = { told: [], store: {}, cmds: [], bag: {}, blocks: {}, sky: true, tally: {}, given: [], era: 5, tick: null, spawned: null, town: { id: 1, buildings: [] }, place: '', effects: [] }
  const text = (key, ...a) => ({ key, a, color() { return this } })
  const Y = vm.createContext({ Math, Object, JSON, String, console })
  const at = (x, y, z) => [x, y, z].join()
  w.colony = null // the town the barrels stand in, w.claimed: a claim of another team
  w.level = {
    dimension: 'minecraft:overworld', isLoaded: () => true, canSeeSky: () => w.sky,
    getBlock: (x, y, z) => w.blocks[at(x, y, z)] || { id: 'minecraft:air' },
    structureManager: () => ({ 'getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)': (p, tag) => tag == 'dune:' + w.place ? { isValid: () => true } : null })
  }
  Object.assign(Y, {
    Java: { loadClass: () => ({ OPEN_CONTAINER: 'open', INTERACT_BLOCK: 'use' }) }, ImmColonies: { getInstance: () => ({ getColonyByPosFromWorld: () => w.colony }) },
    ImmClaims: { api: () => ({ isManagerLoaded: () => true, getManager: () => ({ shouldPreventInteraction: (p, hand, pos, what) => { assert.strictEqual(what, 'use'); return !!w.claimed } }) }) },
    ServerEvents: { commandRegistry() {}, tick: f => { w.tick = f } }, EntityEvents: { spawned: (id, f) => { w.spawned = f } },
    TR: text, TO: key => ({ translate: key }), TJ: key => key, dvTellraw: (s, p, line) => w.told.push(JSON.stringify(line)), frontPlayerCount: () => 1,
    joueurs: s => s.players, eraLoad: () => ({ era: w.era, tally: w.tally }), Item: { of: (id, n) => ({ id, n, getDescriptionId: () => id }) },
    dvCount: (p, id) => w.bag[id] || 0, dvTake: (p, id, n) => { w.bag[id] -= n }, dvKeyOfDim: d => String(d).split(':')[1],
    frontGive: (s, p, n) => w.given.push(n), addRep: (p, n, why, who) => w.given.push(who + n), soundAt() {},
    OPS_ARRAKIS: 'dune:arrakis', ArkPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, ArkTagKey: { create: (r, id) => id }, ArkRL: { parse: x => x }, ArkRegistries: {},
    councilMine: () => w.town, councilFacts: c => ({ buildings: c.buildings }), councilKey: c => 'town' + c.id, opsLoad: () => ({ run: w.run })
  })
  // both files as the game loads them: the game side first
  vm.runInContext(RULES.slice(0, 4).map(src).join('\n') + '\n' + src('dune_exodus.js') + '\n' + src('dune_exodus_engine.js') + '\n' + src('dune_story_c6.js') + '\n' + src('dune_story_c7.js') +
    '\n;Object.assign(this, { exodusRead, OPS_ARRAKIS })', Y)
  w.level.dimension = Y.OPS_ARRAKIS
  w.p = { username: 'A', uuid: 'a', x: 0.5, y: 64, z: 0.5, level: w.level, tell: t => w.told.push(t.key), give: i => w.given.push(i.id + i.n) }
  let now = 0
  w.s = { players: [w.p], tell: t => w.told.push(t.key), getTickCount: () => (now += 100), getLevel: () => w.level, runCommandSilent: c => w.cmds.push(c),
    persistentData: { getString: k => w.store[k] || '', putString: (k, v) => { w.store[k] = v } } }
  w.put = (x, y, z, id, more) => { w.blocks[at(x, y, z)] = Object.assign({ id }, more) }
  w.last = () => w.told[w.told.length - 1]
  w.x = () => Y.exodusRead(w.s)
  w.Y = Y
  return w
}
// a barrel, its slots in reach of the test
function barrel(w, x, y, z) {
  const slots = Array.from({ length: 27 }, () => ({ id: 'minecraft:air', n: 0 }))
  w.put(x, y, z, 'minecraft:barrel', { entity: { getContainerSize: () => 27, setChanged() {}, removeItem: (i, n) => { slots[i].n -= n; assert.ok(slots[i].n >= 0) },
    getItem: i => ({ get id() { return slots[i].id }, isEmpty: () => slots[i].n <= 0, getCount: () => slots[i].n }) } })
  return slots
}
// a world at a given stage of a plan
function worldAt(work, plan, stage) {
  const w = world()
  w.store.dune_exodus = JSON.stringify({ works: { [work]: { plan, stage, got: {} } } })
  w.pulse = () => { for (let i = 0; i < X.EXODUS.pulse; i++) w.tick({ server: w.s }) }
  w.work = () => w.x().works[work]
  w.do = () => w.Y.exodusDo(w.s, w.p, work)
  return w
}
const said = (w, key) => w.told.indexOf(key) >= 0

test('game: the factory, from the yard to the last beat of the line', () => {
  const w = world(), Y = w.Y
  Y.exodusChoose(w.s, w.p, 'factory', 'hull')
  assert.ok(said(w, 'e5_ex.chosen'))
  Y.exodusDo(w.s, w.p, 'factory')
  assert.ok(said(w, 'e5_ex.lacks') && w.x().works.factory.stage == 0)
  for (let i = 0; i < 12; i++) w.put(i - 6, 64, 3, 'create:andesite_casing')
  for (let i = 0; i < 3; i++) w.put(i, 65, 4, 'create:mechanical_arm')
  for (let i = 0; i < 6; i++) w.put(i, 64, 5, 'minecraft:lantern')
  w.sky = false
  Y.exodusDo(w.s, w.p, 'factory')
  assert.strictEqual(w.x().works.factory.stage, 0, 'a ship does not rise under a roof')
  w.sky = true
  Y.exodusDo(w.s, w.p, 'factory')
  assert.strictEqual(w.x().works.factory.stage, 1)
  // the plates: a barrel of 27 places, and a line that brings the parts between two looks
  Y.exodusDo(w.s, w.p, 'factory')
  assert.ok(said(w, 'e5_ex.no_barrel'))
  const slots = Array.from({ length: 27 }, () => ({ id: 'minecraft:air', n: 0 }))
  const stackOf = i => ({ get id() { return slots[i].id }, isEmpty: () => slots[i].n <= 0, getCount: () => slots[i].n })
  const box = { getContainerSize: () => 27, getItem: stackOf, removeItem: (i, n) => { slots[i].n -= n; assert.ok(slots[i].n >= 0) }, setChanged() {} }
  w.put(1, 64, 0, 'minecraft:barrel', { entity: box })
  Y.exodusDo(w.s, w.p, 'factory')
  assert.deepStrictEqual(plain(w.x().works.factory.got.at), [1, 64, 0])
  const parts = Y.EXODUS_WORKS || X.EXODUS_WORKS
  const bring = () => Object.entries(parts.factory.hull[1].parts).forEach(([id, n], i) => { slots[i] = { id, n: slots[i].id == id ? slots[i].n + n : n } })
  slots[26] = { id: 'minecraft:diamond', n: 5 }
  const pulse = () => { for (let i = 0; i < X.EXODUS.pulse; i++) w.tick({ server: w.s }) }
  pulse()
  assert.strictEqual(w.x().works.factory.got.beat || 0, 0)
  for (let i = 0; i < X.EXODUS.beat; i++) { assert.strictEqual(w.x().works.factory.stage, 1); bring(); pulse() }
  assert.strictEqual(w.x().works.factory.stage, 2)
  assert.strictEqual(slots[26].n, 5, 'only the parts are taken')
})

test('game: goods, ports, places, deeds and the town', () => {
  const w = world(), Y = w.Y
  Y.exodusChoose(w.s, w.p, 'trade', 'charter')
  Y.exodusDo(w.s, w.p, 'trade')
  assert.ok(said(w, 'e5_ex.other_world'))
  w.bag['dune:solari'] = 95
  ;['caladan', 'caladan', 'kaitain', 'salusa'].forEach(d => { w.level.dimension = 'dune:' + d; Y.exodusDo(w.s, w.p, 'trade') })
  assert.deepStrictEqual([w.x().works.trade.stage, w.bag['dune:solari']], [1, 5], 'one deposit on each world')
  w.level.dimension = Y.OPS_ARRAKIS
  Y.exodusDo(w.s, w.p, 'trade')
  assert.ok(said(w, 'e5_ex.not_yet'))
  w.tally.tender = 1
  Y.exodusDo(w.s, w.p, 'trade')
  assert.strictEqual(w.x().works.trade.stage, 2)
  Object.assign(w.bag, { 'dune:solari': 130, 'minecraft:paper': 500 })
  Y.exodusDo(w.s, w.p, 'trade')
  assert.strictEqual(w.bag['dune:solari'], 0)
  w.bag['dune:solari'] = 100
  Y.exodusDo(w.s, w.p, 'trade')
  assert.ok(said(w, 'e5_ex.plan_done.charter') && w.bag['dune:solari'] == 30 && w.given.length == 1)
  // the colony: from the state of the town at the first look
  Y.exodusChoose(w.s, w.p, 'colony', 'camp')
  ;[['white_bed', 16], ['smoker', 2], ['cauldron', 2], ['barrel', 4], ['lantern', 6]].forEach((b, row) => { for (let i = 0; i < b[1]; i++) w.put(i - 8, 64, row + 2, 'minecraft:' + b[0]) })
  Y.exodusDo(w.s, w.p, 'colony')
  assert.strictEqual(w.x().works.colony.stage, 1)
  w.town = null
  Y.exodusDo(w.s, w.p, 'colony')
  assert.ok(said(w, 'e5_ex.no_colony'))
  w.town = { id: 1, buildings: [{ type: 'residence', level: 2 }, { type: 'miner', level: 5 }] }
  Y.exodusDo(w.s, w.p, 'colony')
  assert.strictEqual(w.x().works.colony.stage, 1)
  w.town.buildings[0].level = 5
  Y.exodusDo(w.s, w.p, 'colony')
  assert.strictEqual(w.x().works.colony.stage, 2)
  // the places
  const v = world()
  v.Y.exodusChoose(v.s, v.p, 'trade', 'stores')
  ;['', 'sietch', 'sietch', 'fremen_ruins', 'alia_temple', 'harvester_wreck'].forEach(place => { v.place = place; v.Y.exodusDo(v.s, v.p, 'trade') })
  assert.strictEqual(v.x().works.trade.stage, 1)
  assert.ok(said(v, 'e5_ex.no_place') && said(v, 'e5_ex.place_known'))
  // a deed done before the stage opened does not count
  const u = world()
  u.tally.raid = 3
  u.Y.exodusChoose(u.s, u.p, 'arms', 'escort')
  u.Y.exodusDo(u.s, u.p, 'arms')
  assert.strictEqual(u.x().works.arms.stage, 0)
  u.tally.raid = 4
  u.Y.exodusDo(u.s, u.p, 'arms')
  assert.strictEqual(u.x().works.arms.stage, 1)
})

test('game: another plan looked at does not cost the deposits already paid', () => {
  const w = world(), Y = w.Y
  Y.exodusChoose(w.s, w.p, 'trade', 'charter')
  w.bag['dune:solari'] = 90
  ;['caladan', 'giedi'].forEach(d => { w.level.dimension = 'dune:' + d; Y.exodusDo(w.s, w.p, 'trade') })
  Y.exodusChoose(w.s, w.p, 'trade', 'stores')
  assert.deepStrictEqual(plain(w.x().works.trade.got), {}, 'the deposits are not signs')
  Y.exodusChoose(w.s, w.p, 'trade', 'charter')
  w.level.dimension = 'dune:caladan'
  Y.exodusDo(w.s, w.p, 'trade')
  assert.strictEqual(w.bag['dune:solari'], 30, 'a port is not paid twice')
  w.level.dimension = 'dune:kaitain'
  Y.exodusDo(w.s, w.p, 'trade')
  assert.deepStrictEqual([w.x().works.trade.stage, w.bag['dune:solari']], [1, 0])
})

test('game: the town of another player does not erase the growth of the first', () => {
  const w = worldAt('colony', 'camp', 1), mine = { id: 1, buildings: [{ type: 'residence', level: 2 }] }, other = { id: 2, buildings: [{ type: 'residence', level: 1 }] }
  const look = town => { w.town = town; w.do() }
  look(mine)
  mine.buildings[0].level = 4
  look(other)
  look(mine)
  assert.strictEqual(w.work().stage, 1)
  mine.buildings[0].level = 5
  look(mine)
  assert.strictEqual(w.work().stage, 2)
})

test('game: the same barrel shown again is not a new delivery', () => {
  const w = worldAt('factory', 'hull', 1), slots = barrel(w, 1, 64, 0)
  Object.keys(X.EXODUS_WORKS.factory.hull[1].parts).forEach((id, i) => { slots[i] = { id, n: 64 } })
  for (let i = 0; i < 5; i++) { w.do(); w.pulse() }
  assert.strictEqual(w.work().got.beat, 1)
})

test('game: the line waits while nobody is there to be paid', () => {
  const w = worldAt('factory', 'hull', 2), slots = barrel(w, 1, 64, 0)
  w.do()
  const x = plain(w.x())
  x.works.factory.got.beat = X.EXODUS.beat - 1
  w.store.dune_exodus = JSON.stringify(x)
  Object.keys(X.EXODUS_WORKS.factory.hull[2].parts).forEach((id, i) => { slots[i] = { id, n: 4 } })
  w.s.players = []
  w.pulse()
  assert.strictEqual(w.work().stage, 2)
  w.s.players = [w.p]
  w.pulse()
  assert.deepStrictEqual([w.work().stage, w.given.length], [3, 1])
})

test('game: a barrel the player may not open is not taken from', () => {
  const w = worldAt('factory', 'hull', 1)
  barrel(w, 1, 64, 0)
  w.claimed = true
  w.do()
  assert.ok(said(w, 'e5_ex.no_barrel') && !w.work().got.at)
  w.claimed = false
  let may = false
  w.colony = { getPermissions: () => ({ hasPermission: (p, what) => what == 'open' && may }) }
  w.do()
  assert.ok(!w.work().got.at)
  may = true
  w.do()
  assert.deepStrictEqual(plain(w.work().got.at), [1, 64, 0])
})

test('what the texts name is what counts: torches, a great battle on Enfeil', () => {
  ;['minecraft:torch', 'minecraft:wall_torch'].forEach(id => assert.strictEqual(X.exodusUse(id), 'light', id))
  ;[['trade', 'charter', 1], ['arms', 'escort', 0]].forEach(([work, plan, n]) => assert.ok(X.EXODUS_WORKS[work][plan][n].deeds.indexOf('battle_enfeil') >= 0, plan))
  assert.ok(!/sandbag/i.test(texts['dune.e5_ex.need.wall'] + texts['dune.e5_ex.stage.line.posts']), 'the sandbag of the pack cannot be placed')
})

test('game: a mission tells what it meets, the ships leave once, and another era is left alone', () => {
  const w = world(), Y = w.Y, run = (id, way) => X.opsStart(id, way, 1, 'standard', 1)
  Y.exodusPack(w.s, w.p, 'families')
  assert.ok(said(w, 'e5_ex.full'))
  Y.exodusPack(w.s, w.p, 'library')
  const keep = run('e5_keep', 'gammu')
  Y.exodusStart(w.s, keep)
  assert.ok(keep.flags.indexOf('thin') >= 0 && keep.flags.indexOf('library') >= 0)
  Y.exodusLeaves(w.s, keep)
  assert.strictEqual(w.x().saved, null)
  Y.exodusLeaves(w.s, run('e5_last', 'worm'))
  assert.ok(said(w, 'e5_ex.left') && said(w, 'e5_ex.saved.library') && w.cmds.length == 1)
  Y.exodusLeaves(w.s, run('e5_last', 'whirl'))
  assert.strictEqual(w.cmds.length, 1, 'the thanks come once')
  const spawn = tags => { const got = []; w.spawned({ entity: { level: { server: w.s }, getTags: () => ({ contains: t => tags.indexOf(t) >= 0 }), potionEffects: { add: id => got.push(id) } } }); return got }
  w.run = run('e5_captive', 'seize')
  assert.deepStrictEqual(spawn(['dop']), ['minecraft:speed'])
  assert.deepStrictEqual(spawn([]), [])
  assert.deepStrictEqual(spawn(['dop', 'dop_hurt']), [])
  w.run = null
  assert.deepStrictEqual(spawn(['dop']), [])
  w.era = 4
  const other = run('e5_keep', 'gammu')
  Y.exodusStart(w.s, other)
  assert.strictEqual(other.flags, undefined)
  const before = w.store.dune_exodus
  Y.exodusChoose(w.s, w.p, 'arms', 'line')
  Y.exodusDo(w.s, w.p, 'arms')
  assert.strictEqual(w.store.dune_exodus, before)
  assert.strictEqual(w.last(), 'e5_ex.none')
})

test('game: a new cycle keeps the goods that were given, once, and the card lists them', () => {
  const w = worldAt('colony', 'camp', 2), Y = w.Y, bread = 'minecraft:bread', potato = 'minecraft:baked_potato'
  w.bag = { [bread]: 20, [potato]: 32 }
  w.do()
  const x = w.x()
  x.works.trade = { plan: 'charter', stage: 0, got: { caladan: true }, kept: {} } // a deposit is not goods
  x.works.factory = { plan: 'hull', stage: 1, got: { beat: 4, at: [1, 65, 1], left: { 'create:iron_sheet': 9 } }, kept: {} }
  x.load = ['library']
  x.ways.e5_drill = 'see'
  w.store.dune_exodus = JSON.stringify(x)
  assert.ok(/exodusReset\(s\)/.test(src('dune_eras.js')), 'the new cycle calls it')
  Y.exodusReset(w.s)
  const goods = { [bread]: 20, [potato]: 32 }
  assert.deepStrictEqual(plain(w.x()), { ways: {}, works: {}, load: [], saved: null, spare: goods })
  Y.exodusReset(w.s) // not used in a whole cycle
  assert.deepStrictEqual(plain(w.x().spare), goods)
  w.told.length = 0
  Y.exodusCard(w.s, w.p)
  assert.ok(said(w, 'e6_dry.spare') && w.told.some(l => l.indexOf('  20 ') >= 0 && l.indexOf(bread) >= 0), 'the card lists them')
  // the next stage that asks for them takes them, once
  const y = w.x()
  y.works = { colony: { plan: 'camp', stage: 2, got: {}, kept: {} } }
  w.store.dune_exodus = JSON.stringify(y)
  w.do(); w.do()
  assert.deepStrictEqual([w.work().got[bread], w.work().got[potato], w.bag[bread]], [20, 32, 0])
  assert.deepStrictEqual(plain(w.x().spare), {})
  assert.strictEqual(w.told.filter(k => k == 'e6_dry.spare_used').length, 1)
  Object.assign(w.bag, { [bread]: 28, 'legendarysurvivaloverhaul:purified_water_bottle': 32 })
  w.do()
  assert.strictEqual(w.work().stage, 3)
  Y.exodusReset(w.s)
  assert.deepStrictEqual(plain(w.x().spare), {}, 'goods of a finished stage are spent')
})

test('texts: what the exodus says exists, in every language', () => {
  const need = []
  WORKS.forEach(work => {
    need.push('work.' + work)
    X.exodusPlans(work).forEach(plan => {
      need.push('plan.' + plan, 'pick.' + plan, 'about.' + plan, 'plan_done.' + plan)
      X.EXODUS_WORKS[work][plan].forEach(s => { need.push('stage.' + plan + '.' + s.id, 'do.' + s.kind); if (s.sky && s.sky != 'any') need.push('need.sky_' + s.sky) })
    })
  })
  Object.keys(X.EXODUS_CARGO).forEach(c => need.push('load.' + c, 'why.' + c, 'saved.' + c))
  ;(src('dune_exodus.js').match(/'e5_ex\.[a-z_.]*[a-z]'/g) || []).forEach(k => need.push(k.slice(7, -1)))
  fs.readdirSync(langs).forEach(f => {
    const t = JSON.parse(fs.readFileSync(path.join(langs, f), 'utf8'))
    need.forEach(k => assert.ok(t['dune.e5_ex.' + k], f + ' ' + k))
  })
})

test('what a choice opens is told', () => {
  const told = /const ERA_TOLD5 = \[(.*)\]/.exec(src('dune_eras.js'))[1].match(/\w+/g), deeds = []
  mine.forEach(id => Object.keys(X.OPS[id].deeds || {}).forEach(w => { if (deeds.indexOf(X.OPS[id].deeds[w]) < 0) deeds.push(X.OPS[id].deeds[w]) }))
  assert.deepStrictEqual(told.sort(), deeds.sort())
  told.forEach(d => assert.ok(texts['dune.e5_told.' + d], d))
  mine.forEach(id => { const c = X.CHAPTERS.filter(x => x.parts.indexOf(id) >= 0)[0]; Object.keys(c.voices[id]).forEach(st => assert.ok(texts['dune.era.line.' + id + '.' + st] && texts['dune.era.who.' + c.voices[id][st]], id + ' ' + st)) })
})

console.log('era 5: ' + count + ' tests passed, ' + paths + ' campaigns, ' + Object.keys(courses).length + ' different courses')
