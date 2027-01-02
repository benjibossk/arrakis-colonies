// Sardaukar in Harkonnen livery: a few Harkonnen soldiers of raids, camps and patrols are the Emperor's own men.
// They wear the Baron's colours but hit much harder, and leave a disc that proves whose they are.
// The CHOAM factor of Kaitain buys that proof for the Landsraad.
const LIVERY = { chance: 0.08, hit: 1.8, health: 1.75, pay: 30, perDay: 3, rep: 2 }
const LIVERY_TYPES = ['minecolonies:barbarian', 'minecolonies:archerbarbarian', 'minecolonies:campbarbarian', 'minecolonies:camparcherbarbarian']
let liveryTick = 0

// Rolled once per soldier, on the second sweep that sees it: the House tag of a raider may come just after it appears.
const liveryRoll = ent => {
  const data = ent.persistentData
  if (data.getInt('dune_livery_roll') >= 2) return
  data.putInt('dune_livery_roll', data.getInt('dune_livery_roll') + 1)
  if (data.getInt('dune_livery_roll') < 2 || pillardMaison(ent) || Math.random() >= LIVERY.chance) return
  ent.addTag('dune_livery')
  ent.setAttributeBaseValue('minecraft:generic.max_health', ent.maxHealth * LIVERY.health)
  ent.health = ent.maxHealth
}

ServerEvents.tick(event => {
  if (liveryTick++ % 40 != 7) return
  event.server.getAllLevels().forEach(level => level.getAllEntities().forEach(ent => {
    if (LIVERY_TYPES.indexOf(String(ent.type)) >= 0) liveryRoll(ent)
  }))
})

EntityEvents.beforeHurt(e => {
  const by = e.source.actual
  if (!by || !by.tags.contains('dune_livery')) return
  e.damage = e.damage * LIVERY.hit
  const p = e.entity
  if (!p.isPlayer() || by.persistentData.getBoolean('dune_livery_told')) return
  by.persistentData.putBoolean('dune_livery_told', true)
  p.tell(TR('livery.warn').color('gold'))
})

EntityEvents.death(e => {
  const ent = e.entity
  if (!ent.tags.contains('dune_livery')) return
  ent.removeTag('dune_livery')   // one disc per body
  ent.block.popItem(Item.of('dune:imperial_disc'))
})

function liverySays(p, text) {
  p.tell(Text.translate('entity.dune.npc_choam_factor').color('gold').append(Text.of(': ').color('gold')).append(text.color('gray')))
}

function liverySell(p) {
  if (String(p.level.dimension) != 'dune:kaitain') { liverySays(p, TR('livery.not_here')); return }
  const day = Math.floor(Number(p.server.overworld().time) / 24000) + 1
  const data = p.persistentData
  if (data.getInt('livery_day') != day) { data.putInt('livery_day', day); data.putInt('livery_sold', 0) }
  if (data.getInt('livery_sold') >= LIVERY.perDay) { liverySays(p, TR('livery.enough')); return }
  if (dvCount(p, 'dune:imperial_disc') < 1) return
  data.putInt('livery_sold', data.getInt('livery_sold') + 1)
  dvTake(p, 'dune:imperial_disc', 1)
  p.give(Item.of('dune:solari', LIVERY.pay))
  ledNote(p, 'livery', LIVERY.pay)
  liverySays(p, TR('livery.sold', String(LIVERY.pay)))
  // the Landsraad thanks whoever exposes the Emperor; his own people are only paid to forget
  const f = getFaction(p)
  if (f == 'corrino' || f == 'harkonnen' || f == '') return
  addRep(p, LIVERY.rep, 'livery', f)
  addRep(p, -1, 'livery', 'corrino')
}

// The factor's trading screen stays for everyone who does not hold the disc.
ItemEvents.entityInteracted(e => {
  const p = e.player
  if (!p || !e.server || String(e.target.type) !== 'easy_npc:humanoid' || !e.target.tags.contains('dune_npc_choam_factor')) return
  if (String(e.hand) !== 'MAIN_HAND' || String(p.mainHandItem.id) !== 'dune:imperial_disc') return
  liverySell(p)
  e.cancel()
})
