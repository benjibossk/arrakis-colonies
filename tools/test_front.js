// Checks the rules of the front without Minecraft. node tools/test_front.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const read = f => fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts', f), 'utf8')
const ctx = vm.createContext({ Math, Object, JSON })
vm.runInContext(read('dune_war_engine.js') + ';\n' + read('dune_front_engine.js') + `
;this.api = { warNew, warTurn, warForecast, warSeeded, warTarget, warLandsOf, warFoes, WAR_KEYS, WAR_LANDS,
  frontScale, frontNeed, frontWaves, frontMenOfFoe, frontSample, frontPlayers, frontHouse, frontLand, frontStart,
  frontClose, frontTake, frontMissing, frontAddSquad, frontCanAdd, frontFall, frontMen, frontEmptyPosts, frontSpend,
  frontBattle, frontVerdict, frontPay, frontValue, FRONT_NEEDS, FRONT_SQUADS, FRONT_FOES, FRONT_CHIEFS }`, ctx)
const F = ctx.api
const plain = x => JSON.parse(JSON.stringify(x))
const eq = (a, b, m) => assert.deepStrictEqual(plain(a), b, m)
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }

// ---------- the table of 4.2 ----------
const table = [[1, 3, 300, 2, 6, 100, 1], [2, 5, 450, 2, 6, 160, 1.6], [4, 8, 750, 3, 9, 280, 2.8], [8, 11, 900, 4, 12, 520, 5.2]]
for (const [n, wave, captain, posts, soldiers, solari, stock] of table) {
  const s = F.frontScale(n)
  eq([F.frontWaves(n, 'standard')[0], s.captain, s.posts, s.soldiers, s.solari], [wave, captain, posts, soldiers, solari], 'n=' + n)
  assert(Math.abs(s.stock - stock) < 1e-9)
  eq(F.frontNeed(n, 'standard'), { bread: Math.round(32 * stock), water: Math.round(8 * stock), powder: Math.round(8 * stock), sheet: Math.round(48 * stock) })
}
assert.strictEqual(F.frontMenOfFoe(1, 'standard'), 11) // the card of 3.7
for (let n = 2; n <= 8; n++) assert(F.frontScale(n).solari >= F.frontScale(n - 1).solari && F.frontScale(n).waves >= F.frontScale(n - 1).waves)
assert(F.frontMenOfFoe(4, 'story') < F.frontMenOfFoe(4, 'standard') && F.frontMenOfFoe(4, 'standard') < F.frontMenOfFoe(4, 'harsh'))

// ---------- players ----------
let samples = []
for (let day = 1; day <= 5; day++) for (let i = 0; i < 20; i++) samples = F.frontSample(samples, day, day < 3 ? 8 : 2)
assert.strictEqual(samples.length, 3)
assert.strictEqual(F.frontPlayers(samples), 2)
samples = F.frontSample(samples, 5, 8) // a friend for a minute changes nothing
assert.strictEqual(F.frontPlayers(samples), 2)
assert.strictEqual(F.frontPlayers([]), 1)

// ---------- the depot, the squads, the battle ----------
const st = F.warNew()
st.frontHouses = ['atreides']
const f = F.frontStart(st, 'atreides', 'carthag', 1, 'standard')
eq([f.foe, f.posts, f.need.sheet, f.until - f.day], ['harkonnen', 2, 48, 4])
eq(F.frontTake(f, 'minecraft:bread', 64), { key: 'bread', take: 32 })
eq(F.frontTake(f, 'minecraft:dirt', 5), { key: '', take: 0 })
eq(F.frontMissing(f), ['water', 'powder', 'sheet'])
assert.strictEqual(F.frontEmptyPosts(f), 2)
const a = F.frontAddSquad(f, 'p1', 'atreides'), b = F.frontAddSquad(f, 'p1', 'mercenary')
eq([a.post, b.post, F.frontEmptyPosts(f), F.frontMen(f)], [0, 1, 0, 6])
F.frontAddSquad(f, 'p1', 'atreides')
assert.strictEqual(F.frontCanAdd(f, 'p1'), 'groups')
assert.strictEqual(F.frontCanAdd(f, 'p2'), '')
F.frontAddSquad(f, 'p2', 'atreides')
assert.strictEqual(F.frontCanAdd(f, 'p2'), 'full')
F.frontFall(f, a.id, 'atreides_trooper')
assert.strictEqual(F.frontMen(f), 11)
const short = F.frontSpend(f)
eq(short, { bread: false, water: true, powder: true, sheet: false })
assert.strictEqual(f.have.bread, 24)
assert.strictEqual(f.have.water, 0)
const bat = F.frontBattle(1, 0)
assert.strictEqual(F.frontVerdict(bat, 2, 2, 1, false, 10), '')
assert.strictEqual(F.frontVerdict(bat, 0, 2, 1, false, 39), '')
assert.strictEqual(F.frontVerdict(bat, 0, 2, 1, false, 40), 'lost')   // no post held for 30 s
assert.strictEqual(F.frontVerdict(F.frontBattle(1, 0), 2, 2, 0, false, 60), 'lost') // nobody near for 60 s
assert.strictEqual(F.frontVerdict(F.frontBattle(1, 0), 2, 2, 1, false, 900), 'lost')
assert.strictEqual(F.frontVerdict(F.frontBattle(1, 0), 1, 2, 1, true, 20), '')    // every post must be held
assert.strictEqual(F.frontVerdict(F.frontBattle(1, 0), 2, 2, 1, true, 20), 'won')

// ---------- results ----------
const after = result => {
  const s = plain(st)
  F.frontClose(s, result)
  return s
}
let w = after('won')
eq([w.own.carthag, w.men.carthag, w.frontNext - w.day], ['atreides', 12, 1])
assert.strictEqual(w.aim.atreides, st.aim.atreides + 3)
assert.strictEqual(w.aim.harkonnen, Math.max(0, st.aim.harkonnen - 2))
let l = after('lost')
eq([l.own.carthag, l.pool.atreides, l.frontNext - l.day], ['harkonnen', Math.max(0, st.pool.atreides - 4), 2])
let late = after('late')
eq([late.own.carthag, late.pool.atreides], ['harkonnen', st.pool.atreides])
assert(late.frontStock.bread <= f.need.bread / 2)
F.frontStart(late, 'atreides', 'funeral_plain', 1, 'standard')
assert.strictEqual(late.front.have.bread, 16) // half of the needs stays
// goods: bread alone never takes the whole share; lost and late pay half
const full = Object.keys(f.need).reduce((s, k) => s + F.frontValue(k, f.need[k]), 0)
eq(F.frontPay(f, { p1: 32 }, ['p1'], 'won'), { p1: Math.floor(80 * 32 / full + 20) })
eq(F.frontPay(f, { p1: full / 2, p2: full / 2 }, ['p1', 'p2'], 'won'), { p1: 50, p2: 50 })
eq(F.frontPay(f, { p1: full }, ['p2'], 'lost'), { p1: 40 })
eq(F.frontPay(f, { p1: full }, [], 'off'), { p1: 80 })
for (let n = 1; n <= 8; n++) for (const r of ['won', 'lost', 'late', 'off']) {
  const paid = F.frontPay(Object.assign(plain(f), { n: n }), { a: 7, b: 900, c: 3 }, ['a', 'd'], r)
  assert(Object.values(plain(paid)).reduce((s, v) => s + v, 0) <= F.frontScale(n).solari)
}

// ---------- choice of the House and the land ----------
const s2 = F.warNew()
s2.frontHouses = ['bene_gesserit']
assert(F.WAR_KEYS.includes(F.frontHouse(s2)) && F.frontHouse(s2) != 'bene_gesserit')
s2.frontHouses = []
assert.strictEqual(F.frontHouse(s2), '')
for (const h of F.WAR_KEYS.filter(h => h != 'bene_gesserit')) {
  assert(F.FRONT_SQUADS[h].length == 3 && F.FRONT_FOES[h].length && F.FRONT_CHIEFS[h])
}
s2.front = { state: 'open', land: 'carthag' }
s2.pool.atreides = 40
for (let i = 0; i < 50; i++) assert.notStrictEqual(F.warTarget(s2, 'atreides', rng(i)), 'carthag')

// ---------- 500 days ----------
function campaign(seed, how) {
  const r = rng(seed), s = F.warNew(), seen = { opened: 0, won: 0, lost: 0, late: 0 }
  s.frontHouses = ['atreides', 'harkonnen', 'fremen']
  s.frontN = 1 + seed % 8
  let previous = '', counted = 0
  for (let day = 0; day < 500; day++) {
    s.seed = seed * 100 + day + 1
    const forecast = plain(F.warForecast(s)), copy = plain(s)
    F.warTurn(copy, F.warSeeded(s.seed))
    F.warTurn(s, F.warSeeded(s.seed))
    eq(s.news.filter(n => n[0] == 'taken' || n[0] == 'held'), forecast, 'the forecast equals the next day')
    eq(s, plain(copy))
    const o = s.front
    if (!o) continue
    if (o.state == 'open' && o.id != counted) {
      counted = o.id
      seen.opened++
      assert(o.land != previous, 'never the land of the previous operation')
      assert(F.warLandsOf(s, o.foe).length >= 2, 'never the last land of a House')
      assert(F.warFoes(s, o.house).includes(o.foe))
      previous = o.land
      if (how != 'ignored') {
        const lands = F.warLandsOf(s, o.house).length
        F.frontClose(s, how)
        seen[how]++
        if (how == 'won') assert.strictEqual(F.warLandsOf(s, o.house).length, lands + 1)
      }
    } else if (o.state == 'late' && o.id == counted && !o.counted) { o.counted = true; seen.late++ }
    if (s.front.state == 'open') assert(s.own[s.front.land] != s.front.house)
    F.WAR_KEYS.forEach(h => assert(s.aim[h] >= 0 && s.aim[h] <= 100 && s.pool[h] >= 0))
  }
  return seen
}
for (const how of ['won', 'lost', 'ignored']) {
  const sum = { opened: 0, won: 0, lost: 0, late: 0 }
  for (let seed = 1; seed <= 20; seed++) {
    const x = campaign(seed, how)
    for (const k in sum) sum[k] += x[k]
  }
  assert(sum.opened > 100, how + ': operations keep opening')
  console.log(('operations ' + how).padEnd(20), JSON.stringify(sum))
}
// ---------- the scripts of the game, with a false server ----------
{
  const noop = () => {}, chain = new Proxy(function () {}, { get: () => chain, apply: () => chain })
  const events = {}, on = name => new Proxy({}, { get: (_, k) => (...a) => { (events[name + '.' + String(k)] = events[name + '.' + String(k)] || []).push(a[a.length - 1]) } })
  const box = { Math, Object, JSON, Array, Number, String, Date, console, Java: { loadClass: () => function (x, y, z) { this.at = [x, y, z] } },
    joueurs: s => s.players, TR: () => chain, TO: () => ({}), TJ: () => '{}', soundAt: noop, dvCount: () => 0, CampHeightmap: {},
    getFaction: () => 'atreides', difficultyName: () => 'standard', warGet: s => JSON.parse(s.war), warPut: (s, st) => { s.war = JSON.stringify(st) } }
  for (const n of ['ServerEvents', 'EntityEvents', 'BlockEvents', 'ItemEvents', 'PlayerEvents']) box[n] = on(n)
  const game = vm.createContext(box)
  vm.runInContext(read('dune_war_engine.js') + ';\n' + read('dune_front_engine.js') + ';\n' + read('dune_front.js') + ';this.api = { frontMem, frontFightSecond, frontBattle }', game)
  const war = F.warNew(), o = F.frontStart(war, 'atreides', 'carthag', 1, 'standard')
  F.frontAddSquad(o, 'a', 'atreides')
  const data = { dune_front_site: JSON.stringify({ x: 0, y: 64, z: 0, dx: 1, dz: 0, gun: [] }) }, ran = []
  const level = { isLoaded: () => true, getHeight: () => 64, getEntities: () => [], getBlock: () => ({ id: 'minecraft:barrel' }) }
  const players = []
  players.size = () => players.length
  const s = { war: '', players, tickCount: 20, getLevel: () => level, overworld: () => ({ time: 2000 }), tell: noop, scheduleInTicks: noop, runCommandSilent: c => ran.push(c),
    persistentData: { getString: k => data[k] || '', putString: (k, v) => { data[k] = v }, getInt: () => 0, getBoolean: () => false } }
  const begin = () => {
    o.snap = { have: plain(o.have), squads: plain(o.squads) }
    o.state = 'battle'
    s.war = JSON.stringify(war)
    game.api.frontMem.bat = Object.assign(game.api.frontBattle(1, 100), { ids: ['a'], pending: 0, since: 0, extra: [], gunT: 0, mark: 0, plant: null, fallen: {} })
  }
  const guns = () => ran.filter(c => c.includes('minecraft:dispenser')).length
  begin()
  game.api.frontFightSecond(s, JSON.parse(s.war))
  assert.strictEqual(guns(), 1, 'the gun stands when the battle begins')
  // blown up: the site has no gun any more, and it must stay so
  data.dune_front_site = JSON.stringify({ x: 0, y: 64, z: 0, dx: 1, dz: 0, gun: [] })
  begin()
  game.api.frontMem.bat.gun = false
  game.api.frontFightSecond(s, JSON.parse(s.war))
  assert.strictEqual(guns(), 1, 'a gun that was blown up is not built again')
  // everybody left in the middle: ground given back, operation open with its men and its stock
  begin()
  const during = JSON.parse(s.war)
  during.front.squads[0].men.pop()
  during.front.have.bread = 0
  s.war = JSON.stringify(during)
  ran.length = 0
  events['ServerEvents.tick'][0]({ server: s })
  const after = JSON.parse(s.war).front
  assert.strictEqual(after.state, 'open')
  eq(after.squads, o.snap.squads)
  eq(after.have, o.snap.have)
  assert(!after.snap && !game.api.frontMem.bat)
  assert.strictEqual(ran.filter(c => c.includes('forceload remove')).length, 1)
  ran.length = 0
  events['ServerEvents.tick'][0]({ server: s })
  assert.strictEqual(ran.length, 0, 'nothing to do on an empty server')
}
console.log('front rules: ok')
