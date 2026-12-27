// What the worm hears of the crafts players build: rolling, landing, taking off, engine left on.
// node tools/test_worm_crafts.js
// The real scripts and the real one-line rules of CraftRules.java are played with the game stubbed; then defects are put
// back one by one, and each must be caught. It does not replace a try in game: Sable itself is not run here.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '..')
const read = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n')
const java = 'mods-src/dune-worms/src/main/java/fr/dune/worms/', kjs = 'server/kubejs/server_scripts/'
const src = {
  rules: read(java + 'craft/CraftRules.java'), handler: read(java + 'event/WormSignHandler.java'), crafts: read(java + 'craft/Crafts.java'),
  sable: read(java + 'craft/SableCrafts.java'), noise: read(kjs + 'dune_noise.js'), builds: read(kjs + 'dune_noise_crafts.js'),
  sign: read(kjs + 'dune_wormsign.js'), steps: read(kjs + 'dune_survival.js')
}

// The rules of the Java file as JavaScript: constants, and methods made of a single return
function rulesOf(text) {
  let js = ''
  for (const m of text.matchAll(/static final (?:double|int) (\w+) = ([\d.]+);/g)) js += `const ${m[1]} = ${m[2]}\n`
  const names = []
  for (const m of text.matchAll(/static (?:double|boolean) (\w+)\(([^)]*)\) \{\n\s*return ([^;]+);\n\s*\}/g)) {
    names.push(m[1])
    js += `function ${m[1]}(${m[2].replace(/(double|int|boolean) /g, '')}) { return ${m[3]} }\n`
  }
  assert.deepStrictEqual(names, ['stillAboard', 'height', 'onSand', 'flying', 'rolling', 'ownNoise'], 'a rule is no longer a single return')
  return vm.runInNewContext(`${js}\n;({ ${names} })`)
}

function play(files) {
  const rules = rulesOf(files.rules)
  let calls = [], hears = 0, crafts = [], tick = null, players = [], heardShips = []
  const loaded = {
    'fr.dune.ships.Noise': { drain: () => { const all = heardShips; heardShips = []; return all } },
    'fr.dune.worms.craft.Crafts': { list: () => crafts.filter(c => !c.house()), aboard: p => crafts.some(c => c.aboard().includes(p)) }
  }
  const ctx = vm.createContext({
    console, Java: { loadClass: n => loaded[n] }, ServerEvents: { tick: f => { tick = f } }, HM: {},
    TR: k => ({ color: () => k }), wormWorld: () => true, awaitingOath: () => false, wormSpares: () => false, immInBase: () => false,
    wormPending: {}, wormHear: () => { hears++ }, wormSand: () => 64, callWorm: (p, why) => calls.push(why)
  })
  vm.runInContext(files.noise, ctx); vm.runInContext(files.builds, ctx)
  const level = { dimension: 'dune:arrakis', players: [] }
  const person = o => Object.assign({ uuid: 'p' + Math.random(), x: 0, y: 66, z: 0, vehicle: null, level, isAlive: () => true, isCreative: () => false, isSpectator: () => false, tell: () => {} }, o)
  // one craft, second by second. at: { hull above the sand, speed, engine, ... }
  function run(steps, aboard, o) {
    o = Object.assign({ wheels: false, house: false, points: 5 }, o)
    calls = []; hears = 0; players = aboard; level.players = aboard
    const id = 'craft' + Math.random()
    steps.forEach((s, i) => {
      const high = rules.height(64 + s.hull, 64, o.wheels), sand = rules.onSand(o.points, high)
      const roll = rules.rolling(o.house, sand, high, s.speed || 0)
      crafts = [{
        id: () => id, level: () => level, x: () => 0, y: () => 64, z: () => 0, height: () => high, sand: () => sand, engine: () => !!s.engine,
        rolling: () => roll, flying: () => rules.flying(high), house: () => o.house, aboard: () => s.empty ? [] : aboard
      }]
      if (s.ship) heardShips.push({ kind: () => s.ship, level: () => level, x: () => 0, z: () => 0, pilot: () => aboard[0] })
      tick({ server: { tickCount: 11 + 20 * i, players } })
    })
    crafts = []
    return calls.join(' ')
  }
  // Worm sign after 15 s, as WormSignHandler counts it: +4 a tick, -1 a tick
  const sign = (hull, speed, o) => {
    o = Object.assign({ aboard: true, seated: true, sprint: false, wheels: false, house: false, points: 5 }, o)
    const high = rules.height(64 + hull, 64, o.wheels), fly = o.aboard && rules.flying(high)
    const loud = o.aboard && rules.rolling(o.house, rules.onSand(o.points, high), high, speed)
    const own = !loud && rules.ownNoise(o.aboard, fly, o.seated) && !o.seated && o.sprint
    return loud || own ? 15 * 20 * 3 : 0
  }
  const s = (n, o) => Array.from({ length: n }, () => o)
  const seat = person({ vehicle: { getControllingPassenger: () => null } }), deck = person({})

  // --- worm sign, every tick (Java)
  assert.ok(sign(1, 6, { wheels: true }) > 0, 'a car rolls on the sand in silence')
  assert.ok(sign(2.6, 6, { wheels: true }) > 0, 'a car on large wheels is taken for a craft in flight')
  assert.ok(sign(1, 6, { seated: false }) > 0, 'a passenger standing on a craft that rolls is not heard')
  assert.strictEqual(sign(1, 0, { wheels: true }), 0, 'a parked car raises the worm sign')
  assert.strictEqual(sign(30, 6), 0, 'a balloon in flight raises the worm sign')
  assert.strictEqual(sign(3, 6), 0, 'a balloon three blocks up raises the worm sign')
  assert.strictEqual(sign(30, 6, { seated: false, sprint: true }), 0, 'a run on the deck in flight raises the worm sign')
  assert.ok(sign(1, 0, { seated: false, sprint: true }) > 0, 'a run on the deck of a parked craft became silent')
  assert.ok(sign(0, 0, { aboard: false, seated: false, sprint: true }) > 0, 'a run on the sand became silent')
  assert.strictEqual(sign(1, 6, { wheels: true, points: 2 }), 0, 'rock does not protect a car')
  assert.strictEqual(sign(0, 6, { house: true }), 0, 'a ship of the pack is counted twice')
  assert.strictEqual(sign(-20, 6), 0, 'a craft in a cave is heard through the roof')
  assert.strictEqual(sign(1, 5000), 0, 'a teleport is taken for a move')

  // a jump on the deck: at its top the game no longer ties the player to the craft
  assert.ok(rules.stillAboard(false, 12), 'at the top of a jump the player is no longer aboard')
  assert.ok(!rules.stillAboard(false, 40), 'a player who has left the craft stays aboard')
  assert.ok(!rules.stillAboard(true, 5), 'a player who took another vehicle stays aboard')
  assert.strictEqual((files.crafts.match(/SableCrafts\.craftOf\(/g) || []).length, 1, 'the craft is asked without the memory of the jump')
  assert.ok(files.crafts.includes('CraftRules.stillAboard(player.isPassenger(), now - last.tick())'), 'the memory of the jump is not used')

  // --- noises, once per second (scripts)
  const air = s(5, { hull: 30, speed: 5, engine: true })
  assert.strictEqual(run(s(60, { hull: 1 }), [seat]), '', 'a parked craft, engine off, calls the worm')
  assert.strictEqual(run(s(29, { hull: 1, engine: true }), [seat]), '', 'the engine calls before 30 s')
  assert.strictEqual(run(s(30, { hull: 1, engine: true }), [seat]), 'engine', 'an engine left on is not heard')
  assert.strictEqual(run(s(30, { hull: 1, engine: true }), [deck, seat, person({})]), 'engine', 'the engine is not counted once, for one player')
  assert.strictEqual(run(s(30, { hull: 10, engine: true }), [seat]), 'engine', 'an engine 10 blocks up is not heard')
  assert.strictEqual(run(s(60, { hull: 14, engine: true }), [seat]), '', 'an engine 14 blocks up is heard')
  assert.strictEqual(run(s(60, { hull: 1, engine: true }), [seat], { points: 2 }), '', 'rock does not protect a craft, engine on')
  assert.strictEqual(run(s(60, { hull: 1, engine: true }), [seat], { house: true }), '', 'a ship of the pack is heard twice')
  assert.strictEqual(run(s(60, { hull: 1, engine: true, empty: true }), [seat]), '', 'an empty craft calls the worm')
  assert.strictEqual(run(s(60, { hull: 1, engine: true, speed: 6 }), [seat]), '', 'a craft that rolls is counted as an engine too')
  assert.strictEqual(hears, 60, 'the worm on its way does not follow a craft that rolls')
  assert.strictEqual(run(s(3, { hull: 1 }).concat(air), [seat]), 'takeoff', 'a take-off is not heard')
  assert.strictEqual(run(s(3, { hull: 1 }).concat(air), [seat], { points: 0 }), '', 'a take-off from rock is heard')
  assert.strictEqual(run(air.concat(s(5, { hull: 0.2 })), [seat]), 'land', 'a landing is not heard')
  assert.strictEqual(run(air.concat(s(5, { hull: 0.2 })), [seat], { points: 0 }), '', 'a landing on rock is heard')
  assert.strictEqual(run(air.concat(s(1, { hull: 0.2, empty: true })), [deck]), 'land', 'jumping off just before hides a landing')
  assert.strictEqual(run(air, [seat]), '', 'getting on a craft in flight is heard as a take-off')
  assert.strictEqual(run([{ hull: 1, speed: 9 }, { hull: 5, speed: 9 }, { hull: 5, speed: 9 }, { hull: 1, speed: 9 }], [seat], { wheels: false }), '', 'a car that jumps off a dune is heard as a landing')
  assert.strictEqual(run([{ hull: 0, ship: 'land' }], [seat], { house: true }), 'land', 'ships of the pack are no longer heard')
  // the engine of dune_ships and the one of a craft never add up for one player
  assert.strictEqual(run(s(29, { hull: 1, engine: true, ship: 'engine' }), [seat]), '', 'one second counts twice')

  // --- the hooks: what cannot be played without the game must at least be there
  const has = (file, re, why) => assert.ok(re.test(files[file]), why)
  has('handler', /ride == Crafts\.Ride\.ROLLING\) \{[^}]*isVehicleAllowed\(Crafts\.CONFIG_ID\)[^}]*VEHICLE_TRIGGER_MULTIPLIER/, 'the handler ignores a craft that rolls')
  has('handler', /else if \(Crafts\.ownNoise\(ride, player\)\) \{\s+if \(player\.isPassenger\(\)\)/, 'the handler counts steps and mounts without asking the rule')
  has('handler', /ride != Crafts\.Ride\.NONE \|\| !player\.isPassenger\(\)\) LAST_VEHICLE_POS\.remove/, 'getting on or off is taken for a move')
  has('handler', /Crafts\.ride\(player\) == Crafts\.Ride\.FLYING\) return;\n\n\s+int softBoots/, 'jumps on a deck in flight are counted')
  has('crafts', /now % 20 != 10\) return;/, 'the crafts are looked at on every tick')
  has('crafts', /filter\(craft -> !craft\.house\(\)\)/, 'the ships of the pack are given to the scripts')
  has('sable', /latestLinearVelocity/, 'the speed is not the one of the craft in the world')
  assert.ok(!/dev\.ryanhcode|SubLevel\b/.test(files.crafts + files.handler), 'Sable is named outside SableCrafts: the mod does not start without it')
  has('sign', /const rides = p\.vehicle != null \|\| noiseAboard\(p\)/, 'a passenger standing on a craft is hunted as if on foot')
  has('steps', /!onSand\(p\) \|\| \(typeof noiseAboard == 'function' && noiseAboard\(p\)\)/, 'a passenger standing on a low craft is heard walking')
}

// The same sand for the mod and for the scripts
const tag = JSON.parse(read('mods-src/dune-worms/src/main/resources/data/dune_worms/tags/block/heard_sand.json')).values.map(v => v.id || v)
const sand = [...src.steps.match(/const SAND = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1])
assert.deepStrictEqual(tag.slice().sort(), sand.slice().sort(), 'heard_sand.json and SAND differ')

play(src)
console.log('crafts built by players: rolling, landing, take-off and engine heard; flight, rock and parked crafts silent')

const defects = [
  ['a balloon in flight counts', 'rules', 'height <= TOUCH && ', ''],
  ['wheels forgotten', 'rules', '(wheels ? WHEELS : 0)', '0'],
  ['ships of the pack count twice (worm sign)', 'rules', '!house && ', ''],
  ['rock does not protect', 'rules', 'sandPoints >= 3', 'sandPoints >= 0'],
  ['caves are heard', 'rules', ' && height > -BURIED', ''],
  ['parked craft raises the sign', 'rules', 'speed >= ROLLING', 'speed >= 0'],
  ['teleport is a move', 'rules', ' && speed < TELEPORT', ''],
  ['run on a deck in flight', 'rules', '!flying && ', ''],
  ['the jump of the seat is a move', 'handler', 'LAST_VEHICLE_POS.remove(player.getUUID());', ';'],
  ['jumps in flight count', 'handler', 'if (Crafts.ride(player) == Crafts.Ride.FLYING) return;', ''],
  ['the top of a jump leaves the craft', 'rules', 'since <= JUMP', 'since <= 0'],
  ['aboard for ever', 'rules', ' && since <= JUMP', ''],
  ['aboard in another vehicle', 'rules', '!seated && since', 'since'],
  ['the jump asks the game only', 'crafts', 'UUID id = craftOf(player);\n        if (id == null) return Ride.NONE;', 'UUID id = SableCrafts.craftOf(player);\n        if (id == null) return Ride.NONE;'],
  ['config list ignored', 'handler', 'isVehicleAllowed(Crafts.CONFIG_ID)', 'isVehicleAllowed("")'],
  ['a scan on every tick', 'crafts', 'now % 20 != 10', 'false'],
  ['Sable named in the open', 'crafts', 'import java.util.UUID;', 'import java.util.UUID;\nimport dev.ryanhcode.sable.Sable;'],
  ['ships of the pack given to the scripts', 'crafts', '.filter(craft -> !craft.house())', ''],
  ['crafts not watched', 'noise', '  noiseCrafts(heard)\n', ''],
  ['engine off is heard', 'builds', '!c.engine() || ', ''],
  ['engine heard from any height', 'builds', 'high > NOISE_LOW || ', ''],
  ['rolling also counts as an engine', 'builds', 'c.aboard().forEach(p => wormHear(p)); return', 'c.aboard().forEach(p => wormHear(p))'],
  ['one second counts twice', 'builds', ' || heard[now.who]', ''],
  ['sand not asked', 'builds', 'if (!c.sand()) return', ''],
  ['a jump off a dune is a flight', 'builds', 'CRAFT_UP_S = 3', 'CRAFT_UP_S = 1'],
  ['getting on in flight is a take-off', 'builds', 'was ? was.up : high > CRAFT_UP', 'was ? was.up : false'],
  ['landing not heard', 'builds', 'if (now.up && !c.flying()) now.up = false', 'if (false) now.up = false'],
  ['nobody aboard, nobody heard', 'builds', 'who != null ? who : noiseNearest(level, c.x(), c.z(), NOISE_NEAR)', 'who'],
  ['standing passenger hunted on foot', 'sign', ' || noiseAboard(p)', ''],
  ['standing passenger heard walking', 'steps', " || (typeof noiseAboard == 'function' && noiseAboard(p))", '']
]
for (const [name, file, from, to] of defects) {
  assert.ok(src[file].includes(from), 'defect "' + name + '" cannot be put back: ' + from)
  let caught = null
  try { play(Object.assign({}, src, { [file]: src[file].replace(from, () => to) })) } catch (err) { caught = err }
  assert.ok(caught && caught.code == 'ERR_ASSERTION', 'defect not caught: ' + name + (caught ? ' (' + caught + ')' : ''))
}
console.log(defects.length + ' defects put back, all caught')
