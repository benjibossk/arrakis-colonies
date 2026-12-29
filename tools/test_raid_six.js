// The quiet raids, second half (dune_raid_plan.js, dune_raid_six.js): plan, tool, false seal and word, false prisoner,
// gun, fort taken for an outpost; reconnection and restart. The false desert is the one of test_raid.js.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const src = fs.readFileSync(path.join(__dirname, 'test_raid.js'), 'utf8').replace(/\r/g, '')
const cut = (a, b) => {
  const i = src.indexOf(a), j = b ? src.indexOf(b, i) : -1
  assert(i >= 0 && (!b || j > i), 'test_raid.js has moved: ' + a)
  return src.slice(i, b ? j : undefined)
}
const swap = (text, a, b) => { assert(text.indexOf(a) >= 0, 'test_raid.js has moved: ' + a); return text.replace(a, b) }
let header = cut('const root', '// ---------- the data')
header = swap(header, "read('dune_raid_more.js') + `", "read('dune_raid_more.js') + read('dune_raid_plan.js') + `")
header = swap(header, 'this.api = { ', 'this.api = { DRD_TOOLS, DRD_DECOY, DRD_FUSE, DRD_BOOM, DRD_ASK, drdPlant, drdFuse, drdPlanGuards, drdCovered, drdAsksWord, drdWordOfDay, drdDecoyCell, drdDecoySecond, drdShade, drdCell, ')
let world = cut('function desert()', '\nconst site = ') + '\n' + cut('const site = ', '\n') + '\n'
world = swap(world, 'drdSetAim, ', 'drdSetAim, drdPlanCmd, drdToolCmd, drdUseCmd, drdWordCmd, drdSixCard, drdSixReset, drdLured, drdPasses, drdUncover, drdFortified, drdHeld, drdOverHeld, drdGunOwed, drdSave, drdResetCmd: typeof drdResetCmd == \'function\' ? drdResetCmd : null, ')
world = swap(world, 'dvTellraw() {}', 'dvTellraw: (s, p, parts) => (W.said || (W.said = [])).push(parts), dvCount: (p, id) => (p.inv || {})[id] || 0, dvTake: (p, id, n) => { p.inv[id] -= n }, battleSilence: () => !!W.silence, outpostGet: () => W.posts, outpostOf: (posts, id) => posts.filter(o => o.id == id)[0] || null')
const code = header + "const game = read('dune_facing.js') + read('dune_raid.js') + read('dune_raid_aims.js')\n" + world + cut('function troops', '// wins the goal by the real clicks') +
  cut('function win(', 'const leave') + cut('const leave = ', '\n') + '\nreturn { assert, A, plain, desert, troops, begin, goTo, leave, win, site }'
const H = new Function('assert', 'fs', 'path', 'vm', 'require', '__dirname', code)(assert, fs, path, vm, require, __dirname)
const { A, desert, troops, begin, goTo, leave } = H
const root = path.join(__dirname, '..', 'server', 'kubejs')

// ---------- texts: every rs6 key in the eleven languages ----------
const files = ['dune_raid_plan.js', 'dune_raid_six.js', 'dune_raid_aims.js', 'dune_raid.js'].map(f => fs.readFileSync(path.join(root, 'server_scripts', f), 'utf8')).join('\n')
const want = [...files.matchAll(/'(rs6\.[a-z_.]*)'([^+\w]|$)/gm)].map(m => m[1]).filter(k => !k.endsWith('.'))
;['rounds', 'exit', 'gate', 'roof', 'drain', 'breach'].forEach(c => want.push('rs6.plan.' + c, 'rs6.plan.button.' + c))
Object.keys(A.DRD_TOOLS).forEach(t => ['name', 'made', 'how'].forEach(x => want.push(`rs6.tool.${t}.${x}`)))
Object.keys(A.DRD_TOOLS).forEach(t => want.push('rs6.tool.cost.' + t, `rs6.tool.${t}.done`))
;['done', 'set', 'first', 'armed'].forEach(x => want.push('rs6.gun.' + x))
want.push('rs6.aim.gun', 'rs6.step.charge', 'rs6.how.charge', 'rs6.lost.spiked', 'rs6.got.gun', 'rs6.won.gun', 'rs6.prize.nogun')
const dir = path.join(root, 'assets', 'dune', 'lang'), langs = fs.readdirSync(dir).filter(f => f.endsWith('.json'))
assert.strictEqual(langs.length, 11)
const en = JSON.parse(fs.readFileSync(path.join(dir, 'en_us.json'), 'utf8'))
langs.forEach(f => {
  const lang = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
  const missing = [...new Set(want)].filter(k => !lang['dune.' + k])
  assert.deepStrictEqual(missing, [], f + ': missing texts')
  want.forEach(k => assert.strictEqual((lang['dune.' + k].match(/%s/g) || []).length, (en['dune.' + k].match(/%s/g) || []).length, f + ' ' + k))
})
// the two other systems call in
const other = f => fs.readFileSync(path.join(root, 'server_scripts', f), 'utf8')
assert(/drdFortified\(s, p, x, z\)/.test(other('dune_outpost.js')) && /drdHeld\(s, o, p\)/.test(other('dune_outpost.js')), 'the outpost asks')
assert(/drdGunOwed\(s, battleMem\.run\)/.test(other('dune_battle.js')), 'the battle asks')

// ---------- the rules ----------
{
  const run = (aim, x) => Object.assign(A.drdStart(aim, 1, 3, 'standard', 7, null, { place: 'fort', habit: 'wary' }), x || {})
  const ids = r => A.drdPlanGuards(r, [{ id: 'gate_e' }, { id: 'roof' }, { id: 'outer' }, { id: 'feeder', posts: [] }]).map(g => g.id)
  assert.deepStrictEqual(ids(run('free')), ['gate_e', 'roof', 'outer', 'feeder'])
  assert(!ids(run('free', { card: 'gate' })).includes('gate_e') && !ids(run('free', { card: 'roof' })).includes('roof') && !ids(run('free', { card: 'drain' })).includes('outer'))
  assert(ids(run('free', { card: 'rounds' })).includes('sentry'), 'knowing the rounds costs one more man')
  for (let seed = 0; seed < 200; seed++) {
    const r = Object.assign(run('free'), { seed: seed }), d = A.drdDecoyCell(r)
    assert(d != A.drdCell(r) && d >= 0 && d < 3, 'two different hatches')
    const day = A.drdWordOfDay(r, 5)
    assert(day >= 0 && day < 6 && day == Math.floor(day))
  }
  const two = A.drdPlanGuards(run('free', { decoy: 1 }), [{ id: 'gate_e' }, { id: 'feeder', posts: [] }])
  assert(two.length == 1 && two[0].posts.length == 4, 'the food goes to both hatches')
  const fake = { state: 'up', follow: true }
  let n = 0; while (!A.drdDecoySecond(fake)) n++
  assert.strictEqual(n, A.DRD_DECOY.walk - 1)
  const still = { state: 'up' }
  n = 0; while (!A.drdDecoySecond(still)) n++
  assert.strictEqual(n, A.DRD_DECOY.wait - 1)
  assert(!A.drdDecoySecond({ state: 'shut' }))
  const who = { name: 'ana', head: 'dune:harkonnen_helmet', chest: 'dune:harkonnen_chestplate', guard: 'court', dist: 3 }
  const worn = { cover: { ana: true }, alert: 'calm' }
  assert(A.drdCovered(worn, who))
  ;[{ crouch: true }, { sprint: true }, { head: 'minecraft:air' }, { chest: 'minecraft:air' }, { guard: 'officer' }, { name: 'bo' }]
    .forEach(x => assert(!A.drdCovered(worn, Object.assign({}, who, x)), JSON.stringify(x)))
  assert(!A.drdCovered(Object.assign({}, worn, { alert: 'alarm' }), who), 'no seal in an alarm')
  assert(!A.drdAsksWord({}) && !A.drdAsksWord({ last: { way: 'roof' } }) && A.drdAsksWord({ last: { way: 'gate' } }) && A.drdAsksWord({ last: { seal: true } }))
  assert.strictEqual(A.drdPlant(run('store'), 0), '')
}

// ---------- the table ----------
const table = (W, p) => { p.level.getBlock = (x, y, z) => ({ id: W.blocks[[x, y, z].join()] || 'minecraft:air' }) }
function at(place, aim) {
  const W = desert(); troops(W); W.blocks = {}; W.said = []; W.posts = []
  const ana = W.player('ana'); table(W, ana)
  W.f.drdSetAim(W.s, ana, place, aim)
  return { W, ana, data: () => W.f.drdLoad(W.s) }
}
{
  const { W, ana, data } = at('fort', 'free')
  W.f.drdPlanCmd(W.s, ana, 'roof')
  assert(!data().card && W.told.includes('rs6.table.need'), 'no table, no plan')
  W.blocks['2,72,1'] = 'minecraft:cartography_table'
  W.f.drdPlanCmd(W.s, ana, 'roof')
  assert.strictEqual(data().card, 'roof')
  ana.inv = { 'minecraft:string': 4 }
  W.f.drdToolCmd(W.s, ana, 'line')
  assert(!data().tool && ana.inv['minecraft:string'] == 4 && W.told.includes('rs6.tool.cost.line'), 'short of iron: nothing is taken')
  ana.inv['minecraft:iron_ingot'] = 2
  W.f.drdToolCmd(W.s, ana, 'line')
  assert(data().tool == 'line' && ana.inv['minecraft:string'] == 0 && ana.inv['minecraft:iron_ingot'] == 1)
  W.f.drdToolCmd(W.s, ana, 'mask')
  assert(data().tool == 'line' && W.told.includes('rs6.tool.have'), 'one tool')
  W.f.restart()
  assert(data().card == 'roof' && data().tool == 'line', 'the plan survives a restart')
  W.f.drdStartCmd(W.s, ana)
  const run = data().run
  assert(run.card == 'roof' && run.tool.id == 'line' && !data().card && !data().tool)
  W.f.drdPlanCmd(W.s, ana, 'gate')
  assert(!data().card && W.told.includes('raid.busy'), 'no new plan during a raid')
}
{
  const { W, ana, data } = at('tower', 'free')
  W.blocks['1,72,1'] = 'minecraft:cartography_table'
  W.f.drdPlanCmd(W.s, ana, 'drain')
  assert(!data().card && W.told.includes('rs6.plan.no_way'), 'a tower has no drain')
  W.f.drdPlanCmd(W.s, ana, 'rounds')
  W.f.drdStartCmd(W.s, ana)
  assert(data().run.known && data().run.card == 'rounds')
}

// ---------- the gun, at the fort ----------
const click = (T, p, c, item) => {
  p.mainHandItem = { id: item || 'minecraft:air' }
  return T.W.fire('rightClicked', { player: p, server: T.W.s, hand: 'MAIN_HAND', block: { x: T.data.site.x + c[0], y: T.data.site.y + c[1], z: T.data.site.z + c[2], level: p.level } })
}
const touch = (T, p, en, item) => { p.mainHandItem = { id: item || 'minecraft:air' }; return T.W.fire('entityInteracted', { player: p, server: T.W.s, hand: 'MAIN_HAND', target: en }) }
function raid(place, aim, extra) {
  const T = begin(place, aim, extra)
  T.W.said = []; T.W.posts = []; T.W.blocks = {}
  ;[T.ana, T.bo].forEach(p => { table(T.W, p); p.level.getBlock = (x, y, z) => ({ id: T.W.blocks[[x, y, z].join()] || 'minecraft:air' }) })
  // the data of the game is read from what was saved, so that each step is also a restart's
  T.reload = () => { T.W.f.restart(); T.data = T.W.f.drdLoad(T.W.s); T.W.second(4) }
  return T
}
// the men stand far from where the test is working, so nobody sees it
const away = (T, keep) => T.W.ents.forEach(en => { if (!keep || en != keep) Object.assign(en, { x: T.data.site.x - 200, z: T.data.site.z - 200 }) })
const quiet = T => { T.W.ents.forEach(en => { en.hasLineOfSight = () => false }) }
const gun = A.DRD_PLACES.fort.gun
{
  const T = raid('fort', 'gun')
  assert(T.W.cmds.some(c => c.includes('blast_furnace')) && T.W.cmds.some(c => c.includes('polished_basalt')), 'the gun stands')
  goTo(T.ana, T.data.site, [23, 1, 27]); quiet(T)
  assert(click(T, T.ana, gun.parts[0]).cancelled)
  assert(!T.data.run.charges && T.W.told.includes('raid.cache.sneak'))
  T.ana.crouch = true
  click(T, T.ana, gun.parts[0])
  assert(T.data.run.charges && T.W.told.includes('rs6.gun.first'))
  click(T, T.ana, gun.parts[0]); assert(T.W.told.includes('rs6.gun.set'))
  // a lone charge burns out
  away(T); T.W.second(A.DRD_FUSE + 1)
  assert(!Object.keys(T.data.run.charges || {}).length && T.W.told.includes('rs6.gun.fizzle'))
  // restart between the two charges
  click(T, T.ana, gun.parts[0]); T.reload(); quiet(T); away(T)
  goTo(T.ana, T.data.site, [27, 1, 32])
  click(T, T.ana, gun.parts[1])
  assert(T.data.run.blast && T.W.told.includes('rs6.gun.armed'), 'the second charge arms')
  T.W.second(3); T.reload(); quiet(T); away(T)
  assert(T.data.run.blast && !T.data.run.copied)
  T.W.cmds.length = 0
  T.W.second(A.DRD_BOOM)
  assert(T.data.run.copied && T.data.run.alert == 'alarm' && T.W.told.includes('rs6.got.gun'), 'it blows, and everybody hears')
  assert(T.W.cmds.some(c => / setblock .* minecraft:air$/.test(c)))
  T.W.told.length = 0
  leave(T, T.ana)
  assert(!T.data.run && T.data.gunBroken && T.W.told.includes('rs6.prize.nogun'))
  const fight = { b: { foe: 'sardaukar' }, downed: [] }
  T.W.silence = true
  T.W.f.drdGunOwed(T.W.s, fight); assert(!fight.downed.length, 'only their own guns')
  fight.b.foe = 'harkonnen'; T.W.silence = false
  T.W.f.drdGunOwed(T.W.s, fight); assert(!fight.downed.length && T.W.f.drdLoad(T.W.s).gunBroken, 'kept for a battle with guns')
  T.W.silence = true
  T.W.f.drdGunOwed(T.W.s, fight); T.W.f.drdGunOwed(T.W.s, fight)
  assert.deepStrictEqual(fight.downed, [0], 'once')
}
{
  // a man who walks up to a lone charge finds it
  const T = raid('fort', 'gun')
  goTo(T.ana, T.data.site, [23, 1, 27]); T.ana.crouch = true; quiet(T)
  click(T, T.ana, gun.parts[0])
  goTo(T.ana, T.data.site, [-20, 1, 5]); away(T)
  Object.assign(T.W.find('court'), { x: T.data.site.x + 23.5, y: T.data.site.y + 1, z: T.data.site.z + 29.5 })
  T.W.second()
  assert(!Object.keys(T.data.run.charges || {}).length && T.W.told.includes('rs6.gun.found'))
}

// ---------- the tools ----------
const use = (T, p) => T.W.f.drdUseCmd(T.W.s, p)
const tool = id => ({ tool: { id: id, used: false } })
{
  const T = raid('fort', 'gun', tool('mask'))
  goTo(T.ana, T.data.site, [23, 1, 27]); quiet(T)
  use(T, T.ana)
  assert(T.data.run.mask && T.data.run.tool.used && A.drdShade(T.data.run, 'ana') < 1 && A.drdShade(T.data.run, 'bo') == 1)
  use(T, T.ana); assert(T.W.told.includes('rs6.tool.none'), 'one use')
  away(T); T.reload(); assert(T.data.run.mask, 'the mask survives a restart'); away(T); T.W.second(20)
  assert(!T.data.run.mask && A.drdShade(T.data.run, 'ana') == 1)
}
{
  const T = raid('fort', 'gun', tool('lure'))
  goTo(T.ana, T.data.site, [23, 1, 27]); quiet(T)
  use(T, T.ana)
  const lure = T.data.run.lure
  assert(lure && T.data.run.lureT)
  const men = [5, 1, 9, 60].map((d, i) => ({ uuid: 'm' + i, x: lure.x + d, z: lure.z }))
  assert.deepStrictEqual(Object.keys(T.W.f.drdLured({ lure: lure, alert: 'calm' }, men)).sort(), ['m0', 'm1'], 'the two nearest')
  assert.deepStrictEqual(Object.keys(T.W.f.drdLured({ lure: lure, alert: 'alarm' }, men)), [])
  away(T); T.W.second(35)
  assert(!T.data.run.lure)
}
{
  const T = raid('fort', 'gun', tool('line'))
  goTo(T.ana, T.data.site, [23, 1, 27]); quiet(T)
  T.ana.getLookAngle = () => ({ x: () => 0, y: () => 0, z: () => 1 })
  let moved = null
  T.ana.teleportTo = (x, y, z) => { moved = [x, y, z] }
  use(T, T.ana)
  assert(!moved && !T.data.run.tool.used && T.W.told.includes('rs6.tool.line.no'), 'no ledge: the line is kept')
  const x = Math.floor(T.ana.x), y = Math.floor(T.ana.y), z = Math.floor(T.ana.z) + 1
  T.W.blocks[[x, y + 5, z].join()] = 'minecraft:stone'
  use(T, T.ana)
  assert.deepStrictEqual(moved, [x + 0.5, y + 6, z + 0.5])
  assert(T.data.run.tool.used && T.data.run.part.ana)
}
{
  const T = raid('fort', 'gun', tool('charge'))
  const wall = (p, c) => { T.W.blocks[[T.data.site.x + c[0], T.data.site.y + c[1], T.data.site.z + c[2]].join()] = 'minecraft:deepslate_bricks'; const e = { player: p, server: T.W.s, hand: 'MAIN_HAND', block: { x: T.data.site.x + c[0], y: T.data.site.y + c[1], z: T.data.site.z + c[2], level: p.level } }; return T.W.fire('rightClicked', e) }
  goTo(T.ana, T.data.site, [3, 1, 20]); quiet(T)
  T.ana.crouch = true
  T.W.cmds.length = 0
  wall(T.ana, [3, 1, 21]); assert(!T.W.cmds.some(c => c.includes('setblock')), 'not armed yet')
  use(T, T.ana); assert(T.data.run.armed == 'ana' && !T.data.run.tool.used)
  wall(T.bo, [3, 1, 21]); assert(!T.data.run.tool.used, 'only the bearer')
  wall(T.ana, [-3, 1, 21]); assert(!T.data.run.tool.used && T.W.told.includes('rs6.tool.charge.no'), 'not outside the fort')
  T.W.cmds.length = 0
  wall(T.ana, gun.parts[0]); assert(!T.data.run.tool.used && !T.W.cmds.some(c => c.includes('setblock') && c.includes('air')), 'not the goal')
  T.W.cmds.length = 0
  wall(T.ana, [3, 1, 21])
  assert(T.data.run.tool.used && !T.data.run.armed && T.data.run.alert == 'calm')
  assert(T.W.cmds.some(c => c.endsWith(`setblock ${T.data.site.x + 3} ${T.data.site.y + 1} ${T.data.site.z + 21} minecraft:air`)), 'opened')
}

// ---------- the false seal and the word ----------
const dress = p => { p.headArmorItem = { id: 'dune:harkonnen_helmet' }; p.chestArmorItem = { id: 'dune:harkonnen_chestplate' } }
function sealed() {
  const T = raid('fort', 'gun', Object.assign(tool('seal'), { asks: true, word: 2 }))
  goTo(T.ana, T.data.site, [-20, 1, 5]); quiet(T)
  use(T, T.ana)
  assert(!T.data.run.tool.used && T.W.told.includes('rs6.tool.seal.no'), 'the livery first')
  dress(T.ana); use(T, T.ana)
  assert(T.data.run.cover.ana && T.data.run.tool.used)
  return T
}
const gateZone = [24, 1, 44]
{
  // the word is learnt by crouching near a talker
  const T = raid('fort', 'gun', Object.assign(tool('seal'), { asks: true, word: 2 }))
  quiet(T); away(T)
  const talker = T.W.find('court')
  Object.assign(talker, { x: T.data.site.x - 20, y: T.data.site.y + 1, z: T.data.site.z + 9 })
  T.ana.crouch = false; T.W.second(20); assert(!T.data.run.knows, 'standing hears nothing')
  Object.assign(talker, { x: T.data.site.x - 20, y: T.data.site.y + 1, z: T.data.site.z + 9 })
  T.ana.crouch = true; T.W.second(20)
  assert(T.data.run.knows && T.W.told.includes('rs6.word.known'))
}
{
  const T = sealed()
  goTo(T.ana, T.data.site, gateZone); away(T); T.W.second()
  assert(T.data.run.ask && T.data.run.ask.name == 'ana' && T.W.told.includes('rs6.word.ask') && T.W.said.length, 'asked at the gate')
  assert(T.W.f.drdPasses(T.data.run, T.ana, { x: T.ana.x, y: T.ana.y, z: T.ana.z, getTags: () => [] }), 'time to answer')
  T.W.f.drdWordCmd(T.W.s, T.bo, 2); assert(T.data.run.ask, 'the question was to ana')
  T.W.f.drdWordCmd(T.W.s, T.ana, 2)
  assert(!T.data.run.ask && T.data.run.passed.ana && T.data.run.alert == 'calm')
  away(T); T.W.second(3); assert(!T.data.run.ask, 'asked once')
  T.reload(); assert(T.data.run.cover.ana && T.data.run.passed.ana, 'restart, reconnection')
  T.W.f.drdUncover(T.data.run, T.ana); assert(!T.data.run.cover.ana && T.W.told.includes('rs6.seal.blown'))
}
{
  const T = sealed()
  goTo(T.ana, T.data.site, gateZone); away(T); T.W.second()
  T.W.f.drdWordCmd(T.W.s, T.ana, 1)
  assert(T.data.run.alert == 'alarm' && !T.data.run.cover.ana && T.W.told.includes('rs6.word.wrong'))
}
{
  const T = sealed()
  goTo(T.ana, T.data.site, gateZone); away(T); T.W.second()
  T.W.second(A.DRD_ASK + 1)
  assert(!T.data.run.ask && T.data.run.alert == 'alarm' && !T.data.run.cover.ana, 'no answer')
}
{
  // gone from the server while asked: no alarm for an empty place, nothing stuck
  const T = sealed()
  goTo(T.ana, T.data.site, gateZone); away(T); T.W.second()
  T.W.players.splice(T.W.players.indexOf(T.ana), 1)
  T.W.second(A.DRD_ASK + 1)
  assert(!T.data.run.ask && T.data.run.alert == 'calm')
}

// ---------- the false prisoner ----------
const cells = A.DRD_PLACES.fort.cells
function two() {
  const T = begin('fort', 'free')
  T.data.run.key = true
  T.data.run.decoy = A.drdDecoyCell(T.data.run)
  T.W.said = []; T.W.posts = []; T.W.blocks = {}
  quiet(T)
  T.reload = () => { T.W.f.restart(); T.data = T.W.f.drdLoad(T.W.s); T.W.second(4) }
  T.W.told.length = 0; T.W.f.drdSixCard(T.W.s, T.ana, T.data)
  assert(T.W.told.includes('rs6.decoy.hint'), 'the players are told how to tell them apart')
  T.fake = T.data.run.decoy
  T.real = A.drdCell(T.data.run)
  T.up = () => {
    goTo(T.ana, T.data.site, cells[T.fake].front); away(T)
    assert(click(T, T.ana, cells[T.fake].at).cancelled)
    assert(T.data.run.fake.state == 'up' && !T.data.run.copied)
    T.W.second(2); quiet(T)
    const en = T.W.find('decoy')
    assert(en && en.safe, 'he climbs out, and cannot be killed')
    return en
  }
  return T
}
{
  const { W, ana, data } = at('fort', 'free')
  W.f.drdStartCmd(W.s, ana); assert(data().run.decoy == null, 'the first raid has one man')
  const second = at('fort', 'free'), d = second.data()
  d.com = Object.assign(d.com, { won: 1, first: 0 }); second.W.f.drdSave(second.W.s)
  second.W.f.drdStartCmd(second.W.s, second.ana)
  assert(second.data().run.decoy != null, 'a commander who was beaten once sets a trap')
}
{
  const T = two()
  const en = T.up()
  touch(T, T.ana, en)
  assert(T.data.run.fake.follow && T.W.told.includes('tr_raid.escort.follows'))
  touch(T, T.ana, en); assert(!T.data.run.fake.follow)
  touch(T, T.ana, en)
  T.W.told.length = 0
  away(T, en); T.W.second(A.DRD_DECOY.walk + 1)
  assert(T.data.run.fake.state == 'gone' && T.data.run.alert == 'alarm' && !T.W.find('decoy') && T.W.told.includes('rs6.decoy.cry'), 'he cries out')
}
{
  const T = two()
  T.up()
  away(T, T.W.find('decoy')); T.W.second(A.DRD_DECOY.wait + 1)
  assert(T.data.run.fake.state == 'gone' && T.data.run.alert == 'alarm', 'left alone he cries out too')
}
{
  // seen through: sent down again, without a cry; and a restart brings him back where he was
  const T = two()
  T.up()
  away(T, T.W.find('decoy')); T.reload(); T.W.second(2); quiet(T)
  assert(T.W.find('decoy') && T.data.run.fake.state == 'up', 'there again after a restart')
  assert.strictEqual(T.W.ents.filter(x => x.getTags().contains('drg_decoy')).length, 1)
  goTo(T.ana, T.data.site, cells[T.fake].front); T.ana.crouch = true
  click(T, T.ana, cells[T.fake].at)
  assert(T.data.run.fake.state == 'shut' && !T.W.find('decoy') && T.data.run.alert == 'calm')
  // and the true one
  goTo(T.ana, T.data.site, cells[T.real].front); away(T)
  click(T, T.ana, cells[T.real].at)
  assert(T.data.run.copied && T.data.run.wait, 'the true one waits to be taken')
}
{
  // the true one taken for false: shut in again, to be freed once more
  const T = two()
  goTo(T.ana, T.data.site, cells[T.real].front); away(T)
  click(T, T.ana, cells[T.real].at)
  assert(T.data.run.copied)
  T.W.second(2); quiet(T)
  const en = T.W.find('escort')
  Object.assign(en, { x: T.data.site.x + cells[T.real].front[0], z: T.data.site.z + cells[T.real].front[2] })
  T.data.run.at = { x: Math.floor(en.x), y: Math.floor(en.y), z: Math.floor(en.z) }
  goTo(T.ana, T.data.site, cells[T.real].front); T.ana.crouch = true
  click(T, T.ana, cells[T.real].at)
  assert(!T.data.run.copied && !T.W.find('escort') && T.W.told.includes('rs6.decoy.shut'))
  click(T, T.ana, cells[T.real].at)
  assert(T.data.run.copied, 'freed again')
}

// ---------- the fort taken, held for an outpost ----------
function taken() {
  const T = raid('fort', 'gun')
  T.data.com.won = 2; T.W.f.drdSave(T.W.s)   // his last defeat: a new commander comes
  goTo(T.ana, T.data.site, [23, 1, 27]); T.ana.crouch = true; quiet(T)
  click(T, T.ana, gun.parts[0])
  goTo(T.ana, T.data.site, [27, 1, 32]); click(T, T.ana, gun.parts[1])
  away(T); T.W.second(A.DRD_BOOM)
  leave(T, T.ana)
  assert(!T.data.run && T.data.deed && !T.data.old.length, 'the fort stays a while')
  assert(T.W.told.includes('rs6.fort.deed'))
  T.mid = { x: T.data.deed.site.x + 24, z: T.data.deed.site.z + 24 }
  return T
}
{
  const T = taken(), s = T.W.s
  assert(T.W.f.drdFortified(s, T.ana, T.mid.x, T.mid.z))
  assert(!T.W.f.drdFortified(s, { username: 'stranger' }, T.mid.x, T.mid.z), 'the raiders only')
  assert(!T.W.f.drdFortified(s, T.ana, T.mid.x + 200, T.mid.z), 'at the fort only')
  assert(T.W.f.drdOverHeld(s, Object.assign({ place: 'fort' }, T.data.deed.site)), 'no new fort over it')
  T.W.posts = [{ id: 7 }]
  T.W.f.drdHeld(s, { id: 7, x: T.mid.x, z: T.mid.z }, T.ana)
  let data = T.W.f.drdLoad(s)
  assert(!data.deed && data.held.length == 1 && T.W.told.includes('rs6.fort.held'))
  T.W.second(5); data = T.W.f.drdLoad(s)
  assert(data.held.length == 1 && !data.old.length, 'kept while the post stands')
  T.W.players.forEach(p => { p.x = data.held[0].site.x + 20; p.z = data.held[0].site.z + 20 })
  T.W.posts = []; T.W.second(2); data = T.W.f.drdLoad(s)
  assert(!data.held.length && data.old.length == 1, 'the ground is given back once the post is gone')
}
{
  const T = taken()
  T.W.f.restart()
  assert(T.W.f.drdLoad(T.W.s).deed, 'the deed survives a restart')
  T.W.players.forEach(p => { p.x = T.data.deed.site.x + 20; p.z = T.data.deed.site.z + 20 })
  T.W.second(1810)
  const data = T.W.f.drdLoad(T.W.s)
  assert(!data.deed && data.old.length == 1, 'no outpost in time')
}
{
  const T = taken(), old = T.data.deed.site
  T.ana.x += 400; T.W.f.drdStartCmd(T.W.s, T.ana)
  const data = T.W.f.drdLoad(T.W.s)
  assert(data.run && !data.deed && data.old.some(o => o.x == old.x && o.z == old.z), 'a new raid releases the deed')
}
console.log('raid, second half: ok')
