// priority: 1
// The call of the banners, pure rules: no game object here (tools/test_banners.js).
// Before a great battle the war chief has the signal fires lit; colonies and villages that trust the team send a
// company each. They arrive one after another and feed the reserve of the battle: more banners mean more reliefs,
// never more soldiers in the field. The common food is eaten in battle time only. The game is in dune_banners.js.

const LVB_FIRST = 60, LVB_NEXT = 90           // seconds, with the team online, before a company reaches the camp
const LVB_COLONY = [0, 6, 8, 9, 10, 12]       // soldiers by barracks level
const LVB_COLONY_RATIONS = 24, LVB_VILLAGE_RATIONS = 10
const LVB_LED = 12, LVB_HIGH = 70, LVB_TRUST = 40   // a village: led by the team, or its standing for the team
const LVB_REST = 3                            // war days a village rests after its company has fought
const LVB_MEAL = 120                          // seconds of battle a company lives on one ration
const LVB_FAMINE = 600, LVB_MEND = 1200       // seconds from full cohesion to none, and back
const LVB_GOING = 120                         // seconds between two companies that leave
const LVB_RELIEF = 0.25                         // reliefs of a battle, as a share of the soldiers a levy can raise

const lvbColonySize = level => LVB_COLONY[Math.max(0, Math.min(LVB_COLONY.length - 1, level || 0))]
const lvbVillageSize = (led, standing) => (led ? LVB_LED : standing >= LVB_HIGH ? 10 : standing >= LVB_TRUST ? 8 : 0)
const lvbRested = (rest, key, day) => rest[key] === undefined || day >= rest[key] + LVB_REST
const lvbRestLeft = (rest, key, day) => (lvbRested(rest, key, day) ? 0 : rest[key] + LVB_REST - day)

function lvbNew(house, team) {
  return { house: house, team: team, clock: 0, food: 0, coh: 100, part: 0, seen: 0, fight: false, companies: [], gone: [], relief: 0 }
}
const lvbHas = (h, from) => h.companies.some(c => c.from == from) || h.gone.some(c => c.from == from)
const lvbHere = h => h.companies.filter(c => c.here)
const lvbSoldiers = h => lvbHere(h).reduce((n, c) => n + c.left, 0)

// A company takes the road: the first after LVB_FIRST, each next one LVB_NEXT after the one before
function lvbCall(h, from, name, size, rations) {
  if (size <= 0 || lvbHas(h, from)) return null
  const last = h.companies.reduce((m, c) => Math.max(m, c.eta), 0)
  const c = { from: from, name: name, size: size, left: size, sent: 0, counted: 0, rations: rations, here: false,
    eta: h.companies.length ? Math.max(last, h.clock) + LVB_NEXT : h.clock + LVB_FIRST }
  h.companies.push(c)
  return c
}
// dt seconds with the team online: the companies on the road come closer. Returns those that have just arrived.
function lvbClock(h, dt) {
  h.clock += dt
  const out = h.companies.filter(c => !c.here && c.eta <= h.clock)
  out.forEach(c => { c.here = true; h.food += c.rations })
  return out
}

// ---------- in battle ----------
// A company goes home with its share of the soldiers it sent that are still alive (those of the battle, on the
// whole): from those waiting behind first, then from the lines. Those a player leads stay with the player.
function lvbLeave(h, b, c) {
  if (b && c.sent) {
    let share = Math.floor(c.sent * battleArmy(b) / Math.max(1, b.army))
    let free = b.companies.filter(x => !x.owner && x.n > 0)
    let back = 0
    free.filter(x => x.sector == BATTLE_RESERVE).concat(free.filter(x => x.sector != BATTLE_RESERVE)).forEach(x => {
      let k = Math.min(x.n, share - back)
      x.n -= k
      back += k
    })
    b.army -= back
    b.raised = Math.max(0, b.raised - Math.min(back, c.counted))
  }
  h.companies = h.companies.filter(x => x !== c)
  h.gone.push({ from: c.from, sent: c.sent })
}
// dt seconds of battle: the companies at the camp eat; without food they lose heart and leave one by one,
// the last arrived first. Returns { hungry: the food has just run out, left: the company that goes, or null }.
function lvbEat(h, b, dt) {
  const out = { hungry: false, left: null }, here = lvbHere(h)
  if (dt <= 0 || !here.length) return out
  const had = h.food
  h.food = Math.max(0, h.food - here.length * dt / LVB_MEAL)
  if (h.food > 0) {
    h.coh = Math.min(100, h.coh + dt * 100 / LVB_MEND)
    h.part = 0
    return out
  }
  out.hungry = had > 0
  h.coh = Math.max(0, h.coh - dt * 100 / LVB_FAMINE)
  if (h.coh > 0) return out
  h.part -= dt
  if (h.part <= 0) {
    out.left = here.reduce((a, c) => (c.eta > a.eta ? c : a))
    lvbLeave(h, b, out.left)
    h.part = LVB_GOING
  }
  return out
}
// One company portion joins the reserve of the battle, never above the army of the battle (t.army soldiers at once).
// First as companies raised (they make the soldiers hit harder), up to what a levy could give; then as reliefs,
// only while the reserve is thin, and no more than that again. Returns how many joined.
function lvbFeed(h, b) {
  const t = battleScale(b.n), room = t.army - battleArmy(b)
  const c = lvbHere(h).filter(x => x.left > 0)[0]
  if (!c || room <= 0 || b.result) return 0
  const raise = t.raise - b.raised, relief = Math.floor(t.raise * LVB_RELIEF) - h.relief
  let n = 0
  if (raise > 0) {
    n = Math.min(c.left, room, raise, BATTLE_COMPANY)
    battleRaise(b, n)
    c.counted += n
  } else if (battleReserve(b) < BATTLE_COMPANY && relief > 0) {
    n = Math.min(c.left, room, relief, BATTLE_COMPANY)
    battleRaise(b, n)
    b.raised -= n
    h.relief += n
  }
  c.left -= n
  c.sent += n
  return n
}
// The villages whose company has fought: they rest
const lvbFought = h => h.companies.concat(h.gone).filter(c => c.sent > 0 && c.from.indexOf('v:') == 0).map(c => c.from.slice(2))

// The floor nearest to the height of the camp: under an arch, the top of the relief is out of sight.
// blocked(y): something solid at that height; top: the height to keep when no floor is near
function lvbFloor(camp, top, blocked) {
  for (let i = 0; i <= 16; i++) {
    let y = camp + (i % 2 ? (i + 1) / 2 : -i / 2)
    if (y <= top && blocked(y - 1) && !blocked(y) && !blocked(y + 1)) return y
  }
  return top
}
