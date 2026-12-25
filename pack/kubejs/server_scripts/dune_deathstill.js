// The death-still (dune:death_still). The desert wastes no water: the body of a fallen fighter (dune:fallen_body,
// dropped in dune_survival.js) is carried to the still of a sietch, which takes it and gives its water to the tribe.
// The still is set beside the water seller of every sietch, in worlds already made too, as soon as a player is near.
// The first bodies of a day raise the standing with the Fremen, and every third one brings a literjon back.
const STILL = { day: 6, share: 3, rep: 1, refuse: ['harkonnen', 'corrino'] }

// A free spot beside the NPC: floor under it, two blocks of air, never on the NPC itself.
function deathStillSpot(level, en) {
  const x = Math.floor(en.x), y = Math.floor(en.y), z = Math.floor(en.z)
  const at = (dx, dy, dz) => level.getBlock(x + dx, y + dy, z + dz).blockState
  let ways = [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2], [2, -2], [-2, 2], [1, 0], [-1, 0], [0, 1], [0, -1]]
  for (let i = 0; i < ways.length; i++) {
    let dx = ways[i][0], dz = ways[i][1]
    for (let dy = 0; dy >= -1; dy--)
      if (at(dx, dy - 1, dz).blocksMotion() && at(dx, dy, dz).isAir() && at(dx, dy + 1, dz).isAir())
        return { x: x + dx, y: y + dy, z: z + dz }
  }
  return null
}
function deathStillPlace(server, p) {
  const near = `execute at ${p.username} if entity @e[tag=dune_npc_water_seller,tag=!dune_still_set,distance=..32]`
  if (!resultat(server, near)) return
  p.level.getEntities().forEach(en => {
    if (!en.tags.contains('dune_npc_water_seller') || en.tags.contains('dune_still_set') || en.distanceToEntity(p) > 32) return
    const at = deathStillSpot(p.level, en)
    if (!at) return
    server.runCommandSilent(`execute in ${p.level.dimension} run setblock ${at.x} ${at.y} ${at.z} dune:death_still`)
    en.addTag('dune_still_set')
  })
}
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 100 != 60) return
  s.players.forEach(p => { if (String(p.level.dimension) == 'dune:arrakis') deathStillPlace(s, p) })
})

function deathStillUse(server, p, block) {
  if (STILL.refuse.indexOf(String(getFaction(p))) >= 0) { p.tell(TR('still.refused').color('red')); return }
  if (String(p.mainHandItem.id) != 'dune:fallen_body') { p.tell(TR('still.empty').color('gold')); return }
  p.mainHandItem.shrink(1)
  const all = server.persistentData.getInt('still_water') + 1
  server.persistentData.putInt('still_water', all)
  soundAt(p.level, block.x, block.y, block.z, 'minecraft:block.brewing_stand.brew', 'block', 1, 0.6)
  server.runCommandSilent(`execute in ${p.level.dimension} run particle minecraft:falling_water ${block.x + 0.5} ${block.y + 1.1} ${block.z + 0.5} 0.2 0.1 0.2 0 20`)
  p.tell(TR('still.given', String(all)).color('aqua'))
  const d = p.persistentData, day = Math.floor(Number(server.overworld().time) / 24000) + 1
  if (d.getInt('still_day') != day) { d.putInt('still_day', day); d.putInt('still_today', 0) }
  const n = d.getInt('still_today') + 1
  d.putInt('still_today', n)
  if (n > STILL.day) { p.tell(TR('still.enough').color('gray')); return }
  addRep(p, STILL.rep, 'deathstill', 'fremen')
  if (n % STILL.share != 0) return
  p.give(Item.of('dune:literjon'))
  p.tell(TR('still.share').color('gold'))
}
BlockEvents.rightClicked('dune:death_still', e => {
  const p = e.player
  if (!p || String(e.hand) != 'MAIN_HAND') return
  deathStillUse(e.server, p, e.block)
  e.cancel()
})
