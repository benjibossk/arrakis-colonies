// Living villages: the works of Giedi Prime. The quota first, then the knife, or the word of the Baron.
// Rules: dune_villages_houses.js. The card and the fight: dune_villages.js. Texts: vil.harkonnen.
// The affair of a claimant: 'open' the ledger to read, 'proof' the false line is known, 'seal' the Baron has agreed.
const hakTell = (p, v, key, a, b) => vilVoice(p, vilSay(v, 'naib_of', vilNaib(v)), TR('vil.harkonnen.' + key, a, b))
function hakClaim(s, p, h) {
  const v = h.v, id = String(p.uuid), who = vilWho(s, p, h.st, v), q = vilCase(v, id)
  if (!q) {
    let why = vilRefuse(v, who, 'fight')
    if (why) return vilSayNo(p, v, why, who)
    vilOpen(v, id, vilDay(s))
    vilSave(s, h.st)
    hakTell(p, v, 'open')
  }
  if (!q || q.s == 'open') return hakCard(s, p, h, vilCase(v, id))
  if (q.s == 'seal') vilFight(s, p, h, 'overseer', 'death')
  else vilFight(s, p, h, 'overseer_yield', 'yield')
}
function hakCard(s, p, h, q) {
  if (q.s == 'seal') {
    p.tell(TR('vil.harkonnen.seal').color('dark_red'))
    return dvTellraw(s, p, ['  ', dvButton('vil.harkonnen.end_button', 'dark_red', '/dune_village claim')])
  }
  if (q.s == 'proof') {
    p.tell(TR('vil.harkonnen.proof').color('yellow'))
    p.tell(TR('vil.price', VIL.lose, VIL.rest).color('gray'))
    return dvTellraw(s, p, ['  ', dvButton('vil.harkonnen.knife_button', 'red', '/dune_village claim')])
  }
  p.tell(TR('vil.harkonnen.ask').color('aqua'))
  vilLedger(q).forEach((l, i) => {
    p.tell(TR('vil.harkonnen.line', i + 1, l.made, l.sent, l.lost).color('white'))
    dvTellraw(s, p, ['  ', dvButton('vil.harkonnen.who', 'yellow', '/dune_village name ' + (i + 1), i + 1)])
  })
  p.tell(vilSay(h.v, 'price', VIL.lose, VIL.rest).color('gray'))
}
function hakAccuse(s, p, h, q, n) {
  const lines = vilLedger(q), v = h.v
  if (n < 1 || n > lines.length) return
  if (lines[n - 1].made == lines[n - 1].sent + lines[n - 1].lost) {
    let cost = vilWrong(v, String(p.uuid), vilDay(s))
    vilSave(s, h.st)
    hakTell(p, v, 'wrong')
    p.tell(TR('vil.v.cost', cost, VIL.rest).color('gray'))
    return
  }
  q.s = 'proof'
  vilSave(s, h.st)
  hakTell(p, v, 'right')
  hakCard(s, p, h, q)
}
// the village whose false ledger this player carries
function hakProof(st, p) {
  const id = String(p.uuid)
  return st.list.find(o => { const q = vilHouse(o) == 'harkonnen' ? vilCase(o, id) : null; return !!q && q.s == 'proof' }) || null
}
// the officer of the port writes to the Baron, if asked: the overseer will be given something to drink before the fight
function hakOfficer(s, p, en) {
  if (!vilOn(s) || !vilAwake({ k: 'overseer:' }, vilEra(s))) return
  const v = hakProof(vilLoad(s), p)
  if (!v || !vilGuest(p, v)) return
  vilVoice(p, Text.translate('entity.dune.npc_harkonnen_officer'), TR('vil.harkonnen.offer', vilSietch(v)))
  dvTellraw(s, p, ['  ', dvButton('vil.harkonnen.sell_button', 'dark_red', '/dune_village sell')])
}
function hakSell(s, p) {
  if (!vilOn(s)) return vilNo(p, 'off')
  const st = vilLoad(s), v = hakProof(st, p)
  if (!v || !vilGuest(p, v)) return vilNo(p, 'v.no.case')
  const by = p.level.getEntities().find(en => en.tags.contains(VIL_HOUSES.harkonnen.officer) == true && en.distanceToSqr(p) < 64)
  if (!by) return vilNo(p, 'harkonnen.no.officer')
  vilCase(v, String(p.uuid)).s = 'seal'
  vilSave(s, st)
  vilVoice(p, Text.translate('entity.dune.npc_harkonnen_officer'), TR('vil.harkonnen.sold', vilSietch(v)))
}
