// Negotiated trade in the game: the counter of the spaceports. Rules in dune_trade_engine.js.
// Nothing runs between two commands. The crates are plain items: what is lost on the way is lost once.
const TRADE_REACH = 8, TRADE_LOT = 4
const tradeItem = k => 'dune:cargo_' + k
const tradeName = k => Text.translate('item.dune.cargo_' + k)

function tradeLoad(s) {
  try { return JSON.parse(String(s.persistentData.getString('dune_trade')) || '{}') || {} } catch (err) {
    console.error('[dune] the book of trade could not be read: ' + err)
    return {}
  }
}
const tradeNow = s => Number(s.overworld().time)
const tradeSave = (s, book) => { s.persistentData.putString('dune_trade', JSON.stringify(tradeClean(book, tradeNow(s)))) }
const tradeNo = (p, key, args) => p.tell(TR.apply(null, ['trade.no.' + key].concat(args || [])).color('red'))
const tradeShut = (s, k) => typeof leadEmbargo == 'function' && leadEmbargo(warGet(s), TRADE[k].house) == true   // dune_leaders.js

function tradeBuyIn(s, p, k, n) {
  if (!routesOpen(p)) return
  if (dvAtTerminal(s, p, TRADE_REACH) != TRADE[k].from) return tradeNo(p, 'buy', [dvName(TRADE[k].from)])
  const cost = TRADE[k].cost * n
  if (dvCount(p, 'dune:solari') < cost) return tradeNo(p, 'money', [String(cost)])
  dvTake(p, 'dune:solari', cost, 'trade')
  p.give(Item.of(tradeItem(k), n))
  p.tell(TR('trade.bought', String(n), tradeName(k), String(cost)).color('green'))
}
function tradeSellIn(s, p, k, n) {
  if (!routesOpen(p)) return
  if (dvAtTerminal(s, p, TRADE_REACH) != TRADE[k].to) return tradeNo(p, 'sell', [dvName(TRADE[k].to)])
  if (tradeShut(s, k)) return tradeNo(p, 'embargo', [TR('lead.name.' + TRADE[k].house)])
  const held = Math.min(n, dvCount(p, tradeItem(k)))
  if (!held) return tradeNo(p, 'crate', [tradeName(k)])
  const book = tradeLoad(s)
  dvTake(p, tradeItem(k), held, 'trade')
  const got = tradeSell(book, String(p.uuid), k, held, tradeNow(s))
  tradeSave(s, book)
  // a contract paid ahead of the day comes off the profit (dune_contracts.js)
  const profit = got.solari - held * TRADE[k].cost
  const levy = typeof quotaTakes == 'function' ? quotaTakes(s, profit) : 0   // dune_quota.js, only in the fourth era
  routesPay(p, got.solari - levy - (typeof ctLevy == 'function' ? ctLevy(p, profit - levy) : 0), 'trade')   // dune_plans.js
  if (levy > 0) p.tell(TR('e4_quota.levy', String(levy)).color('gray'))
  p.tell(TR('trade.sold', String(held), tradeName(k), String(got.solari)).color('green'))
}
function tradeAsk(s, p, k) {
  if (!routesOpen(p)) return
  if (dvAtTerminal(s, p, TRADE_REACH) != TRADE[k].to) return tradeNo(p, 'sell', [dvName(TRADE[k].to)])
  if (tradeShut(s, k)) return tradeNo(p, 'embargo', [TR('lead.name.' + TRADE[k].house)])
  if (!dvCount(p, tradeItem(k))) return tradeNo(p, 'crate', [tradeName(k)])
  const book = tradeLoad(s), id = String(p.uuid), won = tradeBargain(book, id, k, getRep(p, TRADE[k].house), tradeNow(s), Math.random())
  if (won === null) return tradeNo(p, 'asked')
  tradeSave(s, book)
  p.tell(TR(won ? 'trade.deal' : 'trade.refused', String(tradePrice(book, id, k, tradeNow(s)))).color(won ? 'green' : 'yellow'))
}

function tradeShow(s, p) {
  const here = dvAtTerminal(s, p, TRADE_REACH), book = tradeLoad(s), id = String(p.uuid), now = tradeNow(s)
  p.tell(TR('trade.title').color('gold'))
  p.tell(TR('trade.how').color('gray'))
  Object.keys(TRADE).forEach(k => {
    let c = TRADE[k], price = tradePrice(book, id, k, now), whole = price >= c.pay
    let row = [{ translate: 'item.dune.cargo_' + k, color: 'yellow' }, ' - ', Object.assign(TO('voyage.dest.' + c.from), { color: 'gray' }), { text: ' ' + c.cost + ' > ', color: 'gray' },
      Object.assign(TO('voyage.dest.' + c.to), { color: 'gray' }), { text: ' ' + price + '  ', color: whole ? 'green' : 'red' }]
    if (here == c.from) row.push(dvButton('trade.button.buy', 'aqua', `/dune_trade buy ${k} 1`, '1'), ' ', dvButton('trade.button.buy', 'aqua', `/dune_trade buy ${k} ${TRADE_LOT}`, String(TRADE_LOT)))
    if (here == c.to && dvCount(p, tradeItem(k)) > 0) {
      row.push(dvButton('trade.button.sell', 'green', `/dune_trade sell ${k} 1`, '1'), ' ', dvButton('trade.button.sell', 'green', `/dune_trade sell ${k} ${TRADE_LOT}`, String(TRADE_LOT)))
      if (tradeOld(book, id, k, 2) != tradeDay(now)) row.push(' ', dvButton('trade.button.ask', 'gold', '/dune_trade bargain ' + k))
    }
    dvTellraw(s, p, row)
  })
}

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = run => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => { run(p.server, p) })
    return 1
  }
  const again = run => later((s, p) => { run(s, p); tradeShow(s, p) })
  let buy = C.literal('buy'), sell = C.literal('sell'), ask = C.literal('bargain')
  Object.keys(TRADE).forEach(k => {
    let b = C.literal(k), v = C.literal(k)
    ;[1, TRADE_LOT].forEach(n => {
      b = b.then(C.literal(String(n)).executes(again((s, p) => tradeBuyIn(s, p, k, n))))
      v = v.then(C.literal(String(n)).executes(again((s, p) => tradeSellIn(s, p, k, n))))
    })
    buy = buy.then(b)
    sell = sell.then(v)
    ask = ask.then(C.literal(k).executes(again((s, p) => tradeAsk(s, p, k))))
  })
  e.register(C.literal('dune_trade').executes(later(tradeShow)).then(buy).then(sell).then(ask)
    // the test: whole prices again
    .then(C.literal('again').requires(src => src.hasPermission(2)).executes(again((s, p) => {
      let book = tradeLoad(s)
      delete book[String(p.uuid)]
      tradeSave(s, book)
    }))))
})
