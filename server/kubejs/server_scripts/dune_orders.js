// Factory orders in the game: read anywhere, delivered at any spaceport. Rules in dune_orders_engine.js.
// Nothing runs between two commands; an order left unfinished is dropped at the end of its five days, already paid for what came.
const ORDER_REACH = 8, ORDER_KNOWN = 60   // solari instead of the fragment, when the team knows every plan
const ORDER_HOUSES = ['atreides', 'harkonnen', 'fremen', 'smugglers', 'bene_gesserit', 'corrino']
const orderKey = good => (ORDER_BLOCKS.indexOf(good) >= 0 ? 'block' : 'item') + '.create.' + good

function orderLoad(s) {
  let book = null
  try { book = JSON.parse(String(s.persistentData.getString('dune_orders')) || 'null') } catch (err) { console.error('[dune] the book of orders could not be read: ' + err) }
  return orderBook(book, routesDay(s))
}
const orderSave = (s, book) => { s.persistentData.putString('dune_orders', JSON.stringify(book)) }
function orderOf(s, p, book) {
  const team = planTeam(p), here = joueurs(s).filter(q => team.indexOf(String(q.uuid)) >= 0).length   // dune_plans.js
  return orderBoard(book, team, Math.max(1, here), Math.max(0, ORDER_HOUSES.indexOf(String(getFaction(p)))))
}

function orderShow(s, p) {
  const book = orderLoad(s), board = orderOf(s, p, book), port = !!dvAtTerminal(s, p, ORDER_REACH)
  orderSave(s, book)
  p.tell(TR('order.title', String(orderLeft(routesDay(s)))).color('gold'))
  board.o.forEach(o => {
    let done = o[3] >= o[2]
    let row = [Object.assign(TO('order.size.' + o[0]), { color: 'gray' }), ' ', { translate: orderKey(o[1]), color: 'yellow' },
      { text: '  ' + o[3] + ' / ' + o[2] + '  ', color: done ? 'green' : 'white' }, Object.assign(TO('order.pay', String(orderWorth(o[0], o[2]))), { color: 'gold' })]
    if (!done && port && dvCount(p, 'create:' + o[1]) > 0) row.push('  ', dvButton('order.button', 'green', '/dune_factory deliver ' + o[0]))
    dvTellraw(s, p, row)
  })
  p.tell(TR('order.hint').color('gray'))
  if (!port) p.tell(TR('order.where').color('gray'))
}
function orderDeliver(s, p, size) {
  if (!routesOpen(p)) return
  if (!dvAtTerminal(s, p, ORDER_REACH)) return p.tell(TR('order.where').color('red'))
  const book = orderLoad(s), board = orderOf(s, p, book), i = board.o.findIndex(o => o[0] == size), o = board.o[i], id = 'create:' + o[1]
  const got = orderGive(board, i, dvCount(p, id))
  if (!got.n) return p.tell(TR(o[3] >= o[2] ? 'order.full' : 'order.none', Text.translate(orderKey(o[1]))).color('red'))
  dvTake(p, id, got.n, 'orders')
  orderSave(s, book)
  routesPay(p, got.solari, 'orders')   // dune_plans.js
  p.tell(TR('order.given', String(got.n), Text.translate(orderKey(o[1])), String(got.solari)).color('green'))
  if (!got.done) return
  planTell(s, planTeam(p), q => { q.tell(TR('order.done', TR('order.size.' + size)).color('gold')) })
  if (size == 'large' && !planGift(s, p, Object.keys(PLANS))) routesPay(p, ORDER_KNOWN, 'orders')
}

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = run => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => { run(p.server, p) })
    return 1
  }
  let deliver = C.literal('deliver')
  Object.keys(ORDER_SIZES).forEach(size => { deliver = deliver.then(C.literal(size).executes(later((s, p) => { orderDeliver(s, p, size) }))) })
  e.register(C.literal('dune_factory').executes(later(orderShow)).then(deliver)
    // the test: every board of the cycle is written again
    .then(C.literal('again').requires(src => src.hasPermission(2)).executes(later((s, p) => {
      s.persistentData.putString('dune_orders', '')
      orderShow(s, p)
    }))))
})
