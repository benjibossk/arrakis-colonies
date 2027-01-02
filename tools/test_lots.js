// The register of the lots (dune_lots_engine.js, dune_lots.js): node tools/test_lots.js
// 1. every script with a closed state is in the register, with the default we decided  2. a new world, an old world,
// an operator, a restart  3. injected defects: each must be seen (SHOW=1 prints by which check)
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts'), read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const LANG = path.join(__dirname, '../server/kubejs/assets/dune/lang')

// The default of every lot. Opening a tried lot for everybody is changed here and in the register, on purpose twice
const OPEN = ('tribute_debt silo teller intrigue rally lands rakis dfive evening giedi ixian network industry prisoner spicerun scarab floaters smugbase buriedrig createlife salusa lostsietch blade ranks villages pilots heirloom errands sortie surplus front sbo emperor oldschools chk trains salusafolk rbr lwk signet trail sled belt ambush handarms missionaria plan_orders ' +
  'groundcars warmap banners line case lct breakers chz sea campaign flm betrayal fall crusade siege freight sietchfarm rockline titles supply appuis banner trophies provoke greatbattle voice').split(' ')
// a wave holds the lots that wait for their trial, as { 1: 'name name' }. None waits today
const WAVES = {}
// switches that are not a lot: the trial mode of an operator
const NOT_LOTS = { dune_guerrilla_test: 'trial', dune_campaign_test: 'trial', dune_crus_test: 'trial', dune_tactics_test: 'trial', dune_lne_test: 'trial' }

function engine(defect) {
  let src = read('dune_lots_engine.js')
  if (defect) { const was = src; src = defect(src); assert(src != was, 'the defect changes something') }
  const c = vm.createContext({ console })
  vm.runInContext(src + '\n;this.R = { LOTS, LOTS_REST, lotsRead, lotsLook, lotsPick, lotsFind, lotsChose, lotsFree }', c)
  return c.R
}

// ---------- 1. the scripts against the register ----------
function register(R) {
  const ids = R.LOTS.map(l => l.id)
  assert.strictEqual(new Set(ids).size, ids.length, 'one line a lot')
  assert.deepStrictEqual(Array.from(ids.filter(id => R.lotsFind(id).open)).sort(), OPEN.slice().sort(), 'open by default')
  Object.keys(WAVES).forEach(w => assert.deepStrictEqual(Array.from(R.lotsPick(w).map(l => l.id)).sort(), WAVES[w].split(' ').sort(), 'wave ' + w))
  R.LOTS.forEach(l => {
    assert(l.open == (l.wave == 0), l.id + ': a lot of a wave stays closed until its trial')
    assert(l.always || l.quiet || l.says, l.id + ' opens without a word')
    assert(!l.need || R.lotsFind(l.need), l.id + ' needs a lot that is not there')
    assert(!l.need || !l.open || ids.indexOf(l.need) < ids.indexOf(l.id) && R.lotsFind(l.need).open, l.id + ' waits for a lot that stays closed')
    Object.keys(l.when || {}).forEach(k => assert(['oath', 'colony', 'travel', 'mission', 'era'].includes(k), l.id + ': ' + k))
  })
  const files = fs.readdirSync(DIR).filter(f => f.endsWith('.js') && !/^dune_lots/.test(f)), all = {}
  files.forEach(f => { all[f] = read(f) })
  const text = Object.values(all).join('\n')
  R.LOTS.forEach(l => {
    assert(text.includes("literal('" + l.cmd + "')"), 'no command /' + l.cmd)
    assert(text.includes("'" + (l.doc || l.key) + "'"), l.id + ': no script reads ' + (l.doc || l.key))
  })
  const cmds = new Set(R.LOTS.map(l => l.cmd)), keys = new Set(R.LOTS.map(l => l.key || l.doc)), missing = []
  // a file that has a switch must own the command, or the key or document, of a lot
  const mine = f => R.LOTS.some(l => all[f].includes("literal('" + l.cmd + "')") || all[f].includes("'" + (l.key || l.doc) + "'"))
  files.forEach(f => {
    const src = all[f]
    const says = /(?:[Cc]losed|[Ss]hut) until (?:an? |the )?operator|[Cc]losed by default|kept shut/.test(src)
    const flips = /literal\('(?:on|off)'\)|\['on', 'off'\]|flip\((?:true|false)|(?:turn|gate|set)\((?:true|false|'1'|'0')\)/.test(src) && /'(?:\w+\.)?(?:no\.)?closed'|\.closed'|_open'|_on'/.test(src)
    if ((says || flips) && !mine(f) ) missing.push(f)
    ;(src.match(/persistentData\.put(?:Boolean|Int|String)\('(\w+_(?:on|open))'/g) || []).forEach(m => {
      const key = /'(\w+)'/.exec(m)[1]
      if (/server|\bs\.persistentData/.test(src.slice(Math.max(0, src.indexOf(m) - 20), src.indexOf(m) + 30)) && !keys.has(key) && !NOT_LOTS[key]) missing.push(f + ' ' + key)
    })
  })
  assert.deepStrictEqual(missing, [], 'a closed state that is not in the register')
  assert(cmds.size == R.LOTS.length, 'one command a lot')
}

// ---------- 2. the game ----------
function tag(data) {
  const d = data
  return { d, contains: k => k in d, getString: k => typeof d[k] == 'string' ? d[k] : '', getInt: k => Number(d[k]) || 0, getBoolean: k => !!Number(d[k]),
    putString: (k, v) => { d[k] = String(v) }, putInt: (k, v) => { d[k] = v }, putBoolean: (k, v) => { d[k] = v ? 1 : 0 } }
}
// Every switch by its own name; the documents are written as the real ones are
const DOCS = { tlrSwitch: ['dune_teller', 'open'], itgSwitch: ['dune_intrigue', 'open'], bltSwitch: ['dune_belt', 'open'], bladeSwitch: ['dune_blade', 'open'], brgSwitch: ['dune_buriedrig', 'open'], cseSwitch: ['dune_case', 'open'],
  clSwitch: ['dune_works', 'open'], cldSwitch: ['dune_freight', 'open'], gdiSwitch: ['dune_giedi', 'open'], indSwitch: ['dune_industry', 'open'],
  ixnSwitch: ['dune_ixian', 'open'], lsiSwitch: ['dune_lsi', 'open'], mprSwitch: ['dune_mpr', 'open'], netSwitch: ['dune_network', 'open'],
  rlSwitch: ['dune_rockline', 'open'], slsSwitch: ['dune_salusa', 'open'], slhSwitch: ['dune_slh', 'open'], seaSwitch: ['dune_sea', 'open'],
  sfSwitch: ['dune_sietchfarm', 'open'], fallSwitch: ['dune_fall', 'on'], rakisSwitch: ['dune_fall', 'ron'], rlySwitch: ['dune_rally', 'open'], trlOps: ['dune_trail', 'on'] }
const KEYS = { lneSwitch: 'dune_lne_on', apuSwitch: 'dune_appuis', supSwitch: 'dune_supply', chzGate: 'dune_chz_open', siloSwitch: 'dune_silo' }
function world(data, group, eng, broken) {
  const w = { data: data || {}, group: Object.assign({ online: 1, oath: '', colony: 0, travel: 0, mission: 0, era: 1 }, group), told: [], log: [], tick: null, cmd: {}, calls: [] }
  const text = (k, a) => ({ k, color: () => ({ k }) })
  const s = { persistentData: tag(w.data), tell: t => w.told.push(t.k), getTickCount: () => 613, scheduleInTicks: (n, fn) => fn() }
  const node = name => ({ name, kids: {}, requires(f) { this.guard = f; return this }, then(k) { this.kids[k.name] = k; return this }, executes(f) { this.run = f; return this } })
  const ctx = { console: { info: () => {}, warn: m => w.log.push(m), error: m => w.log.push(m) }, TR: k => text(k), Text: { of: t => t },
    joueurs: () => w.group.online ? [{}] : [], getFaction: () => w.group.oath, dvTravelOpen: () => !!w.group.travel,
    frontColonies: () => w.group.colony ? [{ x: 0, z: 0, owner: 'a' }] : [{ x: 0, z: 0, owner: '', post: true }],
    opsLoad: () => ({ done: Object.fromEntries(Array.from({ length: w.group.mission }, (_, i) => ['m' + i, 1])) }), eraLoad: () => ({ era: w.group.era }),
    ServerEvents: { tick: f => { w.tick = () => f({ server: s }) }, commandRegistry: f => { w.reg = f } } }
  const doc = (k, f, on) => { const x = JSON.parse(w.data[k] || '{}'); x[f] = on; w.data[k] = JSON.stringify(x) }
  Object.keys(DOCS).forEach(n => { ctx[n] = (srv, q, on) => { if (broken == n) throw new Error('broken'); w.calls.push(n); q.tell('x'); doc(DOCS[n][0], DOCS[n][1], n == 'trlOps' ? on == 'on' : on) } })
  Object.keys(KEYS).forEach(n => { ctx[n] = (srv, q, on) => { w.calls.push(n); q.tell('x'); s.persistentData.putBoolean(KEYS[n], on) } })
  ctx.flmSet = (srv, on) => s.persistentData.putBoolean('dune_flm', on); ctx.hnaSet = (srv, on) => s.persistentData.putBoolean('dune_handarms', on)
  ctx.sprOp = (srv, on) => s.persistentData.putBoolean('spr_on', on == 'on'); ctx.trnSwitch = (srv, m) => s.persistentData.putInt('trn_open', m == 'on' ? 1 : 0)
  ctx.frontSwitch = (srv, on) => s.persistentData.putBoolean('dune_front_off', !on)
  Object.entries({ ambSwitch: 'dune_guerrilla_on', cmpSwitch: 'dune_campaign_on', pordSwitch: 'dune_tactics_on' }).forEach(([n, k]) => { ctx[n] = (srv, on) => { s.tell(text('LOUD')); s.persistentData.putBoolean(k, on) } })
  ctx.d5xRead = () => { const x = JSON.parse(w.data.dune_d5x || '{}'); return { open: !!x.open, evenings: !!x.evenings, ways: {}, evening: x.evening || null } }
  ctx.d5xWrite = (srv, x) => { w.data.dune_d5x = JSON.stringify(x) }
  vm.createContext(ctx)
  const long = read('dune_long.js')
  vm.runInContext(long + '\n' + read('dune_lots.js') + '\n' + eng, ctx)
  w.s = s; w.ctx = ctx
  const word = { create: () => 'word', getResult: c => c.word }
  w.reg({ commands: { literal: node, argument: node }, arguments: { WORD: word }, register: r => { w.root = r } })
  w.op = (how, what) => {
    const out = [], c = { word: what, source: { server: s, player: null, sendSystemMessage: t => out.push(t) } }
    ;(how ? w.root.kids[how].kids.lot : w.root).run(c)
    return out
  }
  w.said = id => vm.runInContext('lotsSaid', ctx)(s, vm.runInContext('lotsFind', ctx)(id))
  w.opened = () => OPEN.concat(Object.values(WAVES).join(' ').split(' ').filter(Boolean)).filter(id => w.said(id) === true)
  w.minutes = n => { for (let i = 0; i < n; i++) w.tick() }
  return w
}
const FULL = { oath: 'fremen', colony: 1, travel: 1, mission: 20, era: 6 }
function game(R, eng) {
  // a new world: nothing but the front before the oath, then lot after lot
  let w = world({}, {}, eng)
  w.minutes(60); assert.deepStrictEqual(w.opened(), ['front'], 'nothing opens before the oath'); assert.deepStrictEqual(w.told, [])
  Object.assign(w.group, { online: 0, oath: 'fremen', mission: 9, colony: 1 }); w.minutes(60)
  assert.deepStrictEqual(w.opened(), ['front'], 'nobody online, nothing opens')
  Object.assign(w.group, { online: 1, mission: 0, colony: 0 }); w.minutes(1)
  assert.deepStrictEqual(w.opened().sort(), ['chk', 'dfive', 'emperor', 'errands', 'front', 'oldschools', 'sbo', 'signet'], 'the oath'); assert.deepStrictEqual(w.told, ['lots.news.house'])
  w.minutes(60); assert(w.said('errands') === true && w.said('titles') === true, 'the requests are there from the oath, the titles come in their turn')
  assert.strictEqual(w.data.emp_used, 1, 'the camp of the emperor may be put away again')
  const words = w.told.length; w.group.mission = 1; w.minutes(5); assert(w.told.length <= words + 1, 'one word at a time'); w.minutes(60)
  assert.deepStrictEqual(w.opened().filter(id => ['trail', 'sled', 'belt', 'ambush'].includes(id)), ['trail', 'sled'])
  // everything is done: all the lots of the default, and none of a wave, never two words within the rest
  w = world({}, FULL, eng)
  let last = -99
  for (let i = 0; i < 900; i++) {
    const n = w.told.length; w.minutes(1)
    assert(w.told.length - n <= 1, 'two words at once')
    if (w.told.length > n) { assert(i - last >= R.LOTS_REST, 'words too close: ' + (i - last)); last = i }
  }
  assert.deepStrictEqual(w.opened().sort(), OPEN.slice().sort(), 'all of the default, none of the waves')
  assert(!w.told.includes('LOUD'), 'the switches that tell everybody are not used to open'); assert.deepStrictEqual(w.log, [])
  const calls = w.calls.length, saved = JSON.stringify(w.data)
  // a restart: nothing opens twice, nothing is told again
  let again = world(w.data, FULL, eng); again.minutes(100)
  assert.strictEqual(again.told.length, 0); assert.strictEqual(again.calls.length, 0); assert.strictEqual(JSON.stringify(again.data), saved); assert(calls > 0)
  // an operator closes with the old command, by its key or its document: it stays closed, also after a restart
  again.data.dune_breakers = 0; again.data.dune_belt = JSON.stringify({ open: false }); again.data.sgn_on = '0'
  again.minutes(60); again = world(again.data, FULL, eng); again.minutes(300)
  ;['breakers', 'belt', 'signet'].forEach(id => assert.strictEqual(again.said(id), false, id + ' was closed by an operator'))
  // an old world, before the register: what was closed by hand stays closed, what was open stays open, and it is not told
  w = world({ dune_breakers: 0, osc_open: 0, dune_belt: '{"open":false,"next":4}', dune_supply: 1, dune_front_off: 1, dune_case: '{"open":true,"runs":[]}', vil_on: '0' }, FULL, eng)
  w.minutes(900)
  ;['breakers', 'oldschools', 'belt', 'front', 'villages'].forEach(id => assert.strictEqual(w.said(id), false, id + ' of an old world'))
  ;['supply', 'case', 'sea'].forEach(id => assert.strictEqual(w.said(id), true, id)); assert(w.said('lwk') !== true, 'needs the schools')
  // an operator closes a lot that was not open yet
  w = world({}, FULL, eng); assert.deepStrictEqual(w.op('close', 'sea'), ['sea: closed']); w.op('close', 'lands')
  assert(w.op('', '').some(l => /sea: closed by an operator/.test(l)) && w.op('', '').some(l => /rakis: waits: colony 1, era 5/.test(l))); w.op('open', 'rakis')
  assert.deepStrictEqual(w.opened().sort(), ['front', 'rakis']); w.minutes(900); assert.strictEqual(w.said('lands'), false, 'closed by an operator before it opened'); assert.strictEqual(w.said('sea'), false)
  w.op('auto', 'sea'); assert(w.op('', '').some(l => /sea: waits/.test(l))); w.minutes(30); assert.strictEqual(w.said('sea'), true, 'given back')
  w.op('close', '0'); assert.deepStrictEqual(w.opened(), []); assert.deepStrictEqual(w.op('open', '5'), ['No such lot or wave: 5'])
  assert.deepStrictEqual(w.op('open', 'nothing'), ['No such lot or wave: nothing']); assert(!w.root.guard({ hasPermission: n => n < 2 }))
  w = world({}, {}, eng); w.op('open', 'all'); assert.strictEqual(w.opened().length, R.LOTS.length); w.op('close', 'all'); assert.deepStrictEqual(w.opened(), []); assert.deepStrictEqual(w.log, [])
  // the old command of dune_d5x.js, on a lot that waits
  w = world({}, FULL, eng); vm.runInContext('lotsSay', w.ctx)(w.s, 'evening'); assert(JSON.parse(w.data.dune_lots).did.evening)
  // the document of the fall is written at the first login, closed: nobody chose, it opens like the others
  w = world({ dune_fall: '{"on":false,"treason":false,"run":null}' }, FULL, eng); w.minutes(900); assert.strictEqual(w.said('fall'), true, 'the fall opens after a login')
  assert(/x\.on = on\n\s+fallSave\(s, x\)\n(?:\s*\/\/.*\n)?\s+lotsSay\(s, 'fall'\)/.test(fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_fall.js'), 'utf8').replace(/\r/g, '')), 'the old command of the fall says that somebody chose')
  // one lot that fails does not stop the others, and its document is not touched
  w = world({}, FULL, eng, 'bltSwitch'); w.minutes(900); assert(w.said('sea')); assert.strictEqual(w.log.length, 1)
  w = world({ dune_belt: '{broken' }, FULL, eng); w.minutes(900); assert.strictEqual(w.data.dune_belt, '{broken'); assert(w.said('sea'))
}
function texts(R) {
  const want = Array.from(new Set(R.LOTS.filter(l => l.says).map(l => 'dune.lots.news.' + l.says)))
  fs.readdirSync(LANG).forEach(f => { const t = JSON.parse(fs.readFileSync(path.join(LANG, f), 'utf8')); want.forEach(k => assert(t[k], f + ' ' + k)) })
}
// the switches named by the game side exist under that name
function names() {
  const all = fs.readdirSync(DIR).filter(f => !/^dune_lots/.test(f)).map(read).join('\n'), src = read('dune_lots.js')
  const used = src.match(/\b(?:\w+Switch|chzGate|flmSet|hnaSet|sprOp|trlOps|d5xRead|d5xWrite)\b(?=\()/g)
  assert(used.length > 28)
  used.forEach(n => assert(new RegExp('function ' + n + '\\(|const ' + n + ' = ').test(all), 'no function ' + n))
}

const good = engine(); register(good); names(); texts(good); game(good, read('dune_lots_engine.js'))
const swap = (a, b) => src => src.replace(a, b)
const DEFECTS = { 'a lot is missing': swap(/ {2}\{ id: 'blade'.*\n/, ''), 'a wave opens': swap("cmd: 'dune_lands', wave: 0", "cmd: 'dune_lands', wave: 5"), 'a lot stays shut': swap("cmd: 'dune_rakis', wave: 0, open: true", "cmd: 'dune_rakis', wave: 0, open: false"),
  'a login closes the fall': swap("f: 'on', soft: true", "f: 'on'"),
  'no rest': swap('st.rest = LOTS_REST', 'st.rest = 0'), 'an operator is not heard': swap('now === false && !lot.soft && !st.free[lot.id]', 'false'),
  'the group is not asked': swap('!lotsReady(lot, has)', 'false'), 'need is forgotten': swap("lot.need && said(lotsFind(lot.need)) !== true ||", ''),
  'free is forgotten': swap('st.free[id] = 1', ''), 'told twice': swap('told = true;', '') }
Object.keys(DEFECTS).forEach(name => {
  let seen = ''
  try { const R = engine(DEFECTS[name]); register(R); game(R, DEFECTS[name](read('dune_lots_engine.js'))) } catch (err) { seen = String(err.message).split('\n')[0] }
  assert(seen, 'not seen: ' + name)
  if (process.env.SHOW) console.log(name + ' -> ' + seen)
})
console.log('lots: ' + good.LOTS.length + ' in the register, ' + OPEN.length + ' open by default, ' + Object.keys(WAVES).length + ' waves; ' + Object.keys(DEFECTS).length + ' defects seen')
