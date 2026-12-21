// Arrivée sur Arrakis : texte d'explication + kit de départ (une seule fois par joueur)
const GUIDE_BOOK = () => Item.of('patchouli:guide_book', '[patchouli:book="dune:guide"]')
function showGuide(p) {
  p.tell(Text.gold('══════ Bienvenue sur Arrakis ══════'))
  p.tell(Text.yellow('Ouvre le Guide d\'Arrakis (clic droit) : eau, ver, épice, tempêtes, équipes. Le livre de quêtes suit ta progression.'))
  p.tell(Text.gold('Après le crash, le chapitre « Le serment » te fera choisir ta faction : Fremen, Atréides ou Harkonnen. Chacune a son histoire.'))
}

// Site du crash : épave d'ornithoptère + débris, construit une seule fois en (0,0) d'Arrakis
const Heightmap = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
function crashSite(server) {
  const d = server.persistentData
  if (d.getBoolean('dune_crash_done')) return d.getInt('dune_crash_y')
  const lvl = server.getLevel('dune:arrakis')
  server.runCommandSilent('execute in dune:arrakis run forceload add -16 -16 16 16')
  lvl.getChunk(0, 0); lvl.getChunk(-1, -1); lvl.getChunk(0, -1); lvl.getChunk(-1, 0)
  const y = lvl.getHeight(Heightmap.WORLD_SURFACE, 0, 0)
  const run = c => server.runCommandSilent('execute in dune:arrakis run ' + c)
  // cratère et traînée de débris
  run(`fill -6 ${y - 1} -6 6 ${y + 6} 6 air`)
  run(`fill -6 ${y - 2} -6 6 ${y - 2} 6 coarse_dirt replace sand`)
  run(`place template dune:ornithopter -3 ${y - 1} -3 clockwise_90`)
  const debris = [[8,2,'iron_block'],[10,-3,'anvil'],[13,1,'iron_bars'],[16,-2,'chain'],[19,3,'iron_trapdoor'],[-7,6,'blast_furnace'],
                  [-9,-5,'iron_bars'],[5,9,'barrel'],[12,6,'cut_copper_slab'],[-4,-9,'lightning_rod']]
  debris.forEach(([x, z, b]) => { const h = lvl.getHeight(Heightmap.WORLD_SURFACE, x, z); run(`setblock ${x} ${h} ${z} ${b}`) })
  ;[[6,0],[-5,3],[3,-6],[14,4]].forEach(([x, z]) => { const h = lvl.getHeight(Heightmap.WORLD_SURFACE, x, z)
    run(`setblock ${x} ${h} ${z} campfire[lit=true,signal_fire=true]`) })
  ;[[4,4],[-3,-5],[9,-1]].forEach(([x, z]) => { const h = lvl.getHeight(Heightmap.WORLD_SURFACE, x, z)
    run(`setblock ${x} ${h - 1} ${z} netherrack`); run(`setblock ${x} ${h} ${z} fire`) })
  // coffre de survie de l'épave
  const ch = lvl.getHeight(Heightmap.WORLD_SURFACE, -6, -2)
  run(`setblock -6 ${ch} -2 chest[facing=east]{Items:[{Slot:0b,id:"minecraft:iron_ingot",count:6},{Slot:1b,id:"minecraft:copper_ingot",count:8},{Slot:2b,id:"minecraft:dried_kelp",count:16},{Slot:3b,id:"minecraft:string",count:8}]}`)
  run('forceload remove -16 -16 16 16')
  d.putBoolean('dune_crash_done', true); d.putInt('dune_crash_y', y)
  return y
}
function sendToArrakis(server, p) {
  if (String(p.level.dimension) === 'dune:arrakis') return
  const y = crashSite(server)
  const x = 2 + Math.floor(Math.random() * 6), z = 8 + Math.floor(Math.random() * 4)
  server.runCommandSilent(`execute in dune:arrakis run tp ${p.username} ${x} ${y + 1} ${z} 180 0`)
  server.runCommandSilent(`execute in dune:arrakis run spawnpoint ${p.username} ${x} ${y + 1} ${z}`)
}
PlayerEvents.respawned(e => { if (String(e.player.level.dimension) === 'minecraft:overworld') sendToArrakis(e.server, e.player) })

PlayerEvents.loggedIn(e => {
  const p = e.player
  if (String(p.level.dimension) === 'minecraft:overworld') sendToArrakis(e.server, p)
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

