// The front in the game: the depot, the card, the squads, the battle, the commands.
// The rules are in dune_front_engine.js (tested by tools/test_front.js): docs/LIVING_STORY.md, section 9.
// The operation is saved in the war state (st.front); a battle under way only lives in memory, and after a
// restart the operation is open again with the stocks and squads it had when the battle began.

const FRONT_SESSION = 'dfs' + Math.floor(Math.random() * 1e9) // a soldier without it was left by a restart
const FrontColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const FRONT_DIM = 'dune:arrakis'
const FRONT_TASK = '3EC00CB53DADFCA9' // quest c08/front, see tools/build_quests.py
const FrontPos = Java.loadClass('net.minecraft.core.BlockPos')
const FRONT_CAMP = 80, FRONT_POST = 24, FRONT_APART = 12
const FRONT_JOIN = 96, FRONT_NEAR = 64, FRONT_AT_DEPOT = 16
const FRONT_GUN = 12, FRONT_MARK = 3, FRONT_PLANT = 8
// bat, muster: the battle under way. spawned: squads that stand in the world since the server started
const frontMem = { bat: null, muster: null, spawned: {}, follow: {}, opener: {}, marks: {}, confirm: {}, clock: 0 }

// ---------- saved data ----------
const frontJson = (s, key, empty) => {
  const raw = String(s.persistentData.getString(key) || '')
  return raw == '' ? empty : JSON.parse(raw)
}
const frontKeep = (s, key, value) => s.persistentData.putString(key, JSON.stringify(value))
const frontSite = s => frontJson(s, 'dune_front_site', null)
const frontId = p => String(p.uuid)
// who was here in the last seven real days, those online included
const frontActive = s => frontRecent(frontJson(s, 'dune_front_recent', {}), Date.now(), joueurs(s).map(frontId))
const frontOnline = (s, id) => joueurs(s).filter(p => frontId(p) == id)[0]
const frontRun = (s, cmd) => s.runCommandSilent(`execute in ${FRONT_DIM} run ${cmd}`)
const frontLevel = s => s.getLevel(FRONT_DIM)
const frontNow = s => Math.floor(Number(s.overworld().time) / 20)
const frontHigh = (level, x, z) => Number(level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z))
const frontFar = (p, x, z) => String(p.level.dimension) == FRONT_DIM ? Math.hypot(p.x - x, p.z - z) : 1e9
const frontPlayerCount = s => {
  const forced = Number(String(s.persistentData.getString('dune_players')) || 0)
  return forced >= 1 ? forced : frontPlayers(frontJson(s, 'dune_front_players', []))
}

// What the engine never reads by itself (dune_war.js calls this before each war day)
function frontInputs(s, st) {
  const seen = frontJson(s, 'dune_front_seen', {})
  st.frontHouses = Object.keys(seen).filter(h => seen[h] >= st.day - 2)
  st.frontN = frontPlayerCount(s)
  st.frontD = difficultyName(s)
  st.frontOff = s.persistentData.getBoolean('dune_front_off')
  st.cmpHouse = typeof cmpHouseNow == 'function' ? cmpHouseNow(s) : '' // dune_campaign.js
}

// ---------- the site ----------
function frontColonies(s) {
  const out = []
  // one colony that cannot be read does not hide the others
  try {
    FrontColonies.getInstance().getColonies(frontLevel(s)).forEach(c => {
      try {
        out.push({ x: c.getCenter().getX(), z: c.getCenter().getZ(), owner: String(c.getPermissions().getOwner()) })
      } catch (err) { console.warn('front: a colony was not read: ' + err) }
    })
  } catch (err) { console.warn('front: colonies not read: ' + err) }
  // the outposts (dune_outpost.js) are kept clear like a colony
  if (typeof outpostPoints == 'function') outpostPoints(s).forEach(q => out.push(q))
  if (typeof sgePoints == 'function') sgePoints(s).forEach(q => out.push(q))
  return out
}
const frontClear = (colonies, x, z) => !colonies.some(c => Math.hypot(c.x - x, c.z - z) < 250)
const frontErg = (level, x, z) => String(level.getUncachedNoiseBiome(x >> 2, 20, z >> 2).getRegisteredName()) == 'dune:erg'

// 250 to 500 blocks from the colony of a sworn player, or from the spaceport; never near a colony
function frontPlace(s) {
  const level = frontLevel(s), colonies = frontColonies(s)
  const sworn = joueurs(s).filter(p => getFaction(p)).map(frontId)
  const home = colonies.filter(c => sworn.indexOf(c.owner) >= 0)[0]
  const from = home ? { x: home.x, z: home.z } : duneOrigin(s)
  // the field of the great battle (dune_battle.js) is kept clear like a colony
  const field = typeof battleSite == 'function' ? battleSite(s) : null
  if (field) battlePoints(field).forEach(q => colonies.push({ x: q.x, z: q.z, owner: '' }))
  const old = frontSite(s)
  if (old && frontClear(colonies, old.x, old.z) && Math.hypot(old.x - from.x, old.z - from.z) < 700) return old
  const sides = [[1, 0], [0, 1], [-1, 0], [0, -1]]
  let found = null
  for (let i = 0; i < 80 && !found; i++) {
    let a = Math.random() * Math.PI * 2, d = 260 + Math.random() * 230
    let x = Math.floor(from.x + Math.cos(a) * d), z = Math.floor(from.z + Math.sin(a) * d)
    if (!frontClear(colonies, x, z) || (i < 60 && !frontErg(level, x, z))) continue
    let turn = Math.floor(Math.random() * 4)
    for (let k = 0; k < 4 && !found; k++) {
      let dir = sides[(turn + k) % 4], cx = x + dir[0] * FRONT_CAMP, cz = z + dir[1] * FRONT_CAMP
      if (frontClear(colonies, cx, cz) && (i >= 60 || frontErg(level, cx, cz))) found = { x: x, z: z, y: null, dx: dir[0], dz: dir[1], gun: [] }
    }
  }
  if (found && old && !old.idle) depotLeave(s, old) // dune_depots.js
  if (found) frontKeep(s, 'dune_front_site', found)
  return found
}

// Once the ground is loaded: the flattest sand near the chosen point, then the depot
function frontBuildDepot(s, site) {
  const level = frontLevel(s)
  if (!level.isLoaded(new FrontPos(site.x, 64, site.z))) return site
  if (site.y !== null) {
    if (String(level.getBlock(site.x, site.y, site.z).id) == 'minecraft:barrel') return site
  } else {
    let best = [site.x, site.z], relief = 999
    for (let n = 0; n < 12; n++) {
      let x = site.x + Math.floor(Math.random() * 33) - 16, z = site.z + Math.floor(Math.random() * 33) - 16
      let h = campRelief(level, x, z)
      if (h < relief && surSable(level, x, z)) { relief = h; best = [x, z] }
    }
    site.x = best[0]
    site.z = best[1]
    site.y = frontHigh(level, site.x, site.z)
  }
  frontRun(s, `setblock ${site.x} ${site.y} ${site.z} minecraft:barrel[facing=up]{CustomName:'${TJ('front.depot', 'gold')}'}`)
  // a lantern on a post, seen from far
  let lx = site.x - site.dz * 2, lz = site.z + site.dx * 2, ly = frontHigh(level, lx, lz)
  for (let i = 0; i < 3; i++) frontRun(s, `setblock ${lx} ${ly + i} ${lz} minecraft:dark_oak_fence keep`)
  frontRun(s, `setblock ${lx} ${ly + 3} ${lz} minecraft:lantern keep`)
  site.post = [lx, ly, lz, 3]
  delete site.idle
  frontKeep(s, 'dune_front_site', site)
  return site
}
const frontCampAt = site => ({ x: site.x + site.dx * FRONT_CAMP, z: site.z + site.dz * FRONT_CAMP })
// Their gun, on a stone foot, turned toward the depot
function frontBuildGun(s, site) {
  const level = frontLevel(s), c = frontCampAt(site)
  if (site.gun.length || !level.isLoaded(new FrontPos(c.x, 64, c.z))) return site
  const y = frontHigh(level, c.x, c.z)
  const face = site.dx == 1 ? 'west' : site.dx == -1 ? 'east' : site.dz == 1 ? 'north' : 'south'
  site.gun = [[c.x, y, c.z], [c.x, y + 1, c.z], [c.x - site.dx, y + 1, c.z - site.dz]]
  const blocks = ['minecraft:polished_blackstone_wall', `minecraft:dispenser[facing=${face}]`, `minecraft:lightning_rod[facing=${face}]`]
  site.gun.forEach((g, i) => frontRun(s, `setblock ${g[0]} ${g[1]} ${g[2]} ${blocks[i]}`))
  frontKeep(s, 'dune_front_site', site)
  return site
}
function frontDropGun(s) {
  const site = frontSite(s)
  if (!site || !site.gun.length || !frontLevel(s).isLoaded(new FrontPos(site.gun[0][0], 64, site.gun[0][2]))) return
  site.gun.slice().reverse().forEach(g => frontRun(s, `setblock ${g[0]} ${g[1]} ${g[2]} minecraft:air`))
  site.gun = []
  frontKeep(s, 'dune_front_site', site)
}

// the five other aims are in dune_sixfronts.js; an operation without an aim (an older save) is an attack
const frontIsSix = f => typeof sixOn == 'function' && sixOn(f)

// ---------- the soldiers ----------
const frontSoldiers = (s, tag) => {
  const out = []
  frontLevel(s).getEntities().forEach(en => { if (en.getTags().contains(tag) && en.isAlive()) out.push(en) })
  return out
}
// at, to: { x, z }; the soldier appears at "at" with its order toward "to"
function frontSummon(s, op, troop, side, group, at, to, order, extra, tags) {
  const level = frontLevel(s)
  const x = Math.floor(at.x + Math.random() * 3 - 1), z = Math.floor(at.z + Math.random() * 3 - 1)
  const y = frontHigh(level, x, z), ty = frontHigh(level, Math.floor(to.x), Math.floor(to.z))
  frontRun(s, `summon dune_creatures:${troop} ${x + 0.5} ${y} ${z + 0.5} {Tags:["dune_front","dune_front_${side}","${FRONT_SESSION}","dfo${op}"${tags || ''}],` +
    `DuneSide:"${side}",DuneGroup:"${group}",DuneOrder:"${order}",DunePost:[I;${Math.floor(to.x)},${ty},${Math.floor(to.z)}],PersistenceRequired:1b${extra || ''}}`)
}
const frontPostAt = (site, f, i) => {
  if (frontIsSix(f)) return sixPostAt(site, f, i)
  const off = (i - (f.posts - 1) / 2) * FRONT_APART
  return { x: site.x + site.dx * FRONT_POST - site.dz * off, z: site.z + site.dz * FRONT_POST + site.dx * off }
}
const frontWaitAt = (site, q) => {
  const off = (q.id % 5 - 2) * 3
  return { x: site.x - site.dx * 4 - site.dz * off, z: site.z - site.dz * 4 + site.dx * off }
}
function frontStand(s, f, site, q) {
  const at = frontWaitAt(site, q), to = frontMem.bat ? frontPostAt(site, f, q.post) : at
  if (site.y === null || !frontLevel(s).isLoaded(new FrontPos(site.x, site.y, site.z))) return // the clock stands them later
  q.men.forEach(troop => frontSummon(s, f.id, troop, 'ours', q.id, at, to, 'hold', '', `,"dfq${q.id}"`))
  frontMem.spawned[f.id + ':' + q.id] = true
  if (typeof eraVeterans == 'function') eraVeterans(s, f.id, q.id) // dune_eras.js
  if (typeof companyLead == 'function') companyLead(s, f, q) // dune_company.js
  if (typeof slsFormation == 'function') slsFormation(s, f, q) // dune_salusa_marks.js
  if (typeof bladeSquadStand == 'function') bladeSquadStand(s, f, q) // dune_blade_after.js
  if (typeof cwKindOf == 'function') cwKindOf(s, f, q) // dune_colonywar.js
  if (typeof vetBattle == 'function') vetBattle(s, 'stand', f, { q: q }) // dune_veteran.js
}

// ---------- messages and card ----------
const frontNames = (h, land) => [TR('house.' + h).color(WAR_TONES[h]), TR('war.land.' + land)]
function frontAnnounce(s, st) {
  const f = st.front, n = frontNames(f.house, f.land)
  s.tell(frontIsSix(f) ? sixTitle(st, f).color('gold') : TR('front.open', n[0], n[1]).color('gold'))
  if (f.why) s.tell(TR('sf_why_' + f.why).color('gray'))
  if (!frontIsSix(f)) joueurs(s).filter(p => getFaction(p) == f.foe).forEach(p => p.tell(TR('front.told', n[1]).color('red')))
}
const frontList = parts => {
  let out = Text.of('')
  parts.forEach((c, i) => { out = out.append(i ? Text.of(', ') : Text.of('')).append(c) })
  return out
}
function frontCard(s, p) {
  const st = warGet(s), f = st.front
  if (!frontLive(st)) {
    p.tell(TR(s.persistentData.getBoolean('dune_front_off') ? 'front.closed' : 'front.none').color('gray'))
    return
  }
  const foe = TR('house.' + f.foe).color(WAR_TONES[f.foe]), six = frontIsSix(f)
  if (six) sixCard(s, p, st)
  else p.tell(TR('front.card', TR('war.land.' + f.land), foe, Math.max(0, f.until - st.day)).color('gold'))
  const men = frontMenOfFoe(f.n, f.diff)
  if (!six) p.tell(TR(f.scouted ? 'front.enemy.seen' : 'front.enemy', men).color('gray'))
  if (f.scouted) {
    let kinds = FRONT_FOES[f.foe].filter((t, i, l) => l.indexOf(t) == i)
    p.tell(TR('front.enemy.kinds', frontList(kinds.map(t => Text.translate('entity.dune_creatures.' + t)))).color('gray'))
  }
  const need = frontScale(f.n).soldiers, have = frontMen(f)
  if (f.posts) p.tell(TR('front.posts', f.posts, need, have, Math.max(0, need - have)).color(have < need ? 'red' : 'green'))
  p.tell(TR('front.supplies', f.have.bread + '/' + f.need.bread, f.have.water + '/' + f.need.water,
    f.have.powder + '/' + f.need.powder, f.have.sheet + '/' + f.need.sheet).color('gray'))
  if (typeof wgLine == 'function') wgLine(p, f) // dune_wargoods.js
  if (typeof supLine == 'function') supLine(s, p, f) // dune_supply.js
  const missing = frontMissing(f)
  if (missing.length) p.tell(TR('front.missing', frontList(missing.map(k => TR('front.need.' + k)))).color('yellow'))
  if (frontEmptyPosts(f) > 0) p.tell(TR('front.cannot').color('red'))
  else if (!missing.length) p.tell(TR(six ? 'sf_ready' : 'front.ready').color('green'))
  const picks = batonFrontPicks(s, p) // dune_baton.js
  if (picks.length) batonOpen(s, p, TO('front.picks'), picks)
  const row = [dvButton('front.button.hire', 'yellow', '/dune_front hire', FRONT_HIRE), ' ']
  if (!f.levy) row.push(dvButton('front.button.levy', 'green', '/dune_front levy'), ' ')
  row.push(dvButton('front.button.way', 'aqua', '/dune_front way'), ' ', dvButton(six ? 'sf_button_go' : 'front.button.attack', 'red', '/dune_front attack'))
  if (typeof itgOn == 'function' && itgOn(s)) row.push(' ', dvButton('itg.button', 'light_purple', '/dune_intrigue')) // dune_intrigue.js
  dvTellraw(s, p, row)
  dvTellraw(s, p, [dvButton('front.button.charge', 'gray', '/dune_front charge', FRONT_CHARGE), ' ',
    dvButton('front.button.baton', 'gray', '/dune_front baton'), ' ', dvButton('convoy.button.card', 'gray', '/dune_convoy'), ' ',
    dvButton('company.button.card', 'gray', '/dune_company'), ' ', dvButton('cw_button.card', 'gray', '/dune_town'), ' ', dvButton('vet.button.card', 'gray', '/dune_vet')])
}

// ---------- the depot ----------
// Takes what is still needed out of the barrel. The last player who opened it is thanked.
function frontIntake(s, st) {
  const f = st.front, site = frontSite(s)
  if (!site || site.y === null || f.state != 'open') return false
  const level = frontLevel(s), block = level.getBlock(site.x, site.y, site.z)
  if (!level.isLoaded(new FrontPos(site.x, site.y, site.z)) || String(block.id) != 'minecraft:barrel') return false
  const box = block.entity
  let value = 0
  for (let i = 0; i < box.getContainerSize(); i++) {
    let stack = box.getItem(i)
    if (stack.isEmpty()) continue
    let got = frontTake(f, String(stack.id), stack.getCount())
    if (got.take <= 0) continue
    box.removeItem(i, got.take)
    value += frontValue(got.key, got.take)
  }
  if (!value) return false
  box.setChanged()
  const giver = frontMem.opener
  if (giver.id && frontNow(s) - giver.at <= 60) {
    let all = frontJson(s, 'dune_front_gave', {})
    if (all.op != f.id) all = { op: f.id, by: {} }
    all.by[giver.id] = (all.by[giver.id] || 0) + value
    frontKeep(s, 'dune_front_gave', all)
    let p = frontOnline(s, giver.id)
    if (p) s.runCommandSilent(`title ${p.username} actionbar ${TJ('front.taken', 'green')}`)
  }
  return true
}
function frontAtDepot(s, p) {
  const site = frontSite(s)
  if (site && site.y !== null && frontFar(p, site.x, site.z) <= FRONT_AT_DEPOT) return true
  p.tell(TR('front.at_depot').color('red'))
  return false
}
function frontHandIn(s, p, item) {
  const st = warGet(s), f = st.front, site = frontSite(s), kind = String(item.id).replace('dune:muster_', '')
  if (!frontLive(st)) { p.tell(TR('front.none').color('gray')); return }
  if (kind != 'mercenary' && kind != f.house) { p.tell(TR('front.wrong_order', TR('house.' + kind)).color('red')); return }
  const why = frontCanAdd(f, frontId(p))
  if (why) { p.tell(TR('front.squad.' + why).color('red')); return }
  item.count--
  const q = frontAddSquad(f, frontId(p), kind)
  if (frontMem.bat && f.snap) f.snap.squads.push(JSON.parse(JSON.stringify(q)))
  warPut(s, st)
  frontStand(s, f, site, q)
  p.tell(TR('front.squad.here', q.id).color('green'))
  if (!dvCount(p, 'dune:command_baton')) p.give('dune:command_baton')
}

// ---------- commands of a player ----------
function frontWay(s, p) {
  const st = warGet(s), site = frontSite(s)
  if (!frontLive(st) || !site) { p.tell(TR('front.none').color('gray')); return }
  if (String(p.level.dimension) != FRONT_DIM) { p.tell(TR('front.way.arrakis', site.x, site.z).color('aqua')); return }
  p.tell(TR('front.way', site.x, site.z, Math.round(Math.hypot(p.x - site.x, p.z - site.z)), direction(site.x - p.x, site.z - p.z)).color('aqua'))
}
function frontLevy(s, p) {
  const st = warGet(s), f = st.front
  if (!frontLive(st)) return
  const mine = getFaction(p)
  if (f.levy) p.tell(TR('front.levy.used').color('red'))
  else if ((mine != f.house && mine != 'bene_gesserit') || getRep(p, mine) < FRONT_REP) p.tell(TR('front.levy.no', TR('house.' + f.house), FRONT_REP).color('red'))
  else {
    f.levy = true
    st.pool[f.house] = Math.max(0, st.pool[f.house] - FRONT_LEVY_POOL)
    warPut(s, st)
    // a legacy of the eras gives one company more (dune_eras.js)
    p.give(Item.of('dune:muster_' + f.house, typeof eraLegacy == 'function' && eraLegacy(s, 'squad') ? 2 : 1))
    p.tell(TR('front.order_given').color('green'))
  }
}
function frontBuy(s, p, price, item, said) {
  if (dvCount(p, 'dune:solari') < price) { p.tell(TR('front.poor', price).color('red')); return }
  dvTake(p, 'dune:solari', price, 'front')
  p.give(item)
  p.tell(TR(said).color('green'))
}
function frontAttack(s, p) {
  const st = warGet(s), f = st.front, site = frontSite(s), id = frontId(p)
  if (!frontLive(st) || f.state != 'open' || frontMem.muster || (typeof battleBusy == 'function' && battleBusy())) return
  if (typeof jnBusy == 'function' && jnBusy()) { p.tell(TR('battle.busy').color('red')); return } // dune_junction.js
  if (!frontAtDepot(s, p) || (frontIsSix(f) && !sixReady(s, p, f))) return
  if (frontEmptyPosts(f) > 0 && !(frontNow(s) - (frontMem.confirm[id] || -999) <= 30)) {
    frontMem.confirm[id] = frontNow(s)
    p.tell(TR('front.cannot').color('red'))
    dvTellraw(s, p, [dvButton('front.button.anyway', 'red', '/dune_front attack')])
    return
  }
  frontMem.muster = { left: 30, ids: [id] }
  p.addTag('dune_front_fighter')
  joueurs(s).filter(q => frontFar(q, site.x, site.z) <= FRONT_JOIN && frontId(q) != id).forEach(q => {
    q.tell(TR(frontIsSix(f) ? 'sf_muster' : 'front.muster', TR('war.land.' + f.land)).color('gold'))
    dvTellraw(s, q, [dvButton('front.button.join', 'green', '/dune_front join')])
  })
  p.tell(TR('front.muster.wait').color('gray'))
}
function frontJoin(s, p) {
  const site = frontSite(s)
  if ((!frontMem.muster && !frontMem.bat) || !site || frontFar(p, site.x, site.z) > FRONT_JOIN) { p.tell(TR('front.no_muster').color('red')); return }
  p.addTag('dune_front_fighter')
  const list = frontMem.muster ? frontMem.muster.ids : frontMem.bat.ids
  if (list.indexOf(frontId(p)) < 0) list.push(frontId(p))
  p.tell(TR('front.joined').color('green'))
}
// where a player looks, or marked lately with the baton
function frontAim(s, p) {
  const m = frontMem.marks[frontId(p)]
  if (m && frontNow(s) - m.at <= 60) return m
  const hit = p.rayTrace(48)
  return hit && hit.block ? { x: hit.block.x, z: hit.block.z } : null
}
// to: a place given by a written plan (dune_plan_orders.js) instead of the look of the player
function frontCommandGroup(s, p, gid, order, to) {
  const st = warGet(s), f = st.front, site = frontSite(s)
  if (!frontLive(st)) return
  const q = f.squads.filter(x => x.id == gid && x.men.length)[0]
  if (!q || (q.owner != frontId(p) && frontOnline(s, q.owner))) { p.tell(TR('front.order.not_yours').color('red')); return }
  const men = frontSoldiers(s, 'dfq' + q.id)
  if (!men.length) return
  let place = { x: men[0].x, z: men[0].z }, cart = order == 'escort' ? (frontIsSix(f) && sixGuide(s, men)) || convoyGuide(men) : null
  if (order == 'escort') {
    if (!cart) { p.tell(TR('convoy.no_cart').color('red')); return }
    place = { x: cart.x, z: cart.z }
  } else if (order == 'follow') place = { x: p.x, z: p.z }
  else {
    let aim = to || frontAim(s, p)
    if (aim) place = aim
    else if (order == 'attack') { p.tell(TR('front.order.aim').color('red')); return }
    if (!to && Math.hypot(place.x - men[0].x, place.z - men[0].z) > 48) { p.tell(TR('front.order.far').color('red')); return }
  }
  q.owner = frontId(p)
  // holding near a post makes it the post of the group
  if (order == 'hold') for (let i = 0; i < f.posts; i++) {
    let at = frontPostAt(site, f, i)
    if (Math.hypot(at.x - place.x, at.z - place.z) <= 8) q.post = i
  }
  warPut(s, st)
  frontMem.follow[f.id + ':' + q.id] = order == 'follow' ? frontId(p) : ''
  const y = frontHigh(frontLevel(s), Math.floor(place.x), Math.floor(place.z))
  men.forEach(en => en.frontOrder(order, place.x, y, place.z, order == 'follow' ? frontId(p) : cart ? String(cart.uuid) : ''))
  if (typeof vetBattle == 'function') vetBattle(s, 'order', f, { q: q, p: p, order: order, men: men, to: { x: place.x, y: y, z: place.z } }) // dune_veteran.js
  s.runCommandSilent(`title ${p.username} actionbar ${TJ('front.order.done', 'aqua', String(q.id), TO('front.order.' + order))}`)
}

// ---------- the battle ----------
function frontForce(s, site, f, on) {
  if (on && frontIsSix(f)) return // its own tickets
  const c = frontCampAt(site), px = -site.dz * 24, pz = site.dx * 24
  const xs = [site.x + px, site.x - px, c.x + px, c.x - px], zs = [site.z + pz, site.z - pz, c.z + pz, c.z - pz]
  frontRun(s, `forceload ${on ? 'add' : 'remove'} ${Math.min.apply(null, xs)} ${Math.min.apply(null, zs)} ${Math.max.apply(null, xs)} ${Math.max.apply(null, zs)}`)
}
function frontBegin(s, st) {
  const f = st.front, site = frontSite(s), ids = frontMem.muster.ids
  const here = ids.filter(id => { let p = frontOnline(s, id); return !!p && p.isAlive() && frontFar(p, site.x, site.z) <= FRONT_JOIN })
  frontMem.muster = null
  if (!here.length) { frontFree(s); return }
  frontForce(s, site, f, true)
  f.snap = { have: JSON.parse(JSON.stringify(f.have)), squads: JSON.parse(JSON.stringify(f.squads)) }
  f.state = 'battle'
  const bat = frontBattle(here.length, frontNow(s))
  Object.assign(bat, { ids: ids, pending: 0, since: 0, extra: [], gunT: 0, mark: 0, plant: null, fallen: {} })
  frontMem.bat = bat
  frontMem.follow = {}
  if (frontIsSix(f)) sixMuster(s, f, here)
  warPut(s, st)
  f.squads.filter(q => q.men.length).forEach(q => {
    let at = frontPostAt(site, f, q.post), y = frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z))
    frontSoldiers(s, 'dfq' + q.id).forEach(en => en.frontOrder('hold', at.x, y, at.z, ''))
  })
}
// fighters lose their tag, loaded ground is given back
function frontFree(s) {
  joueurs(s).forEach(p => p.removeTag('dune_front_fighter'))
  frontMem.muster = null
}
function frontFoe(s, st, post, troop, extra) {
  const f = st.front, site = frontSite(s)
  frontSummon(s, f.id, troop, 'theirs', 0, frontCampAt(site), frontPostAt(site, f, post), 'attack', extra, '')
}
const frontFoeLimit = (s, mine) => {
  // convoys, outposts (dune_field.js) missions (dune_ops.js), raids and the council share the limit of the planet, 120
  const free = (s.persistentData.getInt('dune_front_soldiers') || 120) - (typeof fieldLive == 'function' ? fieldLive() : 0) - frontSoldiers(s, 'dop').length -
    frontSoldiers(s, 'drd').length - frontSoldiers(s, 'dco').length - (typeof vetLive == 'function' ? vetLive() : 0)
  return Math.min(FRONT_FOES_ALIVE, Math.max(4, Math.min(free, FRONT_ARMY + FRONT_FOES_ALIVE) - mine))
}
function frontNextWave(s, st, mine) {
  const f = st.front, bat = frontMem.bat, short = typeof cwSpend == 'function' ? cwSpend(s, f, bat) : frontSpend(f) // dune_colonywar.js
  bat.pending = frontWaves(bat.b, f.diff)[bat.wave]
  bat.wave++
  bat.since = 0
  mine.forEach(en => {
    if (short.water) en.setHealth(Math.min(en.getHealth(), en.getMaxHealth() / 2))
    else if (!short.bread) en.setHealth(en.getMaxHealth())
    en.frontNoShot(short.powder)
  })
  if (typeof wgWave == 'function') wgWave(s, st, mine) // dune_wargoods.js
  if (typeof supWave == 'function') supWave(s, st, mine) // dune_supply.js
  warPut(s, st)
}
function frontGunShot(s, f, site, mine) {
  const bat = frontMem.bat
  bat.gunT++
  if (bat.gunT == FRONT_GUN - FRONT_MARK) {
    let crowd = i => f.squads.filter(q => q.post == i).reduce((n, q) => n + q.men.length, 0)
    let best = 0
    for (let i = 1; i < f.posts; i++) if (crowd(i) > crowd(best)) best = i
    bat.mark = frontPostAt(site, f, best)
    bat.mark.y = frontHigh(frontLevel(s), Math.floor(bat.mark.x), Math.floor(bat.mark.z))
  }
  if (bat.gunT > FRONT_GUN - FRONT_MARK && bat.mark) frontRun(s, `particle minecraft:dust{color:[1.0,0.1,0.1],scale:3.0} ${bat.mark.x} ${bat.mark.y + 0.4} ${bat.mark.z} 2 0.2 2 0 80 force`)
  if (bat.gunT < FRONT_GUN) return
  bat.gunT = 0
  const at = bat.mark
  if (!at || typeof hshBombard == 'function' && hshBombard(s, FRONT_DIM, at.x, at.y, at.z)) return
  frontRun(s, `particle minecraft:explosion_emitter ${at.x} ${at.y + 1} ${at.z} 1 0 1 0 3 force`)
  soundAt(frontLevel(s), at.x, at.y, at.z, 'minecraft:entity.generic.explode', 'hostile', 4, 0.8)
  // one tick later: the deaths must be written after the state of this second
  s.scheduleInTicks(1, () => frontRun(s, `execute as @e[x=${Math.floor(at.x)},y=${at.y},z=${Math.floor(at.z)},distance=..4,type=!minecraft:item] ` +
    `at @s unless entity @s[tag=dune_front_theirs] run damage @s 9 minecraft:explosion`))
}
function frontPlanting(s, site) {
  const bat = frontMem.bat, job = bat.plant
  if (!job) return
  const p = frontOnline(s, job.id), g = site.gun[0]
  if (!p || !p.isAlive() || !g || frontFar(p, g[0], g[2]) > 4 || !dvCount(p, 'dune:front_charge')) {
    bat.plant = null
    if (p) p.tell(TR('front.plant.stopped').color('red'))
    return
  }
  job.t++
  s.runCommandSilent(`title ${p.username} actionbar ${TJ('front.plant', 'gold', String(FRONT_PLANT - job.t))}`)
  soundAt(frontLevel(s), g[0], g[1], g[2], 'minecraft:block.note_block.hat', 'block', 2, 1.5)
  if (job.t < FRONT_PLANT) return
  dvTake(p, 'dune:front_charge', 1)
  bat.plant = null
  bat.gun = false
  frontRun(s, `particle minecraft:explosion_emitter ${g[0]} ${g[1] + 1} ${g[2]} 0.5 0.5 0.5 0 4 force`)
  soundAt(frontLevel(s), g[0], g[1], g[2], 'minecraft:entity.generic.explode', 'block', 4, 0.6)
  frontDropGun(s)
  s.tell(TR('front.gun').color('green'))
}
function frontFightSecond(s, st) {
  if (frontIsSix(st.front)) { sixSecond(s, st); return }
  // a gun that was blown up stays down
  const f = st.front, bat = frontMem.bat, site = bat.gun ? frontBuildGun(s, frontSite(s)) : frontSite(s)
  const mine = frontSoldiers(s, 'dune_front_ours'), foes = frontSoldiers(s, 'dune_front_theirs')
  const spent = bat.wave >= 3 && bat.pending <= 0, chiefOut = bat.captain
  bat.since++
  if (typeof wgSecond == 'function') wgSecond(s, st, mine, foes) // dune_wargoods.js
  if (typeof vetBattle == 'function') vetBattle(s, 'second', f, { mine: mine, foes: foes, mark: bat.mark, wave: bat.wave }) // dune_veteran.js
  // the next wave, after a breath
  if (bat.pending <= 0 && bat.wave < 3 && (foes.length == 0 || bat.since > 90)) {
    if (bat.rest > 0) bat.rest--
    else { bat.rest = 10; frontNextWave(s, st, mine) }
  }
  let room = frontFoeLimit(s, mine.length) - foes.length
  while (bat.pending > 0 && room > 0 && bat.since % 2 == 0) {
    let kinds = FRONT_FOES[f.foe]
    frontFoe(s, st, bat.pending % f.posts, kinds[bat.pending % kinds.length], '')
    bat.pending--
    room--
    if (bat.pending % 3 == 0) break
  }
  if (spent && !bat.captain && foes.length == 0) {
    if (bat.rest > 0) bat.rest--
    else {
      let hp = frontScale(bat.b).captain
      frontFoe(s, st, Math.floor(f.posts / 2), FRONT_CHIEFS[f.foe], `,Health:${hp}f,CustomName:'${TJ('front.captain', 'red')}',` +
        `attributes:[{id:"minecraft:generic.max_health",base:${hp}d},{id:"minecraft:generic.scale",base:1.15d}]`)
      bat.captain = true
    }
  }
  // an empty post lets the enemy through
  let held = 0
  for (let i = 0; i < f.posts; i++) {
    if (f.squads.some(q => q.post == i && q.men.length > 0)) { held++; bat.extra[i] = 0; continue }
    bat.extra[i] = (bat.extra[i] || 0) + 1
    if (bat.extra[i] % 30 == 10 && room > 1) {
      for (let k = 0; k < 2; k++) frontFoe(s, st, i, FRONT_FOES[f.foe][0], '')
      room -= 2
    }
  }
  if (bat.gun && site.gun.length) frontGunShot(s, f, site, mine)
  frontPlanting(s, site)
  const center = frontPostAt(site, f, (f.posts - 1) / 2)
  const near = bat.ids.filter(id => { let p = frontOnline(s, id); return !!p && p.isAlive() && frontFar(p, center.x, center.z) <= FRONT_NEAR })
  near.forEach(id => s.runCommandSilent(`title ${frontOnline(s, id).username} actionbar ${TJ('front.status', 'gold', String(bat.wave), String(held), String(f.posts))}`))
  const verdict = frontVerdict(bat, held, f.posts, near.length, chiefOut && foes.length == 0, frontNow(s))
  if (verdict) frontEnd(s, st, verdict)
}

// ---------- the end ----------
function frontGive(s, p, n, src) {
  dvGive(s, p, 'dune:solari', n, src)
  p.tell(TR('front.paid', n).color('yellow'))
}
function frontSettle(s, st, result) {
  const f = st.front, all = frontJson(s, 'dune_front_gave', {}), by = all.op == f.id ? all.by : {}
  const fighters = frontMem.bat ? frontMem.bat.ids : []
  const pay = frontPay(f, by, fighters, result), owed = frontJson(s, 'dune_front_pay', {})
  const paid = Object.keys(pay).filter(id => pay[id] > 0)
  paid.filter(id => !frontOnline(s, id)).forEach(id => { owed[id] = (owed[id] || 0) + pay[id] })
  // written off before anything is given: an error or a stop halfway must not pay twice
  frontKeep(s, 'dune_front_pay', owed)
  frontKeep(s, 'dune_front_gave', {})
  f.paid = true
  warPut(s, st)
  paid.forEach(id => {
    let p = frontOnline(s, id)
    if (p) frontGive(s, p, pay[id], 'front')
  })
  if (result == 'won') joueurs(s).filter(p => by[frontId(p)] || fighters.indexOf(frontId(p)) >= 0).forEach(p => {
    addRep(p, 3, 'front', f.house)
    if (typeof rnkDeed == 'function') rnkDeed(p, f.house) // dune_ranks.js
    if (typeof pathNote == 'function') pathNote(s, p.uuid, 'ops', f.id) // dune_paths.js
    s.runCommandSilent(`ftbquests change_progress ${p.username} complete ${FRONT_TASK}`)
  })
  const n = frontNames(f.house, f.land), foe = TR('house.' + f.foe).color(WAR_TONES[f.foe])
  if (frontIsSix(f)) sixTold(s, f, result)
  else if (result == 'won') s.tell(TR('front.won', n[0], n[1]).color('gold'))
  else if (result == 'lost') s.tell(TR('front.lost', n[1], foe).color('red'))
  else s.tell(TR('front.late', n[1]).color('gray'))
  if (typeof cwEnd == 'function') cwEnd(s, f, result, by, fighters) // dune_colonywar.js
  if (typeof vetBattle == 'function') vetBattle(s, 'end', f, { result: result, by: fighters }) // dune_veteran.js
  if (typeof cmpFront == 'function') cmpFront(s, st, f, result) // dune_campaign.js
}
// Removes what an operation left in the world
function frontSweep(s) {
  const site = frontSite(s)
  if (frontMem.bat && site) frontForce(s, site, null, false)
  frontSoldiers(s, 'dune_front').forEach(en => en.discard())
  frontMem.bat = null
  frontMem.spawned = {}
  frontMem.follow = {}
  frontFree(s)
  frontDropGun(s)
}
function frontEnd(s, st, result) {
  if (result == 'lost' && frontMem.bat && typeof tlrLostFight == 'function') tlrLostFight(s, frontMem.bat.ids) // dune_teller.js
  frontClose(st, result)
  delete st.front.snap
  frontSettle(s, st, result)
  frontSweep(s)
  warPut(s, st)
}
// After a war day (dune_war.js): an operation that ran out is paid, a new one is told
function frontDawn(s, st, before) {
  const f = st.front
  if (!f) return
  if (f.state == 'late' && !f.paid) {
    frontSettle(s, st, 'late')
    frontSweep(s)
    warPut(s, st)
  } else if (f.id != before && f.state == 'open') {
    frontPlace(s)
    frontAnnounce(s, st)
  } else if (f.state == 'open') s.tell(frontIsSix(f) ? sixTitle(st, f).color('gray') : TR('front.card', TR('war.land.' + f.land), TR('house.' + f.foe), Math.max(0, f.until - st.day)).color('gray'))
}

// ---------- the clock ----------
// A battle that nobody can finish (restart, everybody left): all is as it was when it began
function frontReopen(s, st) {
  frontRewind(st.front) // dune_front_engine.js
  if (typeof cwForget == 'function') cwForget(s, st.front) // dune_colonywar.js
  if (typeof apuForget == 'function') apuForget(s) // dune_appuis.js
  if (typeof itgForget == 'function') itgForget(s) // dune_intrigue.js
  if (typeof vetBattle == 'function') vetBattle(s, 'forget', st.front, {}) // dune_veteran.js
  if (frontSite(s)) frontForce(s, frontSite(s), st.front, false)
  frontFree(s)
  warPut(s, st)
}
// The last player left: the ground is given back at once, the battle waits for the players
function frontEmptied(s) {
  if (frontMem.muster) frontFree(s)
  if (!frontMem.bat) return
  const st = warGet(s)
  frontSoldiers(s, 'dune_front').forEach(en => en.discard())
  frontMem.bat = null
  frontMem.spawned = {}
  frontMem.follow = {}
  if (st.front && st.front.state == 'battle') frontReopen(s, st)
}
function frontSecond(s) {
  frontMem.clock++
  const clock = frontMem.clock
  if (clock % 60 == 1) {
    let day = warGet(s).day, seen = frontJson(s, 'dune_front_seen', {})
    joueurs(s).filter(p => getFaction(p)).forEach(p => { seen[getFaction(p)] = day })
    frontKeep(s, 'dune_front_seen', seen)
    frontKeep(s, 'dune_front_players', frontSample(frontJson(s, 'dune_front_players', []), day, joueurs(s).length))
    frontKeep(s, 'dune_front_recent', frontActive(s))
  }
  // strays of a former session go as soon as their ground is loaded
  const st = warGet(s), f = st.front
  if (clock % 5 == 0) {
    let op = frontLive(st) ? 'dfo' + f.id : ''
    frontSoldiers(s, 'dune_front').filter(en => !en.getTags().contains(FRONT_SESSION) || !en.getTags().contains(op)).forEach(en => en.discard())
  }
  if (!frontLive(st)) return
  if (f.state == 'battle' && !frontMem.bat) frontReopen(s, st)
  followFront(s, f) // dune_follow.js
  if (frontMem.muster) {
    if (--frontMem.muster.left <= 0) frontBegin(s, st)
    return
  }
  if (frontMem.bat) { frontFightSecond(s, st); if (st.front.state == 'battle') warPut(s, st); return }
  if (clock % 5) return
  let site = frontSite(s) || frontPlace(s)
  if (!site) return
  site = frontBuildDepot(s, site)
  if (site.y === null) return
  if (!frontIsSix(f)) frontBuildGun(s, site)
  else if (site.gun.length) frontDropGun(s)
  const loaded = frontLevel(s).isLoaded(new FrontPos(site.x, site.y, site.z))
  if (loaded && joueurs(s).some(p => frontFar(p, site.x, site.z) <= FRONT_NEAR))
    f.squads.filter(q => q.men.length && !frontMem.spawned[f.id + ':' + q.id]).forEach(q => frontStand(s, f, site, q))
  let mended = typeof wgMend == 'function' && wgMend(st) // dune_wargoods_engine.js
  let changed = frontIntake(s, st) || mended
  const c = frontCampAt(site)
  if (!f.scouted && (frontIsSix(f) ? sixScout(s, f, site) : joueurs(s).some(p => frontFar(p, c.x, c.z) <= FRONT_NEAR))) { f.scouted = true; changed = true }
  if (changed) warPut(s, st)
}
ServerEvents.tick(e => {
  if (e.server.tickCount % 20) return
  if (e.server.players.size() > 0) frontSecond(e.server)
  else frontEmptied(e.server)
})

EntityEvents.death(e => {
  const en = e.entity
  if (!en.getTags().contains('dune_front_ours')) return
  const s = e.server, st = warGet(s), f = st.front
  if (!frontLive(st)) return
  const q = f.squads.filter(x => en.getTags().contains('dfq' + x.id))[0]
  if (!q) return
  frontFall(f, q.id, String(en.type).replace('dune_creatures:', ''))
  if (typeof companyLoss == 'function') companyLoss(s, f, q) // dune_company.js
  if (typeof cwFell == 'function') cwFell(s, f, q) // dune_colonywar.js
  if (typeof vetBattle == 'function') vetBattle(s, 'fell', f, { q: q, en: en }) // dune_veteran.js
  warPut(s, st)
  const site = frontSite(s)
  if (frontMem.bat && site && f.posts && !f.squads.some(x => x.post == q.post && x.men.length)) {
    let at = frontPostAt(site, f, q.post)
    s.tell(TR('front.post_lost', direction(at.x - site.x, at.z - site.z)).color('red'))
  }
})

// ---------- the blocks and the baton ----------
const frontIsDepot = (s, block) => {
  const site = frontSite(s)
  return !!site && site.y !== null && String(block.level.dimension) == FRONT_DIM && block.x == site.x && block.y == site.y && block.z == site.z &&
    String(block.id) == 'minecraft:barrel'
}
BlockEvents.rightClicked(e => {
  const p = e.player
  if (!p || !e.server || String(e.hand) != 'MAIN_HAND') return
  const s = e.server, site = frontSite(s)
  if (!site || String(e.block.level.dimension) != FRONT_DIM) return
  if (frontIsDepot(s, e.block)) {
    frontMem.opener = { id: frontId(p), at: frontNow(s) }
    if (String(e.item.id).indexOf('dune:muster_') == 0) {
      frontHandIn(s, p, e.item)
      e.cancel()
    } else s.scheduleInTicks(1, () => frontCard(s, p))
    return
  }
  if (!frontMem.bat || !frontMem.bat.gun || String(e.item.id) != 'dune:front_charge') return
  if (!site.gun.some(g => g[0] == e.block.x && g[1] == e.block.y && g[2] == e.block.z)) return
  if (!frontMem.bat.plant) frontMem.bat.plant = { id: frontId(p), t: 0 }
  e.cancel()
})
BlockEvents.broken(e => {
  if (e.server && (frontIsDepot(e.server, e.block) || (frontSite(e.server) || { gun: [] }).gun.some(g => g[0] == e.block.x && g[1] == e.block.y && g[2] == e.block.z && String(e.block.level.dimension) == FRONT_DIM))) e.cancel()
})
// the baton: dune_baton.js

PlayerEvents.loggedIn(e => {
  const p = e.player, s = e.server
  p.removeTag('dune_front_fighter')
  s.scheduleInTicks(200, () => {
    let q = playerNamed(s, p.username)
    if (!q) return
    let owed = frontJson(s, 'dune_front_pay', {}), n = owed[frontId(q)] || 0
    if (n <= 0) return
    delete owed[frontId(q)]
    frontKeep(s, 'dune_front_pay', owed)
    frontGive(s, q, n, 'front')
  })
})

// ---------- tools of the operators ----------
function frontForceOpen(s, p, house, land) {
  const st = warGet(s)
  if (st.own[land] == house || st.own[land] == 'bene_gesserit') { p.tell(TR('front.op.bad_land').color('red')); return }
  if (frontLive(st)) frontEnd(s, st, 'off')
  frontInputs(s, st)
  s.persistentData.putBoolean('dune_front_off', false)
  st.frontOff = false
  frontStart(st, house, land, st.frontN, st.frontD)
  warPut(s, st)
  if (!frontPlace(s)) p.tell(TR('front.op.no_site').color('red'))
  frontAnnounce(s, st)
}
// done: fill, squads, win, lose
function frontTest(s, p, what, n) {
  const st = warGet(s), f = st.front
  if (!frontLive(st)) { p.tell(TR('front.none').color('gray')); return }
  if (what == 'win' || what == 'lose') { frontEnd(s, st, what == 'win' ? 'won' : 'lost'); return }
  if (what == 'fill') f.have = JSON.parse(JSON.stringify(f.need))
  if (what == 'squads') {
    let site = frontSite(s)
    for (let i = 0; i < n && frontMen(f) + FRONT_SQUAD <= FRONT_ARMY; i++) {
      let q = frontAddSquad(f, frontId(p), f.house)
      if (frontMem.bat && f.snap) f.snap.squads.push(JSON.parse(JSON.stringify(q)))
      if (site) frontStand(s, f, site, q)
    }
  }
  warPut(s, st)
  frontCard(s, p)
}
function frontSwitch(s, on) {
  s.persistentData.putBoolean('dune_front_off', !on)
  const st = warGet(s)
  st.frontOff = !on
  if (!on && frontLive(st)) frontEnd(s, st, 'off')
  else warPut(s, st)
  s.tell(TR(on ? 'front.opened' : 'front.closed').color('gray'))
}

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  const group = C.argument('group', A.INTEGER.create(e))
  Array.from(['follow', 'hold', 'attack', 'escort']).forEach(o => group.then(C.literal(o).executes(c => {
    const p = c.source.player, id = A.INTEGER.getResult(c, 'group')
    if (!p) return 0
    p.server.scheduleInTicks(1, () => frontCommandGroup(p.server, p, id, o))
    return 1
  })))
  let open = C.literal('open').requires(op)
  WAR_KEYS.filter(h => h != 'bene_gesserit').forEach(h => {
    let house = C.literal(h)
    Object.keys(WAR_LANDS).forEach(l => { house.then(C.literal(l).executes(later((s, p) => frontForceOpen(s, p, h, l)))) })
    open.then(house)
  })
  e.register(C.literal('dune_front').executes(later(frontCard))
    .then(C.literal('way').executes(later(frontWay)))
    .then(C.literal('levy').executes(later(frontLevy)))
    .then(C.literal('hire').executes(later((s, p) => frontBuy(s, p, FRONT_HIRE, 'dune:muster_mercenary', 'front.order_given'))))
    .then(C.literal('charge').executes(later((s, p) => frontBuy(s, p, FRONT_CHARGE, 'dune:front_charge', 'front.charge_given'))))
    .then(C.literal('baton').executes(later((s, p) => { if (!dvCount(p, 'dune:command_baton')) p.give('dune:command_baton') })))
    .then(C.literal('attack').executes(later(frontAttack)))
    .then(C.literal('join').executes(later(frontJoin)))
    .then(C.literal('order').then(group))
    .then(C.literal('group').then(C.argument('group', A.INTEGER.create(e)).executes(c => {
      const p = c.source.player, id = A.INTEGER.getResult(c, 'group')
      if (!p) return 0
      p.server.scheduleInTicks(1, () => batonSquad(p.server, p, id))
      return 1
    })))
    .then(open)
    .then(C.literal('fill').requires(op).executes(later((s, p) => frontTest(s, p, 'fill'))))
    .then(C.literal('win').requires(op).executes(later((s, p) => frontTest(s, p, 'win'))))
    .then(C.literal('lose').requires(op).executes(later((s, p) => frontTest(s, p, 'lose'))))
    .then(C.literal('squads').requires(op).then(C.argument('n', A.INTEGER.create(e)).executes(c => {
      const p = c.source.player, n = A.INTEGER.getResult(c, 'n')
      if (!p) return 0
      p.server.scheduleInTicks(1, () => frontTest(p.server, p, 'squads', n))
      return 1
    })))
    .then(C.literal('on').requires(op).executes(c => { const s = c.source.server; s.scheduleInTicks(1, () => frontSwitch(s, true)); return 1 }))
    .then(C.literal('off').requires(op).executes(c => { const s = c.source.server; s.scheduleInTicks(1, () => frontSwitch(s, false)); return 1 }))
    .then(C.literal('soldiers').requires(op).then(C.argument('n', A.INTEGER.create(e)).executes(c => {
      c.source.server.persistentData.putInt('dune_front_soldiers', Math.max(0, A.INTEGER.getResult(c, 'n')))
      return 1
    }))))
  let players = C.literal('dune_players').requires(op)
    .then(C.literal('auto').executes(c => { c.source.server.persistentData.putString('dune_players', ''); return 1 }))
  players.then(C.argument('n', A.INTEGER.create(e)).executes(c => {
    const n = Math.max(1, Math.min(8, A.INTEGER.getResult(c, 'n')))
    c.source.server.persistentData.putString('dune_players', String(n))
    return n
  }))
  e.register(players)
})
