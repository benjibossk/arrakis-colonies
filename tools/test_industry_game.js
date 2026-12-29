// The three industries in the game, on a false server: node tools/test_industry_game.js
const assert = require('assert'), vm = require('vm')
const { makeWorld, boot, player, seconds, restart, kill, tagged, GROUND } = require('./fake_game.js')
const FILES = ['dune_industry_engine.js', 'dune_industry.js']
const NAMES = ['IND', 'IND_SOURCES', 'indLoad', 'indSeek', 'indOrder', 'indWorkshop', 'indSell', 'indProve', 'indCard', 'indDrop', 'indSwitch', 'indGuardsLeft']

// defect: script put over the loaded one, to see that the checks notice it
function play(defect) {
  const w = makeWorld(11)
  w.soil = () => 'dunemm:sand'
  const deeds = []
  // the sky of the server, which Salusa wears too
  const sky = { dark: false, thunder: false, rain: false, thunderTime: 0, rainTime: 0, cycle: true }
  const MORE = () => ({
    crsFree: () => !w.claimed, crsTowns: () => [], CRS_AIR: ['minecraft:air', 'minecraft:cave_air'],
    opsCmd: (s, dim, cmd) => s.runCommandSilent(`execute in ${dim} run ${cmd}`),
    opsBlockId: (s, dim, x, y, z) => s.getLevel(dim).getBlock(x, y, z).id,
    opsLoaded: (s, at) => w.loaded(at.x, at.z),
    opsHandsOff: (p, key) => p.told.push(key), attribut: (id, v) => `{id:"${id}",base:${v}d}`, eraDeed: (s, id) => deeds.push(id),
    Java: { loadClass: () => ({ getInstance: () => ({ getColonyByPosFromWorld: (level, at) => {
      const c = w.colonies.find(q => Math.hypot(q.x - at.x, q.z - at.z) <= 100)
      return c ? { getPermissions: () => ({ getRank: id => ({ isColonyManager: () => c.owner == id }) }),
        getServerBuildingManager: () => ({ getBuildings: () => ({ values: () => ({ forEach: fn => c.buildings.forEach(b => fn({ getBuildingLevel: () => b[1], getBuildingType: () => ({ getRegistryName: () => ({ getPath: () => b[0] }) }) })) }) }) }) } : null
    } }) }) }
  })
  let api, g, s
  const load = () => {
    g = api.g; s = api.s
    s.getLevel().isThundering = () => sky.dark
    const over = s.overworld
    s.overworld = () => Object.assign(over(), {
      getGameRules: () => ({ getBoolean: () => sky.cycle }),
      getLevelData: () => ({ isThundering: () => sky.thunder, isRaining: () => sky.rain, getThunderTime: () => sky.thunderTime, getRainTime: () => sky.rainTime })
    })
    if (defect) vm.runInContext(defect, api.ctx)
  }
  api = boot(w, FILES, NAMES, MORE()); load()
  const person = (name, x, z, house) => {
    const p = player(w, name, x, z, house)
    p.server = s
    p.mainHandItem = { id: 'minecraft:air' }
    p.blockPosition = function () { return { x: this.x, y: this.y, z: this.z } }
    p.world = 'dune:arrakis'
    p.level = { dimension: { toString: () => p.world } }
    return p
  }
  const p = person('p0', 1000, 1000)
  const st = () => g.indLoad(s), run = who => st().runs.find(r => r.m.indexOf('id-' + (who || p).username) >= 0)
  const has = (who, id) => who.items[id] || 0, told = (who, k) => who.told.indexOf(k) >= 0
  const clean = why => { assert.deepStrictEqual(w.bad, [], why); w.bad.length = 0 }
  const go = (who, r) => { who.x = r.x; who.z = r.z }
  const marks = () => Object.keys(w.blocks).filter(k => /dune:ind_/.test(w.blocks[k].id))
  // the player breaks one block of the place; false: refused
  const hit = (who, m) => {
    let stop = false
    const at = { x: m[1], y: m[2], z: m[3] }
    api.fire('BlockEvents.broken', { player: who, server: s, level: { dimension: { toString: () => m[0] } }, block: at, cancel: () => { stop = true } })
    if (!stop) delete w.blocks[`${m[1]},${m[2]},${m[3]}`]
    return !stop
  }
  const guards = () => tagged(w, 'ind_guard')
  const slay = () => { guards().forEach(en => kill(w, api, en)); seconds(w, api, 2) }

  // closed until an operator opens it
  g.indSeek(s, p, 'stravidium', false)
  assert(told(p, 'ind.no.closed') && st().runs.length == 0, 'open before /dune_industry on')
  p.told.length = 0
  g.indCard(s, p)
  assert(told(p, 'ind.no.closed'))
  g.indSwitch(s, p, true)

  // a place is sought far off; nothing is built until one comes near
  g.indSeek(s, p, 'stravidium', false)
  let r = run()
  const far = Math.hypot(r.x - p.x, r.z - p.z)
  assert(far >= g.IND.from - 2 && far <= g.IND.to + 2, 'distance ' + far)
  g.indSeek(s, p, 'creosote', false)
  assert(told(p, 'ind.no.busy') && st().runs.length == 1)
  seconds(w, api, 3)
  assert(marks().length == 0 && guards().length == 0, 'built far from everyone')
  go(p, r)
  seconds(w, api, 3)
  r = run()
  assert(r.built && marks().length == 6, 'blocks ' + marks().length)
  assert.strictEqual(guards().length, 3, 'guards')
  assert(marks().every(k => w.blocks[k].id == 'dune:ind_stravidium_rock'))
  assert(told(p, 'ind.found.stravidium'))
  clean('built')

  // guarded: the blow is refused and gives nothing
  assert(!hit(p, r.marks[0]) && has(p, 'dune:ind_stravidium_ore') == 0, 'mined under the guards')
  Object.assign(sky, { dark: true, thunder: true, rain: true, thunderTime: 6000, rainTime: 6000 })
  assert(told(p, 'ind.no.guards'))
  // a stranger may not take it even after the guards
  const thief = person('thief', p.x, p.z)
  slay()
  assert(run().secured, 'not secured after the last guard')
  assert.strictEqual(has(p, 'dune:solari'), g.IND.pay, 'paid for the place')
  assert(!hit(thief, r.marks[0]) && told(thief, 'ind.no.yours'), 'a stranger took from the place')
  r.marks.forEach(m => assert(hit(p, m), 'refused once secured'))
  assert(!told(p, 'stc.storm'), 'the storm holds more than the vine')
  sky.dark = false
  assert.strictEqual(has(p, 'dune:ind_stravidium_ore'), 24, 'ore of one place')
  assert(!run() && marks().length == 0 && guards().length == 0 && told(p, 'ind.done'), 'place not closed')
  clean('mined')

  // the Guild sells more only of what one has secured
  g.indOrder(s, p, 'vine')
  assert(told(p, 'ind.no.unknown'))
  p.items['dune:solari'] = 29
  g.indOrder(s, p, 'stravidium')
  assert(has(p, 'dune:ind_stravidium_ore') == 24 && has(p, 'dune:solari') == 29, 'sold without the money')
  p.items['dune:solari'] = 30
  g.indOrder(s, p, 'stravidium')
  assert(has(p, 'dune:ind_stravidium_ore') == 40 && has(p, 'dune:solari') == 0, 'order')

  // a second place of the same kind pays nothing; its guards can also be found gone by the card
  g.indSeek(s, p, 'stravidium', false)
  go(p, run()); seconds(w, api, 3)
  // one falls far from the place while the others sleep in their unloaded chunks: nothing is won
  const lured = guards()[0], asleep = guards().slice(1), spot = p.x
  w.entities = w.entities.filter(e => asleep.indexOf(e) < 0); asleep.forEach(en => { en.alive = false })
  p.x += 1000; kill(w, api, lured); seconds(w, api, 2)
  assert(!run().secured, 'won while the guards sleep')
  p.x = spot; asleep.forEach(en => api.join(en))
  assert.strictEqual(guards().length, asleep.length, 'guards lost with their chunk')
  guards().forEach(en => { w.entities = w.entities.filter(e => e !== en) })
  const at = [p.x, p.z]
  p.x += 100
  g.indCard(s, p)
  assert(!run().secured, 'secured from afar')
  p.x = at[0]
  g.indCard(s, p)
  assert(run().secured && has(p, 'dune:solari') == 0, 'the same place paid twice')
  // given up: all is taken back
  g.indDrop(s, p)
  assert(!run() && marks().length == 0, 'blocks left after giving up')
  clean('given up')

  // two players side by side make one party, four guards or more, each paid once
  const q = person('p1', p.x + 3, p.z, 'fremen')
  thief.x = -5000
  g.indSeek(s, p, 'creosote', false)
  assert(run(q) && run(q).num == run().num, 'the friend is not of the party')
  go(p, run()); go(q, run()); seconds(w, api, 3)
  assert(guards().length > 3 && marks().every(k => w.blocks[k].id == 'dune:ind_creosote'))
  slay()
  assert(has(p, 'dune:solari') == g.IND.pay && has(q, 'dune:solari') == g.IND.pay, 'each of the party')
  assert(hit(q, run().marks[0]) && has(q, 'dune:ind_plant_fibre') == 4)

  // closed again: the place goes, guards and blocks
  g.indSwitch(s, p, false)
  assert(st().runs.length == 0 && marks().length == 0 && guards().length == 0, 'left behind after off')
  g.indSwitch(s, p, true)
  clean('off')

  // the vine: on Salusa only, with shears
  g.indSeek(s, p, 'vine', false)
  assert(told(p, 'ind.no.world.vine') && !run())
  p.world = 'dune:salusa_secundus'
  g.indSeek(s, p, 'vine', false)
  // between two storms: said on arrival, on the card and at the blow, with the minutes left; nothing is cut
  const lastTold = who => who.told[who.told.length - 1]
  // asked of the script itself, so that a fault put back is what answers
  const left = () => { api.ctx.asked = s; return vm.runInContext(`indStormLeft(asked, 'dune:salusa_secundus')`, api.ctx) }
  const storm = (thunderTime, rainTime) => Object.assign(sky, { dark: true, thunder: true, rain: true, thunderTime, rainTime })
  storm(2500, 9000)
  p.told.length = 0
  go(p, run()); seconds(w, api, 3); slay()
  assert(told(p, 'stc.storm'), 'no word of the storm on arrival')
  let m = run().marks[0]
  p.told.length = 0
  g.indCard(s, p)
  assert(told(p, 'stc.storm'), 'no word of the storm on the card')
  p.told.length = 0
  p.mainHandItem = { id: 'minecraft:shears' }
  assert(!hit(p, m) && has(p, 'dune:ind_vine_cut') == 0 && lastTold(p) == 'stc.storm', 'cut in the storm')
  assert.strictEqual(left(), 3, 'minutes left, thunder ends first')
  storm(9000, 1200)
  assert.strictEqual(left(), 1, 'minutes left, rain ends first')
  // the storm is over, the sky still dark for a few seconds
  Object.assign(sky, { thunder: false, thunderTime: 90000 })
  assert.strictEqual(left(), 1, 'the next storm announced for this one')
  // a weather held still never passes: no one waits for it
  storm(2500, 9000); sky.cycle = false
  assert.strictEqual(left(), 0, 'held for ever')
  sky.cycle = true; sky.dark = false
  p.mainHandItem = { id: 'minecraft:air' }
  assert(!hit(p, m) && told(p, 'ind.no.shears') && has(p, 'dune:ind_vine_cut') == 0, 'cut by hand')
  p.mainHandItem = { id: 'minecraft:shears' }
  assert(hit(p, m) && has(p, 'dune:ind_vine_cut') == 4)
  // far from it, the place cannot be taken back at once: it waits for its chunk
  p.x += 3000
  g.indDrop(s, p)
  assert(st().trash.length == 5 && marks().length == 5, 'unloaded blocks forgotten')
  p.x -= 3000
  seconds(w, api, 3)
  assert(st().trash.length == 0 && marks().length == 0, 'not taken back later')
  p.world = 'dune:arrakis'
  clean('vine')

  // somebody's ground: nothing is put there, the place moves on
  w.claimed = true
  g.indSeek(s, p, 'stravidium', false)
  let before = run()
  go(p, before); seconds(w, api, 3)
  assert(marks().length == 0 && guards().length == 0, 'built on claimed ground')
  assert(run().x != before.x && told(p, 'ind.moved'), 'did not move on')
  w.claimed = false
  go(p, run()); seconds(w, api, 3)
  assert(marks().length == 6)
  // a restart: the place is still guarded, and the guards are not doubled
  const n = guards().length
  api = restart(w, FILES, NAMES, MORE()); load()
  w.players.forEach(x => { x.server = s })
  seconds(w, api, 3)
  assert(marks().length == 6 && guards().length == n, 'after a restart: ' + guards().length)
  assert(!hit(p, run().marks[0]), 'unguarded after a restart')
  // a guard saved in its chunk after its place was given up does not come back
  const ghost = guards()[0]
  g.indDrop(s, p)
  api.join(ghost)
  assert(guards().length == 0, 'an orphan guard came back')
  clean('restart')

  // the workshops of the town
  p.items = { 'dune:ind_brittle': 20, 'dune:ind_thread': 5, 'dune:ind_spool': 3, 'dune:ind_pulp': 2 }
  g.indWorkshop(s, p, 'plasteel')
  assert(told(p, 'ind.no.town') && has(p, 'dune:ind_brittle') == 20, 'worked outside a colony')
  const town = { x: p.x, z: p.z, owner: p.uuid, buildings: [['blacksmith', 0]] }
  w.colonies.push(town)
  g.indWorkshop(s, p, 'plasteel')
  assert(told(p, 'ind.no.hut.plasteel') && has(p, 'dune:ind_brittle') == 20, 'worked without the building')
  town.buildings = [['blacksmith', 1], ['dyer', 1], ['fletcher', 1]]
  town.owner = 'id-other'
  g.indWorkshop(s, p, 'plasteel')
  assert(has(p, 'dune:ind_brittle') == 20, 'worked in the town of another')
  town.owner = p.uuid
  g.indWorkshop(s, p, 'plasteel')
  assert(has(p, 'dune:ind_brittle') == 4 && has(p, 'dunemm:plasteel_ingot') == 16, 'blacksmith')
  g.indWorkshop(s, p, 'weave')
  assert(has(p, 'dune:ind_cloth_atreides') == 2 && has(p, 'dune:ind_pulp') == 0, 'dyer')
  g.indWorkshop(s, p, 'wire')
  assert(has(p, 'dune:ind_reel') == 3 && has(p, 'dune:ind_thread') == 2 && has(p, 'dune:ind_spool') == 0, 'fletcher')
  g.indWorkshop(s, p, 'wire')
  assert(told(p, 'ind.need.wire'))
  clean('workshops')

  // the buyers, once a day each
  p.items = { 'dune:ind_rope': 16, 'dune:ind_spice_paper': 16, 'dune:ind_cloth_atreides': 16 }
  g.indSell(s, p, 'fremen')
  assert(has(p, 'dune:solari') == 30 && has(p, 'dune:ind_rope') == 8, 'Fremen buyer')
  g.indSell(s, p, 'fremen')
  assert(has(p, 'dune:solari') == 30 && told(p, 'ind.no.tomorrow'), 'sold twice a day')
  g.indSell(s, p, 'town')
  assert(has(p, 'dune:solari') == 54 && has(p, 'dune:ind_cloth_atreides') == 8, 'town buyer')
  w.tick += 24000
  g.indSell(s, p, 'fremen')
  assert(has(p, 'dune:solari') == 84, 'the next day')
  p.world = 'dune:salusa_secundus'
  w.tick += 24000
  p.items['dune:ind_rope'] = 8; p.items['dune:ind_spice_paper'] = 8
  g.indSell(s, p, 'fremen')
  assert(told(p, 'ind.no.desert') && has(p, 'dune:ind_rope') == 8, 'Fremen off Arrakis')
  p.world = 'dune:arrakis'
  w.colonies.length = 0
  g.indSell(s, p, 'town')
  assert(has(p, 'dune:ind_cloth_atreides') == 8, 'sold in town without a town')

  // the proofs: taken once, paid once, counted for the era
  p.items = { 'dune:ind_spice_paper': 4, 'dune:ind_rope': 4, 'dune:ind_spice_cloth': 4, 'dune:ind_board': 1 }
  g.indProve(s, p, 'weave')
  assert(has(p, 'dune:ind_rope') == 4 && deeds.length == 0, 'proven while short')
  p.items['dune:ind_board'] = 2
  g.indProve(s, p, 'weave')
  assert(has(p, 'dune:ind_rope') == 0 && has(p, 'dune:solari') == g.IND.proofPay && deeds.join() == 'industry', 'proof')
  p.items['dune:ind_rope'] = 4
  g.indProve(s, p, 'weave')
  assert(told(p, 'ind.no.proven') && has(p, 'dune:ind_rope') == 4 && deeds.length == 1, 'proven twice')
  g.indCard(s, p)
  clean('buyers and proofs')

  // the command: the trial place and the switches are for operators
  const tree = {}
  const node = name => ({ name, kids: {}, then(k) { this.kids[k.name] = k; return this }, executes(f) { this.run = f; return this }, requires(f) { this.need = f; return this } })
  api.fire('ServerEvents.commandRegistry', { commands: { literal: node }, register: x => { tree[x.name] = x } })
  const root = tree.dune_industry, player0 = { hasPermission: () => false }
  ;['on', 'off', 'here', 'reset'].forEach(k => assert(root.kids[k] && root.kids[k].need && !root.kids[k].need(player0), k + ' is open to all'))
  ;['seek', 'order', 'workshop', 'sell', 'prove', 'drop'].forEach(k => assert(root.kids[k] && !root.kids[k].need, k))
  // the trial place: close by, and it pays nothing
  p.items = {}
  p.x = 8000; p.z = 8000
  g.indSwitch(s, p, false)
  root.kids.here.kids.creosote.run({ source: { player: p } })
  seconds(w, api, 1)
  assert(run(), "no trial place for an operator")
  go(p, run()); seconds(w, api, 3); slay()
  assert(run().secured && has(p, 'dune:solari') == 0, 'the trial place pays')
  clean('command')
  return true
}

play()
// each fault put back must be seen
const DEFECTS = [
  "{ const f = indLoad; indLoad = s => Object.assign(f(s), { open: true }) }",
  "indGuardsLeft = () => 0",
  "{ const f = indSecure; indSecure = (s, st, run) => { st.paid = {}; run.secured = false; f(s, st, run) } }",
  "indTake = () => true",
  "indKeys = () => ({})",
  "indHut = () => true",
  "{ const f = indLoad; indLoad = s => Object.assign(f(s), { sold: {} }) }",
  "{ const f = indSave; indSave = (s, st) => { Object.keys(st.paid).forEach(k => delete st.paid[k].proof_weave); f(s, st) } }",
  "{ const f = indSite; indSite = (s, run) => { const was = crsFree; crsFree = () => true; const r = f(s, run); crsFree = was; return r } }",
  "{ const f = indSeek; indSeek = (s, p, k, t) => f(s, p, k, false) }",
  "opsLoaded = () => true",
  // the rule between two storms: not there, on every kind, the longer counter, a still weather waited for
  "indStorm = () => false",
  "indStorm = (s, p, run) => { const n = indStormLeft(s, run.dim); if (n) p.tell(TR('stc.storm', String(n)).color('yellow')); return n > 0 }",
  "indStormLeft = (s, dim) => s.getLevel(dim).isThundering() ? Math.ceil(Math.max(s.overworld().getLevelData().getThunderTime(), s.overworld().getLevelData().getRainTime()) / 1200) : 0",
  "{ const f = indStormLeft; indStormLeft = (s, dim) => f(s, dim) || (s.getLevel(dim).isThundering() ? 1 : 0) }"
]
DEFECTS.forEach(d => {
  let seen = false
  try { play(d) } catch (err) { if (err.name != 'AssertionError') throw new Error(d + ': ' + err.stack); seen = true }
  assert(seen, 'not noticed: ' + d)
})
console.log(`industry game: places, town workshops, buyers, proofs and command played; ${DEFECTS.length} faults seen`)
