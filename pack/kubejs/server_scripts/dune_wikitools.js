// Four things of the books the game had forgotten. Cutteray (the short lasgun that cuts rock), solido projector,
// Ixian damper, and the spice kitchen (rachag from akarso, spice coffee, spice beer). Their uses are our own rules.
// Rules: dune_wikitools_engine.js. Items: startup_scripts/dune_wikitools_items.js.

let WktHooks = null, WktPos = null, WktMode = null
try {
  WktHooks = Java.loadClass('net.neoforged.neoforge.common.CommonHooks')
  WktPos = Java.loadClass('net.minecraft.core.BlockPos')
  WktMode = Java.loadClass('net.minecraft.world.level.GameType')
} catch (err) { console.warn('[dune] the cutteray cannot ask the protections: it stays off. ' + err) }

const WKT_SESSION = 'wkts' + Math.floor(Math.random() * 1e9)
const wktImages = {} // player uuid -> { dim, x, y, z, until, tag }

const wktNow = s => Number(s.overworld().time)
const wktDay = s => Math.floor(wktNow(s) / 24000) + 1

// ---------- recipes ----------
ServerEvents.recipes(e => {
  e.shaped('dune:cutteray', ['GPP', ' MK', '  K'], { G: 'minecraft:glass_pane', P: 'dune:plasteel_sheet', M: 'create:precision_mechanism', K: 'minecraft:copper_ingot' }).id('dune:wkt_cutteray')
  e.shaped('dune:solido', [' G ', 'PMP', 'KRK'], { G: 'minecraft:glass', P: 'dune:plasteel_sheet', M: 'create:precision_mechanism', K: 'minecraft:copper_ingot', R: 'minecraft:redstone' }).id('dune:wkt_solido')
  e.shaped('dune:ix_damper', [' A ', 'IMI', 'IRI'], { A: 'minecraft:amethyst_shard', I: 'create:iron_sheet', M: 'create:precision_mechanism', R: 'minecraft:redstone' }).id('dune:wkt_damper')
  e.smoking('dune:rachag', 'dune:akarso').id('dune:wkt_rachag') // a smoker, or a Create fan over a fire
  const mix = (id, list, water, out, heat) => {
    const r = { type: 'create:mixing', ingredients: list.map(i => ({ item: i })).concat([{ type: 'neoforge:single', amount: water, fluid: 'minecraft:water' }]),
      results: [{ id: out, count: 2 }] }
    if (heat) r.heat_requirement = 'heated'
    e.custom(r).id('dune:wkt_' + id)
  }
  mix('coffee', ['dune:rachag', 'dunemm:spice'], 250, 'dune:spice_coffee', true)
  mix('beer', ['minecraft:wheat', 'minecraft:wheat', 'dunemm:spice'], 500, 'dune:spice_beer', false)
})

// ---------- akarso: found in the dry bushes of Arrakis ----------
BlockEvents.broken('minecraft:dead_bush', e => {
  const p = e.player
  // shears give the bush back: planted again, it would bear without end
  if (!p || !wormWorld(p) || p.isCreative() || String(p.mainHandItem.id) == 'minecraft:shears') return
  if (Math.random() < WKT_AKARSO) e.block.popItem(Item.of('dune:akarso'))
})

ItemEvents.foodEaten('dune:rachag', e => { e.player.potionEffects.add('minecraft:speed', 1200, 0) })
ItemEvents.foodEaten('dune:spice_coffee', e => {
  e.player.potionEffects.add('minecraft:speed', 3600, 0)
  e.player.potionEffects.add('minecraft:night_vision', 3600, 0)
})
ItemEvents.foodEaten('dune:spice_beer', e => { e.player.potionEffects.add('minecraft:absorption', 2400, 0) })

// ---------- cutteray ----------
// every block asks as if broken by hand: spawn, colonies, claims and our own guarded grounds refuse
function wktMay(p, level, x, y, z, block) {
  const pos = new WktPos(x, y, z)
  if (!level.mayInteract(p, pos)) return false
  return !WktHooks.fireBlockBreak(level, WktMode.SURVIVAL, p, pos, block.blockState).isCanceled()
}

function wktCut(p, level, block, face, polish) {
  const s = p.server, d = p.persistentData
  if (WktHooks == null || !p.mayBuild()) return false
  const rock = id => polish ? WKT_SMOOTH[id] !== undefined : WKT_ROCK.indexOf(id) >= 0
  if (!rock(String(block.id))) { p.setStatusMessage(TR(polish ? 'wkt.ray.nopolish' : 'wkt.ray.norock').color('gray')); return false }
  if (wktNow(s) < d.getDouble('wkt_ray_next')) return true
  d.putDouble('wkt_ray_next', wktNow(s) + WKT_RAY.wait)
  let charge = d.getInt('wkt_ray')
  if (charge <= 0 && dvCount(p, WKT_RAY.cell) < 1) { p.setStatusMessage(TR('wkt.ray.empty').color('red')); return true }
  const got = {}
  let n = 0
  wktCells(Number(block.x), Number(block.y), Number(block.z), face, polish ? 1 : 3).forEach(at => {
    const b = level.getBlock(at[0], at[1], at[2]), id = String(b.id)
    if (!rock(id) || !wktMay(p, level, at[0], at[1], at[2], b)) return
    b.set(polish ? WKT_SMOOTH[id] : 'minecraft:air')
    if (!polish) got[id] = (got[id] || 0) + 1
    n++
  })
  if (n == 0) { p.setStatusMessage(TR('wkt.ray.guarded').color('red')); return true }
  if (charge <= 0) { dvTake(p, WKT_RAY.cell, 1, 'wikitools'); charge = WKT_RAY.charge }
  d.putInt('wkt_ray', charge - 1)
  Object.keys(got).forEach(id => { p.give(Item.of(id, got[id])); ledItem(p, id, got[id], 'wikitools') }) // whole blocks, ready to build with
  p.setStatusMessage(TR('wkt.ray.charge', String(charge - 1), String(dvCount(p, WKT_RAY.cell))).color('aqua'))
  soundAt(level, block.x, block.y, block.z, 'minecraft:block.beacon.power_select', 'block', 2, 1.8)
  // in the open sand, the worm hears it like any drill (dune_noise.js)
  if (wormWorld(p) && noiseSand(level, p.x, p.z, 6)) noiseDrill(level, Math.floor(p.x), Math.floor(p.z), s.tickCount)
  return true
}

BlockEvents.rightClicked(e => {
  const p = e.player
  if (!p || String(e.hand) != 'MAIN_HAND') return
  const held = String(p.mainHandItem.id)
  if (held == WKT_RAY.item) { if (!wktCut(p, e.level, e.block, String(e.facing), p.isCrouching())) return }  // a chest or a door still opens
  else if (held == WKT_IMG.item && String(e.facing) == 'up') wktProject(p, e.block, p.isCrouching())
  else return
  e.cancel()
})

// ---------- solido projector ----------
function wktDrop(s, key) {
  const img = wktImages[key]
  if (!img) return
  s.runCommandSilent(`kill @e[type=minecraft:block_display,tag=${img.tag}]`)
  delete wktImages[key]
}

function wktProject(p, block, harvester) {
  const s = p.server, key = String(p.uuid)
  if (wktNow(s) < p.persistentData.getDouble('wkt_img_next')) return
  p.persistentData.putDouble('wkt_img_next', wktNow(s) + 40)
  if (dvCount(p, WKT_RAY.cell) < 1) { p.setStatusMessage(TR('wkt.img.empty').color('red')); return }
  wktDrop(s, key)
  dvTake(p, WKT_RAY.cell, 1, 'wikitools')
  const img = { dim: String(p.level.dimension), x: Number(block.x) + 0.5, y: Number(block.y) + 1, z: Number(block.z) + 0.5,
    until: wktNow(s) + WKT_IMG.seconds * 20, tag: 'wkto' + key.substring(0, 8) }
  wktImages[key] = img
  ;(harvester ? wktHarvester() : wktGarrison()).forEach(b => s.runCommandSilent(`execute in ${img.dim} run summon minecraft:block_display ${img.x} ${img.y} ${img.z} ` +
    `{Tags:["dune_wkt_img","${WKT_SESSION}","${img.tag}"],block_state:{Name:"minecraft:light_blue_stained_glass"},brightness:{sky:15,block:15},` +
    `transformation:{left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f],translation:[${b[0]}f,${b[1]}f,${b[2]}f],scale:[${b[3]}f,${b[4]}f,${b[5]}f]}}`))
  soundAt(p.level, img.x, img.y, img.z, 'minecraft:block.beacon.activate', 'block', 2, 1.6)
  p.tell(TR(harvester ? 'wkt.img.harvester' : 'wkt.img.garrison', String(WKT_IMG.seconds)).color('aqua'))
}

function wktSide(en) {
  try { return String(en.nbt.getString('DuneSide')) } catch (err) { return '' }
}

// Enemies far from the picture walk to it and forget the player; one that comes too close sees through it
function wktFool(s, key) {
  const img = wktImages[key], p = joueurs(s).filter(q => String(q.uuid) == key)[0]
  if (wktNow(s) >= img.until || !p || String(p.level.dimension) != img.dim) { wktDrop(s, key); if (p) p.tell(TR('wkt.img.off').color('gray')); return }
  let found = false
  const fooled = []
  p.level.getEntities().forEach(en => {
    if (en.isPlayer() || !en.isAlive() || !en.getNavigation) return
    const dx = en.x - img.x, dz = en.z - img.z, far = Math.sqrt(dx * dx + dz * dz)
    if (far > WKT_IMG.hear || Math.abs(en.y - img.y) > 16) return
    const prey = en.getTarget ? en.getTarget() : null
    if (!wktHostile(en.getTags(), wktSide(en), prey != null && prey.isPlayer())) return
    if (far <= WKT_IMG.seen) found = true
    else fooled.push(en)
  })
  if (found) { wktDrop(s, key); p.tell(TR('wkt.img.seen').color('red')); return }
  fooled.forEach(en => {
    en.setTarget(null)
    en.getNavigation().moveTo(img.x, img.y, img.z, 1)
  })
}

ServerEvents.tick(e => {
  const s = e.server, t = s.tickCount
  if (t % 20 != 7) return
  Object.keys(wktImages).forEach(key => wktFool(s, key))
  // pictures left by a restart
  if (t % 200 == 7) s.runCommandSilent(`kill @e[type=minecraft:block_display,tag=dune_wkt_img,tag=!${WKT_SESSION}]`)
})

// ---------- Ixian damper ----------
const wktDamped = p => p.persistentData.getBoolean('wkt_damp') && wktNow(p.server) < p.persistentData.getDouble('wkt_damp_until')

function wktSwitch(p) {
  const d = p.persistentData, now = wktNow(p.server)
  if (wktDamped(p)) { d.putBoolean('wkt_damp', false); p.tell(TR('wkt.damp.off').color('gray')); return }
  if (now >= d.getDouble('wkt_damp_until')) {
    if (dvCount(p, WKT_RAY.cell) < 1) { p.tell(TR('wkt.damp.empty').color('red')); return }
    dvTake(p, WKT_RAY.cell, 1, 'wikitools')
    d.putDouble('wkt_damp_until', now + WKT_DAMP.ticks)
  }
  d.putBoolean('wkt_damp', true)
  p.tell(TR('wkt.damp.on', String(Math.ceil((d.getDouble('wkt_damp_until') - now) / 1200))).color('aqua'))
}

ItemEvents.rightClicked(WKT_DAMP.item, e => { if (e.player && String(e.hand) == 'MAIN_HAND') wktSwitch(e.player) })

// dune_smugglers.js, when an offer is taken: nobody overheard it, so nobody sold it to the troops
function wktQuiet(p) {
  if (!wktDamped(p)) return
  if (String(p.persistentData.getString('smug_fate')) == 'trap') p.persistentData.putString('smug_fate', 'true')
  p.tell(TR('wkt.damp.deal').color('aqua'))
}

// Crouching by a host, the damper looks switched on but records: what they plot against your House, or whom they fight
function wktSpy(s, p, host) {
  const d = p.persistentData, mine = getFaction(p), day = wktDay(s), mark = 'wkt_spy_' + host
  if (!mine || mine == host) { p.tell(TR('wkt.spy.own').color('gray')); return }
  if (d.getInt(mark) == day) { p.tell(TR('wkt.spy.done').color('gray')); return }
  if (dvCount(p, WKT_RAY.cell) < 1) { p.tell(TR('wkt.damp.empty').color('red')); return }
  dvTake(p, WKT_RAY.cell, 1, 'wikitools')
  d.putInt(mark, day)
  if (Math.random() < WKT_DAMP.caught) { p.tell(TR('wkt.spy.caught', TR('faction.' + host)).color('red')); addRep(p, -WKT_DAMP.cost, 'wkt_spy', host); return }
  if (host == 'smugglers') { // which of today's offers are honest
    Object.keys(SMUG_RUNS).forEach(k => p.tell(TR('wkt.spy.run.' + smugFate(p, k), TR('voyage.dest.' + k)).color('gold')))
    return
  }
  const st = warGet(s), plot = leadThreat(st, mine)
  if (plot && plot.h == host && leadWatch(st, mine)) {
    warPut(s, st)
    s.tell(TR('lead.stopped.betrayal', warHouse(host), warHouse(mine)).color('gold'))
    return
  }
  const foes = warFoes(st, host)
  if (foes.length == 0) p.tell(TR('wkt.spy.nothing', TR('faction.' + host)).color('gray'))
  else foes.forEach(f => p.tell(TR('wkt.spy.foe', TR('faction.' + host), TR('faction.' + f)).color('gold')))
}

// ---------- the drinks: served to a host before talking, or sold to a tavern keeper ----------
function wktServe(s, p, host) {
  const d = p.persistentData, day = wktDay(s), mark = 'wkt_cup_' + host
  if (d.getInt(mark) == day) { p.tell(TR('wkt.bar.served').color('gray')); return }
  if (getRep(p, host) <= -50) { p.tell(TR('wkt.bar.refused', TR('faction.' + host)).color('red')); return }
  if (dvCount(p, 'dune:spice_coffee') < 1) return
  dvTake(p, 'dune:spice_coffee', 1)
  d.putInt(mark, day)
  const quiet = wktDamped(p)
  p.tell(TR(quiet ? 'wkt.bar.quiet' : 'wkt.bar.thanks', TR('faction.' + host)).color('gold'))
  addRep(p, WKT_BAR.rep + (quiet ? WKT_BAR.quiet : 0), 'wkt_coffee', host)
}

function wktSell(s, p, drink) {
  const d = p.persistentData, day = wktDay(s)
  if (d.getInt('wkt_sold_day') != day) { d.putInt('wkt_sold_day', day); d.putInt('wkt_sold', 0) }
  const n = Math.min(dvCount(p, drink), WKT_BAR.cups - d.getInt('wkt_sold'))
  if (n <= 0) { p.tell(TR('wkt.bar.full').color('gray')); return }
  dvTake(p, drink, n, 'wikitools')
  d.putInt('wkt_sold', d.getInt('wkt_sold') + n)
  p.give(Item.of('dune:solari', n * WKT_BAR.price[drink]))
  ledNote(p, 'wikitools', n * WKT_BAR.price[drink])
  p.tell(TR('wkt.bar.sold', String(n), String(n * WKT_BAR.price[drink])).color('gold'))
}

ItemEvents.entityInteracted(e => {
  const p = e.entity, t = e.target, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || String(t.type) != 'easy_npc:humanoid') return
  const held = String(p.mainHandItem.id), tags = t.getTags()
  const host = wktWho(tags, Object.keys(WKT_HOSTS)), tavern = wktWho(tags, WKT_TAVERNS)
  if (held == WKT_DAMP.item && host && p.isCrouching()) s.scheduleInTicks(1, () => wktSpy(s, p, WKT_HOSTS[host]))
  else if (held == 'dune:spice_coffee' && host) s.scheduleInTicks(1, () => wktServe(s, p, WKT_HOSTS[host]))
  else if (WKT_BAR.price[held] !== undefined && tavern) s.scheduleInTicks(1, () => wktSell(s, p, held))
  else return
  e.cancel()
})
