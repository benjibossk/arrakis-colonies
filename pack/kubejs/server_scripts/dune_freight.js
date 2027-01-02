// The goods of the homeland: harvest the sites of Caladan, ship crates through the Guild, use them at the end.
// Rules in dune_freight_engine.js, sites in dune_freight_sites.js. Saved in persistentData 'dune_freight'.
// Opens by itself after four missions (dune_lots_engine.js); an operator closes it with /dune_freight off.
const cldMem = { road: null }

function cldLoadState(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_freight')) || 'null') } catch (err) { console.error('[dune] the freight could not be read: ' + err) }
  return Object.assign({ open: false, who: {}, num: 0 }, st || {})
}
function cldSave(s, st) {
  s.persistentData.putString('dune_freight', JSON.stringify(st))
  cldMem.road = Object.keys(st.who).some(id => st.who[id].hold)
}
const cldOf = (st, p) => st.who[String(p.uuid)] || (st.who[String(p.uuid)] = { sites: {}, done: {}, treaty: {}, earned: 0, day: 0 })
const cldDay = s => Math.floor(Number(s.overworld().time) / 24000)
const cldEra = s => typeof eraOf == 'function' ? eraOf(eraLoad(s)).n : 1
const cldNo = (p, why) => p.tell(TR('cld.no.' + why).color('red'))
const cldCrateName = k => Text.translate('item.dune.cld_crate_' + k)
// something a player may do once a day
function cldOnce(s, me, what) {
  if (me.done[what] === cldDay(s)) return false
  me.done[what] = cldDay(s)
  return true
}
const cldBrand = me => Object.keys(CLD_SITES).every(g => me.sites[g])
const cldHere = p => ({ x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) })
const cldBlock = level => (x, y, z) => String(level.getBlock(x, y, z).id)

function cldStart(s, p) {
  const st = cldLoadState(s)
  if (!st.open) { cldNo(p, 'closed'); return null }
  return st
}
// read the site round the player and keep it
function cldSite(s, p, good) {
  const st = cldStart(s, p)
  if (!st) return
  if (String(p.level.dimension) != CLD_DIM) return cldNo(p, 'caladan')
  const at = cldHere(p), found = CLD_CHECKS[good](cldBlock(p.level), at)
  if (!found.ok) return p.tell(TR.apply(null, ['cld.short.' + good].concat(found.have.map(String))).color('red'))
  const me = cldOf(st, p), was = cldBrand(me)
  me.sites[good] = at
  p.tell(TR('cld.site.' + good, found.blend ? TR('cld.blend.' + found.blend) : '').color('green'))
  if (!was && cldBrand(me)) {
    p.tell(TR('cld.brand').color('gold'))
    if (typeof eraDeed == 'function') eraDeed(s, 'goods')
  }
  cldSave(s, st)
}
// a day's harvest: the site is read again, so a torn down one gives nothing
function cldHarvest(s, p, good) {
  const st = cldStart(s, p)
  if (!st) return
  const me = cldOf(st, p), at = me.sites[good]
  if (!at) return cldNo(p, 'nosite')
  if (String(p.level.dimension) != CLD_DIM || Math.hypot(p.x - at.x, p.z - at.z) > CLD.reach) return p.tell(TR('cld.go', String(at.x), String(at.z)).color('red'))
  const found = CLD_CHECKS[good](cldBlock(p.level), at)
  if (!found.ok) return p.tell(TR.apply(null, ['cld.short.' + good].concat(found.have.map(String))).color('red'))
  if (!cldOnce(s, me, 'h' + good)) return cldNo(p, 'tomorrow')
  // the farmers' choice of the season
  const season = me.season && me.season.era == cldEra(s) ? me.season.pick : ''
  let n = CLD_SITES[good].n
  if (season == 'fields' && good != 'fish') n = Math.floor(n * 1.5)
  if (season == 'fishers' && good == 'fish') n = n * 2
  const id = cldRaw(good, found.blend)
  dvGive(s, p, id, n, 'freight')
  p.tell(TR('cld.harvest', String(n), Text.translate('item.' + id.replace(':', '.'))).color('green'))
  cldSave(s, st)
}
// the farmers ask once an era
function cldSeason(s, p, pick) {
  const st = cldStart(s, p)
  if (!st) return
  const me = cldOf(st, p), era = cldEra(s)
  if (!Object.keys(me.sites).length) return cldNo(p, 'nosite')
  if (me.season && me.season.era == era) return cldNo(p, 'chosen')
  me.season = { era: era, pick: pick }
  p.tell(TR('cld.season.' + pick).color('gold'))
  cldSave(s, st)
}

const cldNear = (p, dim, x, z, r) => String(p.level.dimension) == dim && Math.hypot(p.x - x, p.z - z) <= r
// one crate into the Guild's hold, at the port of Caladan
function cldShip(s, p, route, kind) {
  const st = cldStart(s, p)
  if (!st) return
  if (!cldNear(p, CLD_DIM, 0, 0, CLD.port)) return cldNo(p, 'port')
  const me = cldOf(st, p)
  if (me.hold && me.hold.route != route) return p.tell(TR('cld.other', TR('cld.route.' + me.hold.route)).color('red'))
  const hold = me.hold || { route: route, load: {}, q: {}, t: 0 }
  const id = 'dune:cld_crate_' + kind, fare = cldFare(kind, cldEra(s))
  if (dvCount(p, id) < 1) return p.tell(TR('cld.nocrate', cldCrateName(kind)).color('red'))
  if (cldWeight(hold.load) + CLD_CRATES[kind].weight > CLD.hold) return cldNo(p, 'full')
  if (dvCount(p, 'dune:solari') < fare) return p.tell(TR('cld.fare', String(fare)).color('red'))
  dvTake(p, id, 1, 'freight')
  dvTake(p, 'dune:solari', fare, 'freight')
  // a fresh crate beside tired ones: the hold keeps the mean
  const n = hold.load[kind] || 0
  hold.q[kind] = n ? Math.floor((hold.q[kind] * n + 100) / (n + 1)) : 100
  hold.load[kind] = n + 1
  me.hold = hold
  p.tell(TR('cld.shipped', cldCrateName(kind), String(cldWeight(hold.load)), String(CLD.hold), String(fare), TR('cld.route.' + route), TR('cld.rule.' + CLD_ROUTES[route].obstacle)).color('gold'))
  cldSave(s, st)
}
// back out: the crates return, the fare does not; only at the port
function cldUnload(s, p) {
  const st = cldStart(s, p)
  if (!st) return
  const me = cldOf(st, p)
  if (!me.hold) return cldNo(p, 'empty')
  if (!cldNear(p, CLD_DIM, 0, 0, CLD.port)) return cldNo(p, 'port')
  Object.keys(me.hold.load).forEach(k => {
    if (me.hold.q[k] >= CLD.spoiled) dvGive(s, p, `dune:cld_crate_${k}`, me.hold.load[k], 'freight')
  })
  delete me.hold
  p.tell(TR('cld.unloaded').color('yellow'))
  cldSave(s, st)
}

function cldRaiders(p, tag) {
  const out = []
  p.level.getEntities().forEach(en => { if (en.getTags().contains(tag) == true && en.isAlive()) out.push(en) })
  return out
}
function cldAttack(s, p, tag) {
  const dim = String(p.level.dimension)
  for (let i = 0; i < CLD.raiders; i++) {
    let a = i * Math.PI * 2 / CLD.raiders, x = Math.floor(p.x + 8 * Math.cos(a)), z = Math.floor(p.z + 8 * Math.sin(a))
    let y = Number(p.level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z))
    opsCmd(s, dim, `summon minecolonies:camppirate ${x + 0.5} ${y} ${z + 0.5} ` +
      `{CustomName:'{"translate":"dune.cld.raider","color":"dark_red","insertion":"dune:harkonnen/knight"}',CustomNameVisible:1b,Tags:["cld_raider","${tag}"],DeathLootTable:"minecraft:empty",` +
      `HandItems:[{id:"dune:lame_harkonnen",count:1},{}],HandDropChances:[0f,0f],Health:24f,attributes:[${attribut('minecraft:generic.max_health', 24)},${attribut('minecraft:generic.armor', 6)},${attribut('minecolonies:mc_mob_damage', 5)}]}`)
  }
}
function cldDeliver(s, p) {
  const st = cldStart(s, p)
  if (!st) return
  const me = cldOf(st, p), hold = me.hold
  if (!hold) return cldNo(p, 'empty')
  const r = CLD_ROUTES[hold.route]
  if (!cldNear(p, r.dim, r.x, r.z, CLD.port)) return p.tell(TR('cld.there', TR('cld.route.' + hold.route)).color('red'))
  const day = cldDay(s)
  if (me.day !== day) { me.day = day; me.earned = 0 }
  if (me.earned >= CLD.dayCap) return cldNo(p, 'cap')
  // the pirates of the sands come when the crates are seen
  if (r.obstacle == 'pirate') {
    if (!hold.raid) {
      hold.raid = 'cld' + (++st.num)
      cldSave(s, st)
      hold.spot = cldHere(p)
      cldSave(s, st)
      cldAttack(s, p, hold.raid)
      return p.tell(TR('cld.attack').color('red'))
    }
    // walking off does not shake them: the crates are sold where they were seen
    if (!cldNear(p, r.dim, hold.spot.x, hold.spot.z, CLD.near)) return p.tell(TR('cld.back', String(hold.spot.x), String(hold.spot.z)).color('red'))
    if (cldRaiders(p, hold.raid).length) return cldNo(p, 'raiders')
  }
  const out = cldSettle(hold.route, hold.load, hold.q, { day: day, treaty: !!me.treaty[hold.route], brand: cldBrand(me), left: CLD.dayCap - me.earned, accepted: !!hold.accepted })
  if (!out) return cldNo(p, 'all')
  const gone = Object.keys(out.take)
  if (!gone.length && !Object.keys(out.lost).length) return cldNo(p, 'cap')
  // papers are asked only when something is sold
  if (gone.length && r.obstacle == 'clerk') {
    if (dvCount(p, 'minecraft:writable_book') < 1) return cldNo(p, 'clerk')
    dvTake(p, 'minecraft:writable_book', 1)
  }
  if (gone.length && r.obstacle == 'quarantine') {
    let kinds = gone.map(k => CLD_CRATES[k].of).filter((g, i, all) => all.indexOf(g) == i).length
    if (dvCount(p, 'dune:antidote') < kinds) return p.tell(TR('cld.quarantine', String(kinds)).color('red'))
    dvTake(p, 'dune:antidote', kinds)
  }
  Object.keys(out.lost).forEach(k => {
    delete hold.load[k]
    p.tell(TR('cld.spoiled', String(out.lost[k]), cldCrateName(k)).color('red'))
  })
  gone.forEach(k => { hold.load[k] -= out.take[k]; if (hold.load[k] <= 0) delete hold.load[k] })
  if (out.pay > 0) {
    // the buyer who took the four goods takes the rest another day
    hold.accepted = 1
    me.earned += out.pay   // what a skill adds stays out of the limit of the day
    if (typeof commonPay == 'function') { out.pay = commonPay(p, 'freight', out.pay, 0.15); commonXp(p, 'freight') } // dune_common_skills.js
    dvGive(s, p, 'dune:solari', out.pay, 'freight')
    p.tell(TR('cld.paid', String(out.pay), TR('cld.route.' + hold.route)).color('gold'))
    if (!me.treaty[hold.route]) {
      me.treaty[hold.route] = 1
      p.tell(TR('cld.treaty', TR('cld.route.' + hold.route)).color('green'))
    }
  }
  if (!Object.keys(hold.load).length) delete me.hold
  else p.tell(TR('cld.left').color('yellow'))
  cldSave(s, st)
}

// ---------- the use at the end: a crate goes to one of three, never to all ----------
function cldPick(p) { return Object.keys(CLD_CRATES).filter(k => dvCount(p, 'dune:cld_crate_' + k) > 0)[0] }
function cldColony(s, p, me, kind) {
  const c = councilHere(p)
  if (c == null || !councilRank(c, p)) return cldNo(p, 'colony')
  if (!cldOnce(s, me, 'colony')) return cldNo(p, 'tomorrow')
  const data = councilData(s), col = councilState(data, councilKey(c))
  councilBump(col, { health: CLD.gauge, faith: CLD.gauge })
  councilKeep(s, data)
  dvTake(p, 'dune:cld_crate_' + kind, 1, 'freight')
  p.tell(TR('cld.used.colony', String(CLD.gauge)).color('green'))
}
function cldFremen(s, p, me, kind) {
  if (String(p.level.dimension) != 'dune:arrakis') return cldNo(p, 'desert')
  // wet goods are first refused: nobody hands water to a Fremen as if it were trade
  if (!me.refused) { me.refused = 1; return p.tell(TR('cld.refused').color('red')) }
  if (dvCount(p, 'dune:literjon') < 1) return cldNo(p, 'water')
  if (!cldOnce(s, me, 'fremen')) return cldNo(p, 'tomorrow')
  dvTake(p, 'dune:literjon', 1)
  dvTake(p, 'dune:cld_crate_' + kind, 1, 'freight')
  addRep(p, 3, 'freight', 'fremen')
  p.tell(TR('cld.used.fremen').color('green'))
}
function cldBanquet(s, p, me, kind) {
  if (String(p.level.dimension) != 'dune:kaitain' || !resultat(s, `execute in dune:kaitain positioned ${p.x} ${p.y} ${p.z} if entity @e[type=marker,tag=banquet_table,distance=..${BANQUET.reach}]`)) return cldNo(p, 'table')
  if (p.persistentData.getInt('cld_vote') > 0) return cldNo(p, 'voter')
  if (!cldOnce(s, me, 'banquet')) return cldNo(p, 'tomorrow')
  dvTake(p, 'dune:cld_crate_' + kind, 1, 'freight')
  p.persistentData.putInt('cld_vote', 1)   // dune_choam.js: the next vote costs no fee
  addRep(p, 1, 'freight', 'corrino')
  p.tell(TR('cld.used.banquet').color('green'))
}
const CLD_USES = { colony: cldColony, fremen: cldFremen, banquet: cldBanquet }
function cldUse(s, p, where) {
  const st = cldStart(s, p)
  if (!st) return
  const kind = cldPick(p)
  if (!kind) return cldNo(p, 'nocrate')
  CLD_USES[where](s, p, cldOf(st, p), kind)
  cldSave(s, st)
}

// The line in the menu of the Guild agent (dune_voyages.js)
function cldMenuRow(s, p) {
  if (cldLoadState(s).open) dvTellraw(s, p, [dvButton('cld.card', 'gold', '/dune_freight')])
}

function cldCard(s, p) {
  const st = cldStart(s, p)
  if (!st) return
  const me = cldOf(st, p)
  p.tell(TR('cld.card').color('gold'))
  Object.keys(CLD_SITES).forEach(g => p.tell(me.sites[g] ? TR('cld.card.site', TR('cld.good.' + g), String(me.sites[g].x), String(me.sites[g].z)) : TR('cld.card.nosite', TR('cld.good.' + g))))
  Object.keys(me.treaty).forEach(r => p.tell(TR('cld.card.treaty', TR('cld.route.' + r)).color('green')))
  if (me.hold) Object.keys(me.hold.load).forEach(k => p.tell(TR('cld.card.crate', String(me.hold.load[k]), cldCrateName(k), String(Math.floor(me.hold.q[k]))).color('yellow')))
  cldButtons(s, p, me)
}
// The buttons follow what is known and carried; the fields are on Caladan, the hold in a port
function cldButtons(s, p, me) {
  const name = g => TO('cld.good.' + g), home = String(p.level.dimension) == CLD_DIM, goods = Object.keys(CLD_SITES)
  if (home) {
    dvPick(s, p, goods.map(g => [TO('csl.do.cld_site', name(g)), '/dune_freight site ' + g]))
    dvPick(s, p, goods.filter(g => me.sites[g]).map(g => [TO('csl.do.cld_harvest', name(g)), '/dune_freight harvest ' + g]), 'green')
    if (Object.keys(me.sites).length && !(me.season && me.season.era == cldEra(s))) dvPick(s, p, ['fields', 'fishers'].map(k => ['csl.do.cld_' + k, '/dune_freight season ' + k]), 'yellow')
  }
  const kind = cldPick(p)
  if (kind && home) {
    let routes = me.hold ? [me.hold.route] : Object.keys(CLD_ROUTES)
    Object.keys(CLD_CRATES).filter(k => dvCount(p, 'dune:cld_crate_' + k) > 0).forEach(k => dvPick(s, p, routes.map(r =>
      [TO('csl.do.cld_load', { translate: 'item.dune.cld_crate_' + k }, TO('cld.route.' + r)), '/dune_freight load ' + r + ' ' + k]), 'gold'))
  }
  if (me.hold) dvPick(s, p, home ? [['csl.do.cld_unload', '/dune_freight unload']] : [['csl.do.cld_deliver', '/dune_freight deliver']], 'gold')
  if (kind && !home) dvPick(s, p, Object.keys(CLD_USES).map(u => ['csl.do.cld_' + u, '/dune_freight use ' + u]))
  // With no button at all dune_ui makes one paragraph of the lines: one button keeps the card a window
  if (!home && !kind && !me.hold) dvPick(s, p, [['cld.card', '/dune_freight']])
}
function cldSwitch(s, p, open) {
  const st = cldLoadState(s)
  st.open = open
  cldSave(s, st)
  p.tell(TR(open ? 'cld.on' : 'cld.off').color(open ? 'green' : 'yellow'))
}

// the road: only the players with a loaded hold, once a second. Closed: nothing spoils
function cldRoad(s) {
  const st = cldLoadState(s)
  if (!st.open) { cldMem.road = false; return }
  let moved = false
  joueurs(s).forEach(p => {
    const me = st.who[String(p.uuid)], hold = me && me.hold
    if (!hold) return
    // a death loses the hold
    if (!p.isAlive()) { if (hold.raid) cldRaiders(p, hold.raid).forEach(en => en.discard()); delete me.hold; moved = true; p.tell(TR('cld.lost').color('red')); return }
    hold.t++
    let iced = null
    if (hold.q.fish !== undefined && hold.load.fish && hold.t % CLD.ice == 0) {
      iced = dvCount(p, 'minecraft:ice') > 0
      if (iced) dvTake(p, 'minecraft:ice', 1)
      else p.tell(TR('cld.warm').color('red'))
    }
    const at = cldHere(p)
    cldSpoil(hold.q, { wet: p.isInWater() == true || p.level.isRainingAt(p.blockPosition()) == true, sky: p.level.canSeeSky(p.blockPosition()) == true,
      day: p.level.isDay() == true, desert: String(p.level.dimension) == 'dune:arrakis', fast: p.isSprinting() == true || p.isFallFlying() == true, tick: hold.t, iced: iced })
    moved = true
  })
  if (moved) cldSave(s, st)
}
// a raider whose crates are gone (sold, lost) does not come back with its chunk
EntityEvents.spawned('minecolonies:camppirate', e => {
  const tags = e.entity.getTags()
  if (tags.contains('cld_raider') != true) return
  const who = cldLoadState(e.server).who
  if (!Object.keys(who).some(id => who[id].hold && who[id].hold.raid && tags.contains(who[id].hold.raid) == true)) e.cancel()
})
ServerEvents.tick(e => {
  if (e.server.tickCount % 20 != 0 || cldMem.road === false) return
  cldRoad(e.server)
})

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  const each = (name, list, fn) => {
    let node = C.literal(name)
    list.forEach(k => { node = node.then(C.literal(k).executes(later((s, p) => fn(s, p, k)))) })
    return node
  }
  let load = C.literal('load')
  Object.keys(CLD_ROUTES).forEach(r => { load = load.then(each(r, Object.keys(CLD_CRATES), (s, p, k) => cldShip(s, p, r, k))) })
  e.register(C.literal('dune_freight').executes(later(cldCard))
    .then(each('site', Object.keys(CLD_SITES), cldSite))
    .then(each('harvest', Object.keys(CLD_SITES), cldHarvest))
    .then(each('season', ['fields', 'fishers'], cldSeason))
    .then(load)
    .then(C.literal('unload').executes(later(cldUnload)))
    .then(C.literal('deliver').executes(later(cldDeliver)))
    .then(each('use', Object.keys(CLD_USES), cldUse))
    .then(C.literal('on').requires(op).executes(later((s, p) => cldSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => cldSwitch(s, p, false)))))
})
