// The filmbook, the dew collector and the price of sapho.
// Items and blocks: startup_scripts/dune_props2_blocks.js; models: tools/gen_props2_relief.py.

// ---------- filmbook: one short lesson a use ----------
const P2_LESSONS = ['wks.plants.p1', 'wks.storms.p1', 'wks.plants.p2', 'wks.storms.p2', 'wks.plants.p3', 'wks.storms.p3']
ItemEvents.rightClicked('dune:filmbook', e => {
  const p = e.player
  const i = p.persistentData.getInt('p2_lesson') % P2_LESSONS.length
  p.persistentData.putInt('p2_lesson', i + 1)
  p.tell(TR('props2.lesson', String(i + 1), String(P2_LESSONS.length)).color('gold'))
  p.tell(TR(P2_LESSONS[i]).color('gray'))
  soundAt(p.level, p.x, p.y + 1, p.z, 'minecraft:item.book.page_turn', 'players', 1, 1.4)
  e.cancel()
})

// ---------- dew collector: a little water at dawn, near plants ----------
const P2_DEW = { perDay: 4, reach: 3, from: 23000, to: 2000, night: 13000 }
const P2_PLANT = /creosote|saguaro|cactus|bush|sapling|fern|shoot|shrub|date_cluster|wkd_grass|short_grass|tall_grass|flower|wheat|potatoes|carrots|beetroots/
const p2Time = server => server.overworld().dayTime() % 24000
// one dawn straddles the turn of the day: count it once
const p2Day = server => Math.floor((server.overworld().dayTime() + 24000 - P2_DEW.from) / 24000)

global.dewHooks.tick = t => {
  const time = p2Time(t.level.server), night = time >= P2_DEW.night && time < P2_DEW.from
  const id = String(t.block.id), want = night ? 'dune:dew_collector_night' : 'dune:dew_collector'
  if (id != want) t.block.set(want)
}

function p2Planted(level, block) {
  for (let dx = -P2_DEW.reach; dx <= P2_DEW.reach; dx++)
    for (let dz = -P2_DEW.reach; dz <= P2_DEW.reach; dz++)
      for (let dy = -1; dy <= 1; dy++)
        if (P2_PLANT.test(String(level.getBlock(block.x + dx, block.y + dy, block.z + dz).id))) return true
  return false
}

function p2Gather(e) {
  const p = e.player, s = p.server, b = e.block
  if (e.hand != 'MAIN_HAND') return
  const bottle = e.item.id == 'minecraft:glass_bottle'
  if (!bottle && !e.item.isEmpty()) return
  const say = (key, color) => { p.setStatusMessage(TR('props2.dew.' + key).color(color)); e.cancel() }
  const time = p2Time(s), day = p2Day(s)
  if (time < P2_DEW.from && time >= P2_DEW.to) return say('dry', 'gold')
  if (!p2Planted(p.level, b)) return say('noplant', 'gold')
  const key = 'p2dew_' + p.level.dimension + '_' + b.x + '_' + b.y + '_' + b.z
  if (s.persistentData.getInt(key) == day + 1) return say('empty', 'gray')
  const had = p.persistentData.getInt('p2_dew_day') == day + 1 ? p.persistentData.getInt('p2_dew') : 0
  if (had >= P2_DEW.perDay) return say('enough', 'gray')
  s.persistentData.putInt(key, day + 1)
  p.persistentData.putInt('p2_dew_day', day + 1)
  p.persistentData.putInt('p2_dew', had + 1)
  if (bottle) {
    if (!p.isCreative()) e.item.count--
    p.give(Item.of('legendarysurvivaloverhaul:purified_water_bottle'))
  } else hydrate(p, 2)
  soundAt(p.level, b.x + 0.5, b.y + 0.5, b.z + 0.5, 'minecraft:item.bottle.fill', 'block', 1, 1.3)
  say('drop', 'aqua')
}
BlockEvents.rightClicked('dune:dew_collector', e => p2Gather(e))
BlockEvents.rightClicked('dune:dew_collector_night', e => p2Gather(e))
// the night block has no item of its own: it comes back as the collector
BlockEvents.broken('dune:dew_collector_night', e => {
  if (!e.player.isCreative()) e.block.popItem('dune:dew_collector')
})

// ---------- sapho: the mind runs, the body pays (called by dune_war.js) ----------
const P2_SAPHO = { after: 2400, crash: 600 }
function saphoPrice(p) {
  if (p.isCreative()) return
  const s = p.server, name = String(p.username), day = Math.floor(s.overworld().dayTime() / 24000) + 1
  if (p.persistentData.getInt('p2_sapho_day') == day) p.potionEffects.add('minecraft:nausea', 300, 0, false, false)
  p.persistentData.putInt('p2_sapho_day', day)
  p.tell(TR('props2.sapho.lips').color('dark_gray'))
  s.scheduleInTicks(P2_SAPHO.after, () => {
    const q = playerNamed(s, name)
    if (!q || !q.isAlive()) return
    q.potionEffects.add('minecraft:hunger', P2_SAPHO.crash, 0, false, false)
    q.potionEffects.add('minecraft:mining_fatigue', P2_SAPHO.crash, 0, false, false)
    q.setStatusMessage(TR('props2.sapho.crash').color('red'))
  })
}

ServerEvents.recipes(e => {
  e.shapeless('dune:filmbook', ['minecraft:iron_ingot', 'minecraft:redstone', 'minecraft:string', 'minecraft:glass_pane']).id('dune:p2_filmbook')
  e.shaped('dune:dew_collector', [' Q ', 'QGQ', ' S '], { Q: 'minecraft:quartz', G: 'minecraft:glass_pane', S: 'minecraft:sandstone' }).id('dune:p2_dew_collector')
})
