// The blade that has a history (dune_hlm_engine.js, dune_hlm.js): node tools/test_hlm.js
// The rules, then the game in a stub world: the history stays on the item, a price is taken once. Then injected
// defects: each must be seen.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts'), read = f => fs.readFileSync(path.join(DIR, f), 'utf8')

function world(defect) {
  let engine = read('dune_hlm_engine.js'), game = read('dune_hlm.js')
  if (defect) {
    const was = engine + game
    engine = defect(engine); game = defect(game)
    assert(engine + game != was, 'the defect changes something')
  }
  const handlers = {}, players = [], said = [], nbt = { hlm_on: true }
  const data = o => ({ getBoolean: k => !!o[k], putBoolean: (k, v) => { o[k] = v } })
  const text = key => { const t = { key: key }; t.color = () => t; t.italic = () => t; t.append = () => t; t.copy = () => t; return t }
  const clock = { dayTime: () => 24000 * 3 }
  const server = { persistentData: data(nbt), overworld: () => clock }
  const tag = o => ({ o: o || {}, getString: function (k) { return String(this.o[k] || '') }, putString: function (k, v) { this.o[k] = v } })
  const classes = { DataComponents: { CUSTOM_DATA: 'data', CUSTOM_NAME: 'name', LORE: 'lore' }, CustomData: { of: t => ({ copyTag: () => tag(Object.assign({}, t.o)) }) },
    CompoundTag: function () { return tag() }, ItemLore: function (lines) { this.lines = lines } }
  const stack = id => {
    const parts = {}
    return { id: id, parts: parts, damageValue: 40, isEmpty: () => id == 'minecraft:air', get: k => parts[k] || null, set: (k, v) => { parts[k] = v },
      hoverName: { getString: () => id, copy: () => text(id), color: () => text(id) } }
  }
  const c = vm.createContext({
    console, Java: { loadClass: n => classes[n.split('.').pop()] },
    EntityEvents: { beforeHurt: f => { handlers.hurt = f } }, ServerEvents: { commandRegistry: f => { handlers.commands = f } },
    Text: { translate: text, of: text }, Item: { of: id => ({ hoverName: text(id) }) },
    TR: (k, ...a) => Object.assign(text(k), { args: a }), TO: (k, ...a) => ({ translate: k, with: a }), TRIAL_REP: 10,
    joueurs: () => players, getFaction: p => p.faction, getRep: (p, f) => p.rep[f] || 0, sietchGuest: p => p.faction != 'harkonnen' && p.faction != 'corrino',
    sietchSays: (p, who, t) => said.push(t.key), dvTellraw: () => {}, dvButton: () => ({}), soundAt: () => {},
    dvCount: (p, id) => p.items[id] || 0, dvTake: (p, id, n) => { p.items[id] -= n }
  })
  vm.runInContext(engine + '\n' + game + '\n;this.R = { HLM, hlmRead, hlmVictory, hlmBearer, hlmBonus, hlmStepRefuse, hlmCost, hlmOffer, hlmWin, hlmTalk, hlmName, hlmWork, hlmOf }', c)
  const player = (name, faction, held) => {
    const hotbar = [held]
    const p = { username: name, faction: faction, rep: {}, items: { 'dune:solari': 1000, 'dunemm:spice': 500, 'minecraft:iron_ingot': 64, 'minecraft:leather': 64, 'minecraft:diamond': 64, 'minecraft:netherite_scrap': 8 },
      server: server, x: 0, y: 0, z: 0, level: {}, npcs: ['armsmaster', 'armsmaster_hk', 'fremen_naib'], isPlayer: () => true, tell: () => {},
      getInventory: () => ({ getItem: i => hotbar[i] || stack('minecraft:air') }), hotbar: hotbar, mainHandItem: held }
    p.level.getEntities = () => p.npcs.map(n => ({ distanceToSqr: () => 4, tags: { contains: t => t == 'dune_npc_' + n } }))
    players.push(p)
    return p
  }
  return { c, R: c.R, server, handlers, player, stack, said, nbt }
}

function scenario(defect) {
  const w = world(defect), R = w.R
  const blade = w.stack('dune:lame_atreides'), p = w.player('alia', 'atreides', blade)
  const d = () => R.hlmOf(blade)

  // a name costs, once
  R.hlmTalk(p, 'armsmaster')
  R.hlmName(p, 2)
  R.hlmName(p, 3)
  assert.strictEqual(d().n, 2, 'named once')
  assert.strictEqual(p.items['dune:solari'], 980, 'the name is paid once')
  assert.strictEqual(d().b, 'alia')

  // the same foe counts once
  assert(R.hlmWin(p, 'duel', 'jamis', 'x'))
  assert(!R.hlmWin(p, 'duel', 'jamis', 'x'), 'the same foe adds nothing')
  assert.strictEqual(d().ids.length, 1)

  // too young, then honed; the price is taken once
  R.hlmWork(p)
  assert.strictEqual(d().t, 0, 'too young')
  assert.strictEqual(p.items['minecraft:iron_ingot'], 64)
  R.hlmWin(p, 'champ', 'fremen', 'x'); R.hlmWin(p, 'chief', 'warden', 'x')
  R.hlmWork(p)
  assert.strictEqual(d().t, 1)
  assert.strictEqual(p.items['minecraft:iron_ingot'], 56)
  assert.strictEqual(p.items['dune:solari'], 920)
  R.hlmWork(p)
  assert.strictEqual(d().t, 1, 'one step for three victories')
  assert.strictEqual(p.items['dune:solari'], 920)

  // the bettered blow, by hand only
  const hit = direct => {
    const a = { id: 1, isPlayer: () => true, mainHandItem: blade }
    const e = { damage: 7, source: { actual: a, immediate: direct ? a : { id: 2 } } }
    w.handlers.hurt(e)
    return e.damage
  }
  assert.strictEqual(hit(true), 7.5)
  assert.strictEqual(hit(false), 7, 'no bonus on a shot')

  // the top: +1 at most
  ;['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k'].forEach(x => R.hlmWin(p, 'duel', x, 'x'))
  R.hlmWork(p); R.hlmWork(p); R.hlmWork(p)
  assert.strictEqual(d().t, 3)
  assert.strictEqual(hit(true), 8)
  assert(d().v.length <= 4, 'the blade shows few victories')
  assert.strictEqual(d().ids.length, 14)
  const iron = p.items['minecraft:iron_ingot']
  R.hlmWork(p)
  assert.strictEqual(p.items['minecraft:iron_ingot'], iron, 'nothing taken beyond the last step')

  // given away: the history follows the item, three past bearers at most
  ;['bashar', 'chani', 'duncan', 'esmar'].forEach(n => R.hlmTalk(w.player(n, 'atreides', blade), 'armsmaster'))
  assert.strictEqual(d().b, 'esmar')
  assert.strictEqual(d().p.join(), 'duncan,chani,bashar')
  assert.strictEqual(d().n, 2)
  assert.strictEqual(d().t, 3)
  assert(blade.parts.lore.lines.length >= 7, 'history written on the item')

  // a siege ended rifle in hand: the blade at the side remembers
  const other = w.stack('dune:lame_kindjal'), q = w.player('gurney', 'atreides', w.stack('minecraft:bow'))
  q.hotbar.push(other)
  assert(R.hlmWin(q, 'siege', 'storm', 'x'))
  assert.strictEqual(R.hlmOf(other).ids.length, 1)

  // the krys: the naib only, no outsider, paid in solari
  const krys = w.stack('dune:lame_crys'), h = w.player('rabban', 'harkonnen', krys)
  R.hlmName(h, 1)
  assert.strictEqual(R.hlmOf(krys).n, 0, 'no outsider')
  const f = w.player('stilgar', 'fremen', krys)
  f.npcs = ['armsmaster']
  R.hlmName(f, 1)
  assert.strictEqual(R.hlmOf(krys).n, 0, 'no armsmaster names a krys')
  f.npcs = ['fremen_naib']
  R.hlmName(f, 1)
  assert.strictEqual(R.hlmOf(krys).n, 1)
  assert.strictEqual(f.items['dune:solari'], 980)
  assert.strictEqual(f.items['dunemm:spice'], 500, 'nothing is paid in spice')

  // closed: nothing happens
  w.nbt.hlm_on = false
  assert(!R.hlmTalk(p, 'armsmaster'))
  assert(!R.hlmWin(p, 'duel', 'z', 'x'))
}

scenario()
const DEFECTS = [
  ['the same foe counted again', s => s.replace('if (d.ids.indexOf(id) >= 0) return false', '')],
  ['a name bought twice', s => s.replace('if (hlmNamed(d) || n < 0', 'if (n < 0')],
  ['a free name', s => s.replace("  dvTake(p, fee[0], fee[1], 'hlm')\n", '')],
  ['a free step', s => s.replace("  hlmCost(d, at.kind).forEach(c => dvTake(p, c[0], c[1], 'hlm'))\n", '')],
  ['a step before its victories', s => s.replace("if (d.ids.length < HLM.steps[d.t].need) return 'young'", '')],
  ['the bonus on a shot', s => s.replace(' || e.source.immediate.id != a.id', '')],
  ['too strong a top', s => s.replace('dmg: 1,', 'dmg: 3,')],
  ['all bearers kept', s => s.replace('.slice(0, HLM.past)', '')],
  ['an outsider with a krys', s => s.replace("m.kind == 'krys' ? sietchGuest(p) &&", "m.kind == 'krys' ? true ||")],
  ['a krys paid in spice', s => s.replace("krys: ['dune:solari', 20]", "krys: ['dunemm:spice', 20]")],
  ['only the hand remembers', s => s.replace('for (i = 0; i < 9; i++)', 'for (i = 0; i < 0; i++)')],
  ['open while closed', s => s.replace("!hlmOn(p.server) || !stack", '!stack')]
]
DEFECTS.forEach(([name, defect]) => {
  assert.throws(() => scenario(defect), e => e.message != 'the defect changes something', 'not seen: ' + name)
})
console.log('test_hlm: ' + DEFECTS.length + ' defects seen')
