// The banquet hall of Kaitain (structure dune:kaitain_banquet). Once a game day one player pays for the meal at the great bowl
// in the middle of the table, and everyone at the table eats: the more guests, the longer the meal lasts in the body.
// The first meals raise the standing with the Emperor; the later ones only feed.
// The marker banquet_table stays in the world (dune_camps.js only takes its dune_spawn tag away).
const BANQUET = { price: 8, reach: 14, minutes: 5, most: 5, rep: 1, paid: 6 }

function banquetDay(p) { return Math.floor(Number(p.server.overworld().time) / 24000) + 1 }
function banquetServe(p) {
  const day = banquetDay(p)
  if (p.persistentData.getInt('banquet_day') == day) { p.tell(TR('banquet.done').color('gray')); return }
  if (dvCount(p, 'dune:solari') < BANQUET.price) { p.tell(TR('banquet.ask', String(BANQUET.price)).color('gold')); return }
  const guests = []
  p.server.players.forEach(q => {
    if (q.spectator || String(q.level.dimension) != String(p.level.dimension) || q.persistentData.getInt('banquet_day') == day) return
    const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z
    if (dx * dx + dy * dy + dz * dz <= BANQUET.reach * BANQUET.reach) guests.push(q)
  })
  if (poisonBowlCaught(p.server, guests)) return   // dune_poison.js
  guests.forEach(q => q.persistentData.putInt('banquet_day', day))   // first, so that two quick clicks pay for one meal
  dvTake(p, 'dune:solari', BANQUET.price, 'banquet')
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.bell.use', 'player', 0.6, 0.7)
  const minutes = BANQUET.minutes * Math.min(guests.length, BANQUET.most)
  guests.forEach(q => {
    q.potionEffects.add('minecraft:saturation', 40, 1)
    q.potionEffects.add('minecraft:regeneration', 200, 0)
    q.potionEffects.add('minecraft:health_boost', minutes * 1200, 0)
    q.tell(guests.length > 1 ? TR('banquet.shared', p.username, String(guests.length), String(minutes)).color('gold') : TR('banquet.alone', String(minutes)).color('gold'))
    const n = q.persistentData.getInt('banquet_count') + 1
    q.persistentData.putInt('banquet_count', n)
    if (n <= BANQUET.paid) addRep(q, BANQUET.rep, 'banquet', 'corrino')
  })
  poisonBowlServed(p.server, guests)
  if (typeof leadBanquet == 'function') leadBanquet(p.server, p) // dune_leaders.js: a marriage to celebrate
}
// The marker of the hall may load after those of its guards, and halls of older worlds have guards without the tag:
// every Sardaukar posted in the hall is made a host again, before the camps look for enemies (dune_camps.js).
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 20 != 10) return
  if (!s.players.filter(p => String(p.level.dimension) == 'dune:kaitain').length) return
  s.runCommandSilent('execute in dune:kaitain at @e[type=marker,tag=banquet_table] run tag @e[tag=camp_corrino,tag=!dune_host,tag=!dune_capitaine,distance=..24] add dune_host')
})
BlockEvents.rightClicked('create:basin', e => {
  const p = e.player, b = e.block
  if (!p || String(p.level.dimension) != 'dune:kaitain') return
  if (!resultat(e.server, `execute in dune:kaitain positioned ${b.x} ${b.y} ${b.z} if entity @e[type=marker,tag=banquet_table,distance=..3]`)) return
  if (String(e.hand) == 'MAIN_HAND') {
    if (String(p.mainHandItem.id) == 'dune:poison_vial') poisonBowl(p)
    else banquetServe(p)
  }
  e.cancel()   // both hands: nothing may be put into the bowl
})
