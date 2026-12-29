// Guards of camps and forts break neither doors nor walls (server/kubejs/server_scripts/dune_doors.js).
// node tools/test_doors.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
class BreakDoorGoal {}
class ColonyBreakDoor extends BreakDoorGoal {}
class Attack {}
const on = {}, warned = []
const PLAIN = { digs: false }
vm.runInNewContext(fs.readFileSync(path.join(DIR, 'dune_doors.js'), 'utf8'), {
  Java: { loadClass: n => n.endsWith('.BreakDoorGoal') ? BreakDoorGoal : { createStuckHandler: () => PLAIN } },
  EntityEvents: { spawned: (type, f) => { on[type] = f } }, console: { warn: m => warned.push(m) }
})
// every body the scripts give a guard is covered
const used = new Set()
fs.readdirSync(DIR).filter(f => f.endsWith('.js') && f != 'dune_doors.js').forEach(f => {
  const src = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\/\/.*$/gm, '')
  ;(src.match(/\bcamp(?:archer|chief)?(?:barbarian|pirate|mummy|amazon(?:spearman|chief)?|shieldmaiden|norsemenarcher|norsemenchief)\b|\bcamppharao\b/g) || []).forEach(t => used.add(t))
})
assert(used.size > 8, 'bodies not found in the scripts')
used.forEach(t => assert(on['minecolonies:' + t], 'not covered: ' + t))
// colony raiders keep their goals
;['barbarian', 'archerbarbarian', 'chiefbarbarian', 'shieldmaiden'].forEach(t => assert(!on['minecolonies:' + t], 'colony raider touched: ' + t))

const fight = new Attack()
const nav = { handler: { digs: true }, setStuckHandler(h) { this.handler = h } }
const guard = { goals: [new ColonyBreakDoor(), fight], getNavigation: () => nav }
guard.goalSelector = { removeAllGoals: test => { guard.goals = guard.goals.filter(g => !test(g)) } }
on['minecolonies:campbarbarian']({ entity: guard })
assert.deepStrictEqual(guard.goals, [fight])
assert.strictEqual(nav.handler, PLAIN)
// a changed MineColonies is reported once and stops nothing
on['minecolonies:campbarbarian']({ entity: {} }); on['minecolonies:campbarbarian']({ entity: {} })
assert.strictEqual(warned.length, 1)
console.log(`OK: ${used.size} guard bodies leave doors and walls alone`)
