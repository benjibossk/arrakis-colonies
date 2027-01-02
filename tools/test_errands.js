// The small requests and the titles (dune_errands_engine.js, dune_titles_engine.js): node tools/test_errands.js
// 1. the written requests  2. offers, caps and ends  3. the titles  4. every text in 11 languages
// 5. injected defects: each must be seen (SHOW=1 prints by which check)
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts'), read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const LANG = path.join(__dirname, '../server/kubejs/assets/dune/lang')

function engine(defect) {
  let src = read('dune_errands_engine.js') + '\n' + read('dune_titles_engine.js')
  if (defect) { const was = src; src = defect(src); assert(src != was, 'the defect changes something') }
  const c = vm.createContext({ console })
  vm.runInContext(src + '\n;this.R = { ERR, ERR_REQS, ERR_HOUSE, ERR_GIFT, errFind, errHash, errRead, errRoll, errFits, errOffer, errTake, errRun, errDrop,' +
    ' errDone, errMissed, errBand, errEscort, errDayOf, TTL, ttlFind, ttlRead, ttlCount, ttlEarned, ttlNews, ttlBear }', c)
  return c.R
}
const KINDS = ['fremen', 'village', 'fisher', 'worker', 'city', 'port', 'court', 'sister']
const nobody = () => false
const ctx = (day, more) => Object.assign({ day: day, house: '', foe: nobody, friend: nobody, other: true }, more)

function requests(R) {
  const ids = R.ERR_REQS.map(r => r.id)
  assert.strictEqual(new Set(ids).size, ids.length, 'one id a request')
  assert(ids.length >= 25, 'at least 25 requests')
  const fams = new Set(R.ERR_REQS.map(r => r.fam))
  assert(fams.size >= 5, 'at least 5 families')
  R.ERR_REQS.forEach(r => {
    assert(r.who.every(k => KINDS.indexOf(k) >= 0), r.id + ': who asks')
    assert(r.pay > 0 && r.pay <= 20 && r.rep >= 1 && r.rep <= 2, r.id + ': modest pay')
    if (r.fam == 'bounty') assert(r.n >= 1 && r.n <= 3, r.id + ': a small band')
  })
  KINDS.forEach(k => {
    assert(R.ERR_HOUSE[k] && R.ERR_GIFT[k], k + ': house and gift')
    assert(R.ERR_REQS.filter(r => r.who.indexOf(k) >= 0 && !r.house).length >= 3, k + ': something for anybody')
  })
}

// somebody who has something to ask on this day
function asker(R, st, kind, day, more) {
  for (let i = 0; i < 400; i++) {
    const req = R.errOffer(st, 'npc' + i, kind, ctx(day, more))
    if (req) return { who: 'npc' + i, req: req }
  }
  return null
}

function play(R) {
  assert.strictEqual(R.errDayOf(0), 1)
  assert.strictEqual(R.errDayOf(24000), 2)
  let st = R.errRoll(R.errRead(''), 3)
  // some ask, not all; the same all day
  let asks = 0
  for (let i = 0; i < 1000; i++) {
    const a = R.errOffer(st, 'id-' + i, 'fremen', ctx(3)), b = R.errOffer(st, 'id-' + i, 'fremen', ctx(3))
    assert.strictEqual(a && a.id, b && b.id, 'the same request all day')
    if (a) { asks++; assert(a.who.indexOf('fremen') >= 0 && !a.house, 'only what this one may ask a stranger') }
  }
  assert(asks > 150 && asks < 350, 'about a quarter ask: ' + asks)
  // the fishers of the founding card (dune_found.js fndWants): on day 1, four of four ask, whatever was paid today
  const first = R.errRoll(R.errRead(''), 1), port = ['fisher-a', 'fisher-b', 'fisher-c', 'fisher-d']
  assert.strictEqual(port.filter(id => R.errOffer(first, id, 'fisher', ctx(1, { must: true }))).length, 4, 'four fishers of four')
  assert.strictEqual(port.filter(id => R.errOffer(Object.assign({}, first, { paid: R.ERR.paid }), id, 'fisher', ctx(1, { must: true }))).length, 4)
  assert(!R.errOffer(Object.assign({}, first, { no: ['fisher-a'] }), 'fisher-a', 'fisher', ctx(1, { must: true })), 'said once, not again that day')
  // the same in the five other Houses; never a bucket of water to somebody who may not have a bucket yet
  ;['worker', 'court', 'sister', 'port', 'fremen'].forEach(kind => {
    for (let i = 0; i < 60; i++) {
      const r = R.errOffer(first, kind + i, kind, ctx(1, { must: true, other: false }))
      assert(r && r.who.indexOf(kind) >= 0 && r.id != 'water', kind + ': always something to ask')
    }
  })
  // enemies, sworn requests, nobody to carry a word to
  assert(!asker(R, st, 'worker', 3, { foe: f => f == 'harkonnen' }), 'an enemy is asked nothing')
  for (let i = 0; i < 600; i++) {
    const a = R.errOffer(st, 'b' + i, 'fremen', ctx(3, { friend: f => f == 'harkonnen' }))
    assert(!a || a.band != 'harkonnen', 'never against a friend')
    const m = R.errOffer(st, 'c' + i, 'fremen', ctx(3, { other: false }))
    assert(!m || m.fam != 'message', 'no word without somebody to carry it to')
  }
  // refused today: not asked again today; tomorrow is another day
  let one = asker(R, st, 'fremen', 3)
  st.no.push(one.who)
  assert.strictEqual(R.errOffer(st, one.who, 'fremen', ctx(3)), null, 'refused is refused for the day')
  assert.strictEqual(R.errRoll(st, 4).no.length, 0)
  // three at once, never the same twice in a row
  st = R.errRoll(R.errRead(''), 1)
  for (let i = 0; i < 3; i++) {
    const a = asker(R, st, 'fremen', 1 + i)
    assert(a, 'somebody asks')
    assert(a.req.id != st.last, 'not the one just taken')
    R.errTake(st, a.req, { giver: a.who + '-' + i })
  }
  assert.strictEqual(new Set(st.run.map(r => r.id)).size, 3, 'no request held twice')
  assert.strictEqual(R.errTake(st, R.ERR_REQS[0], {}), null, 'three at once')
  assert.strictEqual(asker(R, st, 'village', 9), null, 'nothing offered to full hands')
  // nor one already held, even when it is not the last taken
  st = R.errRoll(R.errRead(''), 1)
  R.errTake(st, R.errFind('water'), { giver: 'g1' })
  R.errTake(st, R.errFind('pilgrim'), { giver: 'g2' })
  for (let i = 0; i < 800; i++) {
    const a = R.errOffer(st, 'e' + i, 'fremen', ctx(1))
    assert(!a || a.id != 'water' && a.id != 'pilgrim', 'no request held twice')
  }
  // the last one done is not offered again at once
  st = R.errRoll(R.errRead(''), 1)
  st.last = 'water'
  for (let i = 0; i < 800; i++) {
    const a = R.errOffer(st, 'd' + i, 'fremen', ctx(1))
    assert(!a || a.id != 'water', 'not the same twice in a row')
  }
  // the day's caps; the work is counted all the same; a new day pays again
  st = R.errRoll(R.errRead(''), 1)
  const bounty = R.errFind('raiders')
  let solari = 0, rep = 0, paid = 0, gifts = 0
  for (let i = 0; i < 9; i++) {
    const run = R.errTake(st, bounty, {}), out = R.errDone(st, run, 1)
    solari += out.solari; rep += out.rep; if (out.solari > 0) paid++; if (out.gift) gifts++
  }
  assert(solari <= R.ERR.solari && rep <= R.ERR.rep && paid <= R.ERR.paid, 'caps of a day')
  assert(solari > 0 && solari <= 40 && rep <= 2, 'the numbers we decided')
  assert(gifts >= 1 && gifts <= paid, 'a gift now and then, none past the cap')
  assert.strictEqual(st.done, 9, 'work counted past the cap')
  assert.strictEqual(R.errOffer(st, 'x', 'fremen', ctx(1)), null)
  assert(R.errDone(st, R.errTake(st, bounty, {}), 2).solari > 0, 'a new day pays again')
  // cheap ones too: four paid a day, whatever is left under the other caps
  st = R.errRoll(R.errRead(''), 1)
  let cheap = 0
  for (let i = 0; i < 9; i++) if (R.errDone(st, R.errTake(st, R.errFind('sticks'), {}), 1).solari > 0) cheap++
  assert.strictEqual(cheap, 4, 'four paid requests a day')
  // saved and read back; giving up costs nothing; nothing expires
  st = R.errRoll(R.errRead(''), 5)
  R.errTake(st, bounty, { giver: 'g', code: 'c' })
  const back = R.errRead(JSON.stringify(st))
  assert.deepStrictEqual(JSON.parse(JSON.stringify(back)), JSON.parse(JSON.stringify(st)), 'saved whole')
  R.errRoll(back, 900)
  assert.strictEqual(back.run.length, 1, 'nothing expires')
  const before = [back.done, back.solari, back.rep].join()
  assert(R.errDrop(back, back.run[0].n))
  assert.strictEqual([back.done, back.solari, back.rep].join(), before, 'giving up costs nothing')
  assert.strictEqual(back.run.length, 0)
  assert.strictEqual(R.errRead('not json').run.length, 0)
  // gone for good: closed after three looks in a row, not before
  const run = { lost: 0 }
  assert(!R.errMissed(run, false) && !R.errMissed(run, false) && !R.errMissed(run, true) && !R.errMissed(run, false), 'seen again: wait')
  assert(!R.errMissed(run, false) && R.errMissed(run, false), 'closed once gone')
  const band = {}
  assert(!R.errBand(band, 2) && !R.errBand(band, 0) && R.errBand(band, 0), 'a band is over after two empty looks')
  assert.strictEqual(R.errEscort(4, 3), 'there')
  assert.strictEqual(R.errEscort(60, 3), 'wait')
  assert.strictEqual(R.errEscort(30, 40), 'pull')
  assert.strictEqual(R.errEscort(10, 40), 'follow')
  assert.strictEqual(R.errEscort(2, 40), 'stay')
}

function titles(R) {
  const ids = R.TTL.map(t => t.id)
  assert.strictEqual(new Set(ids).size, ids.length)
  assert(ids.length >= 12, 'a dozen titles')
  const st = R.ttlRead(''), none = () => false
  assert.strictEqual(R.ttlEarned(st, 0, none).length, 0, 'nothing for free')
  assert(R.ttlEarned(st, 5, none).indexOf('helper') >= 0)
  assert(R.ttlEarned(st, 4, none).indexOf('helper') < 0)
  assert(R.ttlCount(st, 'worm', 2) && !R.ttlCount(st, 'worm', 2) && R.ttlCount(st, 'worm', 3), 'a worm once a day')
  assert(R.ttlCount(st, 'duel', 2) && R.ttlCount(st, 'duel', 2))
  const earned = R.ttlEarned(st, 0, f => f == 'last')
  assert(['rider', 'duellist', 'hand'].every(id => earned.indexOf(id) >= 0) && earned.indexOf('victor') < 0)
  assert.strictEqual(R.ttlNews(st, earned).length, earned.length)
  assert.strictEqual(R.ttlNews(st, earned).length, 0, 'told once')
  assert(!R.ttlBear(st, 'victor', earned) && st.bear == '', 'only an earned one')
  assert(R.ttlBear(st, 'hand', earned) && st.bear == 'hand')
  assert(R.ttlBear(st, '', earned) && st.bear == '')
}

// ---------- 4. the texts ----------
function texts(R) {
  const keys = []
  R.ERR_REQS.forEach(r => { keys.push('dune.dmd.ask.' + r.id); if (r.person || r.fam == 'escort') keys.push('dune.dmd.who.' + r.id) })
  KINDS.forEach(k => keys.push('dune.dmd.thanks.' + k))
  R.TTL.forEach(t => keys.push('dune.ttl.' + t.id))
  ;['fetch', 'message', 'find', 'person', 'escort', 'bounty'].forEach(k => keys.push('dune.dmd.hint.' + k))
  ;['yes', 'no', 'drop'].forEach(k => keys.push('dune.dmd.btn.' + k))
  ;['1', '2', '3'].forEach(k => keys.push('dune.ttl.greet.' + k))
  keys.push('dune.why.errand', 'dune.lots.news.folk')
  // every literal key the game scripts name
  const game = read('dune_errands.js') + read('dune_titles.js')
  let m
  const lit = /\b(?:TR|translate:)\s*\(?\s*'((?:dune\.)?(?:dmd|ttl)\.[a-z_.0-9]+[a-z0-9])'/g
  while ((m = lit.exec(game))) keys.push(m[1].indexOf('dune.') == 0 ? m[1] : 'dune.' + m[1])
  const files = fs.readdirSync(LANG).filter(f => f.endsWith('.json'))
  assert.strictEqual(files.length, 11, '11 languages')
  const en = JSON.parse(fs.readFileSync(path.join(LANG, 'en_us.json'), 'utf8').replace(/^\uFEFF/, ''))
  const slots = s => (s.match(/%s/g) || []).length
  files.forEach(f => {
    const t = JSON.parse(fs.readFileSync(path.join(LANG, f), 'utf8').replace(/^\uFEFF/, ''))
    keys.forEach(k => {
      assert(t[k] !== undefined, f + ': missing ' + k)
      assert.strictEqual(slots(t[k]), slots(en[k]), f + ': %s of ' + k)
    })
  })
  R.ERR_REQS.filter(r => r.fam == 'fetch' && r.n > 1).forEach(r => assert.strictEqual(slots(en['dune.dmd.ask.' + r.id]), 1, r.id + ': says how many'))
  return new Set(keys).size
}

// the guide says the numbers of the rules, in every language (tools/titles_guide.py)
function guide(R) {
  const dir = path.join(__dirname, '../server/kubejs/assets/dune/patchouli_books/guide')
  const langs = fs.readdirSync(dir).filter(l => fs.existsSync(path.join(dir, l, 'entries/equipe.json')))
  assert.strictEqual(langs.length, 11, 'the guide in 11 languages')
  langs.forEach(l => {
    const pages = JSON.parse(fs.readFileSync(path.join(dir, l, 'entries/equipe.json'), 'utf8')).pages
    const page = a => { const p = pages.filter(x => x.anchor == a); assert.strictEqual(p.length, 1, l + ': one page ' + a); return p[0].text }
    const said = page('requests').replace(/\$\([^)]*\)/g, ' ').match(/\d+/g)
    ;[R.ERR.max, R.ERR.solari].forEach(n => assert(said.indexOf(String(n)) >= 0, l + ': the guide says ' + n))
    page('titles')
  })
}
// both people who change titles have their button: the click on the counsellor is cancelled by dune_counsel.js, so theirs is a line of the page
function doors() {
  assert(/self: \[[^\]]*(\][^\]]*)*'dune_title menu', 'ttl\.ask'/.test(read('dune_counsel.js')), 'the counsellor offers the titles')
  const t = read('dune_titles.js')
  ;['dune_csl', 'dune_npc_guild_agent'].forEach(tag => assert(t.indexOf("tags.contains('" + tag + "')") > 0, 'the menu answers near ' + tag))
}

const R = engine()
guide(R); doors()
requests(R); play(R); titles(R)
const count = texts(R)

const swap = (a, b) => s => s.replace(a, b)
const DEFECTS = {
  'four at once': swap('max: 3,', 'max: 4,'),
  'no cap on solari': swap('solari: 40,', 'solari: 4000,'),
  'no cap on reputation': swap('rep: 2,  ', 'rep: 400,'),
  'paid without end': swap('st.paid >= ERR.paid) return out', 'false) return out'),
  'everybody asks': swap('chance: 25,', 'chance: 100,'),
  'the same twice': swap('return req.id != ctx.last &&', 'return'),
  'the same held twice': swap('!ctx.held.some(id => id == req.id)', 'true'),
  'an enemy asks': swap('ctx.foe(ERR_HOUSE[kind]) ||', ''),
  'against a friend': swap('|| req.band && ctx.friend(req.band)', ''),
  'a word to nobody': swap("req.fam == 'message' && !ctx.other", 'false'),
  'sworn for all': swap('if (req.house && req.house != ctx.house) return false', ''),
  'refusal forgotten': swap('|| st.no.indexOf(who) >= 0', ''),
  'no new day': swap('st.day = day; st.solari = 0; st.rep = 0; st.paid = 0;', 'st.day = day;'),
  'work lost past the cap': swap('  st.done++\n  const out', '  const out').bind(null),
  'closed too soon': swap('lost: 3,', 'lost: 1,'),
  'band over at once': swap('run.empty >= 2', 'run.empty >= 1'),
  'arrives from afar': swap('goal <= 6 && dist <= 16', 'goal <= 6'),
  'worm farmed': swap('if (st.day.worm == day) return false', ''),
  'title not earned': swap("if (id && earned.indexOf(id) < 0) return false", ''),
  'told again': swap('news.forEach(id => st.known.push(id))', '')
}
DEFECTS['a bucket of water asked first'] = swap("if (ctx.must && req.id == 'water') return false", '')
DEFECTS['work lost past the cap'] = s => s.replace(/ {2}st\.done\+\+\r?\n/, '').replace('st.paid++', 'st.paid++; st.done++')
Object.keys(DEFECTS).forEach(name => {
  let seen = null
  try { const bad = engine(DEFECTS[name]); requests(bad); play(bad); titles(bad) } catch (err) { seen = err }
  assert(seen && !/changes something/.test(seen.message), 'defect not seen: ' + name + (seen ? ' (' + seen.message + ')' : ''))
  if (process.env.SHOW) console.log(name, '->', seen.message.split('\n')[0])
})

// a click settles what it can before it reminds of anything: the one who waits for an escort may be given a message
function clicks(defect) {
  const all = read('dune_errands.js').replace(/\r\n/g, '\n'), from = all.indexOf('function errTouch'), to = all.indexOf('// ---------- the light look')
  let src = all.slice(from, to), click = null
  assert(from > 0 && to > from, 'the click is where it was')
  if (defect) { const was = src; src = defect(src); assert(src != was, 'the defect changes something') }
  const said = [], st = { run: [{ n: 1, id: 'e', giver: 'A' }, { n: 2, id: 'm', giver: 'B', to: 'A' }] }, p = { uuid: 'p', server: {}, level: {}, mainHandItem: { id: 'x' }, isCrouching: () => false }
  const word = k => ({ k: k, color() { return this }, append() { return this } })
  vm.runInNewContext(src, {
    ItemEvents: { entityInteracted: f => { click = f } }, errFind: id => ({ fam: id == 'e' ? 'escort' : 'message' }), errOpen: () => true, errTeam: () => [p], errGet: () => st, errAt: () => ({}),
    errSay: (q, en, t) => said.push(t.k), TR: word, errHint: () => word('hint'), errButtons: () => {}, errButton: () => {}, errKind: () => null,
    errFinish: (s, o, state, run) => { state.run = state.run.filter(r => r != run) }
  })
  const press = () => click({ player: p, server: {}, hand: 'MAIN_HAND', target: { uuid: 'A', tags: { contains: () => false } }, cancel: () => {} })
  press()
  assert.deepStrictEqual(st.run.map(r => r.n), [1], 'the message is given to one who waits for something else')
  press()
  assert.deepStrictEqual(said, ['dmd.received', 'dmd.remind'], 'then the reminder')
}
clicks()
assert.throws(() => clicks(swap('!remind || ', '')), /the message is given/)

console.log(`errands: ${R.ERR_REQS.length} requests, ${R.TTL.length} titles, ${count} texts in 11 languages; ${Object.keys(DEFECTS).length + 1} defects seen`)
