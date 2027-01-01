// The sixth era (dune_story_c8.js), the New Desert (dune_dry*.js) and Junction (dune_junction*.js), played as campaigns: node tools/test_era6.js
// Whatever the group chooses, builds, carries, skips or loses, a mission is open and the era can end; then the game side on false servers.
// How each mission is played, step by step, is in test_story.js.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const root = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const src = name => fs.readFileSync(path.join(root, name), 'utf8').replace(/\r/g, '')
const stories = fs.readdirSync(root).filter(f => /^dune_story_.*\.js$/.test(f)).sort()
const RULES = ['dune_war_engine.js', 'dune_front_engine.js', 'dune_battle_engine.js', 'dune_eras_engine.js', 'dune_ops_engine.js', 'dune_exodus_engine.js', 'dune_dry_engine.js', 'dune_junction_engine.js']
const X = vm.createContext({ Math, Object, JSON })
vm.runInContext(RULES.concat(stories).map(src).join('\n') + `
;Object.assign(this, { eraReady, opsNow, opsRow, opsGuards, ERAS, ERA_DEEDS, ERA_LAST, CHAPTERS, OPS, OPS_PLACES, OPS_SCENES, EXODUS, exodusDeeds, exodusUse,
  DRY, DRY_WORKS, DRY_WIDENS, DRY_EVENTS, DRY_COLUMNS, DRY_PAST, dryAnswer, dryAnswers, dryPlans, dryDone, dryHas, dryRoom, dryCost, dryTurns6, JN, jnState, jnTakes, jnEarned,
  battleNeeds, battleScale, battleArmy, battleFinish, battleCap, battleStep, battleKill, battleHurt, battleSilence, battleDefuse })`, X)

let count = 0
const test = (name, fn) => { try { fn() } catch (err) { err.message = name + ': ' + err.message; throw err } count++ }
const plain = x => JSON.parse(JSON.stringify(x))
const T0 = 1e12, ERA = 6
const MAIN = ['e6_grove', 'e6_stones', 'e6_gammu', 'e6_junction', 'e6_murbella'], FREE = ['e6_ring', 'e6_exiles', 'e6_cage', 'e6_scytale', 'e6_memories', 'm6_futars', 'm6_streggi', 'm6_handlers', 'n6_weather', 'n6_rabbi', 'n6_orders', 'p6_lampadas', 'p6_desert', 'q6_stone', 'q6_web', 'r6_watch', 'r6_niushe', 'wx_embassy', 'wx_bandalong']
const OWN = { course: 'clean', chase: 'quick', ambush: 'clean', press: 'clean', dome: 'quick', gale: 'clean', survey: 'clean' }
const ENDS = { join: 'e6_joined', split: 'e6_war' }
const mine = Object.keys(X.OPS).filter(id => X.OPS[id].era == ERA)
const langs = path.join(root, '..', 'assets', 'dune', 'lang')
const texts = JSON.parse(fs.readFileSync(path.join(langs, 'en_us.json'), 'utf8'))
const ways = id => Object.keys(X.OPS[id].ways)
const WORKS = Object.keys(X.DRY_WORKS)
const WIDE = { factory: 'mirrors', colony: 'moving', trade: 'stones', arms: 'catchers' }
const CARE = { factory: 'canals', colony: 'orchard', trade: 'memory', arms: 'watch' }
const MIXED = { factory: 'mirrors', colony: 'orchard', trade: 'stones', arms: 'watch' }
const PAST = Object.assign({}, X.DRY_PAST)
const allSteps = id => ways(id).reduce((all, w) => all.concat(X.OPS[id].ways[w], ((X.OPS[id].turns || {})[w] || []).map(t => t.step).filter(Boolean)), [])

// A group in the sixth era: what the scripts keep, and what they do around a mission
function group(past, old) {
  const g = { st: Object.assign(X.erasNew(), { era: ERA, completed: 5 }), done: {}, x: X.dryState(''), past: past || {}, old: old || {}, junction: '' }
  g.facts = () => X.eraFacts(g.done, g.st.tally)
  g.open = () => mine.filter(id => X.eraGate(g.st, id, g.done))
  g.todo = () => g.open().filter(id => !g.done[id] && FREE.indexOf(id) < 0)
  g.restart = () => { g.st = X.erasState(JSON.stringify(g.st)); g.done = plain(g.done); g.x = X.dryState(JSON.stringify(g.x)) }
  g.build = (plans, stages) => Object.keys(plans).forEach(work => {
    assert.ok(X.dryPick(g.x, work, plans[work]))
    for (let i = 0; i < stages; i++) { assert.ok(X.dryStage(g.x, work)); X.dryNext(g.x, work) }
  })
  g.win = (id, way) => {
    assert.ok(g.open().indexOf(id) >= 0, id + ' is closed')
    const run = X.opsStart(id, way, 1, 'standard', 1)
    run.flags = X.dryFlags(g.x, g.st.era, g.past, g.old, g.junction)
    const steps = X.opsSteps(run)
    steps.forEach(step => {
      assert.strictEqual(X.opsNow(run), step)
      assert.strictEqual(X.opsNow(plain(run)).id, step.id, 'the same step after a restart')
      X.opsNext(run)
    })
    assert.strictEqual(run.state, 'won', id + ' ' + way)
    const first = !g.done[id], deed = (X.OPS[id].deeds || {})[way]
    g.done[id] = true
    g.st.tally.mission = (g.st.tally.mission || 0) + 1
    if (first && deed) g.st.tally[deed] = (g.st.tally[deed] || 0) + 1
    if (first) g.x.ways[id] = way
    g.restart()
    return steps
  }
  g.council = go => {
    assert.ok(X.eraOpen(g.st, g.facts(), T0), 'the council does not open')
    g.restart()
    const asked = g.st.vote.questions.map(q => q.id)
    g.goes = plain((g.st.vote.questions.filter(q => q.id == 'go')[0] || {}).options || [])
    g.st.vote.questions.forEach(q => X.eraVote(g.st, 'a', q.id, q.id == 'go' ? go : q.options[0]))
    const out = X.eraClose(g.st, g.facts())
    if (out == 'cycle') { g.done = {}; X.eraBegin(g.st, X.eraFacts(g.done, g.st.tally)); g.x = X.dryState('') }
    g.restart()
    return { out, asked }
  }
  return g
}

test('the era is closed before its time, and opens on one mission of the story and its free ones', () => {
  const g = group()
  assert.deepStrictEqual(g.open().sort(), FREE.concat('e6_grove').sort())
  g.st.era = 5
  assert.strictEqual(g.open().length, 0)
  assert.deepStrictEqual(mine.slice().sort(), MAIN.concat(FREE, 'e6_joined', 'e6_war').sort())
})

let paths = 0
const courses = {}
const BUILT = [[{}, 0, 0], [WIDE, 3, 4], [CARE, 3, 1], [MIXED, 3, 2], [MIXED, 1, 1]]
const LIVES = [[{}, {}], [PAST, { saved: ['trout', 'veterans'], ways: { e5_drill: 'see' } }]]
test('every path ends: 5 choices, 2 ways to end, 5 deserts, 2 pasts', () => {
  ways('e6_grove').forEach(a => ways('e6_stones').forEach(b => ways('e6_gammu').forEach(c => ways('e6_junction').forEach(d => Object.keys(ENDS).forEach(e => ways(ENDS[e]).forEach(f => BUILT.forEach((built, n) => LIVES.forEach((life, l) => {
    const g = group(life[0], life[1]), way = { e6_grove: a, e6_stones: b, e6_gammu: c, e6_junction: d, e6_murbella: e }, seen = []
    if (n % 2) FREE.forEach((id, i) => g.win(id, ways(id)[(n + i + l) % 2]))
    g.build(built[0], built[1])
    if (built[2]) g.x.site = { id: 1, x: 500, z: 500, n: 0 }
    for (let i = 0; i < built[2]; i++) if (X.dryCatch(g.x, 'a')) X.drySettle(g.x, 'a')
    if (l) g.junction = 'won'
    MAIN.forEach(id => {
      assert.deepStrictEqual(g.todo(), [id], 'the story offers one next mission')
      assert.ok(!X.eraReady(g.st, g.facts()), 'the end is not there yet')
      seen.push(g.win(id, way[id]).map(s => s.id).join())
    })
    assert.deepStrictEqual(g.todo(), [ENDS[e]])
    seen.push(g.win(ENDS[e], f).map(s => s.id).join())
    assert.ok(X.eraReady(g.st, g.facts()))
    const end = g.council('cycle')
    assert.strictEqual(end.out, 'cycle')
    assert.ok(g.goes.indexOf('yes') < 0, 'there is no seventh era')
    assert.ok(end.asked.indexOf('orders') < 0 && end.asked.indexOf('worms') < 0, 'a deed is not asked again')
    const hinges = { orders: e == 'join' ? 'joined' : 'war', worms: f == 'home' ? 'home' : 'scattered' }
    assert.deepStrictEqual(plain(g.st.past[g.st.past.length - 1].hinges), hinges)
    assert.deepStrictEqual(plain(X.eraEpilogue(g.st.past)), ['e6_end.open', 'e6_end.orders.' + hinges.orders, 'e6_end.worms.' + hinges.worms, 'e6_end.close'])
    assert.deepStrictEqual([g.st.era, g.st.cycle], [1, 2])
    courses[seen.join('|')] = true
    paths++
  }))))))))
  assert.strictEqual(paths, 640)
  assert.ok(Object.keys(courses).length > 300, Object.keys(courses).length + ' courses')
})

test('the last words: the great choices of this cycle only, in their order', () => {
  const page = (cycle, era, hinges) => ({ cycle, era, hinges })
  const past = [page(1, 3, { desert: 'kept' }), page(1, 6, { orders: 'war', worms: 'home' }), page(2, 5, { rakis: 'saved' }), page(2, 6, { orders: 'joined', worms: 'scattered' })]
  assert.deepStrictEqual(plain(X.eraEpilogue(past)), ['e6_end.open', 'e6_end.rakis.saved', 'e6_end.orders.joined', 'e6_end.worms.scattered', 'e6_end.close'])
  assert.deepStrictEqual(plain(X.eraEpilogue([])), ['e6_end.open', 'e6_end.close'])
  X.ERA_LAST.forEach(l => { const h = X.ERAS.filter(e => e.n == l[1])[0].hinges.filter(q => q.id == l[0])[0]; h.options.forEach(o => assert.ok(texts['dune.e6_end.' + l[0] + '.' + o], l[0] + '.' + o)) })
  assert.ok(texts['dune.e6_end.open'] && texts['dune.e6_end.close'])
})

test('without a mission: worms, hunters and the battle of Junction end the era, and the council settles both questions', () => {
  const g = group()
  Object.assign(g.st.tally, { warden: 2, battle_junction: 1 })
  assert.ok(X.eraReady(g.st, g.facts()))
  const end = g.council('cycle')
  assert.ok(end.asked.indexOf('orders') >= 0 && end.asked.indexOf('worms') >= 0)
  assert.deepStrictEqual(plain(g.st.past[0].hinges), { orders: 'joined', worms: 'home' })
})

test('the group may stay, and play the rest', () => {
  const g = group()
  MAIN.forEach(id => g.win(id, ways(id)[0]))
  g.win('e6_joined', 'home')
  assert.strictEqual(g.council('no').out, 'stay')
  assert.strictEqual(g.st.era, ERA)
  FREE.forEach(id => g.win(id, ways(id)[0]))
})

test('the fifth era leads here', () => {
  const g = group()
  g.st.era = 5; g.st.completed = 4
  Object.assign(g.st.tally, { mission: 3, warden: 2, battle_arrakeen: 1, c7leave: 1, c7stand: 1 })
  assert.strictEqual(g.council('yes').out, 'next')
  assert.strictEqual(g.st.era, ERA)
  assert.ok(g.open().indexOf('e6_grove') >= 0)
})

const PLANS = Object.values(WIDE).concat(Object.values(CARE))
const FLAGS = PLANS.concat(['frail', 'worms', 'junction', 'old.trout', 'old.veterans', 'old.see'], Object.keys(PAST).map(h => 'past.' + h))
const used = {}
test('turns: every flag exists, has its text, and changes a real step', () => {
  const order = MAIN.concat('e6_joined', 'e6_war')
  mine.forEach(id => Object.keys(X.OPS[id].turns || {}).forEach(w => {
    const base = X.OPS[id].ways[w].map(s => s.id), own = {}
    X.OPS[id].turns[w].forEach(t => {
      const [op, way] = t.when.split('.')
      used[t.when] = true
      // share.<role>: a group served in this very mission (dune_story_n0.js), told on the spot
      if (op == 'spy') assert.ok(['guards', 'road', 'stores'].indexOf(way) >= 0 && X.OPS[id].ways[w][0].kind == 'spy', id + ' ' + t.when) // the camp watched first (dune_story_p0.js)
      else if (OWN[op]) assert.ok(way == OWN[op] && X.OPS[id].ways[w][0].kind == op, id + ' ' + t.when) // the act just played (dune_story_q0.js, dune_story_r0.js)
      else if (op == 'share') assert.ok(['smiths', 'bearers', 'scouts'].indexOf(way) >= 0 && X.OPS[id].ways[w].some(x => x.kind == 'share'), id + ' ' + t.when)
      else if (FLAGS.indexOf(t.when) < 0) assert.ok(X.OPS[op] && X.OPS[op].ways[way] && (FREE.indexOf(op) >= 0 || FREE.indexOf(id) >= 0 || order.indexOf(op) < order.indexOf(id)), id + ' ' + t.when)
      if (op != 'share' && op != 'spy' && !OWN[op]) assert.ok(texts['dune.e6_flag.' + t.when.replace('.', '_')], t.when)
      assert.ok(base.indexOf(t.at || t.before) >= 0, id + ' ' + w + ' ' + (t.at || t.before))
      assert.ok(!(t.at && t.before))
      if (!t.step) return assert.ok(t.at)
      assert.ok((op == 'share' || op == 'spy' || OWN[op] ? t.step.id == t.at : base.indexOf(t.step.id) < 0) && !own[t.step.id], id + ' ' + t.step.id + ': a new step has its own name')
      own[t.step.id] = true
      if (['clear', 'hold', 'calm'].indexOf(t.step.kind) >= 0) assert.ok(t.step.troops.length && t.step.guards)
    })
  }))
  FLAGS.forEach(f => assert.ok(used[f], f + ' changes nothing'))
  // each way of each mission before the last ones is met again somewhere, but for the two that open the last chapters
  MAIN.concat(FREE).filter(id => id != 'e6_murbella' && !/^([mnpqr]6|wx)_/.test(id)).forEach(id => assert.ok(ways(id).some(w => used[id + '.' + w]), id + ' is never met again'))
  Object.keys(texts).filter(k => k.indexOf('dune.e6_flag.') == 0).forEach(k => assert.ok(Object.keys(used).some(f => 'dune.e6_flag.' + f.replace('.', '_') == k), k))
})

test('any set of flags leaves a mission that can be played, with the four tastes and without a hole', () => {
  let made = 0
  const holes = [], rival = {}
  WORKS.forEach(work => { const [a, b] = X.dryPlans(work); rival[a] = b; rival[b] = a })
  mine.forEach(id => ways(id).forEach(w => {
    const whens = Array.from(new Set(((X.OPS[id].turns || {})[w] || []).map(t => t.when)))
    for (let mask = 0; mask < 1 << whens.length; mask++) {
      const flags = whens.filter((x, i) => mask >> i & 1)
      if (flags.some(a => flags.indexOf(rival[a]) >= 0 || flags.some(b => a != b && /^e6_/.test(a) && a.split('.')[0] == b.split('.')[0]))) continue
      const steps = X.opsSteps({ id, way: w, flags })
      if (steps.length < 4 || steps.length > 9 || !steps.every(s => s && s.min > 0)) holes.push([id, w, flags, steps.length].join(' '))
      assert.strictEqual(new Set(steps.map(s => s.id)).size, steps.length)
      ;['builder', 'explorer', 'fighter', 'colony'].forEach(r => { if (!steps.some(s => s.roles.indexOf(r) >= 0)) holes.push([id, w, flags, r].join(' ')) })
      made++
    }
  }))
  assert.deepStrictEqual(holes, [])
  assert.ok(made > 80, made)
})

test('places and soldiers: every place exists, never more than 120, more for more players', () => {
  mine.forEach(id => allSteps(id).forEach(s => {
    [s.place, s.from].filter(Boolean).forEach(p => assert.ok(X.OPS_PLACES[p] ? ['wallach', 'wallach_ix', 'caladan', 'kaitain', 'giedi'].indexOf(X.OPS_PLACES[p].planet) >= 0 : /^(sietch|village|temple|quarter|school)$/.test(p), id + ' ' + p + ' ' + (X.OPS_PLACES[p] || {}).planet))
    if (!s.guards) return
    const one = X.opsGuards(s, 1, 'standard'), many = X.opsGuards(s, 8, 'hard')
    assert.ok(one > 0 && many > one && many <= 120, id + ' ' + s.id + ' ' + many)
  }))
})

test('voices: every one speaks in a real step', () => {
  X.CHAPTERS.filter(c => c.era == ERA).forEach(c => Object.keys(c.voices || {}).forEach(id => {
    assert.ok(c.parts.indexOf(id) >= 0, id)
    const steps = allSteps(id).map(s => s.id)
    Object.keys(c.voices[id]).forEach(st => { assert.ok(steps.indexOf(st) >= 0, id + ' ' + st); assert.ok(texts['dune.era.line.' + id + '.' + st] && texts['dune.era.who.' + c.voices[id][st]], id + ' ' + st + ' ' + c.voices[id][st]) })
  }))
})

test('texts of the missions exist', () => {
  mine.forEach(id => {
    ;['name', 'about'].concat(ways(id).map(w => 'way.' + w), allSteps(id).map(s => 'step.' + s.id)).forEach(k => assert.ok(texts['dune.op.' + id + '.' + k], id + ' ' + k))
  })
})

// ---------- the New Desert: rules ----------
test('works: one plan of two, open to change only before its first stage', () => {
  WORKS.forEach(work => {
    const [a, b] = X.dryPlans(work), x = X.dryState('')
    assert.strictEqual(X.dryPlans(work).length, 2)
    assert.ok((X.DRY_WIDENS.indexOf(a) >= 0) != (X.DRY_WIDENS.indexOf(b) >= 0), work)
    assert.ok(X.dryPick(x, work, a) && !X.dryPick(x, work, a) && X.dryPick(x, work, b) && X.dryPick(x, work, a))
    assert.strictEqual(X.dryNext(x, work), 'stage')
    assert.ok(!X.dryPick(x, work, b), 'the other plan is closed')
    X.dryNext(x, work)
    assert.strictEqual(X.dryNext(x, work), 'plan')
    assert.ok(X.dryStage(x, work) === null && X.dryDone(x, work) && X.dryHas(x, a) && !X.dryHas(x, b))
  })
  assert.ok(!X.dryPick(X.dryState(''), 'nothing', 'mirrors') && !X.dryPick(X.dryState(''), 'factory', 'orchard'))
})

test('the size of the desert: a choice between room and care', () => {
  const of = (plans, n) => { const g = group(); g.build(plans, n); return X.dryTotals(g.x) }
  const none = of({}, 0), wide = of(WIDE, 3), care = of(CARE, 3), mixed = of(MIXED, 3)
  assert.deepStrictEqual([none.radius, none.room, none.care], [X.DRY.small, 1, 1])
  assert.deepStrictEqual([wide.radius, wide.room, wide.care], [X.DRY.wide, X.DRY.worms, 1])
  assert.ok(care.radius == X.DRY.small && care.room == 1 && care.care > X.DRY.worms)
  assert.ok(mixed.room >= 3 && mixed.care >= 4, 'one of each keeps its worms alive')
  // the columns: no double, from the middle outwards, the whole circle
  assert.strictEqual(new Set(X.DRY_COLUMNS.map(c => c.join())).size, X.DRY_COLUMNS.length)
  assert.strictEqual(X.dryWant(X.DRY.wide), X.DRY_COLUMNS.length)
  ;[0, 16, 21, 48].forEach(r => assert.strictEqual(X.dryWant(r), X.DRY_COLUMNS.filter(c => c[0] * c[0] + c[1] * c[1] <= r * r).length))
})

test('the ground: only what nature put there, never beside the work of a player', () => {
  const g = 'minecraft:grass_block', d = 'minecraft:dirt', air = 'minecraft:air', near = [g, g, g, g]
  assert.strictEqual(X.dryTurns(g, air, d, near), 'sand')
  assert.strictEqual(X.dryTurns(g, 'minecraft:short_grass', d, near), 'both')
  ;[['minecraft:oak_planks', air, d, near], [g, 'minecraft:torch', d, near], [g, 'minecraft:wheat', d, near], [g, air, air, near], [g, air, 'minecraft:chest', near],
    [g, air, d, [g, g, g, 'minecraft:oak_planks']], ['minecraft:farmland', air, d, near], ['minecraft:chest', air, d, near], ['minecraft:water', air, d, near], [g, 'minecraft:oak_sapling', d, near]]
    .forEach(c => assert.strictEqual(X.dryTurns.apply(null, c), '', c.slice(0, 3).join(' ')))
  const s = (n, water, home) => Array.from({ length: 100 }, (x, i) => ({ water: i < n && water, home: i < n && home }))
  assert.strictEqual(X.dryRefuses(s(0), 1000), '')
  assert.strictEqual(X.dryRefuses(s(0), 20), 'port')
  assert.strictEqual(X.dryRefuses(s(1, false, true), 1000), 'home')
  assert.strictEqual(X.dryRefuses(s(30, true), 1000), 'water')
})

test('worms: room, one tank a player, death of the carrier, a tank taken over', () => {
  const x = X.dryState('')
  assert.ok(!X.dryCatch(x, 'a'), 'no desert, no worm')
  x.site = { id: 1, x: 0, z: 0, n: 0 }
  assert.ok(X.dryCatch(x, 'a') && !X.dryCatch(x, 'a') && !X.dryCatch(x, 'b'), 'room for one')
  assert.strictEqual(X.drySettle(x, 'b'), null)
  assert.ok(!X.dryTake(x, 'b', ['a', 'b']), 'its carrier is there')
  assert.ok(X.dryDrop(x, 'a') && !X.dryDrop(x, 'a'))
  assert.ok(X.dryTake(x, 'b', ['a', 'b']) && !X.dryTake(x, 'b', ['a', 'b']))
  assert.ok(X.dryTake(x, 'c', ['c']), 'b has left the server')
  assert.strictEqual(X.drySettle(x, 'c').id, 1)
  assert.ok(x.tanks.length == 0 && x.worms.length == 1 && X.dryRoom(x) == 0)
})

// answer(event) -> an answer, or '' to leave the question alone
function live(plans, worms, days, answer, tend) {
  const g = group(), out = { dead: 0, solari: 0, spice: 0, events: {} }
  g.build(plans, 3)
  g.x.site = { id: 1, x: 0, z: 0, n: 0 }
  for (let i = 0; i < worms; i++) if (X.dryCatch(g.x, 'a')) X.drySettle(g.x, 'a')
  out.had = g.x.worms.length
  for (let day = 1; day <= days; day++) {
    const d = X.dryDay(g.x, day)
    assert.deepStrictEqual(plain(X.dryDay(g.x, day)), { dead: 0, event: '', late: '' }, 'a day comes once')
    out.dead += d.dead
    if (d.event) {
      out.events[d.event] = true
      const a = answer && answer(d.event)
      if (a) { const r = X.dryApply(g.x, d.event, a); out.dead += r.dead; out.solari += r.solari }
    }
    out.spice += X.dryHarvest(g.x, day)
    assert.strictEqual(X.dryHarvest(g.x, day), 0, 'spice once a day')
    if (tend) X.dryTend(g.x, day)
  }
  out.left = g.x.worms.length
  out.x = g.x
  return out
}
test('a season: care keeps the worms, a wide desert without care loses them, a neglected one too', () => {
  const good = e => ({ rain: 'burn', stray: 'drum', buyer: 'refuse', hunters: 'guard', children: 'water' })[e]
  const cared = live(MIXED, 4, 40, good, true)
  assert.ok(cared.left == cared.had && cared.had >= 3 && cared.dead == 0, JSON.stringify([cared.had, cared.left]))
  assert.strictEqual(Object.keys(cared.events).length, Object.keys(X.DRY_EVENTS).length, 'every question comes')
  const wide = live(WIDE, 4, 40, good, false)
  assert.ok(wide.had == 4 && wide.left < 3 && wide.left >= 1, 'the care of one worm keeps one: ' + wide.left)
  const none = live({}, 1, 40, () => '', false)
  assert.ok(none.left <= 1)
  // a dead worm leaves trout, and the desert can grow by it, up to a limit
  assert.ok(wide.x.trout >= 1 && X.dryTotals(wide.x).reach <= X.DRY.full)
  // an empty desert goes on, with nothing asked
  const empty = live({}, 0, 20, good, false)
  assert.ok(empty.dead == 0 && Object.keys(empty.events).length == 0)
  // small gains: the worms are kept for the story, not for the solari
  assert.ok(cared.spice / 40 <= X.DRY.worms * X.DRY.spice)
})

test('answers: two each, free for those who built for it, sold once, late never closes anything', () => {
  Object.keys(X.DRY_EVENTS).forEach(id => {
    assert.strictEqual(X.dryAnswers(id).length, 2, id)
    X.dryAnswers(id).forEach(a => {
      const free = X.dryAnswer(id, a).free
      if (!free) return
      assert.ok(PLANS.indexOf(free) >= 0)
      const g = group()
      const before = plain(X.dryCost(g.x, id, a))
      g.build({ [WORKS.filter(w => X.dryPlans(w).indexOf(free) >= 0)[0]]: free }, 3)
      assert.strictEqual(X.dryCost(g.x, id, a).length, 0)
      assert.ok(before.length || X.dryAnswer(id, a).worm, 'the plan spares something')
    })
    const g = group()
    g.x.day = 1
    g.x.event = { id, day: 1 }
    g.x.worms = [{ id: 1, hp: 3 }]
    const out = X.dryDay(g.x, 3)
    assert.ok(out.late == id && g.x.worms.length <= 1, id)
  })
  const g = group()
  g.x.worms = [{ id: 1, hp: 3 }]
  assert.strictEqual(X.dryApply(g.x, 'buyer', 'sell').solari, 120)
  assert.strictEqual(X.dryApply(g.x, 'buyer', 'sell').solari, 0, 'no worm, no solari')
})

test('neutral in every other era, whatever is left in its state', () => {
  const g = group(PAST, { saved: ['trout', 'veterans'], ways: { e5_drill: 'see' } })
  g.build(MIXED, 3)
  g.x.worms = [{ id: 1, hp: 3 }]
  ;[1, 2, 3, 4, 5].forEach(era => assert.strictEqual(X.dryFlags(g.x, era, PAST, g.old, 'won').length, 0))
  assert.ok(X.dryFlags(g.x, 6, PAST, g.old, 'won').length > 10)
})

test('deeds and goods that the works ask for exist', () => {
  const engine = src('dune_eras_engine.js'), startup = path.join(root, '..', 'startup_scripts')
  const all = fs.readdirSync(root).filter(f => /\.js$/.test(f) && !/^dune_(dry|junction)/.test(f)).map(src).join('\n') + fs.readdirSync(startup).filter(f => /\.js$/.test(f)).map(f => fs.readFileSync(path.join(startup, f), 'utf8')).join('\n')
  const goods = []
  WORKS.forEach(work => X.dryPlans(work).forEach(plan => {
    assert.strictEqual(X.DRY_WORKS[work][plan].length, 3)
    X.DRY_WORKS[work][plan].forEach(s => {
      ;(s.deeds || []).forEach(d => assert.ok(X.ERA_DEEDS.indexOf(d) >= 0 || engine.indexOf("'" + d + "'") >= 0, plan + ' ' + d))
      Object.keys(s.parts || {}).concat((s.items || []).map(i => i[0])).forEach(id => goods.push(id))
    })
  }))
  Object.values(X.DRY_EVENTS).forEach(e => Object.values(e).forEach(a => (a.cost || []).forEach(c => goods.push(c[0]))))
  const lost = Array.from(new Set(goods)).filter(id => !/^minecraft:/.test(id) && all.indexOf(id) < 0 && all.indexOf("'" + id.split(':')[1] + "'") < 0)
  assert.deepStrictEqual(lost, [])
})

// ---------- Junction: rules ----------
const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647
// kind: full, half (of the goods and men), lazy (goods, no company), dry (nothing at all)
function junction(n, kind, seed, gammu) {
  const need = X.battleNeeds(n, 'standard'), x = X.jnState(''), rnd = seeded(seed * 31 + n), part = { full: 1, half: 0.5, lazy: 1, dry: 0 }[kind]
  Object.keys(need).forEach(k => { x.stock[k] = Math.floor(need[k] * part) })
  x.raised = Math.round(X.battleScale(n).raise * ({ full: 1, half: 0.5 }[kind] || 0))
  const run = X.jnBegin(x, n, n, 'standard', gammu ? { e6_gammu: gammu } : {}, seed * 977 + 13), b = run.b
  assert.ok(Object.keys(x.stock).length == 0 && x.raised == 0, 'the goods go with the army')
  assert.ok(b.army <= 1e4)
  for (let guard = 0; !b.result && guard < 400; guard++) {
    X.battleStep(b)
    for (let i = 0; i < 3; i++) b.sectors[i].players = 0
    for (let p = 0; p < n; p++) {
      const i = (p + Math.floor(b.t / 300)) % 3
      b.sectors[i].players++
      if (rnd() < 0.15) X.battleKill(b, i)
      if (b.boss && rnd() < 0.5) X.battleHurt(b, 8)
    }
    if (b.phase == 'guns' && rnd() < 0.03 * Math.min(2, n)) X.battleSilence(b)
    if (b.charges.length && rnd() < 0.12 * Math.min(3, n)) X.battleDefuse(b)
  }
  return { x, run, b }
}
// the trap: how: 'aimed' lifts the companies that the Weapon aims at first, 'any' lifts in order, 'none' watches
function trapped(r, how) {
  X.jnTrap(r.run)
  let share = -1
  for (let t = 0; share < 0 && t < 200; t++) {
    X.jnTrapStep(r.run).forEach(e => { if (e[0] == 'end') share = e[1] })
    if (how == 'none' || share >= 0) continue
    let list = r.b.companies.filter(c => c.n > 0 && c.sector < 3)
    if (how == 'aimed') list = list.sort((a, b) => (b.sector == r.run.trap.at) - (a.sector == r.run.trap.at) || b.n - a.n)
    if (list.length) X.jnLift(r.run, list[0].id)
  }
  return share
}
test('Junction: lost without soldiers or goods, a gamble half prepared, won by those who prepare; the feint helps', () => {
  const rate = (n, kind, gammu) => { let won = 0, long = 0; for (let s = 1; s <= 100; s++) { const r = junction(n, kind, s, gammu); assert.ok(r.b.result == 'won' || r.b.result == 'lost'); if (r.b.result == 'won') won++; long = Math.max(long, r.b.t / 60) } assert.ok(long <= 45, long); return won / 100 }
  ;[1, 4, 8].forEach(n => {
    const full = rate(n, 'full', 'feint'), quiet = rate(n, 'full', 'quiet'), bare = rate(n, 'full'), half = rate(n, 'half', 'feint'), lazy = rate(n, 'lazy', 'feint'), dry = rate(n, 'dry', 'feint')
    console.log(`Junction, ${n} players: prepared ${full} (feint) ${quiet} (quiet) ${bare} (neither), half ${half}, no company ${lazy}, bare-handed ${dry}`)
    assert.ok(full >= 0.85 && quiet >= 0.85 && lazy <= 0.25 && dry <= 0.1 && half < full, [n, full, quiet, half, lazy, dry].join(' '))
  })
})

test('the trap: whoever watches loses the army, whoever calls the ships saves more than half of it', () => {
  ;[1, 4, 8].forEach(n => {
    const mean = how => { let sum = 0, k = 0; for (let s = 1; k < 25 && s < 120; s++) { const r = junction(n, 'full', s, 'feint'); if (r.b.result != 'won') continue; sum += trapped(r, how); k++ } return sum / k }
    const none = mean('none'), any = mean('any'), aimed = mean('aimed')
    console.log(`The Weapon, ${n} players: share saved ${none.toFixed(2)} (nothing done), ${any.toFixed(2)} (any order), ${aimed.toFixed(2)} (the aimed first)`)
    assert.ok(none < 0.45 && aimed >= 0.5 && aimed >= any - 0.02, [n, none, any, aimed].join(' '))
  })
})

test('Junction: the end pays once, the goods that are left come back, the best result is kept', () => {
  const r = junction(4, 'full', 3, 'feint')
  r.b.result = 'won'
  const pay = X.jnClose(r.x, 0.8)
  assert.ok(pay > 0 && pay <= X.JN.pay && r.x.run === null && r.x.last == 'won' && r.x.saved == 80)
  assert.strictEqual(X.jnState(JSON.stringify(r.x)).saved, 80)
  X.jnBegin(r.x, 1, 1, 'standard', {}, 5).b.result = 'won'
  assert.ok(X.jnClose(r.x, 0.2) < pay && r.x.last == 'cut' && r.x.saved == 80)
  assert.ok(r.x.done.battle == 1 && r.x.done['battle|army_cut'] == 2 && !r.x.lost, 'the play log reads the end')
  X.jnBegin(r.x, 1, 1, 'standard', {}, 5).b.result = 'lost'
  assert.strictEqual(X.jnClose(r.x, 0), 0)
  assert.strictEqual(r.x.last, 'lost')
  assert.strictEqual(r.x.lost.battle, 3)
  assert.strictEqual(X.jnTakes({ a: 5 }, { a: 8 }, 'a', 10), 3)
  assert.strictEqual(X.jnTakes({ a: 9 }, { a: 8 }, 'a', 10), 0)
  const flat = Array.from({ length: 50 }, () => ({ y: 64 }))
  assert.strictEqual(X.jnRefuses(flat, 1000), '')
  assert.strictEqual(X.jnRefuses(flat.map((c, i) => ({ y: 64 + i })), 1000), 'steep')
  assert.strictEqual(X.jnRefuses(flat.concat({ y: 64, home: true }), 1000), 'home')
})

// ---------- the game side, on a false server: ground, soldiers, bags, messages. A restart is a second boot on the same world ----------
const GROUND = 64, PORT = 400
class Tags {
  constructor(list) { this.set = new Set(list) }
  contains(t) { return this.set.has(t) }
  isEmpty() { return this.set.size == 0 }
}
function makeWorld() {
  const w = { era: ERA, blocks: {}, data: {}, entities: [], players: [], tick: 0, view: 200, day: 1, bad: [], told: [], said: [], cmds: [], claims: {}, halls: {}, deeds: [], placed: 0, war: {}, ops: {}, ms: 20 }
  w.loaded = (x, z) => w.players.some(p => Math.hypot(p.x - (x >> 4) * 16 - 8, p.z - (z >> 4) * 16 - 8) <= w.view) // by whole chunks
  w.at = (x, y, z) => w.blocks[[x, y, z]] || (y > GROUND ? 'minecraft:air' : y == GROUND ? 'minecraft:grass_block' : 'minecraft:dirt')
  w.put = (x, y, z, id) => { if (id == (y > GROUND ? 'minecraft:air' : y == GROUND ? 'minecraft:grass_block' : 'minecraft:dirt')) delete w.blocks[[x, y, z]]; else w.blocks[[x, y, z]] = id }
  w.sand = () => Object.values(w.blocks).filter(id => id == 'minecraft:sand').length
  w.logs = () => Object.keys(w.data).filter(k => /^dune_dry_log/.test(k)).length
  return w
}
function boot6(w) {
  const on = {}, spawn = [], death = []
  const top = (x, z) => { let y = GROUND + 8; while (w.at(x, y, z) == 'minecraft:air' || /short_grass|poppy/.test(w.at(x, y, z))) y--; return y + 1 }
  const need = (x, z, what) => { if (!w.loaded(x, z)) w.bad.push('unloaded ' + what + ' ' + x + ' ' + z) }
  const level = dim => ({
    dimension: dim, hasChunk: (cx, cz) => w.loaded(cx * 16, cz * 16), getHeight: (m, x, z) => top(x, z),
    isLoaded: pos => w.loaded(pos.x, pos.z), canSeeSky: () => true, getBlock: (x, y, z) => ({ id: w.at(Math.floor(x), Math.floor(y), Math.floor(z)) }),
    getChunk: (cx, cz) => { need(cx * 16, cz * 16, 'chunk'); return { hasAnyStructureReferences: () => !!w.halls[cx + ',' + cz],
      getBlockEntitiesPos: () => ({ size: () => Object.keys(w.blocks).filter(k => { const c = k.split(','); return /chest|barrel|furnace|_bed/.test(w.blocks[k]) && c[0] >> 4 == cx && c[2] >> 4 == cz }).length }) } },
    setBlock(pos, id) { need(pos.x, pos.z, 'block'); w.placed++; w.put(pos.x, pos.y, pos.z, id) },
    getEntities: () => w.entities.filter(e => e.dim == dim)
  })
  const levels = {}
  const s = {
    get tickCount() { return w.tick }, getTickCount: () => w.tick, players: { size: () => w.players.length },
    getLevel: d => levels[d] = levels[d] || level(d), overworld: () => ({ time: w.day * 24000 }), tell: t => { w.said.push(t.key); if (t.a.some(a => a === undefined)) w.bad.push(t.key) },
    persistentData: { getString: k => w.data[k] === undefined ? '' : w.data[k], putString: (k, v) => { if (v.length > 65535) w.bad.push('too long ' + k); w.data[k] = v }, getInt: k => Number(w.data[k] || 0),
      contains: k => w.data[k] !== undefined, remove: k => { delete w.data[k] } },
    getTickTimesNanos: () => Array(100).fill(w.ms * 1e6), scheduleInTicks: (n, fn) => fn(),
    runCommandSilent(text) {
      w.cmds.push(text)
      if (/NaN|undefined|\[object/.test(text)) w.bad.push(text.slice(0, 160))
      const m = /^execute in (\S+) run summon (\S+) (\S+) (\S+) (\S+) (.*)$/.exec(text)
      if (!m) return
      need(+m[3], +m[5], 'summon')
      if (/"djn_theirs"/.test(m[6]) && !/"insertion":"dune:errants\/matre(trooper)?"/.test(m[6])) w.bad.push('not in the dress of the Matres ' + text.slice(0, 160))
      const hp = /Health:([\d.]+)f/.exec(m[6])
      api.join({ type: m[2], dim: m[1], x: +m[3], z: +m[5], tags: new Tags(/Tags:\[([^\]]*)\]/.exec(m[6])[1].split(',').map(t => t.replace(/"/g, ''))), hp: hp ? +hp[1] : 20 })
    }
  }
  const text = (key, ...a) => { a.forEach(x => { if (x && typeof x == 'object' && !x.color) throw new Error('TO in TR: ' + key) }); return { key, a, color() { return this } } }
  const TO = (key, ...a) => ({ translate: 'dune.' + key, with: a })
  const noop = () => {}
  const ctx = vm.createContext({
    Math, Object, JSON, String, Array, console,
    ServerEvents: { commandRegistry: f => { on.commands = f }, tick: f => (on.tick = on.tick || []).push(f) },
    EntityEvents: { spawned: (id, f) => spawn.push([id, f]), death: (a, b) => death.push(b ? [a, b] : ['', a]) },
    TR: text, TO, TJ: (key, color, ...a) => JSON.stringify(TO(key, ...a)), dvTellraw: (sv, p, line) => w.told.push(JSON.stringify(line)), dvButton: (k, c, value) => ({ translate: 'dune.' + k, value }),
    joueurs: () => w.players.slice(), eraLoad: () => ({ era: w.era, tally: w.tally || {}, choices: {} }), eraChoice: () => '', eraDeed: (sv, k) => w.deeds.push(k), Item: { of: (id, n) => ({ id, n, getDescriptionId: () => id }) },
    dvCount: (p, id) => p.bag[id] || 0, dvTake: (p, id, n) => { p.bag[id] -= n; if (p.bag[id] < 0) w.bad.push('spent too much ' + id) }, dvStored: () => ({ x: PORT, z: 0 }), dvKeyOfDim: d => String(d).split(':')[1],
    frontGive: (sv, p, n) => { p.paid += n }, addRep: noop, soundAt: noop, OPS_ARRAKIS: 'dune:arrakis', OPS_SHARE: ['dop', 'dune_battle', 'dune_front', 'djn'],
    ArkPos: function (x, y, z) { Object.assign(this, { x, y, z }) }, $Pos: function (x, y, z) { Object.assign(this, { x, y, z }) }, HM: {}, ArkTagKey: { create: noop }, ArkRL: { parse: x => x }, ArkRegistries: {},
    councilMine: () => null, councilFacts: noop, councilKey: noop, opsLoad: () => w.ops, opsLive: o => !!o.run, frontPlayerCount: () => 1,
    digState: id => id, greenFree: (lvl, x, z) => !w.claims[(x >> 4) + ',' + (z >> 4)], Java: { loadClass: () => ({ AIR: { defaultBlockState: () => 'minecraft:air' } }) },
    battleBusy: () => !!w.battle, battleMem: { run: null }, frontMem: {}, warGet: () => w.war, frontId: p => p.uuid, battleDiffN: () => ({ n: w.players.length, diff: 'standard' }),
    battleTickTime: () => w.ms, battleTagged: (en, head) => { let n = -1; en.tags.set.forEach(t => { const m = new RegExp('^' + head + '(\\d+)$').exec(t); if (m) n = +m[1] }); return n }
  })
  const front = src('dune_front.js'), needs = /const FRONT_NEEDS = [\s\S]*?\n\}/.exec(front)
  if (needs) vm.runInContext(needs[0].replace('const', 'var'), ctx)
  ;['BATTLE_SEE', 'BATTLE_SECTORS'].forEach(k => vm.runInContext(new RegExp('^const ' + k + ' = .*', 'm').exec(src('dune_battle.js'))[0].replace('const', 'var'), ctx))
  vm.runInContext(RULES.map(src).join('\n') + '\n' + ['dune_facing.js', 'dune_exodus.js', 'dune_dry.js', 'dune_junction.js'].concat(stories).map(src).join('\n') +
    '\n;Object.assign(this, { dryRead, dryWrite, junctionRead, jnWrite, jnBusy, jnAt, jnFront, DRY_DO, EXODUS_DO, JN_GOODS, JN_THEIRS, JN_OURS, JN_SIDE, FRONT_NEEDS })', ctx)
  const api = { s, Y: ctx, on,
    join(en) {
      let stop = false
      Object.assign(en, { alive: true, getTags: () => en.tags, isAlive: () => en.alive, discard() { en.alive = false; w.entities = w.entities.filter(e => e !== en) }, getHealth: () => en.hp, setHealth(h) { en.hp = h },
        frontOrder(o) { en.order = o }, level: { server: s }, potionEffects: { add: noop } })
      spawn.filter(a => a[0] == en.type).forEach(a => a[1]({ entity: en, cancel() { stop = true } }))
      if (stop) en.alive = false
      else w.entities.push(en)
    },
    die(en, by) { en.alive = false; w.entities = w.entities.filter(e => e !== en); death.filter(a => !a[0]).forEach(a => a[1]({ entity: en, server: s, source: { player: by || null } })) },
    diePlayer(p) { death.filter(a => a[0] == 'minecraft:player').forEach(a => a[1]({ entity: p, server: s })) },
    ticks(n, every) { for (let i = 0; i < n; i++) { w.tick++; on.tick.forEach(f => f({ server: s })); if (every && every(i) === false) return } },
    x: () => ctx.dryRead(s), j: () => ctx.junctionRead(s)
  }
  return api
}
function player6(w, name, dim, x, z) {
  const p = { username: name, uuid: 'id-' + name, x: x + 0.5, y: GROUND + 1, z: z + 0.5, yaw: 0, bag: {}, paid: 0, alive: true, tags: new Set(), level: null, tell: t => w.told.push(t.key), isAlive: () => p.alive, isSpectator: () => false,
    addTag: t => p.tags.add(t), removeTag: t => p.tags.delete(t), getTags: () => new Tags(p.tags), give: i => { p.bag[i.id] = (p.bag[i.id] || 0) + i.n } }
  p.go = (api, d, px, pz) => { p.level = api.s.getLevel(d); if (px !== undefined) { p.x = px + 0.5; p.z = pz + 0.5 } }
  w.players.push(p)
  return p
}
const WALLACH = 'dune:wallach_ix', JUNCTION = 'dune:kaitain'
const heard = (w, key) => w.told.concat(w.said).indexOf(key) >= 0
function desert(opt) {
  const w = Object.assign(makeWorld(), opt), api = boot6(w), p = player6(w, 'A')
  p.go(api, WALLACH, 0, 0)
  return { w, api, p, Y: api.Y }
}
const fine = w => assert.deepStrictEqual(w.bad, [])

test('game: the ground turns little by little, around what is not ours, and comes back', () => {
  const { w, api, p, Y } = desert()
  // before anything: a claim on one chunk, a pond, a wall of a player, a flower
  w.claims['1,0'] = true
  Y.drySite(api.s, p)
  assert.ok(heard(w, 'e6_dry.refused.home') && !api.x().site)
  w.claims = {}
  for (let x = -6; x < -2; x++) w.put(x, GROUND, 9, 'minecraft:water')
  for (let y = GROUND; y < GROUND + 3; y++) w.put(5, y, 5, 'minecraft:oak_planks')
  w.put(2, GROUND + 1, 2, 'minecraft:poppy')
  w.put(-3, GROUND + 1, -3, 'minecraft:chest')
  const before = JSON.stringify(w.blocks)
  Y.drySite(api.s, p)
  assert.ok(api.x().site && heard(w, 'e6_dry.chosen'))
  let placed = 0
  api.ticks(100, () => { assert.ok(w.placed - placed <= 2 * X.DRY.batch); placed = w.placed })
  assert.ok(w.sand() > 0 && w.sand() < 300, 'a few columns at a time')
  // stopped, then a restart in the middle, then the claim of somebody new
  const half = api.x(); half.halt = true; Y.dryWrite(api.s, half)
  const n = w.sand()
  api.ticks(100)
  assert.strictEqual(w.sand(), n)
  half.halt = false; Y.dryWrite(api.s, half)
  w.claims['-1,-1'] = true
  const inClaim = () => Object.keys(w.blocks).filter(k => { const c = k.split(','); return w.blocks[k] == 'minecraft:sand' && c[0] >> 4 == -1 && c[2] >> 4 == -1 }).length
  const held = inClaim()
  const api2 = boot6(w)
  p.go(api2, WALLACH)
  api2.ticks(2000)
  assert.strictEqual(inClaim(), held, 'nothing turns on a claim')
  assert.ok(api2.x().site.n >= 797 && w.sand() > 500 && w.sand() < 797)
  assert.ok(w.at(5, GROUND, 5) == 'minecraft:oak_planks' && w.at(-3, GROUND + 1, -3) == 'minecraft:chest' && w.at(-3, GROUND, -3) == 'minecraft:grass_block' && w.at(-4, GROUND, 9) == 'minecraft:water')
  assert.ok(w.at(2, GROUND + 1, 2) == 'minecraft:air' && w.at(2, GROUND, 2) == 'minecraft:sand')
  // a player builds on the sand, another digs it: both stay as they are when the grass comes back
  w.claims = {}
  w.put(0, GROUND + 1, 0, 'minecraft:furnace')
  w.put(1, GROUND, 0, 'minecraft:diamond_block')
  api2.Y.dryLeave(api2.s, p)
  assert.ok(!api2.x().site && api2.x().back.length >= 1)
  api2.ticks(3000)
  assert.strictEqual(api2.x().back.length, 0)
  assert.strictEqual(w.logs(), 0)
  assert.ok(w.at(0, GROUND, 0) == 'minecraft:sand' && w.at(1, GROUND, 0) == 'minecraft:diamond_block')
  ;[[0, GROUND, 0], [0, GROUND + 1, 0], [1, GROUND, 0]].forEach(k => { delete w.blocks[k] })
  assert.deepStrictEqual(Object.entries(w.blocks).sort(), Object.entries(JSON.parse(before)).sort(), 'the rest is as it was, flower included')
  fine(w)
})

test('game: a house without a claim, a path one block wide and a school stay green', () => {
  const { w, api, p, Y } = desert()
  w.halls['2,2'] = true
  Y.drySite(api.s, p)
  assert.ok(heard(w, 'e6_dry.refused.home') && !api.x().site)
  w.halls = {}
  // a path at x = 6, one block wide; a post; a chest in another piece of land
  for (let z = -12; z <= -2; z++) w.put(6, GROUND, z, 'minecraft:dirt_path')
  w.put(4, GROUND + 1, 9, 'minecraft:oak_fence')
  w.put(-9, GROUND + 1, 9, 'minecraft:chest')
  Y.drySite(api.s, p)
  w.halls['-1,-1'] = true // a town that comes after the choice
  api.ticks(3000)
  assert.ok(w.sand() > 250)
  const sandIn = (cx, cz) => Object.keys(w.blocks).filter(k => { const c = k.split(','); return w.blocks[k] == 'minecraft:sand' && c[0] >> 4 == cx && c[2] >> 4 == cz }).length
  assert.ok(!sandIn(-1, 0) && !sandIn(-1, -1) && sandIn(0, 0) > 0)
  for (let z = -11; z <= -3; z++) [5, 7].forEach(x => assert.strictEqual(w.at(x, GROUND, z), 'minecraft:grass_block', 'beside the path ' + x + ' ' + z))
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) assert.strictEqual(w.at(4 + dx, GROUND, 9 + dz), 'minecraft:grass_block', 'around the post')
  fine(w)
})

test('game: the same barrel shown twice, nobody there, another plan: nothing is counted twice nor lost', () => {
  const { w, api, p, Y } = desert()
  Y.dryChoose(api.s, p, 'arms', 'catchers')
  let x = api.x()
  x.works.arms.got = { 'minecraft:chain': 5 }
  Y.dryWrite(api.s, x)
  Y.dryChoose(api.s, p, 'arms', 'watch'); Y.dryChoose(api.s, p, 'arms', 'catchers')
  assert.strictEqual(api.x().works.arms.got['minecraft:chain'], 5, 'the goods wait for their plan')
  Y.exodusBarrel = () => [1, 65, 1]
  x = api.x(); x.works.factory = { plan: 'canals', stage: 1, got: {} }; Y.dryWrite(api.s, x)
  Y.dryDo(api.s, p, 'factory')
  x = api.x(); x.works.factory.got.left = { a: 9 }; x.works.factory.got.beat = 3; Y.dryWrite(api.s, x)
  Y.dryDo(api.s, p, 'factory')
  assert.deepStrictEqual(plain(api.x().works.factory.got), { beat: 3, at: [1, 65, 1], world: WALLACH, left: { a: 9 } })
  Y.exodusBarrel = () => [2, 65, 1]
  Y.dryDo(api.s, p, 'factory')
  assert.deepStrictEqual(plain(api.x().works.factory.got), { beat: 3, at: [2, 65, 1], world: WALLACH })
  // an empty server with a chunk that is kept loaded
  let feeds = 0
  Y.exodusFeed = () => { feeds++ }
  const list = w.players
  w.players = []
  api.ticks(1000)
  assert.strictEqual(feeds, 0)
  w.players = list
  api.ticks(200)
  assert.strictEqual(feeds, 1)
  // the catchers of a desert whose only place is taken: the worm that lives there counts
  x = api.x(); x.works.arms = { plan: 'catchers', stage: 1, got: {} }; x.worms = [{ id: 1, hp: 5 }]
  Y.dryEnd(api.s, x, 'arms')
  Y.dryDo(api.s, p, 'arms')
  assert.ok(X.dryDone(api.x(), 'arms'))
  assert.strictEqual(X.DRY.beat, X.EXODUS.beat, 'the lines of both eras are run by the same code')
  fine(w)
})

test('game: nothing is done on ground that is not loaded, and a new cycle gives everything back', () => {
  const { w, api, p, Y } = desert()
  Y.drySite(api.s, p)
  const x = api.x()
  Object.keys(WIDE).forEach(k => { x.works[k] = { plan: WIDE[k], stage: 3, got: {} } })
  Y.dryWrite(api.s, x)
  w.view = 40
  p.x = 30
  api.ticks(6000)
  const part = api.x().site.n
  assert.ok(part > 100 && part < 7213)
  p.x = 5000
  api.ticks(500)
  assert.strictEqual(api.x().site.n, part)
  p.x = 0.5; w.view = 120
  api.ticks(6000)
  assert.strictEqual(w.sand(), 7213)
  assert.ok(w.logs() == 15 && heard(w, 'e6_dry.wide'))
  // the cycle ends far away: the sand waits for somebody to come near, and another circle may already be chosen elsewhere
  p.x = 5000
  Y.dryReset(api.s)
  w.era = 1
  api.ticks(500)
  assert.strictEqual(w.sand(), 7213)
  w.view = 40; p.x = 0.5
  api.ticks(3000)
  assert.ok(w.sand() > 0 && w.sand() < 7213 && api.x().back.length == 1)
  w.view = 120
  api.ticks(6000)
  assert.ok(w.sand() == 0 && w.logs() == 0 && !api.x().back.length && !api.x().site)
  fine(w)
})

test('game: a worm is caught, carried, lost, taken again and settled', () => {
  const { w, api, p, Y } = desert(), q = player6(w, 'B')
  q.go(api, WALLACH, 3, 3)
  Y.dryHunt(api.s, p)
  assert.ok(!api.x().tanks.length)
  Y.drySite(api.s, p)
  api.ticks(1500)
  Y.dryLand(api.s, p)
  assert.ok(heard(w, 'e6_dry.no_tank'))
  // on the sand of Arrakis, at the port: tank, thumper, spice
  p.go(api, 'dune:arrakis', PORT, 0)
  p.bag['dunemm:spice'] = 13
  Y.dryHunt(api.s, p)
  assert.ok(heard(w, 'e5_ex.lacks') && p.bag['dunemm:spice'] == 13)
  Y.exodusLook = () => ({ found: { water: 4, casing: 4, crane: 1 }, open: true })
  Y.dryHunt(api.s, p)
  assert.ok(heard(w, 'e6_dry.no_worm') && p.bag['dunemm:spice'] == 13, 'nothing is spent without a worm')
  w.entities.push({ dim: 'dune:arrakis', type: 'dune_worms:worm_chain', x: PORT + 20, z: 0, isAlive: () => true, getTags: () => new Tags([]) })
  Y.dryHunt(api.s, p)
  assert.ok(api.x().tanks.length == 1 && p.bag['dunemm:spice'] == 1)
  Y.dryHunt(api.s, p)
  assert.ok(api.x().tanks.length == 1 && p.bag['dunemm:spice'] == 1)
  // the carrier dies, the other one takes the tank; then leaves the server, and the first one takes it back
  api.diePlayer(p)
  assert.strictEqual(api.x().tanks[0].who, '')
  q.go(api, 'dune:arrakis', PORT, 0)
  Y.dryFetch(api.s, q)
  assert.strictEqual(api.x().tanks[0].who, 'id-B')
  Y.dryFetch(api.s, p)
  assert.strictEqual(api.x().tanks[0].who, 'id-B')
  w.players = [p]
  Y.dryFetch(api.s, p)
  assert.strictEqual(api.x().tanks[0].who, 'id-A')
  p.go(api, WALLACH, 40, 0)
  Y.dryLand(api.s, p)
  assert.strictEqual(api.x().worms.length, 0, 'outside the sand')
  p.go(api, WALLACH, 2, 0)
  Y.dryLand(api.s, p); Y.dryLand(api.s, p)
  assert.ok(api.x().worms.length == 1 && w.deeds.join() == 'worm_carried')
  Y.dryLeave(api.s, p)
  assert.ok(api.x().site && heard(w, 'e6_dry.leave_worms'))
  // what is seen: only while somebody is near, again after a restart
  const poses = () => w.cmds.filter(c => / pose small /.test(c)).length
  api.ticks(400)
  assert.strictEqual(poses(), 1)
  p.x = 300
  api.ticks(400)
  assert.ok(/unpose/.test(w.cmds[w.cmds.length - 1]))
  p.x = 2.5
  api.ticks(400)
  assert.strictEqual(poses(), 2)
  // once a day of the world, whatever is asked
  p.bag = { 'dunemm:spice': 30 }
  Y.dryGather(api.s, p, false); Y.dryGather(api.s, p, false)
  assert.strictEqual(p.bag['dunemm:spice'], 30 + X.DRY.spice)
  Y.dryGather(api.s, p, true); Y.dryGather(api.s, p, true)
  assert.strictEqual(p.bag['dunemm:spice'], 30 + X.DRY.spice - X.DRY.tend)
  fine(w)
})

test('game: the days pass only with somebody there, and a question is answered once', () => {
  const { w, api, p, Y } = desert()
  Y.drySite(api.s, p)
  api.ticks(1500)
  const x = api.x()
  X.dryCatch(x, 'id-A'); X.drySettle(x, 'id-A')
  Y.dryWrite(api.s, x)
  w.day = 2
  api.ticks(200)
  const list = w.players
  w.players = []; w.day = 50
  api.ticks(400)
  assert.ok(api.x().worms.length == 1 && api.x().day < 50)
  w.players = list
  w.day = 51
  api.ticks(200)
  assert.ok(api.x().worms.length == 1, 'the days nobody saw are not caught up')
  Object.keys(X.DRY_EVENTS).forEach(id => X.dryAnswers(id).forEach(a => {
    const y = api.x(), cost = X.dryCost(y, id, a)
    y.worms = [{ id: 1, hp: 4 }]; y.event = { id, day: y.day }
    Y.dryWrite(api.s, y)
    p.bag = {}; p.paid = 0
    if (cost.length) { Y.dryReply(api.s, p, a); assert.ok(api.x().event, id + ' ' + a + ' is not free') }
    cost.forEach(c => { p.bag[c[0]] = c[1] + 1 })
    p.x = 2.5
    Y.dryReply(api.s, p, a); Y.dryReply(api.s, p, a)
    assert.ok(!api.x().event, id + ' ' + a)
    cost.forEach(c => assert.strictEqual(p.bag[c[0]], 1))
    assert.strictEqual(p.paid, X.dryAnswer(id, a).solari || 0)
  }))
  // outside the era nothing answers any more
  w.era = 1
  const key = w.data.dune_dry
  ;[Y.drySite, Y.dryLand, Y.dryHunt, (s, q) => Y.dryGather(s, q, true), (s, q) => Y.dryReply(s, q, 'burn'), (s, q) => Y.dryChoose(s, q, 'arms', 'watch'), Y.jnSite, Y.jnSupply, Y.jnStart].forEach(f => f(api.s, p))
  api.ticks(400)
  assert.strictEqual(w.data.dune_dry, key)
  assert.strictEqual(w.data.dune_junction, undefined)
  fine(w)
})

test('game: the works, a deed counted from its beginning, one pay for a plan', () => {
  const { w, api, p, Y } = desert(), q = player6(w, 'B')
  q.go(api, WALLACH, 0, 0)
  WORKS.forEach(work => X.dryPlans(work).forEach(plan => X.DRY_WORKS[work][plan].forEach(stage => assert.ok(Y.DRY_DO[stage.kind] || Y.EXODUS_DO[stage.kind], stage.kind))))
  WORKS.forEach(work => {
    Y.dryChoose(api.s, p, work, WIDE[work])
    Y.dryChoose(api.s, q, work, CARE[work])
    Y.dryChoose(api.s, q, work, WIDE[work])
    assert.strictEqual(api.x().works[work].plan, WIDE[work])
  })
  p.paid = q.paid = 0
  WORKS.forEach(work => { for (let i = 0; i < 3; i++) Y.dryEnd(api.s, api.x(), work) })
  assert.strictEqual(p.paid, 4 * X.DRY.pay * X.opsRow(2)[3] / 2)
  assert.strictEqual(q.paid, p.paid)
  WORKS.forEach(work => Y.dryDo(api.s, p, work))
  assert.strictEqual(p.paid, 4 * X.DRY.pay * X.opsRow(2)[3] / 2)
  Y.dryCard(api.s, p)
  fine(w)
})

// ---------- Junction on a false server ----------
function field(n, opt) {
  const w = makeWorld(), api = boot6(w), o = opt || {}
  for (let i = 0; i < n; i++) player6(w, 'P' + i).go(api, JUNCTION, i * 2, 0)
  const x = X.dryState('')
  x.ways = Object.assign({ e6_gammu: 'feint' }, o.ways)
  api.Y.dryWrite(api.s, x)
  if (o.cap) w.data.dune_front_soldiers = o.cap
  return { w, api, Y: api.Y, p: w.players[0] }
}
const soldiers = w => w.entities.filter(e => e.tags.contains('djn'))
function fill(f) {
  const x = f.api.j(), need = X.battleNeeds(f.w.players.length, 'standard')
  x.stock = Object.assign({}, need); x.raised = X.battleScale(f.w.players.length).raise
  f.Y.jnWrite(f.api.s, x)
}
// as people play: one at the guns, or at the charge that burns, the others on the lines
function stand(f, run) {
  const b = run.b, Y = f.Y, site = f.api.j().site
  f.w.players.forEach((p, i) => {
    let at = Y.jnFront(site, b, (i + Math.floor(b.t / 300)) % 3, 0)
    if (!i && b.phase == 'guns' && b.foeGuns > 0 && b.t % 240 < 60) at = Y.jnAt(site, Y.JN_THEIRS, Y.JN_SIDE[(b.foeGuns - 1) % 3] + (b.foeGuns > 3 ? 18 : 0))
    if (!i && b.charges.length && b.charges[0] - b.t <= 60 && b.guns > 0) at = Y.jnAt(site, Y.JN_OURS, Y.JN_SIDE[(b.guns - 1) % 3])
    p.x = at.x; p.z = at.z
  })
}
const begin = f => { f.Y.jnSite(f.api.s, f.p); f.Y.jnStart(f.api.s, f.p); assert.ok(f.api.j().run, 'the battle begins') }
const chasing = f => i => { // the players keep to the middle, and a soldier falls each second
  const list = soldiers(f.w).filter(e => e.tags.contains('djn_theirs') && !e.tags.contains('djn_boss'))
  if (i % 20 == 0 && list.length) f.api.die(list[0], f.p)
  return !!f.api.j().run
}

test('game: the field and the goods of Junction', () => {
  const f = field(1), { w, api, Y, p } = f
  p.go(api, WALLACH)
  Y.jnSite(api.s, p)
  assert.ok(heard(w, 'e6_jn.on_junction') && !api.j().site)
  p.go(api, JUNCTION, 0, 0)
  w.claims['2,2'] = true
  Y.jnSite(api.s, p)
  assert.ok(heard(w, 'e6_dry.refused.home') && !api.j().site)
  w.claims = {}
  Y.jnStart(api.s, p)
  assert.ok(heard(w, 'e6_jn.come'))
  Y.jnSite(api.s, p)
  assert.ok(api.j().site)
  // more than is needed: only the need is taken, and nothing the second time
  const need = X.battleNeeds(1, 'standard'), goods = Y.JN_GOODS()
  Object.keys(goods).forEach(k => { p.bag[goods[k]] = (p.bag[goods[k]] || 0) + 5000 })
  p.bag['dune:muster_mercenary'] = 60
  Y.jnSupply(api.s, p)
  Object.keys(goods).filter(k => need[k] > 0).forEach(k => assert.strictEqual(api.j().stock[k], need[k], k))
  const bag = plain(p.bag)
  assert.ok(api.j().raised > 0 && api.j().raised <= X.battleScale(1).raise)
  Y.jnSupply(api.s, p)
  assert.deepStrictEqual(plain(p.bag), bag)
  assert.ok(heard(w, 'e6_jn.nothing'))
  // one battle at a time
  ;[['battle', true], ['war', { front: { state: 'battle' } }], ['ops', { run: {} }]].forEach(b => { const old = w[b[0]]; w[b[0]] = b[1]; Y.jnStart(api.s, p); assert.ok(!api.j().run, b[0]); w[b[0]] = old })
  assert.strictEqual(Object.keys(w.blocks).length, 0, 'no block is placed on the field')
  // closed until the way to it is known
  const g = field(1, { ways: { e6_gammu: undefined } })
  g.Y.jnSite(g.api.s, g.p); g.Y.jnStart(g.api.s, g.p); g.Y.jnSupply(g.api.s, g.p)
  assert.ok(!g.w.data.dune_junction)
  fine(w)
})

test('game: a whole battle, the limit of soldiers, the trap, one pay', () => {
  const ends = []
  ;[1, 4, 8].forEach(n => {
    const f = field(n), { w, api, Y, p } = f
    w.entities.push(...Array.from({ length: 10 }, () => ({ dim: JUNCTION, tags: new Tags(['dop']), getTags() { return this.tags }, isAlive: () => true, x: 500, z: 500 })))
    fill(f); begin(f)
    api.ticks(20)
    assert.ok(Y.jnBusy() && p.tags.has('dune_front_fighter'))
    let most = 0, trap = false
    api.ticks(20 * 60 * 60, i => {
      const run = api.j().run
      most = Math.max(most, w.entities.length)
      if (n != 4 && run && !run.trap && run.b.boss && i % 20 == 0) { // the captain falls to the players, or is still there when the sector is taken
        const boss = soldiers(w).filter(e => e.tags.contains('djn_boss'))[0]
        if (boss) boss.hp -= 40
      }
      if (run && run.trap && !trap) { trap = true; assert.ok(heard(w, 'e6_jn.trap')); assert.ok(!soldiers(w).some(e => e.tags.contains('djn_boss')), 'no captain in the trap') }
      if (run && !run.trap && i % 20 == 0) stand(f, run)
      if (run && run.trap && i % 20 == 0) { const c = run.b.companies.filter(q => q.n > 0 && q.sector < 3)[0]; if (c) Y.jnSave(api.s, p, c.id) }
      return chasing(f)(i)
    })
    assert.ok(!api.j().run, n + ' players: it ends')
    assert.ok(most > 10 && most <= 120, n + ' players: ' + most + ' soldiers')
    assert.strictEqual(soldiers(w).length, 0, 'nobody is left behind')
    assert.ok(api.j().last == 'won' || api.j().last == 'cut' || api.j().last == 'lost')
    if (api.j().last != 'lost') assert.ok(trap && w.deeds.join() == 'battle_junction' && w.players.every(q => q.paid > 0 && q.paid <= X.JN.pay * 2))
    assert.ok(w.players.every(q => !q.tags.has('dune_front_fighter')))
    const paid = p.paid
    api.ticks(200)
    assert.ok(p.paid == paid && !Y.jnBusy())
    ends.push(api.j().last)
    assert.ok(api.j().last == 'lost' || heard(w, 'battle.gun.silenced'))
    console.log(`Junction in the false server, ${n} players: ${api.j().last}, ${api.j().saved}% saved, ${Math.round(w.tick / 1200)} min, at most ${most} soldiers`)
    fine(w)
  })
  assert.ok(ends.filter(e => e != 'lost').length >= 2, 'prepared and well played, it is won')
})

test('game: a restart, a server that is slow, a field that everybody leaves', () => {
  const f = field(2), { w } = f
  fill(f); begin(f)
  f.api.ticks(1200)
  const old = soldiers(w).slice(), t = f.api.j().run.b.t
  assert.ok(old.length)
  const api = boot6(w)
  w.players.forEach(p => p.go(api, JUNCTION))
  // a soldier of the last session comes back with its ground
  api.join(Object.assign({}, old[0]))
  api.ticks(40)
  assert.ok(soldiers(w).every(e => old.indexOf(e) < 0) && heard(w, 'battle.resumed') && api.j().run.b.t >= t)
  // everybody goes away: figures only, then an end, with no soldier left
  w.players.forEach(p => { p.x += 3000 })
  api.ticks(20 * (X.JN.alone + 5))
  assert.ok(!api.j().run && !soldiers(w).length && !api.Y.jnBusy())
  // the group logs out in the middle: the battle waits for them
  const g = field(1)
  fill(g); begin(g)
  g.api.ticks(400)
  const list = g.w.players, b = JSON.stringify(g.api.j())
  g.w.players = []
  g.api.ticks(20000)
  assert.strictEqual(JSON.stringify(g.api.j()), b)
  g.w.players = list
  g.w.ms = 200
  g.api.ticks(20 * 400)
  assert.ok(!g.api.j().run && !soldiers(g.w).length)
  // a new cycle in the middle of a battle
  const h = field(1)
  fill(h); begin(h)
  h.api.ticks(600)
  h.Y.jnReset(h.api.s)
  assert.ok(!soldiers(h.w).length && !h.api.j().run && !h.api.j().raised && !h.Y.jnBusy())
  fine(w); fine(g.w); fine(h.w)
})

// the battle is won now, and the Weapon fires until its end
const winNow = f => { const x = f.api.j(); x.run.b.result = 'won'; f.Y.jnWrite(f.api.s, x); f.api.ticks(20 * (X.JN.trap + 3)); assert.ok(!f.api.j().run, 'the battle is over') }
test('game: the bonus of Junction asks for a third of the battle or a useful deed, across a restart, once a cycle', () => {
  const f = field(5), { w } = f, [stays, leaves, kills, gives, third] = w.players
  let api = f.api
  fill(f)
  const x = api.j(), item = f.Y.JN_GOODS(), k = Object.keys(x.stock).filter(g => item[g] && x.stock[g] > 0)[0]
  x.stock[k]--
  f.Y.jnWrite(api.s, x)
  gives.bag[item[k]] = 1
  f.Y.jnSupply(api.s, gives)
  assert.deepStrictEqual(plain(api.j().gave), [gives.uuid])
  begin(f)
  api.ticks(20 * 30)
  api.die(soldiers(w).filter(e => e.tags.contains('djn_theirs'))[0], kills)
  api.ticks(20)
  ;[leaves, kills, gives].forEach(p => { p.x += 3000 })
  api.ticks(20 * 100)
  third.x += 3000
  // the counters are read again after a restart
  const seconds = plain(api.j().run.here)
  assert.ok(seconds[leaves.uuid] >= 30 && seconds[leaves.uuid] < 35 && seconds[stays.uuid] >= 130)
  api = f.api = boot6(w); f.Y = api.Y
  w.players.forEach(p => { p.level = api.s.getLevel(JUNCTION) })
  api.ticks(20 * 100)
  assert.ok(api.j().run.here[stays.uuid] >= seconds[stays.uuid] + 99 && api.j().run.here[leaves.uuid] == seconds[leaves.uuid])
  winNow(f)
  assert.ok(stays.paid > 0 && kills.paid == stays.paid && gives.paid == stays.paid && third.paid == stays.paid, JSON.stringify(w.players.map(p => p.paid)))
  assert.strictEqual(leaves.paid, 0)
  assert.ok(heard(w, 'e6_jn.pay_none'))
  // again in the same cycle: who had it gets nothing, who missed it may still earn it
  const paid = stays.paid
  w.players.forEach(p => p.go(api, JUNCTION, 0, 0))
  begin(Object.assign(f, { p: stays }))
  api.ticks(20 * 60)
  winNow(f)
  assert.ok(stays.paid == paid && kills.paid == paid && gives.paid == paid && leaves.paid > 0)
  assert.ok(heard(w, 'e6_jn.pay_had'))
  f.Y.jnReset(api.s)
  assert.deepStrictEqual(plain(api.j().paid), {}, 'a new cycle pays again')
  // the end that a slow server forces is not held against the players
  assert.ok(X.jnEarned({ did: {}, here: { a: 40 }, lasted: 100, b: { t: 3000 }, trap: null }, 'a'))
  assert.ok(!X.jnEarned({ did: {}, here: { a: 40 }, b: { t: 3000 }, trap: null }, 'a'))
  fine(w)
})

test('game: a new cycle keeps the goods that were given, once', () => {
  const f = field(1)
  fill(f)
  const stock = plain(f.api.j().stock), raised = f.api.j().raised
  f.Y.jnReset(f.api.s)
  assert.ok(raised > 0)
  assert.deepStrictEqual([plain(f.api.j().stock), f.api.j().raised], [stock, raised])
  begin(f)
  assert.deepStrictEqual(plain(f.api.j().stock), {}, 'spent once')
  f.api.ticks(40)
  const left = plain(f.api.j().run.b.stock)
  f.Y.jnReset(f.api.s)
  assert.deepStrictEqual([plain(f.api.j().stock), f.api.j().raised], [left, 0])
  // the desert: chain given to a plan, then the other plan, then a stage of it that is finished
  const { w, api, p, Y } = desert()
  Y.dryChoose(api.s, p, 'arms', 'watch')
  let x = api.x()
  x.works.arms.got = { 'minecraft:bread': 3 } // waits in w.kept
  Y.dryWrite(api.s, x)
  Y.dryChoose(api.s, p, 'arms', 'catchers')
  p.bag['minecraft:chain'] = 5
  Y.dryDo(api.s, p, 'arms')
  assert.strictEqual(api.x().works.arms.got['minecraft:chain'], 5)
  x = api.x()
  x.works.factory = { plan: 'canals', stage: 1, got: { beat: 4, at: [1, 65, 1], left: { a: 9 } }, kept: {} }
  // chosen, left and chosen again, then finished: the old copy in kept is not goods any more
  x.works.trade = { plan: 'stones', stage: 1, got: {}, kept: { stones: { 'minecraft:cod': 7 } } }
  Y.dryWrite(api.s, x)
  Y.dryReset(api.s)
  assert.deepStrictEqual(plain(api.x().spare), { 'minecraft:chain': 5, 'minecraft:bread': 3 })
  assert.deepStrictEqual(plain(api.x().works), {})
  Y.dryReset(api.s) // not used in a whole cycle
  assert.deepStrictEqual(plain(api.x().spare), { 'minecraft:chain': 5, 'minecraft:bread': 3 })
  Y.dryChoose(api.s, p, 'arms', 'catchers')
  Y.dryDo(api.s, p, 'arms'); Y.dryDo(api.s, p, 'arms')
  assert.strictEqual(api.x().works.arms.got['minecraft:chain'], 5)
  assert.deepStrictEqual(plain(api.x().spare), { 'minecraft:bread': 3 })
  assert.ok(heard(w, 'e6_dry.spare_used'))
  Y.dryReset(api.s)
  assert.deepStrictEqual(plain(api.x().spare), { 'minecraft:chain': 5, 'minecraft:bread': 3 }, 'neither lost nor doubled')
  fine(w); fine(f.w)
})

test('game: the sand is written down before it is laid, and only our sand goes back', () => {
  const { w, api, p, Y } = desert()
  Y.drySite(api.s, p)
  // a fault in the middle of the work: every grain that lies there is in the log
  const put = w.put
  let n = 0
  w.put = (...a) => { if (++n > 10) throw new Error('crash'); put(...a) }
  assert.throws(() => api.ticks(100), /crash/)
  w.put = put
  const logged = Object.keys(w.data).filter(k => /^dune_dry_log/.test(k)).reduce((m, k) => m + JSON.parse(w.data[k]).c.length, 0)
  assert.ok(w.sand() == 10 && logged >= 10, w.sand() + ' ' + logged)
  // after the restart, columns that are in the log and were never turned, or are something else now, are left alone
  const again = boot6(w)
  p.go(again, WALLACH)
  w.put(0, GROUND, 0, 'minecraft:gold_block')
  again.Y.dryLeave(again.s, p)
  again.ticks(3000)
  assert.ok(!w.sand() && !w.logs() && !again.x().back.length)
  assert.deepStrictEqual(Object.values(w.blocks), ['minecraft:gold_block'])
  fine(w)
})

test('texts: what the dry land and Junction say exists, in every language', () => {
  const need = []
  WORKS.forEach(work => {
    need.push('e6_dry.work.' + work)
    X.dryPlans(work).forEach(plan => {
      ;['plan', 'pick', 'about', 'plan_done'].forEach(k => need.push('e6_dry.' + k + '.' + plan))
      X.DRY_WORKS[work][plan].forEach(s => need.push('e6_dry.stage.' + plan + '.' + s.id, 'e5_ex.do.' + s.kind))
    })
  })
  Object.keys(X.DRY_EVENTS).forEach(e => {
    need.push('e6_event.' + e, 'e6_event.' + e + '.late')
    X.dryAnswers(e).forEach(a => ['', '.why', '.done'].forEach(k => need.push('e6_event.' + e + '.' + a + k)))
  })
  ;['back', 'far', 'port', 'home', 'water'].forEach(k => need.push('e6_dry.refused.' + k))
  ;['won', 'cut', 'lost'].forEach(k => need.push('e6_jn.last.' + k, 'e6_jn.end.' + k))
  ;['wait', 'none'].forEach(k => need.push('e6_jn.lift.' + k))
  mine.forEach(id => Object.values(X.OPS[id].turns || {}).forEach(list => list.forEach(t => need.push(OWN[t.when.split('.')[0]] ? /^(course|chase|ambush)/.test(t.when) ? 'm9.thanks' : 'm10.thanks' : t.when.indexOf('spy.') == 0 ? 'm8.spy.why.' + t.when.slice(4) : t.when.indexOf('share.') == 0 ? 'm7.share.why.' + t.when.slice(6) : 'e6_flag.' + t.when.replace('.', '_')))))
  X.ERAS[ERA - 1].hinges.forEach(h => h.options.forEach(o => need.push('e6_end.' + h.id + '.' + o)))
  ;['dune_dry.js', 'dune_junction.js'].forEach(f => (src(f).match(/'(e6_dry|e6_jn|e6_event)\.[a-z_.]*[a-z]'/g) || []).forEach(k => need.push(k.slice(1, -1))))
  assert.ok(need.length > 150, 'only ' + need.length)
  fs.readdirSync(langs).forEach(f => {
    const t = JSON.parse(fs.readFileSync(path.join(langs, f), 'utf8'))
    need.forEach(k => assert.ok(t['dune.' + k], f + ' ' + k))
  })
})

test('what a choice opens is told', () => {
  const told = /const ERA_TOLD6 = \[(.*)\]/.exec(src('dune_eras.js'))[1].match(/\w+/g), deeds = []
  mine.forEach(id => Object.values(X.OPS[id].deeds || {}).forEach(d => { if (deeds.indexOf(d) < 0) deeds.push(d) }))
  assert.deepStrictEqual(told.sort(), deeds.sort())
  told.forEach(d => assert.ok(texts['dune.e6_told.' + d], d))
  mine.forEach(id => { const c = X.CHAPTERS.filter(x => x.parts.indexOf(id) >= 0)[0]; Object.keys(c.voices[id]).forEach(st => assert.ok(texts['dune.era.line.' + id + '.' + st] && texts['dune.era.who.' + c.voices[id][st]], id + ' ' + st)) })
})

console.log(`era 6: ${count} tests passed`)
