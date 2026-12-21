// Colonies MineColonies des Maisons : fondation par commande (admin)
// /dune_colonie <x y z de l'hotel de ville> <pack> <nom>
ServerEvents.commandRegistry(event => {
  const { commands: Commands, arguments: Arguments } = event
  event.register(
    Commands.literal('dune_colonie').requires(s => s.hasPermission(2))
      .then(Commands.argument('pos', Arguments.BLOCK_POS.create(event))
        .then(Commands.argument('pack', Arguments.STRING.create(event))
          .then(Commands.argument('nom', Arguments.GREEDY_STRING.create(event))
            .executes(ctx => duneFonderColonie(ctx,
              Arguments.BLOCK_POS.getResult(ctx, 'pos'),
              Arguments.STRING.getResult(ctx, 'pack'),
              Arguments.GREEDY_STRING.getResult(ctx, 'nom'))))))
  )
  // /dune_hutte <x y z> : remet l'extension oubliee par "structurize paste" dans le chemin du plan
  event.register(
    Commands.literal('dune_hutte').requires(s => s.hasPermission(2))
      .then(Commands.argument('pos', Arguments.BLOCK_POS.create(event))
        .executes(ctx => duneReparerHutte(ctx, Arguments.BLOCK_POS.getResult(ctx, 'pos'))))
  )
  // /dune_drapeau <x y z dans la colonie> <maison>
  event.register(
    Commands.literal('dune_drapeau').requires(s => s.hasPermission(2))
      .then(Commands.argument('pos', Arguments.BLOCK_POS.create(event))
        .then(Commands.argument('maison', Arguments.STRING.create(event))
          .executes(ctx => duneDrapeau(ctx, Arguments.BLOCK_POS.getResult(ctx, 'pos'), Arguments.STRING.getResult(ctx, 'maison')))))
  )
  // /dune_mat <x y z> <mat|fanion|etendard> <maison> <angle> : plante un drapeau
  event.register(
    Commands.literal('dune_mat').requires(s => s.hasPermission(2))
      .then(Commands.argument('pos', Arguments.BLOCK_POS.create(event))
        .then(Commands.argument('type', Arguments.STRING.create(event))
          .then(Commands.argument('maison', Arguments.STRING.create(event))
            .then(Commands.argument('angle', Arguments.INTEGER.create(event))
              .executes(ctx => {
                let p = Arguments.BLOCK_POS.getResult(ctx, 'pos')
                let maison = Arguments.STRING.getResult(ctx, 'maison')
                let type = Arguments.STRING.getResult(ctx, 'type')
                if (!DUNE_DRAPEAUX[maison] || ['mat', 'fanion', 'etendard'].indexOf(String(type)) < 0) {
                  ctx.source.sendFailure(Component.literal('mat|fanion|etendard, puis ' + Object.keys(DUNE_DRAPEAUX).join(', '))); return 0
                }
                duneMat(ctx.source.level, type, maison, p.x, p.y, p.z, Arguments.INTEGER.getResult(ctx, 'angle'))
                return 1
              })))))
  )
  // /dune_tenue <x y z dans la colonie> <maison> : tenues, noms et drapeau de la Maison pour toute la colonie
  event.register(
    Commands.literal('dune_tenue').requires(s => s.hasPermission(2))
      .then(Commands.argument('pos', Arguments.BLOCK_POS.create(event))
        .then(Commands.argument('maison', Arguments.STRING.create(event))
          .executes(ctx => {
            let pos = Arguments.BLOCK_POS.getResult(ctx, 'pos'), maison = String(Arguments.STRING.getResult(ctx, 'maison'))
            if (!duneDrapeau(ctx, pos, maison)) return 0
            let colonie = Java.loadClass('com.minecolonies.api.colony.IColonyManager').getInstance().getColonyByPosFromWorld(ctx.source.level, pos)
            let n = duneHabiller(colonie, maison)
            ctx.source.sendSuccess(Component.literal(n + ' habitants ' + maison), true)
            return n + 1
          })))
  )
})

function duneFonderColonie(ctx, pos, pack, nom) {
  let src = ctx.source
  try {
    let Manager = Java.loadClass('com.minecolonies.api.colony.IColonyManager').getInstance()
    let Packs = Java.loadClass('com.ldtteam.structurize.storage.StructurePacks')
    let level = src.level
    let joueur = src.playerOrException
    let hut = level.getBlockEntity(pos)
    if (hut == null || !Packs.hasPack(pack)) {
      src.sendFailure(Component.literal('Pas d\'hotel de ville ici, ou style inconnu : ' + pack))
      return 0
    }
    hut.setStructurePack(Packs.getStructurePack(pack))
    let colonie = Manager.createColony(level, pos, joueur, nom, pack)
    colonie.getServerBuildingManager().addNewBuilding(hut, level)
    let maison = String(pack).toLowerCase()
    if (DUNE_DRAPEAUX[maison]) {
      duneDrapeau(ctx, pos, maison)
      duneHabiller(colonie, maison)
      // un grand mat de chaque cote de l'hotel de ville, hors du plan de la hutte
      duneMat(level, 'mat', maison, pos.x + 3, pos.y, pos.z - 3, 0)
      duneMat(level, 'mat', maison, pos.x - 3, pos.y, pos.z - 3, 0)
    }
    src.sendSuccess(Component.literal('Colonie fondee : ' + nom + ' (id ' + colonie.getID() + ')'), true)
    return 1
  } catch (e) {
    console.error('dune_colonie: ' + e)
    src.sendFailure(Component.literal('Echec : ' + e))
    return 0
  }
}

function duneReparerHutte(ctx, pos) {
  try {
    let hut = ctx.source.level.getBlockEntity(pos)
    if (hut == null) { ctx.source.sendFailure(Component.literal('Pas de hutte ici')); return 0 }
    let chemin = String(hut.getBlueprintPath())
    chemin = chemin.split('\\').join('/')
    if (chemin.length > 0 && !chemin.endsWith('.blueprint')) chemin += '.blueprint'
    hut.setBlueprintPath(chemin); hut.setChanged()
    // la colonie garde sa propre copie du chemin : la corriger aussi, sinon elle ecrase celle du bloc
    let bat = hut.getBuilding()
    if (bat != null) { bat.setBlueprintPath(chemin); bat.markDirty() }
    ctx.source.sendSuccess(Component.literal('Plan : ' + chemin), false)
    return 1
  } catch (e) {
    ctx.source.sendFailure(Component.literal('Echec : ' + e))
    return 0
  }
}

// Drapeau de chaque Maison : la banniere du jeu, entierement couverte par la toile de la Maison
const DUNE_MAISONS = ['harkonnen', 'atreides', 'fremen', 'corrino', 'contrebande']
const DUNE_DRAPEAUX = {}
DUNE_MAISONS.forEach(m => { DUNE_DRAPEAUX[m] = [['dune:maison_' + m + '_toile', 'white']] })

function duneDrapeau(ctx, pos, maison) {
  try {
    let motifs = DUNE_DRAPEAUX[maison]
    if (!motifs) { ctx.source.sendFailure(Component.literal('Maisons : ' + Object.keys(DUNE_DRAPEAUX).join(', '))); return 0 }
    let colonie = Java.loadClass('com.minecolonies.api.colony.IColonyManager').getInstance().getColonyByPosFromWorld(ctx.source.level, pos)
    if (colonie == null) { ctx.source.sendFailure(Component.literal('Pas de colonie ici')); return 0 }
    let liste = motifs.map(m => '{pattern:"' + (m[0].includes(':') ? m[0] : 'minecraft:' + m[0]) + '",color:"' + m[1] + '"}').join(',')
    let objet = Item.of('minecraft:white_banner[banner_patterns=[' + liste + ']]')
    colonie.setColonyFlag(objet.get(Java.loadClass('net.minecraft.core.component.DataComponents').BANNER_PATTERNS))
    ctx.source.sendSuccess(Component.literal('Drapeau ' + maison + ' : ' + colonie.getName()), false)
    return 1
  } catch (e) {
    ctx.source.sendFailure(Component.literal('Echec : ' + e))
    return 0
  }
}

// Tenue et noms de la Maison ; renomme les habitants deja la
function duneHabiller(colonie, maison) {
  colonie.setTextureStyle(maison)
  colonie.setNameStyle(maison)
  let n = 0
  let habille = c => { c.setGenderAndGenerateName(c.isFemale()); c.markDirty(0); n++
    c.getEntity().ifPresent(en => en.setCustomName(Component.literal(c.getName()))) }
  colonie.getCitizenManager().getCitizens().forEach(habille)
  // Les visiteurs de la taverne sont tenus par un autre registre
  colonie.getVisitorManager().getCivilianDataMap().values().forEach(habille)
  colonie.markDirty()
  return n
}

// Drapeau plante : entite item_display, le pied de la hampe au centre du bloc
function duneMat(level, type, maison, x, y, z, angle) {
  if (type == 'etendard') {                                  // un vrai bloc : il ondule et se casse comme toute banniere
    level.server.runCommandSilent('execute in ' + level.dimension + ' run setblock ' + x + ' ' + y + ' ' + z + ' white_banner[rotation='
      + (Math.round((angle + 180) / 22.5) & 15) + ']{patterns:[{pattern:"dune:maison_' + maison + '_toile",color:"white"}]}')
    return
  }
  level.server.runCommandSilent('execute in ' + level.dimension + ' run summon item_display ' + (x + 0.5) + ' ' + y + ' ' + (z + 0.5)
    + ' {Tags:["dune_drapeau"],item_display:"none",view_range:4f,Rotation:[' + angle + 'f,0f],item:{id:"dune:' + type + '_' + maison + '",count:1}}')
}

// Reprend le drapeau le plus proche (entite, ou etendard pose en bloc) ; rend l'identifiant de l'objet, ou null
function duneReprend(level, x, y, z) {
  let pres = null, bloc = null, objet = null, dist = 9
  level.getEntities().forEach(en => {
    if (!en.tags.contains('dune_drapeau')) return
    let d = en.distanceToSqr(x + 0.5, y + 1, z + 0.5)
    if (d < dist) { dist = d; pres = en }
  })
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 2; dy++) for (let dz = -1; dz <= 1; dz++) {
    let b = level.getBlock(x + dx, y + dy, z + dz), nom = String(b.id)
    if (nom != 'minecraft:white_banner' && nom != 'minecraft:white_wall_banner') continue
    let m = /dune:maison_([a-z]+)_toile/.exec(String(b.entityData)), d = dx * dx + dy * dy + dz * dz
    if (m && d < dist) { dist = d; bloc = b; objet = 'dune:etendard_' + m[1] }
  }
  if (bloc) { bloc.set('minecraft:air'); return objet }
  if (!pres) return null
  objet = String(pres.nbt.getCompound('item').getString('id'))
  pres.discard()
  return objet
}

// Clic avec un drapeau : le plante, ou accroche l'etendard au mur vise. Accroupi : reprend le plus proche.
BlockEvents.rightClicked(event => {
  let id = String(event.item.id)
  if (!/^dune:(mat|fanion|etendard)_/.test(id) || String(event.hand) != 'MAIN_HAND') return
  let { player, level, block } = event
  if (player.isCrouching()) {
    let objet = duneReprend(level, block.x, block.y, block.z)
    if (objet && !player.isCreative()) player.give(objet)
  } else {
    let [type, maison] = id.substring(5).split('_')
    let b = block.offset(event.facing), face = String(event.facing)
    if (!b.blockState.canBeReplaced() || face == 'down') return
    if (type == 'etendard' && face != 'up') duneMur(level, maison, b.x, b.y, b.z, face)
    else duneMat(level, type, maison, b.x, b.y, b.z, Math.round(player.yaw / 22.5) * 22.5)
    if (!player.isCreative()) event.item.shrink(1)
  }
  player.swing()
  event.cancel()
})
function duneMur(level, maison, x, y, z, face) {
  level.server.runCommandSilent('execute in ' + level.dimension + ' run setblock ' + x + ' ' + y + ' ' + z + ' white_wall_banner[facing='
    + face + ']{patterns:[{pattern:"dune:maison_' + maison + '_toile",color:"white"}]}')
}
// /dune_reprend <x y z> : la meme reprise, en commande
ServerEvents.commandRegistry(event => {
  const { commands: Commands, arguments: Arguments } = event
  event.register(Commands.literal('dune_reprend').requires(s => s.hasPermission(2))
    .then(Commands.argument('pos', Arguments.BLOCK_POS.create(event)).executes(c => {
      let p = Arguments.BLOCK_POS.getResult(c, 'pos'), o = duneReprend(c.source.level, p.x, p.y, p.z)
      if (o) c.source.sendSuccess(Component.literal('Repris : ' + o), false)
      else c.source.sendFailure(Component.literal('Aucun drapeau ici'))
      return o ? 1 : 0
    })))
})

// /dune_armer <x y z> <maison> : nourrit les gardes de la colonie et donne une lame de la Maison a ceux qui n'en ont pas
const DUNE_LAME_GARDE = { harkonnen: 'lame_harkonnen', atreides: 'lame_atreides', fremen: 'lame_crys', corrino: 'lame_sardaukar', contrebande: 'lame_contrebande' }
function duneArmer(ctx, pos, maison) {
  try {
    if (!DUNE_LAME_GARDE[maison]) { ctx.source.sendFailure(Component.literal('Maisons : ' + Object.keys(DUNE_LAME_GARDE).join(', '))); return 0 }
    let colonie = Java.loadClass('com.minecolonies.api.colony.IColonyManager').getInstance().getColonyByPosFromWorld(ctx.source.level, pos)
    if (colonie == null) { ctx.source.sendFailure(Component.literal('Pas de colonie ici')); return 0 }
    let n = 0, gardes = 0
    colonie.getCitizenManager().getCitizens().forEach(c => {
      let job = c.getJob()
      if (job == null || !String(job.getJobRegistryEntry().getKey()).endsWith(':knight')) return
      gardes++; c.setSaturation(20)
      let inv = c.getInventory(), libre = -1, arme = false
      for (let i = 0; i < inv.getSlots(); i++) {
        let s = inv.getStackInSlot(i)
        if (s.isEmpty()) { if (libre < 0) libre = i } else if (String(s.getId()).startsWith('dune:lame_')) arme = true
      }
      if (arme || libre < 0) return
      inv.insertItem(libre, Item.of('dune:' + DUNE_LAME_GARDE[maison]), false); c.markDirty(0); n++
    })
    ctx.source.sendSuccess(Component.literal(n + ' lames donnees, ' + gardes + ' gardes'), false)
    return 1
  } catch (e) { ctx.source.sendFailure(Component.literal('Echec : ' + e)); return 0 }
}
ServerEvents.commandRegistry(event => {
  const { commands: Commands, arguments: Arguments } = event
  event.register(Commands.literal('dune_armer').requires(s => s.hasPermission(2))
    .then(Commands.argument('pos', Arguments.BLOCK_POS.create(event))
      .then(Commands.argument('maison', Arguments.STRING.create(event))
        .executes(c => duneArmer(c, Arguments.BLOCK_POS.getResult(c, 'pos'), Arguments.STRING.getResult(c, 'maison'))))))
})
