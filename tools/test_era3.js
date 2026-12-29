// The third era (dune_story_c5.js), played as a campaign: node tools/test_era3.js
// Whatever the group chooses, skips or loses, in any order and with a restart after each mission, a mission is open and the era can end.
// How each mission is played, step by step, is in test_story.js.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const root = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const src = name => fs.readFileSync(path.join(root, name), 'utf8').replace(/\r/g, '')
const stories = fs.readdirSync(root).filter(f => /^dune_story_.*\.js$/.test(f)).sort()
const X = vm.createContext({ Math, Object, JSON })
vm.runInContext(['dune_war_engine.js', 'dune_front_engine.js', 'dune_eras_engine.js', 'dune_ops_engine.js'].concat(stories).map(src).join('\n') +
  '\n;Object.assign(this, { ERAS, CHAPTERS, OPS, OPS_PLACES, erasNew, erasState, eraGate, eraFacts, eraReady, eraBegin, eraOpen, eraVote, eraClose, eraChoice, opsGuards, opsRow })', X)

let count = 0
const test = (name, fn) => { fn(); count++ }
const T0 = 1e12, ERA = 3
const MAIN = ['e3_tigers', 'e3_jacurutu', 'e3_qanats', 'e3_tabr'], FREE = ['e3_faradn', 'e3_preacher', 'm3_abduction', 'm3_stilgar', 'm3_tyekanik', 'n3_shuloch', 'n3_assan', 'n3_pilgrims', 'p3_javid', 'p3_well', 'q3_marks', 'q3_column', 'r3_cistern', 'r3_shrine', 'wx_buer', 'd5x_pens']
const ENDS = { leave: 'e3_stairs', peace: 'e3_trial' }
const mine = Object.keys(X.OPS).filter(id => X.OPS[id].era == ERA)

// A group in the third era: what dune_eras.js and dune_ops.js keep, and what they do when a mission is won
function group(st) {
  const g = { st: st || Object.assign(X.erasNew(), { era: ERA, completed: 2 }), done: {} }
  g.facts = () => X.eraFacts(g.done, g.st.tally)
  g.open = () => mine.filter(id => X.eraGate(g.st, id, g.done))
  g.todo = () => g.open().filter(id => !g.done[id])
  g.restart = () => { g.st = X.erasState(JSON.stringify(g.st)); g.done = JSON.parse(JSON.stringify(g.done)) }
  g.win = (id, way) => {
    assert.ok(g.open().indexOf(id) >= 0, id + ' is closed')
    const first = !g.done[id], deed = (X.OPS[id].deeds || {})[way]
    g.done[id] = true
    g.st.tally.mission = (g.st.tally.mission || 0) + 1
    if (first && deed) g.st.tally[deed] = (g.st.tally[deed] || 0) + 1
    g.restart()
  }
  // the council: everybody answers, the last option when `last`
  g.council = (go, last) => {
    assert.ok(X.eraOpen(g.st, g.facts(), T0), 'the council does not open')
    g.restart()
    const asked = g.st.vote.questions.map(q => q.id)
    g.st.vote.questions.forEach(q => X.eraVote(g.st, 'a', q.id, q.id == 'go' ? go : q.options[last ? q.options.length - 1 : 0]))
    const facts = g.facts(), out = X.eraClose(g.st, facts)
    if (out == 'cycle') { g.done = {}; X.eraBegin(g.st, X.eraFacts(g.done, g.st.tally)) }
    g.restart()
    return { out, asked }
  }
  return g
}

test('the era is closed before its time, and opens on one mission of the story and two free ones', () => {
  const g = group()
  assert.deepStrictEqual(g.todo().sort(), FREE.concat('e3_tigers').sort())
  g.st.era = 2
  assert.strictEqual(g.open().length, 0)
})

test('every path of choices: something is always open until the end, exactly one end exists, and the council opens', () => {
  let paths = 0
  Object.keys(X.OPS.e3_tigers.ways).forEach(a => Object.keys(X.OPS.e3_jacurutu.ways).forEach(b => Object.keys(X.OPS.e3_qanats.ways).forEach(c => Object.keys(ENDS).forEach(d => {
    const g = group(), way = { e3_tigers: a, e3_jacurutu: b, e3_qanats: c, e3_tabr: d }
    MAIN.forEach((id, i) => {
      assert.deepStrictEqual(g.todo().filter(x => FREE.indexOf(x) < 0), [id], 'the story offers one next mission')
      assert.ok(!X.eraReady(g.st, g.facts()), 'the end is not there yet')
      g.win(id, way[id])
    })
    assert.deepStrictEqual(g.todo().filter(x => FREE.indexOf(x) < 0), [ENDS[d]])
    // played again the other way: the answer does not move and the other end stays closed
    g.win('e3_tabr', d == 'leave' ? 'peace' : 'leave')
    assert.deepStrictEqual(g.todo().filter(x => FREE.indexOf(x) < 0), [ENDS[d]])
    g.win(ENDS[d], Object.keys(X.OPS[ENDS[d]].ways)[0])
    assert.ok(X.eraReady(g.st, g.facts()), [a, b, c, d].join(' '))
    // what was settled by a deed is not asked again
    const end = g.council('cycle')
    assert.strictEqual(end.out, 'cycle')
    assert.ok(end.asked.indexOf('alia') < 0 && end.asked.indexOf('desert') < 0)
    const page = g.st.past[g.st.past.length - 1].hinges
    assert.strictEqual(JSON.stringify(page), JSON.stringify({ alia: d == 'leave' ? 'falls' : 'saved', desert: c }))
    paths++
  }))))
  assert.strictEqual(paths, 16)
})

test('the great battle ends the era too: the council then asks what no mission settled', () => {
  [false, true].forEach(last => {
    const g = group()
    g.win('e3_tigers', 'hunt')
    FREE.forEach(id => g.win(id, Object.keys(X.OPS[id].ways)[0]))
    assert.ok(!X.eraReady(g.st, g.facts()))
    g.st.tally.battle_arrakeen = 1
    const end = g.council('cycle', last)
    assert.ok(end.asked.indexOf('alia') >= 0 && end.asked.indexOf('desert') >= 0)
    assert.strictEqual(X.eraChoice(g.st, 'desert'), last ? 'kept' : 'green')
    assert.strictEqual(X.eraChoice(g.st, 'alia'), last ? 'saved' : 'falls')
  })
})

test('a group that stays keeps its missions, its answer and its next council', () => {
  const g = group()
  MAIN.forEach(id => g.win(id, Object.keys(X.OPS[id].ways)[1]))
  g.win('e3_trial', 'vigil')
  assert.strictEqual(g.council('no').out, 'stay')
  assert.strictEqual(X.eraChoice(g.st, 'alia'), 'saved')
  assert.ok(X.eraOpen(g.st, g.facts(), T0), 'the council may be called again')
})

test('a new cycle: the old answers stay in the world until the choice is made anew, and never open an end by themselves', () => {
  const g = group()
  MAIN.forEach(id => g.win(id, Object.keys(X.OPS[id].ways)[0]))
  g.win('e3_stairs', 'storm')
  g.council('cycle')
  assert.strictEqual(g.st.era, 1)
  assert.strictEqual(X.eraChoice(g.st, 'desert'), 'green')
  g.st.era = ERA
  X.eraBegin(g.st, g.facts())
  g.restart()
  assert.strictEqual(X.eraChoice(g.st, 'desert'), 'green', 'still the old desert')
  assert.ok(!X.eraReady(g.st, g.facts()))
  MAIN.slice(0, 3).forEach(id => g.win(id, Object.keys(X.OPS[id].ways)[1]))
  assert.strictEqual(X.eraChoice(g.st, 'desert'), 'kept')
  assert.ok(g.open().indexOf('e3_stairs') < 0 && g.open().indexOf('e3_trial') < 0)
  g.win('e3_tabr', 'peace')
  assert.deepStrictEqual(g.todo().filter(x => FREE.indexOf(x) < 0), ['e3_trial'])
})

test('a player who cannot leave Arrakis is never stopped: each mission of the story has a way that stays there', () => {
  const away = id => Object.keys(X.OPS[id].ways).filter(w => X.OPS[id].ways[w].some(s => [s.place, s.from].some(p => p && X.OPS_PLACES[p] && X.OPS_PLACES[p].planet != 'arrakis')))
  MAIN.concat(['e3_stairs', 'e3_trial']).forEach(id => assert.ok(away(id).length < 2, id))
  const known = src('dune_ops.js')
  mine.forEach(id => Object.keys(X.OPS[id].ways).forEach(w => X.OPS[id].ways[w].forEach(s =>
    assert.ok(X.OPS_PLACES[s.place] || known.indexOf(s.place) >= 0, id + ' ' + s.place))))
})

test('soldiers: more for a group than for one player, and never more than the room left under 120', () => {
  mine.forEach(id => Object.keys(X.OPS[id].ways).forEach(w => X.OPS[id].ways[w].filter(s => s.guards).forEach(s => {
    const one = X.opsGuards(s, 1, 'standard'), five = X.opsGuards(s, 5, 'standard')
    assert.ok(one >= 1 && five > one && five <= 60, [id, w, s.id, one, five].join(' '))
  })))
  const code = src('dune_ops.js'), at = code.indexOf('function opsRoom('), box = vm.createContext({ Math, OPS_SHARE: ['dop', 'dune_front'] })
  vm.runInContext(code.slice(at, code.indexOf('\n}', at) + 2), box)
  const world = n => ({ persistentData: { getInt: () => 0 }, getLevel: () => ({ getEntities: () => Array(n).fill({ isAlive: () => true, getTags: () => ({ contains: t => t == 'dop' }) }) }) })
  assert.strictEqual(box.opsRoom(world(0), 'd', 20), 20)
  assert.strictEqual(box.opsRoom(world(110), 'd', 20), 10)
  assert.strictEqual(box.opsRoom(world(120), 'd', 20), 4, 'a full battle elsewhere does not block a mission')
})

test('the two ways of a mission differ, and each era taste has a step in each of them', () => {
  mine.forEach(id => {
    const ways = Object.keys(X.OPS[id].ways)
    assert.strictEqual(ways.length, 2, id)
    const kinds = ways.map(w => X.OPS[id].ways[w].map(s => s.kind).join())
    assert.notStrictEqual(kinds[0], kinds[1], id)
  })
})

test('the desert: mended qanats spare the water, the open desert costs more and brings the spice closer', () => {
  const code = src('dune_green.js'), pick = n => code.match(new RegExp('const ' + n + ' = .*'))[0]
  const box = vm.createContext({ Math, eraLoad: s => s.st, eraChoice: X.eraChoice, greenStage: () => box.stage })
  vm.runInContext(['greenDesert', 'greenThirst', 'greenBlow'].map(pick).join('\n') + '\n;Object.assign(this, { greenDesert, greenThirst, greenBlow })', box)
  assert.deepStrictEqual([0, 1, 2, 3].map(n => box.greenThirst(n, '')), [1, 1, 2, 2], 'nothing changes before the choice')
  assert.deepStrictEqual([0, 1, 2, 3].map(n => box.greenThirst(n, 'green')), [1, 1, 1, 1])
  assert.deepStrictEqual([0, 1, 2, 3].map(n => box.greenThirst(n, 'kept')), [2, 2, 3, 3])
  const g = group(), blow = () => [0, 1, 2, 3].map(n => { box.stage = n; return box.greenBlow({ st: g.st }, 0, 0) })
  assert.deepStrictEqual(blow(), [0, 1, 2, 3])
  g.win('e3_tigers', 'hunt'); g.win('e3_jacurutu', 'guest'); g.win('e3_qanats', 'kept')
  assert.strictEqual(box.greenDesert({ st: g.st }), 'kept')
  assert.deepStrictEqual(blow(), [0, 0, 1, 2])
})

test('each choice is told when it is made, in the 11 languages', () => {
  const told = src('dune_eras.js').match(/const ERA_TOLD = \[(.*)\]/)[1].match(/\w+/g), dir = path.join(root, '..', 'assets', 'dune', 'lang')
  const deeds = [].concat(...mine.map(id => Object.values(X.OPS[id].deeds || {})))
  assert.deepStrictEqual(deeds.slice().sort(), told.slice().sort())
  fs.readdirSync(dir).forEach(f => {
    const lang = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
    told.forEach(d => assert.ok(lang['dune.e3_told.' + d], f + ' ' + d))
  })
})

console.log('era 3: ' + count + ' tests passed')
