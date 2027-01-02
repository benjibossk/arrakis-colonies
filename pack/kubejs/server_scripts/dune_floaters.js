// The suspensor shuttle (eight seats) and the suspensor spotter (one seat): their plans are sold by the smugglers once
// their lot is open (dune_lots_engine.js, or an operator with /dune_floaters on). The craft live in the vehicle mod and their
// recipes in dune_recipes.js. A pile of solari is 64: neither price goes over two piles, a trade has two slots.

const floatersOpen = s => s.persistentData.getBoolean('dune_floaters')

// Called by the caravan offers of dune_factions.js.
function floaterOffers(f, r, s, deal, list) {
  if (f != 'smugglers' || !floatersOpen(s)) return
  if (r >= 28) list.push(deal(['dune:solari', 64], ['dune:solari', 16], 'dune:schematic_suspspotter', 1))
  if (r >= 40) list.push(deal(['dune:solari', 64], ['dune:solari', 64], 'dune:schematic_suspshuttle', 1))
}

ServerEvents.commandRegistry(e => {
  const { commands: Commands } = e
  const turn = on => c => {
    c.source.server.persistentData.putBoolean('dune_floaters', on)
    // the console and RCON cannot read a language key
    c.source.sendSystemMessage(c.source.player ? TR(on ? 'floaters.on' : 'floaters.off').color('gold') : Text.of('Suspensor shuttle and spotter plans on sale: ' + (on ? 'yes.' : 'no.')))
    return 1
  }
  e.register(Commands.literal('dune_floaters').requires(src => src.hasPermission(2))
    .then(Commands.literal('on').executes(turn(true)))
    .then(Commands.literal('off').executes(turn(false))))
})
