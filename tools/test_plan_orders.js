// Written battle plans (dune_plan_orders_engine.js, dune_plan_orders.js): node tools/test_plan_orders.js
// What must hold: a step waits for its own trigger, the plan moves the real troops of a great battle, a front, the
// lands and an exercise, an exercise pays nothing and leaves nothing behind, nothing runs while nothing is played.
// At the end, the same checks on scripts broken on purpose: each defect must be seen.
const assert = require('assert'), fs = require('fs'), vm = require('vm')
const { makeWorld, Entity, boot, player, seconds, kill, read, GROUND } = require('./fake_game.js')
const FILES = ['dune_convoy_engine.js', 'dune_war_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js', 'dune_outpost_engine.js', 'dune_outpost.js',
  'dune_facing.js', 'dune_plan_orders.js', 'dune_plan_orders_engine.js']
const NAMES = ['pordMem', 'pordNew', 'pordAdd', 'pordDrop', 'pordRead', 'pordRun', 'pordStep', 'pordSignal', 'pordDone', 'pordAt', 'pordDrillEnd', 'PORD_DRILLS', 'pordTarget', 'pordBaton',
  'pordLoad', 'fieldSummon', 'fieldScan', 'fieldMem', 'frontForceOpen', 'frontSite', 'frontPostAt', 'warGet', 'warPut']

const data = () => {
  const d = {}
  return { getBoolean: k => !!d[k], putBoolean: (k, v) => { d[k] = v }, getString: k => d[k] || '', putString: (k, v) => { d[k] = String(v) },
    getInt: k => d[k] || 0, putInt: (k, v) => { d[k] = v } }
}
const node = name => ({ name, kids: {}, then(x) { this.kids[x.name] = x; return this }, requires(f) { this.need = f; return this }, executes(f) { this.run = f; return this } })

function start(seed) {
  const w = makeWorld(seed), t = { w, rows: [] }
  w.view = 400
  t.api = boot(w, FILES, NAMES, {
    dvPick: (s, p, choices) => { if (choices.length) t.rows.push({ p, parts: choices.map(c => ({ key: c[0], command: c[1] })) }) },
    dvTellraw: (s, p, parts) => t.rows.push({ p, parts }),
    dvButton: (key, color, command) => ({ key, command }),
    getFaction: p => p.house, yawOf: p => p.yaw || 0, CampHeightmap: { MOTION_BLOCKING_NO_LEAVES: 1 }
  })
  t.join = (name, x, z, house) => {
    const p = player(w, name, x, z, house)
    p.server = t.api.s; p.persistentData = data(); p.yaw = 0
    return p
  }
  t.p = t.join('ann', 1000, 1000)
  const root = {}
  ;(t.api.on['ServerEvents.commandRegistry'] || []).forEach(a => a[0]({
    register: n => { root[n.name] = n },
    commands: { literal: node, argument: n => node('<' + n + '>') },
    arguments: { INTEGER: { create: () => 0, getResult: (c, n) => Number(c.args[n]) }, STRING: { create: () => 0, getResult: (c, n) => c.args[n] } }
  }))
  // "/dune_tactics add 0 start attack left"; returns false when the game would refuse it
  t.cmd = (text, p, op) => {
    p = p || t.p
    const words = text.split(' '), args = {}
    let n = root[words.shift()]
    for (const word of words) {
      let next = n.kids[word]
      if (!next) {
        const arg = Object.keys(n.kids).filter(k => k[0] == '<')[0]
        if (!arg) return false
        next = n.kids[arg]
        args[arg.slice(1, -1)] = word
      }
      n = next
      if (n.need && !n.need({ hasPermission: () => !!op })) return false
    }
    if (!n.run) return false
    n.run({ source: { server: t.api.s, player: p }, args })
    seconds(w, t.api, 0)
    w.tick++
    w.later.filter(x => x[0] <= w.tick + 1).forEach(x => x[1]())
    w.later = w.later.filter(x => x[0] > w.tick + 1)
    return true
  }
  t.plan = (...steps) => steps.forEach(x => assert(t.cmd('dune_tactics add ' + x), x))
  t.go = s => seconds(w, t.api, s)
  t.said = (key, p) => (p || t.p).told.indexOf(key) >= 0
  t.group = k => t.api.g.fieldScan(t.api.s).groups[k] || { ours: [], theirs: [] }
  t.slay = k => t.group(k).theirs.slice().forEach(en => kill(w, t.api, en))
  return t
}
const open = seed => { const t = start(seed); assert(t.cmd('dune_tactics on', t.p, true)); return t }

// ---------- the rules ----------
function rules() {
  const g = start().api.g, plan = g.pordNew()
  assert.strictEqual(g.pordAdd(plan, 0, 'start', 'attack', 'left'), '')
  assert.strictEqual(g.pordAdd(plan, 0, 'signal', 'hold', 'centre'), '')
  assert.strictEqual(g.pordAdd(plan, 0, 'start', 'hold', 'rear'), '')
  assert.strictEqual(g.pordAdd(plan, 0, 'start', 'hold', 'rear'), 'full')
  ;[[3, 'start', 'hold', 'left'], [1, 'noon', 'hold', 'left'], [1, 'start', 'flee', 'left'], [1, 'start', 'hold', 'up']].forEach(a => assert.strictEqual(g.pordAdd(plan, ...a), 'bad'))
  g.pordDrop(plan, 0)
  assert.strictEqual(plan.groups[0].length, 2)
  assert.strictEqual(g.pordRead({ groups: [[{ when: 'start', order: 'hold', where: 'left' }, { when: 'x' }, null]] }).groups[0].length, 1)
  g.pordAdd(plan, 1, 'signal', 'attack', 'right')
  g.pordAdd(plan, 2, 'gun', 'attack', 'right')
  g.pordAdd(plan, 2, 'post', 'hold', 'centre')
  const run = g.pordRun()
  // one step of each group at most; only what is ready
  assert.strictEqual(g.pordStep(plan, run, {}).map(f => f[0]).join(), '0')
  assert.strictEqual(g.pordStep(plan, run, {}).length, 0, 'a signal is awaited by two groups')
  assert.strictEqual(g.pordSignal(plan, run), 2)
  assert.strictEqual(g.pordStep(plan, run, {}).map(f => f[0]).join(), '0,1')
  // a trigger seen once stays seen, even by a later step
  assert.strictEqual(g.pordStep(plan, run, { post: true }).length, 0, 'the gun is not destroyed')
  assert.strictEqual(g.pordStep(plan, run, { gun: true }).length, 1)
  assert.strictEqual(g.pordStep(plan, run, {}).map(f => f[1].when).join(), 'post')
  assert(g.pordDone(plan, run))
  // a signal given before a group waits for it is not kept
  const other = g.pordNew(), r2 = g.pordRun()
  g.pordAdd(other, 0, 'gun', 'hold', 'left')
  g.pordAdd(other, 0, 'signal', 'hold', 'right')
  assert.strictEqual(g.pordSignal(other, r2), 0)
  g.pordStep(other, r2, { gun: true })
  assert.strictEqual(g.pordStep(other, r2, {}).length, 0)
  // a gun blown before a group waits for it still counts when its turn comes
  const late = g.pordNew(), r3 = g.pordRun()
  g.pordAdd(late, 0, 'start', 'hold', 'left')
  g.pordAdd(late, 0, 'gun', 'attack', 'right')
  g.pordStep(late, r3, { gun: true })
  assert.strictEqual(g.pordStep(late, r3, {}).length, 1, 'the gun stays destroyed')
  // left of one who looks south is east, and of one who looks west is south
  assert.strictEqual(JSON.stringify(g.pordAt({ x: 0, z: 0 }, 0, 10, -4)), JSON.stringify({ x: 4, z: 10 }))
  assert.strictEqual(JSON.stringify(g.pordAt({ x: 0, z: 0 }, 90, 10, -4)), JSON.stringify({ x: -10, z: 4 }))
  assert.strictEqual(g.pordDrillEnd([{ kind: 'gun', left: 0 }], 5, 10, 1), '', 'a wave is still to come')
  assert.strictEqual(g.PORD_DRILLS.length, 8)
  assert.strictEqual(new Set(g.PORD_DRILLS.map(d => JSON.stringify(d))).size, 8, 'eight different situations')
}

// ---------- the windows and the switches ----------
function card() {
  const t = start()
  t.cmd('dune_tactics')
  assert(t.said('pord.closed') && !t.rows.length, 'closed until an operator opens it')
  assert(!t.cmd('dune_tactics on'), 'only an operator opens it')
  t.cmd('dune_tactics on', t.p, true)
  // step by step: one window for each question, all the answers in one message
  t.cmd('dune_tactics add 0')
  const asked = () => Array.from(t.rows[t.rows.length - 1].parts.filter(x => x.command).map(x => x.command))
  assert.strictEqual(asked().length, 4)
  t.cmd('dune_tactics add 0 signal')
  assert.strictEqual(asked().length, 3)
  t.cmd('dune_tactics add 0 signal attack')
  assert.strictEqual(asked().join(), ['left', 'centre', 'right', 'rear'].map(w => '/dune_tactics add 0 signal attack ' + w).join())
  t.cmd('dune_tactics add 0 signal attack right')
  t.cmd('dune_tactics add 1 start follow')
  const plan = t.api.g.pordLoad(t.p)
  assert.strictEqual(plan.groups[0][0].where + plan.groups[1][0].order, 'rightfollow')
  assert(asked().indexOf('/dune_tactics go') >= 0 && asked().indexOf('/dune_tactics drop 0') >= 0)
  t.cmd('dune_tactics drop 0')
  assert.strictEqual(t.api.g.pordLoad(t.p).groups[0].length, 0)
  // given to a friend
  const bob = t.join('bob', 1010, 1000)
  t.cmd('dune_tactics give bob')
  assert.strictEqual(t.api.g.pordLoad(bob).groups[1].length, 1)
  assert(t.said('pord.given', bob))
  t.cmd('dune_tactics reset', t.p, true)
  assert.strictEqual(t.api.g.pordLoad(t.p).groups[1].length, 0)
  t.cmd('dune_tactics go')
  assert(t.said('pord.empty'))
}

// ---------- an exercise ----------
function drill() {
  const t = open(5), g = t.api.g
  t.plan('0 start attack left', '0 gun attack centre', '1 signal hold centre', '2 start hold rear')
  const items = JSON.stringify(t.p.items)
  assert(t.cmd('dune_tactics drill 2'))
  assert(t.said('pord.drill.ready'))
  assert.strictEqual(['A', 'B', 'C'].map(x => t.group('drill-' + x).ours.length).join(), '4,4,4')
  assert.strictEqual(t.group('drill-e0').theirs.length, 2)
  assert.strictEqual(t.group('drill-e1').theirs.length, 3)
  t.go(5)
  assert(t.group('drill-A').ours.every(en => en.order == 'hold'), 'nothing moves before the launch')
  assert.strictEqual(g.pordBaton(t.p).length, 0)
  t.cmd('dune_tactics go')
  assert(g.pordBaton(t.p).length, 'the baton can give the signal')
  t.go(1)
  const a = t.group('drill-A').ours, spot = g.pordMem['id-ann'].spots[0].at
  assert(a.every(en => en.order == 'attack' && en.to.x == spot.x && en.to.z == spot.z), 'group A goes to the left')
  assert(spot.x > t.p.x, 'left of one who looks south is east')
  assert(t.group('drill-B').ours.every(en => Math.abs(en.to.z - t.p.z) < 6), 'group B waits for the signal')
  t.cmd('dune_tactics signal')
  t.go(2)
  assert(t.group('drill-B').ours.every(en => en.to.z > t.p.z + 20))
  t.slay('drill-e0')
  t.go(2)
  assert(t.group('drill-A').ours.every(en => Math.abs(en.to.x - t.p.x) < 1), 'the gun is destroyed: group A moves to the centre')
  t.go(2)
  assert(!t.said('pord.drill.won'))
  t.slay('drill-e1')
  // the post is taken only when one of ours stands on it
  const at = g.pordMem['id-ann'].spots[1].at
  t.group('drill-A').ours.concat(t.group('drill-B').ours, t.group('drill-C').ours).forEach(en => { en.x = 900; en.z = 900; en.to = null })
  t.go(2)
  assert(!g.pordMem['id-ann'].spots[1].taken, 'nobody stands on the post')
  Object.assign(t.group('drill-B').ours[0], { x: at.x + 3, z: at.z })
  t.go(2)
  assert(t.said('pord.drill.won'))
  assert.strictEqual(t.p.persistentData.getInt('pord_won_1'), 1)
  assert.strictEqual(JSON.stringify(t.p.items), items, 'an exercise pays nothing')
  assert.strictEqual(t.w.entities.length, 0, 'nothing stays in the world')
  assert.strictEqual(g.pordMem['id-ann'], undefined)
  assert(!t.w.bad.length, t.w.bad.join())
}

function drillEnds() {
  // time runs out; the waves come
  let t = open(6)
  t.plan('0 signal attack left')
  t.cmd('dune_tactics drill 6')
  t.cmd('dune_tactics go')
  t.go(41)
  assert(t.said('pord.drill.wave') && t.group('drill-w40').theirs.length == 4)
  t.go(270)
  assert(t.said('pord.drill.lost') && t.said('pord.drill.held.gun'))
  assert.strictEqual(t.w.entities.length, 0)
  // a wave still to come keeps the exercise open
  t = open(7)
  t.plan('0 signal attack left')
  t.cmd('dune_tactics drill 6')
  t.cmd('dune_tactics go')
  t.go(2)
  t.slay('drill-e0'); t.slay('drill-e1')
  Object.assign(t.group('drill-A').ours[0], t.api.g.pordMem['id-ann'].spots[1].at, { to: null })
  t.go(3)
  assert(!t.said('pord.drill.won'))
  // nor is it won while the men of the wave stand, from the very second they come
  t.go(40)
  assert(t.said('pord.drill.wave') && t.group('drill-w40').theirs.length == 4)
  assert(t.api.g.pordMem['id-ann'].spots[1].taken && !t.said('pord.drill.won'), 'the wave has just come')
  t.go(5)
  assert(!t.said('pord.drill.won'), 'the wave stands')
  // one who has arrived and sees nobody walks on to the nearest man, and is told once; one who fights is left alone
  const wave = t.group('drill-w40').theirs, prey = t.group('drill-A').ours[0], asked = wave.map(en => en.told || 0)
  // in the game the order is still 'march' once there (seen on 29 December)
  assert(wave.every(en => en.order == 'march'))
  const back = Object.assign({}, wave[0].to)
  Array.from(['A', 'B', 'C']).map(g => t.group('drill-' + g)).filter(g => g).forEach(g => g.ours.forEach(en => { en.x = back.x + 20; en.z = back.z }))
  wave.forEach(en => { en.x = back.x + 2; en.z = back.z })
  wave[1].target = prey
  wave[2].x = prey.x + 5
  wave[3].x = back.x - 12
  t.go(1)
  assert(Math.hypot(wave[0].to.x - prey.x, wave[0].to.z - prey.z) < 1, 'the wave stands idle')
  assert([1, 2, 3].every(i => (wave[i].told || 0) == asked[i]), 'a man who fights or still walks is turned away')
  t.go(3)
  assert.strictEqual((wave[0].told || 0) - asked[0], 1, 'the order comes every second')
  t.slay('drill-w40')
  t.go(2)
  assert(t.said('pord.drill.won'))
  assert(!t.said('pord.drill.held.wave'))
  // time runs out with only the wave standing: the player is told so
  t = open(8)
  t.plan('0 signal attack left')
  t.cmd('dune_tactics drill 6')
  t.cmd('dune_tactics go')
  t.go(2)
  t.slay('drill-e0'); t.slay('drill-e1')
  Object.assign(t.group('drill-A').ours[0], t.api.g.pordMem['id-ann'].spots[1].at, { to: null })
  t.go(310)
  assert(t.said('pord.drill.lost') && t.said('pord.drill.held.wave') && !t.said('pord.drill.held.gun'))
  assert.strictEqual(t.w.entities.length, 0)
  t = open(9)
  t.plan('0 signal attack left')
  t.cmd('dune_tactics drill 6')
  // one at a time; walking away, stopping and closing all clean the field
  const bob = t.join('bob', 1005, 1000)
  t.cmd('dune_tactics drill 1', bob)
  assert(t.said('pord.drill.taken', bob))
  t.p.x += 200
  t.go(2)
  assert(t.said('pord.drill.left'))
  assert.strictEqual(t.w.entities.length, 0)
  t.p.x -= 200
  t.cmd('dune_tactics drill 1')
  t.cmd('dune_tactics stop')
  assert.strictEqual(t.w.entities.length, 0)
  t.cmd('dune_tactics drill 1')
  assert(t.w.entities.length)
  t.cmd('dune_tactics off', t.p, true)
  assert.strictEqual(t.w.entities.length, 0)
  t.cmd('dune_tactics on', t.p, true)
  t.cmd('dune_tactics drill 1')
  t.p.alive = false
  t.go(2)
  assert.strictEqual(t.w.entities.length, 0)
  t.p.alive = true
  t.w.data.dune_front_soldiers = 0
  t.api.s.persistentData.putInt('dune_front_soldiers', 10)
  t.cmd('dune_tactics drill 1')
  assert(t.said('pord.drill.room'))
  assert.strictEqual(t.w.entities.length, 0, 'half an exercise is not left standing')
  // the ground of the enemy is not loaded: our own soldiers, already there, go back
  t.api.s.persistentData.putInt('dune_front_soldiers', 0)
  t.w.view = 12
  t.p.told.length = 0
  t.cmd('dune_tactics drill 1')
  assert(t.said('pord.drill.room'))
  assert.strictEqual(t.w.entities.length, 0, 'half an exercise is not left standing')
}

// ---------- the great battle: the real order of dune_battle.js ----------
function battle() {
  const t = open(8), ctx = t.api.ctx
  const src = read('dune_battle.js').replace(/\r/g, '')
  vm.runInContext(read('dune_battle_engine.js'), ctx)
  vm.runInContext('var ' + /const BATTLE_GROUPS = \d+/.exec(src)[0].slice(6) + '\nvar ' + /const BATTLE_SECTORS = [^\n]*/.exec(src)[0].slice(6) + '\n' +
    /function battleCommand\([\s\S]*?\n}\n/.exec(src)[0] + 'var battleSaveRun = () => {}, battleScan = () => ({ all: [] }), battleRepost = () => {}, battlePoint = () => null', ctx)
  const b = { companies: [1, 2, 3, 4].map(id => ({ id, n: 9, order: 'hold', owner: '', sector: id == 4 ? 3 : id - 1 })), stock: { powder: 20 }, foeGuns: 2,
    sectors: [{ line: 0 }, { line: 0 }, { line: 0 }] }
  ctx.battleMem.run = { b, ids: ['id-ann'] }
  ctx.battleSite = () => ({ x: 0, z: 0, dx: 1, dz: 0 })
  t.plan('0 start attack right', '0 gun hold rear', '1 post attack centre', '2 start follow')
  t.cmd('dune_tactics go')
  const co = id => b.companies[id - 1]
  assert.strictEqual(co(1).order + co(1).sector + co(1).owner, 'attack2id-ann')
  assert.strictEqual(co(3).order, 'follow')
  assert.strictEqual(co(2).order, 'hold')
  assert.strictEqual(co(4).owner, '', 'the reserve stays free while three companies stand')
  assert.strictEqual(b.stock.powder, 17, 'an attack costs its powder, as by hand')
  t.go(2)
  b.foeGuns = 1
  t.go(2)
  assert.strictEqual(co(1).order + co(1).sector, 'hold3')
  b.sectors[1].line = 1
  b.stock.powder = 0
  t.go(2)
  assert.strictEqual(co(2).order, 'hold', 'no powder, no attack')
  assert(t.said('battle.no_powder') && t.said('pord.lost'))
  assert(t.said('pord.done'))
  // the battle is over: the plan goes with it
  t.plan('1 gun attack centre')
  t.cmd('dune_tactics go')
  assert(t.api.g.pordMem['id-ann'])
  ctx.battleMem.run = null
  t.go(2)
  assert.strictEqual(t.api.g.pordMem['id-ann'], undefined)
}

// ---------- a front: the real order of dune_front.js ----------
function front() {
  const t = open(9), g = t.api.g, s = t.api.s
  const st = g.warGet(s), land = Object.keys(st.own).filter(l => st.own[l] == 'harkonnen')[0]
  g.frontForceOpen(s, t.p, 'atreides', land)
  const site = g.frontSite(s)
  t.p.x = site.x; t.p.z = site.z
  const now = g.warGet(s), f = now.front
  f.squads = [1, 2, 3].map(id => ({ id, men: ['atreides_trooper'], owner: '', post: -1 }))
  g.warPut(s, now)
  const men = [1, 2, 3].map(id => {
    const en = new Entity(t.w, 'dune_creatures:atreides_trooper', site.x, GROUND, site.z, ['dune_front', 'dune_front_ours', 'dfq' + id])
    en.alive = true
    t.w.entities.push(en)
    return en
  })
  t.plan('0 start hold left', '1 post hold right', '2 signal attack centre')
  t.cmd('dune_tactics go')
  const post = i => g.frontPostAt(site, g.warGet(s).front, i), posts = g.warGet(s).front.posts
  assert.strictEqual(men[0].order, 'hold')
  assert(Math.hypot(men[0].to.x - post(0).x, men[0].to.z - post(0).z) < 1, 'the first post is the left one, however far')
  assert.strictEqual(g.warGet(s).front.squads[0].owner, 'id-ann')
  assert.strictEqual(g.warGet(s).front.squads[0].post, 0)
  // a post held where none was: group B moves
  t.go(2)
  assert(Math.hypot(men[1].to.x - post(posts - 1).x, men[1].to.z - post(posts - 1).z) < 1)
  t.cmd('dune_tactics signal')
  t.go(2)
  assert.strictEqual(men[2].order, 'attack')
  assert(t.said('pord.done'))
}

// ---------- the lands ----------
function lands() {
  const t = open(10), g = t.api.g, s = t.api.s
  const ix = g.fieldScan(s), at = { x: 1010, z: 1000 }
  for (let i = 0; i < 6; i++) g.fieldSummon(s, ix, 'land-atreides-a', 'atreides_trooper', 'ours', at, at, 'hold', '')
  for (let i = 0; i < 2; i++) g.fieldSummon(s, ix, 'land-harkonnen-a', 'harkonnen_trooper', 'ours', at, at, 'hold', '')
  t.plan('0 start attack rear', '1 start follow', '2 gun attack left')
  t.cmd('dune_tactics go')
  const mine = t.group('land-atreides-a').ours
  assert.strictEqual(mine.map(en => en.order).sort().join(), 'attack,attack,follow,follow,hold,hold')
  assert(t.group('land-harkonnen-a').ours.every(en => en.order == 'hold'), 'another House keeps its orders')
  t.cmd('dune_tactics stop')
  assert.strictEqual(t.group('land-atreides-a').ours.length, 6, 'soldiers of the lands are never removed by a plan')
  // nothing to order
  const u = open(11)
  u.plan('0 start hold left')
  u.cmd('dune_tactics go')
  assert(u.said('pord.nowhere'))
  assert.strictEqual(Object.keys(u.api.g.pordMem).length, 0, 'no clock runs for it')
}

function texts() {
  const en = JSON.parse(fs.readFileSync(__dirname + '/../server/kubejs/assets/dune/lang/en_us.json', 'utf8'))
  const g = start().api.g
  ;['start', 'signal', 'gun', 'post'].forEach(k => assert(en['dune.pord.when.' + k], k))
  ;['hold', 'attack', 'follow'].forEach(k => assert(en['dune.pord.order.' + k], k))
  ;['left', 'centre', 'right', 'rear'].forEach(k => assert(en['dune.pord.where.' + k], k))
  ;['drill', 'battle', 'front', 'lands'].forEach(k => assert(en['dune.pord.kind.' + k], k))
  const used = read('dune_plan_orders.js').match(/'pord\.[a-z_.]+'/g).map(x => x.slice(1, -1)).filter(k => k.slice(-1) != '.')
  used.forEach(k => assert(en['dune.' + k], k))
}

// Nobody is in sight of anybody before the launch: 28 blocks of sight and 12 of chase (Soldier.java)
function drillApart() {
  for (let n = 1; n <= 8; n++) {
    const t = start(3)
    t.cmd('dune_tactics on', t.p, true)
    t.cmd('dune_tactics drill ' + n)
    const all = t.w.entities.filter(en => en.alive !== false), ours = all.filter(en => en.tags.set.has('dune_field_ours')), foes = all.filter(en => en.tags.set.has('dune_field_theirs'))
    assert(ours.length && foes.length, 'drill ' + n + ' is empty')
    ours.forEach(a => foes.forEach(b => assert(Math.hypot(a.x - b.x, a.z - b.z) > 40, `drill ${n}: ${Math.round(Math.hypot(a.x - b.x, a.z - b.z))} blocks apart before the launch`)))
  }
}

const CHECKS = [rules, card, drill, drillApart, drillEnds, battle, front, lands, texts]
CHECKS.forEach(c => c())

// ---------- the same checks on broken scripts ----------
const DEFECTS = [
  ['the exercise starts before the launch', 'dune_plan_orders.js', 'x[0], true)', 'x[0])'],
  ['a signal step does not wait', 'dune_plan_orders_engine.js', "(step.when == 'signal' && run.heard[g])", "(step.when == 'signal')"],
  ['a trigger is forgotten', 'dune_plan_orders_engine.js', 'run.gun = run.gun || !!facts.gun', 'run.gun = !!facts.gun'],
  ['a group does two steps at once', 'dune_plan_orders_engine.js', 'fired.push([g, step])', "fired.push([g, step])\n    if (step.when == 'start' && pordNext(plan, run, g)) fired.push([g, plan.groups[g][run.at[g]++]])"],
  ['left and right are swapped', 'dune_plan_orders_engine.js', 'x: Math.round(from.x + fx * u - fz * v)', 'x: Math.round(from.x + fx * u + fz * v)'],
  ['waves are not waited for', 'dune_plan_orders_engine.js', 'if (!pending && spots', 'if (spots'],
  ['the men of a wave are forgotten', 'dune_plan_orders.js', 'coming += wave.length', 'coming += 0'],
  ['a wave is forgotten the second it comes', 'dune_plan_orders.js', "'march', '')) coming++", "'march', '')) coming += 0"],
  ['a wave stands idle at its place', 'dune_plan_orders.js', 'wave.forEach(en => pordHunt(s, en, men, now, rear))', ''],
  ['a wave is ordered every second', 'dune_plan_orders.js', "== 'march' && Math.hypot(goal.x", "== '' && Math.hypot(goal.x"],
  ['a wave waits for an order that never comes', 'dune_plan_orders.js', "== 'march' && Math.hypot(goal.x - en.x, goal.z - en.z) > PORD_THERE", "!= 'hold'"],
  ['anyone opens it', 'dune_plan_orders.js', "C.literal('on').requires(op)", "C.literal('on')"],
  ['closing leaves the field full', 'dune_plan_orders.js', 'if (!open) Object.keys(pordMem).forEach(id => pordEnd(s, id))', ''],
  ['an exercise leaves its soldiers', 'dune_plan_orders.js', "if (now.kind == 'drill') pordDismiss(s)", ''],
  ['half an exercise stays', 'dune_plan_orders.js', '  if (short) {\n    pordDismiss(s)', '  if (short) {'],
  ['a post is taken from afar', 'dune_plan_orders.js', 'x.taken = near\n', 'x.taken = true\n'],
  ['the orders of the battle lose their sector', 'dune_plan_orders.js', "step.order == 'follow' ? undefined : sector)\n", 'undefined)\n'],
  ['a refused order passes for done', 'dune_plan_orders.js', "return battleMem.run.b.companies.some(", 'return true || battleMem.run.b.companies.some('],
  ['the front asks the player to look', 'dune_front.js', 'let aim = to || frontAim(s, p)', 'let aim = frontAim(s, p)'],
  ['another House obeys', 'dune_plan_orders.js', "mine = 'land-' + getFaction(p) + '-'", "mine = 'land-'"],
  ['a finished plan is never put away', 'dune_plan_orders.js', 'pordPlay(s, p, now, pordFacts(s, now))\n    if (pordDone(now.plan, now.run))', 'pordPlay(s, p, now, pordFacts(s, now))\n    if (false)']
]
const realRead = fs.readFileSync
let missed = 0
DEFECTS.forEach(([name, file, from, to]) => {
  const src = realRead(__dirname + '/../server/kubejs/server_scripts/' + file, 'utf8').replace(/\r/g, '')
  assert(src.indexOf(from) >= 0, `defect "${name}": the line has changed in ${file}`)
  fs.readFileSync = (p, ...a) => String(p).replace(/\\/g, '/').endsWith('/' + file) ? src.replace(from, () => to) : realRead(p, ...a)
  let caught = ''
  for (const c of CHECKS) { try { c() } catch (x) { caught = c.name + ': ' + String(x.message).split('\n')[0].slice(0, 90); break } }
  fs.readFileSync = realRead
  if (process.argv[2] == '-v' || !caught) console.log(`  defect "${name}": ${caught || 'NOT SEEN'}`)
  if (!caught) missed++
})
assert.strictEqual(missed, 0, missed + ' defects not seen')
console.log(`plan orders ok, ${DEFECTS.length} defects put back and all seen`)
