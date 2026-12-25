// Factory orders of CHOAM, rules only (game side: dune_orders.js, test: tools/test_orders.js).
// Three orders per team and per five days. The large one takes longer than five days by hand: it asks for a Create line.
// Book: { cycle, teams: [{ m: [uuids], o: [[size, good, needed, delivered]] }] }
const ORDER_DAYS = 5
// n: items for one player of the team; pay: solari per item, always under what the materials cost at a caravan
const ORDER_SIZES = {
  small: { n: 64, pay: 0.5, goods: ['brass_casing', 'electron_tube', 'fluid_tank'] },
  medium: { n: 384, pay: 0.3, goods: ['iron_sheet', 'brass_sheet', 'andesite_casing'] },
  large: { n: 2048, pay: 0.12, goods: ['andesite_alloy', 'copper_sheet', 'iron_sheet'] }
}
const ORDER_STEPS = [1, 2, 4, 8]
const ORDER_BLOCKS = ['brass_casing', 'andesite_casing', 'fluid_tank']   // named as blocks
const orderCycle = day => Math.floor((day - 1) / ORDER_DAYS)
const orderLeft = day => ORDER_DAYS - (((day - 1) % ORDER_DAYS) + ORDER_DAYS) % ORDER_DAYS
function orderScale(players) {
  let n = 1
  ORDER_STEPS.forEach(k => { if (players >= k) n = k })
  return n
}
const orderBook = (book, day) => book && book.cycle === orderCycle(day) && book.teams ? book : { cycle: orderCycle(day), teams: [] }

// The board of a team, written the first time it is read in a cycle. Whoever changes team keeps the board he had.
function orderBoard(book, team, online, turn) {
  let b = book.teams.find(x => x.m.indexOf(team[0]) >= 0) || book.teams.find(x => x.m.some(id => team.indexOf(id) >= 0))
  if (!b) {
    const k = orderScale(online)
    b = { m: [], o: Object.keys(ORDER_SIZES).map((size, i) => {
      const c = ORDER_SIZES[size]
      return [size, c.goods[Math.abs(book.cycle + turn + i) % c.goods.length], c.n * k, 0]
    }) }
    // the same good is never asked twice on a board
    if (b.o[2][1] == b.o[1][1]) b.o[2][1] = ORDER_SIZES.large.goods[0]
    book.teams.push(b)
  }
  team.forEach(id => { if (!book.teams.some(x => x.m.indexOf(id) >= 0)) b.m.push(id) })
  return b
}
const orderWorth = (size, n) => Math.floor(ORDER_SIZES[size].pay * n + 1e-6)
// Delivers up to n items: { n, solari, done }. The pay follows the total delivered, so small steps bring nothing more.
function orderGive(board, i, n) {
  const o = board.o[i], took = Math.max(0, Math.min(n, o[2] - o[3])), was = orderWorth(o[0], o[3])
  o[3] += took
  return { n: took, solari: orderWorth(o[0], o[3]) - was, done: took > 0 && o[3] >= o[2] }
}
