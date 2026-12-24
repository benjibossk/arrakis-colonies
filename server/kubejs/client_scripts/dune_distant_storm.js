// Distant Horizons is optional. A Coriolis storm must not be seen through: while it thunders on
// Arrakis, the far terrain is switched off, then the player's own setting comes back.
// Vanilla chunks are not touched. Does nothing without the mod.
if (Platform.isLoaded('distanthorizons')) {
  const DhApiDelayed = Java.loadClass('com.seibel.distanthorizons.api.DhApi$Delayed')
  let dhHidden = false
  let dhBroken = false
  let dhTick = 0

  ClientEvents.tick(event => {
    if (dhBroken || ++dhTick % 10 != 0) return
    try {
      const level = Client.level
      const storm = level != null && String(level.dimension) == 'dune:arrakis' && level.getThunderLevel(1) > 0.5
      if (storm == dhHidden || DhApiDelayed.configs == null) return
      const rendering = DhApiDelayed.configs.graphics().renderingEnabled()
      if (storm) rendering.setValue(false)
      else rendering.clearValue()
      dhHidden = storm
    } catch (err) {
      dhBroken = true
      console.error('Distant Horizons storm switch disabled: ' + err)
    }
  })
}
