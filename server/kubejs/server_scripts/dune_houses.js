// What a House gives and takes (docs/GAMEPLAY_DESIGN.md, sections 5.4 and 6.2): starting kit, body, prices,
// noise on the sand, attention of the camps, price of the tribute.
// hp, heat: attributes. water: thirst points given back (or lost) every 10 min on Arrakis.
const HOUSE_TRAITS = {
  atreides: { hp: 0, heat: 1, water: 0, noise: 1, tribute: 64, camp: 1 },
  corrino: { hp: 0, heat: 0, water: 0, noise: 1, tribute: 32, camp: 1 },
  harkonnen: { hp: 4, heat: -1, water: -1, noise: 1.25, tribute: 48, camp: 1.25 },
  smugglers: { hp: 0, heat: 0, water: 0, noise: 0.8, tribute: 64, camp: 1.25 },
  bene_gesserit: { hp: -4, heat: 2, water: 0, noise: 0.9, tribute: 64, camp: 0.5 },
  fremen: { hp: 0, heat: 3, water: 1, noise: 0.6, tribute: 80, camp: 1.5 }
}
const HOUSE_NEUTRAL = { hp: 0, heat: 0, water: 0, noise: 1, tribute: 64, camp: 1 }
const HOUSE_KITS = {
  atreides: [['dune:windtrap', 1], ['minecraft:bread', 8]],
  corrino: [['dune:solari', 60]],
  harkonnen: [['minecraft:iron_ingot', 16], ['minecraft:coal', 8], ['dune:plasteel_sheet', 4]],
  smugglers: [['dune:solari', 30], ['minecraft:spyglass', 1], ['dunemm:spice', 8]],
  bene_gesserit: [['dune:literjon', 2], ['dunemm:spice', 4]],
  fremen: [['dunemm:stillsuit_helmet', 1], ['dunemm:stillsuit_chestplate', 1], ['dunemm:stillsuit_leggings', 1], ['dunemm:stillsuit_boots', 1], ['dune_worms:thumper', 1]]
}
const houseTraits = p => HOUSE_TRAITS[getFaction(p)] || HOUSE_NEUTRAL

// The stillsuit is put on at once: carried in the bag, it does nothing. A slot already taken is left alone.
const HOUSE_WORN = { helmet: 'head', chestplate: 'chest', leggings: 'legs', boots: 'feet' }
function houseWear(p, id) {
  const slot = id.indexOf(':stillsuit_') > 0 ? HOUSE_WORN[id.split('_').pop()] : null
  if (!slot || !p.getItemBySlot(slot).isEmpty()) return false
  p.setItemSlot(slot, Item.of(id))
  return true
}

// Given with the oath, once per player and never again, whatever the House
function houseKit(p) {
  const kit = HOUSE_KITS[getFaction(p)]
  if (!kit || p.persistentData.getBoolean('dune_house_kit')) return
  p.persistentData.putBoolean('dune_house_kit', true)
  kit.forEach(k => houseWear(p, k[0]) || p.give(Item.of(k[0], k[1])))
  p.tell(TR('oath.kit').color('gold'))
}

// Attributes are lost at death: applied again at login and at respawn
function houseBody(s, p) {
  const t = houseTraits(p)
  const put = (attribute, n) => {
    s.runCommandSilent(`attribute ${p.username} ${attribute} modifier remove dune:house`)
    if (n) s.runCommandSilent(`attribute ${p.username} ${attribute} modifier add dune:house ${n} add_value`)
  }
  put('minecraft:generic.max_health', t.hp)
  put('legendarysurvivaloverhaul:heat_resistance', Math.max(0, t.heat)) // cannot go below 0
  put('legendarysurvivaloverhaul:heating_temperature', Math.max(0, -t.heat))
  houseSkills(p)
}
PlayerEvents.loggedIn(e => houseBody(e.server, e.player))
PlayerEvents.respawned(e => {
  const s = e.server, name = e.player.username
  s.scheduleInTicks(2, () => {
    const p = playerNamed(s, name)
    if (!p) return
    houseBody(s, p)
    if (p.isAlive()) p.setHealth(p.getMaxHealth()) // the new body was filled before the bonus
  })
})

ServerEvents.tick(e => {
  if (e.server.tickCount % 12000 != 6000) return
  e.server.players.forEach(p => {
    const w = houseTraits(p).water + (houseSkill(p, 'water') ? 1 : 0)
    if (w && !p.isCreative() && !p.isSpectator() && String(p.level.dimension) === 'dune:arrakis') hydrate(p, w)
  })
})

// Price in spice asked by a caravan of faction f. Money exchange is never discounted: it could be turned into profit.
const HOUSE_METALS = ['create:zinc_ingot', 'minecraft:copper_ingot', 'minecraft:iron_ingot', 'minecraft:iron_nugget', 'dunemm:plasteel_ingot', 'create:brass_ingot', 'dune:plasteel_sheet']
function housePrice(p, f, item, spice) {
  const mine = getFaction(p)
  let k = 1
  if (item == 'dune:solari') k = 1
  else if (mine == 'smugglers' || (mine == 'bene_gesserit' && getRep(p, f) >= 10)) k = 0.75
  else if (mine == 'fremen' && HOUSE_METALS.indexOf(item) >= 0) k = 1.25
  if (item != 'dune:solari' && houseSkill(p, 'price')) k *= 0.9
  if (item != 'dune:solari' && (choamEmbargoed(p.server, mine) || leadPriced(p.server, mine))) k *= CHOAM.dearer   // Landsraad embargo (dune_choam.js) or a leader's (dune_leaders.js), never both
  if (item != 'dune:solari' && typeof eraLegacy == 'function' && eraLegacy(p.server, 'caravan')) k *= 0.9 // dune_eras.js
  return Math.max(1, Math.round(spice * k))
}
