// The workers of the Giedi domes (server/kubejs/server_scripts/dune_domes.js): one villager per marker, never two.
// node tools/test_dune_domes.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const ROOT = path.join(__dirname, '..'), KUBE = path.join(ROOT, 'server/kubejs')
const SOURCE = fs.readFileSync(path.join(KUBE, 'server_scripts/dune_domes.js'), 'utf8')
const JOBS = { gdm_cook: 'cook', gdm_builder: 'builder', gdm_smelter: 'smelter', gdm_concretemixer: 'concretemixer' }
const LANGS = 'en_us fr_fr de_de es_es it_it ja_jp ko_kr pl_pl pt_br ru_ru zh_cn'.split(' ')

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
// the few commands the script may give; anything else fails the test
const RE = /^execute at (\w+) as @e\[type=marker,distance=\.\.48,tag=(\w+)(,limit=1)?\](?: at @s)? (if|unless) entity (@s|@e\[type=minecraft:villager,tag=(\w+),distance=\.\.2\])(?: run (kill @s|summon minecraft:villager ~ ~ ~ (\{.*\})))?$/
const RESTOCK = /^execute at (\w+) as @e\[type=minecraft:villager,tag=gdm,distance=\.\.48\] run data modify entity @s Offers\.Recipes\[\]\.uses set value 0$/
function command(world, cmd) {
  const r = RESTOCK.exec(cmd)
  if (r) {
    const p = world.players.find(q => q.username == r[1])
    world.villagers.filter(v => dist(v.at, p.at) <= 48).forEach(v => { v.restocked = (v.restocked || 0) + 1 })
    return 0
  }
  const m = RE.exec(cmd)
  assert(m, 'unknown command: ' + cmd)
  const [, who, tag, limit, mode, what, near, action, nbt] = m
  const p = world.players.find(q => q.username == who)
  let hits = world.markers.filter(k => k.tags.includes(tag) && dist(k.at, p.at) <= 48)
  if (limit) hits = hits.slice(0, 1)
  let n = 0
  hits.forEach(k => {
    const found = what == '@s' || world.villagers.some(v => v.tags.includes(near) && dist(v.at, k.at) <= 2)
    if (found != (mode == 'if')) return
    n++
    if (action == 'kill @s') world.markers.splice(world.markers.indexOf(k), 1)
    else if (action && !world.refuses) world.villagers.push({ at: k.at.slice(), nbt: nbt, tags: JSON.parse(/Tags:(\[[^\]]*\])/.exec(nbt)[1]) })
  })
  return n
}

// one server run: a fresh script over a world that keeps its entities (as after a restart)
function server(world, source) {
  let tick
  const s = { tickCount: 0, players: world.players, runCommandSilent: c => { command(world, c) } }
  vm.runInNewContext(source, { ServerEvents: { tick: f => { tick = f } }, resultat: (_, c) => command(world, c) })
  return ticks => { for (let i = 0; i < ticks; i++) { s.tickCount++; tick({ server: s }) } }
}

const domes = () => ({
  players: [{ username: 'Ann', at: [0, 1, 0] }, { username: 'Ben', at: [2, 1, 0] }],
  // two cooks far apart (the two domes), one of each other worker, one cook out of reach
  markers: [['gdm_cook', 5, 0], ['gdm_cook', -20, 10], ['gdm_builder', 0, -8], ['gdm_smelter', 0, -30], ['gdm_concretemixer', 8, -30], ['gdm_cook', 500, 0]]
    .map(k => ({ tags: [k[0]], at: [k[1], 1, k[2]] })),
  villagers: [], refuses: false,
})

function run(source) {
  let w = domes()
  w.refuses = true
  server(w, source)(200)
  assert.strictEqual(w.markers.length, 6, 'a marker was lost although nobody came')
  w.refuses = false
  server(w, source)(400)
  assert.strictEqual(w.villagers.length, 5, 'villagers: ' + w.villagers.length)
  assert.strictEqual(w.markers.length, 1, 'markers left')
  server(w, source)(400)   // restart
  assert.strictEqual(w.villagers.length, 5, 'doubled after a restart')
  // killed between the summon and the death of the marker: the villager is there, the marker too
  w.markers.push({ tags: ['gdm_builder'], at: [0, 1, -8] })
  server(w, source)(200)
  assert.strictEqual(w.villagers.length, 5, 'doubled from a marker left over')
  assert.strictEqual(w.markers.length, 1, 'left over marker stays')
  server(w, source)(12100)
  assert(w.villagers.every(v => v.restocked), 'a stall is never refilled')
  return w.villagers
}

// the markers of the structures are the ones the script reads
const marks = fs.readFileSync(path.join(ROOT, 'tools/place_giedi_domes_inside.py'), 'utf8').match(/'gdm_\w+'/g).map(t => t.slice(1, -1))
assert.deepStrictEqual([...new Set(marks)].sort(), Object.keys(JOBS).sort())

const fisher = { 'minecraft:bread': 0.5, 'minecraft:dried_kelp': 1 / 6, 'minecraft:baked_potato': 3 / 8, 'dune:literjon': 5 }
const lang = LANGS.map(l => JSON.parse(fs.readFileSync(path.join(KUBE, 'assets/dune/lang/' + l + '.json'), 'utf8')))
run(SOURCE).forEach(v => {
  const tag = v.tags.find(t => t in JOBS), job = JOBS[tag]
  assert(v.tags.includes('harkonnen') && !v.tags.includes('dune_spawn'), 'tags ' + v.tags)
  assert(v.nbt.includes(`"insertion":"dune:harkonnen/${job}"`), 'no relief outfit: ' + job)
  assert(fs.existsSync(path.join(KUBE, `assets/minecolonies/textures/entity/citizen/harkonnen/${job}male1_a.png`)), 'no texture: ' + job)
  assert(v.nbt.includes('PersistenceRequired:1b') && v.nbt.includes('level:5'), job)
  assert(v.nbt.includes('NoAI:1b'), 'would wander off: ' + job)
  lang.forEach((t, i) => assert(t['dune.gdm.' + job], 'no name for ' + job + ' in ' + LANGS[i]))
  const offers = [...v.nbt.matchAll(/buy:\{id:"dune:solari",count:(\d+)\},sell:\{id:"([\w:]+)",count:(\d+)\},maxUses:(\d+)/g)]
  assert.strictEqual(offers.length, { cook: 3, builder: 2 }[job] || 0, 'offers of ' + job)
  offers.forEach(o => {
    assert(!o[2].startsWith('dune:wg_'), 'war goods')
    assert(o[1] / o[3] >= fisher[o[2]] - 1e-9, o[2] + ' too cheap: ' + o[1] + ' for ' + o[3])
    assert(+o[4] <= 16, 'unlimited offer')
  })
})

// each defect put back must be noticed
const DEFECTS = {
  'marker never removed, no guard': s => s.replace('unless ${here} run', 'if entity @s run'),
  'no presence check': s => s.replace('at @s unless ${here} run', 'at @s if entity @s run'),
  'marker killed without a villager': s => s.replace('at @s if ${here} run kill @s', 'at @s if entity @s run kill @s'),
  'a job forgotten': s => s.replace("  ['gdm_smelter', 'smelter', 'nitwit', []],\n", ''),
  'eaten by the camps': s => s.replace('Tags:["gdm",', 'Tags:["dune_spawn","gdm",'),
  'flat villager': s => s.replace('"insertion":"dune:harkonnen/', '"insertion":"harkonnen/'),
  'free to wander': s => s.replace('NoAI:1b,', ''),
  'stalls never refilled': s => s.replace('% 12000 == 30', '% 12000 == 31'),
  'war goods': s => s.replace('minecraft:dried_kelp', 'dune:wg_armes'),
}
Object.keys(DEFECTS).forEach(name => {
  const broken = DEFECTS[name](SOURCE)
  assert.notStrictEqual(broken, SOURCE, 'defect not applied: ' + name)
  let noticed = false
  try {
    run(broken).forEach(v => {
      assert(!v.tags.includes('dune_spawn') && v.nbt.includes('"insertion":"dune:'), name)
      assert(!v.nbt.includes('dune:wg_') && v.nbt.includes('NoAI:1b'), name)
    })
  } catch (e) { noticed = true }
  assert(noticed, 'not noticed: ' + name)
})
console.log('test_dune_domes: ok (' + Object.keys(DEFECTS).length + ' defects noticed)')
