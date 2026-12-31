// Prisoner, not dead: the rules (dune_prisoner_engine.js), then the game script played against a fake server
// with players who carry things. In every scene the things are either on the player or dropped once by a real
// death: never lost, never doubled. Last, faults put in on purpose: each must be caught.
// Run: node tools/test_prisoner.js
const fs = require('fs')
const path = require('path')
const vm = require('vm')
const assert = require('assert')

const root = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const read = f => fs.readFileSync(path.join(root, f), 'utf8')
const ENGINE = read('dune_prisoner_engine.js')
const GAME = read('dune_prisoner.js')
const PACK = ['minecraft:diamond 3', 'dune:krys 1', 'dune:solari 250']

function engine(source) {
  const box = vm.createContext({})
  vm.runInContext(source, box)
  return vm.runInContext('({ PRI_RULES, priEligible, priChoose, priRecord, priRound, priStep, priGuards, priRescueStep, priInCell, priAtStone, PRI_BOX, priBoxPlaces, priPack, priUnpack })', box)
}

// ---------------- rules ----------------
const hit = extra => Object.assign({ foe: 'dune_creatures:sardaukar', damage: 10, health: 8, totem: false, away: false, busy: false, gameMode: 'survival' }, extra)
// digs whenever `when` says so; returns [how it ended, seconds]
function stay(E, when) {
  let rec = E.priRecord()
  rec.told = true
  for (let t = 0; t < 5000; t++) {
    let out = E.priStep(rec, when(E.priRound(rec.served)), false)
    if (out == 'dug' || out == 'time') return [out, t + 1]
  }
  return ['never', 5000]
}
const RULES = {
  who_may_surrender: E => {
    assert(E.priEligible(true, hit()) && E.priEligible(true, hit({ foe: 'dune_creatures:harkonnen_rifleman' })))
    assert(!E.priEligible(false, hit()), 'closed')
    for (const no of [{ foe: 'dune_creatures:brigand' }, { foe: 'minecraft:zombie' }, { damage: 7 }, { totem: true }, { away: true }, { busy: true }, { gameMode: 'creative' }])
      assert(!E.priEligible(true, hit(no)), JSON.stringify(no))
  },
  silence_is_death: E => {
    assert.strictEqual(E.priChoose(10, ''), 'wait')
    assert.strictEqual(E.priChoose(0, ''), 'die')
    assert.strictEqual(E.priChoose(10, 'die'), 'die')
    assert.strictEqual(E.priChoose(10, 'yield'), 'yield')
  },
  alone_in_5_to_10_minutes: E => {
    let good = stay(E, phase => phase != 'near')
    assert.strictEqual(good[0], 'dug')
    assert(good[1] >= 290 && good[1] <= 420, 'careful digger: ' + good[1])
    let careless = stay(E, () => true)
    assert(careless[1] <= 600 && careless[1] > good[1], 'careless digger: ' + careless[1])
    assert.deepStrictEqual(stay(E, () => false), ['time', 600])
  },
  nothing_without_the_fremen: E => {
    let rec = E.priRecord()
    for (let t = 0; t < 30; t++) E.priStep(rec, true, false)
    assert.strictEqual(rec.work, 0)
  },
  seen_costs_once: E => {
    let rec = Object.assign(E.priRecord(), { told: true }), seen = 0
    for (let t = 0; t < 52; t++) if (E.priStep(rec, true, false) == 'caught') seen++
    assert.strictEqual(seen, 1)
    assert(rec.work >= 0 && rec.work < 40)
  },
  rescue: E => {
    assert(E.priGuards(1) < E.priGuards(3) && E.priGuards(20) == E.PRI_RULES.guardsMax)
    let r = { idle: 0 }
    assert.strictEqual(E.priRescueStep(r, 1, 2), '')
    assert.strictEqual(E.priRescueStep(r, 1, 0), 'freed')
    let gone = []
    for (let t = 0; t < 30; t++) gone.push(E.priRescueStep(r, 0, 2))
    assert.strictEqual(gone.indexOf('lapsed'), 29)
  },
  ground_kept_whole: E => {
    const places = E.priBoxPlaces(), states = places.map((at, i) => i % 7 == 3 ? 'minecraft:oak_log[axis=x]' : at[1] < 0 ? 'minecraft:sandstone' : 'minecraft:air')
    const back = {}
    for (const l of E.priUnpack(E.priPack(states))) for (let x = l[0]; x <= l[1]; x++) back[[x, l[2], l[3]]] = l[4]
    places.forEach((at, i) => assert.strictEqual(back[at], states[i]))
    assert.strictEqual(Object.keys(back).length, places.length)
    assert(JSON.stringify(E.priPack(places.map((a, i) => 'b' + i % 3))).length < 20000, 'too big to save')
  },
  cell_bounds: E => {
    let c = { x: 100, y: 70, z: -40 }
    assert(E.priInCell(c, 102.5, 71, -37.5) && !E.priInCell(c, 105.5, 71, -37.5) && !E.priInCell(c, 102.5, 71, -35.5))
    assert(E.priAtStone(c, 101.5, 71, -38.5) && !E.priAtStone(c, 104.5, 71, -37.5))
  }
}

// ---------------- the game script against a fake server ----------------
const EXIT = {}
function world(game, engineSource) {
  const on = {}, hears = name => (a, b) => { (on[name] = on[name] || []).push(b || a) }
  const stored = {}, commands = [], later = [], entities = [], players = [], ground = []
  // the land: sand over stone up to y 69, a log with a state, air above
  const blocks = {}
  const natural = (x, y, z) => y >= 70 ? 'minecraft:air' : (x + z) % 5 == 0 && y == 69 ? 'minecraft:oak_log[axis=x]' : y > 67 ? 'minecraft:sand' : 'minecraft:sandstone'
  const blockAt = (x, y, z) => blocks[[x, y, z]] || natural(x, y, z)
  const stateOf = text => ({ toString: () => text.replace(/^([^\[]+)/, 'Block{$1}') })
  const data = () => {
    const m = {}
    return { getBoolean: k => !!m[k], putBoolean: (k, v) => { m[k] = v }, getInt: k => m[k] | 0, putInt: (k, v) => { m[k] = v }, putString: (k, v) => { m[k] = v }, getString: k => m[k] || '', contains: k => k in m }
  }
  const s = {
    tickCount: 11, persistentData: data(), players: { forEach: f => players.filter(p => p.online).forEach(f) },
    getLevel: () => ({ getEntities: () => entities.filter(en => en.alive), getBlockState: at => stateOf(blockAt(at.x, at.y, at.z)) }),
    runCommandSilent: cmd => {
      commands.push(cmd)
      let m
      if ((m = cmd.match(/ run fill (\S+) (\S+) (\S+) (\S+) (\S+) (\S+) (\S+)$/)))
        for (let x = +m[1]; x <= +m[4]; x++) for (let y = +m[2]; y <= +m[5]; y++) for (let z = +m[3]; z <= +m[6]; z++) blocks[[x, y, z]] = m[7]
      if ((m = cmd.match(/^gamemode (\w+) (\w+)$/))) players.find(p => p.username == m[2]).mode = m[1]
      if ((m = cmd.match(/ run tp (\w+) (\S+) (\S+) (\S+)/))) Object.assign(players.find(p => p.username == m[1]), { x: +m[2], y: +m[3], z: +m[4], dim: 'dune:arrakis' })
      if (/ run summon .*dune_pri_guard/.test(cmd)) entities.push({ alive: true, tags: { contains: t => t == 'dune_pri_guard' }, isAlive() { return this.alive } })
      if (/kill @e\[tag=dune_pri_guard\]/.test(cmd)) entities.forEach(en => { en.alive = false })
    },
    scheduleInTicks: (n, f) => later.push(f)
  }
  const fire = (name, e) => {
    let cancelled = false
    e.cancel = () => { cancelled = true; throw EXIT }
    try { (on[name] || []).forEach(f => f(e)) } catch (err) { if (err !== EXIT) throw err }
    return cancelled
  }
  function player(name, x, z) {
    const p = {
      username: name, uuid: 'id-' + name, server: s, online: true, alive: true, health: 20, mode: 'survival', x: x || 0, y: 71, z: z || 0, dim: 'dune:arrakis',
      crouch: false, deaths: 0, told: [], pack: PACK.slice(), persistentData: data(), invulnerableTime: 0,
      mainHandItem: { id: 'minecraft:air' }, offHandItem: { id: 'minecraft:air' },
      get level() { return { dimension: p.dim } },
      get inventory() { throw new Error('the script reads or writes the inventory') },
      isPlayer: () => true, isAlive: () => p.alive, isCreative: () => p.mode == 'creative', isSpectator: () => p.mode == 'spectator',
      isCrouching: () => p.crouch, isPassenger: () => false, getAbsorptionAmount: () => 0, setHealth: h => { p.health = h },
      tell: t => p.told.push(t),
      attack: (source, damage) => {
        const e = { entity: p, source: source, damage: damage }
        if (fire('beforeHurt', e)) return
        if (p.offHandItem.id == 'minecraft:totem_of_undying' && source.getType() != 'genericKill') { p.offHandItem = { id: 'minecraft:air' }; p.saved = true; return }
        p.health -= damage
        if (p.health <= 0 && p.alive) die()
      },
      kill: () => p.attack(source('genericKill', null), 1e9)
    }
    const die = () => {
      p.alive = false
      p.deaths++
      ground.push.apply(ground, p.pack.splice(0))
      fire('death', { server: s, entity: p })
    }
    players.push(p)
    return p
  }
  const source = (msg, type) => ({ getType: () => msg, actual: type ? { type: type, isPlayer: () => false } : null })
  const text = () => ({ color() { return this }, append() { return this } })
  const literal = name => {
    const node = { name: name, kids: {}, run: null, then(k) { this.kids[k.name] = k; return this }, executes(f) { this.run = f; return this }, requires() { return this } }
    return node
  }
  let root_cmd = null
  const box = vm.createContext({
    console: console, Math: Math,
    EntityEvents: { beforeHurt: hears('beforeHurt'), death: hears('death') },
    PlayerEvents: { loggedIn: hears('loggedIn'), loggedOut: hears('loggedOut'), respawned: hears('respawned') },
    ServerEvents: { tick: hears('tick'), loaded: hears('loaded'), commandRegistry: hears('commandRegistry') },
    ItemEvents: { entityInteracted: hears('interact') },
    BlockEvents: { rightClicked: (id, f) => { assert.strictEqual(id, 'minecraft:iron_bars'); hears('bars')(f) } },
    frontJson: (sv, k, d) => stored[k] ? JSON.parse(stored[k]) : d,
    frontKeep: (sv, k, v) => { stored[k] = JSON.stringify(v) },
    frontId: p => p.uuid, frontOnline: (sv, id) => players.find(p => p.online && p.uuid == id) || null,
    frontHigh: () => 70, cityPos: () => ({ x: 1000, z: 2000 }),
    joueurs: () => players.filter(p => p.online), playerNamed: (sv, n) => players.find(p => p.online && p.username == n) || null,
    $Pos: function (x, y, z) { this.x = x; this.y = y; this.z = z },
    TR: (k) => Object.assign(text(), { key: k }), TO: k => ({ translate: k }), TJ: k => JSON.stringify({ translate: k }),
    Text: { of: text }, dvButton: (k, c, cmd) => ({ key: k, command: cmd }), dvTellraw: () => {}
  })
  vm.runInContext(engineSource || ENGINE, box)
  vm.runInContext(game, box)
  fire('commandRegistry', { commands: { literal: literal }, arguments: {}, register: c => { root_cmd = c } })
  const w = {
    s: s, ground: ground, entities: entities, commands: commands, player: player,
    command: (name, p) => { root_cmd.kids[name].run({ source: { server: s, player: p, sendSystemMessage: () => {} } }); w.flush() },
    flush: () => { while (later.length) later.shift()() },
    seconds: n => { for (let i = 0; i < n; i++) { fire('tick', { server: s }); w.flush() } },
    blow: (p, type, damage) => fire('beforeHurt', { entity: p, source: source('mob', type || 'dune_creatures:harkonnen_trooper'), damage: damage == null ? 50 : damage }),
    talk: (p, who) => fire('interact', { server: s, player: p, hand: 'MAIN_HAND', target: { type: 'easy_npc:humanoid', tags: { contains: t => t == 'dune_pri_npc' || t == 'dune_pri_' + who } } }),
    touch: (p, x, y, z, hand) => fire('bars', { server: s, player: p, hand: hand || 'MAIN_HAND', block: { x: x, y: y, z: z, level: { dimension: 'dune:arrakis' } } }),
    respawn: p => { fire('respawned', { server: s, player: p }); w.flush() },
    leave: p => { fire('loggedOut', { server: s, player: p }); p.online = false },
    join: p => { p.online = true; fire('loggedIn', { server: s, player: p }); w.flush(); w.seconds(1) },
    // a clean stop sends everyone out first; a crash does not
    restart: () => { players.filter(p => p.online).forEach(p => { fire('loggedOut', { server: s, player: p }); p.online = false }); fire('loaded', { server: s }) },
    // every block of the box differs from the land as it was
    scars: () => {
      const c = JSON.parse(stored.dune_prisoner).cell
      let n = 0
      for (let x = c.x; x <= c.x + 10; x++) for (let y = c.y - 4; y <= c.y + 4; y++) for (let z = c.z; z <= c.z + 9; z++)
        if (blockAt(x, y, z) != natural(x, y, z)) n++
      return n
    },
    crash: () => { players.forEach(p => { p.online = false }); fire('loaded', { server: s }) },
    record: p => JSON.parse(stored.dune_prisoner).held[p.uuid],
    held: () => Object.keys((stored.dune_prisoner ? JSON.parse(stored.dune_prisoner) : { held: {} }).held),
    cell: () => JSON.parse(stored.dune_prisoner).cell
  }
  return w
}

// the things are all there, on the player or (after a real death) on the ground, and nowhere twice
function whole(w, ...ps) {
  for (const p of ps) assert.deepStrictEqual(p.pack, p.deaths ? [] : PACK, p.username + ' lost or gained things')
  assert.strictEqual(w.ground.length, PACK.length * ps.filter(p => p.deaths).length, 'things on the ground')
  for (const cmd of w.commands) assert(!/^(clear|give|item|loot) |run (clear|give|item|loot) |data (merge|modify) entity (ann|bob)\b/.test(cmd), 'touches things: ' + cmd)
}
function prison(w) {
  const p = w.player('ann')
  w.command('on', null)
  assert(w.blow(p), 'the blow is held back')
  w.command('yield', p)
  w.seconds(2)
  assert.strictEqual(p.mode, 'adventure')
  assert.deepStrictEqual(w.held(), [p.uuid])
  assert(p.alive && p.deaths == 0)
  return p
}
function down(w) {
  const p = w.player('ann')
  w.command('on', null)
  assert(w.blow(p))
  return p
}
const free = (w, p) => {
  assert.strictEqual(p.mode, 'survival', 'gamemode given back')
  assert(!p.persistentData.getBoolean('pri_held') && w.held().length == 0, 'still held')
}

const SCENES = {
  closed_by_default: W => {
    let w = W(), p = w.player('ann')
    assert(!w.blow(p))
    w.seconds(3)
    assert(w.commands.length == 0 && p.told.length == 0)
  },
  silence_and_die_are_the_normal_death: W => {
    for (const click of [false, true]) {
      let w = W(), p = w.player('ann')
      w.command('on', null)
      assert(w.blow(p))
      assert(w.blow(p), 'nothing more hurts while the choice is open')
      if (click) w.command('die', p)
      else w.seconds(19)
      if (!click) { assert(p.alive); w.seconds(1) }
      assert(!p.alive && p.deaths == 1)
      w.command('yield', p)
      w.seconds(30)
      assert(p.deaths == 1 && w.held().length == 0 && p.mode == 'survival')
      whole(w, p)
    }
  },
  cell_then_dug_out: W => {
    let w = W(), p = prison(w), c = w.cell()
    w.command('yield', p)
    w.command('die', p)
    assert(w.blow(p, 'dune_creatures:sardaukar'), 'nothing hurts in the cell')
    w.seconds(5)
    assert(p.alive && p.deaths == 0)
    w.talk(p, 'fremen')
    Object.assign(p, { x: c.x + 500, z: c.z })
    w.seconds(1)
    assert(Math.abs(p.x - c.x) < 6, 'put back in the cell')
    Object.assign(p, { x: c.x + 1.5, y: c.y + 1, z: c.z + 1.5, crouch: true })
    let t = 0
    while (w.held().length && t < 700) {
      w.seconds(1)
      t++
      // stands up while the jailer is at the bars, as the bar on screen says
      p.crouch = !/pri\.bar\.near/.test(w.commands.filter(cmd => / actionbar /.test(cmd)).pop())
    }
    free(w, p)
    assert(t > 240 && t <= 600, 'dug out after ' + t)
    assert(p.told.some(m => m.key == 'pri.free.dug'), 'told the stone gave way')
    whole(w, p)
  },
  the_fremen_hears_through_the_bars: W => {
    const w = W(), p = prison(w), c = w.cell(), free = w.player('Free', c.x + 5, c.z + 9)
    const plans = q => q.told.filter(m => m.key == 'pri.name.fremen').length
    assert(!w.touch(p, c.x + 3, c.y + 2, c.z + 4), 'the front bars are only bars')
    assert(!w.touch(p, c.x + 5, c.y + 2, c.z + 2, 'OFF_HAND'), 'one hand, one answer')
    assert(!w.touch(p, c.x + 55, c.y + 2, c.z + 2), 'bars elsewhere stay bars')
    assert(!w.touch(free, c.x + 5, c.y + 2, c.z + 2), 'only a prisoner')
    assert.strictEqual(plans(p) + plans(free), 0)
    assert(w.touch(p, c.x + 5, c.y + 2, c.z + 2), 'the click is taken')
    assert.strictEqual(plans(p), 1, 'the plan is told')
    assert(w.record(p).told, 'and kept')
  },
  thrown_out_at_the_limit: W => {
    let w = W(), p = prison(w)
    w.seconds(596)
    assert.strictEqual(w.held().length, 1)
    w.seconds(5)
    free(w, p)
    whole(w, p)
  },
  leaving_frees: W => {
    let w = W(), p = prison(w)
    w.leave(p)
    w.seconds(5)
    w.join(p)
    free(w, p)
    assert(!w.blow(p, 'minecraft:zombie'), 'a free player is hurt again')
    whole(w, p)
  },
  restart_frees: W => {
    let w = W(), p = prison(w)
    w.restart()
    w.join(p)
    free(w, p)
    whole(w, p)
  },
  leaving_while_down_is_death: W => {
    let w = W(), p = down(w)
    w.leave(p)
    w.seconds(30)
    assert(p.alive && p.deaths == 0, 'no death on leaving')
    w.join(p)
    assert(p.told.some(m => m.key == 'pri.left'), 'told why')
    w.seconds(2)
    assert(p.alive, 'not before the arrival shield is gone')
    w.command('yield', p)
    w.seconds(10)
    assert(!p.alive && p.deaths == 1 && !p.persistentData.getBoolean('pri_down') && w.held().length == 0)
    whole(w, p)
    p.alive = true
    w.respawn(p)
    w.leave(p)
    w.join(p)
    w.seconds(30)
    assert(p.deaths == 1, 'paid once')
  },
  double_reconnect: W => {
    let w = W(), p = down(w)
    for (let i = 0; i < 3; i++) {
      w.leave(p)
      w.join(p)
      assert(p.alive)
      assert(!w.blow(p), 'a death owed is not held back again')
    }
    w.seconds(30)
    assert(p.deaths == 1)
    whole(w, p)
  },
  totem_taken_on_return_is_not_wasted: W => {
    let w = W(), p = down(w)
    w.leave(p)
    w.join(p)
    p.offHandItem = { id: 'minecraft:totem_of_undying' }
    w.seconds(10)
    assert(p.saved && p.alive && p.deaths == 0, 'the totem saves, as for any blow')
  },
  server_stop_is_alive: W => {
    for (const how of ['restart', 'crash']) {
      let w = W(), p = down(w)
      w[how]()
      w.join(p)
      w.seconds(30)
      assert(p.alive && p.deaths == 0 && !p.persistentData.getBoolean('pri_down'), how)
      assert(w.blow(p), 'asked again afterwards')
      whole(w, p)
    }
    let w = W(), p = down(w)
    w.leave(p)
    w.join(p)
    w.restart()
    w.join(p)
    w.seconds(30)
    assert(p.alive && p.deaths == 0, 'stopped before the death landed')
  },
  closed_meanwhile_is_alive: W => {
    for (const again of [false, true]) {
      let w = W(), p = down(w)
      w.leave(p)
      w.command('off', null)
      if (again) w.command('on', null)
      w.join(p)
      w.seconds(30)
      assert(p.alive && p.deaths == 0 && !p.persistentData.getBoolean('pri_down'))
      whole(w, p)
    }
    let w = W(), p = down(w)
    w.leave(p)
    w.join(p)
    w.command('off', null)
    w.seconds(30)
    assert(p.alive && p.deaths == 0, 'closed before the death landed')
  },
  surrendered_then_left_is_free: W => {
    let w = W(), p = down(w)
    w.command('yield', p)
    w.leave(p)
    w.join(p)
    w.seconds(30)
    assert(p.alive && p.deaths == 0)
    free(w, p)
    whole(w, p)
  },
  closing_puts_the_ground_back: W => {
    let w = W(), p = prison(w), c = w.cell()
    assert(w.scars() > 200, 'a cell was built')
    Object.assign(p, { x: c.x + 2.5, y: c.y + 1, z: c.z + 2.5 })
    w.command('off', null)
    w.seconds(3)
    assert.strictEqual(w.scars(), 0, 'blocks left changed')
    assert.strictEqual(p.y, 70, 'set on the ground, not buried')
    const before = w.commands.length
    w.command('off', null)
    assert(!w.commands.slice(before).some(cmd => / run fill /.test(cmd)), 'nothing to put back twice')
    free(w, p)
    whole(w, p)
  },
  second_stay_keeps_the_first_ground: W => {
    let w = W(), p = prison(w)
    w.seconds(605)
    free(w, p)
    assert(w.blow(p))
    w.command('yield', p)
    w.seconds(2)
    w.command('off', null)
    assert.strictEqual(w.scars(), 0)
  },
  closed_while_the_prisoner_is_away: W => {
    let w = W(), p = prison(w)
    w.leave(p)
    w.command('off', null)
    assert.strictEqual(w.scars(), 0)
    w.join(p)
    free(w, p)
    assert.strictEqual(p.y, 70, 'on the bare ground')
    whole(w, p)
  },
  friends_beat_the_guards: W => {
    let w = W(), p = prison(w), c = w.cell(), q = w.player('bob', c.x + 3, c.z + 9)
    w.talk(q, 'jailer')
    let guards = w.entities.length
    assert(guards >= 2)
    w.talk(q, 'jailer')
    assert.strictEqual(w.entities.length, guards, 'no second wave for a second word')
    w.seconds(3)
    assert.strictEqual(w.held().length, 1, 'guards still standing')
    w.entities.forEach(en => { en.alive = false })
    w.seconds(1)
    free(w, p)
    whole(w, p, q)
  },
  friends_leave: W => {
    let w = W(), p = prison(w), c = w.cell(), q = w.player('bob', c.x + 3, c.z + 9)
    w.talk(q, 'jailer')
    q.x += 500
    w.seconds(31)
    assert(w.entities.every(en => !en.alive) && w.held().length == 1, 'guards gone in, prisoner stays')
    whole(w, p, q)
  },
  closing_frees_all: W => {
    let w = W(), p = prison(w), q = w.player('bob')
    w.blow(q)
    w.command('off', null)
    free(w, p)
    w.seconds(40)
    assert(q.alive && !q.persistentData.getBoolean('pri_down'))
    assert(!w.blow(p))
    whole(w, p, q)
  },
  others_are_not_asked: W => {
    let w = W(), p = w.player('ann')
    w.command('on', null)
    assert(!w.blow(p, 'minecraft:zombie'))
    assert(!w.blow(p, 'dune_creatures:harkonnen_trooper', 5))
    p.offHandItem = { id: 'minecraft:totem_of_undying' }
    assert(!w.blow(p))
    whole(w, p)
  },
  operator_kill_works: W => {
    let w = W(), p = prison(w)
    p.kill()
    assert(p.deaths == 1)
    p.alive = true
    w.respawn(p)
    free(w, p)
  }
}

function run(game, engineSource) {
  const E = engine(engineSource || ENGINE), failed = []
  for (const name in RULES) try { RULES[name](E) } catch (err) { failed.push(name + ': ' + err.message) }
  for (const name in SCENES) try { SCENES[name](() => world(game, engineSource)) } catch (err) { failed.push(name + ': ' + err.message) }
  return failed
}

const failed = run(GAME)
if (failed.length) { console.error(failed.join('\n')); process.exit(1) }

// ---------------- the page of the guide says the numbers of the game ----------------
{
  const R = engine(ENGINE).PRI_RULES, want = [R.choose, R.max / 60].map(String).sort()
  const book = path.join(__dirname, '../server/kubejs/assets/dune/patchouli_books/guide')
  const langs = fs.readdirSync(book).filter(l => fs.existsSync(path.join(book, l, 'entries/front.json')))
  assert.strictEqual(langs.length, 11, 'eleven languages')
  for (const l of langs) {
    const page = JSON.parse(fs.readFileSync(path.join(book, l, 'entries/front.json'), 'utf8')).pages.find(p => p.anchor === 'prisoner')
    assert(page, l + ': no page')
    assert.deepStrictEqual([...page.text.matchAll(/\$\(l\)(\d+)\$\(\)/g)].map(m => m[1]).sort(), want, l + ': other numbers than the game')
  }
}

// ---------------- faults on purpose ----------------
const FAULTS = [
  ['game', 'the bars are deaf', '  priPlan(s, p, rec)\n  e.cancel()', '  e.cancel()'],
  ['game', 'any bars talk', 'if (b.x != c.x + PRI_CELL.bars ||', 'if ('],
  ['game', 'silence leads to the cell', "if (d.left <= 0) priDie(s, p)", "if (d.left <= 0) priAnswer(s, p, 'yield')"],
  ['game', 'asked while closed', 'if (!priEligible(priOpen(s), hit)) return', 'if (!priEligible(true, hit)) return'],
  ['game', 'gamemode not given back', "s.runCommandSilent(`gamemode ${String(", "String(`${String("],
  ['game', 'things cleared on the way in', "s.runCommandSilent(`gamemode adventure", "s.runCommandSilent(`clear ${p.username}`)\n  s.runCommandSilent(`gamemode adventure"],
  ['game', 'login does not free', 'if (priHeld(p)) {\n    let name', 'if (false) {\n    let name'],
  ['game', 'closing keeps prisoners', "priOnline(s).forEach(p => priRelease(s, p, 'closed'))", ''],
  ['game', 'blows land in the cell', 'if (priMem.downed[id] || priHeld(p)) return e.cancel()', 'if (priMem.downed[id]) return e.cancel()'],
  ['game', 'cancel before the question', 'priFall(s, p, e.source)\n  e.cancel()', 'e.cancel()\n  priFall(s, p, e.source)'],
  ['game', 'no confinement', '{ priPut(s, p, c); return }', '{ return }'],
  ['game', 'a second yield restarts the stay', 'if (!d || d.taking) return', 'if (!d) priMem.downed[frontId(p)] = { left: 5, tries: 0 }'],
  ['game', 'leaving dodges the death', "p.persistentData.putString('pri_left', priStamp(s))\n  }", '}'],
  ['game', 'a restart kills', "String(p.persistentData.getString('pri_left')) == priStamp(s)", 'true'],
  ['game', 'closing does not forgive', "s.persistentData.putInt('pri_shut', s.persistentData.getInt('pri_shut') + 1)", ''],
  ['game', 'held back twice', '|| priMem.due[id] != null ||', '||'],
  ['game', 'death never cleared', "  p.persistentData.putBoolean('pri_down', false)\n  p.persistentData.putString('pri_left', '')", ''],
  ['game', 'totem wasted', 'if (p.isAlive() && !(totem && source)) p.kill()', 'if (p.isAlive()) p.kill()'],
  ['game', 'ground not kept', 'priKeepGround(s, lvl, c)\n    priBuild', 'priBuild'],
  ['game', 'cell taken for the ground', 'if (priGround(s)) return\n  const states', 'const states'],
  ['game', 'ground not put back', '    priPutBack(s, c)\n', ''],
  ['game', 'buried under the ground', 'if (high > 0) priRun(s, `tp ${p.username} ${p.x} ${high} ${p.z}`)', ''],
  ['engine', 'states lost in packing', 'i = pal.push(state) - 1', "i = pal.push(state.split('[')[0]) - 1"],
  ['engine', 'silence is a yes', "if (answer == 'die' || left <= 0) return 'die'", "if (answer == 'die') return 'die'\n  if (left <= 0) return 'yield'"],
  ['engine', 'being seen costs nothing', 'rec.work = Math.max(0, rec.work - PRI_RULES.caught)', ''],
  ['engine', 'no way out by time', "if (rec.served >= priLimit(fast)) return 'time'", ''],
  ['engine', 'brigands take prisoners', "['harkonnen', 'sardaukar']", "['harkonnen', 'sardaukar', 'brigand']"]
]
let caught = 0
for (const [where, name, from, to] of FAULTS) {
  const src = where == 'game' ? GAME : ENGINE, plain = src.replace(/\r\n/g, '\n')
  assert(plain.includes(from), 'fault out of date: ' + name)
  const bad = plain.replace(from, () => to)
  const found = where == 'game' ? run(bad) : run(GAME, bad)
  if (found.length) caught++
  else console.error('not caught: ' + name)
}
console.log(`rules: ${Object.keys(RULES).length} checks, game script: ${Object.keys(SCENES).length} scenes: passed; faults ${caught} of ${FAULTS.length} caught`)
process.exit(caught == FAULTS.length ? 0 : 1)
