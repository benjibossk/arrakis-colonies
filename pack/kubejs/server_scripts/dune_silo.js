// The spice silo of a colony: the building, its screen and its stock are in the mod dune_pillards (package silo).
// This script only says whether the lot is open, and gives the next lots one way to read and move the spice.
// The lots open it with the first colony (dune_lots_engine.js); /dune_silo off closes it: nobody can place, raise or fill a silo then, taking spice out always works.
const SILO_KEY = 'dune_silo'
const SILO_BOOK = Java.tryLoadClass('fr.dune.pillards.silo.SiloBook')   // null with an older dune_pillards
function siloOn(s) { return s.persistentData.getBoolean(SILO_KEY) }
function siloSwitch(s, q, on) {
  s.persistentData.putBoolean('dune_silo', on)
  if (SILO_BOOK) SILO_BOOK.setOpen(on)
  q.tell(TR(on ? 'silo.on' : 'silo.off').color('yellow'))
}

// ---------- for the lots to come (price of the day, imperial inspection, raids) ----------
// every silo of a colony: [{ pos, stock, room }]; an empty list when the colony has none
function siloList(level, colonyId) {
  let out = []
  if (SILO_BOOK) SILO_BOOK.silos(level, colonyId).forEach(pos => {
    let stock = SILO_BOOK.stock(level, pos)
    if (stock >= 0) out.push({ pos: pos, stock: stock, room: Math.max(0, SILO_BOOK.capacity(level, pos) - stock) })
  })
  return out
}
// adds spice to one silo, or takes some when n is below zero. Gives back what really moved, with its sign: the caller
// gives or takes exactly that much on its side
function siloMove(level, pos, n) { return SILO_BOOK ? SILO_BOOK.change(level, pos, Math.trunc(n)) : 0 }

ServerEvents.loaded(e => { if (SILO_BOOK) SILO_BOOK.setOpen(siloOn(e.server)) })

ServerEvents.commandRegistry(e => {
  const C = e.commands
  let root = C.literal('dune_silo').requires(x => x.hasPermission(2))
  Array.from(['on', 'off']).forEach(what => {
    root = root.then(C.literal(what).executes(c => {
      siloSwitch(c.source.server, { tell: t => c.source.sendSystemMessage(t) }, what == 'on')
      return 1
    }))
  })
  e.register(root)
})
