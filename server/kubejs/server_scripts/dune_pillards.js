// Tenue et armes des pillards MineColonies (Harkonnen = barbares, Sardaukar = vikings).
// EntityEvents.spawned ne se declenche pas pour eux, d'ou ce balayage une fois par seconde.
// - l'officier porte une cotte de mailles vanilla qui cache sa tenue : retiree, protection rendue en attribut ;
// - les combattants de melee recoivent la lame de leur Maison ;
// - les archers gardent leur arc (leur IA en depend) : le mod client leur dessine un fusil a la place.
const OFFICIERS = ['minecolonies:chiefbarbarian', 'minecolonies:campchiefbarbarian']
const LAMES = {
  'minecolonies:barbarian': 'dune:lame_harkonnen', 'minecolonies:campbarbarian': 'dune:lame_harkonnen',
  'minecolonies:chiefbarbarian': 'dune:lame_kindjal', 'minecolonies:campchiefbarbarian': 'dune:lame_kindjal',
  'minecolonies:shieldmaiden': 'dune:lame_sardaukar', 'minecolonies:campshieldmaiden': 'dune:lame_sardaukar',
  'minecolonies:norsemenchief': 'dune:lame_sardaukar', 'minecolonies:campnorsemenchief': 'dune:lame_sardaukar'
}
let pillardsTick = 0

ServerEvents.tick(event => {
  if (pillardsTick++ % 20 != 0) return
  event.server.getAllLevels().forEach(niveau => niveau.getAllEntities().forEach(ent => {
    const type = String(ent.type)
    const lame = LAMES[type]
    if (!lame) return
    if (String(ent.getItemBySlot('mainhand').id) != lame) ent.setItemSlot('mainhand', Item.of(lame))
    if (OFFICIERS.indexOf(type) < 0) return
    if (String(ent.getItemBySlot('chest').id) != 'minecraft:chainmail_chestplate') return
    ;['head', 'chest', 'legs', 'feet'].forEach(s => ent.setItemSlot(s, Item.of('minecraft:air')))
    ent.setAttributeBaseValue('minecraft:generic.armor', 12)
  }))
})
