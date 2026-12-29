// Naraj on Salusa (d2_naraj, dune_story_x6.js): the field of craters where the company is searched for, and the
// wounded ward beside the camp. Every block goes through opsPut: only in the air, noted, gone with the mission.
// Called once a second by opsPrepare (dune_ops.js); X6D_PER blocks a call.

const X6D_PER = 60
const X6D_EARTH = ['minecraft:coarse_dirt', 'minecraft:coarse_dirt', 'minecraft:blackstone', 'minecraft:tuff']
// the craters: east and south of the point of the search, radius of the rim
const X6D_CRATERS = [[12, 9, 5], [-11, 11, 4], [-15, -6, 6], [3, -16, 4], [16, -8, 3], [-3, 17, 3], [15, 0, 3]]
// the ward, 13 long (x) and 9 deep (z): where its corner may stand from the camp point, the first flat one wins
const X6D_WARD = { x: 13, z: 9, at: [[5, -4], [-18, -4], [-6, 6], [-6, -15]] }

const x6dHash = (x, z) => Math.abs((x * 73856093) ^ (z * 19349663)) % 997

// the air above the ground of one column, or null on water and on leaves
function x6dGround(s, at, x, z) {
  const y = opsHigh(s, at, x, z), under = opsBlockId(s, at.dim, x, y - 1, z)
  return /water|lava|leaves|_log$/.test(under) ? null : y
}
const x6dAllLoaded = (s, at, x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].every(c => opsLoaded(s, { dim: at.dim, x: c[0], z: c[1] }))

// the tent as a list of [x, y, z, block, state], y from the floor
function x6dWardShape() {
  const out = [], put = (x, y, z, id, more) => out.push([x, y, z, id, more || ''])
  const POLE = 'minecraft:stripped_spruce_log'
  Array.from([0, 6, 12]).forEach(x => Array.from([0, 8]).forEach(z => Array.from([0, 1]).forEach(y => put(x, y, z, POLE))))
  // the long walls, both ends left open
  Array.from([0, 8]).forEach(z => {
    for (let x = 1; x < 12; x++) if (x != 6) Array.from([0, 1]).forEach(y => put(x, y, z, 'minecraft:white_terracotta'))
  })
  // a low gable of brown canvas with sand seams
  for (let z = 0; z < 9; z++) for (let x = 0; x < 13; x++)
    put(x, 2 + Math.min(z, 8 - z, 2), z, x % 6 == 0 ? 'minecraft:white_terracotta' : 'minecraft:brown_wool')
  // two rows of four beds, heads to the walls; the aisle z 3..5 stays free
  Array.from([2, 4, 8, 10]).forEach(x => {
    put(x, 0, 1, 'minecraft:brown_bed', '[facing=north,part=head]')
    put(x, 0, 2, 'minecraft:brown_bed', '[facing=north,part=foot]')
    put(x, 0, 7, 'minecraft:brown_bed', '[facing=south,part=head]')
    put(x, 0, 6, 'minecraft:brown_bed', '[facing=south,part=foot]')
  })
  Array.from([[6, 1], [6, 7]]).forEach(c => put(c[0], 0, c[1], 'minecraft:water_cauldron', '[level=3]'))
  Array.from([[1, 1], [11, 1], [1, 7], [11, 7]]).forEach(c => put(c[0], 0, c[1], 'minecraft:barrel', '[facing=up]'))
  Array.from([3, 9]).forEach(x => put(x, 3, 4, 'minecraft:lantern', '[hanging=true]'))
  return out
}
// the plan of the ward on the ground as it is, or null when nowhere beside the camp is flat within one block
function x6dWard(s, at) {
  const found = X6D_WARD.at.map(off => {
    const x0 = Math.floor(at.x) + off[0], z0 = Math.floor(at.z) + off[1], high = []
    if (!x6dAllLoaded(s, at, x0, z0, x0 + X6D_WARD.x - 1, z0 + X6D_WARD.z - 1)) return null
    for (let x = 0; x < X6D_WARD.x; x++) for (let z = 0; z < X6D_WARD.z; z++) {
      let y = x6dGround(s, at, x0 + x, z0 + z)
      if (y === null) return null
      high.push(y)
    }
    const top = Math.max.apply(null, high), low = Math.min.apply(null, high)
    return top - low > 1 ? null : { x: x0, z: z0, y: top, high: high }
  }).filter(f => f !== null)
  if (!found.length) return null
  const f = found[0], floor = (x, z) => f.high[x * X6D_WARD.z + z], plan = []
  x6dWardShape().forEach(b => {
    let y = f.y + b[1]
    // furniture stands on its own ground (a bed only lies level); a pole or a wall goes down to it
    if (b[1] == 0 && /_bed$|cauldron$|barrel$/.test(b[3])) {
      y = floor(b[0], b[2])
      if (b[3] == 'minecraft:brown_bed' && floor(b[0], b[2] < 4 ? 1 : 7) != floor(b[0], b[2] < 4 ? 2 : 6)) return
    } else if (b[1] == 0) {
      for (let down = floor(b[0], b[2]); down < y; down++) plan.push([f.x + b[0], down, f.z + b[2], b[3], b[4]])
    }
    plan.push([f.x + b[0], y, f.z + b[2], b[3], b[4]])
  })
  return plan
}

// rims of thrown earth one block high; a lane three wide stays open towards the camp, the point itself stays clear,
// and so do the caches of the search
function x6dCraters(s, at, camp, caches) {
  const cx = Math.floor(at.x), cz = Math.floor(at.z)
  if (!x6dAllLoaded(s, at, cx - 24, cz - 24, cx + 24, cz + 24)) return null
  const far = Math.hypot(camp.x - cx, camp.z - cz) || 1, ux = (camp.x - cx) / far, uz = (camp.z - cz) / far
  const cells = {}, plan = [], base = opsHigh(s, at, cx, cz)
  const free = (x, z) => {
    const dx = x - cx, dz = z - cz, along = dx * ux + dz * uz
    if (Math.hypot(dx, dz) < 5) return false
    if (along > 0 && Math.abs(dx * uz - dz * ux) <= 1.6) return false
    return !caches.some(c => Math.abs(c[0] - x) <= 1 && Math.abs(c[2] - z) <= 1)
  }
  const add = (x, z, id, more) => {
    const key = x + ',' + z
    if (cells[key] || !free(x, z)) return
    cells[key] = 1
    const y = x6dGround(s, at, x, z)
    if (y !== null && Math.abs(y - base) <= 3) plan.push([x, y, z, id, more || ''])
  }
  X6D_CRATERS.forEach((c, n) => {
    const r = c[2]
    for (let x = -r - 1; x <= r + 1; x++) for (let z = -r - 1; z <= r + 1; z++) {
      let wx = cx + c[0] + x, wz = cz + c[1] + z, h = x6dHash(wx, wz)
      if (Math.abs(Math.hypot(x, z) - r) < 0.6 && h % 7) add(wx, wz, X6D_EARTH[h % 4])
    }
    // a burnt-out heart in every other one
    if (n % 2 == 0) add(cx + c[0], cz + c[1], 'minecraft:campfire', '[lit=false]')
  })
  for (let x = -20; x <= 20; x++) for (let z = -20; z <= 20; z++) {
    let h = x6dHash(cx + x + 41, cz + z - 17)
    if (h % 29 == 0) add(cx + x, cz + z, X6D_EARTH[(h >> 3) % 4])
  }
  return plan
}

function x6dPlace(s, run, dim, todo, room) {
  let n = 0
  // the two halves of a bed go in the same second
  while (todo.length && (n < room || (todo[0][3] == 'minecraft:brown_bed' && todo[0][4].indexOf('foot') > 0))) {
    let b = todo.shift()
    // a bed goes down whole or not at all
    if (b[3] == 'minecraft:brown_bed' && b[4].indexOf('head') > 0 && !todo.slice(0, 1).concat([b]).every(h => /(^|:)(cave_)?air$/.test(opsBlockId(s, dim, h[0], h[1], h[2])))) {
      todo.shift()
      continue
    }
    opsPut(s, run, dim, b[0], b[1], b[2], b[3], b[4])
    n++
  }
  return n
}

// Once a second, from opsPrepare
function x6Decor(s, run, players) {
  const camp = run.places.d2n_camp, field = run.places.d2n_crater
  if (!camp || !field) return
  const d = run.x6 || (run.x6 = {})
  const awake = at => players.some(p => opsFar(p, at) <= OPS_WAKE) && opsLoaded(s, at)
  if (!d.ward && awake(camp)) {
    let plan = x6dWard(s, camp)
    if (plan !== null) d.ward = { todo: plan }
  }
  // not before the caches of the first search are set, so that no rim takes their place
  const steps = opsSteps(run), search = steps.map(step => step.id).indexOf('company')
  const ready = run.step > search || (run.caches && run.caches.step == 'company')
  if (!d.field && ready && awake(field)) {
    let plan = x6dCraters(s, field, camp, run.caches && run.caches.dim == field.dim ? run.caches.at : [])
    if (plan !== null) d.field = { todo: plan }
  }
  let room = X6D_PER
  Array.from([[d.ward, camp], [d.field, field]]).forEach(part => {
    if (part[0] && room > 0 && part[0].todo.length && opsLoaded(s, part[1])) room -= x6dPlace(s, run, part[1].dim, part[0].todo, room)
  })
}

// ---------- hands off while the mission runs: no free wool, beds nor lanterns, nobody sleeps in the ward ----------
function x6dKept(s, block) {
  const data = opsLoad(s)
  if (!opsLive(data) || !data.run.x6 || opsCacheAt(data, block) >= 0) return false
  return opsOurs(data.run, String(block.level.dimension), block.x, block.y, block.z)
}
BlockEvents.broken(e => { if (e.server && !e.player.isCreative() && String(e.block.id) != 'minecraft:barrel' && x6dKept(e.server, e.block)) e.cancel() })
BlockEvents.rightClicked(e => {
  if (e.server && !e.player.isCreative() && /_bed$|cauldron$/.test(String(e.block.id)) && x6dKept(e.server, e.block)) e.cancel()
})
