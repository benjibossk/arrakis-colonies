// priority: 1
// Ixian machines under inspection: the rules, without the game (docs/MORE_CONTENT.md, addition 3).
// The game is in dune_ixian.js, the test in tools/test_ixian.js.

const IXN_MACHINES = ['counting', 'weather', 'loading', 'press', 'watching', 'harvest']
const IXN_VALUE = { counting: 1, weather: 1, loading: 2, press: 2, watching: 3, harvest: 4 }
// the three inputs of the casing, and the item each one is fed with
const IXN_INPUTS = ['shaft', 'coolant', 'signal']
const IXN_FEED = { shaft: 'create:shaft', coolant: 'dune:literjon', signal: 'minecraft:redstone' }
const IXN_ANNOUNCE = 6       // suspicion at which an inspection is announced
const IXN_SEAL = 3           // war days a found machine stays sealed
const IXN_PAY_TIMES = 2      // the same inspector takes money twice, never a third time
const IXN_REACH = 16         // how far the inspector sees and hears
const IXN_DEAL = 3           // declarations (honest) or searches passed (clever) before a dealer comes down in price

const ixnCost = (k, known) => {
  const v = IXN_VALUE[k], off = known ? 0.8 : 1
  return { 'dune:solari': Math.round(40 * v * off), 'dunemm:plasteel_ingot': 2 * v, 'dune:cargo_shigawire': v }
}

function ixnMix(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0
  h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0
  return (h ^ (h >>> 13)) >>> 0
}
const IXN_ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]
// the order one owner's machine of one kind wants: the same after a restart
const ixnOrder = (seed, k) => IXN_ORDERS[ixnMix(seed + '/' + k) % 6].map(i => IXN_INPUTS[i])
// what the maker's plate tells: one input which is not the first
const ixnPlate = (seed, k) => ixnOrder(seed, k)[1 + ixnMix(k + '/' + seed) % 2]

// one input given to a casing at step m.step: 'next', 'done' or 'wrong' (and the casing empties)
function ixnFeed(m, order, given) {
  if (m.done) return 'done'
  if (order[m.step] != given) { m.step = 0; return 'wrong' }
  m.step++
  if (m.step < order.length) return 'next'
  m.done = true
  return 'done'
}

const ixnSealed = (m, day) => (m.seal || 0) > day
const ixnWorks = (m, day) => !!m && !!m.done && !m.cut && !ixnSealed(m, day)
// suspicion one day adds: what runs and was never declared
const ixnSum = (o, day) => Object.keys(o.machines).reduce((n, k) => n + (ixnWorks(o.machines[k], day) && !o.machines[k].declared ? IXN_VALUE[k] : 0), 0)

function ixnOwner(o) {
  return Object.assign({ machines: {}, parts: {}, mount: '', heat: 0, day: -1, due: 0, paid: 0, age: 0, last: null, honest: 0, clever: 0, press: 0, bribes: {} }, o || {})
}
const ixnKnown = o => o.honest >= IXN_DEAL || o.clever >= IXN_DEAL

// Who searches in this age: 'judges', 'priests', 'guards', or 'thieves' once the ban has faded
const ixnWho = era => era >= 5 ? 'thieves' : era == 4 ? 'guards' : era == 3 ? 'priests' : 'judges'
// how many solid blocks a searcher sees through: Leto's guards look for hiding places
const ixnThrough = era => ixnWho(era) == 'guards' ? 1 : 0

// The owner is online and the war day is `day`: what happens now? '', 'announce' or 'search'.
// The days gone by while the owner was away count as one, and nothing is searched without the owner.
function ixnDay(o, day) {
  if (o.due) {
    if (day < o.due) return ''
    return 'search'
  }
  if (day == o.day) return ''
  const first = o.day < 0
  o.day = day
  if (first) return ''
  o.heat += ixnSum(o, day)
  if (o.heat < IXN_ANNOUNCE) return ''
  o.due = day + 1
  return 'announce'
}
// the inspection is over, whatever it gave
function ixnOver(o) { o.due = 0; o.heat = 0 }

// The choices of an announced inspection. They return '' or why not.
function ixnDeclare(o, k) {
  const m = o.machines[k]
  if (!m || !m.done) return 'none'
  if (m.declared) return 'twice'
  m.declared = true
  o.honest++
  if (o.due && !Object.keys(o.machines).some(j => o.machines[j].done && !o.machines[j].declared)) ixnOver(o)
  return ''
}
const ixnFine = k => 10 * IXN_VALUE[k]
const ixnBribe = o => 100 * Math.max(1, o.heat)
// one inspector for one kind of searcher: money works twice with him
function ixnPay(o, era) {
  const who = ixnWho(era)
  if (!o.due) return 'none'
  if (who == 'thieves') return 'thieves'
  if ((o.bribes[who] || 0) >= IXN_PAY_TIMES) return 'third'
  o.bribes[who] = (o.bribes[who] || 0) + 1
  ixnOver(o)
  return ''
}

// The search found machine k at `at`, on war day `day`
function ixnFound(o, k, day, at) {
  o.machines[k].seal = day + IXN_SEAL
  o.last = at.slice()
}

// where a searcher walks for one machine: a ring about it, near then far, from the side nearest `from`
function ixnWalk(at, from) {
  const out = []
  ;[5, 3].forEach(r => {
    const ring = [[r, 0], [r, r], [0, r], [-r, r], [-r, 0], [-r, -r], [0, -r], [r, -r]].map(d => [at[0] + d[0], at[1], at[2] + d[1]])
    let near = 0
    if (from) ring.forEach((q, i) => { if (Math.hypot(q[0] - from[0], q[2] - from[2]) < Math.hypot(ring[near][0] - from[0], ring[near][2] - from[2])) near = i })
    ring.slice(near).concat(ring.slice(0, near)).forEach(q => out.push(q))
  })
  return out
}
// the order the machines are visited: the one by the last hiding place first
function ixnRounds(o) {
  const list = Object.keys(o.machines).filter(k => o.machines[k].done)
  if (!o.last) return list
  const far = k => Math.hypot(o.machines[k].at[1] - o.last[0], o.machines[k].at[2] - o.last[1], o.machines[k].at[3] - o.last[2])
  return list.sort((a, b) => far(a) - far(b))
}

const IXN_CLEAR = /(^minecraft:(air|cave_air|void_air|torch|wall_torch|ladder|vine|chain|scaffolding|iron_bars)$)|glass|_pane$|_leaves$|_fence$/
// Does the eye see the casing? get(x, y, z) gives a block id. `through`: how many solid blocks it looks through.
function ixnSight(get, eye, casing, through) {
  const to = [casing[0] + 0.5, casing[1] + 0.5, casing[2] + 0.5]
  const d = [to[0] - eye[0], to[1] - eye[1], to[2] - eye[2]], len = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2])
  if (len > IXN_REACH) return false
  const seen = {}, own = Math.floor(eye[0]) + ' ' + Math.floor(eye[1]) + ' ' + Math.floor(eye[2])
  let solid = 0
  for (let t = 0.25; t < len; t += 0.25) {
    let x = Math.floor(eye[0] + d[0] * t / len), y = Math.floor(eye[1] + d[1] * t / len), z = Math.floor(eye[2] + d[2] * t / len)
    if (x == casing[0] && y == casing[1] && z == casing[2]) return true
    let key = x + ' ' + y + ' ' + z
    if (key == own || seen[key]) continue
    seen[key] = true
    if (!IXN_CLEAR.test(get(x, y, z)) && ++solid > through) return false
  }
  return true
}
// What the searcher at `eye` finds among the owner's machines: a running one is heard, a cut one must be seen
function ixnSearch(o, k, get, eye, era, day) {
  const m = o.machines[k]
  if (!m || !m.done || m.declared || ixnSealed(m, day)) return false
  let c = m.at.slice(1)   // m.at is [dimension, x, y, z]
  if (Math.hypot(c[0] + 0.5 - eye[0], c[1] + 0.5 - eye[1], c[2] + 0.5 - eye[2]) > IXN_REACH) return false
  return !m.cut || ixnSight(get, eye, c, ixnThrough(era))
}

// what each machine does, halved once declared
const ixnCountEvery = m => m.declared ? 400 : 200          // ticks between two looks of the counting eye
const ixnLead = m => m.declared ? 1200 : 2400              // ticks of warning ahead of a storm
const ixnCarry = m => m.declared ? 32 : 100000             // goods the loading hand lifts at one call
const ixnPressAges = m => m.declared ? 2 : 1               // ages one plan fragment lasts
const ixnEyeReach = m => m.declared ? 24 : 48
const ixnRest = m => m.declared ? 0.75 : 0.5               // share of the rest left between two harvest patrols
