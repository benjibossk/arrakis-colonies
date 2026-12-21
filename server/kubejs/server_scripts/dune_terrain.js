// City terrain (admin)
// /dune_relief <x> <z> <rayon> : natural height min/max/median, without generating chunks
// /dune_terrasse <x> <z> <y> <rayon> <raccord> : plateau blended with a gentle slope into the terrain, one chunk per tick
const $Hauteur = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
const $Pos = Java.loadClass('net.minecraft.core.BlockPos')
let duneChantier = []

ServerEvents.commandRegistry(event => {
  const { commands: Commands, arguments: Arguments } = event
  const entier = (ctx, n) => Arguments.INTEGER.getResult(ctx, n)
  const arg = n => Commands.argument(n, Arguments.INTEGER.create(event))
  event.register(Commands.literal('dune_relief').requires(s => s.hasPermission(2))
    .then(arg('x').then(arg('z').then(arg('rayon').executes(ctx => {
      let niveau = ctx.source.level, src = niveau.getChunkSource(), h = []
      let x = entier(ctx, 'x'), z = entier(ctx, 'z'), r = entier(ctx, 'rayon')
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++)
        h.push(Number(src.getGenerator().getBaseHeight(x + Math.round(i * r / 4), z + Math.round(j * r / 4), $Hauteur.WORLD_SURFACE_WG, niveau, src.randomState())))
      h.sort((a, b) => a - b)
      ctx.source.sendSuccess(Component.literal('relief ' + h[0] + ' ' + h[80] + ' ' + h[40]), false)
      return 1
    })))))
  event.register(Commands.literal('dune_terrasse').requires(s => s.hasPermission(2))
    .then(arg('x').then(arg('z').then(arg('y').then(arg('rayon').then(arg('raccord').executes(ctx => {
      let c = { niveau: ctx.source.level, x: entier(ctx, 'x'), z: entier(ctx, 'z'), y: entier(ctx, 'y'), r: entier(ctx, 'rayon'), w: entier(ctx, 'raccord') }
      let m = c.r + c.w + 8
      for (let a = (c.x - m) >> 4; a <= (c.x + m) >> 4; a++)
        for (let b = (c.z - m) >> 4; b <= (c.z + m) >> 4; b++) duneChantier.push({ c: c, a: a, b: b })
      ctx.source.sendSuccess(Component.literal('chantier ' + duneChantier.length + ' chunks'), false)
      return 1
    })))))))
  event.register(Commands.literal('dune_chantier').requires(s => s.hasPermission(2)).executes(ctx => {
    ctx.source.sendSuccess(Component.literal('reste ' + duneChantier.length), false)
    return 1
  }))
})

ServerEvents.tick(event => {
  if (duneChantier.length == 0) return
  let k = duneChantier.shift()
  try { duneTerrasser(k.c, k.a, k.b) } catch (e) { console.error('dune_terrasse: ' + e); duneChantier = [] }
})

function duneTerrasser(c, a, b) {
  let air = Block.getBlock('minecraft:air').defaultBlockState()
  c.niveau.getChunk(a, b)
  for (let x = a * 16; x < a * 16 + 16; x++) for (let z = b * 16; z < b * 16 + 16; z++) {
    let dx = x - c.x, dz = z - c.z
    // square with rounded corners, wavy edge
    let d = Math.pow(Math.pow(Math.abs(dx), 6) + Math.pow(Math.abs(dz), 6), 1 / 6) + 4 * Math.sin(dx / 13) + 4 * Math.sin(dz / 17)
    let t = Math.min(1, Math.max(0, (d - c.r - 8) / c.w))
    if (t >= 1) continue
    t = t * t * (3 - 2 * t)
    let h = Number(c.niveau.getHeight($Hauteur.WORLD_SURFACE, x, z)) - 1
    let v = Math.round(c.y * (1 - t) + h * t)
    let dessus = c.niveau.getBlockState(new $Pos(x, Math.min(h, v), z))
    if (dessus.isAir()) dessus = Block.getBlock('minecraft:sand').defaultBlockState()
    for (let y = h + 1; y <= v; y++) c.niveau.setBlock(new $Pos(x, y, z), dessus, 18)
    for (let y = h; y > v; y--) c.niveau.setBlock(new $Pos(x, y, z), air, 18)
    if (t < 0.6) for (let y = v - 3; y <= v; y++) c.niveau.setBlock(new $Pos(x, y, z), Block.getBlock(y == v ? 'minecraft:sand' : 'minecraft:sandstone').defaultBlockState(), 18)
  }
}
