// The suspensor sled: its plan is sold by the smugglers once its lot is open (dune_lots_engine.js, or an operator
// with /dune_sled on). The sled itself lives in the vehicle mod (which also takes the followers aboard) and its
// recipe in dune_recipes.js.

const sledOpen = s => s.persistentData.getBoolean('dune_sled')

// Called by the caravan offers of dune_factions.js.
function sledOffers(f, r, s, deal, list) {
  if (f == 'smugglers' && r >= 30 && sledOpen(s)) list.push(deal(['dune:solari', 64], ['dune:solari', 32], 'dune:schematic_suspsled', 1))
}

ServerEvents.commandRegistry(e => {
  const { commands: Commands } = e
  const turn = on => c => {
    c.source.server.persistentData.putBoolean('dune_sled', on)
    // the console and RCON cannot read a language key
    c.source.sendSystemMessage(c.source.player ? TR(on ? 'sled.on' : 'sled.off').color('gold') : Text.of('Suspensor sled plan on sale: ' + (on ? 'yes.' : 'no.')))
    return 1
  }
  e.register(Commands.literal('dune_sled').requires(src => src.hasPermission(2))
    .then(Commands.literal('on').executes(turn(true)))
    .then(Commands.literal('off').executes(turn(false))))
})
