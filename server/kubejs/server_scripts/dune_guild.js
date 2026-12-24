// The house of the Guild on Arrakis (structure dune:guild_house). In the upper hall a Navigator hangs in its hull of spice gas.
// Spice laid on the copper plate buys one look ahead a game day: the way to a place that nobody of this world was told yet.
// The marker `navigator` stays in the world (dune_camps.js only takes its dune_spawn tag away).
// It never tells the Keep of Muad'Dib, nor the temple: those belong to the Fremen (dune_temple.js).
const NAVIGATOR = { spice: 8, reach: 6, radius: 6 }
// tags of data/dune/tags/worldgen/structure; the first one looked for changes with every offering
const NAVIGATOR_SEES = ['terraformer', 'fremen_ruins', 'sietch', 'ecological_station', 'harkonnen_fort', 'harvester_wreck']

// last argument true: only structures that no earlier search has shown, like the maps of the cartographers
function navigatorLook(p, kind) {
  try {
    return p.level.findNearestMapStructure(ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse('dune:' + kind)), p.blockPosition(), NAVIGATOR.radius, true)
  } catch (err) { console.error(`[dune] the Navigator could not look for ${kind}: ${err}`) }
  return null
}
function navigatorOffer(p) {
  const d = p.persistentData, day = Math.floor(Number(p.server.overworld().time) / 24000) + 1
  if (d.getInt('navigator_day') == day) { p.tell(TR('guild.done').color('gray')); return }
  if (dvCount(p, 'dunemm:spice') < NAVIGATOR.spice) { p.tell(TR('guild.ask', String(NAVIGATOR.spice)).color('gold')); return }
  d.putInt('navigator_day', day)   // first, so that two quick clicks take one offering
  const n = d.getInt('navigator_count')
  let at = null, kind = ''
  for (let i = 0; i < NAVIGATOR_SEES.length && !at; i++) {
    kind = NAVIGATOR_SEES[(n + i) % NAVIGATOR_SEES.length]
    at = navigatorLook(p, kind)
  }
  if (!at) { d.putInt('navigator_day', 0); p.tell(TR('guild.blind').color('gray')); return }   // nothing seen, nothing paid
  dvTake(p, 'dunemm:spice', NAVIGATOR.spice)
  d.putInt('navigator_count', n + 1)
  p.potionEffects.add('minecraft:nausea', 160, 0)
  p.potionEffects.add('minecraft:night_vision', 2400, 0)
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.conduit.ambient', 'player', 1, 0.5)
  p.tell(TR('guild.vision').color('light_purple'))
  p.tell(TR('guild.seen.' + kind, String(at.x), String(at.z)).color('aqua'))
}
BlockEvents.rightClicked('minecraft:waxed_chiseled_copper', e => {
  const p = e.player, b = e.block
  if (!p || String(e.hand) != 'MAIN_HAND' || String(p.level.dimension) != 'dune:arrakis') return
  if (!resultat(e.server, `execute in dune:arrakis positioned ${b.x} ${b.y} ${b.z} if entity @e[type=marker,tag=navigator,distance=..${NAVIGATOR.reach}]`)) return
  navigatorOffer(p)
  e.cancel()
})
// told by the agents of the Guild on Arrakis (dvMenu)
function guildWhere(server, p) {
  const at = placePos(server, 'guild', 'dune:guild_house')
  if (at) p.tell(TR('guild.where', String(at.x), String(at.z)).color('aqua'))
}
