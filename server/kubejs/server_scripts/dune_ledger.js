// The ledger of the solari in the game (dune_ledger_engine.js; docs/ECONOMY.md). Every script that gives or takes
// solari says so here, with its source; tools/test_ledger_wired.js fails on one that does not. Merchants, drops and what
// players hold are watched from here. It stays in the world, and only the administrator reads it.
// Source names: the script, then 'back.<script>' for a deposit or an order returned and 'xfer.<script>' for money
// that passes from a player to another, neither of which is new money.
const LED_COIN = 'dune:solari'
const LED_PERIOD = 200 // ticks between two looks at what each player holds
const LED_BIG = 20     // a purchase from this price on is remembered the first time, with the hours played
const ledMem = { st: null, marks: {}, seen: {}, deals: {} }

function ledGet(s) {
  if (!ledMem.st) {
    let raw = String(s.persistentData.getString('dune_ledger'))
    ledMem.st = raw ? JSON.parse(raw) : ledNew()
  }
  return ledMem.st
}
function ledPut(s) { s.persistentData.putString('dune_ledger', JSON.stringify(ledGet(s))) }

const ledDay = s => Math.floor(Number(s.overworld().dayTime()) / 24000)

function ledWho(p) {
  return { id: String(p.uuid), name: String(p.username), house: String(getFaction(p) || ''), dim: String(p.level.dimension), day: ledDay(p.server) }
}

function ledTellOps(s, a) {
  if (!a) return
  s.players.forEach(q => {
    if (!q.hasPermissions(2)) return
    const parts = ['', '  ', { translate: 'dune.led.alert.' + a.kind, with: [a.name, String(a.amount), ledSourceName(a.source)], color: 'red' }, ' ', dvButton('led.button', 'gold', '/dune_ledger alerts')]
    s.runCommandSilent(`tellraw ${q.username} ${JSON.stringify(parts)}`)
  })
  console.info(`[ledger] alert ${a.kind} ${a.name} ${a.source} ${a.amount}`)
}
const ledSourceName = k => k === '*' ? { translate: 'dune.led.all' } : String(k)

function ledBook(s, who, source, amount) {
  const st = ledGet(s), n = Math.round(Number(amount))
  if (!n) return
  ledTellOps(s, ledAdd(st, who, source, n))
  if (n <= -LED_BIG && ledKind(source, n) === 'spend') ledFirst(st, who.id, source, who.day)
  ledPut(s)
}

// A player is here: amount is signed
function ledNote(p, source, amount) { ledBook(p.server, ledWho(p), source || 'unknown', amount) }

// Owed to one who is away: booked when it is handed over (ledPaid)
function ledAway(s, id, source, amount) {
  ledOwe(ledGet(s), id, source || 'unknown', amount)
  ledPut(s)
}
function ledPaid(p, amount, fallback) {
  ledDue(ledGet(p.server), String(p.uuid), amount, fallback).forEach(x => ledNote(p, x[0], x[1]))
}

// dvGive, dvTake and the like: only the solari count. A source of null: the caller books it (ledPaid)
function ledItem(p, item, amount, source) { if (String(item) === LED_COIN && source !== null) ledNote(p, source, amount) }

// Coins left in the world with no hand to receive them
function ledCoins(s, source, n) {
  ledWorld(ledGet(s), source, n)
  ledPut(s)
}

// Before a price taken by the clear command: books what there is to take
function ledTakes(p, item, n, source) {
  if (String(item) === LED_COIN) ledNote(p, source, -Math.min(Number(n), dvCount(p, LED_COIN)))
}

// ---------- merchants: villagers and Easy NPC both trade in a MerchantMenu, so the deals are read there ----------
function ledStack(stack) {
  return stack.isEmpty() ? { id: '', n: 0 } : { id: String(stack.id), n: Number(stack.count) }
}

function ledDealsOpen(p, menu) {
  const deals = []
  menu.getOffers().forEach(o => deals.push({ o: o, uses: Number(o.getUses()), a: ledStack(o.getCostA()), b: ledStack(o.getCostB()), r: ledStack(o.getResult()) }))
  ledMem.deals[String(p.uuid)] = deals
}

function ledDealsClose(p) {
  const id = String(p.uuid), deals = ledMem.deals[id]
  if (!deals) return
  delete ledMem.deals[id]
  const s = p.server, st = ledGet(s), who = ledWho(p)
  deals.forEach(d => {
    const x = Number(d.o.getUses()) - d.uses
    if (x <= 0) return
    const paid = ((d.a.id === LED_COIN ? d.a.n : 0) + (d.b.id === LED_COIN ? d.b.n : 0)) * x
    const got = d.r.id === LED_COIN ? d.r.n * x : 0
    if (got && paid) { ledBook(s, who, got > paid ? 'trade.change' : 'trade.change.paid', got - paid); return }
    if (paid) {
      ledBook(s, who, 'trade.buy:' + d.r.id, -paid)
      ledFirst(st, id, 'trade.buy:' + d.r.id, who.day)
      ledTellOps(s, ledTrade(st, id, 'buy', d.r.id, d.r.n * x, paid))
    }
    if (got) {
      let item = d.a.id || d.b.id
      ledBook(s, who, 'trade.sell:' + item, got)
      ledTellOps(s, ledTrade(st, id, 'sell', item, (d.a.n || d.b.n) * x, got))
    }
  })
  ledPut(s)
}

NativeEvents.onEvent('net.neoforged.neoforge.event.entity.player.PlayerContainerEvent$Open', e => {
  const p = e.entity, menu = e.container
  if (!p.server) return
  ledMem.marks[String(p.uuid)] = 'box'
  if (typeof menu.getOffers != 'function') return
  offersToSolari(p.server, menu.getOffers())   // dune_factions.js
  ledDealsOpen(p, menu)
})
NativeEvents.onEvent('net.neoforged.neoforge.event.entity.player.PlayerContainerEvent$Close', e => {
  if (e.entity.server) ledDealsClose(e.entity)
})

// coins that a creature drops by its loot table
NativeEvents.onEvent('net.neoforged.neoforge.event.entity.living.LivingDropsEvent', e => {
  const mob = e.entity
  if (!mob.server || mob.isPlayer()) return
  let n = 0
  e.drops.forEach(d => { if (String(d.item.id) === LED_COIN) n += Number(d.item.count) })
  if (n) ledCoins(mob.server, 'drop.' + String(mob.type), n)
})

// Coins of a chest filled by a loot table: filled here as the game would on opening, counted once
function ledChest(s, be, p) {
  if (!be || typeof be.unpackLootTable != 'function' || !be.getLootTable()) return 0
  const table = String(be.getLootTable().location())
  be.unpackLootTable(p)
  let n = 0
  for (let i = 0; i < be.getContainerSize(); i++) {
    let it = be.getItem(i)
    if (String(it.id) === LED_COIN) n += Number(it.count)
  }
  if (n) ledCoins(s, 'chest.' + table, n)
  return n
}
const ledChestHit = e => { if (e.player && e.player.server && !e.player.isSpectator()) ledChest(e.player.server, e.block.entity, e.player) }
BlockEvents.rightClicked(ledChestHit)
BlockEvents.broken(ledChestHit)

// ---------- what each player holds ----------
const ledFloor = p => {
  const id = String(p.uuid)
  if (ledMem.marks[id] !== 'box') ledMem.marks[id] = 'floor'
}
ItemEvents.pickedUp('dune:solari', e => ledFloor(e.player))
ItemEvents.dropped('dune:solari', e => ledFloor(e.player))
PlayerEvents.respawned(e => ledFloor(e.player))

function ledHeld(p) {
  let n = 0
  const count = it => { if (!it.isEmpty() && String(it.id) === LED_COIN) n += Number(it.count) }
  // every slot of the player's own menu (pockets, armour, off hand, crafting grid) and the cursor
  p.inventoryMenu.slots.forEach(slot => count(slot.getItem()))
  count(p.containerMenu.getCarried())
  return n
}

function ledLook(p) {
  const s = p.server, st = ledGet(s), id = String(p.uuid)
  ledPlayer(st, id, String(p.username), String(getFaction(p) || ''))
  if (p.isCreative() || p.isSpectator()) { st.players[id].base = null; return }
  // in a chest or at a merchant the coins are between two places: look again once it is closed
  if (Number(p.containerMenu.containerId) !== 0) return   // 0: their own inventory
  const how = ledMem.marks[id] || 'loose'
  delete ledMem.marks[id]
  ledTellOps(s, ledSample(st, id, ledHeld(p), how))
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % LED_PERIOD !== 0) return
  let any = false
  s.players.forEach(p => {
    any = true
    const id = String(p.uuid), at = [p.x, p.y, p.z, yawOf(p)].map(v => Math.round(Number(v) * 10)).join()
    // played, not parked: they moved or looked around since the last look
    if (ledMem.seen[id] && ledMem.seen[id] !== at) ledActive(ledGet(s), id, LED_PERIOD / 20)
    ledMem.seen[id] = at
    ledLook(p)
  })
  if (any) ledPut(s)
})

PlayerEvents.loggedOut(e => {
  ledDealsClose(e.player)
  ledLook(e.player)
  delete ledMem.seen[String(e.player.uuid)]
  ledPut(e.player.server)
})
PlayerEvents.loggedIn(e => {
  const p = e.player
  delete ledMem.marks[String(p.uuid)]
  if (p.hasPermissions(2) && ledGet(p.server).alerts.length)
    p.server.runCommandSilent(`tellraw ${p.username} ${JSON.stringify(['', '  ', { translate: 'dune.led.login', color: 'gray' }, ' ', dvButton('led.button', 'gold', '/dune_ledger')])}`)
})
ServerEvents.loaded(e => { ledMem.st = null; ledMem.marks = {}; ledMem.seen = {}; ledMem.deals = {} })

// ---------- the administrator's view: buttons only, permission level 2 ----------
const LED_PAGES = ['sum', 'in', 'out', 'who', 'alerts', 'first']

function ledView(s, p, page) {
  const st = ledGet(s), say = (c, color) => p.tell(color ? c.color(color) : c)
  const row = (k, v) => p.tell(Text.of(String(k) + ': ').color('gray').append(Text.of(String(v)).color('white')))
  say(TR('led.page.' + page), 'gold')
  if (page === 'sum') {
    say(TR('led.sum', String(ledSum(st.gain)), String(ledSum(st.spend)), String(ledSum(st.back)), String(ledSum(st.xfer))))
    say(TR('led.world', String(st.world)), 'gray')
    Object.keys(st.days).sort((a, b) => b - a).slice(0, 7).forEach(d => say(TR('led.day', d, String(st.days[d].gain), String(st.days[d].spend)), 'gray'))
  } else if (page === 'in' || page === 'out') {
    ledTop(page === 'in' ? st.gain : st.spend, 12).forEach(x => row(x[0], x[1]))
  } else if (page === 'who') {
    Object.keys(st.players).sort((a, b) => ledSum(st.players[b].gain) - ledSum(st.players[a].gain)).slice(0, 10).forEach(id => {
      const q = st.players[id], best = ledTop(q.gain, 1)[0]
      say(TR('led.who', q.name, String(ledPerHour(q)), String(ledSum(q.gain)), String(ledSum(q.spend)), String(Math.round(ledHours(q) * 10) / 10), best ? best[0] : '-'))
    })
  } else if (page === 'alerts') {
    st.alerts.slice(-10).forEach(a => say(Text.translate('dune.led.alert.' + a.kind, [a.name, String(a.amount), a.source === '*' ? TR('led.all') : String(a.source)]), 'red'))
    if (!st.alerts.length) say(TR('led.none'), 'gray')
  } else if (page === 'first') {
    let rows = []
    Object.keys(st.players).forEach(id => {
      const q = st.players[id]
      Object.keys(q.first).forEach(k => rows.push([k, q.name, q.first[k].hours]))
    })
    rows.sort((a, b) => a[2] - b[2]).slice(0, 20).forEach(x => say(TR('led.bought', x[1], x[0], String(x[2]))))
    if (!rows.length) say(TR('led.none'), 'gray')
  }
  const parts = ['', '  ']
  LED_PAGES.filter(k => k !== page).forEach(k => parts.push(dvButton('led.page.' + k, 'aqua', '/dune_ledger ' + k), ' '))
  s.runCommandSilent(`tellraw ${p.username} ${JSON.stringify(parts)}`)
}

ServerEvents.commandRegistry(e => {
  const C = e.commands
  const run = page => c => { const p = c.source.player; if (p) ledView(p.server, p, page); return 1 }
  const root = C.literal('dune_ledger').requires(src => src.hasPermission(2)).executes(run('sum'))
  LED_PAGES.forEach(page => root.then(C.literal(page).executes(run(page))))
  e.register(root)
})
