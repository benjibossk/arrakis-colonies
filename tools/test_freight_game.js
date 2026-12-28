// The goods of Caladan in the game, on a false server: node tools/test_freight_game.js
const assert = require('assert'), vm = require('vm')
const { makeWorld, boot, player, seconds, restart, kill, tagged, read, GROUND } = require('./fake_game.js')
const FILES = ['dune_council_engine.js', 'dune_freight_engine.js', 'dune_freight.js', 'dune_freight_sites.js']
const NAMES = ['CLD', 'CLD_CRATES', 'cldLoadState', 'cldSite', 'cldHarvest', 'cldSeason', 'cldShip', 'cldUnload', 'cldDeliver', 'cldUse', 'cldCard', 'cldSwitch']

// defect: script put over the loaded one, to see that the checks notice it
function play(defect) {
  const w = makeWorld(5)
  const deeds = [], cols = {}
  const env = { era: 1, table: true }
  const MORE = () => ({
    CRS_AIR: [], BANQUET: { reach: 14 }, resultat: () => env.table ? 1 : 0,
    eraLoad: () => ({}), eraOf: () => ({ n: env.era }), eraDeed: (s, id) => deeds.push(id),
    opsCmd: (s, dim, cmd) => s.runCommandSilent(`execute in ${dim} run ${cmd}`), attribut: (id, v) => `{id:"${id}",base:${v}d}`,
    councilHere: p => w.colonies.find(c => Math.hypot(c.x - p.x, c.z - p.z) <= 100) || null,
    councilRank: (c, p) => c.owner == p.uuid, councilData: () => cols, councilKey: c => 'c' + c.x,
    councilState: (d, k) => d[k] || (d[k] = { g: { health: 50, faith: 50 } }), councilKeep: () => {}
  })
  let api, g, s
  const load = () => { g = api.g; s = api.s; if (defect) vm.runInContext(defect, api.ctx) }
  api = boot(w, FILES, NAMES, MORE()); load()
  const ground = {}
  const person = (name, x, z, house) => {
    const p = player(w, name, x, z, house)
    p.world = 'dune:caladan'
    const data = {}
    p.persistentData = { getInt: k => data[k] || 0, putInt: (k, v) => { data[k] = v } }
    p.blockPosition = function () { return { x: this.x, y: this.y, z: this.z } }
    p.isInWater = () => !!p.swims
    p.isSprinting = () => !!p.runs
    p.isFallFlying = () => false
    p.level = { dimension: { toString: () => p.world }, getBlock: (a, b, c) => ({ id: ground[[a, b, c]] || 'minecraft:air' }),
      getEntities: () => w.entities.slice(), getHeight: () => GROUND, isRainingAt: () => !!p.rain, canSeeSky: () => true, isDay: () => true }
    p.server = s
    return p
  }
  const p = person('p0', 0, 0)
  const st = () => g.cldLoadState(s), me = who => st().who[String((who || p).uuid)]
  const has = id => p.items[id] || 0, told = k => p.told.indexOf(k) >= 0
  const clear = () => { p.told.length = 0 }
  const clean = why => { assert.deepStrictEqual(w.bad, [], why); w.bad.length = 0 }
  const go = (x, z, world) => { p.x = x; p.z = z; p.world = world || p.world }
  const day = () => { w.tick += 24000 }

  // closed until an operator opens it
  g.cldSite(s, p, 'fish')
  g.cldShip(s, p, 'arrakeen', 'rice')
  g.cldCard(s, p)
  assert(told('cld.no.closed') && !me(), 'open before /dune_freight on')
  g.cldSwitch(s, p, true)

  // ----- the sites -----
  const set = (x, y, z, id) => { ground[[x, y, z]] = id }
  go(1000, 1000)
  g.cldSite(s, p, 'fish')
  assert(told('cld.short.fish') && !(me() || { sites: {} }).sites.fish, 'an empty field is a fishery')
  const build = () => {
    for (let i = 0; i < 6; i++) { set(1000 + i, GROUND, 1000, 'minecraft:barrel'); set(1000 + i, GROUND, 1001, 'minecraft:water') }
    for (let i = 0; i < 8; i++) { set(1000 + i, GROUND, 1004, 'minecraft:packed_ice'); set(1000 + i, GROUND + 2, 1004, 'minecraft:stone') }
  }
  build()
  g.cldSite(s, p, 'fish')
  assert(told('cld.site.fish') && me().sites.fish, 'the fishery is not read')
  assert(deeds.length == 0, 'a brand with one site')
  p.world = 'dune:arrakis'
  g.cldSite(s, p, 'fish')
  assert(told('cld.no.caladan'))
  p.world = 'dune:caladan'
  g.cldHarvest(s, p, 'rice')
  assert(told('cld.no.nosite'))
  g.cldHarvest(s, p, 'fish')
  assert.strictEqual(has('dune:cld_catch'), 16, 'a day of fish')
  g.cldHarvest(s, p, 'fish')
  assert(told('cld.no.tomorrow') && has('dune:cld_catch') == 16, 'harvested twice a day')
  day()
  go(1200, 1000)
  g.cldHarvest(s, p, 'fish')
  assert(told('cld.go') && has('dune:cld_catch') == 16, 'harvested from afar')
  go(1000, 1000)
  delete ground[[1000, GROUND, 1000]]
  g.cldHarvest(s, p, 'fish')
  assert(has('dune:cld_catch') == 16, 'a torn down site gives')
  build()
  g.cldSeason(s, p, 'fishers')
  g.cldSeason(s, p, 'fields')
  assert(told('cld.season.fishers') && told('cld.no.chosen'), 'the season')
  g.cldHarvest(s, p, 'fish')
  assert.strictEqual(has('dune:cld_catch'), 48, 'the fishers season')
  env.era = 2
  day()
  g.cldHarvest(s, p, 'fish')
  assert.strictEqual(has('dune:cld_catch'), 64, 'the choice outlived its era')
  env.era = 1
  // the brand: the three other sites
  Object.assign(api.ctx, {})
  const state = st()
  Object.assign(state.who[String(p.uuid)].sites, { rice: { x: 1, y: 1, z: 1 }, wine: { x: 1, y: 1, z: 1 } })
  s.persistentData.putString('dune_freight', JSON.stringify(state))
  for (let i = 0; i < 12; i++) set(994 + 4 * (i % 4), GROUND, 996 + 4 * Math.floor(i / 4), 'minecraft:' + ['oak', 'birch', 'spruce'][i % 3] + '_sapling')
  g.cldSite(s, p, 'fruit')
  assert(told('cld.brand') && deeds.join() == 'goods', 'no brand with four sites: ' + p.told.slice(-3))
  clean('sites')

  // ----- the hold -----
  clear()
  go(0, 0)
  g.cldShip(s, p, 'arrakeen', 'rice')
  assert(told('cld.nocrate'))
  p.items = { 'dune:cld_crate_rice': 6, 'dune:solari': 5 }
  g.cldShip(s, p, 'arrakeen', 'rice')
  assert(told('cld.fare') && has('dune:cld_crate_rice') == 6 && !me().hold, 'shipped without the fare')
  p.items['dune:solari'] = 100
  go(5000, 0)
  g.cldShip(s, p, 'arrakeen', 'rice')
  assert(told('cld.no.port') && !me().hold, 'shipped from anywhere')
  go(0, 0)
  g.cldShip(s, p, 'arrakeen', 'rice')
  assert(has('dune:solari') == 92 && has('dune:cld_crate_rice') == 5 && me().hold.load.rice == 1, 'loading')
  g.cldShip(s, p, 'carthag', 'rice')
  assert(told('cld.other'), 'two ports at once')
  for (let i = 0; i < 4; i++) g.cldShip(s, p, 'arrakeen', 'rice')
  assert(told('cld.no.full') && me().hold.load.rice == 4, 'the hold has no limit')
  g.cldUnload(s, p)
  assert(!me().hold && has('dune:cld_crate_rice') == 6 && has('dune:solari') == 100 - 32, 'unloading')
  clean('hold')

  // ----- pirates at Arrakeen -----
  g.cldShip(s, p, 'arrakeen', 'rice')
  g.cldDeliver(s, p)
  assert(told('cld.there'), 'delivered on Caladan')
  go(80, 0, 'dune:arrakis')
  g.cldDeliver(s, p)
  const raiders = () => tagged(w, 'cld_raider')
  assert(told('cld.attack') && raiders().length == g.CLD.raiders, 'no pirates: ' + raiders().length)
  let solari = has('dune:solari')
  g.cldDeliver(s, p)
  assert(told('cld.no.raiders') && has('dune:solari') == solari, 'sold under the pirates')
  go(250, 0)
  g.cldDeliver(s, p)
  assert(told('cld.back') && has('dune:solari') == solari, 'walked away from the pirates')
  go(80, 0)
  raiders().forEach(en => kill(w, api, en))
  g.cldDeliver(s, p)
  assert(has('dune:solari') == solari + 33 && !me().hold && told('cld.treaty'), 'paid: ' + (has('dune:solari') - solari))
  clean('pirates')

  // a death loses the hold, and the pirates go with it
  go(0, 0, 'dune:caladan')
  g.cldShip(s, p, 'arrakeen', 'rice')
  go(80, 0, 'dune:arrakis')
  g.cldDeliver(s, p)
  const ghost = raiders()[0]
  p.alive = false
  seconds(w, api, 2)
  assert(!me().hold && told('cld.lost') && raiders().length == 0, 'the hold survives a death')
  p.alive = true
  api.join(ghost)
  assert(raiders().length == 0, 'an orphan pirate came back')
  clean('death')

  // ----- the road spoils: ice for the fish, rain for the rice -----
  go(0, 0, 'dune:caladan')
  p.items = { 'dune:cld_crate_fish': 1, 'dune:cld_crate_rice': 1, 'dune:solari': 100, 'minecraft:ice': 1 }
  g.cldShip(s, p, 'carthag', 'fish')
  g.cldShip(s, p, 'carthag', 'rice')
  p.rain = true
  seconds(w, api, g.CLD.ice)
  p.rain = false
  assert(has('minecraft:ice') == 0 && me().hold.q.fish == 100, 'ice not used: ' + me().hold.q.fish)
  assert.strictEqual(me().hold.q.rice, 0, 'rice keeps in the rain')
  seconds(w, api, g.CLD.ice)
  assert(told('cld.warm') && me().hold.q.fish == 75, 'fish keeps without ice')
  // closed: nothing spoils and nothing is lost
  g.cldSwitch(s, p, false)
  seconds(w, api, g.CLD.ice)
  g.cldSwitch(s, p, true)
  assert.strictEqual(me().hold.q.fish, 75, 'spoiled while closed')
  // after a restart the hold is still there
  api = restart(w, FILES, NAMES, MORE()); load()
  w.players.forEach(x => { x.server = s })
  seconds(w, api, g.CLD.ice)
  assert.strictEqual(me().hold.q.fish, 50, 'the hold did not come back')
  go(80, 0, 'dune:arrakis')
  solari = has('dune:solari')
  g.cldDeliver(s, p)
  // fish 40 x 0.5 x 0.75 (tax) x 1.1 (brand)
  assert(told('cld.spoiled') && has('dune:solari') == solari + 16 && !me().hold, 'tired goods: ' + (has('dune:solari') - solari))
  clean('road')

  // ----- papers, antidote, the daily cap -----
  const ship = (route, kind, n) => {
    go(0, 0, 'dune:caladan')
    p.items['dune:cld_crate_' + kind] = (p.items['dune:cld_crate_' + kind] || 0) + n
    p.items['dune:solari'] = 1000
    for (let i = 0; i < n; i++) g.cldShip(s, p, route, kind)
    solari = has('dune:solari')
  }
  const land = world => { go(0, 0, world); clear(); g.cldDeliver(s, p) }
  day()
  ship('wallach', 'dawn', 1)
  land('dune:wallach_ix')
  assert(told('cld.no.clerk') && has('dune:solari') == solari && me().hold, 'no manifest asked')
  p.items['minecraft:writable_book'] = 1
  land('dune:wallach_ix')
  assert(has('dune:solari') > solari && has('minecraft:writable_book') == 0, 'manifest')
  ship('salusa', 'sun', 1)
  ship('salusa', 'fruit', 1)
  p.items['dune:antidote'] = 1
  land('dune:salusa_secundus')
  assert(told('cld.quarantine') && has('dune:antidote') == 1 && me().hold, 'one antidote for two goods')
  p.items['dune:antidote'] = 2
  land('dune:salusa_secundus')
  assert(has('dune:solari') > solari && has('dune:antidote') == 0, 'quarantine')
  // the buyer of Kaitain: all four or nothing, then the rest the next day
  day()
  ship('kaitain', 'sun', 1)
  land('dune:kaitain')
  assert(told('cld.no.all') && me().hold, 'the buyer took one good')
  go(0, 0, 'dune:caladan'); g.cldUnload(s, p)
  Object.keys(g.CLD_CRATES).forEach(k => { delete p.items['dune:cld_crate_' + k] })
  ship('kaitain', 'rice', 1); ship('kaitain', 'sun', 1); ship('kaitain', 'fruit', 1); ship('kaitain', 'fish', 1)
  land('dune:kaitain')
  assert(has('dune:solari') - solari <= g.CLD.dayCap && me().hold, 'over the cap: ' + (has('dune:solari') - solari))
  solari = has('dune:solari')
  land('dune:kaitain')
  assert(told('cld.no.cap') && has('dune:solari') == solari, 'paid beyond the cap')
  day()
  land('dune:kaitain')
  assert(has('dune:solari') > solari && !me().hold, 'the rest of the lot: ' + p.told)
  clean('counters')

  // ----- the use at the end -----
  p.items = {}
  clear()
  g.cldUse(s, p, 'colony')
  assert(told('cld.no.nocrate'))
  p.items = { 'dune:cld_crate_rice': 4 }
  g.cldUse(s, p, 'colony')
  assert(told('cld.no.colony') && has('dune:cld_crate_rice') == 4)
  w.colonies.push({ x: 0, z: 0, owner: p.uuid })
  g.cldUse(s, p, 'colony')
  assert(cols.c0.g.health == 50 + g.CLD.gauge && cols.c0.g.faith == 50 + g.CLD.gauge && has('dune:cld_crate_rice') == 3, 'colony')
  g.cldUse(s, p, 'colony')
  assert(told('cld.no.tomorrow') && has('dune:cld_crate_rice') == 3, 'twice a day')
  g.cldUse(s, p, 'fremen')
  assert(told('cld.no.desert'))
  p.world = 'dune:arrakis'
  p.items['dune:literjon'] = 1
  g.cldUse(s, p, 'fremen')
  assert(told('cld.refused') && has('dune:cld_crate_rice') == 3 && has('dune:literjon') == 1, 'taken at once')
  g.cldUse(s, p, 'fremen')
  assert(p.rep == 3 && has('dune:cld_crate_rice') == 2 && has('dune:literjon') == 0, 'the Fremen gift')
  p.world = 'dune:kaitain'
  env.table = false
  g.cldUse(s, p, 'banquet')
  assert(told('cld.no.table') && has('dune:cld_crate_rice') == 2)
  env.table = true
  g.cldUse(s, p, 'banquet')
  assert(p.persistentData.getInt('cld_vote') == 1 && has('dune:cld_crate_rice') == 1, 'banquet')
  day()
  g.cldUse(s, p, 'banquet')
  assert(told('cld.no.voter') && has('dune:cld_crate_rice') == 1, 'two votes kept')

  // the free vote pays the CHOAM fee once (dune_choam.js)
  const vote = /function choamVote\([\s\S]*?\n}\n/.exec(read('dune_choam.js').replace(/\r/g, ''))[0]
  const box = vm.createContext({ CHOAM: { types: ['t'], houses: ['corrino'], fee: 100 }, getFaction: () => 'atreides', TR: k => k, warHouse: h => h,
    choamState: () => ({ votes: {}, last: '' }), choamWrite: () => {}, choamSays: (q, t) => q.tell({ key: t }), dvCount: () => 0, dvTake: () => { throw new Error('fee') } })
  vm.runInContext(vote, box)
  clear()
  box.choamVote(s, p, 't', 'corrino')
  assert(told('choam.cast_t') && p.persistentData.getInt('cld_vote') == 0, 'free vote')
  clear()
  box.choamVote(s, p, 't', 'corrino')
  assert(told('choam.poor'), 'free twice')
  g.cldCard(s, p)
  clean('uses')

  // ----- the command -----
  const tree = {}
  const node = name => ({ name, kids: {}, then(k) { this.kids[k.name] = k; return this }, executes(f) { this.run = f; return this }, requires(f) { this.need = f; return this } })
  api.fire('ServerEvents.commandRegistry', { commands: { literal: node }, register: x => { tree[x.name] = x } })
  const root = tree.dune_freight
  ;['on', 'off'].forEach(k => assert(root.kids[k].need && !root.kids[k].need({ hasPermission: () => false }), k + ' is open to all'))
  ;['site', 'harvest', 'season', 'load', 'unload', 'deliver', 'use'].forEach(k => assert(root.kids[k] && !root.kids[k].need, k))
  assert(root.kids.load.kids.kaitain.kids.fish.run, 'load <port> <crate>')
  return true
}

play()
// each fault put back must be seen
const DEFECTS = [
  "{ const f = cldLoadState; cldLoadState = s => Object.assign(f(s), { open: true }) }",
  "cldOnce = () => true",
  "CLD.port = 1e9",
  "cldRaiders = () => []",
  "CLD.near = 9999",
  "{ const f = cldSpoil; cldSpoil = (q, at) => f(q, Object.assign({}, at, { iced: null })) }",
  "{ const f = cldSettle; cldSettle = (r, l, q, o) => f(r, l, q, Object.assign({}, o, { left: 9999 })) }",
  "{ const f = cldSettle; cldSettle = (r, l, q, o) => f(r, l, q, Object.assign({}, o, { accepted: false })) }",
  "{ const f = cldPick; cldPick = p => f(p); const g = cldFremen; cldFremen = (s, p, me, k) => { me.refused = 1; g(s, p, me, k) }; CLD_USES.fremen = cldFremen }",
  "{ const f = dvTake; dvTake = (p, id, n) => { if (id != 'minecraft:writable_book') f(p, id, n) } }",
  "CLD.brand = 1",
  "eraDeed = () => {}"
]
DEFECTS.forEach(d => {
  let seen = false
  try { play(d) } catch (err) { if (err.name != 'AssertionError') throw new Error(d + ': ' + err.stack); seen = true }
  assert(seen, 'not noticed: ' + d)
})
console.log(`freight game: sites, harvest, hold, pirates, road, counters, three uses and command played; ${DEFECTS.length} faults seen`)
