// priority: 1
// The early shuttle: its plan is bought from the chief of the smugglers, in as many payments as the team wants.
// Pure: no game call. tools/test_shuttle.js runs it under node. The game: dune_shuttle.js. Prices: docs/BALANCE.md.
//   st.open[id] = { price, size, party, got, paid: { uuid: n } }   a purchase under way; the price never moves after the first payment
//   st.made[party] = plans already handed over, st.n = last purchase opened
const SHT = { rep: 25, solo: 700, full: 1700, team: 4, first: 50, steps: [50, 200] }

// One player 700, four or more 1 700, a third of the difference for each player in between
function shtPrice(size) {
  const n = Math.max(1, Math.min(SHT.team, Number(size) || 1))
  return Math.round(SHT.solo + (SHT.full - SHT.solo) * (n - 1) / (SHT.team - 1))
}

function shtNew() { return { n: 0, open: {}, made: {} } }

// who: { id, party, team: [uuids], rep, purse, room }, room false when the bag has no free slot. A purchase belongs to the team that began it. One begun alone carries
// the player's own id: it follows them into the team they join.
function shtDeal(st, who) {
  const keys = Object.keys(st.open)
  const at = party => keys.filter(k => st.open[k].party === party)[0]
  let found = at(who.party) || at(who.id)
  who.team.forEach(id => { if (!found) found = at(id) })
  return found || null
}
function shtMade(st, who) { return [who.party].concat(who.team).some(k => st.made[k] > 0) }

// What a player has put in, in every purchase: also the one of a team they left, or that is no more
function shtMine(st, id) {
  let n = 0
  Object.keys(st.open).forEach(k => { n += st.open[k].paid[id] || 0 })
  return n
}

function shtView(st, who) {
  const k = shtDeal(st, who), d = k ? st.open[k] : null
  const price = d ? d.price : shtPrice(who.team.length), got = d ? d.got : 0
  return { id: k ? Number(k) : st.n + 1, open: !!d, price: price, size: d ? d.size : who.team.length, got: got, left: price - got,
    mine: shtMine(st, who.id), made: shtMade(st, who), trusted: !!d || who.rep >= SHT.rep }
}

// The sums on the buttons: small ones, then all that is left or all that is carried
function shtSums(v, purse) {
  const all = Math.min(v.left, purse), low = v.open ? 1 : Math.min(SHT.first, v.left)
  if (all < low) return []
  return SHT.steps.filter(n => n < all).concat([all])
}

// id and got come from the button: one pressed twice, or older than another payment, takes nothing
function shtPay(st, who, id, got, amount) {
  const v = shtView(st, who)
  if (!v.trusted) return { why: 'refuse' }
  if (v.id !== Number(id) || v.got !== Number(got)) return { why: 'old' }
  const n = Math.min(Math.floor(Number(amount)), v.left, who.purse)
  if (!(n > 0) || (!v.open && n < Math.min(SHT.first, v.left))) return { why: 'poor' }
  if (v.got + n >= v.price && !who.room) return { why: 'full' }
  if (!v.open) {
    st.n = v.id
    st.open[v.id] = { price: v.price, size: v.size, party: who.party, got: 0, paid: {} }
  }
  const d = st.open[v.id]
  d.paid[who.id] = (d.paid[who.id] || 0) + n
  d.got += n
  const done = d.got >= d.price
  if (done) {
    st.made[d.party] = (st.made[d.party] || 0) + 1
    delete st.open[v.id]
  }
  return { take: n, got: d.got, price: d.price, done: done }
}

// A player takes back all they put in. A purchase with nothing left in it is forgotten, and so is its price
function shtBack(st, id) {
  let n = 0
  Object.keys(st.open).forEach(k => {
    let d = st.open[k], mine = d.paid[id] || 0
    if (!mine) return
    n += mine
    d.got -= mine
    delete d.paid[id]
    if (d.got <= 0) delete st.open[k]
  })
  return n
}
