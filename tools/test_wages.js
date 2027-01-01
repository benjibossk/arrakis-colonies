// Double pay of the builders of a colony (dune_wages.js, both sides). node tools/test_wages.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const ROOT = path.join(__dirname, '../server/kubejs/')
const SOURCE = fs.readFileSync(ROOT + 'server_scripts/dune_wages.js', 'utf8')
const CLIENT = fs.readFileSync(ROOT + 'client_scripts/dune_wages.js', 'utf8')
const list = a => ({ forEach: f => a.forEach(f) })

function world(source, own) {
  const store = {}, told = [], w = { skills: [], now: 1000, purse: 100, manager: true, told, store, jobs: ['builder', 'builder', 'farmer', null] }
  // like the mod: kept by name, replaced only by a stronger one, lost at a restart
  const map = {}, known = [{ getId: () => 'speed', getEffect: () => own }, { getId: () => 'other', getEffect: () => 3 }]
  const effects = { getEffectStrength: id => map[id] ? map[id].getEffect() : 0, applyEffect: f => { const o = map[f.getId()]; if (!o || f.getEffect() > o.getEffect()) map[f.getId()] = f }, removeAllEffects: () => { Object.keys(map).forEach(k => delete map[k]) } }
  w.restart = () => { effects.removeAllEffects(); known.forEach(effects.applyEffect) }
  w.restart(); w.speed = () => effects.getEffectStrength('speed'); w.other = () => effects.getEffectStrength('other')
  const text = (k, ...a) => ({ k, a, color() { return this } })
  const mind = {}
  const player = { uuid: 'u', hand: 'dune:solari', get mainHandItem() { return { id: this.hand } }, tell: m => told.push(m.k == 'wages.say' ? m.a[1].k : m.k), persistentData: { getBoolean: k => !!mind[k], putBoolean: (k, v) => { mind[k] = v } } }
  const colony = {
    getID: () => 7, getName: () => 'Tabr', getDimension: () => ({ location: () => 'dune:arrakis' }), getMessagePlayerEntities: () => list([player]),
    getPermissions: () => ({ getRank: () => ({ isColonyManager: () => w.manager }) }), getCitizenManager: () => ({ getCitizens: () => list(w.jobs.map(data)) }),
    getResearchManager: () => ({ getResearchEffects: () => effects, getResearchTree: () => ({ getCompletedList: () => list(['r']) }) })
  }
  const data = j => ({ getName: () => 'Ann', getColony: () => colony, getJob: () => j && { getJobRegistryEntry: () => ({ getKey: () => ({ getPath: () => j }) }) } })
  let tick, click
  const server = {
    tickCount: 131, overworld: () => ({ get time() { return w.now } }), scheduleInTicks: (n, f) => f(),
    persistentData: { getLong: k => store[k] || 0, putLong: (k, v) => { store[k] = v }, remove: k => { delete store[k] } }
  }
  const box = {
    console: { error(m) { throw Error(m) } }, TR: text, commonSkill: (p, k) => w.skills.includes(k), dvCount: () => w.purse, dvTake: (p, i, n) => { w.purse -= n },
    Java: { loadClass: n => n.endsWith('IColonyManager') ? { getInstance: () => ({ getAllColonies: () => list([colony]) }) } : n.endsWith('ResearchTree') ? { getInstance: () => ({ getEffectsForResearch: () => list(known) }) } : n.endsWith('Constants') ? { BLOCK_PLACE_SPEED: 'speed' } : function (id, a, b, v) { return { getId: () => id, getEffect: () => v } } },
    ItemEvents: { entityInteracted: f => { click = f } }, ServerEvents: { tick: f => { tick = f } }
  }
  vm.runInNewContext(source, box)
  w.tick = () => tick({ server })
  w.click = (job = 'builder', hand = 'dune:solari') => { let stopped = false; player.hand = hand; click({ player, server, hand: 'MAIN_HAND', target: { type: 'minecolonies:citizen', getCitizenData: () => data(job) }, cancel: () => { stopped = true } }); return stopped }
  return w
}

function check(source) {
  let w = world(source, 0.1)
  // the hint comes once, and the window still opens
  assert(!w.click('builder', 'minecraft:air')); w.click('builder', 'minecraft:air'); assert.deepEqual(w.told, ['wages.hint']); w.told.length = 0
  // neither a farmer nor a stranger
  assert(!w.click('farmer')); w.manager = false; assert(!w.click()); w.manager = true; assert.deepEqual(w.told, [])
  // the price first, paid at the second word only: two builders, 40 solaris
  assert(w.click()); assert.equal(w.purse, 100, 'paid without agreement'); assert.equal(w.speed(), 0.1)
  w.now += 401; w.click(); assert.equal(w.purse, 100, 'an old offer was taken for a yes')
  w.click(); assert.equal(w.purse, 60); assert(Math.abs(w.speed() - 0.55) < 1e-9, 'half of the remaining wait: ' + w.speed()); assert.equal(w.other(), 3)
  assert.deepEqual(w.told, ['wages.offer', 'wages.offer', 'wages.paid'])
  // no second pay the same day
  w.click(); w.click(); assert.equal(w.purse, 60); assert.equal(w.told.pop(), 'wages.already')
  // a restart loses the effect: it comes back
  w.restart(); assert.equal(w.speed(), 0.1); w.tick(); assert(w.speed() > 0.5, 'lost at the restart'); w.tick(); assert(Math.abs(w.speed() - 0.55) < 1e-9, 'it grows at each turn')
  // the day is over: back to the research of the colony, told once
  w.now += 24001; w.told.length = 0; w.tick(); w.tick(); assert.equal(w.speed(), 0.1, 'the speed stays for ever'); assert.equal(w.other(), 3, 'another research was lost'); assert.deepEqual(w.told, ['wages.over'])
  // too poor
  w.purse = 39; w.click(); w.click(); assert.equal(w.purse, 39); assert.equal(w.told.pop(), 'wages.poor'); assert.equal(w.speed(), 0.1)
  // one more builder between the two words: the new price is said first
  w = world(source, 0); w.click(); w.jobs.push('builder'); w.click(); assert.equal(w.purse, 100, 'paid a price never told'); w.click(); assert.equal(w.purse, 40)
  // the skills of the common tree (dune_common_skills.js): a quarter less to pay, and two days instead of one
  w = world(source, 0); w.skills = ['wages']; w.click(); w.click(); assert.equal(w.purse, 70, 'the foreman pays ' + (100 - w.purse)); w.now += 24001; w.tick(); assert.equal(w.speed(), 0)
  w = world(source, 0); w.skills = ['wages2']; w.click(); w.click(); assert.equal(w.purse, 60); assert.deepEqual(w.told, ['skill.common.wages_offer', 'skill.common.wages_paid'])
  w.now += 24001; w.tick(); assert(w.speed() > 0.4, 'the second day is missing'); w.now += 24000; w.tick(); assert.equal(w.speed(), 0)
  // a colony that already builds without waiting is never slowed down
  w = world(source, 2); w.click(); w.click(); assert.equal(w.speed(), 2)
}
check(SOURCE)
for (const [a, b] of [['asked.until < now', 'false'], ['asked.price != price', 'false'], ['if (left > 0)', 'if (false)'], ['< price) { say', '< 0) { say'], ['{ wagesRaise(c); return }', 'return'], ['  effects.removeAllEffects()', ''], ['effects.applyEffect(f))', '0)'], ["if (!c.getPermissions().getRank(p.uuid).isColonyManager()) return", '']]) {
  assert(SOURCE.includes(a), 'defect not applicable: ' + a)
  let seen = false; try { check(SOURCE.replace(a, b)) } catch (x) { seen = true }
  if (!seen) throw Error('defect not seen: ' + a)
}
// the client keeps the window of a builder closed, and only his
let ev; vm.runInNewContext(CLIENT, { ItemEvents: { entityInteracted: (id, f) => { assert.equal(id, 'dune:solari'); ev = f } } })
const shut = (type, job) => { let c = false; ev({ target: { type, getCitizenDataView: () => job === null ? null : { getJob: () => job } }, cancel: () => { c = true } }); return c }
assert(shut('minecolonies:citizen', 'com.minecolonies.job.builder')); assert(!shut('minecolonies:citizen', 'com.minecolonies.job.farmer')); assert(!shut('minecolonies:citizen', null)); assert(!shut('minecraft:cow', 'builder'))
console.log('wages ok')
