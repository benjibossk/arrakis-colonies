// priority: 1
// The trial of Salusa Secundus (addition 9), rules alone: the roads, the laws, the legs and the three guardians.
// Nothing here touches the game: node tools/test_salusa.js finishes every draw with these functions only.
// Sources read: the wiki pages of Salusa Secundus (prison planet, only suspected of forming the Sardaukar), of the
// Sardaukar (threes, back to back) and of the Laza tiger (an implant and a distant operator). Gate, legs and pact are ours.

const SLS = {
  legs: 6,                 // legs walked in one run, then the guardian
  counted: 8,              // runs which pay; after them only the law changes
  cap: 16,                 // enemies of one run alive at once
  pay: 40, mark: 60,       // solari to each walker: a run; a guardian beaten for the first time
  reach: 2,                // blocks from a place within which one stands on it
  team: 16,                // blocks from the leader within which a friend joins at the gate
  hurt: { gust: 4, tower: 6, cold: 2, run: 4, thorn: 4, burden: 2 },
  gust: { period: 12, warn: 3 }, tower: { period: 8, warn: 2 }, watch: { period: 10, look: 6 }, cold: 4,
  baitRest: 20, baitFar: 7, cover: 3, signal: 6,
  laid: 24,                // blocks of a work noted in one leg
  formed: 0.75,            // share of a blow which gets through three in formation
  men: 4                   // soldiers of the great battle for each different mark among the fighters
}
// goal: exit (walk out), spots (places to stand on first), choice (answer first)
const SLS_LEGS = {
  ash: { goal: 'exit', hazard: 'gust', spots: ['rock1', 'rock2', 'rock3'] },
  cables: { goal: 'exit', hazard: 'run', spots: [] },
  cells: { goal: 'spots', hazard: '', spots: ['cell1', 'cell2', 'cell3', 'cell4', 'cell5', 'cell6'], need: 3 },
  vines: { goal: 'spots', hazard: 'thorn', spots: ['root1', 'root2', 'root3'], need: 3 },
  war: { goal: 'exit', hazard: 'unseen', spots: ['red', 'black'], foes: 4 },
  dark: { goal: 'spots', hazard: 'light', spots: ['cairn1', 'cairn2', 'cairn3'], need: 3 },
  cold: { goal: 'exit', hazard: 'cold', spots: ['ledge1', 'ledge2', 'ledge3'] },
  tower: { goal: 'exit', hazard: 'tower', spots: ['cover1', 'cover2', 'cover3', 'gun'] },
  rival: { goal: 'choice', hazard: '', spots: ['rival'], choices: ['pact', 'betray', 'leave'] },
  hunting: { goal: 'exit', hazard: '', spots: [], foes: 2, beast: true },
  well: { goal: 'choice', hazard: '', spots: ['well'], choices: ['drink', 'give'] },
  wall: { goal: 'spots', hazard: 'watch', spots: ['top'], need: 1 }
}
const SLS_LEG_IDS = Object.keys(SLS_LEGS)
// the two emergency works a walker may raise in a leg, with blocks of his own (they stay his)
const SLS_WORKS = { shelter: { legs: ['ash', 'cold', 'tower'], need: 3 }, footway: { legs: ['cables', 'vines'], need: 6 } }
const slsWorkOf = id => Object.keys(SLS_WORKS).find(k => SLS_WORKS[k].legs.indexOf(id) >= 0) || ''
const slsWorkDone = (id, laid) => { let k = slsWorkOf(id); return !!k && laid.length >= SLS_WORKS[k].need }
// behind a shelter: close to one of its blocks
const slsBeside = (laid, q) => laid.some(b => Math.hypot(b[0] + 0.5 - q.x, b[2] + 0.5 - q.z) <= 1.6 && Math.abs(b[1] - q.y) <= 1.5)
const SLS_LAWS = ['nofire', 'oneweapon', 'carry', 'silence', 'hunted']
const SLS_GUARDIANS = ['sardaukar', 'tigers', 'head']

// ---------- the numbers for N walkers, frozen at the start ----------
const SLS_MULT = [1, 1, 1.5, 2, 2.5, 2.75, 3, 3.25, 3.5]
const SLS_HP = [300, 300, 450, 600, 750, 787, 825, 862, 900]
const slsWalkers = n => Math.max(1, Math.min(8, Math.floor(n) || 1))
const slsCount = (base, n) => Math.min(SLS.cap, Math.round(base * SLS_MULT[slsWalkers(n)]))
const slsCaptain = n => SLS_HP[slsWalkers(n)]

// ---------- the draws ----------
// a small generator of its own, so that a seed gives the same roads in a test and in the game
function slsRand(seed) {
  let x = (Math.floor(seed) % 2147483646 + 2147483646) % 2147483646 + 1
  for (let i = 0; i < 3; i++) x = x * 16807 % 2147483647
  return () => { x = x * 16807 % 2147483647; return (x - 1) / 2147483646 }
}
function slsPick(list, rnd) { return list[Math.floor(rnd() * list.length)] }
// the two roads offered after the legs already walked
function slsRoads(seed, walked) {
  let left = SLS_LEG_IDS.filter(id => walked.indexOf(id) < 0)
  let rnd = slsRand(seed + 7919 * walked.length + walked.reduce((n, id) => n + SLS_LEG_IDS.indexOf(id), 0))
  let a = slsPick(left, rnd)
  return [a, slsPick(left.filter(id => id != a), rnd)]
}
// the law and the guardian of the next run. marks: guardians already beaten; seen: pairs "law guardian" already drawn
function slsDraw(seed, marks, seen) {
  let rnd = slsRand(seed)
  let guards = SLS_GUARDIANS.filter(g => !marks[g])
  if (!guards.length) guards = SLS_GUARDIANS
  let pairs = []
  SLS_LAWS.forEach(law => guards.forEach(g => { if (seen.indexOf(law + ' ' + g) < 0) pairs.push([law, g]) }))
  if (!pairs.length) SLS_LAWS.forEach(law => guards.forEach(g => pairs.push([law, g])))
  let pair = slsPick(pairs, rnd)
  return { law: pair[0], guardian: pair[1] }
}

// ---------- one leg ----------
// seed decides the order of the cells; pact: what the prisoners remember ('', 'kept', 'betrayed')
function slsLeg(id, seed, pact) {
  let leg = { id: id, got: [], choice: '', side: '', seen: false, quiet: false, order: [] }
  if (id == 'cells') {
    let rnd = slsRand(seed), left = [1, 2, 3, 4, 5, 6]
    for (let i = 0; i < SLS_LEGS.cells.need; i++) leg.order.push(left.splice(Math.floor(rnd() * left.length), 1)[0])
  }
  return leg
}
// a walker stands on a place. Returns what happened: '', 'got', 'wrong', 'gun', 'side'
function slsTouch(leg, spot) {
  let k = SLS_LEGS[leg.id]
  if (k.spots.indexOf(spot) < 0) return ''
  if (leg.id == 'cells') {
    let cell = Number(spot.slice(4))
    if (leg.got.length >= k.need || leg.got.indexOf(spot) >= 0) return ''
    if (cell != leg.order[leg.got.length]) { leg.got = []; return 'wrong' }
    leg.got.push(spot)
    return 'got'
  }
  if (spot == 'gun') { if (leg.quiet) return ''; leg.quiet = true; return 'gun' }
  if (leg.id == 'war') { if (leg.side) return ''; leg.side = spot; return 'side' }
  if (k.goal != 'spots' || leg.got.indexOf(spot) >= 0) return ''
  leg.got.push(spot)
  return 'got'
}
function slsChoose(leg, choice) {
  let k = SLS_LEGS[leg.id]
  if (k.goal != 'choice' || leg.choice || k.choices.indexOf(choice) < 0) return false
  leg.choice = choice
  return true
}
// foes: how many of the foes called for this leg still stand
function slsOpen(leg, foes) {
  let k = SLS_LEGS[leg.id]
  if (k.goal == 'spots') return leg.got.length >= k.need
  if (k.goal == 'choice') return !!leg.choice
  if (leg.id == 'war') return !(leg.side || leg.seen) || !foes
  return true
}

// ---------- the hazards, second by second ----------
// gust and tower: '' | 'warn' | 'strike' at second t of the leg
function slsBeat(kind, t) {
  let k = kind == 'gust' ? SLS.gust : kind == 'tower' ? SLS.tower : null
  if (!k) return ''
  let at = t % k.period
  return at == k.period - 1 ? 'strike' : at == k.period - 1 - k.warn ? 'warn' : ''
}
const slsWatched = t => t % SLS.watch.period < SLS.watch.look
// is this walker hit by a gust or a shot? near: stands by a shelter; low: crouches
const slsStruck = (leg, near, low) => leg.id == 'ash' ? !near && !low : leg.id == 'tower' ? !leg.quiet && !near : false

// ---------- the guardians ----------
// threes, back to back: a blow lands only on one who has no living comrade within SLS.cover blocks
function slsCovered(me, others) {
  return others.some(o => Math.hypot(o.x - me.x, o.z - me.z) <= SLS.cover)
}
// the tigers obey while the operator holds the signal: cut when he dies, or when every tiger is by his guards' post
function slsSignal(tigers, post, operatorDead) {
  if (operatorDead) return false
  return !(tigers.length && tigers.every(t => Math.hypot(t.x - post.x, t.z - post.z) <= SLS.signal))
}
const slsFollowers = (n, shared) => { let all = slsCount(4, n); return shared ? all - Math.floor(all / 2) : all }

// ---------- the marks ----------
// formation of three: two comrades of the squad close by
const slsFormed = (me, others) => others.filter(o => Math.hypot(o.x - me.x, o.z - me.z) <= SLS.cover).length >= 2
// the collar of the tigers: one of the six of a case who takes no orders
function slsCleared(culprit, seed) { return slsPick([0, 1, 2, 3, 4, 5].filter(i => i != culprit), slsRand(seed)) }

// ---------- the bag at the gate ----------
// items: [{ id, food }]; law: of the run. Returns the reason the gate stays shut, or ''
const SLS_SHIELDS = /shield/
const SLS_GUNS = /(^|[:_])(bow|crossbow|pistol|fusil|rifle|lasgun|gun|musket|launcher)($|_)|maula|_pistol|lasgun|stone_burner|hunter_seeker/
const SLS_WEAPON = /(^|:)lame_|sword|blade|knife|kindjal|crysknife|dagger|rapier|_axe$|trident|mace/
const SLS_LIGHT = /torch|lantern|flint_and_steel|campfire|fire_charge|glowglobe|glowstone/
function slsBag(items, law) {
  if (items.some(i => SLS_SHIELDS.test(i.id))) return 'shield'
  if (items.some(i => SLS_GUNS.test(i.id))) return 'gun'
  if (items.some(i => i.food)) return 'food'
  if (law == 'nofire' && items.some(i => SLS_LIGHT.test(i.id))) return 'fire'
  return ''
}
const slsWeapons = items => items.filter(i => SLS_WEAPON.test(i.id)).reduce((n, i) => n + (i.count || 1), 0)
