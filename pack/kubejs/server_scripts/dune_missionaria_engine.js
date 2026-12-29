// The Missionaria Protectiva: the rules, with nothing of the game in them (tools/test_missionaria.js).
// A sister sows a legend among the Fremen of one place; days later, when she needs it, she comes back and calls on it.
// A place takes one legend in the whole game. What it is worth depends on the place, on what its people already believe,
// on who carries the tale and on how long it was left alone.
// A place: { k: key, x, z, r, big: sietch or not, s: state, o: uuid of the sower, and what the state needs }.
// States: s sowing, g growing, h held (it was called on), b betrayed (the sower's team killed someone there).

const MPR = {
  tales: ['water', 'guide', 'storm'],
  hear: 3,              // people to listen to
  spice: 2,             // what the sign costs
  day: 24000,
  ripe: 48000,          // ticks before a tale the people like is ripe
  green: 6000,          // before this, nobody has heard of it yet
  stale: 72000,         // a sowing left this long is given up
  waiting: 3,           // legends one sower may have growing at the same time
  most: 240,            // places kept: the save holds 65535 bytes
  rep: -15,             // Fremen reputation lost by a betrayal
  reps: [1, 2, 3, 4],   // and won by a call, by strength
  water: [2, 4, 6, 10],       // bottles
  men: [1, 1, 2, 3],          // Fedaykin
  minutes: [3, 6, 10, 15],    // how long they stay
  storm: [90, 240, 480, 900]  // seconds of storm that do no harm
}

// The people of a place believe the same thing for ever: it comes from its key
function mprSeed(key) {
  let h = 7
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.codePointAt(i)) % 1000003
  return h
}
const mprBelief = key => MPR.tales[mprSeed(key) % 3]
// 1: what they hope for, -1: what they fear, 0: neither
function mprFit(key, tale) {
  let d = (MPR.tales.indexOf(tale) - MPR.tales.indexOf(mprBelief(key)) + 3) % 3
  return d == 0 ? 1 : d == 1 ? -1 : 0
}
// what the n-th person says: a hope, a fear, or nothing useful. The order changes from place to place
function mprClue(key, n) {
  let seed = mprSeed(key), kind = ['hope', 'fear', 'idle'][(seed % 7 + n) % 3]
  if (kind == 'idle') return 'mpr.idle.' + (seed % 3 + 1)
  return 'mpr.' + kind + '.' + MPR.tales.filter(t => mprFit(key, t) == (kind == 'hope' ? 1 : -1))[0]
}
// 0 to 3 once ripe
const mprFull = (key, big, tale) => Math.max(0, (big ? 2 : 1) + mprFit(key, tale))
// aloud: everyone carries it, and any sister may call on it. In a whisper: slow, and hers alone
function mprNeed(key, tale, aloud) {
  let fit = mprFit(key, tale)
  return Math.round(MPR.ripe * (fit > 0 ? 1 : fit < 0 ? 2 : 1.5) * (aloud ? 0.75 : 1.25))
}
const mprAge = (r, now) => Math.max(0, now - r.t)
const mprRipe = (r, now) => r.s == 'g' && mprAge(r, now) >= r.need
// strength of a call made now; -1: too soon for anything
function mprLevel(r, now) {
  if (r.s != 'g' || mprAge(r, now) < MPR.green) return -1
  return mprRipe(r, now) ? mprFull(r.k, r.big, r.tale) : 0
}

const mprMine = (r, team) => team.indexOf(r.o) >= 0
const mprAt = (st, key) => st.places.filter(r => r.k == key)[0] || null
const mprSowing = (st, team) => st.places.filter(r => r.s == 's' && mprMine(r, team))[0] || null
const mprInside = (r, x, z) => Math.hypot(r.x - x, r.z - z) <= r.r

// Listening. Returns the text of the clue, or { no: reason }
function mprHear(st, place, id, team, who, now) {
  let r = mprAt(st, place.k), run = mprSowing(st, team)
  if (r && r.s == 'b') return { no: 'betrayed' }
  if (r && r.s != 's') return { no: mprMine(r, team) ? 'sown' : 'other' }
  if (r && !mprMine(r, team)) return { no: 'other' }
  if (!r) {
    if (run) return { no: 'busy' }
    if (st.places.filter(q => q.s == 'g' && q.o == id).length >= MPR.waiting) return { no: 'many' }
    if (st.places.length >= MPR.most) return { no: 'full' }
    r = { k: place.k, x: place.x, z: place.z, r: place.r, big: !!place.big, s: 's', o: id, t: now, heard: [], tale: '', at: null }
    st.places.push(r)
  }
  if (r.heard.indexOf(who) >= 0) return { no: 'heard' }
  if (r.heard.length >= MPR.hear) return { no: 'enough' }
  r.heard.push(who)
  r.t = now
  return { clue: mprClue(r.k, r.heard.length - 1), left: MPR.hear - r.heard.length, run: r }
}
// what comes next in a sowing
const mprStep = r => r.heard.length < MPR.hear ? 'hear' : !r.tale ? 'choose' : !r.at ? 'sign' : 'tell'
function mprChoose(r, tale, now) {
  if (mprStep(r) == 'hear' || r.at || MPR.tales.indexOf(tale) < 0) return false
  r.tale = tale
  r.t = now
  return true
}
function mprSign(r, at, now) {
  if (mprStep(r) != 'sign') return false
  r.at = at
  r.t = now
  return true
}
function mprTell(r, aloud, now) {
  if (mprStep(r) != 'tell') return false
  r.s = 'g'
  r.t = now
  r.pub = aloud ? 1 : 0
  r.need = mprNeed(r.k, r.tale, aloud)
  delete r.heard
  return true
}
// who may call: the sower's team, or any sister once a tale told aloud is ripe
const mprMayCall = (r, team, now) => r.s == 'g' && (mprMine(r, team) || r.pub == 1 && mprRipe(r, now))
// The call: the strength, or -1. The place holds it from then on for the one who called; the rest is forgotten
function mprCall(r, id, team, now) {
  let level = mprMayCall(r, team, now) ? mprLevel(r, now) : -1
  if (level < 0) return -1
  r.s = 'h'
  r.o = id
  r.day = Math.floor(now / MPR.day)
  ;['t', 'need', 'pub', 'at'].forEach(k => { delete r[k] })
  return level
}
// the cup of a place that holds: once a day for all the team
function mprCup(r, team, now) {
  let day = Math.floor(now / MPR.day)
  if (r.s != 'h' || !mprMine(r, team) || r.day >= day) return false
  r.day = day
  return true
}
// Someone of the place was killed at x, z: the places betrayed by this team
function mprBetray(st, team, x, z) {
  return st.places.filter(r => {
    if (r.s == 'b' || !mprMine(r, team) || !mprInside(r, x, z)) return false
    r.s = 'b'
    ;['t', 'need', 'pub', 'at', 'heard', 'day', 'tale'].forEach(k => { delete r[k] })
    return true
  })
}
// sowings nobody came back to: the place is free again
function mprStale(st, now) {
  let old = st.places.filter(r => r.s == 's' && mprAge(r, now) >= MPR.stale)
  st.places = st.places.filter(r => old.indexOf(r) < 0)
  return old
}
