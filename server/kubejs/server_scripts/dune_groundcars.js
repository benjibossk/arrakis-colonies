// The suspensor van. Its ids, commands and switches keep the name of the groundcar it replaced. Its plan is sold by the smugglers once its lot is open (dune_lots_engine.js, or an operator
// with /dune_groundcars on). The van itself and its recipe live in the vehicle mod and in dune_recipes.js.

const gcrOpen = s => s.persistentData.getBoolean('dune_groundcars')

// Called by the caravan offers of dune_factions.js.
function gcrOffers(f, r, s, deal, list) {
  if (f == 'smugglers' && r >= 25 && gcrOpen(s)) list.push(deal(['dune:solari', 64], null, 'dune:schematic_groundcar', 1))
}

ServerEvents.commandRegistry(e => {
  const { commands: Commands } = e
  const turn = on => c => {
    c.source.server.persistentData.putBoolean('dune_groundcars', on)
    // the console and RCON cannot read a language key
    c.source.sendSystemMessage(c.source.player ? TR(on ? 'groundcar.on' : 'groundcar.off').color('gold') : Text.of('Suspensor van plan on sale: ' + (on ? 'yes.' : 'no.')))
    return 1
  }
  e.register(Commands.literal('dune_groundcars').requires(src => src.hasPermission(2))
    .then(Commands.literal('on').executes(turn(true)))
    .then(Commands.literal('off').executes(turn(false))))
})
