// The tribute that grows, the three late payments and the rebel House: the rules (dune_tribute_engine.js) and the game side
// (dune_tribute.js) on a small false server. Then defects are put back on purpose, and each one must be seen.
// usage: node tools/test_tribute.js
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
const LANG = JSON.parse(fs.readFileSync(path.join(__dirname, '../server/kubejs/assets/dune/lang/en_us.json'), 'utf8'))
const read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const ENGINE = 'dune_tribute_engine.js', GAME = 'dune_tribute.js', LADDER = 'dune_ladder_engine.js'

function boot(edit) {
  const src = f => (edit && edit.file == f ? edit.to(read(f)) : read(f))
  // `const` names stay inside the engine: they are handed out one by one
  const src2 = f => src(f) + '\n' + (read(f).match(/^const (tbt\w+|lad\w+) =/gm) || []).map(l => 'this.' + l.split(' ')[1] + ' = ' + l.split(' ')[1]).join('\n')
  const w = { hurt: [], said: [], all: [], rep: {}, day: 10, colonies: [], players: [], spice: {}, squads: 0, buttons: [], raids: 'SUCCESS', loaded: true, war: { lands: {}, news: [], front: null }, lad: {}, friends: 0, near: true, commands: {} }
  const store = () => {
    const d = {}
    return { d, getString: k => String(d[k] === undefined ? '' : d[k]), putString: (k, v) => { d[k] = String(v) }, getBoolean: k => d[k] === true, putBoolean: (k, v) => { d[k] = v },
      getCompound: k => d[k] || store(), put: (k, v) => { d[k] = v }, contains: k => k in d, remove: k => { delete d[k] }, getInt: k => Number(d[k] || 0), putInt: (k, v) => { d[k] = v } }
  }
  // a text: every key must exist, with the right number of arguments
  const TR = (key, ...a) => {
    const text = LANG['dune.' + key]
    assert(text !== undefined, 'no text: ' + key)
    if (key.startsWith('tbt.')) assert.equal((text.match(/%s/g) || []).length, a.length, 'arguments of ' + key)
    a.forEach(x => assert(typeof x == 'string' || (x && x.key), 'not a text, in ' + key + ': ' + x))
    const m = { key, a }; m.color = () => m; return m
  }
  const s = { persistentData: store(), scheduleInTicks: (n, f) => f(), tell: m => w.all.push(m.key) }
  const node = name => ({ name, kids: [], then(k) { this.kids.push(k); return this }, requires(f) { this.op = f; return this }, executes(f) { this.run = f; return this } })
  const ctx = vm.createContext({
    console: { error: m => { throw new Error(m) }, log() {}, info() {}, warn: m => { throw new Error(m) } }, Text: { of: x => x }, Item: { of: (id, n) => ({ id, n }) },
    EntityEvents: { beforeHurt: (type, f) => w.hurt.push(f ? [type, f] : ['', type]), death: (type, f) => { w.death = f } },
    ServerEvents: { commandRegistry: f => f({ commands: { literal: node, argument: node }, arguments: { PLAYER: { create: () => 0 } }, register: n => { w.commands[n.name] = n } }) },
    longLoad: (d, k) => d.getString(k), longSave: (d, k, v) => d.putString(k, v), TributeTag: function () { return store() },
    joueurs: () => w.players, difficulty: () => ({ days: 5 }), TR, playNote() {}, musicMoment() {},
    tributeTeam: p => p.team, tributeRead: (_, n, ids) => Math.max(...ids.map(i => (n + i in s.persistentData.d ? s.persistentData.d[n + i] : -1))), tributeWrite: (_, n, ids, v) => ids.forEach(i => { s.persistentData.d[n + i] = v }),
    tributePrice: (_, ids) => 64 + Math.max(0, ctx.tributeRead(s, 'dune_tribute_debt', ids)), TRIBUTE_BOOK: 64, TRIBUTE_ON_TIME: 2,
    councilAll: () => w.colonies, councilKey: c => 'c' + c.id, councilByKey: k => w.colonies.filter(c => 'c' + c.id == k)[0] || null, ladHall: c => c.hall,
    raidMaison: c => c.house, raidGuards: c => c.guards, raidKey: c => 'dune_raid_by_' + c.id, RaidReglages: function (now, kind) { this.kind = kind }, RAID_SARDAUKAR_TYPES: ['minecolonies:shieldmaiden'], RAID_BARBARES_TYPES: ['minecolonies:barbarian'], RAID_SARDAUKAR: 'norsemen', RAID_BARBARES: 'barbarian',
    RaidMuet: { rappeler: ev => { ev.mute = true } }, RaidStatut: { DONE: 'DONE' }, sendSardaukar: () => { w.squads++ }, fairPick: l => l[0], FRONT_DIM: 'dune:arrakis', frontLevel: () => ({ isLoaded: () => w.loaded }),
    cwTown: c => ({ c, stores: [{ getContainers: () => [1] }] }), cwRacks: () => w.racks, cwFeel: () => { w.felt = (w.felt || 0) + 1 },
    cwTake: (racks, id, n) => { let left = n; racks.forEach(r => r.items.forEach(x => { if (x.id == id && left > 0) { const k = Math.min(left, x.n); x.n -= k; left -= k } })); return n - left },
    warGet: () => w.war, warPut() {}, WAR_HOUSES: { atreides: 1, harkonnen: 1 }, warLandsOf: (st, h) => Object.keys(st.lands).filter(l => st.lands[l] == h), frontLive: st => !!st.front, warPick: l => l[0], warTake: (st, l, h) => { st.lands[l] = h },
    ladAll: () => w.lad, ladSave() {}, ladDay: () => w.day, ladUnwear() {}, ladOpen: (_, h) => ({ H: w.lad[h] }), REP: { atreides: 1, harkonnen: 1, corrino: 1, fremen: 1, smugglers: 1 },
    getFaction: p => p.house, getRep: (p, h) => (w.trust || []).indexOf(h) >= 0 ? 30 : 0, addRep: (p, n, why, h) => { assert(LANG['dune.why.' + why], 'no text: why ' + why); w.rep[h] = (w.rep[h] || 0) + n },
    playerNamed: (_, n) => w.players.filter(p => p.username == n)[0] || null, basharNear: () => w.near, basharSays: (p, t) => w.said.push(t.key),
    dvCount: p => p.spice, dvTake: (p, id, n) => { assert(n <= p.spice, 'takes more than is carried'); p.spice -= n }, dvButton: (key, c, cmd, ...a) => { TR(key, ...a); return cmd }, dvTellraw: (_, p, parts) => { w.buttons = parts.filter(x => x != '  ') }
  })
  ;[LADDER, ENGINE, GAME].forEach(f => vm.runInContext(src2(f), ctx, { filename: f }))
  w.get = n => vm.runInContext(n, ctx)
  w.s = s; w.ctx = ctx
  w.player = (id, house) => {
    const p = { uuid: id, username: 'P' + id, team: [id], house, spice: 0, server: s, x: 0, z: 0, level: { dimension: 'dune:arrakis', getEntities: () => [] }, isAlive: () => true, isCreative: () => false, isSpectator: () => false, tell: m => w.said.push(m.key), give: i => { p.spice += i.n } }
    w.players.push(p)
    s.persistentData.d.dune_oaths = s.persistentData.d.dune_oaths || store()
    s.persistentData.d.dune_oaths.putString(id, house)
    s.persistentData.d['dune_tribute' + id] = 0
    return p
  }
  w.colony = (id, owner, house, people, hall) => {
    const list = [], c = { id, owner, house, people, hall, guards: 4, list, getID: () => id, getName: () => 'Town', getCenter: () => ({ getX: () => 0, getZ: () => 0 }), getDimension: () => ({ location: () => 'dune:arrakis' }),
      getPermissions: () => ({ getOwner: () => c.owner }), getCitizenManager: () => ({ getCurrentCitizenCount: () => people }),
      getEventManager: () => ({ getEvents: () => ({ values: () => list }) }),
      getRaiderManager: () => ({ isRaided: () => !!c.raided, raiderEvent: r => { if (w.raids == 'SUCCESS') { const n = (c.last = (c.last || 6) + 1), ev = { kind: r.kind, men: 5, getEntities: () => Array.from({ length: ev.men }, () => ({ isAlive: () => true })), st: 'PROGRESSING', getID: () => n, getStatus: () => ev.st, setStatus: x => { ev.st = x } }; list.push(ev) } return w.raids } }) }
    w.colonies.push(c)
    return c
  }
  w.on = () => s.persistentData.putBoolean('dune_tbt_on', true)
  w.acc = p => w.ctx.tbtLoad(s, p.team)
  w.minutes = (p, n) => { for (let i = 0; i < n; i++) w.ctx.tbtTurn(s, p.team, w.players.filter(q => p.team.indexOf(q.uuid) >= 0)) }
  w.until = (p, ok, most) => { for (let i = 0; i < (most || 400); i++) { if (ok(w.acc(p))) return i; w.minutes(p, 1) } assert.fail('never happened: ' + ok) }
  return w
}
const start = (edit, house) => {
  const w = boot(edit)
  w.on()
  w.p = w.player('a', house || 'atreides')
  w.c = w.colony(1, 'a', house || 'atreides', 25, 2)
  w.lad[house || 'atreides'] = { head: { id: 'a', name: 'Pa' }, posts: { heir: { id: 'h', name: 'Ph' } } }
  w.racks = [{ items: [{ id: 'iron', n: 64 }, { id: 'bread', n: 10 }, { id: 'one', n: 3 }] }]
  w.racks.forEach(r => { r.getSlots = () => r.items.length; r.getStackInSlot = i => ({ id: r.items[i].id, getCount: () => r.items[i].n, isEmpty: () => r.items[i].n == 0 }) })
  w.beat = () => { w.until(w.p, a => a.raid && !a.raid.soon); w.c.list.length = 0; w.minutes(w.p, 1) }
  return w
}

const tests = {
  price(e) {
    const w = boot(e), P = w.ctx.tbtPrice
    assert.deepEqual([P(64, 0, 0, 0), P(64, 25, 2, 0), P(64, 100, 5, 0), P(64, 900, 5, 0)], [64, 80, 120, 128])
    assert(P(64, 80, 3, 0) > P(64, 40, 3, 0) && P(64, 40, 4, 0) > P(64, 40, 2, 0))
    assert.equal(P(64, 25, 2, 1), 56)
  },
  // four days and nothing happens, a warning on the fifth, then the deadline of a world already begun is the same
  first(e) {
    const w = start(e)
    w.s.persistentData.d.dune_tributea = 3 * 24000
    w.minutes(w.p, 19); assert.equal(w.said.length, 0)
    w.minutes(w.p, 1); assert.deepEqual(w.said, ['tbt.warn'])
    w.minutes(w.p, 20)
    const A = w.acc(w.p)
    assert.deepEqual([A.late, A.debt, A.clock, A.raid], [1, 80, 0, null])
    assert(w.ctx.tbtFrozen(w.p))
    assert.deepEqual([w.ctx.tbtSpice(w.p, 'corrino', 10), w.ctx.tbtSpice(w.p, 'harkonnen', 10), w.ctx.tbtSpice(w.p, 'fremen', 10)], [6, 6, 10])
    w.p.spice = 80
    w.ctx.tbtCard(w.s, w.p); assert(w.buttons.indexOf('/dune_tribute') >= 0)
    w.ctx.tbtPayAt(w.s, w.p, false)
    assert.deepEqual([w.p.spice, w.acc(w.p).debt, w.acc(w.p).late, w.ctx.tbtFrozen(w.p)], [0, 0, 0, false])
  },
  away(e) {
    const w = start(e)
    w.players[0].isCreative = () => true
    w.minutes(w.p, 300)
    assert.equal(w.acc(w.p).late, 0, 'judged while nobody can answer')
  },
  raid_won(e) {
    const w = start(e)
    w.until(w.p, a => a.late == 2)
    assert(w.acc(w.p).raid.soon && w.said.indexOf('tbt.soon') >= 0)
    assert(w.until(w.p, a => !a.raid.soon) >= 20, 'less than a day of notice')
    assert.equal(w.c.list[0].kind, 'norsemen'); assert(w.ctx.tbtPunished(w.s, w.c))
    w.p.spice = 999; w.ctx.tbtPayAt(w.s, w.p, false); assert.equal(w.p.spice, 999, 'paid in the middle of the fight')
    w.c.list.length = 0; w.minutes(w.p, 1)
    const A = w.acc(w.p)
    assert.deepEqual([A.won, A.debt > 0, A.late, !!A.raid, w.ctx.tbtPunished(w.s, w.c)], [1, true, 2, true, false])
  },
  raid_lost(e) {
    const w = start(e)
    w.until(w.p, a => a.raid && !a.raid.soon)
    const ev = w.c.list[0]
    w.loaded = false
    w.minutes(w.p, 17)
    assert.deepEqual([ev.st, ev.mute, w.rep.corrino, w.colonies.length], ['DONE', true, -10, 1])
    assert.equal(w.racks[0].items[0].n, 64, 'taken from ground that is not loaded')
    w.loaded = true; w.minutes(w.p, 3)
    assert.deepEqual(w.racks[0].items.map(x => x.n), [48, 8, 3])
  },
  // the raiders who leave by themselves after three nights are no victory
  nights(e) {
    const w = start(e)
    w.until(w.p, a => a.raid && !a.raid.soon)
    w.day += 3; w.c.list.length = 0; w.minutes(w.p, 1)
    assert.equal(w.acc(w.p).won, 0)
  },
  title(e) {
    const w = start(e)
    w.until(w.p, a => a.raid && !a.raid.soon); w.minutes(w.p, 17)
    w.lad.atreides.fight = { from: { id: 'r', name: 'Pr' }, to: { id: 'a', name: 'Pa' }, day: 1 }; w.voids = 0
    // the real one closes a title battle whose challenge is gone from the save
    w.ctx.gbMinute = () => { if (!w.lad.atreides.fight && w.lad.atreides.lapse) w.voids++ }
    w.until(w.p, a => a.late == 3)
    const H = w.lad.atreides
    assert(!H.head && H.lapse.id == 'a' && w.all.indexOf('tbt.news_fall') >= 0)
    assert(!H.fight && w.voids == 1, 'the battle for the title goes on')
    assert(w.get('ladLapse')(H, 'h') && !w.get('ladLapse')(H, 'x'))
    assert(w.ctx.tbtBarred(w.p)); assert.equal(w.colonies.length, 1)
    const kept = w.s.persistentData.getString('dune_tbt')
    w.ctx.tbtMission(w.s, ['Pa']); assert(w.ctx.tbtBarred(w.p), 'forgiven without paying')
    w.s.persistentData.putString('dune_tbt', kept)
    w.p.spice = 999; w.ctx.tbtPayAt(w.s, w.p, false); assert(w.ctx.tbtBarred(w.p), 'forgiven without a mission')
    w.ctx.tbtMission(w.s, ['Pa'])
    assert(!w.ctx.tbtBarred(w.p))
    assert(w.get('ladTake')(H, { id: 'h', name: 'Ph' }, 1) && !H.lapse)
  },
  no_town(e) {
    const w = start(e)
    w.colonies.length = 0
    w.until(w.p, a => a.late == 2); assert.equal(w.acc(w.p).debt, 128)
    w.minutes(w.p, 21)
    assert.deepEqual([w.squads, w.acc(w.p).raid, w.acc(w.p).won], [1, null, 0])
  },
  rebel(e) {
    const w = start(e)
    for (let i = 0; i < 3; i++) w.beat()
    let A = w.acc(w.p)
    assert(A.rebel && !A.raid && w.lad.atreides.head && w.ctx.tbtRebel(w.p) && !w.ctx.tbtFrozen(w.p))
    assert.deepEqual([w.rep.corrino, w.rep.fremen], [-20, 5])
    assert(w.ctx.tbtShunned(w.p, 'corrino') && !w.ctx.tbtShunned(w.p, 'harkonnen')); assert.equal(w.ctx.tbtSpice(w.p, 'smugglers', 10), 12)
    assert(w.until(w.p, a => a.raid && !a.raid.soon) >= 58, 'raids too close')
    assert.equal(w.c.list[0].kind, 'norsemen')
    const debt = w.acc(w.p).debt
    w.minutes(w.p, 17); assert.equal(w.acc(w.p).debt, debt, 'a rebel still owes more')
    // the second one is a House paid by the Emperor: lost, it takes one land, never the last
    w.war.lands = { arrakeen: 'atreides', carthag: 'atreides', imperial_basin: 'harkonnen' }
    w.until(w.p, a => a.raid && !a.raid.soon)
    assert.equal(w.c.list[w.c.list.length - 1].kind, 'barbarian'); assert(['harkonnen', 'smugglers'].indexOf(w.acc(w.p).raid.by) >= 0)
    w.minutes(w.p, 17); assert.equal(Object.values(w.war.lands).filter(h => h == 'atreides').length, 1)
    w.war.lands = { carthag: 'atreides' }
    w.until(w.p, a => a.raid && !a.raid.soon); w.minutes(w.p, 17); w.until(w.p, a => a.raid && !a.raid.soon); w.minutes(w.p, 17)
    assert.equal(w.war.lands.carthag, 'atreides', 'the last land is taken')
  },
  peace(e) {
    const w = start(e)
    for (let i = 0; i < 3; i++) w.beat()
    const debt = w.acc(w.p).debt
    w.p.spice = 999; w.ctx.tbtPeaceAt(w.s, w.p); assert(w.acc(w.p).rebel, 'peace without friends')
    w.trust = ['fremen', 'smugglers', 'atreides']; w.ctx.tbtPeaceAt(w.s, w.p)
    const A = w.acc(w.p)
    assert.deepEqual([A.rebel, A.debt, w.p.spice, w.rep.corrino], [false, 0, 999 - debt, -10])
    assert.equal(w.ctx.tbtCost(w.s, ['a'], A, w.ctx.tbtTown(w.s, ['a'])), 56)
    w.minutes(w.p, 20); assert(w.felt > 0)
  },
  throne(e) {
    const w = start(e)
    for (let i = 0; i < 3; i++) w.beat()
    w.lad.atreides.throne = { id: 'a', name: 'Pa' }; w.ctx.tbtThrone(w.s, w.p)
    const before = w.said.length
    w.minutes(w.p, 300); assert.equal(w.said.length, before, 'the crown is still bothered')
    assert.deepEqual([w.acc(w.p).crown, w.acc(w.p).debt, w.acc(w.p).raid, w.ctx.tbtShunned(w.p, 'corrino')], [true, 0, null, false])
    delete w.lad.atreides.throne; w.minutes(w.p, 1); assert(!w.acc(w.p).crown && !w.acc(w.p).rebel)
  },
  part(e) {
    const w = start(e)
    w.until(w.p, a => a.late == 1); w.minutes(w.p, 20)          // 80 of debt, and 80 of a new tribute
    w.p.spice = 100; w.ctx.tbtPayAt(w.s, w.p, false); assert.equal(w.p.spice, 100, 'a part taken without asking')
    w.ctx.tbtPayAt(w.s, w.p, true)
    assert.deepEqual([w.p.spice, w.acc(w.p).debt, w.acc(w.p).paid], [0, 0, 20])
    w.p.spice = 60; w.ctx.tbtPayAt(w.s, w.p, false); assert.deepEqual([w.p.spice, w.acc(w.p).late], [0, 0])
  },
  paying_calls_off(e) {
    const w = start(e)
    w.until(w.p, a => a.raid && a.raid.soon); w.p.spice = 999; w.ctx.tbtPayAt(w.s, w.p, false)
    assert.equal(w.acc(w.p).raid, null); w.minutes(w.p, 30); assert.equal(w.c.list.length, 0)
  },
  book(e) {
    const w = start(e), T = ['a', 'b']
    const q = w.player('b', 'atreides'); w.p.team = T; q.team = T
    w.minutes(w.p, 40); w.ctx.tbtFromBook(w.s, w.p)
    assert.equal(w.acc(w.p).paid, 64); w.ctx.tbtFromBook(w.s, q); assert.equal(w.acc(w.p).paid, 64, 'counted twice')
    w.minutes(w.p, 20); w.ctx.tbtFromBook(w.s, w.p)
    assert.deepEqual([w.acc(w.p).clock, w.p.spice], [0, 48], 'the change')
  },
  corrino(e) {
    const w = start(e, 'corrino')
    w.until(w.p, a => a.raid && !a.raid.soon); assert(w.ctx.tbtPunished(w.s, w.c))
  },
  // the card says something in every state, and never fails
  cards(e) {
    const w = start(e), seen = {}
    for (let i = 0; i < 700; i++) {
      const A = w.acc(w.p); w.said.length = 0; w.ctx.tbtBashar(w.s, w.p); assert(w.said.length >= 2)
      seen[w.ctx.tbtState(A)] = 1
      if (A.raid && !A.raid.soon && i > 250) w.c.list.length = 0
      w.minutes(w.p, 1)
    }
    assert.deepEqual(['clear', 'late1', 'soon', 'raid', 'rebel'].filter(k => !seen[k]), [])
  },
  // half of the town dead: MineColonies calls its raid off with its men alive, and that is no victory
  overrun(e) {
    const w = start(e), landed = () => w.until(w.p, a => a.raid && !a.raid.soon)
    landed()
    w.death({ server: w.s }); w.minutes(w.p, 1); assert(w.acc(w.p).raid, 'one dead is no defeat')
    w.c.list[0].st = 'DONE'; w.death({ server: w.s }); w.c.list.length = 0
    w.minutes(w.p, 1); let A = w.acc(w.p)
    assert.deepEqual([A.raid, A.won], [null, 0]); assert(w.said.indexOf('tbt.lost') >= 0 || w.said.some(x => (x.key || x) == 'tbt.lost'))
    const v = start(e); v.until(v.p, a => a.raid && !a.raid.soon)
    v.c.list[0].st = 'DONE'; v.c.list[0].men = 0; v.death({ server: v.s }); v.c.list.length = 0   // the last raider fell first
    v.minutes(v.p, 1); assert.equal(v.acc(v.p).won, 1)
  },
  // no citizen dies by the hand of the tribute, and the one who should have died does not fight on
  lives(e) {
    const w = start(e), s = w.s, other = w.colony(2, 'z', 'atreides', 25, 2)
    s.tickCount = 100
    const man = (type, c, tags) => ({ type, server: s, uuid: type, health: 20, tags: { contains: t => (tags || []).indexOf(t) >= 0 }, getColony: () => c, potionEffects: { add() {} } })
    const citizen = man('minecolonies:citizen', w.c)
    const blow = (foe, damage, v) => {
      let stopped = false
      v = v || citizen
      w.hurt.forEach(([type, f]) => { if (!type || type == v.type) f({ entity: v, damage, source: { actual: foe }, cancel: () => { stopped = true } }) })
      return stopped
    }
    const sent = man('minecolonies:campnorsemenchief', null, ['dune_decree']), ours = man('minecolonies:shieldmaiden', w.c), paid = man('minecolonies:barbarian', w.c)
    assert.deepEqual([blow(ours, 30), blow(sent, 5), blow(citizen, 5, sent)], [false, false, false])      // no raid of the lot; a wound; a guard who stands
    w.until(w.p, a => a.raid && !a.raid.soon)
    assert.deepEqual([blow(ours, 20), blow(paid, 30), blow(sent, 30)], [true, true, true])
    assert.deepEqual([blow(man('minecolonies:shieldmaiden', other), 30), blow(man('minecraft:zombie', w.c), 30), blow(null, 30)], [false, false, false])
    assert.deepEqual([blow(citizen, 5, ours), blow(citizen, 5, man('minecraft:zombie'))], [true, false])
    s.tickCount += 1200
    assert.equal(blow(citizen, 5, ours), false)
    s.persistentData.putBoolean('dune_tbt_on', false)
    assert.equal(blow(sent, 30), false)
  },
  // closed, the lot changes nothing
  closed(e) {
    const w = start(e); w.s.persistentData.putBoolean('dune_tbt_on', false)
    w.s.persistentData.putString('dune_tbt', JSON.stringify({ a: { late: 2, rebel: true } }))
    assert.deepEqual([w.ctx.tbtFrozen(w.p), w.ctx.tbtRebel(w.p), w.ctx.tbtBarred(w.p), w.ctx.tbtShunned(w.p, 'corrino'), w.ctx.tbtSpice(w.p, 'corrino', 10), w.ctx.tbtPressing(w.s, w.p)], [false, false, false, false, 10, false])
  }
}

const swap = (a, b) => s => { assert(s.split(a).length == 2, 'defect not placed: ' + a); return s.replace(a, b) }
const DEFECTS = {
  'the price does not grow': [ENGINE, '1 + people / TBT.people + TBT.hall * (hall - 1)', '1'],
  'no ceiling': [ENGINE, 'Math.min(TBT.most, 1', 'Math.min(99, 1'],
  'judged while away': [ENGINE, 'if (A.raid || !f.here) return out', 'if (A.raid) return out'],
  'the raid lands at once': [ENGINE, 'left: TBT.notice', 'left: 0'],
  'a raid beaten clears the debt': [ENGINE, '    A.won++\n', '    A.won++\n    A.debt = 0\n'],
  'nights count as a victory': [ENGINE, "? 'gone' : 'beaten')", "? 'beaten' : 'beaten')"],
  'one raid beaten is enough': [ENGINE, 'A.won >= TBT.wins', 'A.won >= 1'],
  'paid during the fight': [ENGINE, "if (A.raid && !A.raid.soon) return { took: 0, why: 'raid' }", ''],
  'the book counts twice': [ENGINE, 'if (A.book >= 0 && A.age', 'if (false && A.age'],
  'forgiven without a mission': [ENGINE, "!A.mission ? 'mission' : ''", "''"],
  'forgiven without paying': [ENGINE, "A.debt > 0 || A.late > 0 ? 'pay' : ", ''],
  'peace without friends': [ENGINE, "friends < TBT.friends ? 'friends' : ", ''],
  'the Emperor pays our own House': [ENGINE, 'not.indexOf(h) < 0', "h == 'atreides'"],
  'takes everything': [ENGINE, 'Math.floor(n * TBT.loot)', 'n'],
  'plunders unloaded ground': [GAME, '!level.isLoaded(at)', 'false'],
  'the last land is taken': [GAME, 'warLandsOf(st, house).length < 2 || ', ''],
  'the raiders stay': [GAME, '  ev.setStatus(RaidStatut.DONE)', '  //'],
  'the title is kept': [GAME, '    delete H.head\n', ''],
  'the mark of the town stays': [GAME, '  tbtMark(s, R.town, false)\n', ''],
  'no mark: the raid is called off': [GAME, '  tbtMark(s, T.key, true)\n', ''],
  'a town overrun is a victory': [GAME, '  if (R.fell) return \'lost\'\n', ''],
  'every end is a defeat': [GAME, '    if (left == 0) return\n', ''],
  'a citizen dies in the raid': [GAME, 'e.damage < v.health || ', 'true || '],
  'every death is stopped': [GAME, ' || !tbtMan(s, foe)) return', ') return'],
  'a guard who should be dead fights on': [GAME, '  tbtDown[String(v.uuid)] = s.tickCount + TBT_DOWN\n', ''],
  'down for ever': [GAME, 'who.server.tickCount >= until', 'false'],
  'acts while closed': [GAME, 's.persistentData.getBoolean(TBT_ON) == true', 'true'],
  'the battle outlives the title': [GAME, ' gbMinute(s)', ' void 0'],
  'the heir is not freed': [LADDER, '  delete H.lapse\n', ''],
  'the crown still owes': [ENGINE, '  if (A.crown) return out\n', '']
}
const only = process.argv[2]
Object.keys(tests).forEach(k => { if (!only || only == k) { try { tests[k]() } catch (err) { console.log('FAIL ' + k + ': ' + (only ? err.stack : err.message)); process.exitCode = 1 } } })
let seen = 0
if (!only && !process.exitCode) Object.keys(DEFECTS).forEach(d => {
  const [file, a, b] = DEFECTS[d], e = { file, to: s => swap(a, b)(s.replace(/\r/g, '')) }
  swap(a, b)(read(file).replace(/\r/g, ''))
  if (Object.keys(tests).some(k => { try { tests[k](e); return false } catch (err) { return true } })) seen++
  else { console.log('NOT SEEN: ' + d); process.exitCode = 1 }
})
// the hooks: without them the lot is never called
;[['dune_imperium.js', 'tbtTurn(s, ids, online)'], ['dune_imperium.js', 'tbtFromBook(s, p)'], ['dune_imperium.js', 'tbtPayAt(s, p, false)'], ['dune_imperium.js', 'tbtBashar(e.server, p)'], ['dune_raids.js', 'tbtPunished(server, colonie)'],
  ['dune_ladder.js', 'tbtFrozen(p)'], ['dune_ladder.js', 'tbtRebel(p)'], ['dune_ladder.js', 'tbtThrone(s, p)'], ['dune_ladder.js', 'tbtBarred(p)'], ['dune_factions.js', 'tbtSpice(p, f, price.sell)'], ['dune_factions.js', 'tbtShunned(p, f)'],
  ['dune_ops.js', 'tbtMission(s, opsTeam(run))'], ['dune_counsel.js', 'tbtPressing(s, p)']].forEach(([f, x]) => { if (read(f).indexOf(x) < 0) { console.log('FAIL hook lost: ' + f + ' ' + x); process.exitCode = 1 } })
if (!process.exitCode && !only) console.log('tribute: ' + Object.keys(tests).length + ' tests, ' + seen + ' defects seen')
