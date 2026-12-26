// The war of the Houses, rules only: no game call here, so tools/test_war.js can play hundreds of days without Minecraft.
// One turn per game day. Each House holds fields of Arrakis, raises troops, chooses its move and walks towards its own
// supreme aim, a gauge from 0 to 100. Rules explained in docs/HOUSE_WAR_DESIGN.md. In game: dune_war.js.

// spice: yield of a day; wall: how well the place defends itself
const WAR_LANDS = {
  arrakeen:        { spice: 2, wall: 1.6, start: 'atreides' },
  carthag:         { spice: 2, wall: 1.6, start: 'harkonnen' },
  imperial_basin:  { spice: 4, wall: 1.0, start: 'harkonnen' },
  funeral_plain:   { spice: 5, wall: 0.9, start: 'harkonnen' },
  habbanya:        { spice: 5, wall: 1.0, start: 'smugglers' },
  southern_ergs:   { spice: 6, wall: 1.2, start: 'fremen' },
  sietch_tabr:     { spice: 1, wall: 1.8, start: 'fremen' },
  polar_cap:       { spice: 1, wall: 1.2, start: 'corrino' }
}
// levy: troops sent each day by the home world, never cut off, so no House is ever wiped out
// pace: speed of its gauge, set by tools/test_war.js --tune so that no House is favoured
// nerve: how readily it attacks; foes: Houses it attacks; the Sisterhood never fights
const WAR_HOUSES = {
  atreides:      { pace: 1.07, levy: 3.2, nerve: 0.4, foes: ['harkonnen', 'corrino'] },
  harkonnen:     { pace: 1.74, levy: 4.2, nerve: 0.55, foes: ['atreides', 'fremen', 'smugglers'] },
  corrino:       { pace: 1.17, levy: 4.4, nerve: 0.45, foes: ['atreides', 'fremen', 'smugglers'] },
  fremen:        { pace: 1.74, levy: 3.0, nerve: 0.4, foes: ['harkonnen', 'corrino'] },
  smugglers:     { pace: 1.34, levy: 2.6, nerve: 0.25, foes: ['harkonnen', 'corrino'] },
  bene_gesserit: { pace: 0.76, levy: 0, nerve: 0, foes: [] }
}
const WAR_KEYS = Object.keys(WAR_HOUSES)
const WAR_CAP = 40            // troops kept in reserve at most
const WAR_AFTER = 40          // gauge of a House the day after its triumph
const WAR_SHAKEN = 15         // what the other Houses lose that day
const WAR_KEEP = 2            // days during which a land just taken is left alone, the day of the conquest included
const WAR_ANGER = 10          // days during which everybody turns against the winner
const WAR_SISTERS = 3         // sisters that hold a House: its victory is the Sisterhood's, and no more can be sent
const WAR_SISTERS_WARN = 2    // from this many on, the players of the House are warned and ordered to send one away
const WAR_SISTER_ODDS = 0.2   // chance a day that the Sisterhood places a sister
const WAR_SISTER_CAUGHT = 0.1 // added to the chance of unmasking when a House has three of them

function warNew() {
  const st = { day: 0, own: {}, men: {}, pool: {}, aim: {}, agents: {}, ruler: '', anger: 0, news: [] }
  Object.keys(WAR_LANDS).forEach(l => { st.own[l] = WAR_LANDS[l].start; st.men[l] = 12 })
  WAR_KEYS.forEach(h => { st.pool[h] = 10; st.aim[h] = 0; st.agents[h] = 0 })
  return st
}
const warLandsOf = (st, h) => Object.keys(WAR_LANDS).filter(l => st.own[l] == h)
const warClamp = (v, a, b) => Math.max(a, Math.min(b, v))
const warPick = (list, rnd) => list[Math.floor(rnd() * list.length)]

// n points towards the supreme aim of House h (negative = set back)
function warAim(st, h, n) { st.aim[h] = warClamp(Math.round((st.aim[h] + n) * 100) / 100, 0, typeof battleCeiling == 'function' ? battleCeiling(st, h) : 100) } // 95 before its great battle

// Lands of the biggest House besides h
const warBiggest = (st, h) => Math.max.apply(null, WAR_KEYS.filter(k => k != h).map(k => warLandsOf(st, k).length))

// What each House gains in a day, by its own rule
const warDaily = (st, h) => WAR_HOUSES[h].pace * warStride(st, h)
function warStride(st, h) {
  const n = warLandsOf(st, h).length
  if (h == 'atreides') return 0.10 * (n + warLandsOf(st, 'fremen').length) + (st.own.arrakeen == h ? 0.10 : 0)   // friends, and the capital
  if (h == 'harkonnen') return 0.035 * warLandsOf(st, h).reduce((s, l) => s + WAR_LANDS[l].spice, 0)            // spice buys the throne
  if (h == 'corrino') return warBiggest(st, h) <= 3 ? 0.60 : 0.22                                                // nobody may outgrow the throne
  if (h == 'fremen') return 0.13 * n                                                                             // water in the ground they hold
  if (h == 'smugglers') return 0.18 + 0.12 * n + (st.fought ? 0.18 : 0)                                         // war is good for business
  return 0.05 * WAR_KEYS.reduce((s, k) => s + st.agents[k], 0)                                                   // sisters in every House
}

// ---------- the spice market ----------
// Solari for 4 spice at a caravan: what it pays (sell) and what it asks (buy), seen from the player.
// Buying is never cheaper than the best selling price, so no round trip ever brings solari.
const WAR_PRICES = { cheap: { sell: 9, buy: 11 }, normal: { sell: 10, buy: 12 }, dear: { sell: 11, buy: 14 } }
const WAR_GLUT = 10           // nobody draws more than this from Arrakis: the lands are split, spice is cheap
// One House with half the spice measures of Arrakis sets its price: spice is dear
function warMarket(st) {
  const total = Object.keys(WAR_LANDS).reduce((s, l) => s + WAR_LANDS[l].spice, 0)
  const best = { house: WAR_KEYS[0], share: 0 }
  WAR_KEYS.forEach(h => {
    const n = warLandsOf(st, h).reduce((s, l) => s + WAR_LANDS[l].spice, 0)
    if (n > best.share) { best.share = n; best.house = h }
  })
  const state = best.share * 2 >= total ? 'dear' : best.share <= WAR_GLUT ? 'cheap' : 'normal'
  return { state: state, house: best.house, share: best.share, total: total }
}

// The more the Fremen turn green, the less spice for everybody
const warYield = (st, l) => WAR_LANDS[l].spice * (1 - st.aim.fremen / 250)

const warFoes = (st, h) => {
  const foes = WAR_HOUSES[h].foes.slice()
  if (st.anger > 0 && st.ruler != h && st.ruler != 'bene_gesserit' && foes.indexOf(st.ruler) < 0) foes.push(st.ruler)
  // a truce between two leaders (dune_leaders_engine.js)
  return typeof leadTruce == 'function' ? foes.filter(k => !leadTruce(st, h, k)) : foes
}

// A land just conquered: its new master digs in, nobody attacks it yet. Saves without st.taken have none.
const warFresh = (st, l) => !!st.taken && st.taken[l] !== undefined && st.day - st.taken[l] < WAR_KEEP
function warTake(st, l, h) {
  st.own[l] = h
  if (!st.taken) st.taken = {}
  st.taken[l] = st.day
}

// Best land to take: rich, badly kept, held by a House close to its aim. null = stay home
function warTarget(st, h, rnd) {
  const foes = warFoes(st, h), led = typeof leadOdds == 'function'
  const need = led ? leadOdds(st, h) : 1.05
  const best = { land: null, score: 0 }
  Object.keys(WAR_LANDS).forEach(l => {
    if (foes.indexOf(st.own[l]) < 0 || warFresh(st, l)) return
    // the land of an open operation waits for the players (dune_front_engine.js)
    if (st.front && (st.front.state == 'open' || st.front.state == 'battle') && st.front.land == l) return
    let odds = st.pool[h] / (st.men[l] * WAR_LANDS[l].wall + 1)
    if (odds < need) return
    let score = Math.min(odds, 2) * (2 + warYield(st, l) + st.aim[st.own[l]] / 20) * (0.7 + 0.6 * rnd())
    if (led) score *= leadTaste(st, h, l)
    if (score > best.score) { best.score = score; best.land = l }
  })
  return best.land
}

function warBattle(st, h, l, rnd) {
  const from = st.own[l], sent = st.pool[h] * 0.8
  const edge = typeof leadEdge == 'function' ? leadEdge(st, h, l) : 1
  const a = sent * edge * (0.75 + 0.5 * rnd()), d = st.men[l] * WAR_LANDS[l].wall * (0.75 + 0.5 * rnd())
  st.pool[h] -= sent
  st.fought = true
  if (a > d) {
    warTake(st, l, h)
    st.men[l] = Math.max(5, sent * 0.6)
    warAim(st, from, -2); warAim(st, h, 1)
    st.news.push(['taken', h, l, from])
  } else {
    st.men[l] = Math.max(4, st.men[l] * 0.7)
    st.pool[h] += sent * 0.25
    st.news.push(['held', h, l, from])
  }
}

// The Sisterhood: place a sister, or whisper against the House that leads
function warSisters(st, rnd) {
  const others = WAR_KEYS.filter(h => h != 'bene_gesserit')
  const host = rnd() < WAR_SISTER_ODDS ? warPick(others.filter(k => st.agents[k] < WAR_SISTERS), rnd) : ''
  if (host) { st.agents[host]++; if (rnd() < 0.5) st.news.push(['rumour', host]) }
  // three sisters at one court do not stay hidden as easily
  others.forEach(h => { if (st.agents[h] > 0 && rnd() < 0.03 + (st.agents[h] >= WAR_SISTERS ? WAR_SISTER_CAUGHT : 0)) { st.agents[h]--; st.news.push(['unmasked', h]) } })
  const lead = others.slice().sort((a, b) => st.aim[b] - st.aim[a])[0]
  if (st.aim[lead] > 55 && st.agents[lead] > 0 && rnd() < 0.12) { warAim(st, lead, -5); st.news.push(['ruse', lead]) }
}

// One day of war. Returns the House that reaches its supreme aim today, or ''
function warTurn(st, rnd) {
  st.day++
  st.news = []
  st.fought = false
  if (st.anger > 0) st.anger--
  if (typeof leadBegin == 'function') leadBegin(st, rnd) // the plans announced the day before
  WAR_KEYS.forEach(h => {
    let spice = warLandsOf(st, h).reduce((s, l) => s + warYield(st, l), 0)
    st.pool[h] = Math.min(WAR_CAP, st.pool[h] + WAR_HOUSES[h].levy + spice * 0.15)
  })
  Object.keys(WAR_LANDS).forEach(l => { st.men[l] = Math.min(24, st.men[l] + 0.6) })
  const order = WAR_KEYS.filter(h => h != 'bene_gesserit').sort(() => rnd() - 0.5)
  const done = { moves: 0 }
  order.forEach(h => {
    if (done.moves >= 2 || rnd() > WAR_HOUSES[h].nerve * (typeof leadNerve == 'function' ? leadNerve(st, h) : 1)) return
    let l = warTarget(st, h, rnd)
    if (l) { warBattle(st, h, l, rnd); done.moves++; return }
    // nothing to win: strengthen the weakest land
    let mine = warLandsOf(st, h).sort((a, b) => st.men[a] - st.men[b])
    if (mine.length > 0 && st.pool[h] > 12) { st.men[mine[0]] = Math.min(30, st.men[mine[0]] + 6); st.pool[h] -= 6 }
  })
  const courts = WAR_KEYS.filter(h => warHeld(st, h)) // held this morning
  warSisters(st, rnd)
  WAR_KEYS.forEach(h => warAim(st, h, warDaily(st, h)))
  if (typeof frontOpen == 'function') frontOpen(st, rnd)
  if (typeof leadEnd == 'function') leadEnd(st, rnd)
  const winner = warWinner(st)
  // a House held this morning that reaches its aim today: the sisters were found out too late
  if (courts.indexOf(winner) >= 0 && st.agents[winner] < WAR_SISTERS) {
    st.agents[winner] = WAR_SISTERS
    st.news = st.news.filter(n => n[0] != 'unmasked' || n[1] != winner)
  }
  return winner
}

// Dice that can be thrown again: the day is drawn from st.seed, so the Mentat can play it in advance
function warSeeded(seed) {
  let x = seed % 2147483647 || 1
  return () => { x = (x * 48271) % 2147483647; return x / 2147483647 }
}
const warNewSeed = () => 1 + Math.floor(Math.random() * 2147483646)

// The battles of tomorrow, computed from the figures of today: [what, attacker, land, defender]
function warForecast(st) {
  const copy = JSON.parse(JSON.stringify(st))
  warTurn(copy, warSeeded(st.seed))
  return copy.news.filter(n => n[0] == 'taken' || n[0] == 'held')
}

const warWinner = st => WAR_KEYS.find(h => st.aim[h] >= 100) || ''

// Three sisters hold the court of House h
const warHeld = (st, h) => h != 'bene_gesserit' && st.agents[h] >= WAR_SISTERS
// The courts that can still receive a sister
const warCourts = st => WAR_KEYS.filter(k => k != 'bene_gesserit' && st.agents[k] < WAR_SISTERS)

// A House reaches its aim: it rules for a time, everybody turns against it, and the war goes on.
// A House held by the sisters wins for the Sisterhood. Returns the House that rules
function warTriumph(st, h) {
  const held = warHeld(st, h) ? h : ''
  if (held) { st.agents[held] = 1; h = 'bene_gesserit' } // the sisters show themselves, one stays
  st.ruler = h
  st.anger = WAR_ANGER
  WAR_KEYS.forEach(k => { if (k == h || k == held) st.aim[k] = WAR_AFTER; else warAim(st, k, -WAR_SHAKEN) })
  if (typeof leadTriumph == 'function') leadTriumph(st, h)
  return h
}

// Which House raids a colony of House m tonight: its foes, the strongest more often
function warRaider(st, m, rnd) {
  let bag = []
  WAR_KEYS.forEach(h => {
    if (h == m || warFoes(st, h).indexOf(m) < 0) return
    let n = 1 + warLandsOf(st, h).length
    while (n-- > 0) bag.push(h)
  })
  if (bag.length == 0) bag = ['harkonnen', 'corrino']   // the Sisterhood and the Houseless have no sworn foe
  return warPick(bag, rnd)
}

// ---------- the order of the day: one for each House, its players obey it or sell it ----------
const WAR_KILLS = 6, WAR_SPICE = 8, WAR_BRIBE = 16
const WAR_PAY = 24            // solari for an order obeyed or sold; must cover what the order costs, see docs/BALANCE.md
const WAR_BURN_PAY = 72      // the Guild there and back: 40 + 30 solari
const WAR_ORDER_AIM = 2       // points for the House, shared out when several of its players are online
const WAR_LEAK_RISK = 0.35    // chance that a traitor is found out
const WAR_SUPPLY = {
  atreides: ['minecraft:bread', 16], harkonnen: ['minecraft:iron_ingot', 8], corrino: ['minecraft:bread', 16],
  fremen: ['legendarysurvivaloverhaul:purified_water_bottle', 4], smugglers: ['minecraft:gunpowder', 8], bene_gesserit: ['minecraft:paper', 16]
}
function warOrder(st, h, rnd) {
  const roll = rnd()
  // sisters at the court: the order is to send one away, for the price the Sisterhood pays to place one
  if (h != 'bene_gesserit' && st.agents[h] >= WAR_SISTERS_WARN) return { kind: 'unveil', foe: '', n: WAR_BRIBE, item: 'dune:solari' }
  // orders never ask to strike a House under truce
  const foes = typeof leadTruce == 'function' ? WAR_HOUSES[h].foes.filter(k => !leadTruce(st, h, k)) : WAR_HOUSES[h].foes
  if (h == 'bene_gesserit' && roll < 0.5 && warCourts(st).length > 0) return { kind: 'sister', foe: warPick(warCourts(st), rnd), n: WAR_BRIBE, item: 'dune:solari' }
  // part of the strikes against Harkonnen go for the Baron's hidden store on Giedi Prime instead
  if (roll >= 0.35 && roll < 0.5 && foes.indexOf('harkonnen') >= 0) return { kind: 'burn', foe: 'harkonnen', n: 1, item: '' }
  if (h != 'bene_gesserit' && roll < 0.5) return { kind: 'strike', foe: warPick(foes, rnd), n: WAR_KILLS, item: '' }
  if (roll < 0.75) return { kind: 'spice', foe: '', n: WAR_SPICE, item: 'dunemm:spice' }
  return { kind: 'supply', foe: '', n: WAR_SUPPLY[h][1], item: WAR_SUPPLY[h][0] }
}
// Two friends carry their House further than one, but not twice as far
const warShare = online => Math.round(WAR_ORDER_AIM / Math.sqrt(Math.max(1, online)) * 100) / 100
function warObey(st, h, o, online) {
  warAim(st, h, warShare(online))
  st.pool[h] = Math.min(WAR_CAP, st.pool[h] + 2)
  if (o.kind == 'burn') st.pool[o.foe] = Math.max(0, st.pool[o.foe] - 6)   // that spice will pay no soldier
  if (o.kind == 'sister') st.agents[o.foe] = Math.min(WAR_SISTERS, st.agents[o.foe] + 1)
  if (o.kind == 'unveil') st.agents[h] = Math.max(0, st.agents[h] - 1)
}
// The order sold to another House
function warLeak(st, h, to, online) {
  warAim(st, h, -warShare(online))
  warAim(st, to, warShare(online))
  st.pool[to] = Math.min(WAR_CAP, st.pool[to] + 2)
}
