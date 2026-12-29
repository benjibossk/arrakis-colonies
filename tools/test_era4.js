// The fourth era (dune_story_c6.js) and its quota (dune_quota_engine.js), played as a campaign: node tools/test_era4.js
// Whatever the group chooses, answers, skips or loses, with a restart after each mission, a mission is open and the era can end.
// How each mission is played, step by step, is in test_story.js: here its turns, the steps that earlier choices change.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const root = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const src = name => fs.readFileSync(path.join(root, name), 'utf8').replace(/\r/g, '')
const stories = fs.readdirSync(root).filter(f => /^dune_story_.*\.js$/.test(f)).sort()
const X = vm.createContext({ Math, Object, JSON })
vm.runInContext(['dune_war_engine.js', 'dune_front_engine.js', 'dune_eras_engine.js', 'dune_ops_engine.js', 'dune_quota_engine.js'].concat(stories).map(src).join('\n') +
  '\n;Object.assign(this, { ERAS, CHAPTERS, OPS, OPS_PLACES, OPS_SCENES, QUOTA, erasNew, erasState, eraGate, eraFacts, eraReady, eraBegin, eraOpen, eraVote, eraClose, opsGuards, opsNow, quotaBand, quotaDue, quotaKept, quotaLevy, quotaGreen })', X)

let count = 0
const test = (name, fn) => { fn(); count++ }
const plain = x => JSON.parse(JSON.stringify(x))
const T0 = 1e12, ERA = 4
const MAIN = ['e4_journals', 'e4_order', 'e4_crossing', 'e4_friends'], FREE = ['e4_embassy', 'e4_goygoa', 'm4_nunepi', 'm4_anteac', 'm4_cult', 'n4_kobat', 'n4_museum', 'n4_seep', 'p4_onn', 'p4_malky', 'q4_wood', 'q4_levy', 'r4_sareer', 'r4_siaynoq', 'wx_room']
const OWN = { course: 'clean', chase: 'quick', ambush: 'clean', press: 'clean', dome: 'quick', gale: 'clean', survey: 'clean' }
const ENDS = { hide: 'e4_bridge', oath: 'e4_guard' }
const mine = Object.keys(X.OPS).filter(id => X.OPS[id].era == ERA)
const texts = JSON.parse(fs.readFileSync(path.join(root, '..', 'assets', 'dune', 'lang', 'en_us.json'), 'utf8'))
const ways = id => Object.keys(X.OPS[id].ways)

// A group in the fourth era: what dune_eras.js, dune_ops.js and dune_quota.js keep, and what they do around a mission
function group() {
  const g = { st: Object.assign(X.erasNew(), { era: ERA, completed: 3 }), done: {}, q: X.quotaState('') }
  g.facts = () => X.eraFacts(g.done, g.st.tally)
  g.open = () => mine.filter(id => X.eraGate(g.st, id, g.done))
  g.todo = () => g.open().filter(id => !g.done[id] && FREE.indexOf(id) < 0)
  g.restart = () => { g.st = X.erasState(JSON.stringify(g.st)); g.done = plain(g.done); g.q = X.quotaState(JSON.stringify(g.q)) }
  // starts, plays every step to the end, wins; `answer` undefined leaves the count open
  g.win = (id, way, answer, n) => {
    assert.ok(g.open().indexOf(id) >= 0, id + ' is closed')
    if (g.q.counts) X.quotaSettle(g.q, 'refuse', n || 1)
    const run = X.opsStart(id, way, n || 1, 'standard', 1)
    run.flags = X.quotaFlags(g.q, g.st.era)
    const steps = X.opsSteps(run)
    for (let i = 0; i < steps.length; i++) {
      assert.strictEqual(X.opsNow(run), steps[i])
      const saved = plain(run)
      assert.strictEqual(X.opsNow(saved).id, steps[i].id, 'the same step after a restart')
      X.opsNext(run)
    }
    assert.strictEqual(run.state, 'won', id + ' ' + way)
    const first = !g.done[id], deed = (X.OPS[id].deeds || {})[way]
    g.done[id] = true
    g.st.tally.mission = (g.st.tally.mission || 0) + 1
    if (first && deed) g.st.tally[deed] = (g.st.tally[deed] || 0) + 1
    if (first) assert.ok(X.quotaWon(g.q, g.st.era, id, way, run.flags))
    if (answer && g.q.counts) assert.ok(X.quotaSettle(g.q, answer, n || 1))
    assert.ok(g.q.hoard >= 0 && g.q.watch >= 0 && g.q.watch <= X.QUOTA.most)
    g.restart()
    return steps
  }
  g.council = go => {
    assert.ok(X.eraOpen(g.st, g.facts(), T0), 'the council does not open')
    g.restart()
    const asked = g.st.vote.questions.map(q => q.id)
    g.st.vote.questions.forEach(q => X.eraVote(g.st, 'a', q.id, q.id == 'go' ? go : q.options[0]))
    const out = X.eraClose(g.st, g.facts())
    if (out == 'cycle') { g.done = {}; X.eraBegin(g.st, X.eraFacts(g.done, g.st.tally)); g.q = X.quotaState(X.quotaKept(JSON.stringify(g.q))) }
    g.restart()
    return { out, asked }
  }
  return g
}

test('the era is closed before its time, and opens on one mission of the story and two free ones', () => {
  const g = group()
  assert.deepStrictEqual(g.open().sort(), FREE.concat('e4_journals').sort())
  g.st.era = 3
  assert.strictEqual(g.open().length, 0)
})

let paths = 0, courses = {}
test('every path of choices and answers ends: 16 roads, 2 ends of 2 ways, 4 ways to answer', () => {
  ways('e4_journals').forEach(a => ways('e4_order').forEach(b => ways('e4_crossing').forEach(c => Object.keys(ENDS).forEach(d => ways(ENDS[d]).forEach(e =>
    ['pay', 'hide', 'refuse', undefined].forEach(answer => {
      const g = group(), way = { e4_journals: a, e4_order: b, e4_crossing: c, e4_friends: d }, seen = []
      MAIN.forEach(id => {
        assert.deepStrictEqual(g.todo(), [id], 'the story offers one next mission')
        assert.ok(!X.eraReady(g.st, g.facts()), 'the end is not there yet')
        seen.push(g.win(id, way[id], answer).map(s => s.id).join())
      })
      assert.deepStrictEqual(g.todo(), [ENDS[d]])
      // played again the other way: neither the answer nor the memory moves
      g.win('e4_friends', d == 'hide' ? 'oath' : 'hide', answer)
      assert.strictEqual(g.q.ways.e4_friends, d)
      assert.deepStrictEqual(g.todo(), [ENDS[d]])
      seen.push(g.win(ENDS[d], e, answer).map(s => s.id).join())
      assert.ok(X.eraReady(g.st, g.facts()), [a, b, c, d, e, answer].join(' '))
      const end = g.council('cycle')
      assert.strictEqual(end.out, 'cycle')
      assert.ok(end.asked.indexOf('emperor') < 0 && end.asked.indexOf('reserve') < 0, 'a deed is not asked again')
      const page = g.st.past[g.st.past.length - 1].hinges
      assert.deepStrictEqual(plain(page), { emperor: d == 'hide' ? 'falls' : 'stands', reserve: e == 'seal' ? 'sealed' : 'shared' })
      assert.strictEqual(g.st.era, 1)
      assert.strictEqual(g.st.cycle, 2)
      courses[seen.join('|')] = true
      paths++
    }))))))
  assert.strictEqual(paths, 128)
  // the same choices of ways, 32 of them, are not the only thing that changes the missions
  assert.ok(Object.keys(courses).length > 32, Object.keys(courses).length + ' courses')
})

test('without a mission: hunters and the battle of Arrakeen end the era, and the council settles both questions', () => {
  const g = group()
  Object.assign(g.st.tally, { warden: 2, battle_arrakeen: 1 })
  assert.ok(X.eraReady(g.st, g.facts()))
  const end = g.council('cycle')
  assert.ok(end.asked.indexOf('emperor') >= 0 && end.asked.indexOf('reserve') >= 0)
  assert.deepStrictEqual(plain(g.st.past[0].hinges), { emperor: 'falls', reserve: 'sealed' }, 'the first option is the book')
})

test('the group may stay, and play the rest', () => {
  const g = group()
  MAIN.forEach(id => g.win(id, ways(id)[0], 'pay'))
  g.win('e4_bridge', 'seal', 'pay')
  assert.strictEqual(g.council('no').out, 'stay')
  assert.strictEqual(g.st.era, ERA)
  FREE.forEach(id => g.win(id, ways(id)[0], 'pay'))
})

test('the third era leads here', () => {
  const g = group()
  g.st.era = 3; g.st.completed = 2
  Object.assign(g.st.tally, { mission: 3, warden: 2, battle_arrakeen: 1, c5fall: 1 })
  assert.strictEqual(g.council('yes').out, 'next')
  assert.strictEqual(g.st.era, ERA)
  assert.ok(g.open().indexOf('e4_journals') >= 0)
})

const FLAGS = ['watched', 'hunted', 'reserve']
test('turns: every flag exists, has its text, and changes a real step', () => {
  mine.forEach(id => Object.keys(X.OPS[id].turns || {}).forEach(w => {
    const base = X.OPS[id].ways[w].map(s => s.id), own = {}
    X.OPS[id].turns[w].forEach(t => {
      const [op, way] = t.when.split('.')
      // a choice made earlier in the story, never a later one
      // share.<role>: a group served in this very mission (dune_story_n0.js), told on the spot
      if (op == 'spy') assert.ok(['guards', 'road', 'stores'].indexOf(way) >= 0 && X.OPS[id].ways[w].findIndex(s => s.kind == 'spy') >= 0 && X.OPS[id].ways[w].findIndex(s => s.kind == 'spy') < base.indexOf(t.at || t.before), id + ' ' + t.when) // the camp watched before the step it changes (dune_story_p0.js)
      else if (OWN[op]) assert.ok(way == OWN[op] && X.OPS[id].ways[w][0].kind == op, id + ' ' + t.when) // the act just played (dune_story_q0.js, dune_story_r0.js)
      else if (op == 'share') assert.ok(['smiths', 'bearers', 'scouts'].indexOf(way) >= 0 && X.OPS[id].ways[w].some(x => x.kind == 'share'), id + ' ' + t.when)
      else if (FLAGS.indexOf(t.when) < 0) assert.ok(MAIN.indexOf(op) >= 0 && X.OPS[op].ways[way] && (MAIN.indexOf(id) < 0 || MAIN.indexOf(op) < MAIN.indexOf(id)), id + ' ' + t.when)
      if (op != 'share' && op != 'spy' && !OWN[op]) assert.ok(texts['dune.e4_flag.' + t.when.replace('.', '_')], t.when)
      assert.ok(base.indexOf(t.at || t.before) >= 0, id + ' ' + w + ' ' + (t.at || t.before))
      assert.ok(!(t.at && t.before))
      if (!t.step) return assert.ok(t.at)
      assert.ok((op == 'share' || op == 'spy' || OWN[op] ? t.step.id == t.at : base.indexOf(t.step.id) < 0) && !own[t.step.id], 'a new step has its own name')
      own[t.step.id] = true
      assert.ok(texts['dune.op.' + id + '.step.' + t.step.id], id + ' ' + t.step.id)
      ;[t.step.place, t.step.from].filter(Boolean).forEach(p => assert.ok(!X.OPS_PLACES[p] || X.OPS_PLACES[p].planet == (id == 'wx_room' ? 'giedi' : 'arrakis'), p))
      if (['clear', 'hold', 'calm'].indexOf(t.step.kind) >= 0) assert.ok(t.step.troops.length && t.step.guards)
    })
  }))
})

test('any set of flags leaves a mission that can be played, with the four tastes and without a hole', () => {
  let made = 0
  const holes = []
  mine.forEach(id => ways(id).forEach(w => {
    const whens = Array.from(new Set(((X.OPS[id].turns || {})[w] || []).map(t => t.when)))
    for (let mask = 0; mask < 1 << whens.length; mask++) {
      const flags = whens.filter((x, i) => mask >> i & 1)
      const steps = X.opsSteps({ id, way: w, flags })
      assert.ok(steps.length >= 4 && steps.length <= 8 && steps.every(s => s && s.min > 0), id + ' ' + w + ' ' + flags)
      assert.strictEqual(new Set(steps.map(s => s.id)).size, steps.length)
      ;['builder', 'explorer', 'fighter', 'colony'].forEach(r => { if (!steps.some(s => s.roles.indexOf(r) >= 0)) holes.push([id, w, flags, r].join(' ')) })
      made++
    }
  }))
  assert.deepStrictEqual(holes, [])
  assert.ok(made > 30)
  // a run of another era, or without flags, is played as written
  assert.strictEqual(X.opsSteps({ id: 'e4_order', way: 'copy' }), X.OPS.e4_order.ways.copy)
})

// the third lot (m4_) goes to the Far Worlds on purpose, wx_room to Giedi Prime, and the engine asks for travel there
test('the story and its free missions stay on Arrakis', () => {
  mine.filter(id => id.indexOf('m4_') != 0 && id != 'wx_room').forEach(id => ways(id).forEach(w => X.OPS[id].ways[w].forEach(s => [s.place, s.from].filter(Boolean).forEach(p =>
    assert.ok(!X.OPS_PLACES[p] || X.OPS_PLACES[p].planet == 'arrakis', id + ' ' + p)))))
})

test('soldiers: never more than 120, and more for more players', () => {
  mine.forEach(id => ways(id).forEach(w => X.OPS[id].ways[w].concat(((X.OPS[id].turns || {})[w] || []).map(t => t.step).filter(Boolean)).filter(s => s.guards).forEach(s => {
    const one = X.opsGuards(s, 1, 'standard'), many = X.opsGuards(s, 8, 'hard')
    assert.ok(one > 0 && many > one && many <= 120, id + ' ' + s.id + ' ' + many)
  })))
})

test('the scene: a small cart, off the ground, one block a spot', () => {
  const cart = X.OPS_SCENES.e4_cart, spots = new Set(cart.map(b => b.slice(0, 3).join()))
  assert.strictEqual(spots.size, cart.length)
  assert.ok(cart.length <= 60 && cart.every(b => b[1] >= 1 && b[1] <= 4 && b[0] < 3 && b[2] < 5))
  let used = 0
  mine.forEach(id => ways(id).forEach(w => X.OPS[id].ways[w].forEach(s => { if (s.scene) { assert.ok(X.OPS_SCENES[s.scene]); used++ } })))
  assert.ok(used >= 5)
})

test('quota: the three answers', () => {
  const fresh = () => Object.assign(X.quotaState(''), { counts: 1, watch: 5 })
  let q = fresh(), out = X.quotaSettle(q, 'pay', 1)
  assert.deepStrictEqual([out.spice, out.solari, q.hoard, q.watch, q.counts], [32, 48, 0, 3, 0])
  q = fresh(); out = X.quotaSettle(q, 'hide', 1)
  assert.deepStrictEqual([out.spice, out.solari, q.hoard, q.watch], [32, 0, 16, 6])
  q = fresh(); out = X.quotaSettle(q, 'refuse', 1)
  assert.deepStrictEqual([out.spice, out.solari, q.hoard, q.watch], [0, 0, 0, 8])
  assert.strictEqual(X.quotaSettle(q, 'pay', 1), null, 'one answer for one count')
  assert.strictEqual(X.quotaSettle(fresh(), 'bribe', 1), null)
  // hunted, half of the reserve is found
  q = Object.assign(fresh(), { watch: 9, hoard: 40 }); out = X.quotaSettle(q, 'hide', 1)
  assert.deepStrictEqual([out.found, q.hoard], [28, 28])
  assert.ok(X.quotaDue(1) < X.quotaDue(4) && X.quotaDue(4) < X.quotaDue(8))
})

test('quota: whoever is hunted can come back to calm in the time of the era', () => {
  const q = Object.assign(X.quotaState(''), { watch: 10 })
  for (let i = 0; i < 4; i++) { q.counts = 1; X.quotaSettle(q, 'pay', 1) }
  assert.strictEqual(X.quotaBand(q), 0)
})

test('quota: only the first win of a mission of this era brings a count', () => {
  const q = X.quotaState('')
  assert.ok(!X.quotaWon(q, 3, 'e4_journals', 'run', []) && !X.quotaWon(q, 4, 'e3_tigers', 'hunt', []))
  assert.deepStrictEqual(plain(q), { watch: 0, hoard: 0, counts: 0, ways: {} })
})

test('quota: the reserve is spent only when a turn used it', () => {
  const q = Object.assign(X.quotaState(''), { hoard: 40 })
  X.quotaWon(q, 4, 'e4_friends', 'hide', ['reserve'])
  assert.strictEqual(q.hoard, 24)
  X.quotaWon(q, 4, 'e4_friends', 'oath', ['reserve'])
  assert.strictEqual(q.hoard, 24)
})

test('quota: neutral in every other era, whatever is left in its state, and a new cycle keeps only the spice', () => {
  const q = { watch: 10, hoard: 50, counts: 1, ways: { e4_order: 'copy' } }
  ;[1, 2, 3, 5].forEach(era => {
    assert.strictEqual(X.quotaLevy(q, era, 1000), 0)
    assert.strictEqual(X.quotaGreen(era), 0)
    assert.strictEqual(X.quotaFlags(q, era).length, 0)
  })
  assert.strictEqual(X.quotaLevy(q, 4, 1000), 200)
  assert.strictEqual(X.quotaLevy(q, 4, -50), 0)
  assert.deepStrictEqual(plain(X.quotaState(X.quotaKept(JSON.stringify(q)))), { watch: 0, hoard: 50, counts: 0, ways: {} })
  assert.strictEqual(X.quotaKept(''), '')
})

// The game side, with a small server: money, spice and messages
test('the command: pays, hides, refuses, takes back; a count left alone never blocks the next mission', () => {
  const code = src('dune_quota.js'), told = [], bag = { spice: 100, solari: 0 }, store = {}
  const Y = vm.createContext({ Math, Object, JSON, console, era: 4, opsLoad: () => ({ run: Y.run }) })
  const text = key => ({ key, color() { return this } })
  Object.assign(Y, {
    ServerEvents: { commandRegistry() {} }, TR: text, TO: key => ({ translate: key }), dvTellraw() {}, frontPlayerCount: () => 1,
    eraLoad: () => ({ era: Y.era }), Item: { of: (id, n) => ({ id, n }) },
    dvCount: () => bag.spice, dvTake: (p, id, n) => { bag.spice -= n }
  })
  vm.runInContext(['dune_war_engine.js', 'dune_front_engine.js', 'dune_eras_engine.js', 'dune_ops_engine.js', 'dune_quota_engine.js', 'dune_story_c6.js'].map(src).join('\n') + '\n' + code +
    '\n;Object.assign(this, { quotaLoad, quotaTakes })', Y)
  const p = { username: 'A', tell: t => told.push(t.key), give: i => { bag[i.id == 'dune:solari' ? 'solari' : 'spice'] += i.n } }
  const s = { players: [p], tell: t => told.push(t.key), persistentData: { getString: k => store[k] || '', putString: (k, v) => { store[k] = v } } }
  const run = way => { const r = Y.opsStart('e4_order', way, 1, 'standard', 1); Y.quotaStart(s, r); return r }
  Y.quotaCount(s, run('copy'))
  Y.quotaDo(s, p, 'pay')
  assert.deepStrictEqual(plain(bag), { spice: 68, solari: 48 })
  Y.quotaDo(s, p, 'pay')
  assert.strictEqual(told[told.length - 1], 'e4_quota.no_count')
  Y.quotaCount(s, run('copy'))
  Y.quotaDo(s, p, 'hide')
  assert.strictEqual(bag.spice, 36)
  Y.quotaTake(s, p)
  assert.deepStrictEqual([bag.spice, Y.quotaLoad(s).hoard], [52, 0])
  bag.spice = 3
  Y.quotaCount(s, run('copy'))
  Y.quotaDo(s, p, 'pay')
  assert.deepStrictEqual([bag.spice, told[told.length - 1]], [3, 'e4_quota.short'])
  const before = Y.quotaLoad(s).watch
  const next = Y.opsStart('e4_crossing', 'guard', 1, 'standard', 2)
  Y.quotaStart(s, next)
  assert.strictEqual(Y.quotaLoad(s).watch, before + 3)
  assert.strictEqual(Y.quotaLoad(s).counts, 0)
  assert.ok(next.flags.indexOf('e4_order.copy') >= 0 && told.indexOf('e4_flag.e4_order_copy') >= 0)
  // out of the era: no levy, no count, but the reserve still opens
  store.dune_quota = JSON.stringify({ watch: 9, hoard: 70, counts: 1 })
  assert.strictEqual(Y.quotaTakes(s, 100), 20)
  Y.era = 1
  assert.strictEqual(Y.quotaTakes(s, 100), 0)
  const old = Y.opsStart('e4_order', 'copy', 1, 'standard', 3)
  Y.quotaStart(s, old)
  assert.strictEqual(old.flags, undefined)
  Y.quotaTake(s, p)
  assert.deepStrictEqual([bag.spice, Y.quotaLoad(s).hoard], [67, 6])
  // the spice a mission counts on cannot be taken back while it runs
  Y.era = 4
  store.dune_quota = JSON.stringify({ watch: 0, hoard: 20, counts: 0 })
  Y.run = Y.opsStart('e4_friends', 'hide', 1, 'standard', 4)
  Y.quotaStart(s, Y.run)
  assert.ok(Y.run.flags.indexOf('reserve') >= 0)
  bag.spice = 0
  Y.quotaTake(s, p)
  Y.quotaTake(s, p)
  assert.deepStrictEqual([bag.spice, Y.quotaLoad(s).hoard, told[told.length - 1]], [4, 16, 'e4_flag.reserve'])
  Y.run = null
  Y.quotaTake(s, p)
  assert.deepStrictEqual([bag.spice, Y.quotaLoad(s).hoard], [20, 0])
})

test('what a choice opens is told', () => {
  const told = /const ERA_TOLD4 = \[(.*)\]/.exec(src('dune_eras.js'))[1].match(/\w+/g), deeds = []
  mine.forEach(id => Object.keys(X.OPS[id].deeds || {}).forEach(w => { if (deeds.indexOf(X.OPS[id].deeds[w]) < 0) deeds.push(X.OPS[id].deeds[w]) }))
  assert.deepStrictEqual(told.sort(), deeds.sort())
  told.forEach(d => assert.ok(texts['dune.e4_told.' + d], d))
  mine.forEach(id => { const c = X.CHAPTERS.filter(x => x.parts.indexOf(id) >= 0)[0]; Object.keys(c.voices[id]).forEach(st => assert.ok(texts['dune.era.line.' + id + '.' + st] && texts['dune.era.who.' + c.voices[id][st]], id + ' ' + st)) })
})

console.log('era 4: ' + count + ' tests passed, ' + paths + ' campaigns, ' + Object.keys(courses).length + ' different courses')
