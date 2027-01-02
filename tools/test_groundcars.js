// The suspensor van, id groundcar (dune_vehicles, dune_groundcars.js) and the Royal Cart of the story (dune_ops_cart.js): node tools/test_groundcars.js
// Sizes are read from VehicleKind.java and the models the game loads; the cart is driven through real missions on a world that
// loses, loads and keeps its entities like the game. No Minecraft: what only the game shows is on the test sheet.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '..'), mod = path.join(root, 'mods-src', 'dune-vehicles', 'src', 'main')
const kube = path.join(root, 'server', 'kubejs'), scripts = path.join(kube, 'server_scripts')
const read = f => fs.readFileSync(f, 'utf8').replace(/\r/g, '')
const json = f => JSON.parse(read(f))
const src = name => read(path.join(scripts, name))
let count = 0
const test = (name, fn) => { try { fn() } catch (e) { console.error('FAILED: ' + name); throw e } count++ }

// ---------- the vehicle ----------
const java = read(path.join(mod, 'java/fr/dune/vehicles/VehicleKind.java'))
const kind = name => {
  const at = java.indexOf('    ' + name + '("'), body = java.slice(at + 4).split(/;\n|\n    \/\*\*|\n    [A-Z_]+\("/)[0]
  assert.ok(at >= 0, name)
  const nums = body.slice(body.indexOf('"', body.indexOf('"') + 1) + 1).split('new Vec3')[0].match(/-?\d+(\.\d+)?F?/g).map(parseFloat)
  return { width: nums[0], height: nums[1], health: nums[2], sand: nums[3], rock: nums[4], worm: nums[7],
    seats: (body.match(/Vec3\([^)]*\)/g) || []).map(v => v.match(/-?\d+(\.\d+)?/g).slice(1).map(Number)) }
}
const cubes = name => json(path.join(mod, 'resources/assets/dune_vehicles/vehicle_models', name + '.json')).bones
  .reduce((list, b) => list.concat(b.cubes.map(c => placed(b, c))), [])
// A slab bone is turned about its pivot: min and max are its bounds in the car, own is the box before the turn
function placed(b, c) {
  const own = { min: c.min, max: c.min.map((v, i) => v + c.size[i]), mat: c.mat }
  if (!b.rot.some(a => a)) return Object.assign(own, { bone: b })
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(n => turn(b, [0, 1, 2].map(i => (n >> i & 1 ? own.max : own.min)[i])))
  return { min: [0, 1, 2].map(i => Math.min(...corners.map(p => p[i]))), max: [0, 1, 2].map(i => Math.max(...corners.map(p => p[i]))), mat: c.mat, own, bone: b }
}
// Same order as ModelPart: x, then y, then z; back is the inverse
function turn(b, p, back) {
  const v = p.map((x, i) => x - b.pivot[i])
  ;(back ? [2, 1, 0] : [0, 1, 2]).forEach(axis => {
    const i = (axis + 1) % 3, j = (axis + 2) % 3, a = back ? -b.rot[axis] : b.rot[axis], s = Math.sin(a), k = Math.cos(a)
    const t = v[i] * k - v[j] * s
    v[j] = v[i] * s + v[j] * k; v[i] = t
  })
  return v.map((x, i) => x + b.pivot[i])
}
// The buggy of every House: same box, same seats
const BUGGIES = fs.readdirSync(path.join(mod, 'resources/assets/dune_vehicles/vehicle_models')).filter(f => /^buggy/.test(f)).map(f => f.slice(0, -5))
const length = list => Math.max(...list.map(c => c.max[2])) - Math.min(...list.map(c => c.min[2]))
const width = list => Math.max(...list.map(c => c.max[0])) - Math.min(...list.map(c => c.min[0]))
// Does the straight line from a to b cross this cube?
function crosses(c, a, b) {
  if (c.own) return crosses(c.own, turn(c.bone, a, true), turn(c.bone, b, true))
  let lo = 0, hi = 1
  for (let i = 0; i < 3; i++) {
    const d = b[i] - a[i]
    if (!d) { if (a[i] <= c.min[i] || a[i] >= c.max[i]) return false; continue }
    const t = [(c.min[i] - a[i]) / d, (c.max[i] - a[i]) / d].sort((x, y) => x - y)
    lo = Math.max(lo, t[0]); hi = Math.min(hi, t[1])
    if (lo >= hi) return false
  }
  return true
}
// The seated player, in model pixels: rider 0.6 below the seat, eye 1.62 and crown 1.875 above the feet, head 0.47 wide
const eyeOf = s => [s[0] * 16, (s[1] - 0.6 + 1.62) * 16, s[2] * 16]
const headOf = s => {
  const e = eyeOf(s), top = (s[1] - 0.6 + 1.875) * 16
  return { min: [e[0] - 3.75, top - 7.5, e[2] - 3.75], max: [e[0] + 3.75, top, e[2] + 3.75] }
}
const overlap = (a, b) => [0, 1, 2].every(i => a.min[i] < b.max[i] && a.max[i] > b.min[i])
const GLASS = ['glass', 'smoke']
// A grid of points all over the head: a slanted plate is tested as it is, not by its bounds
const grid = [0, 0.25, 0.5, 0.75, 1]
const pointsOf = (h, ys) => grid.flatMap(x => ys.flatMap(y => grid.map(z => [x, y, z].map((t, i) => h.min[i] + (h.max[i] - h.min[i]) * t))))
function holds(c, p) {
  if (c.own) return holds(c.own, turn(c.bone, p, true))
  return [0, 1, 2].every(i => p[i] > c.min[i] && p[i] < c.max[i])
}
function cabin(car, model, ahead = 96) {
  car.seats.forEach((s, i) => {
    const head = headOf(s)
    assert.ok(!model.some(c => c.own ? overlap(head, c) && pointsOf(head, grid).some(p => holds(c, p)) : overlap(head, c)), 'seat ' + i + ': the head goes through the body')
    assert.ok(pointsOf(head, [1]).every(p => model.some(c => crosses(c, p, [p[0], p[1] + 16, p[2]]))), 'seat ' + i + ': no roof overhead')
  })
  const eye = eyeOf(car.seats[0]), solid = model.filter(c => !GLASS.includes(c.mat))
  // first person: the road ahead of the eye (6 blocks, 12 over the long nose of the buggy, 14 over that of the van), and the horizon, are seen
  ;[[eye[0], 0, eye[2] + ahead], [eye[0], eye[1], eye[2] + 96]].forEach(to => assert.ok(!solid.some(c => crosses(c, eye, to)), 'the driver does not see ' + to))
  assert.ok(model.some(c => GLASS.includes(c.mat) && crosses(c, eye, [eye[0], eye[1], eye[2] + 96])), 'no windscreen before the driver')
}
const car = kind('GROUNDCAR'), royal = kind('ROYAL_CART'), body = cubes('groundcar'), litter = cubes('royal_cart')

test('the van: four seats, quick on rock, slow in sand, heard by the worm', () => {
  assert.strictEqual(car.seats.length, 4)
  assert.ok(car.rock > car.sand * 1.5, 'quick off the sand')
  assert.ok(car.sand < kind('BUGGY').sand && car.rock > kind('BUGGY').rock)
  assert.ok(car.worm > 0 && car.health > 0)
  // the worm rule is that of every ground vehicle: a player at the wheel on heard sand, moving or not
  assert.ok(read(path.join(mod, 'java/fr/dune/vehicles/VehicleEntity.java')).includes('if (rolling > 0 && !kind.flies() &&'))
  assert.ok(/startsWith\('dune_vehicles:'\)|dune_vehicles:/.test(src('dune_noise.js')), 'engine idle noise')
})
// The hitbox is square: a long hull runs past it at both ends: the van (2.23) like the suspensor sled (2.25) and the scarab (1.77).
test('lengths: close to the box, and through a street of 4 blocks', () => {
  ;[[car, body, 2.25], [royal, litter, 1.6]].forEach(([k, m, over]) => {
    assert.ok(length(m) <= k.width * 16 * over, length(m) + ' px for a box of ' + k.width)
    assert.ok(k.width < 4 && width(m) < 4 * 16)
  })
})
test('the driver: no head through the roof, the road and the horizon through the windscreen', () => cabin(car, body, 224))
test('the buggy: the same for its closed cabin; behind, two heads under the gun ring', () => {
  const buggy = kind('BUGGY')
  assert.strictEqual(buggy.seats.length, 4)
  BUGGIES.forEach(name => {
    const hull = cubes(name).filter(c => !/^kit_/.test(c.bone.name) && !/^kit_/.test(c.bone.parent || ''))
    cabin({ seats: buggy.seats.slice(0, 2) }, hull, 192)
    buggy.seats.slice(2).forEach(s => assert.ok(!hull.some(c => overlap(headOf(s), c) && pointsOf(headOf(s), grid).some(p => holds(c, p))), name))
  })
})
test('the check of the cabin catches a low roof, a tall seat and a closed front', () => {
  const down = c => c && Object.assign({}, c, { min: [c.min[0], c.min[1] - 4, c.min[2]], max: [c.max[0], c.max[1] - 4, c.max[2]], own: down(c.own) },
    c.own ? { bone: Object.assign({}, c.bone, { pivot: [c.bone.pivot[0], c.bone.pivot[1] - 4, c.bone.pivot[2]] }) } : {})
  const low = body.map(c => c.min[1] >= 42 ? down(c) : c)
  assert.throws(() => cabin(car, low, 224), /head goes through/)
  assert.throws(() => cabin({ seats: car.seats.map(s => [s[0], s[1] + 0.3, s[2]]) }, body, 224), /head/)
  assert.throws(() => cabin(car, body.concat({ min: [-12, 25, 16], max: [12, 37, 17], mat: 'hull' }), 224), /does not see/)
  assert.throws(() => cabin(car, body.map(c => GLASS.includes(c.mat) ? Object.assign({}, c, { mat: 'hull' }) : c), 224), /does not see/)
})
test('the front wheels steer: they hang under a steer bone that the renderer turns', () => {
  ;['sandbike', ...BUGGIES].forEach(name => {
    const bones = json(path.join(mod, 'resources/assets/dune_vehicles/vehicle_models', name + '.json')).bones
    ;['right', 'left'].forEach(side => {
      assert.ok(bones.some(b => b.name == 'steer_' + side), name + ': no steer_' + side)
      const front = bones.filter(b => b.name.startsWith('wheel_front_') && b.name.endsWith(side)) // two or three to a track
      assert.ok(front.length && front.every(b => b.parent == 'steer_' + side), name + ': front wheel off its steer bone')
    })
  })
  assert.ok(/startsWith\("steer"\)\) \{\s+part\.yRot = steer/.test(read(path.join(mod, 'java/fr/dune/vehicles/client/VehicleRenderer.java'))))
})
test('the Royal Cart is empty: no seat, no rider, no item', () => {
  assert.strictEqual(royal.seats.length, 0)
  assert.ok(royal.sand == 0 && royal.rock == 0 && royal.worm == 0)
  const main = read(path.join(mod, 'java/fr/dune/vehicles/DuneVehicles.java')), entity = read(path.join(mod, 'java/fr/dune/vehicles/VehicleEntity.java'))
  assert.ok(main.indexOf('if (kind.story()) {\n                continue;') < main.indexOf('VEHICLE_ITEMS.put'), 'an item for the cart')
  assert.ok(!main.includes('item(VehicleKind.ROYAL_CART)'))
  assert.ok(entity.includes('if (kind.story() || isInvulnerableTo(source))'), 'a creative hit would remove it')
  assert.ok(!fs.existsSync(path.join(mod, 'resources/assets/dune_vehicles/models/item/royal_cart.json')))
})
test('names in the eleven languages, the same version twice', () => {
  const dir = path.join(mod, 'resources/assets/dune_vehicles/lang'), files = fs.readdirSync(dir)
  assert.strictEqual(files.length, 11)
  files.forEach(f => {
    const own = json(path.join(dir, f)), all = json(path.join(kube, 'assets/dune/lang', f))
    ;['item.dune_vehicles.groundcar', 'entity.dune_vehicles.groundcar', 'entity.dune_vehicles.royal_cart'].forEach(k => assert.ok(own[k], f + ' ' + k))
    ;['item.dune.schematic_groundcar', 'dune.groundcar.on', 'dune.groundcar.off'].forEach(k => assert.ok(all[k], f + ' ' + k))
  })
  const fr = json(path.join(dir, 'fr_fr.json'))
  assert.strictEqual(fr['item.dune_vehicles.groundcar'], 'Fourgon à suspenseurs')
  assert.strictEqual(fr['entity.dune_vehicles.royal_cart'], 'Chariot royal')
  const version = read(path.join(root, 'mods-src/dune-vehicles/build.gradle')).match(/^version = '(.*)'/m)[1]
  assert.ok(read(path.join(mod, 'resources/META-INF/neoforge.mods.toml')).includes(`version = "${version}"`))
})

// ---------- closed by default ----------
test('the plan is sold only once an operator opens it, and the recipe keeps it', () => {
  const data = {}, s = { persistentData: { getBoolean: k => !!data[k], putBoolean: (k, v) => { data[k] = v } } }
  const G = vm.createContext({ ServerEvents: { commandRegistry: () => {} } })
  vm.runInContext(src('dune_groundcars.js') + '\n;this.offers = gcrOffers', G)
  const sold = (f, r) => { const list = []; G.offers(f, r, s, (a, b, id) => id, list); return list }
  assert.strictEqual(sold('smugglers', 100).length, 0, 'closed by default')
  data.dune_groundcars = true
  assert.strictEqual(sold('smugglers', 25)[0], 'dune:schematic_groundcar')
  assert.strictEqual(sold('smugglers', 24).length + sold('fremen', 100).length, 0)
  assert.ok(src('dune_factions.js').includes('gcrOffers(f, r, p.server, deal, list)'))
  assert.ok(src('dune_recipes.js').includes("planned('dune:groundcar_vehicle', 'dune_vehicles:groundcar', 'groundcar'"))
  assert.ok(!fs.existsSync(path.join(mod, 'resources/data/dune_vehicles/recipe/groundcar.json')), 'a recipe without the plan')
  assert.ok(read(path.join(kube, 'startup_scripts/dune_schematics.js')).includes("e.create('dune:schematic_groundcar')"))
  assert.ok(fs.existsSync(path.join(kube, 'assets/dune/models/item/schematic_groundcar.json')))
})

// ---------- the cart of the story ----------
const stories = fs.readdirSync(scripts).filter(f => /^dune_story_.*\.js$/.test(f)).sort()
const oneLine = name => src('dune_ops.js').match(new RegExp('^const ' + name + ' = .*$', 'm'))[0]
const engine = ['dune_war_engine.js', 'dune_front_engine.js', 'dune_eras_engine.js', 'dune_ops_engine.js', 'dune_quota_engine.js'].concat(stories).map(src).join('\n') +
  '\nconst OPS_GIEDI = "dune:giedi_prime", OPS_ARRAKIS = "dune:arrakis"\n' + ['opsLive', 'opsRunTag', 'opsDims'].map(oneLine).join('\n')

// A server: entities live in chunks that are loaded or not, and a loaded chunk gives its saved entities a moment later
function world(cartSource) {
  const w = { entities: [], loaded: () => true, block: () => 'minecraft:sandstone', summons: 0 }
  const make = (dim, x, y, z, yaw, tags) => {
    const e = { dim: dim, type: 'dune_vehicles:royal_cart', x: x, y: y, z: z, yaw: yaw, gone: false, hidden: false,
      isAlive: () => !e.gone, discard: () => { e.gone = true }, getTags: () => ({ contains: t => tags.indexOf(t) >= 0 }) }
    w.entities.push(e)
    return e
  }
  w.make = make
  w.alive = () => w.entities.filter(e => !e.gone)
  w.server = { getLevel: dim => ({
    getEntities: () => w.alive().filter(e => e.dim == dim && !e.hidden && w.loaded(e.x, e.z)),
    isPositionEntityTicking: p => w.loaded(p.x, p.z) }) }
  const C = vm.createContext({ Math, Object, JSON, Platform: { isLoaded: () => true },
    FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z },
    opsHigh: () => 70, opsBlockId: () => w.block(),
    opsCmd: (s, dim, cmd) => {
      const m = cmd.match(/^summon dune_vehicles:royal_cart (\S+) (\S+) (\S+) \{Rotation:\[(\S+)f,0f\],Tags:\["(.*)"\]\}$/)
      assert.ok(m, cmd)
      w.summons++
      make(dim, +m[1], +m[2], +m[3], +m[4], m[5].split('","'))
    } })
  vm.runInContext(engine + '\n' + cartSource + '\n;this.api = { OPS, opsStart, opsSteps, opsNext, opsFail, opsCartSecond, opsCartMem }', C)
  w.api = C.api
  w.run = (data, seconds) => { for (let i = 0; i < seconds; i++) C.api.opsCartSecond(w.server, data) }
  w.restart = () => { w.api.opsCartMem.clock = 0; w.api.opsCartMem.miss = 0 }
  return w
}
// Every mission that shows the cart, each place prepared as the game does, on the step given
function missions(w) {
  const list = []
  Object.keys(w.api.OPS).forEach(id => Object.keys(w.api.OPS[id].ways).forEach(way => {
    if (w.api.OPS[id].ways[way].some(s => s.scene == 'e4_cart')) list.push([id, way])
  }))
  return list
}
function mission(w, pick, num) {
  const run = w.api.opsStart(pick[0], pick[1], 2, 'standard', num || 1), data = { run: run, dims: [] }
  w.api.opsSteps(run).forEach((s, i) => {
    if (!run.places[s.place]) run.places[s.place] = { dim: 'dune:arrakis', x: 1000 + 300 * Object.keys(run.places).length, y: 70, z: -500 }
  })
  return data
}
const toScene = (w, data) => { const steps = w.api.opsSteps(data.run); data.run.step = steps.findIndex(s => s.scene == 'e4_cart') }
const placeOf = (w, data) => data.run.places[w.api.opsSteps(data.run)[data.run.step].place]
const onSpot = (c, at) => Math.abs(c.x - (at.cart ? at.cart[0] + 1.5 : at.x - 4.5)) < 0.01 && Math.abs(c.z - (at.cart ? at.cart[1] + 2.5 : at.z + 0.5)) < 0.01

// Plays the whole life of the cart; thrown on the first moment there is not exactly what the story says
function life(source) {
  const one = () => { const w = world(source); const data = mission(w, missions(w)[0]); toScene(w, data); return [w, data] }
  const only = (w, data, why) => {
    assert.strictEqual(w.alive().length, 1, why + ': ' + w.alive().length + ' carts')
    assert.ok(onSpot(w.alive()[0], placeOf(w, data)), why + ': not on its spot')
  }
  let [w, data] = one()
  w.run(data, 30); only(w, data, 'start')
  w.run(data, 600); only(w, data, 'ten minutes')
  assert.strictEqual(w.summons, 1)
  // reconnect: the chunk goes, comes back, its entities a few seconds after it
  w.loaded = () => false; w.run(data, 60); assert.strictEqual(w.summons, 1, 'summoned into an unloaded chunk')
  w.loaded = () => true; w.alive().forEach(e => { e.hidden = true }); w.run(data, 2); w.alive().forEach(e => { e.hidden = false })
  w.run(data, 30); only(w, data, 'reconnect')
  assert.strictEqual(w.summons, 1, 'a second cart before the saved one was read')
  // restart: the script forgets, the world kept the cart
  w.restart(); w.run(JSON.parse(JSON.stringify(data)), 30); only(w, data, 'restart')
  // entities read very late make a second cart for a moment: it goes at the next look
  w.alive().forEach(e => { e.hidden = true }); w.run(data, 8); w.alive().forEach(e => { e.hidden = false })
  w.run(data, 4); only(w, data, 'late entities')
  // removed by a command: it comes back
  w.alive()[0].discard(); w.run(data, 10); only(w, data, 'killed')
  // the next step elsewhere keeps the cart of the story, the next cart step moves it
  const steps = w.api.opsSteps(data.run)
  for (let i = data.run.step + 1; i < steps.length; i++) {
    data.run.step = i
    w.run(data, 10)
    assert.strictEqual(w.alive().length, 1, 'step ' + steps[i].id)
    let last = i
    while (steps[last].scene != 'e4_cart') last--
    assert.ok(onSpot(w.alive()[0], data.run.places[steps[last].place]), 'step ' + steps[i].id + ': wrong place')
  }
  // end, abandon (no run any more), failure: gone, also when it was out of sight at that moment
  const ends = [d => { d.run.step = w.api.opsSteps(d.run).length - 1; w.api.opsNext(d.run) }, d => { d.run = null }, d => { w.api.opsFail(d.run) }]
  ends.forEach((end, i) => {
    ;[w, data] = one()
    w.run(data, 30)
    end(data); w.run(data, 30)
    assert.strictEqual(w.alive().length, 0, 'end ' + i)
    ;[w, data] = one()
    w.run(data, 30)
    w.loaded = () => false; end(data); w.run(data, 30); w.loaded = () => true; w.run(data, 30)
    assert.strictEqual(w.alive().length, 0, 'end ' + i + ' out of sight')
  })
  // a new mission: the cart left by the old one goes, the new one has its own
  ;[w, data] = one()
  w.run(data, 30)
  const again = mission(w, missions(w)[0], 2); toScene(w, again)
  w.run(again, 30); only(w, again, 'new run')
  assert.strictEqual(w.alive()[0].getTags().contains('dopr2'), true)
  // a mission begun with the litter of blocks keeps it: no entity on top
  ;[w, data] = one()
  w.block = () => 'minecraft:gray_stained_glass'
  w.run(data, 30); assert.strictEqual(w.alive().length, 0, 'a cart on the old blocks')
}

const CART = src('dune_ops_cart.js')
test('the missions show the cart and place no block for it', () => {
  const w = world(CART)
  assert.ok(missions(w).length >= 1)
  assert.ok(!src('dune_story_c6.js').includes('light_gray_wool'), 'the litter of blocks')
  assert.ok(src('dune_ops.js').includes("if (typeof opsCartSecond == 'function') opsCartSecond(s, data)"))
  assert.ok(src('dune_ops.js').indexOf('opsCartSecond(s, data)') < src('dune_ops.js').indexOf('if (!opsLive(data)) return\n  let run = data.run, players'), 'never taken away')
})
test('one cart through start, reconnection, restart, every end and a new run', () => life(CART))
test('the life check catches the defects it is there for', () => {
  const broken = (old, now) => { assert.ok(CART.includes(old), old); assert.throws(() => life(CART.replace(old, now)), assert.AssertionError, old + ' -> ' + now) }
  broken('if (here) kept = true\n      else en.discard()', 'if (here) kept = true')                    // nothing is ever taken away
  broken('const here = !kept && ', 'const here = ')                                                   // duplicates stay
  broken(" && en.getTags().contains(tag)\n", '\n')                                                    // an old run's cart is taken for this one
  broken("!s.getLevel(at.dim).isPositionEntityTicking(new FrontPos(Math.floor(spot.x), 64, Math.floor(spot.z)))", 'false') // summoned unseen
  broken('if (++opsCartMem.miss < 2) return', 'opsCartMem.miss++')                                    // no wait for saved entities
  broken('if (opsBlockId(', 'if (false && opsBlockId(')                                               // on top of the old blocks
  broken('if (!opsLive(data)) return null', 'if (!data.run) return null')                             // stays after a failure or the end
})
test('on the bridge and the square of Onn the cart is in the middle of the spot, along the deck', () => {
  const wpl = src('dune_wikiplaces.js')
  assert.ok(wpl.includes('at.cart = [at.x - 1, at.z - 2]; at.turned = start.rot * 90'))
  ;[0, 1, 2, 3].forEach(rot => {
    const w = world(CART), data = mission(w, missions(w)[0]); toScene(w, data)
    const at = placeOf(w, data); at.cart = [at.x - 1, at.z - 2]; at.turned = rot * 90
    w.run(data, 10)
    const c = w.alive()[0]
    assert.ok(c.x == at.x + 0.5 && c.z == at.z + 0.5 && c.y == 70 && c.yaw == rot * 90)
    // along the deck (z in the template, x once turned a quarter), 7 free blocks across: its width fits, parapet to parapet
    assert.ok(width(litter) / 16 < 7 && royal.width < 7)
  })
})
console.log('groundcars: ' + count + ' tests passed')
