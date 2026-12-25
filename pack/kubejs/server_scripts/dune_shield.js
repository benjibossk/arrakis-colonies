// Holtzman shield rules, for players and for mobs that carry one (entity tag dune_shield). The Warden has his own
// rules in dune_boss.js. Slot, sync, drawing and sounds: the dune_pillards mod (class Bouclier).
// The shield stops shots and fast blows; the slow blade (struck while sneaking, or a hunter-seeker needle) goes through.
// A player's shield can be switched off by key, wears with what it stops and falls at the end (repair: plasteel, anvil).
const BOUCLIER = Java.loadClass('fr.dune.pillards.Bouclier')
const SHIELD_FAST_BLOW = 0.6   // share of a fast blow a player still takes; a shielded mob takes none

const SHIELD_NOT_A_BLADE = /explosion|thorns|sonic|magic/

function shieldIsShot(source) {   // dart, lasgun beam, arrow, trident...
  let direct = source.immediate, shooter = source.actual
  return !!direct && !!shooter && direct.id != shooter.id
}

// What the shield stops completely. The mod asks before the hit counts, so there is no red flash and no knockback.
BOUCLIER.rule((v, source) => {
  if (v.tags.contains('dune_boss')) return wardenStops(v, source)
  let direct = source.immediate, shooter = source.actual, type = String(source.getType())
  if (!direct || !shooter || type == 'sting') return false
  if (shieldIsShot(source)) {
    BOUCLIER.stop(v, direct)
    if (direct.getTags().contains('dune_lasgun')) {
      direct.removeTag('dune_lasgun') // one blast per beam
      v.server.scheduleInTicks(1, () => lasgunBlast(v.level, v, shooter))
    }
    return true
  }
  if (v.isPlayer() || SHIELD_NOT_A_BLADE.test(type) || shooter.isCrouching() || schoolBlade(shooter)) return false
  BOUCLIER.stop(v, shooter)
  return true
})

// What gets through, wholly or in part
EntityEvents.beforeHurt(e => {
  let v = e.entity
  if (v.tags.contains('dune_boss')) return
  let direct = e.source.immediate, shooter = e.source.actual, type = String(e.source.getType())
  if (!BOUCLIER.isOn(v)) {
    if (shieldIsShot(e.source) && v.isPlayer() && !BOUCLIER.warnDown(v) && hasItem(v, 'dune:holtzman_shield')) v.setStatusMessage(TR('shield.not_worn').color('red'))
    return
  }
  if (type == 'sting') { BOUCLIER.pierce(v, direct); return }
  // blows only from here: an explosion or a spell is not a blade
  if (!direct || !shooter || shieldIsShot(e.source) || SHIELD_NOT_A_BLADE.test(type)) return
  if (shooter.isCrouching() || schoolBlade(shooter)) { BOUCLIER.pierce(v, shooter); return }
  BOUCLIER.stop(v, shooter)
  if (v.isPlayer()) {
    BOUCLIER.wear(v, e.damage * (1 - SHIELD_FAST_BLOW))
    e.damage = e.damage * SHIELD_FAST_BLOW
  }
})
