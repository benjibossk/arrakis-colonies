// MineColonies colonies of the Houses: founded by command (admin)
// /dune_colonie <x y z of the town hall> <pack> <name>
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
  // /dune_hutte <x y z> : puts back the extension forgotten by "structurize paste" in the plan's path
  event.register(
    Commands.literal('dune_hutte').requires(s => s.hasPermission(2))
      .then(Commands.argument('pos', Arguments.BLOCK_POS.create(event))
        .executes(ctx => duneReparerHutte(ctx, Arguments.BLOCK_POS.getResult(ctx, 'pos'))))
  )
  // /dune_drapeau <x y z in the colony> <house>
  event.register(
    Commands.literal('dune_drapeau').requires(s => s.hasPermission(2))
      .then(Commands.argument('pos', Arguments.BLOCK_POS.create(event))
        .then(Commands.argument('maison', Arguments.STRING.create(event))
          .executes(ctx => duneDrapeau(ctx, Arguments.BLOCK_POS.getResult(ctx, 'pos'), Arguments.STRING.getResult(ctx, 'maison')))))
  )
  // /dune_mat <x y z> <mast|pennant|standard> <house> <angle>: plants a flag
  event.register(
    Commands.literal('dune_mat').requires(s => s.hasPermission(2))
      .then(Commands.argument('pos', Arguments.BLOCK_POS.create(event))
        .then(Commands.argument('type', Arguments.STRING.create(event))
          .then(Commands.argument('maison', Arguments.STRING.create(event))
            .then(Commands.argument('angle', Arguments.INTEGER.create(event))
              .executes(ctx => {
                let p = Arguments.BLOCK_POS.getResult(ctx, 'pos')
                let maison = duneMaison(Arguments.STRING.getResult(ctx, 'maison'))
                let type = Arguments.STRING.getResult(ctx, 'type')
                if ((!DUNE_DRAPEAUX[maison] && DUNE_FLAGS_ONLY.indexOf(maison) < 0) || ['mat', 'fanion', 'etendard'].indexOf(String(type)) < 0) {
                  ctx.source.sendFailure(TR('colony.flag_usage', Object.keys(DUNE_DRAPEAUX).concat(DUNE_FLAGS_ONLY).join(', '))); return 0
                }
                duneMat(ctx.source.level, type, maison, p.x, p.y, p.z, Arguments.INTEGER.getResult(ctx, 'angle'))
                return 1
              })))))
  )
  // /dune_tenue <x y z in the colony> <house> : House outfits, names and flag for the whole colony
  event.register(
    Commands.literal('dune_tenue').requires(s => s.hasPermission(2))
      .then(Commands.argument('pos', Arguments.BLOCK_POS.create(event))
        .then(Commands.argument('maison', Arguments.STRING.create(event))
          .executes(ctx => {
            let pos = Arguments.BLOCK_POS.getResult(ctx, 'pos'), maison = String(Arguments.STRING.getResult(ctx, 'maison'))
            if (!duneDrapeau(ctx, pos, maison)) return 0
            let colonie = Java.loadClass('com.minecolonies.api.colony.IColonyManager').getInstance().getColonyByPosFromWorld(ctx.source.level, pos)
            let n = duneHabiller(colonie, maison)
            ctx.source.sendSuccess(TR('colony.residents', n, maison), true)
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
      src.sendFailure(TR('colony.no_hall', String(pack)))
      return 0
    }
    hut.setStructurePack(Packs.getStructurePack(pack))
    let colonie = Manager.createColony(level, pos, joueur, nom, pack)
    colonie.getServerBuildingManager().addNewBuilding(hut, level)
    // founded by an operator: never given up for want of the title (dune_found.js)
    if (fndDue(joueur)) fndFree(src.server, joueur)
    let maison = duneMaison(String(pack).toLowerCase())
    if (DUNE_DRAPEAUX[maison]) {
      duneDrapeau(ctx, pos, maison)
      duneHabiller(colonie, maison)
      // one great mast on each side of the town hall, outside the hut's plan; our own styles
      // ("House X - planet") carry their banners and keep the hut inside the hall
      if (!duneStyleMaison(pack)) {
        duneMat(level, 'mat', maison, pos.x + 3, pos.y, pos.z - 3, 0)
        duneMat(level, 'mat', maison, pos.x - 3, pos.y, pos.z - 3, 0)
      }
    }
    src.sendSuccess(TR('colony.founded', String(nom), colonie.getID()), true)
    return 1
  } catch (e) {
    console.error('dune_colonie: ' + e)
    src.sendFailure(TR('colony.failed', String(e)))
    return 0
  }
}

function duneReparerHutte(ctx, pos) {
  try {
    let hut = ctx.source.level.getBlockEntity(pos)
    if (hut == null) { ctx.source.sendFailure(TR('colony.no_hut')); return 0 }
    let chemin = String(hut.getBlueprintPath())
    chemin = chemin.split('\\').join('/')
    if (chemin.length > 0 && !chemin.endsWith('.blueprint')) chemin += '.blueprint'
    hut.setBlueprintPath(chemin); hut.setChanged()
    // the colony keeps its own copy of the path: fix it too, otherwise it overwrites the block's
    let bat = hut.getBuilding()
    if (bat != null) { bat.setBlueprintPath(chemin); bat.markDirty() }
    ctx.source.sendSuccess(TR('colony.blueprint', chemin), false)
    return 1
  } catch (e) {
    ctx.source.sendFailure(TR('colony.failed', String(e)))
    return 0
  }
}

// Flag of each House: the game's banner, entirely covered by the House cloth
const DUNE_MAISONS = ['harkonnen', 'atreides', 'fremen', 'corrino', 'contrebande', 'bene_gesserit']
// Flags and items say 'contrebande' where oaths and armour say 'smugglers'; MineColonies texture and
// name styles say 'benegesserit' where everything else says 'bene_gesserit'
const DUNE_ALIAS = { smugglers: 'contrebande', benegesserit: 'bene_gesserit' }
const DUNE_STYLE = { bene_gesserit: 'benegesserit' }
// House id behind the name of one of our building styles ("House Atreides - Arrakis", "Fremen - Sietch"), or null
function duneStyleMaison(nom) {
  let style = String(nom).toLowerCase().match(/^(?:house )?([a-z ]+?) - /)
  if (!style) return null
  let m = style[1].split(' ').join('_')
  m = DUNE_ALIAS[m] || m
  return DUNE_MAISONS.indexOf(m) < 0 ? null : m
}
// Accepts a House id or the name of a building style
function duneMaison(nom) {
  let m = String(nom)
  return duneStyleMaison(m) || DUNE_ALIAS[m] || m
}
// Flags of powers that are not a House of a colony: /dune_mat plants them, /dune_drapeau and /dune_tenue refuse them
const DUNE_FLAGS_ONLY = ['guild']
const DUNE_DRAPEAUX = {}
DUNE_MAISONS.forEach(m => { DUNE_DRAPEAUX[m] = [['dune:maison_' + m + '_toile', 'white']] })

function duneDrapeau(ctx, pos, maison) {
  try {
    maison = duneMaison(maison)
    let motifs = DUNE_DRAPEAUX[maison]
    if (!motifs) { ctx.source.sendFailure(TR('colony.houses', Object.keys(DUNE_DRAPEAUX).join(', '))); return 0 }
    let colonie = Java.loadClass('com.minecolonies.api.colony.IColonyManager').getInstance().getColonyByPosFromWorld(ctx.source.level, pos)
    if (colonie == null) { ctx.source.sendFailure(TR('colony.none')); return 0 }
    let liste = motifs.map(m => '{pattern:"' + (m[0].includes(':') ? m[0] : 'minecraft:' + m[0]) + '",color:"' + m[1] + '"}').join(',')
    let objet = Item.of('minecraft:white_banner[banner_patterns=[' + liste + ']]')
    colonie.setColonyFlag(objet.get(Java.loadClass('net.minecraft.core.component.DataComponents').BANNER_PATTERNS))
    ctx.source.sendSuccess(TR('colony.flag_set', maison, String(colonie.getName())), false)
    return 1
  } catch (e) {
    ctx.source.sendFailure(TR('colony.failed', String(e)))
    return 0
  }
}

// House outfit and names; renames the residents already there
function duneHabiller(colonie, maison) {
  let style = DUNE_STYLE[duneMaison(maison)] || duneMaison(maison)
  colonie.setTextureStyle(style)
  colonie.setNameStyle(style)
  let n = 0
  let habille = c => { c.setGenderAndGenerateName(c.isFemale()); c.markDirty(0); n++
    c.getEntity().ifPresent(en => en.setCustomName(Component.literal(c.getName()))) }
  colonie.getCitizenManager().getCitizens().forEach(habille)
  // Tavern visitors are held by another registry
  colonie.getVisitorManager().getCivilianDataMap().values().forEach(habille)
  colonie.markDirty()
  return n
}

// Planted flag: item_display entity, the foot of the pole at the block centre
function duneMat(level, type, maison, x, y, z, angle) {
  if (type == 'etendard') {                                  // a real block: it waves and breaks like any banner
    level.server.runCommandSilent('execute in ' + level.dimension + ' run setblock ' + x + ' ' + y + ' ' + z + ' white_banner[rotation='
      + (Math.round((angle + 180) / 22.5) & 15) + ']{patterns:[{pattern:"dune:maison_' + maison + '_toile",color:"white"}]}')
    return
  }
  level.server.runCommandSilent('execute in ' + level.dimension + ' run summon item_display ' + (x + 0.5) + ' ' + y + ' ' + (z + 0.5)
    + ' {Tags:["dune_drapeau"],item_display:"none",view_range:4f,Rotation:[' + angle + 'f,0f],item:{id:"dune:' + type + '_' + maison + '",count:1}}')
}

// Picks up the nearest flag (entity, or standard placed as a block); returns the item id, or null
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
    let m = /dune:maison_([a-z_]+?)_toile/.exec(String(b.entityData)), d = dx * dx + dy * dy + dz * dz
    if (m && d < dist) { dist = d; bloc = b; objet = 'dune:etendard_' + m[1] }
  }
  if (bloc) { bloc.set('minecraft:air'); return objet }
  if (!pres) return null
  objet = String(pres.nbt.getCompound('item').getString('id'))
  pres.discard()
  return objet
}

// Click with a flag: plants it, or hangs the standard on the targeted wall. Sneaking: picks up the nearest.
BlockEvents.rightClicked(event => {
  let id = String(event.item.id)
  if (!/^dune:(mat|fanion|etendard)_/.test(id) || String(event.hand) != 'MAIN_HAND') return
  let { player, level, block } = event
  if (player.isCrouching()) {
    let objet = duneReprend(level, block.x, block.y, block.z)
    if (objet && !player.isCreative()) player.give(objet)
  } else {
    let coupe = id.indexOf('_'), type = id.substring(5, coupe), maison = id.substring(coupe + 1)
    let b = block.offset(event.facing), face = String(event.facing)
    if (!b.blockState.canBeReplaced() || face == 'down') return
    if (type == 'etendard' && face != 'up') duneMur(level, maison, b.x, b.y, b.z, face)
    else duneMat(level, type, maison, b.x, b.y, b.z, Math.round(yawOf(player) / 22.5) * 22.5)
    if (!player.isCreative()) event.item.shrink(1)
  }
  player.swing()
  event.cancel()
})
function duneMur(level, maison, x, y, z, face) {
  level.server.runCommandSilent('execute in ' + level.dimension + ' run setblock ' + x + ' ' + y + ' ' + z + ' white_wall_banner[facing='
    + face + ']{patterns:[{pattern:"dune:maison_' + maison + '_toile",color:"white"}]}')
}
// /dune_reprend <x y z> : the same pick-up, as a command
ServerEvents.commandRegistry(event => {
  const { commands: Commands, arguments: Arguments } = event
  event.register(Commands.literal('dune_reprend').requires(s => s.hasPermission(2))
    .then(Commands.argument('pos', Arguments.BLOCK_POS.create(event)).executes(c => {
      let p = Arguments.BLOCK_POS.getResult(c, 'pos'), o = duneReprend(c.source.level, p.x, p.y, p.z)
      if (o) c.source.sendSuccess(TR('colony.picked_up', String(o)), false)
      else c.source.sendFailure(TR('colony.no_flag'))
      return o ? 1 : 0
    })))
})

// /dune_armer <x y z> <house>: feeds the colony's guards and gives a House blade to those without one
const DUNE_LAME_GARDE = { harkonnen: 'lame_harkonnen', atreides: 'lame_atreides', fremen: 'lame_crys', corrino: 'lame_sardaukar', contrebande: 'lame_contrebande', bene_gesserit: 'lame_gom_jabbar' }
function duneArmer(ctx, pos, maison) {
  try {
    maison = duneMaison(maison)
    if (!DUNE_LAME_GARDE[maison]) { ctx.source.sendFailure(TR('colony.houses', Object.keys(DUNE_LAME_GARDE).join(', '))); return 0 }
    let colonie = Java.loadClass('com.minecolonies.api.colony.IColonyManager').getInstance().getColonyByPosFromWorld(ctx.source.level, pos)
    if (colonie == null) { ctx.source.sendFailure(TR('colony.none')); return 0 }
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
    ctx.source.sendSuccess(TR('colony.armed', n, gardes), false)
    return 1
  } catch (e) { ctx.source.sendFailure(TR('colony.failed', String(e))); return 0 }
}
ServerEvents.commandRegistry(event => {
  const { commands: Commands, arguments: Arguments } = event
  event.register(Commands.literal('dune_armer').requires(s => s.hasPermission(2))
    .then(Commands.argument('pos', Arguments.BLOCK_POS.create(event))
      .then(Commands.argument('maison', Arguments.STRING.create(event))
        .executes(c => duneArmer(c, Arguments.BLOCK_POS.getResult(c, 'pos'), Arguments.STRING.getResult(c, 'maison'))))))
})

// Building styles earned in play. dune-pillards (StyleLock.java) refuses the style to players without the tag;
// the last quest gives it, and every ultimate goal of a House will call the same command.
ServerEvents.commandRegistry(event => {
  const { commands: Commands, arguments: Arguments } = event
  event.register(Commands.literal('dune_style').requires(s => s.hasPermission(2))
    .then(Commands.argument('joueur', Arguments.PLAYER.create(event)).then(Commands.argument('style', Arguments.WORD.create(event))
      .executes(c => {
        let p = Arguments.PLAYER.getResult(c, 'joueur'), style = Arguments.WORD.getResult(c, 'style')
        if (style != 'muaddib') return 0
        if (!p.tags.contains('dune_muaddib')) { p.tags.add('dune_muaddib'); p.tell(TR('style.muaddib').color('gold')) }
        return 1
      }))))
})
