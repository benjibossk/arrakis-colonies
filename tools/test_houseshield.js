// The house shield of a colony: the rules, then the projector on a small fake world.
// node tools/test_houseshield.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '..', 'server', 'kubejs')
const read = f => fs.readFileSync(path.join(root, 'server_scripts', f), 'utf8')
const lang = l => JSON.parse(fs.readFileSync(path.join(root, 'assets', 'dune', 'lang', l + '.json'), 'utf8'))
const EN = lang('en_us')

let failed = 0
function test(name, fn) {
  try { fn(); console.log('ok   ' + name) } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.stack.split('\n').slice(0, 4).join('\n     ')) }
}

const DIM = 'dune:arrakis'
function game(data) {
  const G = { data: data || {}, commands: [], told: [], queue: [], on: {}, spawned: {}, blocks: {}, unloaded: false, reads: 0, mobs: [], worms: [], recipes: [] }
  const text = (key, args) => ({ key: key, args: args, color() { return this }, append() { return this } })
  G.player = {
    uuid: 'me', username: 'me', x: 0.5, y: 64, z: 3.5, level: null, creative: false,
    tell: t => G.told.push(t.key), setStatusMessage: t => G.told.push(t.key), isCreative: () => false, hasPermissions: () => false, isPlayer: () => true
  }
  const put = (x, y, z, id, entity) => { G.blocks[`${x},${y},${z}`] = { id: id, x: x, y: y, z: z, entity: entity || null } }
  G.put = put
  const level = {
    dimension: DIM, isLoaded: () => !G.unloaded,
    getBlock: (x, y, z) => { G.reads++; return G.blocks[`${x},${y},${z}`] || { id: 'minecraft:air', entity: null } },
    getEntitiesWithin: () => G.mobs
  }
  G.level = level
  G.player.level = level
  G.server = {
    tickCount: 0, players: [G.player],
    persistentData: { getString: k => G.data[k] || '', putString: (k, v) => { G.data[k] = v } },
    getLevel: () => level, runCommandSilent: c => G.commands.push(c), scheduleInTicks: (n, fn) => G.queue.push(fn)
  }
  G.player.server = G.server
  level.server = G.server
  const tr = function (key) {
    assert.ok(EN['dune.' + key] !== undefined, 'missing text dune.' + key)
    return text(key, Array.prototype.slice.call(arguments, 1))
  }
  const ctx = {
    console: { info: () => {}, warn: () => {}, error: m => { throw new Error(m) } },
    Java: { loadClass: name => function (a, b, c) { this.x = a; this.y = b; this.z = c } },
    FrontPos: function () {}, TR: tr, TO: key => { tr(key); return { translate: key } },
    dvButton: (key, color, command) => { tr(key); return { command: command } }, dvTellraw: () => {},
    soundAt: () => {}, planTeam: p => [String(p.uuid)], overSand: () => true,
    SAND: ['minecraft:sand'], callWorm: (p, kind, reach) => G.worms.push({ kind: kind, reach: reach }),
    shieldIsShot: s => !!s.immediate && !!s.actual && s.immediate.id != s.actual.id,
    ServerEvents: { tick: fn => { G.on.tick = fn }, loaded: fn => { G.on.loaded = fn }, commandRegistry: () => {}, recipes: () => {} },
    EntityEvents: { spawned: (type, fn) => { G.spawned[type] = fn }, beforeHurt: fn => { G.on.hurt = fn } },
    BlockEvents: { placed: (id, fn) => { G.on.placed = fn }, broken: (id, fn) => { G.on.broken = fn }, rightClicked: (id, fn) => { G.on.click = fn } }
  }
  vm.createContext(ctx)
  vm.runInContext(read('dune_houseshield_engine.js') + '\n' + read('dune_houseshield.js') +
    '\nthis.api = { HSH: HSH, hshAll: hshAll, hshOrder: hshOrder, hshCovers: hshCovers, hshShot: hshShot, hshNew: hshNew, hshSecond: hshSecond, hshTake: hshTake, hshEntry: hshEntry, hshPower: hshPower, hshCap: hshCap }', ctx)
  G.api = ctx.api
  G.run = () => { G.queue.splice(0).forEach(f => f()) }
  G.tick = () => { G.server.tickCount++; G.on.tick({ server: G.server }); G.run() }
  G.seconds = n => { for (let i = 0; i < n * 20; i++) G.tick() }
  // a projector at 0 64 0 with a shaft against it, switched on and charged
  G.shaft = speed => put(1, 64, 0, 'create:shaft', { getSpeed: () => speed })
  G.build = speed => {
    put(0, 64, 0, 'dune:house_shield')
    G.shaft(speed === undefined ? 64 : speed)
    G.on.placed({ player: G.player, block: { x: 0, y: 64, z: 0 }, level: level })
    G.api.hshOrder(G.player, 'on')
    G.seconds(30)
    return G.st()
  }
  G.st = () => G.api.hshAll(G.server)[0]
  G.arrow = (from, v, tags, type) => {
    const a = {
      type: type || 'minecraft:arrow', server: G.server, level: level, x: from[0], y: from[1], z: from[2], gone: false, v: v,
      tags: new Set(tags || []),
      getDeltaMovement() { return { x: () => this.v[0], y: () => this.v[1], z: () => this.v[2] } },
      setDeltaMovement(w) { this.v = [w.x, w.y, w.z] },
      getTags() { return { contains: t => this.tags.has(t) } },
      removeTag(t) { this.tags.delete(t) },
      isRemoved() { return this.gone }, discard() { this.gone = true }
    }
    const spawn = G.spawned[a.type]
    spawn({ entity: a })
    return a
  }
  G.hurt = (victim, attacker, direct) => {
    let cancelled = false
    G.on.hurt({ entity: victim, source: { actual: attacker, immediate: direct || attacker }, cancel: () => { cancelled = true } })
    return cancelled
  }
  G.body = (x, z, id) => ({ id: id || 'b' + x + z, x: x, y: 64, z: z, level: level, server: G.server })
  return G
}
const charge = st => st.ch.reduce((a, b) => a + b, 0)

test('rules: speed, sides, overload, lasgun', () => {
  const G = game(), R = G.api
  assert.strictEqual(R.hshPower(31, 0), 0)
  assert.strictEqual(R.hshPower(-64, 0), 2)
  assert.strictEqual(R.hshPower(64, 2), 0)
  const st = R.hshNew(DIM, 0, 64, 0, 'me')
  st.on = true
  for (let i = 0; i < 40; i++) R.hshSecond(st, 32)
  assert.deepStrictEqual(Array.from(st.ch), [12, 12, 12, 12])
  for (let i = 0; i < 11; i++) assert.strictEqual(R.hshTake(st, 0), 'stopped')
  assert.strictEqual(R.hshTake(st, 0), 'overload')
  assert.strictEqual(st.off[0], R.HSH.overload)
  assert.strictEqual(R.hshEntry(st, { x: 1, y: 65, z: 1 }, { x: 5, y: 65, z: 5 }), null, 'nothing crossed inside')
  assert.ok(R.hshEntry(st, { x: 0, y: 65, z: -30 }, { x: 0, y: 65, z: 0 }))
  assert.strictEqual(R.hshEntry(st, { x: 0, y: 40, z: -30 }, { x: 0, y: 40, z: 30 }), null, 'under the dome')
})

test('a shaft gives the field, a stopped chain takes it away, the player repairs it', () => {
  const G = game(), st = G.build(20)
  assert.strictEqual(st.pw, 0, 'too slow')
  assert.strictEqual(charge(st), 0)
  G.shaft(64)
  G.seconds(30)
  assert.strictEqual(charge(G.st()), 48)
  assert.ok(G.api.hshCovers(G.server, DIM, 3, 65, 3))
  assert.strictEqual(G.api.hshCovers(G.server, DIM, 30, 65, 0), null)
  G.shaft(0)
  G.seconds(1)
  assert.strictEqual(charge(G.st()), 0, 'the field falls, it is not stored')
  assert.strictEqual(G.api.hshCovers(G.server, DIM, 3, 65, 3), null)
})

test('an arrow is stopped at the wall, from either side, and an inner one flies on', () => {
  const G = game(), st = G.build()
  const a = G.arrow([0.5, 65, -12], [0, 0, 3])
  G.tick()
  assert.ok(a.gone, 'the arrow from outside is stopped')
  assert.strictEqual(G.st().ch[0], 11, 'the north side pays')
  const b = G.arrow([0.5, 65, 2], [0, 0, 3]), c = G.arrow([0.5, 65, 0.5], [0, 0, 2])
  for (let i = 0; i < 6; i++) { G.tick(); [b, c].forEach(q => { if (!q.gone) q.z += q.v[2] }) }
  assert.ok(b.gone && c.gone, 'from inside, at the wall')
  const d = G.arrow([0.5, 65, 1], [0, 0, 1])
  G.tick()
  assert.ok(!d.gone, 'inside the dome, not yet at the wall')
})

test('a trident is dropped, not destroyed', () => {
  const G = game()
  G.build()
  const a = G.arrow([0.5, 65, -12], [0, 0, 3], [], 'minecraft:trident')
  G.tick()
  assert.ok(!a.gone)
  assert.strictEqual(a.v[2], 0)
})

test('the slow blade goes through, a shot across the wall does not', () => {
  const G = game()
  G.build()
  const inside = G.body(0.5, 3), foe = G.body(0.5, -20), near = G.body(0.5, 4)
  assert.strictEqual(G.hurt(inside, foe), false, 'a blow is not a shot')
  assert.strictEqual(G.hurt(inside, near, { id: 'arrow', getTags: () => ({ contains: () => false }) }), false, 'both inside')
  assert.strictEqual(G.hurt(inside, foe, { id: 'arrow', getTags: () => ({ contains: () => false }) }), true)
})

test('a lasgun on the field blows at both ends and cuts the projector, no block is touched', () => {
  const G = game()
  G.build()
  G.commands.length = 0
  const a = G.arrow([0.5, 65, -12], [0, 0, 3], ['dune_lasgun'])
  G.tick()
  G.tick()
  assert.ok(a.gone && !a.tags.has('dune_lasgun'))
  assert.strictEqual(G.st().hp, 40)
  const blasts = G.commands.filter(c => c.indexOf('run damage @s') >= 0)
  assert.strictEqual(blasts.length, 2)
  assert.ok(blasts[0].indexOf('type=!minecraft:item_frame') >= 0)
  assert.strictEqual(G.commands.filter(c => /setblock|fill |summon|destroy/.test(c)).length, 0)
  assert.strictEqual(G.api.hshCovers(G.server, DIM, 3, 65, 3), null)
  G.seconds(16)
  G.arrow([0.5, 65, -12], [0, 0, 3], ['dune_lasgun'])
  G.seconds(20)
  assert.strictEqual(G.st().hp, 0)
  const at = { x: 0, y: 64, z: 0 }
  G.on.broken({ block: at, level: G.level })
  G.on.placed({ player: G.player, block: at, level: G.level })
  assert.strictEqual(G.st().hp, 0, 'picking it up does not repair it')
  const item = { id: 'dune:plasteel_sheet', count: 2 }
  G.on.click({ hand: 'MAIN_HAND', player: G.player, block: { x: 0, y: 64, z: 0 }, level: G.level, item: item, cancel: () => {} })
  assert.strictEqual(G.st().hp, 50)
  assert.strictEqual(item.count, 1)
})

test('power goes to the side under attack; the zone and its centre are chosen', () => {
  const G = game()
  G.build(128)
  const cell = { id: 'createaddition:capacitor', count: 1 }
  G.on.click({ hand: 'MAIN_HAND', player: G.player, block: { x: 0, y: 64, z: 0 }, level: G.level, item: cell, cancel: () => {} })
  assert.strictEqual(cell.count, 0, 'a capacitor charges every side')
  G.api.hshOrder(G.player, 'north')
  G.seconds(30)
  assert.deepStrictEqual(Array.from(G.st().ch), [30, 6, 6, 6])
  G.api.hshOrder(G.player, 'large')
  G.seconds(30)
  assert.ok(G.api.hshCovers(G.server, DIM, 0, 65, -25), 'the wide dome')
  G.player.x = 20.5
  G.api.hshOrder(G.player, 'here')
  assert.strictEqual(G.st().cx, 20)
  G.player.x = 40.5
  assert.strictEqual(G.api.hshOrder(G.player, 'here'), 0, 'too far from the projector')
})

test('enemies beside the projector wreck it; a friend does not', () => {
  const G = game()
  G.build()
  G.mobs = [{ type: 'dune_creatures:fremen', isAlive: () => true, isPlayer: () => false, getTarget: () => null }]
  G.seconds(5)
  assert.strictEqual(G.st().hp, 100)
  G.mobs = [{ type: 'minecolonies:barbarian', isAlive: () => true, isPlayer: () => false, getTarget: () => null }]
  G.seconds(5)
  assert.strictEqual(G.st().hp, 90)
})

test('the worm comes on the sand only, and gives up when the field is switched off', () => {
  const G = game()
  G.build()
  assert.strictEqual(G.worms.length, 0, 'on rock')
  G.put(0, 63, 0, 'minecraft:sand')
  G.seconds(70)
  assert.ok(G.worms.length >= 1)
  const reach = G.worms[0].reach
  assert.strictEqual(reach(G.player), true)
  G.api.hshOrder(G.player, 'off')
  assert.strictEqual(reach(G.player), false)
})

test('kept with the world; nothing read when unloaded; gone with its block', () => {
  const G = game()
  G.build()
  const H = game(G.data)
  H.on.loaded({})
  assert.strictEqual(H.api.hshAll(H.server).length, 1)
  assert.strictEqual(H.st().on, true)
  H.unloaded = true
  H.reads = 0
  const flying = H.arrow([0.5, 65, -12], [0, 0, 3])
  H.tick()
  assert.ok(!flying.gone, 'an unloaded projector stops nothing')
  H.seconds(3)
  assert.strictEqual(H.reads, 0, 'no block read in an unloaded chunk')
  // another world opened in the same game: the list is read again
  H.data.dune_houseshield = '[]'
  H.on.loaded({})
  assert.strictEqual(H.api.hshAll(H.server).length, 0)
  H.data.dune_houseshield = G.data.dune_houseshield
  H.on.loaded({})
  H.on.broken({ block: { x: 0, y: 64, z: 0 }, level: H.level })
  assert.strictEqual(H.api.hshAll(H.server).length, 0)
  H.reads = 0
  H.seconds(3)
  assert.strictEqual(H.reads, 0)
})

test('texts in every language, with the same holes', () => {
  const keys = Object.keys(EN).filter(k => k.indexOf('dune.hsh.') == 0 || k == 'block.dune.house_shield')
  assert.ok(keys.length > 25)
  ;['fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn'].forEach(l => {
    const d = lang(l)
    keys.forEach(k => assert.strictEqual((d[k] || '').split('%s').length, EN[k].split('%s').length, l + ' ' + k))
  })
})

// ---------- the siege, the field orders and the war gun bring their shells to the dome ----------
const whole = (file, name) => read(file).match(new RegExp('^function ' + name + '\\([\\s\\S]*?^}', 'm'))[0]
const HELPER = read('dune_houseshield.js').match(/^function hshBombard.*$/m)[0]
// dome: true = a live dome over everything, false = one that is down, null = no shield script at all
function hooked(file, name, dome, extra) {
  const out = { commands: [], asked: [] }
  const ctx = Object.assign({ FRONT_DIM: DIM, frontRun: (s, c) => out.commands.push(c), soundAt: () => {}, TR: key => ({ color: () => key }) }, extra)
  if (dome !== null) ctx.hshShot = (server, level, from, to, lasgun) => { out.asked.push({ from: from, to: to, lasgun: lasgun }); return dome }
  vm.createContext(ctx)
  vm.runInContext((dome === null ? '' : HELPER + '\n') + whole(file, name) + '\nthis.run = ' + name, ctx)
  out.run = ctx.run
  out.s = { getLevel: () => ({}), scheduleInTicks: (n, fn) => fn() }
  return out
}

test('a shell of the siege bursts on the dome: the wall stands', () => {
  ;[true, false, null].forEach(dome => {
    const opened = [], run = { shells: 3, broke: 2, breaches: [[1, 70, 2]], wave: 0, t: 1, crews: 0 }
    const H = hooked('dune_siege_field.js', 'sgeArts', dome, {
      sgeComing: () => [], sgeClimb: () => [], sgeOpenWall: (s, st, live, cells) => opened.push(cells), SGE_SPLASH: 3, SGE_SHELL_HURT: 6,
      SGE_SESSION: 's', SGE_AROUND: 64, sgeClose: () => [], sgeShell: () => ({ cells: [1, 2], at: [1, 70, 2] })
    })
    H.run(H.s, { x: 100, z: 200 }, { run: run, m: {}, reserve: [], men: [], guards: [], plan: null }, {}, [], [])
    assert.strictEqual(opened.length, dome ? 0 : 1, 'dome ' + dome)
    assert.strictEqual(run.broke, dome ? 0 : 2)
    assert.strictEqual(run.breaches.length, dome ? 0 : 1)
    if (dome) assert.deepStrictEqual(JSON.parse(JSON.stringify(H.asked[0])), { from: { x: 101.5, y: 270, z: 202.5 }, to: { x: 101.5, y: 70.5, z: 202.5 }, lasgun: false })
  })
})

test('the guns of a field order do not reach a player under the dome', () => {
  ;[true, false, null].forEach(dome => {
    const told = [], p = { x: 5, y: 64, z: 6, username: 'me', tell: t => told.push(t) }
    const H = hooked('dune_lands.js', 'landsFire', dome, {
      frontLevel: () => ({}), frontHigh: () => 63, fieldLoaded: () => true, landsAnchor: () => [null], landsOff: () => 0, LANDS_RANGE: 40,
      landsSafe: () => false, landsWounded: () => {}, landsCovers: () => []
    })
    H.run(H.s, { site: {}, leg: false }, { aimed: true }, [p])
    assert.strictEqual(H.commands.length, dome ? 0 : 2, 'dome ' + dome)
    assert.strictEqual(told.length, dome ? 0 : 1)
  })
})

test('the gun of the war bursts on the dome', () => {
  ;[true, false, null].forEach(dome => {
    const bat = { gunT: 9, mark: { x: 5, y: 64, z: 6 } }
    const H = hooked('dune_front.js', 'frontGunShot', dome, { frontMem: { bat: bat }, FRONT_GUN: 10, FRONT_MARK: 3, frontLevel: () => ({}) })
    H.run(H.s, {}, {}, false)
    assert.strictEqual(H.commands.length, dome ? 1 : 3, 'dome ' + dome)
    assert.strictEqual(bat.gunT, 0)
  })
})

process.exit(failed ? 1 : 0)
