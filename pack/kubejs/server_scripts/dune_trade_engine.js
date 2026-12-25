// Negotiated trade between two worlds, rules only (game side: dune_trade.js, test: tools/test_trade.js).
// A crate is an item bought at one spaceport and sold at another. Each player has his own price on each route:
// it falls with every crate sold and is whole again after five days. Book: { uuid: { route: [share, time, day bargained, day of a deal] } }
const TRADE = {
  rice: { from: 'caladan', to: 'arrakis', cost: 40, pay: 90, house: 'smugglers' },
  fur: { from: 'caladan', to: 'giedi', cost: 40, pay: 90, house: 'harkonnen' },
  spice: { from: 'arrakis', to: 'kaitain', cost: 55, pay: 120, house: 'corrino' },
  shigawire: { from: 'salusa', to: 'wallach', cost: 60, pay: 140, house: 'bene_gesserit' }
}
// low x deal x pay stays under the cost of a crate: a won bargain never makes the last price worth a full bag
const TRADE_RULE = { fall: 0.08, low: 0.35, days: 5, deal: 1.15, luck: 0.3, trust: 0.005, most: 0.8 }
const tradeDay = time => Math.floor(time / 24000)

function tradeShare(book, id, k, time) {
  const o = (book[id] || {})[k]
  if (!o || !(o[0] >= 0)) return 1
  return Math.min(1, Math.max(TRADE_RULE.low, o[0]) + Math.max(0, time - o[1]) / 24000 * (1 - TRADE_RULE.low) / TRADE_RULE.days)
}
const tradeOld = (book, id, k, i) => { const o = (book[id] || {})[k]; return o && o[i] !== undefined ? o[i] : -1 }
const tradeDeal = (book, id, k, time) => tradeOld(book, id, k, 3) == tradeDay(time)
const tradePrice = (book, id, k, time) => Math.floor(TRADE[k].pay * tradeShare(book, id, k, time) * (tradeDeal(book, id, k, time) ? TRADE_RULE.deal : 1))
function tradeWrite(book, id, k, share, time, asked, deal) {
  if (!book[id]) book[id] = {}
  book[id][k] = [Math.round(Math.max(TRADE_RULE.low, share) * 10000) / 10000, time, asked, deal]
}
// Sells up to n crates, each one a little cheaper: { n, solari }
function tradeSell(book, id, k, n, time) {
  let solari = 0
  for (let i = 0; i < n; i++) {
    solari += tradePrice(book, id, k, time)
    tradeWrite(book, id, k, tradeShare(book, id, k, time) - TRADE_RULE.fall, time, tradeOld(book, id, k, 2), tradeOld(book, id, k, 3))
  }
  return { n: n, solari: solari }
}
const tradeLuck = rep => Math.min(TRADE_RULE.most, Math.max(TRADE_RULE.luck, TRADE_RULE.luck + rep * TRADE_RULE.trust))
// One attempt a day on a route: a better price until tomorrow, or a price that falls. null when already asked today.
function tradeBargain(book, id, k, rep, time, roll) {
  const day = tradeDay(time)
  if (tradeOld(book, id, k, 2) == day) return null
  const won = roll < tradeLuck(rep), share = tradeShare(book, id, k, time)
  tradeWrite(book, id, k, won ? share : share - TRADE_RULE.fall, time, day, won ? day : -1)
  return won
}
// Prices that are whole again are forgotten
function tradeClean(book, time) {
  Object.keys(book).forEach(id => {
    Object.keys(book[id]).forEach(k => { if (!TRADE[k] || (tradeShare(book, id, k, time) >= 1 && tradeOld(book, id, k, 2) != tradeDay(time))) delete book[id][k] })
    if (!Object.keys(book[id]).length) delete book[id]
  })
  return book
}
