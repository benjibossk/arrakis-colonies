// priority: 1
// Rules of dune_wikitools.js, without the game.
const WKT_RAY = { item: 'dune:cutteray', cell: 'createaddition:capacitor', charge: 12, wait: 10 }
const WKT_IMG = { item: 'dune:solido', seconds: 60, hear: 40, seen: 6 }
const WKT_DAMP = { item: 'dune:ix_damper', ticks: 24000, caught: 0.3, cost: 4 }
const WKT_BAR = { rep: 2, quiet: 1, cups: 8, price: { 'dune:spice_coffee': 8, 'dune:spice_beer': 5 } }
const WKT_AKARSO = 0.35

// Raw rock only (no planks, bricks or polished stone). Some of it serves in walls too: the protections decide, block by block
const WKT_ROCK = ['minecraft:stone', 'minecraft:granite', 'minecraft:diorite', 'minecraft:andesite', 'minecraft:tuff', 'minecraft:deepslate',
  'minecraft:calcite', 'minecraft:basalt', 'minecraft:sandstone', 'minecraft:red_sandstone', 'minecraft:terracotta', 'minecraft:orange_terracotta',
  'minecraft:brown_terracotta', 'minecraft:red_terracotta', 'minecraft:yellow_terracotta', 'minecraft:white_terracotta', 'minecraft:light_gray_terracotta',
  'dunemm:rocksand', 'dunemm:rocksand_mountain', 'dunemm:arrakis_sandstone', 'dunemm:arrakis_deepslate_sandstone']
const WKT_SMOOTH = { 'minecraft:stone': 'minecraft:smooth_stone', 'minecraft:sandstone': 'minecraft:smooth_sandstone',
  'minecraft:red_sandstone': 'minecraft:smooth_red_sandstone', 'dunemm:arrakis_sandstone': 'minecraft:smooth_sandstone' }

// Blocks reached from the face clicked: 3x3, 'depth' layers into the rock
function wktCells(x, y, z, face, depth) {
  const axis = { up: 1, down: 1, north: 2, south: 2, west: 0, east: 0 }[face]
  if (axis === undefined) return []
  const into = face == 'up' || face == 'south' || face == 'east' ? -1 : 1, out = []
  for (let d = 0; d < depth; d++) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    let at = [x, y, z], side = [0, 1, 2].filter(i => i != axis)
    at[axis] += into * d
    at[side[0]] += a
    at[side[1]] += b
    out.push(at)
  }
  return out
}

// Whom one may serve or overhear: the tag of the person, and the House (or people) behind
const WKT_HOSTS = { atreides_officer: 'atreides', harkonnen_officer: 'harkonnen', sardaukar_bashar: 'corrino', reverend_mother: 'bene_gesserit',
  fremen_naib: 'fremen', smuggler_boss: 'smugglers' }
const WKT_TAVERNS = ['smuggler_contact', 'water_seller'] // they buy the drinks
const wktWho = (tags, list) => list.filter(n => tags.contains('dune_npc_' + n) == true)[0] || ''

// Parts of the projected pictures: [dx, dy, dz, width, height, length]
const WKT_SOLDIER = [[-0.2, 0, -0.1, 0.15, 0.7, 0.2], [0.05, 0, -0.1, 0.15, 0.7, 0.2], [-0.25, 0.7, -0.15, 0.5, 0.75, 0.3], [-0.2, 1.45, -0.2, 0.4, 0.4, 0.4]]
const wktGarrison = () => [[0, 0], [-1.6, 0.8], [1.5, -0.9]].reduce((all, at) => all.concat(WKT_SOLDIER.map(b => [b[0] + at[0], b[1], b[2] + at[1], b[3], b[4], b[5]])), [])
const wktHarvester = () => [[-2.6, 0, -1.9, 5.2, 0.8, 0.7], [-2.6, 0, 1.2, 5.2, 0.8, 0.7], [-2.3, 0.8, -1.6, 4.4, 1.6, 3.2], [-1.8, 2.4, -0.9, 1.6, 1, 1.8], [2.1, 0.3, -1.2, 1.2, 1, 2.4]]

// An enemy of the player: it hunts him, or it wears the mark of the other side
const wktHostile = (tags, side, huntsPlayer) => tags.contains('dune_boss') != true && tags.contains('dune_front_ours') != true &&
  (huntsPlayer || side == 'theirs' || tags.contains('dune_front_theirs') == true || tags.contains('dune_patrol') == true)
