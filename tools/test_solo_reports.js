// Three reports from a single player world.
// 1. Which way somebody faces (dune_facing.js): `yaw` on a dedicated server, only `getYRot` in single player.
// 2. A plan given without asking for one in particular (planPick with null).
// 3. The end of a raid, of a dig: closed and written down before anything is handed over. An error on the way can neither
//    pay twice nor lose a share.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const dir = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
let changed = {}
const read = f => { const src = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r/g, ''); return changed[f] ? changed[f](src) : src }
const fn = (f, name) => { const m = new RegExp('^function ' + name + '\\([^]*?\\n}', 'm').exec(read(f)); assert(m, `${name} is no longer in ${f}`); return m[0] + '\n' }

// ---------- 1. facing ----------
const dedicated = yaw => ({ yaw: yaw, setYaw(v) { this.yaw = v }, setYHeadRot(v) { this.head = v }, setBodyYaw(v) { this.body = v }, sees() { return this.yaw } })
const solo = yaw => { let at = yaw; return { getYRot: () => at, setYRot(v) { at = v }, setYHeadRot(v) { this.head = v }, setBodyYaw(v) { this.body = v }, sees: () => at } }
function testFacing() {
  const g = vm.createContext({ Number })
  vm.runInContext(read('dune_facing.js') + fn('dune_raid.js', 'drdFace'), g)
  ;[['dedicated', dedicated], ['single player', solo]].forEach(([where, make]) => {
    ;[90, 0, -179.5].forEach(v => assert.strictEqual(g.yawOf(make(v)), v, `${where}: reads ${v}`))
    const en = make(10)
    g.yawTo(en, -45)
    assert.strictEqual(en.sees(), -45, where + ': turns')
    g.drdFace(en, 120)
    assert.deepStrictEqual([en.sees(), en.head, en.body], [120, 120, 120], where + ': a guard turns whole')
  })
}

// ---------- 2. a plan for nobody in particular ----------
function testPlan() {
  const g = vm.createContext({ Math, Object, JSON })
  vm.runInContext(read('dune_plans_engine.js') + '\n;this.E = { PLANS, PLAN_NEED, plansNew, planMissing, planPick, planAdd }', g)
  const E = g.E, st = E.plansNew(), team = ['a'], all = Object.keys(E.PLANS)
  assert(all.indexOf(E.planPick(st, team, null, 0.5)) >= 0, 'nothing asked: any missing plan')
  assert.strictEqual(E.planPick(st, team, [all[3]], 0.5), all[3], 'the one asked for')
  E.planAdd(st, team, all[5], 1)
  assert.strictEqual(E.planPick(st, team, null, 0.9), all[5], 'nothing asked: the one nearest to its end')
  all.forEach(k => E.planAdd(st, team, k, E.PLAN_NEED))
  assert(!E.planPick(st, team, null, 0.5), 'nothing left')
}

// ---------- 3. a world that keeps what is written, and can be opened again ----------
function world(files, api, broken) {
  const W = { store: {}, got: {}, players: [], calls: [], broken: broken }
  const text = k => ({ k: k, color() { return this } })
  W.s = { players: W.players, tell() {}, runCommandSilent() {}, scheduleInTicks() {}, getTickCount: () => 0, getLevel: () => ({ getEntities: () => [] }),
    persistentData: { getString: k => W.store[k] || '', putString: (k, v) => { W.store[k] = v }, getInt: () => 0 } }
  const breaks = name => { W.calls.push(name); if (W.broken == name) throw new Error('broken ' + name) }
  const gain = (p, n) => { W.got[p.username] = (W.got[p.username] || 0) + n }
  const events = new Proxy({}, { get: () => () => {} })
  W.open = () => {
    const g = vm.createContext({ Math, Object, JSON, Date, Array, console: { info() {}, error() {} }, Java: { loadClass: () => ({}) },
      ServerEvents: events, BlockEvents: events, EntityEvents: events, PlayerEvents: events, ItemEvents: events, FrontPos: function () {}, CampHeightmap: {},
      TR: text, TO: text, TJ: k => k, joueurs: () => W.players, playerNamed: (s, n) => W.players.find(p => p.username == n) || null,
      frontGive: (s, p, n) => { breaks('pay'); gain(p, n) }, routesPay: (p, n) => { breaks('pay'); gain(p, n) },
      addRep: () => breaks('rep'), addReps: () => breaks('rep'), planGift: () => breaks('plan'), eraDeed: () => breaks('deed'),
      difficultyName: () => 'standard', frontPlayerCount: () => 2, soundAt() {} })
    vm.runInContext(files.map(read).join('\n') + '\n;this.f = { ' + api + ' }', g)
    W.f = g.f
  }
  W.join = name => { const p = { username: name, uuid: name, level: { dimension: 'dune:arrakis' }, tell() {} }; W.players.push(p); return p }
  W.open()
  return W
}
const attempt = f => { try { f() } catch (err) { if (!/^broken /.test(err.message)) throw err } }
const RAID = ['dune_ops_engine.js', 'dune_raid_engine.js', 'dune_raid_more.js', 'dune_raid.js', 'dune_raid_aims.js']
function testRaid() {
  // nothing breaks; the plan does; the deed does; the pay does
  ;[null, 'plan', 'deed', 'pay'].forEach(broken => {
    const W = world(RAID, 'drdLoad, drdSave, drdEnd, drdCollect, drdStart, drdCommander, drdPay', broken)
    const ana = W.join('ana'), data = W.f.drdLoad(W.s), why = 'raid, broken: ' + broken
    data.com = W.f.drdCommander(5)
    data.site = { x: 0, y: 70, z: 0, n: 1 }
    data.run = W.f.drdStart('orders', 1, 2, 'standard', 4, null)
    data.run.state = 'won'
    data.run.part = { ana: 1, bo: 1 }
    const due = W.f.drdPay(data.run, data.com.won == 0)
    assert(due > 0)
    W.f.drdSave(W.s)
    attempt(() => W.f.drdEnd(W.s, data))
    assert.strictEqual(JSON.parse(W.store.dune_raid).run, null, why + ': closed and written')
    assert.strictEqual(JSON.parse(W.store.dune_raid_history || '[]').length, 1, why + ': one page of history')
    // the world is opened again: no second end, and he who was away gets his share, once
    W.broken = null
    W.open()
    assert.strictEqual(W.f.drdLoad(W.s).run, null, why + ': still closed')
    const bo = W.join('bo'), first = W.got.ana || 0
    ;[ana, bo, ana, bo].forEach(p => W.f.drdCollect(W.s, p))
    assert.strictEqual(W.got.bo, first || due, why + ': the absent one is paid once')
    assert.strictEqual(W.got.ana || 0, broken == 'pay' ? 0 : first, why + ': never twice')
    if (broken != 'pay') assert(first > 0, why + ': paid at once')
    if (!broken) assert(W.calls.indexOf('plan') >= 0 && W.calls.indexOf('deed') >= 0, 'the plan and the deed still come')
  })
}
const DIG = ['dune_dig_engine.js', 'dune_dig_more.js', 'dune_dig.js', 'dune_dig_fields.js']
function testDig() {
  ;['camp', 'field'].forEach(kind => [null, 'plan', 'deed', 'rep'].forEach(broken => {
    const W = world(DIG, 'digLoad, digSave, digChoose, digCollect, digNew, dfmNew, DIGS, DFM_SITES', broken)
    const ana = W.join('ana'), data = W.f.digLoad(W.s), why = `dig, ${kind}, broken: ${broken}`
    const id = kind == 'camp' ? Object.keys(W.f.DIGS)[0] : W.f.DFM_SITES.filter(k => !W.f.DIGS[k])[0]
    data.run = kind == 'camp' ? W.f.digNew(id, 2, Math.random) : W.f.dfmNew(id, 2, Math.random)
    data.run.phase = kind == 'camp' ? 'restore' : 'choose'
    if (kind == 'camp') W.f.DIGS[id].objects.forEach(o => { data.run.objects[o] = { layer: 1, restored: true } })
    data.run.who = ['ana', 'bo']
    W.f.digSave(W.s)
    attempt(() => W.f.digChoose(W.s, ana, broken == 'plan' ? 'show' : 'sell'))
    const kept = JSON.parse(W.store[Object.keys(W.store).filter(k => /"done"/.test(W.store[k]) && /"owed"/.test(W.store[k]))[0]])
    assert.strictEqual(kept.run.phase, 'done', why + ': closed and written')
    assert.strictEqual(kept.done[id], 1, why + ': counted once')
    assert.strictEqual(kept.owed.bo.length, 1, why + ': the share of the absent one is written')
    W.broken = null
    W.open()
    const first = W.got.ana || 0
    assert.strictEqual(W.f.digChoose(W.s, ana, 'sell'), false, why + ': no second choice')
    const bo = W.join('bo'), reps = W.calls.length
    ;[ana, bo, ana, bo].forEach(p => W.f.digCollect(W.s, p))
    assert.strictEqual(W.got.ana || 0, first, why + ': never twice')
    assert(W.calls.length > reps, why + ': the absent one gets his')
    if (!broken) assert(first > 0 && W.got.bo == first, why + ': same share')
  }))
}

const TESTS = [testFacing, testPlan, testRaid, testDig]
TESTS.forEach(t => t())
console.log('solo reports: facing in both forms, plan without a wish, raid and dig closed before the pay')

// ---------- each defect put back must be seen ----------
const swap = (from, to) => src => { assert(src.indexOf(from) >= 0, 'the line has changed: ' + from); return src.split(from).join(to) }
const both = (a, b) => src => b(a(src))
const DEFECTS = [
  ['the yaw is read by its KubeJS name only', testFacing, 'dune_facing.js', swap('yaw === undefined || yaw === null ? en.getYRot() : yaw', 'en.yaw')],
  ['the yaw is read by its game name only', testFacing, 'dune_facing.js', swap('yaw === undefined || yaw === null ? en.getYRot() : yaw', 'en.getYRot()')],
  ['a yaw of 0 counts as none', testFacing, 'dune_facing.js', swap('yaw === undefined || yaw === null ? en.getYRot() : yaw', 'yaw || en.getYRot()')],
  ['the yaw is written by its KubeJS name only', testFacing, 'dune_facing.js', swap("if (typeof en.setYaw == 'function') en.setYaw(yaw)\n  else en.setYRot(yaw)", 'en.setYaw(yaw)')],
  ['a guard turns with setYaw', testFacing, 'dune_raid.js', swap('yawTo(en, yaw)', 'en.setYaw(yaw)')],
  ['a plan without a wish fails', testPlan, 'dune_plans_engine.js', swap('wanted ? missing.filter(k => wanted.indexOf(k) >= 0) : []', 'missing.filter(k => wanted.indexOf(k) >= 0)')],
  ['the raid is closed last', testRaid, 'dune_raid.js', both(swap("  data.run = null\n  s.persistentData.putString('dune_raid_history', JSON.stringify(past.slice(0, 12)))\n  drdSave(s)\n", "  s.persistentData.putString('dune_raid_history', JSON.stringify(past.slice(0, 12)))\n"),
    swap('  drdPrize(s, data, run, names)   // dune_raid_aims.js\n', '  drdPrize(s, data, run, names)\n  data.run = null\n  drdSave(s)\n'))],
  ['a share of the raid is given before it is struck off', testRaid, 'dune_raid.js', swap("  delete data.owed[name]\n  drdSave(s)\n  frontGive(s, p, n, 'raid')", "  frontGive(s, p, n, 'raid')")],
  ['the camp is closed after the pay', testDig, 'dune_dig.js', both(swap("  digOwe(s, run.who, reward, 'dig_' + choice)\n  dffDone(s, data)\n  digHand(s, run.who)", "  digPay(s, run.who, reward, 'dig_' + choice)"), swap('  dffDeed(s)', '  dffDone(s, data)'))],
  ['the field is closed after the pay', testDig, 'dune_dig_fields.js', both(swap("  digOwe(s, run.who, reward, 'dig_' + choice)\n  dffDone(s, data)\n  digHand(s, run.who)", "  digPay(s, run.who, reward, 'dig_' + choice)"), swap('  dffDeed(s)\n', '  dffDone(s, data)\n'))],
  ['the share of a dig stays owed', testDig, 'dune_dig.js', swap('  delete data.owed[name]\n  digSave(s)\n', '')]
]
let missed = 0
DEFECTS.forEach(([name, test, file, change]) => {
  let caught = ''
  changed = { [file]: change }
  try { test() } catch (err) { if (err.name == 'SyntaxError' || /line has changed|is no longer in/.test(err.message)) throw err; caught = String(err.message).split('\n')[0] || 'failed' }
  changed = {}
  if (!caught) missed++
  if (process.argv[2] == '-v' || !caught) console.log(`  defect "${name}": ${caught || 'NOT SEEN'}`)
})
assert.strictEqual(missed, 0, missed + ' defects not seen')
console.log(`solo reports ok, ${DEFECTS.length} defects put back and all seen`)
