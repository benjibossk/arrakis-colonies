// A colony is raided only when it has guards, and its owners are warned a day before (dune_raids.js). node tools/test_raid_guards.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts/')
const SOURCE = fs.readFileSync(DIR + 'dune_raids.js', 'utf8')
const list = a => ({ forEach: f => a.forEach(f), isEmpty: () => !a.length, values: () => list(a) })

function world(source) {
  const store = {}, told = [], jobs = [], people = [{ tell: m => told.push(m) }]
  const raids = { next: false, willRaidTonight: () => raids.next, setRaidNextNight: v => { raids.next = v != null } }
  const colony = {
    getID: () => 7, getName: () => 'Tabr', getDimension: () => ({ location: () => 'dune:arrakis' }), getTextureStyleId: () => 'x',
    getRaiderManager: () => raids, getEventManager: () => ({ getEvents: () => list([]) }), getMessagePlayerEntities: () => list(people),
    getCitizenManager: () => ({ getCitizens: () => list(jobs.map(g => ({ getJob: () => g === null ? null : { isGuard: () => g } }))) })
  }
  const text = (k, ...a) => ({ k, a, color(c) { this.c = c; return this } })
  let tick
  const server = { persistentData: { getString: k => store[k] || '', putString: (k, v) => { store[k] = v }, getBoolean: k => !!store[k], putBoolean: (k, v) => { store[k] = v } }, getAllLevels: () => list([]) }
  const box = {
    console: { info() {}, warn() {} }, TR: text, warHouse: h => h, cdrFree: () => false, duneMaison: () => 'atreides', WAR_HOUSES: { atreides: 1 }, warGet: () => ({}), warRaider: () => 'harkonnen',
    Java: { loadClass: n => n.endsWith('IColonyManager') ? { getInstance: () => ({ getAllColonies: () => list([colony]) }) } : n.endsWith('RaidSettings') ? function () {} : {} },
    ServerEvents: { tick: f => { tick = f } }
  }
  vm.runInNewContext(source, box)
  return { raids, jobs, told, people, step: () => { for (let i = 0; i < 20; i++) tick({ server }) } }
}

function check(source) {
  let w = world(source)
  // no guard (one without work, one baker): called off, told once
  w.jobs.push(null, false); w.raids.next = true; w.step()
  assert.equal(w.raids.next, false, 'a colony without a guard is raided')
  assert.deepEqual(w.told.map(m => m.k), ['raid.spared'])
  w.raids.next = true; w.step(); assert.equal(w.raids.next, false); assert.equal(w.told.length, 1, 'told twice')
  // two guards: the raid stands, one red alert with the attacker, the colony and the number
  w.jobs.push(true, true); w.raids.next = true; w.step(); w.step()
  assert.equal(w.raids.next, true, 'a guarded colony is no longer raided')
  assert.equal(w.told.length, 2, 'one alert for each raid')
  assert.deepEqual([w.told[1].k, w.told[1].c, ...w.told[1].a], ['raid.alert', 'red', 'harkonnen', 'Tabr', 2])
  // the next raid is announced too
  w.raids.next = false; w.step(); w.raids.next = true; w.step(); assert.equal(w.told.length, 3, 'the second raid came without an alert')
  // the last guard leaves before the night: called off
  w.jobs.length = 1; w.step(); assert.equal(w.raids.next, false, 'the last guard left and the raid stands')
  // nobody of the colony online: the explanation waits for them
  w = world(source); const one = w.people.pop(); w.raids.next = true; w.step(); assert.equal(w.raids.next, false)
  w.people.push(one); w.raids.next = true; w.step(); assert.deepEqual(w.told.map(m => m.k), ['raid.spared'], 'the explanation was lost')
}
check(SOURCE)
// injected defects must be seen
for (const [a, b] of [['job && job.isGuard()', 'job'], ['raids.setRaidNextNight(null)', ''], ["putBoolean(told, true)", 'getBoolean(told)'], ['      raidAlert(server, colonie, guards)', ''], ['if (there.isEmpty()) return', '']]) {
  assert(SOURCE.includes(a), 'defect not applicable: ' + a)
  assert.throws(() => check(SOURCE.replace(a, b)), undefined, 'defect not seen: ' + a)
}
assert(/act != 'send' \|\| !raidGuards\(colony\)/.test(fs.readFileSync(DIR + 'dune_teller.js', 'utf8')), 'the raid of a tale ignores the guards')
console.log('raids and guards: OK')
