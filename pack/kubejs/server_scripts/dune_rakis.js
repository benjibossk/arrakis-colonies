// The last fight for Rakis: the game side of chapter r (dune_fall.js runs it, dune_rakis_engine.js rules it).
// Offered only in a world where Rakis was lost. No scenery of its own yet: posts and depot are those of the battles.
// It sets no flag of the missions e5_last and e5_saved, and neither of them waits for it.

const RK_CRADLE = { x: 14, z: -48 }      // where a player lends a hand to haul the worm's cradle

const rakisMay = s => eraChoice(eraLoad(s), 'rakis') == 'lost'

// each second: a player by the cradle counts, and sees where it stands
function rakisWorks(s, x, here) {
  const b = x.run.b
  if (b.t < RK_HAUL[0] || b.t >= RK_HAUL[1] || b.rk.aboard) return
  fallDo(s, `particle minecraft:happy_villager ${RK_CRADLE.x} ${FALL_Y + 1} ${RK_CRADLE.z} 1.5 0.5 1.5 0 20 force`)
  const by = here.filter(p => fallFar(p, RK_CRADLE) <= 5)
  if (!by.length) return
  b.rk.hand = true
  by.forEach(p => p.setStatusMessage(TR('rks.cradle', String(Math.floor(b.rk.haul))).color('yellow')))
}

function rakisEvent(s, x, e) {
  if (e.k == 'rk_family') fallSay(s, TR('rks.family', fallSide(e.sector), String(e.n)).color('aqua'))
  else if (e.k == 'rk_worm') fallSay(s, TR('rks.worm', String(RK_CRADLE.x), String(RK_CRADLE.z)).color('gold'))
  else if (e.k == 'rk_aboard') fallSay(s, TR('rks.aboard').color('green'))
  else if (e.k == 'rk_other') fallSay(s, TR('rks.other').color('gray'))
  else if (e.k == 'rk_ship') fallSay(s, TR('rks.ship', fallSide(e.sector), String(e.n)).color('aqua'))
  else if (e.k == 'rk_noship') fallSay(s, TR('rks.noship', fallSide(e.sector)).color('dark_red'))
  else if (e.k == 'rk_wormship') fallSay(s, TR('rks.wormship').color('green'))
}

function rakisEnd(s, b, tier) {
  s.tell(TR('rks.end.' + tier, String(b.civ.safe), String(b.rk.ships)).color('gold'))
  // that the great worm stayed behind was said when the cradle closed
  if (b.rk.aboard) s.tell(TR('rks.end.worm').color('green'))
}

function rakisCard(s, p) {
  const x = fallLoad(s)
  if (x.run && x.run.ch == 'r') { fallCard(s, p); return }
  if (!x.ron) { p.tell(TR('rks.closed').color('gray')); return }
  p.tell(TR('rks.title').color('gold'))
  p.tell(TR('rks.rules').color('gray'))
  if (!fallMay(s, x, 'r')) { p.tell(TR('rks.locked').color('gray')); return }
  dvTellraw(s, p, [dvButton('rks.start', 'green', '/dune_rakis start'), ' ', dvButton('fall.supply.button', 'yellow', '/dune_fall supply')])
}

function rakisSwitch(s, p, on) {
  const x = fallLoad(s)
  x.ron = on
  fallSave(s, x)
  fallMem.live = true
  p.tell(TR(on ? 'rks.on' : 'rks.off').color('gold'))
}
// skip and clean touch this battle only, never one of Arrakeen
function rakisOnly(s, p, act) {
  const x = fallLoad(s)
  if (x.run && x.run.ch != 'r') { p.tell(TR('battle.busy').color('red')); return }
  act(s, p)
}

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = act => ctx => {
    const p = ctx.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => act(p.server, p))
    return 1
  }
  const op = src => src.hasPermission(2)
  const root = C.literal('dune_rakis').executes(later(rakisCard))
  root.then(C.literal('start').executes(later((s, p) => fallStart(s, p, 'r'))))
  root.then(C.literal('join').executes(later(fallJoin))).then(C.literal('leave').executes(later(fallLeave)))
  Array.from(['on', 'off']).forEach(k => root.then(C.literal(k).requires(op).executes(later((s, p) => rakisSwitch(s, p, k == 'on')))))
  root.then(C.literal('test').requires(op).executes(later((s, p) => fallTest(s, p, 'r'))))
  root.then(C.literal('skip').requires(op).executes(later((s, p) => rakisOnly(s, p, fallSkip))))
  root.then(C.literal('clean').requires(op).executes(later((s, p) => rakisOnly(s, p, fallStop))))
  e.register(root)
})
