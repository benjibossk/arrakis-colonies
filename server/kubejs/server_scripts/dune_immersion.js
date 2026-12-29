// Immersion: keeps everything that does not belong on Arrakis out of the adventure
// (generic dimensions, vanilla and modded off-theme mobs, events) and gives a Dune
// source for every vanilla resource whose normal source is blocked.
// World generation is handled by the datapack files in kubejs/data.

// ---------- Vanilla events ----------
ServerEvents.loaded(e => {
  ;['disableRaids true', 'doTraderSpawning false', 'doPatrolSpawning false', 'doInsomnia false', 'doWardenSpawning false']
    .forEach(rule => e.server.runCommandSilent('gamerule ' + rule))
})

// ---------- Off-theme mobs ----------
// Only spawns made by the world itself are cancelled: commands, eggs, quest scripts and
// structures (the Ancient Remnant pyramid) still work.
// Patrols and animals come from the dune_creatures mod; no vanilla monster is kept.
const IMM_WORLD_SPAWNS = ['NATURAL', 'CHUNK_GENERATION', 'SPAWNER', 'JOCKEY', 'REINFORCEMENT']
const IMM_BANNED_MOBS = {}
;['zombie', 'zombie_villager', 'husk', 'drowned', 'skeleton', 'stray', 'bogged', 'wither_skeleton', 'creeper', 'spider', 'cave_spider',
  'enderman', 'endermite', 'witch', 'slime', 'magma_cube', 'phantom', 'silverfish', 'warden', 'breeze', 'blaze', 'ghast',
  'pillager', 'vindicator', 'evoker', 'ravager', 'zombified_piglin', 'piglin', 'piglin_brute', 'hoglin', 'shulker', 'vex', 'guardian', 'elder_guardian']
  .forEach(n => { IMM_BANNED_MOBS['minecraft:' + n] = true })
// No water life on the desert planet (Caladan keeps its sea creatures)
const IMM_WATER_MOBS = {}
;['squid', 'glow_squid', 'cod', 'salmon', 'tropical_fish', 'pufferfish', 'dolphin', 'turtle', 'axolotl', 'frog', 'tadpole']
  .forEach(n => { IMM_WATER_MOBS['minecraft:' + n] = true })

EntityEvents.checkSpawn(e => {
  if (IMM_WORLD_SPAWNS.indexOf(String(e.type)) < 0) return
  const id = String(e.entity.type)
  if (IMM_BANNED_MOBS[id] || id.indexOf('cataclysm:') === 0
      || (IMM_WATER_MOBS[id] && String(e.level.dimension) === 'dune:arrakis')) e.cancel()
})

// ---------- No village farms ----------
// Sietches, hamlets and Bene Gesserit camps are peopled with villagers. Two of them and a bed would make a trading
// hall and an iron farm: no births, no golem but those a player builds, no emerald trades.
EntityEvents.spawned('minecraft:villager', e => { if (e.entity.isBaby()) e.cancel() })
EntityEvents.spawned('minecraft:iron_golem', e => { if (!e.entity.isPlayerCreated()) e.cancel() })
ItemEvents.entityInteracted(e => {
  const id = String(e.target.type)
  if (id != 'minecraft:villager' && id != 'minecraft:wandering_trader') return
  const emerald = s => String(s.id) == 'minecraft:emerald'
  e.target.getOffers().removeIf(o => emerald(o.getResult()) || emerald(o.getBaseCostA()) || emerald(o.getCostB()))
})
// Mined ore gives skill experience: an ore taken with Silk Touch could be placed and mined again without end
BlockEvents.placed(e => {
  const p = e.player
  if (!p || p.isCreative() || !e.block.hasTag('c:ores')) return
  p.setStatusMessage(TR('ore_placed').color('yellow'))
  p.server.scheduleInTicks(1, () => p.inventoryMenu.sendAllDataToRemote())   // the client thinks it used one
  e.cancel()
})
// Washing the gravel of a cobblestone generator, or the red sand of the dunes, gave metal without end
ServerEvents.recipes(e => {
  const wash = (from, results) => {
    e.remove({ id: 'create:splashing/' + from })
    e.custom({ type: 'create:splashing', ingredients: [{ item: 'minecraft:' + from }], results: results }).id('dune_immersion:wash_' + from)
  }
  wash('gravel', [{ id: 'minecraft:flint', chance: 0.25 }, { id: 'minecraft:iron_nugget', chance: 0.02 }])
  wash('red_sand', [{ id: 'minecraft:gold_nugget', chance: 0.02 }, { id: 'minecraft:dead_bush', chance: 0.05 }])
})

// ---------- Generic dimensions are closed ----------
const IMM_CLOSED_DIMS = ['minecraft:overworld', 'minecraft:the_nether', 'minecraft:the_end', 'dunemm:arrakis',
  'ad_astra:moon', 'ad_astra:mars', 'ad_astra:venus', 'ad_astra:mercury', 'ad_astra:glacio']

// Nether portals cannot be lit, End portals cannot be completed
BlockEvents.rightClicked('minecraft:obsidian', e => {
  const item = String(e.item.id)
  if (item === 'minecraft:flint_and_steel' || item === 'minecraft:fire_charge') e.cancel()
})
BlockEvents.rightClicked('minecraft:end_portal_frame', e => {
  if (String(e.item.id) === 'minecraft:ender_eye') e.cancel()
})

// ---------- Shai-Hulud never enters a base ----------
const IMM_SAFE_RADIUS = 64 // around the crash site, the common starting point
const ImmColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const ImmClaims = Java.loadClass('dev.ftb.mods.ftbchunks.api.FTBChunksAPI')
const ImmChunkPos = Java.loadClass('dev.ftb.mods.ftblibrary.math.ChunkDimPos')
const ImmWormSign = Java.loadClass('fr.dune.worms.capabilities.wormsign.ModAttachments')

function immInBase(entity) {
  if (String(entity.level.dimension) === 'dune:arrakis' && typeof sgeHolds == 'function' && sgeHolds(entity.level.server, entity.x, entity.z, 16)) return true // dune_siege.js
  const o = duneOrigin(entity.level.server)
  if (Math.abs(entity.x - o.x) < IMM_SAFE_RADIUS && Math.abs(entity.z - o.z) < IMM_SAFE_RADIUS) return true
  if (String(entity.level.dimension) === 'dune:arrakis' && landNear(entity.level.server, entity.x, entity.z, LAND_CALM)) return true
  if (ImmColonies.getInstance().getColonyByPosFromWorld(entity.level, entity.blockPosition()) != null) return true
  const claims = ImmClaims.api()
  return claims.isManagerLoaded() && claims.getManager().getChunk(new ImmChunkPos(entity.level, entity.blockPosition())) != null
}

// The funnel a worm digs when it strikes never opens on a colony or a claimed chunk
Java.loadClass('fr.dune.worms.helper.SandSink').setGuard((lvl, cx, cz) => {
  if (typeof sgeHolds == 'function' && sgeHolds(lvl.getServer(), cx * 16 + 8, cz * 16 + 8, 24)) return false
  let pos = new $Pos(cx * 16 + 8, 64, cz * 16 + 8)
  if (ImmColonies.getInstance().getColonyByPosFromWorld(lvl, pos) != null) return false
  let claims = ImmClaims.api()
  return !claims.isManagerLoaded() || claims.getManager().getChunk(new ImmChunkPos(lvl, pos)) == null
})

// A thumper calls its worm 141 to 281 blocks away, often beyond the simulated chunks: it then slept there
// forever and nobody saw it come. Bring it back on the same line, close enough to move.
// thumperTarget is only set on a worm a thumper has just called (it is not saved with the entity).
function immWakeThumperWorm(worm) {
  const target = worm.thumperTarget
  if (target == null || worm.level.isPositionEntityTicking(worm.blockPosition())) return
  const dx = worm.x - target.x(), dz = worm.z - target.z(), y = worm.y
  const len = Math.max(1, Math.sqrt(dx * dx + dz * dz))
  for (let d of [200, 160, 130, 100, 70, 50, 30]) {
    if (d >= len) continue
    worm.setPos(target.x() + dx / len * d, y, target.z() + dz / len * d)
    if (worm.level.isPositionEntityTicking(worm.blockPosition())) return
  }
}

// A worm still hunting when its last player dies or leaves was saved with the chunk, and swallowed whoever
// came back for their belongings within a second. A worm only lives once: when a chunk brings one back, drop it.
for (let part of ['worm_chain', 'worm_head_segment', 'worm_segment']) {
  EntityEvents.spawned('dune_worms:' + part, e => {
    const data = e.entity.persistentData
    if (data.getBoolean('dune_worm_seen')) e.cancel()
    data.putBoolean('dune_worm_seen', true)
  })
}

// Worms summoned by the survival scripts (rhythm, drum sand) are cancelled inside a base
EntityEvents.spawned('dune_worms:worm_chain', e => {
  immWakeThumperWorm(e.entity)
  if (String(e.level.dimension) === 'dune:arrakis' && immInBase(e.entity)) e.cancel()
})

ServerEvents.tick(e => {
  const t = e.server.tickCount
  if (t % 20 !== 7) return
  e.server.players.forEach(p => {
    if (p.isCreative() || p.isSpectator()) return
    const dim = String(p.level.dimension)
    if (IMM_CLOSED_DIMS.indexOf(dim) >= 0) {
      sendToArrakis(e.server, p) // dune_welcome.js
      return
    }
    // The mod's own worm builds up "worm sign" while a player walks on sand: clear it in bases
    if (dim === 'dune:arrakis' && immInBase(p)) p.getData(ImmWormSign.WORM_SIGN.get()).setWS(0)
  })
})

// ---------- Recipes ----------
ServerEvents.recipes(e => {
  // Cataclysm only serves the ancient desert quest: keep what that quest needs
  e.remove({ mod: 'cataclysm', not: [{ output: 'cataclysm:desert_eye' }, { output: 'cataclysm:ancient_metal_ingot' },
    { output: 'cataclysm:ancient_metal_block' }, { output: 'cataclysm:ancient_metal_nugget' }] })

  const make = (name, output, inputs) => e.shapeless(output, inputs).id('dune_immersion:' + name)
  const smelt = (name, output, input) => e.smelting(output, input).id('dune_immersion:' + name)
  const spice = 'dunemm:spice'

  // Rocket metals: their moons are closed, the Guild alloys them with spice instead
  make('desh_ingot', 'ad_astra:desh_ingot', ['2x minecraft:iron_ingot', 'minecraft:copper_ingot', spice])
  make('ostrum_ingot', 'ad_astra:ostrum_ingot', ['ad_astra:desh_ingot', '2x ' + spice])
  make('calorite_ingot', 'ad_astra:calorite_ingot', ['ad_astra:ostrum_ingot', 'minecraft:diamond', '2x ' + spice])

  // Desert substitutes for blocked mobs, biomes and the Nether
  make('gunpowder', '2x minecraft:gunpowder', [spice, '#minecraft:coals', '#minecraft:sand'])
  make('string', '2x minecraft:string', ['2x minecraft:cactus'])
  make('paper', '2x minecraft:paper', ['3x minecraft:cactus'])
  make('dried_kelp', '3x minecraft:dried_kelp', ['minecraft:cactus', 'minecraft:dead_bush'])
  make('phantom_membrane', 'minecraft:phantom_membrane', ['2x minecraft:leather', '2x minecraft:string'])
  make('bone', 'minecraft:bone', ['3x minecraft:rotten_flesh'])
  make('bone_pressed', 'minecraft:bone', ['4x minecraft:bone_meal'])   // no undead here: composted cactus gives the meal
  make('candle_cactus', '2x minecraft:candle', ['minecraft:string', '2x minecraft:cactus'])   // cactus wax
  make('dead_bush', 'minecraft:dead_bush', ['3x minecraft:stick'])
  make('wheat_seeds', '2x minecraft:wheat_seeds', ['minecraft:dead_bush', spice])
  make('ender_pearl', 'minecraft:ender_pearl', ['4x ' + spice, 'minecraft:gold_ingot'])
  make('slime_ball', '2x minecraft:slime_ball', ['minecraft:cactus', 'minecraft:green_dye', spice])
  make('blaze_burner', 'create:blaze_burner', ['create:empty_blaze_burner', '2x ' + spice, 'minecraft:coal_block'])
  make('blaze_powder', '2x minecraft:blaze_powder', [spice, 'minecraft:redstone', 'minecraft:gunpowder'])
  make('blaze_rod', 'minecraft:blaze_rod', ['3x minecraft:blaze_powder'])
  make('glowstone_dust', '4x minecraft:glowstone_dust', ['minecraft:redstone', 'minecraft:gold_nugget', spice])
  make('nether_wart', 'minecraft:nether_wart', [spice, '#minecraft:sand', 'minecraft:wheat_seeds'])
  make('soul_sand', '4x minecraft:soul_sand', ['4x #minecraft:sand', spice])
  make('clay_ball', '4x minecraft:clay_ball', ['2x #minecraft:sand', '2x minecraft:dirt', 'minecraft:water_bucket'])
  // Quest items with no other source early on: no amethyst on Arrakis, farmsand was only sold by Fremen caravans
  make('spyglass', 'minecraft:spyglass', ['2x minecraft:copper_ingot', 'minecraft:quartz'])
  make('farmsand', '4x dunemm:farmsand', ['4x #minecraft:sand', '2x minecraft:bone_meal', 'minecraft:dead_bush'])
  // Spice fibres, as in the books: stillsuits and literjons had no renewable source at all
  make('plastic_fibers', '4x dunemm:plastic_fibers', [spice, '2x minecraft:string'])
  make('water_bucket', 'minecraft:water_bucket', ['minecraft:bucket', '4x minecraft:packed_ice'])
  // The building styles pour water and Giedi Prime has none to give (its ice only comes off with Silk Touch): bought
  // water fills a bucket too
  make('water_bucket_bought', 'minecraft:water_bucket', ['minecraft:bucket', '4x legendarysurvivaloverhaul:purified_water_bottle'])
    .replaceIngredient('legendarysurvivaloverhaul:purified_water_bottle', 'minecraft:glass_bottle') // the empty bottles come back
  // No pumpkin grows on any of the planets: the head of a training dummy (archery, academy) is stuffed leather
  make('dummy_head', 'minecraft:carved_pumpkin', ['2x minecraft:leather', '2x minecraft:string'])
  // Plascrete: the House building styles are cut from the rock of Arrakis, which has no stone, limestone or clay.
  // Only finished cuts where the raw stone is worth something: raw andesite would give free andesite alloy, raw diorite
  // free quartz, raw calcite free bone meal
  let rock = ['dunemm:arrakis_sandstone', 'dunemm:arrakis_deepslate_sandstone', 'minecraft:sandstone']
  let cuts = { limestone: 'create:limestone', polished_cut_limestone: 'create:polished_cut_limestone', smooth_stone: 'minecraft:smooth_stone',
    polished_andesite: 'minecraft:polished_andesite', terracotta: 'minecraft:terracotta',
    sandstone: 'minecraft:sandstone', ochrum: 'create:ochrum',   // Arrakeen of Emperor Paul
    stone: 'minecraft:stone', cobbled_deepslate: 'minecraft:cobbled_deepslate', blackstone: 'minecraft:blackstone', basalt: 'minecraft:basalt',
    cut_tuff: 'create:cut_tuff', polished_cut_tuff: 'create:polished_cut_tuff', cut_dripstone: 'create:cut_dripstone',
    polished_cut_calcite: 'create:polished_cut_calcite', polished_cut_diorite: 'create:polished_cut_diorite', cut_diorite: 'create:cut_diorite',
    packed_mud: 'minecraft:packed_mud', rocksand: 'dunemm:rocksand', dripstone: 'minecraft:dripstone_block' }
  Object.keys(cuts).forEach(k => e.stonecutting(cuts[k], rock.filter(r => r != cuts[k])).id('dune_immersion:cut_' + k))
  // Those cuts are free: crushed, they would turn sandstone into gold, zinc and quartz. Raw tuff and diorite still crush
  ;['ochrum', 'ochrum_recycling', 'tuff_recycling', 'diorite_recycling'].forEach(k => e.remove({ id: 'create:crushing/' + k }))
  // Timber and foliage of the other worlds, from any wood: only mesquite grows on Arrakis, and nothing on Giedi Prime
  let stain = { dark_oak: 'minecraft:charcoal', spruce: 'minecraft:dirt', acacia: spice, oak: 'minecraft:bone_meal' }
  Object.keys(stain).forEach(w => make(w + '_log', '8x minecraft:' + w + '_log', ['8x #minecraft:logs', stain[w]]))
  let leaf = Ingredient.of(['#minecraft:leaves', 'dunemm:mesquite_leaves'])
  make('oak_leaves', '4x minecraft:oak_leaves', [leaf, leaf, leaf, leaf, 'minecraft:bone_meal'])
  make('spruce_leaves', '4x minecraft:spruce_leaves', [leaf, leaf, leaf, leaf, 'minecraft:charcoal'])
  make('spruce_sapling', 'minecraft:spruce_sapling', ['minecraft:spruce_leaves', 'minecraft:stick'])
  make('moss_block', '4x minecraft:moss_block', ['4x minecraft:dirt', leaf, 'minecraft:bone_meal'])
  make('podzol', '4x minecraft:podzol', ['4x minecraft:dirt', leaf])
  make('fern', '2x minecraft:fern', ['minecraft:wheat_seeds', 'minecraft:bone_meal'])
  make('short_grass', '2x minecraft:short_grass', ['2x minecraft:wheat_seeds', 'minecraft:bone_meal'])
  make('dandelion', 'minecraft:dandelion', ['minecraft:wheat_seeds', 'minecraft:bone_meal', spice])
  make('candle', '2x minecraft:candle', ['minecraft:string', 'minecraft:rotten_flesh'])   // tallow
  make('magma_block', '4x minecraft:magma_block', ['4x #minecraft:stone_crafting_materials', spice])
  // A House builds its city with what its own world gives. Spice only comes from Arrakis: the three home worlds get a second,
  // poorer way to what is made with it above, and Giedi Prime, where nothing is alive but a few black trees, lives on its industry
  make('string_leaves', 'minecraft:string', [leaf, leaf, leaf])
  make('seeds_leaves', 'minecraft:wheat_seeds', [leaf, leaf, 'minecraft:bone_meal'])
  make('paper_pulp', '4x minecraft:paper', ['#minecraft:logs', 'minecraft:water_bucket'])
  make('leather_tar', 'minecraft:leather', ['2x minecraft:paper', 'minecraft:string', '#minecraft:coals'])
  make('glowstone_quartz', '2x minecraft:glowstone_dust', ['minecraft:redstone', 'minecraft:gold_nugget', 'minecraft:quartz'])
  make('dandelion_plain', 'minecraft:dandelion', ['2x minecraft:wheat_seeds', '2x minecraft:bone_meal'])
  make('acacia_red', '8x minecraft:acacia_log', ['8x #minecraft:logs', 'minecraft:red_dye'])
  make('cactus', 'minecraft:cactus', ['2x #minecraft:sand', 'minecraft:wheat_seeds', 'minecraft:bone_meal'])
  make('pumpkin_seeds', 'minecraft:pumpkin_seeds', ['2x minecraft:wheat_seeds', '2x minecraft:bone_meal', 'minecraft:gold_nugget'])
  make('honeycomb', 'minecraft:honeycomb', ['3x #minecraft:small_flowers', 'minecraft:string'])   // flower wax: bees only live on Kaitain
  make('brewing_stand', 'minecraft:brewing_stand', ['3x minecraft:copper_ingot', '3x minecraft:smooth_stone', 'minecraft:glass_bottle'])
  // Pigments: no flower, squid or cocoa in the desert
  make('black_dye', '2x minecraft:black_dye', ['#minecraft:coals'])
  make('red_dye', '2x minecraft:red_dye', ['minecraft:redstone'])
  make('brown_dye', '2x minecraft:brown_dye', ['minecraft:dead_bush'])
  make('yellow_dye', '4x minecraft:yellow_dye', [spice, 'minecraft:bone_meal'])
  // Old copper: clay stands in for wax, salts age it one step at a time
  let copper = ['minecraft:cut_copper', 'minecraft:waxed_cut_copper', 'minecraft:waxed_exposed_cut_copper', 'minecraft:waxed_weathered_cut_copper', 'minecraft:waxed_oxidized_cut_copper']
  for (let i = 1; i < copper.length; i++) make('patina_' + i, '8x ' + copper[i], ['8x ' + copper[i - 1], i == 1 ? 'minecraft:clay_ball' : 'minecraft:bone_meal'])
  // Glass blue like the eyes of spice eaters: no blue dye grows on Arrakis
  make('blue_glass', '8x minecraft:light_blue_stained_glass', ['8x minecraft:glass', spice])
  make('coarse_dirt', '4x minecraft:coarse_dirt', ['4x #minecraft:sand', 'minecraft:bone_meal'])
  smelt('quartz', 'minecraft:quartz', 'minecraft:diorite')
  smelt('leather', 'minecraft:leather', 'minecraft:rotten_flesh')
})
