// The town behind the front, in the game: /dune_town. Rules: dune_colonywar_engine.js.
// Everything starts from a command or from the front (dune_front.js calls cwKindOf, cwSpend, cwFell, cwRevived (dune_wargoods.js), cwEnd, cwForget).
// The one clock looks at the word above a town hall, and only while there is one. No block is ever placed or broken.
// MineColonies 1.1.1451: the racks of the warehouse, the saturation and the mood of the citizens.

const CW_KEY = 'dune_colonywar'
const CW_RACK = 'minecolonies:blockminecoloniesrack'
const CW_MOOD = 'dune_war' // id of our mood line in the window of a citizen
const CwMood = Java.loadClass('com.minecolonies.api.entity.citizen.happiness.ExpirationBasedHappinessModifier')
const CwMoodValue = Java.loadClass('com.minecolonies.api.entity.citizen.happiness.StaticHappinessSupplier')
const cwMem = { marks: null }
const cwGet = s => Object.assign(cwNew(), frontJson(s, CW_KEY, {}))
const cwPut = (s, d) => frontKeep(s, CW_KEY, d)
const cwDay = s => warGet(s).day
const cwHut = b => 'block.minecolonies.blockhut' + b
const cwItem = id => (id == 'minecraft:stone_bricks' || id == 'minecraft:white_wool' ? 'block.' : 'item.') + id.replace(':', '.')
const cwNo = (p, key, a, b) => p.tell(TR('cw_no.' + key, a === undefined ? '' : a, b === undefined ? '' : b).color('red'))

// ---------- the town ----------
function cwTown(c) {
  const t = { key: 'c' + c.getID(), c: c, x: c.getCenter().getX(), z: c.getCenter().getZ(), levels: {}, stores: [], hall: null }
  c.getServerBuildingManager().getBuildings().values().forEach(b => {
    let type = String(b.getBuildingType().getRegistryName().getPath()), level = Number(b.getBuildingLevel())
    t.levels[type] = Math.max(t.levels[type] || 0, level)
    if (type == 'warehouse' && level > 0) t.stores.push(b)
    if (type == 'townhall') t.hall = b.getPosition()
  })
  return t
}
// The towns a test accepts, each read once; one that cannot be read does not hide the others
function cwTowns(s, wanted) {
  const out = []
  FrontColonies.getInstance().getColonies(frontLevel(s)).forEach(c => {
    try { if (wanted(c)) out.push(cwTown(c)) } catch (err) { console.warn('town: a colony was not read: ' + err) }
  })
  return out
}
const cwRuns = (c, p) => c.getPermissions().getRank(p.uuid).isColonyManager() == true
// the nearest town this player runs, or null
const cwMine = (s, p) => cwTowns(s, c => cwRuns(c, p)).sort((a, b) => frontFar(p, a.x, a.z) - frontFar(p, b.x, b.z))[0] || null
// The same, with the player in it; says why not
function cwHere(s, p) {
  const t = cwMine(s, p)
  if (!t) cwNo(p, 'town')
  else if (frontFar(p, t.x, t.z) > COMPANY_AT) cwNo(p, 'far')
  else return t
  return null
}
// The racks of the warehouses, read by position, and only on loaded ground
function cwRacks(s, t) {
  const level = frontLevel(s), seen = {}, out = []
  t.stores.forEach(b => b.getContainers().forEach(at => {
    let x = at.getX(), y = at.getY(), z = at.getZ(), key = x + ',' + y + ',' + z
    if (seen[key] || !level.isLoaded(new FrontPos(x, y, z))) return
    seen[key] = true
    let block = level.getBlock(x, y, z)
    if (String(block.id) == CW_RACK && block.entity) out.push(block.entity.getInventory())
  }))
  return out
}
function cwCount(racks, item) {
  let n = 0
  racks.forEach(inv => { for (let i = 0; i < inv.getSlots(); i++) { let st = inv.getStackInSlot(i); if (!st.isEmpty() && String(st.id) == item) n += st.getCount() } })
  return n
}
// Gives how many really left the racks
function cwTake(racks, item, n) {
  let left = n
  racks.forEach(inv => {
    for (let i = 0; i < inv.getSlots() && left > 0; i++) {
      let st = inv.getStackInSlot(i)
      if (!st.isEmpty() && String(st.id) == item) left -= inv.extractItem(i, left, false).getCount()
    }
  })
  return n - left
}
const cwCitizens = t => Number(t.c.getCitizenManager().getCurrentCitizenCount())
// value: above 1 pleases, under 1 saddens. The same line is replaced, never added twice
function cwFeel(t, value, days, hungry) {
  try {
    t.c.getCitizenManager().getCitizens().forEach(d => {
      let mood = new CwMood(CW_MOOD, 1, new CwMoodValue(value), days)
      d.getCitizenHappinessHandler().addModifier(mood)
      mood.reset() // without it the line has already run out
      if (hungry && d.getSaturation() > 8) d.setSaturation(Math.max(8, d.getSaturation() - 6))
    })
  } catch (err) { console.warn('town: the mood was not changed: ' + err) }
}

// ---------- the card ----------
function cwCard(s, p) {
  const st = warGet(s), t = cwMine(s, p), d = cwGet(s)
  p.tell(TR('cw_title').color('gold'))
  if (!t) {
    p.tell(TR('cw_none').color('gray'))
    dvTellraw(s, p, [dvButton('front.button.card', 'aqua', '/dune_front'), ' ', dvButton('company.button.card', 'gray', '/dune_company')])
    return
  }
  const near = frontFar(p, t.x, t.z) <= COMPANY_AT
  if (!near) p.tell(TR('cw_no.far', '', '').color('yellow'))
  if (!frontLive(st)) p.tell(TR('front.none').color('gray'))
  else {
    cwTurn(d, st.front)
    let o = d.by[t.key]
    if (!o) {
      p.tell(TR('cw_choose').color('yellow'))
      Array.from(['town', 'front']).forEach(k => dvTellraw(s, p, [dvButton('cw_button.' + k, k == 'town' ? 'green' : 'red', '/dune_town order ' + k), ' ', TO('cw_order.' + k)]))
    } else {
      p.tell(TR('cw_ordered.' + o.order, cwSlots(d, t.key)).color('green'))
      if (cwSlots(d, t.key) > 0) Object.keys(CW_AIDS).filter(k => cwOpen(t.levels, k) && cwServes(st.front, k)).forEach(k => dvTellraw(s, p,
        [dvButton('cw_button.' + k, 'aqua', '/dune_town aid ' + k, CW_AIDS[k].n, { translate: cwItem(CW_AIDS[k].item) }), ' ', TO('cw_aid.' + k)]))
      if (frontMissing(st.front).length) dvTellraw(s, p, [dvButton('cw_button.ship', 'yellow', '/dune_town ship')])
    }
    Object.keys(CW_AIDS).filter(k => !cwOpen(t.levels, k) && cwServes(st.front, k)).forEach(k => {
      let b = Object.keys(CW_AIDS[k].at)[0]
      p.tell(TR('cw_closed', TR('cw_name.' + k), Text.translate(cwHut(b)), CW_AIDS[k].at[b]).color('gray'))
    })
  }
  (d.next[frontId(p)] || []).forEach(k => p.tell(TR('cw_next', TR('cw_name.' + k)).color('aqua')))
  cwHurtLines(s, p, d, t)
}
function cwHurtLines(s, p, d, t) {
  const day = cwDay(s), h = cwHurt(d, frontId(p), day)
  if (h && !h.walking) {
    p.tell(TR('cw_wounded', h.n, h.x, h.z, h.until - day).color('yellow'))
    dvTellraw(s, p, [dvButton('cw_button.fetch', 'green', '/dune_town fetch')])
  } else if (h) {
    p.tell(TR('cw_walking', h.n).color('yellow'))
    dvTellraw(s, p, [dvButton('cw_button.beds', 'green', '/dune_town beds'), ' ', dvButton('cw_button.home', 'aqua', '/dune_town home'), ' ', dvButton('cw_button.call', 'gray', '/dune_town call')])
  }
  const level = t.levels.hospital || 0, orders = cwRise(d, t.key, day), lying = (d.beds[t.key] || []).reduce((n, b) => n + b.n, 0)
  if (level > 0) p.tell(TR('cw_beds', lying, level * CW_BEDS, d.well[t.key] || 0, CW_ORDER_MEN).color('gray'))
  if (orders > 0) dvTellraw(s, p, [dvButton('cw_button.recall', 'green', '/dune_town recall')])
}

// ---------- the decisions ----------
function cwDecide(s, p, order) {
  const st = warGet(s), t = cwHere(s, p)
  if (!t) return
  if (!frontLive(st)) { p.tell(TR('front.none').color('gray')); return }
  const d = cwTurn(cwGet(s), st.front)
  if (!cwOrder(d, t.key, order)) { cwNo(p, 'ordered'); return }
  cwPut(s, d)
  if (order == 'front') cwFeel(t, 0.7, 2, true)
  p.tell(TR('cw_ordered.' + order, cwSlots(d, t.key)).color('green'))
  s.scheduleInTicks(1, () => cwCard(s, p))
}
function cwAid(s, p, aid) {
  const st = warGet(s), t = cwHere(s, p), a = CW_AIDS[aid]
  if (!t) return
  if (!frontLive(st)) { p.tell(TR('front.none').color('gray')); return }
  if (!cwServes(st.front, aid)) { cwNo(p, 'aim'); return } // nothing is taken
  const d = cwTurn(cwGet(s), st.front), racks = cwRacks(s, t)
  const why = cwWhy(d, t.key, aid, frontId(p), t.levels, cwCount(racks, a.item), cwCitizens(t))
  if (why) { cwNo(p, why, a.n, Text.translate(cwItem(a.item))); return }
  cwSend(d, t.key, aid, frontId(p))
  cwPut(s, d) // counted before it is paid: an error cannot give it twice
  cwTake(racks, a.item, a.n)
  p.tell(TR(a.squad ? 'cw_sent.squad' : 'cw_sent', TR('cw_name.' + aid)).color('green'))
}
// The goods of the warehouse go into the hands of the player: the road stays to be done
function cwSendGoods(s, p) {
  const st = warGet(s), t = cwHere(s, p), f = st.front
  if (!t) return
  if (!frontLive(st)) { p.tell(TR('front.none').color('gray')); return }
  const d = cwTurn(cwGet(s), f), racks = cwRacks(s, t), stock = {}, held = {}
  if (!d.by[t.key]) { cwNo(p, 'order'); return }
  Object.keys(FRONT_NEEDS).forEach(k => { stock[k] = cwCount(racks, FRONT_NEEDS[k].item); held[k] = dvCount(p, FRONT_NEEDS[k].item) })
  const out = cwShip(d, t.key, f.need, f.have, held, stock, cwCitizens(t))
  let total = 0
  Object.keys(out).forEach(k => {
    let n = cwTake(racks, FRONT_NEEDS[k].item, out[k])
    total += n
    fieldGive(s, frontId(p), FRONT_NEEDS[k].item, n, 'colonywar')
  })
  if (!total) { cwNo(p, 'spare'); return }
  p.tell(TR('cw_shipped', total).color('green'))
  dvTellraw(s, p, [dvButton('front.button.way', 'aqua', '/dune_front way'), ' ', dvButton('convoy.button.card', 'gray', '/dune_convoy')])
}

// ---------- the wounded ----------
const cwTag = (h, id) => 'dcw' + h.op.replace(':', '_') + '_' + id.replace(/\W/g, '').slice(0, 8)
const cwWalkers = (s, p, h, far) => frontSoldiers(s, cwTag(h, frontId(p))).filter(en => Math.hypot(en.x - p.x, en.z - p.z) <= far)
function cwFetch(s, p) {
  const d = cwGet(s), id = frontId(p), h = cwHurt(d, id, cwDay(s))
  if (!h) { cwNo(p, 'wounded'); return }
  if (h.walking) { cwCall(s, p); return }
  if (frontFar(p, h.x, h.z) > CW_DEPOT) { p.tell(TR('cw_wounded', h.n, h.x, h.z, h.until - cwDay(s)).color('red')); return }
  h.walking = true
  cwPut(s, d) // before they stand: they rise once
  const troop = FRONT_SQUADS[getFaction(p)] ? FRONT_SQUADS[getFaction(p)][0] : FRONT_SQUADS.mercenary[0], tag = cwTag(h, id), level = frontLevel(s)
  for (let i = 0; i < h.n; i++) {
    let x = Math.floor(h.x + 3 + i % 3 * 2), z = Math.floor(h.z + 3 + Math.floor(i / 3) * 2)
    frontRun(s, `summon dune_creatures:${troop} ${x + 0.5} ${frontHigh(level, x, z)} ${z + 0.5} {Tags:["dune_wounded","${tag}"],DuneSide:"ours",DuneGroup:"0",DuneOrder:"hold",` +
      `Health:8f,CustomName:'${TJ('cw_soldier', 'yellow')}',PersistenceRequired:1b}`)
  }
  s.scheduleInTicks(2, () => {
    s.runCommandSilent(`execute in ${FRONT_DIM} as @e[tag=${tag}] run effect give @s minecraft:slowness infinite 0 true`)
    cwFollow(p, cwWalkers(s, p, h, CW_NEAR))
  })
  p.tell(TR('cw_risen', h.n).color('green'))
}
const cwFollow = (p, men) => men.forEach(en => en.frontOrder('follow', p.x, p.y, p.z, frontId(p)))
function cwCall(s, p) {
  const h = cwHurt(cwGet(s), frontId(p), cwDay(s))
  if (!h || !h.walking) { cwNo(p, 'wounded'); return }
  const men = cwWalkers(s, p, h, CW_NEAR)
  cwFollow(p, men)
  p.tell(TR('cw_called', men.length, h.n).color(men.length ? 'green' : 'red'))
}
// to: beds or home. Only those who stand near the player count
function cwArrive(s, p, to) {
  const d = cwGet(s), id = frontId(p), h = cwHurt(d, id, cwDay(s))
  if (!h || !h.walking) { cwSweep(s, d); cwNo(p, 'wounded'); return }
  const t = cwHere(s, p)
  if (!t) return
  const men = cwWalkers(s, p, h, CW_NEAR)
  if (!men.length) { p.tell(TR('cw_called', 0, h.n).color('red')); return }
  let n = 0
  if (to == 'beds') {
    let level = t.levels.hospital || 0, racks = cwRacks(s, t)
    if (!level) { cwNo(p, 'hospital'); return }
    if (cwRise(d, t.key, cwDay(s)) >= 0 && !cwBeds(d, t.key, level)) { cwNo(p, 'beds'); return }
    n = cwHeal(d, id, t.key, men.length, level, { bread: cwCount(racks, FRONT_NEEDS.bread.item), water: cwCount(racks, FRONT_NEEDS.water.item) }, cwDay(s))
    if (!n) { cwNo(p, 'care', CW_CARE.bread, CW_CARE.water); return }
    cwPut(s, d)
    Object.keys(CW_CARE).forEach(k => cwTake(racks, FRONT_NEEDS[k].item, n * CW_CARE[k]))
    p.tell(TR('cw_healing', n, d.beds[t.key][d.beds[t.key].length - 1].ready - cwDay(s)).color('green'))
  } else {
    n = cwHome(d, id, men.length, cwDay(s))
    cwPut(s, d)
    cwFeel(t, 1.4, 3, false)
    cwCouncil(s, t)
    p.tell(TR('cw_home', n).color('green'))
  }
  men.slice(0, n).forEach(en => en.discard())
  cwSweep(s, d)
}
// A wounded soldier who still belongs to someone; the others leave
const cwStill = (d, day, en) => Object.keys(d.hurt).some(id => cwHurt(d, id, day) && d.hurt[id].walking && en.getTags().contains(cwTag(d.hurt[id], id)) == true)
function cwSweep(s, d) {
  const day = cwDay(s)
  frontSoldiers(s, 'dune_wounded').forEach(en => { if (!cwStill(d, day, en)) en.discard() })
}
// the town trusts its council more (dune_council.js)
function cwCouncil(s, t) {
  if (typeof councilBump != 'function' || typeof councilData != 'function') return
  try {
    let data = councilData(s)
    councilBump(councilState(data, councilKey(t.c)), { order: 3 })
    councilKeep(s, data)
  } catch (err) { console.warn('town: the council was not told: ' + err) }
}
function cwBack(s, p) {
  const t = cwHere(s, p)
  if (!t) return
  const d = cwGet(s), n = cwRecall(d, t.key, cwDay(s))
  cwPut(s, d)
  if (!n) { cwNo(p, 'healed'); return }
  fieldGive(s, frontId(p), 'dune:muster_' + (FRONT_SQUADS[getFaction(p)] ? getFaction(p) : 'mercenary'), n)
  p.tell(TR('cw_recalled', n).color('green'))
}
// Wounded of a former battle, or already given to the town, do not come back with their ground
// (first troop of each House in FRONT_SQUADS, which is read after this file; tools/test_colonywar.js compares them)
const CW_TROOPS = ['atreides_trooper', 'harkonnen_trooper', 'corrino_trooper', 'fremen_warrior', 'smuggler_trooper', 'brigand']
CW_TROOPS.forEach(troop => {
  EntityEvents.spawned('dune_creatures:' + troop, e => {
    if (e.entity.getTags().contains('dune_wounded') != true) return
    const s = e.entity.level.server
    if (!cwStill(cwGet(s), cwDay(s), e.entity)) e.cancel()
  })
})

// ---------- called by the front (dune_front.js) ----------
// A squad stands: the soldiers appear in this tick, they are changed two ticks later
function cwKindOf(s, f, q) {
  const d = cwTurn(cwGet(s), f), known = d.squads[q.id] !== undefined, kind = cwKind(d, q.id, q.owner)
  if (!known) cwPut(s, d)
  if (!kind) return
  s.scheduleInTicks(2, () => CW_AIDS[kind].squad.forEach(a => s.runCommandSilent(
    `execute in ${FRONT_DIM} as @e[tag=dfo${f.id},tag=dfq${q.id}] run attribute @s minecraft:generic.${a[0]} modifier add dune:town_${a[0]} ${a[1]} ${a[2]}`)))
  const p = frontOnline(s, q.owner)
  if (!known && p) p.tell(TR('cw_stands', q.id, TR('cw_name.' + kind)).color('green'))
}
// In place of frontSpend: the kitchen feeds the soldiers, the works keep the gun silent at first
function cwSpend(s, f, bat) {
  const had = { bread: f.have.bread, water: f.have.water }, short = frontSpend(f), d = cwTurn(cwGet(s), f)
  if (cwHas(d, 'kitchen')) Object.keys(had).forEach(k => { f.have[k] = had[k]; short[k] = false })
  if (bat.wave == 0 && cwHas(d, 'works')) { bat.gunT = -CW_SILENCE; bat.mark = 0 }
  return short
}
function cwFell(s, f, q) {
  if (!frontMem.bat) return
  const d = cwTurn(cwGet(s), f)
  cwFall(d, q.owner)
  cwPut(s, d)
}
function cwRevived(s, f, q) {
  const d = cwTurn(cwGet(s), f)
  cwUnfall(d, q.owner)
  cwPut(s, d)
  cwKindOf(s, f, q) // he is a soldier of this kind again; those who stand keep theirs
}
// The battle is taken back: nobody fell
function cwForget(s, f) {
  const d = cwTurn(cwGet(s), f)
  d.fell = {}
  cwPut(s, d)
}
function cwEnd(s, f, result, by, fighters) {
  if (result != 'won' && result != 'lost') return
  const d = cwTurn(cwGet(s), f), site = frontSite(s), day = cwDay(s), online = joueurs(s)
  const took = id => by[id] !== undefined || fighters.indexOf(id) >= 0
  const towns = cwTowns(s, () => true), owners = towns.map(t => String(t.c.getPermissions().getOwner()))
  // the wounded are for those who run a town; the others lose nothing they had before
  Object.keys(d.fell).forEach(id => {
    let p = frontOnline(s, id)
    if (owners.indexOf(id) < 0 && !(p && towns.some(t => cwRuns(t.c, p)))) delete d.fell[id]
  })
  const hurt = site ? cwAfter(d, site, day) : {}
  cwSweep(s, d) // new wounded take the place of those of a former battle
  Object.keys(hurt).forEach(id => {
    let p = frontOnline(s, id)
    if (!p) return
    p.tell(TR('cw_wounded', hurt[id], site.x, site.z, CW_WAIT).color('yellow'))
    dvTellraw(s, p, [dvButton('cw_button.fetch', 'green', '/dune_town fetch')])
  })
  towns.filter((t, i) => d.by[t.key] || took(owners[i])).forEach(t => cwTold(t, d, result, f.land, day))
  cwPut(s, d)
  cwMem.marks = true
  online.filter(p => towns.some(t => d.marks[t.key] && cwRuns(t.c, p))).forEach(p => p.tell(TR('cw_town.' + result).color(result == 'won' ? 'gold' : 'gray')))
}
function cwTold(t, d, result, land, day) {
  cwFeel(t, result == 'won' ? 1.6 : 0.6, result == 'won' ? 4 : 2, false)
  if (t.hall) d.marks[t.key] = { result: result, land: land, until: day + CW_MARK_DAYS, shown: false, x: t.hall.getX(), z: t.hall.getZ() }
}

// ---------- the word above the town hall ----------
function cwShow(s, key, m) {
  const y = frontHigh(frontLevel(s), m.x, m.z) + 3, won = m.result == 'won'
  frontRun(s, `kill @e[type=minecraft:text_display,tag=dune_town_${key}]`)
  frontRun(s, `summon minecraft:text_display ${m.x + 0.5} ${y} ${m.z + 0.5} {Tags:["dune_town_word","dune_town_${key}"],billboard:"center",alignment:"center",` +
    `text:'${TJ('cw_mark.' + m.result, won ? 'gold' : 'gray', TO('war.land.' + m.land))}'}`)
  if (won) for (let i = 0; i < 5; i++) s.scheduleInTicks(1 + i * 15, () => {
    const x = m.x + Math.floor(Math.random() * 17) - 8, z = m.z + Math.floor(Math.random() * 17) - 8
    if (!frontLevel(s).isLoaded(new FrontPos(x, 64, z))) return
    frontRun(s, `summon minecraft:firework_rocket ${x + 0.5} ${frontHigh(frontLevel(s), x, z) + 1} ${z + 0.5} {LifeTime:25,FireworksItem:{id:"minecraft:firework_rocket",count:1,` +
      `components:{"minecraft:fireworks":{flight_duration:1b,explosions:[{shape:"large_ball",colors:[I;16766720,14035456]}]}}}}`)
  })
  else {
    for (let i = 0; i < 3; i++) s.scheduleInTicks(1 + i * 40, () => soundAt(frontLevel(s), m.x, y, m.z, 'minecraft:block.bell.use', 'block', 3, 0.6))
    frontRun(s, `particle minecraft:campfire_signal_smoke ${m.x} ${y} ${m.z} 3 1 3 0.01 30`)
  }
}
ServerEvents.tick(e => {
  if (e.server.tickCount % 100 || cwMem.marks === false) return
  const s = e.server, d = cwGet(s), keys = Object.keys(d.marks)
  cwMem.marks = keys.length > 0
  if (!keys.length) return
  let changed = false
  const day = cwDay(s), here = joueurs(s)
  keys.forEach(key => {
    let m = d.marks[key]
    // a player stands near: the ground and what floats above it are loaded
    if (!here.some(p => frontFar(p, m.x, m.z) <= 64)) return
    if (day >= m.until) {
      frontRun(s, `kill @e[type=minecraft:text_display,tag=dune_town_${key}]`)
      delete d.marks[key]
    } else if (!m.shown) {
      m.shown = true
      cwShow(s, key, m)
    } else return
    changed = true
  })
  if (changed) cwPut(s, d)
})

// ---------- commands ----------
// what: wounded, ready, won, lost
function cwTest(s, p, what) {
  const d = cwGet(s), day = cwDay(s), t = cwMine(s, p)
  if (what == 'wounded') d.hurt[frontId(p)] = { op: 'test' + Math.floor(Math.random() * 1e6), n: 3, x: Math.floor(p.x), z: Math.floor(p.z), until: day + CW_WAIT, walking: false }
  else if (!t) { cwNo(p, 'town'); return }
  else if (what == 'ready') (d.beds[t.key] || []).forEach(b => { b.ready = day })
  else { cwTold(t, d, what, 'imperial_basin', day); cwMem.marks = true }
  cwPut(s, d)
  cwCard(s, p)
}
ServerEvents.commandRegistry(e => {
  const C = e.commands, op = src => src.hasPermission(2)
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const order = C.literal('order'), aid = C.literal('aid'), test = C.literal('test').requires(op)
  Object.keys(CW_ORDERS).forEach(k => { order.then(C.literal(k).executes(later((s, p) => cwDecide(s, p, k)))) })
  Object.keys(CW_AIDS).forEach(k => { aid.then(C.literal(k).executes(later((s, p) => cwAid(s, p, k)))) })
  Array.from(['wounded', 'ready', 'won', 'lost']).forEach(k => { test.then(C.literal(k).executes(later((s, p) => cwTest(s, p, k)))) })
  e.register(C.literal('dune_town').executes(later(cwCard)).then(order).then(aid).then(test)
    .then(C.literal('ship').executes(later(cwSendGoods)))
    .then(C.literal('fetch').executes(later(cwFetch)))
    .then(C.literal('call').executes(later(cwCall)))
    .then(C.literal('beds').executes(later((s, p) => cwArrive(s, p, 'beds'))))
    .then(C.literal('home').executes(later((s, p) => cwArrive(s, p, 'home'))))
    .then(C.literal('recall').executes(later(cwBack))))
})
