// The places of the story in real blocks: node tools/test_storyplaces.js. The real template of the rock is read (nbt), the
// structure is turned the four ways, and the missions are drawn on a false world. Each defect put back must be caught.
// It sees nothing of Minecraft: the look, the swim and the landing of an ornithopter are only known in game.
const assert = require('assert'), vm = require('vm'), path = require('path'), fs = require('fs'), zlib = require('zlib')
const ROOT = path.join(__dirname, '../server/kubejs'), DIR = path.join(ROOT, 'server_scripts')
const read = f => fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r/g, '')

// ---------- the template, block by block ----------
function nbt(buf) {
  let i = 0
  const u1 = () => buf[i++], i2 = () => { i += 2; return buf.readInt16BE(i - 2) }, i4 = () => { i += 4; return buf.readInt32BE(i - 4) }
  const str = () => { const n = buf.readUInt16BE(i); i += 2 + n; return buf.toString('utf8', i - n, i) }
  const value = t => {
    if (t == 1) return u1()
    if (t == 2) return i2()
    if (t == 3) return i4()
    if (t == 4 || t == 6) { i += 8; return 0 }
    if (t == 5) return i4()
    if (t == 8) return str()
    if (t == 7 || t == 11 || t == 12) { const n = i4(); i += n * (t == 7 ? 1 : t == 11 ? 4 : 8); return null }
    if (t == 9) { const of = u1(), n = i4(), list = []; for (let k = 0; k < n; k++) list.push(value(of)); return list }
    const o = {}
    for (let of = u1(); of; of = u1()) { const name = str(); o[name] = value(of) }
    return o
  }
  u1(); str()
  return value(10)
}
const tpl = nbt(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'data/dune/structure/buzzell_rock.nbt'))))
const names = tpl.palette.map(p => p.Name), cell = new Map()
tpl.blocks.forEach(b => cell.set(b.pos.join(), names[b.state]))
const blockAt = (x, y, z) => cell.get(x + ',' + y + ',' + z)
const SOFT = /(^|:)(air|water|structure_void)$/

// Minecraft's own turn of a template (clockwise: x, z -> -z, x), then moved so that the box starts at its corner
const TURNS = [['NONE', (x, z) => [x, z]], ['CLOCKWISE_90', (x, z) => [-z, x]], ['CLOCKWISE_180', (x, z) => [-x, -z]], ['COUNTERCLOCKWISE_90', (x, z) => [z, -x]]]
const CORNER = [1200, 30, -900]
function placed(rot) {
  const w = tpl.size[0] - 1, d = tpl.size[2] - 1, turn = TURNS[rot][1]
  const ends = [[0, 0], [w, 0], [0, d], [w, d]].map(c => turn(c[0], c[1]))
  const ox = -Math.min(...ends.map(c => c[0])), oz = -Math.min(...ends.map(c => c[1]))
  const world = (x, z) => { const t = turn(x, z); return [CORNER[0] + ox + t[0], CORNER[2] + oz + t[1]] }
  const local = new Map()
  for (let x = 0; x <= w; x++) for (let z = 0; z <= d; z++) local.set(world(x, z).join(), [x, z])
  const box = [CORNER[0], CORNER[1], CORNER[2], CORNER[0] + (rot % 2 ? d : w), CORNER[1] + tpl.size[1] - 1, CORNER[2] + (rot % 2 ? w : d)]
  return { rot, box, world, local }
}

// ---------- the game, made of nothing ----------
// defect: [file, what is written, what replaces it]
function boot(world, defect) {
  const src = f => {
    const out = read(f)
    if (!defect || defect[0] != f) return out
    assert(out.indexOf(defect[1]) >= 0, 'defect not found: ' + defect[1])
    return out.replace(defect[1], () => defect[2])
  }
  const ops = src('dune_ops.js'), cut = name => { const a = ops.indexOf('function ' + name + '('); assert(a >= 0, name); return ops.slice(a, ops.indexOf('\n}\n', a) + 3) }
  const c8 = src('dune_story_c8.js'), a = c8.indexOf('Object.assign(OPS_PLACES')
  const reach = ops.split('\n').filter(l => l.startsWith('const opsReach') || l.startsWith('const opsWide'))
  assert.strictEqual(reach.length, 2)
  const box = {
    console, OPS_PLACES: {}, OPS_ARRAKIS: 'a', OPS_GIEDI: 'g', OPS_AT_HAND: 16, ArkRegistries: { STRUCTURE: 's' },
    DV_PLANETS: { wallach: { dim: 'wallach', x: 0, z: 0 }, caladan: { dim: 'caladan', x: 0, z: 0 }, kaitain: { dim: 'kaitain', x: 0, z: 0 } },
    Java: { loadClass: () => ({ STRUCTURE_STARTS: 0 }) }, ServerEvents: { tick: () => {} }, joueurs: () => [], TR: k => ({ key: k, color() { return this } }),
    opsSteps: run => run.steps, opsLoaded: () => false, opsHigh: () => 0,
    opsFind: (s, name, x, z, dim) => { world.asked.push(name); const f = world.found[name]; return f ? { dim: dim || 'a', x: f[0], z: f[1] } : null }
  }
  vm.createContext(box)
  vm.runInContext([c8.slice(a, c8.indexOf('\n})\n', a) + 4), reach.join('\n'), cut('opsAround'), cut('opsPlaces'), cut('opsSpot'),
    src('dune_storyplaces_data.js'), src('dune_storyplaces.js')].join('\n') +
    '\n;globalThis.out = { opsPlaces, opsSpot, opsReach, stpAt, stpTick, stpNotice, stpSeaRoom, stpBeside, stpOnRock, STP_ROCK, OPS_PLACES }', box)
  return box.out
}
function server(world) {
  const level = {
    registryAccess: () => ({ registryOrThrow: () => ({ getKey: k => k }) }),
    getUncachedNoiseBiome: () => ({ getRegisteredName: () => 'dune:erg' }),
    getChunk: (cx, cz) => ({
      getAllStarts: () => {
        const list = world.starts.filter(st => (st.at[0] >> 4) == cx && (st.at[1] >> 4) == cz).map(st => ({
          getKey: () => 'dune:' + st.name,
          getValue: () => ({
            isValid: () => true,
            getPieces: () => ({ get: () => ({ getRotation: () => TURNS[st.rot][0], getBoundingBox: () => ({ minX: () => st.box[0], minY: () => st.box[1], minZ: () => st.box[2], maxX: () => st.box[3], maxY: () => st.box[4], maxZ: () => st.box[5] }) }) })
          })
        }))
        return { entrySet: () => list }
      }
    })
  }
  const saved = {}, told = []
  return { told, saved, tell: m => told.push(m.key), getLevel: () => level, persistentData: { getString: k => saved[k] || '', putString: (k, v) => { saved[k] = v } } }
}
function rockWorld(rot) {
  const p = placed(rot), at = [p.box[0] + 8, p.box[2] + 8]
  return Object.assign(p, { asked: [], found: { buzzell_rock: at, caladan_places: [900, 900] }, starts: [{ name: 'buzzell_rock', at, rot, box: p.box }] })
}
const RUN = () => ({ steps: [{ place: 'bz_strand' }, { place: 'bz_keep', from: 'bz_strand' }] })
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// ---------- the rock, turned four ways ----------
// a column of the template where one can stand: solid ground above the sea, two free blocks over it
function standing(g, x, z) {
  for (let y = tpl.size[1] - 3; y > g.STP_ROCK.sea; y--) {
    const b = blockAt(x, y, z)
    if (!b || SOFT.test(b)) continue
    const feet = blockAt(x, y + 1, z) || '', head = blockAt(x, y + 2, z) || ''
    if (!/water/.test(feet + head)) return y
    return 0
  }
  return 0
}
function turned(defect) {
  for (let rot = 0; rot < 4; rot++) {
    const w = rockWorld(rot), g = boot(w, defect), s = server(w), run = RUN()
    run.places = g.opsPlaces(s, { x: 0, y: 0, z: 0 }, run)
    const keep = run.places.bz_keep, strand = run.places.bz_strand
    assert.deepStrictEqual([keep.x, keep.z], w.world(...g.STP_ROCK.post), 'rot ' + rot + ': the post is not where the rock was turned')
    assert.deepStrictEqual([strand.x, strand.z], w.world(...g.STP_ROCK.strand), 'rot ' + rot + ': the strand is not where the rock was turned')
    for (const pt of [keep, strand]) assert(standing(g, ...w.local.get([pt.x, pt.z].join())), 'rot ' + rot + ': a point of a mission is not on dry ground')
    // a `go` step must not be done from the place before: more than the reach of one and of the other apart
    const rk = g.opsReach({ place: 'bz_keep' }, run), rs = g.opsReach({ place: 'bz_strand' }, run)
    assert(gap(keep, strand) > rk + rs, 'rot ' + rot + ': ' + Math.round(gap(keep, strand)) + ' blocks between post and strand, reach ' + rk + ' and ' + rs)
    // waves, loads and people: always dry, even drawn far out at sea
    g.stpTick(run)
    for (const c of [[keep.x, keep.z], [strand.x, strand.z], [keep.x + 34, keep.z], [keep.x - 34, keep.z - 20], [strand.x, strand.z + 60]]) {
      for (let i = 0; i < 60; i++) {
        const spot = g.opsSpot(s, { dim: 'caladan', x: c[0], z: c[1] }, 4 + i % 20, [])
        const l = w.local.get([spot[0], spot[2]].join())
        assert(l && standing(g, ...l), 'rot ' + rot + ': someone stands in the sea at ' + spot)
      }
    }
    // told once that there is no road, and not to who stands there
    run.step = 0; g.stpNotice(s, run, keep, [{ level: { dimension: 'caladan' }, x: 0, z: 0 }]); g.stpNotice(s, run, keep, [])
    assert.deepStrictEqual(s.told, ['stp.boat'], 'the boat is not told once')
    run.step = 1; g.stpNotice(s, run, keep, [{ level: { dimension: 'caladan' }, x: keep.x, z: keep.z }])
    assert.strictEqual(s.told.length, 1, 'told of a boat on the rock itself')
  }
}

// ---------- a world without the rock ----------
function without(defect) {
  for (let i = 0; i < 300; i++) {
    const w = { asked: [], found: { caladan_places: [900, 900] }, starts: [] }, g = boot(w, defect), s = server(w), run = RUN()
    run.places = g.opsPlaces(s, { x: 0, y: 0, z: 0 }, run)
    const keep = run.places.bz_keep, strand = run.places.bz_strand
    assert.deepStrictEqual([keep.x, keep.z, keep.reach, keep.rock], [900, 900, undefined, undefined], 'no rock: the old post')
    assert(strand && gap(keep, strand) >= 118.5 && gap(keep, strand) <= 201.5, 'no rock: the old shore, ' + (strand && Math.round(gap(keep, strand))) + ' blocks') // 120 to 200, each axis rounded down
    assert.strictEqual(g.opsReach({ place: 'bz_keep' }, run), 40)
    g.stpTick(run)
    assert(!g.stpOnRock(keep), 'no rock: the old spots')
    assert(g.stpSeaRoom(s, 0, 0), 'no rock: the sea is free')
  }
}

// ---------- the other places ----------
function others(defect) {
  for (let rot = 0; rot < 4; rot++) {
    const box = [1000, 60, 2000, 1000 + (rot % 2 ? 28 : 40), 77, 2000 + (rot % 2 ? 40 : 28)]
    const w = { asked: [], found: { no_ship: [1008, 2008], school: [0, 0] }, starts: [{ name: 'no_ship', at: [1008, 2008], rot, box }] }
    const g = boot(w, defect), s = server(w), run = { steps: [{ place: 'stp_ship' }] }
    run.places = g.opsPlaces(s, { x: 0, y: 0, z: 0 }, run)
    const ship = run.places.stp_ship
    // the foot of the ramp: the south side of the template, turned with the ship
    const out = [ship.x - (box[0] + box[3]) / 2, ship.z - (box[2] + box[5]) / 2], south = TURNS[rot][1](0, 1)
    const far = out[0] * south[0] + out[1] * south[1], aside = Math.abs(out[0] * south[1] - out[1] * south[0])
    assert(far > 14 && far <= 22 && aside <= 1, 'rot ' + rot + ': the point is not at the foot of the ramp ' + [ship.x, ship.z])
    assert.strictEqual(ship.scene, 'e5_ship', 'a second ship of plain blocks would be drawn')
    g.stpTick(run)
    const beside = g.stpBeside({ dim: 'wallach' }, (box[0] + box[3]) / 2 + 1, (box[2] + box[5]) / 2)
    assert.strictEqual(g.stpBeside({ dim: 'wallach' }, ship.x, ship.z), null, 'rot ' + rot + ': open ground is moved')
    assert(beside && (beside[0] < box[0] || beside[0] > box[3] || beside[1] < box[2] || beside[1] > box[5]), 'a soldier stands on the hull')
  }
}

// ---------- the sea keeps clear, and the rock is searched once ----------
function sea(defect) {
  const w = { asked: [], found: { buzzell_rock: [3000, 0] }, starts: [] }, s = server(w), g = boot(w, defect)
  assert(!g.stpSeaRoom(s, 3050, 40) && g.stpSeaRoom(s, 3400, 0), 'a dive is drawn against the rock')
  const later = boot(w, defect)                       // after a restart, the same save
  assert(!later.stpSeaRoom(s, 3050, 40))
  assert.strictEqual(w.asked.length, 1, 'the rock is searched ' + w.asked.length + ' times')
}

// ---------- the missions ----------
// no walk, no load and no escort between the coast and the rock: both ends on the rock, or neither
function missions(defect) {
  let steps = 0
  fs.readdirSync(DIR).filter(f => /^dune_story_.*\.js$/.test(f)).forEach(f => {
    let out = read(f)
    if (defect && defect[0] == f) { assert(out.indexOf(defect[1]) >= 0, 'defect not found: ' + defect[1]); out = out.replace(defect[1], () => defect[2]) }
    const re = /opsStep\('(\w+)', '(\w+)', '(\w+)'[^\n]*/g
    for (let m; (m = re.exec(out));) {
      const from = (/\bfrom: '(\w+)'/.exec(m[0]) || [])[1], rock = m[3].startsWith('bz_')
      if (from) assert.strictEqual(from.startsWith('bz_'), rock, f + ' ' + m[1] + ': from ' + from + ' to ' + m[3] + ' crosses the sea')
      if (rock) { steps++; assert(!['escort', 'carry', 'trail'].includes(m[2]) || from, f + ' ' + m[1] + ': a ' + m[2] + ' on the rock without its other end') }
    }
  })
  assert(steps > 30, 'missions on the rock: ' + steps + ' steps')
  return steps
}

turned(); without(); others(); sea()
console.log('ok   ' + missions() + ' steps on the rock, four turns, fallback, ship, sea')
const P = 'dune_storyplaces.js'
;[
  ['the turn is ignored', turned, [P, "let rot = turn.indexOf('counter')", "let rot = 0 * turn.indexOf('counter')"]],
  ['no fallback', without, [P, "if (!keep || !keep.rock) return", "if (!keep) return"]],
  ['a point in the water', turned, [P, "let all = STP_ROCK.dry.map(", "let all = STP_ROCK.dry.concat([[1, 1], [2, 2], [3, 3]]).map("]],
  ['the sea is not kept off the spots', turned, ['dune_ops.js', "if (rocky) return rocky", "if (false) return rocky"]],
  ['a go step done from the place before', turned, ['dune_story_c8.js', "from: 'bz_keep', near: 120, far: 200, reach: 20", "from: 'bz_keep', near: 120, far: 200, reach: 40"]],
  ['a second ship', others, [P, "at.scene = 'e5_ship'", ""]],
  ['the search is not kept', sea, [P, "s.persistentData.getString('dune_stp_rock')", "''"]],
  ['a walk from the coast', missions, ['dune_story_m2.js', "{ from: 'bz_strand', signs: 3", "{ from: 'e6_shore', signs: 3"]]
].forEach(([name, test, defect]) => {
  let caught = null
  try { test(defect) } catch (err) { caught = err }
  assert(caught, 'defect not caught: ' + name)
  console.log('caught: ' + name + ' -> ' + String(caught.message).split('\n')[0])
})
