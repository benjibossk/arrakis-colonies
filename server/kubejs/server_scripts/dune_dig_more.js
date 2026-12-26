// The four field sites of the digs: site cards and rules of their puzzles. No call to the game here, so
// tools/test_dig.js plays them under Node. The game side is dune_dig_fields.js.
// The digs are an invention of the pack. Every puzzle is read on the ground and has a single answer.
// One puzzle: make(rnd) -> its state, cells(f) -> every block it owns, touch(f, cell) and brush(f, cell) ->
// null (not mine) or { say, args, win, lost }. Cells are counted from the corner of the puzzle.

const DFM_AIR = 'minecraft:air'
const DFM_STEPS = [['search', 4], ['puzzle', 6], ['decide', 1]]   // minutes

// box: blocks covered; at: corner of the puzzle in the box (y 0 is the level of the ground); pad: its floor, x z x z;
// stand: where whoever stood there is set down
const DIG_FIELDS = {
  station: {
    template: 'dune:ecological_station', box: [27, 15, 44], pad: [3, 35, 23, 43], at: [4, 1, 37], stand: [13, 1, 42], puzzle: 'experiment',
    caches: [[4, 3, 31], [5, 3, 32], [7, 3, 12], [19, 3, 8], [19, 3, 12], [19, 3, 13], [19, 3, 15], [21, 3, 32], [22, 3, 31]],
    far: [150, 260], price: 100,
    give: { fremen: 10 }, show: { corrino: 8 }, sell: { smugglers: 6, fremen: -4 }
  },
  cliff: {
    template: 'dune:scenery/rock_arch_1', box: [30, 17, 22], pad: [5, 13, 24, 21], at: [8, 1, 14], stand: [14, 1, 20], puzzle: 'strata',
    caches: [], far: [150, 260], price: 100,
    give: { fremen: 10 }, show: { bene_gesserit: 8 }, sell: { smugglers: 6, fremen: -4 }
  },
  shrine: {
    template: 'dune:scenery/round_platform_2', box: [19, 6, 21], pad: null, at: [5, 3, 5], stand: [9, 4, 9], puzzle: 'mosaic',
    caches: [], far: [150, 260], price: 100,
    give: { fremen: 10 }, show: { bene_gesserit: 8 }, sell: { smugglers: 6, fremen: -8 }
  },
  yard: {
    template: 'dune:ship_cargo_yard', box: [20, 11, 26], pad: [0, 18, 19, 25], at: [0, 1, 19], stand: [10, 1, 25], puzzle: 'balance',
    caches: [],
    far: [150, 260], price: 100,
    give: { smugglers: 10 }, show: { corrino: 8, smugglers: -4 }, sell: { harkonnen: 6, smugglers: -6 }
  }
}
const DFM_UNDER = 8                       // blocks saved and filled under the ground level
const DFM_SITES = ['zensunni_camp'].concat(Object.keys(DIG_FIELDS))

// Rhino ignores the map function of Array.from on { length }: the list is written out
const dfmShuffle = (n, rnd) => { let list = []; for (let i = 0; i < n; i++) list.push(i); return digShuffle(list, rnd) }   // dune_dig_engine.js
const dfmSame = (a, b) => a.every((v, i) => v == b[i])
const dfmMiss = (f, say, args) => { f.tries--; return { say: say, args: args.concat([f.tries]), lost: f.tries <= 0 } }

// ---------- station: which soil, which feed, which cover ----------
const DFM_BED = [
  ['minecraft:packed_mud', 'minecraft:coarse_dirt', 'minecraft:clay'],
  ['minecraft:bone_block', 'minecraft:moss_block', 'minecraft:honeycomb_block'],
  ['minecraft:glass', 'minecraft:white_wool', 'minecraft:brown_wool']]
const DFM_GROWN = ['minecraft:potted_dead_bush', 'minecraft:potted_fern', 'minecraft:potted_azalea_bush', 'minecraft:potted_flowering_azalea_bush']
const dfmScore = (a, b) => a.filter((v, i) => v == b[i]).length
const DFM_BEDS = []
for (let i = 0; i < 27; i++) DFM_BEDS.push([Math.floor(i / 9), Math.floor(i / 3) % 3, i % 3])
const dfmFits = (shows, best) => DFM_BEDS.filter(b => shows.every(s => dfmScore(s, b) == dfmScore(s, best)))
const dfmBedCells = (x, z, bed, pot) => [[x, 0, z, DFM_BED[0][bed[0]]], [x, 1, z, pot], [x + 1, 0, z, DFM_BED[1][bed[1]]], [x + 1, 1, z, DFM_BED[2][bed[2]]]]

const DFM_EXPERIMENT = {
  make: rnd => {
    const best = DFM_BEDS[Math.floor(rnd() * 27)]
    let shows = []
    do { shows = dfmShuffle(27, rnd).map(i => DFM_BEDS[i]).filter(b => !dfmSame(b, best)).slice(0, 5) } while (dfmFits(shows, best).length != 1)
    return { best: best, shows: shows, pick: [0, 0, 0], tries: 3 }
  },
  cells: f => {
    let out = []
    f.shows.forEach((bed, i) => { out = out.concat(dfmBedCells(i * 4, 0, bed, DFM_GROWN[dfmScore(bed, f.best)])) })
    return out.concat(dfmBedCells(8, 4, f.pick, 'minecraft:flower_pot'))
  },
  touch: (f, c) => {
    if (c[2] == 0 && c[1] == 1 && c[0] % 4 == 0) return { say: 'station.bed', args: [dfmScore(f.shows[c[0] / 4], f.best)] }
    if (c[2] != 4 || (c[0] == 8 && c[1] == 1)) return null
    const k = c[0] == 8 ? 0 : c[1] == 0 ? 1 : 2
    f.pick[k] = (f.pick[k] + 1) % 3
    return {}
  },
  brush: (f, c) => {
    if (c[0] != 8 || c[1] != 1 || c[2] != 4) return null
    const got = dfmScore(f.pick, f.best)
    return got == 3 ? { win: true } : dfmMiss(f, 'station.wrong', [got])
  }
}

// ---------- cliff: three columns of rock, one of them upside down ----------
const DFM_ROCK = ['minecraft:calcite', 'minecraft:smooth_basalt', 'minecraft:red_sandstone', 'minecraft:packed_mud',
  'minecraft:moss_block', 'minecraft:dark_prismarine', 'minecraft:pink_terracotta']
const DFM_COLUMNS = [[0, 1, 3, 4], [1, 2, 4, 5], [2, 3, 5, 6]]   // ages, oldest first: together they give one single order
const DFM_STRATA = {
  // order[age] = rock; row[place] = rock of the loose samples; over = the column that has fallen over
  make: rnd => ({ order: dfmShuffle(7, rnd), row: dfmShuffle(7, rnd), side: dfmShuffle(3, rnd), over: Math.floor(rnd() * 3), taken: [], tries: 3 }),
  cells: f => {
    let out = []
    f.side.forEach((k, i) => DFM_COLUMNS[k].forEach((age, y) => out.push([2 + i * 4, k == f.over ? 3 - y : y, 0, DFM_ROCK[f.order[age]]])))
    f.row.forEach((rock, i) => out.push([i * 2, 0, 5, f.taken.indexOf(rock) < 0 ? DFM_ROCK[rock] : DFM_AIR]))
    return out
  },
  touch: (f, c) => null,
  brush: (f, c) => {
    if (c[2] != 5 || c[0] % 2) return null
    const rock = f.row[c[0] / 2]
    if (f.taken.indexOf(rock) >= 0) return null
    f.taken.push(rock)
    if (f.taken.length < 7) return { say: 'cliff.take', args: [f.taken.length] }
    let right = 0
    while (right < 7 && f.taken[right] == f.order[right]) right++
    if (right == 7) return { win: true }
    f.taken = []
    return dfmMiss(f, 'cliff.wrong', [right])
  }
}

// ---------- shrine: a floor of 9 x 9 with a hidden symmetry ----------
const DFM_TILES = ['minecraft:white_terracotta', 'minecraft:orange_terracotta', 'minecraft:cyan_terracotta', 'minecraft:black_terracotta']
const DFM_GAP = 'minecraft:gravel'
const DFM_TURNS = [i => 80 - i, i => Math.floor(i / 9) * 9 + 8 - i % 9, i => (8 - Math.floor(i / 9)) * 9 + i % 9,
  i => (i % 9) * 9 + 8 - Math.floor(i / 9)]        // half turn, mirror east-west, mirror north-south, quarter turn
function dfmOrbit(turn, i) { const o = [i]; for (let j = DFM_TURNS[turn](i); j != i; j = DFM_TURNS[turn](j)) o.push(j); return o }
// what a symmetry says of the missing tiles; null when the tiles left contradict it
function dfmRead(tiles, gaps, turn) {
  const said = {}
  for (let i = 0; i < 81; i++) {
    let left = dfmOrbit(turn, i).filter(j => gaps.indexOf(j) < 0).map(j => tiles[j])
    if (left.some(t => t != left[0])) return null
    if (gaps.indexOf(i) >= 0) said[i] = left.length ? left[0] : -1
  }
  return said
}
const DFM_MOSAIC = {
  make: rnd => {
    for (;;) {
      let turn = Math.floor(rnd() * 4), tiles = []
      for (let i = 0; i < 81; i++) if (tiles[i] === undefined) { let t = Math.floor(rnd() * 4); dfmOrbit(turn, i).forEach(j => { tiles[j] = t }) }
      let gaps = []
      dfmShuffle(81, rnd).forEach(i => {
        if (gaps.length < 10 && i != 40 && dfmOrbit(turn, i).filter(j => j != i && gaps.indexOf(j) < 0).length) gaps.push(i)
      })
      // no other symmetry may look possible and say something else
      let clear = DFM_TURNS.every((x, k) => { const said = dfmRead(tiles, gaps, k); return !said || gaps.every(i => said[i] < 0 || said[i] == tiles[i]) })
      if (clear && dfmRead(tiles, gaps, turn)) return { tiles: tiles, gaps: gaps, laid: gaps.map(() => -1), tries: 3 }
    }
  },
  cells: f => f.tiles.map((t, i) => {
    const g = f.gaps.indexOf(i), v = g < 0 ? t : f.laid[g]
    return [i % 9, 0, Math.floor(i / 9), v < 0 ? DFM_GAP : DFM_TILES[v]]
  }),
  touch: (f, c) => {
    const g = f.gaps.indexOf(c[2] * 9 + c[0])
    if (g < 0) return null
    f.laid[g] = (f.laid[g] + 1) % 4
    return {}
  },
  brush: (f, c) => {
    if (c[0] != 4 || c[2] != 4) return null
    if (f.laid.some(v => v < 0)) return { say: 'shrine.gaps', args: [] }
    const wrong = f.gaps.filter((i, g) => f.laid[g] != f.tiles[i]).length
    return wrong ? dfmMiss(f, 'shrine.wrong', [wrong]) : { win: true }
  }
}

// ---------- yard: nine crates, one of another weight, three weighings ----------
const DFM_PAN = ['minecraft:blue_terracotta', 'minecraft:smooth_sandstone', 'minecraft:orange_terracotta']
const DFM_LEVEL = 'minecraft:waxed_copper_block'
const DFM_SAYS = { '-1': 'yard.right', '0': 'yard.level', '1': 'yard.left' }
const DFM_BALANCE = {
  // rows: 0 = left pan, 1 = aside, 2 = right pan; odd weighs diff more (1) or less (-1) than the others
  make: rnd => ({ odd: Math.floor(rnd() * 9), diff: rnd() < 0.5 ? 1 : -1, row: [1, 1, 1, 1, 1, 1, 1, 1, 1], log: [], tries: 2 }),
  cells: f => {
    const out = [], last = f.log.length ? f.log[f.log.length - 1].tip : 0
    for (let i = 0; i < 9; i++) for (let r = 0; r < 3; r++) {
      out.push([i * 2, -1, r * 2, DFM_PAN[r]])
      out.push([i * 2, 0, r * 2, f.row[i] == r ? 'minecraft:barrel' : DFM_AIR])
    }
    // the beam: the heavy side is the low one
    for (let y = 0; y < 3; y++) { out.push([18, y, 0, y < 2 - last ? DFM_LEVEL : DFM_AIR]); out.push([18, y, 4, y < 2 + last ? DFM_LEVEL : DFM_AIR]) }
    out.push([18, 0, 2, 'minecraft:lodestone'])
    return out
  },
  touch: (f, c) => {
    if (c[1] != 0 || c[0] > 16 || c[0] % 2 || f.row[c[0] / 2] != c[2] / 2) return null
    f.row[c[0] / 2] = (c[2] / 2 + 1) % 3
    return {}
  },
  brush: (f, c) => {
    if (c[0] == 18 && c[1] == 0 && c[2] == 2) {
      if (f.log.length >= 3) return { say: 'yard.spent', args: [] }
      let on = r => { const l = []; f.row.forEach((v, i) => { if (v == r) l.push(i + 1) }); return l }
      let left = on(0), right = on(2)
      if (!left.length || left.length != right.length) return { say: 'yard.uneven', args: [] }
      let tip = left.indexOf(f.odd + 1) >= 0 ? f.diff : right.indexOf(f.odd + 1) >= 0 ? -f.diff : 0
      f.log.push({ left: left, right: right, tip: tip })
      return { log: f.log.length }
    }
    if (c[1] != 0 || c[0] > 16 || c[0] % 2 || f.row[c[0] / 2] != c[2] / 2) return null
    return c[0] / 2 == f.odd ? { win: true } : dfmMiss(f, 'yard.wrong', [c[0] / 2 + 1])
  }
}
const DFM_PUZZLES = { experiment: DFM_EXPERIMENT, strata: DFM_STRATA, mosaic: DFM_MOSAIC, balance: DFM_BALANCE }
const dfmPuzzle = run => DFM_PUZZLES[DIG_FIELDS[run.site].puzzle]

// ---------- a dig on a field site ----------
function dfmNew(site, n, rnd) {
  return { site: site, n: digClampPlayers(n), phase: 'seek', who: [], pieces: [], steps: DFM_STEPS,
    f: DFM_PUZZLES[DIG_FIELDS[site].puzzle].make(rnd), step: 0, cur: { sec: 0, players: {} }, log: [] }
}
// The next file: never a site again while another one has been worked less often. The first is always the camp.
function dfmNext(done, rnd) {
  const least = Math.min.apply(null, DFM_SITES.map(id => done[id] || 0))
  const open = DFM_SITES.filter(id => (done[id] || 0) == least)
  return open.length == DFM_SITES.length && least == 0 ? open[0] : open[Math.floor(rnd() * open.length)]
}
// A site worked before pays half its price and no trust, whatever is done with the finds; what is lost stays lost
function dfmAgain(reward, price, k, n) {
  const rep = {}
  Object.keys(reward.rep).forEach(h => { if (reward.rep[h] < 0) rep[h] = reward.rep[h] })
  return { rep: rep, solari: Math.round(price * k * digScale(n) / 2), plan: false, lead: false, fake: reward.fake }
}
function dfmReward(run, choice) {
  const sheet = DIG_FIELDS[run.site]
  if (['give', 'show', 'sell'].indexOf(choice) < 0) return null
  return { rep: sheet[choice], solari: choice == 'sell' ? Math.round(sheet.price * digScale(run.n)) : 0, plan: choice == 'show', lead: false, fake: false }
}
