// The trial of Salusa Secundus: node tools/test_salusa.js. The rules alone, the pieces, then the game on a false server.
// It sees nothing of Minecraft: whether a piece reads and can be climbed is only known in game.
const assert = require('assert'), vm = require('vm'), cp = require('child_process'), path = require('path')
const { makeWorld, boot, player, restart, tagged, GROUND } = require('./fake_game.js')
const FILES = ['dune_salusa_engine.js', 'dune_salusa_pieces.js', 'dune_salusa.js', 'dune_salusa_marks.js']
const NAMES = ['SLS', 'SLS_LEGS', 'SLS_LEG_IDS', 'SLS_LAWS', 'SLS_GUARDIANS', 'SLS_PIECES', 'slsCount', 'slsCaptain', 'slsRoads', 'slsDraw', 'slsLeg', 'slsTouch', 'slsChoose',
  'slsOpen', 'slsBeat', 'slsWatched', 'slsStruck', 'slsCovered', 'slsSignal', 'slsFollowers', 'slsBag', 'slsWeapons', 'slsLoad', 'slsCard', 'slsGo', 'slsRoad', 'slsChooseAt',
  'slsCarry', 'slsWorkOf', 'slsFormed', 'slsCleared', 'slsBeside', 'slsFormation', 'slsFreedReady', 'slsBattleMen', 'slsCollar', 'slsLeave', 'slsSwitch', 'slsTest', 'slsReset', 'slsWin', 'slsSpot', 'slsStanding', 'slsFoesOf', 'slsMem']
const DIM = 'dune:salusa_secundus'

// ---------- the rules alone ----------
// a leg finished by the answers only
function walk(g, leg) {
  const k = g.SLS_LEGS[leg.id]
  if (leg.id == 'cells') leg.order.forEach(c => assert.strictEqual(g.slsTouch(leg, 'cell' + c), 'got'))
  else if (k.goal == 'spots') k.spots.forEach(s => g.slsTouch(leg, s))
  else if (k.goal == 'choice') assert(g.slsChoose(leg, k.choices[0]))
  return g.slsOpen(leg, 0)
}
function rules(g) {
  assert.deepStrictEqual([1, 2, 4, 8].map(n => g.slsCount(2, n)), [2, 3, 5, 7])
  assert.deepStrictEqual([1, 2, 4, 8].map(n => g.slsCaptain(n)), [300, 450, 750, 900])
  assert.strictEqual(g.slsCount(30, 8), 16, 'more than sixteen')
  assert.strictEqual(g.SLS_LEG_IDS.length, 12)
  // every draw of roads can be walked to the end
  const offered = {}
  for (let seed = 1; seed <= 400; seed++) {
    const walked = []
    for (let i = 0; i < g.SLS.legs; i++) {
      const two = Array.from(g.slsRoads(seed, walked))
      assert(two[0] != two[1] && two.every(id => walked.indexOf(id) < 0), 'roads ' + two)
      assert.deepStrictEqual(Array.from(g.slsRoads(seed, walked)), two)
      const id = two[seed % 2]
      assert(walk(g, g.slsLeg(id, seed + i, '')), 'leg ' + id + ' cannot be finished')
      walked.push(id); offered[id] = true
    }
  }
  assert.strictEqual(Object.keys(offered).length, 12, 'a leg is never offered')
  // the draws: an unbeaten guardian first, no pair twice before all are drawn
  const seen = []
  for (let i = 0; i < 15; i++) { const d = g.slsDraw(i + 1, {}, seen); assert(seen.indexOf(d.law + ' ' + d.guardian) < 0); seen.push(d.law + ' ' + d.guardian) }
  for (let i = 0; i < 40; i++) assert.strictEqual(g.slsDraw(i, { sardaukar: true, head: true }, []).guardian, 'tigers')
  // the cells: a wrong one undoes the order
  const c = g.slsLeg('cells', 5, ''), wrong = [1, 2, 3, 4, 5, 6].find(n => c.order.indexOf(n) < 0)
  assert.strictEqual(g.slsTouch(c, 'cell' + c.order[0]), 'got'); assert.strictEqual(g.slsTouch(c, 'cell' + wrong), 'wrong'); assert.strictEqual(c.got.length, 0)
  assert(!g.slsOpen(c, 0))
  // war: past unseen is free; a side taken or a walker seen means the foes first
  const w = g.slsLeg('war', 1, '')
  assert(g.slsOpen(w, 4)); w.seen = true; assert(!g.slsOpen(w, 4)); assert(g.slsOpen(w, 0))
  assert.strictEqual(g.slsTouch(w, 'red'), 'side'); assert.strictEqual(g.slsTouch(w, 'black'), '')
  assert(!g.slsChoose(g.slsLeg('well', 1, ''), 'pact'))
  // hazards: warned before struck, and each has its answer
  const beats = k => Array.from({ length: 24 }, (x, t) => g.slsBeat(k, t))
  assert.strictEqual(beats('gust').indexOf('warn') + g.SLS.gust.warn, beats('gust').indexOf('strike'))
  assert.strictEqual(beats('tower').indexOf('warn') + g.SLS.tower.warn, beats('tower').indexOf('strike'))
  const ash = g.slsLeg('ash', 1, ''), tow = g.slsLeg('tower', 1, '')
  assert(g.slsStruck(ash, false, false) && !g.slsStruck(ash, true, false) && !g.slsStruck(ash, false, true))
  assert(g.slsStruck(tow, false, true) && !g.slsStruck(tow, true, false)); g.slsTouch(tow, 'gun'); assert(!g.slsStruck(tow, false, false))
  assert(g.slsWatched(0) && !g.slsWatched(g.SLS.watch.look))
  // guardians
  assert(g.slsCovered({ x: 0, z: 0 }, [{ x: 2, z: 0 }])); assert(!g.slsCovered({ x: 0, z: 0 }, [{ x: 8, z: 0 }]))
  const post = { x: 0, z: 0 }
  assert(g.slsSignal([{ x: 20, z: 0 }, { x: 1, z: 1 }], post, false)); assert(!g.slsSignal([{ x: 2, z: 0 }, { x: 1, z: 1 }], post, false))
  assert(!g.slsSignal([{ x: 20, z: 0 }], post, true))
  // no tiger appears by the post, and one who fights at the way in does not cut the signal: it has to be sought
  const last = g.SLS_PIECES.last, by = last.spots.post, far = q => Math.hypot(q[0] - by[0], q[1] - by[1]) > g.SLS.signal + 1.5
  assert(last.foes.every(far), 'a tiger appears by the post'); assert(far([6, 0]), 'the way in is by the post')
  assert(g.slsFollowers(1, true) < g.slsFollowers(1, false))
  // the bag
  const bag = (id, law, food) => g.slsBag([{ id, food }], law || 'carry')
  assert.strictEqual(bag('minecraft:shield'), 'shield'); assert.strictEqual(bag('minecraft:crossbow'), 'gun'); assert.strictEqual(bag('dune:maula_pistol'), 'gun')
  assert.strictEqual(bag('minecraft:bread', '', true), 'food'); assert.strictEqual(bag('minecraft:torch', 'nofire'), 'fire'); assert.strictEqual(bag('minecraft:torch', 'carry'), '')
  ;['dune:fusil_maula', 'dune:fusil_lasgun', 'dune:stone_burner', 'dune:hunter_seeker'].forEach(id => assert.strictEqual(bag(id), 'gun', id))
  assert.strictEqual(bag('dune:holtzman_shield'), 'shield')
  ;['dune:lame_atreides', 'dune:lame_rapiere', 'dune:lame_kindjal', 'dune:lame_crys'].forEach(id => assert.strictEqual(g.slsWeapons([{ id, count: 1 }]), 1, id))
  assert.strictEqual(bag('minecraft:bowl'), ''); assert.strictEqual(bag('minecraft:iron_sword'), '')
  assert.strictEqual(g.slsWeapons([{ id: 'minecraft:iron_sword', count: 1 }, { id: 'dune:crysknife', count: 1 }, { id: 'minecraft:stick', count: 9 }]), 2)
}

// every piece can be crossed: from the way in to the way out and to every place, over one-block steps
const THIN = /carpet|cobweb|ladder|chain|slab|lantern/, HIGH = /fence|_wall(\[|$)/
function pieces(g) {
  cp.execFileSync('python', [path.join(__dirname, 'place_salusa_trial.py'), '--check'], { stdio: 'pipe' })
  Object.keys(g.SLS_PIECES).forEach(name => {
    const piece = g.SLS_PIECES[name], at = {}
    Array.from(piece.blocks).forEach(b => { at[b[0] + ',' + b[1] + ',' + b[2]] = b[3] })
    const solid = (x, y, z) => { const b = at[x + ',' + y + ',' + z]; return !!b && !THIN.test(b) }
    const ladder = (x, z) => /ladder/.test(at[x + ',0,' + z] || '')
    // how high one stands on a column, and whether one can
    const stand = (x, z) => { if (ladder(x, z)) return 'ladder'; let y = 0; while (solid(x, y, z)) { if (HIGH.test(at[x + ',' + y + ',' + z])) return null; y++ } return y }
    const from = '6,0', seen = { [from]: true }, todo = [[6, 0]]
    while (todo.length) {
      const [x, z] = todo.pop(), here = stand(x, z)
      ;[[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => {
        const a = x + dx, b = z + dz
        if (a < 0 || a > 12 || b < 0 || b > 16 || seen[a + ',' + b]) return
        const there = stand(a, b)
        if (there === null || (here !== 'ladder' && there !== 'ladder' && there - here > 1)) return
        seen[a + ',' + b] = true; todo.push([a, b])
      })
    }
    Object.keys(piece.spots).forEach(s => { const q = piece.spots[s]; assert(seen[q[0] + ',' + q[1]], `${name}: ${s} cannot be reached`) })
    Array.from(piece.foes).forEach(f => assert(!solid(f[0], 0, f[1]) && !solid(f[0], 1, f[1]), `${name}: a foe inside a block`))
    if (g.SLS_LEGS[name]) Array.from(g.SLS_LEGS[name].spots).forEach(s => assert(piece.spots[s], `${name}: no place ${s}`))
  })
  Array.from(g.SLS_LEG_IDS).concat(['last']).forEach(id => assert(g.SLS_PIECES[id], 'no piece ' + id))
  ;['screen1', 'screen2', 'screen3', 'post', 'bait'].forEach(s => assert(g.SLS_PIECES.last.spots[s]))
}

// ---------- the game ----------
// runs f with one defect written into a script as it is read
function broken(defect, f) {
  const fs = require('fs'), real = fs.readFileSync
  fs.readFileSync = function (file) {
    const text = real.apply(fs, arguments)
    if (!defect || !String(file).endsWith(defect[0])) return text
    let out = String(text)
    for (let i = 1; i < defect.length; i += 2) {
      assert(out.indexOf(defect[i]) >= 0, 'defect not found: ' + defect[i])
      out = out.replace(defect[i], () => defect[i + 1])
    }
    return out
  }
  try { return f() } finally { fs.readFileSync = real }
}
// defect: [file, what is written, what replaces it]
function game(defect) {
  const w = makeWorld(7), sent = [], harm = {}
  const MORE = {
    CRS_AIR: ['minecraft:air', 'minecraft:cave_air'], crsFree: () => !w.claimed, crsTowns: () => [],
    opsCmd: (s, dim, c) => s.runCommandSilent(`execute in ${dim} run ${c}`), opsBlockId: (s, dim, x, y, z) => String(s.getLevel(dim).getBlock(x, y, z).id),
    opsLoaded: (s, at) => s.getLevel(at.dim).isLoaded({ x: at.x, z: at.z }), opsHigh: (s, at, x, z) => w.flat ? GROUND : Number(s.getLevel(at.dim).getHeight(0, x, z)),
    FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, ArkPos: function () {}, ArkTagKey: { create: () => 0 }, ArkRegistries: {}, ArkRL: { parse: x => x },
    BOUCLIER: { isOn: p => !!p.shield }, attribut: (id, v) => `{id:"${id}",base:${v}d}`, foeAim: (en, p) => { en.target = p },
    routesPay: (p, n) => { p.paid = (p.paid || 0) + n }, eraDeed: (s, id) => { if (id == 'trial') w.deeds = (w.deeds || 0) + 1 }, eraLoad: () => ({ era: MORE.era.n }),
    era: { n: 3 }, squad: [], yard: { run: null, culprit: 2 }, frontSoldiers: () => MORE.squad.slice(),
    // a case of dune_case.js, as little of it as the collar asks
    cseLoad: () => ({ camps: { 'id-p0': { seed: 5, k: 1 } } }), cseRunOf: () => MORE.yard.run, cseSave: () => {}, cseNear: () => true,
    cseSay: (s, run, text) => p0().tell(text), cseButtons: () => {}, caseDraw: () => ({ culprit: MORE.yard.culprit, people: ['cook', 'steward', 'healer', 'sentry', 'groom', 'clerk'].map(r => ({ role: r })) })
  }
  let api, s, g
  const p0 = () => w.players[0]
  const load = again => {
    api = broken(defect, () => again ? restart(w, FILES, NAMES, MORE) : boot(w, FILES, NAMES, MORE))
    g = api.g; s = api.s
    const run = s.runCommandSilent
    s.runCommandSilent = t => {
      const m = /damage (\S+) (\d+)/.exec(t)
      if (m) harm[m[1]] = (harm[m[1]] || 0) + Number(m[2])
      sent.push(t); run(t)
    }
    w.players.forEach(fit)
  }
  const fit = q => {
    q.suit = []; q.give = it => q.suit.push(it.id || it)
    q.server = s; q.inv = q.inv || []; q.mainHandItem = q.mainHandItem || { id: 'dune:lame_atreides' }; q.offHandItem = { id: 'minecraft:air' }
    q.level = Object.assign({}, s.getLevel(), { dimension: { toString: () => q.world || DIM }, structureManager: () => ({ 'getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)': () => q.outside ? null : { isValid: () => true } }) })
    q.inventory = { getSlots: () => q.inv.length, getStackInSlot: i => ({ isEmpty: () => false, id: q.inv[i][0], count: 1, hasTag: () => !!q.inv[i][1] }) }
    q.isCrouching = () => !!q.down; q.isSprinting = () => !!q.sprint; q.potionEffects = { add: id => (q.effects = q.effects || []).push(id) }
  }
  load(false)
  const p = player(w, 'p0', 0.5, 0.5), friend = player(w, 'p1', 3.5, 0.5); fit(p); fit(friend)
  // a tick at a time, as the game does
  const step = n => {
    for (let i = 0; i < n; i++) {
      w.tick++
      const now = w.later.filter(x => x[0] <= w.tick)
      w.later = w.later.filter(x => x[0] > w.tick)
      now.forEach(x => x[1]())
      api.fire('ServerEvents.tick', { server: s })
    }
  }
  const sec = n => step(n * 20)
  const told = (q, k) => q.told.indexOf(k) >= 0, state = () => g.slsLoad(s), run = () => state().runs[0]
  const hurt = (v, actual, damage) => {
    const e = { entity: v, source: { actual }, damage, server: s, cancel: () => { throw 'cancelled' } }
    try { (api.on['EntityEvents.beforeHurt'] || []).forEach(a => a[a.length - 1](e)) } catch (x) { if (x !== 'cancelled') throw x; return 0 }
    return e.damage
  }
  const slay = en => { en.hp = 0; en.alive = false; w.entities = w.entities.filter(x => x !== en) }
  const put = (q, x, z, y) => { q.x = x; q.z = z; q.y = y === undefined ? GROUND : y }
  const spot = (name, q) => { const at = g.slsSpot(run().leg, name); put(q || p, at.x, at.z, at.y) }
  const enter = q => { const l = run().leg; put(q || p, l.x0 + 6.5, l.z0 + 0.5); step(5) }
  const goOut = q => { spot('exit', q); step(5) }
  const home = () => { put(p, 0.5, 0.5); put(friend, 3.5, 0.5) }
  const blocks = () => Object.keys(w.blocks).length
  const foes = () => tagged(w, 'slsfoe')
  const clean = why => { sec(2); assert.strictEqual(blocks(), 0, why + ': blocks left ' + JSON.stringify(w.blocks).slice(0, 200)); assert.strictEqual(foes().length, 0, why + ': foes left') }

  // closed; then the gate and the bag
  g.slsGo(s, p); assert(told(p, 'salusa.no.closed') && !run())
  g.slsSwitch(s, p, true)
  p.outside = true; g.slsGo(s, p); assert(told(p, 'salusa.no.gate') && !run()); p.outside = false
  p.shield = true; g.slsGo(s, p); assert(told(p, 'salusa.no.shield') && !run()); p.shield = false
  p.inv = [['minecraft:bread', true]]; g.slsGo(s, p); assert(told(p, 'salusa.no.food') && !run())
  p.inv = [['minecraft:bow']]; g.slsGo(s, p); assert(told(p, 'salusa.no.gun') && !run()); p.inv = [['dune:lame_atreides']]
  g.slsCard(s, p); assert(told(p, 'salusa.offer'))
  // two at the gate walk together; the one outside the gate walks no other run
  g.slsGo(s, p); assert(run() && run().n == 2 && told(friend, 'salusa.begin'), 'the friend at the gate is left out')
  g.slsGo(s, friend); assert.strictEqual(state().runs.length, 1)
  const third = player(w, 'p2', 60.5, 0.5); fit(third); g.slsGo(s, third); assert(told(third, 'salusa.no.busy'))
  // nobody on the road: held for ten minutes, then it gives way to the next one at the gate
  {
    const kept = w.players.slice(), had = JSON.stringify(state()), aged = n => { const st = state(); st.runs[0].at -= n; s.persistentData.putString('dune_salusa', JSON.stringify(st)) }
    aged(700000); third.told = []; g.slsGo(s, third); assert(told(third, 'salusa.no.busy'), 'a run is taken from those who walk it')
    w.players.splice(0, w.players.length, third)
    s.persistentData.putString('dune_salusa', had); third.told = []; g.slsGo(s, third); assert(told(third, 'salusa.no.busy'), 'no time to come back')
    aged(700000); third.told = []; g.slsGo(s, third)
    assert(state().runs.length == 1 && run().m.join() == 'id-p2' && told(third, 'salusa.begin'), 'an empty road shuts the gate')
    w.players.splice(0, w.players.length, ...kept); s.persistentData.putString('dune_salusa', had)
  }
  w.players.pop()
  g.slsLeave(s, friend); assert.strictEqual(run().m.length, 1)
  g.slsReset(s, p); assert(!run()); clean('reset')

  // every leg, by its answer, in the order of the operator's test
  g.slsSwitch(s, p, false)
  Array.from(g.SLS_LEG_IDS).forEach((id, i) => {
    home(); sec(5); harm.p0 = 0; p.told = []; p.hp = 20
    g.slsTest(s, p, i + 1)
    assert(run() && run().leg && run().leg.piece == id, id + ': not built')
    assert(blocks() > 0)
    // going round the piece leads nowhere
    goOut(); assert(run().leg, id + ': the way out counts without the way in')
    assert(told(p, 'salusa.shut.way'), id + ' ' + JSON.stringify([p.x, p.y, p.z, run().leg.x0, run().leg.z0, run().leg.came, run().m, p.told, w.bad]))
    enter(); step(5)
    const k = g.SLS_LEGS[id]
    if (id == 'cells') {
      const order = Array.from(run().leg.rules.order), bad = [1, 2, 3, 4, 5, 6].find(n => order.indexOf(n) < 0)
      spot('cell' + bad); step(5); assert(told(p, 'salusa.wrong') && foes().length == 2, 'a wrong cell costs nothing')
      order.forEach(n => { spot('cell' + n); step(5) })
    } else if (id == 'vines') {
      p.mainHandItem = { id: 'minecraft:air' }; spot('root1'); step(5); assert(harm.p0 == g.SLS.hurt.thorn && !run().leg.rules.got.length, 'bare hands cut a root')
      p.mainHandItem = { id: 'dune:lame_atreides' }; Array.from(k.spots).forEach(n => { spot(n); step(5) })
    } else if (id == 'wall') {
      // caught while watched, free while the watcher looks away
      const high = g.slsSpot(run().leg, 'top').y - 3, z0 = run().leg.z0, x0 = run().leg.x0
      while (run().leg.t % g.SLS.watch.period != 1) step(1)
      put(p, x0 + 6.5, z0 + 8.5, high + 2); sec(1); assert(told(p, 'salusa.caught') && p.z < z0 + 7, 'not seen climbing')
      while (run().leg.t % g.SLS.watch.period != g.SLS.watch.look) step(1)
      spot('top'); step(5); assert.strictEqual(run().leg.rules.got.length, 1, 'the top does not count')
    } else if (k.goal == 'spots') Array.from(k.spots).forEach(n => { spot(n); step(5) })
    else if (k.goal == 'choice') {
      goOut(); assert(run().leg, id + ': out without an answer')
      enter(); spot(k.spots[0]); step(5); g.slsChooseAt(s, p, k.choices[0])
      assert(told(p, 'salusa.chose.' + k.choices[0]))
    } else if (id == 'ash') {
      put(p, run().leg.x0 + 0.5, run().leg.z0 + 2.5); sec(g.SLS.gust.period); assert(harm.p0 == g.SLS.hurt.gust && told(p, 'salusa.warn.gust'), 'no gust')
      harm.p0 = 0; p.down = true; sec(g.SLS.gust.period); p.down = false; assert.strictEqual(harm.p0, 0, 'struck while crouching')
      spot('rock1'); sec(g.SLS.gust.period); assert.strictEqual(harm.p0, 0, 'struck by the rock')
    } else if (id == 'tower') {
      put(p, run().leg.x0 + 9.5, run().leg.z0 + 2.5); sec(g.SLS.tower.period); assert.strictEqual(harm.p0, g.SLS.hurt.tower, 'no shot')
      spot('cover1'); harm.p0 = 0; sec(g.SLS.tower.period); assert.strictEqual(harm.p0, 0, 'shot in cover')
      spot('gun'); step(5); put(p, run().leg.x0 + 9.5, run().leg.z0 + 2.5); sec(g.SLS.tower.period); assert.strictEqual(harm.p0, 0, 'a silenced gun fires')
    } else if (id == 'cables') {
      put(p, run().leg.x0 + 2.5, run().leg.z0 + 8.5); p.sprint = true; step(5); p.sprint = false
      assert(harm.p0 == g.SLS.hurt.run && p.z < run().leg.z0 + 3, 'running costs nothing')
      enter()
    } else if (id == 'cold') {
      put(p, run().leg.x0 + 6.5, run().leg.z0 + 2.5); sec(g.SLS.cold + 2); assert(harm.p0 >= g.SLS.hurt.cold && told(p, 'salusa.freeze'), 'no cold')
      harm.p0 = 0; spot('ledge1'); sec(g.SLS.cold + 2); assert.strictEqual(harm.p0, 0, 'cold on a ledge')
    } else if (id == 'hunting') { sec(2); assert.strictEqual(foes().length, 2, 'no tiger') }
    else if (id == 'war') {
      // seen standing: the way out waits for the fight
      put(p, run().leg.x0 + 6.5, run().leg.z0 + 8.5); sec(1); assert(told(p, 'salusa.seen') && foes().length == 4, 'not seen')
      goOut(); assert(run().leg, 'out past men who saw you')
      enter(); foes().forEach(slay)
    }
    goOut()
    assert(run() && !run().leg && run().walked.length == 1, id + ': not finished ' + p.told.slice(-4))
    clean(id)
  })
  assert(!p.paid && !w.deeds && !p.suit.length, 'a test pays')

  // the three guardians, each by its answer
  // Sardaukar: covered while together, one drawn out by the rack
  home(); p.told = []; g.slsTest(s, p, 13); sec(1)
  assert.strictEqual(foes().length, 3)
  // their ground is unloaded: others are called, and the first ones do not come back beside them
  const asleep = foes()
  w.entities = w.entities.filter(e => asleep.indexOf(e) < 0); asleep.forEach(en => { en.alive = false })
  sec(2); assert(run() && foes().length == 3, 'the guardian is not called again: ' + foes().length)
  asleep.forEach(en => api.join(en)); assert.strictEqual(foes().length, 3, 'two guardians after an unloaded chunk')
  let men = foes()
  men.forEach(en => assert.strictEqual(hurt(en, p, 8), 0, 'a blow through three'))
  assert(told(p, 'salusa.covered'))
  for (let i = 0; i < 3; i++) {
    const left = foes()
    if (left.length > 1) { spot('bait'); step(10); put(p, 0.5, 0.5); sec(g.SLS.baitRest) }
    const free = foes().find(en => hurt(en, p, 8) == 8)
    assert(free, 'nobody can be hit: ' + i); slay(free); sec(1)
  }
  assert(!run() && told(p, 'salusa.won') && !p.paid, 'the three are down and the run goes on'); clean('sardaukar')
  // tigers: immune while the signal holds; the operator behind the right screen cuts it
  home(); p.told = []; g.slsTest(s, p, 14); sec(1)
  men = foes(); assert.strictEqual(men.length, 2)
  assert.strictEqual(hurt(men[0], p, 8), 0, 'a tiger hit under the signal'); assert(told(p, 'salusa.signalled'))
  const right = 1 + run().seed % 3, empty = [1, 2, 3].find(i => i != right)
  spot('screen' + empty); sec(1); assert(told(p, 'salusa.screen.empty') && foes().length == 2)
  spot('screen' + right); sec(1); assert(told(p, 'salusa.screen.found') && foes().length == 3, 'no operator')
  slay(foes().find(en => en.type != 'dune_creatures:laza_tiger')); sec(1); assert(!run(), 'the operator dead and the run goes on'); clean('operator')
  // or every tiger by the post
  home(); g.slsTest(s, p, 14); sec(1)
  const post = g.slsSpot(run().leg, 'post')
  foes().forEach(en => en.teleportTo(post.x + 1, post.y, post.z)); sec(1)
  assert.strictEqual(hurt(foes()[0], p, 8), 8, 'the post does not cut the signal')
  foes().forEach(slay); sec(1); assert(!run()); clean('tigers')
  // the head: his people come at half, fewer to who shared water
  const followers = shared => {
    home(); g.slsTest(s, p, 15); if (shared) { const st = state(); st.runs[0].shared = true; s.persistentData.putString('dune_salusa', JSON.stringify(st)) }
    sec(1); const head = foes()[0]; head.hp = 100; sec(1)
    const n = foes().length - 1
    foes().forEach(slay); sec(1); assert(!run() && !foes().length, 'the head')
    return n
  }
  assert(followers(true) < followers(false), 'water buys nothing')

  // a whole run, paid: six roads and the guardian
  g.slsSwitch(s, p, true); g.slsReset(s, p)
  const whole = () => {
    home(); p.told = []; p.hp = 20; p.inv = [['dune:lame_atreides']]; g.slsGo(s, p)
    assert(run(), 'no run ' + p.told.slice(-3))
    for (let i = 0; i < 7; i++) {
      home(); g.slsRoad(s, p, 1)
      const leg = run().leg
      assert(leg, 'no road ' + i + ' ' + p.told.slice(-3))
      if (!leg.rules) break
      enter()
      const id = leg.piece, k = g.SLS_LEGS[id]
      if (id == 'cells') Array.from(leg.rules.order).forEach(n => { spot('cell' + n); step(5) })
      else if (k.goal == 'spots') Array.from(k.spots).forEach(n => { spot(n); step(5) })
      else if (k.goal == 'choice') { spot(k.spots[0]); step(5); g.slsChooseAt(s, p, k.choices[0]) }
      goOut(); assert(run() && !run().leg, id + ' not finished')
      foes().forEach(slay)
    }
    sec(1)
    const guard = run().guardian
    foes().forEach(en => { if (guard == 'tigers') { const at = g.slsSpot(run().leg, 'post'); en.teleportTo(at.x, at.y, at.z) } })
    sec(1); foes().forEach(slay); sec(1)
    assert(!run(), 'the guardian is down and the run goes on: ' + guard)
    return guard
  }
  const got = {}
  for (let i = 0; i < 9; i++) got[whole()] = true
  assert.strictEqual(Object.keys(got).length, 3, 'a guardian never drawn')
  // eight runs pay: 40 each, 60 more for the three first marks
  assert.strictEqual(p.paid, 8 * 40 + 3 * 60, 'pay ' + p.paid)
  assert.strictEqual(w.deeds, 8, 'deeds ' + w.deeds)
  // the sealed uniform: each piece once, over the three first marks, the helmet last
  assert.strictEqual(p.suit.join(), 'dune:salusa_boots,dune:salusa_leggings,dune:salusa_chestplate,dune:salusa_helmet', 'the uniform: ' + p.suit)
  clean('whole runs')
  // the same guardian beaten again brings no other piece
  { g.slsReset(s, p); home(); p.inv = [['dune:lame_atreides']]; p.suit = []; g.slsGo(s, p)
    const st = state(), r = st.runs[0], book = st.p[r.m[0]] || (st.p[r.m[0]] = { marks: {}, runs: 0, seen: [], next: null, pact: '' }); book.marks[r.guardian] = true
    g.slsWin(s, st, r); assert.strictEqual(p.suit.join(), '', 'a second victory gives a piece'); assert(!run()) }
  clean('same guardian')

  // a blow that would kill: back at the gate, everything kept, nothing paid
  g.slsReset(s, p); home(); p.inv = [['dune:lame_atreides']]; g.slsGo(s, p); home(); g.slsRoad(s, p, 1); enter()
  p.hp = 3; put(p, p.x, p.z + 4)
  assert.strictEqual(hurt(p, null, 9), 0, 'he dies'); step(2)
  assert(p.hp == 20 && p.x == 0.5 && p.inv.length == 1 && told(p, 'salusa.fell'), 'not back at the gate')
  // the friend walks on; the last to fall closes the run
  assert.strictEqual(run().m.join(), 'id-p1'); friend.hp = 3
  assert.strictEqual(hurt(friend, null, 9), 0); step(2)
  assert(!run() && friend.hp == 20, 'a run with nobody in it'); clean('fall')

  // a restart in a fight: the piece stands, nobody twice
  home(); g.slsTest(s, p, 13); sec(1); const before = blocks()
  load(true); w.unlisted = true; sec(2); w.unlisted = false; sec(2)
  assert.strictEqual(foes().length, 3, 'after a restart: ' + foes().length)
  assert.strictEqual(blocks(), before)
  foes().forEach(en => assert(en.tags.contains('sls' + run().num)))
  g.slsSwitch(s, p, false); assert(!run()); clean('off')

  // a block already there is neither replaced nor taken, even one of the very kind the piece uses
  const b = g.SLS_PIECES.last.blocks[0], key = (-6 + b[0]) + ',' + (GROUND + b[1]) + ',' + (3 + b[2]), own = b[3].split('[')[0]
  // (leaves and plants do not raise the height the game reads)
  home(); w.blocks[key] = { id: own }; w.flat = true; g.slsTest(s, p, 13); w.flat = false
  assert(run().leg.x0 == -6 && run().leg.z0 == 3 && blocks() > 1, 'the piece is elsewhere')
  g.slsReset(s, p); sec(2); assert.deepStrictEqual(Object.keys(w.blocks), [key], 'a block of the world is taken'); delete w.blocks[key]
  // never on claimed ground
  home(); p.told = []; w.claimed = true; g.slsTest(s, p, 1); assert(told(p, 'salusa.no.ground') && blocks() == 0); w.claimed = false; g.slsReset(s, p)
  // the wall stands on one level over uneven ground, and all of it is taken back
  w.hill = (x, z) => z > 11 ? 2 : 0
  home(); g.slsTest(s, p, 12)
  if (run().leg) { const l = run().leg; assert(new Set(Array.from(l.ys).slice(8 * 13, 11 * 13)).size == 1, 'the wall follows the ground') }
  else assert.fail('no wall on a small step')
  g.slsReset(s, p); clean('wall on a step'); w.hill = null

  // silence: a word brings hunters
  home(); g.slsTest(s, p, 1)
  const st = state(); st.runs[0].law = 'silence'; s.persistentData.putString('dune_salusa', JSON.stringify(st))
  api.fire('PlayerEvents.chat', { server: s, player: p }); assert(told(p, 'salusa.patrol.silence') && foes().length == 2)
  g.slsReset(s, p); clean('silence')
  works()
  marks()
  assert.deepStrictEqual(w.bad, [])

  // a walker lays a block of his own in the piece
  function lay(dx, dz) {
    const l = run().leg, x = l.x0 + dx, z = l.z0 + dz, y = GROUND
    w.blocks[x + ',' + y + ',' + z] = { id: 'minecraft:cobblestone' }
    api.fire('BlockEvents.placed', { player: p, server: s, block: { x, y, z, level: { dimension: run().dim } } })
    return x + ',' + y + ',' + z
  }
  function works() {
    // the roads are read on the ground before they are taken
    g.slsSwitch(s, p, true); g.slsReset(s, p); home(); p.told = []; p.hp = 20; p.inv = [['dune:lame_atreides']]; g.slsGo(s, p)
    assert(told(p, 'salusa.sign'), 'no sign on the roads')
    g.slsReset(s, p)
    // a footway on the cables: running no longer throws the walker off
    const thrown = n => {
      home(); g.slsTest(s, p, 2); enter(); const mine = []
      for (let i = 0; i < n; i++) mine.push(lay(6, 4 + i))
      p.sprint = true; harm.p0 = 0; put(p, run().leg.x0 + 6.5, run().leg.z0 + 8.5); step(5); p.sprint = false
      const hit = harm.p0 > 0
      g.slsReset(s, p); mine.forEach(k => { assert(w.blocks[k], 'a block of the walker is taken'); delete w.blocks[k] })
      return hit
    }
    assert(thrown(0) && thrown(5) && !thrown(6), 'the footway')
    // a shelter on the ash: the gust spares whoever stands against it
    const gust = n => {
      home(); g.slsTest(s, p, 1); enter(); const mine = []
      for (let i = 0; i < n; i++) mine.push(lay(10 + i, 6))
      put(p, run().leg.x0 + 11.5, run().leg.z0 + 7.5); harm.p0 = 0; p.hp = 20; sec(g.SLS.gust.period + 1)
      const hit = harm.p0 > 0
      g.slsReset(s, p); mine.forEach(k => delete w.blocks[k])
      return hit
    }
    assert(gust(0), 'no gust on open ground'); assert(!gust(3), 'the shelter does not shelter')
    clean('works')
  }
  function marks() {
    const give = (who, ...names) => {
      const st = state(); st.p[who.uuid] = { marks: {}, runs: 0, seen: [], next: null, pact: '' }
      names.forEach(n => { st.p[who.uuid].marks[n] = true }); s.persistentData.putString('dune_salusa', JSON.stringify(st))
    }
    g.slsReset(s, p); home()
    // formation of three
    const soldier = (i, x) => ({ uuid: 'f' + i, x, z: 0, alive: true, isAlive() { return this.alive }, isPlayer: () => false, getTags: () => ({ contains: t => t == 'dune_front_ours' || t == 'dfq1' }) })
    const men = [soldier(1, 0), soldier(2, 1), soldier(3, 2)]
    MORE.squad.length = 0; men.forEach(m => MORE.squad.push(m))
    give(p); g.slsFormation(s, { id: 'op' }, { id: 1, owner: p.uuid }); assert.strictEqual(hurt(men[0], null, 8), 8, 'a formation without the mark')
    give(p, 'sardaukar'); g.slsFormation(s, { id: 'op' }, { id: 1, owner: p.uuid })
    assert.strictEqual(hurt(men[0], null, 8), 6, 'three together')
    men[2].x = 30; assert.strictEqual(hurt(men[0], null, 8), 8, 'two are not three'); men[2].x = 2
    men[2].alive = false; assert.strictEqual(hurt(men[0], null, 8), 8, 'the dead do not cover')
    // the freed prisoners: once a war day, for who beat the head
    assert(!g.slsFreedReady(s, p, 4)); give(p, 'head'); assert(g.slsFreedReady(s, p, 4))
    // the great battle of eras 2 and 3: four soldiers for each different mark
    give(p, 'head', 'tigers'); give(friend, 'head')
    const d = { raised: 2 }; g.slsBattleMen(s, d, [p.uuid, friend.uuid]); assert.strictEqual(d.raised, 10, 'men ' + d.raised)
    MORE.era.n = 4; g.slsBattleMen(s, d, [p.uuid]); assert.strictEqual(d.raised, 10, 'another era'); MORE.era.n = 3
    // the collar of the tigers
    MORE.yard.run = { m: [p.uuid], owner: p.uuid }
    give(p); p.told = []; g.slsCollar(s, p); assert(told(p, 'salusa.no.collar') && MORE.yard.run.collar === undefined)
    give(p, 'tigers')
    for (let culprit = 0; culprit < 6; culprit++) {
      for (let seed = 1; seed < 40; seed++) assert(g.slsCleared(culprit, seed) != culprit && g.slsCleared(culprit, seed) < 6, 'the collar clears the culprit')
    }
    g.slsCollar(s, p); const first = MORE.yard.run.collar; assert(first !== undefined && first != 2 && told(p, 'salusa.collar'))
    MORE.yard.culprit = first; g.slsCollar(s, p); assert.strictEqual(MORE.yard.run.collar, first, 'a second name in one case'); MORE.yard.culprit = 2
    MORE.yard.run.hunt = {}; p.told = []; g.slsCollar(s, p); assert(told(p, 'salusa.no.yard'))
    MORE.yard.run = null
  }
}

const sandbox = defect => broken(defect, () => boot(makeWorld(1), FILES.slice(0, 2), NAMES.slice(0, NAMES.indexOf('slsLoad')), {}).g)
const g = sandbox()
rules(g)
pieces(g)
game()

// defects put back: each one must be seen
const E = 'dune_salusa_engine.js', G = 'dune_salusa.js', M = 'dune_salusa_marks.js'
const DEFECTS = [
  ['a wrong cell keeps the order', E, "leg.got = []; return 'wrong'", "return 'wrong'"],
  ['crouching does not hide from gusts', E, "!near && !low", "!near"],
  ['three are never covered', E, "return others.some(", "return false && others.some("],
  ['the signal is never cut', E, "if (operatorDead) return false", "return true"],
  ['water buys nothing', E, "shared ? all - Math.floor(all / 2) : all", "all"],
  ['Dune blades are no weapons', E, "(^|:)lame_|", ""],
  ['food passes the gate', E, "return 'food'", "return ''"],
  ['the way round is free', G, "if (leg.came.indexOf(slsId(at)) < 0) slsOnce", "if (false) slsOnce"],
  ['blocks over what stands', G, "if (CRS_AIR.indexOf(opsBlockId(s, run.dim, x, y, z)) < 0) return", "if (false) return"],
  ['pieces never taken back', G, "if (opsBlockId(s, m[0], m[1], m[2], m[3]) == m[4])", "if (false)"],
  ['an empty road shuts the gate', G, "Date.now() - run.at > SLS_HOLD &&", "false &&"],
  ['a run is taken from its walkers', G, " && !slsHere(s, run).length).forEach", ").forEach"],
  ['paid for ever', G, "if (book.runs <= SLS.counted) pay", "if (true) pay"],
  ['a test pays', G, "if (!run.test) {", "if (true) {"],
  // (two guards hold this one: the sweep and the refusal at the door)
  ['foes twice after a restart', G, "slsSweep(s, st, run.dim)\n", "\n", "    else e.cancel()", ""],
  ['foes twice after an unloaded chunk', G, "    else e.cancel()", "    else if (e.entity.getTags().contains(SLS_SESSION) != true) e.cancel()"],
  ['foes looked for in the level', G, "let en = slsMem.came", "let en = s.getLevel(run.dim).getEntities().find(o => o.getTags().contains('sls' + run.num))"],
  ['the dead stay dead', G, "p.setHealth(p.getMaxHealth())\n  p.teleportTo", "p.teleportTo"],
  ['claimed ground is built on', G, "free = crsFree(", "free = true || crsFree("],
  ['the wall follows the ground', G, "if (piece == 'wall') slsLevelWall(leg, put)", ""],
  ['the footway is worth nothing', G, "k.hazard == 'run' && !made &&", "k.hazard == 'run' &&"],
  ['the shelter is worth nothing', G, "SLS.reach)) || behind(q), q.isCrouching()", "SLS.reach)), q.isCrouching()"],
  ['a work of one block', E, "laid.length >= SLS_WORKS[k].need", "laid.length >= 1"],
  ['two make a formation', E, ".length >= 2\n", ".length >= 1\n"],
  ['the collar clears the culprit', E, ".filter(i => i != culprit)", ""],
  ['a formation without the mark', M, "if (!slsHas(s, q.owner, 'sardaukar')) return", ""],
  ['men in every era', M, "if (era != 2 && era != 3) return", ""],
  ['a new name each time', M, "if (run.collar === undefined) run.collar", "run.collar"],
]
let seenAll = 0
DEFECTS.forEach(d => {
  const [what, file, ...pairs] = d
  const eol = require('./fake_game.js').read(file).indexOf('\r\n') >= 0 ? '\r\n' : '\n'
  try {
    const bad = [file].concat(pairs.map(x => x.replace(/\n/g, eol)))
    if (file == E) rules(sandbox(bad))
    game(bad)
  } catch (err) {
    if (err.code != 'ERR_ASSERTION') throw new Error(what + ': the test breaks instead of failing: ' + err.stack)
    seenAll++; return
  }
  assert.fail('not seen: ' + what)
})
{
  // the page of the guide says these numbers, in every language (tools/salusa_guide.py)
  const fs = require('fs'), books = path.join(__dirname, '../server/kubejs/assets/dune/patchouli_books/guide'), L = g.SLS
  const nums = [8, L.legs, L.pay, L.mark].sort((x, y) => x - y).join(), langs = fs.readdirSync(books).filter(l => /^[a-z]{2}_[a-z]{2}$/.test(l))
  assert.strictEqual(langs.length, 11)
  langs.forEach(l => {
    const page = JSON.parse(fs.readFileSync(path.join(books, l, 'entries/serment.json'), 'utf8')).pages.find(p => p.anchor == 'salusa')
    assert.strictEqual(page.text.match(/\$\(l\)\d+/g).map(x => +x.slice(4)).sort((x, y) => x - y).join(), nums, l)
  })
}
console.log(`test_salusa: 12 legs and 3 guardians finished by the rules and on a false server, pieces crossable, ${seenAll} defects put back and all seen`)
