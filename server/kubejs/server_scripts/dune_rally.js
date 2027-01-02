// The great rally: a village that trusts a team is asked for one role, from the chief of the village in person.
// Rules and numbers in dune_rally_engine.js; the villages in dune_villages.js, the banners in dune_banners.js, the
// green desert in dune_green.js. Players: the buttons on the card of a village, and the counsel for the whole rally.
//   /dune_rally on, off, state, reset, day <n>   op: the last one makes the villages work n days more

const RLY_COLOR = { spice: 'gold', war: 'red', green: 'green', fields: 'yellow' }
const rlyMem = { raw: null, st: null }
// asked very often by the green desert: read again only when it has changed
function rlyLoad(s) {
  const raw = String(s.persistentData.getString('dune_rally'))
  if (raw !== rlyMem.raw) { rlyMem.raw = raw; rlyMem.st = rlyRead(raw) }
  return rlyMem.st
}
function rlySave(s, st) { s.persistentData.putString('dune_rally', JSON.stringify(st)) }
const rlyOn = s => rlyLoad(s).open
const rlyNo = (p, why, a) => { p.tell(TR('rly.no.' + why, a).color('yellow')); return false }

// the villages where the team counts: it leads them, or they trust it
function rlyTrusted(s, team) {
  return vilLoad(s).list.filter(v => v.chief && team.indexOf(v.chief) >= 0 || vilTeam(v, team) >= RLY.trust).map(v => v.k)
}
const rlyTeamStep = (s, team) => rlyStep(rlyCount(rlyLoad(s), rlyTrusted(s, team)))
function rlyWhat(s, p, v) {
  return { dim: v.dim, x: v.x, z: v.z, chief: v.chief, team: planTeam(p), sum: id => vilOwn(v, id), day: vilDay(s) }
}

// ---------- the other parts of the game ask ----------
const rlyGreen = (s, x, z) => (rlyOn(s) ? rlyGreenAt(rlyLoad(s), x, z) : 0)                          // dune_green.js
const rlyCompany = (s, k, size, team) => (rlyOn(s) ? rlyMen(rlyLoad(s), k, size, rlyTeamStep(s, team)) : size)   // dune_banners.js
const rlySooner = (s, k) => (rlyOn(s) ? rlyRest(rlyLoad(s), k) : 0)                                   // dune_banners.js

// ---------- the card of a village (dune_villages.js) ----------
function rlyVillage(s, p, h) {
  if (!rlyOn(s) || !vilAwake(h.v, vilEra(s))) return
  const st = rlyLoad(s), w = rlyWhat(s, p, h.v), k = h.v.k, now = rlyRole(st, k)
  if (now) p.tell(TR('rly.now', TR('rly.role.' + now)).color(RLY_COLOR[now]))
  const may = rlyRoles(w.dim).filter(r => rlyRefuse(st, k, r, w) == '')
  if (may.length) {
    p.tell(TR('rly.ask').color('white'))
    may.forEach(r => {
      p.tell(TR('rly.does.' + r).color('gray'))
      dvTellraw(s, p, ['  ', dvButton('rly.b.' + r, RLY_COLOR[r], '/dune_rally ' + r)])
    })
  }
  if (rlyTrusted(s, w.team).indexOf(k) >= 0 && rlyOwed(st, k, w.team, w.day, rlyTeamStep(s, w.team)).length) dvTellraw(s, p, ['  ', dvButton('rly.b.take', 'gold', '/dune_rally take')])
}
// the village the player stands in, awake and open to them, or null with the reason told
function rlyHere(s, p) {
  if (!rlyOn(s)) return rlyNo(p, 'closed') || null
  const h = vilHere(p)
  if (!h) return null
  if (!vilGuest(p, h.v)) return vilNo(p, vilWord(h.v, 'side')) || null
  if (!vilAwake(h.v, vilEra(s))) return vilNo(p, 'no.era') || null
  vilSave(s, h.st)
  return h
}
function rlyAsk(s, p, role) {
  const h = rlyHere(s, p)
  if (!h) return
  const st = rlyLoad(s), w = rlyWhat(s, p, h.v), k = h.v.k, why = rlyRefuse(st, k, role, w)
  if (why) return rlyNo(p, why, why == 'soon' ? rlySoon(st, k, w.day) : RLY.trust)
  const before = rlyTeamStep(s, w.team)
  rlyChoose(st, k, role, w)
  rlySave(s, st)
  playNote(s, 'rally|village|' + role)
  const n = rlyCount(st, rlyTrusted(s, w.team)), step = rlyStep(n)
  joueurs(s).forEach(q => { if (w.team.indexOf(String(q.uuid)) >= 0) q.tell(TR('rly.chosen', vilSietch(h.v), TR('rly.role.' + role), n).color(RLY_COLOR[role])) })
  s.runCommandSilent(`execute as ${p.username} at @s run playsound minecraft:block.bell.use neutral @a[distance=..32] ~ ~ ~ 1 0.8`)
  // a step is announced once to each team
  if (step <= before || w.team.some(id => (st.told[id] || 0) >= step)) return
  w.team.forEach(id => { st.told[id] = step })
  rlySave(s, st)
  playNote(s, 'rally|step|' + ['none', 'one', 'two', 'three'][step])
  s.tell(TR('rly.step.' + step, String(p.username), n).color('light_purple'))
  musicMoment(p, 'victory')
}
function rlyTakeCmd(s, p) {
  const h = rlyHere(s, p)
  if (!h) return
  const st = rlyLoad(s), w = rlyWhat(s, p, h.v)
  if (rlyTrusted(s, w.team).indexOf(h.v.k) < 0) return rlyNo(p, 'trust', RLY.trust)
  const goods = rlyTake(st, h.v.k, w.team, w.day, rlyTeamStep(s, w.team))
  if (!goods.length) return rlyNo(p, 'nothing')
  rlySave(s, st)
  playNote(s, 'rally|goods_taken|' + rlyRole(st, h.v.k))
  goods.forEach(g => {
    p.give(Item.of(g[0], g[1]))
    ledItem(p, g[0], g[1], 'rally')
    p.tell(TR('rly.took', g[1], vilThing(g[0])).color('green'))
  })
}

// ---------- the counsel: the whole rally ----------
function rlyCard(s, p) {
  if (!rlyOn(s)) return rlyNo(p, 'closed')
  const st = rlyLoad(s), team = planTeam(p), keys = rlyTrusted(s, team), n = rlyCount(st, keys), step = rlyStep(n), all = vilLoad(s)
  p.tell(TR('rly.title').color('gold'))
  p.tell(TR('rly.how', RLY.trust).color('gray'))
  p.tell((step < RLY.steps.length ? TR('rly.count', n, RLY.steps[step]) : TR('rly.full', n)).color('white'))
  const day = vilDay(s)
  keys.slice(0, 12).forEach(k => {
    let v = vilGet(all, k), role = rlyRole(st, k)
    p.tell(TR(role && rlyOwed(st, k, team, day, step).length ? 'rly.line_ready' : 'rly.line', vilSietch(v), TR('rly.role.' + (role || 'none')), Math.round(v.x), Math.round(v.z)).color(RLY_COLOR[role] || 'gray'))
  })
  if (keys.length > 12) p.tell(TR('rly.more', keys.length - 12).color('gray'))
}

// the operator, and the register of the lots (dune_lots.js) with somebody to answer to
function rlySwitch(s, p, open) {
  const st = rlyLoad(s)
  st.open = open
  rlySave(s, st)
  p.tell(TR(open ? 'rly.on' : 'rly.off'))
}

ServerEvents.commandRegistry(e => {
  const C = e.commands, A = e.arguments, op = src => src.hasPermission(2)
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const gate = open => c => {
    rlySwitch(c.source.server, { tell: t => c.source.sendSystemMessage(t) }, open)
    return 1
  }
  const cmd = C.literal('dune_rally').executes(later(rlyCard))
  Object.keys(RLY_ROLES).forEach(r => { cmd.then(C.literal(r).executes(later((s, p) => rlyAsk(s, p, r)))) })
  cmd.then(C.literal('take').executes(later(rlyTakeCmd)))
    .then(C.literal('on').requires(op).executes(gate(true)))
    .then(C.literal('off').requires(op).executes(gate(false)))
    .then(C.literal('state').requires(op).executes(c => { c.source.sendSystemMessage(Text.of(JSON.stringify(rlyLoad(c.source.server)).slice(0, 3000))); return 1 }))
    .then(C.literal('reset').requires(op).executes(c => { let s = c.source.server; rlySave(s, { open: rlyOn(s), v: {}, told: {} }); return 1 }))
    .then(C.literal('day').requires(op).then(C.argument('n', A.INTEGER.create(e)).executes(c => {
      let s = c.source.server, n = Number(A.INTEGER.getResult(c, 'n')), st = rlyLoad(s)
      Object.keys(st.v).forEach(k => {
        let o = st.v[k]
        o.day -= n
        Object.keys(o.took).forEach(id => { o.took[id] -= n })
      })
      rlySave(s, st)
      return 1
    })))
  e.register(cmd)
})
