// The rules of the three great battles (dune_fall.js): the fall of Arrakeen (a), the bombing of Sietch Tabr (c),
// the retaking of Arrakeen (b). No Minecraft here: the armies are figures, the soldiers in the world only show
// them. Tested by tools/test_fall.js. Company sizes and helpers are those of dune_battle_engine.js.

const FALL_STEP = 10, FALL_CRATE = 24, FALL_GOODS = ['water', 'bread', 'powder', 'sheet']
const FALL_USE = 0.16        // of each good, per step and per 12 soldiers fighting
const FALL_KILL = 0.017      // losses per step and per soldier fighting
const FALL_CHAPTERS = ['a', 'c', 'b', 'r']       // r: the last fight for Rakis (dune_rakis_engine.js)
const FALL_LENGTH = { a: 1500, c: 1080, b: 1800, r: 1320 }
// by 1, 2, 4 and 8 players
const FALL_ARMY = [96, 120, 156, 204]
const FALL_FOES = { a: [125, 150, 190, 250], c: [112, 138, 175, 225], b: [112, 136, 176, 224], r: [115, 145, 185, 235] }
const FALL_REAL = [56, 64, 80, 80]
// when the enemy comes: [second, share of the whole, sector (-1: all three)]
const FALL_WAVES = {
  a: [[180, 0.2, -1], [330, 0.2, -1], [480, 0.2, -1], [600, 0.2, 1], [780, 0.2, 2]],
  c: [[30, 0.3, -1], [240, 0.2, 0], [480, 0.2, 1], [720, 0.3, -1]],
  b: [[0, 0.35, -1], [480, 0.15, -1], [1020, 0.25, -1], [1260, 0.25, -1]],
  r: [[120, 0.2, -1], [360, 0.2, -1], [540, 0.2, 1], [780, 0.2, -1], [1080, 0.2, -1]]
}

function fallAt(table, n) {
  const at = [1, 2, 4, 8], k = battleClamp(n, 1, 8)
  for (let i = 1; i < 4; i++) if (k <= at[i]) return Math.round(table[i - 1] + (table[i] - table[i - 1]) * (k - at[i - 1]) / (at[i] - at[i - 1]))
  return table[3]
}

// free: companies the fall of Arrakeen saved (b only); stock: what was brought before the battle
function fallNew(ch, n, free, stock) {
  if (FALL_CHAPTERS.indexOf(ch) < 0) return null
  const b = { ch: ch, n: n, t: 0, army0: 0, army: 0, raised: 0, sectors: [], companies: [], reserve: [], depot: {}, result: '',
    civ: { total: 60, safe: 0, lost: 0 }, shown: 0, jacks: 0, crusher: -1, charge: 0, breach: false, worms: 0, door: 0,
    exits: [0, 0, 0], gone: [false, false, false], escort: 0 }
  for (let i = 0; i < 3; i++) b.sectors.push({ foe: 0, line: 0, lost: false, player: false, stock: { water: 8, bread: 8, powder: 8, sheet: 8 } })
  FALL_GOODS.forEach(k => b.depot[k] = 120 + Math.max(0, (stock && stock[k]) || 0))
  b.depot.fuel = 8 + Math.max(0, (stock && stock.fuel) || 0)
  let men = fallAt(FALL_ARMY, n) + (free || 0) * BATTLE_COMPANY, id = 1
  // the Fremen of the retaking come in three waves, two with Gurney and one with Korba
  const held = ch == 'b' ? Math.round(men * 0.45) : 0
  if (held) Array.from([420, 600, 780]).forEach((at, i) => b.reserve.push([at, i < 2 ? Math.round(held * 0.35) : held - 2 * Math.round(held * 0.35)]))
  b.army0 = men
  men -= held
  while (men > 0) {
    let k = Math.min(BATTLE_COMPANY, men)
    b.companies.push({ id: id, sector: (id - 1) % 3, n: k, order: 'hold', owner: '' })
    men -= k
    id++
  }
  if (ch == 'r') b.rk = rakisNew()
  b.army = battleArmy(b)
  return b
}

const fallFoes = b => Math.round(b.sectors.reduce((s, c) => s + c.foe, 0))
const fallStorm = b => b.ch == 'b' && b.t >= 420 && b.t < 1020
const fallPhase = b => {
  if (b.ch == 'r') return rakisPhase(b)
  if (b.ch == 'a') return b.t < 180 ? 'shields' : b.t < 600 ? 'harkonnen' : b.t < 720 ? 'sardaukar' : b.t < 960 ? 'crusher' : b.t < 1140 ? 'sortie' : 'flight'
  if (b.ch == 'c') return b.t < 240 ? 'bombing' : b.t < 720 ? 'evacuate' : b.t < 900 ? 'axis' : 'rearguard'
  return b.t < 300 ? 'approach' : b.t < 420 ? 'breach' : b.t < 720 ? 'storm' : b.t < 1020 ? 'worms' : b.t < 1620 ? 'ring' : 'door'
}

// order: hold, attack, follow (the company walks with its player) or escort (Gurney's sortie, the civilians)
function fallOrder(b, id, order, sector, owner) {
  const c = b.companies.filter(x => x.id == id && x.n > 0)[0]
  if (!c || ['hold', 'attack', 'follow', 'escort'].indexOf(order) < 0 || sector < 0 || sector > 2) return false
  if (b.sectors[sector].lost) return false
  c.sector = sector
  c.order = order
  c.owner = owner || ''
  return true
}
// nobody left to give orders: everyone holds
const fallLeft = (b, owner) => b.companies.forEach(c => { if (!owner || c.owner == owner) { if (c.order != 'hold') c.order = 'hold'; c.owner = '' } })

// one crate of a good from the depot to a sector
function fallCrate(b, good, sector) {
  const c = b.sectors[sector]
  if (!c || c.lost || FALL_GOODS.indexOf(good) < 0) return 0
  const n = Math.min(FALL_CRATE, b.depot[good])
  b.depot[good] -= n
  c.stock[good] += n
  return n
}
// what is missing the most, for the crate a player picks up: { sector, good }
function fallNeed(b) {
  let best = null, low = 1e9
  b.sectors.forEach((c, i) => FALL_GOODS.forEach(k => {
    if (c.lost || b.depot[k] <= 0) return
    let men = b.companies.reduce((s, x) => s + (x.sector == i ? x.n : 0), 0), left = c.stock[k] - men / 60
    if (left < low) { low = left; best = { sector: i, good: k } }
  }))
  return best
}

// real kills by players: the figures follow
function fallKill(b, sector, ours) {
  const c = b.sectors[sector]
  if (!c) return
  if (!ours) { c.foe = Math.max(0, c.foe - 1); return }
  const x = b.companies.filter(y => y.sector == sector && y.n > 0)[0]
  if (x) x.n--
  b.army = battleArmy(b)
}

function fallLose(b, i, ev) {
  const c = b.sectors[i]
  if (c.lost) return
  c.lost = true
  const to = [0, 1, 2].filter(k => !b.sectors[k].lost)[0]
  b.companies.forEach(x => {
    if (x.sector != i) return
    x.n = Math.floor(x.n * 0.75)
    if (to !== undefined) x.sector = to
    x.order = 'hold'
  })
  if (to !== undefined) b.sectors[to].foe += c.foe
  c.foe = 0
  ev.push({ k: 'lost', sector: i })
}

// losses shared by the companies of a sector, fractions carried from a step to the next
function fallHurt(b, i, loss) {
  const c = b.sectors[i]
  c.hurt = (c.hurt || 0) + loss
  b.companies.forEach(x => {
    if (x.sector != i || x.n <= 0) return
    let k = Math.min(x.n, Math.floor(c.hurt))
    x.n -= k
    c.hurt -= k
  })
}

function fallFight(b, ev) {
  for (let i = 0; i < 3; i++) {
    let c = b.sectors[i]
    if (c.lost) continue
    let men = b.companies.filter(x => x.sector == i && x.n > 0), ours = men.reduce((s, x) => s + x.n, 0)
    if (c.foe <= 0) continue
    if (ours <= 0) {
      c.line--
      if (c.line < -2) fallLose(b, i, ev)
      continue
    }
    let attack = men.reduce((s, x) => s + (x.order == 'attack' ? x.n : 0), 0) / ours
    let fight = Math.min(ours, 2 * c.foe), face = Math.min(c.foe, 2 * ours)
    let hit = 1 + 0.4 * attack, taken = 1 + 0.3 * attack
    FALL_GOODS.forEach(k => {
      let want = FALL_USE * fight / 12, got = Math.min(want, c.stock[k])
      c.stock[k] -= got
      if (got >= want * 0.99) return
      if (k == 'powder') hit *= 0.55
      if (k == 'bread') hit *= 0.8
      if (k == 'water') taken *= 1.35
      if (k == 'sheet') taken *= 1.25
    })
    if (c.player) { hit *= 1.15; taken *= 0.9 }
    // the storm cuts every shield and silences the guns: ours close in, theirs cannot shoot (a rule of the game)
    if (fallStorm(b)) { hit *= 1.25; taken *= 0.6 }
    let down = Math.min(c.foe, fight * FALL_KILL * hit)
    c.foe -= down
    fallHurt(b, i, face * FALL_KILL * taken)
    let now = b.companies.reduce((s, x) => s + (x.sector == i ? x.n : 0), 0)
    if (c.foe > 2 * now + 4) c.line--
    else if (attack > 0.5 && now > c.foe) c.line = Math.min(2, c.line + 1)
    if (c.line < -2) fallLose(b, i, ev)
  }
  b.army = battleArmy(b)
}

// what the chapter does by itself, second by second
function fallChapter(b, ev) {
  if (b.ch == 'a') {
    if (b.t == 720) { b.crusher = b.sectors[1].lost ? 0 : 1; ev.push({ k: 'crusher', sector: b.crusher }) }
    if (b.crusher >= 0 && b.jacks < 3 && b.t < 960 && b.t % 60 == 0 && b.t > 720) {
      b.sectors[b.crusher].line--
      if (b.sectors[b.crusher].line < -2) fallLose(b, b.crusher, ev)
    }
    if (b.t == 960) ev.push({ k: 'gurney' })
    // the corridor: two companies sent to escort, held for four minutes
    if (b.t > 960 && b.t <= 1200 && b.companies.filter(c => c.order == 'escort' && c.n > 0).length >= 2) b.escort++
    // an ornithopter a minute while the gate (the right sector) holds
    if (b.t > 1140 && b.t % 60 == 0 && !b.sectors[2].lost) {
      let k = Math.min(b.civ.total - b.civ.safe, b.escort >= 180 ? 16 : 8)
      b.civ.safe += k
      ev.push({ k: 'thopter', n: k })
    }
  } else if (b.ch == 'c') {
    if (b.t < 1020 && b.t % 40 == 0) ev.push({ k: 'salvo', axis: b.t < 720 ? 0 : 1 })
    // three groups of families, one by exit: cleared of rubble, then a minute of walking
    if (b.t == 240 || b.t == 400 || b.t == 560) ev.push({ k: 'group', exit: (b.t - 240) / 160 })
    for (let i = 0; i < 3; i++) {
      if (b.gone[i] || b.t < 240 + 160 * i || b.exits[i] < 10) continue
      if (++b.exits[i] < 70) continue
      b.gone[i] = true
      let k = b.sectors[i].lost ? 10 : 20
      b.civ.safe += k
      b.civ.lost += 20 - k
      ev.push({ k: 'out', exit: i, n: k })
    }
  } else if (b.ch == 'r') rakisChapter(b, ev)
  else if (b.ch == 'b') {
    if (b.t < 300) b.charge = Math.min(100, b.charge + (b.sectors[1].lost ? 0 : b.sectors[1].player ? 0.6 : 0.4))
    if (b.t == 300) ev.push({ k: 'charge', ready: b.charge >= 100 })
    if (b.t == 420) { b.breach = true; ev.push({ k: 'breach' }) }
    if (b.t == 1020) ev.push({ k: 'ring' })
    if (b.t >= 1620) {
      // the guard is broken when a handful is left around the ship; then the door is held for a minute
      if (fallFoes(b) <= 12) {
        if (++b.door >= 60) b.result = 'won'
      } else b.door = 0
    }
  } else throw new Error('dune_fall: unknown chapter ' + b.ch)
}

// the worms of the retaking: a thumper in place, one wave of them across a flank, friends in the lane included
function fallWorm(b, sector) {
  const c = b.sectors[sector]
  if (b.ch != 'b' || b.t < 720 || b.t >= 1080 || b.worms >= 3 || !c || c.lost) return 0
  b.worms++
  const k = Math.min(c.foe, Math.ceil(c.foe * 0.4))
  c.foe -= k
  fallHurt(b, sector, Math.min(3, b.companies.filter(x => x.sector == sector && x.order == 'attack').length))
  b.army = battleArmy(b)
  return k
}

// one second; returns what happened
function fallSecond(b) {
  const ev = []
  if (b.result) return ev
  FALL_WAVES[b.ch].forEach(w => {
    if (w[0] != b.t) return
    let all = Math.round(fallAt(FALL_FOES[b.ch], b.n) * w[1]), open = [0, 1, 2].filter(i => !b.sectors[i].lost)
    if (!open.length) return
    if (w[2] >= 0 && !b.sectors[w[2]].lost) b.sectors[w[2]].foe += all
    else open.forEach(i => b.sectors[i].foe += all / open.length)
    ev.push({ k: 'wave', sector: w[2], n: all })
  })
  // announced a minute ahead
  if (b.ch == 'a' && (b.t == 540 || b.t == 720)) ev.push({ k: 'soon', sector: b.t == 540 ? 1 : 2 })
  b.reserve.forEach(r => {
    if (r[0] != b.t) return
    let left = r[1], id = b.companies.reduce((m, x) => Math.max(m, x.id), 0)
    while (left > 0) {
      let k = Math.min(BATTLE_COMPANY, left), to = [1, 0, 2].filter(i => !b.sectors[i].lost)[0]
      b.companies.push({ id: ++id, sector: to === undefined ? 1 : to, n: k, order: 'hold', owner: '' })
      left -= k
    }
    ev.push({ k: 'reinforce', n: r[1], korba: r[0] == 780 })
  })
  b.t++
  fallChapter(b, ev)
  if (b.t % FALL_STEP == 0) fallFight(b, ev)
  b.army = battleArmy(b)
  if (!b.result) {
    if (b.ch == 'b') {
      if (b.sectors.every(c => c.lost) || b.army < b.army0 * 0.15 && !b.reserve.some(r => r[0] >= b.t) || b.t >= FALL_LENGTH.b) b.result = 'lost'
    } else if (b.t >= FALL_LENGTH[b.ch] || b.army <= 0 || b.sectors.every(c => c.lost)) b.result = 'over'
  }
  if (b.result) ev.push({ k: 'end', result: b.result })
  return ev
}

// the fall and the bombing are lost whatever is done: what counts is who got away. 0, 1 or 2
function fallTier(b) {
  const men = b.army / Math.max(1, b.army0), civ = b.civ.safe / b.civ.total
  const score = civ * 0.6 + men * 0.4
  return score >= 0.7 ? 2 : score >= 0.4 ? 1 : 0
}
const fallFree = tier => [0, 2, 4][tier] || 0
