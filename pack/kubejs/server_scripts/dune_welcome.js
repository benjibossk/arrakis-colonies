// Arrival on Arrakis: explanatory text + starter kit (once per player)
const GUIDE_BOOK = () => Item.of('patchouli:guide_book', '[patchouli:book="dune:guide"]')
function showGuide(p) {
  p.tell(TR('welcome.header').color('gold'))
  p.tell(TR('welcome.guide').color('yellow'))
  p.tell(TR('welcome.oath').color('gold'))
}

PlayerEvents.loggedIn(e => {
  const p = e.player
  if (!p.persistentData.getBoolean('dune_arrived')) {
    p.persistentData.putBoolean('dune_arrived', true)
    showGuide(p)
    ;[GUIDE_BOOK(), 'ftbquests:book', 'legendarysurvivaloverhaul:canteen', '4x legendarysurvivaloverhaul:purified_water_bottle', '8x minecraft:bread', 'minecraft:torch']
      .forEach(i => p.give(i))
    e.server.runCommandSilent(`title ${p.username} title {"text":"Arrakis","color":"gold"}`)
    e.server.runCommandSilent(`title ${p.username} subtitle ${TJ('welcome.subtitle', 'yellow')}`)
    e.server.tell(TR('welcome.arrived', p.username).color('gold'))
  } else {
    p.tell(TR('welcome.back').color('yellow'))
  }
})

