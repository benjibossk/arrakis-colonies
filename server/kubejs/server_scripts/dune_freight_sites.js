// The four sites of Caladan, laid out by the players with their own blocks and read only on request.
// id(x, y, z) gives a block id; o is where the asker stands. Each returns { ok, have: [n, ...], blend }.
const CLD_AIR = ['minecraft:air', 'minecraft:cave_air']

function cldScan(o, fn) {
  for (let x = o.x - CLD.box; x <= o.x + CLD.box; x++)
    for (let z = o.z - CLD.box; z <= o.z + CLD.box; z++)
      for (let y = o.y - 4; y <= o.y + 8; y++) fn(x, y, z)
}

// terraces: three steps one above the other, eight soaked plots and water on each, no plot running dry
function cldRice(id, o) {
  const plots = [], water = {}
  cldScan(o, (x, y, z) => {
    const b = id(x, y, z)
    if (b == 'minecraft:farmland') plots.push([x, y, z])
    if (b == 'minecraft:water') water[y] = (water[y] || 0) + 1
  })
  const wet = p => {
    for (let a = -4; a <= 4; a++) for (let c = -4; c <= 4; c++)
      if (id(p[0] + a, p[1], p[2] + c) == 'minecraft:water' || id(p[0] + a, p[1] + 1, p[2] + c) == 'minecraft:water') return true
    return false
  }
  const dry = plots.filter(p => !wet(p)).length
  const step = {}
  plots.forEach(p => { step[p[1]] = (step[p[1]] || 0) + 1 })
  const full = y => (step[y] || 0) >= 8 && (water[y] || 0) > 0
  let best = 0
  Object.keys(step).map(Number).forEach(y => {
    let n = 0
    while (full(y + n)) n++
    if (n > best) best = n
  })
  return { ok: best >= 3 && dry == 0, have: [best, dry] }
}

// a vineyard of 24 bushes on four heights, open to the sky; the way the slope falls gives the blend
function cldWine(id, o) {
  const vines = []
  cldScan(o, (x, y, z) => {
    if (id(x, y, z) != 'minecraft:sweet_berry_bush') return
    for (let i = 1; i <= 6; i++) if (CLD_AIR.indexOf(id(x, y + i, z)) < 0) return
    vines.push([x, y, z])
  })
  const mean = i => vines.reduce((n, v) => n + v[i], 0) / (vines.length || 1)
  const mx = mean(0), my = mean(1), mz = mean(2)
  let east = 0, south = 0
  vines.forEach(v => { east += (v[0] - mx) * (v[1] - my); south += (v[2] - mz) * (v[1] - my) })
  // the slope faces where the ground goes down: south for the sun, east for the morning, else the evening
  const blend = -south > Math.abs(east) ? 'sun' : -east > Math.abs(south) ? 'dawn' : 'dusk'
  const heights = vines.map(v => v[1]).filter((y, i, all) => all.indexOf(y) == i).length
  return { ok: vines.length >= 24 && heights >= 4, have: [vines.length, heights], blend: blend }
}

// a mixed orchard: twelve trees of three kinds, and no two of a kind side by side
function cldFruit(id, o) {
  const trees = []
  cldScan(o, (x, y, z) => {
    const b = String(id(x, y, z))
    let kind = null
    if (b.endsWith('_sapling')) kind = b.replace('_sapling', '')
    else if (b.endsWith('_log') && ['minecraft:dirt', 'minecraft:grass_block', 'minecraft:podzol'].indexOf(id(x, y - 1, z)) >= 0) kind = b.replace('_log', '')
    if (kind) trees.push([x, y, z, kind])
  })
  const crowded = trees.filter(a => trees.some(b => a !== b && a[3] == b[3] && Math.max(Math.abs(a[0] - b[0]), Math.abs(a[2] - b[2])) <= 2)).length
  const kinds = trees.map(t => t[3]).filter((k, i, all) => all.indexOf(k) == i).length
  return { ok: trees.length >= 12 && kinds >= 3 && crowded == 0, have: [trees.length, kinds, crowded] }
}

// six nets (barrels touching water) and a cold room: eight packed ice under a roof
function cldFish(id, o) {
  let nets = 0, cold = 0
  cldScan(o, (x, y, z) => {
    const b = id(x, y, z)
    if (b == 'minecraft:barrel' && [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]].some(d => id(x + d[0], y + d[1], z + d[2]) == 'minecraft:water')) nets++
    if (b == 'minecraft:packed_ice') {
      for (let i = 1; i <= 4; i++) if (CLD_AIR.indexOf(id(x, y + i, z)) < 0 && id(x, y + i, z) != 'minecraft:packed_ice') { cold++; return }
    }
  })
  return { ok: nets >= 6 && cold >= 8, have: [nets, cold] }
}
const CLD_CHECKS = { rice: cldRice, wine: cldWine, fruit: cldFruit, fish: cldFish }
