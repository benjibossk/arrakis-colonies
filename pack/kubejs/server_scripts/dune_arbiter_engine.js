// The arbiter of the change: three affairs between two Houses, their draws, what can be seen, and what a ruling costs.
// Pure rules, no game calls (tools/test_arbiter.js runs them as they are). The game is in dune_arbiter.js.
// A draw is one integer n: it fixes the puzzle, the two Houses and what the briber asks for, so a draw can be replayed.

const ARB = { lanes: [2, 6, 10, 14, 18], wide: 21, deep: 18, days: [4, 9, 15], pay: { right: 60, wrong: 20 }, bribe: 80,
  rep: { right: 3, favoured: 4, wronged: -6, bribed: -3 }, fee: 30 }
const ARB_KINDS = ['bounds', 'water', 'kanly']
const ARB_PAIRS = [['atreides', 'harkonnen'], ['harkonnen', 'corrino'], ['corrino', 'atreides']]
const ARB_THINGS = ['minecraft:end_rod', 'minecraft:lantern', 'minecraft:flower_pot']
const arbMem = {}

// every puzzle of a kind, in a fixed order
function arbAll(kind) {
  if (arbMem[kind]) return arbMem[kind]
  let out = []
  if (kind == 'bounds') {
    // s: the boundary stones, o: the former line, t: the line in force, f: the forged stumps
    for (let s = 0; s < 5; s++) for (let o = 0; o < 5; o++) for (let t = 0; t < 5; t++) for (let f = 0; f < 5; f++)
      if (t != o && f != o && f != t) out.push({ s: s, o: o, t: t, f: f })
  } else if (kind == 'water') {
    // L lent, c three deliveries entered, b the forged one, h the jars delivered half empty
    for (let l = 0; l < 4; l++) for (let c = 0; c < 27; c++) for (let b = 0; b < 3; b++) for (let h = 0; h < 3; h++)
      out.push({ L: 14 + 2 * l, c: [2 + c % 3, 2 + Math.floor(c / 3) % 3, 2 + Math.floor(c / 9)], b: b, h: 2 * h })
  } else {
    // c the guilty party (0 first House, 1 second, 2 brigands), l the liar, d how the liar miscounts, n what really stands
    // at each stake, p which of the two honest witnesses clears which of the two innocents
    for (let c = 0; c < 3; c++) for (let l = 0; l < 3; l++) for (let d = -1; d <= 1; d += 2) for (let n = 0; n < 27; n++) for (let p = 0; p < 2; p++)
      out.push({ c: c, l: l, d: d, n: [2 + n % 3, 2 + Math.floor(n / 3) % 3, 2 + Math.floor(n / 9)], p: p })
  }
  arbMem[kind] = out
  return out
}
const arbSeeds = kind => arbAll(kind).length * ARB_PAIRS.length * arbOptions(kind, arbAll(kind)[0]).length
function arbDraw(kind, n) {
  let all = arbAll(kind), q = Math.floor(n / all.length), z = all[n % all.length]
  return { kind: kind, n: n, z: z, pair: ARB_PAIRS[q % 3], ask: Math.floor(q / 3) % arbOptions(kind, z).length }
}

// the rulings offered: a lane (0 to 4), a debt in jars, or a party (0, 1, 2)
function arbOptions(kind, z) {
  if (kind == 'bounds') return [0, 1, 2, 3, 4]
  if (kind == 'kanly') return [0, 1, 2]
  let sum = z.c[0] + z.c[1] + z.c[2], g = sum - z.c[z.b], truth = z.L - g + z.h / 2
  let out = [truth]
  // what a careless reader finds: the forged entry counted, the half jars counted full, both
  ;[z.L - sum + z.h / 2, z.L - g, z.L - sum, truth + 1, truth - 1, truth + 2, truth - 2, truth + 3].forEach(v => {
    if (out.length < 5 && v >= 0 && out.indexOf(v) < 0) out.push(v)
  })
  return out.sort((a, b) => a - b)
}
function arbAnswer(kind, z) {
  if (kind == 'bounds') return z.t
  if (kind == 'kanly') return z.c
  return z.L - (z.c[0] + z.c[1] + z.c[2] - z.c[z.b]) + z.h / 2
}

// what stands on the ground: { dx, dz, id, state } blocks and { dx, dz, role, look } people.
// 'banner0' and 'banner1' stand for the banners of the two Houses.
function arbLayout(kind, z) {
  let out = [{ dx: 0, dz: 9, id: 'banner0' }, { dx: ARB.wide - 1, dz: 9, id: 'banner1' }, { dx: 10, dz: 0, id: 'minecraft:lectern' }]
  const block = (dx, dz, id, state) => out.push({ dx: dx, dz: dz, id: id, state: state || '' })
  const npc = (dx, dz, role, look) => out.push({ dx: dx, dz: dz, role: role, look: look })
  if (kind == 'bounds') {
    ;[7, 13].forEach(d => block(ARB.lanes[z.s], d, 'minecraft:chiseled_sandstone'))
    ;[3, 9, 15].forEach(d => { block(ARB.lanes[z.o], d, 'minecraft:blackstone_wall'); block(ARB.lanes[z.t], d, 'minecraft:blackstone_wall') })
    ;[5, 11, 17].forEach(d => block(ARB.lanes[z.f], d, 'minecraft:sandstone_wall'))
    npc(8, 1, 'herder', 'fremen/citizen')
  } else if (kind == 'water') {
    let g = z.c[0] + z.c[1] + z.c[2] - z.c[z.b]
    for (let i = 0; i < g; i++) block(3 + 2 * i, 9, 'minecraft:water_cauldron', i < g - z.h ? '[level=3]' : '[level=1]')
    npc(8, 1, 'warden', 'fremen/builder')
  } else {
    for (let i = 0; i < 3; i++) {
      let x = 4 + 6 * i, seen = z.n[i]
      block(x, 11, 'minecraft:dark_oak_fence')
      ;[[-1, 1], [1, 1], [-1, 3], [1, 3]].slice(0, seen).forEach(d => block(x + d[0], 11 + d[1], ARB_THINGS[i]))
    }
    npc(4, 4, 'w0', 'fremen/courier')
    npc(10, 4, 'w1', 'contrebande/citizen')
    npc(16, 4, 'w2', 'contrebande/courier')
  }
  return out
}

// what is read and heard: lists of [key, args...]; a number is a party to be named (0, 1, 2) when wrapped as { party: n }
function arbTexts(kind, z) {
  if (kind == 'bounds') return { lectern: [['arb.a.register'], [z.t > z.o ? 'arb.a.east' : 'arb.a.west']], herder: [['arb.a.herder']] }
  if (kind == 'water') {
    let lines = [['arb.b.lent', z.L]]
    z.c.forEach((c, i) => lines.push(['arb.b.entry', ARB.days[i], c]))
    lines.push(['arb.b.clause'])
    return { lectern: lines, warden: [['arb.b.storm', ARB.days[z.b]]] }
  }
  let innocents = [0, 1, 2].filter(x => x != z.c), honest = [0, 1, 2].filter(x => x != z.l)
  let out = { lectern: [['arb.c.register']] }
  ;[0, 1, 2].forEach(i => {
    let clears = i == z.l ? z.c : innocents[(honest.indexOf(i) + z.p) % 2]
    out['w' + i] = [['arb.c.say' + i, { party: clears }, i == z.l ? z.n[i] + z.d : z.n[i]]]
  })
  return out
}

// every ruling which agrees with what stands on the ground and with what is read and heard: nothing else is known here
function arbSolve(kind, layout, texts) {
  let count = id => layout.filter(a => a.id == id)
  if (kind == 'bounds') {
    let dark = []
    count('minecraft:blackstone_wall').forEach(a => { let k = ARB.lanes.indexOf(a.dx); if (dark.indexOf(k) < 0) dark.push(k) })
    if (dark.length != 2) return []
    let east = texts.lectern.some(l => l[0] == 'arb.a.east')
    return [east ? Math.max(dark[0], dark[1]) : Math.min(dark[0], dark[1])]
  }
  if (kind == 'water') {
    let storm = texts.warden[0][1], lent = texts.lectern[0][1], sum = 0, full = 0, short = 0
    texts.lectern.filter(l => l[0] == 'arb.b.entry' && l[1] != storm).forEach(l => { sum += l[2] })
    count('minecraft:water_cauldron').forEach(a => { if (a.state == '[level=3]') full++; else short++ })
    return full + short == sum ? [lent - full - short / 2] : []
  }
  let said = [0, 1, 2].map(i => ({ clears: texts['w' + i][0][1].party, true_: texts['w' + i][0][2] == count(ARB_THINGS[i]).length }))
  // one of the three lies, and lies about both things: what they saw and whom they clear
  return [0, 1, 2].filter(c => [0, 1, 2].some(l => said.every((w, i) => i == l ? !w.true_ && w.clears == c : w.true_ && w.clears != c)))
}

// what a ruling brings. reps: by House
function arbPayout(d, ruled) {
  let truth = arbAnswer(d.kind, d.z), right = ruled == truth, bribed = arbOptions(d.kind, d.z)[d.ask] == ruled
  let reps = {}, favoured = null, wronged = null
  if (right) d.pair.forEach(h => { reps[h] = ARB.rep.right })
  else {
    if (d.kind == 'kanly') wronged = ruled < 2 ? ruled : 1 - truth
    else wronged = ruled > truth ? 1 : 0   // a line further east gives the first House ground, a larger debt the lender
    favoured = 1 - wronged
    reps[d.pair[favoured]] = ARB.rep.favoured
    reps[d.pair[wronged]] = ARB.rep.wronged + (bribed ? ARB.rep.bribed : 0)
  }
  return { right: right, bribed: bribed, solari: (right ? ARB.pay.right : ARB.pay.wrong) + (bribed ? ARB.bribe : 0), reps: reps,
    favoured: favoured === null ? null : d.pair[favoured], wronged: wronged === null ? null : d.pair[wronged] }
}
// the House which makes the offer
function arbBriber(d) {
  if (d.kind == 'kanly') return d.ask == 0 ? 1 : 0
  return d.ask >= 2 ? 0 : 1
}
