// The two seats of power on Arrakis, one of each per world: Arrakeen (structure dune:arrakeen, House Atreides)
// and Carthag (dune:carthag, House Harkonnen).
// - the officer and the guards appear the first time somebody comes near (probe in dune_camps.js)
// - the officer gives standing orders, one at a time, at most one per day: supplies, spice, plasteel,
//   or the death of an enemy captain; paid in solari and standing with the House
// - the Guild agent on Arrakis gives the coordinates
// Uses dune_smugglers.js (smugNow, smugNear, smugDays), dune_voyages.js (dv*), dune_camps.js (garde).
//
// k: prefix of the texts and of the data kept on the player (<k>_order, <k>_hit, <k>_next, <k>_done)
// task: custom task of the quest, chapters cf_atreides and cf_harkonnen
const DUNE_CITIES = {
  arrakeen: {
    side: 'atreides', k: 'ark', officer: 'atreides_officer', mark: 'atreides_officer', posts: 'atreides_g', why: 'orders',
    refuse: ['harkonnen'], prey: ['harkonnen'], reward: 'dune:holtzman_shield', task: '6B1D52C07A9E4F31', color: 'gold',
    orders: [
      { key: 'bread', item: 'minecraft:bread', n: 32, pay: 60 },
      { key: 'spice', item: 'dunemm:spice', n: 16, pay: 90 },
      { key: 'strike', n: 1, pay: 110 },
      { key: 'steel', item: 'dune:plasteel_sheet', n: 8, pay: 100 }
    ]
  },
  carthag: {
    side: 'harkonnen', k: 'ctg', officer: 'harkonnen_officer', mark: 'carthag_officer', posts: 'carthag_g', why: 'orders_carthag',
    refuse: ['atreides', 'fremen'], prey: ['atreides', 'fremen'], reward: 'dune:fusil_harkonnen', task: '3D7E90B51F2C6A48', color: 'red',
    orders: [
      { key: 'coal', item: 'minecraft:coal', n: 64, pay: 60 },
      { key: 'spice', item: 'dunemm:spice', n: 24, pay: 120 },
      { key: 'strike', n: 1, pay: 110 },
      { key: 'steel', item: 'dune:plasteel_sheet', n: 8, pay: 100 }
    ]
  },
  // Not a city: many stations, one planetologist in each, and in the terraformer, which is guarded.
  ecological_station: {
    many: true, side: 'fremen', k: 'eco', officer: 'planetologist', mark: 'eco_station', posts: 'eco_g', why: 'orders_eco',
    refuse: ['harkonnen'], prey: [], reward: 'dune:windtrap', task: '4B19E6D27C80F35A', color: 'green',
    orders: [
      { key: 'soil', item: 'dunemm:farmsand', n: 16, pay: 60 },
      { key: 'copper', item: 'minecraft:copper_ingot', n: 16, pay: 70 },
      { key: 'plants', item: 'dunemm:mesquite_sapling', n: 8, pay: 90 },
      { key: 'glass', item: 'minecraft:glass', n: 32, pay: 60 }
    ]
  }
}
const CITY_NAMES = Object.keys(DUNE_CITIES)
const CITY_REP = 3
const CITY_TOUR = 4               // orders before the reward

// mans the posts near the player; returns the name of the city whose officer has just appeared, or null
function cityStaff(server, p) {
  const dim = String(p.level.dimension)
  let found = null, posts = []
  p.level.getEntities().forEach(en => {
    if (String(en.type) !== 'minecraft:marker' || en.distanceToEntity(p) >= 48) return
    CITY_NAMES.forEach(name => {
      if (en.tags.contains(DUNE_CITIES[name].mark)) found = { name: name, m: en }
      else if (en.tags.contains(DUNE_CITIES[name].posts)) posts.push({ side: DUNE_CITIES[name].side, m: en })
    })
  })
  // the chunks of the city do not all load at once: every post is manned on its own
  posts.forEach(o => {
    server.runCommandSilent(`execute in ${dim} positioned ${o.m.x} ${o.m.y} ${o.m.z} run ${garde(o.side, '~ ~ ~', ',"dune_post"', Math.random() < 0.5)}`)
    o.m.discard()
  })
  if (!found) return null
  const who = DUNE_CITIES[found.name].officer
  const m = found.m
  server.runCommandSilent(`execute in ${dim} run easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${who}.npc.snbt ${m.x} ${m.y} ${m.z}`)
  if (!p.level.getEntities().find(en => en.tags.contains('dune_npc_' + who) && en.distanceToEntity(m) < 3))
    console.error(`[dune] the officer of ${found.name} did not appear at ${m.x} ${m.y} ${m.z}`)
  const quiet = m.tags.contains('terraformer_lead')   // the terraformer has its own words of arrival (dune_camps.js)
  m.discard()
  return quiet ? null : found.name
}

// ---------- the orders ----------
function cityOrder(p, c) {
  const key = String(p.persistentData.getString(c.k + '_order'))
  return c.orders.find(o => o.key === key) || null
}
function cityOrderText(c, o) { return TR(`${c.k}.order.${o.key}`, o.n) }
function cityReady(p, c, o) { return o.item ? dvCount(p, o.item) >= o.n : p.persistentData.getBoolean(c.k + '_hit') }
function cityRefuses(p, c) { return c.refuse.indexOf(String(getFaction(p))) >= 0 || getRep(p, c.side) < 0 }
function cityNext(p, c) { return c.orders[p.persistentData.getInt(c.k + '_done') % c.orders.length] }
// ends the order; wait: ticks before the next one
function cityClose(p, c, wait) {
  const d = p.persistentData
  d.putString(c.k + '_order', '')
  d.putBoolean(c.k + '_hit', false)
  d.putDouble(c.k + '_next', smugNow(p.server) + wait)
}
function cityOfficer(server, p, c) {
  const say = text => sietchSays(p, c.officer, text)
  const o = cityOrder(p, c)
  if (o) {
    if (cityReady(p, c, o)) return cityPay(server, p, c, o)
    say(TR('ark.pending', cityOrderText(c, o)))
    if (o.item) p.tell(TR('ark.progress', dvCount(p, o.item), o.n).color('gray'))
    dvTellraw(server, p, [dvButton('ark.drop', 'red', '/dune_orders drop')])
    return
  }
  if (cityRefuses(p, c)) return say(TR(c.k + '.refuse'))
  const wait = p.persistentData.getDouble(c.k + '_next') - smugNow(server)
  if (wait > 0) return say(TR('ark.wait', smugDays(wait)))
  const next = cityNext(p, c)
  say(TR(c.k + '.hello', cityOrderText(c, next)))
  dvTellraw(server, p, [dvButton('ark.accept', 'green', '/dune_orders accept', next.pay)])
}
// the city whose officer stands in front of the player
function cityNear(p) {
  const name = CITY_NAMES.find(n => smugNear(p, DUNE_CITIES[n].officer))
  return name ? DUNE_CITIES[name] : null
}
function cityAccept(server, p) {
  const c = cityNear(p)
  if (!c || cityOrder(p, c) || cityRefuses(p, c)) return
  const d = p.persistentData
  if (d.getDouble(c.k + '_next') > smugNow(server)) return
  const o = cityNext(p, c)
  d.putBoolean(c.k + '_hit', false)
  d.putString(c.k + '_order', o.key)
  sietchSays(p, c.officer, TR(c.k + '.accepted', cityOrderText(c, o)))
}
// /dune_orders alone: the orders still open
function cityStatus(server, p) {
  const open = CITY_NAMES.map(name => DUNE_CITIES[name]).filter(c => cityOrder(p, c))
  if (!open.length) p.tell(TR('ark.none').color('gray'))
  open.forEach(c => p.tell(TR('ark.pending', cityOrderText(c, cityOrder(p, c)))))
}
// in front of an officer: his order only; anywhere else: whatever is pending
function cityDrop(server, p) {
  const near = cityNear(p)
  CITY_NAMES.forEach(name => {
    const c = DUNE_CITIES[name]
    if ((near && near !== c) || !cityOrder(p, c)) return
    cityClose(p, c, SMUG_DAY)
    p.tell(TR('ark.dropped').color('gray'))
  })
}
function cityPay(server, p, c, o) {
  if (o.item) dvTake(p, o.item, o.n)
  const d = p.persistentData
  const done = d.getInt(c.k + '_done') + 1
  d.putInt(c.k + '_done', done)
  cityClose(p, c, SMUG_DAY)
  server.runCommandSilent(`give ${p.username} ${DV_MONEY.solari} ${o.pay}`)
  addRep(p, CITY_REP, c.why, c.side)
  sietchSays(p, c.officer, TR(c.k + '.paid', o.pay))
  if (done === CITY_TOUR) {
    server.runCommandSilent(`give ${p.username} ${c.reward}`)
    server.runCommandSilent(`ftbquests change_progress ${p.username} complete ${c.task}`)
    sietchSays(p, c.officer, TR(c.k + '.reward'))
  } else if (done < CITY_TOUR) p.tell(TR(c.k + '.count', done, CITY_TOUR).color('gray'))
}

// MineColonies raiders walk up to any player and push them around even when they may not hurt them.
// The guards of a city hold their post, and only come alive when an enemy is near or somebody strikes them.
ServerEvents.tick(e => {
  if (e.server.tickCount % 20 != 0) return
  let seen = {}
  e.server.players.forEach(p => {
    if (String(p.level.dimension) !== 'dune:arrakis') return
    p.level.getEntities().forEach(en => {
      if (!en.tags.contains('dune_post') || !en.isAlive() || en.distanceToEntity(p) > 64) return
      const k = String(en.uuid)
      if (!seen[k]) seen[k] = { en: en, up: false }
      if (p.isCreative() || p.isSpectator() || !p.isAlive() || en.distanceToEntity(p) > 24) return
      const side = en.tags.contains('camp_harkonnen') ? 'harkonnen' : 'atreides'
      if (mobHostile(en, p, side, []) || aAttaque(en, p)) seen[k].up = true
    })
  })
  Object.keys(seen).forEach(k => {
    let en = seen[k].en, up = seen[k].up
    if (en.isNoAi() === up) en.setNoAi(!up)
    // NoAI only stops their legs: they aim and shoot from a state machine of their own, paused at rate 0 (not saved with the mob)
    let mind = en.getAI()
    if ((mind.getTickRate() === 0) === up) mind.setTickRate(up ? 1 : 0)
  })
})

ItemEvents.entityInteracted(e => {
  if (String(e.target.type) !== 'easy_npc:humanoid' || String(e.hand) !== 'MAIN_HAND') return
  if (e.player.isCrouching() || String(e.player.mainHandItem.id) == 'dune:poison_vial') return // challenge, kanly or poisoned cup
  if (String(e.level.dimension) !== 'dune:arrakis') return // the same officers stand on the home worlds (dune_homeworld.js)
  CITY_NAMES.forEach(name => {
    if (e.target.tags.contains('dune_npc_' + DUNE_CITIES[name].officer)) cityOfficer(e.server, e.player, DUNE_CITIES[name])
  })
})

function cityStrike(en, p) {
  if (!p || !en.tags.contains('dune_capitaine')) return
  CITY_NAMES.forEach(name => {
    const c = DUNE_CITIES[name]
    if (!c.prey.some(f => en.tags.contains('camp_' + f))) return
    const o = cityOrder(p, c)
    if (!o || o.key !== 'strike' || p.persistentData.getBoolean(c.k + '_hit')) return
    p.persistentData.putBoolean(c.k + '_hit', true)
    p.tell(TR(c.k + '.hit').color('gold'))
  })
}
EntityEvents.death(e => cityStrike(e.entity, e.source.player))

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const cmd = C.literal('dune_orders')
  cmd.executes(later(cityStatus))
  cmd.then(C.literal('accept').executes(later(cityAccept)))
  cmd.then(C.literal('drop').executes(later(cityDrop)))
  cmd.then(C.literal('reset').requires(s => s.hasPermission(2)).then(C.argument('player', A.PLAYER.create(e)).executes(c => {
    const d = A.PLAYER.getResult(c, 'player').persistentData
    CITY_NAMES.forEach(name => {
      const k = DUNE_CITIES[name].k
      d.putString(k + '_order', '')
      d.putBoolean(k + '_hit', false)
      d.putDouble(k + '_next', 0)
      d.putInt(k + '_done', 0)
    })
    return 1
  })))
  e.register(cmd)
})

// ---------- where they are ----------
const ArkTagKey = Java.loadClass('net.minecraft.tags.TagKey')
const ArkRegistries = Java.loadClass('net.minecraft.core.registries.Registries')
const ArkRL = Java.loadClass('net.minecraft.resources.ResourceLocation')
const ArkPos = Java.loadClass('net.minecraft.core.BlockPos')
// {x, z} or null; searched once per world, then kept
function cityPos(server, name) {
  const d = server.persistentData
  const k = DUNE_CITIES[name].k
  if (d.contains(k + '_x')) return { x: d.getInt(k + '_x'), z: d.getInt(k + '_z') }
  let at = null
  try {
    at = server.getLevel('dune:arrakis').findNearestMapStructure(ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse('dune:' + name)), new ArkPos(0, 80, 0), 100, false)
  } catch (err) { console.error(`[dune] ${name} could not be located: ${err}`) }
  if (!at) return null
  d.putInt(k + '_x', at.x)
  d.putInt(k + '_z', at.z)
  return { x: at.x, z: at.z }
}
