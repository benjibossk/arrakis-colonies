// priority: 1
// The great battle: one engine for the title of a House and for a capital. Rules without a single game call, tested by
// tools/test_greatbattle.js. The game: dune_greatbattle.js. Texts: dune.gb.
// What is saved here is the truth. A soldier in the world is only a view of it, so a restart, an unloaded chunk or a
// player who leaves can neither copy nor lose anything.

const GB = {
  notice: 1,        // game days between the moment the challenged leader READS the challenge and the battle
  rest: 7,          // game days without a new battle for the same title or capital
  expire: 7,        // game days a called battle waits; after them nobody has won and every order is given back
  absent: 1200,     // seconds both leaders are connected and only one is ready: the other forfeits the title, nothing else
  flee: 60,         // seconds a connected leader may stay out of the field; longer is giving up
  long: 1800,       // seconds: a fight nobody wins in half an hour is nobody's
  near: 48,         // blocks: a leader this close may be ready
  field: 88,        // blocks: the field, around its middle
  camp: 30,         // blocks between the middle and each banner
  ring: 7,          // blocks around a banner where it is taken or held
  banner: 20,       // seconds of hold that take a banner
  shown: 24,        // soldiers of a side in the world at the same time, the others wait
  order: 3,         // soldiers of one muster order
  groups: 3,        // groups a leader places
  garrison: 24,     // soldiers of a capital that nobody holds...
  helper: 8,        // ...more for each friend of the attacker...
  garrisonMax: 48,  // ...and never more
  chief: 120,       // health of the officer who leads them
  share: 4,         // the loser pays one part in `share` of the solari of their towns
  far: [160, 260]   // blocks between a capital and the field: never inside the town
}
// The capitals a war can take: the structure, its world, the House that holds it until a player does. Sietch Tabr is never
// one of them. Castle Caladan is found by the name of its structure, whatever builds the town around it
const GB_CAPS = {
  arrakeen: { dim: 'dune:arrakis', house: 'atreides' },
  carthag: { dim: 'dune:arrakis', house: 'harkonnen' },
  caladan_keep: { dim: 'dune:caladan', house: 'atreides' },
  imperial_keep: { dim: 'dune:kaitain', house: 'corrino' }
}
const GB_ORDERS = ['follow', 'hold', 'attack', 'guard']
const gbNum = n => Number(n) || 0
const gbFoe = side => (side == 'a' ? 'b' : 'a')

// ---------- the save: { n, list: [battle], rest: {key: day}, caps: {cap: {id, name, house, day}}, where: {}, short: {} } ----------
function gbRead(raw) {
  let st = null
  try { st = JSON.parse(String(raw || '') || 'null') } catch (err) { st = null }
  if (!st || typeof st != 'object') st = {}
  return { n: gbNum(st.n), list: Array.isArray(st.list) ? st.list : [], rest: st.rest || {}, caps: st.caps || {}, where: st.where || {}, short: st.short || {} }
}
const gbWho = (x, house) => ({ id: String(x.id), name: String(x.name), house: house })
// why this battle cannot be declared: 'rest', 'busy', or ''. ids: the leaders, '' for a garrison
function gbWhy(st, key, day, ids) {
  if (st.list.some(b => b.key == key || ids.some(id => id && (b.a.id == id || b.b.id == id)))) return 'busy'
  if (st.rest[key] !== undefined && day < st.rest[key]) return 'rest'
  return ''
}
// q: { kind: 'title' | 'capital', key, h, cap, a: {id, name, house}, b: the same, id '' for a garrison }
function gbDeclare(st, q, day) {
  if (gbWhy(st, q.key, day, [q.a.id, q.b.id])) return null
  const side = () => ({ men: {}, order: Array.from([0, 1, 2]).map(() => ({ o: 'hold' })), ready: 0, flag: 0, out: 0, purse: 0 })
  const b = { id: ++st.n, kind: q.kind, key: q.key, h: q.h || '', cap: q.cap || '', a: q.a, b: q.b, day: day, seen: q.b.id ? null : day, state: 'notice',
    wait: 0, sec: 0, site: null, help: {}, chief: q.b.id ? 0 : GB.chief, side: { a: side(), b: side() } }
  st.list.push(b)
  return b
}
const gbOf = (st, id) => st.list.filter(b => b.a.id == id || b.b.id == id)[0] || null
const gbSide = (b, id) => (b.a.id == id ? 'a' : b.b.id && b.b.id == id ? 'b' : '')
const gbHelp = (b, id) => b.help[id] || null
// the challenged leader has read the news: the notice runs from here. null: not yet (a day may be 0, or less after a test)
const gbUnread = b => b.seen === null || b.seen === undefined
function gbSeen(b, id, day) {
  if (!gbUnread(b) || b.b.id != id) return false
  b.seen = day
  return true
}
// a clock set back frees everybody: no date of a battle or of a rest stays ahead of its time. -> how many were put right
function gbClock(st, day) {
  let n = 0
  st.list.forEach(b => {
    if (b.day > day) { b.day = day; n++ }
    if (!gbUnread(b) && b.seen > day) { b.seen = day; n++ }
  })
  Object.keys(st.rest).forEach(k => { if (st.rest[k] > day + GB.rest) { st.rest[k] = day + GB.rest; n++ } })
  Object.keys(st.short).forEach(h => { if (st.short[h] > day) { st.short[h] = day; n++ } })
  return n
}
// once a look: notice -> call -> expired. -> what changed
function gbDay(b, day) {
  if (gbUnread(b)) return day - b.day >= GB.notice + GB.expire ? 'expired' : ''
  if (b.state == 'notice' && day >= b.seen + GB.notice) { b.state = 'call'; return 'call' }
  if (b.state != 'notice' && day >= b.seen + GB.notice + GB.expire) return 'expired'
  return ''
}

// ---------- soldiers ----------
const gbCount = side => Object.keys(side.men).reduce((n, k) => n + side.men[k], 0)
function gbEnlist(b, side, kind, orders) {
  if (b.sec > 0 || b.state == 'fight' || b.side[side].ready || orders <= 0) return 0
  b.side[side].men[kind] = gbNum(b.side[side].men[kind]) + orders * GB.order
  return orders
}
function gbFell(b, side, kind) {
  const men = b.side[side].men
  if (!(men[kind] > 0)) return false
  men[kind]--
  if (!men[kind]) delete men[kind]
  return true
}
// what comes next out of the reserve: shown = { kind: soldiers of this side in the world }
function gbNext(b, side, shown) {
  const men = b.side[side].men, n = Object.keys(shown).reduce((t, k) => t + shown[k], 0)
  if (n >= GB.shown) return ''
  return Object.keys(men).filter(k => men[k] > gbNum(shown[k]))[0] || ''
}
// survivors go home as muster orders, an order begun is a whole one: never more orders than were given
function gbOrdersBack(side) {
  const out = {}
  Object.keys(side.men).forEach(k => { if (side.men[k] > 0) out[k] = Math.ceil(side.men[k] / GB.order) })
  return out
}
function gbGarrison(b, house, friends) {
  const n = Math.min(GB.garrisonMax, GB.garrison + GB.helper * friends)
  b.side.b.men = {}
  b.side.b.men[house] = n
  return n
}

// ---------- before the fight ----------
function gbReady(b, side) {
  if (b.state != 'call') return false
  b.side[side].ready = 1
  if (!b.b.id) b.side.b.ready = 1
  return true
}
// one second of a called battle. on: { a, b } connected. -> 'start', the side that forfeits, or ''
function gbCall(b, on) {
  if (b.state != 'call') return ''
  const a = !!b.side.a.ready, c = !!b.side.b.ready
  if (a && c) return on.a && (on.b || !b.b.id) ? 'start' : ''
  if (a != c && on.a && on.b && ++b.wait >= GB.absent) return a ? 'b' : 'a'
  return ''
}
function gbStart(b, purse) {
  b.state = 'fight'
  if (b.sec > 0) return       // a fight taken up again keeps its figures
  b.side.a.purse = Math.floor(gbNum(purse.a) / GB.share)
  b.side.b.purse = Math.floor(gbNum(purse.b) / GB.share)
}

// A leader left the game in the middle: the battle is called again with its figures, and waits for both. Nothing is lost
function gbHalt(b, day) {
  b.state = 'call'
  b.seen = day - GB.notice
  b.wait = 0
  Array.from(['a', 'b']).forEach(k => { b.side[k].ready = 0; b.side[k].out = 0 })
}
// who does not come back to a fight begun gives it up; before it, only the title or the capital is lost
const gbLate = b => (b.sec > 0 ? 'yield' : 'forfeit')

// ---------- the fight ----------
// one second. f: { on: {a, b}, away: {a, b}, ring: {a: {own, foe}, b: {own, foe}} }. A leader who is not connected stops
// everything: no banner moves, no clock runs. -> { side, why } of the loser, or null
function gbSecond(b, f) {
  b.paused = f.on.a && (f.on.b || !b.b.id) ? 0 : 1
  if (b.paused) return null
  b.sec++
  let end = null
  Array.from(['a', 'b']).forEach(k => {
    const side = b.side[k], r = f.ring[k]
    side.out = f.away[k] ? side.out + 1 : 0
    side.flag = Math.max(0, Math.min(GB.banner, side.flag + (r.foe > r.own ? 1 : -1)))
    if (!end && side.out >= GB.flee) end = { side: k, why: 'yield' }
    if (!end && side.flag >= GB.banner) end = { side: k, why: 'banner' }
  })
  if (!end && b.sec >= GB.long) end = { side: '', why: 'void' }
  return end
}

// ---------- the end ----------
// why: 'fallen', 'banner', 'yield', 'forfeit'; side '' (or 'void'): nobody won, nothing is lost.
// The title and a capital follow the result. Only the title costs the gear worn and the quarter of the purse.
function gbResult(b, side, why) {
  const out = { kind: b.kind, why: why, winner: '', loser: '', gear: false, pay: 0, back: { a: {}, b: {} } }
  if (!side || why == 'void' || why == 'withdraw') {
    out.why = 'void'
    Array.from(['a', 'b']).forEach(k => { if (b[k].id) out.back[k] = gbOrdersBack(b.side[k]) })
    return out
  }
  const won = gbFoe(side), fought = why != 'forfeit'
  out.loser = side
  out.winner = won
  if (b[won].id) out.back[won] = gbOrdersBack(b.side[won])
  if (!fought && b[side].id) out.back[side] = gbOrdersBack(b.side[side])
  if (b.kind == 'title' && fought) {
    out.gear = why != 'yield'
    out.pay = b.side[side].purse
  }
  return out
}
// The battle leaves the list: a second end finds nothing. -> the result, or null
function gbClose(st, id, side, why, day) {
  const b = st.list.filter(x => x.id == id)[0]
  if (!b) return null
  const out = gbResult(b, side, why)
  st.list = st.list.filter(x => x.id != id)
  if (out.winner) st.rest[b.key] = day + GB.rest
  else if (why == 'withdraw') st.rest[b.key] = day + 1
  if (out.winner && b.kind == 'capital' && out.winner == 'a') st.caps[b.cap] = { id: b.a.id, name: b.a.name, house: b.a.house, day: day }
  // the title of a House goes with the capital its head held
  if (out.winner && b.kind == 'title') gbCapsOf(st, b[out.loser].id).forEach(c => { st.caps[c] = Object.assign(gbWho(b[out.winner], b.h), { day: day }) })
  return out
}

// ---------- capitals ----------
const gbCapsOf = (st, id) => Object.keys(st.caps).filter(c => GB_CAPS[c] && st.caps[c].id == id)
const gbCapHouse = (st, cap) => (st.caps[cap] ? st.caps[cap].house : GB_CAPS[cap].house)
// why this player cannot make war for a capital; 'own': their own House or a friend holds it
function gbNoWar(st, cap, who, team, day) {
  if (!GB_CAPS[cap] || !who.house) return 'house'
  const held = st.caps[cap]
  if (gbCapHouse(st, cap) == who.house || (held && team.indexOf(held.id) >= 0)) return 'own'
  return gbWhy(st, 'cap:' + cap, day, [who.id, held ? held.id : ''])
}
// Who left the House that took it keeps nothing of it. sworn(id): their House now, '' when nobody knows
function gbPurge(st, sworn) {
  const gone = Object.keys(st.caps).filter(c => { const h = sworn(st.caps[c].id); return !!h && h != st.caps[c].house })
  gone.forEach(c => { delete st.caps[c] })
  return gone.length
}

// ---------- who may hurt whom ----------
// by, v: { soldier: side } or { player: id } or {}. null: not our affair. Only the two leaders strike each other;
// friends and soldiers of a side never hurt their own, and who did not accept is neither struck nor strikes.
function gbMayHurt(b, by, v) {
  if (!b || b.state != 'fight') return by.soldier || v.soldier ? false : null
  const role = x => (x.soldier ? { side: x.soldier, k: 's' } : !x.player ? null : gbSide(b, x.player) ? { side: gbSide(b, x.player), k: 'l' } :
    gbHelp(b, x.player) ? { side: gbHelp(b, x.player).side, k: gbHelp(b, x.player).out ? 'o' : 'h' } : { side: '', k: 'x' })
  const p = role(by), q = role(v)
  if (!p || !q) return p && p.k == 's' ? false : null              // the world: a worm, a wild beast
  if (p.k == 'x' && q.k == 'x') return null
  if (p.k == 'x' || q.k == 'x' || p.k == 'o' || q.k == 'o' || p.side == q.side) return false
  if (b.paused) return false
  return p.k == 's' || q.k == 's' || (p.k == 'l' && q.k == 'l')
}
// a friend walks in by a button, before or during the fight; a leader never
function gbJoin(b, side, who) {
  if (b.state == 'notice' || gbSide(b, who.id) || b.help[who.id]) return false
  b.help[who.id] = { name: who.name, side: side, out: 0 }
  return true
}
