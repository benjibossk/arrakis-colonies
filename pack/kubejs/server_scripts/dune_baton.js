// The command baton (dune_front.js, dune_battle.js): one click marks the place looked at and opens one short window,
// a button for each group; a group then has its own window of orders. Never a line for each group.

const BATON_WAIT = 15                       // ticks: a held button repeats its click
const BATON_LIST = 8
const batonMem = { last: {} }

const batonOpen = (s, p, title, buttons) => dvTellraw(s, p, [title].concat(buttons.reduce((out, b) => out.concat([' ', b]), []), typeof pordBaton == 'function' ? pordBaton(p) : [], typeof apuBaton == 'function' ? apuBaton(s) : [], typeof itgBaton == 'function' ? itgBaton(s, p) : [])) // dune_plan_orders.js, dune_appuis.js, dune_intrigue.js
// who listens to p: his own groups first, then those without a leader online
const batonHeard = (s, p, list) => {
  const me = frontId(p), heard = list.filter(q => q.owner == me || !q.owner || !frontOnline(s, q.owner))
  return heard.filter(q => q.owner == me).concat(heard.filter(q => q.owner != me)).slice(0, BATON_LIST)
}
const batonOrders = (root, id) => Array.from(['follow', 'hold', 'attack']).map(o => dvButton('front.order.' + o, 'aqua', `/${root} order ${id} ${o}`))

// ---------- the front ----------
const batonSquads = (s, p) => batonHeard(s, p, warGet(s).front.squads.filter(q => q.men.length))
const batonFrontPicks = (s, p) => batonSquads(s, p).map(q => dvButton('front.pick', 'aqua', '/dune_front group ' + q.id, String(q.id), String(q.men.length)))
function batonSquad(s, p, id) {
  if (!frontLive(warGet(s))) { p.tell(TR('front.none').color('gray')); return }
  const q = batonSquads(s, p).filter(x => x.id == id)[0]
  if (!q) { p.tell(TR('front.order.not_yours').color('red')); return }
  // a cart on the road may be escorted (dune_convoy.js)
  const cart = (typeof convoyCarts == 'function' && convoyCarts().length) || (typeof sixWalks == 'function' && sixWalks()) ? [dvButton('front.order.escort', 'aqua', `/dune_front order ${q.id} escort`)] : []
  batonOpen(s, p, TO('front.group', String(q.id), String(q.men.length)), batonOrders('dune_front', q.id).concat(cart))
}

// ---------- the great battle ----------
const batonCompanies = (s, p, b) => batonHeard(s, p, b.companies.filter(c => c.n > 0))
const batonBattlePicks = (s, p, b) => batonCompanies(s, p, b).map(c => dvButton('battle.pick', 'aqua', '/dune_battle group ' + c.id, String(c.id),
  c.order == 'follow' ? TO('front.state.follow') : TO('battle.sector.' + BATTLE_SECTORS[c.sector]), String(c.n)))
function batonCompany(s, p, id) {
  if (!battleMem.run) { p.tell(TR('battle.none').color('gray')); return }
  const c = batonCompanies(s, p, battleMem.run.b).filter(x => x.id == id)[0]
  if (!c) { p.tell(TR('front.order.not_yours').color('red')); return }
  const send = [0, 1, 2, 3].filter(i => i != c.sector || c.order == 'follow')
    .map(i => dvButton('battle.to', 'gray', `/dune_battle send ${c.id} ${BATTLE_SECTORS[i]}`, TO('battle.sector.' + BATTLE_SECTORS[i])))
  batonOpen(s, p, TO('battle.company', String(c.id), String(c.n), TO('battle.sector.' + BATTLE_SECTORS[c.sector]), TO('front.state.' + c.order)),
    batonOrders('dune_battle', c.id).concat(send))
}

ItemEvents.rightClicked('dune:command_baton', e => {
  const p = e.player, s = e.server
  if (!s) return
  const id = frontId(p), fight = !!battleMem.run
  if (!fight && !frontLive(warGet(s))) return
  if (s.tickCount - (batonMem.last[id] || -BATON_WAIT) < BATON_WAIT) return
  batonMem.last[id] = s.tickCount
  const hit = p.rayTrace(48)
  if (hit && hit.block) {
    if (fight) battleMem.marks[id] = { x: hit.block.x, z: hit.block.z, at: battleMem.clock }
    else frontMem.marks[id] = { x: hit.block.x, z: hit.block.z, at: frontNow(s) }
    s.runCommandSilent(`title ${p.username} actionbar ${TJ('front.marked', 'aqua')}`)
  }
  const mine = fight ? batonCompanies(s, p, battleMem.run.b) : batonSquads(s, p)
  if (mine.length == 1) { if (fight) batonCompany(s, p, mine[0].id); else batonSquad(s, p, mine[0].id); return }
  if (mine.length) batonOpen(s, p, TO(fight ? 'battle.picks' : 'front.picks'), fight ? batonBattlePicks(s, p, battleMem.run.b) : batonFrontPicks(s, p))
  else if (typeof itgBaton == 'function' && itgBaton(s, p).length) batonOpen(s, p, TO('itg.title'), [])   // nobody to lead: the intrigue cards, and the supports with them
  else if (typeof apuBaton == 'function' && apuBaton(s).length) batonOpen(s, p, TO('apu.title'), [])   // nobody to lead: the supports alone
})
