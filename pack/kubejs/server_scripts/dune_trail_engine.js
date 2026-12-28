// priority: 1
// Trails and caches made by players: the rules only, no game call (tools/test_trail.js runs this file alone too).
// A player hides a cache in a barrel or a chest they set down, leaves a few signs, then walks their own trail once, sign by
// sign, before others may follow it. A sign is only a place and a word: nothing is built, so no block is ever changed.
// The script never touches what the cache holds: whoever reaches it opens it as any chest of the game.
// The state: { on, test, num, trails: [trail], walk: { player: walk }, done: { player: [num] }, log: [[day, author, follower]],
//   owed: { player: solari }, fremen: { player: day }, news: { player: n }, mourned: { player: [man] } }
// trail: { num, by, name, phase: 'draft' | 'walk' | 'open', signs: [[x, y, z, word]], cache: [x, y, z] | null, await, step, at, wins }
// walk: { num, step, signs, cache }: num 0 is a Fremen trail, which carries its own points

const TRL = {
  signsMin: 3, signsMax: 8,
  legMin: 24, legMax: 160,     // blocks between two points of a trail
  total: 120,                  // the whole way, at least
  testLeg: 5, testTotal: 12,   // the same, in test mode
  reach: 3, high: 4,           // near enough to read a sign, across and up or down
  see: 20,                     // blocks from which the next sign glimmers
  open: 30,                    // trails at once on the server
  followPay: 30, authorPay: 15, fremenPay: 12,
  followDay: 3, authorDay: 3,  // paid trails in one real day, as follower and as author
  pairWeek: 2,                 // paid between the same two players in seven days, either way round
  rings: 3,                    // water rings for the rites of one companion
  draftDays: 7, openDays: 30
}
const TRL_WORDS = ['rock', 'sand', 'high', 'low', 'shade', 'open']
const TRL_WINDS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']
const TRL_DAY = 86400000

const trlNew = () => ({ on: false, test: false, num: 0, trails: [], walk: {}, done: {}, log: [], owed: {}, fremen: {}, news: {}, mourned: {} })
const trlFlat = (a, x, z) => Math.hypot(a[0] - x, a[2] - z)
// north is -z
const trlWind = (dx, dz) => TRL_WINDS[(Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8]
const trlPaces = d => Math.max(10, Math.round(d / 10) * 10)
const trlNear = (at, x, y, z, anyHeight) => trlFlat(at, x, z) <= TRL.reach && (anyHeight || Math.abs(at[1] - y) <= TRL.high)
const trlPoints = t => t.cache ? t.signs.concat([t.cache]) : t.signs.slice()
const trlTrail = (st, num) => st.trails.find(t => t.num === num) || null
const trlOwn = (st, who) => st.trails.find(t => t.by === who) || null
function trlLength(points) {
  let sum = 0
  for (let i = 1; i < points.length; i++) sum += trlFlat(points[i - 1], points[i][0], points[i][2])
  return sum
}

// '' or the reason
function trlStart(st, who, name, now) {
  if (trlOwn(st, who)) return 'busy'
  if (st.trails.length >= TRL.open) return 'full'
  st.num++
  st.trails.push({ num: st.num, by: who, name: name, phase: 'draft', signs: [], cache: null, await: false, step: 0, at: now, wins: 0 })
  return ''
}
function trlLeg(st, from, x, z) {
  let d = trlFlat(from, x, z)
  return d < (st.test ? TRL.testLeg : TRL.legMin) ? 'near' : d > TRL.legMax ? 'far' : ''
}
function trlSign(st, who, x, y, z, word) {
  let t = trlOwn(st, who)
  if (!t || t.phase !== 'draft') return 'nodraft'
  if (t.cache) return 'closed'
  if (TRL_WORDS.indexOf(word) < 0) return 'word'
  if (t.signs.length >= TRL.signsMax) return 'most'
  if (t.signs.length) {
    let why = trlLeg(st, t.signs[t.signs.length - 1], x, z)
    if (why) return why
    // no sign on top of an earlier one: the trail would fold onto itself
    if (t.signs.some(s => trlFlat(s, x, z) < (st.test ? TRL.testLeg : TRL.legMin))) return 'near'
  }
  t.signs.push([x, y, z, word])
  return ''
}
function trlCache(st, who, x, y, z) {
  let t = trlOwn(st, who)
  if (!t || t.phase !== 'draft') return 'nodraft'
  if (t.signs.length < TRL.signsMin) return 'signs'
  let last = t.signs[t.signs.length - 1]
  // the cache may be close to the last sign, never far from it
  if (trlFlat(last, x, z) > TRL.legMax) return 'far'
  if (trlLength(t.signs.concat([[x, y, z]])) < (st.test ? TRL.testTotal : TRL.total)) return 'short'
  t.cache = [x, y, z]
  t.await = false
  return ''
}
// The author walks their own trail: from the first sign to the cache, in order
function trlProve(st, who) {
  let t = trlOwn(st, who)
  if (!t || t.phase === 'open') return 'nodraft'
  if (!t.cache) return 'nocache'
  t.phase = 'walk'
  t.step = 0
  return ''
}
// One second of the author: '' nothing, 'sign' one more read, 'open' the trail is proved
function trlAuthorAt(st, t, x, y, z) {
  if (t.phase !== 'walk') return ''
  let points = trlPoints(t)
  if (!trlNear(points[t.step], x, y, z, false)) return ''
  t.step++
  if (t.step < points.length) return 'sign'
  t.phase = 'open'
  return 'open'
}
function trlFollow(st, who, num) {
  let t = trlTrail(st, num)
  if (!t || t.phase !== 'open') return 'shut'
  if (t.by === who && !st.test) return 'own'
  if (st.walk[who] && st.walk[who].num === num) return 'already'
  st.walk[who] = { num: num, step: 0 }
  return ''
}
const trlWalkPoints = (st, w) => w.num ? (trlTrail(st, w.num) ? trlPoints(trlTrail(st, w.num)) : null) : w.signs.concat([w.cache])
// One second of a follower: null nothing, else { gone } or { step } or { end }
function trlFollowerAt(st, who, x, y, z) {
  let w = st.walk[who]
  if (!w) return null
  let points = trlWalkPoints(st, w)
  if (!points || (w.num && trlTrail(st, w.num).phase !== 'open')) { delete st.walk[who]; return { gone: true } }
  // the points of a Fremen trail were never walked: their height is not known
  if (!trlNear(points[w.step], x, y, z, !w.num)) return null
  w.step++
  if (w.step < points.length) return { step: w.step - 1, points: points }
  return { end: w.num, points: points }
}
// The pay of a trail followed to its end: written down here, given by the game side. { follower, author, why }
function trlPay(st, t, who, now) {
  let day = Math.floor(now / TRL_DAY), none = why => ({ follower: 0, author: 0, why: why })
  t.wins++
  t.at = now
  st.log = st.log.filter(l => day - l[0] < 7)
  let done = st.done[who] || []
  if (done.indexOf(t.num) >= 0) return none('again')
  done.push(t.num)
  st.done[who] = done
  if (!st.test) {
    if (st.log.filter(l => (l[1] === t.by && l[2] === who) || (l[1] === who && l[2] === t.by)).length >= TRL.pairWeek) return none('pair')
    if (st.log.filter(l => l[0] === day && l[2] === who).length >= TRL.followDay) return none('day')
  }
  // the author's share has its own daily limit: the follower is paid all the same
  let author = !st.test && st.log.filter(l => l[0] === day && l[1] === t.by).length >= TRL.authorDay ? 0 : TRL.authorPay
  st.log.push([day, t.by, who])
  st.owed[who] = (st.owed[who] || 0) + TRL.followPay
  if (author) st.owed[t.by] = (st.owed[t.by] || 0) + author
  return { follower: TRL.followPay, author: author, why: '' }
}
function trlClose(st, num) {
  st.trails = st.trails.filter(t => t.num !== num)
  Object.keys(st.done).forEach(who => { st.done[who] = st.done[who].filter(n => n !== num) })
}
// Trails left alone: a draft never finished, or an open trail nobody has walked for a month
function trlSweep(st, now) {
  let old = st.trails.filter(t => now - t.at > (t.phase === 'open' ? TRL.openDays : TRL.draftDays) * TRL_DAY)
  old.forEach(t => trlClose(st, t.num))
  return old.length
}
// A Fremen trail for someone who is alone: four points from here, turning a little at each (our own invention)
function trlFremen(st, rnd, x, y, z) {
  let signs = [], head = rnd() * Math.PI * 2, at = [x, y, z]
  for (let i = 0; i < 5; i++) {
    let leg = st.test ? 8 + rnd() * 4 : 40 + rnd() * 30
    head += (rnd() - 0.5) * 2.4
    at = [Math.round(at[0] + Math.cos(head) * leg), y, Math.round(at[2] + Math.sin(head) * leg)]
    signs.push([at[0], y, at[2], TRL_WORDS[Math.floor(rnd() * TRL_WORDS.length)]])
  }
  let end = signs.pop()
  return { num: 0, step: 0, signs: signs, cache: [end[0], y, end[2]] }
}
// The rites of a fallen companion (our own game, after the water and the rings given at a funeral in the books): once a man
const trlMourn = (st, who, men) => men.find(m => m.end === 'fallen' && (st.mourned[who] || []).indexOf(m.id) < 0) || null
function trlMourned(st, who, id) { st.mourned[who] = (st.mourned[who] || []).concat([id]) }
// once a real day; written down here like the pay of a trail
function trlFremenPay(st, who, now) {
  let day = Math.floor(now / TRL_DAY)
  if (st.fremen[who] === day && !st.test) return 0
  st.fremen[who] = day
  st.owed[who] = (st.owed[who] || 0) + TRL.fremenPay
  return TRL.fremenPay
}
