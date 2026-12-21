// Arrivée sur Arrakis : texte d'explication + kit de départ (une seule fois par joueur)
const GUIDE_BOOK = () => Item.of('patchouli:guide_book', '[patchouli:book="dune:guide"]')
function showGuide(p) {
  p.tell(Text.gold('══════ Bienvenue sur Arrakis ══════'))
  p.tell(Text.yellow('Ouvre le Guide d\'Arrakis (clic droit) : eau, ver, épice, tempêtes, équipes. Le livre de quêtes suit ta progression.'))
  p.tell(Text.gold('Après le crash, le chapitre « Le serment » te fera choisir ta faction : Fremen, Atréides ou Harkonnen. Chacune a son histoire.'))
}

PlayerEvents.loggedIn(e => {
  const p = e.player
  if (!p.persistentData.getBoolean('dune_arrived')) {
    p.persistentData.putBoolean('dune_arrived', true)
    showGuide(p)
    ;[GUIDE_BOOK(), 'ftbquests:book', 'legendarysurvivaloverhaul:canteen', '4x legendarysurvivaloverhaul:purified_water_bottle', '8x minecraft:bread', 'minecraft:torch']
      .forEach(i => p.give(i))
    e.server.runCommandSilent(`title ${p.username} title {"text":"Arrakis","color":"gold"}`)
    e.server.runCommandSilent(`title ${p.username} subtitle {"text":"Dune, la planète des sables","color":"yellow"}`)
    e.server.tell(Text.gold(`${p.username} vient d'arriver sur Arrakis.`))
  } else {
    p.tell(Text.yellow('De retour sur Arrakis.'))
  }
})

