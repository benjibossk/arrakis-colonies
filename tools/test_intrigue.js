// The posts and the intrigue cards (dune_intrigue_engine.js, dune_intrigue.js): node tools/test_intrigue.js
// 1. the rules: who holds what, what a task gives, what the battle takes  2. the texts and the guide say the numbers of the game
// 3. the other parts of the game really ask the cards  4. injected defects: each must be seen (SHOW=1 prints by which check)
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts'), read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const ASSETS = path.join(__dirname, '../server/kubejs/assets/dune')

function engine(defect) {
  let src = read('dune_intrigue_engine.js')
  if (defect) { const was = src; src = defect(src); assert(src != was, 'the defect changes something') }
  const c = vm.createContext({ console })
  vm.runInContext(src + '\n;this.R = { ITG, ITG_POSTS, ITG_CARDS, ITG_WORDS, ITG_ENVOYS, itgNew, itgRead, itgTurn, itgPlaces, itgMost, itgSeat, itgRefuse, itgSit, itgLeave, itgEarn, itgBegin, itgRewind, itgWait, itgPlay, itgPower, itgAway }', c)
  return c.R
}
const cards = list => list.map(c => c.k + c.w).join()

function rules(R) {
  let st = R.itgRead('')
  assert.strictEqual(JSON.stringify(st), '{"open":false,"op":"","seats":[],"hands":{},"shared":[],"last":-9999,"snap":null}', 'a new world: closed and empty')
  assert.strictEqual(R.itgRead('{broken').open, false, 'a broken state is a new one')
  st.open = true
  assert.strictEqual([R.itgTurn(st, 'f1'), R.itgTurn(st, 'f1'), st.open, st.op].join(), 'true,false,true,f1', 'a new operation, once')
  // the posts
  assert.strictEqual([1, 2, 4, 5, 8, 9].map(R.itgPlaces).join(), '1,1,1,2,2,3', 'one more place for four players')
  assert.strictEqual([1, 2, 3, 8].map(R.itgMost).join(), '2,2,1,1', 'two posts for one or two players')
  assert.strictEqual(R.itgRefuse(st, 'a', 'cook', 2), 'bad', 'an unknown post')
  assert.strictEqual(R.itgRefuse(st, 'a', 'supply', 2), '', 'free')
  R.itgSit(st, 'a', 'supply', 0)
  assert.strictEqual([R.itgRefuse(st, 'a', 'supply', 2), R.itgRefuse(st, 'b', 'supply', 2), R.itgRefuse(st, 'b', 'supply', 5), R.itgRefuse(st, 'a', 'scouts', 2), R.itgRefuse(st, 'a', 'scouts', 3)].join(), 'mine,full,,,most', 'the refusals')
  const talks = R.itgSit(st, 'b', 'talks', 0.99)
  assert.strictEqual(talks.envoy, R.ITG_ENVOYS.length - 1, 'the last envoy')
  R.itgSit(st, 'c', 'scouts', 0)
  assert.strictEqual([R.itgLeave(st, 'c', 'scouts'), R.itgLeave(st, 'c', 'scouts'), st.seats.length].join(), 'true,false,2', 'a post is left once')
  // the cards of the tasks
  assert.strictEqual(R.itgEarn(st, R.itgSeat(st, 'a', 'supply'), true, 0.1).k, 'rest')
  R.itgEarn(st, talks, false, 0.9)
  assert.strictEqual([cards(st.hands.a), cards(st.hands.b)].join(' '), 'rest1 doubt0', 'strong and weak')
  assert.strictEqual(R.itgLeave(st, 'a', 'supply'), false, 'a finished post is kept')
  R.itgSit(st, 'd', 'sabotage', 0)
  assert.strictEqual([R.itgAway(st, ['a']), R.itgAway(st, ['a']), st.seats.map(q => q.id).join('+')].join(), 'true,false,a+b', 'who left loses an undone post only')
  const two = R.itgNew(), q = { id: 'z', post: 'supply' }
  R.itgEarn(two, q, true, 0); R.itgEarn(two, q, true, 0)
  assert.strictEqual(cards(two.hands.z), 'rest1,courage1', 'never the same twice')
  // the battle
  assert.strictEqual(R.itgPlay(R.itgRead(''), 'a', 'rest', 0), 'none', 'no card, no play')
  assert.strictEqual(R.itgBegin(st, () => 0).join(), 'scouts,sabotage', 'the officer takes the empty posts')
  assert.strictEqual(cards(st.shared), 'seen0,powder0', 'with weak cards')
  assert.strictEqual(R.itgBegin(st, () => 0).length, 0, 'begins once')
  assert.strictEqual(R.itgPlay(st, 'b', 'rest', 100), 'none', 'the card of another is not mine')
  assert.strictEqual(cards([R.itgPlay(st, 'a', 'rest', 100)]), 'rest1')
  assert.strictEqual(R.itgPlay(st, 'b', 'doubt', 100 + R.ITG.apart - 1), 'wait', 'the team waits')
  assert.strictEqual(cards(st.hands.b), 'doubt0', 'a card refused is kept')
  assert.strictEqual(cards([R.itgPlay(st, 'b', 'seen', 100 + R.ITG.apart)]), 'seen0', 'everybody plays the officer')
  assert.strictEqual([cards(st.hands.a), cards(st.shared)].join('/'), '/powder0', 'a card is played once')
  assert.strictEqual([R.itgRewind(st), R.itgRewind(st), cards(st.hands.a), st.shared.length].join(), 'true,false,rest1,0', 'the battle again: the cards come back')
  R.itgBegin(st, () => 0.9)
  assert.strictEqual([R.itgWait(st, 0), cards(st.shared)].join(), '0,lost0,mines0', 'no wait left from the first try')
  // the strongest of two, and mine before the officer's
  const best = R.itgNew()
  best.hands.a = [{ k: 'seen', w: 0 }, { k: 'lost', w: 0 }, { k: 'lost', w: 1 }]
  best.shared = [{ k: 'lost', w: 0 }]
  assert.strictEqual(cards([R.itgPlay(best, 'a', 'lost', 0)]), 'lost1', 'the strong one first')
  assert.strictEqual(cards(best.hands.a), 'seen0,lost0')
  // another operation empties the hands
  R.itgTurn(st, 'f2')
  assert.strictEqual([st.seats.length, Object.keys(st.hands).length, st.shared.length, st.snap].join(), '0,0,0,', 'old cards are worth nothing')
  // every post gives two known cards, every card is in one post, strong is always better
  const all = Object.keys(R.ITG_POSTS).map(p => R.ITG_POSTS[p].join()).join().split(',')
  assert.strictEqual(all.slice().sort().join(), Object.keys(R.ITG_CARDS).sort().join(), 'the cards of the posts')
  all.forEach(k => ['heal', 'last', 'men'].forEach(w => { const v = R.ITG_CARDS[k][w]; if (v) assert(v[1] > v[0] && v[0] > 0 && R.itgPower({ k: k, w: 1 }, w) == v[1], k + ': strong is better') }))
  R.ITG_WORDS.forEach(w => assert.strictEqual(R.ITG_ENVOYS.filter(e => e == w).length, 2, 'two envoys for ' + w))
}
rules(engine())

// ---------- the texts ----------
const R = engine(), langs = fs.readdirSync(path.join(ASSETS, 'lang')).filter(f => f.endsWith('.json'))
assert.strictEqual(langs.length, 11)
const game = read('dune_intrigue.js'), used = []
;(game.match(/(?:TR|TO|TJ|dvButton)\((?:[\w.]+ \? )?'itg\.[\w.]+'/g) || []).forEach(m => used.push(m.match(/itg\.([\w.]+)/)[1]))
;['weak', 'empty', 'off', 'wrong', 'button'].forEach(k => used.push(k))
;(game.match(/itgNo\(p, '\w+'/g) || []).forEach(m => used.push('no.' + m.match(/'(\w+)'/)[1]))
;['mine', 'most', 'full'].forEach(k => used.push('no.' + k))
Object.keys(R.ITG_POSTS).forEach(k => used.push('post.' + k, 'task.' + k))
Object.keys(R.ITG_CARDS).forEach(k => used.push('card.' + k, 'does.' + k))
R.ITG_WORDS.forEach(k => used.push('word.' + k))
R.ITG_ENVOYS.forEach((w, i) => used.push('envoy.' + i))
const keys = used.filter((k, i) => !k.endsWith('.') && used.indexOf(k) == i)
const count = t => (t.match(/%s/g) || []).length
const en = JSON.parse(fs.readFileSync(path.join(ASSETS, 'lang/en_us.json'), 'utf8'))
langs.forEach(f => {
  const l = JSON.parse(fs.readFileSync(path.join(ASSETS, 'lang', f), 'utf8'))
  keys.forEach(k => { assert(l['dune.itg.' + k], f + ': no text ' + k); assert.strictEqual(count(l['dune.itg.' + k]), count(en['dune.itg.' + k]), f + ': %s of ' + k) })
  Object.keys(l).filter(k => k.startsWith('dune.itg.')).forEach(k => assert(keys.indexOf(k.slice(9)) >= 0, f + ': a text nobody says ' + k))
})
const guide = path.join(ASSETS, 'patchouli_books/guide')
langs.forEach(f => {
  const page = JSON.parse(fs.readFileSync(path.join(guide, f.replace('.json', ''), 'entries/front.json'), 'utf8')).pages.find(p => p.anchor == 'intrigue')
  assert(page, f + ': no page of the cards')
  assert.strictEqual(page.text.match(/\$\(l\)\d+\$\(\)/g).map(m => m.replace(/\D/g, '')).join(), String(R.ITG.apart), f + ': other numbers than the game')
})

// ---------- the game asks the cards ----------
const asks = {
  'dune_front.js': /'\/dune_intrigue'\)[\s\S]*itgForget\(s\)/, 'dune_wargoods.js': /itgBlinds\(s\)/, 'dune_appuis.js': /itgBlinds\(s\)/, 'dune_baton.js': /itgBaton\(s, p\)/,
  'dune_lots.js': /intrigue: \(s, q, on\) => itgSwitch\(/, 'dune_counsel.js': /\['dune_intrigue', 'itg\.title'/
}
Object.keys(asks).forEach(f => assert(asks[f].test(read(f)), f + ' does not ask the cards'))
Object.keys(R.ITG_CARDS).forEach(k => assert(new RegExp("k == '" + k + "'").test(game.slice(game.indexOf('function itgEffect'))), 'the card ' + k + ' does nothing'))
R.ITG.supply.forEach(g => assert(/^[a-z]+:[a-z_]+$/.test(g[0]) && g[1] > 0))

// ---------- injected defects ----------
const defects = {
  'cards kept for the next operation': s => s.replace('Object.assign(st, itgNew(), { open: open, op: op })', 'st.op = op'),
  'the lot closes with each operation': s => s.replace('{ open: open, op: op }', '{ op: op }'),
  'one player holds everything': s => s.replace(">= itgMost(players)) return 'most'", ">= 9) return 'most'"),
  'a post without a limit': s => s.replace("? 'full' : ''", "? '' : ''"),
  'the same post twice': s => s.replace("if (itgSeat(st, id, post)) return 'mine'", ''),
  'a finished post is given back': s => s.replace('if (!q || q.done) return false', 'if (!q) return false'),
  'a bad word gives a strong card': s => s.replace('w: strong ? 1 : 0', 'w: 1'),
  'the same card twice': s => s.replace('if (hand.some(c => c.k == k))', 'if (false)'),
  'the officer is as good as a player': s => s.replace('[rnd() < 0.5 ? 0 : 1], w: 0 }', '[rnd() < 0.5 ? 0 : 1], w: 1 }'),
  'the officer comes twice': s => s.replace('if (st.snap) return []', ''),
  'cards lost when the battle starts again': s => s.replace('st.hands = st.snap.hands', ''),
  'cards one after the other': s => s.replace("if (itgWait(st, now) > 0) return 'wait'", ''),
  'a card played for ever': s => s.replace('return from.splice(best, 1)[0]', 'return from[best]'),
  'the weak one first': s => s.replace('c.w > from[best].w', 'c.w < from[best].w'),
  'who left keeps the post': s => s.replace('q.done || here.indexOf(q.id) >= 0', 'true')
}
Object.keys(defects).forEach(name => {
  let seen = ''
  const bad = engine(defects[name])
  try { rules(bad) } catch (err) { seen = String(err.message).split('\n')[0] }
  assert(seen, 'defect not seen: ' + name)
  if (process.env.SHOW) console.log(name + ' -> ' + seen)
})
console.log('intrigue: ok, ' + Object.keys(defects).length + ' defects seen')
