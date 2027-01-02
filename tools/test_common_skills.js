// The common skill tree: its data, its points, the return of the old points, its experience and every effect.
// node tools/test_common_skills.js
// The real scripts run on a false game: this does not replace a try in game.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const ROOT = path.join(__dirname, '../server/kubejs')
const read = f => fs.readFileSync(path.join(ROOT, 'server_scripts', f), 'utf8')
const TREES = path.join(ROOT, 'data/dune/puffish_skills')
const json = f => JSON.parse(fs.readFileSync(path.join(TREES, f), 'utf8'))

// ---------- the data of the tree ----------
const skills = json('categories/common/definitions.json'), places = json('categories/common/skills.json')
const links = json('categories/common/connections.json').normal.bidirectional, category = json('categories/common/category.json')
const levels = json('categories/common/experience.json')
const branches = {}
Object.keys(places).forEach(k => { const d = skills[places[k].definition]; (branches[k.split('_')[0]] = branches[k.split('_')[0]] || []).push([k, d.cost]) })
assert.deepStrictEqual(Object.keys(branches), ['craft', 'explore', 'fight', 'trade', 'build'])
const sum = l => l.reduce((n, x) => n + x[1], 0)
let total = 0
for (const b in branches) { assert.strictEqual(branches[b].length, 6, b); assert.strictEqual(sum(branches[b]), 10, b); total += sum(branches[b]) }
assert.strictEqual(total, 50)
assert.strictEqual(levels.level_limit, 25); assert.strictEqual(category.spent_points_limit, 25); assert.strictEqual(category.starting_points, 0)
assert(category.spent_points_limit < total, 'the whole tree can be filled')
// every skill can be reached from the first one of its branch
for (const b in branches) {
  const seen = new Set(branches[b].map(x => x[0]).filter(k => places[k].root))
  assert.strictEqual(seen.size, 1, b + ' has one entrance')
  for (let i = 0; i < 6; i++) links.forEach(([x, y]) => { if (seen.has(x)) seen.add(y); else if (seen.has(y)) seen.add(x) })
  assert.strictEqual(seen.size, 6, b + ' has a skill out of reach')
}
// five old trees are gone, those of the Houses stay
const config = json('config.json').categories.map(String)
for (const old of ['bene_gesserit', 'ginaz', 'mentat', 'planetologue', 'troupier']) {
  assert(!fs.existsSync(path.join(TREES, 'categories', old)), old + ' is still there'); assert(!config.includes(old), old)
}
assert(config.includes('common')); assert.strictEqual(config.filter(c => c.startsWith('house_')).length, 6)

// ---------- a false game ----------
class Tag {
  constructor(o) { this.o = o || {} }
  getCompound(k) { return this.o[k] instanceof Tag ? this.o[k] : new Tag() }
  getInt(k) { return Number(this.o[k] || 0) } putInt(k, v) { this.o[k] = v | 0 }
  getBoolean(k) { return !!this.o[k] } putBoolean(k, v) { this.o[k] = v }
  contains(k) { return k in this.o } put(k, v) { this.o[k] = v } size() { return Object.keys(this.o).length }
  getAllKeys() { return new Set(Object.keys(this.o)) }
  getList(k) { const l = this.o[k] || []; return { size: () => l.length, getString: i => l[i] } }
}
const need = l => Math.min(40 + 30 * Math.pow(l, 1.1), 1200)
function game(source) {
  const on = {}, w = { day: 0, old: {}, xp: 0, given: {}, said: [], reads: 0, biome: 'dune:erg' }
  const level = () => { let n = 0, left = w.xp; while (n < 25 && left >= Math.floor(need(n))) left -= Math.floor(need(n++)); return n }
  const exp = { getTotal: () => w.xp, setTotal: (p, n) => { w.xp = n }, addTotal: (p, n) => { w.xp += n }, getLevel: level }
  const cat = { getExperience: () => ({ get: () => exp }), getPoints: (p, at) => w.given[at] || 0, setPointsSilently: (p, at, n) => { w.given[at] = n } }
  const classes = {
    SkillsAPI: { getCategory: id => ({ isPresent: () => id == 'dune:common' && !w.broken, get: () => cat }) }, ResourceLocation: { parse: x => x }, CompoundTag: Tag,
    ServerData: { getOrCreate: () => ({ getPlayerData: () => ({ writeNbt: t => { w.reads++; t.put('categories', new Tag(w.old)); return t } }) }) }
  }
  const hook = n => new Proxy({}, { get: (t, k) => (...a) => { on[n + '.' + k] = a[a.length - 1] } })
  const ctx = { console, Java: { loadClass: n => { const c = classes[n.split('.').pop()]; assert(c, n); return c } } }
  for (const n of ['ItemEvents', 'BlockEvents', 'PlayerEvents', 'ServerEvents', 'NativeEvents']) ctx[n] = hook(n)
  vm.createContext(ctx); vm.runInContext(source + '\n;this.R = { COMMON, COMMON_XP, COMMON_TAGS }', ctx)
  w.ctx = ctx; w.on = on; w.tags = new Set()
  w.server = { tickCount: 7, overworld: () => ({ time: w.day * 24000 + 5 }), scheduleInTicks: (n, f) => f(), runCommandSilent: c => w.said.push(c) }
  w.tool = { isEmpty: () => false, isDamageableItem: () => true, hasTag: () => w.digs !== false, damageValue: 10 }
  w.p = w.player = {
    username: 'Ann', uuid: 'u', server: w.server, persistentData: new Tag(), isPlayer: () => true, isCreative: () => !!w.creative, isSpectator: () => false,
    tags: { contains: t => w.tags.has(t), remove: t => w.tags.delete(t) }, mainHandItem: w.tool, blockPosition: () => 0, level: { getBiome: () => ({ getRegisteredName: () => w.biome }) }
  }
  w.server.players = [w.p]
  w.login = () => on['PlayerEvents.loggedIn']({ server: w.server, player: w.p })
  w.tick = n => { w.server.tickCount = n; on['ServerEvents.tick']({ server: w.server }) }
  w.craft = id => on['ItemEvents.crafted']({ player: w.p, item: { id } })
  w.place = () => on['BlockEvents.placed']({ player: w.p })
  w.back = () => w.given['dune:old_trees'] || 0
  w.points = () => level() + w.back()
  w.level = level
  w.skill = (...t) => { w.tags = new Set(t.map(x => 'dune_cs_' + x)) }
  return w
}
const old = (skills, xp, points) => new Tag({ unlocked_skills: skills, experience: xp, points: new Tag({ 'puffish_skills:experience': points }) })

// ---------- the old points, the experience, the small effects ----------
function check(source) {
  // a new player: nothing handed back, nothing said
  let w = game(source); w.login(); assert.strictEqual(w.points(), 0); assert.deepStrictEqual(w.said, [])
  // ten points spent in two trees: given back once, whatever the number of connections and restarts
  w = game(source); w.tags = new Set(['dune_voix', 'dune_still', 'faction_atreides'])
  w.old = { 'dune:ginaz': old(['a', 'b', 'idaho'], 0, 5), 'dune:bene_gesserit': old(['x', 'y', 'voix', 'z'], 0, 5), 'dune:house_atreides': old(['q', 'r'], 0, 9) }
  w.login(); assert.strictEqual(w.back(), 10); assert.strictEqual(w.said.length, 1); assert(w.said[0].includes('dune.skill.common.back') && w.said[0].includes('"10"'))
  assert.deepStrictEqual([...w.tags].sort(), ['dune_voix', 'faction_atreides'], 'the tags of the dead trees stay, or too many go')
  w.tags.add('dune_still')   // bought again in the common tree
  for (let i = 0; i < 5; i++) { w.login(); w.tick(27 + 20 * i) }
  assert.strictEqual(w.points(), 10, 'points added at each connection'); assert.strictEqual(w.said.length, 1); assert(w.tags.has('dune_still'), 'a skill bought again is lost'); assert(w.tags.has('dune_voix'), 'the Voice of the old school is lost')
  assert.strictEqual(w.reads, 1)
  // the levels repay the advance: the sum never goes down and never passes the cap
  let before = w.points()
  for (let i = 0; i < 300; i++) { w.xp += 60; w.tick(1007 + 20 * i); assert(w.points() >= before && w.points() <= 25, w.points() + ' points'); before = w.points() }
  assert.strictEqual(w.points(), 25); assert.strictEqual(w.back(), 0)
  // earned and not spent counts too; everything full (250 points) is capped
  w = game(source); w.old = { 'dune:mentat': old([], 100, 14), 'dune:troupier': old(['a'], 100, 14) }; w.login(); assert.strictEqual(w.points(), 14)
  assert.strictEqual(w.xp, 100, 'the experience of the old trees is lost')
  w = game(source); w.old = { 'dune:mentat': old([], 90000, 50) }; w.login(); assert.strictEqual(w.points(), 25)
  // without the tree (a broken data pack) nothing is marked: the next connection does it
  w = game(source); w.old = { 'dune:mentat': old(['a'], 0, 3) }; w.broken = true; w.login(); w.broken = false; w.login(); assert.strictEqual(w.points(), 3)

  // first craft pays once, a day pays no more than its limit, the next day pays again
  w = game(source)
  w.craft('a'); w.craft('a'); assert.strictEqual(w.xp, 10)
  for (let i = 0; i < 40; i++) w.craft('i' + i)
  assert.strictEqual(w.xp, 100, 'no daily limit'); w.day++; w.craft('b'); assert.strictEqual(w.xp, 110)
  for (const k in w.ctx.R.COMMON_XP) {
    const [one, most] = w.ctx.R.COMMON_XP[k]; w.day++; w.xp = 0
    assert.strictEqual(w.ctx.commonXp(w.p, k), one, k); for (let i = 0; i < 50; i++) w.ctx.commonXp(w.p, k); assert.strictEqual(w.xp, most, k)
  }
  // lifetime limit of the first times
  w = game(source); for (let d = 0; d < 60; d++) { w.day = d; for (let i = 0; i < 10; i++) w.craft('x' + d + '_' + i) } assert.strictEqual(w.xp, 1500)
  // blocks, biomes, and nothing in creative
  w = game(source); for (let i = 0; i < 32; i++) w.place(); assert.strictEqual(w.xp, 2)
  w = game(source); w.tick(207); w.tick(407); assert.strictEqual(w.xp, 15); w.biome = 'dune:rock'; w.tick(607); assert.strictEqual(w.xp, 30)
  w = game(source); w.creative = true; w.craft('a'); w.tick(207); for (let i = 0; i < 32; i++) w.place(); assert.strictEqual(w.xp, 0)
  // the tool in hand
  w = game(source); w.tick(607); assert.strictEqual(w.tool.damageValue, 10)
  w.skill('care'); w.tick(1207); assert.strictEqual(w.tool.damageValue, 9); w.skill('care', 'care2'); w.tick(1807); assert.strictEqual(w.tool.damageValue, 7)
  w.digs = false; w.tick(2407); assert.strictEqual(w.tool.damageValue, 7, 'anything in hand is repaired')
  w.digs = true; w.tool.damageValue = 1; w.tick(3007); assert.strictEqual(w.tool.damageValue, 0)
  // the anvil
  const anvil = () => { let c = 0.12; w.on['NativeEvents.onEvent']({ getEntity: () => w.p, setBreakChance: n => { c = n } }); return c }
  w.skill(); assert.strictEqual(anvil(), 0.12); w.skill('anvil'); assert.strictEqual(anvil(), 0)
  // prices and pays
  const price = n => w.ctx.commonPrice(w.p, n)
  w.skill(); assert.deepStrictEqual([2, 4, 20].map(price), [2, 4, 20]); w.skill('price'); assert.deepStrictEqual([2, 9, 10, 20].map(price), [2, 9, 8, 18])
  w.skill('price', 'price2'); assert.deepStrictEqual([2, 5, 20, 40].map(price), [2, 5, 16, 34])
  w.skill(); assert.strictEqual(w.ctx.commonPay(w.p, 'deal', 100, 0.2), 100)
  w.skill('deal'); assert.strictEqual(w.ctx.commonPay(w.p, 'deal', 100, 0.2), 120); assert.strictEqual(w.ctx.commonPay(w.p, 'deal', 2, 0.2), 3, 'a skill that gives nothing'); assert.strictEqual(w.ctx.commonPay(w.p, 'deal', 0, 0.2), 0)
}
const SOURCE = read('dune_common_skills.js')
check(SOURCE)
for (const [a, b] of [
  ["if (!d.getBoolean('common_moved'))", 'if (true)'], ["Math.min(COMMON.cap, back) - c.getExperience().get().getLevel(p)", 'back'], ['cap: 25', 'cap: 99'],
  ['rule[1] - today.getInt(kind)', 'rule[1]'], ["today.getInt('day') != day", 'false'], ['if (seen.contains(id) || seen.size() >= max) return false', ''], ['seen.size() >= max', 'false'],
  ["!tool.hasTag('minecraft:enchantable/mining')", 'false'], ["    d.putBoolean('common_moved', true)\n", ''], ['if (c != null) commonAdvance(p, c)', ''],
  ['old.xp > xp.getTotal(p)', 'false'], ['COMMON_OLD_TAGS.forEach(t => p.tags.remove(t))', ''], ['asked >= 10', 'true']]) {
  assert(SOURCE.includes(a), 'defect not applicable: ' + a)
  let seen = false; try { check(SOURCE.replace(a, () => b)) } catch (x) { seen = true }
  assert(seen, 'defect not seen: ' + a)
}

// ---------- the tags ----------
const given = new Set(), plain = new Set()
for (const k in skills) for (const r of skills[k].rewards) if (r.data.tag) (r.data.tag.startsWith('dune_cs_') ? given : plain).add(r.data.tag.replace('dune_cs_', ''))
const R = game(SOURCE).ctx.R
assert.deepStrictEqual([...given].sort(), [...R.COMMON_TAGS].sort()); assert.deepStrictEqual([...plain].sort(), ['dune_sidestep', 'dune_still'], 'the Voice is taught, never bought')
assert(read('dune_voix.js').includes("contains('dune_voix')") && read('dune_prana.js').includes("contains('dune_still')") && read('dune_prana.js').includes("contains('dune_sidestep')"))

// ---------- the scripts that pay, with the real functions ----------
// One function of a script, on a game where everything unknown answers itself
const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : any, apply: () => any, construct: () => any })
const NONE = ['commonPay', 'commonXp', 'commonSkill', 'commonPrice']
function play(file, name, env) {
  const m = read(file).match(new RegExp('\\nfunction ' + name + '\\([\\s\\S]*?\\n\\}'))
  assert(m, file + ': ' + name)
  const scope = new Proxy(env, { has: () => true, get: (t, k) => k === Symbol.unscopables ? undefined : k in t ? t[k] : NONE.includes(k) ? undefined : k in globalThis ? globalThis[k] : any })
  return new Function('scope', 'with (scope) { return (' + m[0].trim() + ') }')(scope)
}
// run: what one delivery gives, without the script, without the skill and with it
function pays(label, tag, kind, run, plain, more, xp) {
  const w = game(SOURCE), real = { commonPay: w.ctx.commonPay, commonXp: w.ctx.commonXp, commonSkill: (p, t) => w.tags.has('dune_cs_' + t) }
  assert.deepStrictEqual(run({}, w.p), plain, label + ' without the script')
  assert.deepStrictEqual(run(real, w.p), plain, label + ' without the skill'); assert.strictEqual(w.xp, xp, label + ': experience')
  w.skill(...tag); assert.deepStrictEqual(run(real, w.p), more, label + ' with the skill')
}
const errand = (env, p) => { let coins = 0, rep = 0; play('dune_errands.js', 'errFinish', { ...env, errDone: () => ({ solari: 8, rep: 1 }), dvGive: (s, q, i, n) => { coins += n }, addRep: (q, n) => { rep += n }, errDayOf: () => 0 })(game(SOURCE).server, { ...p, persistentData: p.persistentData, tell() {}, x: 0 }, {}, { id: 1, kind: 'a' }, null); return [coins, rep] }
pays('request', ['errand', 'word'], 'errand', errand, [8, 1], [10, 2], 20)
const contract = (env, p) => { let coins = 0; play('dune_contracts.js', 'ctDeliverIn', { ...env, ctSettle: () => ({ job: { lots: [] } }), ctDeliverNo: () => null, ctDeliver: () => ({ done: true, pay: 50, rep: {} }), routesPay: (q, n) => { coins += n } })({}, { ...p, tell() {} }, false); return coins }
pays('trade contract', ['deal'], 'deal', contract, 50, 60, 50)
const smuggle = (env, p) => { let coins = 0; play('dune_smugglers.js', 'smugContact', { ...env, smugDest: () => 'a', dvKeyOfDim: () => 'a', dvCount: () => 1, SMUG_DEPOSIT: 10, SMUG_RUNS: { a: { pay: 40, gain: 1 } }, DV_MONEY: { solari: 's' }, dvGive: (s, q, i, n) => { coins += n } })({ runCommandSilent() {} }, { ...p, persistentData: Object.assign(p.persistentData, { getString: () => '' }) }); return coins }
pays('smuggler run', ['deal'], 'deal', smuggle, 50, 58, 50)
const freight = (env, p) => {
  let coins = 0
  const me = { treaty: { a: 1 }, earned: 0, hold: { route: 'a', load: { rice: 2 }, q: {} } }, st = { who: { u: me } }
  play('dune_freight.js', 'cldDeliver', { ...env, cldOf: () => me, cldSettle: () => ({ pay: 20, take: { rice: 1 }, lost: {} }), cldNo: (q, why) => { throw Error('refused: ' + why) }, dvGive: (s, q, i, n) => { coins += n }, cldDay: () => 1, cldNear: () => true, cldStart: () => st, CLD: { dayCap: 99 }, CLD_ROUTES: { a: {} } })({}, { ...p, tell() {} })
  assert.strictEqual(me.earned, 20, 'the skill uses up the limit of the day'); return coins
}
pays('freight', ['freight'], 'freight', freight, 20, 23, 40)
const commission = (env, p) => { let coins = []; play('dune_commission.js', 'cmsPaid', { ...env, cmsHere: () => [p, { ...p, tags: { contains: () => false }, tell() {} }], routesPay: (q, n) => coins.push(n) })({}, [], 200, 'k', 'i'); return coins }
{ const w = game(SOURCE); w.p.tell = () => {}; const real = { commonPay: w.ctx.commonPay }
  assert.deepStrictEqual(commission({}, w.p), [100, 100]); assert.deepStrictEqual(commission(real, w.p), [100, 100]); w.skill('commission'); assert.deepStrictEqual(commission(real, w.p), [115, 100], 'the skill of one player pays the others') }
assert(/cmsHere\(s, fresh\)\.forEach\(q => commonXp\(q, 'commission'\)\)/.test(read('dune_commission.js')), 'an accepted commission gives no experience')
// a chapter of the story pays once, an order each time
{ const w = game(SOURCE), env = { commonXp: w.ctx.commonXp, getFaction: () => 'atreides' }, step = play('dune_story.js', 'storyStep', env)
  w.p.tell = () => {}; w.p.stages = any
  step(w.server, w.p, 'last'); step(w.server, w.p, 'last'); assert.strictEqual(w.xp, 60) 
  play('dune_story.js', 'storyOrder', env)(w.server, w.p, 'atreides'); assert.strictEqual(w.xp, 90) }
// caravans and water of the Houses
{ const src = read('dune_houses.js')
  const w = game(SOURCE), price = play('dune_houses.js', 'housePrice', { commonPrice: w.ctx.commonPrice, houseSkill: () => false, houseTraits: () => ({ price: 1 }), getFaction: () => 'atreides', getRep: () => 0, choamEmbargoed: () => false, leadPriced: () => false, eraLegacy: () => false })
  assert.strictEqual(price(w.p, 'fremen', 'minecraft:bread', 20), 20); w.skill('price', 'price2'); assert.strictEqual(price(w.p, 'fremen', 'minecraft:bread', 20), 16); assert.strictEqual(price(w.p, 'fremen', 'minecraft:elytra', 200), 128, 'a discount on money')
  assert(/commonSkill\(p, 'water'\) \? 1 : 0/.test(src)) }
console.log('common skills ok: 30 skills, 50 points for 25, old points given back once')
