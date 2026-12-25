// The town behind the front: rules only, no game call (tested by tools/test_colonywar.js).
// docs/MORE_CONTENT.md, "The town behind the front". The game is in dune_colonywar.js.
// The state: { op, by: { colony: { order, aids } }, next: { player: [kind] }, squads: { squad: kind }, fell: { player: n },
//   last: { colony: order }, hurt: { player: { op, n, x, z, until, walking } }, beds: { colony: [{ n, ready }] }, well: { colony: n },
//   marks: { colony: { result, until, shown } } }

// Two orders. stock: pieces the warehouse keeps for each citizen; slots: aids of one operation; heal: war days in bed
const CW_ORDERS = {
  town: { slots: 1, heal: 1, stock: { bread: 2, water: 1 } },
  front: { slots: 2, heal: 3, stock: { bread: 0, water: 0 } }
}
const CW_HEAL = 2 // war days in bed when the town had no order
// What a town can send. at: the buildings that open it and their level; item, n: paid from the warehouse.
// squad: the next squad of the player is of this kind, better at one thing and worse at another
const CW_AIDS = {
  heavy: { at: { blacksmith: 3 }, item: 'minecraft:iron_ingot', n: 32, squad: [['armor', 8, 'add_value'], ['movement_speed', -0.2, 'add_multiplied_base']] },
  swift: { at: { guardtower: 3 }, item: 'minecraft:leather', n: 16, squad: [['movement_speed', 0.25, 'add_multiplied_base'], ['max_health', -0.2, 'add_multiplied_base']] },
  fierce: { at: { combatacademy: 2, barracks: 3 }, item: 'minecraft:cooked_beef', n: 24, squad: [['attack_damage', 0.3, 'add_multiplied_base'], ['max_health', -0.15, 'add_multiplied_base']] },
  kitchen: { at: { cook: 3 }, item: 'minecraft:bread', n: 24 },
  surgeons: { at: { hospital: 2 }, item: 'minecraft:white_wool', n: 16 },
  works: { at: { builder: 3, stonemason: 3 }, item: 'minecraft:stone_bricks', n: 64 }
}
const CW_QUEUE = 2          // kinds of squad a player keeps ready
const CW_SILENCE = 90       // seconds before the first shell when the works were dug
const CW_SAVED = [1, 3], CW_SURGEONS = [2, 3] // the fallen who are only wounded
const CW_WOUNDED = 6        // wounded of one player and battle at most
const CW_WAIT = 3           // war days to bring them home
const CW_CARE = { bread: 4, water: 2 } // for each wounded in bed, paid from the warehouse
const CW_BEDS = 2           // beds for each level of a hospital
const CW_ORDER_MEN = 3      // healed soldiers for one muster order
const CW_NEAR = 32, CW_DEPOT = 24
const CW_MARK_DAYS = 2      // war days the word stays above the town hall

const cwNew = () => ({ op: '', by: {}, next: {}, squads: {}, fell: {}, last: {}, hurt: {}, beds: {}, well: {}, marks: {} })
const cwOpKey = f => f.id + ':' + f.day
// Another operation: what belonged to the former one goes. A kind of squad that was paid and not used stays.
function cwTurn(d, f) {
  if (d.op == cwOpKey(f)) return d
  d.op = cwOpKey(f)
  d.by = {}
  d.squads = {}
  d.fell = {}
  return d
}

// ---------- the order and the aids ----------
function cwOrder(d, colony, order) {
  if (!CW_ORDERS[order] || d.by[colony]) return false
  d.by[colony] = { order: order, aids: [] }
  d.last[colony] = order
  return true
}
// levels: { building: best level of the town }
const cwOpen = (levels, aid) => Object.keys(CW_AIDS[aid].at).some(b => (levels[b] || 0) >= CW_AIDS[aid].at[b])
const cwSlots = (d, colony) => d.by[colony] ? CW_ORDERS[d.by[colony].order].slots - d.by[colony].aids.length : 0
const cwHas = (d, aid) => Object.keys(d.by).some(k => d.by[k].aids.indexOf(aid) >= 0)
// pieces the warehouse can give away. stock: what it holds
function cwSpare(d, colony, key, stock, citizens) {
  const o = d.by[colony], keep = o ? CW_ORDERS[o.order].stock[key] || 0 : 0
  return Math.max(0, stock - keep * citizens)
}
const cwNeedKey = item => item == 'minecraft:bread' ? 'bread' : ''
// Does this support change something in this operation? The works need an enemy gun; the kitchen needs assaults, the only
// moments that use bread and water. An operation without an aim is an attack
const cwServes = (f, aid) => !f.aim || f.aim == 'attack' || (aid != 'works' && (aid != 'kitchen' || (f.aim != 'sabotage' && f.aim != 'ambush')))
// Why an aid cannot be sent: order, slots, building, sent, queue, goods, or ''. A support counts once for the whole front
function cwWhy(d, colony, aid, player, levels, stock, citizens) {
  const a = CW_AIDS[aid]
  if (!d.by[colony]) return 'order'
  if (!cwOpen(levels, aid)) return 'building'
  if (a.squad ? d.by[colony].aids.indexOf(aid) >= 0 : cwHas(d, aid)) return 'sent'
  if (cwSlots(d, colony) <= 0) return 'slots'
  if (a.squad && (d.next[player] || []).length >= CW_QUEUE) return 'queue'
  return cwSpare(d, colony, cwNeedKey(a.item), stock, citizens) < a.n ? 'goods' : ''
}
function cwSend(d, colony, aid, player) {
  d.by[colony].aids.push(aid)
  if (CW_AIDS[aid].squad) d.next[player] = (d.next[player] || []).concat([aid])
}
// A squad stands: its kind, chosen the first time and kept. '': an ordinary one
function cwKind(d, squad, owner) {
  if (d.squads[squad] === undefined) {
    let list = d.next[owner] || []
    d.squads[squad] = list.length ? list[0] : ''
    if (list.length > 1) d.next[owner] = list.slice(1)
    else delete d.next[owner]
  }
  return d.squads[squad]
}
// What the warehouse sends to a front: only what is missing there and not yet in the hands of the player
function cwShip(d, colony, need, have, held, stock, citizens) {
  const out = {}
  Object.keys(need).forEach(k => {
    let n = Math.min(need[k] - have[k] - (held[k] || 0), cwSpare(d, colony, k, stock[k] || 0, citizens))
    if (n > 0) out[k] = n
  })
  return out
}

// ---------- the wounded ----------
const cwFall = (d, owner) => { d.fell[owner] = (d.fell[owner] || 0) + 1 }
// A dressing put a soldier back in the line: no longer one of the fallen
const cwUnfall = (d, owner) => { if (d.fell[owner] > 1) d.fell[owner]--; else delete d.fell[owner] }
const cwWounded = (fallen, surgeons) => Math.min(CW_WOUNDED, Math.floor(fallen * (surgeons ? CW_SURGEONS : CW_SAVED)[0] / (surgeons ? CW_SURGEONS : CW_SAVED)[1]))
// The battle is over. at: { x, z } of the depot. Gives { player: wounded who wait there }
function cwAfter(d, at, day) {
  const out = {}, better = cwHas(d, 'surgeons')
  Object.keys(d.fell).forEach(id => {
    let n = cwWounded(d.fell[id], better)
    if (n > 0) { d.hurt[id] = { op: d.op, n: n, x: at.x, z: at.z, until: day + CW_WAIT, walking: false }; out[id] = n }
  })
  d.fell = {}
  return out
}
const cwHurt = (d, player, day) => { const h = d.hurt[player]; return h && h.n > 0 && day <= h.until ? h : null }
const cwBeds = (d, colony, level) => Math.max(0, level * CW_BEDS - (d.beds[colony] || []).reduce((n, b) => n + b.n, 0))
// n of them go to bed; stock pays the care. Gives how many lie down
function cwHeal(d, player, colony, near, level, stock, day) {
  const h = cwHurt(d, player, day)
  if (!h || !h.walking) return 0
  const n = Math.min(h.n, near, cwBeds(d, colony, level), Math.floor((stock.bread || 0) / CW_CARE.bread), Math.floor((stock.water || 0) / CW_CARE.water))
  if (n <= 0) return 0
  h.n -= n
  if (!h.n) delete d.hurt[player]
  d.beds[colony] = (d.beds[colony] || []).concat([{ n: n, ready: day + (d.last[colony] ? CW_ORDERS[d.last[colony]].heal : CW_HEAL) }])
  return n
}
// A new cycle counts the days of the war from 0 again: what waits for a day keeps the time it had left
function cwRestart(d, day) {
  Object.keys(d.hurt).forEach(id => { d.hurt[id].until -= day })
  Object.keys(d.marks).forEach(key => { d.marks[key].until -= day })
  Object.keys(d.beds).forEach(key => d.beds[key].forEach(b => { b.ready -= day }))
  return d
}
// All who walk with the player go back to their families: nothing comes back to the war
function cwHome(d, player, near, day) {
  const h = cwHurt(d, player, day)
  if (!h || !h.walking || near <= 0) return 0
  delete d.hurt[player]
  return Math.min(h.n, near)
}
// The healed leave their beds. Gives the muster orders ready to be taken
function cwRise(d, colony, day) {
  const beds = d.beds[colony] || []
  beds.filter(b => b.ready <= day).forEach(b => { d.well[colony] = (d.well[colony] || 0) + b.n })
  d.beds[colony] = beds.filter(b => b.ready > day)
  return Math.floor((d.well[colony] || 0) / CW_ORDER_MEN)
}
function cwRecall(d, colony, day) {
  const n = cwRise(d, colony, day)
  if (n > 0) d.well[colony] -= n * CW_ORDER_MEN
  return n
}
