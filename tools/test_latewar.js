// The late war: the three missions of dune_story_t0.js, the tank spice, the soostones, the patrols and settlers
// (dune_latewar_engine.js and dune_latewar.js, played against a small world of our own): node tools/test_latewar.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const root = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const src = name => fs.readFileSync(path.join(root, name), 'utf8').replace(/\r/g, '')
const stories = fs.readdirSync(root).filter(f => /^dune_story_.*\.js$/.test(f)).sort()
let count = 0
const test = (name, fn) => { try { fn() } catch (err) { err.message = name + ': ' + err.message; throw err } count++ }
const plain = x => JSON.parse(JSON.stringify(x))
const MINE = ['wx_ysai', 'wx_field', 'wx_citadel']

const X = vm.createContext({ Math, Object, JSON, Number, String })
vm.runInContext(['dune_war_engine.js', 'dune_front_engine.js', 'dune_eras_engine.js', 'dune_ops_engine.js', 'dune_latewar_engine.js'].concat(stories).map(src).join('\n') +
  '\n;Object.assign(this, { OPS, OPS_PLACES, CHAPTERS, WAR_PRICES, opsStart, opsSteps, opsNow, opsNext, opsFail, ltwSpice, ltwTanked, ltwBook, ltwSell, ltwBuy, ltwPurse, ltwEarned, ltwCount, ltwPost, ltwSplit, LTW_STATES, LTW_DAY, LTW_CAP, LTW_PATROLS, LTW_SETTLERS })', X)

const langDir = path.join(root, '..', 'assets', 'dune', 'lang')
const LANGS = ['de_de', 'en_us', 'es_es', 'fr_fr', 'it_it', 'ja_jp', 'ko_kr', 'pl_pl', 'pt_br', 'ru_ru', 'zh_cn']
const texts = {}
LANGS.forEach(l => { texts[l] = JSON.parse(fs.readFileSync(path.join(langDir, l + '.json'), 'utf8')) })

test('missions: fifth era, free, in one chapter, two ways that share no run of steps', () => {
  const chapter = X.CHAPTERS.filter(c => c.id == 'wx5b')[0]
  assert.ok(chapter.free && chapter.era == 5)
  assert.deepStrictEqual(plain(chapter.parts), MINE)
  MINE.forEach(id => {
    assert.strictEqual(X.OPS[id].era, 5)
    const kinds = Object.keys(X.OPS[id].ways).map(w => X.OPS[id].ways[w].map(s => s.kind).join(' '))
    assert.strictEqual(kinds.length, 2)
    assert.notStrictEqual(kinds[0], kinds[1])
  })
  assert.ok(['fault', 'papers'].every(w => X.OPS.wx_field.ways[w].every(s => ['clear', 'hold'].indexOf(s.kind) < 0)), 'without a shot: no fight is asked')
})

test('missions: every way is won, with any turn, the same step after a restart; a failure is lost and can be taken again', () => {
  MINE.forEach(id => Object.keys(X.OPS[id].ways).forEach(way => {
    const turns = (X.OPS[id].turns || {})[way] || []
    ;[[]].concat(turns.map(t => [t.when])).forEach(flags => {
      let run = X.opsStart(id, way, 2, 'standard', 1)
      run.flags = flags
      const steps = X.opsSteps(run)
      steps.forEach((step, i) => {
        assert.ok(X.OPS_PLACES[step.place], id + ' ' + step.place)
        run = plain(run) // a restart, or everybody gone and back
        assert.strictEqual(X.opsNow(run).id, steps[i].id)
        X.opsNext(run)
      })
      assert.strictEqual(run.state, 'won')
    })
    const run = X.opsStart(id, way, 1, 'standard', 2)
    X.opsFail(run)
    assert.strictEqual(run.state, 'lost')
    assert.strictEqual(X.opsStart(id, way, 1, 'standard', 3).step, 0)
  }))
  const t = X.OPS.wx_ysai.turns.quiet
  assert.strictEqual(new Set(t.map(x => x.at)).size, 3, 'the three choices of the watch change three steps')
})

test('missions: the places chain up to a known start', () => {
  MINE.forEach(id => Object.keys(X.OPS[id].ways).forEach(way => X.OPS[id].ways[way].forEach(s => {
    ;[s.place, s.from].filter(Boolean).forEach(name => {
      let p = X.OPS_PLACES[name], hops = 0
      assert.ok(p, name)
      while (p.from && hops++ < 6) p = X.OPS_PLACES[p.from] || {}
      assert.ok(hops < 6, name)
    })
  })))
})

test('tanks: only the fifth and sixth eras, and only once there are tanks', () => {
  for (let era = 1; era <= 6; era++) {
    assert.strictEqual(X.ltwTanked(era, ['tanks'], {}), era >= 5, 'saved ' + era)
    assert.strictEqual(X.ltwTanked(era, null, { e6_scytale: 'x' }), era == 6, 'scytale ' + era)
    assert.strictEqual(X.ltwTanked(era, ['families'], {}), false)
  }
})

test('tanks: no caravan sells spice back above what another asked, in any pair of states of the market', () => {
  const all = []
  Object.keys(X.WAR_PRICES).forEach(k => { all.push(X.WAR_PRICES[k], X.ltwSpice(X.WAR_PRICES[k], true)) })
  all.forEach(a => {
    assert.ok(a.sell >= 7 && a.buy >= 11 && a.buy <= 14, JSON.stringify(a))
    all.forEach(b => assert.ok(b.sell <= a.buy, 'buy at ' + a.buy + ' sell at ' + b.sell)) // both for the same 4 spice
  })
  assert.deepStrictEqual(plain(X.ltwSpice(X.WAR_PRICES.normal, false)), plain(X.WAR_PRICES.normal))
  assert.ok(src('dune_factions.js').indexOf('ltwPrice(war, p.server)') > 0 && src('dune_war.js').indexOf('ltwPrice(m.state)') > 0, 'the hooks')
})

test('stones: no good earns by going round, on every pair of states; no money and no war goods in the shop', () => {
  const states = Object.keys(X.LTW_STATES), pay = {}, ask = {}
  states.forEach(k => {
    Object.keys(X.LTW_STATES[k].pays).forEach(i => { const d = X.LTW_STATES[k].pays[i]; pay[i] = Math.max(pay[i] || 0, d[1] / d[0]) })
    Object.keys(X.LTW_STATES[k].asks).forEach(i => { const d = X.LTW_STATES[k].asks[i]; ask[i] = Math.min(ask[i] || 1e9, d[1] / d[0]) })
  })
  Object.keys(pay).forEach(i => { if (ask[i]) assert.ok(pay[i] < ask[i], i + ' paid ' + pay[i] + ', asked ' + ask[i]) })
  Object.keys(pay).concat(Object.keys(ask)).forEach(i => assert.ok(!/solari|spice|wg_/.test(i), i))
  assert.notDeepStrictEqual(plain(X.LTW_STATES.sisters.pays), plain(X.LTW_STATES.border.pays), 'each state its prices')
})

test('stones: whole lots, a ceiling for the day, one purse each, kept over a restart and emptied by a new cycle', () => {
  let b = X.ltwBook('', 1)
  let got = 0
  for (let i = 0; i < 100; i++) got += X.ltwSell(b, 'a', 'border', 'minecraft:bread', 1, 4)
  assert.strictEqual(X.ltwPurse(b, 'a'), got * 3)
  assert.ok(X.ltwEarned(b, 'a', 4) <= X.LTW_DAY && got == X.LTW_DAY / 3)
  assert.strictEqual(X.ltwSell(b, 'a', 'sisters', 'minecraft:iron_ingot', 1, 4), 0, 'the other counter does not reopen the day')
  assert.strictEqual(X.ltwSell(b, 'b', 'sisters', 'minecraft:iron_ingot', 1, 4), 1)
  assert.strictEqual(X.ltwSell(b, 'a', 'sisters', 'minecraft:dirt', 1, 4), 0)
  b = X.ltwBook(JSON.stringify(b), 1)
  assert.strictEqual(X.ltwPurse(b, 'a'), 30)
  assert.ok(X.ltwSell(b, 'a', 'border', 'minecraft:bread', 1, 5) == 1, 'a new day')
  assert.ok(X.ltwBuy(b, 'a', 'border', 'minecraft:bread') && X.ltwPurse(b, 'a') == 24)
  assert.strictEqual(X.ltwBuy(b, 'c', 'border', 'minecraft:bread'), false)
  assert.strictEqual(X.ltwPurse(X.ltwBook(JSON.stringify(b), 2), 'a'), 0)
  assert.strictEqual(X.ltwPurse(X.ltwBook('{broken', 1), 'a'), 0)
})

test('split: the sixth era only, once the orders have split', () => {
  for (let era = 1; era <= 7; era++) assert.strictEqual(X.ltwSplit(era, 1), era == 6)
  assert.strictEqual(X.ltwSplit(6, 0), false)
})

test('numbers: by the players near, capped; the round keeps off the pad of the port', () => {
  assert.deepStrictEqual([0, 1, 2, 4, 20].map(n => X.ltwCount(n)), [0, 3, 4, 6, 6])
  for (let sec = 0; sec < 200; sec += 7) for (let i = 0; i < 6; i++) {
    const p = X.ltwPost({ x: 0, z: 0 }, i, 6, sec, 36)
    assert.ok(Math.hypot(p.x, p.z) > 28 && Math.hypot(p.x, p.z) < 38, JSON.stringify(p))
  }
})

// ---------- the game side, in a small world ----------
function world() {
  const w = { era: 6, splits: 1, saved: ['families', 'tanks'], done: {}, data: {}, entities: { 'dune:wallach_ix': [], 'dune:kaitain': [] }, players: [], told: [], sent: [], time: 0, spawned: {}, loaded: true }
  const list = a => ({ forEach: f => a.forEach(f), some: f => a.some(f) })
  const tags = a => ({ contains: t => a.indexOf(t) >= 0 })
  w.entity = (dim, t, uuid) => {
    const e = { uuid: uuid, tags: t, getTags: () => tags(t), isAlive: () => !e.gone, discard: () => { e.gone = true; w.entities[dim].splice(w.entities[dim].indexOf(e), 1) } }
    return e
  }
  let n = 0
  w.player = (name, dim, x, z) => {
    const p = { uuid: 'id-' + name, username: name, x: x, z: z, inv: {}, level: { dimension: dim }, isAlive: () => true,
      tell: m => w.told.push(m), give: item => { p.inv[item.id] = (p.inv[item.id] || 0) + item.n } }
    w.players.push(p)
    return p
  }
  const server = {
    tickCount: 0, players: list(w.players),
    persistentData: { getString: k => w.data[k] || '', putString: (k, v) => { w.data[k] = v } },
    overworld: () => ({ time: w.time }), getLevel: dim => ({ getEntities: () => list(w.entities[dim].slice()) })
  }
  w.server = server
  const text = k => ({ key: k, color() { return this } })
  const g = vm.createContext({ ...require('./fake_ledger.js'),
    Math, Object, JSON, Number, String, Array,
    TR: k => text(k), TO: k => ({ translate: k }), Item: { of: (id, c) => ({ id: id, n: c }) },
    ServerEvents: { tick: () => {}, commandRegistry: () => {} }, EntityEvents: { spawned: (type, f) => { w.spawned[type] = f } },
    WAR_PRICES: X.WAR_PRICES, DRY_DIM: 'dune:wallach_ix', DV_PLANETS: { wallach: { dim: 'dune:wallach_ix' }, kaitain: { dim: 'dune:kaitain' } },
    eraLoad: () => ({ era: w.era, cycle: 1, tally: {} }), eraFacts: () => ({ orders_split: w.splits }), eraSince: (st, facts, k) => facts[k],
    opsLoad: () => ({ done: w.done }), exodusRead: () => ({ saved: w.saved }), dryRead: () => ({ site: { x: 500, z: 500 } }),
    joueurs: () => w.players.slice(), dvStored: () => ({ x: 0, y: 64, z: 0 }),
    dvAtTerminal: (s, p) => Math.hypot(p.x, p.z) > 6 ? null : p.level.dimension == 'dune:wallach_ix' ? 'wallach' : 'kaitain',
    dvTellraw: (s, p, parts) => w.told.push(parts), dvButton: (key, color, cmd) => ({ key: key, cmd: cmd }),
    dvCount: (p, id) => p.inv[id] || 0, dvTake: (p, id, k) => { p.inv[id] -= k },
    opsLoaded: () => w.loaded, opsHigh: () => 64,
    opsCmd: (s, dim, cmd) => {
      w.sent.push(cmd)
      if (cmd.indexOf('summon ') == 0) w.entities[dim].push(w.entity(dim, JSON.parse(cmd.match(/Tags:(\[[^\]]*\])/)[1]), 'u' + n++))
    }
  })
  vm.runInContext(src('dune_latewar.js') + '\n' + src('dune_latewar_engine.js') +
    '\n;Object.assign(this, { ltwSecond, ltwBoard, ltwHandIn, ltwTake, ltwPrice, ltwMem })', g)
  w.g = g
  w.second = () => { server.tickCount += 20; g.ltwSecond(server) }
  w.count = (dim, tag) => w.entities[dim].filter(e => e.tags.indexOf(tag) >= 0).length
  return w
}
const WAL = 'dune:wallach_ix', KAI = 'dune:kaitain'

test('patrols: called near the port, capped, never twice, sent away when the split or the players are gone', () => {
  const w = world(), p = w.player('a', WAL, 10, 10)
  w.second(); w.second(); w.second()
  assert.strictEqual(w.count(WAL, 'ltw_sisters'), 3)
  assert.strictEqual(w.count(KAI, 'ltw_border'), 0)
  for (let i = 0; i < 9; i++) w.player('p' + i, WAL, 0, 0)
  w.second(); w.second()
  assert.strictEqual(w.count(WAL, 'ltw_sisters'), X.LTW_CAP)
  // more than should be (a chunk that was away): the surplus goes
  for (let i = 0; i < 5; i++) w.entities[WAL].push(w.entity(WAL, ['ltw', 'ltw_sisters'], 'old' + i))
  w.second()
  assert.strictEqual(w.count(WAL, 'ltw_sisters'), X.LTW_CAP)
  w.splits = 0; w.second()
  assert.strictEqual(w.count(WAL, 'ltw_sisters'), 0)
  w.splits = 1; w.second(); w.era = 1; w.second()
  assert.strictEqual(w.count(WAL, 'ltw_sisters'), 0, 'a new cycle')
  w.era = 6; w.second()
  w.players.forEach(q => { q.x = 2000 }); w.second()
  assert.strictEqual(w.count(WAL, 'ltw_sisters'), 0, 'nobody near')
  p.x = 0
  w.loaded = false; w.second()
  assert.strictEqual(w.count(WAL, 'ltw_sisters'), 0, 'nothing is summoned where nothing is loaded')
})

test('patrols: one read back from disk is refused, one of ours being summoned is not', () => {
  const w = world()
  let refused = 0
  const e = { entity: { getTags: () => ({ contains: t => t == 'ltw' }) }, cancel: () => { refused++ } }
  const types = Object.keys(w.spawned)
  X.LTW_PATROLS.sisters.concat(X.LTW_PATROLS.border, X.LTW_SETTLERS).forEach(q => assert.ok(types.indexOf('dune_creatures:' + q.kind) >= 0, q.kind))
  types.forEach(t => w.spawned[t](e))
  assert.strictEqual(refused, types.length)
  w.g.ltwMem.summoning = true
  w.spawned[types[0]](e)
  assert.strictEqual(refused, types.length)
})

test('patrols and settlers: ours, unhurt, dressed as people we have, and never a block', () => {
  const w = world()
  w.player('a', WAL, 500, 500)
  w.second()
  assert.strictEqual(w.count(WAL, 'ltw_settler'), 3)
  w.sent.filter(c => c.indexOf('summon') == 0).forEach(c => assert.ok(/summon dune_creatures:/.test(c) && /DuneSide:"ours"/.test(c) && /Invulnerable:1b/.test(c)))
  w.saved = ['library']; w.second()
  assert.strictEqual(w.count(WAL, 'ltw_settler'), 0, 'the families did not leave')
  X.LTW_PATROLS.sisters.concat(X.LTW_PATROLS.border, X.LTW_SETTLERS).forEach(q => assert.ok(texts.en_us['dune.errant.' + q.job], q.job))
  ;['dune_latewar.js', 'dune_latewar_engine.js', 'dune_story_t0.js'].forEach(f => assert.ok(!/setblock|\bfill\b/.test(src(f)), f))
})

test('counter: closed outside the split and away from the port; hands in and gives out; the purse comes back with the player', () => {
  const w = world(), p = w.player('a', KAI, 0, 0)
  p.inv['minecraft:bread'] = 17
  const key = () => w.told[w.told.length - 1].key
  w.splits = 0; w.g.ltwHandIn(w.server, p, 'minecraft:bread')
  assert.strictEqual(key(), 'ltw.stones.closed')
  assert.strictEqual(p.inv['minecraft:bread'], 17, 'nothing taken')
  w.splits = 1; p.x = 40; w.g.ltwHandIn(w.server, p, 'minecraft:bread')
  assert.strictEqual(key(), 'ltw.stones.port')
  p.x = 0; w.g.ltwHandIn(w.server, p, 'minecraft:bread')
  assert.strictEqual(p.inv['minecraft:bread'], 9)
  w.g.ltwTake(w.server, p, 'minecraft:bread')
  assert.strictEqual(key(), 'ltw.stones.poor')
  w.g.ltwHandIn(w.server, p, 'minecraft:bread')
  p.inv['minecraft:iron_ingot'] = 4
  w.g.ltwHandIn(w.server, p, 'minecraft:iron_ingot')
  w.g.ltwTake(w.server, p, 'minecraft:iron_ingot') // 6 + 2 stones: just enough for 4 iron
  assert.strictEqual(p.inv['minecraft:iron_ingot'], 4)
  assert.strictEqual(JSON.parse(w.data.dune_ltw).purse['id-a'], 0)
  p.inv['minecraft:bread'] = 0
  w.g.ltwHandIn(w.server, p, 'minecraft:bread')
  assert.strictEqual(key(), 'ltw.stones.none')
  const again = world()
  again.data = w.data
  const back = again.player('a', KAI, 0, 0)
  again.g.ltwBoard(again.server, back)
  assert.ok(again.told.length >= 2 + 3 + 3)
})

test('price in game: fresh with a server, the last one seen without, gone with the era', () => {
  const w = world()
  w.second()
  assert.strictEqual(w.g.ltwPrice('normal', w.server).sell, 8)
  assert.strictEqual(w.g.ltwPrice('normal').sell, 8)
  w.era = 1; w.second()
  assert.strictEqual(w.g.ltwPrice('normal').sell, 10)
})

test('texts: every key is there in the eleven languages, with as many holes as in English', () => {
  const keys = Object.keys(texts.en_us).filter(k => /^dune\.(ltw\.|op\.wx_(ysai|field|citadel)\.|era\.line\.wx_(ysai|field|citadel)\.)/.test(k))
  const want = []
  ;(src('dune_latewar.js') + src('dune_war.js')).replace(/(?:TR|TO|dvButton)\('(ltw\.[a-z_.]*[a-z])'/g, (m, k) => { want.push('dune.' + k) })
  Object.keys(X.LTW_STATES).forEach(s => {
    want.push('dune.ltw.stones.' + s, 'dune.ltw.name.' + s)
    Object.keys(X.LTW_STATES[s].pays).concat(Object.keys(X.LTW_STATES[s].asks)).forEach(i => want.push('dune.ltw.item.' + i.split(':')[1]))
  })
  want.push('dune.ltw.name.settler')
  MINE.forEach(id => {
    ;['name', 'about', 'won'].forEach(x => want.push(`dune.op.${id}.${x}`))
    Object.keys(X.OPS[id].ways).forEach(w => { want.push(`dune.op.${id}.way.${w}`); X.OPS[id].ways[w].forEach(s => want.push(`dune.op.${id}.step.${s.id}`)) })
    Object.keys(X.CHAPTERS.filter(c => c.id == 'wx5b')[0].voices[id]).forEach(s => want.push(`dune.era.line.${id}.${s}`))
  })
  assert.deepStrictEqual(want.filter(k => keys.indexOf(k) < 0), [])
  const holes = s => (s.match(/%s/g) || []).length
  LANGS.forEach(l => keys.forEach(k => {
    assert.ok(texts[l][k], l + ' ' + k)
    assert.strictEqual(holes(texts[l][k]), holes(texts.en_us[k]), l + ' ' + k)
  }))
})

console.log('late war: ' + count + ' tests passed')
