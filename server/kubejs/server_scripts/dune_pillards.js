// Outfit and weapons of the MineColonies raiders (Harkonnen = barbarians, Sardaukar = vikings).
// EntityEvents.spawned does not fire for them, hence this sweep once per second.
// - the officer wears a vanilla chainmail that hides their outfit: removed, protection given back as an attribute;
// - melee fighters receive their House's blade;
// - archers keep their bow (their AI depends on it): the client mod draws a rifle on them instead.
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
