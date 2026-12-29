// The stone burner of Enfeil: the case on the ground, the two Fremen who carry it, and the soldiers blinded by it.
// Usage: node tools/test_enfeil_carry.js
const vm = require('vm')
const { makeWorld, Entity, boot, player, tagged, restart, GROUND } = require('./fake_game')
const FILES = ['dune_facing.js', 'dune_enfeil.js', 'dune_enfeil_case.js']
const ENF = 'dune:enfeil', BURNER = 'dune:stone_burner'
let bad = 0
const check = (name, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) bad++ }

Object.assign(Entity.prototype, {
  isRemoved() { return !this.alive }, setYaw(v) { this.yaw = v }, setYHeadRot() {}, setBodyYaw() {}, mergeNbt(n) { this.nbt = n },
  setPosition(x, y, z) { this.x = x; this.y = y; this.z = z }, spawn() { this.w.join(this) },
  distanceToSqr(q) { return (q.x - this.x) ** 2 + (q.y - this.y) ** 2 + (q.z - this.z) ** 2 },
  getNavigation: () => ({ moveTo() {} })
})

// files loaded on a world; the few things this battle asks of the game that the others do not
function ready(w, api) {
  const level = api.s.getLevel(ENF)
  w.join = en => api.join(en)
  level.createEntity = type => new Entity(w, type, 0, 0, 0)
  level.sendParticles = () => {}
  level.spawnParticles = () => {}
  level.clip = () => ({ getType: () => 'MISS' })
  api.s.players.filter = fn => w.players.filter(fn)
  const run = api.s.runCommandSilent
  api.s.runCommandSilent = text => {
    const cleared = /^clear (\S+) (\S+)/.exec(text)
    if (cleared) { const p = w.players.find(q => q.username == cleared[1]); if (p) delete p.items[cleared[2]]; return 1 }
    return run(text.replace(/^(give \S+ [a-z_:]+)\[[^\]]*\]/, '$1'))
  }
  return api
}
const js = (api, code) => vm.runInContext(code, api.ctx)
function fighter(w, api, name, x, z) {
  const p = player(w, name, x, z, 'fremen')
  const d = {}
  Object.assign(p, { server: api.s, level: { dimension: { toString: () => ENF } }, data: d, crouch: false, sprint: false,
    persistentData: { getBoolean: k => !!d[k], putBoolean: (k, v) => { d[k] = v } }, isCrouching() { return this.crouch },
    isSprinting() { return this.sprint }, setSprinting(v) { this.sprint = v },
    distanceToSqr(q) { return (q.x - this.x) ** 2 + (q.y - this.y) ** 2 + (q.z - this.z) ** 2 } })
  return p
}
// a battle at step 5 on flat ground: the case in the trench at file 36, 90, the pit at 36, 36
// the texts of the battle are in their own namespace, which fake_game does not read
const LANG = require('../server/kubejs/assets/dune_enfeil/lang/en_us.json')
const worlds = []
function battle(names) {
  const w = makeWorld(3)
  worlds.push(w)
  w.view = 1000
  const api = ready(w, boot(w, FILES, [], { duelFree: (level, x, y, z) => y == GROUND && !(w.walls || {})[Math.floor(x) + ',' + Math.floor(z)],
    Java: { loadClass: () => function (x, y, z) { this.x = x; this.y = y; this.z = z } }, foeAim: (en, q) => { en.target = q }, dvId: p => String(p.uuid), dvPlayer: (s, id) => w.players.find(q => q.uuid == id) || null, console: { warn: t => w.bad.push(String(t)), error: t => w.bad.push(String(t)), info() {}, log() {} }, enfForce() {}, attribut: () => '', graceful() {}, dvSend() {}, joueurs: () => w.players }))
  w.entities = []
  js(api, `enfRun = { step: 5, first: 5, t: 0, n: 1, fight: 500, members: {}, down: {}, data: {}, forced: [], jobs: [], guns: [], troops: {}, slow: {}, seat: 0, empty: 0, f: { x: 0, y: ${GROUND - 4}, z: 0, r: 0 } }`)
  const people = (names || ['Ann']).map(n => fighter(w, api, n, 36, 92))
  people.forEach(p => js(api, `enfRun.members['${p.uuid}'] = '${p.username}'`))
  js(api, 'enfPlaceCase').call(null, api.s, js(api, 'enfRun'), [36, GROUND, 90])
  return { w, api, p: people[0], people }
}
const run = b => js(b.api, 'enfRun')
const tick = (b, n, every) => {
  for (let i = 0; i < n; i++) {
    b.w.tick++
    const now = b.w.later.filter(x => x[0] <= b.w.tick)
    b.w.later = b.w.later.filter(x => x[0] > b.w.tick)
    now.forEach(x => x[1]())
    b.api.fire('ServerEvents.tick', { server: b.api.s })
    if (every) every()
  }
}
// the player walks beside the case
const escort = b => () => { const h = run(b) && run(b).haul; if (h && h.a) { b.p.x = h.a.x + 3; b.p.z = h.a.z } }
const click = (b, p, crouch) => {
  p.crouch = !!crouch
  const hit = tagged(b.w, 'dune_enfeil_box').find(e => String(e.type) == 'minecraft:interaction')
  if (hit) b.api.fire('ItemEvents.entityInteracted', { player: p, server: b.api.s, target: hit, hand: 'MAIN_HAND', level: p.level, cancel() {} })
}
const order = (b, p) => js(b.api, 'enfHaulOrder')(b.api.s, p)
const carriers = b => tagged(b.w, 'dune_enfeil_carrier')
const shown = (b, tag) => tagged(b.w, tag).filter(e => String(e.type) == 'minecraft:item_display')
// how many burner cases there are: held, lying or carried
const cases = b => b.w.players.reduce((n, p) => n + (p.items[BURNER] || 0), 0) + shown(b, 'dune_enfeil_box').length + shown(b, 'dune_enfeil_haul').length
const slay = (b, en) => { en.alive = false; b.w.entities = b.w.entities.filter(e => e !== en) }
const fail = (name, f) => { try { f() } catch (e) { check(name + ' (' + e.message + ')', false) } }

fail('taking and giving', () => {
  const b = battle()
  check('one case lies in the trench', cases(b) == 1)
  click(b, b.p)
  check('standing, a player takes it: nothing left on the ground', b.p.items[BURNER] == 1 && shown(b, 'dune_enfeil_box').length == 0 && cases(b) == 1)
  order(b, b.p)
  check('given from the hands: it leaves them and two Fremen have it', !b.p.items[BURNER] && carriers(b).length == 2 && cases(b) == 1)
  check('the carriers are Fremen, never a vanilla mob', carriers(b).every(c => String(c.type) == 'dune_creatures:fremen_warrior'))
  order(b, b.p); click(b, b.p, true)
  check('the order is given once: no second pair', carriers(b).length == 2 && cases(b) == 1)
})
fail('walking to the pit', () => {
  const b = battle()
  click(b, b.p, true)
  check('crouching, a player gives it straight from the ground', !b.p.items[BURNER] && carriers(b).length == 2 && cases(b) == 1)
  const h = run(b).haul, far = () => run(b).haul.a.z
  let z = far()
  tick(b, 20, escort(b))
  check('they walk toward the pit, slower than a free player', z - far() > 3 && z - far() < 4)
  const c = run(b).haul.case, a = run(b).haul.a, o = run(b).haul.b
  check('the case stays between them at the hips', Math.abs(c.z - (a.z + o.z) / 2) < 0.01 && Math.abs(c.y - a.y - 0.85) < 0.01 && Math.abs(Math.abs(a.z - o.z) - 1.6) < 0.01)
  b.p.x = 36; b.p.z = 140; tick(b, 5); z = far(); tick(b, 40)
  check('no player near: they wait', far() == z)
  b.p.x = 39; b.p.z = z; tick(b, 10)
  const foe = new Entity(b.w, 'minecolonies:campbarbarian', a.x + 1, a.y, a.z - 1, ['dune_enfeil_troop'])
  b.w.join(foe)
  b.foe = foe
  b.w.foe = foe
  js(b.api, 'enfRun.troops')['e1'] = { ent: foe, x: foe.x, z: foe.z, still: 0 }
  tick(b, 5); z = far(); tick(b, 40, escort(b))
  check('an enemy against them: they wait', far() == z)
  check('the enemy aims at a carrier', run(b).haul && (foe.target === run(b).haul.a || foe.target === run(b).haul.b || foe.target === b.p))
  slay(b, foe)
  delete js(b.api, 'enfRun.troops').e1
  let armed = false
  tick(b, 800, () => { escort(b)(); if (run(b).haul && run(b).haul.phase == 'arm') armed = armed || String(run(b).haul.case.nbt).indexOf('custom_model_data') > 0; if (run(b).step == 6) return })
  check('the seam lights while they arm it', armed)
  check('armed: the battle goes to step 6, the case is under the tower', run(b).step >= 6 && shown(b, 'dune_enfeil_haul').length == 0)
  tick(b, 250, escort(b))
  check('then they withdraw: nobody left', carriers(b).length == 0)
})
fail('one carrier down', () => {
  const b = battle()
  click(b, b.p, true)
  tick(b, 10, escort(b))
  slay(b, run(b).haul.a)
  const z = run(b).haul.b.z
  tick(b, 20, () => { b.p.x = run(b).haul.b.x + 3; b.p.z = run(b).haul.b.z })
  check('one down: the other goes on, slower', z - run(b).haul.b.z > 1.5 && z - run(b).haul.b.z < 2.2 && cases(b) == 1)
  slay(b, run(b).haul.b)
  tick(b, 2)
  check('both down: the case lies where they fell, one only', !run(b).haul && shown(b, 'dune_enfeil_box').length == 1 && cases(b) == 1)
  click(b, b.p)
  check('a player takes it back', b.p.items[BURNER] == 1 && cases(b) == 1)
  order(b, b.p)
  check('and may give it again', carriers(b).length == 2 && cases(b) == 1)
})
fail('no way', () => {
  const b = battle()
  b.w.walls = {}
  for (let x = -5; x < 80; x++) b.w.walls[x + ',60'] = true
  click(b, b.p, true)
  check('no way to the pit: no carriers, the case stays', !run(b).haul && carriers(b).length == 0 && cases(b) == 1)
})
fail('the end of an attempt', () => {
  for (const how of ['enfFail', 'enfEnd']) {
    const b = battle()
    click(b, b.p, true)
    const r = run(b)
    if (how == 'enfFail') js(b.api, 'enfFail')(b.api.s, r, 'enfeil.failed')
    else js(b.api, 'enfEnd')(b.api.s, r)
    check(how + ': carriers and case are gone', carriers(b).length == 0 && cases(b) == 0)
  }
  const b = battle()
  click(b, b.p, true)
  js(b.api, 'enfStep')(b.api.s, run(b), 4)
  check('a step gone back over: carriers gone, no case left behind', carriers(b).length == 0 && cases(b) == 0)
})
fail('restart', () => {
  const b = battle()
  click(b, b.p, true)
  tick(b, 10, escort(b))
  b.api = ready(b.w, restart(b.w, FILES, [], { Java: { loadClass: () => function () {} }, duelFree: () => true, dvId: p => String(p.uuid), enfForce() {}, dvSend() {}, joueurs: () => b.w.players }))
  check('a restart: what comes back with its chunk is not let in', carriers(b).length == 0 && cases(b) == 0)
})
fail('reconnection', () => {
  const b = battle(['Ann', 'Bob'])
  const bob = b.people[1]
  click(b, bob)
  order(b, bob)
  bob.items[BURNER] = 1                 // left the server with the case before the order was saved
  b.api.fire('PlayerEvents.loggedIn', { player: bob, server: b.api.s })
  tick(b, 41, escort(b))
  check('back while the Fremen carry it: no second case', !bob.items[BURNER] && cases(b) == 1)
})
fail('blinding', () => {
  const b = battle()
  const r = run(b), open = new Entity(b.w, 'minecolonies:campbarbarian', 20, GROUND, 40, []), hid = new Entity(b.w, 'minecolonies:campbarbarian', 50, GROUND, 40, []), back = new Entity(b.w, 'minecolonies:campbarbarian', 20, GROUND, 50, [])
  for (const en of [open, hid, back]) { b.w.join(en); const way = en === open ? 1 : -1; en.getLookAngle = () => ({ x: () => way, y: () => 0, z: () => 0 }); en.getEyeY = () => en.y + 1.6; en.getX = () => en.x; en.getZ = () => en.z; en.getAI = () => ({ setTickRate: v => { en.rate = v } }); r.troops[en.uuid] = { ent: en, x: en.x, z: en.z, still: 0 } }
  const level = b.api.s.getLevel(ENF)
  js(b.api, 'enfClear = function (level, from, to) { return from[0] < 36 }')
  js(b.api, 'enfBlindTroops')(r, level)
  check('the light blinds the soldier who sees it, not the one under cover', open.still === true && !hid.still && !!r.blind[open.uuid] && !r.blind[hid.uuid])
  check('nor the one who looks away', !back.still && !r.blind[back.uuid])
  r.fight += 201
  js(b.api, 'enfBlindTick')(r)
  check('ten seconds later they see again', open.still === false && Object.keys(r.blind).length == 0)
})

const wrong = [].concat(...worlds.map(w => w.bad))// the tower that falls is a structure of the game: not the subject here
  .filter(x => x.indexOf('enfeil_okimora_fallen') < 0).filter(x => !(x.indexOf('no text: ') == 0 && LANG['dune.' + x.slice(9)] !== undefined))
check('nothing wrong said to the game ' + JSON.stringify(wrong.slice(0, 5)), wrong.length == 0)
process.exit(bad ? 1 : 0)
