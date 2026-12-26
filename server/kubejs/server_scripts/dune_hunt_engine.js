// Beasts of Salusa: track and trap. The rules only, no game call (tools/test_hunt.js runs this file alone).
// A beast has habits drawn for each hunt. The signs of its ground tell them raw, and last season's signs tell of another
// beast: only their age gives them away. The hunter reads, chooses, sets the trap, then plays the part the beast asks for.
// Each beast wants another act: the tiger an ambush, the pack a drive, the scorpion a call, the bull a charge; and on other
// worlds (world) the hound a trail to lay, the lion a stalk, the sandtrout a gathering.
// To add a beast: a row in HNT_BEASTS, its signs in the texts (hnt.s.<beast>.<habit>.<value>.<1|2>) and one hnt<Act>Tick.
// Film and books know the Laza tiger, the bulls of Salusa, the lion of House Corrino and the children who catch sandtrout.
// The wolf packs and the giant scorpion of Salusa, and the hounds gone wild of Giedi Prime, are ours.

const HNT = {
  rate: 5,          // solari for a planned minute, like a crossing
  tries: 3,         // spoiled traps before the beast leaves its ground
  loss: 0.2,        // part of the pay lost with each
  ground: 60,       // blocks from the heart of the ground to its edge
  near: 40,         // a hunter this near the act takes part in it
  scent: 0.35,      // cosine beyond which the wind carries a scent (or keeps it away)
  hide: [6, 28],    // an ambush: not nearer, not farther
  settle: 3,        // seconds everybody stays low before the tiger dares
  eye: 30           // the bull sees that far
}
// habits: what is drawn. num: the sign gives a number. bait: habits of which the hunter carries the answer.
// parts: bought once a hunt. min: planned minutes to track, to think and set, to act (a guess: a perfect false hunter of test_hunt.js takes a minute and a half in all)
const HNT_BEASTS = {
  tiger: { type: 'laza_tiger', act: 'ambush', count: 1, hp: 120, hit: 14, size: 1.15, min: [3, 2, 3],
    habits: { meat: ['goat', 'bird', 'pig'], width: ['narrow', 'wide'], height: ['high', 'low'] },
    set: { goat: ['minecraft:mutton', 1], bird: ['minecraft:chicken', 1], pig: ['minecraft:porkchop', 1] }, each: true },
  wolves: { type: 'd_wolf', act: 'drive', count: 3, hp: 60, hit: 8, size: 0.95, min: [3, 2, 3],
    habits: { fear: ['cloth', 'fire', 'noise'], nerve: ['shy', 'bold'] },
    set: { cloth: ['minecraft:white_wool', 4], fire: ['minecraft:torch', 4], noise: ['minecraft:chain', 4] } },
  scorpion: { type: 'scorpion', act: 'call', count: 1, hp: 120, hit: 8, size: 1.5, min: [2, 2, 2],
    habits: { beat: [2, 3, 4, 5], pace: ['quick', 'slow'] }, num: 'beat',
    set: { post: ['minecraft:iron_bars', 4] } },
  bull: { type: 'caladan_bull', act: 'charge', count: 1, hp: 200, hit: 12, size: 1.1, min: [2, 2, 3],
    habits: { run: [12, 16, 20], hook: ['left', 'right'] }, num: 'run',
    set: { rope: ['minecraft:lead', 2] }, stays: true },
  hound: { type: 'war_hound', world: 'dune:giedi_prime', act: 'trail', count: 1, hp: 90, hit: 9, size: 1.2, min: [2, 2, 2],
    habits: { rag: ['bone', 'hide', 'coal'], nose: ['ground', 'wind'] },
    set: { bone: ['minecraft:bone', 2], hide: ['minecraft:leather', 2], coal: ['minecraft:coal', 2] }, each: true },
  lion: { type: 'imperial_lion', world: 'dune:kaitain', act: 'stalk', count: 1, hp: 140, hit: 14, size: 1.1, min: [2, 1, 3],
    habits: { calm: [3, 4, 5, 6], eye: ['left', 'right'] }, num: 'calm',
    set: { bowl: ['minecraft:cauldron', 1] } },
  trout: { type: 'sandtrout', world: 'dune:arrakis', act: 'gather', count: 3, hp: 20, hit: 1, size: 1.2, speed: 0.25, apart: 10, min: [2, 1, 4],
    habits: { reach: [4, 5, 6], drop: ['sweet', 'green', 'salt'] }, num: 'reach',
    set: { sweet: ['minecraft:sugar', 2], green: ['minecraft:cactus', 1], salt: ['minecraft:dried_kelp', 2] }, each: true }
}
const HNT_SALUSA = 'dune:salusa_secundus'
const hntWorld = id => HNT_BEASTS[id].world || HNT_SALUSA
const HNT_WORLDS = { 'dune:salusa_secundus': 'op.planet.salusa', 'dune:giedi_prime': 'op.planet.giedi', 'dune:kaitain': 'op.planet.kaitain', 'dune:arrakis': 'hnt.w.arrakis' }
const HNT_AGES = { fresh: 3, old: 3 }     // wordings of each age
const HNT_NUMBER = { rope: 2.5, pen: 5, still: 0.3, post: 2.5, side: 4 }
const HNT_NERVE = { shy: { push: 26, bite: 8 }, bold: { push: 14, bite: 5 } }

function hntRandom(seed) {
  let r = (Math.abs(Math.floor(seed)) % 2147483646) + 1
  return () => { r = r * 48271 % 2147483647; return r / 2147483647 }
}
const hntPick = (rnd, list) => list[Math.floor(rnd() * list.length) % list.length]
const hntHabits = id => Object.keys(HNT_BEASTS[id].habits)
function hntShuffle(rnd, list) {
  let out = list.slice()
  for (let i = out.length - 1; i > 0; i--) { let j = Math.floor(rnd() * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t }
  return out
}
// eight winds, clockwise from the north; the way it blows TO
const HNT_WINDS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']
function hntWind(k) { let a = k * Math.PI / 4; return [Math.sin(a), -Math.cos(a)] }
const hntTurn = (k, rnd) => (k + 2 + Math.floor(rnd() * 5)) % 8     // never nearly the same wind twice

// ---------- the draw ----------
// Each habit has one fresh sign and an old one that says something else; one habit has a second fresh sign.
// The two signs of one habit never have the same wording.
function hntSign(id, habit, value, fresh, rnd, form) {
  return { habit: habit, value: value, form: HNT_BEASTS[id].num == habit ? 0 : form, fresh: fresh, age: 1 + Math.floor(rnd() * (fresh ? HNT_AGES.fresh : HNT_AGES.old)) % 3 }
}
function hntDraw(id, seed) {
  let rnd = hntRandom(seed), beast = HNT_BEASTS[id], nature = {}, signs = []
  hntHabits(id).forEach(h => {
    let real = hntPick(rnd, beast.habits[h]), other = hntPick(rnd, beast.habits[h].filter(v => v != real)), form = rnd() < 0.5 ? 1 : 2
    nature[h] = real
    signs.push(hntSign(id, h, real, true, rnd, form), hntSign(id, h, other, false, rnd, 3 - form))
  })
  let more = hntPick(rnd, hntHabits(id))
  signs.push(hntSign(id, more, nature[more], true, rnd, 1 + Math.floor(rnd() * 2)))
  return { nature: nature, signs: hntShuffle(rnd, signs), wind: Math.floor(rnd() * 8) % 8 }
}
// after a spoiled trap the beast has walked again: one more fresh sign
function hntMore(id, nature, rnd) { let h = hntPick(rnd, hntHabits(id)); return hntSign(id, h, nature[h], true, rnd, 1 + Math.floor(rnd() * 2)) }
const hntSignKey = (id, sign) => 'hnt.s.' + id + '.' + sign.habit + (sign.form ? '.' + sign.value + '.' + sign.form : '')
// what a hunter who trusts only the fresh signs concludes; null: not told yet
function hntDeduce(id, signs) {
  let out = {}
  hntHabits(id).forEach(h => {
    let told = signs.filter(x => x.habit == h && x.fresh)
    out[h] = told.length ? told[0].value : null
  })
  return out
}

// ---------- the ground ----------
// The four gaps of the tiger: narrow or wide, between high or low stones. The rock itself is what the hunter compares.
const HNT_GAPS = [['narrow', 'high'], ['narrow', 'low'], ['wide', 'high'], ['wide', 'low']]
function hntGaps(seed) {
  let rnd = hntRandom(seed + 71), from = rnd() * Math.PI / 2
  return hntShuffle(rnd, HNT_GAPS).map((g, i) => {
    let a = from + i * Math.PI / 2, x = Math.round(Math.cos(a) * 22), z = Math.round(Math.sin(a) * 22), half = g[0] == 'narrow' ? 2 : 4, tall = g[1] == 'high' ? 4 : 1
    // the two stones stand across the way in
    let s = [-Math.sin(a) * half, Math.cos(a) * half]
    return { x: x, z: z, width: g[0], height: g[1], tall: tall, stones: [[x + Math.round(s[0]), z + Math.round(s[1])], [x - Math.round(s[0]), z - Math.round(s[1])]] }
  })
}
// n places, each a short walk from the last, none near the heart nor on a gap
function hntTrail(seed, n, gaps) {
  let rnd = hntRandom(seed + 13), a = rnd() * Math.PI * 2, at = [Math.round(Math.cos(a) * 50), Math.round(Math.sin(a) * 50)], out = [at], way = a + Math.PI * 0.6
  for (let i = 1; i < n; i++) {
    let best = null
    for (let t = 0; t < 40 && !best; t++) {
      let turn = way + (rnd() - 0.5) * (1.4 + t * 0.15), far = 20 + rnd() * 8, x = Math.round(at[0] + Math.cos(turn) * far), z = Math.round(at[1] + Math.sin(turn) * far), mid = Math.hypot(x, z)
      if (mid < 28 || mid > 56 || out.some(o => Math.hypot(o[0] - x, o[1] - z) < 13) || (gaps || []).some(g => Math.hypot(g.x - x, g.z - z) < 8)) continue
      best = [x, z]
      way = turn
    }
    if (!best) { let b = Math.atan2(at[1], at[0]) + 0.5; best = [Math.round(Math.cos(b) * 44), Math.round(Math.sin(b) * 44)] }
    out.push(best)
    at = best
  }
  return out
}
// the prints between two signs: one every two blocks, left and right
function hntPrints(a, b) {
  let dx = b[0] - a[0], dz = b[1] - a[1], far = Math.max(1, Math.hypot(dx, dz)), out = []
  for (let d = 3; d < far - 1; d += 2) {
    let side = out.length % 2 ? 0.35 : -0.35
    out.push([a[0] + 0.5 + dx / far * d - dz / far * side, a[1] + 0.5 + dz / far * d + dx / far * side])
  }
  return out
}

// ---------- the acts ----------
// f: { dt, slack, players: [{ id, x, z, low, moved, close }], beast: [x, z] | null }. close: blocks to the nearest beast.
// slack: 1, more in an easy game, less in a hard one. A tick changes act and answers null or
// { miss: why, who } a spoiled trap, { caught: true }, { come: [x, z] } the beast appears, { go: [x, z], fast } its next step,
// { lost: true } the ground stopped it: nothing counts.
const hntFar = (a, x, z) => Math.hypot(a[0] - x, a[1] - z)
// how much of the way from a to b follows the wind: 1 straight with it, -1 straight against it
function hntAlong(wind, a, b) {
  let w = hntWind(wind), dx = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(dx, dz)
  return n < 0.01 ? 0 : (dx * w[0] + dz * w[1]) / n
}
// the tiger smells who stands where the wind goes from him to the bait
const hntSmelt = (wind, p, gap) => hntAlong(wind, [p.x, p.z], gap) > -HNT.scent

function hntAmbushNew(seed) { return { stage: 'wait', t: 0, hold: 0, side: hntRandom(seed)() < 0.5 ? 1 : -1 } }
function hntAmbushFrom(trap, wind, side) {
  let w = Math.atan2(hntWind(wind)[1], hntWind(wind)[0]) + side * 1.9
  return [trap.at[0] + Math.cos(w) * 34, trap.at[1] + Math.sin(w) * 34]
}
function hntAmbushTick(run, act, f) {
  let gap = run.trap.at, near = f.players.filter(p => hntFar(gap, p.x, p.z) < HNT.near), right = run.trap.gap && run.trap.meat
  act.t += f.dt
  if (act.stage == 'wait') {
    let ready = near.length > 0 && near.every(p => p.low) && near.some(p => hntFar(gap, p.x, p.z) <= HNT.hide[1])
    act.hold = ready ? act.hold + f.dt : 0
    if (act.hold < HNT.settle) return null
    act.t = 0
    act.stage = run.trap.gap ? 'come' : 'none'
    return run.trap.gap ? { come: hntAmbushFrom(run.trap, run.wind, act.side) } : null
  }
  if (act.stage == 'none') return act.t > 12 ? { miss: 'gap' } : null
  if (!near.length) return { lost: true }
  if (act.stage == 'come') {
    let seen = near.find(p => !p.low || hntFar(gap, p.x, p.z) < HNT.hide[0]), smelt = near.find(p => hntSmelt(run.wind, p, gap))
    if (seen) return { miss: 'seen', who: seen.id }
    if (smelt) return { miss: 'smelt', who: smelt.id }
    if (!f.beast) return act.t > 5 ? { lost: true } : null
    let far = hntFar(gap, f.beast[0], f.beast[1])
    if (!right && far <= 11) return { miss: 'meat' }
    if (far <= 2.6) { act.stage = 'eat'; act.t = 0; return { eats: true } }
    return act.t > 45 ? { lost: true } : { go: gap }
  }
  // it eats: the first who stands up pulls the net
  if (near.some(p => !p.low)) return { caught: true }
  return act.t > 14 ? { miss: 'eaten' } : { go: gap }
}

function hntDriveNew() { return { stage: 'wait', t: 0 } }
function hntDriveTick(run, act, f) {
  let near = f.players.filter(p => hntFar([run.x, run.z], p.x, p.z) < HNT.near + 30), nerve = HNT_NERVE[run.nature.nerve]
  act.t += f.dt
  if (act.stage == 'wait') {
    if (!near.some(p => hntFar([run.x, run.z], p.x, p.z) < HNT.near)) return null
    act.stage = 'drive'
    act.t = 0
    return { come: [run.x + 0.5, run.z + 0.5] }
  }
  if (!near.length) return { lost: true }
  if (!f.beast) return act.t > 5 ? { lost: true } : null
  let c = f.beast, bold = near.find(p => p.close < nerve.bite / f.slack)
  if (hntFar(run.trap.at, c[0], c[1]) <= HNT_NUMBER.pen * f.slack) return run.trap.fear ? { caught: true } : { miss: 'fear' }
  if (hntFar([run.x, run.z], c[0], c[1]) > 75) return { miss: 'away' }
  if (bold) return { miss: 'close', who: bold.id }
  // each hunter whose scent the wind brings pushes the pack straight away from him
  let push = [0, 0], many = 0
  near.forEach(p => {
    let far = hntFar(c, p.x, p.z)
    if (far > nerve.push || hntAlong(run.wind, [p.x, p.z], c) < 0.25) return
    many++
    push[0] += (c[0] - p.x) / far
    push[1] += (c[1] - p.z) / far
  })
  let n = Math.hypot(push[0], push[1])
  act.push = many > 0 && n > 0.1
  return act.push ? { go: [c[0] + push[0] / n * 9, c[1] + push[1] / n * 9], fast: true } : { stay: true }
}

// knocks: the ticks of the hits on the post, in order
function hntBeat(knocks) {
  if (knocks.length < 2) return null
  return { beat: knocks.length, pace: (knocks[knocks.length - 1] - knocks[0]) / (knocks.length - 1) < 14 ? 'quick' : 'slow' }
}
function hntCallNew(seed) { return { stage: 'wait', t: 0, a: hntRandom(seed)() * Math.PI * 2 } }
// f.beat: what has just been knocked. f.hit: somebody has struck the post while it comes
function hntCallTick(run, act, f) {
  let post = run.trap.at, near = f.players.filter(p => hntFar(post, p.x, p.z) < HNT.near)
  act.t += f.dt
  if (act.stage == 'wait') {
    if (!f.beat) return null
    if (f.beat.beat != run.nature.beat || f.beat.pace != run.nature.pace) return { miss: 'beat' }
    act.stage = 'come'
    act.t = 0
    act.todo = near.slice(0, 3).map(p => p.id)
    return { come: [post[0] + Math.cos(act.a) * 24, post[1] + Math.sin(act.a) * 24] }
  }
  if (!near.length) return { lost: true }
  let far = f.beast ? hntFar(post, f.beast[0], f.beast[1]) : 99
  if (f.hit) return far <= HNT_NUMBER.post * f.slack + 0.5 ? { caught: true } : { miss: 'early' }
  // two seconds to stand still, then every step is felt
  let felt = act.t > 2 ? near.find(p => p.moved > HNT_NUMBER.still * f.slack) : null
  if (felt) return { miss: 'felt', who: felt.id }
  if (!f.beast) return act.t > 5 ? { lost: true } : null
  if (act.stage == 'come') {
    // it feels its way past the hunters first
    let next = act.todo.length ? near.find(p => p.id == act.todo[0]) : null
    if (act.todo.length && (!next || next.close < 4)) { act.todo.shift(); next = null }
    if (!act.todo.length && far <= HNT_NUMBER.post) { act.stage = 'under'; act.t = 0; return { under: true } }
    if (act.t > 60) return { lost: true }
    return { go: next ? [next.x, next.z] : post }
  }
  return act.t > 10 ? { miss: 'gone' } : { go: post }
}

function hntChargeNew() { return { stage: 'wait', t: 0 } }
// where a charge from b toward p ends: straight for its run, thrown to the side of its good horn at the end
function hntChargeEnd(b, p, nature) {
  let n = Math.max(0.01, hntFar(b, p[0], p[1])), d = [(p[0] - b[0]) / n, (p[1] - b[1]) / n], side = nature.hook == 'right' ? HNT_NUMBER.side : -HNT_NUMBER.side
  return { mid: [b[0] + d[0] * nature.run * 0.65, b[1] + d[1] * nature.run * 0.65], end: [b[0] + d[0] * nature.run - d[1] * side, b[1] + d[1] * nature.run + d[0] * side] }
}
function hntChargeTick(run, act, f) {
  let near = f.players.filter(p => hntFar([run.x, run.z], p.x, p.z) < HNT.near + 10)
  act.t += f.dt
  if (act.stage == 'wait') {
    if (!near.some(p => hntFar([run.x, run.z], p.x, p.z) < HNT.near)) return null
    act.stage = 'graze'
    act.t = 0
    return { come: [run.x + 0.5, run.z + 0.5] }
  }
  if (!near.length) return { lost: true }
  if (!f.beast) return act.t > 5 ? { lost: true } : null
  let b = f.beast
  if (act.stage == 'graze') {
    // it sees who stands; a low hunter walks around it in peace
    let first = near.filter(p => !p.low && hntFar(b, p.x, p.z) <= HNT.eye).sort((p, q) => hntFar(b, p.x, p.z) - hntFar(b, q.x, q.z))[0]
    if (!first || act.t < 4) return null
    act.stage = 'paw'
    act.t = 0
    act.who = first.id
    return { paw: first.id }
  }
  if (act.stage == 'paw') {
    let him = near.find(p => p.id == act.who)
    if (!him) { act.stage = 'graze'; act.t = 0; return null }
    if (act.t < 3) return { face: [him.x, him.z] }
    let way = hntChargeEnd(b, [him.x, him.z], run.nature)
    act.stage = 'run'
    act.t = 0
    act.mid = way.mid
    act.end = way.end
    return { go: way.mid, fast: true, off: true }
  }
  // run: the game side watches the horns between two seconds and gives f.gored
  if (f.gored) return { miss: 'gored', who: f.gored }
  if (act.mid && hntFar(act.mid, b[0], b[1]) < 3) act.mid = null
  if (!act.mid && hntFar(act.end, b[0], b[1]) < 1.6) {
    if (hntFar(run.trap.at, b[0], b[1]) <= HNT_NUMBER.rope * f.slack) return { caught: true }
    return { miss: 'rope' }
  }
  if (act.t > 9) { act.stage = 'graze'; act.t = 0; return { stopped: true } }
  return { go: act.mid || act.end, fast: true }
}

// The hound follows whoever came to the heart of its ground. A nose to the ground walks in their very steps, a nose in the
// wind goes straight to them, but only where the wind carries them to it. Either way the cage must be on its road.
const HNT_HOUND = { door: 14, start: 10, cage: 2.6, turn: 8, bite: 2.2, cold: 30, pace: 1.35 }
function hntTrailNew() { return { stage: 'wait', t: 0, cold: 0, path: [] } }
function hntTrailTick(run, act, f) {
  let near = f.players.filter(p => hntFar([run.x, run.z], p.x, p.z) < 85), cage = run.trap.at
  act.t += f.dt
  if (act.stage == 'wait') {
    let first = near.find(p => hntFar([run.x, run.z], p.x, p.z) < HNT_HOUND.door)
    if (!first) return null
    act.stage = 'scent'
    act.t = 0
    act.who = first.id
    return { say: 'scent' }
  }
  let him = near.find(p => p.id == act.who)
  if (!him) return { lost: true }
  let last = act.path[act.path.length - 1]
  if (!last || hntFar(last, him.x, him.z) > 1.5) act.path.push([Math.round(him.x * 10) / 10, Math.round(him.z * 10) / 10])
  if (act.stage == 'scent') {
    if (act.t < HNT_HOUND.start) return null
    act.stage = 'track'
    act.t = 0
    return { come: act.path[0] }
  }
  if (!f.beast) return act.t > 5 ? { lost: true } : null
  let c = f.beast, far = hntFar(cage, c[0], c[1]), bit = near.find(p => p.close < HNT_HOUND.bite)
  if (far <= HNT_HOUND.cage * Math.max(0.8, f.slack)) return run.trap.rag ? { caught: true } : { miss: 'rag' }
  if (!run.trap.rag && far <= HNT_HOUND.turn) return { miss: 'rag' }
  if (bit) return { miss: 'caught_you', who: bit.id }
  if (act.t > 100) return { miss: 'cold' }
  if (run.nature.nose == 'wind') {
    act.cold = hntAlong(run.wind, [him.x, him.z], c) > HNT.scent ? 0 : act.cold + f.dt
    if (act.cold > HNT_HOUND.cold) return { miss: 'cold' }
    return act.cold ? { stay: true } : { go: [him.x, him.z], pace: HNT_HOUND.pace }
  }
  // where the steps cross, it takes the newest: a loop is a shorter road for it
  for (let i = act.path.length - 1; i >= 0; i--) if (hntFar(act.path[i], c[0], c[1]) < 2.5) { act.path.splice(0, i + 1); break }
  return { go: act.path[0] || [him.x, him.z], pace: HNT_HOUND.pace }
}

// The lion drinks with its head down for as long as its habit wants, then looks up. Its good eye guards one side.
const HNT_LION = { far: 12, look: 3, reach: 2.6, eye: 8, step: 0.6, loud: 2.6, sips: 14 }
function hntStalkNew(seed) { return { stage: 'wait', t: 0, hold: 0, sips: 0, a: hntRandom(seed)() * Math.PI * 2 } }
// it comes by the way that keeps farthest from everybody
function hntStalkWay(bowl, near, a) {
  let best = a, room = -1
  for (let i = 0; i < 12; i++) {
    let way = a + i * Math.PI / 6, free = 999
    for (let d = 2; d <= 30; d += 4) near.forEach(p => { free = Math.min(free, hntFar([bowl[0] + Math.cos(way) * d, bowl[1] + Math.sin(way) * d], p.x, p.z)) })
    if (free > room + 0.5) { room = free; best = way }
  }
  return best
}
// is p on the side of its bad eye? face: where its head points
function hntBlind(b, face, p, eye) {
  let n = Math.max(0.01, hntFar(b, face[0], face[1])), right = [-(face[1] - b[1]) / n, (face[0] - b[0]) / n], off = (p.x - b[0]) * right[0] + (p.z - b[1]) * right[1]
  return (eye == 'right' ? off : -off) > -0.8
}
function hntStalkTick(run, act, f) {
  let bowl = run.trap.at, near = f.players.filter(p => hntFar(bowl, p.x, p.z) < HNT.near), nature = run.nature
  act.t += f.dt
  if (act.stage == 'wait') {
    let ready = near.length > 0 && near.every(p => p.low && hntFar(bowl, p.x, p.z) >= HNT_LION.far)
    act.hold = ready ? act.hold + f.dt : 0
    if (act.hold < HNT.settle) return null
    act.stage = 'come'
    act.t = 0
    act.a = hntStalkWay(bowl, near, act.a)
    return { come: [bowl[0] + Math.cos(act.a) * 30, bowl[1] + Math.sin(act.a) * 30] }
  }
  if (!near.length) return { lost: true }
  if (!f.beast) return act.t > 5 ? { lost: true } : null
  let b = f.beast, up = near.find(p => !p.low)
  if (up) return { miss: 'seen', who: up.id }
  if (act.stage == 'come') {
    let there = [bowl[0] + Math.cos(act.a) * 1.6, bowl[1] + Math.sin(act.a) * 1.6]
    if (hntFar(there, b[0], b[1]) < 1) { act.stage = 'drink'; act.t = 0; return { head: 'down', face: bowl } }
    if (near.some(p => p.close < 6)) return { miss: 'moved', who: near.find(p => p.close < 6).id }
    return act.t > 45 ? { lost: true } : { go: there }
  }
  let loud = near.find(p => p.moved > HNT_LION.loud * f.slack && p.close < 24), side = near.find(p => p.close < HNT_LION.eye && !hntBlind(b, bowl, p, nature.eye))
  if (loud) return { miss: 'loud', who: loud.id }
  if (side) return { miss: 'eye', who: side.id }
  if (act.stage == 'look') {
    // the first second belongs to the step that was under way
    let moved = act.t > 1.2 ? near.find(p => p.moved > HNT_LION.step * f.slack) : null
    if (moved) return { miss: 'moved', who: moved.id }
    if (act.t < HNT_LION.look) return { face: bowl, up: true }
    act.stage = 'drink'
    act.t = 0
    return { head: 'down', face: bowl }
  }
  if (near.some(p => p.close <= HNT_LION.reach)) return { caught: true }
  if (act.t < nature.calm) return { face: bowl }
  if (++act.sips >= HNT_LION.sips) return { miss: 'drunk' }
  act.stage = 'look'
  act.t = 0
  return { head: 'up', face: bowl, up: true }
}

// The sandtrout: each crawls to the nearest low hand within its reach. Two that touch become one skin, and are gone.
// f.list: { id, x, z } of each. One tick may bring one into the pot (take).
const HNT_TROUT = { pot: 2.4, turn: 5, touch: 1.7, pace: 1.1, time: 300 }
function hntGatherNew() { return { stage: 'wait', t: 0, kept: 0, all: 0 } }
function hntGatherTick(run, act, f) {
  let near = f.players.filter(p => hntFar([run.x, run.z], p.x, p.z) < HNT.near + 20), pot = run.trap.at
  act.t += f.dt
  if (act.stage == 'wait') {
    if (!near.some(p => hntFar([run.x, run.z], p.x, p.z) < HNT.near)) return null
    act.stage = 'gather'
    act.t = 0
    return { come: [run.x + 0.5, run.z + 0.5] }
  }
  if (!near.length) return { lost: true }
  let list = f.list || []
  if (!act.all) { act.all = list.length; return act.all || act.t < 5 ? null : { lost: true } }
  if (list.length < act.all - act.kept) return { lost: true }
  for (let i = 0; i < list.length; i++) for (let j = 0; j < i; j++) if (hntFar([list[i].x, list[i].z], list[j].x, list[j].z) < HNT_TROUT.touch) return { miss: 'joined' }
  let home = list.find(c => hntFar(pot, c.x, c.z) <= HNT_TROUT.pot * Math.max(0.8, f.slack)), balk = list.find(c => hntFar(pot, c.x, c.z) <= HNT_TROUT.turn)
  if (!run.trap.drop && balk) return { miss: 'drop' }
  if (home) {
    act.kept++
    return act.kept >= act.all ? { caught: true } : { take: home.id, left: act.all - act.kept }
  }
  if (act.t > HNT_TROUT.time) return { miss: 'dried' }
  return { each: list.map(c => {
    let hand = near.filter(p => p.low && hntFar([c.x, c.z], p.x, p.z) <= run.nature.reach).sort((p, q) => hntFar([c.x, c.z], p.x, p.z) - hntFar([c.x, c.z], q.x, q.z))[0]
    return { id: c.id, to: hand ? [hand.x, hand.z] : null }
  }), pace: HNT_TROUT.pace }
}
const HNT_ACTS = {
  ambush: { make: hntAmbushNew, tick: hntAmbushTick },
  drive: { make: hntDriveNew, tick: hntDriveTick },
  call: { make: hntCallNew, tick: hntCallTick },
  charge: { make: hntChargeNew, tick: hntChargeTick },
  trail: { make: hntTrailNew, tick: hntTrailTick },
  stalk: { make: hntStalkNew, tick: hntStalkTick },
  gather: { make: hntGatherNew, tick: hntGatherTick }
}

// ---------- the numbers ----------
const hntMinutes = id => HNT_BEASTS[id].min.reduce((a, b) => a + b, 0)
const hntPay = (id, misses) => Math.round(HNT.rate * hntMinutes(id) * Math.max(0, 1 - HNT.loss * misses))
// row: opsRow(players), factor: opsFactor(difficulty) (dune_ops_engine.js)
const hntCount = (id, row, factor) => HNT_BEASTS[id].count > 1 ? Math.min(8, Math.max(2, Math.round(HNT_BEASTS[id].count * row[2] * factor))) : 1
const hntHealth = (id, row, factor) => Math.round(HNT_BEASTS[id].hp * row[2] * factor)
