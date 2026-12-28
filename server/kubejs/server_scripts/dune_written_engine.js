// The written missions: two puzzles that are the heart of one operation each. Rules only, without a single game call
// (tested by tools/test_written.js); the game side is in dune_written_acts.js, the operations in dune_written_data.js.
// A puzzle is a plain state kept in the run (saved with it). Every station is a barrel in the world:
//   init(rnd) -> state          count -> number of stations
//   view(st, i) -> { lines: [text], buttons: [[key, color, verb, arg, ...text args]] }
//   act(st, i, verb, arg) -> [text]; it sets st.done (with st.flag, the choice) or st.lost
// A text is [key, ...args], an argument being a string, a number or another text. Keys start with `wr.`.

const wrInt = (rnd, a, b) => a + Math.floor(rnd() * (b - a + 1))
function wrShuffle(rnd, list) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(rnd() * (i + 1)), t = a[i]
    a[i] = a[j]
    a[j] = t
  }
  return a
}
const wrRange = n => { const a = []; for (let i = 0; i < n; i++) a.push(i); return a }
const wrSum = a => a.reduce((s, x) => s + x, 0)
const wrIndex = (arg, n) => { const i = Number(arg); return String(arg) !== '' && i === Math.floor(i) && i >= 0 && i < n ? i : -1 }
function wrPerms(list) {
  if (list.length < 2) return [list]
  let out = []
  list.forEach((x, i) => wrPerms(list.slice(0, i).concat(list.slice(i + 1))).forEach(rest => { out.push([x].concat(rest)) }))
  return out
}
// the last move of a solved puzzle: two ends, written in the run as a flag
function wrChoice(st, flags) {
  return flags.map(f => ['wr.choice.' + f, f == flags[0] ? 'green' : 'gold', 'choose', f])
}
function wrChoose(st, arg, flags) {
  if (!st.solved || st.done || flags.indexOf(String(arg)) < 0) return []
  st.done = true
  st.flag = String(arg)
  return [['wr.chosen.' + st.flag]]
}

// ---------- 1. the three valves of a nursery station ----------
// Four beds, three valves. A valve feeds two beds at once, and which two is only learnt by opening it.
// Station 3 is the gauge: it alone shows the levels, what each bed needs, and drains (the water drained is lost).
const WR_PAIRS = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]
// the least water still needed: how often each valve is opened, then what has to be drained
function wrValveCost(st) {
  let best = 1e9
  for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) for (let c = 0; c < 7; c++) {
    let level = st.level.slice(), n = [a, b, c]
    n.forEach((times, v) => st.pipes[v].forEach(bed => { level[bed] += times }))
    if (level.some((l, k) => l < st.want[k])) continue
    let cost = 2 * (a + b + c) + wrSum(level.map((l, k) => l - st.want[k]))
    if (cost < best) best = cost
  }
  return best
}
const wrValves = {
  count: 4,
  init: rnd => {
    let pipes = []
    do pipes = wrShuffle(rnd, WR_PAIRS).slice(0, 3)
    while (wrRange(4).some(bed => !pipes.some(p => p.indexOf(bed) >= 0)))
    const times = [wrInt(rnd, 1, 2), wrInt(rnd, 1, 3), wrInt(rnd, 1, 2)], want = [0, 0, 0, 0]
    times.forEach((n, v) => pipes[v].forEach(bed => { want[bed] += n }))
    return { pipes: pipes, want: want, level: [0, 0, 0, 0], water: 2 * wrSum(times) + 6, known: [false, false, false] }
  },
  view: (st, i) => {
    if (i < 3) return {
      lines: [['wr.valves.valve', i + 1, st.known[i] ? ['wr.valves.feeds', st.pipes[i][0] + 1, st.pipes[i][1] + 1] : ['wr.valves.unknown']], ['wr.valves.tank', st.water]],
      buttons: st.solved ? [] : [['wr.button.open', 'aqua', 'open', String(i)]]
    }
    const lines = [['wr.valves.tank', st.water]].concat(wrRange(4).map(k => ['wr.valves.bed', k + 1, st.level[k], st.want[k]]))
    if (st.solved) return { lines: lines.concat([['wr.valves.ripe']]), buttons: wrChoice(st, ['tribe', 'duke']) }
    return { lines: lines, buttons: wrRange(4).filter(k => st.level[k] > 0).map(k => ['wr.button.drain', 'gold', 'drain', String(k), k + 1]) }
  },
  act: (st, i, verb, arg) => {
    if (verb == 'choose') return i == 3 ? wrChoose(st, arg, ['tribe', 'duke']) : []
    if (st.solved) return []
    let say = []
    if (verb == 'open' && i < 3 && Number(arg) === i) {
      if (st.water < 2) return [['wr.valves.dry']]
      st.water -= 2
      st.known[i] = true
      st.pipes[i].forEach(bed => { st.level[bed]++ })
      say = [['wr.valves.flows', st.pipes[i][0] + 1, st.pipes[i][1] + 1]]
    } else if (verb == 'drain' && i == 3) {
      let k = wrIndex(arg, 4)
      if (k < 0 || st.level[k] < 1) return []
      if (st.water < 1) return [['wr.valves.dry']]
      st.water--
      st.level[k]--
      say = [['wr.valves.drained', k + 1]]
    } else return []
    if (st.level.every((l, k) => l == st.want[k])) {
      st.solved = true
      say.push(['wr.valves.solved'])
    } else if (wrValveCost(st) > st.water) {
      st.lost = true
      say.push(['wr.valves.lost'])
    }
    return say
  }
}

// ---------- 2. nine sacks of the quota, one of them false ----------
// Three weighings on a beam with two pans. Sand poured in makes a sack heavy, spice skimmed makes it light.
// Stations: 0 the sacks (off the beam, left pan, right pan), 1 the beam, 2 the steward, who hears one accusation.
const wrScales = {
  count: 3,
  init: rnd => ({ bad: wrInt(rnd, 0, 8), heavy: rnd() < .5, pan: [0, 0, 0, 0, 0, 0, 0, 0, 0], left: 3, log: [], pick: -1 }),
  view: (st, i) => {
    const side = p => wrRange(9).filter(k => st.pan[k] == p).map(k => k + 1).join(' ')
    const beam = [['wr.scales.pans', side(1) || '-', side(2) || '-']]
    if (i == 0) return {
      lines: beam.concat([['wr.scales.sacks']]),
      buttons: st.solved ? [] : wrRange(9).map(k => ['wr.scales.sack' + st.pan[k], st.pan[k] == 1 ? 'aqua' : st.pan[k] == 2 ? 'gold' : 'gray', 'move', String(k), k + 1])
    }
    if (i == 1) return {
      lines: beam.concat([['wr.scales.left', st.left]], st.log.map(w => ['wr.scales.was.' + w[2], w[0], w[1]])),
      buttons: st.solved ? [] : [['wr.button.weigh', 'green', 'weigh', ''], ['wr.button.clear', 'gray', 'clear', '']]
    }
    if (st.solved) return { lines: [['wr.scales.caught', st.bad + 1]], buttons: wrChoice(st, ['denounce', 'cover']) }
    if (st.pick < 0) return { lines: [['wr.scales.accuse']], buttons: wrRange(9).map(k => ['wr.scales.sack0', 'yellow', 'pick', String(k), k + 1]) }
    return { lines: [['wr.scales.how', st.pick + 1]], buttons: [['wr.button.sand', 'yellow', 'accuse', 'heavy'], ['wr.button.skim', 'yellow', 'accuse', 'light'], ['wr.button.back', 'gray', 'pick', '-1']] }
  },
  act: (st, i, verb, arg) => {
    if (verb == 'choose') return i == 2 ? wrChoose(st, arg, ['denounce', 'cover']) : []
    if (st.solved) return []
    if (verb == 'move' && i == 0) {
      let k = wrIndex(arg, 9)
      if (k >= 0) st.pan[k] = (st.pan[k] + 1) % 3
      return []
    }
    if (verb == 'clear' && i == 1) { st.pan = st.pan.map(() => 0); return [] }
    if (verb == 'weigh' && i == 1) {
      if (!st.left) return [['wr.scales.no_more']]
      let l = wrRange(9).filter(k => st.pan[k] == 1), r = wrRange(9).filter(k => st.pan[k] == 2)
      if (!l.length || l.length != r.length) return [['wr.scales.uneven']]
      let tilt = l.indexOf(st.bad) >= 0 ? (st.heavy ? 'l' : 'r') : r.indexOf(st.bad) >= 0 ? (st.heavy ? 'r' : 'l') : 'e'
      st.left--
      st.log.push([l.map(k => k + 1).join(' '), r.map(k => k + 1).join(' '), tilt])
      return [['wr.scales.was.' + tilt, l.map(k => k + 1).join(' '), r.map(k => k + 1).join(' ')]]
    }
    if (verb == 'pick' && i == 2) {
      st.pick = wrIndex(arg, 9)
      return []
    }
    if (verb == 'accuse' && i == 2 && st.pick >= 0 && (arg == 'heavy' || arg == 'light')) {
      if (st.pick == st.bad && (arg == 'heavy') == st.heavy) {
        st.solved = true
        return [['wr.scales.right']]
      }
      st.lost = true
      return [['wr.scales.wrong', st.bad + 1]]
    }
    return []
  }
}

const WR = { wr_valves: wrValves, wr_scales: wrScales }
const wrIs = step => !!step && !!WR[step.kind]
