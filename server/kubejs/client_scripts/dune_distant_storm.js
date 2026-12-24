// Distant Horizons is optional. A Coriolis storm must not be seen through: while it thunders on
// Arrakis, the far terrain is switched off, then the player's own setting comes back.
// Vanilla chunks are not touched. Does nothing without the mod.
const DuneDhApi = Java.tryLoadClass('com.seibel.distanthorizons.api.DhApi$Delayed')
let dhHidden = false
let dhBroken = false
let dhTick = 0

function dhFollowStorm() {
  let level = Client.level
  let storm = level != null && String(level.dimension) == 'dune:arrakis' && level.getThunderLevel(1) > 0.5
  if (storm == dhHidden || DuneDhApi.configs == null) return
  let rendering = DuneDhApi.configs.graphics().renderingEnabled()
  if (storm) rendering.setValue(false)
  else rendering.clearValue()
  dhHidden = storm
}

ClientEvents.tick(event => {
  if (DuneDhApi == null || dhBroken || ++dhTick % 10 != 0) return
  try {
    dhFollowStorm()
  } catch (err) {
    dhBroken = true
    console.error('Distant Horizons storm switch disabled: ' + err)
  }
})
