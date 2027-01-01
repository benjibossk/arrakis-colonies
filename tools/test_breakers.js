// Shield breakers and Dune enchantment limits: the rules, then the launcher on a small fake world. Prints the damage table.
// node tools/test_breakers.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '..')
const kube = path.join(root, 'server', 'kubejs')
const read = f => fs.readFileSync(path.join(kube, 'server_scripts', f), 'utf8')
const JAVA = f => fs.readFileSync(path.join(root, 'mods-src', 'dune-pillards', 'src', 'main', 'java', 'fr', 'dune', 'pillards', f), 'utf8')
const lang = l => JSON.parse(fs.readFileSync(path.join(kube, 'assets', 'dune', 'lang', l + '.json'), 'utf8'))
const EN = lang('en_us')

let failed = 0
function test(name, fn) {
  try { fn(); console.log('ok   ' + name) } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.stack.split('\n').slice(0, 4).join('\n     ')) }
}

function mob(uuid, x, z, tags, extra) {
  const t = new Set(tags)
  return Object.assign({
    uuid: uuid, x: x, y: 64, z: z, eyeHeight: 1.6, living: true, alive: true, monster: true, isRemoved: () => false, isPlayer: () => false,
    tags: { contains: v => t.has(v), forEach: f => t.forEach(f) }, level: null, shield: true
  }, extra || {})
}

function game(opts) {
  const G = { commands: [], told: [], on: {}, data: {}, mobs: [], cut: [], broke: [], hard: null, items: {}, spawned: [], charges: 4, blocks: {}, pvp: true }
  const text = key => ({ key: key, color() { return this } })
  const level = {
    dimension: 'dune:arrakis', time: 100,
    getBlock: (x, y, z) => ({ blockState: { blocksMotion: () => !!G.blocks[`${x},${y},${z}`] } }),
    getEntitiesWithin: () => G.mobs,
    createEntity: type => {
      const e = { type: type, gone: false, punched: false, mergeNbt: () => {}, setPosition: () => {}, setPositionAndRotation: () => {}, addTag: () => {}, spawn: () => {}, discard: () => { e.gone = true } }
      e.nbt = { contains: k => k == 'attack' && e.punched }
      G.spawned.push(e)
      return e
    }
  }
  const server = {
    players: [], persistentData: { getBoolean: k => !!G.data[k], putBoolean: (k, v) => { G.data[k] = v }, getString: () => '' },
    isPvpAllowed: () => G.pvp,
    runCommandSilent: c => { G.commands.push(c); if (c.indexOf('clear ') == 0) G.charges-- }
  }
  level.server = server
  const p = mob('me', 0, 0, [], {
    username: 'me', eyeY: 65.6, isPlayer: () => true, isCreative: () => false, isSpectator: () => false, isCrouching: () => true, shield: false,
    server: server, level: level, boundingBox: { inflate: () => null }, swing: () => {},
    getLookAngle: () => ({ x: () => 0, y: () => 0, z: () => 1 }),
    setStatusMessage: t => G.told.push(t.key), tell: t => G.told.push(t.key),
    getCooldowns: () => ({ isOnCooldown: () => false, addCooldown: () => {} }), persistentData: { getString: () => '' }
  })
  server.players.push(p)
  G.p = p
  G.level = level
  G.server = server
  const ctx = {
    console: { info: () => {}, warn: () => {}, error: m => { throw new Error(m) } },
    Java: { loadClass: name => /Durete$/.test(name) ? { set: (a, b, c) => { G.hard = [a, b, c] }, level: e => e.enchanted ? 1 : 0 } : function () {} },
    dvGive: require('./fake_give.js'), TR: key => { assert.ok(EN['dune.' + key] !== undefined, 'missing text dune.' + key); return text(key) },
    TO: key => ({ translate: key }),
    BOUCLIER: { isOn: t => t.shield && !G.cut.some(c => c[0] == t.uuid), cut: (t, ticks) => G.cut.push([t.uuid, ticks]) },
    wardenBreak: t => G.broke.push(t.uuid), wardenJoin: () => {}, champMem: { run: null },
    hshAll: () => G.domes || [], hshLive: st => st.on, hshLoaded: () => true, hshSave: () => {}, hshNear: () => [p],
    hasItem: () => G.charges > 0, planTeam: q => [String(q.uuid)], getFaction: q => q.faction || '', soundAt: () => {},
    EntityEvents: { beforeHurt: fn => { G.on.hurt = fn } },
    Text: { of: s => ({ plain: s }) },
    ItemEvents: { rightClicked: (id, fn) => { G.on.use = fn } },
    ServerEvents: { tick: fn => { G.on.tick = fn }, commandRegistry: fn => { G.on.cmd = fn }, recipes: () => {} }
  }
  vm.createContext(ctx)
  const engine = read('dune_houseshield_engine.js') + '\n' + read('dune_breakers_engine.js')
  vm.runInContext(engine + '\n' + read('dune_breakers.js') +
    '\nthis.api = { BRK: BRK, BRK_ENCH: BRK_ENCH, BRK_BOSS_HIT: BRK_BOSS_HIT, HSH: HSH, hshNew: hshNew, brkSet: brkSet, brkStep: brkStep, brkCharge: brkCharge, brkAim: brkAim, brkArmor: brkArmor, brkProtection: brkProtection, brkEnchantCut: brkEnchantCut, brkBossCap: brkBossCap, brkKnock: brkKnock, brkWardenWeight: brkWardenWeight, brkReward: brkReward }', ctx)
  G.api = ctx.api
  G.ctx = ctx
  G.roll = 0.99                 // no enemy swats the charge unless a test says so
  ctx.roll = () => G.roll
  vm.runInContext('Math.random = () => roll()', ctx)
  G.item = { item: 'dune:slow_launcher', damageValue: 0, maxDamage: 64, count: 1 }
  G.use = () => G.on.use({ player: p, item: G.item, hand: 'MAIN_HAND' })
  G.tick = n => { for (let i = 0; i < n; i++) G.on.tick({ server: server }) }
  if (!opts || !opts.closed) G.api.brkSet(server, true)
  G.foe = (uuid, z, tags, extra) => { const m = mob(uuid, 0, z, tags || [], extra); m.level = level; G.mobs.push(m); return m }
  return G
}
const flying = G => G.spawned.filter(e => !e.gone).length

test('closed by default: nothing happens, nothing is capped, nothing given', () => {
  const G = game({ closed: true })
  G.foe('s', 10)
  G.use()
  G.tick(1)
  assert.strictEqual(G.hard[0], false)
  assert.deepStrictEqual(G.told, ['brk.closed'])
  assert.strictEqual(G.spawned.length, 0)
  assert.strictEqual(G.charges, 4)
  const e = { entity: G.foe('b', 3, ['dune_boss'], { enchanted: false }), source: { actual: G.p, immediate: G.p }, damage: 200, server: G.server }
  G.on.hurt(e)
  assert.strictEqual(e.damage, 200)
  G.p.enchanted = true
  assert.strictEqual(G.api.brkWardenWeight(G.p), 1)
  G.api.brkReward(G.server, G.p)
  assert.ok(!G.commands.some(c => c.indexOf('give ') == 0))
})

test('no shield in sight: no ammo spent', () => {
  const G = game()
  G.foe('s', 10, [], { shield: false })
  G.use()
  assert.deepStrictEqual(G.told, ['brk.no_target'])
  assert.strictEqual(G.charges, 4)
})

test('the charge is slow at the shield, gives a sign, then cuts it', () => {
  const G = game()
  G.foe('s', 20)
  G.use()
  assert.strictEqual(G.charges, 3)
  assert.strictEqual(G.item.damageValue, 1)
  let n = 0
  while (!G.cut.length && n < 400) { G.tick(1); n++ }
  assert.ok(n >= 35 + 20, 'too fast: ' + n + ' ticks')
  assert.deepStrictEqual(G.cut, [['s', G.api.BRK.cut]])
  assert.ok(G.told.indexOf('brk.entering') >= 0 && G.commands.some(c => c.indexOf('electric_spark') >= 0))
  assert.ok(G.commands.some(c => c == 'damage s 2 minecraft:explosion by me'))
  assert.strictEqual(flying(G), 0)
  assert.ok(!G.commands.some(c => /setblock|fill |explode|summon tnt/.test(c)))
})

test('a punch destroys it, the shield stays', () => {
  const G = game()
  G.foe('s', 12)
  G.use()
  G.tick(3)
  G.spawned[1].punched = true
  G.tick(100)
  assert.deepStrictEqual(G.cut, [])
  assert.strictEqual(flying(G), 0)
})

test('enemies close by can knock it down', () => {
  const G = game()
  G.foe('s', 12)
  G.roll = 0
  G.use()
  G.tick(200)
  assert.deepStrictEqual(G.cut, [])
  assert.ok(G.told.indexOf('brk.knocked') >= 0)
})

test('a wall stops it', () => {
  const G = game()
  G.foe('s', 12)
  G.use()
  G.blocks['0,65,6'] = true
  G.blocks['0,64,6'] = true
  G.tick(100)
  assert.deepStrictEqual(G.cut, [])
})

test('a rocket always takes hold of a still target, from anywhere', () => {
  const api = game().api
  let stuck = 0
  for (let i = 0; i < 2000; i++) {
    // real coordinates, far from 0: this is where the rounding shows
    const aim = { x: 201.3 + i * 3.7, y: 107.1, z: -640.7 - i * 1.3 }, c = api.brkCharge(aim.x + 5 + (i * 7919 % 2500) / 100, aim.y + (i * 104729 % 900) / 100, aim.z + (i * 1299709 % 3000) / 100 - 15)
    let said = ''
    for (let t = 0; t < 200 && said != 'hit' && said != 'spent'; t++) said = api.brkStep(c, aim)
    if (said != 'hit') stuck++
  }
  assert.strictEqual(stuck, 0)
})
test('the wearer can step away: the field has to be crossed again', () => {
  const G = game(), api = G.api, c = api.brkCharge(0, 65, 0), aim = { x: 0, y: 65, z: 10 }
  let said = ''
  for (let i = 0; i < 400 && said != 'enter'; i++) said = api.brkStep(c, aim)
  assert.strictEqual(said, 'enter')
  aim.z += 4
  assert.strictEqual(api.brkStep(c, aim), 'escape')
  assert.strictEqual(c.held, 0)
  for (let i = 0; i < 400 && said != 'spent'; i++) { aim.z += 0.6; said = api.brkStep(c, aim) }
  assert.strictEqual(said, 'spent')
})

test('the Warden falls through his own rule', () => {
  const G = game()
  G.foe('w', 8, ['dune_boss', 'dune_shield'])
  G.use()
  G.tick(200)
  assert.deepStrictEqual(G.broke, ['w'])
  assert.deepStrictEqual(G.cut, [])
})

test('a champion only for its challengers; a player only as an enemy', () => {
  const G = game()
  G.foe('c', 8, ['dune_champion', 'dune_shield'])
  G.use()
  assert.deepStrictEqual(G.told, ['brk.champion_other'])
  G.ctx.champMem.run = { f: { ids: ['me'] } }
  G.use()
  assert.strictEqual(G.charges, 3)
  const H = game()
  H.p.faction = 'atreides'
  H.foe('q', 8, [], { isPlayer: () => true, faction: 'atreides' })
  H.use()
  assert.deepStrictEqual(H.told, ['brk.ally'])
  H.mobs[0].faction = 'harkonnen'
  H.pvp = false
  H.use()
  assert.strictEqual(H.told[1], 'brk.pvp_off')
  assert.strictEqual(H.charges, 4)
})

test('one side of a house shield, never your own', () => {
  const G = game()
  const st = G.api.hshNew('dune:arrakis', 0, 64, 20, 'other')
  st.on = true; st.pw = 1; st.ch = [3, 3, 3, 3]
  G.domes = [st]
  G.use()
  G.tick(300)
  assert.strictEqual(st.off[0], G.api.HSH.overload, 'north side')
  assert.deepStrictEqual([st.ch[0], st.ch[1], st.off[1]], [0, 3, 0])
  assert.ok(G.told.indexOf('brk.dome_down') >= 0)
  const H = game()
  const mine = H.api.hshNew('dune:arrakis', 0, 64, 20, 'me')
  mine.on = true; mine.pw = 1; mine.ch = [3, 3, 3, 3]
  H.domes = [mine]
  H.use()
  assert.deepStrictEqual(H.told, ['brk.own_dome'])
})

test('one blow of a player takes at most the cap from a boss, and only from a boss', () => {
  const G = game()
  const hit = (tags, dmg) => { const e = { entity: G.foe('x', 3, tags, { shield: false }), source: { actual: G.p, immediate: G.p }, damage: dmg, server: G.server }; G.on.hurt(e); return e.damage }
  assert.strictEqual(hit(['dune_boss'], 200), G.api.BRK_BOSS_HIT)
  assert.strictEqual(hit(['dune_champion'], 200), G.api.BRK_BOSS_HIT)
  assert.strictEqual(hit(['dune_boss'], 15), 15)
  assert.strictEqual(hit([], 200), 200)
})

test('Slow Blade: more through a shield, double strain on the Warden, only when enchanted', () => {
  const G = game()
  const hit = () => { const e = { entity: G.foe('x', 3, []), source: { actual: G.p, immediate: G.p }, damage: 8, server: G.server }; G.on.hurt(e); return e.damage }
  assert.strictEqual(hit(), 8)
  G.p.enchanted = true
  assert.strictEqual(hit(), 10)
  assert.strictEqual(G.api.brkWardenWeight(G.p), 2)
  G.api.brkReward(G.server, G.p)
  assert.ok(G.commands.some(c => c.indexOf('dune:slow_blade') > 0))
  const ench = JSON.parse(fs.readFileSync(path.join(kube, 'data', 'dune', 'enchantment', 'slow_blade.json'), 'utf8'))
  assert.ok(EN[ench.description.translate])
})

test('the console reads English, a player his language', () => {
  const G = game(), node = name => ({ name, kids: [], then(c) { this.kids.push(c); return this }, requires() { return this }, executes(f) { this.run = f; return this } })
  let root = null
  G.on.cmd({ commands: { literal: node }, register: r => { root = r } })
  const said = [], type = (name, player) => root.kids.find(k => k.name == name).run({ source: { server: G.server, player: player, sendSystemMessage: m => said.push(m) } })
  type('on', null); type('off', null); type('on', G.p)
  assert.strictEqual(said[0].plain, 'Shield breakers and Dune enchantment limits: on.')
  assert.strictEqual(said[1].plain, 'Shield breakers and Dune enchantment limits: off.')
  assert.strictEqual(said[2].key, 'brk.switch_on')
})

test('hooks and Java are in place', () => {
  assert.ok(read('dune_boss.js').indexOf('brkWardenWeight(foe)') > 0 && read('dune_boss.js').indexOf('brkReward(s, p)') > 0)
  assert.ok(/addTag\('dune_foe_harm'\)[\s\S]{0,200}removeTag\('dune_foe_harm'\)/.test(read('dune_champions.js')))
  assert.ok(JAVA('Bouclier.java').indexOf('addListener(Durete::incoming)') > 0)
  assert.ok(/getLong\(CUT\) > e\.level\(\)\.getGameTime\(\)\) return false/.test(JAVA('Bouclier.java')))
  assert.ok(JAVA('Durete.java').indexOf('Math.min(reduction * share, container.getNewDamage() * max)') > 0)
  assert.ok(JAVA('Durete.java').indexOf('!(ev.getEntity() instanceof ServerPlayer p)) return') > 0)
})

test('texts in the 11 languages, models in relief', () => {
  const keys = Object.keys(EN).filter(k => /^dune\.brk\.|^item\.dune\.slow_/.test(k))
  assert.ok(keys.length >= 23)
  const all = fs.readdirSync(path.join(kube, 'assets', 'dune', 'lang'))
  assert.strictEqual(all.length, 11)
  all.forEach(f => { const l = lang(f.slice(0, -5)); keys.forEach(k => assert.ok(l[k], f + ' ' + k)) })
  ;['slow_launcher', 'slow_charge'].forEach(n => {
    const m = JSON.parse(fs.readFileSync(path.join(kube, 'assets', 'dune', 'models', 'item', n + '.json'), 'utf8'))
    assert.ok(m.elements.length > 20)
    assert.ok(fs.existsSync(path.join(kube, 'assets', 'dune', 'textures', 'item', 'obj', n + '.png')))
  })
})

// ---------- the table ----------
// Armour: startup_scripts/dune_armures.js. Blows: champions (dune_champions_engine.js), camps, the Warden (mc_mob_damage);
// soldiers: Troop.java base damage plus the usual modifier of their blade (assumed, not seen in game).
test('damage table: enchantments still count, but no longer undo the fight', () => {
  const api = game().api
  const blows = [['soldier 6.5', 6.5], ['camp guard 4', 4], ['Warden 5', 5], ['champion solo 6', 6], ['champion x8 9', 9], ['Sardaukar 10', 10]]
  const armour = [['no armour', 0, 0], ['Dune (Atreides)', 18, 6], ['netherite', 20, 12]]
  console.log('\n     damage taken per blow: no enchantment / Protection IV x4 before -> after')
  console.log('     ' + 'blow'.padEnd(17) + armour.map(a => a[0].padEnd(24)).join(''))
  blows.forEach(b => {
    console.log('     ' + b[0].padEnd(17) + armour.map(a => {
      const bare = api.brkArmor(b[1], a[1], a[2]), was = bare - api.brkProtection(bare, 16)
      const now = bare - api.brkEnchantCut(bare, api.brkProtection(bare, 16))
      assert.ok(now > was && now < bare, 'enchantments must still help, and less')
      assert.ok(now >= bare * (1 - api.BRK_ENCH.max) - 1e-9)
      return `${bare.toFixed(2)} / ${was.toFixed(2)} -> ${now.toFixed(2)}`.padEnd(24)
    }).join(''))
  })
  console.log('')
  const nine = api.brkArmor(9, 18, 6)
  assert.strictEqual((nine - api.brkProtection(nine, 16)).toFixed(2), '1.24')
  assert.strictEqual((nine - api.brkEnchantCut(nine, api.brkProtection(nine, 16))).toFixed(2), '2.34')
  // even a far better enchantment stays under the ceiling
  assert.ok(Math.abs(api.brkEnchantCut(10, 10) - 3.5) < 1e-9)
})

process.exit(failed ? 1 : 0)
