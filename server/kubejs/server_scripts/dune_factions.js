// Reputation of the six factions, oaths, merchant caravans
const REP = {
  fremen:    { couleur: 'gold',
               rangs: [[50], [25], [10], [0], [-100]] },
  atreides:  { couleur: 'green',
               rangs: [[50], [25], [10], [0], [-100]] },
  harkonnen: { couleur: 'red',
               rangs: [[50], [25], [10], [0], [-100]] },
  corrino:   { couleur: 'yellow',
               rangs: [[50], [25], [10], [0], [-100]] },
  smugglers: { couleur: 'dark_aqua',
               rangs: [[50], [25], [10], [0], [-100]] },
  bene_gesserit: { couleur: 'light_purple',
               rangs: [[50], [25], [10], [0], [-100]] }
}
// Who stands with whom. Allies are welcome in each other's camps, enemies are attacked there.
const DUNE_SIDES = {
  fremen:    { allies: ['atreides'], enemies: ['harkonnen', 'corrino'] },
  atreides:  { allies: ['fremen'], enemies: ['harkonnen', 'corrino'] },
  harkonnen: { allies: ['corrino'], enemies: ['atreides', 'fremen', 'smugglers'] },
  corrino:   { allies: ['harkonnen'], enemies: ['atreides', 'fremen', 'smugglers'] },
  smugglers: { allies: [], enemies: ['harkonnen', 'corrino'] },
  bene_gesserit: { allies: [], enemies: [] }
}
// true when a player sworn to "mine" is at home with faction f
const duneIsFriend = (mine, f) => mine == f || (mine != '' && DUNE_SIDES[f] != null && DUNE_SIDES[f].allies.indexOf(mine) >= 0)
// rank = index (0 best .. 4 worst) so changes compare cleanly; names come from the lang files
const rank = (r, f) => REP[f || 'fremen'].rangs.findIndex(([m]) => r >= m)
const rankKey = (r, f) => 'rank.' + (f || 'fremen') + '.' + rank(r, f)
const getRep = (p, f) => p.persistentData.getInt('rep_' + (f || 'fremen'))

function addRep(p, n, why, f) {
  f = f || 'fremen'
  if (!REP[f] || n == 0) return
  const before = getRep(p, f), after = Math.max(-100, Math.min(100, before + n))
  p.persistentData.putInt('rep_' + f, after)
  if (n > 0 && typeof bnrDeed == 'function') bnrDeed(p, n, why, f)   // dune_standard.js
  const c = n >= 0 ? 'green' : 'red'
  p.server.runCommandSilent(`title ${p.username} actionbar ${TJ('rep.change', c, TO('faction.' + f), (n >= 0 ? '+' : '') + n, TO('why.' + why), String(after))}`)
  if (rank(after, f) != rank(before, f)) p.tell(TR('rep.rank_up', TR('faction.' + f), TR(rankKey(after, f))).color(REP[f].couleur))
}
// several factions at once: { fremen: 1, atreides: 1, harkonnen: -1 }
function addReps(p, m, why) { for (let f in m) addRep(p, m[f], why, f) }

// What fighting can bring in one game day (20 minutes, sleeping does not shorten it): a dark room full of
// soldiers must not replace the story. Losses are never limited. Shown to the player once a day.
const KILL_CAP = { rep: 10, solari: 60 }   // rep: for each faction
function killAllowed(p, key, n, max) {
  const d = p.persistentData, day = Math.floor(Number(p.server.overworld().time) / 24000) + 1
  let c = d.getCompound('kill_day')
  if (c.getInt('day') != day) { c = new $CompoundTag(); c.putInt('day', day) }
  const ok = Math.max(0, Math.min(n, max - c.getInt(key)))
  c.putInt(key, c.getInt(key) + ok)
  if (ok < n && !c.getBoolean('told')) { c.putBoolean('told', true); p.tell(TR('rep.kill_cap').color('gray')) }
  d.put('kill_day', c)
  return ok
}
function killReps(p, m, why) { for (let f in m) addRep(p, m[f] > 0 ? killAllowed(p, f, m[f], KILL_CAP.rep) : m[f], why, f) }

const HARKONNEN = ['dune_creatures:harkonnen_trooper', 'dune_creatures:harkonnen_rifleman', 'dune_creatures:harkonnen_overseer',
  'minecolonies:barbarian', 'minecolonies:archerbarbarian', 'minecolonies:chiefbarbarian',
  'minecolonies:campbarbarian', 'minecolonies:camparcherbarbarian', 'minecolonies:campchiefbarbarian']
// MineColonies norse raiders, re-dressed as Sardaukar
const SARDAUKAR = ['dune_creatures:sardaukar', 'minecolonies:shieldmaiden', 'minecolonies:norsemenarcher', 'minecolonies:norsemenchief',
  'minecolonies:campshieldmaiden', 'minecolonies:campnorsemenarcher', 'minecolonies:campnorsemenchief']
// Patrols of the dune_creatures mod that belong to no camp and no raid
const FREMEN_PATROL = ['dune_creatures:fremen_warrior', 'dune_creatures:fremen_rifleman']
const BRIGANDS = ['dune_creatures:brigand', 'dune_creatures:brigand_rifleman']
// Solaris on enemies
EntityEvents.death(e => {
  if (!e.source.player) return
  const id = String(e.entity.type)
  const n = HARKONNEN.includes(id) || BRIGANDS.includes(id) ? 1 + Math.floor(Math.random() * 3) : SARDAUKAR.includes(id) ? 2 + Math.floor(Math.random() * 4) : 0
  const paid = n > 0 ? killAllowed(e.source.player, 'solari', n, KILL_CAP.solari) : 0
  if (paid > 0) {
    e.entity.block.popItem(Item.of('dune:solari', paid))
    ledCoins(e.server, 'kill', paid)
  }
})
EntityEvents.death(e => {
  const p = e.source.player
  if (!p) return
  const ent = e.entity, id = String(ent.type)
  if (ent.tags.contains('dune_fnd_foe')) return   // of a founding mission (dune_found_houses.js): nobody's reputation moves
  const mine = getFaction(p)
  const camp = duneCampOf(ent)
  const raider = HARKONNEN.includes(id) ? pillardMaison(ent) : null // a raider dressed by dune_raids.js
  if (raider) killReps(p, duneKillRep(mine, raider), 'raider')
  else if (camp) killReps(p, duneKillRep(mine, camp), camp == 'harkonnen' ? 'camp_soldier' : 'guard_slain')
  else if (HARKONNEN.includes(id) && !ent.tags.contains('dune_store')) killReps(p, mine == 'harkonnen' ? { harkonnen: -3 } : { fremen: 1, atreides: 1, harkonnen: -1 }, 'harkonnen')
  else if (SARDAUKAR.includes(id)) killReps(p, mine == 'corrino' ? { corrino: -3 } : { fremen: 3, atreides: 2, harkonnen: -1, corrino: -1 }, 'sardaukar')
  else if (FREMEN_PATROL.includes(id)) { if (!ent.tags.contains('dop_foe')) killReps(p, mine == 'harkonnen' || mine == 'corrino' ? { fremen: -1, harkonnen: 1 } : { fremen: -4 }, 'patrol_fremen') } // those of a mission (dune_ops.js) cost no name
  else if (BRIGANDS.includes(id)) killReps(p, mine == 'smugglers' ? { smugglers: -1 } : { atreides: 1, corrino: 1 }, 'brigand')
  else if (ent.tags.contains('fremen')) killReps(p, { fremen: -50, harkonnen: 5 }, 'fremen_murdered')
  else if (ent.tags.contains('atreides')) killReps(p, { atreides: -50, harkonnen: 5 }, 'atreides_murdered')
  else if (ent.tags.contains('harkonnen')) killReps(p, { harkonnen: -50, atreides: 3, fremen: 2 }, 'harkonnen_murdered')
  else if (ent.tags.contains('bene_gesserit')) killReps(p, { bene_gesserit: -50, atreides: -5, corrino: -5 }, 'sister_murdered')
  else if (ent.tags.contains('smugglers')) killReps(p, { smugglers: -50 }, 'member_murdered')
  else if (ent.tags.contains('corrino')) killReps(p, { corrino: -50, atreides: 3 }, 'member_murdered')
})

// Which faction's camp a guard belongs to ('' when it is not a camp guard).
// Guards of older saves and of worldgen fortresses only carry dune_camp: they are Harkonnen.
function duneCampOf(ent) {
  if (!ent.tags.contains('dune_camp')) return ''
  const f = Object.keys(DUNE_SIDES).find(k => ent.tags.contains('camp_' + k))
  return f || 'harkonnen'
}
// Reputation change for killing a guard of faction f
function duneKillRep(mine, f) {
  const m = {}
  if (!DUNE_SIDES[f]) return m      // House Synoche of Enfeil: nobody on Arrakis answers for it
  if (duneIsFriend(mine, f)) { m[f] = -3; return m }
  m[f] = -1
  DUNE_SIDES[f].enemies.forEach(x => { if (x != f) m[x] = 1 })
  return m
}

// Riding the worm pleases the Fremen (called by dune_survival.js when a ride starts)
function rideRep(p) {
  const last = p.persistentData.getLong('rep_worm')
  // World time, not tickCount: tickCount restarts at 0 with the server
  const now = p.level.time
  if (now - last > 12000 || last == 0 || last > now) { p.persistentData.putLong('rep_worm', now); addRep(p, 3, 'worm', 'fremen'); lrAdd(p, 'ver', 1) }
}

// Every reputation of the player, and the week of the Landsraad: the Arrakis Guide and the counsellor (dune_counsel.js)
function repPage(p) {
  const f0 = getFaction(p)
  p.tell((f0 ? TR('rep.header_oath', TR('house.' + f0)) : TR('rep.header')).color('gold'))
  Object.keys(REP).forEach(f => {
    const r = getRep(p, f)
    const next = REP[f].rangs.slice().reverse().find(([m]) => m > r)
    p.tell((next ? TR('rep.line_next', TR('faction.' + f), r, TR(rankKey(r, f)), TR('rank.' + f + '.' + REP[f].rangs.indexOf(next)), next[0])
                 : TR('rep.line', TR('faction.' + f), r, TR(rankKey(r, f)))).color(REP[f].couleur))
  })
  landsraadInfo(p)
}
// Sneak + right-click with the Arrakis Guide
ItemEvents.rightClicked('patchouli:guide_book', e => {
  const p = e.player
  if (!p.isShiftKeyDown()) return
  repPage(p)
  cslButton(p.server, p)   // the counsellor, from anywhere
  e.cancel()
})

// Costumes of the troops met in the late eras (dune_armures.js): one caravan sells each of them, for solari, once one of its missions is won
const ERA_OUTFITS = {
  fishspeaker: { by: 'atreides', after: ['e4_order'] },
  fishcommander: { by: 'atreides', after: ['e4_friends'] },
  facedancer: { by: 'smugglers', after: ['e4_crossing'] },
  tleilaxu: { by: 'smugglers', after: ['e5_sheeana'] },
  matretrooper: { by: 'smugglers', after: ['e5_keep'] },
  matre: { by: 'bene_gesserit', after: ['e5_captive'] },
  tegveteran: { by: 'bene_gesserit', after: ['e5_soldiers', 'e5_last'] },
  rakispriest: { by: 'fremen', after: ['e5_village', 'e5_priest'] },
  nursery: { by: 'fremen', after: ['e4_goygoa'] }, // the four people of dune_late_faces.js
  signaller: { by: 'atreides', after: ['e5_drill'] },
  skywatcher: { by: 'atreides', after: ['e5_drill'] },
  weigher: { by: 'atreides', after: ['e6_stones'] }
}
const ERA_OUTFIT_PRICE = { helmet: 24, chestplate: 40, leggings: 32, boots: 16 }
// [item, solari] for each piece the caravan of faction f may sell; done: the missions won (opsLoad)
function eraOutfits(f, done) {
  const list = []
  Object.keys(ERA_OUTFITS).forEach(job => {
    if (ERA_OUTFITS[job].by != f || !ERA_OUTFITS[job].after.some(id => !!done[id])) return
    Object.keys(ERA_OUTFIT_PRICE).forEach(piece => list.push(['dune:' + job + '_' + piece, ERA_OUTFIT_PRICE[piece]]))
  })
  return list
}

// Offers of each faction according to the rank and the House (housePrice) of the player who brings the caravan
function offers(f, p) {
  const r = getRep(p, f)
  // price in solari: a second stack past 64, never more than two (housePrice)
  const o = (price, sid, sc, uses) => {
    const n = housePrice(p, f, sid, price)
    return `{buy:{id:"dune:solari",count:${Math.min(n, 64)}},${n > 64 ? `buyB:{id:"dune:solari",count:${n - 64}},` : ''}sell:{id:"${sid}",count:${sc}},maxUses:${uses},rewardExp:0b}`
  }
  const war = warMarket(warGet(p.server)).state
  const price = typeof ltwPrice == 'function' ? ltwPrice(war, p.server) : WAR_PRICES[war] // dune_war_engine.js, dune_latewar.js
  const sell = typeof tbtSpice == 'function' ? tbtSpice(p, f, price.sell) : price.sell   // dune_tribute.js: less from the Empire when late
  // spice is a good like another: the caravans buy it and sell it, nothing is paid with it (docs/SPICE_PAYMENTS.md)
  const list = [`{buy:{id:"dunemm:spice",count:4},sell:{id:"dune:solari",count:${sell}},maxUses:32,rewardExp:0b}`, `{buy:{id:"dune:solari",count:${price.buy}},sell:{id:"dunemm:spice",count:4},maxUses:32,rewardExp:0b}`]
  // up to two stacks: [id, count], [id, count]
  const deal = (a, b, sid, uses) => `{buy:{id:"${a[0]}",count:${a[1]}},${b ? `buyB:{id:"${b[0]}",count:${b[1]}},` : ''}sell:{id:"${sid}",count:1},maxUses:${uses},rewardExp:0b}`
  // Off-world imports: nothing of this grows or lies under the sand of Arrakis
  list.push(o(5, 'minecraft:andesite', 16, 32), o(8, 'create:zinc_ingot', 4, 32), o(8, 'minecraft:copper_ingot', 8, 32), o(10, 'minecraft:iron_ingot', 4, 32),
    o(8, 'dunemm:plastic_fibers', 4, 32), o(15, 'dunemm:plasteel_ingot', 2, 32), o(5, 'minecraft:cactus', 4, 16),
    o(5, 'dunemm:mesquite_sapling', 2, 16), o(8, 'dunemm:mesquite_planks', 16, 32),
    o(5, 'minecraft:coal', 6, 32), o(8, 'minecraft:stripped_oak_log', 8, 32), o(8, 'minecraft:leather', 4, 32), o(40, 'minecraft:diamond', 1, 16), o(60, 'create:blaze_burner', 1, 4))
  // What a colony founds its cook, its hospital and its stables with (the hut blocks ask for one of these)
  list.push(o(5, 'minecraft:apple', 4, 8), o(5, 'minecraft:carrot', 4, 8), o(5, 'minecraft:egg', 4, 8), o(5, 'minecraft:poppy', 4, 8),
    o(8, 'minecraft:beef', 2, 8), o(8, 'minecraft:porkchop', 2, 8), o(8, 'minecraft:rabbit', 2, 8))
  if (r >= 25) list.push(o(120, 'dunemm:wormteeth', 1, 2)) // the worm must be met; trade is the second path
  if (f == 'fremen') {
    list.push(o(8, 'legendarysurvivaloverhaul:purified_water_bottle', 2, 16), o(20, 'dune:literjon', 1, 8), o(10, 'dunemm:farmsand', 4, 8))
    if (r >= 10) list.push(deal(['dune:solari', 16], null, 'dune:maker_hook', 2), o(30, 'dune_worms:thumper', 1, 2))
    if (r >= 10) list.push(o(75, 'dune:fremkit', 1, 1))
    if (r >= 25) ['helmet', 'chestplate', 'leggings', 'boots'].forEach(s => list.push(o(50, 'dunemm:stillsuit_' + s, 1, 1)))
    if (r >= 50) list.push(o(80, 'dunemm:crysknife', 1, 1))
  } else if (f == 'atreides') {
    list.push(o(10, 'minecraft:bread', 6, 16), o(15, 'dune:plasteel_sheet', 2, 8), o(13, 'legendarysurvivaloverhaul:purified_water_bottle', 2, 8))
    if (r >= 10) list.push(o(35, 'minecraft:shield', 1, 2), o(25, 'minecraft:spyglass', 1, 2))
    if (r >= 25) list.push(o(60, 'dune:holtzman_shield', 1, 1))
    if (r >= 50) list.push(o(100, 'dune:fusil_lasgun', 1, 1))
  } else if (f == 'corrino') {
    list.push(o(13, 'minecraft:golden_carrot', 6, 16), o(20, 'dune:plasteel_sheet', 3, 8))
    if (r >= 10) list.push(o(30, 'dune:lame_sardaukar', 1, 2))
    if (r >= 50) list.push(o(100, 'dune:fusil_sardaukar', 1, 1))
    // the dress of the palace guard on Kaitain: only for those the Emperor holds highest
    if (r >= 50) Object.keys(ERA_OUTFIT_PRICE).forEach(s => list.push(deal(['dune:solari', ERA_OUTFIT_PRICE[s]], null, 'dune:kaitain_' + s, 1)))
    if (r >= 25) list.push(o(60, 'dune:holtzman_shield', 1, 1))
    if (r >= 50) list.push(o(100, 'dune:fusil_lasgun', 1, 1))
  } else if (f == 'smugglers') {
    list.push(o(10, 'minecraft:gunpowder', 6, 16), o(13, 'create:brass_ingot', 4, 16), o(25, 'minecraft:ender_pearl', 1, 8))
    if (r >= 10) list.push(o(25, 'dune:lame_contrebande', 1, 2), o(30, 'dune:fusil_maula', 1, 2))
    if (r >= 25) list.push(o(50, 'dunemm:spice_fuel', 16, 8), deal(['dune:solari', 60], null, 'dune_vehicles:sandbike', 1),
      deal(['dune:solari', 64], ['dune:solari', 56], 'dune:schematic_ornithopter', 1))
    // about 300 solari, more than two stacks hold: the rest in spice blocks
    if (r >= 50) list.push(deal(['dune:solari', 64], ['dunemm:spice_block', 11], 'dune:schematic_guild', 1), o(120, 'minecraft:elytra', 1, 1))
  } else if (f == 'bene_gesserit') {
    list.push(o(8, 'legendarysurvivaloverhaul:purified_water_bottle', 3, 16), o(15, 'minecraft:honey_bottle', 3, 8), o(20, 'minecraft:golden_apple', 1, 8))
    if (r >= 10) list.push(o(25, 'dune:literjon', 1, 4), o(35, 'minecraft:experience_bottle', 8, 8))
    if (r >= 25) list.push(o(60, 'dunemm:crysknife', 1, 1))
    if (r >= 50) list.push(o(100, 'minecraft:totem_of_undying', 1, 1))
  } else {
    list.push(o(8, 'minecraft:cooked_beef', 4, 16), o(10, 'minecraft:iron_ingot', 5, 8), o(15, 'dunemm:dart', 24, 8))
    list.push(o(15, 'legendarysurvivaloverhaul:purified_water_bottle', 2, 8)) // Giedi Prime has no water of its own
    if (r >= 10) list.push(o(30, 'dune:fusil_pistolet_harkonnen', 1, 2), o(25, 'minecraft:tnt', 2, 4))
    if (r >= 25) list.push(o(60, 'dune:holtzman_shield', 1, 1), o(20, 'dune:hunter_seeker', 2, 4))
    if (r >= 50) list.push(o(100, 'dune:fusil_harkonnen', 1, 1))
  }
  if (typeof wkdOffers == 'function') wkdOffers(f, r, o, list)   // dune_wikidesert.js
  if (typeof wksOffers == 'function') wksOffers(f, r, o, list)   // dune_wikismall.js
  if (typeof wpOffers == 'function') wpOffers(f, list)   // dune_water_poison.js
  if (typeof gcrOffers == 'function') gcrOffers(f, r, p.server, deal, list)   // dune_groundcars.js
  if (typeof sledOffers == 'function') sledOffers(f, r, p.server, deal, list)   // dune_sled.js
    if (typeof scarabOffers == 'function') scarabOffers(f, r, p.server, deal, list)   // dune_scarab.js
    if (typeof floaterOffers == 'function') floaterOffers(f, r, p.server, deal, list)   // dune_floaters.js
  eraOutfits(f, opsLoad(p.server).done).forEach(x => list.push(deal(['dune:solari', x[1]], null, x[0], 1)))
  return list.join(',')
}

// Worlds a faction's merchants never travel to: Fremen stay on Arrakis, nobody trades on enemy ground
const CARAVAN_BANNED = {
  'dune:caladan': ['fremen', 'harkonnen', 'corrino'],
  'dune:giedi_prime': ['fremen', 'atreides', 'smugglers'],
  'dune:kaitain': ['fremen', 'smugglers'],
  'dune:salusa_secundus': ['fremen', 'atreides', 'harkonnen'],
  'dune:wallach_ix': ['fremen', 'harkonnen', 'smugglers']
}
function caravanMayCome(p, f) {
  const banned = CARAVAN_BANNED[String(p.level.dimension)]
  if (banned && banned.indexOf(f) >= 0) return false
  if (typeof tbtShunned == 'function' && tbtShunned(p, f)) return false   // dune_tribute.js: no Imperial caravan for a rebel House
  // Fremen cross the open sand at night only
  return f != 'fremen' || p.server.overworld().dayTime() % 24000 > 13000
}
// House folder of the relief outfit worn by the merchant of each faction
const CARAVAN_LOOK = { smugglers: 'contrebande', bene_gesserit: 'benegesserit' }
function sendCaravan(p, f) {
  const name = TO('merchant.' + f)
  name.color = REP[f].couleur
  name.insertion = `dune:${CARAVAN_LOOK[f] || f}/courier`
  const a = Math.random() * Math.PI * 2
  const at = frtClear(p.server, String(p.level.dimension), p.x, p.z, 12, a)   // dune_fort.js
  if (!at) return
  const x = at[0], z = at[1]
  p.server.runCommandSilent(`execute in ${p.level.dimension} positioned ${x} ${Math.floor(p.y)} ${z} positioned over motion_blocking_no_leaves run summon minecraft:wandering_trader ~ ~ ~ ` +
    `{CustomName:'${JSON.stringify(name)}',Tags:["${f}"],DespawnDelay:6000,Offers:{Recipes:[${offers(f, p)}]}}`)
  p.tell(TR('caravan.approach', TR('merchant.' + f)).color(REP[f].couleur))
  warMarketLines(warGet(p.server)).forEach(line => p.tell(line)) // dune_war.js
}

// Caravan: roughly every 10 min for each group of players, near one of them liked by a faction (rep >= 5)
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 6000 != 0) return
  playerGroups(s.players.filter(p => !p.isSpectator()), 200).forEach(g => { if (Math.random() < 0.5) caravanFor(s, g) })
})
function caravanFor(s, group) {
  const choix = []
  group.forEach(p => {
    for (let f in REP) if (getRep(p, f) >= 5 && caravanMayCome(p, f)) choix.push([p, f])
  })
  if (choix.length == 0) return
  const p = fairPick(choix.map(c => c[0]), 'caravan')
  const liked = choix.filter(c => c[0].username == p.username)
  const f = liked[Math.floor(Math.random() * liked.length)][1]
  if (resultat(s, `execute as ${p.username} at @s if entity @e[tag=${f},type=minecraft:wandering_trader,distance=..150]`)) return
  sendCaravan(p, f)
}

// Operators: /dune_caravan <faction> <player>, for events and tests (no rule applied)
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  let root = C.literal('dune_caravan').requires(s => s.hasPermission(2))
  Object.keys(REP).forEach(f => {
    root = root.then(C.literal(f).then(C.argument('player', A.PLAYER.create(e)).executes(c => {
      const p = A.PLAYER.getResult(c, 'player')
      p.server.scheduleInTicks(1, () => sendCaravan(p, f))
      return 1
    })))
  })
  e.register(root)
})

// ── Faction oath (chosen in the quest book, chapter "The oath") ──
// The quest reward runs /dune_serment <player> <faction>. Only one oath per player:
// a second oath is refused, and the quest is reset unless a teammate swore it.
// Quest progress is shared by the FTB team but rewards are claimed by each player,
// so the starting item (don) is given here, with the oath, and never by the quest.
const FACTIONS = {
  fremen:    { couleur: 'gold', don: 'dune:literjon', rep: { fremen: 5, atreides: 5, harkonnen: -30, corrino: -20, smugglers: 5, bene_gesserit: 0 } },
  atreides:  { couleur: 'green', don: 'dunemm:plasteel_sword', rep: { fremen: 5, atreides: 5, harkonnen: -30, corrino: -10, smugglers: 5, bene_gesserit: 5 } },
  harkonnen: { couleur: 'red', don: 'dunemm:maula_pistol', rep: { fremen: -50, atreides: -30, harkonnen: 5, corrino: 5, smugglers: -10, bene_gesserit: 0 } },
  corrino:   { couleur: 'yellow', don: 'dune:lame_sardaukar', rep: { fremen: -30, atreides: -10, harkonnen: 5, corrino: 5, smugglers: -30, bene_gesserit: 5 } },
  smugglers: { couleur: 'dark_aqua', don: 'dune:lame_contrebande', rep: { fremen: 5, atreides: 0, harkonnen: -10, corrino: -30, smugglers: 5, bene_gesserit: 0 } },
  bene_gesserit: { couleur: 'light_purple', don: 'dune:lame_kindjal', rep: { fremen: 5, atreides: 5, harkonnen: 0, corrino: 5, smugglers: 0, bene_gesserit: 5 } }
}
// Quest ids of chapter "The oath" (c00s/o_<faction>), see tools/build_quests.py
const QUEST_IDS = {
  fremen: '26F659912D7A1040', atreides: '35335908BEAF13D9', harkonnen: '63857FF6B1E52720',
  corrino: '46C23584AD4D3127', smugglers: '771A6DE31AE81305', bene_gesserit: '11BB28ACE300213D'
}
const getFaction = p => String(p.persistentData.getString('faction'))

// Oaths of every player, readable while they are offline: uuid -> House
const FactionTeams = Java.loadClass('dev.ftb.mods.ftbteams.api.FTBTeamsAPI')
function noteOath(p) {
  const f = getFaction(p)
  if (!f) return
  const d = p.server.persistentData, oaths = d.getCompound('dune_oaths')
  oaths.putString(String(p.uuid), f)
  d.put('dune_oaths', oaths)
}
function teammateSwore(p, f) {
  const api = FactionTeams.api()
  if (!api.isManagerLoaded()) return false
  const team = api.getManager().getTeamForPlayerID(p.uuid)
  if (!team.isPresent()) return false
  const oaths = p.server.persistentData.getCompound('dune_oaths')
  let found = false
  team.get().getMembers().forEach(id => {
    if (String(id) != String(p.uuid) && String(oaths.getString(String(id))) == f) found = true
  })
  return found
}

function serment(p, f) {
  const F = FACTIONS[f]
  if (!F) return 0
  const cur = getFaction(p)
  if (cur == f) return 1
  if (cur) {
    p.tell(TR('oath.already', TR('house.' + cur)).color('red'))
    if (!teammateSwore(p, f)) p.server.runCommandSilent(`ftbquests change_progress ${p.username} reset ${QUEST_IDS[f]}`)
    return 0
  }
  p.persistentData.putString('faction', f)
  p.tags.add('faction_' + f)
  noteOath(p)
  houseGive(p, F.don, 1) // dune_houses.js
  houseKit(p)
  houseBody(p.server, p)
  // Added, not replaced: what was earned before the oath is kept
  for (let k in F.rep) p.persistentData.putInt('rep_' + k, Math.max(-100, Math.min(100, getRep(p, k) + F.rep[k])))
  oathGrace(p)
  p.server.runCommandSilent(`title ${p.username} title ${TJ('house.' + f, F.couleur)}`)
  p.server.runCommandSilent(`title ${p.username} subtitle ${TJ('oath.subtitle')}`)
  p.tell(TR('oath.' + f).color(F.couleur))
  p.server.tell(TR('oath.announce', p.username, TR('house.' + f)).color('gray'))
  // The quest of the oath follows, whatever the way: the screen, the book or a command
  const server = p.server, name = p.username
  server.scheduleInTicks(1, () => server.runCommandSilent(`ftbquests change_progress ${name} complete ${QUEST_IDS[f]}`))
  landOath(p)
  if (typeof fndOath == 'function') fndOath(p, f) // dune_found.js
  playNote(p.server, 'oath|' + f + (String(p.persistentData.getString('dune_kit_owed')) === '' ? '' : '|bag_full')) // dune_playlog.js
  return 1
}

// Ticking the oath in the book is not claiming its reward, and new players stop at the tick.
// Alone in their team, the tick itself swears. In a shared team the tick belongs to everyone, so each
// player still claims the banner: the chat says so. Only a tick seen live counts (same team, not done
// two seconds earlier): an oath inherited from a team someone just left never swears for them.
const oathSeen = {}   // uuid -> { team, done }
let oathError = ''
function oathQuests() {
  const found = {}
  StoryQuests.INSTANCE.getAllTasks().forEach(t => { // dune_story.js
    const id = String(t.getQuest().getCodeString())
    Object.keys(QUEST_IDS).forEach(f => { if (QUEST_IDS[f] === id) found[f] = t.getQuest() })
  })
  return found
}
function aloneInTeam(p) {
  const api = FactionTeams.api()
  if (!api.isManagerLoaded()) return false
  const team = api.getManager().getTeamForPlayerID(p.uuid)
  return team.isPresent() && Number(team.get().getMembers().size()) === 1
}
function watchOath(p, quests, tick) {
  const data = StoryTeam.get(p), key = String(p.uuid), team = String(data.getTeamId())
  const done = Object.keys(quests).filter(f => data.isCompleted(quests[f]))
  const before = oathSeen[key]
  const same = before && before.team === team
  const fresh = same ? done.filter(f => before.done.indexOf(f) < 0) : []
  const last = same ? before.told : -99999
  oathSeen[key] = { team: team, done: done, told: last }
  if (fresh.length && aloneInTeam(p)) {
    fresh.forEach(f => serment(p, f)) // a second House is refused and its quest reset
    return
  }
  if (getFaction(p) || !done.length || undecided(p) || tick - last < 1200) return // the screen asks already
  oathSeen[key].told = tick
  const open = Object.assign(TO('oath.open'), { color: 'aqua', underlined: true })
  open.clickEvent = { action: 'run_command', value: '/ftbquests open_book' }
  dvTellraw(p.server, p, [Object.assign(TO('oath.claim'), { color: 'gold' }), ' ', open]) // dune_voyages.js
}
function watchOaths(server, tick) {
  const quests = oathQuests()
  server.players.forEach(p => watchOath(p, quests, tick))
}
ServerEvents.tick(e => {
  const tick = e.server.getTickCount()
  if (tick % 40 !== 17 || e.server.players.isEmpty()) return
  try {
    watchOaths(e.server, tick)
  } catch (err) {
    if (oathError !== String(err)) console.error('[dune] oath watch: ' + err)
    oathError = String(err)
  }
})

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  e.register(C.literal('dune_serment').requires(s => s.hasPermission(2))
    .then(C.argument('joueur', A.PLAYER.create(e)).then(C.argument('faction', A.WORD.create(e))
      .executes(c => serment(A.PLAYER.getResult(c, 'joueur'), A.WORD.getResult(c, 'faction'))))))
  e.register(C.literal('dune_rep').requires(s => s.hasPermission(2))
    .then(C.argument('joueur', A.PLAYER.create(e)).then(C.argument('n', A.INTEGER.create(e))
      .executes(c => { addRep(A.PLAYER.getResult(c, 'joueur'), A.INTEGER.getResult(c, 'n'), 'quest', 'fremen'); return 1 })
      .then(C.argument('faction', A.WORD.create(e))
        .executes(c => { addRep(A.PLAYER.getResult(c, 'joueur'), A.INTEGER.getResult(c, 'n'), 'quest', A.WORD.getResult(c, 'faction')); return 1 })))))
})

// Landsraad board: one team goal per (real) week, shared by all players.
// Every contribution counts; when the goal is reached, each contributor is rewarded.
const LR_OBJ = [
  { id: 'harkonnen', but: 150, rep: { fremen: 5, atreides: 5 } },
  { id: 'sardaukar', but: 30, rep: { atreides: 8 } },
  { id: 'epice', but: 400, rep: { harkonnen: 5, fremen: 3 } },
  { id: 'ver', but: 15, rep: { fremen: 8 } }
]
const lrWeek = () => Math.floor(Date.now() / 604800000)
const lrObj = () => LR_OBJ[lrWeek() % LR_OBJ.length]
// The goal follows the average number of players of the week: 0.6 of the base alone, 1.6 from six players
function lrGoal(s) {
  const d = lrData(s), n = d.getInt('lr_samples')
  const average = n > 0 ? d.getInt('lr_players') / n : 1
  return Math.round(lrObj().but * Math.max(0.4, Math.min(1.6, 0.4 + 0.2 * average)))
}
ServerEvents.tick(e => {
  if (e.server.tickCount % 1200 != 600 || e.server.players.length == 0) return
  const d = lrData(e.server)
  d.putInt('lr_samples', d.getInt('lr_samples') + 1)
  d.putInt('lr_players', d.getInt('lr_players') + e.server.players.length)
})

function lrData(s) {
  const d = s.persistentData
  if (d.getInt('lr_week') != lrWeek()) {
    d.putInt('lr_week', lrWeek()); d.putInt('lr_prog', 0); d.putInt('lr_samples', 0); d.putInt('lr_players', 0); d.putBoolean('lr_done', false); d.put('lr_who', new $CompoundTag())
  }
  return d
}
const $CompoundTag = Java.loadClass('net.minecraft.nbt.CompoundTag')

function lrAdd(p, obj, n) {
  const s = p.server, d = lrData(s), o = lrObj(), goal = lrGoal(s)
  if (o.id != obj || d.getBoolean('lr_done')) return
  const who = d.getCompound('lr_who')
  who.putInt(p.username, Math.max(0, who.getInt(p.username) + n)); d.put('lr_who', who)
  const prog = Math.max(0, Math.min(goal, d.getInt('lr_prog') + n)); d.putInt('lr_prog', prog)
  if (n > 0 && prog % Math.max(1, Math.floor(goal / 10)) == 0 && prog < goal)
    s.players.forEach(q => q.tell(TR('landsraad.progress', TR('landsraad.obj.' + o.id), prog, goal).color('aqua')))
  if (prog >= goal) {
    d.putBoolean('lr_done', true)
    s.players.forEach(q => q.tell(TR('landsraad.done', TR('landsraad.obj.' + o.id)).color('gold')))
    s.players.forEach(q => musicMoment(q, 'council'))
    let owed = d.getCompound('lr_owed')
    who.getAllKeys().forEach(name => {
      const q = playerNamed(s, name)
      // goal and part of that week: the player may come back in another one
      if (!q) { owed.putInt(name, 1000 * (LR_OBJ.indexOf(o) + 1) + Math.min(48, who.getInt(name))); return }
      lrReward(q, o, who.getInt(name))
    })
    d.put('lr_owed', owed)
  }
}
function lrReward(q, o, part) {
  const n = 16 + Math.min(48, part)
  q.give(Item.of('dunemm:spice', n))
  for (let f in o.rep) q.server.runCommandSilent(`dune_rep ${q.username} ${o.rep[f]} ${f}`)
  q.tell(TR('landsraad.reward', n).color('gold'))
}

function landsraadInfo(p) {
  const d = lrData(p.server), o = lrObj()
  const jours = Math.ceil((604800000 - Date.now() % 604800000) / 86400000)
  p.tell(TR('landsraad.header', jours).color('aqua'))
  p.tell(TR('landsraad.status', TR('landsraad.obj.' + o.id), d.getInt('lr_prog'), lrGoal(p.server), d.getBoolean('lr_done') ? ' ✔' : '', d.getCompound('lr_who').getInt(p.username)).color('aqua'))
}

EntityEvents.death(e => {
  const p = e.source.player
  if (!p) return
  const id = String(e.entity.type)
  if (HARKONNEN.includes(id) && !pillardMaison(e.entity)) lrAdd(p, 'harkonnen', 1)
  else if (SARDAUKAR.includes(id)) lrAdd(p, 'sardaukar', 1)
})
BlockEvents.broken('dunemm:spice_sand', e => { if (e.player) lrAdd(e.player, 'epice', 1) })
// Sand put back does not count twice: placing takes away what breaking gives
BlockEvents.placed('dunemm:spice_sand', e => { if (e.player) lrAdd(e.player, 'epice', -1) })


PlayerEvents.loggedIn(e => {
  noteOath(e.player)
  const d = lrData(e.server), owed = d.getCompound('lr_owed')
  if (owed.contains(e.player.username)) {
    let due = owed.getInt(e.player.username), old = due < 1000 // old: written before the goal was kept
    owed.remove(e.player.username); d.put('lr_owed', owed)
    lrReward(e.player, old ? lrObj() : LR_OBJ[Math.floor(due / 1000) - 1], old ? d.getCompound('lr_who').getInt(e.player.username) : due % 1000)
  }
  e.server.scheduleInTicks(100, () => landsraadInfo(e.player))
})

// A merchant who was already there keeps the offers written on it: what it asked in spice is asked in solari, at the
// base rate (4 spice for 10 solari), when its window opens. Called by dune_ledger.js before it reads the offers.
const SPICE_RATE = 2.5
const $OldOffer = Java.loadClass('net.minecraft.world.item.trading.MerchantOffer')
const $OldOps = Java.loadClass('net.minecraft.nbt.NbtOps')
function offersToSolari(server, list) {
  const ops = server.registryAccess().createSerializationContext($OldOps.INSTANCE)
  for (let i = 0; i < list.size(); i++) {
    let o = list.get(i), a = o.getBaseCostA()
    if (String(a.id) != 'dunemm:spice' || String(o.getResult().id) == 'dune:solari' || !o.getCostB().isEmpty()) continue
    let n = Math.min(128, Math.max(1, Math.round(Number(a.count) * SPICE_RATE)))
    // through the saved form: the constructor open to scripts would add experience to the deal
    let tag = $OldOffer.CODEC.encodeStart(ops, o).getOrThrow(), buy = tag.getCompound('buy')
    buy.putString('id', 'dune:solari')
    buy.putInt('count', Math.min(n, 64))
    if (n > 64) { let more = buy.copy(); more.putInt('count', n - 64); tag.put('buyB', more) }
    list.set(i, $OldOffer.CODEC.parse(ops, tag).getOrThrow())
  }
}
