// Camps of the six factions: they appear in the desert 60-120 blocks from a player.
// Five military camps (palisade, tents, banner, supply chest, 3-5 guards, a captain) and the
// Bene Gesserit chapter house (sisters who trade, no soldiers).
// A camp is friendly to its own House and its allies (DUNE_SIDES in dune_factions.js). Harkonnen and
// Corrino camps attack everyone else; Atreides, Fremen and smuggler camps only attack their enemies.
// Killing the captain breaks the camp: reward for every outsider who took part, and the remaining guards
// disperse. A camp attacked by several players calls for reinforcements.
// The guards are MineColonies camp raiders (they live without a colony).
// Test: /dune_camp [player] [faction]   (op, forces a camp near the player, no roll and no sand check)
//       /dune_camp_liste                (active camps)

const CAMP = {
  periode: 6000,      // attempt every 5 min, its chance is in dune_difficulty.js
  max: 4,             // simultaneous active camps
  duree: 144000,      // a camp is struck after 2 h of game time (if nobody is around)
  ecart: 250,         // minimum distance between two camps
  alerte: 150,        // radius of the "camp spotted" message
  aggro: 40,          // radius within which guards target a player
  partage: 96,        // the spoils go to every attacker within this distance of the camp
  renforts: 2,        // guards called for each attacker after the first
  renfortsMax: 6      // never more reinforcements than this
}

// sword / archer / chief: MineColonies entity types; loot and reward: [item, count]
const DUNE_CAMPS = {
  harkonnen: { color: 'red', sword: 'campbarbarian', archer: 'camparcherbarbarian', chief: 'campchiefbarbarian',
    blade: 'dune:lame_harkonnen', chiefBlade: 'dune:lame_kindjal', name: '{"text":"Harkonnen","color":"red"}', hp: 24, chiefHp: 60,
    floor: 'smooth_sandstone', wall: 'spruce_fence', post: 'spruce_log', light: 'lantern', tent: ['red_wool', 'red_terracotta', 'black_wool'],
    banner: 'white_banner[rotation=8]{patterns:[{pattern:"dune:maison_harkonnen_toile",color:"white"}]}',
    loot: [['dunemm:spice', 24], ['dune:solari', 20], ['minecraft:iron_ingot', 6], ['minecraft:golden_apple', 1], ['dune:fusil_pistolet_harkonnen', 1]],
    reward: [['dune:solari', 40], ['dunemm:spice', 24], ['dune:lame_kindjal', 1]] },
  corrino: { color: 'yellow', sword: 'campshieldmaiden', archer: 'campnorsemenarcher', chief: 'campnorsemenchief',
    blade: 'dune:lame_sardaukar', chiefBlade: 'dune:lame_sardaukar', name: '{"text":"Sardaukar","color":"yellow"}', hp: 30, chiefHp: 80,
    floor: 'smooth_stone', wall: 'cobbled_deepslate_wall', post: 'polished_deepslate', light: 'soul_lantern', tent: ['light_gray_wool', 'yellow_terracotta', 'gray_wool'],
    banner: 'white_banner[rotation=8]{patterns:[{pattern:"dune:maison_corrino_toile",color:"white"}]}',
    loot: [['dune:solari', 30], ['dunemm:plasteel_ingot', 4], ['minecraft:iron_ingot', 8], ['minecraft:golden_carrot', 8], ['dune:plasteel_sheet', 4]],
    reward: [['dune:solari', 60], ['dunemm:plasteel_ingot', 8], ['dune:lame_sardaukar', 1]] },
  atreides: { color: 'green', sword: 'campamazonspearman', archer: 'campamazon', chief: 'campamazonchief',
    blade: 'dune:lame_atreides', chiefBlade: 'dune:lame_atreides', name: '{"text":"Atreides","color":"green"}', hp: 26, chiefHp: 60,
    floor: 'cut_sandstone', wall: 'oak_fence', post: 'stripped_oak_log', light: 'lantern', tent: ['green_wool', 'white_wool', 'green_terracotta'],
    banner: 'white_banner[rotation=8]{patterns:[{pattern:"dune:maison_atreides_toile",color:"white"}]}',
    loot: [['dune:literjon', 1], ['dunemm:plasteel_ingot', 4], ['minecraft:iron_ingot', 6], ['minecraft:bread', 12], ['dune:solari', 10]],
    reward: [['dune:solari', 30], ['dunemm:plasteel_ingot', 6], ['dune:lame_atreides', 1]] },
  fremen: { color: 'gold', sword: 'campmummy', archer: 'camparchermummy', chief: 'camppharao',
    blade: 'dune:lame_crys', chiefBlade: 'dune:lame_crys', name: '{"text":"Fedaykin","color":"gold"}', hp: 26, chiefHp: 60,
    floor: 'sandstone', wall: 'sandstone_wall', post: 'chiseled_sandstone', light: 'lantern', tent: ['brown_wool', 'terracotta', 'yellow_terracotta'],
    banner: 'white_banner[rotation=8]{patterns:[{pattern:"dune:maison_fremen_toile",color:"white"}]}',
    loot: [['dune:literjon', 2], ['dunemm:spice', 16], ['minecraft:cactus', 8], ['dunemm:mesquite_sapling', 2], ['dunemm:plastic_fibers', 8]],
    reward: [['dunemm:spice', 32], ['dune:literjon', 2], ['dune:lame_crys', 1]] },
  smugglers: { color: 'dark_aqua', sword: 'camppirate', archer: 'camparcherpirate', chief: 'campchiefpirate',
    blade: 'dune:lame_contrebande', chiefBlade: 'dune:lame_contrebande', name: '{"translate":"dune.npc.smuggler","color":"dark_aqua"}', hp: 24, chiefHp: 60,
    floor: 'coarse_dirt', wall: 'dark_oak_fence', post: 'stripped_dark_oak_log', light: 'lantern', tent: ['brown_wool', 'cyan_terracotta', 'gray_wool'],
    banner: 'white_banner[rotation=8]{patterns:[{pattern:"dune:maison_contrebande_toile",color:"white"}]}',
    loot: [['dune:solari', 30], ['create:brass_ingot', 6], ['create:zinc_ingot', 8], ['minecraft:copper_ingot', 16], ['minecraft:andesite', 32]],
    reward: [['dune:solari', 70], ['create:brass_ingot', 12], ['dune:fusil_maula', 1]] },
  bene_gesserit: { color: 'light_purple', chapter: true,
    loot: [['minecraft:honey_bottle', 4], ['minecraft:book', 6], ['minecraft:golden_apple', 1], ['dune:literjon', 1]] }
}
// Off-world supplies found in every military chest (nothing of this exists under the sand)
const DUNE_CAMP_SUPPLIES = [['minecraft:andesite', 24], ['create:zinc_ingot', 6], ['minecraft:copper_ingot', 12],
  ['minecraft:iron_ingot', 6], ['dunemm:plastic_fibers', 6], ['minecraft:cactus', 4], ['dunemm:mesquite_planks', 24]]

// Look of a camp fighter: the name carries a marker that the dune-pillards client mod reads to draw the House's own people
// (without it Fremen would be Egyptian mummies and Atreides amazons). Harkonnen and Sardaukar are already dressed.
const CAMP_LOOK = { fremen: ['fremen', 'knight', 'noble'], atreides: ['atreides', 'knight', 'knight'], smugglers: ['contrebande', 'citizen', 'noble'] }
const campLook = (f, job) => {
  const l = CAMP_LOOK[f]
  return l ? `,"insertion":"dune:${l[0]}/${job == 'archer' ? 'archer' : job == 'chief' ? l[2] : l[1]}"` : ''
}

const attribut = (id, v) => `{id:"${id}",base:${v}d}`
const campTags = (f, tags) => `"dune_camp","camp_${f}"${f == 'harkonnen' ? ',"harkonnen"' : ''}${tags}`
const garde = (f, pos, tags, tireur) => {
  const k = DUNE_CAMPS[f]
  return `summon minecolonies:${tireur ? k.archer : k.sword} ${pos} ` +
    `{CustomName:'${k.name.slice(0, -1)}${campLook(f, tireur ? 'archer' : 'sword')}}',Tags:[${campTags(f, tags)}],PersistenceRequired:1b,` +
    `HandItems:[{id:"${tireur ? 'minecraft:bow' : k.blade}",count:1},{}],HandDropChances:[0f,0f],Health:${k.hp}f,` +
    `attributes:[${attribut('minecraft:generic.max_health', k.hp)},${attribut('minecraft:generic.armor', 6)},${attribut('minecolonies:mc_mob_damage', 4)}]}`
}
// The imperial guards dress for the world they stand on: court dress on Kaitain, sealed suit on Salusa (tools/sardaukar_tenues.py)
const SARDAUKAR_LOOK = { 'dune:kaitain': 'kaitainguard', 'dune:salusa_secundus': 'salusaguard' }
const sardaukar = (commande, p) => {
  const job = SARDAUKAR_LOOK[String(p.level.dimension)]
  return job ? commande.replace(`}',Tags:`, `,"insertion":"dune:corrino/${job}"}',Tags:`) : commande
}
// The captain: a small boss, bigger, tougher, hard to knock back
const capitaine = (f, pos, tags) => {
  const k = DUNE_CAMPS[f]
  return `summon minecolonies:${k.chief} ${pos} ` +
    `{CustomName:'{"translate":"dune.npc.${f}_captain","color":"${k.color}","bold":true${campLook(f, 'chief')}}',` +
    `Tags:[${campTags(f, ',"dune_capitaine"' + (f == 'harkonnen' ? ',"harkonnen_capitaine"' : '') + tags)}],PersistenceRequired:1b,` +
    `HandItems:[{id:"${k.chiefBlade}",count:1},{}],HandDropChances:[0f,0f],Health:${k.chiefHp}f,` +
    `attributes:[${attribut('minecraft:generic.max_health', k.chiefHp)},${attribut('minecraft:generic.armor', 14)},` +
    `${attribut('minecraft:generic.knockback_resistance', 0.6)},${attribut('minecraft:generic.scale', 1.15)},${attribut('minecolonies:mc_mob_damage', 6)}]}`
}

const getCamps = s => {
  const raw = String(s.persistentData.getString('dune_camps') || '')
  try { return raw ? JSON.parse(raw) : [] } catch (err) { return [] }
}
const setCamps = (s, l) => s.persistentData.putString('dune_camps', JSON.stringify(l))
// Camps whose survivors must leave (captain dead or camp struck). Their guards are removed once loaded.
const campsFinis = s => String(s.persistentData.getString('dune_camps_finis') || '').split(',').filter(x => x != '')
const finirCamp = (s, id) => {
  const l = campsFinis(s)
  if (l.indexOf(id) < 0) l.push(id)
  s.persistentData.putString('dune_camps_finis', l.slice(-300).join(','))
  setCamps(s, getCamps(s).filter(c => c.id != id))
}
// Game time survives restarts (tickCount does not)
const campNow = s => Number(s.overworld().time)
const joueurs = s => { const l = []; s.players.forEach(p => l.push(p)); return l }
const campOccupe = (s, c) => joueurs(s).some(q => String(q.level.dimension) == c.dim && Math.hypot(q.x - c.x, q.z - c.z) < CAMP.alerte)
// Active camps; the ones past their time are struck. Records of older versions (no g) are dropped.
const actifs = s => {
  const now = campNow(s)
  getCamps(s).filter(c => c.g != null && now - c.g >= CAMP.duree && !campOccupe(s, c)).forEach(c => finirCamp(s, c.id))
  const l = getCamps(s).filter(c => c.g != null)
  setCamps(s, l)
  return l
}
// Is the ground there sand? (block tags read directly: runCommandSilent gives no usable result)
const surSable = (level, x, z) => {
  for (let y = 200; y > 20; y--) {
    let id = String(level.getBlock(x, y, z).id)
    if (id == 'minecraft:air' || id == 'minecraft:cave_air') continue
    return id.includes('sand') && !id.includes('sandworm')
  }
  return false
}
const campIdDe = ent => {
  let id = ''
  ent.tags.forEach(t => { const n = String(t); if (n.indexOf('dune_camp_') == 0) id = n.substring(10) })
  return id
}
const aAttaque = (ent, p) => { const m = ent.getLastHurtByMob(); return m != null && m.isPlayer() && m.username == p.username }
// Everyone who struck this camp and is still around, whoever lands the last blow
const campAssaillants = (s, c) => joueurs(s).filter(q => !q.isSpectator() && String(q.level.dimension) == c.dim &&
  Math.hypot(q.x - c.x, q.z - c.z) <= CAMP.partage && (c.rancune || []).indexOf(String(q.username)) >= 0 &&
  !duneIsFriend(getFaction(q), c.f))
const directionKey = (dx, dz) => 'dir.' + ((Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) + 8) % 8)
const direction = (dx, dz) => TR(directionKey(dx, dz))

// Does the camp of faction f treat this player as an enemy? rancune = players who struck that camp.
const campHostile = (p, f, rancune) => {
  const mine = getFaction(p)
  if (duneIsFriend(mine, f)) return false
  if (f == 'harkonnen' || f == 'corrino') return true
  return DUNE_SIDES[f].enemies.indexOf(mine) >= 0 || getRep(p, f) <= -20 || rancune.indexOf(String(p.username)) >= 0
}
// The guards of a city (dune_post) let in whoever the city deals with: anyone but an enemy House or a known enemy.
// The Sardaukar of the banquet hall (dune_host) receive guests: they only answer whoever strikes them (aAttaque).
// Those of a founding mission strike whoever comes (dune_fnd_foe, dune_found_houses.js).
const mobHostile = (ent, p, f, rancune) => ent.tags.contains('dune_fnd_foe') ? true : ent.tags.contains('dune_host') ? false : ent.tags.contains('dune_post')
  ? DUNE_SIDES[f].enemies.indexOf(getFaction(p)) >= 0 || getRep(p, f) <= -20
  : campHostile(p, f, rancune)
const rancuneDe = (s, id) => { const c = getCamps(s).find(k => k.id == id); return c && c.rancune ? c.rancune : [] }

// Chest content as /setblock NBT
const coffre = items => 'chest[facing=north]{Items:[' +
  items.map((o, i) => `{Slot:${i * 2}b,id:"${o[0]}",count:${o[0] == 'dune:literjon' || o[1] == 1 ? o[1] : Math.max(1, Math.round(o[1] * (0.6 + Math.random() * 0.8)))}}`).join(',') + ']}'

// Commands are relative to the centre placed on the surface: nothing may cover the centre column
// before the last command, or the surface (and everything after it) would move up.
const CampHeightmap = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
const campCommandes = (s, dim, x, z) => {
  const at = `execute in ${dim} positioned ${x} 320 ${z} positioned over motion_blocking_no_leaves run `
  return c => s.runCommandSilent(at + c)
}
// Four walls ("fill hollow" on 2 layers would fill the inside too)
const campMurs = (r, a, b, c, d, y1, y2, bloc) => {
  r(`fill ~${a} ~${y1} ~${b} ~${c} ~${y2} ~${b} ${bloc}`)
  r(`fill ~${a} ~${y1} ~${d} ~${c} ~${y2} ~${d} ${bloc}`)
  r(`fill ~${a} ~${y1} ~${b} ~${a} ~${y2} ~${d} ${bloc}`)
  r(`fill ~${c} ~${y1} ~${b} ~${c} ~${y2} ~${d} ${bloc}`)
}

// Ground under the platform where the terrain drops: each layer a little wider, so no edge floats
const CAMP_SOIL = { 'dune:arrakis': 'sandstone', 'dune:caladan': 'dirt', 'dune:giedi_prime': 'blackstone', 'dune:kaitain': 'stone', 'dune:salusa_secundus': 'cobbled_deepslate', 'dune:wallach_ix': 'stone' }
const campSocle = (r, dim) => {
  for (let i = 2; i <= 9; i++) {
    let l = 7 + Math.floor((i - 1) / 2)
    r(`fill ~-${l} ~-${i} ~-${l} ~${l} ~-${i} ~${l} ${CAMP_SOIL[dim] || 'stone'} replace #minecraft:air`)
  }
}

const construireCamp = (s, dim, x, z, id, f) => {
  const k = DUNE_CAMPS[f], r = campCommandes(s, dim, x, z)
  r('fill ~-8 ~ ~-8 ~8 ~6 ~8 air')
  r(`fill ~-7 ~-1 ~-7 ~7 ~-1 ~7 ${k.floor}`)
  campSocle(r, dim)
  campMurs(r, -7, -7, 7, 7, 0, 0, k.wall)                 // palisade
  r('fill ~-1 ~ ~-7 ~1 ~ ~-7 air')                        // north entrance
  ;[[-7, -7], [7, -7], [-7, 7], [7, 7]].forEach(([a, b]) => {
    r(`fill ~${a} ~ ~${b} ~${a} ~2 ~${b} ${k.post}`)
    r(`setblock ~${a} ~3 ~${b} ${k.light}`)
  })
  // tents: [x1, z1, x2, z2, walls, roof, opening(x,z)]
  ;[[-6, -5, -2, -1, k.tent[0], k.tent[1], -4, -1],
    [2, -5, 6, -1, k.tent[2], k.tent[1], 4, -1],
    [2, 2, 6, 6, k.tent[1], k.tent[2], 4, 2]].forEach(([a, b, c, d, mur, toit, ox, oz]) => {
    campMurs(r, a, b, c, d, 0, 1, mur)
    r(`fill ~${a} ~2 ~${b} ~${c} ~2 ~${d} ${toit}`)
    r(`fill ~${a + 1} ~3 ~${b + 1} ~${c - 1} ~3 ~${d - 1} ${toit}`)
    r(`fill ~${ox} ~ ~${oz} ~${ox} ~1 ~${oz} air`)
  })
  // what makes each camp recognisable from afar
  if (f == 'harkonnen') ['~-6 ~ ~2', '~-6 ~ ~3'].forEach(q => r(`setblock ${q} blast_furnace`))
  if (f == 'corrino') { r('fill ~-6 ~ ~2 ~-6 ~4 ~2 polished_deepslate_wall'); r('setblock ~-6 ~5 ~2 gold_block'); r('setblock ~-2 ~ ~-7 chiseled_deepslate'); r('setblock ~2 ~ ~-7 chiseled_deepslate') }
  if (f == 'atreides') { r('setblock ~-6 ~ ~2 water_cauldron[level=3]'); r('setblock ~-6 ~ ~3 composter'); r('setblock ~-2 ~1 ~-7 green_carpet'); r('setblock ~2 ~1 ~-7 green_carpet') }
  if (f == 'fremen') { r('fill ~-6 ~ ~1 ~-6 ~ ~3 water_cauldron[level=3]'); r('setblock ~-4 ~ ~2 loom') }
  if (f == 'smugglers') { r('fill ~-6 ~ ~1 ~-6 ~1 ~3 barrel'); r('setblock ~-5 ~ ~1 barrel'); r('setblock ~-4 ~ ~3 cartography_table') }
  r(`setblock ~-5 ~ ~5 ${k.banner}`)
  r('setblock ~-3 ~ ~5 barrel')
  const supplies = DUNE_CAMP_SUPPLIES.slice().sort(() => Math.random() - 0.5).slice(0, 4)
  r('setblock ~4 ~ ~4 ' + coffre(k.loot.concat(supplies)))
  // garrison
  const n = 3 + Math.floor(Math.random() * 3)
  const pos = [[-4, -3], [4, -3], [-2, 2], [0, -5], [2, 1]]
  const tag = `,"dune_camp_${id}"`
  for (let i = 0; i < n; i++) r(garde(f, `~${pos[i][0]} ~ ~${pos[i][1]}`, tag, i % 3 != 2))
  r(capitaine(f, '~4 ~ ~5', tag))
  r('setblock ~ ~ ~ campfire')   // last: it raises the surface every command starts from
}

// Bene Gesserit chapter house: a small closed hall south of a courtyard, three sisters, no soldiers
const DUNE_SOEURS_OFFRES = [['dunemm:spice', 4, 'dune:literjon', 1], ['dunemm:spice', 6, 'minecraft:golden_apple', 1],
  ['dune:solari', 8, 'minecraft:experience_bottle', 8], ['dune:solari', 4, 'minecraft:honey_bottle', 3], ['dunemm:spice', 3, 'minecraft:book', 4]]
  .map(o => `{buy:{id:"${o[0]}",count:${o[1]}},sell:{id:"${o[2]}",count:${o[3]}},maxUses:16,rewardExp:0b}`).join(',')
const soeur = (pos, mere, tag) => `summon minecraft:villager ${pos} {CustomName:'{"translate":"dune.npc.${mere ? 'reverend_mother' : 'sister'}","color":"light_purple","insertion":"dune:benegesserit/${mere ? 'noble' : 'citizen'}"}',` +
  `Tags:["bene_gesserit"${mere ? ',"dune_capitaine"' : ''},${tag}],PersistenceRequired:1b,Xp:250,` +
  `VillagerData:{profession:"minecraft:cleric",type:"minecraft:desert",level:5}${mere ? `,Offers:{Recipes:[${DUNE_SOEURS_OFFRES}]}` : ''}}`

const construireChapitre = (s, dim, x, z, id) => {
  const k = DUNE_CAMPS.bene_gesserit, r = campCommandes(s, dim, x, z)
  r('fill ~-7 ~ ~-7 ~7 ~7 ~8 air')
  r('fill ~-6 ~-1 ~-6 ~6 ~-1 ~7 polished_andesite')
  campSocle(r, dim)
  campMurs(r, -5, 1, 5, 7, 0, 3, 'deepslate_bricks')
  r('fill ~-5 ~4 ~1 ~5 ~4 ~7 deepslate_tiles')
  r('fill ~-3 ~5 ~3 ~3 ~5 ~5 deepslate_tile_slab')
  r('fill ~-4 ~ ~2 ~4 ~ ~6 purple_carpet')
  r('setblock ~ ~ ~1 dark_oak_fence_gate[facing=south]'); r('setblock ~ ~1 ~1 air')
  ;[-3, 3].forEach(a => r(`fill ~${a} ~1 ~1 ~${a} ~2 ~1 purple_stained_glass_pane`))
  r('fill ~-4 ~ ~6 ~-2 ~2 ~6 bookshelf')
  r('fill ~2 ~ ~6 ~4 ~2 ~6 bookshelf')
  r('setblock ~ ~ ~6 lectern[facing=north]')
  ;[[-4, 2], [4, 2]].forEach(([a, b]) => r(`setblock ~${a} ~ ~${b} lantern`))
  r('setblock ~4 ~ ~4 ' + coffre(k.loot))
  ;[-4, 4].forEach(a => {
    r(`fill ~${a} ~ ~-4 ~${a} ~2 ~-4 deepslate_brick_wall`)
    r(`setblock ~${a} ~3 ~-4 soul_lantern`)
  })
  r('setblock ~-2 ~ ~-2 purple_banner[rotation=8]{patterns:[{pattern:"minecraft:circle",color:"black"}]}')
  r('setblock ~2 ~ ~-2 purple_banner[rotation=8]{patterns:[{pattern:"minecraft:circle",color:"black"}]}')
  const tag = `"dune_camp_${id}"`
  r(soeur('~ ~ ~5', true, tag))
  r(soeur('~-3 ~ ~4', false, tag))
  r(soeur('~3 ~ ~3', false, tag))
  r('setblock ~ ~ ~ water_cauldron[level=3]')   // last, see campCommandes
}

// Reinforcements: they come out between the tents. Centre column = the campfire, one block higher.
const campRenforts = (s, c) => {
  const r = campCommandes(s, c.dim, c.x, c.z)
  const pos = [[-2, 2], [2, 1], [0, 3], [-2, -2], [2, -2], [0, -3]]
  const deja = c.renforts || 0
  const n = Math.min(CAMP.renforts, CAMP.renfortsMax - deja)
  for (let i = 0; i < n; i++) r(garde(c.f, `~${pos[deja + i][0]} ~ ~${pos[deja + i][1]}`, `,"dune_camp_${c.id}"`, i % 2 == 1))
  return deja + Math.max(0, n)
}

// Which faction shows up: the player's own House a little more often, so its camps can be found
const campAuHasard = p => {
  const mine = getFaction(p), sac = []
  Object.keys(DUNE_CAMPS).forEach(f => { sac.push(f); if (f == mine) sac.push(f, f); if (f == 'harkonnen') sac.push(f) })
  // on Arrakis, the more fields a House holds in the war, the more of its camps
  if (String(p.level.dimension) == 'dune:arrakis') Object.values(warGet(p.server).own).forEach(f => { if (DUNE_CAMPS[f]) sac.push(f) })
  return sac[Math.floor(Math.random() * sac.length)]
}

// Height difference under the camp, on a 5 x 5 grid
const campRelief = (level, x, z) => {
  let bas = 999, haut = -999
  for (let i = -8; i <= 8; i += 4) for (let j = -8; j <= 8; j += 4) {
    let y = Number(level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x + i, z + j))
    if (y < bas) bas = y
    if (y > haut) haut = y
  }
  return haut - bas
}
// The flattest of 12 random spots 60 to 120 blocks away
const campPlat = p => {
  let mieux = null, relief = 999
  for (let n = 0; n < 12; n++) {
    let a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 60
    let x = Math.floor(p.x + Math.cos(a) * d), z = Math.floor(p.z + Math.sin(a) * d)
    let h = campRelief(p.level, x, z)
    if (h < relief) { relief = h; mieux = [x, z] }
  }
  return mieux
}

// One attempt at a random spot. Kept apart from the loop: Rhino refuses a const declared twice in a loop body.
const essayerCamp = (p, force, camps, f) => {
  const s = p.server
  const dim = String(p.level.dimension)
  const lieu = campPlat(p), x = lieu[0], z = lieu[1]
  if (!force && camps.some(c => c.dim == dim && Math.hypot(c.x - x, c.z - z) < CAMP.ecart)) return null
  // no other player nearby
  if (joueurs(s).some(q => String(q.level.dimension) == dim && Math.hypot(q.x - x, q.z - z) < 55)) return null
  if (!force && !surSable(p.level, x, z)) return null
  if (dim == LAND_DIM && landNear(s, x, z, 48)) return null
  if (dim == LAND_DIM && typeof landsHolds == 'function' && landsHolds(s, x, z, 80)) return null
  if (dim == LAND_DIM && typeof sgeHolds == 'function' && sgeHolds(s, x, z, 80)) return null
  const id = String(campNow(s)) + '_' + Math.floor(Math.random() * 1000)
  if (DUNE_CAMPS[f].chapter) construireChapitre(s, dim, x, z, id)
  else construireCamp(s, dim, x, z, id, f)
  camps.push({ id: id, f: f, dim: dim, x: x, z: z, g: campNow(s), rancune: [] })
  setCamps(s, camps)
  console.info(`[dune_camps] ${f} camp ${id} in ${dim} ${x} ${z}`)
  return { x: x, z: z, f: f }
}

// Tries to place a camp around the player. force = ignores the sand check. f = faction or null (random).
const lancerCamp = (p, force, f) => {
  const camps = actifs(p.server)
  if (!force && camps.length >= CAMP.max) return null
  const qui = f || campAuHasard(p)
  let lieu = null
  for (let essai = 0; essai < 8 && !lieu; essai++) lieu = essayerCamp(p, force, camps, qui)
  return lieu
}

// Periodic spawning
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % CAMP.periode != 0) return
  // one draw: first against the most any tale gives, then against the tale of the team it falls on (dune_teller.js)
  const told = typeof tlrCamp == 'function', roll = Math.random(), chance = difficulty(s).camp
  if (roll > chance * (told ? tlrMost(s) : 1)) return
  const ps = joueurs(s).filter(p => !p.isSpectator() && !p.isCreative())
  if (ps.length == 0) return
  const p = fairPick(ps, 'camp', q => houseTraits(q).camp)
  if (told && roll > chance * tlrCamp(s, p)) return
  if (houseSkill(p, 'camp') && Math.random() < 0.4) return // skill of the House: this camp settles nowhere
  lancerCamp(p, false, null)
})

// Proximity message, survivors leaving broken camps, friend or foe
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 40 != 0) return
  const camps = s.tickCount % 200 == 0 ? actifs(s) : null
  const finis = campsFinis(s)
  s.players.forEach(p => {
    const dim = String(p.level.dimension)
    const partants = []
    p.level.getEntities().forEach(ent => {
      const id = campIdDe(ent)
      if (id != '' && finis.indexOf(id) >= 0) { partants.push(ent); return }
      if (ent.tags.contains('dune_camp') && ent.isAlive() && ent.getThreatTable) {
        // MineColonies raiders hunt villagers: ours leave the locals alone
        let proie = ent.getThreatTable().getTargetMob()
        if (proie && String(proie.type) == 'minecraft:villager') ent.getThreatTable().removeCurrentTarget()
      }
      if (p.isSpectator() || !ent.tags.contains('dune_camp') || !ent.isAlive() || ent.distanceTo(p) > CAMP.aggro) return
      if (!ent.getThreatTable) return
      const hostile = mobHostile(ent, p, duneCampOf(ent), id == '' ? [] : rancuneDe(s, id))
      if (hostile && p.isCreative()) return
      const menaces = ent.getThreatTable()
      const cible = menaces.getTargetMob()
      if (!hostile) {
        if (cible && cible.isPlayer() && cible.username == p.username && !aAttaque(ent, p)) menaces.removeCurrentTarget()
      } else if (!cible || !cible.isAlive()) menaces.addThreat(p, 5)
    })
    partants.forEach(ent => ent.discard())
    if (p.isSpectator() || !p.isAlive() || !camps) return
    // every camp already announced to this player, so that two camps in range do not alternate for ever
    const vus = String(p.persistentData.getString('camp_vu')).split(',').filter(v => camps.some(c => c.id == v))
    camps.forEach(c => {
      if (c.dim != dim) return
      const d = Math.hypot(c.x - p.x, c.z - p.z)
      if (d > CAMP.alerte || vus.some(v => v == c.id)) return
      vus.push(String(c.id))
      p.persistentData.putString('camp_vu', vus.join(','))
      const hostile = campHostile(p, c.f, c.rancune || [])
      p.tell(TR('camp.spotted', TR('faction.' + c.f), Math.round(d), direction(c.x - p.x, c.z - p.z)).color(DUNE_CAMPS[c.f].color))
      if (hostile) s.runCommandSilent(`execute as ${p.username} at @s run playsound minecraft:event.raid.horn hostile @s ~ ~ ~ 0.6 1`)
    })
  })
})

// A camp does not hurt its friends; striking an outsider-tolerant camp turns that camp against the player.
EntityEvents.beforeHurt(e => {
  const cible = e.entity
  const tireur = e.source.actual
  if (!tireur) return
  if (cible.isPlayer()) {
    if (!tireur.tags.contains('dune_camp')) return
    let id = campIdDe(tireur)
    if (!mobHostile(tireur, cible, duneCampOf(tireur), id == '' ? [] : rancuneDe(cible.server, id)) && !aAttaque(tireur, cible)) e.cancel()
    return
  }
  if (String(cible.type) == 'minecraft:villager' && tireur.tags.contains('dune_camp')) { e.cancel(); return }
  if (!tireur.isPlayer() || !cible.tags.contains('dune_camp')) return
  const camp = campIdDe(cible)
  if (camp == '' || duneIsFriend(getFaction(tireur), duneCampOf(cible))) return
  const l = getCamps(tireur.server), c = l.find(k => k.id == camp)
  if (!c) return
  if (!c.rancune) c.rancune = []
  if (c.rancune.indexOf(String(tireur.username)) >= 0) return
  c.rancune.push(String(tireur.username))
  // a second attacker, then a third: the camp calls for help
  const avant = c.renforts || 0
  if (!DUNE_CAMPS[c.f].chapter && campAssaillants(tireur.server, c).length > 1) c.renforts = campRenforts(tireur.server, c)
  setCamps(tireur.server, l)
  if ((c.renforts || 0) > avant)
    campAssaillants(tireur.server, c).forEach(q => q.tell(TR('camp.reinforced', TR('faction.' + c.f)).color(DUNE_CAMPS[c.f].color)))
})

// Custom tasks of chapter c08 (tools/build_quests.py)
const CAMP_TASKS = { broken: '3FE0805E7BE35489', visited: '6FBB05D4B720D00B' }

// The captain falls (or the Reverend Mother), or is taken alive (dune_officers.js): the camp is broken
function campBroken(ent, p) {
  if (!ent.tags.contains('dune_capitaine')) return
  const id = campIdDe(ent)
  if (id == '') return                              // captains of the generated sites; the Warden pays in dune_boss.js
  const s = ent.server
  if (campsFinis(s).indexOf(id) >= 0) return
  const camp = getCamps(s).find(c => c.id == id)     // read before the camp is struck off the list
  finirCamp(s, id)
  if (ent.tags.contains('bene_gesserit')) return
  const f = duneCampOf(ent)
  const gagnants = camp ? campAssaillants(s, camp) : []
  // no spoils for turning on your own
  if (p && !duneIsFriend(getFaction(p), f) && !gagnants.some(q => q.username == p.username)) gagnants.push(p)
  gagnants.forEach(q => {
    const mine = getFaction(q)
    DUNE_CAMPS[f].reward.forEach(o => dvGive(s, q, o[0], o[1], 'camps'))
    s.runCommandSilent(`xp add ${q.username} 5 levels`)
    s.runCommandSilent(`ftbquests change_progress ${q.username} complete ${CAMP_TASKS.broken}`)
    if (mine != '' && DUNE_SIDES[f].enemies.indexOf(mine) >= 0) { let m = {}; m[mine] = 5; addReps(q, m, 'camp_destroyed') }
    if (mine != '' && DUNE_SIDES[f].enemies.indexOf(mine) >= 0 && typeof rnkDeed == 'function') rnkDeed(q) // dune_ranks.js
    q.tell(TR('camp.broken', TR('faction.' + f)).color('gold'))
    musicMoment(q, 'victory')
  })
}
EntityEvents.death(e => campBroken(e.entity, e.source.player))

// Friends of a camp: the captain (or the Reverend Mother) hands out rations once per camp
ItemEvents.entityInteracted(e => {
  const ent = e.target, p = e.entity
  if (String(e.hand) != 'MAIN_HAND' || !ent.tags.contains('dune_capitaine') || ent.tags.contains('dune_prisoner')) return
  const id = campIdDe(ent)
  if (id == '') return
  const soeurs = ent.tags.contains('bene_gesserit')
  const f = soeurs ? 'bene_gesserit' : duneCampOf(ent)
  if (soeurs ? getRep(p, f) < 0 : campHostile(p, f, rancuneDe(p.server, id))) return
  if (!soeurs && !duneIsFriend(getFaction(p), f)) return
  const deja = String(p.persistentData.getString('camp_rations') || '').split(',')
  if (deja.indexOf(id) >= 0) return
  deja.push(id)
  p.persistentData.putString('camp_rations', deja.slice(-50).join(','))
  const s = p.server
  ;[['minecraft:bread', 8], ['dune:literjon', 1], ['dune:solari', 6]].forEach(o => dvGive(s, p, o[0], o[1], 'camps'))
  if (soeurs) s.runCommandSilent(`effect give ${p.username} minecraft:regeneration 30 1`)
  s.runCommandSilent(`ftbquests change_progress ${p.username} complete ${CAMP_TASKS.visited}`)
  p.tell(TR(soeurs ? 'camp.blessing' : 'camp.rations').color(DUNE_CAMPS[f].color))
})

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const go = (c, p, f) => {
    const r = lancerCamp(p, true, f)
    c.source.sendSystemMessage((r ? TR('camp.admin_made', TR('faction.' + r.f), r.x, r.z) : TR('camp.admin_fail')))
    return r ? 1 : 0
  }
  const cible = C.argument('joueur', A.PLAYER.create(e)).executes(c => go(c, A.PLAYER.getResult(c, 'joueur'), null))
  Object.keys(DUNE_CAMPS).forEach(f => cible.then(C.literal(f).executes(c => go(c, A.PLAYER.getResult(c, 'joueur'), f))))
  e.register(C.literal('dune_camp').requires(s => s.hasPermission(2))
    .executes(c => go(c, c.source.playerOrException, null))
    .then(cible))
  e.register(C.literal('dune_camp_liste').requires(s => s.hasPermission(2))
    .executes(c => {
      const l = actifs(c.source.server)
      c.source.sendSystemMessage((l.length ? Text.of(l.map(k => `${k.f} ${k.id} ${k.dim} ${k.x} ${k.z}`).join('\n')) : TR('camp.admin_none')))
      return l.length
    }))
})

// Worldgen structures (sietch, fortress): the "dune_spawn" markers become NPCs when a player approaches.
// The insertion is the marker read by PnjRenderer (dune_pillards): without it a villager has no relief outfit (rule in docs/HOUSE_STYLE.md)
const FREM = prof => `summon minecraft:villager ~ ~ ~ {CustomName:'{"translate":"dune.faction.fremen","color":"gold","insertion":"dune:fremen/citizen"}',Tags:["fremen"],PersistenceRequired:1b,` +
  `VillagerData:{profession:"minecraft:${prof}",type:"minecraft:desert",level:3}}`
// Caladan fisherfolk: they sell what the sea gives, for solaris (level 5 so that no vanilla trade is ever added)
const CAMP_PECHEUR = 'summon minecraft:villager ~ ~ ~ {CustomName:\'{"translate":"dune.npc.caladan_fisher","insertion":"dune:atreides/fisherman"}\',Tags:["caladan"],PersistenceRequired:1b,' +
  'VillagerData:{profession:"minecraft:fisherman",type:"minecraft:taiga",level:5},Offers:{Recipes:[' +
  [['minecraft:cooked_cod', 6, 3], ['minecraft:cooked_salmon', 4, 3], ['minecraft:dried_kelp', 12, 2], ['minecraft:fishing_rod', 1, 8]]
    .map(o => `{buy:{id:"dune:solari",count:${o[2]}},sell:{id:"${o[0]}",count:${o[1]}},maxUses:16,rewardExp:0b}`).join(',') + ']}}'
// marker tag -> message and colour, for the sites of the other planets
const CAMP_SITES = [['caladan_hameau', 'hamlet', 'aqua'], ['caladan_fort', 'keep', 'aqua'], ['giedi_usine', 'factory', 'red'], ['kaitain_pavillon', 'pavilion', 'gold'],
  ['alia_temple', 'temple', 'gold'], ['fremen_ruins', 'ruins', 'gold'], ['jacurutu', 'fb.jacurutu.seen', 'gold'], ['imperial_keep', 'imperial_keep', 'gold'], ['veterans_district', 'veterans', 'gold'], ['oath_field', 'oath_field', 'gold'], ['terraformer', 'terraformer', 'green'], ['smugglers_hollow', 'smb.seen', 'dark_aqua'], ['guild_house', 'guild_house', 'gold'], ['giedi_arene', 'arena', 'red'], ['kaitain_theatre', 'theatre', 'gold'], ['kaitain_banquet', 'banquet', 'gold'],
  ['salusa_parade', 'parade', 'gold'], ['salusa_prison', 'prison', 'red'], ['wallach_school', 'school', 'light_purple'], ['wallach_domes', 'domes', 'light_purple'],
  ['harkonnen_moissonneuse', 'harvester', 'red'], ['smuggler_harvester', 'smuggler_harvester', 'dark_aqua'],
  ['atreides_thopter', 'thopter_atreides', 'green'], ['harkonnen_thopter', 'thopter_harkonnen', 'red'], ['smuggler_thopter', 'thopter_smugglers', 'dark_aqua']]
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 40 != 20) return
  s.players.forEach(p => {
    const at = `execute at ${p.username} as @e[type=marker,distance=..48,tag=`
    if (!resultat(s, `${at}dune_spawn,limit=1] if entity @s`)) return
    let sietch = sietchStaff(s, p)   // the people of a sietch (dune_sietch.js)
    let city = cityStaff(s, p)       // Arrakeen or Carthag (dune_arrakeen.js)
    rsdStaff(s, at)                   // the Residency's gardener (dune_rsd.js)
    s.runCommandSilent(`${at}harkonnen_g] at @s run ${garde('harkonnen', '~ ~ ~', '', Math.random() < 0.7)}`)
    s.runCommandSilent(`${at}harkonnen_capitaine] at @s run ${wardenSummon('~ ~ ~')}`)
    s.runCommandSilent(`${at}harkonnen_chef] at @s run ${capitaine('harkonnen', '~ ~ ~', '')}`)
    s.runCommandSilent(`${at}atreides_patrol] at @s run ${garde('atreides', '~ ~ ~', '', Math.random() < 0.5)}`)
    s.runCommandSilent(`${at}smuggler_g] at @s run ${garde('smugglers', '~ ~ ~', '', Math.random() < 0.6)}`)
    s.runCommandSilent(`${at}smuggler_chief] at @s run ${capitaine('smugglers', '~ ~ ~', '')}`)
    let hall = 'entity @e[type=marker,tag=banquet_table,distance=..48]'
    s.runCommandSilent(`${at}corrino_g] at @s if ${hall} run ${sardaukar(garde('corrino', '~ ~ ~', ',"dune_host"', false), p)}`)
    s.runCommandSilent(`${at}corrino_g] at @s unless ${hall} run ${sardaukar(garde('corrino', '~ ~ ~', '', false), p)}`)
    s.runCommandSilent(`${at}alia_g] at @s run ${garde('fremen', '~ ~ ~', '', Math.random() < 0.4)}`)
    s.runCommandSilent(`${at}ruins_g] at @s run ${garde('fremen', '~ ~ ~', '', Math.random() < 0.3)}`)
    s.runCommandSilent(`${at}keep_g] at @s run ${garde('fremen', '~ ~ ~', '', Math.random() < 0.3)}`)
    s.runCommandSilent(`${at}veteran] at @s run ${garde('fremen', '~ ~ ~', '', Math.random() < 0.2)}`)
    s.runCommandSilent(`${at}farok] at @s run easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/farok.npc.snbt ~ ~ ~`)   // talks in dune_acts.js
    s.runCommandSilent(`${at}giedi_arene] run tag @s remove harkonnen_chef`)   // its captain has come, once
    s.runCommandSilent(`${at}giedi_arene] run tag @s remove dune_spawn`)   // stays: the middle of the arena (dune_arena.js)
    s.runCommandSilent(`${at}keep_pad] run tag @s remove dune_spawn`)   // stays: the landing pad of the Keep
    s.runCommandSilent(`${at}alia_shrine] run tag @s remove dune_spawn`)   // stays: the offerings look for it (dune_temple.js)
    s.runCommandSilent(`${at}navigator] run tag @s remove dune_spawn`)   // stays: the Navigator (dune_guild.js)
    s.runCommandSilent(`${at}banquet_table] run tag @s remove dune_spawn`)   // stays: the great bowl (dune_banquet.js)
    s.runCommandSilent(`${at}smb_tuek] run tag @s remove dune_spawn`)   // stays: the seat of the smugglers' chief (dune_smugbase.js)
    ;[['guild_agent', 'guild_agent'], ['guild_factor', 'choam_factor']].forEach(l => {
      s.runCommandSilent(`${at}${l[0]}] at @s run easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${l[1]}.npc.snbt ~ ~ ~`)
      s.runCommandSilent(`${at}${l[0]}] at @s run tp @e[tag=dune_npc_${l[1]},distance=..2] ~ ~ ~ ~ 0`)   // behind the desk, towards the hall
    })
    // scrap hunters around a crashed ornithopter
    s.runCommandSilent(`${at}scavenger] at @s run summon dune_creatures:brigand ~ ~ ~ {PersistenceRequired:1b}`)
    s.runCommandSilent(`${at}laza_tiger] at @s run summon dune_creatures:laza_tiger ~ ~ ~ {PersistenceRequired:1b}`)
    // the Sisters of the Mother School on Wallach IX
    s.runCommandSilent(`${at}bg_sister,sort=nearest,limit=3] run tag @s add bg_unveiled`)   // a mark, so that no Sister stands on another when some markers are out of range
    ;[['bg_mother', 'reverend_mother'], ['bg_sister,tag=bg_unveiled', 'sister_a'], ['bg_sister,tag=!bg_unveiled', 'sister_b']].forEach(l =>
      s.runCommandSilent(`${at}${l[0]}] at @s run easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${l[1]}.npc.snbt ~ ~ ~`))
    // the Reverend Mother faces the hall, not the wall behind her seat
    s.runCommandSilent(`${at}bg_mother] at @s run tp @e[tag=dune_npc_reverend_mother,distance=..2] ~ ~ ~ ~180 0`)
    s.runCommandSilent(`${at}caladan_pecheur] at @s run ${CAMP_PECHEUR}`)
    CAMP_SITES.forEach(l => {
      if (resultat(s, `${at}${l[0]},limit=1] if entity @s`)) p.tell(TR(l[1].indexOf('.') < 0 ? `camp.${l[1]}` : l[1]).color(l[2]))
    })
    if (sietch)
      p.tell(TR('camp.sietch').color('gold'))
    if (city)
      p.tell(TR('camp.' + city).color(DUNE_CITIES[city].color))
    if (resultat(s, `${at}harkonnen_capitaine,limit=1] if entity @s`)) {
      p.tell(TR('camp.fortress').color('red'))
      s.runCommandSilent(`execute as ${p.username} at @s run playsound minecraft:event.raid.horn hostile @s ~ ~ ~ 0.8 0.8`)
    }
    if (resultat(s, `${at}harkonnen_poste,limit=1] if entity @s`))
      p.tell(TR('camp.outpost').color('red'))
    s.runCommandSilent(`${at}dune_spawn,tag=!fremen,tag=!atreides,tag=!carthag_g,tag=!carthag_officer,tag=!eco_station] run kill @s`)
  })
})
