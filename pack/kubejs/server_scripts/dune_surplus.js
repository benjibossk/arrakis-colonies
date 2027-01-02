// The surplus counter, in the game (rules: dune_surplus_engine.js). The factor of CHOAM lends a weighing desk; a barrel
// that touches it is emptied by whole lots, belts and chutes fill it. The tokens belong to the team and pay for
// decorations. Closed until an operator types /dune_surplus on. Called by dune_choam.js: surCounter.
const SUR_BLOCK = 'dune:sur_scale'
const SUR_SIDES = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]
function surOn(s) { return s.persistentData.getBoolean('dune_surplus_on') }
function surLoad(s) { let raw = longLoad(s.persistentData, 'dune_surplus'); return raw ? JSON.parse(raw) : { teams: {} } }   // dune_long.js
function surSave(s, book) { longSave(s.persistentData, 'dune_surplus', JSON.stringify(book)) }
// The key of the player's team; what they earned alone follows them into it
function surTeam(s, p, book) {
  let own = String(p.uuid), id = planParty(own) || own   // dune_plans.js
  if (surMerge(book, own, id)) surSave(s, book)
  return id
}
function surAt(block) { return [String(block.level.dimension), block.x, block.y, block.z] }
function surNearDesk(p, r) {
  let dim = String(p.level.dimension)
  return r.sc.some(q => q[0] == dim && Math.hypot(q[1] - p.x, q[2] - p.y, q[3] - p.z) <= SUR.reach)
}
function surHere(p, r) { return surNearDesk(p, r) || smugNear(p, 'choam_factor') }   // dune_smugglers.js

// ---------- the card ----------
// line of the factor of CHOAM
function surCounter(s, p) { if (surOn(s)) dvTellraw(s, p, [dvButton('sur.button', 'aqua', '/dune_surplus')]) }
function surCard(s, p) {
  if (!surOn(s)) return p.tell(TR('sur.closed').color('gray'))
  let book = surLoad(s), r = book.teams[surTeam(s, p, book)] || surNew()
  p.tell(TR('sur.title', String(surPurse(r)), String(surPercent(r))).color('gold'))
  p.tell(TR('sur.how', String(SUR.lot)).color('gray'))
  SUR_SHOP.forEach((row, k) => dvTellraw(s, p, [dvButton('sur.buy', surPurse(r) >= row.cost ? 'green' : 'dark_gray', '/dune_surplus buy ' + k, String(row.n), TO('sur.shop.' + row.key), String(row.cost))]))
  let more = [dvButton('sur.goods', 'aqua', '/dune_surplus goods')]
  if (r.sc.length < SUR.scales) more.push(' ', r.given ? dvButton('sur.desk', 'yellow', '/dune_surplus desk', String(SUR.price)) : dvButton('sur.free', 'yellow', '/dune_surplus desk'))
  dvTellraw(s, p, more)
}
function surList(s, p) {
  if (!surOn(s)) return p.tell(TR('sur.closed').color('gray'))
  let book = surLoad(s), r = book.teams[surTeam(s, p, book)] || surNew()
  p.tell(TR('sur.list', String(SUR.lot)).color('gold'))
  Object.keys(SUR_GOODS).forEach(id => {
    let worth = surWorth(r, id)
    p.tell(TR('sur.good', Text.translate(ctItem(id).translate), String(SUR_GOODS[id]), String(worth)).color(worth > 80 ? 'green' : worth > 40 ? 'yellow' : 'red'))   // dune_contracts.js
  })
  p.tell(TR('sur.tired').color('gray'))
}
function surTake(s, p, k) {
  if (!surOn(s)) return p.tell(TR('sur.closed').color('gray'))
  let book = surLoad(s), r = book.teams[surTeam(s, p, book)]
  if (!r || !surHere(p, r)) return p.tell(TR('sur.far').color('red'))
  let row = surBuy(r, k)
  if (!row) return p.tell(TR('sur.poor').color('red'))
  surSave(s, book)
  p.give(Item.of(row.id, row.n))
  ledItem(p, row.id, row.n, 'surplus')
  p.tell(TR('sur.bought', String(row.n), TR('sur.shop.' + row.key), String(surPurse(r))).color('green'))
}
// The first desk is lent, the others are paid
function surDesk(s, p) {
  if (!surOn(s)) return p.tell(TR('sur.closed').color('gray'))
  if (!smugNear(p, 'choam_factor')) return p.tell(TR('choam.far').color('red'))
  let book = surLoad(s), id = surTeam(s, p, book), r = book.teams[id] = book.teams[id] || surNew()
  if (r.sc.length >= SUR.scales) return p.tell(TR('sur.many', String(SUR.scales)).color('red'))
  if (r.given) {
    if (dvCount(p, 'dune:solari') < SUR.price) return p.tell(TR('sur.no.solari', String(SUR.price)).color('red'))
    dvTake(p, 'dune:solari', SUR.price, 'surplus')
  } else {
    r.given = true
    surSave(s, book)
  }
  p.give(Item.of(SUR_BLOCK, 1))
  p.tell(TR('sur.lent').color('green'))
}

// ---------- the desk ----------
function surSet(s, p, at) {
  let book = surLoad(s), why = surPlace(book, surTeam(s, p, book), at)
  if (!why) surSave(s, book)
  return why
}
BlockEvents.rightClicked(SUR_BLOCK, e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || p.isCrouching()) return
  if (surOn(s)) {
    let why = surSet(s, p, surAt(e.block))
    if (why) p.tell(TR('sur.' + why, String(SUR.scales)).color('red'))
    else surCard(s, p)
  } else p.tell(TR('sur.closed').color('gray'))
  e.cancel()
})
BlockEvents.placed(SUR_BLOCK, e => {
  const p = e.player, s = e.server
  if (!p || !s || !surOn(s)) return
  const why = surSet(s, p, surAt(e.block))
  p.tell(TR(why ? 'sur.' + why : 'sur.placed', String(SUR.scales)).color(why ? 'red' : 'green'))
})
BlockEvents.broken(SUR_BLOCK, e => {
  const s = e.server || (e.player && e.player.server)
  if (!s) return
  const book = surLoad(s)
  if (surRemove(book, surAt(e.block))) surSave(s, book)
})

// ---------- the barrels ----------
function surEmpty(r, level, at) {
  let boxes = [], stock = {}
  SUR_SIDES.forEach(d => {
    let block = level.getBlock(at[1] + d[0], at[2] + d[1], at[3] + d[2])
    if (String(block.id) != 'minecraft:barrel' || !block.entity) return
    boxes.push(block.entity)
    for (let i = 0; i < block.entity.getContainerSize(); i++) {
      let item = block.entity.getItem(i)
      if (!item.isEmpty()) stock[String(item.id)] = (stock[String(item.id)] || 0) + item.getCount()
    }
  })
  let turn = surTurn(r, stock)
  boxes.forEach(box => {
    let touched = false
    for (let i = 0; i < box.getContainerSize(); i++) {
      let item = box.getItem(i), id = String(item.id), want = item.isEmpty() ? 0 : Math.min(turn.take[id] || 0, item.getCount())
      if (want < 1) continue
      box.removeItem(i, want)
      turn.take[id] -= want
      touched = true
    }
    if (touched) box.setChanged()
  })
  return turn
}
function surPoll(s) {
  let book = surLoad(s), people = joueurs(s), changed = false
  Object.keys(book.teams).forEach(id => {
    let r = book.teams[id], won = 0
    r.sc.slice().forEach(at => {
      if (!people.some(q => String(q.level.dimension) == at[0] && Math.hypot(q.x - at[1], q.z - at[3]) <= SUR.near)) return
      if (!opsLoaded(s, { dim: at[0], x: at[1], z: at[3] })) return   // dune_ops.js
      let level = s.getLevel(at[0])
      if (String(level.getBlock(at[1], at[2], at[3]).id) != SUR_BLOCK) { surRemove(book, at); changed = true; return }
      let lots = r.lots
      won += surEmpty(r, level, at).won
      if (r.lots == lots) return
      changed = true
      soundAt(level, at[1], at[2], at[3], 'minecraft:block.amethyst_block.chime', 'blocks', 0.6, 1.4)
    })
    if (won) people.forEach(q => { if ((planParty(String(q.uuid)) || String(q.uuid)) == id) q.tell(TR('sur.won', String(won), String(surPurse(r))).color('gold')) })
  })
  if (changed) surSave(s, book)
}
ServerEvents.tick(e => { if (e.server.tickCount % SUR.every == 57 && surOn(e.server)) surPoll(e.server) })

// ---------- commands (the buttons) ----------
ServerEvents.commandRegistry(e => {
  const C = e.commands
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  let root = C.literal('dune_surplus').executes(later(surCard)), buy = C.literal('buy')
  SUR_SHOP.forEach((row, k) => { buy = buy.then(C.literal(String(k)).executes(later((s, p) => surTake(s, p, k)))) })
  root = root.then(C.literal('goods').executes(later(surList))).then(C.literal('desk').executes(later(surDesk))).then(buy)
  Array.from(['on', 'off']).forEach(what => {
    root = root.then(C.literal(what).requires(x => x.hasPermission(2)).executes(c => {
      c.source.server.persistentData.putBoolean('dune_surplus_on', what == 'on')
      c.source.sendSystemMessage(TR('sur.' + what))
      return 1
    }))
  })
  e.register(root)
})
