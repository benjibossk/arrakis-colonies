// priority: 1
// Living villages: the rules, without the game (tools/test_villages.js). In game: dune_villages.js. Design: docs/LIVING_VILLAGES.md.
// A village remembers each player. A team known well enough may take a sietch: by the challenge, or in later eras by the oath.
const VIL = {
  own: 40, team: 70, oath: 90,      // standing asked of the claimant, of the team, and for the oath
  give: 8, kill: 1, kills: 4,       // points: the need of the day, an enemy killed nearby (at most so many a day)
  crate: 12, bulk: 2,               // the need of the day sent in a Create parcel: the points instead of `give`, for so many times the goods
  tiers: [0, 15, 40, 70],
  most: 200, folk: 40,               // villages kept, people kept in each
  near: 48, guard: 96,              // blocks: the same village; close enough to defend it
  lose: 10, rest: 3,                // a challenge lost: points, and days before the next one
  safe: 7, again: 7,                // days: protected after a taking; between two attempts to take a village from its chief
  led: 3,                           // villages led by one team, of any kind
  rumours: 6,
  raid: 3,                          // a raid about one day in so many, for each village (dune_villages_raids.js). 0: never
  share: { spice: 12, water: 1 },   // once a day for the team of the chief, when the need of the day is met
  prize: { water: 8, rep: 10 },     // once for each village, whoever takes it
  // one need a day, the same for everybody
  needs: [['dune:literjon', 2], ['create:fluid_pipe', 8], ['dunemm:spice', 8], ['create:shaft', 16], ['create:andesite_alloy', 12], ['create:iron_sheet', 8], ['create:cogwheel', 8]],
  // sietches and naibs of the books; the first three pairs share a name there, the others are paired by us.
  // From Habbanya to Ta'lab the places are in the books too; the sietches after them and all these naibs are ours
  seats: [['Umbu', 'Umbu'], ['Hobars', 'Hobars'], ['Tasmin', 'Tasmin'], ['Abbir', 'Bikouros'], ['Makab', 'Rajifiri'], ['Coanua', 'Takim'], ['Alhen', 'Saajid'], ['Gara Rulen', 'Djedida'],
    ['Habbanya', 'Farrukh'], ['Tsimpo', 'Subiay'], ['Tuono', 'Turok'], ["Ta'lab", 'Harith'], ['Bir Tarfa', 'Yazan'], ['Ain Murra', 'Dhakir'], ['Hajar', 'Samir'], ['Wadi Sahl', 'Nasr'],
    ['Rimal', 'Zahir'], ['Dar Shafi', 'Idris'], ['Tell Umar', 'Umar'], ['Sahrat', 'Khalid'], ['Kudayr', 'Barakat'], ['Qasr Nadir', 'Nadir'], ['Shamal', 'Jalil'], ['Bir Zeyn', 'Zeyn']],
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
// The numbers an operator may change (/dune_villages rule), with their limits. raw: what the save keeps
const VIL_RULES = { own: [0, 100], team: [0, 100], oath: [0, 100], lose: [0, 100], rest: [0, 30], safe: [0, 60], again: [0, 60], led: [1, 20], raid: [0, 30] }
function vilRules(raw) {
  let st = null
  try { st = JSON.parse(String(raw || '')) } catch (err) { st = null }
  const out = {}
  Object.keys(VIL_RULES).forEach(k => {
    if (!st || st[k] === undefined) return
    out[k] = Math.max(VIL_RULES[k][0], Math.min(VIL_RULES[k][1], Math.floor(vilNum(st[k]))))
    VIL[k] = out[k]
  })
  return out
}
// days left of a wait of n days begun on day from. A clock set back frees everybody
const vilWait = (from, n, day) => (from === undefined || from > day ? 0 : Math.max(0, from + n - day))
// the closest known village within r blocks, of any House or of this one
function vilNear(st, dim, x, z, r, house) {
  let best = null, far = r
  st.list.forEach(v => {
    const d = v.dim == dim && (!house || vilHouse(v) == house) ? Math.sqrt((v.x - x) * (v.x - x) + (v.z - z) * (v.z - z)) : Infinity
    if (d <= far) { best = v; far = d }
  })
  return best
}
const vilSum = v => Object.keys(v.folk).reduce((n, id) => n + v.folk[id].p, 0)
// writes a village down; null when the register is full of villages that have a history
function vilAdd(st, k, dim, x, y, z) {
  if (vilGet(st, k)) return vilGet(st, k)
  if (st.list.length >= VIL.most) {
    let poor = st.list.filter(v => !v.chief && !v.paid && vilKind(v).indexOf('town_') != 0).sort((a, b) => vilSum(a) - vilSum(b))[0]
    if (!poor) return null
    st.list = st.list.filter(v => v !== poor)
  }
  const house = vilHouse({ k: k })
  let n = 0
  while (st.list.some(v => v.n == n && vilHouse(v) == house)) n++   // its number, and so its names, among those of its House
  const v = { k: k, dim: dim, x: Math.floor(x), y: Math.floor(y), z: Math.floor(z), n: n, turn: 0, folk: {} }
  st.list.push(v)
  return v
}
function vilSietch(v) {
  const own = VIL.held[vilKind(v)]
  if (own) return own[0]
  const seats = vilLaw(v).seats || VIL.seats.map(l => l[0]), round = Math.floor(v.n / seats.length)
  return seats[v.n % seats.length] + (round ? ' ' + (round + 1) : '')
}
// the naib of the sietch when no player leads it, or the one who swore
function vilNaib(v) {
  const own = VIL.held[vilKind(v)]
  if (own) return own[1]
  const heirs = vilLaw(v).heirs || VIL.heirs, heads = vilLaw(v).heads || VIL.seats.map(l => l[1])
  return v.turn ? heirs[(v.n + v.turn - 1) % heirs.length] : heads[v.n % heads.length]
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
const vilNeeds = v => vilLaw(v).needs || VIL.needs
const vilNeed = (v, day) => vilNeeds(v)[(vilHash(v.k) + day) % vilNeeds(v).length]
const vilRumour = (v, day) => 1 + (vilHash(v.k + 'r') + day) % (vilLaw(v).rumours || VIL.rumours)
const vilGave = (v, id, day) => !!v.folk[id] && v.folk[id].g == day
function vilRaise(m, n) {
  const was = m.p
  m.p = Math.max(0, Math.min(100, vilNum(m.p) + n))
  return m.p - was
}
// the need of the day is brought: false when this player already did
function vilGive(v, id, day, points) {
  if (vilGave(v, id, day)) return false
  const m = vilMan(v, id)
  m.g = day
  vilRaise(m, points || VIL.give)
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
// who: { id, team, era, guest, day, busy, suit, led }, led: the villages this team holds or fights for elsewhere. The reason of a refusal, or '' when the claim is open. way: 'fight' or 'oath'
function vilRefuse(v, who, way) {
  if (VIL.held[vilKind(v)]) return 'place'
  const law = vilLaw(v)
  if (who.era < law.eras[0] || who.era > law.eras[1] || (way == 'oath' && (who.era < 2 || vilHouse(v) != 'fremen'))) return 'era'
  if (!who.guest) return 'side'
  // a chief may be challenged by another team, never by their own, and never by the oath
  if (v.chief && (way == 'oath' || who.team.indexOf(v.chief) >= 0)) return 'held'
  if (who.busy) return 'busy'
  if (vilNum(who.led) >= VIL.led) return 'many'
  if (v.chief && vilWait(v.took, VIL.safe, who.day)) return 'safe'
  if (v.chief && vilWait(v.tried, VIL.again, who.day)) return 'week'
  if (vilOwn(v, who.id) < VIL.own) return 'own'
  if (vilTeam(v, who.team) < (way == 'oath' ? VIL.oath : VIL.team)) return 'team'
  if (way == 'fight' && vilWait(v.folk[who.id].t, VIL.rest, who.day)) return 'rest'
  if (way == 'fight' && who.suit) return 'suit'
  return ''
}
// the days the refusal still lasts, 0 for the others
const vilLeft = (v, who, why) => (why == 'safe' ? vilWait(v.took, VIL.safe, who.day) : why == 'week' ? vilWait(v.tried, VIL.again, who.day)
  : why == 'rest' ? vilWait(v.folk[who.id].t, VIL.rest, who.day) : 0)
// the villages led by this team, but not k, nor those which sleep in this era
const vilLed = (st, team, k, era) => st.list.filter(v => v.k != k && !!v.chief && team.indexOf(v.chief) >= 0 && vilAwake(v, era)).length
// The duel: to the death, or until one yields in the later eras. A chief who is a player is never fought in person:
// the champion of the sietch stands for them, and yields
const vilDuel = (v, era) => (v.chief ? vilLaw(v).champ || 'sietch_champ' : era >= 2 ? 'naib_yield' : 'naib')
function vilTry(v, id, day) {
  vilMan(v, id).t = day
  if (v.chief) v.tried = day
}
// a challenge lost costs standing, nothing else. The points taken
const vilLose = (v, id) => -vilRaise(vilMan(v, id), -VIL.lose)
// lives: the old naib keeps the sietch and serves. Returns true when the prize is due, once for each village
// over: the chief this challenge was made against. Anybody else who came to lead meanwhile keeps the village
function vilWin(v, id, name, lives, day, over) {
  if (v.chief && v.chief != over) return false
  v.past = [v.chief ? v.name : vilNaib(v), v.chief ? 'chief' : lives ? 'sworn' : 'dead']   // what the people say of the one before
  v.lives = v.chief ? !!v.lives : !!lives   // a new chief changes nothing for the one who stands there
  v.chief = id
  v.name = name
  v.took = day
  if (v.folk[id]) delete v.folk[id].q
  delete v.tried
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
  if (v.chief) v.past = [v.name, 'left']
  delete v.chief
  delete v.name
  delete v.lives
  delete v.took
  delete v.tried
}
// What a chief who lost a village will hear at their next login. Bounded; one line for each village
function vilTell(st, id, by, k) {
  st.tell = (st.tell || []).filter(m => m.id != id || m.k != k).concat([{ id: id, by: by, k: k }]).slice(-VIL.most)
}
function vilTold(st, id) {
  const mine = (st.tell || []).filter(m => m.id == id)
  if (mine.length) st.tell = st.tell.filter(m => m.id != id)
  return mine
}
