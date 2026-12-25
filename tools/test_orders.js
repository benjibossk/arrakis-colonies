// Factory orders (dune_orders_engine.js): three sizes, one board per team, and no solari made by buying the materials.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const ctx = vm.createContext({}), dir = path.join(__dirname, '../server/kubejs/server_scripts')
vm.runInContext(fs.readFileSync(path.join(dir, 'dune_orders_engine.js'), 'utf8') + ';this.api={ORDER_DAYS,ORDER_SIZES,orderCycle,orderLeft,orderScale,orderBook,orderBoard,orderWorth,orderGive}', ctx)
const E = ctx.api, sizes = Object.keys(E.ORDER_SIZES), DAY_S = 1200
let failed = 0
const test = (name, fn) => { try { fn() } catch (err) { failed++; console.log('FAIL ' + name + ': ' + err.message) } }
const open = (team, online, turn, day) => { const book = E.orderBook(null, day || 1); return { book, board: E.orderBoard(book, team, online, turn || 0) } }

// Cheapest price of each material at the caravans, read in the code
const price = {}
fs.readFileSync(path.join(dir, 'dune_factions.js'), 'utf8').replace(/\bo\((\d+), *'([^']+)', *(\d+)/g, (m, c, id, n) => { price[id] = Math.min(price[id] || 1e9, c / n) })
const P = id => { if (!price[id]) throw new Error('no price for ' + id); return price[id] }
// Least solari for the materials that can be bought; what cannot be bought counts for nothing. Create recipes, its machines included.
const alloy = () => P('minecraft:andesite') + Math.min(P('create:zinc_ingot'), P('minecraft:iron_ingot')) / 9
const COST = {
  andesite_alloy: alloy, iron_sheet: () => P('minecraft:iron_ingot'), copper_sheet: () => P('minecraft:copper_ingot'), brass_sheet: () => Math.min(P('create:brass_ingot'), (P('create:zinc_ingot') + P('minecraft:copper_ingot')) / 2),
  andesite_casing: () => alloy() + P('minecraft:stripped_oak_log'), brass_casing: () => COST.brass_sheet() + P('minecraft:stripped_oak_log'),
  electron_tube: () => P('minecraft:iron_ingot'), fluid_tank: () => 2 * P('minecraft:copper_ingot')
}
// Seconds of a player for one item without a machine that runs alone: digging, smelting shared between furnaces, one press or basin fed by hand
const HAND = { andesite_alloy: 3.5, iron_sheet: 4, copper_sheet: 3.5, brass_sheet: 6, andesite_casing: 6, brass_casing: 9, electron_tube: 12, fluid_tank: 10 }

test('buying the materials never pays, even with the caravan legacy (a tenth off)', () => {
  sizes.forEach(size => E.ORDER_SIZES[size].goods.forEach(g => assert.ok(COST[g]() * 0.9 > E.ORDER_SIZES[size].pay * 1.05, size + ' ' + g + ' ' + COST[g]())))
})
test('small by hand in an evening, large longer than its five days by hand', () => {
  const life = E.ORDER_DAYS * DAY_S
  E.ORDER_SIZES.small.goods.forEach(g => assert.ok(HAND[g] * E.ORDER_SIZES.small.n < life / 4, g))
  E.ORDER_SIZES.medium.goods.forEach(g => assert.ok(HAND[g] * E.ORDER_SIZES.medium.n < life, g))
  E.ORDER_SIZES.large.goods.forEach(g => assert.ok(HAND[g] * E.ORDER_SIZES.large.n > life, g))
})
test('the size follows the team: 1, 2, 4, 8, and stays as opened', () => {
  assert.deepStrictEqual([0, 1, 2, 3, 4, 7, 8, 30].map(E.orderScale), [1, 1, 2, 2, 4, 4, 8, 8])
  const { book, board } = open(['a', 'b'], 1); assert.strictEqual(board.o[2][2], 2048)
  assert.strictEqual(E.orderBoard(book, ['b', 'a'], 8, 3), board); assert.strictEqual(board.o[2][2], 2048)
})
test('every House and cycle: known goods, never twice the same on a board', () => {
  for (let d = 1; d < 60; d += 5) for (let t = 0; t < 6; t++) {
    const { board } = open(['a'], 1, t, d)
    assert.strictEqual(new Set(board.o.map(o => o[1])).size, 3)
    board.o.forEach(o => assert.ok(E.ORDER_SIZES[o[0]].goods.includes(o[1])))
  }
})
test('leaving a team never opens a second board', () => {
  const { book, board } = open(['a', 'b'], 2)
  assert.strictEqual(E.orderBoard(book, ['a'], 1, 0), board)
  const other = E.orderBoard(book, ['c'], 1, 0); assert.notStrictEqual(other, board)
  assert.strictEqual(E.orderBoard(book, ['a', 'c'], 2, 0), board); assert.strictEqual(E.orderBoard(book, ['c', 'a'], 2, 0), other)
  assert.strictEqual(E.orderBoard(book, ['d', 'c'], 2, 0), other); assert.strictEqual(E.orderBoard(book, ['d'], 1, 0), other)
  const all = [].concat(...book.teams.map(t => t.m)); assert.strictEqual(new Set(all).size, all.length)
})
test('one by one or all at once, the same pay; nothing past the end', () => {
  sizes.forEach((size, i) => {
    const a = open(['a'], 1).board, b = open(['a'], 1).board, need = a.o[i][2]; let sum = 0, done = 0
    for (let k = 0; k < need + 20; k++) { const g = E.orderGive(a, i, 1); sum += g.solari; done += g.done ? 1 : 0 }
    const g = E.orderGive(b, i, 1e6)
    assert.strictEqual(sum, g.solari); assert.strictEqual(sum, E.orderWorth(size, need)); assert.strictEqual(done, 1); assert.strictEqual(g.n, need)
    assert.deepStrictEqual(Object.assign({}, E.orderGive(b, i, 64)), { n: 0, solari: 0, done: false })
    assert.strictEqual(E.orderGive(open(['a'], 1).board, i, -5).n, 0)
  })
})
test('five days, then a new board; a book saved in between is the same', () => {
  const { book, board } = open(['a'], 1); E.orderGive(board, 2, 100)
  const read = JSON.parse(JSON.stringify(book))
  assert.strictEqual(E.orderBoard(E.orderBook(read, 5), ['a'], 1, 0).o[2][3], 100)
  assert.strictEqual(E.orderBoard(E.orderBook(read, 6), ['a'], 1, 0).o[2][3], 0)
  assert.deepStrictEqual([1, 5, 6, 10].map(E.orderLeft), [5, 1, 5, 1])
  ;[null, {}, { cycle: 0 }].forEach(x => assert.strictEqual(E.orderBook(x, 1).teams.length, 0))
})
const most = sizes.reduce((n, k) => n + E.orderWorth(k, E.ORDER_SIZES[k].n), 0)
test('the three orders stay under 400 solari a player for five days', () => assert.ok(most <= 400, String(most)))
console.log(failed ? failed + ' failure(s)' : 'orders: all good, at most ' + most + ' solari a player for five days')
process.exit(failed ? 1 : 0)
