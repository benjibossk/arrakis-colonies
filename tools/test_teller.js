// The storyteller (dune_teller_engine.js, dune_teller.js): node tools/test_teller.js
// 1. the rules: beats, choices, heavy losses, raids  2. a long game of each tale  3. the texts and the guide say the numbers of
// the game  4. the other parts of the game really ask the storyteller  5. injected defects: each must be seen (SHOW=1)
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts'), read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const ASSETS = path.join(__dirname, '../server/kubejs/assets/dune')

function engine(defect) {
  let src = read('dune_teller_engine.js')
  if (defect) { const was = src; src = defect(src); assert(src != was, 'the defect changes something') }
  const c = vm.createContext({ console })
  vm.runInContext(src + '\n;this.R = { TLR, TLR_BEATS, TLR_MOST, TLR_TALES, tlrRead, tlrOf, tlrAsk, tlrRefuse, tlrWait, tlrPlay, tlrLoss, tlrDeath, tlrFactor, tlrRaid }', c)
  return c.R
}
const seeded = n => () => { n = (n * 16807) % 2147483647; return n / 2147483647 }
// hours of play of one tale: the minutes of each beat, and the beats one after the other
function long(R, tale, hours, seed) {
  const st = R.tlrRead('{"open":true}'), rnd = seeded(seed), t = R.tlrAsk(st, 'a', tale, rnd), got = { min: {}, list: [t.beat], raids: 0, last: [] }
  let since = 0
  for (let i = 0; i < hours * 180; i++) {
    got.min[t.beat] = (got.min[t.beat] || 0) + 1 / 3
    since += 1 / 3
    if (R.tlrPlay(t, 20, rnd)) { got.list.push(t.beat); got.last.push(since); since = 0; if (t.raid) got.raids++ }
  }
  got.camps = Object.keys(got.min).reduce((n, b) => n + got.min[b] * R.TLR_BEATS[b], 0) / (hours * 60)
  return got
}

function rules(R) {
  const st = R.tlrRead('')
  assert.strictEqual(JSON.stringify(st), '{"open":false,"teams":{}}', 'a new world: closed, no tale')
  assert.strictEqual(R.tlrRead('{broken').open, false, 'a broken state is a new one')
  assert.strictEqual(R.tlrRefuse(st, 'a', 'saga'), 'closed')
  st.open = true
  assert.strictEqual([R.tlrRefuse(st, 'a', 'war'), R.tlrRefuse(st, 'a', 'none'), R.tlrRefuse(st, 'a', 'saga')].join(), 'bad,same,', 'the refusals')
  assert.strictEqual(R.tlrFactor(R.tlrOf(st, 'a')), 1, 'no tale changes nothing')
  assert.strictEqual(R.tlrRaid(null, true, 99), '', 'no tale leaves the raids alone')
  // the saga: rise, peak, rest, again
  const t = R.tlrAsk(st, 'a', 'saga', () => 0)
  assert.strictEqual([t.beat, t.left].join(), 'rise,3600')
  assert.strictEqual(R.tlrOf(st, 'b'), null, 'one tale for each team')
  assert.strictEqual([R.tlrRefuse(st, 'a', 'saga'), R.tlrRefuse(st, 'a', 'calm'), R.tlrRefuse(st, 'a', 'none'), R.tlrWait(t)].join(), 'same,wait,wait,20', 'the storyteller is not hurried')
  assert.strictEqual(R.tlrPlay(t, 1200, () => 0), false)
  assert.strictEqual([R.tlrRefuse(st, 'a', 'calm'), R.tlrRefuse(st, 'a', 'none')].join(), ',', 'free after a while')
  assert.strictEqual([R.tlrPlay(t, 2400, () => 0), t.beat, t.raid].join(), 'true,peak,true', 'the wave brings a raid')
  assert.strictEqual([R.tlrRaid(t, false, R.TLR.nights), R.tlrRaid(t, false, R.TLR.nights - 1), R.tlrRaid(t, true, 99)].join(), 'send,,', 'one raid, never too soon')
  t.raid = false
  assert.strictEqual(R.tlrRaid(t, false, 99), '', 'sent once')
  R.tlrPlay(t, 1500, () => 0)
  assert.strictEqual([t.beat, R.tlrRaid(t, true, 99), R.tlrRaid(t, false, 99)].join(), 'rest,hold,', 'the rest holds a raid back and sends none')
  R.tlrPlay(t, 1200, () => 0)
  assert.strictEqual(t.beat, 'rise', 'the saga goes round')
  // deaths: a heavy loss
  assert.strictEqual([R.tlrDeath(t, 1), R.tlrDeath(t, 1), R.tlrDeath(t, 1)].join(), 'false,false,true', 'alone: the third death')
  t.dead = []
  R.tlrDeath(t, 1); R.tlrDeath(t, 1)
  R.tlrPlay(t, R.TLR.recent * 60, () => 0)
  assert.strictEqual(R.tlrDeath(t, 1), false, 'old deaths are forgotten')
  t.dead = []
  assert.strictEqual([1, 2, 3, 4, 5, 6].map(() => R.tlrDeath(t, 4)).indexOf(true), 5, 'four players: the sixth')
  assert.strictEqual([R.tlrLoss(t), t.beat, t.left, t.dead.length, t.raid].join(), 'true,rest,1800,0,false', 'the world lets them breathe')
  assert.strictEqual(R.tlrLoss(t), false, 'not twice in a row')
  R.tlrPlay(t, 1800, () => 0)
  assert.strictEqual([t.beat, t.step, t.breath].join(), 'rise,0,false', 'then the tale starts again')
  const since = t.since
  R.tlrAsk(st, 'a', 'calm', () => 0)
  assert.strictEqual(st.teams.a.since, since, 'another tale gives no new rest')
  assert.strictEqual([R.tlrAsk(st, 'a', 'none', () => 0), Object.keys(st.teams).length].join(), ',0', 'the tale ends')
  assert.strictEqual(R.tlrRead(JSON.stringify({ open: true, teams: { a: t } })).teams.a.beat, 'rise', 'read back')
  // numbers that hold together
  assert.strictEqual(R.TLR_MOST, Math.max(...Object.values(R.TLR_BEATS)), 'the most is the most')
  assert(R.TLR_BEATS.rest < R.TLR_BEATS.calm && R.TLR_BEATS.calm < 1 && 1 < R.TLR_BEATS.rise && R.TLR_BEATS.rise < R.TLR_BEATS.peak)
  // long games
  const saga = long(R, 'saga', 40, 7), calm = long(R, 'calm', 40, 7), wild = long(R, 'wild', 200, 7)
  assert(saga.camps > 1 && saga.camps < 1.35, 'the saga: a little more than usual, ' + saga.camps)
  assert(calm.camps > 0.4 && calm.camps < 0.7, 'the calm tale: about half, ' + calm.camps)
  assert(wild.camps > 0.7 && wild.camps < 1.2, 'the wild tale: about as usual, ' + wild.camps)
  assert.strictEqual(calm.raids, 0, 'the calm tale never brings a raid')
  assert.strictEqual(saga.raids, saga.list.filter(b => b == 'peak').length, 'every wave of the saga brings one')
  assert(wild.raids > 10 && wild.raids < wild.list.filter(b => b == 'peak').length, 'half of the wild waves')
  assert(!wild.list.some((b, i) => b == 'peak' && wild.list[i - 1] == 'peak'), 'never two waves in a row')
  assert(Math.min(...wild.last) >= 9.9 && Math.max(...wild.last) <= 45.4 && new Set(wild.list).size == 4, 'the wild beats')
  return [saga, calm, wild].map(g => g.camps.toFixed(2)).join(' ')
}
const camps = rules(engine())

// ---------- the texts ----------
const R = engine(), langs = fs.readdirSync(path.join(ASSETS, 'lang')).filter(f => f.endsWith('.json'))
assert.strictEqual(langs.length, 11)
const game = read('dune_teller.js'), keys = ['title', 'how', 'now', 'none', 'line', 'loss', 'b.ask', 'b.none', 'asked', 'ended', 'on', 'off', 'no.closed', 'no.far', 'no.wait', 'no.same']
  .concat(Object.keys(R.TLR_TALES).map(k => 'tale.' + k), Object.keys(R.TLR_TALES).map(k => 'about.' + k), Object.keys(R.TLR_BEATS).map(k => 'beat.' + k))
;(game.match(/'tlr\.[a-z.]+[a-z]'/g) || []).forEach(m => assert(keys.indexOf(m.slice(5, -1)) >= 0, 'a text the test does not know: ' + m))
;(game.match(/tlrNo\(p, '\w+'/g) || []).forEach(m => assert(keys.indexOf('no.' + m.match(/'(\w+)'/)[1]) >= 0, m))
const count = t => (t.match(/%s/g) || []).length, en = JSON.parse(fs.readFileSync(path.join(ASSETS, 'lang/en_us.json'), 'utf8'))
langs.forEach(f => {
  const l = JSON.parse(fs.readFileSync(path.join(ASSETS, 'lang', f), 'utf8'))
  keys.forEach(k => { assert(l['dune.tlr.' + k], f + ': no text ' + k); assert.strictEqual(count(l['dune.tlr.' + k]), count(en['dune.tlr.' + k]), f + ': %s of ' + k) })
  Object.keys(l).filter(k => k.startsWith('dune.tlr.')).forEach(k => assert(keys.indexOf(k.slice(9)) >= 0, f + ': a text nobody says ' + k))
  assert(l['entity.dune.npc_teller'], f + ': no name')
  const page = JSON.parse(fs.readFileSync(path.join(ASSETS, 'patchouli_books/guide', f.replace('.json', ''), 'entries/equipe.json'), 'utf8')).pages.find(p => p.anchor == 'teller')
  assert(page, f + ': no page of the storyteller')
  assert.strictEqual(page.text.match(/\$\(l\)\d+\$\(\)/g).map(m => m.replace(/\D/g, '')).join(), R.TLR.breath + ',' + R.TLR.wait, f + ': other numbers than the game')
})

// ---------- the game asks the storyteller ----------
const asks = {
  'dune_camps.js': /roll > chance \* \(told \? tlrMost\(s\) : 1\)[\s\S]*roll > chance \* tlrCamp\(s, p\)/, 'dune_raids.js': /tlrColony\(server, colonie, raids\)/,
  'dune_front.js': /result == 'lost' && frontMem\.bat && [^\n]*tlrLostFight\(s, frontMem\.bat\.ids\)/, 'dune_lots.js': /teller: \(s, q, on\) => tlrSwitch\(/,
  'dune_counsel.js': /tlrPlaces\(s\)[\s\S]*|\['dune_teller', 'tlr\.title'/, 'dune_errands.js': /contains\('dune_tlr'\)/
}
Object.keys(asks).forEach(f => assert(asks[f].test(read(f)), f + ' does not ask the storyteller'))
assert(/\['dune_teller', 'tlr\.title'/.test(read('dune_counsel.js')), 'the counsellor does not send there')
assert(read('dune_camps.js').split('ServerEvents.tick').some(b => /tlrMost/.test(b) && b.slice(0, b.indexOf('houseSkill(')).split('Math.random()').length == 2), 'a camp is drawn once')
// one drawing, two limits: the chance of a camp is the usual one times the beat
;[0.2, 0.4, 1, 1.25, 1.8].forEach(k => {
  const rnd = seeded(5); let n = 0
  for (let i = 0; i < 200000; i++) { const roll = rnd(); if (roll > 0.05 * R.TLR_MOST) continue; if (roll > 0.05 * k) continue; n++ }
  assert(Math.abs(n / 200000 - 0.05 * k) < 0.003, 'the chance follows the beat ' + k)
})

// ---------- injected defects ----------
const defects = {
  'two waves in a row': s => s.replace("b != 'peak' || t.beat != 'peak'", 'true'),
  'the tale never turns': s => s.replace('(t.step + 1) %', 't.step %').replace('step: -1', 'step: 0'),
  'the calm tale brings raids': s => s.replace("raid: 0, beats", "raid: 1, beats"),
  'asked again at once': s => s.replace("t.played < TLR.wait * 60 ? 'wait' : ''", "false ? 'wait' : ''"),
  'a rest that sends raids': s => s.replace("if (t.beat == 'rest') return planned ? 'hold' : ''", "if (t.beat == 'rest') return planned ? 'hold' : 'send'"),
  'a raid too soon': s => s.replace('nights >= TLR.nights', 'true'),
  'old deaths count': s => s.replace('t.played - at < TLR.recent * 60', 'true'),
  'four players die as fast as one': s => s.replace('TLR.deaths + there', 'TLR.deaths + 1'),
  'a rest after each loss': s => s.replace('if (t.since < TLR.again * 60) return false', ''),
  'a new tale gives a new rest': s => s.replace('since: old ? old.since : TLR.again * 60', 'since: TLR.again * 60'),
  'the wave goes on after a loss': s => s.replace("t.left = TLR.breath * 60\n  t.raid = false", "t.left = TLR.breath * 60\n  t.raid = true"),
  'the tale goes on where it was': s => s.replace('if (t.breath) t.step = -1', 'if (false) t.step = -1'),
  'a closed teller still tells': s => s.replace('(st.open && st.teams[team])', '(st.teams[team])').replace("if (!st.open) return 'closed'", '')
}
Object.keys(defects).forEach(name => {
  let seen = ''
  const bad = engine(s => defects[name](s.replace(/\r\n/g, '\n')))
  try { rules(bad) } catch (err) { seen = String(err.message).split('\n')[0] }
  assert(seen, 'defect not seen: ' + name)
  if (process.env.SHOW) console.log(name + ' -> ' + seen)
})
console.log('teller: camps ' + camps + ' times the usual (saga, calm, wild); ' + Object.keys(defects).length + ' defects seen')
