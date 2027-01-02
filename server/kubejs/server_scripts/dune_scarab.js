// The suspensor scarab, the closed car of the noble Houses, has its plan sold by the smugglers
// once its lot is open (dune_lots_engine.js, or an operator with /dune_scarab on). The car lives in the vehicle mod and its recipe in
// dune_recipes.js.

const scarabOpen = s => s.persistentData.getBoolean('dune_scarab')

// Called by the caravan offers of dune_factions.js.
function scarabOffers(f, r, s, deal, list) {
  if (f == 'smugglers' && r >= 35 && scarabOpen(s)) list.push(deal(['dune:solari', 64], ['dune:solari', 64], 'dune:schematic_suspscarab', 1))
}

ServerEvents.commandRegistry(e => {
  const { commands: Commands } = e
  const turn = on => c => {
    c.source.server.persistentData.putBoolean('dune_scarab', on)
    // the console and RCON cannot read a language key
    c.source.sendSystemMessage(c.source.player ? TR(on ? 'scarab.on' : 'scarab.off').color('gold') : Text.of('Suspensor scarab plan on sale: ' + (on ? 'yes.' : 'no.')))
    return 1
  }
  e.register(Commands.literal('dune_scarab').requires(src => src.hasPermission(2))
    .then(Commands.literal('on').executes(turn(true)))
    .then(Commands.literal('off').executes(turn(false))))
})
