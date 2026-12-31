// priority: 1
// The network of Kynes (Addition 5): stations 2 to 8, each with one fault to understand. Rules only, without a game
// call (tools/test_network.js runs this file alone). Game side: dune_network.js. Station 1 is the D1 operation.
// Places are offsets [dx, dz] from the middle of the yard; a piece stands on its slot, one block above it, or on the
// sand itself for the plants of station 5.

const NET_IDS = [2, 3, 4, 5, 6, 7, 8]
const NET_KIT = [['minecraft:copper_ingot', 2], ['minecraft:redstone', 1]]   // spent by every trial
const NET_PAY = 24                                                           // solari, once for each player there when a station works
const NET_DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]                          // north, east, south, west
const NET_MARKS = { wrap: ['red', 'blue', 'grey'], stamp: ['hawk', 'ring', 'wave'] }
const NET_CUT = { pay: 32, water: 4 }                                        // what a cutter costs, doubled once one was taken
const NET_LAYERS = ['storm', 'water', 'wind', 'spice', 'worm']              // one more for each station that works
const NET_CHOICE_AT = 3                                                      // working stations before the group chooses

function netRng(seed) {
  let r = (Number(seed) >>> 0) || 1
  return n => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return Math.floor(r / 4294967296 * n) }
}
function netShuffle(rng, list) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) { let j = rng(i + 1), t = a[i]; a[i] = a[j]; a[j] = t }
  return a
}
const netAt = (dir, far) => [NET_DIRS[dir][0] * far, NET_DIRS[dir][1] * far]

function netDraw(id, seed) {
  const rng = netRng(seed * 31 + id * 7919)
  if (id == 2) {
    // two sides get the night wind: the colder of them at dawn is the right one, and a still side is colder yet
    let w = rng(4), windward = [w, (w + 1) % 4], still = [(w + 2) % 4, (w + 3) % 4]
    let right = windward[rng(2)], other = windward[0] == right ? windward[1] : windward[0], trap = still[rng(2)]
    let dawn = [0, 0, 0, 0], noon = [0, 0, 0, 0]
    dawn[right] = 8 + rng(2); dawn[other] = 13 + rng(2); dawn[trap] = 4 + rng(2)
    noon[right] = 41 + rng(2); noon[other] = 35 + rng(2); noon[trap] = 38 + rng(2)
    let last = still[0] == trap ? still[1] : still[0]
    dawn[last] = 15 + rng(2); noon[last] = 44 + rng(2)
    return { w: w, right: right, dawn: dawn, noon: noon }
  }
  if (id == 3) return { w: rng(4), strong: rng(2) == 1, pit: [-1, 1, 3][rng(3)] }
  if (id == 4) {
    let ground = netShuffle(rng, ['sound', 'crack', 'trout']), sunny = [false, false, false]
    let sound = ground.indexOf('sound')
    sunny[sound] = rng(2) == 1
    sunny[(sound + 1) % 3] = false
    sunny[(sound + 2) % 3] = rng(2) == 1
    return { ground: ground, sunny: sunny }
  }
  if (id == 5) { let w = rng(4); return { w: w, slip: (w + 2) % 4 } }
  if (id == 6) {
    let order = netShuffle(rng, [0, 1, 2]), ridge = [null, null, null]
    let good = order[0], wild = order[1], blind = order[2]
    ridge[good] = netShuffle(rng, rng(2) == 1 ? [2, 1 + rng(2)] : [1, 1])
    ridge[wild] = [1, 1]
    ridge[blind] = netShuffle(rng, [3, 1 + rng(2)])
    return { ridge: ridge, good: good, wild: wild }
  }
  if (id == 7) {
    let wrap = rng(3), stamp = rng(3), right = [wrap, stamp]
    let marks = netShuffle(rng, [right, [wrap, (stamp + 1 + rng(2)) % 3], [(wrap + 1 + rng(2)) % 3, stamp]])
    return { marks: marks, right: marks.indexOf(right) }
  }
  return { w: rng(4) }   // 8
}

// [dx, dz] of each slot. Station 5 has six spots of sand on each of the four faces, in the order of NET_DIRS.
function netSlots(id, scn) {
  if (id == 2 || id == 8) return [0, 1, 2, 3].map(d => netAt(d, 3))
  if (id == 3) return [2, 4, 6].map(far => netAt(scn.w, far))
  if (id == 4) return [[-4, 2], [0, 4], [4, 2]]
  if (id == 5) {
    let out = []
    NET_DIRS.forEach(d => { [2, 3].forEach(far => [-1, 0, 1].forEach(side => out.push([d[0] * far - d[1] * side, d[1] * far + d[0] * side]))) })
    return out
  }
  if (id == 6) return [[-3, 8], [0, 8], [3, 8]]
  return []
}
const NET_PEDESTAL = 'minecraft:chiseled_sandstone'
const netRaised = id => id != 7
// station 5 is planted: its beds are rock sand, the ground the pioneer plants of the pack take (dune_wikidesert_plants.js)
const netBed = id => id == 5 ? 'dunemm:rocksand' : NET_PEDESTAL

// Our own blocks, besides the pedestals and the instruments: [dx, dy, dz, block], dy 0 = first block above the sand
function netFixed(id, scn) {
  const out = []
  if (id == 2) out.push([0, 0, 0, 'minecraft:sandstone_wall'])
  if (id == 3) {
    for (let y = 0; y < 3; y++) out.push([0, y, 0, 'minecraft:iron_bars'])
    let pit = netAt(scn.w, scn.pit)
    out.push([pit[0], 0, pit[1], 'minecraft:red_sandstone'])
  }
  if (id == 5) out.push([0, 0, 0, 'minecraft:sandstone_slab'])
  if (id == 6) {
    let masts = [[-6, 0], [6, 0]]
    masts.forEach(m => { out.push([m[0], 0, m[1], 'minecraft:iron_bars'], [m[0], 1, m[1], 'minecraft:lightning_rod']) })
    netSlots(6, scn).forEach((c, i) => masts.forEach((m, j) => {
      const x = Math.round((c[0] + m[0]) / 2 + (j == 0 ? -0.01 : 0.01)), z = Math.round((c[1] + m[1]) / 2)
      for (let y = 0; y < scn.ridge[i][j]; y++) out.push([x, y, z, 'minecraft:smooth_sandstone'])
    }))
  }
  return out
}

// The log and the three instruments of a station: [name, block], placed in a row at the north of the yard
const NET_TOOLS = {
  2: [['dawn', 'minecraft:daylight_detector'], ['noon', 'minecraft:light_weighted_pressure_plate'], ['vane', 'minecraft:lightning_rod']],
  3: [['vane', 'minecraft:lightning_rod'], ['gauge', 'minecraft:bell'], ['tale', 'minecraft:composter']],
  4: [['probe', 'minecraft:grindstone'], ['scale', 'minecraft:composter'], ['sun', 'minecraft:daylight_detector']],
  5: [['vane', 'minecraft:lightning_rod'], ['drift', 'minecraft:composter'], ['soil', 'minecraft:grindstone']],
  6: [['sight', 'minecraft:grindstone'], ['gauge', 'minecraft:bell'], ['wire', 'minecraft:daylight_detector']],
  7: [['rack', 'minecraft:grindstone'], ['till', 'minecraft:composter'], ['track', 'minecraft:daylight_detector']],
  8: [['vane', 'minecraft:lightning_rod'], ['cistern', 'minecraft:composter'], ['plate', 'minecraft:daylight_detector']]
}
const NET_TOOL_AT = [[-4, -7], [-2, -7], [2, -7]], NET_LOG_AT = [0, -7], NET_BENCH_AT = [4, -7], NET_KEEPER_AT = [0, -9]
const netDirKey = d => 'net.dir.' + d

// What an instrument shows: lines of [key, arg…]; an arg starting with '@' is itself a key. placed: see netJudge
function netRead(id, scn, name, placed) {
  const dirs = d => '@' + netDirKey(d)
  if (name == 'vane') return [id == 2 ? ['net.r.vane2', dirs(scn.w), dirs((scn.w + 1) % 4)] : ['net.r.vane', dirs(scn.w)]]
  if (id == 2) {
    if (name == 'dawn') return [['net.r.dawn'].concat(scn.dawn)]
    return [['net.r.noon'].concat(scn.noon)]
  }
  if (id == 3) {
    if (name == 'gauge') return [['net.r.gauge.' + (scn.strong ? 'strong' : 'weak')]]
    return [['net.r.tale.' + (scn.pit < 0 ? 'lee' : 'wind'), Math.abs(scn.pit)]]
  }
  if (id == 4) {
    if (name == 'probe') return scn.ground.map((g, i) => ['net.r.probe.' + (g == 'crack' ? 'hollow' : 'solid'), i + 1])
    if (name == 'scale') return scn.ground.map((g, i) => ['net.r.scale.' + (g == 'trout' ? 'crust' : 'clean'), i + 1])
    return scn.sunny.map((s, i) => ['net.r.sun.' + (s ? 'full' : 'shade'), i + 1])
  }
  if (id == 5) {
    if (name == 'drift') return [['net.r.drift']]
    return [0, 1, 2, 3].map(d => ['net.r.soil', dirs(d), netCount(placed, d, 'dune:wkd_grass'), netCount(placed, d, 'dune:wkd_creosote')])
  }
  if (id == 6) {
    if (name == 'gauge') return [['net.r.sway']]
    if (name == 'wire') return [['net.r.wire']]
    return scn.ridge.map((r, i) => ['net.r.sight', i + 1, r[0], r[1]])
  }
  if (id == 7) {
    let right = scn.marks[scn.right]
    if (name == 'rack') return [['net.r.rack', '@net.stamp.' + NET_MARKS.stamp[right[1]]]]
    if (name == 'till') return [['net.r.till', NET_CUT.pay, NET_CUT.water]]
    return [['net.r.track']]
  }
  if (name == 'cistern') return [['net.r.cistern']]
  return [['net.r.plate']]
}

// The log: what the last keeper wrote. It tells how things work, never what to do.
function netLog(id, scn, era) {
  const head = [['net.log.head.' + (era >= 5 ? 'old' : 'now'), id]]
  if (id == 7) return head.concat([['net.log.7', '@net.wrap.' + NET_MARKS.wrap[scn.marks[scn.right][0]]]])
  return head.concat([['net.log.' + id]])
}

// How many of a plant stand on a face. placed: for each slot the blocks from the bottom up
function netCount(placed, dir, plant) {
  let n = 0
  for (let i = dir * 6; i < dir * 6 + 6; i++) if (placed && placed[i] && placed[i][0] == plant) n++
  return n
}
const netStack = list => { const out = []; for (let i = 0; i < (list || []).length && list[i] && list[i] != 'minecraft:air' && list[i] != 'minecraft:cave_air'; i++) out.push(list[i]); return out }

// placed: for each slot, the ids from the bottom up ([] = nothing). held: the cutter in hand, station 7.
// Returns { ok, why }, and for station 5 { wither: [slot, …] } the plants which die of the mistake.
function netJudge(id, scn, placed, held) {
  const no = why => ({ ok: false, why: why }), yes = { ok: true, why: 'works' }
  if (id == 7) return held === undefined || held === null || held < 0 ? no('7.none') : held == scn.right ? yes : no('7.mark')
  if (id == 5) {
    let slip = scn.slip, grass = netCount(placed, slip, 'dune:wkd_grass'), shrub = netCount(placed, slip, 'dune:wkd_creosote')
    let wither = []
    let off = 0, early = 0
    for (let i = 0; i < 24; i++) {
      let b = placed[i] && placed[i][0]
      if (!b) continue
      if (b == 'dunemm:mesquite_sapling') { early++; wither.push(i) }
      else if (Math.floor(i / 6) != slip && (b == 'dune:wkd_grass' || b == 'dune:wkd_creosote')) { off++; wither.push(i) }
    }
    if (grass >= 4 && shrub >= 1) return { ok: true, why: 'works', wither: [] }
    return { ok: false, why: off ? '5.face' : early ? '5.early' : grass < 4 ? '5.few' : '5.bare', wither: wither }
  }
  const full = []
  placed.forEach((list, i) => { const s = netStack(list); if (s.length) full.push([i, s]) })
  if (!full.length) return no(id + '.none')
  if (full.length > 1) return no(id + '.many')
  const slot = full[0][0], stack = full[0][1]
  if (id == 2) {
    if (stack[0] == 'minecraft:black_concrete') return no('2.hot')
    if (stack[0] != 'minecraft:white_concrete') return no('2.what')
    if (slot != scn.w && slot != (scn.w + 1) % 4) return no('2.dry')
    return slot == scn.right ? yes : no('2.thin')
  }
  if (id == 3) {
    let solid = b => b == 'minecraft:cut_sandstone' || b == 'minecraft:sandstone'
    let h = stack.length
    if (h > 2 || !(stack.every(solid) || stack.every(b => b == 'minecraft:iron_bars'))) return no('3.what')
    let drop = (solid(stack[0]) ? h : h + 2) + (scn.strong ? 1 : 0), lands = [2, 4, 6][slot] - drop
    return lands == scn.pit ? yes : no(lands > scn.pit ? '3.short' : '3.past')
  }
  if (id == 4) {
    if (stack[0] != 'create:basin') return no('4.what')
    if (scn.ground[slot] == 'crack') return no('4.leak')
    if (scn.ground[slot] == 'trout') return no('4.taken')
    if (scn.sunny[slot] && stack[1] != 'minecraft:smooth_stone_slab') return no('4.sun')
    return yes
  }
  if (id == 6) {
    let h = stack.length, r = scn.ridge[slot], need = 2 * Math.max(r[0], r[1]) - 1
    if (!stack.every(b => b == 'create:metal_girder')) return no('6.what')
    if (slot == scn.wild) return no('6.wild')
    return h < need ? no('6.blind') : h > need ? no('6.sway') : yes
  }
  if (stack[0] != 'dune:windtrap') return no('8.what')
  return slot == scn.w ? yes : no('8.lee')
}

// ---------- where the stations are ----------
// A chain from the first station of the pioneers, zigzag along one heading; the eighth lies off to one side.
function netPlaces(seed, ax, az) {
  const rng = netRng(seed + 99), a = rng(360) * Math.PI / 180, fx = Math.sin(a), fz = -Math.cos(a)
  const at = (on, off) => [Math.round(ax + fx * on - fz * off), Math.round(az + fz * on + fx * off)]
  const out = {}
  for (let id = 2; id <= 7; id++) out[id] = at(250 * (id - 1), id % 2 ? 100 : -100)
  out[8] = at(800, 800)
  return out
}
// Compass degrees from one place to another: 0 north (-z), 90 east
const netBearing = (from, to) => (Math.round(Math.atan2(to[0] - from[0], -(to[1] - from[1])) * 180 / Math.PI) + 360) % 360
// The needle near the basalt, at the sixth station, read wrong by this many degrees (east if positive)
function netError(seed) { const rng = netRng(seed + 7); return (rng(2) ? 1 : -1) * (20 + 10 * rng(2)) }
// What a working station teaches about the eighth, from its own log
function netClue(id, seed, places) {
  if (id == 3) return ['net.clue.3', netBearing(places[3], places[8])]
  if (id == 6) return ['net.clue.6', (netBearing(places[6], places[8]) + netError(seed) + 360) % 360]
  if (id == 5) return ['net.clue.5.' + (netError(seed) > 0 ? 'east' : 'west'), Math.abs(netError(seed))]
  return ['net.clue.' + id]
}
const netNext = done => NET_IDS.filter(id => !done[id])[0]
const netCountDone = done => NET_IDS.filter(id => done[id]).length
const netLayers = done => NET_LAYERS.slice(0, Math.min(NET_LAYERS.length, netCountDone(done)))

// ---------- after the choice, the holders and the keepers' needs ----------
// The side which did not get its way asks for something: pay, hand over goods, or refuse and take what comes
const NET_ANGRY = { green: 'factor', spice: 'naib' }
const NET_PLEASED = { green: 'naib', spice: 'factor' }
const NET_ENVOY_LOOK = { naib: 'fremen/knight', factor: 'corrino/noble' }
const NET_ENVOY_AT = { naib: [-5, -5], factor: [5, -5] }
const NET_ASK = {
  green: { pay: ['dune:solari', 96], give: ['dunemm:spice', 12] },
  spice: { pay: ['dune:literjon', 8], give: ['dune:wkd_grass', 24] }
}
const NET_GIFT = { naib: [['dune:wkd_grass', 8], ['dune:wkd_creosote', 4]], factor: [['dune:solari', 48]] }
const NET_SEEN = {   // what each side makes of the choice: standing of the one who chose, and of the answer
  green: { choice: { fremen: 5, corrino: -3, harkonnen: -2 }, pay: { corrino: 3 }, give: { corrino: 3 }, refuse: { fremen: 3, corrino: -5 } },
  spice: { choice: { fremen: -5, corrino: 4, harkonnen: 2 }, pay: { fremen: 3 }, give: { fremen: 4 }, refuse: { fremen: -5, corrino: 3 } }
}
const NET_HELD = [3, 5, 8]          // besides the seventh, which the smugglers hold
const NET_BAND = { held: 3, raid: 5 }
const NET_TOLL = 32
const NET_SUPPLY = {
  2: ['minecraft:white_concrete', 8], 3: ['minecraft:cut_sandstone', 24], 4: ['create:basin', 2], 5: ['dune:wkd_grass', 12],
  6: ['create:metal_girder', 8], 7: ['dune:literjon', 4], 8: ['dune:windtrap', 1]
}
const netAllSupplied = sup => NET_IDS.every(id => !!(sup || {})[id])
// the station at which the group chose, found again in a world saved before the envoys
function netThird(st) {
  if (!st.cell || !st.places) return null
  return NET_IDS.filter(id => Math.floor(st.places[id][0] / 96) == st.cell[0] && Math.floor(st.places[id][1] / 96) == st.cell[1])[0] || null
}
