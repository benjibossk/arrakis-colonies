// A town with real work: a MineColonies colony which belongs to its House, not to a player (docs/LIVING_VILLAGES.md).
// It is founded alone, once, on ground nobody has walked, far from the players of its world (townSeek). An operator may
// also stand on a level site and type /dune_villages town. The town is then one more village of the register (its steward speaks for it). Whoever leads it is an officer there; the House stays the owner.
// Cost: the colony sleeps by itself when nobody is near; here one look every ten seconds, only with a player in town.
const TOWN_KEY = 'vil_towns'
let townBusy = false   // one founding at a time
const TOWN = { every: 200, near: 80, people: 14, steep: 8, x: [-8, 72], z: [-27, 53], up: 48, step: 8, hold: 1200 }
// the search: every so many ticks, so many spots a look, from so far to so far; tries: spots in all, then it gives up
const TSK = { every: 200, spots: 3, from: 350, to: 900, tries: 600, load: 20, wait: 90, colony: 256, alone: 200, homes: 5 }   // homes: chunks
const VIL_TOWNS = {
  atreides: {
    k: 'town_atreides_caladan_2:0,0', pack: 'House Atreides - Caladan', owner: 'a7e1de50-0000-4000-8000-00000ca1ada0', name: 'House Atreides',
    steward: [17, -1],
    guest: [24, -3], from: ['bene_gesserit', 'fremen', 'smugglers'],
    // hut, plan, corner of the plan in the town (x, z), its hut block in the plan (x, z). The doors look north, on the streets. Level 3 at least: below, the large rooms are empty
    huts: [
      ['townhall', 'fundamentals/townhall3', 0, 0, 23, 24], ['cook', 'fundamentals/cook3', 35, 0, 13, 15],
      ['residence', 'fundamentals/residence3', 0, 31, 9, 9], ['residence', 'fundamentals/residence3', 16, 31, 9, 9],
      ['residence', 'fundamentals/residence3', 32, 31, 9, 9], ['tavern', 'fundamentals/tavern3', 48, 31, 11, 13],
      ['builder', 'fundamentals/builder3', 0, -19, 11, 12], ['fisherman', 'agriculture/husbandry/fisherman3', 19, -19, 16, 13],
      ['lumberjack', 'fundamentals/lumberjack3', 43, -19, 9, 12], ['guardtower', 'military/guardtower3', 56, 0, 5, 5]
    ],
    streets: [[-2, -3, 66, -1], [-2, 28, 66, 30], [-2, -23, 66, -20], [39, -19, 42, -4], [31, 0, 34, 27]],   // x, z to x, z
    ground: ['minecraft:dirt', 'minecraft:grass_block', 'minecraft:dirt_path'],   // under, plots, streets
    lamp: ['minecraft:spruce_fence', 'minecraft:lantern'],
    pond: [55, 13, 65, 23],   // for the fisher: 5 by 5 and 2 deep at the least (MineColonies)
    lamps: [[16, -4], [57, -4], [53, 0], [5, 27], [25, 27], [45, 27], [60, 27], [5, -24], [28, -24], [49, -24], [62, -24]]
  },
  // the works: a hall, a mine and a furnace under three stacks. No pond: Giedi Prime has no water
  harkonnen: {
    k: 'town_harkonnen_giedi_2:0,0', pack: 'House Harkonnen - Giedi Prime', owner: 'a7e1de50-0000-4000-8000-00006ed1ade0', name: 'House Harkonnen',
    steward: [14, -1],
    guest: [22, -3], from: ['corrino', 'salusa', 'bene_gesserit'],
    huts: [
      ['townhall', 'fundamentals/townhall3', -3, 0, 23, 24], ['warehouse', 'craftsmanship/storage/warehouse3', 30, 0, 19, 21],
      ['cook', 'fundamentals/cook3', 55, 0, 13, 15], ['guardtower', 'military/guardtower3', 59, 19, 5, 5],
      ['residence', 'fundamentals/residence3', 7, 31, 9, 9], ['residence', 'fundamentals/residence3', 22, 31, 9, 9],
      ['residence', 'fundamentals/residence3', 37, 31, 9, 9], ['tavern', 'fundamentals/tavern3', 53, 31, 11, 13],
      ['builder', 'fundamentals/builder3', 0, -20, 11, 14], ['miner', 'fundamentals/miner3', 17, -20, 17, 14],
      ['smeltery', 'craftsmanship/metallurgy/smeltery3', 40, -20, 11, 12], ['deliveryman', 'craftsmanship/storage/deliveryman3', 57, -20, 9, 8],
      ['guardtower', 'military/guardtower3', -5, 31, 5, 5]
    ],
    streets: [[-6, -3, 70, -1], [-6, 28, 70, 30], [-6, -24, 70, -21], [28, 0, 28, 27], [54, 0, 54, 27], [55, 18, 67, 18], [15, -20, 15, -4], [38, -20, 38, -4], [55, -20, 56, -4]],
    scenery: ['minecraft:campfire'],   // the natural vents of Giedi Prime (worldgen: scenery/giedi_vent): nobody's camp
    ground: ['minecraft:blackstone', 'minecraft:gray_concrete_powder', 'minecraft:polished_deepslate'],
    lamp: ['minecraft:polished_blackstone_wall', 'minecraft:soul_lantern'],
    lamps: [[-5, -4], [16, -4], [39, -4], [54, -4], [29, 13], [53, 13], [5, 27], [20, 27], [45, 27], [70, 27], [5, -25], [22, -25], [39, -25], [56, -25], [69, -25]],
    stacks: [[58, -8, 14], [63, -8, 19], [68, -8, 12]]   // chimneys, 3 by 3: corner x, z, height
  },
  // the Emperor's garden: everything on one axis (x = 32), from the two slabs of the gate, along the water, to the hall
  corrino: {
    k: 'town_corrino_kaitain_2:0,0', pack: 'House Corrino - Kaitain', owner: 'a7e1de50-0000-4000-8000-0000ca17a1e0', name: 'House Corrino',
    steward: [30, -1],
    guest: [40, -3], from: ['harkonnen', 'salusa', 'bene_gesserit'],
    huts: [
      ['townhall', 'fundamentals/townhall3', 17, 0, 23, 24], ['cook', 'fundamentals/cook3', -5, 0, 13, 15],
      ['library', 'education/library3', 51, 0, 17, 19], ['tavern', 'fundamentals/tavern3', 25, 31, 11, 13],
      ['residence', 'fundamentals/residence3', -6, 31, 9, 10], ['residence', 'fundamentals/residence3', 10, 31, 9, 10],
      ['residence', 'fundamentals/residence3', 42, 31, 9, 10], ['residence', 'fundamentals/residence3', 58, 31, 9, 10],
      ['guardtower', 'military/guardtower3', -8, -22, 5, 6], ['builder', 'fundamentals/builder3', 4, -22, 11, 12],
      ['florist', 'agriculture/horticulture/florist3', 45, -22, 14, 13], ['guardtower', 'military/guardtower3', 64, -22, 5, 6]
    ],
    streets: [[-8, -3, 72, -1], [-8, 28, 72, 30], [-8, -26, 72, -23], [26, -22, 27, -4], [37, -22, 38, -4], [14, 0, 16, 27], [48, 0, 50, 27],
      [28, -20, 36, -20], [28, -7, 36, -7], [28, -19, 28, -8], [36, -19, 36, -8]],   // the last four: the rim of the water
    ground: ['minecraft:dirt', 'minecraft:grass_block', 'minecraft:smooth_quartz'],
    lamp: ['minecraft:diorite_wall', 'minecraft:lantern'],
    pond: [29, -19, 35, -8],
    lamps: [[-4, -4], [10, -4], [22, -4], [42, -4], [54, -4], [68, -4], [28, -5], [36, -5], [28, -22], [36, -22], [-4, 27], [8, 27], [20, 27], [44, 27], [56, 27], [68, 27], [-4, -27], [14, -27], [50, -27], [68, -27]],
    slabs: [[20, -21, 22, -20, 16], [42, -21, 44, -20, 16]],   // x, z to x, z, height
    // plants of the planet (structure/scenery): name, corner x, z, how high above the ground its first layer lies
    plants: [['cypress_1', 23, -18, 1], ['cypress_1', 23, -13, 1], ['cypress_1', 23, -8, 1], ['cypress_1', 39, -18, 1], ['cypress_1', 39, -13, 1], ['cypress_1', 39, -8, 1],
      ['topiary_1', -5, 19, 0], ['topiary_1', 4, 19, 0], ['cypress_1', 53, 23, 1], ['cypress_1', 60, 23, 1], ['cypress_1', 67, 23, 1],
      ['cypress_2', -2, 47, 1], ['cypress_2', 14, 47, 1], ['cypress_2', 46, 47, 1], ['cypress_2', 62, 47, 1]]
  },
  // a school of the Sisterhood: a round cloister between two needles. No tavern
  bene_gesserit: {
    k: 'town_bene_gesserit_wallach_2:0,0', pack: 'Bene Gesserit - Wallach IX', owner: 'a7e1de50-0000-4000-8000-0000be9e55e0', name: 'Bene Gesserit',
    steward: [30, -1],
    guest: [38, -3], from: ['atreides', 'harkonnen', 'corrino', 'salusa', 'fremen', 'smugglers'],
    huts: [
      ['townhall', 'fundamentals/townhall3', 17, 0, 23, 24], ['library', 'education/library3', -7, 0, 17, 19], ['cook', 'fundamentals/cook3', 51, 0, 13, 15],
      ['builder', 'fundamentals/builder3', -4, 31, 11, 13], ['residence', 'fundamentals/residence4', 12, 31, 9, 10], ['residence', 'fundamentals/residence4', 26, 31, 9, 10],
      ['residence', 'fundamentals/residence4', 40, 31, 9, 10], ['school', 'education/school3', 54, 31, 11, 14],
      ['guardtower', 'military/guardtower3', 9, -22, 8, 6], ['guardtower', 'military/guardtower3', 43, -22, 8, 6]
    ],
    streets: [[-8, -3, 72, -1], [-8, 28, 72, 30], [-8, -26, 72, -23], [14, 0, 16, 27], [48, 0, 50, 27], [22, -22, 22, -4], [42, -22, 42, -4]],
    ground: ['minecraft:dirt', 'minecraft:grass_block', 'minecraft:stone_bricks'],
    lamp: ['minecraft:polished_deepslate_wall', 'minecraft:lantern'],
    cloister: [32, -13],
    lamps: [[-4, -4], [10, -4], [18, -4], [46, -4], [54, -4], [68, -4], [-4, 27], [8, 27], [24, 27], [40, 27], [56, 27], [68, 27], [-4, -27], [14, -27], [50, -27], [68, -27]],
    plants: [['flared_needle_2', -8, -22, -2], ['flared_needle_2', 56, -22, -2], ['wind_tree_1', -4, 48, 1], ['wind_tree_1', 14, 48, 1], ['wind_tree_1', 43, 48, 1], ['wind_tree_1', 61, 48, 1]]
  },
  // a garrison of the prison world, as strict as Kaitain and without its garden: the two schools of arms on each side of
  // a review court between two high walls (x = 32). Nobody keeps an inn there, and no water lies open
  salusa: {
    k: 'town_corrino_salusa_2:0,0', pack: 'House Corrino - Kaitain', owner: 'a7e1de50-0000-4000-8000-00005a105ae0', name: 'House Corrino', dress: 'corrino',
    steward: [30, -1],
    guest: [36, -3], from: ['harkonnen', 'corrino', 'bene_gesserit'],
    huts: [
      ['townhall', 'fundamentals/townhall3', 17, 0, 23, 24], ['blacksmith', 'craftsmanship/metallurgy/blacksmith3', -4, 0, 13, 12],
      ['miner', 'fundamentals/miner3', 51, 0, 17, 14], ['guardtower', 'military/guardtower3', 2, 19, 5, 6], ['guardtower', 'military/guardtower3', 54, 19, 5, 6],
      ['cook', 'fundamentals/cook3', -8, 31, 13, 15], ['residence', 'fundamentals/residence4', 11, 31, 9, 10], ['residence', 'fundamentals/residence4', 26, 31, 9, 10],
      ['residence', 'fundamentals/residence4', 41, 31, 9, 10], ['builder', 'fundamentals/builder3', 56, 31, 11, 12],
      ['combatacademy', 'military/combatacademy3', -7, -24, 17, 17], ['archery', 'military/archery3', 51, -24, 18, 17]
    ],
    // the sixth is the court; the last two lead to the towers
    streets: [[-8, -3, 72, -1], [-8, 28, 72, 30], [-8, -26, 72, -25], [14, -24, 15, -4], [49, -24, 50, -4], [19, -24, 45, -4],
      [14, 0, 15, 27], [49, 0, 50, 27], [2, 17, 13, 18], [51, 17, 62, 18]],
    ground: ['minecraft:tuff', 'minecraft:coarse_dirt', 'minecraft:polished_deepslate'],
    lamp: ['minecraft:polished_deepslate_wall', 'minecraft:lantern'],
    lamps: [[-6, -4], [6, -4], [58, -4], [70, -4], [-4, 27], [12, 27], [52, 27], [68, 27], [-4, -27], [12, -27], [26, -27], [38, -27], [52, -27], [68, -27]],
    slabs: [[17, -23, 18, -5, 11], [46, -23, 47, -5, 11]],
    wall: ['minecraft:polished_deepslate', 'minecraft:deepslate_tiles', 'minecraft:polished_tuff'],   // the slabs: body, foot, band
    standards: [[20, -20, 12], [20, -14, 12], [20, -8, 12], [44, -20, 4], [44, -14, 4], [44, -8, 4]]   // x, z, side of the cloth (4: west, 12: east)
  },
  // a ridge of hollow rocks around a bowl of sand: nothing is built, everything is dug. In the middle the ring where
  // a naib is challenged. No water lies open, no colour flies, few lights: from far it is one more rock of the desert
  fremen: {
    k: 'town_fremen_arrakis_2:0,0', pack: 'Fremen - Sietch', owner: 'a7e1de50-0000-4000-8000-0000f4e3e705', name: 'Fremen',
    steward: [30, -1],
    guest: [38, -3], from: ['atreides', 'bene_gesserit'],
    huts: [
      ['townhall', 'fundamentals/townhall3', 17, 0, 23, 24], ['miner', 'fundamentals/miner3', -7, 0, 17, 14], ['blacksmith', 'craftsmanship/metallurgy/blacksmith3', 52, 0, 13, 12],
      ['guardtower', 'military/guardtower3', 0, 19, 5, 5], ['guardtower', 'military/guardtower3', 56, 19, 5, 5],
      ['builder', 'fundamentals/builder3', -7, 31, 11, 12], ['residence', 'fundamentals/residence4', 11, 31, 9, 10], ['residence', 'fundamentals/residence4', 26, 31, 9, 10],
      ['residence', 'fundamentals/residence3', 41, 31, 9, 10], ['cook', 'fundamentals/cook3', 56, 31, 13, 15],
      ['school', 'education/school3', -8, -24, 11, 14], ['combatacademy', 'military/combatacademy3', 52, -24, 17, 17]
    ],
    streets: [[-8, -3, 72, -1], [-8, 28, 72, 30], [-8, -26, 72, -25], [7, -24, 8, -4], [50, -24, 51, -4], [29, -24, 31, -23], [29, -5, 31, -4],
      [14, 0, 15, 27], [49, 0, 50, 27], [0, 17, 13, 18], [51, 17, 64, 18]],
    ground: ['minecraft:sandstone', 'minecraft:sand', 'minecraft:packed_mud'],
    lamp: ['dunemm:mesquite_fence', 'minecraft:lantern'],
    lamps: [[-6, -4], [12, -4], [52, -4], [70, -4], [12, 27], [52, 27], [12, -27], [52, -27]],
    ring: [30, -14],
    plants: [['rock_boulder_3', 9, -20, 0], ['rock_boulder_1', 40, -19, 0]]   // the bowl is closed on both sides
  },
  // the port of the free traders: a ship on its pad with its nose to the sky lane, the hall behind it, and what it brought, in
  // stacked boxes, on the way to the warehouse. Amber lights only, and a needle of rock to lean on
  smugglers: {
    k: 'town_smugglers_arrakis_2:0,0', pack: 'Smugglers - Canyon Town', owner: 'a7e1de50-0000-4000-8000-0000504d1e06', name: 'Smugglers',
    steward: [32, 20],
    guest: [38, 21], from: ['atreides', 'harkonnen', 'corrino', 'bene_gesserit', 'salusa'],
    huts: [
      ['townhall', 'fundamentals/townhall3', 17, 23, 23, 24], ['warehouse', 'craftsmanship/storage/warehouse3', -8, -8, 19, 21], ['deliveryman', 'craftsmanship/storage/deliveryman3', -8, 23, 9, 8],
      ['tavern', 'fundamentals/tavern3', -8, -26, 11, 13], ['guardtower', 'military/guardtower3', 6, 23, 5, 5], ['guardtower', 'military/guardtower3', 63, -26, 5, 5],
      ['builder', 'fundamentals/builder3', 47, -26, 11, 12], ['residence', 'fundamentals/residence4', 47, -9, 9, 9], ['residence', 'fundamentals/residence4', 60, -9, 9, 9],
      ['residence', 'fundamentals/residence4', 47, 6, 9, 9], ['mechanic', 'craftsmanship/metallurgy/mechanic3', 60, 6, 9, 12], ['cook', 'fundamentals/cook3', 50, 23, 13, 15]
    ],
    streets: [[18, -27, 19, 22], [45, -27, 46, 22], [-8, 21, 72, 22], [-8, -10, 19, -9], [45, -11, 72, -10], [45, 4, 72, 5], [-8, -27, 17, -27], [47, -27, 72, -27]],
    ground: ['minecraft:sandstone', 'minecraft:sand', 'minecraft:packed_mud'],
    pad: [20, -27, 44, 18, 'minecraft:polished_tuff'],
    ship: ['block_frigate_smugglers', 20, -27],
    lamp: ['minecraft:iron_bars', 'minecraft:ochre_froglight'],
    lamps: [[17, -20], [17, 0], [17, 14], [62, -12], [-8, 20], [10, 20], [48, 20], [58, 20], [5, 24], [16, 24], [48, 24]],
    // boxes: body, foot, band
    wall: ['minecraft:waxed_exposed_cut_copper', 'minecraft:polished_deepslate', 'minecraft:orange_terracotta'],
    slabs: [[9, -25, 11, -20, 7], [13, -25, 15, -20, 4], [9, -17, 14, -15, 4], [-7, 17, -2, 19, 4], [1, 17, 6, 19, 4]],
    plants: [['rock_spires_2', -8, 35, 0], ['rock_boulder_2', 54, 42, 0]]
  }
}
// what a hut must hold: brought again once a day, when somebody comes. [thing, how many it should have]
const TOWN_STOCK = {
  fisherman: [['minecraft:fishing_rod', 2]],
  lumberjack: [['minecraft:stone_axe', 2], ['minecraft:stone_hoe', 2], ['minecraft:oak_sapling', 16]],
  cook: [['minecraft:bread', 32], ['minecraft:cooked_cod', 32], ['minecraft:coal', 16]],
  guardtower: [['minecraft:stone_sword', 1], ['minecraft:chainmail_helmet', 1], ['minecraft:chainmail_chestplate', 1], ['minecraft:chainmail_leggings', 1], ['minecraft:chainmail_boots', 1]],
  miner: [['minecraft:stone_pickaxe', 2], ['minecraft:stone_shovel', 1], ['minecraft:ladder', 16], ['minecraft:cobblestone', 32], ['minecraft:torch', 16], ['minecraft:oak_planks', 32], ['minecraft:oak_fence', 16]],
  library: [['minecraft:paper', 32], ['minecraft:book', 8]],
  school: [['minecraft:paper', 32]],
  florist: [['minecolonies:compost', 32], ['minecraft:shears', 1]],
  combatacademy: [['minecraft:stone_sword', 1], ['minecraft:shield', 1]],
  archery: [['minecraft:bow', 1]],
  smeltery: [['minecraft:raw_iron', 16], ['minecraft:coal', 16]],
  builder: [['minecraft:stone_axe', 1], ['minecraft:stone_pickaxe', 1], ['minecraft:stone_shovel', 1], ['minecraft:stone_hoe', 1]]
}

// ---------- rules, without the game ----------
function townRead(raw) {
  let st = null
  try { st = JSON.parse(String(raw || '')) } catch (err) { st = null }
  return st && typeof st == 'object' && !Array.isArray(st) ? st : {}
}
// heights: the first free block of each sample; wet: samples under water. { y } of the ground, or { why }
function townSite(heights, wet) {
  const all = heights.slice().sort((a, b) => a - b), at = f => all[Math.floor((all.length - 1) * f)]
  if (wet > all.length / 10) return { why: 'wet' }   // a pond is filled, a shore is not
  if (at(0.9) - at(0.1) > TOWN.steep) return { why: 'steep', by: at(0.9) - at(0.1) }   // a few trees do not count
  return { y: at(0.5) - 1 }
}
// one more citizen? A new town fills up; later the dead are replaced one a day
const townGrows = (t, n, room, fresh) => n < Math.min(TOWN.people, room) && (!t.full || fresh)
// who must be officer: the chief of the town, while the villages are open
const townChief = (on, v) => (on && v && v.chief ? v.chief : '')

// ---------- the colony ----------
const townLoad = s => townRead(s.persistentData.getString(TOWN_KEY))
const townSave = (s, all) => s.persistentData.putString(TOWN_KEY, JSON.stringify(all))
const townMgr = () => Java.loadClass('com.minecolonies.api.colony.IColonyManager').getInstance()
// MineColonies gives the number of a deleted colony to the next one: the town must still belong to its House
function townCol(s, h, t) {
  const col = townMgr().getColonyByWorld(t.id, s.getLevel(VIL_HOUSES[h].dim))
  return col != null && String(col.getPermissions().getOwner()) == VIL_TOWNS[h].owner ? col : null
}
const townHouse = v => Object.keys(VIL_TOWNS).find(h => VIL_TOWNS[h].k == v.k) || ''

// The rank follows the register: called at each save of it (dune_villages.js), at the gate, and at each look
function townRank(s, st) {
  const all = townLoad(s)
  let changed = false
  Object.keys(all).forEach(h => {
    const t = all[h], v = vilGet(st, VIL_TOWNS[h].k), id = townChief(vilOn(s), v)
    if ((t.officer || '') == id) return
    const col = townCol(s, h, t)
    if (!col) return
    townOfficer(col, s.getLevel(VIL_HOUSES[h].dim), t.officer || '', id, v)
    t.officer = id
    changed = true
  })
  if (changed) townSave(s, all)
}

// old, id: who was and who becomes the officer of this colony, '' for nobody
function townOfficer(col, level, old, id, v) {
  const perm = col.getPermissions(), UUID = Java.loadClass('java.util.UUID')
  if (old) perm.setPlayerRank(UUID.fromString(old), perm.getRankNeutral(), level)
  if (!id) return
  const who = UUID.fromString(id)
  if (perm.getPlayers().containsKey(who)) perm.setPlayerRank(who, perm.getRankOfficer(), level)
  else perm['addPlayer(java.util.UUID,java.lang.String,com.minecolonies.api.colony.permissions.Rank)'](who, v.name || id, perm.getRankOfficer())
}
function townGuard(perm) {
  // an officer builds and gives work, but does not take down the huts of the House
  perm.setPermission(perm.getRankOfficer(), Java.loadClass('com.minecolonies.api.colony.permissions.Action').BREAK_HUTS, false)
  // a "colony manager" may type /minecolonies colony setowner, setabandoned and citizens kill: without this the chief takes the colony
  perm.getRankOfficer().setColonyManager(false)
}

function townPlan(level, law, e) {
  // named in full: Rhino takes the version for a path on the disk, which answers nothing
  const bp = Java.loadClass('com.ldtteam.structurize.storage.StructurePacks')['getBlueprint(java.lang.String,java.lang.String,boolean,net.minecraft.core.HolderLookup$Provider)'](law.pack, e[1] + '.blueprint', false, level.registryAccess())
  if (bp == null) throw 'no plan ' + e[1]
  return bp
}
function townHut(level, col, law, c, e, bp) {
  const Rot = Java.loadClass('com.ldtteam.structurize.api.RotationMirror')
  const pos = new BlockPos(c.x + e[2] + e[4], c.y + 1, c.z + e[3] + e[5]), file = e[1] + '.blueprint', lv = Number(e[1].slice(-1))
  level.setBlockAndUpdate(pos, bp.getBlockState(bp.getPrimaryBlockOffset()))
  const hut = level.getBlockEntity(pos)
  hut.setRotationMirror(Rot.NONE)
  hut.setPackName(law.pack)
  hut.setBlueprintPath(file)
  const b = col.getServerBuildingManager().addNewBuilding(hut, level)
  if (b == null) throw 'no hut ' + file
  b.setStructurePack(law.pack)
  b.setBlueprintPath(file)
  b.setRotationMirror(Rot.NONE)
  b.setBuildingLevel(lv)
  b.onUpgradeComplete(bp, lv)
  // not loadAndPlaceStructureWithRotation: it asks for the plan before it has opened it, and then lays nothing, without a word
  const Handler = Java.loadClass('com.minecolonies.api.util.CreativeBuildingStructureHandler'), Placer = Java.loadClass('com.ldtteam.structurize.placement.StructurePlacer')
  const Laying = Java.loadClass('com.ldtteam.structurize.operations.PlaceStructureOperation')
  Java.loadClass('com.ldtteam.structurize.management.Manager').addToQueue(new Laying(new Placer(new Handler(level, pos, bp, Rot.NONE, true)), null))
}
// the colony alone; its huts follow one by one (townBegin): ten of them on one tick stopped the server for a second
function townColony(s, h, c) {
  const law = VIL_TOWNS[h], dim = VIL_HOUSES[h].dim, level = s.getLevel(dim), st = vilLoad(s), all = townLoad(s)
  const mark = [c.x + law.steward[0], c.y + 1, c.z + law.steward[1]]
  st.list = st.list.filter(o => o.k != law.k || !!o.chief)   // an earlier town that was lost
  const v = vilAdd(st, law.k, dim, mark[0], mark[1], mark[2])
  if (!v) return 'full'
  v.x = mark[0]; v.y = mark[1]; v.z = mark[2]
  const first = law.huts[0], centre = new BlockPos(c.x + first[2] + first[4], c.y + 1, c.z + first[3] + first[5])
  const col = Java.loadClass('com.minecolonies.api.colony.savedata.IServerColonySaveData').getOrComputeSaveData(level).createColony(level, vilSietch(v), centre)
  if (col == null) return 'failed'
  // written at once: a stop of the server must not leave a colony nobody knows
  all[h] = { id: Number(col.getID()), x: c.x, y: c.y, z: c.z, hold: 1, half: 1 }   // half: its huts are not all there
  townSave(s, all)
  col.setStructurePack(law.pack)
  col.setName(vilSietch(v))
  const perm = col.getPermissions()
  perm.addPlayer(Java.loadClass('java.util.UUID').fromString(law.owner), law.name, perm.getRankOwner())
  townGuard(perm)
  Java.loadClass('com.minecolonies.core.util.ChunkDataHelper').claimColonyChunks(level, true, col, col.getCenter())
  col.getRaiderManager().setCanHaveRaiderEvents(false)   // one guard: a raid would empty the town
  vilSave(s, st)
  return ''
}
function townWhole(s, h) {
  const all = townLoad(s)
  duneHabiller(townCol(s, h, all[h]), VIL_TOWNS[h].dress || h)   // dune_colonies.js: the clothes and the names of the House
  delete all[h].half
  townSave(s, all)
}

// ---------- the founding ----------
const townForce = (s, h, t, word) => s.runCommandSilent(`execute in ${VIL_HOUSES[h].dim} run forceload ${word} ${t.x + TOWN.x[0]} ${t.z + TOWN.z[0]} ${t.x + TOWN.x[1]} ${t.z + TOWN.z[1]}`)
// the commands which make the ground: earth under the holes, the plots, the air above, streets, lamps, stacks, slabs and plants
// what lies between two distances of a middle, row by row
function townBands(x, y, z, r) {
  const out = [], band = (from, to, h, what) => {
    for (let dz = -r; dz <= r; dz++) {
      let a = null
      for (let dx = -r; dx <= r + 1; dx++) {
        let d = Math.sqrt(dx * dx + dz * dz), on = dx <= r && d > from && d <= to
        if (on && a === null) a = dx
        if (!on && a !== null) { out.push(`fill ${x + a} ${y + h} ${z + dz} ${x + dx - 1} ${y + h} ${z + dz} ${what}`); a = null }
      }
    }
  }
  return { out: out, band: band }
}
// a round walk under a roof, open on a garden with still water
const CLOISTER = { r: 9, posts: [[6, 2], [2, 6], [5, 5], [9, 2], [2, 9], [7, 6], [6, 7]] }
function townCloister(x, y, z) {
  const b = townBands(x, y, z, CLOISTER.r), out = b.out, band = b.band
  band(-1, 4.5, -1, 'minecraft:stone')
  band(-1, 3.5, 0, 'minecraft:water')
  band(3.5, 4.5, 0, 'minecraft:polished_andesite')
  band(5.5, 9.5, 0, 'minecraft:stone_bricks')
  band(5.5, 9.5, 5, 'minecraft:smooth_stone')
  CLOISTER.posts.forEach(p => [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(s => {
    out.push(`fill ${x + p[0] * s[0]} ${y + 1} ${z + p[1] * s[1]} ${x + p[0] * s[0]} ${y + 4} ${z + p[1] * s[1]} minecraft:polished_andesite`)
  }))
  ;[[7, 0], [-7, 0], [0, 7], [0, -7]].forEach(p => out.push(`setblock ${x + p[0]} ${y + 4} ${z + p[1]} minecraft:lantern[hanging=true]`))
  return out
}
// the ring of a challenge: a hard floor, and around it a step and a bench of stone for those who watch, open on two sides.
// The mark is the one of the seats (vilRing, dune_villages.js): the duel begins on it
function townRing(x, y, z) {
  const b = townBands(x, y, z, 8)
  b.band(-1, 5.5, 0, 'minecraft:packed_mud')
  b.band(5.5, 6.5, 0, 'minecraft:chiseled_sandstone')
  b.band(6.5, 8.5, 0, 'minecraft:cut_sandstone')
  b.band(6.5, 7.5, 1, 'minecraft:cut_sandstone_slab')
  b.band(7.5, 8.5, 1, 'minecraft:cut_sandstone')
  b.out.push(`fill ${x - 1} ${y + 1} ${z - 8} ${x + 1} ${y + 1} ${z + 8} minecraft:air`)
  b.out.push(`summon minecraft:marker ${x + 0.5} ${y + 1} ${z + 0.5} {Tags:["seat_duel"]}`)
  return b.out
}
function townGround(law, c) {
  const out = [], x0 = c.x + TOWN.x[0], x1 = c.x + TOWN.x[1], z0 = c.z + TOWN.z[0], z1 = c.z + TOWN.z[1]
  const fill = (ya, yb, what) => out.push(`fill ${x0} ${ya} ${z0} ${x1} ${yb} ${z1} ${what}`)
  for (let y = TOWN.up; y > 0; y -= 4) fill(c.y + y - 3, c.y + y, 'minecraft:air')
  fill(c.y - 12, c.y - 9, 'minecraft:stone replace #minecraft:replaceable')
  fill(c.y - 8, c.y - 5, 'minecraft:stone replace #minecraft:replaceable')
  fill(c.y - 4, c.y - 1, law.ground[0])
  fill(c.y, c.y, law.ground[1])
  law.streets.forEach(r => out.push(`fill ${c.x + r[0]} ${c.y} ${c.z + r[1]} ${c.x + r[2]} ${c.y} ${c.z + r[3]} ${law.ground[2]}`))
  if (law.pad) out.push(`fill ${c.x + law.pad[0]} ${c.y} ${c.z + law.pad[1]} ${c.x + law.pad[2]} ${c.y} ${c.z + law.pad[3]} ${law.pad[4]}`)
  if (law.pond) out.push(`fill ${c.x + law.pond[0]} ${c.y - 2} ${c.z + law.pond[1]} ${c.x + law.pond[2]} ${c.y} ${c.z + law.pond[3]} minecraft:water`)
  law.lamps.forEach(l => {
    out.push(`setblock ${c.x + l[0]} ${c.y + 1} ${c.z + l[1]} ${law.lamp[0]}`)
    out.push(`setblock ${c.x + l[0]} ${c.y + 2} ${c.z + l[1]} ${law.lamp[1]}`)
  })
  // hay under the fire: its smoke goes up high enough to be seen from far
  if (law.stacks) law.stacks.forEach(k => {
    const x = c.x + k[0], z = c.z + k[1], top = c.y + k[2]
    out.push(`fill ${x} ${c.y + 1} ${z} ${x + 2} ${top} ${z + 2} minecraft:polished_deepslate`)
    out.push(`fill ${x} ${top - 2} ${z} ${x + 2} ${top - 2} ${z + 2} minecraft:black_concrete`)
    out.push(`setblock ${x + 1} ${top} ${z + 1} minecraft:hay_block`)
    out.push(`setblock ${x + 1} ${top + 1} ${z + 1} minecraft:campfire[lit=true,signal_fire=true]`)
  })
  if (law.slabs) law.slabs.forEach(k => {
    const box = (ya, yb, what) => out.push(`fill ${c.x + k[0]} ${c.y + ya} ${c.z + k[1]} ${c.x + k[2]} ${c.y + yb} ${c.z + k[3]} ${what}`)
    const wall = law.wall || ['minecraft:white_concrete', 'minecraft:smooth_quartz', 'minecraft:gold_block']
    box(1, k[4], wall[0])
    box(1, 1, wall[1])
    box(k[4] - 2, k[4] - 2, wall[2])
  })
  // the colours of the House, on a post
  if (law.standards) law.standards.forEach(k => {
    out.push(`setblock ${c.x + k[0]} ${c.y + 1} ${c.z + k[1]} ${law.lamp[0]}`)
    out.push(`setblock ${c.x + k[0]} ${c.y + 2} ${c.z + k[1]} minecraft:white_banner[rotation=${k[2]}]{patterns:[{pattern:"dune:maison_${law.dress}_toile",color:"white"}]}`)
  })
  if (law.cloister) townCloister(c.x + law.cloister[0], c.y, c.z + law.cloister[1]).forEach(o => out.push(o))
  if (law.ring) townRing(c.x + law.ring[0], c.y, c.z + law.ring[1]).forEach(o => out.push(o))
  if (law.ship) out.push(`place template dune:${law.ship[0]} ${c.x + law.ship[1]} ${c.y + 1} ${c.z + law.ship[2]}`)   // it stands on its feet
  if (law.plants) law.plants.forEach(q => out.push(`place template dune:scenery/${q[0]} ${c.x + q[1]} ${c.y + q[3]} ${c.z + q[2]}`))
  return out
}
// the ground as it is: its chunks are loaded
function townLand(level, c) {
  const tops = []
  let wet = 0
  for (let x = TOWN.x[0]; x <= TOWN.x[1]; x += TOWN.step) for (let z = TOWN.z[0]; z <= TOWN.z[1]; z += TOWN.step) {
    level.getChunk((c.x + x) >> 4, (c.z + z) >> 4)
    let top = Number(level.getHeight('motion_blocking_no_leaves', c.x + x, c.z + z))
    tops.push(top)
    if (Number(level.getHeight('ocean_floor', c.x + x, c.z + z)) < top) wet++
  }
  return townSite(tops, wet)
}
function townFound(s, p) {
  const dim = String(p.level.dimension), all = townLoad(s), here = Object.keys(VIL_TOWNS).filter(o => VIL_HOUSES[o].dim == dim)
  const h = here.find(o => !all[o] || !townCol(s, o, all[o])) || here[0]   // a world may have two: the one that is missing
  if (!vilOn(s)) return vilNo(p, 'off')
  if (townBusy) return vilNo(p, 'town.work')
  if (!h) return vilNo(p, 'town.world')
  const law = VIL_TOWNS[h], level = p.level
  if (all[h] && townCol(s, h, all[h])) return vilNo(p, 'town.had')
  // the operator stands in the middle
  const c = { x: Math.floor(p.x) - 32, y: 0, z: Math.floor(p.z) - 13 }, site = townLand(level, c)
  if (site.why) return vilNo(p, 'town.' + site.why, site.by || 0, TOWN.steep)
  c.y = site.y
  if (!townMgr().isFarEnoughFromColonies(level, new BlockPos(c.x + 23, c.y + 1, c.z + 24))) return vilNo(p, 'town.near')
  townBegin(s, h, c, why => why ? vilNo(p, why) : p.tell(TR('vil.town.work').color('gold')), v => p.tell(TR('vil.town.done', vilSietch(v)).color('gold')))
}
// c: the corner of the town, on ground already found good. say(why) with '' at the start; done(village) at the end
function townBegin(s, h, c, say, done) {
  const law = VIL_TOWNS[h], dim = VIL_HOUSES[h].dim
  townRelease(s, h)   // of a town deleted in its first minute
  townBusy = true
  townForce(s, h, c, 'add')
  say('')
  // one thing every other tick: a layer of the ground is 26 000 blocks. All the plans are read before anything is founded
  const level = s.getLevel(dim), plans = [], jobs = townGround(law, c).map(o => () => { s.runCommandSilent(`execute in ${dim} run ${o}`) })
  law.huts.forEach(e => jobs.push(() => { plans.push(townPlan(level, law, e)) }))
  jobs.push(() => townColony(s, h, c))
  law.huts.forEach((e, i) => jobs.push(() => { townHut(level, townCol(s, h, townLoad(s)[h]), law, c, e, plans[i]) }))
  jobs.push(() => townWhole(s, h))
  const next = () => {
    let why = ''
    try { why = jobs.shift()() || '' } catch (err) {
      console.error('[dune] the town was not founded: ' + err)
      townUndo(s, h)
      why = 'failed'
    }
    if (!why && jobs.length) return s.scheduleInTicks(2, next)
    townBusy = false
    if (why) { townForce(s, h, c, 'remove'); return say(why == 'full' ? 'full' : 'town.' + why) }
    playNote(s, 'town|founded|' + h)   // dune_playlog.js
    tskSave(s, h, { end: 1 })   // once in a world: a town deleted by an operator does not come back alone
    done(vilGet(vilLoad(s), law.k))
    s.scheduleInTicks(TOWN.hold, () => townRelease(s, h))   // the plans are laid down block after block
  }
  s.scheduleInTicks(20, next)
}

// ---------- a town nobody has to ask for ----------
// { house: { n: spots looked at, at: the ground being loaded, end: founded once, or given up } }
const TSK_KEY = 'vil_town_seek'
const tskLoad = s => townRead(s.persistentData.getString(TSK_KEY))
function tskSave(s, h, one) {
  const all = tskLoad(s)
  all[h] = one
  s.persistentData.putString(TSK_KEY, JSON.stringify(all))
}
// spot number n around a place: turns by the golden angle, from the near ring to the far one
function tskSpot(n, x, z) {
  const far = TSK.from + (n * 53) % (TSK.to - TSK.from), a = n * 2.39996
  return { x: Math.round(x + Math.cos(a) * far) - 32, z: Math.round(z + Math.sin(a) * far) - 13 }
}
const tskAlone = (s, h, c) => !joueurs(s).some(p => String(p.level.dimension) == VIL_HOUSES[h].dim && Math.hypot(p.x - c.x - 32, p.z - c.z - 13) < TSK.alone)
// MineColonies' own question (isFarEnoughFromColonies) makes the chunk it is asked about, and the server waits: here the centres only
function tskWild(level, c) {
  let free = true
  townMgr().getColonies(level).forEach(o => { let at = o.getCenter(); if (Math.hypot(Number(at.getX()) - c.x - 23, Number(at.getZ()) - c.z - 24) < TSK.colony) free = false })
  return free
}
// a place of ours may stand there: known from the seed alone, before any chunk is made. Giedi Prime is full of works
function tskHomes(level, c) {
  const state = level.getChunkSource().getGeneratorState()
  let near = false
  state.possibleStructureSets().forEach(o => {
    if (!near && String(o.getRegisteredName()).startsWith('dune:') && state.hasStructureChunkInRange(o, (c.x + 32) >> 4, (c.z + 13) >> 4, TSK.homes) == true) near = true
  })
  return near
}
// the shape of the land, from the noise only: no chunk is made. A column costs some milliseconds: one a tick. good(site) at the end
function tskSite(s, level, c, good) {
  const src = level.getChunkSource(), gen = src.getGenerator(), rnd = src.randomState(), tops = [], todo = []
  let wet = 0
  for (let x = TOWN.x[0]; x <= TOWN.x[1]; x += 16) for (let z = TOWN.z[0]; z <= TOWN.z[1]; z += 16) todo.push([c.x + x, c.z + z])
  const all = todo.length, next = () => {
    let site = null
    try {
      let q = todo.shift(), top = Number(gen.getBaseHeight(q[0], q[1], $Hauteur.WORLD_SURFACE_WG, level, rnd))
      tops.push(top)
      if (top <= Number(gen.getSeaLevel()) + 1 && Number(gen.getBaseHeight(q[0], q[1], $Hauteur.OCEAN_FLOOR_WG, level, rnd)) < top) wet++
      if (wet > all / 10) site = { why: 'wet' }   // the sea: no need to see the rest
      else if (!todo.length) site = townSite(tops, wet)
    } catch (err) {
      console.error('[dune] the land was not read: ' + err)
      site = { why: 'failed' }
    }
    if (site) good(site)
    else s.scheduleInTicks(1, next)
  }
  next()
}
let tskBusy = false   // a look lasts some seconds
function townSeek(s, h) {
  const one = tskLoad(s)[h] || { n: 0 }, dim = VIL_HOUSES[h].dim
  if (one.end || one.at || townBusy || tskBusy) return
  if (townLoad(s)[h]) return tskSave(s, h, { end: 1 })   // founded before the search existed
  const men = joueurs(s).filter(p => String(p.level.dimension) == dim)
  if (!men.length) return
  const level = s.getLevel(dim), x = men[0].x, z = men[0].z
  let left = TSK.spots
  tskBusy = true
  const next = () => {
    if (!left--) {
      tskBusy = false
      if (one.n >= TSK.tries) {
        one.end = 1
        console.warn('[dune] no ground for the town of ' + h + ' after ' + one.n + ' spots')
      }
      return tskSave(s, h, one)
    }
    const c = tskSpot(++one.n, x, z)
    if (!tskAlone(s, h, c) || !tskWild(level, c) || tskHomes(level, c)) return next()
    tskSite(s, level, c, site => {
      if (site.why) return next()
      tskBusy = false
      if (townBusy || townLoad(s)[h]) return   // an operator was faster
      one.at = c
      tskSave(s, h, one)
      tskOpen(s, h, one)
    })
  }
  next()
}
// the chunks are made one by one in the background, and forced only once they are there: /forceload alone makes the server wait. One that was built on, or lived in, sends the search elsewhere
function tskOpen(s, h, one) {
  const c = one.at, dim = VIL_HOUSES[h].dim, level = s.getLevel(dim), src = level.getChunkSource(), chunks = []
  let waited = 0
  townBusy = true
  for (let x = (c.x + TOWN.x[0]) >> 4; x <= (c.x + TOWN.x[1]) >> 4; x++) for (let z = (c.z + TOWN.z[0]) >> 4; z <= (c.z + TOWN.z[1]) >> 4; z++) chunks.push([x, z])
  const leave = why => {
    if (why) console.info('[dune] ground refused for the town of ' + h + ': ' + why)
    townBusy = false
    townForce(s, h, c, 'remove')
    delete one.at
    tskSave(s, h, one)
  }
  const next = () => {
    try {
      let q = chunks[0]
      if (q) {
        let at = new $DeepChunk(q[0], q[1])
        src.addRegionTicket(DEEP_TICKET, at, 2, at)   // dune_storms.js: gone by itself after a minute
        if (src.getChunkNow(q[0], q[1]) == null) return ++waited > TSK.wait ? leave('the ground does not come') : s.scheduleInTicks(TSK.load, next)
        waited = 0
        chunks.shift()
        s.runCommandSilent(`execute in ${dim} run forceload add ${q[0] * 16} ${q[1] * 16}`)
        if (!landFree(level, q[0], q[1], VIL_TOWNS[h].scenery)) return leave('not wild')   // dune_landing.js
        return s.scheduleInTicks(TSK.load, next)
      }
      if (!townMgr().isFarEnoughFromColonies(level, new BlockPos(c.x + 23, 64, c.z + 24))) return leave('a colony is close')   // its chunk is there now
      let site = townLand(level, c)
      if (site.why) return leave(site.why)
      if (!vilOn(s) || !tskAlone(s, h, c)) return leave('somebody is close')
      c.y = site.y
      townBegin(s, h, c, why => {
        if (why) return leave(why)
        delete one.at   // from here the town itself answers for its chunks
      }, () => console.info('[dune] the town of ' + h + ' stands at ' + c.x + ' ' + c.y + ' ' + c.z))
    } catch (err) {
      console.error('[dune] no ground for the town: ' + err)
      leave('')
    }
  }
  s.scheduleInTicks(TSK.load, next)
}
// The town is spoken of, once in a session, to who has never seen it
const tskTold = {}
function townHeard(s, h, t, p, near) {
  const id = String(p.uuid)
  if (near) { if (!p.persistentData.getBoolean('dune_town_' + h)) p.persistentData.putBoolean('dune_town_' + h, true); return }
  if (tskTold[h + id] || p.persistentData.getBoolean('dune_town_' + h) || t.hold) return
  const v = vilGet(vilLoad(s), VIL_TOWNS[h].k)   // its name depends on the villages found before it
  if (!v) return
  tskTold[h + id] = 1
  p.tell(opsWhere(p, { dim: VIL_HOUSES[h].dim, x: t.x + 32, y: t.y, z: t.z + 13 }, 'vil.town.heard.' + h, vilSietch(v)))   // dune_ops.js
}
// a founding that broke in the middle leaves no colony behind
function townUndo(s, h) {
  const all = townLoad(s)
  if (!all[h]) return
  s.runCommandSilent(`execute in ${VIL_HOUSES[h].dim} run minecolonies colony delete ${all[h].id} false true`)
  delete all[h]
  townSave(s, all)
  const st = vilLoad(s)
  st.list = st.list.filter(o => o.k != VIL_TOWNS[h].k || !!o.chief)
  vilSave(s, st)
}
function townRelease(s, h) {
  const all = townLoad(s)
  if (!all[h] || !all[h].hold) return
  townForce(s, h, all[h], 'remove')
  delete all[h].hold
  townSave(s, all)
}

// ---------- the life of the town ----------
function townStock(col) {
  const H = Java.loadClass('net.neoforged.neoforge.items.ItemHandlerHelper')
  col.getServerBuildingManager().getBuildings().forEach((k, b) => {
    const list = TOWN_STOCK[String(b.getSchematicName())], inv = b.getItemHandlerCap()
    if (!list || !inv) return
    list.forEach(g => {
      let had = 0
      for (let i = 0; i < inv.getSlots(); i++) { let it = inv.getStackInSlot(i); if (String(it.id) == g[0]) had += Number(it.count) }
      if (had < g[1]) H.insertItemStacked(inv, Item.of(g[0], g[1] - had), false)
      b.overruleNextOpenRequestWithStack(Item.of(g[0]))   // a worker who asked before does not look again
    })
  })
}
// the trader of the day: from another world, one day long. Who sells: their look, their trade, what they bring [what, how many, solaris, times].
// Dearer than what the freight and the contracts pay for the same goods: nobody buys here to sell there
const TOWN_GUESTS = {
  atreides: ['atreides/courier', 'farmer', [['dune:cld_wine_sun', 1, 7, 6], ['dune:cld_wine_dusk', 1, 8, 4], ['dune:cld_dried', 2, 12, 8]]],
  harkonnen: ['harkonnen/courier', 'toolsmith', [['minecraft:coal', 8, 10, 8], ['minecraft:diamond', 1, 40, 2]]],
  corrino: ['corrino/noble', 'librarian', [['minecraft:gold_ingot', 2, 14, 6], ['minecraft:golden_carrot', 6, 10, 6], ['dune:glowglobe', 1, 26, 3]]],
  bene_gesserit: ['benegesserit/courier', 'cleric', [['minecraft:amethyst_shard', 8, 12, 4], ['minecraft:honey_bottle', 3, 4, 6], ['minecraft:experience_bottle', 4, 6, 6], ['dune:filmbook', 1, 10, 2]]],
  salusa: ['salusa/gardener', 'leatherworker', [['dune:shigawire_snare', 4, 16, 4], ['minecraft:leather', 4, 6, 6]]],
  fremen: ['fremen/courier', 'cartographer', [['dune:literjon', 1, 18, 2], ['dune:spice_coffee', 2, 12, 4], ['dune:rachag', 4, 8, 4], ['legendarysurvivaloverhaul:purified_water_bottle', 2, 7, 6]]],
  smugglers: ['contrebande/courier', 'mason', [['dune:wks_whale_fur', 2, 14, 4], ['dune:wks_fogwood', 1, 40, 1], ['dune:wkd_baliset', 1, 24, 1], ['minecraft:ender_pearl', 1, 16, 4]]]
}
// one of them in the street near the steward. What was bought stays bought until tomorrow: the same person stays there all day
function townGuest(s, h, t, level, day, near, v) {
  const law = VIL_TOWNS[h], from = law.from[day % law.from.length], g = TOWN_GUESTS[from], tag = 'vil_guest_' + day
  const x = t.x + law.guest[0], y = t.y + 1, z = t.z + law.guest[1]
  const old = []
  let here = false
  level.getEntities().forEach(en => {
    if (en.tags.contains('vil_guest') != true || Math.hypot(en.x - x, en.z - z) > 16) return
    if (en.tags.contains(tag) != true) old.push(en)
    else if (String(en.type) == 'minecraft:villager') { if (here) old.push(en); here = true }
  })
  old.forEach(en => en.discard())
  if (!here) {
    let tags = `Tags:["vil_guest","${tag}"]`, run = `execute in ${VIL_HOUSES[h].dim} run summon `
    let offers = g[2].map(o => `{buy:{id:"dune:solari",count:${o[2]}},sell:{id:"${o[0]}",count:${o[1]}},maxUses:${o[3]},rewardExp:0b}`).join(',')
    s.runCommandSilent(`${run}minecraft:villager ${x + 0.5} ${y} ${z + 0.5} {CustomName:'{"translate":"dune.vil.guest.${from}","insertion":"dune:${g[0]}"}',${tags},NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,` +
      `Rotation:[0f,0f],VillagerData:{profession:"minecraft:${g[1]}",type:"minecraft:desert",level:5},Offers:{Recipes:[${offers}]}}`)
    // the goods: two barrels which are only seen, and leave with the trader
    ;[[1, 0, 0.9], [1.2, 0.9, 0.55]].forEach(b => s.runCommandSilent(`${run}minecraft:block_display ${x + b[0]} ${y + b[1]} ${z} {${tags},block_state:{Name:"minecraft:barrel",Properties:{facing:"up"}},` +
      `transformation:{left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f],translation:[0f,0f,0f],scale:[${b[2]}f,${b[2]}f,${b[2]}f]}}`))
  }
  near.forEach(p => {
    if (p.persistentData.getInt('dune_guest_' + h) == day) return
    p.persistentData.putInt('dune_guest_' + h, day)
    p.tell(TR('vil.guest.here', TR('vil.guest.' + from).color('gold')).color('yellow'))
    if (vfrFriend(s, p, v)) p.tell(TR('vil.guest.friend').color('green'))   // dune_villages_friends.js
  })
}
function townLook(s, h, all, near) {
  const t = all[h], law = VIL_TOWNS[h], dim = VIL_HOUSES[h].dim, level = s.getLevel(dim), day = vilDay(s), col = townCol(s, h, t)
  if (!col) {   // deleted by an operator: the place is free again
    console.warn('[dune] the town of ' + h + ' has no colony any more')
    if (t.hold) townForce(s, h, t, 'remove')
    delete all[h]
    return townSave(s, all)
  }
  // who already stood there at the founding, or came back into the same chunk, is not seen by the colony
  const seen = col.getPackageManager().getCloseSubscribers()
  near.forEach(p => {
    let here = townMgr().getColonyByPosFromWorld(level, p.blockPosition())
    if (here && Number(here.getID()) == t.id && !seen.contains(p)) col.getPackageManager().addCloseSubscriber(p)
  })
  const st = vilLoad(s), had = !!vilGet(st, law.k), v = vilAdd(st, law.k, dim, t.x + law.steward[0], t.y + 1, t.z + law.steward[1])
  if (!v) return
  if (!had) vilSave(s, st)
  else townRank(s, st)
  const there = []
  level.getEntities().forEach(en => { if (en.tags.contains(VIL_HOUSES[h].npc) == true && Math.hypot(en.x - v.x, en.z - v.z) < 16) there.push(en) })
  if (there.length) {   // the people of these chunks are there
    delete vilMissed[law.k]
    if (!vilFighting(law.k)) vilTwins(there, v, law.k)
    if (vilRaided(v, vrdTime(s))) level.getEntities().forEach(en => { if (en.tags.contains('vil_guest') == true && Math.hypot(en.x - v.x, en.z - v.z) < 48) en.discard() })   // no trade after a raid lost
    else townGuest(s, h, t, level, day, near, v)
  }
  else if ((vilMissed[law.k] = (vilMissed[law.k] || 0) + 1) >= 2) {
    delete vilMissed[law.k]
    s.runCommandSilent(`execute in ${dim} run easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${VIL_HOUSES[h].preset}.npc.snbt ${v.x + 0.5} ${v.y} ${v.z + 0.5}`)
    s.runCommandSilent(`execute in ${dim} positioned ${v.x + 0.5} ${v.y} ${v.z + 0.5} run tp @e[tag=${VIL_HOUSES[h].npc},distance=..2] ~ ~ ~ 180 0`)
  }
  if (String(col.getState()) != 'ACTIVE') return
  const men = col.getCitizenManager(), n = Number(men.getCitizens().size()), room = Number(men.getMaxCitizens()), now = JSON.stringify(t), fresh = t.day != day
  if (townGrows(t, n, room, fresh)) {
    men.spawnOrCreateCivilian(null, level, Java.loadClass('java.util.Collections').singletonList(col.getServerBuildingManager().getTownHall().getID()), true)
  } else if (n >= Math.min(TOWN.people, room)) t.full = 1
  if (fresh) { townStock(col); t.day = day }
  if (JSON.stringify(t) == now) return
  const latest = townLoad(s)   // townRank may have written in between
  if (latest[h]) { latest[h].full = t.full; latest[h].day = t.day; townSave(s, latest) }
}
ServerEvents.tick(e => {
  const s = e.server
  if (s.getTickCount() % TSK.every == 57 && vilOn(s)) Object.keys(VIL_TOWNS).forEach(h => {
    try { townSeek(s, h) } catch (err) { console.error('[dune] no ground was looked for: ' + err) }
  })
  if (s.getTickCount() % TOWN.every != 131 || !s.persistentData.getString(TOWN_KEY) || !vilOn(s)) return
  const all = townLoad(s)
  Object.keys(all).forEach(h => {
    if (!VIL_TOWNS[h] || all[h].half) return
    const t = all[h], here = p => Math.hypot(p.x - t.x - 32, p.z - t.z - 13) < TOWN.near
    const men = joueurs(s).filter(p => String(p.level.dimension) == VIL_HOUSES[h].dim), near = men.filter(here)
    men.forEach(p => townHeard(s, h, t, p, here(p)))
    if (!near.length) return
    try { townLook(s, h, all, near) } catch (err) { console.error('[dune] the town was not looked after: ' + err) }
  })
})
// a founding cut short by a stop of the server leaves its chunks forced, or half a town: that one is given up, and the search goes on
ServerEvents.loaded(e => {
  const s = e.server
  Object.keys(townLoad(s)).forEach(h => {
    if (!VIL_TOWNS[h]) return
    const half = townLoad(s)[h].half
    townRelease(s, h)
    if (half) townUndo(s, h)
  })
})
// the same for a search cut short: it goes on elsewhere
ServerEvents.loaded(e => {
  const s = e.server, all = tskLoad(s)
  Object.keys(all).forEach(h => {
    if (!VIL_TOWNS[h] || !all[h].at) return
    if (!townLoad(s)[h]) townForce(s, h, all[h].at, 'remove')
    delete all[h].at
    tskSave(s, h, all[h])
  })
})
