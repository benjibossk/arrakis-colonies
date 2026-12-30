// The dead of the first eras (dune_memory.js): every one of them, in every era, with a player ahead, a player late,
// and both at once; then the world goes back to its first era: node tools/test_memory.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const kube = path.join(__dirname, '..', 'server', 'kubejs')
const src = (...p) => fs.readFileSync(path.join(kube, ...p), 'utf8').replace(/\r/g, '')
const acts = src('server_scripts', 'dune_acts.js'), sietch = src('server_scripts', 'dune_sietch.js')
const cut = (text, head, end) => { const i = text.indexOf(head); assert(i >= 0, head); return text.slice(i, text.indexOf(end, i) + end.length) }

let world, told, era = { era: 1, cycle: 1 }
const seen = []
function entity(o) {
  const e = Object.assign({ level, type: 'easy_npc:humanoid', yaw: 0, uuid: 'e' + Math.random() }, o)
  e.tags = { contains: t => e.list.includes(t) }
  e.addTag = t => { if (!e.list.includes(t)) e.list.push(t) }
  e.removeTag = t => { e.list = e.list.filter(x => x != t) }
  e.discard = () => { world = world.filter(x => x != e) }
  e.distanceToSqr = q => (e.x - q.x) ** 2 + (e.z - q.z) ** 2
  world.push(e)
  return e
}
const level = { dimension: 'dune:arrakis', getEntities: () => world.slice() }
const preset = who => src('data', 'dune_peuples', 'easy_npc', 'preset', 'humanoid', who + '.npc.snbt').match(/CustomName:'(.*?)',/)[1]
const s = {
  players: [],
  runCommandSilent: c => {
    let m
    if ((m = c.match(/positioned (\S+) \S+ (\S+) run easy_npc preset import data \S+humanoid\/(\w+)\.npc\.snbt/))) entity({ x: +m[1], y: 0, z: +m[2], list: ['dune_npc_' + m[3]], name: JSON.parse(preset(m[3])) })
    else if ((m = c.match(/^data merge entity (\S+) \{CustomName:'(.*)'\}$/))) world.find(e => e.uuid == m[1]).name = JSON.parse(m[2])
    else if ((m = c.match(/run summon minecraft:marker (\S+) \S+ (\S+) \{Tags:\["(\w+)"\]\}/))) entity({ type: 'minecraft:marker', x: +m[1], y: 0, z: +m[2], list: [m[3]] })
    else assert(/ run tp @e/.test(c), c)
  }
}
function player(name, house, won, extra) {
  const d = Object.assign({}, extra), p = { username: name, uuid: name, level, x: 0, y: 0, z: 0, server: s, house, won: won.slice(), rep: extra && extra.rep || 0, school: '', d }
  p.persistentData = { getBoolean: k => !!d[k], getInt: k => d[k] || 0, putInt: (k, v) => { d[k] = v }, putBoolean: (k, v) => { d[k] = v } }
  p.tell = t => told.push([p.username, t.name, t.text])
  return p
}
const text = name => { const t = { name, color: () => t, append: x => { if (x.key) t.text = x.key; return t } }; return t }
const box = {
  console, Object, String, Math, eraLoad: () => era, getFaction: p => p.house, getRep: p => p.rep, storyWon: (p, k) => p.won.includes(k), schoolOf: p => p.school,
  actWon: p => p.won.includes('last'), yawOf: () => 0, actBeside: (l, by) => ({ x: by.x + 2, y: 0, z: by.z }), npcVoice() {},
  Text: { translate: text, of: () => ({ color: () => ({}) }) }, TR: k => ({ key: 'dune.' + k, color: function () { return this } })
}
vm.runInNewContext(src('server_scripts', 'dune_memory.js') + cut(acts, 'const ACT_PEOPLE = {', '\n}\n') + cut(acts, 'function actPeople(s)', '\n}\n') + cut(sietch, 'function sietchSays', '\n}\n') +
  '\nthis.X = { MEM_DEAD, ACT_PEOPLE, actPeople, memFirst, memKey, sietchSays }', box)
const { MEM_DEAD, ACT_PEOPLE, actPeople, memFirst, memKey, sietchSays } = box.X
const langs = fs.readdirSync(path.join(kube, 'assets', 'dune', 'lang')).map(f => [f, Object.assign(JSON.parse(src('assets', 'dune', 'lang', f)), JSON.parse(src('assets', 'dune_peuples', 'lang', f)))])

// what each one is needed for, and the last era of each; a line that changes in the game must change here
const LAST = { jamis: 1, rabban: 1, baron: 1, feyd: 1, farok: 2, reverend_mother: 2, gurney: 3, fenring: 3, smuggler_boss: 3 }
const LATE = { jamis: ['fremen', []], baron: ['harkonnen', []], farok: ['fremen', []], gurney: ['atreides', []], fenring: ['corrino', []] }
assert.deepStrictEqual(Object.keys(MEM_DEAD).sort(), Object.keys(LAST).sort())
const who = w => world.filter(e => e.list.includes('dune_npc_' + w))
const tick = n => { for (let i = 0; i < (n || 1); i++) actPeople(s) }

let cases = 0
Object.keys(LAST).forEach(w => {
  const by = ACT_PEOPLE[w] ? ACT_PEOPLE[w].by : null
  // ahead: everything of this House done; late: nothing done
  const house = (LATE[w] || ['fremen'])[0]
  const make = { ahead: () => { const p = player('ahead', house, ['amtal', 'last', 'baron', 'halleck', 'fenring'], { farok_gift: true }); p.school = 'swordmaster'; return p }, late: () => player('late', house, []) }
  ;[['ahead'], ['late'], ['ahead', 'late']].forEach(team => {
    world = []; told = []
    level.dimension = ACT_PEOPLE[w] ? ACT_PEOPLE[w].dim : w == 'reverend_mother' ? 'dune:wallach_ix' : 'dune:arrakis'
    if (by) entity({ x: 5, y: 0, z: 5, list: ['dune_npc_' + by], name: {} })
    else entity({ x: 7, y: 0, z: 5, list: ['dune_npc_' + w], name: JSON.parse(preset(w)) })
    s.players = team.map(k => make[k]())
    const before = JSON.stringify(s.players.map(p => [p.won, p.house, p.school]))
    // the six eras, then a new cycle
    ;[1, 2, 3, 4, 5, 6, 1].forEach((n, i) => {
      era = { era: n, cycle: i == 6 ? 2 : 1 }
      tick(3)
      const there = who(w), dead = n > LAST[w], heir = MEM_DEAD[w].heir, wanted = team.includes('late') && !!LATE[w]
      const label = `${w}, era ${n}, ${team.join(' and ')}`
      assert.strictEqual(there.length, !dead || heir || wanted ? 1 : 0, label)
      const key = 'entity.dune.npc_' + w + (!dead ? '' : heir ? '_heir' : '_memory')
      if (there[0]) {
        assert.strictEqual(there[0].name.translate, key, label)
        assert.strictEqual(there[0].name.insertion, JSON.parse(preset(w)).insertion, label + ': the look')
        assert.strictEqual(there[0].list.includes('dune_memory'), dead && !heir, label)
        assert.strictEqual(there[0].list.includes('dune_heir'), dead && !!heir, label)
      }
      // the first words, once for each player and era, under the right name
      s.players.forEach(p => {
        told = []
        memFirst(p, w); memFirst(p, w)
        assert.deepStrictEqual(told, dead ? [[p.username, key, 'dune.mem.' + w]] : [], label)
        sietchSays(p, w, box.TR('x'))
        assert.strictEqual(told.pop()[1], key, label)
      })
      if (dead) langs.forEach(([f, t]) => ['dune.mem.' + w, key].forEach(k => assert(t[k], f + ' ' + k)))
      cases++
    })
    assert.strictEqual(JSON.stringify(s.players.map(p => [p.won, p.house, p.school])), before, 'the progress of the players')
  })
})
// the late one finishes: the memory leaves; another late one comes: it is back, Farok on his own seat too
;['jamis', 'farok'].forEach(w => {
  world = []; era = { era: 4, cycle: 1 }; level.dimension = 'dune:arrakis'
  if (w == 'jamis') entity({ x: 5, y: 0, z: 5, list: ['dune_npc_fremen_naib'], name: {} })
  else entity({ x: 7, y: 0, z: 5, list: ['dune_npc_farok'], name: JSON.parse(preset('farok')) })
  const a = player('a', 'fremen', [])
  s.players = [a]
  tick(); assert.strictEqual(who(w).length, 1)
  a.won.push('amtal'); a.d.farok_gift = true
  tick(3); assert.strictEqual(who(w).length, 0)
  assert.strictEqual(world.filter(e => e.list.includes('dune_seat_farok')).length, w == 'farok' ? 1 : 0)
  s.players.push(player('b', 'fremen', []))
  tick(3); assert.strictEqual(who(w).length, 1)
  assert.strictEqual(world.filter(e => e.list.includes('dune_seat_farok')).length, 0)
  if (w == 'farok') assert.deepStrictEqual([who(w)[0].x, who(w)[0].z], [7, 5])
})
// the kanly of the Atreides is told by the officer, and its foe has the name of a memory
told = []; era = { era: 4, cycle: 1 }
memFirst(player('c', 'atreides', []), 'feyd', 'atreides_officer')
assert.deepStrictEqual(told, [['c', 'entity.dune.npc_atreides_officer', 'dune.mem.feyd']])
const duel = src('server_scripts', 'dune_duel.js')
assert.strictEqual(duel.split('"translate":"${title}"').length, 3)
assert(!duel.includes('"translate":"${k.name}"'))
// the night of Arrakeen keeps its living Gurney
world = []; level.dimension = 'dune:arrakeen_war'; era = { era: 6, cycle: 1 }
entity({ x: 1, y: 0, z: 1, list: ['dune_npc_gurney'], name: JSON.parse(preset('gurney')) })
s.players = [player('d', 'harkonnen', ['last'])]; s.players[0].school = 'swordmaster'
tick(2)
assert.strictEqual(who('gurney')[0].name.translate, 'entity.dune.npc_gurney')
console.log(`memory: ${cases} cases (9 people, 6 eras and a new cycle; ahead, late, both), progress untouched, memories come and go with those who need them`)
