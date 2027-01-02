// The secret door of a castle, on a small fake world. node tools/test_secret_door.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const SRC = fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', 'dune_secret_door.js'), 'utf8')
const SHELF = 'minecraft:chiseled_bookshelf', ROCK = 'minecraft:andesite', MARK = 'minecraft:lodestone', SILL = 'minecraft:polished_blackstone'
const FULL = '[facing=south,slot_0_occupied=true]'

function world(save) {
  const G = { b: {}, data: save || {}, click: {}, tick: null, loaded: null, sounds: 0, inside: false, far: false, n: 0 }
  const key = (x, y, z) => `${x},${y},${z}`
  const put = G.put = (x, y, z, id, props, data) => { G.b[key(x, y, z)] = { id, props: props || '', data } }
  const get = G.get = (x, y, z) => {
    const c = G.b[key(x, y, z)] || { id: 'minecraft:air', props: '' }
    return { x, y, z, id: c.id, blockState: `Block{${c.id}}${c.props}`, entityData: c.data || null }
  }
  const run = cmd => {
    if (/playsound/.test(cmd)) { G.sounds++; return 1 }
    const at = /positioned (\S+) (\S+) (\S+)/.exec(cmd), o = at ? at.slice(1).map(Number) : [0, 0, 0]
    if (at && G.far) return 0
    const rel = (v, i) => v[0] == '~' ? o[i] + Number(v.slice(1) || 0) : Number(v)
    for (const m of cmd.matchAll(/if block (\S+) (\S+) (\S+) (\S+)/g)) if (get(rel(m[1], 0), rel(m[2], 1), rel(m[3], 2)).id != m[4]) return 0
    if (/if entity/.test(cmd)) return G.inside ? 1 : 0
    const set = /run setblock (\S+) (\S+) (\S+) ([^\[\s]+)(\[.*\])?$/.exec(cmd)
    if (set) put(rel(set[1], 0), rel(set[2], 1), rel(set[3], 2), set[4], set[5])
    return 1
  }
  G.server = { tickCount: 0, runCommandSilent: run, persistentData: { getString: k => G.data[k] || '', putString: (k, v) => { G.data[k] = v } } }
  const level = { dimension: 'minecraft:overworld', getBlock: get, server: G.server }
  vm.runInNewContext(SRC, {
    console, resultat: (s, cmd) => run(cmd), soundAt: () => { G.sounds++ },
    BlockEvents: { rightClicked: (id, fn) => { G.click[id] = fn } },
    ServerEvents: { tick: fn => { G.tick = fn }, loaded: fn => { G.loaded = fn } }
  })
  G.touch = (x, y, z, px, pz, hand) => {
    let stopped = false
    const block = get(x, y, z), fn = G.click[block.id]
    if (fn) fn({ player: { x: px, y: 1, z: pz, level, server: G.server }, block, hand: hand || 'MAIN_HAND', cancel: () => { stopped = true } })
    return stopped
  }
  G.wait = t => { for (let i = 0; i < t; i++) { G.server.tickCount++; G.tick({ server: G.server }) } }
  return G
}
const shelf = (G, data) => { G.put(0, 0, 0, MARK); G.put(0, 1, 0, SHELF, FULL, data); G.put(0, 2, 0, SHELF, FULL, data); return G }
const rock = G => { G.put(0, 0, 0, MARK); G.put(-1, 0, 0, SILL); G.put(0, 1, 0, ROCK); G.put(0, 2, 0, ROCK); return G }
const ids = G => [1, 2].map(y => G.get(0, y, 0).id).join(' ')
const AIR = 'minecraft:air minecraft:air'

let n = 0
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name) }

test('the books open from both sides, from either block, and come back as they were', () => {
  [[1, 2.5], [2, -2.5]].forEach(([y, z]) => {
    const G = shelf(world()); assert(G.touch(0, y, 0, 0.5, z)); assert.equal(ids(G), AIR)
    G.wait(40); assert.equal(ids(G), AIR); G.wait(20); assert.equal(ids(G), `${SHELF} ${SHELF}`)
    assert.equal(G.get(0, 1, 0).blockState, `Block{${SHELF}}${FULL}`); assert.equal(G.data.dune_secret_doors, '[]')
  })
})
test('the rock opens from the inside only, whichever way the town is turned', () => {
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const G = rock(world()); G.put(-1, 0, 0, 'minecraft:stone'); G.put(dx, 0, dz, SILL)
    assert(!G.touch(0, 1, 0, 0.5 - 2 * dx, 0.5 - 2 * dz), 'opened from outside'); assert.equal(ids(G), `${ROCK} ${ROCK}`); assert.equal(G.sounds, 0)
    assert(G.touch(0, 1, 0, 0.5 + 2 * dx, 0.5 + 2 * dz)); assert.equal(ids(G), AIR)
  }
})
test('plain andesite, a plain shelf and the other hand do nothing', () => {
  let G = rock(world()); G.put(0, 0, 0, 'minecraft:stone'); assert(!G.touch(0, 1, 0, -2, 0.5))
  G = rock(world()); G.put(-1, 0, 0, 'minecraft:stone'); assert(!G.touch(0, 1, 0, -2, 0.5), 'no sill: not a door')
  G = rock(world()); G.put(0, 2, 0, 'minecraft:stone'); assert(!G.touch(0, 1, 0, -2, 0.5), 'one block is not a leaf')
  G = shelf(world()); assert(!G.touch(0, 1, 0, 0, 2, 'OFF_HAND'))
})
test('a shelf that holds real books is left alone', () => {
  const G = shelf(world(), '{Items:[{Slot:0b,id:"minecraft:book",count:1}]}'); assert(!G.touch(0, 1, 0, 0, 2)); assert.equal(ids(G), `${SHELF} ${SHELF}`)
})
test('the leaf waits for whoever stands in it, for a block in the way and for its ground to load', () => {
  for (const [stop, go] of [[G => { G.inside = true }, G => { G.inside = false }], [G => { G.far = true }, G => { G.far = false }],
    [G => G.put(0, 2, 0, 'minecraft:dirt'), G => G.put(0, 2, 0, 'minecraft:air')]]) {
    const G = shelf(world()); G.touch(0, 1, 0, 0, 2); stop(G); G.wait(200); assert.notEqual(G.get(0, 1, 0).id, SHELF); go(G); G.wait(20); assert.equal(ids(G), `${SHELF} ${SHELF}`)
  }
})
test('the box of the leaf is its own block, not half of the next one', () => {
  const G = shelf(world()), seen = []; const run = G.server.runCommandSilent
  G.server.runCommandSilent = cmd => { const at = /positioned (\S+) (\S+) (\S+)/.exec(cmd); if (at) seen.push(...at.slice(1)); return run(cmd) }
  G.touch(0, 1, 0, 0, 2); G.wait(80); assert(seen.length); assert(seen.every(v => /\.0$/.test(v)), 'a whole number is moved to the middle of its block')
})
test('a server that stops while a leaf is away puts it back', () => {
  const G = rock(world()); G.touch(0, 2, 0, -2, 0.5); const H = world(G.data); H.b = G.b; const K = H
  H.loaded({ server: H.server }); H.wait(80); assert.equal(K.data.dune_secret_doors, '[]')
})
console.log(`secret door: OK (${n} tests)`)
