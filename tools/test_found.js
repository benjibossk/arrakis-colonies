// The right to found a colony, House Atreides (dune_found.js, docs/FOUNDING_RIGHT.md): the whole chain played
// against a small stand-in for the game, alone and with four friends, and what it must never do.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const src = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_found.js'), 'utf8')
const HALL = 'minecolonies:blockhuttownhall'

function world(names, owned) {
  const w = { players: [], soldiers: [], keys: [], saved: {}, said: [], events: {}, cmds: {}, finds: [] }
  const data = () => { const m = {}; return { getBoolean: k => !!m[k], putBoolean: (k, v) => { m[k] = v }, getInt: k => m[k] || 0, putInt: (k, v) => { m[k] = v }, getString: k => m[k] || '', putString: (k, v) => { m[k] = v } } }
  const level = { dimension: 'dune:caladan', getHeight: () => 64, getEntities: () => w.soldiers, getUncachedNoiseBiome: () => ({ getRegisteredName: () => 'dune:caladan_coast' }) }
  names.forEach(n => {
    const p = { uuid: n + '-uuid-0000', username: n, x: 0, y: 64, z: 0, level: level, inv: {}, persistentData: data(), isAlive: () => true }
    p.tell = t => w.said.push(n + ' ' + t.key)
    w.players.push(p)
  })
  const server = w.server = {
    persistentData: Object.assign(data(), { contains: k => w.keys.indexOf(k) >= 0 }), getLevel: () => level,
    runCommandSilent: c => {
      let m = /^clear (\S+) (\S+) (\d+)$/.exec(c)
      assert(m, 'unexpected command ' + c)
      const p = w.players.find(q => q.username === m[1])
      assert((p.inv[m[2]] || 0) >= +m[3], 'takes more than held')
      p.inv[m[2]] -= +m[3]
    }
  }
  const team = w.players.map(p => p.uuid)
  w.players.forEach(p => { p.server = server })
  const ctx = {
    FactionTeams: { api: () => ({ isManagerLoaded: () => true, getManager: () => ({ getTeamForPlayerID: () => ({ isPresent: () => true, get: () => ({ getId: () => 'team-0001', getMembers: () => team }) }) }) }) },
    Java: { loadClass: () => ({ getInstance: () => ({ getAllColonies: () => (owned || []).map(u => ({ getPermissions: () => ({ getOwner: () => u }) })) }) }) },
    TR: key => ({ key, color: () => ({ key }) }),
    joueurs: () => w.players.slice(), playerNamed: (s, n) => w.players.find(p => p.username === n),
    dvGive: (s, p, what, n) => { p.inv[what] = (p.inv[what] || 0) + n }, dvCount: (p, id) => p.inv[id] || 0,
    dvButton: (key, color, cmd) => ({ key, cmd }), dvTellraw: () => {},
    errKind: en => en.kind, errSay: () => {}, errSpot: (lv, from) => ({ x: from.x + 10, y: 64, z: from.z }),
    opsFind: (s, name) => { w.finds.push(name); return name === 'caladan_keep' ? { x: 500, z: 500 } : null },
    opsAround: (s, d, x, z, near) => ({ x: x + near, z: z }),
    opsCmd: (s, dim, cmd) => { const m = /"(fnd_[a-z]_[\w-]+)"/.exec(cmd); w.soldiers.push({ tag: m[1] }) },
    opsSoldiers: (s, d, tag) => w.soldiers.filter(e => e.tag === tag),
    garde: (f, pos, tags) => { assert(f === 'harkonnen'); return 'summon ' + pos + tags },
    CampHeightmap: {}, smugNear: () => true,
    ServerEvents: { tick: f => { w.tick = f }, commandRegistry: () => {} },
    BlockEvents: { placed: (id, f) => { w.placed = f } }, ItemEvents: { entityInteracted: f => { w.clicked = f } }
  }
  vm.createContext(ctx)
  vm.runInContext(src + '\nthis.FND = FND; this.fndStage = fndStage; this.fndState = fndState; this.fndHeld = fndHeld', ctx)
  w.ctx = ctx
  w.sec = n => { for (let i = 0; i < n * 20; i++) w.tick({ server }) }
  w.state = () => ctx.fndState(server, 'team-0001')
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
  w.sec(10)
  assert.strictEqual(ctx.fndStage(w.state()), 'cache')
  w.soldiers.length = 0
  w.sec(ctx.FND.calm + 1)
  assert.strictEqual(ctx.fndStage(w.state()), 'buy')
  // the title
  a.inv['dune:solari'] = ctx.FND.price - 1; ctx.fndBuy(server, a)
  assert.strictEqual(w.state().r, 0, 'not without the price')
  a.inv['dune:solari'] = ctx.FND.price + 5; ctx.fndBuy(server, a)
  assert.strictEqual(a.inv['dune:solari'], 5)
  assert.strictEqual(a.inv[HALL], 2, 'the hall of the title and the one kept back')
  assert(w.players.every(p => p.persistentData.getBoolean('dune_found_done')), 'the right for the whole team')
  stopped = false
  w.placed({ player: a, cancel: () => { stopped = true } })
  w.sec(2)
  assert(!stopped && a.inv[HALL] === 2, 'free afterwards')
}
chain(['a'])
chain(['a', 'b', 'c', 'd', 'e'])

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
console.log('found: ok')
