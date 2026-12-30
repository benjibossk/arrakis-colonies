// priority: 1
// Supports called in battle, pure rules: no game object here (tools/test_appuis.js). The game is in dune_appuis.js.
// One reserve for all who fight at the depots, in goods made by the war lines (dune_wargoods_engine.js). A support is
// paid when it is asked for, announced, and lands after its delay. What does not land is given back, once.
// All times are in seconds of the world.

const APU_KINDS = ['mortar', 'water', 'smoke', 'flare']
// per: goods for one support; max: supports the quartermaster can hold; delay: from the call to the effect;
// wait: before the same support again; r: blocks around the mark; last: how long the effect stays
const APU = {
  mortar: { item: 'dune:wg_mortar', per: 1, max: 4, delay: 6, wait: 60, r: 7, last: 0, color: 'red' },
  water: { item: 'legendarysurvivaloverhaul:purified_water_bottle', per: 6, max: 4, delay: 4, wait: 60, r: 8, last: 0, color: 'aqua' },
  smoke: { item: 'dune:wg_smoke', per: 2, max: 4, delay: 3, wait: 50, r: 8, last: 20, color: 'white' },
  flare: { item: 'dune:wg_flare', per: 2, max: 4, delay: 2, wait: 40, r: 28, last: 20, color: 'yellow' }
}
const APU_REST = 10                 // after any support, before the next one
const APU_REACH = 200               // from the depot of an operation to the mark
const APU_SHELLS = [[0, 0], [3, 1], [-2, -3]]   // one a second, around the mark
const APU_HEAL = 10                 // health given back to a soldier
const APU_DRINK = 8                 // thirst given back to a player
const APU_MEND = 2                  // wounded who stand up again in the sector of a great battle
const APU_SCREEN = 2                // steps of a great battle a smoke screen covers a sector

const apuWhole = v => typeof v == 'number' && isFinite(v) && v > 0 ? Math.floor(v) : 0
const apuKindOf = item => APU_KINDS.filter(k => APU[k].item == item)[0] || ''
function apuGoods(from) {
  const out = {}
  APU_KINDS.forEach(k => { out[k] = apuWhole((from || {})[k]) })
  return out
}
// ask: the support on its way; next, waits: when the next one may be called; spent: what the battle `key` has used
function apuFix(raw) {
  const o = raw || {}, a = o.ask
  return {
    goods: apuGoods(o.goods), next: apuWhole(o.next), waits: apuGoods(o.waits),
    ask: a && APU[a.kind] && isFinite(a.x) && isFinite(a.z) && isFinite(a.due) ? a : null,
    spent: { key: String((o.spent || {}).key || ''), goods: apuGoods((o.spent || {}).goods) }
  }
}
const apuShots = (st, kind) => Math.floor(st.goods[kind] / APU[kind].per)
const apuRoom = (st, kind) => Math.max(0, APU[kind].per * APU[kind].max - st.goods[kind])
// Returns how many goods the quartermaster takes
function apuStore(st, kind, n) {
  const take = Math.min(apuWhole(n), apuRoom(st, kind))
  st.goods[kind] += take
  return take
}
// seconds before this support may be called. A clock set back must not close them for ever
function apuLeft(st, kind, now) {
  const left = Math.max(Math.min(st.next - now, APU_REST), Math.min(st.waits[kind] - now, APU[kind].wait))
  return Math.max(0, left)
}
// The accounts of one battle: a new one starts from nothing
function apuBattle(st, key) {
  if (st.spent.key == key) return false
  st.spent = { key: key, goods: apuGoods(null) }
  return true
}
// q: { kind, x, z, by, key }. Returns '' when it is on its way and paid, else why not
function apuAsk(st, q, now) {
  const A = APU[q.kind]
  if (!A) return 'none'
  if (st.ask) return 'busy'
  if (apuShots(st, q.kind) < 1) return 'empty'
  if (apuLeft(st, q.kind, now) > 0) return 'wait'
  apuBattle(st, q.key)
  st.goods[q.kind] -= A.per
  st.spent.goods[q.kind] += A.per
  st.ask = { kind: q.kind, x: q.x, z: q.z, by: q.by, key: q.key, due: now + A.delay }
  return ''
}
// The support that lands now, or null. It is no longer on its way after this
function apuLand(st, now) {
  const a = st.ask
  if (!a || now < a.due && a.due - now <= APU[a.kind].delay) return null
  st.ask = null
  st.next = now + APU_REST
  st.waits[a.kind] = now + APU[a.kind].wait
  return a
}
// The support on its way does not land: its goods come back, even above what the quartermaster holds
function apuBack(st) {
  const a = st.ask
  if (!a) return ''
  st.ask = null
  st.goods[a.kind] += APU[a.kind].per
  if (st.spent.key == a.key) st.spent.goods[a.kind] = Math.max(0, st.spent.goods[a.kind] - APU[a.kind].per)
  return a.kind
}
// The battle is fought again from its beginning: all it has used comes back. Returns whether something did
function apuRewind(st) {
  let some = !!apuBack(st)
  APU_KINDS.forEach(k => { if (st.spent.goods[k]) { st.goods[k] += st.spent.goods[k]; some = true } })
  st.spent = { key: '', goods: apuGoods(null) }
  st.next = 0
  st.waits = apuGoods(null)
  return some
}
