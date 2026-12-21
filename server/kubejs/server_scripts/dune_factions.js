// Réputation des trois factions (Fremen, Atréides, Harkonnen) + caravanes de marchands
const REP = {
  fremen:    { nom: 'Fremen', couleur: 'gold', marchand: 'Marchand d\'eau fremen',
               rangs: [[50, 'Fedaykin'], [25, "Frère d'eau"], [10, 'Ami du sietch'], [0, 'Étranger'], [-100, 'Ennemi du désert']] },
  atreides:  { nom: 'Atréides', couleur: 'green', marchand: 'Intendant atréides',
               rangs: [[50, 'Compagnon du duc'], [25, 'Soldat de la Maison'], [10, 'Allié'], [0, 'Étranger'], [-100, 'Traître']] },
  harkonnen: { nom: 'Harkonnen', couleur: 'red', marchand: 'Contremaître harkonnen',
               rangs: [[50, 'Bras du baron'], [25, 'Officier'], [10, 'Mercenaire'], [0, 'Étranger'], [-100, 'Cible']] }
}
const rank = (r, f) => REP[f || 'fremen'].rangs.find(([m]) => r >= m)[1]
const getRep = (p, f) => p.persistentData.getInt('rep_' + (f || 'fremen'))

function addRep(p, n, why, f) {
  f = f || 'fremen'
  if (!REP[f] || n == 0) return
  const before = getRep(p, f), after = Math.max(-100, Math.min(100, before + n))
  p.persistentData.putInt('rep_' + f, after)
  const c = n >= 0 ? 'green' : 'red'
  p.server.runCommandSilent(`title ${p.username} actionbar {"text":"${REP[f].nom} ${n >= 0 ? '+' : ''}${n} (${why}) — ${after}","color":"${c}"}`)
  if (rank(after, f) != rank(before, f)) p.tell(Text.of(`${REP[f].nom} : tu es maintenant « ${rank(after, f)} »`).color(REP[f].couleur))
}
// plusieurs factions d'un coup : { fremen: 1, atreides: 1, harkonnen: -1 }
function addReps(p, m, why) { for (const f in m) addRep(p, m[f], why, f) }

const HARKONNEN = ['minecraft:pillager', 'minecraft:vindicator', 'minecraft:evoker',
  'minecolonies:barbarian', 'minecolonies:archerbarbarian', 'minecolonies:chiefbarbarian',
  'minecolonies:campbarbarian', 'minecolonies:camparcherbarbarian', 'minecolonies:campchiefbarbarian']
// Pillards nordiques de MineColonies, rhabillés en Sardaukar
const SARDAUKAR = ['minecolonies:shieldmaiden', 'minecolonies:norsemenarcher', 'minecolonies:norsemenchief',
  'minecolonies:campshieldmaiden', 'minecolonies:campnorsemenarcher', 'minecolonies:campnorsemenchief']
// Solaris sur les ennemis
EntityEvents.death(e => {
  if (!e.source.player) return
  const id = String(e.entity.type)
  const n = HARKONNEN.includes(id) ? 1 + Math.floor(Math.random() * 3) : (id == 'minecraft:husk' || SARDAUKAR.includes(id)) ? 2 + Math.floor(Math.random() * 4) : 0
  if (n > 0) e.entity.block.popItem(Item.of('dune:solari', n))
})
EntityEvents.death(e => {
  const p = e.source.player
  if (!p) return
  const ent = e.entity, id = String(ent.type)
  if (ent.tags.contains('dune_camp')) addReps(p, getFaction(p) == 'harkonnen' ? { harkonnen: -3 } : { fremen: 1, atreides: 1, harkonnen: -1 }, 'Soldat Harkonnen abattu')
  else if (HARKONNEN.includes(id)) addReps(p, getFaction(p) == 'harkonnen' ? { harkonnen: -3 } : { fremen: 1, atreides: 1, harkonnen: -1 }, 'Harkonnen tué')
  else if (SARDAUKAR.includes(id) || (id == 'minecraft:husk' && String(ent.name.string).includes('Sardaukar'))) addReps(p, { fremen: 3, atreides: 2, harkonnen: -1 }, 'Sardaukar tué')
  else if (ent.tags.contains('fremen')) addReps(p, { fremen: -50, harkonnen: 5 }, 'Fremen assassiné')
  else if (ent.tags.contains('atreides')) addReps(p, { atreides: -50, harkonnen: 5 }, 'Atréide assassiné')
  else if (ent.tags.contains('harkonnen')) addReps(p, { harkonnen: -50, atreides: 3, fremen: 2 }, 'Harkonnen assassiné')
})

// Le crochet de faiseur : chevaucher le ver plaît aux Fremen
ItemEvents.rightClicked('dune:maker_hook', e => {
  const p = e.player
  e.server.scheduleInTicks(2, () => {
    if (p.vehicle && String(p.vehicle.type).startsWith('sandworm_mod:worm')) {
      const last = p.persistentData.getLong('rep_worm')
      if (e.server.tickCount - last > 12000 || last == 0) { p.persistentData.putLong('rep_worm', e.server.tickCount); addRep(p, 5, 'ver chevauché', 'fremen'); lrAdd(p, 'ver', 1) }
    }
  })
})

// Afficher sa réputation : accroupi + clic droit avec le Guide d'Arrakis
ItemEvents.rightClicked('patchouli:guide_book', e => {
  const p = e.player
  if (!p.isShiftKeyDown()) return
  const f0 = getFaction(p)
  p.tell(Text.gold(`── Réputation${f0 ? ' — serment : ' + FACTIONS[f0].nom : ''} ──`))
  for (const f in REP) {
    const r = getRep(p, f)
    const next = REP[f].rangs.slice().reverse().find(([m]) => m > r)
    p.tell(Text.of(`${REP[f].nom} : ${r} — ${rank(r, f)}${next ? ` (prochain : ${next[1]} à ${next[0]})` : ''}`).color(REP[f].couleur))
  }
  landsraadInfo(p)
  e.cancel()
})

// Offres de chaque faction selon le rang du joueur qui fait venir la caravane
function offers(f, r) {
  const o = (bc, sid, sc, uses) => `{buy:{id:"dunemm:spice",count:${bc}},sell:{id:"${sid}",count:${sc}},maxUses:${uses},rewardExp:0b}`
  const list = [o(4, 'dune:solari', 10, 32), `{buy:{id:"dune:solari",count:12},sell:{id:"dunemm:spice",count:4},maxUses:32,rewardExp:0b}`]
  if (f == 'fremen') {
    list.push(o(3, 'legendarysurvivaloverhaul:purified_water_bottle', 2, 16), o(8, 'dune:literjon', 1, 8), o(4, 'dunemm:farmsand', 4, 8))
    if (r >= 10) list.push(o(16, 'dune:maker_hook', 1, 2), o(12, 'dune:thumper', 1, 2))
    if (r >= 25) ['helmet', 'chestplate', 'leggings', 'boots'].forEach(s => list.push(o(20, 'dunemm:stillsuit_' + s, 1, 1)))
    if (r >= 50) list.push(o(32, 'dunemm:crysknife', 1, 1))
  } else if (f == 'atreides') {
    list.push(o(4, 'minecraft:bread', 6, 16), o(6, 'dune:plasteel_sheet', 2, 8), o(5, 'legendarysurvivaloverhaul:purified_water_bottle', 2, 8))
    if (r >= 10) list.push(o(14, 'minecraft:shield', 1, 2), o(10, 'minecraft:spyglass', 1, 2))
    if (r >= 25) list.push(o(24, 'dune:holtzman_shield', 1, 1))
    if (r >= 50) list.push(o(40, 'minecraft:netherite_sword', 1, 1))
  } else {
    list.push(o(3, 'minecraft:cooked_beef', 4, 16), o(5, 'minecraft:iron_ingot', 4, 8), o(6, 'minecraft:arrow', 16, 8))
    if (r >= 10) list.push(o(12, 'minecraft:crossbow', 1, 2), o(10, 'minecraft:tnt', 2, 4))
    if (r >= 25) list.push(o(24, 'dune:holtzman_shield', 1, 1))
    if (r >= 50) list.push(o(40, 'minecraft:netherite_axe', 1, 1))
  }
  return list.join(',')
}

// Caravane : ≈ toutes les 10 min, près d'un joueur apprécié d'une faction (rep ≥ 5).
// Fremen de nuit uniquement ; Atréides et Harkonnen à toute heure.
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 6000 != 0 || Math.random() > 0.5) return
  const night = s.overworld().dayTime() % 24000 > 13000
  const choix = []
  s.players.forEach(p => {
    if (p.isSpectator()) return
    for (const f in REP) if (getRep(p, f) >= 5 && (f != 'fremen' || night || p.level.dimension != 'minecraft:overworld')) choix.push([p, f])
  })
  if (choix.length == 0) return
  const [p, f] = choix[Math.floor(Math.random() * choix.length)]
  if (s.runCommandSilent(`execute as ${p.username} at @s if entity @e[tag=${f},type=minecraft:wandering_trader,distance=..150]`) > 0) return
  const a = Math.random() * Math.PI * 2
  const x = Math.floor(p.x + Math.cos(a) * 12), z = Math.floor(p.z + Math.sin(a) * 12)
  const nom = REP[f].marchand.replace("'", "\\'")
  s.runCommandSilent(`execute in ${p.level.dimension} positioned ${x} ${Math.floor(p.y)} ${z} positioned over motion_blocking_no_leaves run summon minecraft:wandering_trader ~ ~ ~ ` +
    `{CustomName:'{"text":"${nom}","color":"${REP[f].couleur}"}',Tags:["${f}"],DespawnDelay:6000,Offers:{Recipes:[${offers(f, getRep(p, f))}]}}`)
  p.tell(Text.of(`Un ${REP[f].marchand.toLowerCase()} approche. Il repart dans 5 minutes.`).color(REP[f].couleur))
})

// ── Serment de faction (choisi dans le livre de quêtes, chapitre « Le serment ») ──
// La récompense de quête lance /dune_serment <joueur> <faction>. Un seul serment par joueur :
// un second serment est annulé et la quête remise à zéro.
const FACTIONS = {
  fremen:    { nom: 'Fremen', couleur: 'gold', rep: { fremen: 15, atreides: 5, harkonnen: -30 },
               txt: "Stilgar, naib du sietch Tabr, t'accepte. Ton eau est celle de la tribu." },
  atreides:  { nom: 'Maison Atréides', couleur: 'green', rep: { fremen: 5, atreides: 15, harkonnen: -30 },
               txt: "Le duc Leto t'accueille à Arrakeen. L'honneur avant l'épice." },
  harkonnen: { nom: 'Maison Harkonnen', couleur: 'red', rep: { fremen: -50, atreides: -30, harkonnen: 15 },
               txt: "Le baron Vladimir Harkonnen te reçoit à Carthag. Le désert saignera." }
}
const QUEST_IDS = { fremen: 'D867B5A10F2B4686', atreides: '35335908BEAF13D9', harkonnen: 'F8436BEFD3854A62' } // = hid('c00s','o_<faction>') dans build_quests.py
const getFaction = p => String(p.persistentData.getString('faction'))

function serment(p, f) {
  const F = FACTIONS[f]
  if (!F) return 0
  const cur = getFaction(p)
  if (cur == f) return 1
  if (cur) {
    p.tell(Text.red(`Tu as déjà prêté serment : ${FACTIONS[cur].nom}. On ne trahit pas deux fois sur Arrakis.`))
    p.server.runCommandSilent(`ftbquests change_progress ${p.username} reset ${QUEST_IDS[f]}`)
    return 0
  }
  p.persistentData.putString('faction', f)
  p.tags.add('faction_' + f)
  for (const k in F.rep) p.persistentData.putInt('rep_' + k, F.rep[k])
  p.server.runCommandSilent(`title ${p.username} title {"text":"${F.nom}","color":"${F.couleur}"}`)
  p.server.runCommandSilent(`title ${p.username} subtitle {"text":"Serment prêté"}`)
  p.tell(Text.of(F.txt).color(F.couleur))
  p.server.tell(Text.gray(`${p.username} a prêté serment : ${F.nom}.`))
  return 1
}

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  e.register(C.literal('dune_serment').requires(s => s.hasPermission(2))
    .then(C.argument('joueur', A.PLAYER.create(e)).then(C.argument('faction', A.WORD.create(e))
      .executes(c => serment(A.PLAYER.getResult(c, 'joueur'), A.WORD.getResult(c, 'faction'))))))
  e.register(C.literal('dune_rep').requires(s => s.hasPermission(2))
    .then(C.argument('joueur', A.PLAYER.create(e)).then(C.argument('n', A.INTEGER.create(e))
      .executes(c => { addRep(A.PLAYER.getResult(c, 'joueur'), A.INTEGER.getResult(c, 'n'), 'quête', 'fremen'); return 1 })
      .then(C.argument('faction', A.WORD.create(e))
        .executes(c => { addRep(A.PLAYER.getResult(c, 'joueur'), A.INTEGER.getResult(c, 'n'), 'quête', A.WORD.getResult(c, 'faction')); return 1 })))))
})

// Tableau du Landsraad : un objectif d'équipe par semaine (réelle), commun à tous les joueurs.
// Chaque contribution compte ; à l'objectif atteint, chaque contributeur est récompensé.
const LR_OBJ = [
  { id: 'harkonnen', txt: 'Abattre des soldats Harkonnen', but: 150, rep: { fremen: 5, atreides: 5 } },
  { id: 'sardaukar', txt: 'Repousser les Sardaukar', but: 100, rep: { atreides: 8 } },
  { id: 'epice', txt: "Récolter du sable d'épice", but: 400, rep: { harkonnen: 5, fremen: 3 } },
  { id: 'ver', txt: 'Chevaucher les faiseurs', but: 15, rep: { fremen: 8 } }
]
const lrWeek = () => Math.floor(Date.now() / 604800000)
const lrObj = () => LR_OBJ[lrWeek() % LR_OBJ.length]

function lrData(s) {
  const d = s.persistentData
  if (d.getInt('lr_week') != lrWeek()) {
    d.putInt('lr_week', lrWeek()); d.putInt('lr_prog', 0); d.putBoolean('lr_done', false); d.put('lr_who', new $CompoundTag())
  }
  return d
}
const $CompoundTag = Java.loadClass('net.minecraft.nbt.CompoundTag')

function lrAdd(p, obj, n) {
  const s = p.server, d = lrData(s), o = lrObj()
  if (o.id != obj || d.getBoolean('lr_done')) return
  const who = d.getCompound('lr_who')
  who.putInt(p.username, who.getInt(p.username) + n); d.put('lr_who', who)
  const prog = Math.min(o.but, d.getInt('lr_prog') + n); d.putInt('lr_prog', prog)
  if (prog % Math.max(1, Math.floor(o.but / 10)) == 0 && prog < o.but)
    s.players.forEach(q => q.tell(Text.of(`Landsraad : ${o.txt} — ${prog}/${o.but}`).color('aqua')))
  if (prog >= o.but) {
    d.putBoolean('lr_done', true)
    s.players.forEach(q => q.tell(Text.gold(`Le Landsraad salue votre maison : « ${o.txt} » accompli ! Récompense aux contributeurs.`)))
    const owed = d.getCompound('lr_owed')
    who.getAllKeys().forEach(name => {
      const q = s.getPlayer(name)
      if (!q) { owed.putInt(name, 1); return }
      lrReward(q, o, who.getInt(name))
    })
    d.put('lr_owed', owed)
  }
}
function lrReward(q, o, part) {
  const n = 16 + Math.min(48, part)
  q.give(Item.of('dunemm:spice', n))
  for (const f in o.rep) q.server.runCommandSilent(`dune_rep ${q.username} ${o.rep[f]} ${f}`)
  q.tell(Text.gold(`Récompense du Landsraad : ${n} épice.`))
}

function landsraadInfo(p) {
  const d = lrData(p.server), o = lrObj()
  const jours = Math.ceil((604800000 - Date.now() % 604800000) / 86400000)
  p.tell(Text.of(`── Landsraad (${jours} j restants) ──`).color('aqua'))
  p.tell(Text.of(`${o.txt} : ${d.getInt('lr_prog')}/${o.but}${d.getBoolean('lr_done') ? ' ✔' : ''} — ta part : ${d.getCompound('lr_who').getInt(p.username)}`).color('aqua'))
}

EntityEvents.death(e => {
  const p = e.source.player
  if (!p) return
  const id = String(e.entity.type)
  if (HARKONNEN.includes(id)) lrAdd(p, 'harkonnen', 1)
  else if (id == 'minecraft:husk' || SARDAUKAR.includes(id)) lrAdd(p, 'sardaukar', 1)
})
BlockEvents.broken('dunemm:spice_sand', e => { if (e.player) lrAdd(e.player, 'epice', 1) })


PlayerEvents.loggedIn(e => {
  const d = lrData(e.server), owed = d.getCompound('lr_owed')
  if (owed.contains(e.player.username)) {
    owed.remove(e.player.username); d.put('lr_owed', owed)
    lrReward(e.player, lrObj(), d.getCompound('lr_who').getInt(e.player.username))
  }
  e.server.scheduleInTicks(100, () => landsraadInfo(e.player))
})
