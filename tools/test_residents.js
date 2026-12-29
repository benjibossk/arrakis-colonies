// The people of a place stay at their post and nothing can hurt them (server/kubejs/server_scripts/dune_residents.js)
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const kjs = path.join(__dirname, '../server/kubejs/server_scripts'), read = f => fs.readFileSync(path.join(kjs, f), 'utf8').replace(/\r/g, '')
const SRC = read('dune_residents.js')

// the few commands used here, on a list of entities
function play(defect) {
  if (defect) assert(SRC.includes(defect[0]), 'defect not found: ' + defect[0])
  const all = [{ type: 'marker', tags: ['osc', 'm_a'], pos: [12.5, 70, -8.5] }, { type: 'marker', tags: ['osc', 'm_b'], pos: [-3.5, 64.9, 40.5] }]
  const pick = sel => {
    const tags = [...sel.matchAll(/tag=(\w+)/g)].map(m => m[1]), type = /type=(?:dune_creatures:)?(\w+)/.exec(sel)[1]
    return all.filter(e => e.type == type && tags.every(t => e.tags.includes(t)))
  }
  const run = c => {
    let m
    if ((m = /^execute at tester as @e\[(.*?)\] at @s run summon dune_creatures:(\w+) ~ ~ ~ \{(.*)\}$/.exec(c))) {
      pick(m[1]).forEach(e => all.push({ type: m[2], nbt: m[3], pos: e.pos.slice(), tags: [...(/Tags:\[(.*?)\]/.exec(m[3])[1]).matchAll(/"(\w+)"/g)].map(x => x[1]),
        post: /DunePost:\[I;(-?\d+),(-?\d+),(-?\d+)\]/.exec(m[3]).slice(1).map(Number) }))
    } else if ((m = /^execute as @e\[(.*?)\] store result entity @s DunePost\[(\d)\] int 1 run data get entity @s Pos\[(\d)\]$/.exec(c))) {
      pick(m[1]).forEach(e => { e.post[m[2]] = Math.floor(e.pos[m[3]]) })
    } else if ((m = /^tag @e\[(.*?)\] remove (\w+)$/.exec(c))) pick(m[1]).forEach(e => { e.tags = e.tags.filter(t => t != m[2]) })
    else if ((m = /^execute at tester as @e\[(.*?)\] at @s run kill @s$/.exec(c))) pick(m[1]).forEach(e => all.splice(all.indexOf(e), 1))
    else assert.fail('unknown command: ' + c)
  }
  const box = {}
  vm.createContext(box)
  vm.runInContext((defect ? SRC.replace(defect[0], () => defect[1]) : SRC) + '\n;this.wake = resWake', box)
  const wake = who => box.wake({ runCommandSilent: run }, `execute at tester as @e[type=marker,distance=..48,tag=m_${who}`, 'atreides_trooper', `"npc","who_${who}"`, '{"translate":"x"}')
  wake('a'); wake('b'); wake('a')
  assert(!all.some(e => e.type == 'marker'), 'a marker is left: they would wake twice')
  assert.strictEqual(all.length, 2)
  assert.deepStrictEqual(all.map(e => e.post), [[12, 70, -9], [-4, 64, 40]], 'their post is not where they woke')
  all.forEach(e => {
    assert(/PersistenceRequired:1b/.test(e.nbt) && /Invulnerable:1b/.test(e.nbt), 'they can be killed')
    assert(/DuneSide:"ours"/.test(e.nbt) && /DuneOrder:"hold"/.test(e.nbt), 'they stroll away')
    assert(!e.tags.includes('res_new') && e.tags.includes('npc'), 'the tags are wrong')
  })
}
play()
const DEFECTS = [['Invulnerable:1b,', '', /can be killed/], ['DuneSide:"ours",', '', /stroll/], ["['0', '1', '2']", "['0', '1']", /post/],
  ['remove res_new', 'remove other', /post|tags/], ['run kill @s', 'run kill @e', /unknown/]]
DEFECTS.forEach(d => assert.throws(() => play(d), d[2]))

// every place whose people wake from markers uses it
;['dune_oldschools.js', 'dune_chk.js'].forEach(f => {
  const src = read(f)
  assert(src.includes('resWake(s, '), f + ' wakes its people another way')
  assert(!/summon dune_creatures:(atreides_trooper|\$\{OSC_WHO)/.test(src), f + ' still summons people who can be killed')
})
console.log(`residents: 3 wakings, ${DEFECTS.length} defects caught, 2 places: ok`)
