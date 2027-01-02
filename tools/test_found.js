// The right to found a colony, House Atreides (dune_found.js, docs/FOUNDING_RIGHT.md): the whole chain played
// against a small stand-in for the game, alone and with four friends, and what it must never do.
// The five other Houses: tools/test_found_houses.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const src = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_found.js'), 'utf8')
const HALL = 'minecolonies:blockhuttownhall', TOOL = 'structurize:sceptergold'

function colony(owner, citizens, buildings) {
  const id = ++colony.last
  return { getID: () => id, getCenter: () => 'centre', getWorld: () => colony.world, getDimension: () => 'dune:caladan', getPermissions: () => ({ getOwner: () => owner }), getCitizenManager: () => ({ getCurrentCitizenCount: () => citizens }), getServerBuildingManager: () => ({ getBuildings: () => ({ size: () => buildings }) }) }
}
colony.last = 0
function world(names, owned) {
  const w = { players: [], soldiers: [], keys: [], said: [], finds: [], teams: {}, colonies: [], deleted: [], ran: [], cmds: [], hall: 'hall', noSpot: null, port: { x: 100, y: 63, z: 100 } }
  ;(owned || []).forEach(u => w.colonies.push(colony(u, 3, 2)))
  const data = () => { const m = {}; return { getBoolean: k => !!m[k], putBoolean: (k, v) => { m[k] = v }, getInt: k => m[k] || 0, putInt: (k, v) => { m[k] = v }, getString: k => m[k] || '', putString: (k, v) => { m[k] = v } } }
  const level = { dimension: 'dune:caladan', getBlockState: () => { const b = w.hall; return { isAir: () => !b, block: b } }, setBlockAndUpdate: (at, st) => { w.hall = st.block }, getHeight: () => 64, getEntities: () => w.soldiers, getUncachedNoiseBiome: () => ({ getRegisteredName: () => 'dune:caladan_coast' }) }
  names.forEach(n => {
    const p = { uuid: n + '-uuid-0000', username: n, x: 0, y: 64, z: 0, level: level, inv: {}, persistentData: data(), isAlive: () => true }
    p.tell = t => w.said.push(n + ' ' + t.key)
    w.players.push(p)
  })
  colony.world = level
  const server = w.server = {
    persistentData: Object.assign(data(), { contains: k => w.keys.indexOf(k) >= 0 }), getLevel: () => level,
    runCommandSilent: c => {
      if (/^execute in dune:caladan run /.test(c)) { w.ran.push(c); return }
      let m = /^clear (\S+) (\S+) (\d+)$/.exec(c)
      assert(m, 'unexpected command ' + c)
      const p = w.players.find(q => q.username === m[1])
      assert((p.inv[m[2]] || 0) >= +m[3], 'takes more than held')
      p.inv[m[2]] -= +m[3]
    }
  }
  w.players.forEach(p => { p.server = server; w.teams[p.uuid] = 'team-0001' })
  const teamOf = uuid => { const id = w.teams[uuid]; return { isPresent: () => !!id, get: () => ({ getId: () => id, getMembers: () => Object.keys(w.teams).filter(u => w.teams[u] === id) }) } }
  const ctx = {
    FactionTeams: { api: () => ({ isManagerLoaded: () => true, getManager: () => ({ getTeamForPlayerID: teamOf }) }) },
    Java: { loadClass: () => ({ getInstance: () => ({ getAllColonies: () => w.colonies.slice(), deleteColonyByDimension: (id) => { w.deleted.push(id); w.hall = null; w.colonies = w.colonies.filter(c => c.getID() !== id) } }) }) },
    dvStored: () => w.port, dvStaffAwake: () => true, dvStaffGone: (sv, key, port, dim, names) => names.filter(n => !w.ran.some(c => c.indexOf('summon') >= 0 && c.indexOf('"dune_npc_' + n + '"') >= 0)),
    CAMP_PECHEUR: 'summon minecraft:villager ~ ~ ~ {Tags:["caladan"],Offers:{Recipes:[{maxUses:16}]}}',
    getFaction: p => p.sworn || '',
    TR: key => ({ key, color: () => ({ key }) }),
    joueurs: () => w.players.slice(), playerNamed: (s, n) => w.players.find(p => p.username === n),
    dvGive: (s, p, what, n) => { p.inv[what] = (p.inv[what] || 0) + n }, dvCount: (p, id) => p.inv[id] || 0,
    dvButton: (key, color, cmd) => ({ key, cmd }), dvTellraw: () => {},
    errKind: en => en.kind, errSay: () => {}, errSpot: (lv, from, min, max) => (w.spots = (w.spots || []).concat([[min, max]])) && w.noSpot && w.noSpot(from) ? null : { x: from.x + 10, y: 64, z: from.z },
    opsFind: (s, name) => { w.finds.push(name); return name === 'caladan_keep' ? { x: 500, z: 500 } : null },
    opsAround: (s, d, x, z, near) => ({ x: x + near, z: z }),
    opsCmd: (s, dim, cmd) => {
      w.cmds.push(cmd)
      if (/^tp /.test(cmd)) return
      const m = /"(fnd_[a-z]_[\w-]+)"/.exec(cmd), en = { tag: m[1], uuid: 'foe' + w.cmds.length, discard: () => { w.soldiers.splice(w.soldiers.indexOf(en), 1) } }
      w.soldiers.push(en)
    },
    opsSoldiers: (s, d, tag) => w.soldiers.filter(e => e.tag === tag),
    garde: (f, pos, tags) => { assert(f === 'harkonnen'); return 'summon ' + pos + tags },
    CampHeightmap: {}, smugNear: () => true,
    ServerEvents: { tick: f => { w.tick = f }, commandRegistry: () => {} },
    BlockEvents: { placed: (id, f) => { w.placed = f } }, ItemEvents: { entityInteracted: f => { w.clicked = f } }
  }
  Object.assign(ctx, require('./fake_ledger.js'))
  vm.createContext(ctx)
  vm.runInContext(src + '\nthis.FND = FND; this.fndStage = fndStage; this.fndState = fndState; this.fndHeld = fndHeld', ctx)
  w.ctx = ctx
  w.sec = n => { for (let i = 0; i < n * 20; i++) w.tick({ server }) }
  w.state = key => ctx.fndState(server, key || 'team-0001')
  w.put = (key, more) => ctx.fndSave(server, key, Object.assign(ctx.fndState(server, key), more))
  w.heard = (n, key) => w.said.filter(t => t === n + ' ' + key).length
  return w
}

function chain(names) {
  const w = world(names), { ctx, server } = w, n = names.length, a = w.players[0], last = w.players[n - 1]
  w.players.forEach(p => ctx.fndOath(p, 'atreides'))
  // the hall waits: held or crafted, it is kept back, and it cannot be set down
  a.inv[HALL] = 1
  w.sec(1)
  assert.strictEqual(a.inv[HALL], 0, 'hall kept back')
  let stopped = false
  w.placed({ player: a, cancel: () => { stopped = true } })
  assert(stopped, 'placing refused before the title')
  // nothing is skipped
  ctx.fndAccept(server, a); ctx.fndBuy(server, a)
  assert.strictEqual(ctx.fndStage(w.state()), 'trust')
  // trust: requests of the people of Caladan, by anyone of the team
  for (let i = 0; i < 9; i++) ctx.fndErrand(server, w.players[i % n], i == 0 ? 'worker' : 'fisher')
  assert.strictEqual(w.state().t, ctx.FND.trust)
  ctx.fndAccept(server, a)
  assert.strictEqual(ctx.fndStage(w.state()), 'tasks')
  assert.deepStrictEqual(w.finds, ['caladan_keep'], 'the capital by its structure')
  // three tasks at once: food in two goes by two people, a clue, the gate, in any order
  a.inv['minecraft:bread'] = 10; ctx.fndGive(server, a)
  assert.strictEqual(w.state().b, 10)
  const folk = i => ({ kind: 'fisher', uuid: 'folk' + i })
  assert(ctx.fndClue(server, a, folk(1)))
  assert(!ctx.fndClue(server, a, folk(1)), 'the same person says it once')
  assert(!ctx.fndClue(server, a, { kind: 'worker', uuid: 'x' }))
  w.sec(5)
  assert.strictEqual(w.state().h, 0, 'nobody at the castle: no time counted')
  w.players.forEach(p => { p.x = 500; p.z = 500 })
  w.sec(ctx.FND.hold + 5)
  const gate = w.soldiers.filter(e => e.tag.startsWith('fnd_g_')).length
  assert.strictEqual(gate, 3 * (2 + n - 1), 'three waves, one more for each friend: ' + gate)
  assert(!ctx.fndHeld(w.state()), 'not held while theirs stand')
  w.soldiers.length = 0
  w.sec(ctx.FND.calm + 1)
  assert(ctx.fndHeld(w.state()), 'gate held')
  last.inv['minecraft:bread'] = 20; last.inv['minecraft:cooked_cod'] = 8; ctx.fndGive(server, last)
  assert.strictEqual(last.inv['minecraft:bread'], 20 - (ctx.FND.bread - 10), 'only what is wanted is taken')
  assert.strictEqual(ctx.fndStage(w.state()), 'tasks')
  ctx.fndClue(server, last, folk(2)); ctx.fndClue(server, a, folk(3))
  assert.strictEqual(ctx.fndStage(w.state()), 'cache')
  // the cache: guards come when the team does, and it is taken when none stands
  const at = w.state().cache
  w.players.forEach(p => { p.x = at.x; p.z = at.z })
  w.sec(2)
  assert.strictEqual(w.soldiers.length, 4 + 2 * (n - 1), 'guards: ' + w.soldiers.length)
  // the cache is seen: leaves cleared, a barrel, the Harkonnen banner and a signal fire; the guards stand back
  const ran = part => w.ran.filter(c => c.indexOf(part) >= 0).length
  assert(ran('replace #minecraft:leaves') && ran('barrel') && ran('dune:maison_harkonnen_toile') && ran('campfire[lit=true'), 'marker')
  assert(w.spots.some(a => a[0] === 4 && a[1] === 11), 'guards set around the marker')
  w.sec(10)
  assert.strictEqual(ctx.fndStage(w.state()), 'cache')
  w.soldiers.length = 0
  w.sec(ctx.FND.calm + 1)
  assert.strictEqual(ctx.fndStage(w.state()), 'buy')
  assert(ran('campfire[lit=false'), 'the fire is put out')
  // the title
  a.inv['dune:solari'] = ctx.FND.price - 1; ctx.fndBuy(server, a)
  assert.strictEqual(w.state().r, 0, 'not without the price')
  a.inv['dune:solari'] = ctx.FND.price + 5; ctx.fndBuy(server, a)
  assert.strictEqual(a.inv['dune:solari'], 5)
  assert.strictEqual(a.inv[HALL], 2, 'the hall of the title and the one kept back')
  assert.strictEqual(a.inv[TOOL], 1, 'the build tool with the title')
  ctx.fndBuy(server, a); ctx.fndTool(server, a)
  assert.strictEqual(a.inv[TOOL], 1, 'given once')
  assert(w.players.every(p => p.persistentData.getBoolean('dune_found_done')), 'the right for the whole team')
  stopped = false
  w.placed({ player: a, cancel: () => { stopped = true } })
  w.sec(2)
  assert(!stopped && a.inv[HALL] === 2, 'free afterwards')
}
chain(['a'])
chain(['a', 'b', 'c', 'd', 'e'])

// no second build tool for who has one already
const owns = world(['a'])
owns.players[0].inv[TOOL] = 1
owns.ctx.fndTool(owns.server, owns.players[0])
assert.strictEqual(owns.players[0].inv[TOOL], 1)
// a fisher has something to ask as long as the card asks for trust, then the usual draw
const keen = world(['a'])
keen.ctx.fndOath(keen.players[0], 'atreides')
assert(keen.ctx.fndWants(keen.server, keen.players[0]))
keen.put('team-0001', { t: keen.ctx.FND.trust })
assert(!keen.ctx.fndWants(keen.server, keen.players[0]))

// the other Houses, a player of a running world and one who owns a colony keep the old way
const w = world(['old', 'har', 'own'], ['own-uuid-0000'])
w.ctx.fndOath(w.players[1], 'harkonnen')
w.ctx.fndOath(w.players[2], 'atreides')
w.players.forEach(p => { p.inv[HALL] = 1 })
w.sec(3)
assert(w.players.every(p => p.inv[HALL] === 1), 'old way kept')
assert(!w.said.length, 'nothing said to them: ' + w.said)
// the requests closed by somebody: nobody is held up, whether they swore before or after
const shut = world(['late', 'soon'])
shut.ctx.fndOath(shut.players[0], 'atreides')
shut.players[0].inv[HALL] = 1
shut.sec(2)
assert.strictEqual(shut.players[0].inv[HALL], 0)
shut.keys.push('dune_errands') // present and false: closed
shut.sec(2)
assert.strictEqual(shut.players[0].inv[HALL], 1, 'the hall is handed back')
shut.ctx.fndOath(shut.players[1], 'atreides')
assert(!shut.players[1].persistentData.getBoolean('dune_found_due'), 'nothing asked while closed')
// open again: a player freed stays free
shut.server.persistentData.putBoolean('dune_errands', true)
shut.sec(2)
assert.strictEqual(shut.players[0].inv[HALL], 1)
// B1: four fishers at the port, no second set after a restart or an unloaded zone
const port = world(['a'])
port.ctx.fndFolk(port.server, 'caladan', port.port)
const born = () => port.ran.filter(c => c.indexOf('summon') >= 0).length
assert.strictEqual(born(), 4)
port.ctx.fndFolk(port.server, 'caladan', port.port)
assert.strictEqual(born(), 4, 'all there: none added')
port.ran.splice(port.ran.findIndex(c => c.indexOf('summon') >= 0 && c.indexOf('port_fisher_2') >= 0), 1) // one gone
port.ctx.fndFolk(port.server, 'caladan', port.port)
assert.strictEqual(born(), 4, 'the missing one only')
assert(port.ran.filter(c => c.indexOf('kill @e') >= 0 && c.indexOf('port_fisher_2') >= 0).length === 2, 'cleared before he is set again')

// B2: no ground for a guard anywhere: other caches, the port, then it is theirs; said every time
const dry = world(['a'])
dry.ctx.fndOath(dry.players[0], 'atreides')
const done3 = { m: 1, t: 4, b: 16, c: 8, k: ['1', '2', '3'], h: 120, q: 3, keep: { x: 500, z: 500 }, cache: { x: 0, z: 0 } }
dry.put('team-0001', done3)
dry.noSpot = () => true
for (let i = 0; i < 40; i++) {
  const at = dry.state().cache
  dry.players[0].x = at.x; dry.players[0].z = at.z
  dry.sec(1)
  if (dry.state().a) break
}
assert.strictEqual(dry.state().a, 1, 'never a dead end')
assert.strictEqual(dry.heard('a', 'found.cache_moved'), 3)
assert.strictEqual(dry.heard('a', 'found.cache_free'), 1)
assert.strictEqual(dry.ctx.fndStage(dry.state()), 'buy')
// the cache is never in the town around the castle, whichever way it turned: for each turn a draw inside its box is
// refused and one just past it is kept (keep is the middle of the castle)
const draw = at => { let n = 0; dry.ctx.opsAround = () => n++ ? { x: 500, z: 716 } : { x: 500 + at[0], z: 500 + at[1] }; return dry.ctx.fndDry(dry.server, { x: 500, z: 500 }) }
for (const [inside, outside] of [[[150, 190], [150, 197]], [[-190, 150], [-197, 150]], [[-150, -190], [-150, -197]], [[190, -150], [197, -150]]]) {
  assert.deepStrictEqual({ ...draw(inside) }, { x: 500, z: 716 }, 'in the town: ' + inside)
  assert.deepStrictEqual({ ...draw(outside) }, { x: 500 + outside[0], z: 500 + outside[1] }, 'out of the town: ' + outside)
}
// nothing but the town is ever drawn: still out of it
dry.ctx.opsAround = () => ({ x: 600, z: 500 })
assert.deepStrictEqual({ ...dry.ctx.fndDry(dry.server, { x: 500, z: 500 }) }, { x: 500, z: 715 })

// C2: on a tower nobody can be sent: told to come down, then the wave comes to the ground and the count goes on
const tower = world(['a'])
tower.ctx.fndOath(tower.players[0], 'atreides')
tower.put('team-0001', { m: 1, t: 4, keep: { x: 500, z: 500 } })
tower.players[0].x = 535; tower.players[0].z = 535; tower.players[0].y = 120
tower.noSpot = from => from.y > 90
tower.sec(70)
assert(tower.heard('a', 'found.gate_down') >= 1, 'told what to do')
assert(tower.state().h > 0 && tower.soldiers.length > 0, 'the count goes on')
// and a soldier out of reach is brought, then leaves: the gate is held in the end
for (let i = 0; i < 400 && tower.state().h < tower.ctx.FND.hold; i++) tower.sec(1)
assert.strictEqual(tower.state().h, tower.ctx.FND.hold, 'the time is counted to the end')
tower.players[0].y = 64
tower.sec(200)
assert(tower.cmds.some(c => /^tp /.test(c)), 'brought to the player')
assert(tower.heard('a', 'found.gate_left') >= 1)
assert(tower.ctx.fndHeld(tower.state()), 'held at last')

// C3: forming, joining and leaving a team keeps the work; the most advanced wins
const join = world(['a', 'b'])
join.players.forEach(p => join.ctx.fndOath(p, 'atreides'))
join.teams['a-uuid-0000'] = 'alone-a-0'; join.teams['b-uuid-0000'] = 'alone-b-0'
join.sec(1)
join.put('alone-a-0', { m: 1, t: 4, b: 16, c: 2, k: ['x'], h: 30, keep: { x: 500, z: 500 } })
join.put('alone-b-0', { t: 2, c: 5, k: ['y'] })
join.teams['a-uuid-0000'] = 'alone-b-0'
join.sec(1)
let st = join.state('alone-b-0')
assert.deepStrictEqual([st.m, st.t, st.b, st.c, st.k.length, st.h], [1, 4, 16, 5, 2, 30], JSON.stringify(st))
join.teams['a-uuid-0000'] = 'new-team'
join.sec(1)
assert.strictEqual(join.state('new-team').b, 16, 'carried away with the player')

// C4: a title is kept by who earned it; a second in a titled team gives nothing
const guest = world(['holder', 'guest'])
guest.players.forEach(p => guest.ctx.fndOath(p, 'atreides'))
guest.teams['guest-uuid-0000'] = 'other-00'
guest.sec(1)
guest.put('team-0001', { m: 1, a: 1, t: 4, b: 16, c: 8, k: ['1', '2', '3'], h: 120, q: 3 })
guest.players[0].inv['dune:solari'] = 60
guest.ctx.fndBuy(guest.server, guest.players[0])
const due = p => p.persistentData.getBoolean('dune_found_due') && !p.persistentData.getBoolean('dune_found_done')
assert(!due(guest.players[0]) && due(guest.players[1]))
guest.teams['guest-uuid-0000'] = 'team-0001'
guest.sec(2)
assert(due(guest.players[1]), 'may while in the team, no more')
let stop = false
guest.placed({ player: guest.players[1], cancel: () => { stop = true } })
assert(!stop, 'a member of a titled team may found')
guest.teams['guest-uuid-0000'] = 'other-00'
guest.sec(2)
guest.placed({ player: guest.players[1], cancel: () => { stop = true } })
assert(stop && due(guest.players[1]), 'nothing kept on leaving')
assert(!due(guest.players[0]), 'the holder is never stopped')
// a colony founded on a hall somebody else set down: given up while just born, left alone once it lives
guest.colonies.push(colony('guest-uuid-0000', 0, 1))
guest.sec(1)
assert.strictEqual(guest.deleted.length, 1, 'refused')
assert.strictEqual(guest.hall, 'hall', 'the town hall set down stays')
assert(guest.heard('guest', 'found.not_yet') === 1)
guest.colonies.push(colony('guest-uuid-0000', 4, 2), colony('holder-uuid-0000', 0, 1))
guest.sec(2)
assert.strictEqual(guest.deleted.length, 1, 'a living colony and a holder\'s are left alone')
assert(!due(guest.players[1]))
// an operator founds for a player who is still asked: not given up
const op = world(['a'])
const boss = op.players[0]
op.ctx.fndOath(boss, 'atreides')
const mine = colony(boss.uuid, 0, 1)
Object.assign(op.ctx, { duneMaison: () => 'none', DUNE_DRAPEAUX: {}, duneStyleMaison: () => true, console: { error: e => { throw new Error(e) } } })
const cols = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_colonies.js'), 'utf8')
vm.runInContext(cols.slice(cols.indexOf('function duneFonderColonie'), cols.indexOf('function duneReparerHutte')), op.ctx)
op.ctx.Java = { loadClass: () => ({ getInstance: () => ({ createColony: () => { op.colonies.push(mine); return Object.assign(mine, { getServerBuildingManager: () => ({ addNewBuilding: () => {}, getBuildings: () => ({ size: () => 1 }) }) }) } }), hasPack: () => true, getStructurePack: () => null }) }
const src1 = { server: op.server, level: { getBlockEntity: () => ({ setStructurePack: () => {} }) }, playerOrException: boss, sendSuccess: () => {}, sendFailure: () => { throw new Error('refused') } }
assert.strictEqual(op.ctx.duneFonderColonie({ source: src1 }, { x: 0, y: 64, z: 0 }, 'p', 'n'), 1)
op.sec(3)
assert.strictEqual(op.deleted.length, 0, 'the operator\'s colony stands')
console.log('found: ok')
