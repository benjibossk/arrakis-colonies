// Non-lethal hand weapons: the rules, and each guard proved by putting its defect back.
// node tools/test_handarms.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const SRC = fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', 'dune_handarms_engine.js'), 'utf8').replace(/\r/g, '')

function load(src) {
  const ctx = vm.createContext({})
  vm.runInContext(src + '\nthis.api = { HNA, hnaTarget, hnaDaze, hnaDazed, hnaWake, hnaBlow, hnaYields, hnaResidual, hnaResidualStep, hnaActive, hnaCounterDose }', ctx)
  return ctx.api
}
const npc = (extra, tags) => Object.assign({ living: true, has: t => (tags || []).includes(t) }, extra || {})
const open = { on: true, pvp: false, serverPvp: true, duel: false }

const CASES = {
  'closed by default does nothing': A => assert.strictEqual(A.hnaTarget(npc(), { on: false }), 'closed'),
  'no effect in a duel': A => assert.strictEqual(A.hnaTarget(npc(), Object.assign({}, open, { duel: true })), 'duel'),
  'player against player needs both switches': A => {
    const t = npc({ player: true })
    assert.strictEqual(A.hnaTarget(t, open), 'pvp')
    assert.strictEqual(A.hnaTarget(t, { on: true, pvp: true, serverPvp: false }), 'pvp')
    assert.strictEqual(A.hnaTarget(t, { on: true, pvp: true, serverPvp: true }), 'ok')
  },
  'no AI before means never touched': A => assert.strictEqual(A.hnaTarget(npc({ noAI: true }), open), 'kept'),
  'invulnerable, villager, merchant, ally, mission people refused': A => {
    ;['invulnerable', 'villager', 'merchant', 'ally'].forEach(k => assert.strictEqual(A.hnaTarget(npc({ [k]: true }), open), 'kept', k))
    assert.strictEqual(A.hnaTarget(npc({}, ['dune_act']), open), 'kept')
  },
  'champions and bosses resist': A => ['dune_champion', 'dune_boss'].forEach(t => assert.strictEqual(A.hnaTarget(npc({}, [t]), open), 'resist')),
  'never more than three seconds': A => Object.keys(A.HNA.daze).forEach(k => assert(A.hnaDaze({}, 'a', k, 0) <= 60, k)),
  'immunity after a daze, whatever the weapon': A => {
    const book = {}
    assert.strictEqual(A.hnaDaze(book, 'a', 'snare', 0), 60)
    assert.strictEqual(A.hnaDaze(book, 'a', 'needle', 59), 0)
    assert.strictEqual(A.hnaDaze(book, 'a', 'baton', 459), 0)
    assert(A.hnaDaze(book, 'a', 'baton', 460) > 0)
  },
  'AI given back once, at the end or when closed': A => {
    const book = {}
    A.hnaDaze(book, 'a', 'needle', 0); book.a.ai = true
    assert.deepStrictEqual([...A.hnaWake(book, 39, false)], [])
    assert.deepStrictEqual([...A.hnaWake(book, 40, false)], ['a'])
    assert.deepStrictEqual([...A.hnaWake(book, 41, false)], [])
    const other = {}
    A.hnaDaze(other, 'b', 'needle', 0); other.b.ai = true
    assert.deepStrictEqual([...A.hnaWake(other, 1, true)], ['b'])
    assert.strictEqual(Object.keys(other).length, 0)
  },
  'never lethal': A => {
    assert.strictEqual(A.hnaBlow('whip', 1), 0)
    assert.strictEqual(A.hnaBlow('whip', 3), 2)
    assert.strictEqual(A.hnaBlow('whip', 20), 4)
  },
  'a dazed captain yields sooner': A => { assert(A.hnaYields(7, 20, true)); assert(!A.hnaYields(7, 20, false)) },
  'residual poison is held off, wears off and is removed when closed': A => {
    let r = A.hnaResidual()
    assert(A.hnaActive(r))
    r = A.hnaCounterDose(r)
    assert(!A.hnaActive(r))
    assert(A.hnaActive(A.hnaResidualStep(r, 24000, true)))
    assert.strictEqual(A.hnaResidualStep(r, 72000, true), null)
    assert.strictEqual(A.hnaResidualStep(r, 1, false), null)
  }
}
// defect put back -> the case that must fail
const FAULTS = {
  'closed by default does nothing': ["if (!opts.on) return 'closed'", ''],
  'no effect in a duel': ["if (opts.duel) return 'duel'", ''],
  'player against player needs both switches': ['opts.pvp && opts.serverPvp', 'opts.pvp'],
  'no AI before means never touched': ['t.noAI || ', ''],
  'invulnerable, villager, merchant, ally, mission people refused': ["if (HNA_KEEP.some(tag => t.has(tag) == true)) return 'kept'", ''],
  'champions and bosses resist': ["return 'resist'", "return 'ok'"],
  'never more than three seconds': ['snare: 60 }', 'snare: 90 }', 'maxDaze: 60', 'maxDaze: 900'],
  'immunity after a daze, whatever the weapon': [' || (was && now < was.free)', ''],
  'AI given back once, at the end or when closed': ['out.push(id); e.ai = false', 'out.push(id)'],
  'never lethal': ['health - 1', 'health'],
  'a dazed captain yields sooner': ['dazed ? HNA.yieldAt : 0.25', '0.25'],
  'residual poison is held off, wears off and is removed when closed': ['!r || !on', '!r']
}

// ---------- wiring: the game file and the hooks in the other files, run against stand-ins ----------
const read = f => fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', f), 'utf8').replace(/\r/g, '')
const FILES = {
  game: read('server_scripts/dune_handarms.js'), officers: read('server_scripts/dune_officers.js'),
  poison: read('server_scripts/dune_poison.js'), m7: read('server_scripts/dune_story_n0.js'), m8: read('server_scripts/dune_story_p0.js'),
  items: read('startup_scripts/dune_handarms_items.js'), recipes: read('server_scripts/dune_handarms_recipes.js'),
  acts4: read('server_scripts/dune_ops_acts4.js'), acts5: read('server_scripts/dune_ops_acts5.js')
}
const LANGS = 'en_us fr_fr de_de es_es it_it pt_br pl_pl ru_ru ja_jp ko_kr zh_cn'.split(' ')
LANGS.forEach(l => FILES[l] = read('assets/dune/lang/' + l + '.json'))

function world(files) {
  const w = { now: 1000, said: [], ran: [], on: {}, later: [], buttons: [], pvpAllowed: true, seller: true, coins: 1000, given: [] }
  const bag = () => { const m = {}; return { getBoolean: k => !!m[k], putBoolean: (k, v) => m[k] = v, getInt: k => m[k] || 0, putInt: (k, v) => m[k] = v,
    getDouble: k => m[k] || 0, putDouble: (k, v) => m[k] = v, getString: k => m[k] || '', putString: (k, v) => m[k] = v } }
  const server = { persistentData: bag(), players: [], overworld: () => ({ time: w.now }), isPvpAllowed: () => w.pvpAllowed,
    runCommandSilent: c => w.ran.push(c), scheduleInTicks: (n, f) => w.later.push(f) }
  const level = { server: server, dimension: 'minecraft:overworld' }
  const events = name => new Proxy({}, { get: (_, kind) => (a, b) => { w.on[name + '.' + kind + (b ? ':' + a : '')] = b || a } })
  const text = k => ({ key: k, color: () => text(k) })
  const ctx = vm.createContext({
    TR: k => text('dune.' + k), ItemEvents: events('item'), EntityEvents: events('entity'), BlockEvents: events('block'), ServerEvents: events('server'), PlayerEvents: events('player'),
    soundAt: () => {}, duneCampOf: t => t.camp || '', duneIsFriend: (a, b) => a == b, getFaction: p => p.house || '', planTeam: () => [],
    boutOf: () => null, duelOf: () => null, BOUCLIER: { isOn: () => false }, Java: { loadClass: () => ({ PREVENT_ARMOR_CHANGE: 'binding', has: s => !!s.cursed }) }, POISON: { immune: 24000 }, poisonStrike: p => w.ran.push('strike ' + p.username),
    poisonSeller: () => w.seller, getRep: () => 0, dvCount: () => w.coins, dvTake: (p, id, n) => w.coins -= n, Item: { of: id => id },
    dvButton: (k, c, command) => command, dvTellraw: (s, p, parts) => w.buttons.push(parts[0])
  })
  vm.runInContext(files.engine + '\n' + files.game + '\nthis.api = { HNA, hnaStrike, hnaWakeAll, hnaSet, hnaShop, hnaBuy, hnaAte, hnaHooded, hnaOfficerYields, hnaBook: () => hnaBook }', ctx)
  w.api = ctx.api
  w.server = server
  w.npc = (id, tags, extra) => {
    const t = Object.assign({ uuid: id, type: 'dune_creatures:harkonnen_soldier', living: true, alive: true, level: level, x: 0, y: 64, z: 0, eyeHeight: 1.6, noAI: false, camp: 'harkonnen' }, extra || {})
    const set = new Set(tags || [])
    t.tags = { contains: x => set.has(x) }
    t.addTag = x => set.add(x)
    t.removeTag = x => set.delete(x)
    t.isPlayer = () => false
    t.isNoAi = () => t.noAI
    t.setNoAi = v => t.noAI = v
    t.isInvulnerable = () => false
    t.isRemoved = () => !!t.gone
    t.potionEffects = { add: () => {} }
    return t
  }
  w.player = name => {
    const set = new Set()
    const p = { username: name, uuid: name, type: 'minecraft:player', living: true, alive: true, level: level, server: server, x: 0, y: 64, z: 0, eyeHeight: 1.6,
      house: 'atreides', head: 'minecraft:air', persistentData: bag(), tags: { contains: x => set.has(x) }, isPlayer: () => true,
      potionEffects: { add: () => {} }, tell: m => w.said.push(m.key), setStatusMessage: m => w.said.push(m.key), give: x => w.given.push(x),
      getItemBySlot: () => ({ id: p.head }) }
    server.players.push(p)
    return p
  }
  w.open = () => w.api.hnaSet(server, true)
  w.wake = ticks => { w.now += ticks; w.api.hnaWakeAll(false, w.now) }
  return w
}
const cut = (src, from) => { const i = src.indexOf(from); assert(i >= 0, 'not found: ' + from); return src.slice(i, src.indexOf('\n}\n', i) + 2) }

const WIRED = {
  'a daze takes the AI of a soldier and gives it back': F => {
    const w = world(F), by = w.player('a'), t = w.npc('s')
    w.open()
    assert(w.api.hnaStrike(by, t, 'needle'))
    assert(t.noAI)
    w.wake(40)
    assert(!t.noAI && !t.tags.contains('dune_hna_dazed'))
  },
  'closed: nobody is dazed': F => { const w = world(F), t = w.npc('s'); assert(!w.api.hnaStrike(w.player('a'), t, 'needle')); assert(!t.noAI) },
  'a figure with no AI keeps none': F => {
    const w = world(F), by = w.player('a'), t = w.npc('s', [], { noAI: true })
    w.open()
    assert(!w.api.hnaStrike(by, t, 'needle'))
    w.api.hnaSet(w.server, false)
    assert(t.noAI)
  },
  'switching off gives every AI back': F => {
    const w = world(F), t = w.npc('s')
    w.open()
    w.api.hnaStrike(w.player('a'), t, 'needle')
    w.api.hnaSet(w.server, false)
    assert(!t.noAI)
  },
  'a server that stops gives every AI back': F => {
    const w = world(F), t = w.npc('s')
    w.open()
    w.api.hnaStrike(w.player('a'), t, 'needle')
    w.on['server.unloaded']({ server: w.server })
    assert(!t.noAI)
  },
  'a creature that comes back dazed is freed': F => {
    const w = world(F), t = w.npc('s', ['dune_hna_dazed'], { noAI: true })
    w.on['entity.spawned']({ entity: t, server: w.server })
    w.later.forEach(f => f())
    assert(!t.noAI)
  },
  'a captain who yielded while dazed keeps still': F => {
    const w = world(F), t = w.npc('s')
    w.open()
    w.api.hnaStrike(w.player('a'), t, 'needle')
    t.addTag('dune_prisoner')
    w.wake(40)
    assert(t.noAI)
  },
  'officer: the yield asks whether he is dazed': F => {
    const run = (lot, health) => {
      const ctx = vm.createContext({ DUNE_CAMPS: { h: 1 }, DUNE_SIDES: { h: 1 }, duneCampOf: () => 'h', duneIsFriend: () => false, getFaction: () => 'a', OFFICER: { yieldAt: 0.25 } })
      if (lot) ctx.hnaOfficerYields = (v, left) => left <= v.maxHealth * 0.35
      vm.runInContext(cut(F.officers, 'function officerMayYield') + '\nthis.f = officerMayYield', ctx)
      return ctx.f({ tags: { contains: x => x == 'dune_capitaine' }, health: health, maxHealth: 40 }, {}, 0)
    }
    assert(run(true, 14) && !run(false, 14) && run(false, 10))
    assert(FILES.officers.includes('yieldAt: 0.25'), 'the closed lot must keep the old threshold')
  },
  'officer: the game file yields at 35% only while dazed': F => {
    const w = world(F), t = w.npc('s', [], { maxHealth: 40 })
    w.open()
    assert(!w.api.hnaOfficerYields(t, 14))
    w.api.hnaStrike(w.player('a'), t, 'needle')
    assert(w.api.hnaOfficerYields(t, 14))
  },
  'tainted food goes to the lot first': F => {
    const body = F.poison.slice(F.poison.indexOf('ItemEvents.foodEaten'), F.poison.indexOf('})', F.poison.indexOf('ItemEvents.foodEaten')) + 2)
    let eat = null, struck = 0
    const ctx = vm.createContext({ ItemEvents: { foodEaten: f => eat = f }, poisonIn: () => true, poisonStrike: () => struck++, hnaAte: () => true })
    vm.runInContext(body, ctx)
    eat({ player: {}, item: {} })
    assert.strictEqual(struck, 0)
  },
  'chaumas and residual poison need player against player': null,
  'switching off removes the lingering poisons': F => {
    const w = world(F), p = w.player('a')
    w.open()
    p.persistentData.putInt('hna_res_left', 500)
    p.persistentData.putInt('hna_chaumas', 500)
    w.api.hnaSet(w.server, false)
    assert.strictEqual(p.persistentData.getInt('hna_res_left'), 0)
    assert.strictEqual(p.persistentData.getInt('hna_chaumas'), 0)
    assert(w.ran.some(c => c.includes('remove dune:hna_residual')))
  },
  'the smugglers sell nothing while closed': F => {
    const w = world(F), p = w.player('a')
    w.api.hnaShop(w.server, p)
    w.api.hnaBuy(w.server, p, 'stunner')
    assert.strictEqual(w.buttons.length + w.given.length, 0)
    w.open()
    w.api.hnaShop(w.server, p)
    w.api.hnaBuy(w.server, p, 'stunner')
    assert.strictEqual(w.buttons.length, 10)
    assert.deepStrictEqual(w.given, ['dune:stunner'])
    assert.strictEqual(w.coins, 910)
  },
  'the smugglers sell only face to face': F => {
    const w = world(F), p = w.player('a')
    w.open()
    w.seller = false
    w.api.hnaBuy(w.server, p, 'stunner')
    assert.strictEqual(w.given.length, 0)
  },
  'the poison shop shows the goods': F => assert(F.poison.includes('hnaShop(s, p)')),
  'the hood counts only while the lot is open': F => {
    const w = world(F), p = w.player('a')
    p.head = 'dune:cibus_hood'
    assert(!w.api.hnaHooded(p))
    w.open()
    assert(w.api.hnaHooded(p))
  },
  'tail: a hooded face at a distance counts half': F => {
    const seen = hood => {
      const st = { phase: 'look', sec: 0, seen: 0, points: [0, 1], at: 0 }
      const ctx = vm.createContext({ M7_CLOSE: 12, M7_SIGHT: 48, M7_SEEN: 4, m7State: () => st })
      vm.runInContext(cut(F.m7, 'function m7Watch') + '\nthis.f = m7Watch', ctx)
      ctx.f({}, 1, [{ d: 30, low: false, hood: hood }], false)
      return st.seen
    }
    assert.strictEqual(seen(false), 1)
    assert.strictEqual(seen(true), 0.5)
  },
  'spy: a hooded face at a distance counts half': F => {
    const seen = hood => {
      const st = { phase: 'sweep', sec: 0, seen: 0 }
      const ctx = vm.createContext({ M8_BLIND: 14, M8_EYES: 48, M8_SEEN: 4, m8State: () => st })
      vm.runInContext(cut(F.m8, 'function m8Sentries') + '\nthis.f = m8Sentries', ctx)
      ctx.f({}, 1, [{ d: 30, low: false, clear: true, hood: hood }])
      return st.seen
    }
    assert.strictEqual(seen(false), 1)
    assert.strictEqual(seen(true), 0.5)
  },
  'the hood is swapped with what is on the head, never copied or lost': F => {
    const stack = (id, cursed) => ({ id: id, cursed: cursed, copy: () => stack(id, cursed) })
    const click = (head, hand, creative) => {
      const w = world(F), p = w.player('a'), slot = { head: stack(head.id, head.cursed), hand: stack(hand) }
      p.isCreative = () => creative
      p.getItemBySlot = () => slot.head
      p.setItemSlot = (_, s) => slot.head = s
      p.setItemInHand = (_, s) => slot.hand = s
      p.swing = () => {}
      let cancelled = false
      w.on['item.rightClicked:dune:cibus_hood']({ player: p, item: slot.hand, hand: 'MAIN_HAND', cancel: () => cancelled = true })
      return [slot.head.id, slot.hand.id, cancelled, w.said]
    }
    for (const creative of [false, true]) {
      assert.deepStrictEqual(click({ id: 'minecraft:air' }, 'dune:cibus_hood', creative).slice(0, 3), ['dune:cibus_hood', 'minecraft:air', true])
      assert.deepStrictEqual(click({ id: 'minecraft:iron_helmet' }, 'dune:cibus_hood', creative).slice(0, 3), ['dune:cibus_hood', 'minecraft:iron_helmet', true])
      assert.deepStrictEqual(click({ id: 'minecraft:iron_helmet', cursed: true }, 'dune:cibus_hood', creative),
        ['minecraft:iron_helmet', 'dune:cibus_hood', false, ['dune.hna.no_binding']])
    }
  },
  'the hood is a plain item, so that its model is drawn on the head': F => {
    const line = F.items.split('\n').find(l => l.includes("create('dune:cibus_hood'"))
    assert(!line.includes("'helmet'") && line.includes('maxStackSize(1)'))
    const m = JSON.parse(read('assets/dune/models/item/cibus_hood.json'))
    assert(m.display.head && m.elements.length > 20, 'no model in relief on the head')
  },
  'the two watching missions are told about the hood': F => ['acts4', 'acts5'].forEach(k => assert(F[k].includes('hnaHooded(p)'), k)),
  'every item is registered, made, priced, modelled and named': F => {
    const ids = [...F.items.matchAll(/'dune:([a-z_]+)'/g)].map(m => m[1])
    assert.strictEqual(new Set(ids).size, 11)
    const w = world(F)
    ids.forEach(id => {
      assert(new RegExp("'([0-9]x )?dune:" + id + "',").test(F.recipes), 'no recipe ' + id)
      const m = JSON.parse(read('assets/dune/models/item/' + id + '.json'))
      assert(m.elements && m.elements.length && m.display, 'no model in relief ' + id)
      LANGS.forEach(l => assert(JSON.parse(F[l])['item.dune.' + id], l + ' ' + id))
    })
    Object.keys(w.api.HNA.price).forEach(id => assert(ids.includes(id), 'sold but not registered ' + id))
  },
  'every message exists in the eleven languages': F => {
    const keys = [...F.game.matchAll(/(?:TR\(|hnaSay\([a-z]+, )'(hna\.)?([a-z_]+)'/g)].filter(m => m[1] ? !m[2].endsWith('_') : !m[0].startsWith('TR') && m[2] != 'no_').map(m => m[2])
    const all = keys.concat(['no_duel', 'no_pvp', 'no_kept', 'hood_tip', 'switched_on', 'switched_off', 'pvp_on', 'pvp_off'])
    assert(all.length > 20)
    LANGS.forEach(l => { const t = JSON.parse(F[l]); all.forEach(k => assert(t['dune.hna.' + k], l + ' ' + k)) })
  }
}
WIRED['chaumas and residual poison need player against player'] = F => {
  const stack = kind => ({ isEmpty: () => false, get: () => ({ copyTag: () => ({ getString: () => kind }) }) })
  const w = world(Object.assign({}, F, { game: 'const $PoisonData = {}\n' + F.game })), p = w.player('a')
  w.open()
  assert(w.api.hnaAte(p, stack('chaumas')))
  assert.strictEqual(p.persistentData.getInt('hna_chaumas'), 0)
  w.server.persistentData.putBoolean('dune_handarms_pvp', true)
  w.api.hnaAte(p, stack('chaumas'))
  assert.strictEqual(p.persistentData.getInt('hna_chaumas'), 600)
}
const WFAULTS = {
  'a daze takes the AI of a soldier and gives it back': ['game', 'if (hnaGiveBack(', 'if (!hnaGiveBack('],
  'closed: nobody is dazed': ['game', 'on: hnaOn(s), pvp', 'on: true, pvp'],
  'a figure with no AI keeps none': ['game', "noAI: !player && (typeof t.isNoAi != 'function' || t.isNoAi() == true)", 'noAI: false'],
  'switching off gives every AI back': ['game', 'hnaWakeAll(true, 0)\n  hnaShots', 'hnaShots'],
  'a server that stops gives every AI back': ['game', 'if (e.server) hnaWakeAll(true, 0)', ''],
  'a creature that comes back dazed is freed': ['game', '!hnaDazed(hnaBook, hnaId(t), hnaTime(t.level.server))) hnaFree(t)', 'false) hnaFree(t)'],
  'a captain who yielded while dazed keeps still': ['engine', "has('dune_prisoner') != true", 'true'],
  'officer: the yield asks whether he is dazed': ['officers', "typeof hnaOfficerYields == 'function' ?", 'false ?'],
  'officer: the game file yields at 35% only while dazed': ['game', 'hnaDazed(hnaBook, hnaId(v), hnaTime(v.level.server)))', 'true)'],
  'tainted food goes to the lot first': ['poison', 'hnaAte(e.player, e.item)) return', 'hnaAte(e.player, e.item)) {}'],
  'chaumas and residual poison need player against player': ['game', 'hnaOn(s) && hnaPvp(s) && s.isPvpAllowed() == true', 'hnaOn(s)'],
  'switching off removes the lingering poisons': ['game', 's.players.forEach(p => hnaCure(p))\n}', '}'],
  'the smugglers sell nothing while closed': ['game', 'if (!hnaOn(s)) return\n  Object', 'Object'],
  'the smugglers sell only face to face': ['game', '!poisonSeller(p) || ', ''],
  'the poison shop shows the goods': ['poison', 'hnaShop(s, p)', 'hnaShop()'],
  'the hood is swapped with what is on the head, never copied or lost': ['game', 'p.setItemInHand(e.hand, taken)', ''],
  'the hood is a plain item, so that its model is drawn on the head': ['items', "create('dune:cibus_hood')", "create('dune:cibus_hood', 'helmet')"],
  'the hood counts only while the lot is open': ['game', 'p => hnaOn(p.level.server) && String', 'p => String'],
  'tail: a hooded face at a distance counts half': ['m7', ' && !e.low && !e.hood)', ' && !e.low)'],
  'spy: a hooded face at a distance counts half': ['m8', ' && !q.low && !q.hood))', ' && !q.low))'],
  'the two watching missions are told about the hood': ['acts5', 'hnaHooded(p)', 'false'],
  'every item is registered, made, priced, modelled and named': ['recipes', "'dune:chaumas',", "'dune:none',"],
  'every message exists in the eleven languages': ['ja_jp', 'dune.hna.no_needle', 'dune.hna.gone']
}

let failed = 0
function prove(name, run, files, faults) {
  try {
    run(files)
    let bad = Object.assign({}, files)
    faults.forEach(f => { assert(bad[f[0]].includes(f[1]), 'fault text not found: ' + f[1]); bad[f[0]] = bad[f[0]].replace(f[1], f[2]) })
    assert.throws(() => run(bad), 'the defect is not caught')
    console.log('ok   ' + name)
  } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message) }
}
Object.keys(CASES).forEach(name => {
  const f = FAULTS[name], faults = []
  for (let i = 0; i < f.length; i += 2) faults.push(['engine', f[i], f[i + 1]])
  prove(name, F => CASES[name](load(F.engine)), { engine: SRC }, faults)
})
FILES.engine = SRC
Object.keys(WIRED).forEach(name => prove(name, WIRED[name], FILES, [WFAULTS[name]]))
console.log(failed + ' problem(s)')
process.exit(failed ? 1 : 0)
