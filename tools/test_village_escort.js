// The caravan of a village (dune_villages_escort.js) on a small false world, with the real roads, the real summons and the real
// limits of the raids: node tools/test_village_escort.js. Ends with injected defects.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
const read = f => fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r/g, '')
const EN = JSON.parse(fs.readFileSync(path.join(__dirname, '../server/kubejs/assets/dune/lang/en_us.json'), 'utf8'))
const FILE = 'dune_villages_escort.js', DIM = 'dune:arrakis'
const fn = (f, n) => { const m = new RegExp('^function ' + n + '\\([\\s\\S]*?^}', 'm').exec(read(f)); assert(m, n + ' is no longer in ' + f); return m[0] }
const one = (f, n) => { const m = new RegExp('^const ' + n + ' = .*$', 'm').exec(read(f)); assert(m, n + ' is no longer in ' + f); return m[0] }

function world(change, opt) {
  opt = opt || {}
  const w = { ents: [], players: [], ran: [], notes: [], day: 1, hard: 2, tick: 0, saves: 0, loaded: () => true, given: [], next: 1 }
  const on = { tick: [], spawned: {}, back: [], click: [] }
  // two villages and a crooked road between them
  w.path = opt.path || [[0, 0], [160, 0], [320, 96], [480, 96], [700, 96]]
  w.road = { p: w.path.map(c => c.join(',')).join(';'), d: '0'.repeat(w.path.length) }
  w.villages = [{ k: 'a', dim: DIM, x: 10, y: 64, z: 5, folk: { ben: { p: 30 }, new: { p: 2 } } }, { k: 'b', dim: DIM, x: w.path[w.path.length - 1][0], y: 64, z: 90, folk: {} }]
  const entity = o => Object.assign({ hp: 20, tags: new Set(), isAlive() { return this.hp > 0 && !this.gone }, getTags() { return { contains: t => this.tags.has(t) } }, discard() { this.gone = true; w.ents = w.ents.filter(e => e != this) },
    setPositionAndRotation(x, y, z, r) { assert([x, y, z, r].every(isFinite)); this.x = x; this.y = y; this.z = z; this.yaw = r }, potionEffects: { add: (...a) => { o.effect = a } } }, o)
  const player = (name, x, z) => { const p = entity({ uuid: name, username: name, x, y: 64, z, level: { dimension: DIM }, said: [], bar: null, tell(m) { assert(m.key in EN || m.raw, 'no text: ' + m.key); this.said.push(m) }, setStatusMessage(m) { assert(m.key in EN, 'no text: ' + m.key); this.bar = m }, isSpectator: () => false, addTag(t) { this.tags.add(t) }, removeTag(t) { this.tags.delete(t) } }); w.players.push(p); return p }
  const s = { players: w.players, get tickCount() { return w.tick }, getTickCount: () => w.tick, getWorldData: () => ({ getDifficulty: () => ({ getId: () => w.hard }) }), overworld: () => ({ time: w.tick }),
    getLevel: () => ({ getEntities: () => w.ents.slice() }),
    runCommandSilent: cmd => {
      w.ran.push(cmd)
      let m = /^execute in (\S+) run summon (\S+) (\S+) (\S+) (\S+) \{Tags:\[([^\]]*)\](.*)\}$/.exec(cmd)
      if (m) {
        const hex = ('00000000' + (w.next++).toString(16)).slice(-8), en = entity({ uuid: `${hex}-0000-0000-0000-000000000000`, type: m[2], x: +m[3], y: +m[4], z: +m[5], rest: m[7] })
        assert([en.x, en.y, en.z].every(isFinite), cmd)
        m[6].replace(/"/g, '').split(',').forEach(t => en.tags.add(t))
        let shut = false
        ;(on.spawned[en.type] || assert.fail('nobody looks at ' + en.type)).forEach(f => f({ entity: en, cancel() { shut = true } }))
        if (!shut) w.ents.push(en)
        return
      }
      m = /^execute in \S+ run tp (\S+) (\S+) (\S+) (\S+)$/.exec(cmd)
      assert(m, 'an unknown command: ' + cmd)
      const p = w.players.find(p => p.username == m[1]); p.x = +m[2]; p.z = +m[4]
    } }
  const text = (key, ...args) => ({ key: 'dune.' + key, args, color(c) { this.tint = c; return this } })
  const ctx = { console: { error: e => { w.error = e } }, Math, JSON, Date, TR: text, VIL: { tiers: [0, 15, 40, 80] }, EntityEvents: { spawned: (t, f) => { (on.spawned[t] = on.spawned[t] || []).push(f) } },
    ItemEvents: { entityInteracted: f => on.click.push(f) }, ServerEvents: { tick: f => on.tick.push(f) }, joueurs: s => s.players, VCO_PEOPLES: { fremen: { dim: DIM } }, vcoLoad: () => ({}), vcoKind: () => null, vroLoad: () => ({ 'fremen:1': w.road }),
    vilNear: (st, dim, x, z, r) => w.villages.find(v => Math.hypot(v.x - x, v.z - z) <= r) || null, vilSietch: v => 'Sietch ' + v.k, vilHash: t => t.length, vilDay: () => w.day, vilEra: () => 1, vilOn: () => true, vilAwake: () => true,
    vilGuest: p => !p.foe, vilFighting: () => false, vilOwn: (v, id) => (v.folk[id] || { p: 0 }).p, vilMan: (v, id) => v.folk[id] || (v.folk[id] = { p: 0 }), vilRaise: (m, n) => { m.p += n }, vilHouse: () => opt.house || 'fremen', vilLoad: () => ({ list: w.villages }),
    vilHere: p => { const v = w.villages.find(v => Math.hypot(v.x - p.x, v.z - p.z) < 30); return v ? { st: {}, v } : null }, vilNo: (p, k) => { p.tell(text('vil.' + k)); return false }, vilWord: (v, k) => k, getFaction: () => 'fremen', VIL_HOUSES: {},
    vrdEdit: (s, k, f) => { const v = w.villages.find(v => v.k == k); f(v); w.saves++; return v }, vrdBusy: () => !!w.busy || !!ctx.t.vesMem.run, landsBusy: () => false, cmpSiegeLive: () => false,
    opsLoaded: (s, at) => w.loaded(at.x, at.z), opsHigh: () => 64, opsBlockId: () => 'minecraft:sand', opsWhere: () => text('op.where'), vrdFirm: () => 64, vrdGround: (s, at) => w.cliff === true || w.cliff-- > 0 ? null : ({ dim: DIM, x: at.x + 28, y: 64, z: at.z }),
    dvTellraw: (s, p, l) => { p.button = l[1] }, dvButton: (k, c, cmd) => { assert(('dune.' + k) in EN); return cmd }, dvGive: (s, p, what, n) => w.given.push([p.username, what, n]), DV_MONEY: { solari: 'dune:solari' }, musicMoment: () => {}, playNote: (s, t) => { assert(t.length <= 40); w.notes.push(t) }, soundAt: () => {} }
  vm.createContext(ctx)
  const raids = read('dune_villages_raids.js'), top = raids.slice(0, raids.indexOf('const vrdMem')) + ['VRD_TYPES'].map(n => one('dune_villages_raids.js', n)).join('\n')
  let src = read(FILE)
  if (change) { assert(src.includes(change[0]), 'the injected defect no longer finds its line: ' + change[0]); src = src.replace(change[0], change[1]) }
  vm.runInContext([top, 'const vrdMem = { run: null, summoning: false }', one('dune_ops.js', 'opsCmd'), one('dune_ops.js', 'opsFar'), one('dune_camps.js', 'directionKey'), fn('dune_ops.js', 'opsSoldiers'), one('dune_ops.js', 'OPS_SHARE'),
    'const opsRoom = (s, d, n) => n', fn('dune_field.js', 'fieldUuid'), fn('dune_villages_roads.js', 'vroBend'), one('dune_villages_roads.js', 'vroOpen'), fn('dune_villages_roads.js', 'vroList'),
    one('dune_villages_raids.js', 'vilRaided'), one('dune_villages_raids.js', 'vrdTime'), one('dune_villages_raids.js', 'vrdFoes'), one('dune_villages_raids.js', 'vrdName'), ...['vrdFoe', 'vrdSummon', 'vrdFree'].map(n => fn('dune_villages_raids.js', n)),
    'VRD_TYPES.forEach(t => EntityEvents.spawned("dune_creatures:" + t, e => { if (!vrdMem.summoning && e.entity.getTags().contains("vrd")) e.cancel() }))', src,
    'globalThis.t = { VES, vesMem, vesAt, vesMove, vesWalk, vesFar, vesBehind, vesRoad, vesCard, vesAsk, vesPay, vesMen }'].join('\n'), ctx)
  const t = ctx.t
  w.s = s; w.t = t; w.on = on
  const foes = () => w.ents.filter(e => e.tags.has('vrd_foe')), mates = () => w.ents.filter(e => e.tags.has('vrd_mate')), beasts = () => w.ents.filter(e => e.tags.has('ves'))
  const kill = list => list.forEach(e => { e.hp = 0; w.ents = w.ents.filter(q => q != e); if (t.vesMem.run && e.tags.has('vrd_foe')) t.vesMem.run.dead++ })
  // n seconds; each: what happens once a second
  const go = (n, each) => { for (let i = 0; i < n * 20 && (t.vesMem.run || i < 20); i++) { w.tick++; if (each && w.tick % 20 == 0) each(); on.tick.forEach(f => f({ server: s })); assert(!w.error, w.error) } }
  return Object.assign(w, { player, foes, mates, beasts, kill, go, run: () => t.vesMem.run })
}
const keys = p => p.said.map(m => m.key.replace('dune.vil.', ''))
const follow = (w, p) => () => { const r = w.run(); if (r) { p.x = r.x + 3; p.z = r.z } }
const begun = (change, opt) => { const w = world(change, opt), p = w.player('ben', 12, 5); w.t.vesAsk(w.s, p); assert(w.run(), 'no caravan: ' + keys(p)); return [w, p] }

const TESTS = {
  'the card offers it to who is known, not to a stranger'(c) {
    const w = world(c), ben = w.player('ben', 12, 5), other = w.player('new', 12, 5)
    w.t.vesCard(w.s, ben, w.villages[0], {}); w.t.vesCard(w.s, other, w.villages[0], {})
    assert.strictEqual(ben.button, '/dune_village escort'); assert.strictEqual(ben.said[0].args[0], 'Sietch b'); assert.strictEqual(other.button, undefined)
    w.t.vesAsk(w.s, other); assert(!w.run()); assert.deepStrictEqual(keys(other), ['escort.trust'])
  },
  'not in peaceful, nor while the soldiers are needed elsewhere, nor twice a day'(c) {
    const w = world(c), p = w.player('ben', 12, 5)
    w.hard = 0; w.t.vesAsk(w.s, p); assert(!w.run()); w.hard = 2
    w.busy = true; w.t.vesAsk(w.s, p); assert(!w.run()); w.busy = false
    w.t.vesAsk(w.s, p); assert(w.run()); w.t.vesMem.run = null
    w.t.vesAsk(w.s, p); assert(!w.run(), 'twice a day'); w.day++; w.t.vesAsk(w.s, p); assert(w.run())
  },
  'a road cut by a cliff is not taken, nor one too short'(c) {
    let w = world(c), p = w.player('ben', 12, 5)
    w.road.d = '11311'; w.t.vesAsk(w.s, p); assert(!w.run())
    w = world(c, { path: [[0, 0], [150, 0], [300, 0]] }); p = w.player('ben', 12, 5); w.t.vesAsk(w.s, p); assert(!w.run())
  },
  'it waits out of the streets until somebody comes'(c) {
    const [w, p] = begun(c), r = w.run(), at = [r.x, r.z]
    assert(Math.hypot(r.x, r.z) >= 100 && Math.hypot(r.x, r.z) < 110)
    w.go(20); assert.deepStrictEqual([r.x, r.z], at); assert.strictEqual(w.beasts().length, 3); assert.strictEqual(p.bar.key, 'dune.vil.escort.find')
    w.go(300); assert(!w.run()); assert.strictEqual(w.ents.length, 0); assert(!keys(p).includes('escort.lost'), 'lost before it left')
  },
  'it walks the road beside the player, at the speed of a walk'(c) {
    const [w, p] = begun(c), r = w.run(); let far = 0, was = null
    w.go(60, () => { follow(w, p)(); if (was) far = Math.max(far, Math.hypot(r.x - was[0], r.z - was[1])); was = [r.x, r.z] })
    assert(far > 2.5 && far < 3, far); assert(r.done > 140 && r.done < 175, r.done)
    const b = w.beasts(); assert.strictEqual(b.length, 3)
    for (let i = 1; i < 3; i++) { const d = Math.hypot(b[i].x - b[i - 1].x, b[i].z - b[i - 1].z); assert(d > 4 && d < 5.1, 'beasts apart: ' + d) }
    assert(b[0].x > b[2].x, 'the first beast leads'); assert(b[0].yaw < -45 && b[0].yaw > -135, 'it looks where it goes: ' + b[0].yaw)
    const g = w.mates(); assert.strictEqual(g.length, 2); g.forEach(e => assert(/DuneOrder:"escort".*DuneLeader:\[I;\d+,0,0,0\]/.test(e.rest), e.rest))
  },
  'a beast never jumps between two ticks'(c) {
    const [w, p] = begun(c), put = follow(w, p); put(); w.go(3, put)
    let last = null
    for (let i = 0; i < 400; i++) { w.tick++; if (w.tick % 20 == 0) put(); w.on.tick.forEach(f => f({ server: w.s })); const b = w.beasts()[0]; if (last) assert(Math.hypot(b.x - last[0], b.z - last[1]) < 0.4, 'a jump'); last = [b.x, b.z] }
  },
  'it stops when everybody stays behind, and is lost after a while'(c) {
    const [w, p] = begun(c), r = w.run(); w.go(30, follow(w, p)); const d = r.done
    p.x = -500; w.go(40); assert(r.done - d < 3); assert(w.run()); w.go(60); assert(!w.run()); assert(keys(p).includes('escort.lost'))
    assert.strictEqual(w.villages[0].folk.ben.p, 30, 'a punishment'); assert.strictEqual(w.ents.length, 0); assert.deepStrictEqual(w.given, [])
  },
  'a band falls on it, and it waits for the end of the fight'(c) {
    const [w, p] = begun(c), put = follow(w, p), r = w.run()
    w.go(200, () => { if (w.shot && !r.fight) assert(!p.tags.has('dune_front_fighter'), 'still marked as a fighter on the quiet road'); if (!r.fight) put() ; else w.stop = w.stop || [r.x, r.z] ; if (r.fight && r.t > 10) w.halt = true; if (w.halt && !w.shot) { w.shot = true; assert.strictEqual(w.foes().length, 4); assert.deepStrictEqual([r.x, r.z], w.stop); assert(p.tags.has('dune_front_fighter')); w.kill(w.foes()) } })
    assert(w.shot, 'no band'); assert(keys(p).includes('escort.band') && keys(p).includes('escort.calm')); assert(!p.tags.has('dune_front_fighter'))
    assert(!w.run(), 'not there yet'); assert(keys(p).includes('escort.won'))
    assert.deepStrictEqual(w.given, [['ben', 'dune:solari', 20]]); assert.strictEqual(w.villages[0].folk.ben.p, 38); assert.strictEqual(w.villages[1].folk.ben.p, 6)
    assert.strictEqual(w.ents.length, 0); assert(w.notes.includes('escort|won|fremen'))
  },
  'two bands on a long road, the same for eight players'(c) {
    const [w, p] = begun(c, { path: [[0, 0], [300, 0], [600, 0], [900, 0]] }), put = follow(w, p), seen = []
    for (let i = 0; i < 7; i++) { const q = w.player('q' + i, 12, 5); w.more = (w.more || []).concat(q) }
    w.go(400, () => { put(); w.more.forEach(q => { q.x = p.x; q.z = p.z }); const f = w.foes(); if (f.length) { seen.push(f.length); w.kill(f) } })
    assert.deepStrictEqual(seen, [4, 5]); assert(!w.run()); assert.strictEqual(w.given.length, 8)
  },
  'enemies beside the beasts empty the load, and an empty load is a loss'(c) {
    const [w, p] = begun(c), put = follow(w, p), r = w.run()
    w.go(150, () => { put(); w.foes().forEach((f, i) => { f.x = r.x + 1; f.z = r.z }); w.worst = r.fight ? r.load : w.worst })
    assert(!w.run()); assert(keys(p).includes('escort.lost')); assert.deepStrictEqual(w.given, [])
  },
  'a load half taken pays half'(c) {
    const [w, p] = begun(c), put = follow(w, p), r = w.run()
    w.go(300, () => { put(); w.foes().forEach(f => { f.x = r.x + 1; f.z = r.z }); if (r.fight && r.load <= 50) w.kill(w.foes()) })
    assert(!w.run()); assert(w.given.length && w.given[0][2] >= 9 && w.given[0][2] <= 10, JSON.stringify(w.given))
  },
  'the last enemies run at the end of the time'(c) {
    const [w, p] = begun(c), r = w.run()
    w.go(400, follow(w, p)); assert(!w.run()); assert.deepStrictEqual(w.given, [['ben', 'dune:solari', 20]])
  },
  'who falls is carried back once'(c) {
    const [w, p] = begun(c), put = follow(w, p), r = w.run()
    w.go(150, () => { if (!r.fight) put() ; if (r.fight && !w.fell) { w.fell = 1; p.x = -900; r.fell.ben = 0 } else if (w.fell == 1 && p.x > -900) { w.fell = 2; assert(Math.abs(p.x - r.x) < 2); p.x = -900 } else if (w.fell == 2) assert(p.x == -900, 'carried twice') })
    assert.strictEqual(w.fell, 2)
  },
  'nobody opens the load, and a beast of an old walk does not come back'(c) {
    const [w, p] = begun(c); w.go(3); let shut = 0; const b = w.beasts()[0]
    w.on.click.forEach(f => f({ target: b, player: p, cancel() { shut++ } })); assert.strictEqual(shut, 1)
    w.on.spawned['dune_creatures:kulon'].forEach(f => f({ entity: b, cancel() { shut++ } })); assert.strictEqual(shut, 2)
  },
  'the beasts which left with their chunk are replaced, with the guards still alive'(c) {
    const [w, p] = begun(c), put = follow(w, p); w.go(20, put); w.beasts().forEach(b => b.discard()); w.run().mates = 1
    w.go(3, put); assert.strictEqual(w.beasts().length, 3); assert.strictEqual(w.mates().length, 1)
  },
  'a guard held by the ground comes back behind the last beast, not one who is near'(c) {
    const [w, p] = begun(c), put = follow(w, p); w.go(5, put); const [far, near] = w.mates(), r = w.run()
    far.x = r.x - 60; near.x = r.x - 15; near.z = r.z; const was = near.x; w.go(1, put)
    assert(Math.hypot(far.x - r.x, far.z - r.z) < 20, 'left behind: ' + (r.x - far.x)); assert(far.x < w.beasts()[2].x, 'in front of the beasts'); assert.strictEqual(near.x, was)
    w.loaded = () => false; far.x = r.x - 60; const held = far.x; w.go(2, put); assert.strictEqual(far.x, held, 'put where nothing is loaded')
  },
  'the way back is the same road'(c) {
    const w = world(c); w.villages[1].folk.ben = { p: 30 }; const p = w.player('ben', 702, 90); w.t.vesAsk(w.s, p); const r = w.run()
    assert(r && r.back); assert(Math.abs(r.x - 600) < 8 && r.z == 96); w.go(20, follow(w, p)); assert(r.x < 570)
    w.go(400, follow(w, p)); assert(!w.run()); assert.strictEqual(w.given.length, 1)
  },
  'a corner which moves ahead does not throw the caravan'(c) {
    const [w, p] = begun(c), put = follow(w, p), r = w.run(); w.go(10, put); let was = [r.x, r.z]
    w.road.p = w.road.p.replace('480,96', '480,126'); w.go(150, () => { put(); w.kill(w.foes()); assert(Math.hypot(r.x - was[0], r.z - was[1]) < 3.2, 'thrown'); was = [r.x, r.z] })
  },
  'a stop of the players ends it, and a road which is gone'(c) {
    let [w, p] = begun(c); w.go(3); w.players.length = 0; w.go(2); assert(!w.run()); assert.strictEqual(w.ents.length, 0)
    ;[w, p] = begun(c); w.go(3, follow(w, p)); w.road.p = ''; w.go(3, follow(w, p)); assert(!w.run()); assert.strictEqual(w.ents.length, 0)
  },
  'on a cliff the band is given up, not the walk'(c) { const [w, p] = begun(c); w.cliff = true; w.go(300, follow(w, p)); assert(!w.run()); assert.strictEqual(w.given.length, 1) },
  'a band which found no ground for too long does not come later'(c) { const [w, p] = begun(c); w.cliff = 20; w.go(300, follow(w, p)); assert(!w.run()); assert(!keys(p).includes('escort.band')) }
}
const fails = c => Object.keys(TESTS).filter(n => { try { TESTS[n](c); return false } catch (err) { if (!c) console.log('FAIL ' + n + '\n  ' + err.stack.split('\n').slice(0, 4).join('\n  ')); return true } })
const bad = fails(null)
if (bad.length) { console.log(bad.length + ' problem(s)'); process.exit(1) }
// each of these defects must be seen by a test
const DEFECTS = [["  vesGather(s, run)\n", ""], [" && Math.hypot(en.x - run.x, en.z - run.z) > VES.lost", ""], ["VES.beasts * VES.gap), x", "0), x"], ["v.es === vilDay(s) || ", ""], ["(r.laid && !r.whole)", "false"], ["if (!lead.length) return\n", ""], ["run.going ? VES.alone : VES.wait", "1e9"], ["Math.min(VES.steal, close)", "0"], ["if (!run.load) return vesEnd(s, run, 'lost')", ""],
  ["VES.pay * load / 100", "VES.pay"], ["  if (run.t >= VES.fight) return vesCalm(s, run, men)", "  "], ["run.back ? path.reverse() : path", "path"], ["run.fell[id] >= VRD.up || ", ""], ["  e.cancel()\n})", "})"], ["if (!vesMem.summoning && ", "if (false && "],
  ["if (run.fight) return vesFight(s, run, men)", "if (run.fight) vesFight(s, run, men)"], ["back + n * VES.gap", "back"], ["run.walked * (1 - ", "0 * (1 - "], ["  vrdFree(s, run)\n  run.tagged = []", ""], ["if (++run.miss >= VES.tries)", "if (false)"], ["Number(s.getWorldData().getDifficulty().getId()) == 0", "false"]]
const missed = DEFECTS.filter(d => !fails(d).length)
missed.forEach(d => console.log('a defect nobody sees: ' + d[0]))
console.log(Object.keys(TESTS).length + ' tests, ' + DEFECTS.length + ' defects, ' + missed.length + ' missed')
process.exit(missed.length ? 1 : 0)
