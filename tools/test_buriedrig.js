// The buried harvester: node tools/test_buriedrig.js
// 1. the rules  2. the wreck file against the rules  3. the game side on the false server: the drill, the worm, the
// engine, the end of the wreck  4. the texts  5. injected defects: each must be seen
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib')
const { makeWorld, boot, player, seconds, restart, GROUND } = require('./fake_game.js')
const ROOT = path.join(__dirname, '../server/kubejs'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8')
const LOCALES = ['de_de', 'en_us', 'es_es', 'fr_fr', 'it_it', 'ja_jp', 'ko_kr', 'pl_pl', 'pt_br', 'ru_ru', 'zh_cn']
const LANGS = LOCALES.map(l => [l, JSON.parse(read(`assets/dune/lang/${l}.json`))])
const GAME = read('server_scripts/dune_buriedrig.js'), RULES = read('server_scripts/dune_buriedrig_engine.js')
const NAMES = ['BRG', 'brgState', 'brgStart', 'brgCells', 'brgSettle', 'brgDrilled', 'brgHeard', 'brgPassed', 'brgLoose', 'brgOver', 'brgTheirs']

function engine(defect) {
  const ctx = vm.createContext({})
  vm.runInContext(RULES, ctx)
  if (defect) vm.runInContext(defect, ctx)
  return vm.runInContext(`;({ ${NAMES.join(', ')} })`, ctx)
}
function rules(g) {
  assert.strictEqual(g.brgState(null).open, false)
  assert.strictEqual(g.brgState({ open: 1 }).open, false, 'open by a strange value')
  const s = g.brgStart(true), cells = g.brgCells()
  assert.strictEqual(cells.length, 27)
  assert(cells.every(c => c.join() != g.BRG.engine.join()), 'the engine is in its own plug')
  g.brgSettle(s, 1000)
  assert(!g.brgDrilled(s, 27, 1010) && g.brgDrilled(s, 26, 1100), 'a block cut is not seen')
  assert.strictEqual(g.brgHeard(s, 1100), 1100 + g.BRG.sign)
  assert.strictEqual(g.brgHeard(s, 1200), null, 'two worms for one drill')
  assert(g.BRG.sign >= 1200, 'no time to stop the machine')
  // stopped in time: nothing is lost. Still at work: the sand comes back, less than what a passage lets drill
  assert.strictEqual(g.brgPassed(s, s.due), 0, 'whoever stops the drill in time is punished')
  assert.strictEqual(g.brgHeard(s, s.calm - 1), null, 'the worm never rests')
  g.brgDrilled(s, 20, s.calm); const due = g.brgHeard(s, s.calm)
  assert(due)
  g.brgDrilled(s, 18, due - 20)
  const heal = g.brgPassed(s, due)
  assert(heal > 0 && heal < g.BRG.need, 'the drill at work costs nothing')
  assert(!g.brgLoose(s) && g.brgDrilled(s, 27 - g.BRG.need, due + 99) && g.brgLoose(s), 'the engine is never free, or too early')
  assert(cells.length > g.BRG.need, 'more to drill than there is')
  assert(!g.brgOver(s, 1000 + g.BRG.life - 1) && g.brgOver(s, 1000 + g.BRG.life))
  s.phase = 'taken'; s.end = 5000
  assert(!g.brgOver(s, 5000 + g.BRG.stay - 1) && g.brgOver(s, 5000 + g.BRG.stay))
  assert(!g.brgTheirs(['minecraft:air', 'minecraft:torch', g.BRG.sand]) && g.brgTheirs(['create:mechanical_drill']) && g.brgTheirs(Array(8).fill('minecraft:oak_planks')), 'what players leave there is buried')
}

// the wreck as it is placed: the plug and the stuck engine are where the rules look for them
function wreck() {
  const b = zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'data/dune/structure/buried_harvester.nbt')))
  let o = 0
  const str = () => { const n = b.readUInt16BE(o); o += 2 + n; return b.toString('utf8', o - n, o) }
  const val = t => {
    let n, r
    switch (t) {
      case 1: return b.readInt8(o++)
      case 2: o += 2; return b.readInt16BE(o - 2)
      case 3: o += 4; return b.readInt32BE(o - 4)
      case 4: o += 8; return Number(b.readBigInt64BE(o - 8))
      case 5: o += 4; return b.readFloatBE(o - 4)
      case 6: o += 8; return b.readDoubleBE(o - 8)
      case 7: n = b.readInt32BE(o); o += 4 + n; return null
      case 8: return str()
      case 9: { const k = b[o++]; n = b.readInt32BE(o); o += 4; r = []; for (let i = 0; i < n; i++) r.push(val(k)); return r }
      case 10: r = {}; for (;;) { const k = b[o++]; if (!k) return r; const name = str(); r[name] = val(k) }
      case 11: n = b.readInt32BE(o); o += 4 + 4 * n; return null
      case 12: n = b.readInt32BE(o); o += 4 + 8 * n; return null
      default: throw new Error('tag ' + t)
    }
  }
  o = 1; str()
  const d = val(10), g = engine(), at = {}
  assert.strictEqual(d.size.join(), [g.BRG.w, g.BRG.h, g.BRG.l].join())
  d.blocks.forEach(x => { at[x.pos.join()] = d.palette[x.state].Name })
  g.brgCells().forEach(c => assert.strictEqual(at[c.join()], g.BRG.sand, 'no plug at ' + c))
  assert.strictEqual(Object.values(at).filter(id => id == g.BRG.sand).length, 27, 'fused sand out of the plug')
  assert.strictEqual(at[g.BRG.engine.join()], g.BRG.stuck)
  assert(!Object.values(at).includes(g.BRG.free), 'an engine for free')
  const own = read('startup_scripts/dune_buriedrig_blocks.js')
  ;[g.BRG.sand, g.BRG.stuck, g.BRG.free].forEach(id => {
    assert(own.includes(`'${id}'`), id + ' is not registered')
    const n = id.slice(5), st = JSON.parse(read(`assets/dune/blockstates/${n}.json`)).variants
    Object.values(st).forEach(v => read(`assets/dune/models/${v.model.replace('dune:', '')}.json`))
    LANGS.forEach(([l, t]) => assert(t['block.dune.' + n], l + ' has no name for ' + n))
  })
  // no way to the engine without the drill, and a use for it
  assert(/engine_stuck'[^\n]*hardness\(-1\)/.test(own), 'the stuck engine can be broken')
  assert(/M: 'dune:harvester_engine'/.test(read('server_scripts/dune_recipes.js')))
}

function texts() {
  const used = new Set()
  Array.from(GAME.matchAll(/'(brg\.[\w.]*\w)'/g), m => used.add(m[1]))
  Array.from(GAME.matchAll(/brgNo\(p, '(\w+)'\)/g), m => used.add('brg.no.' + m[1]))
  const holes = t => (t.match(/%(\d)\$s/g) || []).sort().join()
  LANGS.forEach(([l, d]) => {
    used.forEach(k => assert(d['dune.' + k], l + ' has no text ' + k))
    Object.keys(d).filter(k => k.startsWith('dune.brg.')).forEach(k => {
      assert(used.has(k.slice(5)), 'text nobody shows: ' + k)
      assert.strictEqual(holes(d[k]), holes(LANGS[1][1][k]), l + ' ' + k)
      if (l != 'en_us') assert.notStrictEqual(d[k], LANGS[1][1][k], l + ' in English: ' + k)
    })
  })
}

// the page of the guide says the numbers of the rules, in every language (tools/buriedrig_guide.py)
function guide(g) {
  LOCALES.forEach(l => {
    const page = JSON.parse(read(`assets/dune/patchouli_books/guide/${l}/entries/sables.json`)).pages.find(p => p.anchor == 'buriedrig')
    assert(page, l + ': no page of the buried harvester')
    assert.deepStrictEqual((page.text.match(/\$\(l\)\d+/g) || []).map(t => Number(t.slice(4))), [g.BRG.need, g.BRG.sign / 1200, g.BRG.calm / 1200], l)
  })
}

function play(defect) {
  const w = makeWorld(7), X = 1000, Z = 1000, MARGIN = 12
  let strikes = [], wakes = 0, reads = 0, api, g, s, sky = [], held = false
  const at = r => [X + MARGIN + r[0], GROUND + r[1], Z + MARGIN + r[2]], put = (r, id) => { w.blocks[at(r).join()] = { id } }
  const seenBy = w.loaded; w.loaded = (x, z) => held || seenBy(x, z)     // a loading ticket holds the site
  const loaded = () => w.loaded(X + 30, Z + 40)
  const MORE = () => {
    const box = site => ({ w: 35 + 2 * MARGIN, h: 60, l: 53 + 2 * MARGIN })
    const dist = (site, p) => { const dx = site.x + 29.5 - p.x, dz = site.z + 38.5 - p.z; return { dx, dz, d: Math.round(Math.hypot(dx, dz)) } }
    const near = (sv, site, n) => w.players.filter(p => dist(site, p).d < n)
    return {
      DEEP_KINDS: {}, DEEP_MARGIN: MARGIN, deepBox: box, deepRun: (sv, cmd) => {
        const m = /^execute if block (\S+) (\S+) (\S+) (\S+) run (.*)$/.exec(cmd)
        if (!m) return sv.runCommandSilent(cmd)
        const b = w.blocks[m.slice(1, 4).join()]
        if (b && b.id == m[4]) sv.runCommandSilent(m[5])
      },
      DEEP_STEPS: {
        seek: (sv, l, site) => { Object.assign(site, { x: X, y: GROUND - 20, z: Z, g: GROUND, s: 'new' }); return true },
        new: (sv, l, site) => { g.brgCells().forEach(r => put(r, g.BRG.sand)); put(g.BRG.engine, g.BRG.stuck); site.s = 'live'; return true },
        bury: (sv, l, site) => { sky.push('bury'); site.s = 'clean'; return true },
        clean: (sv, l, site) => { w.blocks = {}; site.s = 'gone'; return true }
      },
      deepNear: (sv, site, n) => near(sv, site, n + 40).length > 0, deepLoaded: () => { held = true; return true }, deepForce: (sv, site, on) => { held = on },
      deepMine: (site, x, y, z) => { site.p = (site.p || []).concat([[x, y, z]]) },
      harvHeard: near, harvDist: dist, harvStrike: (sv, site, id) => strikes.push(w.tick),
      stormLevel: sv => sv.getLevel('dune:arrakis'), stormPlayers: () => w.players.slice(), campNow: () => w.tick,
      duneWakes: { running: () => true, x: () => X, z: () => Z }, wakeStart: () => { wakes++; return wakes }, wakeDrop: () => {},
      direction: () => 'north', soundAt: () => {}, longLoad: (d, k) => d.getString(k), longSave: (d, k, v) => d.putString(k, v)
    }
  }
  const FILES = ['dune_buriedrig_engine.js', 'dune_buriedrig.js'], CALLS = NAMES.concat(['brgCard', 'brgSwitch', 'brgNew', 'brgSkip', 'brgLoad', 'brgSite', 'brgMem'])
  const load = a => {
    api = a; g = a.g; s = a.s
    if (defect) vm.runInContext(defect, a.ctx)
    const level = s.getLevel('dune:arrakis'), get = level.getBlock
    level.getBlock = (x, y, z) => { reads++; return get(x, y, z) }
    level.getChunkSource = () => ({ getChunkNow: () => loaded() ? {} : null })
  }
  load(boot(w, FILES, CALLS, MORE()))
  const p = player(w, 'p0', 0, 0), q = player(w, 'p1', 5, 0)
  const told = k => { const yes = p.told.includes('brg.' + k); p.told.length = 0; return yes }
  const left = () => g.brgCells().filter(r => (w.blocks[at(r).join()] || {}).id == g.BRG.sand)
  const drill = n => left().slice(0, n).forEach(r => { delete w.blocks[at(r).join()] })
  const engineAt = () => (w.blocks[at(g.BRG.engine).join()] || {}).id
  const until = (ok, max) => { for (let i = 0; i < max && !ok(); i++) seconds(w, api, 1); return ok() }

  // closed: nothing appears, nothing is offered
  seconds(w, api, 900); assert(g.brgSite(s) == null, 'a wreck before an operator says so')
  g.brgCard(s, p); assert(told('no.closed')); g.brgNew(s, p); assert(told('no.closed'))
  g.brgSwitch(s, p, true); assert(told('on')); g.brgCard(s, p); assert(told('no.none'))
  seconds(w, api, 10); assert(g.brgSite(s) == null)
  assert(until(() => g.brgSite(s) && g.brgSite(s).phase, 400), 'no wreck ever'); assert(told('new'))
  g.brgNew(s, p); assert(told('no.busy'))
  // everybody is far: nothing is read
  reads = 0; seconds(w, api, 60); assert.strictEqual(reads, 0, 'blocks are read for nobody')
  p.x = X + 20; p.z = Z + 30; q.x = X + 22; q.z = Z + 32
  g.brgCard(s, p); assert(p.told.includes('brg.where') && told('left'))
  // the pick is refused, a machine and an operator in creative are not
  const cut = (who, what) => { let no = false; api.on['BlockEvents.broken'].filter(a => a[0] == (what || g.BRG.sand)).forEach(a => a[1]({ player: who, server: s, cancel: () => { no = true } })); return no }
  assert(cut(p) && !cut(null), 'a pick cuts the plug, or a drill does not')
  assert(cut(p, g.BRG.stuck) && !cut(null, g.BRG.stuck), 'a pick takes the engine the sand still holds')
  // the drill, then the worm while it still works
  reads = 0; seconds(w, api, 60); assert(reads > 0 && reads <= 27 * 13, 'too many blocks read: ' + reads)
  drill(1); seconds(w, api, 6); assert(told('heard') && wakes == 1, 'the worm does not hear the drill')
  assert.strictEqual(strikes.length, 0)
  for (let i = 0; i < 24 && !strikes.length; i++) { if (i % 4 == 3) drill(1); seconds(w, api, 5) }
  assert.strictEqual(strikes.length, 1, 'the worm never passes'); assert(told('fused'))
  assert.strictEqual(left().length, 27 - g.brgSite(s).lost + g.BRG.heal, 'the plug does not heal')
  // calm: drilled in one go up to the engine, a restart in the middle keeps the count
  const lost = g.brgSite(s).lost
  drill(3); seconds(w, api, 6); assert(!told('heard'), 'no rest after a passage')
  load(restart(w, FILES, CALLS, MORE()))
  assert.strictEqual(g.brgSite(s).lost, lost + 3, 'a restart forgets the work')
  assert.strictEqual(engineAt(), g.BRG.stuck, 'the engine is loose too early')
  drill(9); seconds(w, api, 6)
  assert(told('open') && engineAt() == g.BRG.free, 'the engine does not come loose')
  delete w.blocks[at(g.BRG.engine).join()]; seconds(w, api, 6); assert(told('taken'))
  g.brgCard(s, p); assert(told('empty'))
  // buried again, but not under somebody
  seconds(w, api, 700); assert(g.brgSite(s).s == 'live', 'the hull is buried on a player')
  p.x = p.z = q.x = q.z = 0; seconds(w, api, 5); assert(g.brgSite(s) == null && sky.includes('bury'), 'the hull stays for ever')

  // second wreck: a machine left on it is never buried, its engine is freed
  g.brgNew(s, p); assert(told('search')); assert(until(() => g.brgSite(s).phase, 10))
  p.x = X + 20; p.z = Z + 30
  // the drill stops in time: the sand does not come back
  drill(2); seconds(w, api, 6); assert(g.brgSite(s).due); strikes = []
  assert(until(() => strikes.length, 130)); assert(told('passed') && left().length == 25, 'stopping the drill in time is worth nothing')
  const place = (x, y, z) => { w.blocks[[x, y, z].join()] = { id: 'create:mechanical_drill' }; api.on['BlockEvents.placed'].forEach(a => a[a.length - 1]({ player: p, server: s, level: { dimension: 'dune:arrakis' }, block: { x, y, z } })) }
  place(X + 25, GROUND + 1, Z + 30)
  sky = []; g.brgSkip(s, p, true); p.x = p.z = 0; seconds(w, api, 5)
  assert(g.brgSite(s) == null && !sky.includes('bury'), 'the machine of a player is buried'); assert.strictEqual(engineAt(), g.BRG.free, 'an engine nobody can take')
  // closed again: the dune takes the wreck
  w.blocks = {}; g.brgNew(s, p); until(() => g.brgSite(s).phase, 10); g.brgSkip(s, p, false)
  g.brgSwitch(s, p, false); seconds(w, api, 6); assert(g.brgSite(s) == null, 'closed, and still there')
  seconds(w, api, 4000); assert(g.brgSite(s) == null, 'closed, and a new one comes')
  assert.strictEqual(g.brgMem.error, ''); assert.deepStrictEqual(w.bad, [])
}

rules(engine()); wreck(); texts(); guide(engine()); play()
const RULE_DEFECTS = {
  'two worms at once': 'brgHeard = (s, now) => { s.due = now + BRG.sign; return s.due }',
  'stopping in time is punished': 'BRG.loud = 1e9',
  'the drill at work costs nothing': 'BRG.heal = 0',
  'the engine never comes loose': 'BRG.need = 99',
  'machines are buried': 'brgTheirs = ids => ids.length >= 8',
  'open by default': 'brgState = () => ({ open: true, next: 0, site: null })',
  'the wreck stays for ever': 'brgOver = () => false'
}
const GAME_DEFECTS = {
  'open from the start': 'brgState = (old => o => Object.assign(old(o), { open: true }))(brgState)',
  'read for nobody': 'BRG.watch = 1e9; brgHere = () => true',
  'the worm hears nothing': 'brgHeard = () => null',
  'the plug does not fuse': 'brgFuse = () => 0',
  'the plug fuses although the drill stopped': 'BRG.loud = 1e9',
  'the engine stays stuck': 'brgFree = () => {}',
  'nothing is saved': 'brgSave = () => {}',
  'buried on a player': 'deepNear = () => false',
  'a machine is buried': 'brgTheirs = () => false',
  'off does nothing to the wreck': 'brgOver = () => false'
}
const seen = (what, fn) => { let why = null; try { fn() } catch (err) { why = err } assert(why, 'defect not seen: ' + what); if (process.env.SHOW) console.log(what + ' -> ' + String(why.message).split('\n')[0]) }
Object.keys(RULE_DEFECTS).forEach(k => seen(k, () => rules(engine(RULE_DEFECTS[k]))))
Object.keys(GAME_DEFECTS).forEach(k => seen(k, () => play(GAME_DEFECTS[k])))
seen('a guide with an old number', () => guide(engine('BRG.need = 14')))
console.log(`buriedrig: 11 languages, ${Object.keys(RULE_DEFECTS).length + Object.keys(GAME_DEFECTS).length + 1} defects seen`)
