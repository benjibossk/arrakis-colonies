// Ranged weapons of Dune. Every shot is a vanilla or MineColonies arrow for the server
// (damage, shields and kill credit keep working); the client mod draws a dart or a lasgun beam instead.
// Maula darts are poisoned: the arrow carries the effect, so a shield that stops it stops the poison.
const POISON_FLECHETTE = 'item:{id:"minecraft:tipped_arrow",count:1,components:{"minecraft:potion_contents":{custom_effects:[{id:"minecraft:poison",duration:100}]}}}'
const VITESSE_TIR = 3.9         // blocks per tick; above that the game splits the movement packets
const DUREE_TIR = 40            // ticks before a missed shot disappears (no gravity, it would fly forever)
// weapon: damage per unit of speed, cooldown in ticks, ammunition
const FUSILS = {
  'dune:fusil_harkonnen': { degats: 1.8, recharge: 12, munition: 'dunemm:dart' },
  'dune:fusil_pistolet_harkonnen': { degats: 1.4, recharge: 8, munition: 'dunemm:dart' },
  'dune:fusil_maula': { degats: 1.3, recharge: 8, munition: 'dunemm:dart' },
  'dune:fusil_synoche': { degats: 1.8, recharge: 12, munition: 'dunemm:dart' },
  // the Sardaukar gun: same damage a second as the Harkonnen rifle, in quicker and lighter darts
  'dune:fusil_sardaukar': { degats: 1.2, recharge: 8, munition: 'dunemm:dart' },
  'dune:fusil_lasgun': { degats: 3, recharge: 40, munition: 'minecraft:redstone' }
}

const effacerPlusTard = (serveur, tir) => serveur.scheduleInTicks(DUREE_TIR, () => { if (tir.isAlive()) tir.discard() })

Object.keys(FUSILS).forEach(id => ItemEvents.rightClicked(id, e => {
  const p = e.player
  const arme = FUSILS[id]
  if (p.isSpectator() || p.getCooldowns().isOnCooldown(e.item.item)) return
  if (!p.isCreative()) {
    let munition = Item.of(arme.munition)
    if (p.inventory.countItem(munition.item) < 1) {
      p.setStatusMessage(TR('tir.sans_munition', Text.translate(munition.descriptionId)).color('red'))
      return
    }
    p.server.runCommandSilent(`clear ${p.username} ${arme.munition} 1`)
  }
  const vue = p.getLookAngle()
  const tir = e.level.createEntity('minecraft:arrow')
  const poison = arme.munition == 'dunemm:dart' ? ',' + POISON_FLECHETTE : ''
  tir.mergeNbt(`{NoGravity:1b,pickup:0b,damage:${arme.degats}d${poison}}`)
  tir.setPosition(p.x + vue.x() * 0.6, p.eyeY - 0.1 + vue.y() * 0.6, p.z + vue.z() * 0.6)
  tir.setOwner(p)
  tir.addTag('dune_tir') // no arrow left in the body (dune_pillards mod)
  if (id == 'dune:fusil_lasgun') tir.addTag('dune_lasgun') // see the Holtzman shield in dune_survival.js
  tir.shoot(vue.x(), vue.y(), vue.z(), VITESSE_TIR, 0.3)
  tir.spawn()
  p.getCooldowns().addCooldown(e.item.item, arme.recharge)
  p.swing(e.hand, true)
  effacerPlusTard(p.server, tir)
}))

// Raiders and camp soldiers: the MineColonies arrow leaves in an arc, we send it straight at the target.
EntityEvents.spawned('minecolonies:mcnormalarrow', e => {
  const tir = e.entity
  const tireur = tir.getOwner()
  if (!tireur || String(tireur.type).indexOf('minecolonies:') != 0 || !tireur.getThreatTable) return
  const cible = tireur.getThreatTable().getTargetMob()
  if (!cible) return
  tir.setNoGravity(true)
  tir.shoot(cible.x - tir.x, cible.y + cible.bbHeight * 0.6 - tir.y, cible.z - tir.z, VITESSE_TIR, 2.5)
  effacerPlusTard(e.server, tir)
})
