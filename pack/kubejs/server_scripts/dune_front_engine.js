// The front: the rules of an operation, without a single game call (tested by tools/test_front.js).
// docs/LIVING_STORY.md, section 9. The game side is in dune_front.js; the state lives in the war state.

const FRONT_DAYS = 4                 // war days an operation stays open
const FRONT_SQUAD = 3                // soldiers of a squad
const FRONT_ARMY = 12                // our soldiers at most
const FRONT_GROUPS = 3               // groups one player commands
const FRONT_FOES_ALIVE = 24
const FRONT_REP = 10                 // reputation that calls the levy of a House
const FRONT_LEVY_POOL = 3            // House troops the levy takes
const FRONT_HIRE = 24                // solari of a mercenary squad
const FRONT_CHARGE = 12              // solari of a charge bought at the depot
const FRONT_HELD = 30, FRONT_SEEN = 60, FRONT_LONGEST = 900 // seconds before a battle is lost
// value: how much one piece counts when the solari for goods are shared
const FRONT_NEEDS = {
  bread: { item: 'minecraft:bread', base: 32, value: 1, wave: 2 },
  water: { item: 'legendarysurvivaloverhaul:purified_water_bottle', base: 8, value: 2, wave: 1 },
  powder: { item: 'minecraft:gunpowder', base: 8, value: 2, wave: 1 },
  sheet: { item: 'create:iron_sheet', base: 48, value: 2, wave: 0 }
}
const FRONT_DIFFICULTY = { story: 0.75, standard: 1, harsh: 1.25 }
// players, wave multiplier, captain health, posts, solari (docs/LIVING_STORY.md, 4.2)
const FRONT_TABLE = [[1, 1, 300, 2, 100], [2, 1.5, 450, 2, 160], [4, 2.5, 750, 3, 280], [8, 3.5, 900, 4, 520]]
const FRONT_SQUADS = {
  atreides: ['atreides_trooper', 'atreides_trooper', 'atreides_trooper'],
  harkonnen: ['harkonnen_trooper', 'harkonnen_trooper', 'harkonnen_rifleman'],
  corrino: ['corrino_trooper', 'corrino_trooper', 'corrino_trooper'],
  fremen: ['fremen_warrior', 'fremen_warrior', 'fremen_rifleman'],
  smugglers: ['smuggler_trooper', 'smuggler_trooper', 'smuggler_trooper'],
  mercenary: ['brigand', 'brigand', 'brigand_rifleman']
}
// the enemy of each House; the Emperor sends the Sardaukar
const FRONT_FOES = {
  atreides: ['atreides_trooper'],
  harkonnen: ['harkonnen_trooper', 'harkonnen_trooper', 'harkonnen_rifleman'],
  corrino: ['sardaukar'],
  fremen: ['fremen_warrior', 'fremen_warrior', 'fremen_rifleman'],
  smugglers: ['smuggler_trooper']
}
const FRONT_CHIEFS = { atreides: 'atreides_trooper', harkonnen: 'harkonnen_overseer', corrino: 'sardaukar',
  fremen: 'fremen_warrior', smugglers: 'smuggler_trooper' }

// ---------- numbers ----------
function frontScale(n) {
  n = Math.max(1, Math.min(8, n))
  let i = 0
  while (i < FRONT_TABLE.length - 2 && n > FRONT_TABLE[i + 1][0]) i++
  let a = FRONT_TABLE[i], b = FRONT_TABLE[i + 1], t = (n - a[0]) / (b[0] - a[0])
  let at = k => a[k] + (b[k] - a[k]) * t
  let posts = Math.round(at(3))
  return { waves: at(1), captain: Math.round(at(2)), posts: posts, soldiers: posts * FRONT_SQUAD,
    solari: Math.round(at(4)), stock: 0.4 + 0.6 * n }
}
function frontNeed(n, diff) {
  let out = {}, f = frontScale(n).stock * FRONT_DIFFICULTY[diff]
  Object.keys(FRONT_NEEDS).filter(k => FRONT_NEEDS[k].base).forEach(k => { out[k] = Math.round(FRONT_NEEDS[k].base * f) })
  return out
}
// b: the players who fight; the three waves of the battle
const frontWaves = (b, diff) => [3, 3, 4].map(base => Math.max(1, Math.round(base * frontScale(b).waves * FRONT_DIFFICULTY[diff])))
const frontMenOfFoe = (b, diff) => frontWaves(b, diff).reduce((s, v) => s + v, 0) + 1

// samples: [{ day, sum, n }], one per war day, the last three kept
function frontSample(samples, day, online) {
  let out = samples.filter(x => x.day > day - 3 && x.day <= day)
  let last = out.filter(x => x.day == day)[0]
  if (!last) { last = { day: day, sum: 0, n: 0 }; out.push(last) }
  last.sum += online
  last.n++
  return out
}
function frontPlayers(samples) {
  let sum = 0, n = 0
  samples.forEach(x => { sum += x.sum; n += x.n })
  return n == 0 ? 1 : Math.max(1, Math.min(8, Math.round(sum / n)))
}
// The same samples also keep who came: { uuid: real time last seen }, for seven real days.
// The council of the ages counts its active players there.
const FRONT_RECENT_MS = 7 * 24 * 3600 * 1000
function frontRecent(seen, now, online) {
  const out = {}
  Object.keys(seen).forEach(id => { if (now - seen[id] < FRONT_RECENT_MS) out[id] = seen[id] })
  online.forEach(id => { out[id] = now })
  return out
}

// ---------- the operation ----------
const frontLive = st => !!st.front && (st.front.state == 'open' || st.front.state == 'battle')

// The Houses with a sworn player lately, in turn. The Sisterhood has no troops: alone, it helps a foe of the leader.
function frontHouse(st) {
  let list = st.frontHouses || []
  let armed = WAR_KEYS.filter(h => h != 'bene_gesserit' && list.indexOf(h) >= 0)
  if (armed.length) return armed[(st.frontTurn || 0) % armed.length]
  if (list.indexOf('bene_gesserit') < 0) return ''
  let leader = WAR_KEYS.filter(h => h != 'bene_gesserit').sort((a, b) => warLandsOf(st, b).length - warLandsOf(st, a).length)[0]
  return warFoes(st, leader).filter(h => h != 'bene_gesserit')[0] || ''
}
// A land House may attack: held by a foe, never its last one, nor the land of the previous operation, nor the land of
// a House that a teammate of the attackers serves (st.leadFriends, set by dune_leaders.js)
function frontFair(st, house, l) {
  let owner = st.own[l], friends = (st.leadFriends || {})[house] || []
  return warFoes(st, house).indexOf(owner) >= 0 && owner != 'bene_gesserit' && owner != house && l != st.frontLast && !warFresh(st, l) &&
    warLandsOf(st, owner).length >= 2 && friends.indexOf(owner) < 0
}
// The richest of them, a little by chance
function frontLand(st, house, rnd) {
  let best = '', score = 0
  Object.keys(WAR_LANDS).forEach(l => {
    if (!frontFair(st, house, l)) return
    let owner = st.own[l]
    let s = (WAR_LANDS[l].spice + st.aim[owner] / 20) * (0.7 + 0.6 * rnd())
    if (s > score) { score = s; best = l }
  })
  return best
}
// aimed: sixApply still has to give the aim, and draws the war goods after it
function frontStart(st, house, land, n, diff, aimed) {
  let need = frontNeed(n, diff), have = {}, kept = st.frontStock || {}
  Object.keys(need).forEach(k => { have[k] = Math.min(kept[k] || 0, Math.floor(need[k] / 2)) })
  st.frontStock = {}
  st.frontCount = (st.frontCount || 0) + 1
  st.frontTurn = (st.frontTurn || 0) + 1
  st.front = { id: st.frontCount, day: st.day, until: st.day + FRONT_DAYS, house: house, foe: st.own[land], land: land, n: n, diff: diff,
    need: need, have: have, posts: frontScale(n).posts, squads: [], seq: 0, levy: false, scouted: false, state: 'open' }
  if (!aimed && typeof wgDraw == 'function') wgDraw(st) // dune_wargoods_engine.js
  return st.front
}
// Called at the end of every war day (dune_war_engine.js). st.frontN, frontD, frontHouses are set by the game before.
function frontOpen(st, rnd) {
  if (st.front && st.front.state == 'open' && st.day >= st.front.until) frontClose(st, 'late')
  if (frontLive(st) || st.frontOff || st.day < (st.frontNext || 0)) return
  // with leaders, an operation is the offensive announced the day before (dune_leaders_engine.js)
  let led = typeof leadOn == 'function' && leadOn(st), go = led ? st.lead.go : null
  if (led && !go) return
  let house = go ? go.h : frontHouse(st)
  if (!house) return
  // a campaign has taken this House's war days over (dune_campaign.js): the turn passes to the next House
  if (st.cmpHouse && st.cmpHouse == house) { st.frontTurn = (st.frontTurn || 0) + 1; return }
  let land = go && frontFair(st, house, go.land) ? go.land : frontLand(st, house, rnd)
  // the aim comes from the state of the war (dune_sixfronts_engine.js)
  if (typeof sixStart == 'function') sixStart(st, house, land, st.frontN || 1, st.frontD || 'standard')
  else if (land) frontStart(st, house, land, st.frontN || 1, st.frontD || 'standard')
}
// result: won, lost, late, off. The war changes here; the solari are frontPay.
function frontClose(st, result) {
  let f = st.front
  f.state = result
  st.frontLast = f.land
  st.frontNext = st.day + (result == 'won' ? 1 : 2)
  st.frontStock = {}
  Object.keys(f.need).forEach(k => { st.frontStock[k] = Math.min(f.have[k], Math.floor(f.need[k] / 2)) })
  if (typeof sixClose == 'function' && sixClose(st, f, result)) return
  if (result == 'won') {
    warTake(st, f.land, f.house)
    st.men[f.land] = 12
    warAim(st, f.house, 3)
    warAim(st, f.foe, -2)
  } else if (result == 'lost') st.pool[f.house] = Math.max(0, st.pool[f.house] - 4)
}

// Back to the moment before the attack
function frontRewind(f) {
  if (f.snap) {
    f.have = f.snap.have
    f.squads = f.snap.squads
    delete f.snap
  }
  f.state = 'open'
}

// ---------- the depot ----------
function frontTake(f, item, count) {
  let key = Object.keys(FRONT_NEEDS).filter(k => FRONT_NEEDS[k].item == item)[0]
  if (!key) return { key: '', take: 0 }
  let take = Math.max(0, Math.min(count, (f.need[key] || 0) - (f.have[key] || 0)))
  if (!take) return { key: '', take: 0 }
  f.have[key] += take
  return { key: key, take: take }
}
const frontValue = (key, n) => FRONT_NEEDS[key].value * n
const frontMissing = f => Object.keys(f.need).filter(k => FRONT_NEEDS[k].base && f.have[k] < f.need[k])

// ---------- squads ----------
const frontMen = f => f.squads.reduce((s, q) => s + q.men.length, 0)
const frontEmptyPosts = f => Math.max(0, f.posts - f.squads.filter(q => q.men.length > 0).length)
const frontOwned = (f, owner) => f.squads.filter(q => q.owner == owner && q.men.length > 0).length
// The post with the fewest squads
function frontPostFor(f) {
  let best = 0, least = 99
  for (let i = 0; i < f.posts; i++) {
    let c = f.squads.filter(q => q.post == i && q.men.length > 0).length
    if (c < least) { least = c; best = i }
  }
  return best
}
// Why a squad cannot come: 'full', 'groups', or ''
function frontCanAdd(f, owner) {
  if (frontMen(f) + FRONT_SQUAD > FRONT_ARMY) return 'full'
  return frontOwned(f, owner) >= FRONT_GROUPS ? 'groups' : ''
}
function frontAddSquad(f, owner, kind) {
  f.squads = f.squads.filter(q => q.men.length > 0)
  let q = { id: ++f.seq, owner: owner, kind: kind, men: FRONT_SQUADS[kind].slice(), post: -1 }
  q.post = frontPostFor(f)
  f.squads.push(q)
  return q
}
function frontFall(f, squad, troop) {
  f.squads.filter(q => q.id == squad).forEach(q => {
    let i = q.men.indexOf(troop)
    if (i >= 0) q.men.splice(i, 1)
  })
}

// ---------- the battle ----------
// Each wave uses water, bread and gunpowder for every squad; what is missing is told
function frontSpend(f) {
  let squads = f.squads.filter(q => q.men.length > 0).length, short = {}
  Object.keys(FRONT_NEEDS).filter(k => FRONT_NEEDS[k].base).forEach(k => {
    let want = FRONT_NEEDS[k].wave * squads
    short[k] = f.have[k] < want
    f.have[k] = Math.max(0, f.have[k] - want)
  })
  return short
}
const frontBattle = (b, now) => ({ b: b, start: now, held: now, seen: now, wave: 0, rest: 10, captain: false, gun: true })
// held: posts held; fighters: players near; clear: every wave and the captain are dead. now in seconds.
function frontVerdict(bat, held, posts, fighters, clear, now) {
  if (held > 0) bat.held = now
  if (fighters > 0) bat.seen = now
  if (clear && held >= posts) return 'won'
  return now - bat.held >= FRONT_HELD || now - bat.seen >= FRONT_SEEN || now - bat.start >= FRONT_LONGEST ? 'lost' : ''
}

// ---------- solari ----------
// gave: { player: value of the goods given }; fighters: [player]. 80 % for goods, 20 % for the fight.
function frontPay(f, gave, fighters, result) {
  let pool = frontScale(f.n).solari * Math.min(1, FRONT_DIFFICULTY[f.diff]) * (f.worth || 1), out = {}
  let full = Object.keys(f.need).filter(k => FRONT_NEEDS[k].base).reduce((s, k) => s + frontValue(k, f.need[k]), 0)
  let extra = typeof wgWorth == 'function' ? wgWorth(f) : 0 // war goods are paid on top: dune_wargoods_engine.js
  let total = Object.keys(gave).reduce((s, id) => s + gave[id], 0)
  let rate = result == 'lost' || result == 'late' ? 0.5 : 1
  Object.keys(gave).forEach(id => { out[id] = 0.8 * pool * (1 + extra / full) * rate * gave[id] / Math.max(total, full + extra) })
  if (result == 'won') fighters.forEach(id => { out[id] = (out[id] || 0) + 0.2 * pool / fighters.length })
  Object.keys(out).forEach(id => { out[id] = Math.floor(out[id] + 1e-9) })
  return out
}
