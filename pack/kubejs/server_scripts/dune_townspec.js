// The speciality of a town, in the game. Rules and numbers: dune_townspec_engine.js. A town is a village the player leads
// or a colony they founded; its speciality is a word they choose, asked by the title of the House (dune_ladder_engine.js).
// Opens with the great battle (dune_greatbattle.js). Behind the counsellor and the card of a village. Texts: dune.spc.
const SPC_KEY = 'dune_townspec'
const spcLoad = s => spcRead(longLoad(s.persistentData, SPC_KEY))   // dune_long.js
const spcSave = (s, st) => longSave(s.persistentData, SPC_KEY, JSON.stringify(st))

// the towns these players lead themselves: villages that are awake, and colonies they own
function spcTowns(s, all, ids) {
  const era = vilEra(s), out = []
  vilLoad(s).list.forEach(v => { if (v.chief && ids.indexOf(v.chief) >= 0 && vilAwake(v, era)) out.push({ key: 'v:' + v.k, led: true, hall: 0, name: String(vilSietch(v)) }) })
  all.forEach(c => ladTry('town', null, () => {
    if (ids.indexOf(String(c.getPermissions().getOwner())) < 0) return
    out.push({ key: 'c:' + String(c.getDimension().location()) + ':' + c.getID(), led: false, hall: ladHall(c), name: String(c.getName()) })
  }))
  return out
}
// how many different specialities, for the seventh step: the player and their allies of the House (ladAllies)
const spcCount = (s, p, all, ids) => spcKinds(spcLoad(s), spcTowns(s, all, ids)).length

// ---------- the card ----------
function spcLine(s, p, st, t, day) {
  const now = st[t.key]
  p.tell(TR('spc.town', t.name, now ? TR('spc.k.' + now.k) : TR('spc.none')).color(now ? 'green' : 'white'))
  const can = SPC.list.filter(k => !spcWhy(st, t, k, day))
  if (can.length) dvPick(s, p, can.map(k => [TO('spc.k.' + k), `/dune_towns set ${k} ${t.key}`]), 'aqua')
  else if (!t.led && t.hall < SPC.hall) p.tell(TR('spc.hall', String(SPC.hall)).color('gray'))
  else if (now) p.tell(TR('spc.soon', String(SPC.change - (day - now.day))).color('gray'))
}
function spcCard(s, p) {
  if (!gbOn(s)) return p.tell(TR('gb.closed').color('gray'))
  const st = spcLoad(s), mine = spcTowns(s, councilAll(), [String(p.uuid)]), day = ladDay(s)
  p.tell(TR('spc.title').color('gold'))
  p.tell(TR('spc.why', String(SPC.towns)).color('yellow'))
  if (!mine.length) p.tell(TR('spc.empty').color('gray'))
  mine.forEach(t => spcLine(s, p, st, t, day))
  dvTellraw(s, p, ['  ', dvButton('lad.go.card', 'aqua', '/dune_ladder'), '  ', dvButton('csl.back', 'gray', '/dune_counsel self')])
}
// the chief reads it on the card of the village too (dune_villages.js)
function spcVillage(s, p, v) {
  if (gbOn(s) && v.chief == String(p.uuid)) dvTellraw(s, p, ['  ', dvButton('spc.go', 'gold', '/dune_towns')])
}
function spcChoose(s, p, k, key) {
  if (!gbOn(s)) return spcCard(s, p)
  const st = spcLoad(s), t = spcTowns(s, councilAll(), [String(p.uuid)]).filter(x => x.key == key)[0]
  if (t && spcSet(st, t, k, ladDay(s))) {
    spcSave(s, st)
    p.tell(TR('spc.set', t.name, TR('spc.k.' + k)).color('green'))
  }
  spcCard(s, p)
}

// ---------- the head of a House who misses a town ----------
// Once a minute (dune_greatbattle.js), only for a head who is there: an absent one loses no day
function spcWatch(s) {
  const st = gbLoad(s), day = ladDay(s), was = JSON.stringify(st.short), all = councilAll()
  joueurs(s).forEach(p => {
    const h = getFaction(p)
    if (!h || !ladHead(p)) return
    const left = spcShort(st.short, h, spcCount(s, p, all, ladAllies(s, p, all)), day), told = h + day
    if (left < 0 || spcTold[h] == told) return
    spcTold[h] = told
    p.tell(TR(left > 0 ? 'spc.short' : 'spc.lawless', String(SPC.towns), String(left)).color('yellow'))
  })
  if (JSON.stringify(st.short) != was) gbSave(s, st)
}
const spcTold = {}
// do the laws of this House hold? To be read by the lot of the laws: the title itself is never lost this way
const ladLawful = (s, h) => spcLawful(gbLoad(s).short, h, ladDay(s))

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const run = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const root = C.literal('dune_towns').executes(run(spcCard))
  SPC.list.forEach(k => root.then(C.literal('set').then(C.literal(k).then(C.argument('town', A.GREEDY_STRING.create(e)).executes(c => {
    const key = String(A.GREEDY_STRING.getResult(c, 'town'))
    return run((s, p) => spcChoose(s, p, k, key))(c)
  })))))
  e.register(root)
})
