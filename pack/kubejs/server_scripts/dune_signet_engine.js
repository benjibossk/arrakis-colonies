// Seal rings and sealed orders: the rules, without the game (tools/test_signet.js). In game: dune_signet.js.
// The registry is the only truth: a ring is a number given to one player, an order a number given once.
const SGN_KINDS = ['guard', 'report', 'order', 'siege']
const SGN_LIFE = 24000 // ticks an order holds: one day of the world
// the story step that gives each House its seal (dune_story.js)
const SGN_STORY = { atreides: 'betrayal', harkonnen: 'baron', corrino: 'fenring', smugglers: 'staban', bene_gesserit: 'mohiam', fremen: 'amtal' }

const sgnState = raw => {
  let o = null
  try { o = JSON.parse(String(raw || '')) } catch (err) { o = null }
  if (!o || typeof o != 'object') o = {}
  return { n: Number(o.n) || 0, orders: o.orders || {}, rings: o.rings || {} }
}
// a new ring makes the older ones of the same player dead metal
function sgnIssue(reg, id, house) {
  const serial = reg.rings[id] ? reg.rings[id].serial + 1 : 1
  reg.rings[id] = { serial: serial, h: house }
  return serial
}
// ring: { o: owner, n: serial, h: House of the ring }; user: { id, h }
function sgnRingOk(reg, ring, user) {
  const held = reg.rings[user.id]
  return !!ring && !!held && ring.o === user.id && ring.n === held.serial && ring.h === held.h && ring.h === user.h
}
// drops the orders whose day is over
function sgnPurge(reg, now) {
  Object.keys(reg.orders).forEach(k => { if (now >= reg.orders[k].until) delete reg.orders[k] })
  return reg
}
// takes back the open orders of one issuer (all of them, or those of one kind); how many
function sgnRevoke(reg, by, kind) {
  const mine = Object.keys(reg.orders).filter(k => reg.orders[k].by === by && (!kind || reg.orders[k].kind === kind))
  mine.forEach(k => { delete reg.orders[k] })
  return mine.length
}
// one open order of each kind for each issuer; the number is never used twice
function sgnAdd(reg, rec) {
  sgnRevoke(reg, rec.by, rec.kind)
  reg.n++
  reg.orders[String(reg.n)] = rec
  return reg.n
}
// '' when this player may use this order, else why not. byHouse: the House the issuer is sworn to today
function sgnRefuseUse(rec, user, byHouse, now) {
  if (!rec) return 'void'
  if (now >= rec.until) return 'expired'
  if (user.id === rec.by) return 'self'
  if (user.h !== rec.h) return 'house'
  if (byHouse !== rec.h) return 'defected'
  if (rec.to) return rec.to === user.id ? 'used' : 'void'
  return ''
}
// the siege order this player carries, if it still holds; holder: who holds the siege now
function sgnSiegeOrder(reg, user, holder, houseOf, now) {
  const k = Object.keys(reg.orders).filter(n => {
    const r = reg.orders[n]
    return r.kind === 'siege' && r.to === user.id && r.by === holder && now < r.until && r.h === user.h && houseOf(r.by) === r.h
  })[0]
  return k ? reg.orders[k] : null
}
