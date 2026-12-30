// priority: 1
// Living villages: the rules, without the game (tools/test_villages.js). In game: dune_villages.js. Design: docs/LIVING_VILLAGES.md.
// A village remembers each player. A team known well enough may take a sietch: by the challenge, or in later eras by the oath.
const VIL = {
  own: 40, team: 70, oath: 90,      // standing asked of the claimant, of the team, and for the oath
  give: 8, kill: 1, kills: 4,       // points: the need of the day, an enemy killed nearby (at most so many a day)
  tiers: [0, 15, 40, 70],
  most: 80, folk: 40,               // villages kept, people kept in each
  near: 48, guard: 96,              // blocks: the same village; close enough to defend it
  rumours: 6,
  share: { spice: 12, water: 1 },   // once a day for the team of the chief, when the need of the day is met
  prize: { water: 8, rep: 10 },     // once for each village, whoever takes it
  // one need a day, the same for everybody
  needs: [['dune:literjon', 2], ['create:fluid_pipe', 8], ['dunemm:spice', 8], ['create:shaft', 16], ['create:andesite_alloy', 12], ['create:iron_sheet', 8], ['create:cogwheel', 8]],
  // sietches and naibs of the books; the first three pairs share a name there, the others are paired by us
  seats: [['Umbu', 'Umbu'], ['Hobars', 'Hobars'], ['Tasmin', 'Tasmin'], ['Abbir', 'Bikouros'], ['Makab', 'Rajifiri'], ['Coanua', 'Takim'], ['Alhen', 'Saajid'], ['Gara Rulen', 'Djedida']],
  heirs: ['Merkur', 'Cahueit', 'Legg', 'Fash'],   // who leads after a chief steps down
  // places which have a master of their own in the story
  held: { sietch_tabr: ['Tabr', 'Stilgar'], sietch_jacurutu: ['Jacurutu', 'Namri'] }
}
const vilNum = v => (isFinite(Number(v)) ? Number(v) : 0)
function vilRead(raw) {
  let st = null
  try { st = JSON.parse(String(raw || '')) } catch (err) { st = null }
  return st && Array.isArray(st.list) ? st : { list: [] }
}
function vilHash(text) {
  let h = 7
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.codePointAt(i)) % 1000003
  return h
}
const vilKind = v => v.k.split(':')[0]
const vilGet = (st, k) => st.list.find(v => v.k == k) || null
// the closest known village within r blocks
function vilNear(st, dim, x, z, r) {
  let best = null, far = r
  st.list.forEach(v => {
    const d = v.dim == dim ? Math.sqrt((v.x - x) * (v.x - x) + (v.z - z) * (v.z - z)) : Infinity
    if (d <= far) { best = v; far = d }
  })
  return best
}
const vilSum = v => Object.keys(v.folk).reduce((n, id) => n + v.folk[id].p, 0)
// writes a village down; null when the register is full of villages that have a history
function vilAdd(st, k, dim, x, y, z) {
  if (vilGet(st, k)) return vilGet(st, k)
  if (st.list.length >= VIL.most) {
    let poor = st.list.filter(v => !v.chief && !v.paid).sort((a, b) => vilSum(a) - vilSum(b))[0]
    if (!poor) return null
    st.list = st.list.filter(v => v !== poor)
  }
  let n = 0
  while (st.list.some(v => v.n == n)) n++
  const v = { k: k, dim: dim, x: Math.floor(x), y: Math.floor(y), z: Math.floor(z), n: n, turn: 0, folk: {} }
  st.list.push(v)
  return v
}
function vilSietch(v) {
  const own = VIL.held[vilKind(v)]
  if (own) return own[0]
  const round = Math.floor(v.n / VIL.seats.length)
  return VIL.seats[v.n % VIL.seats.length][0] + (round ? ' ' + (round + 1) : '')
}
// the naib of the sietch when no player leads it, or the one who swore
function vilNaib(v) {
  const own = VIL.held[vilKind(v)]
  if (own) return own[1]
  return v.turn ? VIL.heirs[(v.n + v.turn - 1) % VIL.heirs.length] : VIL.seats[v.n % VIL.seats.length][1]
}
function vilMan(v, id) {
  if (v.folk[id]) return v.folk[id]
  const ids = Object.keys(v.folk)
  if (ids.length >= VIL.folk) {   // the least known is forgotten, never the chief
    let out = ids.filter(i => i != v.chief).sort((a, b) => v.folk[a].p - v.folk[b].p)[0]
    delete v.folk[out]
  }
  v.folk[id] = { p: 0 }
  return v.folk[id]
}
const vilOwn = (v, id) => (v.folk[id] ? v.folk[id].p : 0)
const vilTeam = (v, team) => Math.min(100, team.reduce((n, id) => n + vilOwn(v, id), 0))
const vilTier = n => VIL.tiers.filter(t => n >= t).length - 1
const vilNeed = (v, day) => VIL.needs[(vilHash(v.k) + day) % VIL.needs.length]
const vilRumour = (v, day) => 1 + (vilHash(v.k + 'r') + day) % VIL.rumours
const vilGave = (v, id, day) => !!v.folk[id] && v.folk[id].g == day
function vilRaise(m, n) {
  const was = m.p
  m.p = Math.max(0, Math.min(100, vilNum(m.p) + n))
  return m.p - was
}
// the need of the day is brought: false when this player already did
function vilGive(v, id, day) {
  if (vilGave(v, id, day)) return false
  const m = vilMan(v, id)
  m.g = day
  vilRaise(m, VIL.give)
  return true
}
// an enemy killed near the village: the points won, 0 past the limit of the day
function vilKill(v, id, day) {
  const m = vilMan(v, id)
  if (m.kd != day) { m.kd = day; m.kn = 0 }
  if (m.kn >= VIL.kills) return 0
  m.kn++
  return vilRaise(m, VIL.kill)
}
// who: { id, team, era, guest, day, busy, suit }. The reason of a refusal, or '' when the claim is open. way: 'fight' or 'oath'
function vilRefuse(v, who, way) {
  if (VIL.held[vilKind(v)]) return 'place'
  if (who.era > 3 || (way == 'oath' && who.era < 2)) return 'era'
  if (!who.guest) return 'side'
  if (v.chief) return 'held'
  if (who.busy) return 'busy'
  if (vilOwn(v, who.id) < VIL.own) return 'own'
  if (vilTeam(v, who.team) < (way == 'oath' ? VIL.oath : VIL.team)) return 'team'
  if (way == 'fight' && v.folk[who.id].t == who.day) return 'tomorrow'
  if (way == 'fight' && who.suit) return 'suit'
  return ''
}
// the duel of the era: to the death, or until one yields
const vilDuel = era => (era >= 2 ? 'naib_yield' : 'naib')
const vilTry = (v, id, day) => { vilMan(v, id).t = day }
// lives: the old naib keeps the sietch and serves. Returns true when the prize is due, once for each village
function vilWin(v, id, name, lives) {
  if (v.chief) return false
  v.chief = id
  v.name = name
  v.lives = !!lives
  const due = !v.paid
  v.paid = true
  return due
}
// '' when the share is given, and then written down
function vilShare(v, team, day) {
  if (!v.chief || team.indexOf(v.chief) < 0) return 'not_chief'
  if (v.s == day) return 'share_done'
  if (!team.some(id => vilGave(v, id, day))) return 'share_first'
  v.s = day
  return ''
}
// the chief gives the sietch back. One who swore leads again; after a death somebody else does
function vilLeave(v) {
  if (!v.lives) v.turn++
  delete v.chief
  delete v.name
  delete v.lives
}
