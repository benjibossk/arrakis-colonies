// Holtzman shield rules, for players and for mobs that carry one (entity tag dune_shield). The Warden has his own
// rules in dune_boss.js. Slot, sync, drawing and sounds: the dune_pillards mod (class Bouclier).
// The shield stops shots and fast blows; the slow blade (struck while sneaking, or a hunter-seeker needle) goes through.
const BOUCLIER = Java.loadClass('fr.dune.pillards.Bouclier')
const SHIELD_FAST_BLOW = 0.6   // share of a fast blow a player still takes; a shielded mob takes none

EntityEvents.beforeHurt(e => {
  let v = e.entity
  if (v.tags.contains('dune_boss')) return
  let direct = e.source.immediate, shooter = e.source.actual
  let shot = direct && shooter && direct.id != shooter.id   // dart, lasgun beam, arrow, trident...
  if (!BOUCLIER.isOn(v)) {
    if (shot && v.isPlayer() && hasItem(v, 'dune:holtzman_shield')) v.setStatusMessage(TR('shield.not_worn').color('red'))
    return
  }
  let type = String(e.source.getType())
  if (type == 'sting') { BOUCLIER.pierce(v, direct); return }
  if (!direct || !shooter) return
  if (shot) {
    BOUCLIER.stop(v, direct)
    if (direct.getTags().contains('dune_lasgun')) {
      direct.removeTag('dune_lasgun') // one blast per beam
      v.server.scheduleInTicks(1, () => lasgunBlast(v.level, v, shooter))
    }
    e.cancel()
    return
  }
  // blows only from here: an explosion or a spell is not a blade
  if (/explosion|thorns|sonic|magic/.test(type)) return
  if (shooter.isCrouching()) { BOUCLIER.pierce(v, shooter); return }
  BOUCLIER.stop(v, shooter)
  if (v.isPlayer()) e.damage = e.damage * SHIELD_FAST_BLOW
  else e.cancel()
})
