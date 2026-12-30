// The great battle, pure rules: no game object here (tools/test_battle.js plays it many times).
// docs/LIVING_STORY.md 3.3 to 3.8 and 4.2, docs/BIG_BATTLES_PERF.md. The game is in dune_battle.js.
// The figures are the battle: they are the same with or without a player looking. The soldiers in the
// world only show a part of them, never more than the cap.

const BATTLE_STEP = 10                        // seconds of battle in one step of figures
const BATTLE_PHASES = [['guns', 0], ['assault', 480], ['counter', 1200], ['command', 1680]]
const BATTLE_WARN = 120                       // the counter-attack is announced this long before
// their sappers in the counter-attack: the first charge blows after BATTLE_SAP_FIRST, then one each BATTLE_ALERT.
// It is told and seen BATTLE_ALERT before: time to cross the field (about 150 blocks at a run) and 5 s to defuse.
const BATTLE_SAP_FIRST = 90, BATTLE_ALERT = 60
const BATTLE_END = 2700                       // 45 minutes
const BATTLE_WAVES = 3, BATTLE_WAVE = 600     // supply is taken at 0, 10 and 20 minutes
const BATTLE_COMPANY = 12
const BATTLE_RESERVE = 3                      // the "sector" of a company that waits behind
const BATTLE_CAP = 120, BATTLE_CAP_MIN = 8, BATTLE_CAP_MAX = 120
const BATTLE_GATE_AIM = 95, BATTLE_GATE_DAYS = 10
// values for 1, 2, 4 and 8 players (LIVING_STORY 4.2)
const BATTLE_TABLE = {
  army: [120, 140, 170, 200], given: [84, 80, 74, 56], enemy: [120, 140, 170, 200],
  guns: [2, 2, 3, 4], hp: [300, 450, 750, 900], ops: [2, 2, 3, 3]
}
const BATTLE_KILL = 0.0042                    // losses of a step for each soldier facing
const BATTLE_HEROES = 0.2                     // share of the enemy army players can account for
const BATTLE_PUSH = 0.13                      // how fast a line moves
// Effort decides, not the number of players: a soldier hits more or less hard by the share of the companies raised.
// With no company raised the army fights at the first figure, with half at the second, with all of them at the last.
// These figures come from tools/test_battle.js, which holds the chances to win; do not change them by hand.
const BATTLE_READY = [0.34, 0.86, 0.9]
const BATTLE_SIZE = 0.4                       // how much a smaller army is made up for (see battleWorth)
const BATTLE_CROWD = 0.31                     // several players do more than one: the army hits a little less
// The fortune of war, drawn once for each battle: no effort is ever sure to win.
const BATTLE_LUCK = 0.27

const battleClamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const battleScale = n => {
  const at = [1, 2, 4, 8], x = battleClamp(n || 1, 1, 8), out = {}
  let i = 0
  while (i < 2 && x > at[i + 1]) i++
  const f = (x - at[i]) / (at[i + 1] - at[i])
  Object.keys(BATTLE_TABLE).forEach(k => { out[k] = Math.round(BATTLE_TABLE[k][i] + (BATTLE_TABLE[k][i + 1] - BATTLE_TABLE[k][i]) * f) })
  out.raise = out.army - out.given
  return out
}
const battleFactor = diff => diff == 'story' ? 0.75 : diff == 'harsh' ? 1.25 : 1

// per 3 soldiers of the army and per wave: 1 water, 2 bread, 1 powder; sheets for the walls and the guns
function battleNeeds(n, diff) {
  const t = battleScale(n), f = battleFactor(diff), squads = Math.ceil(t.army / 3)
  return { water: Math.round(squads * BATTLE_WAVES * f), bread: Math.round(squads * 2 * BATTLE_WAVES * f),
    powder: Math.round(squads * BATTLE_WAVES * f), sheet: Math.round(t.guns * 16 * f), fuel: 8 }
}

// the single setting of the real soldiers: 0 is the default, 40 for a modest host
const battleCap = setting => setting > 0 ? battleClamp(Math.floor(setting), BATTLE_CAP_MIN, BATTLE_CAP_MAX) : BATTLE_CAP

// ---------- the governor (BIG_BATTLES_PERF): called once a second with the P95 of the ticks ----------
const battleGovernNew = cap => ({ limit: cap, cool: 0, warm: 0, hot: 0, dead: 0, shed: 0, think: false, wait: false, abort: false })
function battleGovern(g, p95, cap) {
  g.cool = p95 < 35 ? g.cool + 1 : 0
  g.warm = p95 > 42 ? g.warm + 1 : 0
  g.hot = p95 > 48 ? g.hot + 1 : 0
  g.dead = p95 > 60 ? g.dead + 1 : 0
  g.think = g.warm >= 3
  g.wait = g.warm >= 3                          // waves and reinforcements wait in figures
  if (g.hot >= 3) {
    g.shed++
    if (g.shed % 2 == 1) g.limit = Math.max(0, g.limit - 3)
  } else g.shed = 0
  if (g.cool >= 10) { g.limit = Math.min(cap, g.limit + 3); g.cool = 0 }
  g.limit = Math.min(g.limit, cap)
  if (g.dead >= 10) g.abort = true
  return g
}

// Soldiers to show in each sector and each camp: only where a player is near, half each, never above the limit
function battleSplit(b, seen, limit) {
  const want = b.sectors.map((c, i) => seen[i] ? { ours: battleOurs(b, i), foe: Math.round(c.foe) } : { ours: 0, foe: 0 })
  const total = want.reduce((s, w) => s + w.ours + w.foe, 0)
  if (total <= limit) return want
  return want.map(w => ({ ours: Math.floor(w.ours * limit / total), foe: Math.floor(w.foe * limit / total) }))
}

// ---------- the armies ----------
// 0: no company raised, 1: all of them. A company sent free by the House fights but is no effort.
const battlePrepared = b => battleClamp((b.raised || 0) / battleScale(b.n).raise, 0, 1)
// What a soldier of ours is worth. The army a House gives is a smaller share with more players (LIVING_STORY 4.2):
// the first factor makes up for it, so that the same effort gives the same chances to 1 and to 8 players.
function battleWorth(b) {
  const t = battleScale(b.n), r = battlePrepared(b), q = BATTLE_READY
  const size = t.army / (t.given + t.raise * r)
  return { hit: Math.pow(size, BATTLE_SIZE) / (1 + BATTLE_CROWD * (1 - 1 / battleClamp(b.n, 1, 8))) * (r < 0.5 ? q[0] + (q[1] - q[0]) * r * 2 : q[1] + (q[2] - q[1]) * (r * 2 - 1)), size: size }
}
// soldiers raised by the players; during a battle they join the reserve
function battleRaise(b, add) {
  let c = b.companies.filter(x => x.sector == BATTLE_RESERVE && x.n > 0 && x.n + add <= BATTLE_COMPANY && !x.owner)[0]
  if (!c) {
    c = { id: b.companies.reduce((m, x) => Math.max(m, x.id), 0) + 1, sector: BATTLE_RESERVE, n: 0, order: 'hold', owner: '' }
    b.companies.push(c)
  }
  c.n += add
  b.army += add
  b.raised = (b.raised || 0) + add
}
const battleOurs = (b, i) => b.companies.reduce((s, c) => s + (c.sector == i && c.order != 'follow' ? c.n : 0), 0)
const battleArmy = b => b.companies.reduce((s, c) => s + c.n, 0)
const battleReserve = b => battleOurs(b, BATTLE_RESERVE)
const battleFoeLeft = b => b.foeReserve + b.sectors.reduce((s, c) => s + c.foe, 0)
// posts of ours in a sector: two behind the line, held only by soldiers, three for a post
const battlePosts = (b, i) => Math.min(battleClamp(2 + b.sectors[i].line, 0, 2), Math.ceil(battleOurs(b, i) / 3))
const battleHeld = b => [0, 1, 2].reduce((s, i) => s + battlePosts(b, i), 0)
const battleTaken = b => b.sectors.filter(c => c.line >= 1).length

function battleRand(b) {
  b.seed = (b.seed * 48271) % 2147483647
  return b.seed / 2147483647
}
// a whole number whose mean is x
const battleRound = (b, x) => Math.floor(x) + (battleRand(b) < x - Math.floor(x) ? 1 : 0)

// o: { house, foe, n, b (fighters at the start), diff, stock: {water...}, raised (soldiers), free (companies),
//      lines: [3], seed }
function battleNew(o) {
  const t = battleScale(o.n), diff = o.diff || 'standard', f = battleFactor(diff)
  const army = o.noArmy ? 0 : Math.min(t.army, t.given + (o.raised || 0) + (o.free || 0) * BATTLE_COMPANY)
  const b = { house: o.house || '', foe: o.foe || '', n: o.n || 1, diff: diff, seed: (o.seed || 1) % 2147483647 || 1,
    t: 0, phase: 'guns', warned: false, result: '', companies: [], sectors: [], stock: {}, short: {}, army: army,
    guns: t.guns, foeGuns: t.guns, broken: 0, charges: [], hp: 0, hpMax: Math.round(battleScale(o.b || o.n).hp * f), boss: false,
    raised: o.noArmy ? 0 : Math.min(t.raise, o.raised || 0), lost: 0, killed: 0 }
  Object.keys(o.stock || {}).forEach(k => { b.stock[k] = o.stock[k] })
  // companies: a quarter waits behind, the rest is spread, the centre first
  let left = army, id = 1
  const count = Math.ceil(army / BATTLE_COMPANY), wait = Math.floor(count / 4), places = [1, 0, 2]
  while (left > 0) {
    let n = Math.min(BATTLE_COMPANY, left)
    b.companies.push({ id: id, sector: id > count - wait ? BATTLE_RESERVE : places[(id - 1) % 3], n: n, order: 'hold', owner: '' })
    left -= n
    id++
  }
  // the easy setting has fewer enemies, but only for those who raise companies: it is not won without them either
  const foe = Math.round(t.enemy * (f < 1 ? 1 - (1 - f) * Math.min(1, 2 * battlePrepared(b)) : f)), each = Math.floor(foe / 4)
  for (let i = 0; i < 3; i++) b.sectors.push({ foe: each, line: o.lines ? o.lines[i] : 0, push: 0, morale: 100, foeMorale: 100, players: 0, wait: 0 })
  b.foeReserve = foe - each * 3
  b.foeStart = foe
  for (let i = 0; i < 3; i++) battleRand(b)     // the first draws of near seeds look alike
  b.luck = 1 + BATTLE_LUCK * (battleRand(b) + battleRand(b) + battleRand(b) - 1.5) / 0.5
  battleWave(b, [])
  return b
}

// Takes what a wave costs. A poor depot is shared between the waves to come: half of the goods is half of the need
// at each wave. short: the missing share, 0 to 1, until the next wave. Told to the players from a fifth missing.
function battleWave(b, events) {
  const squads = Math.ceil(battleArmy(b) / 3)
  const cost = { water: squads, bread: squads * 2, powder: squads, sheet: 0 }
  if (b.broken > 0 || b.t == 0) cost.sheet = b.t == 0 ? b.guns * 8 : b.broken * 8
  const waves = Math.max(1, BATTLE_WAVES - Math.floor(b.t / BATTLE_WAVE))
  b.short = {}
  Object.keys(cost).forEach(k => {
    const want = Math.round(cost[k] * battleFactor(b.diff)), have = b.stock[k] || 0
    const take = Math.min(want, k == 'sheet' ? have : Math.ceil(have / waves))
    b.stock[k] = have - take
    b.short[k] = want > 0 ? 1 - take / want : 0
  })
  // broken guns are mended with sheets
  const mended = b.t > 0 ? Math.floor(b.broken * (1 - b.short.sheet) + 0.001) : 0
  b.guns += mended
  b.broken -= mended
  events.push(['wave', Object.keys(b.short).filter(k => b.short[k] > 0.2)])
  return events
}

// ---------- orders and deeds of the players ----------
// order: hold, attack, follow. sector 0..2, 3 the reserve. Returns '' or why not.
function battleOrder(b, id, order, sector, owner) {
  const c = b.companies.filter(x => x.id == id && x.n > 0)[0]
  if (!c) return 'none'
  if (order == 'attack' && c.order != 'attack') {
    let cost = Math.ceil(c.n / 3)
    if ((b.stock.powder || 0) < cost) return 'powder'
    b.stock.powder -= cost
  }
  c.order = order
  c.owner = owner || ''
  if (sector !== undefined && sector >= 0 && sector <= BATTLE_RESERVE) c.sector = sector
  return ''
}
// soldiers of one camp who fall in a sector
function battleLoss(b, i, side, n) {
  const s = b.sectors[i]
  if (side == 'foe') {
    let k = Math.min(Math.round(s.foe), n)
    s.foe = Math.round(s.foe) - k
    b.killed += k
    s.foeMorale = Math.max(0, s.foeMorale - k * 1.5)
    return k
  }
  let left = n
  const here = b.companies.filter(c => c.sector == i && c.n > 0).sort((a, c) => c.n - a.n)
  while (left > 0 && here.some(c => c.n > 0)) here.forEach(c => { if (left > 0 && c.n > 0) { c.n--; left-- } })
  b.lost += n - left
  s.morale = Math.max(0, s.morale - (n - left) * 1.5)
  return n - left
}
// An enemy a player killed. All their kills together count for a fifth of the enemy army, little by little over half
// an hour: the rest is the army's work, and eight players do not empty a sector in five minutes.
function battleKill(b, i) {
  if ((b.byPlayers || 0) >= Math.ceil(b.foeStart * BATTLE_HEROES * Math.min(1, (b.t + 60) / 1800))) return 0
  const k = battleLoss(b, i, 'foe', 1)
  b.byPlayers = (b.byPlayers || 0) + k
  return k
}
// water brought in battle (dune_appuis.js): some of the wounded of a sector stand up again, never more than have fallen
function battleMend(b, i, n) {
  let left = Math.min(n, b.lost)
  b.companies.filter(c => c.sector == i && c.n > 0).sort((a, c) => a.n - c.n).forEach(c => {
    let k = Math.max(0, Math.min(left, BATTLE_COMPANY - c.n))
    c.n += k
    b.lost -= k
    left -= k
  })
}
const battleSilence = b => { if (b.foeGuns > 0) { b.foeGuns--; return true } return false }
const battleBreakGun = b => { if (b.guns > 0) { b.guns--; b.broken++; return true } return false }
// at: the time of the charge defused, the next one without it. Too late if it has blown.
const battleDefuse = (b, at) => {
  const i = at === undefined ? 0 : b.charges.indexOf(at)
  if (i < 0 || i >= b.charges.length) return false
  b.charges.splice(i, 1)
  return true
}
// damage of a player on the commander
const battleHurt = (b, amount) => { if (b.boss) b.hp = Math.max(0, b.hp - amount) }

// ---------- forecast and card ----------
function battleForecast(b, i) {
  const ours = battleOurs(b, i), foe = b.sectors[i].foe
  const dry = (b.stock.powder || 0) <= 0 ? 0.45 : 1
  const r = foe <= 0 ? 9 : ours * battleWorth(b).hit * dry * (ours > 0 ? 1.25 : 1) / foe
  return ours == 0 || r < 0.8 ? 'breaks' : r < 1.15 ? 'uncertain' : 'holds'
}

// ---------- one step ----------
const battleMorale = m => m < 25 ? 0.6 : m < 50 ? 0.85 : 1

function battlePhaseOf(t) {
  let out = 'guns'
  BATTLE_PHASES.forEach(p => { if (t >= p[1]) out = p[0] })
  return out
}

function battleEnd(b, result, events) {
  b.result = result
  events.push(['end', result])
  return events
}

function battleVerdict(b) {
  if (b.boss && b.hp <= 0 && battleHeld(b) >= 4) return 'won'
  if (battleReserve(b) <= 0 && battleHeld(b) < 2) return 'lost'
  return b.t >= BATTLE_END ? 'lost' : ''
}

// Returns the events of the step: ['phase', p], ['warn'], ['wave', missing], ['line', i, +1|-1],
// ['gun', 'ours'|'theirs', sector], ['charge'], ['blown'], ['reserve', i, id], ['boss'], ['end', result]
function battleStep(b) {
  const events = []
  if (b.result) return events
  b.t += BATTLE_STEP
  const phase = battlePhaseOf(b.t)
  if (!b.warned && b.t >= BATTLE_PHASES[2][1] - BATTLE_WARN) { b.warned = true; events.push(['warn']) }
  if (phase != b.phase) {
    b.phase = phase
    events.push(['phase', phase])
    // companies with no leader follow the plan of the phase
    b.companies.forEach(c => { if (!c.owner) c.order = phase == 'counter' ? 'hold' : 'attack' })
    // their sappers bring one charge for each gun of ours
    if (phase == 'counter') for (let i = 0; i < b.guns; i++) b.charges.push(b.t + BATTLE_SAP_FIRST + i * BATTLE_ALERT)
  }
  if (b.t % BATTLE_WAVE == 0 && b.t < BATTLE_WAVE * BATTLE_WAVES) battleWave(b, events)

  const worth = battleWorth(b)
  // guns: each one fires every 40 s
  if (b.t % 40 == 0) {
    for (let g = 0; g < b.foeGuns; g++) {
      let targets = [0, 1, 2].filter(i => battleOurs(b, i) > 0)
      if (!targets.length) break
      let i = targets[Math.floor(battleRand(b) * targets.length)]
      battleLoss(b, i, 'ours', battleRound(b, (0.5 + 0.3 * b.short.sheet) / worth.size))
      events.push(['gun', 'theirs', i])
    }
    for (let g = 0; g < b.guns; g++) {
      if (battleRand(b) < b.short.powder) continue
      let i = Math.floor(battleRand(b) * 3)
      battleLoss(b, i, 'foe', battleRound(b, 0.5))
      // our guns silence theirs now and then
      if (battleRand(b) < 0.025) battleSilence(b)
      events.push(['gun', 'ours', i])
    }
  }
  // their charges on our guns: soldiers who hold near may defuse one
  if (b.charges.length && b.charges[0] <= b.t) {
    b.charges.shift()
    if (battleArmy(b) > 0 && battleRand(b) < 0.3) events.push(['charge'])
    else if (battleBreakGun(b)) events.push(['blown'])
  }

  const strength = phase == 'guns' ? 0.25 : phase == 'counter' ? 1.15 : phase == 'command' ? 0.8 : 1
  const foePush = phase == 'guns' ? 0 : phase == 'assault' ? 0.5 : phase == 'counter' ? 1 : 0.6
  for (let i = 0; i < 3; i++) {
    let s = b.sectors[i], ours = battleOurs(b, i), foe = s.foe
    let attacking = b.companies.reduce((n, c) => n + (c.sector == i && c.order == 'attack' ? c.n : 0), 0)
    let ourP = ours * worth.hit * (b.luck || 1) * (1 - 0.65 * b.short.powder) * battleMorale(s.morale) * (1 + 0.3 * Math.min(1, s.players / battleClamp(b.n, 1, 8)))
    let foeP = foe * battleMorale(s.foeMorale)
    if (ours > 0 && foe > 0) {
      // behind walls the defender loses less; an advance under their guns costs twice as much
      let walls = attacking * 2 < ours ? 0.7 + 0.3 * b.short.sheet : 1
      let cover = attacking * 2 >= ours && b.foeGuns > 0 && phase == 'assault' ? 2 : 1
      let lostOurs = battleRound(b, foeP * BATTLE_KILL * strength * walls * cover * (1 + 0.6 * b.short.water) * (s.smoke > 0 ? 0.6 : 1) / worth.size)
      let lostFoe = battleRound(b, ourP * BATTLE_KILL * strength * (attacking * 2 < ours ? 1.1 : 0.9))
      battleLoss(b, i, 'ours', lostOurs)
      battleLoss(b, i, 'foe', lostFoe)
    }
    if (s.smoke > 0) s.smoke-- // a screen of dune_appuis.js
    // the line moves
    let was = s.line
    if (ours == 0 && foe > 0) s.push -= phase == 'guns' ? 0.04 : 0.09
    else if (foe == 0 && attacking > 0 && phase != 'guns') s.push += 0.12
    else if (ours > 0 && foe > 0) {
      let adv = (ourP - foeP) / (ourP + foeP)
      if (adv > 0 && attacking > 0 && phase != 'guns') s.push += BATTLE_PUSH * (adv + 0.1) * attacking / ours
      else if (adv < 0) s.push += BATTLE_PUSH * adv * foePush
    }
    if (s.push >= 1 && s.line < 2) { s.line++; s.push = 0; s.morale = Math.min(100, s.morale + 15); s.foeMorale = Math.max(0, s.foeMorale - 15) }
    else if (s.push <= -1 && s.line > -2) { s.line--; s.push = 0; s.morale = Math.max(0, s.morale - 15); s.foeMorale = Math.min(100, s.foeMorale + 10) }
    s.push = battleClamp(s.push, -1, 1)
    if (s.line != was) events.push(['line', i, s.line > was ? 1 : -1])
    // bread brings morale back
    s.morale = Math.min(100, s.morale + 1 - b.short.bread)
    s.foeMorale = Math.min(100, s.foeMorale + 0.5)
    s.wait = Math.max(0, s.wait - BATTLE_STEP)
  }
  battleReinforce(b, events)

  // the command post
  if (!b.boss && phase == 'command' && battleTaken(b) >= 2) { b.boss = true; b.hp = b.hpMax; events.push(['boss']) }
  if (b.boss && b.hp > 0) {
    let storm = [0, 1, 2].reduce((n, i) => n + (b.sectors[i].line >= 1 ? battleOurs(b, i) : 0), 0)
    b.hp = Math.max(0, b.hp - b.hpMax * Math.min(1, storm * worth.size / (b.foeStart * 0.3)) / 20)
  }
  const result = battleVerdict(b)
  return result ? battleEnd(b, result, events) : events
}

// Reserves go where the line is weakest: one company of ours every 30 s at most, theirs in small groups
function battleReinforce(b, events) {
  const behind = b.companies.filter(c => c.sector == BATTLE_RESERVE && c.n > 0 && !c.owner)
  const size = battleWorth(b).size, ours = i => battleOurs(b, i) * size
  const need = [0, 1, 2].filter(i => b.sectors[i].wait == 0 && ours(i) < b.sectors[i].foe * 1.05 + 1)
    .sort((x, y) => (ours(x) - b.sectors[x].foe) - (ours(y) - b.sectors[y].foe))
  if (behind.length && need.length) {
    let c = behind[0], i = need[0]
    c.sector = i
    c.order = b.phase == 'counter' || b.phase == 'guns' ? 'hold' : 'attack'
    b.sectors[i].wait = 30
    events.push(['reserve', i, c.id])
  }
  if (b.foeReserve <= 0 || b.phase == 'guns') return
  let weak = 0
  for (let i = 1; i < 3; i++) if (b.sectors[i].foe - ours(i) < b.sectors[weak].foe - ours(weak)) weak = i
  const n = Math.min(b.foeReserve, b.phase == 'counter' ? 3 : 1)
  if (b.sectors[weak].foe < ours(weak) * 1.2 + 3) { b.sectors[weak].foe += n; b.foeReserve -= n }
}

// no witness, a restart or a slow server: the rest is fought in figures
function battleFinish(b) {
  let guard = 0
  while (!b.result && guard++ < 400) battleStep(b)
  return b.result
}

// ---------- the war ----------
// After the battle: what stays in the depot, and what the next one starts with
function battleAfter(b) {
  const out = { stock: {}, lines: null, free: 0 }
  Object.keys(b.stock).forEach(k => { out.stock[k] = b.result == 'won' ? b.stock[k] : Math.floor(b.stock[k] / 2) })
  if (b.result != 'won') {
    out.lines = b.sectors.map(s => Math.max(0, s.line))
    out.free = 1
  }
  return out
}

// The Houses whose gauge stops at 95: a sworn player in the last 10 war days, no great battle won since the last triumph
function battleGated(seen, day, won) {
  return Object.keys(seen).filter(h => h != 'bene_gesserit' && seen[h] >= day - BATTLE_GATE_DAYS && !won[h])
}
// dune_war_engine.js asks this for every gain of a gauge
const battleCeiling = (st, h) => (st.gate || []).indexOf(h) >= 0 ? BATTLE_GATE_AIM : 100
