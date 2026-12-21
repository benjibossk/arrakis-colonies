// Le modele tire une armure vanilla au hasard : on l'enleve, la tenue en relief la remplace (protection en attribut).
const VIDER = ['head', 'chest', 'legs', 'feet']
// Camps Harkonnen : apparaissent dans le désert à 60-120 blocs d'un joueur,
// palissade + tentes + coffre d'épice, 3-5 soldats TaCZ NPCs + un capitaine.
// Test : /dune_camp [joueur]   (op, force un camp près du joueur, sans tirage ni contrôle du sable)
//        /dune_camp_liste      (camps actifs)

const CAMP = {
  periode: 6000,      // tentative toutes les 5 min
  chance: 0.35,       // probabilité par tentative
  max: 3,             // camps actifs simultanés
  duree: 72000,       // un camp compte comme actif 1 h (ticks)
  ecart: 250,         // distance minimale entre deux camps
  alerte: 150,        // rayon du message « camp signalé »
  aggro: 40           // rayon où les soldats prennent un joueur pour cible
}
const ARMES = ['tacz:ak47', 'tacz:ak47', 'tacz:type_81', 'tacz:m16a1', 'tacz:glock_17', 'tacz:m1911']
const ARME_CAPITAINE = 'tacz:m870'

const gun = id => `tacz:modern_kinetic_gun[minecraft:custom_data={GunId:"${id}"}]`
const gunNbt = (slot, id) => `{Slot:${slot}b,id:"tacz:modern_kinetic_gun",count:1,components:{"minecraft:custom_data":{GunId:"${id}"}}}`

const getCamps = s => {
  const raw = String(s.persistentData.getString('dune_camps') || '')
  try { return raw ? JSON.parse(raw) : [] } catch (err) { return [] }
}
const setCamps = (s, l) => s.persistentData.putString('dune_camps', JSON.stringify(l))
const actifs = s => {
  const l = getCamps(s).filter(c => s.tickCount - c.t < CAMP.duree && s.tickCount >= c.t)
  setCamps(s, l)
  return l
}

const joueurs = s => { const l = []; s.players.forEach(p => l.push(p)); return l }
const DIRS = ['est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest', 'nord', 'nord-est']
const direction = (dx, dz) => DIRS[(Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) + 8) % 8]

// Construit le camp ; toutes les commandes sont relatives au centre posé sur la surface.
const construire = (s, dim, x, z, id) => {
  const at = `execute in ${dim} positioned ${x} 320 ${z} positioned over motion_blocking_no_leaves run `
  const r = c => s.runCommandSilent(at + c)
  r('fill ~-8 ~ ~-8 ~8 ~5 ~8 air')
  r('fill ~-7 ~-1 ~-7 ~7 ~-1 ~7 smooth_sandstone')
  r('fill ~-7 ~ ~-7 ~7 ~1 ~7 spruce_fence hollow')       // palissade 2 de haut
  r('fill ~-1 ~ ~-7 ~1 ~1 ~-7 air')                      // entrée nord
  ;[[-7, -7], [7, -7], [-7, 7], [7, 7]].forEach(([a, b]) => {
    r(`fill ~${a} ~ ~${b} ~${a} ~2 ~${b} spruce_log`)
    r(`setblock ~${a} ~3 ~${b} lantern`)
  })
  // tentes : [x1, z1, x2, z2, murs, toit, ouverture(x,z)]
  ;[[-6, -5, -2, -1, 'red_wool', 'red_terracotta', -4, -1],
    [2, -5, 6, -1, 'black_wool', 'red_terracotta', 4, -1],
    [2, 2, 6, 6, 'red_terracotta', 'black_wool', 4, 2]].forEach(([a, b, c, d, mur, toit, ox, oz]) => {
    r(`fill ~${a} ~ ~${b} ~${c} ~1 ~${d} ${mur} hollow`)
    r(`fill ~${a} ~2 ~${b} ~${c} ~2 ~${d} ${toit}`)
    r(`fill ~${a + 1} ~3 ~${b + 1} ~${c - 1} ~3 ~${d - 1} ${toit}`)
    r(`fill ~${ox} ~ ~${oz} ~${ox} ~1 ~${oz} air`)
  })
  r('setblock ~ ~ ~ campfire')
  r('setblock ~-5 ~ ~5 white_banner[rotation=8]{patterns:[{pattern:"dune:maison_harkonnen_toile",color:"white"}]}')
  r('setblock ~-3 ~ ~5 barrel')
  r('setblock ~4 ~ ~4 chest[facing=north]{Items:[' + [
    `{Slot:0b,id:"dunemm:spice",count:${8 + Math.floor(Math.random() * 17)}}`,
    `{Slot:1b,id:"dunemm:spice",count:${4 + Math.floor(Math.random() * 9)}}`,
    `{Slot:4b,id:"dune:solari",count:${10 + Math.floor(Math.random() * 21)}}`,
    `{Slot:9b,id:"minecraft:bread",count:6}`,
    `{Slot:10b,id:"minecraft:iron_ingot",count:${2 + Math.floor(Math.random() * 5)}}`,
    `{Slot:13b,id:"minecraft:golden_apple",count:1}`,
    gunNbt(22, ARMES[Math.floor(Math.random() * ARMES.length)])
  ].join(',') + ']}')
  // garnison
  const n = 3 + Math.floor(Math.random() * 3)
  const pos = [[-4, -3], [4, -3], [-3, 2], [0, -5], [2, 0]]
  const tag = 'dune_camp_' + id
  for (let i = 0; i < n; i++) {
    const [a, b] = pos[i]
    r(`summon tacznpcs:npc ~${a} ~ ~${b} {CustomName:'{"text":"Harkonnen","color":"red"}',Tags:["harkonnen","dune_camp","${tag}"],` +
      `template:"harkonnen",PersistenceRequired:1b,attributes:[{id:"minecraft:generic.armor",base:6d}]}`)
  }
  r(`summon tacznpcs:npc ~4 ~ ~5 {CustomName:'{"text":"Capitaine Harkonnen","color":"dark_red","bold":true}',` +
    `Tags:["harkonnen","dune_camp","harkonnen_capitaine","${tag}"],template:"harkonnen_capitaine",PersistenceRequired:1b,` +
    `attributes:[{id:"minecraft:generic.max_health",base:60d},{id:"minecraft:generic.armor",base:14d}],Health:60f}`)
  // l'équipement après coup : le modèle « illagers » tire son arme au 1er tick, on la remplace ensuite
  s.scheduleInTicks(5, () => {
    s.runCommandSilent(`execute as @e[tag=${tag},tag=!harkonnen_capitaine] run item replace entity @s weapon.mainhand with ${gun('tacz:ak47')}`)
    s.runCommandSilent(`execute as @e[tag=${tag},tag=!harkonnen_capitaine,limit=2,sort=random] run item replace entity @s weapon.mainhand with ${gun(ARMES[2 + Math.floor(Math.random() * 4)])}`)
    s.runCommandSilent(`execute as @e[tag=${tag},tag=harkonnen_capitaine] run item replace entity @s weapon.mainhand with ${gun(ARME_CAPITAINE)}`)
    VIDER.forEach(c => s.runCommandSilent(`execute as @e[tag=${tag}] run item replace entity @s armor.${c} with minecraft:air`))
  })
  return n
}

// Tente de placer un camp autour du joueur. force = ignore le contrôle du sable.
const lancerCamp = (p, force) => {
  const s = p.server
  const dim = String(p.level.dimension)
  const camps = actifs(s)
  if (!force && camps.length >= CAMP.max) return false
  for (let essai = 0; essai < 8; essai++) {
    const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 60
    const x = Math.floor(p.x + Math.cos(a) * d), z = Math.floor(p.z + Math.sin(a) * d)
    if (!force && camps.some(c => c.dim == dim && Math.hypot(c.x - x, c.z - z) < CAMP.ecart)) continue
    // pas d'autre joueur à moins de 60 blocs
    if (joueurs(s).some(q => String(q.level.dimension) == dim && Math.hypot(q.x - x, q.z - z) < 60)) continue
    const surf = `execute in ${dim} positioned ${x} 320 ${z} positioned over motion_blocking_no_leaves `
    if (!force && s.runCommandSilent(surf + 'if block ~ ~-1 ~ #minecraft:sand') <= 0) continue
    const id = String(s.tickCount) + '_' + Math.floor(Math.random() * 1000)
    const n = construire(s, dim, x, z, id)
    camps.push({ id: id, dim: dim, x: x, z: z, t: s.tickCount })
    setCamps(s, camps)
    console.info(`[dune_camps] camp ${id} (${n}+1 PNJ) en ${dim} ${x} ${z}`)
    return { x: x, z: z }
  }
  return false
}

// Apparition périodique
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % CAMP.periode != 0 || Math.random() > CAMP.chance) return
  const ps = joueurs(s).filter(p => !p.isSpectator() && !p.isCreative())
  if (ps.length == 0) return
  lancerCamp(ps[Math.floor(Math.random() * ps.length)], false)
})

// Message de proximité + agressivité envers les joueurs (le modèle « illagers » n'attaque que les villageois)
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 40 != 0) return
  const camps = s.tickCount % 200 == 0 ? actifs(s) : null
  s.players.forEach(p => {
    if (p.isSpectator()) return
    const dim = String(p.level.dimension)
    if (camps) camps.forEach(c => {
      if (c.dim != dim) return
      const d = Math.hypot(c.x - p.x, c.z - p.z)
      if (d > CAMP.alerte || p.persistentData.getString('camp_vu') == c.id) return
      p.persistentData.putString('camp_vu', c.id)
      p.tell(Text.of(`Un camp Harkonnen est signalé à ${Math.round(d)} blocs au ${direction(c.x - p.x, c.z - p.z)}.`).color('red'))
      s.runCommandSilent(`execute as ${p.username} at @s run playsound minecraft:event.raid.horn hostile @s ~ ~ ~ 0.6 1`)
    })
    if (p.isCreative() || String(p.persistentData.getString('faction')) == 'harkonnen') return
    p.level.getEntities().forEach(ent => {
      if (!ent.tags.contains('dune_camp') || !ent.isAlive()) return
      if (ent.distanceTo(p) > CAMP.aggro) return
      const t = ent.getTarget()
      if (t == null || !t.isAlive() || ent.distanceTo(t) > CAMP.aggro) ent.setTarget(p)
    })
  })
})

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const go = (c, p) => {
    const r = lancerCamp(p, true)
    c.source.sendSystemMessage(Text.of(r ? `Camp Harkonnen créé en ${r.x} ${r.z}` : 'Échec : aucun emplacement'))
    return r ? 1 : 0
  }
  e.register(C.literal('dune_camp').requires(s => s.hasPermission(2))
    .executes(c => go(c, c.source.playerOrException))
    .then(C.argument('joueur', A.PLAYER.create(e)).executes(c => go(c, A.PLAYER.getResult(c, 'joueur')))))
  e.register(C.literal('dune_camp_liste').requires(s => s.hasPermission(2))
    .executes(c => {
      const l = actifs(c.source.server)
      c.source.sendSystemMessage(Text.of(l.length ? l.map(k => `${k.id} ${k.dim} ${k.x} ${k.z}`).join('\n') : 'Aucun camp actif'))
      return l.length
    }))
})

// Structures de worldgen (sietch, forteresse) : les marqueurs « dune_spawn » deviennent des PNJ quand un joueur approche.
const HARK = (extra, tags, modele) => `summon tacznpcs:npc ~ ~ ~ {CustomName:'${extra}',Tags:["harkonnen","dune_camp","dune_struct_new"${tags}],template:"${modele}",PersistenceRequired:1b`
const FREM = (nom, prof) => `summon minecraft:villager ~ ~ ~ {CustomName:'{"text":"${nom}","color":"gold"}',Tags:["fremen"],PersistenceRequired:1b,` +
  `VillagerData:{profession:"minecraft:${prof}",type:"minecraft:desert",level:3}}`
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 40 != 20) return
  let neuf = false
  s.players.forEach(p => {
    const at = `execute at ${p.username} as @e[type=marker,distance=..48,tag=`
    if (s.runCommandSilent(`${at}dune_spawn,limit=1] run return 1`) <= 0) return
    neuf = s.runCommandSilent(`${at}harkonnen_g] at @s run ${HARK('{"text":"Harkonnen","color":"red"}', '', 'harkonnen')},attributes:[{id:"minecraft:generic.armor",base:6d}]}`) > 0 || neuf
    neuf = s.runCommandSilent(`${at}harkonnen_capitaine] at @s run ${HARK('{"text":"Capitaine Harkonnen","color":"dark_red","bold":true}', ',"harkonnen_capitaine"', 'harkonnen_capitaine')},` +
      `attributes:[{id:"minecraft:generic.max_health",base:60d},{id:"minecraft:generic.armor",base:14d}],Health:60f}`) > 0 || neuf
    s.runCommandSilent(`${at}fremen_chef] at @s run ${FREM('Naib Fremen', 'cartographer')}`)
    s.runCommandSilent(`${at}fremen_g] at @s run ${FREM('Fremen', 'leatherworker')}`)
    if (s.runCommandSilent(`${at}fremen_chef] run return 1`) > 0)
      p.tell(Text.of('Vous avez trouvé un sietch Fremen. Ici, l\'eau est sacrée.').color('gold'))
    if (s.runCommandSilent(`${at}harkonnen_capitaine] run return 1`) > 0) {
      p.tell(Text.of('Forteresse Harkonnen ! Le capitaine garde le butin de la garnison.').color('red'))
      s.runCommandSilent(`execute as ${p.username} at @s run playsound minecraft:event.raid.horn hostile @s ~ ~ ~ 0.8 0.8`)
    }
    s.runCommandSilent(`${at}dune_spawn] run kill @s`)
  })
  if (!neuf) return
  s.scheduleInTicks(5, () => {
    const t = 'tag=dune_struct_new'
    s.runCommandSilent(`execute as @e[${t},tag=!harkonnen_capitaine] run item replace entity @s weapon.mainhand with ${gun('tacz:ak47')}`)
    s.runCommandSilent(`execute as @e[${t},tag=!harkonnen_capitaine,limit=2,sort=random] run item replace entity @s weapon.mainhand with ${gun(ARMES[2 + Math.floor(Math.random() * 4)])}`)
    s.runCommandSilent(`execute as @e[${t},tag=harkonnen_capitaine] run item replace entity @s weapon.mainhand with ${gun(ARME_CAPITAINE)}`)
    VIDER.forEach(c => s.runCommandSilent(`execute as @e[${t}] run item replace entity @s armor.${c} with minecraft:air`))
    s.runCommandSilent(`tag @e[${t}] remove dune_struct_new`)
  })
})
