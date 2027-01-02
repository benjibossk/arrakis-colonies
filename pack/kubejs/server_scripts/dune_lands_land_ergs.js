// priority: -1
// The Southern Ergs. No wheels hold here: what comes, comes by the air or on a worm. And the storm keeps its hour: strike
// before it, inside it, or after it. The hour comes back every day of the world (20 minutes), so nobody is shut out.
// The storm is the storm of Arrakis (dune_storms.js). The books put the Fremen south; these rules are ours.
const ERG_DAY = 1200, ERG_STORM = 180, ERG_WINDOW = 240, ERG_EARLY = 150, ERG_SOON = 90 // seconds
const ERG_WAVE = 4, ERG_WAVES_EVERY = 30, ERG_DROP = 12 // men, seconds, solari
// ---------- the rules ----------
// hour: ticks of the day when the storm breaks; now: the daytime of the world. Seconds until the next one
const landsErgTo = (hour, now) => (((hour - now) % 24000 + 24000) % 24000) / 20
const landsErgSince = (hour, now) => (ERG_DAY - landsErgTo(hour, now)) % ERG_DAY
const landsErgFoes = op => op.plan == 'after' ? (op.fact == 'dug' ? landsSize(op, 18) : Math.min(ERG_WAVE + op.n, landsSize(op, 16))) : landsSize(op, op.plan == 'before' ? (op.fact == 'dug' ? 12 : 14) : 10) // who digs does not stand guard
// '' or why the fight cannot begin at this hour: 'soon' (wait for the storm), 'late' (too close), 'buried' (wait for the calm)
function landsErgWhen(op, now) {
  const to = landsErgTo(op.erg.hour, now), since = landsErgSince(op.erg.hour, now)
  if (op.plan == 'before') return since < ERG_STORM || to < ERG_SOON ? 'late' : ''
  if (op.plan == 'inside') return to <= ERG_SOON || since < 60 ? '' : 'soon'
  return since >= ERG_STORM && since < ERG_STORM + ERG_WINDOW ? '' : 'buried'
}
function landsErgStart(op, now) {
  const e = op.erg, to = landsErgTo(e.hour, now), since = landsErgSince(e.hour, now)
  e.left = 0
  e.wait = 0
  if (op.plan == 'before') e.wait = Math.max(60, Math.round(to) - (op.fact == 'early' ? ERG_EARLY : 0))
  if (op.plan == 'inside') {
    e.wait = since < 60 ? 0 : Math.round(to)
    e.left = since < 60 ? Math.round(ERG_STORM - since) : ERG_STORM
  }
  e.more = op.plan == 'after' && op.fact != 'dug' ? Math.max(0, landsSize(op, 16) - landsErgFoes(op)) : 0
  e.next = ERG_WAVES_EVERY
}
// Gives: storm (it breaks), late (before: it came first), passed (inside: it is over), wave (a: men), back, won, lost
function landsErgStep(op, x) {
  const out = [], e = op.erg
  if (landsWildAway(op, x, out)) return out
  if (op.foes <= 0 && !e.more) return [{ what: 'won' }]
  if (op.t >= LANDS_LIMIT) return [{ what: 'lost' }]
  let missed = ''
  if (op.plan == 'before' && --e.wait <= 0) missed = 'late'
  if (op.plan == 'inside') {
    if (e.wait > 0) { if (--e.wait == 0) out.push({ what: 'storm' }) }
    else if (--e.left <= 0) missed = 'passed'
  }
  if (op.plan == 'after' && e.more > 0 && (--e.next <= 0 || op.foes <= 0)) {
    let n = Math.min(e.more, ERG_WAVE)
    e.more -= n
    e.next = ERG_WAVES_EVERY
    op.foes += n
    out.push({ what: 'wave', a: n })
  }
  if (missed) {
    // the fight is broken off; twice, and they are too many to come again
    if (++e.missed >= 2) return out.concat([{ what: 'lost' }])
    landsBack(op)
    out.push({ what: missed })
  }
  return out
}

// ---------- the game side ----------
const landsErgNow = s => Number(s.overworld().dayTime())
// what sinks has wheels: the gliding craft pass, the van of the id groundcar too
const ERG_WHEELS = ['dune_vehicles:buggy', 'dune_vehicles:sandbike']
function landsErgSecond(s, op, near) {
  near.forEach(p => {
    if (p.vehicle && ERG_WHEELS.indexOf(String(p.vehicle.type)) >= 0) {
      frontRun(s, `ride ${p.username} dismount`)
      p.tell(TR('lnd.erg.bog').color('red'))
    }
  })
  if (op.state != 'fight') return
  const e = op.erg, events = landsErgStep(op, { near: near.length })
  events.forEach(ev => {
    // the storm of Arrakis itself, unless one is already blowing or announced
    if (ev.what == 'storm') landsErgBlow(s)
    landsWildTell(s, op, ev, near)
  })
  if (landsGet(s).ops[op.house] !== op || op.state != 'fight') return
  if (op.plan == 'inside' && !e.wait) {
    if (e.left == ERG_STORM) landsErgBlow(s)
    // a great one in the hidden fact: it hurts twice
    if (op.fact == 'great' && e.left % 5 == 0) near.forEach(p => { if (!p.isCreative() && landsErgOpen(p)) p.attack(2) })
  }
  landsWildStuck(s, op, near)
}
const landsErgOpen = p => typeof stormExposed == 'function' && stormExposed(p)
function landsErgBlow(s) {
  const d = s.persistentData
  if (typeof stormStart != 'function' || d.getInt('storm_left') > 0 || d.getInt('storm_warn') > 0) return
  d.putBoolean('storm_great', false)
  stormStart(s)
}
// The men and the stores come down where the camp is: from the air or from the back of a worm, or else a Fremen rider is paid
function landsErgDrop(s, p) {
  const op = landsMine(s, p)
  if (!op || op.land != 'southern_ergs' || op.state != 'work' || !op.plan) return landsNo(p, 'none')
  if (op.erg.dropped) return landsNo(p, 'none')
  const ride = p.vehicle ? String(p.vehicle.type) : '', free = ride == 'dune_vehicles:ornithopter' || ride.indexOf('dune_worms:') == 0 || wkpAboard(p) != null
  if (!free) {
    if (dvCount(p, 'dune:solari') < ERG_DROP) { p.tell(TR('lnd.no.short', ERG_DROP, TR('lnd.need.solari')).color('red')); return false }
    dvTake(p, 'dune:solari', ERG_DROP, 'lands_land_ergs')
    landsSpent(op, p, ERG_DROP)
  }
  op.erg.dropped = true
  landsPut(s)
  landsTell(s, op.house, TR(free ? 'lnd.erg.dropped' : 'lnd.erg.rider', String(p.username)).color('gold'))
  return true
}

landsLand('southern_ergs', {
  prefix: 'lnd.erg', plans: ['before', 'inside', 'after'], facts: ['early', 'great', 'dug'], neighbour: 'habbanya',
  price: { before: { order: 2 }, inside: { sheet: 8 }, after: { water: 8 } }, held: { before: 10, inside: 8, after: 12 }, line: 8, more: 0.08,
  opened: (op, rnd) => { op.erg = { hour: Math.floor(rnd() * 24) * 1000, wait: 0, left: 0, more: 0, next: 0, missed: 0, dropped: false } },
  foes: landsErgFoes, spots: c => [landsAt(c, 0, 0), landsAt(c, 30, 0)], ways: s => [[s[0], s[1], true]],
  standing: op => Math.min(12, 8 + op.n), alive: op => Math.min(14, 8 + op.n),
  begin: (s, p, op) => {
    if (!op.erg.dropped) return TR('lnd.erg.nodrop')
    const now = landsErgNow(s), why = landsErgWhen(op, now)
    if (why) return TR('lnd.erg.' + why, Math.ceil(landsErgTo(op.erg.hour, now) / 60))
    op.foes = landsErgFoes(op)
    landsErgStart(op, now)
    return null
  },
  second: (s, op, near) => landsErgSecond(s, op, near),
  state: (p, op) => p.tell(TR('lnd.erg.state', Math.ceil(landsErgTo(op.erg.hour, landsErgNow(p.server)) / 60)).color('aqua')),
  after: (op, add) => {
    if (op.state != 'work') return
    if (!op.erg.dropped) add('erg_drop', 'aqua', 'drop', ERG_DROP)
    else add('wild_begin', 'gold', 'begin')
  },
  commands: { begin: (s, p) => landsWildBegin(s, p), drop: (s, p) => landsErgDrop(s, p) }
})
