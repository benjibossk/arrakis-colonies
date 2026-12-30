// priority: 1
// The outings of the smugglers' crew chief: the rules only, no call to the game (tools/test_sortie.js).
// dune_sortie.js gathers what is seen each second and obeys what is answered here.

const SRT_KINDS = ['spice', 'beacons', 'salvage']
const SRT_CONDS = ['sand', 'worm', 'fog']     // 'double' is added for a spice outing only
const SRT_PAY = { 1: 30, 2: 50, 3: 80 }       // solari, to each, docs/BALANCE.md
const SRT_PER_COND = 10
const SRT_SPICE_SECONDS = 150                 // on the patch, for each member present
const SRT_BEACON_HOLD = 8
const SRT_KILLS = 4                           // raiders for each member
const SRT_CACHE_HOLD = 10
const SRT_TOOK_PART = 20                      // seconds near the work before one is paid anything
const SRT_LIMIT = 1500                        // seconds with someone there, then the outing is lost
const SRT_DAY = [1, 0.5, 0.25]                // first outing of the game day, second, the ones after
const SRT_ABOARD_WAIT = 5                     // all there: the carryall leaves after this many seconds
const SRT_REACH = { 1: [250, 300], 2: [300, 370], 3: [370, 450] }

function srtHash(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.codePointAt(i), 16777619)
  return h >>> 0
}
function srtRandom(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function srtShuffle(list, rnd) {
  let out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    let j = Math.floor(rnd() * (i + 1)), t = out[i]
    out[i] = out[j]
    out[j] = t
  }
  return out
}

// The three outings put before a player. n: how many outings they have truly gone on, so the draw holds until then
function srtOffers(uuid, n) {
  let rnd = srtRandom(srtHash(uuid + '/' + n)), kinds = srtShuffle(SRT_KINDS, rnd)
  return [1, 2, 3].map(danger => {
    let kind = kinds[danger - 1]
    let many = danger == 1 ? 1 : danger == 3 ? 2 : 1 + Math.floor(rnd() * 2)
    let pool = kind == 'spice' ? SRT_CONDS.concat('double') : SRT_CONDS
    return { danger: danger, kind: kind, conds: srtShuffle(pool, rnd).slice(0, many) }
  })
}

function srtPay(offer) {
  let pay = SRT_PAY[offer.danger] + SRT_PER_COND * (offer.conds.length - 1)
  return offer.conds.indexOf('double') >= 0 ? Math.floor(pay * 1.5) : pay
}

const srtPoints = (offer, members) => offer.kind == 'beacons' ? Math.min(6, offer.danger + 1 + Math.floor((members - 1) / 2)) : 0

function srtRun(id, offer, members, dist) {
  return {
    id: id, danger: offer.danger, kind: offer.kind, conds: offer.conds, dist: dist,
    phase: 'work', t: 0, got: 0, kills: 0, hold: 0, left: 0, ready: 0,
    points: srtPoints(offer, members.length), done: [], holds: {},
    members: members.map(m => ({ id: m, part: 0 }))
  }
}

// What the spice patch or the raiders ask of those who are there
// fast: the tester's outing, a tenth of the work
const srtNeed = (run, present) => Math.ceil((run.kind == 'spice' ? SRT_SPICE_SECONDS : SRT_KILLS) * Math.max(1, present) / (run.fast ? 10 : 1))

// Between 0 and 1: how much of the work is done. Kept in the run, it never goes down
function srtFraction(run) { return run.finished ? 1 : run.best || 0 }
const srtCountdown = dist => Math.max(90, Math.ceil(dist / 3.5) + 45)

// One second. seen: [{ id, near, goal, pickup, alive }] for the members who are online on Arrakis
//   near: within reach of the work ; goal: on the patch or the cache (true), or the number of the beacon stood at
// Returns the events: 'point', 'killed', 'work_done', 'depart', 'late'. Nobody there: nothing moves.
function srtStep(run, seen, kills) {
  if (run.phase == 'over') return []
  run.kills += kills || 0
  let here = seen.filter(v => run.members.some(m => m.id == v.id))
  if (here.length == 0) return []
  run.t++
  here.forEach(v => { if (v.near && v.alive) run.members.filter(m => m.id == v.id)[0].part++ })
  let events = [], alive = here.filter(v => v.alive)
  if (run.phase == 'work') {
    let part = 0
    if (run.kind == 'spice') {
      let need = srtNeed(run, here.length)
      run.got += alive.filter(v => v.goal === true).length
      part = run.got / need
    } else if (run.kind == 'beacons') {
      for (let i = 0; i < run.points; i++) {
        if (run.done.indexOf(i) >= 0 || !alive.some(v => v.goal === i)) continue
        run.holds[i] = (run.holds[i] || 0) + 1
        if (run.holds[i] >= SRT_BEACON_HOLD) {
          run.done.push(i)
          events.push('point')
        }
      }
      part = run.done.length / run.points
    } else {
      let need = srtNeed(run, here.length)
      if (run.kills >= need) {
        if (!run.cleared) events.push('killed')
        run.cleared = true
        if (alive.some(v => v.goal === true)) run.hold++
      }
      part = 0.8 * Math.min(1, run.kills / need) + 0.2 * Math.min(1, run.hold / SRT_CACHE_HOLD)
    }
    run.best = Math.max(run.best || 0, Math.min(1, part))
    if (run.best >= 1) {
      run.phase = 'leave'
      run.finished = true
      run.left = srtCountdown(run.dist)
      events.push('work_done')
    }
  } else {
    run.left--
    run.ready = alive.length > 0 && alive.every(v => v.pickup) ? run.ready + 1 : 0
    if (run.left <= 0 || run.ready >= SRT_ABOARD_WAIT) {
      run.phase = 'over'
      run.aboard = alive.filter(v => v.pickup).map(v => v.id)
      events.push('depart')
      return events
    }
  }
  if (run.t >= SRT_LIMIT) {
    run.phase = 'over'
    run.aboard = []
    events.push('late')
  }
  return events
}

const srtTookPart = (run, id) => run.members.some(m => m.id == id && m.part >= (run.fast ? 3 : SRT_TOOK_PART))

// What one member is owed. aboard: left with the carryall. paid: outings already paid to them this game day
function srtShare(run, id, aboard, paid) {
  if (!srtTookPart(run, id)) return 0
  let full = srtPay(run) * SRT_DAY[Math.min(paid, SRT_DAY.length - 1)]
  return Math.floor(aboard ? full : full / 4 * srtFraction(run))
}
