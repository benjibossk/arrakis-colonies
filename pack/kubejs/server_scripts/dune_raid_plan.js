// The quiet raids, second half (docs/MORE_CONTENT.md, addition 8): the plan drawn before the raid, the one tool carried
// into it, the word of the day, the false prisoner and the sixth aim, the gun. Rules and data only, like
// dune_raid_engine.js; the game is in dune_raid_six.js. Loaded after dune_raid_more.js, which it completes.

// ---------- the sixth aim: the gun ----------
// Two charges, on the two breech blocks, then out. Nothing is carried: the blast itself raises the alarm.
DRD_RAIDS.gun = { back: 'charge', lost: 'spiked', load: false, prize: 'nogun',
  steps: [{ id: 'approach', min: 2 }, { id: 'scout', min: 4 }, { id: 'charge', min: 5 }, { id: 'exit', min: 4 }] }
DRD_PLACES.fort.aims.push('gun')
// parts: where a charge goes (the court guard walks past both); body: the barrel between them
DRD_PLACES.fort.gun = { parts: [[23, 1, 28], [27, 1, 33]], body: [[24, 1, 29], [25, 1, 30], [25, 1, 31], [26, 1, 32]] }
DRD_PLACES.fort.talk = ['gate_w', 'court', 'officer']
const DRD_FUSE = 40    // seconds the first charge waits for the second
const DRD_BOOM = 8     // seconds from the second charge to the blast
const DRD_FOUND = 2.5  // a guard this near a lone charge finds it
// A charge set on part i: '' not the gun, 'done', 'set' (there already), 'first', 'armed'
function drdPlant(run, i) {
  if (run.id != 'gun' || !(i == 0 || i == 1)) return ''
  if (run.copied) return 'done'
  const set = run.charges || (run.charges = {})
  if (set[i] != null) return 'set'
  set[i] = DRD_FUSE
  if (set[1 - i] == null) return 'first'
  run.blast = DRD_BOOM
  return 'armed'
}
// One second: 'boom', 'fizzle' (a lone charge burnt out) or ''
function drdFuse(run) {
  if (run.id != 'gun' || run.copied || !run.charges) return ''
  if (run.blast) {
    if (--run.blast > 0) return ''
    run.charges = {}
    run.copied = true
    return 'boom'
  }
  let out = ''
  Object.keys(run.charges).forEach(i => { if (--run.charges[i] <= 0) { delete run.charges[i]; out = 'fizzle' } })
  return out
}

// ---------- the plan drawn at the table ----------
// One card for the next raid; each gives and takes. A way named in advance empties a post on that way.
const DRD_CARDS = ['rounds', 'exit', 'gate', 'roof', 'drain', 'breach']
const DRD_WAYS = ['gate', 'roof', 'drain', 'breach']
const DRD_DROP = { gate: 'gate_e', roof: 'roof', drain: 'outer', breach: 'gate_e' }
// ---------- the tools: one a raid, one use; what the builder spends ----------
const DRD_TOOLS = {
  line: { cost: [['minecraft:string', 4], ['minecraft:iron_ingot', 1]] },
  charge: { cost: [['minecraft:gunpowder', 3], ['minecraft:string', 1]] },
  seal: { cost: [['minecraft:gold_ingot', 2], ['minecraft:paper', 1]] },
  mask: { cost: [['minecraft:leather', 2], ['minecraft:string', 2]] },
  lure: { cost: [['minecraft:iron_ingot', 2], ['minecraft:redstone', 2]] }
}
const DRD_MASK = { sec: 20, sight: 0.3 }
const DRD_LURE = { sec: 30, men: 2 }
const DRD_CLIMB = 10   // blocks the line goes up
// May the tool be used now?
const drdHasTool = (run, id) => !!run.tool && run.tool.id == id && !run.tool.used

// What the plan and the false prisoner do to the garrison
function drdPlanGuards(run, list) {
  const place = drdPlaceOf(run)
  if (run.decoy != null) {
    list = list.filter(g => g.id != 'gate_e')
    // the food goes to both hatches, so it tells nothing
    list = list.map(g => g.id != 'feeder' ? g : Object.assign({}, g,
      { posts: [place.feeder, place.cells[drdCell(run)].front, place.feeder, place.cells[run.decoy].front] }))
  }
  if (DRD_WAYS.indexOf(run.card) >= 0) list = list.filter(g => g.id != DRD_DROP[run.card])
  if (run.card == 'rounds') {
    let l = place.listener, posts = l.posts.map(c => [c[0], c[1], c[2] + 3])
    list = list.concat([{ id: 'sentry', troop: 'harkonnen_trooper', posts: posts, face: l.face, out: l.out, n: 1 }])
  }
  return list
}

// ---------- the false prisoner ----------
// A second hatch holds a man of the commander's. Waiting, he watches the guards; the true one watches you.
const DRD_DECOY = { walk: 8, wait: 40 }
const drdDecoyCell = run => (drdCell(run) + 1 + Math.floor(run.seed / 11) % 2) % drdPlaceOf(run).cells.length
// One second of the false man out of his hatch: true when he gives the alarm
function drdDecoySecond(fake) {
  if (!fake || fake.state != 'up') return false
  if (fake.follow) fake.walked = (fake.walked || 0) + 1
  else fake.waited = (fake.waited || 0) + 1
  return (fake.walked || 0) >= DRD_DECOY.walk || (fake.waited || 0) >= DRD_DECOY.wait
}

// ---------- the false seal and the word of the day ----------
const DRD_ASK = 10   // seconds to give the word
const DRD_LIVERY = ['dune:harkonnen_helmet', 'dune:harkonnen_chestplate']
// A commander asks for a word once somebody came by his gate, or fooled him with a seal
const drdAsksWord = com => !!com.last && (com.last.way == 'gate' || !!com.last.seal)
const drdWordOfDay = (run, day) => (Math.floor(run.seed / 13) + day) % DRD_WORDS.length
// Passing for one of theirs: in their helmet and coat, walking upright. The officer knows his men by their faces.
// who: { name, head, chest, crouch, sprint, dist, guard }
function drdCovered(run, who) {
  if (run.ask && run.ask.name == who.name) return true
  if (!run.cover || !run.cover[who.name] || run.alert == 'alarm') return false
  if (who.head != DRD_LIVERY[0] || who.chest != DRD_LIVERY[1] || who.crouch || who.sprint) return false
  return !(who.guard == 'officer' && who.dist <= 6)
}
// How well this raider is made out, the wind mask on
const drdShade = (run, name) => run.mask && run.mask.name == name ? DRD_MASK.sight : 1
