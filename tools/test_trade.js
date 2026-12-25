// Negotiated trade (dune_trade_engine.js): the price falls and comes back, and the best trader cannot make endless solari.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const ctx = vm.createContext({}), dir = path.join(__dirname, '../server/kubejs/server_scripts')
vm.runInContext(fs.readFileSync(path.join(dir, 'dune_trade_engine.js'), 'utf8') + ';this.api={TRADE,TRADE_RULE,tradeShare,tradePrice,tradeSell,tradeBargain,tradeClean,tradeLuck}', ctx)
const E = ctx.api, DAY = 24000, all = Object.keys(E.TRADE)
let failed = 0
const test = (name, fn) => { try { fn() } catch (err) { failed++; console.log('FAIL ' + name + ': ' + err.message) } }
// fares of the Guild, read in the game file
const fares = {}
fs.readFileSync(path.join(dir, 'dune_voyages.js'), 'utf8').replace(/^\s*(\w+): \{ dim: .*?solari: (\d+)/gm, (m, k, n) => { fares[k] = Number(n) })

test('the price falls with each crate and is whole again after five days', () => {
  all.forEach(k => {
    const b = {}, list = []
    for (let i = 0; i < 12; i++) { list.push(E.tradePrice(b, 'a', k, 0)); E.tradeSell(b, 'a', k, 1, 0) }
    assert.strictEqual(list[0], E.TRADE[k].pay); assert.ok(list[1] < list[0])
    assert.ok(E.tradePrice(b, 'a', k, 0) < E.TRADE[k].cost, k + ' still pays after twelve crates')
    assert.ok(E.tradePrice(b, 'a', k, 2 * DAY) < E.TRADE[k].pay)
    assert.strictEqual(E.tradePrice(b, 'a', k, 5 * DAY), E.TRADE[k].pay)
    assert.strictEqual(E.tradePrice(b, 'b', k, 0), E.TRADE[k].pay)
    E.tradeClean(b, 5 * DAY); assert.deepStrictEqual(Object.keys(b), [])
  })
})
test('a clock set back never raises a price', () => {
  const b = {}; E.tradeSell(b, 'a', 'rice', 3, 10 * DAY)
  assert.ok(E.tradePrice(b, 'a', 'rice', 0) <= E.tradePrice(b, 'a', 'rice', 10 * DAY))
})
test('one bargain a day: better or worse, over at the end of the day', () => {
  const b = {}
  assert.strictEqual(E.tradeBargain(b, 'a', 'rice', 0, 0, 0.1), true); assert.strictEqual(E.tradePrice(b, 'a', 'rice', 0), 103)
  assert.strictEqual(E.tradeBargain(b, 'a', 'rice', 0, 100, 0.1), null)
  assert.strictEqual(E.tradePrice(b, 'a', 'rice', DAY), 90)
  assert.strictEqual(E.tradeBargain(b, 'a', 'rice', 0, DAY, 0.9), false); assert.ok(E.tradePrice(b, 'a', 'rice', DAY) < 90)
  assert.strictEqual(E.tradeLuck(-50), 0.3); assert.strictEqual(E.tradeLuck(100), 0.8)
})
test('selling in one go or crate by crate is the same', () => {
  const a = {}, b = {}; let sum = 0
  for (let i = 0; i < 5; i++) sum += E.tradeSell(a, 'x', 'spice', 1, 0).solari
  assert.strictEqual(E.tradeSell(b, 'x', 'spice', 5, 0).solari, sum)
})
test('no endless solari: the perfect trader, always lucky, with a voyage whenever it pays', () => {
  assert.ok(fares.caladan && fares.salusa && fares.arrakis, 'fares not read')
  // Every route on its own, best number of crates and best wait between two voyages, fares there and back paid once
  let total = 0
  all.forEach(k => {
    const c = E.TRADE[k], fare = fares[c.from] + fares[c.to]; let best = 0
    for (let wait = 1; wait <= 8; wait++) for (let n = 1; n <= 12; n++) {
      const b = {}; let gain = 0
      for (let turn = 0; turn < 40; turn++) {
        const t = turn * wait * DAY
        E.tradeBargain(b, 'a', k, 100, t, 0)
        gain += E.tradeSell(b, 'a', k, n, t).solari - n * c.cost - fare
      }
      best = Math.max(best, gain / 40 / wait)
    }
    assert.ok(best > 5, k + ' never pays: ' + best)   // worth a voyage, once in a while
    total += best
  })
  assert.ok(total < 200, 'solari a day: ' + total)
  // Even with every fare free, a crate sold in a row soon pays less than it cost: a full purse buys nothing more
  all.forEach(k => { const b = {}; let gain = 0, top = 0; for (let n = 0; n < 40; n++) { gain += E.tradeSell(b, 'a', k, 1, 0).solari - E.TRADE[k].cost; top = Math.max(top, gain) } assert.ok(top < 330 && gain < top - 60, k + ' ' + top + ' ' + gain) })
  console.log('trade: at most ' + Math.round(total) + ' solari a day for one perfect trader on the four routes')
})
test('the crates come from the counter only and go nowhere else', () => {
  const root = path.join(__dirname, '../server/kubejs'), seen = []
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(f => {
    const p = path.join(d, f.name)
    if (f.isDirectory()) walk(p); else if (/\.(js|json|snbt)$/.test(f.name) && !/assets/.test(p) && /dune:cargo_/.test(fs.readFileSync(p, 'utf8'))) seen.push(f.name)
  })
  walk(root)
  assert.deepStrictEqual(seen.sort(), ['dune_routes.js', 'dune_trade.js'])
})
console.log(failed ? failed + ' failure(s)' : 'trade: all good')
process.exit(failed ? 1 : 0)
