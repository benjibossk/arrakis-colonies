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
// Camp raiders of another House: tag the summon with the House name. The script then marks the custom name
// (style insertion, synced to clients) so dune-pillards draws that House's soldier, and arms it with its blade.
const PILLARDS_MAISONS = {
  atreides: { dossier: 'atreides', metier: 'knight', lame: 'dune:lame_atreides', nom: 'entity.dune.pillard_atreides' },
  fremen: { dossier: 'fremen', metier: 'knight', lame: 'dune:lame_crys', nom: 'entity.dune.pillard_fremen' },
  smugglers: { dossier: 'contrebande', metier: 'citizen', lame: 'dune:lame_contrebande', nom: 'entity.dune.pillard_smugglers' },
  corrino: { dossier: 'corrino', metier: 'guardsardaukar', lame: 'dune:lame_sardaukar', nom: 'entity.dune.pillard_corrino' },
  synoche: { dossier: 'synoche', metier: 'knight', lame: 'dune:lame_synoche', nom: 'entity.dune.pillard_synoche' }
}
let pillardsTick = 0

const pillardMaison = ent => {
  const tags = ent.getTags()
  return Object.keys(PILLARDS_MAISONS).find(m => tags.contains(m))
}

const pillardMarquer = (ent, maison, type) => {
  const actuel = ent.getCustomName()
  if (actuel != null && String(actuel.getStyle().getInsertion() || '').indexOf('dune:') == 0) return
  const m = PILLARDS_MAISONS[maison]
  const archer = type.indexOf('archer') >= 0 && maison != 'corrino'
  const nom = actuel != null ? actuel.copy() : Component.translatable(m.nom)
  ent.setCustomName(nom.insertion('dune:' + m.dossier + '/' + (archer ? 'archer' : m.metier)))
}

ServerEvents.tick(event => {
  if (pillardsTick++ % 20 != 0) return
  event.server.getAllLevels().forEach(niveau => niveau.getAllEntities().forEach(ent => {
    const type = String(ent.type)
    if (type == 'minecolonies:mercenary') { cdrMercenary(ent); return } // dune_colony_dress.js
    let lame = LAMES[type]
    if (!lame && type.indexOf('minecolonies:camparcher') != 0 && type != 'minecolonies:archerbarbarian') return
    const maison = pillardMaison(ent)
    if (maison) {
      pillardMarquer(ent, maison, type)
      if (lame) lame = PILLARDS_MAISONS[maison].lame
    }
    if (!lame) return
    if (String(ent.getItemBySlot('mainhand').id) != lame) ent.setItemSlot('mainhand', Item.of(lame))
    if (OFFICIERS.indexOf(type) < 0) return
    if (String(ent.getItemBySlot('chest').id) != 'minecraft:chainmail_chestplate') return
    ;['head', 'chest', 'legs', 'feet'].forEach(s => ent.setItemSlot(s, Item.of('minecraft:air')))
    ent.setAttributeBaseValue('minecraft:generic.armor', 12)
  }))
})
