// The people of a spaceport come back when one of them is gone, and are never doubled.
// Run: node tools/test_port_staff.js
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path')
const src = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_voyages.js'), 'utf8').replace(/\r\n/g, '\n')
const cut = src.slice(src.indexOf('const DV_STAFF ='), src.indexOf('// Existing spaceport, or a new one.'))

function play(code) {
  let all = [], tick = 0, awake = true, corner = false, errors = 0
  const flags = {}, port = { x: 100, y: 70, z: 200 }
  const add = (name, x, z) => all.push({ x, y: 71, z, tags: { contains: t => t === 'dune_npc_' + name } })
  const server = {
    persistentData: { getBoolean: k => !!flags[k], putBoolean: (k, v) => { flags[k] = v } },
    getTickCount: () => tick, getLevel: () => ({ getEntities: () => awake ? all : [], isPositionEntityTicking: at => awake && !(corner && at.x < port.x - 10) }),
    runCommandSilent: c => {
      let m = c.match(/run kill @e\[type=easy_npc:humanoid,tag=dune_npc_(\w+),/)
      if (m && awake) all = all.filter(en => !en.tags.contains('dune_npc_' + m[1]))
      m = c.match(/humanoid\/(\w+)\.npc\.snbt (\S+) \S+ (\S+)/)
      if (m) add(m[1], Number(m[2]), Number(m[3]))
    }
  }
  const box = vm.createContext({ console: { info() {}, error() { errors++ } }, FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, DV_PLANETS: { caladan: { dim: 'dune:caladan' } } })
  vm.runInContext(code, box)
  const look = (n, players) => { for (let i = 0; i < n; i++) { tick += 200; for (let k = 0; k < (players || 1); k++) box.dvStaff(server, 'caladan', port) } }
  const count = name => all.filter(en => en.tags.contains('dune_npc_' + name)).length
  const everyone = why => ['guild_agent', 'choam_factor', 'atreides_officer', 'smuggler_contact'].forEach(n => assert.strictEqual(count(n), 1, `${why}: ${count(n)} ${n}`))
  // the booth is in sight and its chunk still asleep: nobody is placed, nobody is reported
  awake = false; look(6, 2)
  assert.strictEqual(all.length, 0, `${all.length} placed in a chunk asleep`)
  assert.strictEqual(errors, 0, 'reported as not placed')
  // then the booth wakes, and the smuggler's corner a little later
  awake = true; corner = true; look(2)
  assert.strictEqual(count('smuggler_contact'), 0, 'the smuggler placed in a chunk asleep')
  assert.strictEqual(count('guild_agent'), 1, 'the booth waits for the corner')
  corner = false
  look(1); everyone('first visit')
  look(20, 2); everyone('after a long stay')
  // the entities are read a little after their chunk
  const kept = all; all = []
  look(2, 3); assert.strictEqual(all.length, 0, 'placed again before the entities were read')
  all = kept; look(5); everyone('after a slow load')
  // short visits do not add up
  all = all.filter(en => !en.tags.contains('dune_npc_choam_factor'))
  for (let i = 0; i < 6; i++) { look(1); tick += 5000 }
  assert.strictEqual(count('choam_factor'), 0, 'short visits add up')
  look(4); everyone('the factor is back')
  // somebody pushed a few blocks away is still there
  all.forEach(en => { en.x += 12 }); look(10); everyone('pushed away')
  assert.strictEqual(errors, 0, 'could not be placed')
}
play(cut)

const defects = [
  ['if (!dvStaffAwake(server.getLevel(dim), port, staff)) return', ''],
  ['names = dvStaffGone(server, key, port, dim, names)', 'names = []'],
  ['const DV_STAFF_LOOKS = 3', 'const DV_STAFF_LOOKS = 1'],
  ['if (m && m.at === now) return false', ''],
  ['now - m.at > 200', 'false'],
  ['> 40 || Math.abs(en.z', '> 5 || Math.abs(en.z']
]
defects.forEach(([a, b]) => {
  assert(cut.includes(a), 'defect no longer applies: ' + a)
  assert.throws(() => play(cut.replace(a, b)), undefined, 'not seen: ' + a)
})
console.log(`port staff ok, ${defects.length} defects put back and all seen`)
