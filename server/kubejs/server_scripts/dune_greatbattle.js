// priority: -1
// The great battle in the game: notice, field, soldiers, banners, orders, end. Rules: dune_greatbattle_engine.js.
// Two uses of the same engine: the title of a House (dune_ladder.js, ladBattle) and the war for a capital.
// The field is always OUTSIDE the town: no block is placed, no merchant and no quest of a capital is touched.
// Opened by the counsellor and by the ladder; every command below stands behind a button. Texts: dune.gb.
const GbTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
const GbStack = Java.loadClass('net.minecraft.world.item.ItemStack')
const GB_KEY = 'dune_greatbattle', GB_SPOILS = 'dune_gb_spoils'
const GB_SESSION = 'gbs' + Math.floor(Math.random() * 1e9)
const gbMem = { run: 0, summoning: false, b: null, cost: { n: 0, sum: 0, max: 0, live: 0 } }

const gbOn = s => s.persistentData.getBoolean('dune_gb_on') == true
const gbLoad = s => gbRead(longLoad(s.persistentData, GB_KEY))   // dune_long.js
const gbSave = (s, st) => longSave(s.persistentData, GB_KEY, JSON.stringify(st))
const gbToday = s => ladDay(s)
const gbTell = (s, id, m) => { const p = id ? frontOnline(s, id) : null; if (p) p.tell(m) }
const gbHere = (s, id) => { const p = id ? frontOnline(s, id) : null; return p && p.isAlive() ? p : null }
const gbCapName = cap => TR('gb.cap.' + cap)
const gbWhat = b => (b.kind == 'title' ? TR('gb.what.title', TR('house.' + b.h)) : TR('gb.what.capital', gbCapName(b.cap)))
const gbName = (b, k) => (b[k].id ? b[k].name : TR('house.' + b[k].house))
const gbFar = (p, at, dim) => (String(p.level.dimension) == dim ? Math.hypot(p.x - at.x, p.z - at.z) : 1e9)
// where the banner of a side stands
const gbCamp = (b, k) => ({ x: b.site.x + (k == 'a' ? -GB.camp : GB.camp), z: b.site.z })
const gbLoaded = (s, dim, x, z) => s.getLevel(dim).isLoaded(new FrontPos(Math.floor(x), 64, Math.floor(z)))

// ---------- the field ----------
// Looked for once, when a battle is declared: a place near the capital, then the flattest ground there when a leader comes
function gbWhere(s, st, cap) {
  if (st.where[cap]) return st.where[cap]
  const dim = GB_CAPS[cap].dim, from = Object.keys(DV_PLANETS).map(k => DV_PLANETS[k]).filter(w => w.dim == dim)[0]
  const at = opsFind(s, cap, from.x, from.z, dim)   // dune_ops.js
  if (at) st.where[cap] = at
  return at
}
function gbSite(s, st, b) {
  // the title is fought for near the capital its head holds, or near Arrakeen
  const cap = b.cap || gbCapsOf(st, b.b.id)[0] || 'arrakeen', at = gbWhere(s, st, cap)
  if (!at) return false
  b.site = Object.assign(opsAround(s, at.dim, at.x, at.z, GB.far[0], GB.far[1], at.dim == FRONT_DIM), { fixed: 0 })
  return true
}
function gbFlat(s, b) {
  const dim = b.site.dim, level = s.getLevel(dim)
  let best = null
  for (let i = 0; i < 25; i++) {
    let x = b.site.x + (i % 5 - 2) * 12, z = b.site.z + (Math.floor(i / 5) - 2) * 12, hs = [], bad = false
    Array.from([[0, 0], [-GB.camp, 0], [GB.camp, 0], [0, -14], [0, 14], [-15, 0], [15, 0]]).forEach(o => {
      if (bad) return
      if (!gbLoaded(s, dim, x + o[0], z + o[1])) { bad = true; return }
      let y = frontHigh(level, x + o[0], z + o[1]), under = level.getBlock(x + o[0], y - 1, z + o[1])
      if (String(under.id).indexOf('water') >= 0 || FrontColonies.getInstance().getColonyByPosFromWorld(level, under.pos) != null) { bad = true; return }
      hs.push(y)
    })
    if (bad) continue
    let rough = Math.max.apply(null, hs) - Math.min.apply(null, hs)
    if (!best || rough < best.rough) best = { rough: rough, x: x, z: z }
  }
  if (!best) return false
  b.site = { dim: dim, x: best.x, z: best.z, fixed: 1 }
  return true
}

// ---------- soldiers: a view of the figures ----------
function gbScan(s, b) {
  const ix = { a: [], b: [], flags: [], others: 0 }
  s.getLevel(b.site.dim).getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.isEmpty() || !en.isAlive()) return
    if (!tags.contains('dune_gb')) {
      if (tags.contains('dune_front') || tags.contains('dune_battle') || tags.contains('dune_field') || tags.contains('dop') || tags.contains('drd') || tags.contains('dco')) ix.others++
      return
    }
    if (!tags.contains(GB_SESSION)) { en.discard(); return }
    if (tags.contains('gb_flag')) ix.flags.push(en)
    else if (gbFar(en, b.site, b.site.dim) > GB.field + 24) en.discard()      // lost on the way: the reserve sends another
    else ix[tags.contains('gb_side_b') ? 'b' : 'a'].push(en)
  })
  return ix
}
function gbSweep(s) {
  const dims = {}
  Object.keys(GB_CAPS).forEach(c => { dims[GB_CAPS[c].dim] = true })
  Object.keys(dims).forEach(dim => s.getLevel(dim).getEntities().forEach(en => { if (en.getTags().contains('dune_gb')) en.discard() }))
}
function gbSummon(s, b, cmd) {
  gbMem.summoning = true
  try { s.runCommandSilent(`execute in ${b.site.dim} run ${cmd}`) } finally { gbMem.summoning = false }
}
const gbTagOf = (en, head) => { let out = ''; en.getTags().forEach(t => { if (String(t).indexOf(head) == 0) out = String(t).substring(head.length) }); return out }
// the order of a group, as the mod reads it
function gbOrderOf(s, b, k, g) {
  const o = b.side[k].order[g], level = s.getLevel(b.site.dim)
  const at = o.o == 'attack' ? gbCamp(b, gbFoe(k)) : o.o == 'hold' && o.x !== undefined ? o : gbCamp(b, k), lead = gbHere(s, b[k].id)
  return { o: o.o == 'guard' || o.o == 'follow' && !lead ? 'hold' : o.o, x: at.x, y: frontHigh(level, Math.floor(at.x), Math.floor(at.z)), z: at.z, lead: o.o == 'follow' ? lead : null }
}
function gbRaise(s, b, k, kind, n, chief) {
  const squad = FRONT_SQUADS[kind] || FRONT_SQUADS.mercenary, troop = squad[n % squad.length], g = chief ? 0 : n % GB.groups, at = gbCamp(b, k)
  const x = at.x + Math.floor(Math.random() * 11 - 5), z = at.z + Math.floor(Math.random() * 11 - 5)
  if (!gbLoaded(s, b.site.dim, x, z)) return false
  const t = gbOrderOf(s, b, k, g), hp = chief ? `,Health:${b.chief}f,attributes:[{id:"minecraft:generic.max_health",base:${GB.chief}d}],CustomName:'${TJ('gb.chief', 'gold')}',CustomNameVisible:1b` : landsVigour(troop)
  gbSummon(s, b, `summon dune_creatures:${troop} ${x + 0.5} ${frontHigh(s.getLevel(b.site.dim), x, z)} ${z + 0.5} {Tags:["dune_gb","${GB_SESSION}","gb_side_${k}","${chief ? 'gb_chief' : 'gbk_' + kind}","gbg_${g}"],` +
    `DuneSide:"gb_${k}",DuneGroup:"gb${g}",DuneOrder:"${t.o}",DunePost:[I;${Math.floor(t.x)},${t.y},${Math.floor(t.z)}]${t.lead ? ',DuneLeader:' + fieldUuid(t.lead) : ''},PersistenceRequired:1b${hp}}`)
  return true
}
function gbFlags(s, b) {
  Array.from(['a', 'b']).forEach(k => {
    const at = gbCamp(b, k), y = frontHigh(s.getLevel(b.site.dim), at.x, at.z)
    gbSummon(s, b, `summon minecraft:item_display ${at.x + 0.5} ${y + 2} ${at.z + 0.5} {Tags:["dune_gb","${GB_SESSION}","gb_flag"],item:{id:"minecraft:${k == 'a' ? 'blue' : 'red'}_banner",count:1},Glowing:1b,view_range:4f,` +
      'transformation:{left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f],translation:[0f,0f,0f],scale:[4f,4f,4f]}}')
  })
}
// up to four a second for each side, as the planet has room for them
function gbFill(s, b, ix) {
  const set = s.persistentData.getInt('dune_front_soldiers')
  let room = Math.max(0, (set > 0 ? set : FIELD_CAP) - ix.others - ix.a.length - ix.b.length)
  Array.from(['a', 'b']).forEach(k => {
    const shown = {}
    let n = b.sec * 7
    ix[k].forEach(en => { const kind = gbTagOf(en, 'gbk_'); if (kind) shown[kind] = (shown[kind] || 0) + 1 })
    for (let i = 0; i < 4 && room > 0; i++) {
      let kind = gbNext(b, k, shown)
      if (!kind || !gbRaise(s, b, k, kind, n + i, false)) return
      shown[kind] = (shown[kind] || 0) + 1
      room--
    }
  })
  if (b.chief > 0 && !ix.b.some(en => en.getTags().contains('gb_chief'))) gbRaise(s, b, 'b', b.b.house, 0, true)
}
function gbObey(s, b, k, g, list) {
  const t = gbOrderOf(s, b, k, g)
  list.forEach(en => { if (gbTagOf(en, 'gbg_') == String(g) && !en.getTags().contains('gb_chief')) en.frontOrder(t.o, t.x, t.y, t.z, t.lead ? String(t.lead.uuid) : '') })
}
// the soldiers of this mod never choose a player of another side by themselves: the nearest enemy in reach is shown to them
function gbAim(s, b, ix) {
  const list = Object.keys(b.help).filter(id => !b.help[id].out).concat([b.a.id, b.b.id]).map(id => gbHere(s, id)).filter(p => !!p && !p.isCreative() && !p.isSpectator())
  Array.from(['a', 'b']).forEach(k => {
    const foes = list.filter(p => (gbSide(b, String(p.uuid)) || b.help[String(p.uuid)].side) != k)
    if (foes.length) ix[k].forEach(en => {
      let now = en.getTarget(), near = null, d = 18
      if (now && now.isAlive()) return
      foes.forEach(p => { let far = gbFar(p, en, b.site.dim); if (far < d) { d = far; near = p } })
      if (near) en.setTarget(near)
    })
  })
}

// ---------- the money of the towns ----------
// The chests of the town hall and of the warehouse, in the colonies this player OWNS: a village that is led is not theirs
function gbChests(s, id) {
  const out = [], seen = {}
  councilAll().filter(c => String(c.getPermissions().getOwner()) == id).forEach(c => {   // dune_council.js
    const dim = String(c.getDimension().location()), level = s.getLevel(dim)
    c.getServerBuildingManager().getBuildings().values().forEach(b => {
      const type = String(b.getBuildingType().getRegistryName().getPath())
      if (type != 'townhall' && type != 'warehouse') return
      b.getContainers().forEach(at => {
        let x = at.getX(), y = at.getY(), z = at.getZ(), key = dim + x + ',' + y + ',' + z
        if (seen[key]) return
        seen[key] = true
        level.getChunk(x >> 4, z >> 4)
        let box = level.getBlock(x, y, z).entity
        try { if (box && box.getInventory && box.getInventory().getSlots) out.push(box.getInventory()) } catch (err) { /* not a chest of MineColonies */ }
      })
    })
  })
  return out
}
function gbPurse(s, id) {
  return id ? ladTry('purse', 0, () => cwCount(gbChests(s, id), 'dune:solari')) : 0   // dune_colonywar.js
}
function gbPay(s, from, to, n) {
  const got = n > 0 ? ladTry('purse', 0, () => cwTake(gbChests(s, from), 'dune:solari', n)) : 0
  if (got > 0 && to) fieldGive(s, to, 'dune:solari', got, 'greatbattle')   // dune_field.js: kept when they are away
  return got
}

// ---------- the gear of the beaten ----------
// What they wear and carry goes, in the same tick, from their bag to a list kept for the winner. Never both, never neither:
// the list is written first and the bag emptied last, so a fault on the way leaves the bag as it was.
// Each object is a compound { o: the object }: a list tag handed from a script to the game throws (seen on the server).
function gbSpoilTags(s, id) {
  const all = s.persistentData.getCompound(GB_SPOILS).getCompound(id), out = []
  all.getAllKeys().forEach(k => { out.push(all.getCompound(String(k))) })
  return out
}
function gbSpoilKeep(s, id, tags) {
  const d = s.persistentData, all = d.getCompound(GB_SPOILS), box = new GbTag()
  tags.forEach((tag, i) => { box.put('i' + i, tag) })
  if (tags.length) all.put(id, box)
  else all.remove(id)
  d.put(GB_SPOILS, all)
}
function gbStrip(s, p, to) {
  try { p.closeMenu() } catch (err) { console.warn('[dune] great battle, a window stayed open: ' + err) }
  const inv = p.getInventory(), size = inv.getContainerSize(), tags = gbSpoilTags(s, to), had = tags.length
  let coins = 0
  for (let i = 0; i < size; i++) {
    let item = inv.getItem(i)
    if (item.isEmpty()) continue
    let box = new GbTag()
    box.put('o', item.save(s.registryAccess()))
    tags.push(box)
    if (String(item.id) == 'dune:solari') coins += Number(item.count)
  }
  if (tags.length == had) return 0
  gbSpoilKeep(s, to, tags)
  if (gbSpoils(s, to) != tags.length) throw new Error('the gear was not written down')
  inv.clearContent()
  p.inventoryMenu.broadcastChanges()
  if (coins) ledNote(p, 'greatbattle', -coins)          // dune_ledger.js
  return tags.length - had
}
const gbSpoils = (s, id) => gbSpoilTags(s, id).length
function gbCollect(s, p) {
  const id = String(p.uuid), left = [], inv = p.getInventory()
  let coins = 0
  gbSpoilTags(s, id).forEach(box => {
    const item = GbStack.parseOptional(s.registryAccess(), box.getCompound('o'))
    if (item.isEmpty()) { left.push(box); return }          // an item nobody reads any more is kept, never thrown away
    const coin = String(item.id) == 'dune:solari', n = Number(item.count)
    if (inv.getFreeSlot() >= 0) inv.add(item)
    if (coin) coins += item.isEmpty() ? n : n - Number(item.count)
    if (item.isEmpty()) return
    const rest = new GbTag()
    rest.put('o', item.save(s.registryAccess()))
    left.push(rest)
  })
  gbSpoilKeep(s, id, left)
  if (coins) ledNote(p, 'greatbattle', coins)
  p.tell(TR(left.length ? 'gb.spoils.left' : 'gb.spoils.all', String(left.length)).color('yellow'))
}

// ---------- the way in ----------
function gbOpen(s, q) {
  const st = gbLoad(s), b = gbDeclare(st, q, gbToday(s))
  if (!b) return null
  if (!gbSite(s, st, b)) return null      // nothing was saved
  gbSave(s, st)
  s.tell(TR('gb.news', gbName(b, 'a'), gbName(b, 'b'), gbWhat(b)).color('gold'))
  playNote(s, `great battle ${b.key} declared by ${b.a.name}`)
  gbAnnounce(s)
  return b
}
ladBattle.open = s => gbOn(s)
ladBattle.start = (s, h, fight) => !!gbOpen(s, { kind: 'title', key: 'title:' + h, h: h, a: gbWho(fight.from, h), b: gbWho(fight.to, h) })
// why the title cannot be fought for today, in words, or null (dune_ladder.js, the card)
ladBattle.word = (s, h, ids) => {
  const st = gbLoad(s), why = gbWhy(st, 'title:' + h, gbToday(s), ids)
  return why ? gbWhyWord(st, 'title:' + h, why, gbToday(s)) : null
}
const gbWhyWord = (st, key, why, day) => (why == 'rest' ? TR('gb.rest', String(st.rest[key] - day)) : TR('gb.' + why))
function gbWar(s, p, cap) {
  const st = gbLoad(s), h = getFaction(p), me = { id: String(p.uuid), name: String(p.username), house: h }
  if (!gbOn(s) || !GB_CAPS[cap]) return
  const why = gbNoWar(st, cap, me, planTeam(p), gbToday(s)), held = st.caps[cap]
  if (why) return p.tell(gbWhyWord(st, 'cap:' + cap, why, gbToday(s)).color('red'))
  if (!gbOpen(s, { kind: 'capital', key: 'cap:' + cap, cap: cap, a: me, b: held ? gbWho(held, held.house) : { id: '', name: '', house: GB_CAPS[cap].house } })) return p.tell(TR('gb.nofield').color('red'))
  gbCard(s, p)
}
// the challenged leader learns it here, at once or when they are back: the notice runs from that moment
function gbAnnounce(s) {
  const st = gbLoad(s), day = gbToday(s)
  let put = false
  st.list.forEach(b => {
    const p = gbUnread(b) ? gbHere(s, b.b.id) : null
    if (!p || !gbSeen(b, b.b.id, day)) return
    put = true
    s.runCommandSilent(`title ${p.username} subtitle ${TJ('gb.sub', 'yellow')}`)
    s.runCommandSilent(`title ${p.username} title ${TJ('gb.title', 'red')}`)
    p.tell(TR('gb.told', gbName(b, 'a'), gbWhat(b), String(GB.notice)).color('gold'))
    p.tell(TR(b.kind == 'title' ? 'gb.stakes' : 'gb.stakes.cap').color('yellow'))
  })
  if (put) gbSave(s, st)
}

// ---------- the way out: once, in one tick ----------
function gbEnd(s, id, side, why) {
  const st = gbLoad(s), b = st.list.filter(x => x.id == id)[0]
  if (!b) return
  // giving up before the fight costs the same quarter
  if (side && why == 'yield' && b.kind == 'title' && !b.sec) b.side[side].purse = Math.floor(gbPurse(s, b[side].id) / GB.share)
  const out = gbClose(st, id, side, why, gbToday(s)), won = out.winner, lost = out.loser
  gbSave(s, st)                // the battle is over in the save before anything is moved
  if (gbMem.run == id) { gbMem.run = 0; gbSweep(s); boutPvp(s) }
  Array.from(['a', 'b']).forEach(k => {
    const back = out.back[k], kinds = Object.keys(back)
    kinds.forEach(kind => fieldGive(s, b[k].id, 'dune:muster_' + kind, back[kind]))
    if (kinds.length) gbTell(s, b[k].id, TR('gb.back', String(kinds.reduce((n, x) => n + back[x], 0))).color('green'))
  })
  if (won) {
    let p = lost && b[lost].id ? frontOnline(s, b[lost].id) : null
    if (out.gear && p && b[won].id) {
      // a fault here must never stop the rest: the title and the money still move, the bag stays full
      if (ladTry('spoils', 0, () => gbStrip(s, p, b[won].id))) gbTell(s, b[won].id, TR('gb.spoils', p.username).color('gold'))
    }
    let paid = out.pay > 0 ? gbPay(s, b[lost].id, b[won].id, out.pay) : 0
    if (paid) Array.from([b.a.id, b.b.id]).forEach(x => gbTell(s, x, TR('gb.paid', gbName(b, lost), String(paid)).color('yellow')))
    s.tell(TR('gb.end.' + why, gbName(b, won), gbName(b, lost), gbWhat(b)).color('gold'))
    if (b[won].id && gbHere(s, b[won].id)) musicMoment(frontOnline(s, b[won].id), 'victory')
  } else s.tell(TR('gb.end.void', gbName(b, 'a'), gbName(b, 'b')).color('gray'))
  if (b.kind == 'title') ladChallengeEnd(s, b.h, won ? b[won].id : '')
  else if (won == 'a' && b.b.id) gbUnseat(s, st, b.b)
  playNote(s, `great battle ${b.key}: ${why} ${won ? gbNameRaw(b, won) : ''}`)
  if (out.gear || out.pay) s.runCommandSilent('save-all')
}
const gbNameRaw = (b, k) => b[k].name || b[k].house
// the head of a House who loses the last capital loses the title: who holds it is the duke
function gbUnseat(s, st, who) {
  if (gbCapsOf(st, who.id).length) return
  const o = ladOpen(s, who.house)
  if (!ladIsHead(o.H, who.id)) return
  delete o.H.head
  delete o.H.throne
  ladSave(s, o.all)
  const p = frontOnline(s, who.id)
  if (p) ladUnwear(s, p, who.house, o.H)
  s.tell(TR('gb.unseat', who.name, TR('house.' + who.house)).color('gold'))
}

// ---------- the clock ----------
function gbMinute(s) {
  const st = gbLoad(s), day = gbToday(s), ends = []
  let put = gbPurge(st, ladSworn(s)) + gbClock(st, day) > 0
  st.list.forEach(b => {
    const r = gbDay(b, day)
    if (r == 'expired') return ends.push([b.id, '', 'void'])
    if (r == 'call') { put = true; Array.from([b.a.id, b.b.id]).forEach(id => gbTell(s, id, TR('gb.call', gbWhat(b), String(b.site.x), String(b.site.z)).color('gold'))) }
    // one of the two swore elsewhere, or the ladder closed the challenge
    const fight = b.kind == 'title' ? ladOpen(s, b.h).H.fight : null
    if (b.kind == 'title' ? !fight || fight.from.id != b.a.id || fight.to.id != b.b.id : ladSworn(s)(b.a.id) != b.a.house) ends.push([b.id, '', 'void'])
  })
  if (put) gbSave(s, st)
  ends.forEach(x => gbEnd(s, x[0], x[1], x[2]))
  gbAnnounce(s)
  if (gbOn(s)) ladTry('towns', null, () => spcWatch(s))   // dune_townspec.js
}
// a battle that is called: the ground is chosen when a leader comes, then it starts when both are ready and there
function gbWaiting(s, st) {
  let put = false
  st.list.filter(b => b.state == 'call').forEach(b => {
    const pa = gbHere(s, b.a.id), pb = gbHere(s, b.b.id), near = p => !!p && gbFar(p, b.site, b.site.dim) <= GB.near
    if (!b.site.fixed && (near(pa) || near(pb))) {
      if (gbFlat(s, b)) {
        put = true
        Array.from([b.a.id, b.b.id]).forEach(id => gbTell(s, id, TR('gb.ground', String(b.site.x), String(b.site.z)).color('aqua')))
      } else if (gbSite(s, st, b)) {        // water, a colony: another place around the same capital
        put = true
        Array.from([b.a.id, b.b.id]).forEach(id => gbTell(s, id, TR('gb.ground', String(b.site.x), String(b.site.z)).color('aqua')))
      }
      return
    }
    // ready, and then gone: ready no more
    Array.from([['a', pa], ['b', pb]]).forEach(x => { if (b[x[0]].id && b.side[x[0]].ready && x[1] && !near(x[1])) { b.side[x[0]].ready = 0; put = true; x[1].tell(TR('gb.unready').color('red')) } })
    const was = b.wait, r = gbCall(b, { a: !!pa, b: !!pb })
    if (b.wait != was) put = true
    if (b.wait != was && b.wait % 300 == 1) gbTell(s, b[b.side.a.ready ? 'b' : 'a'].id, TR('gb.late', String(Math.ceil((GB.absent - b.wait) / 60))).color('red'))
    if (r == 'start' && !gbMem.run) { gbBegin(s, b); put = true }
    else if (r == 'a' || r == 'b') s.scheduleInTicks(1, () => gbEnd(s, b.id, r, gbLate(b)))
  })
  if (put) gbSave(s, st)
}
function gbBegin(s, b) {
  if (!b.sec && !b.b.id) gbGarrison(b, b.b.house, Object.keys(b.help).length)
  if (!b.b.id) b.side.b.order = Array.from(['guard', 'attack', 'attack']).map(o => ({ o: o }))
  gbStart(b, b.sec || b.kind != 'title' ? { a: 0, b: 0 } : { a: gbPurse(s, b.a.id), b: gbPurse(s, b.b.id) })
  gbSweep(s)
  gbMem.run = b.id
  gbMem.b = b
  gbMem.cost = { n: 0, sum: 0, max: 0, live: 0 }
  gbFlags(s, b)
  boutPvp(s)        // dune_challenge.js: open for the two leaders only, closed again at the end or by a restart
  gbCrowd(s, b).forEach(p => {
    s.runCommandSilent(`title ${p.username} subtitle ${TJ('gb.sub.go', 'yellow')}`)
    s.runCommandSilent(`title ${p.username} title ${TJ('gb.title', 'red')}`)
  })
}
const gbCrowd = (s, b) => [b.a.id, b.b.id].concat(Object.keys(b.help)).map(id => gbHere(s, id)).filter(p => !!p)
// The fight stops with the one who leaves the game, and with the server: soldiers go, figures stay
function gbBreak(s, st, b) {
  gbHalt(b, gbToday(s))
  gbSave(s, st)
  if (gbMem.run == b.id) { gbMem.run = 0; gbSweep(s); boutPvp(s) }
  Array.from([b.a.id, b.b.id]).forEach(id => gbTell(s, id, TR('gb.halt').color('yellow')))
}
function gbFight(s, st, b) {
  gbMem.b = b
  const t0 = Date.now(), pa = gbHere(s, b.a.id), pb = gbHere(s, b.b.id)
  if (!pa || (b.b.id && !pb)) return gbBreak(s, st, b)
  const dim = b.site.dim, seen = gbLoaded(s, dim, b.site.x, b.site.z) && gbLoaded(s, dim, gbCamp(b, 'a').x, b.site.z) && gbLoaded(s, dim, gbCamp(b, 'b').x, b.site.z)
  const ix = seen ? gbScan(s, b) : { a: [], b: [], flags: [], others: 0 }, ring = {}
  const crowd = gbCrowd(s, b).filter(p => !p.isSpectator())
  Array.from(['a', 'b']).forEach(k => {
    const at = gbCamp(b, k), n = { a: 0, b: 0 }
    Array.from(['a', 'b']).forEach(q => { n[q] = ix[q].filter(en => gbFar(en, at, dim) <= GB.ring).length })
    crowd.forEach(p => { const id = String(p.uuid), q = gbSide(b, id) || (b.help[id].out ? '' : b.help[id].side); if (q && gbFar(p, at, dim) <= GB.ring) n[q]++ })
    ring[k] = { own: n[k], foe: n[gbFoe(k)] }
  })
  const away = { a: gbFar(pa, b.site, dim) > GB.field, b: !!pb && gbFar(pb, b.site, dim) > GB.field }
  const end = gbSecond(b, { on: { a: true, b: !!pb }, away: away, ring: ring })
  if (end) return gbEnd2(s, st, b, end)
  ix.b.forEach(en => { if (en.getTags().contains('gb_chief')) b.chief = Math.max(1, Math.round(Number(en.getHealth()))) })
  if (seen) {
    if (!ix.flags.length) gbFlags(s, b)
    gbFill(s, b, ix)
    gbAim(s, b, ix)
  }
  gbSave(s, st)
  const left = { a: gbCount(b.side.a), b: gbCount(b.side.b) }
  crowd.forEach(p => {
    const k = gbSide(b, String(p.uuid)) || b.help[String(p.uuid)].side, o = gbFoe(k)
    const gone = gbSide(b, String(p.uuid)) && away[k]
    s.runCommandSilent(`title ${p.username} actionbar ${gone ? TJ('gb.bar.away', 'red', String(GB.flee - b.side[k].out)) :
      TJ('gb.bar', 'gold', String(left[k]), String(left[o]), `${b.side[k].flag}/${GB.banner}`, `${b.side[o].flag}/${GB.banner}`)}`)
  })
  const ms = Date.now() - t0, c = gbMem.cost
  c.n++; c.sum += ms; c.max = Math.max(c.max, ms); c.live = Math.max(c.live, ix.a.length + ix.b.length)
}
function gbEnd2(s, st, b, end) { gbSave(s, st); gbEnd(s, b.id, end.side, end.why) }
ServerEvents.tick(e => {
  const s = e.server, t = s.tickCount
  if (t % 20 != 9) return
  const st = gbLive(s)
  if (!st) return
  const b = gbMem.run ? st.list.filter(x => x.id == gbMem.run)[0] : null
  // a fight of before the restart is called again
  st.list.filter(x => x.state == 'fight' && x.id != gbMem.run).forEach(x => gbBreak(s, st, x))
  if (b) gbFight(s, st, b)
  else if (st.list.length) gbWaiting(s, st)
  if (t % 1200 == 9) gbMinute(s)
})
// nothing to read while nothing is declared
function gbLive(s) {
  const st = gbLoad(s)
  return st.list.length || s.tickCount % 1200 == 9 ? st : null
}

// ---------- blows and deaths ----------
// as it was read this second: a blow must not read the save
const gbFighting = () => (gbMem.run && gbMem.b && gbMem.b.id == gbMem.run && gbMem.b.state == 'fight' ? gbMem.b : null)
const gbDuel = () => gbMem.run > 0        // dune_challenge.js: player against player is open
function gbRole(en) {
  if (!en) return {}
  if (en.isPlayer()) return { player: String(en.uuid) }
  return en.getTags().contains('dune_gb') ? { soldier: en.getTags().contains('gb_side_b') ? 'b' : 'a' } : {}
}
EntityEvents.beforeHurt(e => {
  const v = e.entity, by = e.source.actual, s = v.server
  if (!s || !by || v == by || (!gbMem.run && !(by.getTags().contains('dune_gb') || v.getTags().contains('dune_gb')))) return
  const x = gbRole(by), y = gbRole(v)
  if (!x.soldier && !y.soldier && !(x.player && y.player)) return
  const may = gbMayHurt(gbFighting(), x, y)
  if (may === false) return e.cancel()
  if (may && x.soldier) e.damage = e.damage * (y.player ? LANDS_ON_PLAYER : LANDS_BLOW)   // dune_lands_fight.js
})
const gbMayDuel = (by, v) => gbMem.run > 0 && gbMayHurt(gbFighting(), gbRole(by), gbRole(v)) === true
EntityEvents.spawned('minecraft:item_display', e => { if (!gbMem.summoning && e.entity.getTags().contains('dune_gb')) e.cancel() })
Array.from(['atreides_trooper', 'harkonnen_trooper', 'harkonnen_rifleman', 'corrino_trooper', 'fremen_warrior', 'fremen_rifleman', 'smuggler_trooper', 'brigand', 'brigand_rifleman']).forEach(type => {
  // one that comes back with its ground was already counted in the reserve
  EntityEvents.spawned('dune_creatures:' + type, e => { if (!gbMem.summoning && e.entity.getTags().contains('dune_gb')) e.cancel() })
  EntityEvents.death('dune_creatures:' + type, e => {
    const en = e.entity, tags = en.getTags(), s = en.server
    if (!s || !tags.contains(GB_SESSION) || !gbMem.run) return
    const st = gbLoad(s), b = st.list.filter(x => x.id == gbMem.run)[0]
    if (!b || b.state != 'fight') return
    if (tags.contains('gb_chief')) { b.chief = 0; gbSave(s, st); gbEnd(s, b.id, 'b', 'fallen'); return }
    if (gbFell(b, tags.contains('gb_side_b') ? 'b' : 'a', gbTagOf(en, 'gbk_'))) gbSave(s, st)
  })
})
// Nobody dies in a great battle: a leader who falls has lost it, a friend who falls is out of it and keeps everything
EntityEvents.death('minecraft:player', e => {
  const s = e.server, p = e.entity, b = s && gbMem.run ? gbFighting() : null, id = String(p.uuid), k = b ? gbSide(b, id) : ''
  if (!b || (!k && !gbHelp(b, id)) || String(p.level.dimension) != b.site.dim) return
  const t = e.source && e.source.getType ? String(e.source.getType()) : '', camp = gbCamp(b, k || b.help[id].side), name = String(p.username)
  if (t == 'genericKill') return
  p.setHealth(p.getMaxHealth())
  const to = { x: camp.x + (camp.x < b.site.x ? -24 : 24), z: camp.z }, y = frontHigh(s.getLevel(b.site.dim), to.x, to.z)
  s.scheduleInTicks(1, () => {
    s.runCommandSilent(`execute in ${b.site.dim} run tp ${name} ${to.x + 0.5} ${y} ${to.z + 0.5}`)
    Array.from(['minecraft:poison', 'minecraft:wither']).forEach(x => s.runCommandSilent(`effect clear ${name} ${x}`))
    s.runCommandSilent(`effect give ${name} minecraft:resistance 10 4 true`)
    s.runCommandSilent(`effect give ${name} minecraft:fire_resistance 10 0 true`)
  })
  if (k) ladTry('fallen', null, () => gbEnd(s, b.id, k, 'fallen'))   // whatever happens in there, they do not die
  else if (!b.help[id].out) {
    let st = gbLoad(s)
    b.help[id].out = 1
    st.list.filter(x => x.id == b.id).forEach(x => { x.help[id].out = 1 })
    gbSave(s, st)
    p.tell(TR('gb.out').color('red'))
  }
  e.cancel()
})
PlayerEvents.loggedOut(e => {
  const s = e.server, st = gbMem.run ? gbLoad(s) : null, b = st ? st.list.filter(x => x.id == gbMem.run)[0] : null
  if (b && gbSide(b, String(e.player.uuid))) gbBreak(s, st, b)
})

// ---------- the card ----------
function gbRow(s, p, rows) {
  const parts = []
  rows.forEach(r => parts.push('  ', dvButton(r[0], r[1], r[2])))
  if (parts.length) dvTellraw(s, p, parts)
}
function gbCard(s, p) {
  const st = gbLoad(s), id = String(p.uuid), b = gbOf(st, id), rows = [], got = gbSpoils(s, id)
  if (!gbOn(s) && !b && !got) return p.tell(TR('gb.closed').color('gray'))
  p.tell(TR('gb.title').color('gold'))
  if (got) { p.tell(TR('gb.spoils.wait', String(got)).color('yellow')); rows.push(['gb.go.spoils', 'gold', '/dune_great spoils']) }
  if (b) gbMine(s, p, b, rows)
  else {
    st.list.forEach(x => {
      if (x.state == 'notice') return p.tell(TR('gb.line', gbName(x, 'a'), gbName(x, 'b'), gbWhat(x)).color('yellow'))
      const help = gbHelp(x, id)
      if (help) return p.tell(TR('gb.helping', x[help.side].id ? x[help.side].name : TR('house.' + x[help.side].house), String(x.site.x), String(x.site.z)).color('green'))
      p.tell(TR('gb.line', gbName(x, 'a'), gbName(x, 'b'), gbWhat(x)).color('yellow'))
      dvPick(s, p, Array.from(['a', 'b']).filter(k => x[k].id && gbFriend(s, p, x, k)).map(k => [TO('gb.go.join', x[k].name), `/dune_great join ${x.id} ${k}`]), 'green')
    })
    gbCaps(s, p, st)
  }
  rows.push(['csl.back', 'gray', '/dune_counsel self'])
  gbRow(s, p, rows)
}
const gbFriend = (s, p, b, k) => (b.kind == 'title' ? getFaction(p) == b.h : getFaction(p) == b[k].house || planTeam(p).indexOf(b[k].id) >= 0)
function gbCaps(s, p, st) {
  const h = getFaction(p), me = { id: String(p.uuid), house: h }, day = gbToday(s), list = []
  if (!h) return
  p.tell(TR('gb.caps').color('aqua'))
  Object.keys(GB_CAPS).forEach(c => {
    const held = st.caps[c]
    p.tell(TR('gb.capline', gbCapName(c), held ? held.name : TR('house.' + GB_CAPS[c].house)).color('gray'))
    if (!gbNoWar(st, c, me, planTeam(p), day)) list.push([TO('gb.cap.' + c), '/dune_great ask ' + c])
  })
  if (list.length) { p.tell(TR('gb.capask').color('yellow')); dvPick(s, p, list, 'red') }
}
// what it costs is read before the button that declares it
function gbAsk(s, p, cap) {
  const held = gbLoad(s).caps[cap]
  if (!gbOn(s) || !GB_CAPS[cap]) return
  p.tell(TR('gb.war', gbCapName(cap), held ? held.name : TR('house.' + GB_CAPS[cap].house)).color('gold'))
  p.tell(TR('gb.stakes.cap').color('yellow'))
  gbRow(s, p, [['gb.go.war', 'red', '/dune_great war ' + cap], ['gb.go.card', 'gray', '/dune_great']])
}
function gbMine(s, p, b, rows) {
  const k = gbSide(b, String(p.uuid)), me = b.side[k]
  p.tell(TR('gb.line', gbName(b, 'a'), gbName(b, 'b'), gbWhat(b)).color('yellow'))
  p.tell(TR(b.kind == 'title' ? 'gb.stakes' : 'gb.stakes.cap').color('gray'))
  p.tell(TR('gb.place', TR('gb.world.' + b.site.dim.replace('dune:', '')), String(b.site.x), String(b.site.z), String(gbCount(me))).color('white'))
  if (b.state == 'notice') p.tell(TR(gbUnread(b) ? 'gb.unread' : 'gb.soon').color('aqua'))
  if (b.state != 'fight') {
    if (!b.sec && !me.ready) {
      let inv = p.getInventory(), kinds = Object.keys(FRONT_SQUADS).filter(x => dvCount(p, 'dune:muster_' + x) > 0)
      if (kinds.length) dvPick(s, p, kinds.map(x => [TO('gb.go.enlist', String(dvCount(p, 'dune:muster_' + x)), { translate: 'item.dune.muster_' + x }), '/dune_great enlist ' + x]), 'gold')
      else p.tell(TR('gb.noorder').color('gray'))
    }
    if (b.state == 'call') {
      if (me.ready) p.tell(TR('gb.waits').color('green'))
      else if (gbFar(p, b.site, b.site.dim) <= GB.near) rows.push(['gb.go.ready', 'green', '/dune_great ready'])
      else p.tell(TR('gb.goto', String(GB.near)).color('aqua'))
    }
    if (k == 'a' && !b.sec) rows.push(['gb.go.withdraw', 'gray', '/dune_great withdraw'])
  } else for (let g = 0; g < GB.groups; g++) {
    p.tell(TR('gb.group', String(g + 1), TR('gb.order.' + me.order[g].o)).color('white'))
    gbRow(s, p, GB_ORDERS.map(o => ['gb.order.b.' + o, 'aqua', `/dune_great order ${g + 1} ${o}`]))
  }
  if (b.b.id || b.state == 'fight') rows.push(['gb.go.yield', 'red', '/dune_great yield'])
}

// ---------- what the buttons do: everything is checked again ----------
const gbEdit = (s, p, fn) => { const st = gbLoad(s), b = gbOf(st, String(p.uuid)); if (!b) return gbCard(s, p); if (fn(b, gbSide(b, String(p.uuid)), st) !== false) gbSave(s, st); gbCard(s, p) }
function gbEnlistAll(s, p, kind) {
  gbEdit(s, p, (b, k) => {
    const id = 'dune:muster_' + kind, n = dvCount(p, id)
    if (kind != 'mercenary' && kind != b[k].house) { p.tell(TR('front.wrong_order', TR('house.' + kind)).color('red')); return false }
    if (!gbEnlist(b, k, kind, n)) return false
    dvTake(p, id, n, 'greatbattle')
  })
}
function gbSetReady(s, p) {
  gbEdit(s, p, (b, k) => {
    if (gbFar(p, b.site, b.site.dim) > GB.near || !gbReady(b, k)) return false
    if (b.b.id) gbTell(s, b[gbFoe(k)].id, TR('gb.other', p.username).color('gold'))
  })
}
function gbSetOrder(s, p, g, o) {
  if (GB_ORDERS.indexOf(o) < 0 || !(g >= 1 && g <= GB.groups)) return
  gbEdit(s, p, (b, k) => {
    if (b.state != 'fight' || b.id != gbMem.run) return false
    b.side[k].order[g - 1] = o == 'hold' ? { o: o, x: Math.floor(p.x), z: Math.floor(p.z) } : { o: o }
    gbObey(s, b, k, g - 1, gbScan(s, b)[k])
  })
}
function gbYield(s, p, sure) {
  const b = gbOf(gbLoad(s), String(p.uuid)), k = b ? gbSide(b, String(p.uuid)) : ''
  if (!b || (!b.b.id && b.state != 'fight')) return gbCard(s, p)
  if (!sure) {
    p.tell(TR(b.kind == 'title' ? 'gb.yield.ask' : 'gb.yield.cap').color('yellow'))
    return gbRow(s, p, [['gb.go.sure', 'red', '/dune_great surrender'], ['gb.go.card', 'gray', '/dune_great']])
  }
  gbEnd(s, b.id, k, 'yield')
}
function gbWithdraw(s, p) {
  const b = gbOf(gbLoad(s), String(p.uuid))
  if (!b || gbSide(b, String(p.uuid)) != 'a' || b.sec > 0 || b.state == 'fight') return gbCard(s, p)
  gbEnd(s, b.id, '', 'withdraw')
}
function gbJoinIn(s, p, id, k) {
  const st = gbLoad(s), b = st.list.filter(x => x.id == id)[0]
  if (!b || gbOf(st, String(p.uuid)) || !b[k] || !b[k].id || !gbFriend(s, p, b, k) || !gbJoin(b, k, { id: String(p.uuid), name: String(p.username) })) return gbCard(s, p)
  gbSave(s, st)
  gbTell(s, b[k].id, TR('gb.joined', p.username).color('green'))
  gbCard(s, p)
}
// what the eight steps ask of the seventh (dune_ladder_engine.js): the capital, kept by who took it
const gbHolds = (s, id) => gbCapsOf(gbLoad(s), id).length
function gbSwitch(s, p, on) { s.persistentData.putBoolean('dune_gb_on', on) }

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const run = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const root = C.literal('dune_great').executes(run(gbCard))
    .then(C.literal('ready').executes(run(gbSetReady)))
    .then(C.literal('spoils').executes(run(gbCollect)))
    .then(C.literal('withdraw').executes(run(gbWithdraw)))
    .then(C.literal('yield').executes(run((s, p) => gbYield(s, p, false))))
    .then(C.literal('surrender').executes(run((s, p) => gbYield(s, p, true))))
  Object.keys(GB_CAPS).forEach(c => {
    root.then(C.literal('ask').then(C.literal(c).executes(run((s, p) => gbAsk(s, p, c)))))
    root.then(C.literal('war').then(C.literal(c).executes(run((s, p) => gbWar(s, p, c)))))
  })
  Object.keys(FRONT_SQUADS).forEach(k => root.then(C.literal('enlist').then(C.literal(k).executes(run((s, p) => gbEnlistAll(s, p, k))))))
  Array.from(['a', 'b']).forEach(k => root.then(C.literal('join').then(C.argument('id', A.INTEGER.create(e)).then(C.literal(k).executes(c => {
    const id = Number(A.INTEGER.getResult(c, 'id'))
    return run((s, p) => gbJoinIn(s, p, id, k))(c)
  })))))
  GB_ORDERS.forEach(o => root.then(C.literal('order').then(C.argument('group', A.INTEGER.create(e)).then(C.literal(o).executes(c => {
    const g = Number(A.INTEGER.getResult(c, 'group'))
    return run((s, p) => gbSetOrder(s, p, g, o))(c)
  })))))
  // operators, to test or to repair
  const say = (c, text) => { c.source.sendSystemMessage(Text.of(text)); return 1 }
  root.then(C.literal('admin').requires(src => src.hasPermission(2))
    .then(C.literal('on').executes(c => { gbSwitch(c.source.server, null, true); return say(c, 'great battle: open') }))
    .then(C.literal('off').executes(c => { gbSwitch(c.source.server, null, false); return say(c, 'great battle: closed') }))
    .then(C.literal('status').executes(c => {
      const st = gbLoad(c.source.server), m = gbMem.cost
      return say(c, `great battle ${gbOn(c.source.server) ? 'open' : 'closed'} day ${gbToday(c.source.server)} run ${gbMem.run} cost ${m.n ? (m.sum / m.n).toFixed(2) : 0} ms avg ${m.max} max ${m.live} soldiers ${JSON.stringify(st)}`)
    }))
    // one game day passes for every battle and every rest, without moving the sun of the other systems
    .then(C.literal('day').executes(c => {
      const s = c.source.server, st = gbLoad(s)
      st.list.forEach(b => { b.day--; if (!gbUnread(b)) b.seen-- })
      Object.keys(st.rest).forEach(k => { st.rest[k]-- })
      gbSave(s, st)
      gbMinute(s)
      return say(c, 'great battle: one day')
    }))
    .then(C.literal('void').executes(c => { gbLoad(c.source.server).list.forEach(b => gbEnd(c.source.server, b.id, '', 'void')); return say(c, 'great battle: every battle stopped, nothing lost') })))
  e.register(root)
})
