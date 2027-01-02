// The lands of the war map in the world: the table of plans, the ground, the operation (rules: dune_lands_engine.js).
// The figures of the state are the truth; soldiers are only a view of them, held by dune_field.js, which sweeps those
// of before a restart. Flags and low walls are those of the outposts (outpostBuild), and leave by the same way.
// This file is read before its engine: no rule may be used outside a function.
const LANDS_SHOWN = 64, LANDS_FOUND = 110, LANDS_TALK = 8
const landsMem = { d: undefined, clock: 0, sure: {}, post: {}, eyes: {} }
const landsGet = s => {
  if (landsMem.d === undefined) landsMem.d = frontJson(s, 'dune_lands', null) || landsNew()
  return landsMem.d
}
const landsPut = s => frontKeep(s, 'dune_lands', landsMem.d)
const landsName = land => TR('war.land.' + land)
const landsHouse = h => TR('house.' + h).color(WAR_TONES[h])
const landsTell = (s, house, text) => joueurs(s).filter(p => getFaction(p) == house).forEach(p => p.tell(text))
const landsOps = s => { const d = landsGet(s); return Object.keys(d.ops).map(h => d.ops[h]) }
const landsMine = (s, p) => landsGet(s).ops[getFaction(p)] || null
const landsItem = k => k == 'solari' ? 'dune:solari' : FRONT_NEEDS[k].item
const landsThing = k => TR(k == 'solari' || k == 'order' ? 'lnd.need.' + k : 'front.need.' + k)
const landsPostName = i => TR('lnd.post.' + i)
const landsGroup = (op, what) => 'land-' + op.house + '-' + what

// ---------- places ----------
// far blocks from the battery towards the start, side blocks across
const landsPoint = (op, far, side) => ({ x: op.site.x + op.site.dx * far - op.site.dz * side, z: op.site.z + op.site.dz * far + op.site.dx * side })
const landsCovers = op => (LANDS_COVER[op.plan] || []).map(c => landsPoint(op, c[0], c[1]))
const landsPosts = op => landsSpots('habbanya', op.site)
const landsFlags = op => landsHook(op).flags(op)
const landsOff = (en, at) => Math.hypot(en.x - at.x, en.z - at.z)
const landsNear = (s, op) => op.site ? fieldNear(s, op.site, landsReach(op)).filter(p => getFaction(p) == op.house) : []

// Places where people live, or that are worth a visit: no war is brought there. The same reading as duneOriginClear (main.js),
// with a list of our own; no chunk is loaded for it
const LANDS_HOMES = ['arrakis_sites', 'fremen_village', 'harvester_harkonnen', 'harvester_smugglers', 'thopter_landing', 'arrakeen', 'carthag', 'alia_temple',
  'imperial_keep', 'veterans_district', 'terraformer', 'guild_house', 'oath_field', 'imperial_hutment', 'rbr_bridge']
const LANDS_ALONE = 5 // chunks
const LANDS_LOOKS = 12, LANDS_MOVES = 5, LANDS_HEIGHTS = 60, LANDS_CAMP = 80 // looks at one site, sites, natural heights read in one choice
function landsHomes(level) {
  const state = level.getChunkSource().getGeneratorState(), sets = []
  state.possibleStructureSets().forEach(h => { if (LANDS_HOMES.indexOf(String(h.getRegisteredName()).replace('dune:', '')) >= 0) sets.push(h) })
  return q => sets.some(h => state.hasStructureChunkInRange(h, Math.floor(q.x) >> 4, Math.floor(q.z) >> 4, LANDS_ALONE) === true)
}
// Open sand 270 to 400 blocks away, further after two bad sites, clear of everything the war already placed and of the
// places of the world. No chunk is loaded for it: the heights are those of the generator, few, and the ground is judged on the spot
// a soldiers' camp of the world is never set up in the middle of a land operation, nor the reverse
function landsHolds(s, x, z, d) {
  return landsOps(s).some(q => !!q.site && landsSpots(q.land, q.site).some(a => Math.hypot(a.x - x, a.z - z) < d))
}

function landsPick(s, op, p) {
  const level = frontLevel(s), points = frontColonies(s), front = frontSite(s), field = typeof battleSite == 'function' ? battleSite(s) : null
  const from = p && String(p.level.dimension) == FRONT_DIM ? p : duneOrigin(s), sides = [[1, 0], [0, 1], [-1, 0], [0, -1]], further = 1 + Math.floor((op.moves || 0) / 2)
  const src = level.getChunkSource(), home = landsHomes(level)
  const nature = (x, z) => Number(src.getGenerator().getBaseHeight(Math.floor(x), Math.floor(z), $Hauteur.WORLD_SURFACE_WG, level, src.randomState()))
  let read = 0, spare = null
  if (field) battlePoints(field).forEach(q => points.push({ x: q.x, z: q.z }))
  if (front) points.push({ x: front.x, z: front.z })
  landsOps(s).filter(q => q !== op && !!q.site).forEach(q => points.push({ x: q.site.x, z: q.site.z }))
  const camps = JSON.parse(String(s.persistentData.getString('dune_camps') || '[]')).filter(c => c.dim == FRONT_DIM)
  for (let i = 0; i < 120; i++) {
    let a = Math.random() * Math.PI * 2, d = (270 + Math.random() * (130 + i * 3)) * further
    let x = Math.floor(from.x + Math.cos(a) * d), z = Math.floor(from.z + Math.sin(a) * d), dir = sides[i % 4]
    if (!frontClear(points, x, z) || !frontErg(level, x, z)) continue
    let site = { x: x, z: z, dx: dir[0], dz: dir[1], firm: false, built: [] }, spots = landsSpots(op.land, site)
    if (spots.some(q => !frontErg(level, Math.floor(q.x), Math.floor(q.z))) || landsHook(op).homes(spots, site).some(q => home(q))) continue
    if (spots.some(q => camps.some(c => Math.hypot(c.x - q.x, c.z - q.z) < LANDS_CAMP))) continue
    if (!spare) spare = site
    if (read >= LANDS_HEIGHTS) break
    let flat = spots.every(q => {
      let low = 9999, high = -9999
      return Array.from([[0, 0], [-8, -8], [8, 8], [-8, 8], [8, -8]]).every(c => {
        let y = nature(q.x + c[0], q.z + c[1])
        read++
        low = Math.min(low, y)
        high = Math.max(high, y)
        return high - low <= LANDS_ROUGH
      })
    })
    if (flat) return site
  }
  return spare
}
// This site will not do: another one, further each time. After the last one the operation is called off, and everything comes back
function landsMove(s, op, near) {
  op.moves = (op.moves || 0) + 1
  if (op.moves > LANDS_MOVES) {
    Object.keys(op.spent || {}).forEach(id => fieldGive(s, id, 'dune:solari', op.spent[id], 'back.lands'))
    landsDrop(s, op, 'lnd.no.ground')
    return
  }
  const other = landsPick(s, op, near[0])
  if (other) { op.site = other; near.forEach(p => p.tell(TR('lnd.moved').color('yellow'))) }
  landsPut(s)
}
// The ground is seen for the first time: the site itself or a few steps from it, only if every place of the operation is
// even enough and a soldier can walk from one to the other. A few looks each second. Nothing is dug or levelled
function landsFirm(s, op, near) {
  const level = frontLevel(s), site = op.site, high = (x, z) => frontHigh(level, x, z)
  if (near.some(p => immInBase(p) === true)) { landsMove(s, op, near); return }
  for (let n = 0; n < 4; n++) {
    let first = !site.looks, c = Object.assign({}, site, { x: site.x + (first ? 0 : Math.floor(Math.random() * 41) - 20), z: site.z + (first ? 0 : Math.floor(Math.random() * 41) - 20) })
    let spots = landsSpots(op.land, c).map(q => ({ x: Math.floor(q.x), z: Math.floor(q.z) }))
    if (spots.some(q => !fieldLoaded(s, q.x - 8, q.z - 8) || !fieldLoaded(s, q.x + 8, q.z + 8))) { if (first) return; continue }
    site.looks = (site.looks || 0) + 1
    if (spots.every(q => campRelief(level, q.x, q.z) <= LANDS_ROUGH)) {
      if (!landsWays(op.land, c).every(way => landsWalk(high, way))) break // one site walked each second
      // what the land builds must have its place too
      let fits = landsHook(op).build ? lndbFits(s, op, c) : true
      if (fits === null) { site.looks--; if (first) return; continue }
      if (!fits) continue
      delete c.looks
      c.firm = true
      op.site = c
      landsPut(s)
      near.forEach(p => landsCard(s, p))
      return
    }
    if (site.looks >= LANDS_LOOKS) break
  }
  if (site.looks >= LANDS_LOOKS) landsMove(s, op, near)
}
function landsRaise(s, op) {
  // a land that builds brings its own flags (dune_lands_build.js), unless it says that it keeps the usual ones
  if (landsHook(op).build) lndbRaise(s, op)
  if (landsHook(op).build && !landsHook(op).keepFlags) return
  landsFlags(op).forEach((at, i) => {
    if (op.site.built[i] || !fieldLoaded(s, at.x - 8, at.z - 8) || !fieldLoaded(s, at.x + 8, at.z + 8)) return
    op.site.built[i] = true
    outpostBuild(s, { x: at.x, z: at.z, house: op.foe, blocks: op.blocks })
    landsPut(s)
  })
}
// Flags and walls go the way of the outposts: when their ground is loaded, from the top, and only what is still ours
function landsClear(s, op) {
  if (!op.blocks.length) return
  // the floors go from under whoever stands on them
  if (landsHook(op).build && op.site) joueurs(s).filter(p => String(p.level.dimension) == FRONT_DIM && Math.hypot(p.x - op.site.x, p.z - op.site.z) < 70)
    .forEach(p => s.runCommandSilent(`effect give ${p.username} minecraft:slow_falling 60 0 true`))
  const posts = outpostGet(s)
  posts.rubble = posts.rubble.concat(op.blocks)
  op.blocks = []
  outpostPut(s)
}
const landsBlock = (s, b) => String(b.level.dimension) == FRONT_DIM &&
  landsOps(s).some(op => op.blocks.some(q => q[0] == b.x && q[1] == b.y && q[2] == b.z))

// Built columns two blocks high, between the cover and the battery: 7 in a row make a full wall
function landsWall(s, op, i) {
  const level = frontLevel(s), c = LANDS_COVER[op.plan][i]
  let row = 0
  for (let side = -4; side <= 4; side++) {
    let found = false
    for (let k = 0; k <= 4 && !found; k++) {
      let q = landsPoint(op, c[0] - k, c[1] + side), x = Math.floor(q.x), z = Math.floor(q.z)
      if (!fieldLoaded(s, x, z)) return -1
      if (!sixBuilt(level, x, z)) continue
      let under = String(level.getBlock(x, frontHigh(level, x, z) - 2, z).id)
      found = under != 'minecraft:air' && !deepNatural(under) && !deepRock(under)
    }
    if (found) row++
  }
  return row
}

// ---------- the table of plans ----------
const landsSay = (s, foe, word) => TR('lead.quote', leadName(foe), TR('lnd.say.' + word))
function landsNo(p, key, a, b) { p.tell(TR('lnd.no.' + key, a === undefined ? '' : a, b === undefined ? '' : b).color('red')); return false }
const landsTemperOf = st => h => st.lead ? st.lead.temper[h] : LEAD_HOUSES[h].temper
function landsTable(s, p) {
  const d = landsGet(s), st = warGet(s), house = getFaction(p)
  p.tell(TR('lnd.title').color('gold'))
  p.tell(TR('lnd.intro').color('gray'))
  if (!house) { landsNo(p, 'sworn'); return }
  Object.keys(LANDS_RULES).forEach(land => {
    let foes = warFoes(st, house), foe = landsFoe(st, house, land, foes), shut = landsClosed(d, st, house, land)
    p.tell(TR('lnd.land', landsName(land), landsHouse(st.own[land])).color('yellow'))
    p.tell(TR(landsTx(land, 'rule')).color('gray'))
    p.tell(TR('lnd.prize.' + landsPrize(st, house, land, foes)).color('gray'))
    p.tell(TR('lnd.foe', landsHouse(foe), TR('lnd.temper.' + landsTemper(landsTemperOf(st)(foe)))).color('gray'))
    if (shut == 'done') p.tell(TR('lnd.no.done', d.done[landsKey(house, land)].day + LANDS_REST - st.day).color('dark_gray'))
    if (!shut) dvTellraw(s, p, [dvButton('lnd.button.open', 'green', '/dune_lands open ' + land, TO('war.land.' + land))])
  })
  landsTold(d, house).forEach(a => landsAsk(s, p, a))
}
function landsGain(s, p, op, plan) {
  const st = warGet(s), prize = landsPrize(st, op.house, op.land, warFoes(st, op.house)), what = TR(landsTx(op.land, 'gain', plan))
  if (prize == 'hold') p.tell(TR('lnd.prizegain.hold', what, Math.round(LANDS_HELD[plan] / 2)).color('gray'))
  else if (prize == 'pass') p.tell(TR('lnd.prizegain.pass', what).color('gray'))
  else p.tell(TR('lnd.gain', what, LANDS_HELD[plan]).color('gray'))
}
function landsPlans(s, p, op) {
  p.tell(TR('lnd.choose').color('gold'))
  LANDS_RULES[op.land].plans.forEach(plan => {
    p.tell(TR(landsTx(op.land, 'plan', plan)).color(op.plan == plan ? 'green' : 'yellow'))
    landsGain(s, p, op, plan)
  })
  landsFact(p, op)
  // The talk screen puts every button under all the text: the card stays short, so that they are in view
  dvTellraw(s, p, landsRow(LANDS_RULES[op.land].plans.map(plan => dvButton('lnd.button.look', 'green', '/dune_lands look ' + plan, TO(landsTx(op.land, 'plan', plan))))))
}
const landsRow = buttons => { const row = []; buttons.forEach(b => { if (row.length) row.push(' '); row.push(b) }); return row }
// One plan alone, with its price and its danger, and the button that takes it
function landsLook(s, p, plan) {
  const op = landsMine(s, p)
  if (!op || op.state == 'fight' || op.phase || LANDS_RULES[op.land].plans.indexOf(plan) < 0) { landsCard(s, p); return }
  const price = LANDS_PRICE[plan], row = []
  p.tell(TR(landsTx(op.land, 'plan', plan)).color('gold'))
  p.tell(TR('lnd.cost', Object.keys(price).length ? landsCost(price) : TR('lnd.cost.none')).color('gray'))
  p.tell(TR('lnd.risk', TR(landsTx(op.land, 'risk', plan))).color('gray'))
  landsGain(s, p, op, plan)
  landsColumns(p, op)
  if (op.plan != plan) row.push(dvButton('lnd.button.plan', 'green', '/dune_lands plan ' + plan, TO(landsTx(op.land, 'plan', plan))))
  row.push(dvButton('lnd.button.plans', 'gray', '/dune_lands plans'))
  dvTellraw(s, p, landsRow(row))
}
// "2 x orders of levy, 8 x gunpowder"
const landsCost = price => {
  const keys = Object.keys(price), one = k => TR('lnd.count', price[k], landsThing(k))
  return keys.length > 1 ? TR('lnd.both', one(keys[0]), one(keys[1])) : one(keys[0])
}
function landsFact(p, op) {
  p.tell(op.known ? TR('lnd.fact', TR(landsTx(op.land, 'fact', op.fact))).color('aqua') : TR(landsTx(op.land, 'unknown')).color('gray'))
}
function landsWhere(p, op) {
  if (!op.site) return
  if (String(p.level.dimension) != FRONT_DIM) { p.tell(TR('lnd.arrakis').color('yellow')); return }
  p.tell(TR('lnd.where', Math.round(frontFar(p, op.site.x, op.site.z)), direction(op.site.x - p.x, op.site.z - p.z), op.site.x, op.site.z).color('aqua'))
}
// The price of a captain is the hidden fact of one operation in three: a number only for who knows it
const landsPurse = op => op.known ? TR('lnd.purse', op.paid.solari || 0, landsCoin(op)) : TR('lnd.purse.plain', op.paid.solari || 0)
// What the captains said, side by side: the riddle is read here
function landsHeard(p, op) {
  if (op.plan == 'fight' || op.phase) return
  op.posts.forEach((o, i) => {
    if (!o.met) return
    let word = landsWord(op, i)
    p.tell(TR('lnd.heard', landsPostName(i), landsThing(word.self), landsPostName(landsNext(i)), landsThing(word.next)).color('white'))
  })
}
// The card of an operation: where, what is left to do, and the buttons of the moment
function landsCard(s, p) {
  const op = landsMine(s, p)
  if (!op) { landsTable(s, p); if (typeof lorLandLine == 'function') lorLandLine(s, p); return } // dune_landorders.js
  p.tell(TR('lnd.card', landsName(op.land), landsHouse(op.foe)).color('gold'))
  landsWhere(p, op)
  const row = []
  const add = (key, color, cmd, n) => { if (row.length) row.push(' '); row.push(dvButton('lnd.button.' + key, color, '/dune_lands ' + cmd, n === undefined ? '' : n)) }
  if (op.state == 'plan') landsPlans(s, p, op)
  else {
    let hook = landsHook(op)
    p.tell(TR('lnd.now', TR(landsTx(op.land, 'plan', op.plan))).color('green'))
    let guide = hook.guide(op)
    p.tell(guide ? guide.color('gold') : TR(landsTx(op.land, 'todo', op.plan), LANDS_WIDE).color('gray'))
    if (LANDS_COVER[op.plan]) p.tell(TR('lnd.blocks').color('gray')) // what sixBuilt sees
    landsFact(p, op)
    hook.state(p, op)
    if (landsFed(op)) p.tell(TR('lnd.force', op.men.length, op.reserve || 0, landsBrought(op), LANDS_ORDERS).color('aqua'))
    landsColumns(p, op)
    hook.coin(p, op)
  }
  landsHook(op).heard(p, op)
  if (op.state == 'work') {
    landsHook(op).buttons(op, add)
    if (landsFed(op) && landsBrought(op) < LANDS_ORDERS) add('reinforce', 'aqua', 'reinforce', LANDS_WORTH)
    if (!op.phase) add('plans', 'gray', 'plans')
  }
  if (op.state == 'fight' && op.alone) add('retreat', 'gold', 'retreat')
  landsHook(op).after(op, add)
  if (op.state == 'work') landsDesert(p) // read before leaving: the plan is chosen, the road is next
  if (!op.known && op.state != 'fight' && !op.phase) add('scout', 'aqua', 'scout', LANDS_LOOK)
  add('stop', 'red', 'stop')
  dvTellraw(s, p, row)
  landsTold(landsGet(s), op.house).forEach(a => landsAsk(s, p, a))
}

// ---------- what a player does ----------
function landsStart(s, p, land) {
  const d = landsGet(s), st = warGet(s), house = getFaction(p)
  if (!house) return landsNo(p, 'sworn')
  const shut = landsClosed(d, st, house, land)
  if (shut == 'done') return landsNo(p, shut, d.done[landsKey(house, land)].day + LANDS_REST - st.day)
  if (shut) return landsNo(p, shut)
  if (frontLive(st) && st.front.land == land) return landsNo(p, 'front')
  const n = joueurs(s).filter(q => getFaction(q) == house).length
  const op = landsOpen(d, st, house, land, landsFoe(st, house, land, warFoes(st, house)), n, FRONT_DIFFICULTY[difficultyName(s)] || 1, Math.random)
  op.site = landsPick(s, op, p)
  if (!op.site) { delete d.ops[house]; landsPut(s); return landsNo(p, 'site') }
  op.hands[frontId(p)] = 1
  landsPut(s)
  landsTell(s, house, TR('lnd.opened', String(p.username), landsName(land)).color('gold'))
  landsCard(s, p)
  return true
}
// Two orders may come from different troops. null when some are missing; what: the troops by order
function landsOrders(p, house, n) {
  const kinds = []
  Array.from([house, 'mercenary']).filter(k => !!FRONT_SQUADS[k]).forEach(k => {
    let have = dvCount(p, 'dune:muster_' + k)
    while (have-- > 0 && kinds.length < n) kinds.push(k)
  })
  return kinds.length == n ? kinds : null
}
// Takes a price, all of it or nothing. The orders found, or null
function landsTakes(s, p, price) {
  const orders = landsOrders(p, getFaction(p), price.order || 0), keys = Object.keys(price).filter(k => k != 'order')
  const short = !orders ? 'order' : keys.filter(k => dvCount(p, landsItem(k)) < price[k])[0]
  if (short) { p.tell(TR('lnd.no.short', price[short], landsThing(short)).color('red')); return null }
  keys.forEach(k => dvTake(p, landsItem(k), price[k], 'lands'))
  orders.forEach(k => dvTake(p, 'dune:muster_' + k, 1))
  return orders
}
const landsMen = orders => orders.reduce((a, k) => a.concat(FRONT_SQUADS[k]), [])
// To the one who paid, now or when he is back
function landsRepay(s, op) {
  const back = landsRefund(op), id = op.payer
  if (!id) return
  if (Object.keys(back).length) playNote(s, 'lands|given_back|' + op.land) // dune_playlog.js
  Object.keys(back).forEach(k => {
    if (k != 'order') { fieldGive(s, id, landsItem(k), back[k], 'back.lands'); return }
    const kinds = op.orderKinds || []
    for (let i = 0; i < back[k]; i++) fieldGive(s, id, 'dune:muster_' + (kinds[i] || 'mercenary'), 1)
  })
}
function landsPlan(s, p, plan) {
  const op = landsMine(s, p)
  if (!op) return landsNo(p, 'none')
  if (op.state == 'fight' || op.phase) return landsNo(p, 'fight')
  if (LANDS_RULES[op.land].plans.indexOf(plan) < 0 || op.plan == plan) { landsCard(s, p); return false }
  const orders = landsTakes(s, p, LANDS_PRICE[plan])
  if (!orders) return false
  if (op.plan) landsRepay(s, op)
  landsChoose(op, plan, landsMen(orders))
  op.orderKinds = orders
  op.payer = frontId(p)
  op.day = warGet(s).day
  op.hands[frontId(p)] = 1
  landsPut(s)
  landsTell(s, op.house, TR('lnd.chosen', String(p.username), TR(landsTx(op.land, 'plan', plan))).color('gold'))
  landsCard(s, p)
  return true
}
const landsBusy = s => !!frontMem.bat || !!frontMem.muster || battleBusy() || (typeof jnBusy == 'function' && jnBusy()) || outpostMem.busy > 0
// Why a fight cannot begin now
function landsHeld(s, op) {
  if (op.state != 'work') return 'fight'
  if (!op.site.firm) return 'far'
  if (landsBusy(s) || landsOps(s).some(q => q.state == 'fight')) return 'busy'
  return ''
}
function landsGo(s, p) {
  const op = landsMine(s, p)
  if (!op || op.land != 'imperial_basin') return landsNo(p, 'none')
  const no = landsHeld(s, op), at = op.site ? landsPoint(op, LANDS_START, 0) : null
  if (no) return landsNo(p, no)
  if (frontFar(p, at.x, at.z) > 14) { p.tell(TR('lnd.no.start', Math.floor(at.x), Math.floor(at.z)).color('red')); return false }
  landsMeasure(s, op)
  // no cover at all: said before it is too late
  const id = frontId(p) + ' bare', now = Date.now()
  if (landsReady(op) == 0 && (!landsMem.sure[id] || now - landsMem.sure[id] > 10000)) {
    landsMem.sure[id] = now
    p.tell(TR('lnd.go.bare').color('red'))
    return false
  }
  delete landsMem.sure[id]
  landsLaunch(op)
  landsBegun(s, op, 'lnd.go.' + op.plan)
  return true
}
function landsBegun(s, op, key, a) {
  op.day = warGet(s).day
  landsPut(s)
  landsNear(s, op).forEach(p => {
    op.hands[frontId(p)] = 1
    p.tell(TR(key, a === undefined ? '' : a).color('red'))
  })
  soundAt(frontLevel(s), op.site.x, frontHigh(frontLevel(s), op.site.x, op.site.z), op.site.z, 'minecraft:event.raid.horn', 'hostile', 4, 1)
}
// Work already done is not paid back, unless the operation finds no ground at all (landsMove)
function landsSpent(op, p, n) {
  const id = frontId(p)
  op.spent = op.spent || {}
  op.spent[id] = (op.spent[id] || 0) + n
}
function landsDig(s, p) {
  const op = landsMine(s, p)
  if (!op || op.state != 'work' || op.land != 'imperial_basin' || op.hired) return landsNo(p, 'none')
  if (!landsTakes(s, p, { solari: LANDS_HIRE })) return false
  op.hired = true
  landsSpent(op, p, LANDS_HIRE)
  landsPut(s)
  p.tell(TR('lnd.hired').color('green'))
  return true
}
function landsScout(s, p) {
  const op = landsMine(s, p)
  if (!op || op.known) return landsNo(p, 'none')
  if (!landsTakes(s, p, { solari: LANDS_LOOK })) return false
  op.known = true
  landsSpent(op, p, LANDS_LOOK)
  landsPut(s)
  landsFact(p, op)
  return true
}
function landsFill(s, p) {
  const op = landsMine(s, p)
  if (!op || op.plan != 'pay' || op.state != 'work' || op.phase) return landsNo(p, 'none')
  if (op.payer != frontId(p)) return landsNo(p, 'payer') // one purse, one owner: it goes back to a single hand
  if (!landsTakes(s, p, { solari: LANDS_COIN })) return false
  op.paid.solari = (op.paid.solari || 0) + LANDS_COIN
  landsPut(s)
  p.tell(landsPurse(op).color('green'))
  return true
}
// Asked twice within ten seconds
function landsStop(s, p) {
  const op = landsMine(s, p), id = frontId(p), now = Date.now()
  if (!op) return landsNo(p, 'none')
  if (!landsMem.sure[id] || now - landsMem.sure[id] > 10000) {
    landsMem.sure[id] = now
    p.tell(TR('lnd.sure').color('yellow'))
    return false
  }
  delete landsMem.sure[id]
  landsDrop(s, op, 'lnd.stopped')
  return true
}
function landsDrop(s, op, key) {
  if (landsHook(op).dropped(s, op)) return
  landsUncalm(s, op.house)
  landsHush(op)
  landsOwed(s, op)
  landsRepay(s, op)
  landsClear(s, op)
  delete landsGet(s).ops[op.house]
  landsPut(s)
  landsTell(s, op.house, TR(key, landsName(op.land)).color('gray'))
  if (typeof cmpLands == 'function') cmpLands(s, op, null) // dune_campaign.js
}

// ---------- the captains ----------
// The post where this player stands, or -1
function landsHere(p, op) {
  if (!op || op.land != 'habbanya' || !op.site || !op.site.firm) return -1
  let here = -1
  landsPosts(op).forEach((at, i) => { if (frontFar(p, at.x, at.z) <= LANDS_TALK) here = i })
  return here
}
function landsTalk(s, p) {
  const op = landsMine(s, p), i = landsHere(p, op)
  if (i < 0) return landsNo(p, 'post')
  if (op.state == 'fight') return landsNo(p, 'fight')
  const o = op.posts[i], say = (key, a, b) => p.tell(TR('lnd.says', landsPostName(i), TR(key, a === undefined ? '' : a, b === undefined ? '' : b)).color('white'))
  op.hands[frontId(p)] = 1
  if (o.state != 'held') { say('lnd.talk.' + o.state); landsPut(s); return true }
  const next = landsNext(i), word = landsWord(op, i), row = []
  say(o.after < 0 ? 'lnd.talk.first' : 'lnd.talk.after', o.after < 0 ? '' : landsPostName(o.after))
  say('lnd.talk.self', landsThing(word.self))
  say('lnd.talk.wants', landsPostName(next), landsThing(word.next))
  if (landsMeet(op, i)) landsFact(p, op)
  landsPut(s)
  if (op.plan == 'pay') row.push(op.known ? dvButton('lnd.button.pay', 'gold', '/dune_lands pay', landsCoin(op)) : dvButton('lnd.button.pay.plain', 'gold', '/dune_lands pay'))
  if (op.plan == 'turn') row.push(dvButton('lnd.button.give', 'green', '/dune_lands give'))
  if (op.plan == 'fight') row.push(dvButton('lnd.button.attack', 'red', '/dune_lands attack'))
  if (!op.plan) row.push(dvButton('lnd.button.plans', 'yellow', '/dune_lands plans'))
  dvTellraw(s, p, row)
  return true
}
// What: pay or give. The wrong thing is never taken
function landsDeal(s, p, what) {
  const op = landsMine(s, p), i = landsHere(p, op)
  if (i < 0) return landsNo(p, 'post')
  if (op.state != 'work' || op.plan != (what == 'pay' ? 'pay' : 'turn')) return landsNo(p, op.state == 'fight' ? 'fight' : 'plan')
  const o = op.posts[i], need = landsWants(op, i), item = FRONT_NEEDS[o.want].item
  const got = what == 'pay' ? landsBuy(op, i) : landsTurn(op, i, dvCount(p, item))
  if (got == 'turned') dvTake(p, item, need, 'lands')
  op.hands[frontId(p)] = 1
  op.day = warGet(s).day
  landsPut(s)
  if (got == 'short') {
    if (what == 'pay') return op.known ? landsNo(p, 'purse', landsCoin(op)) : landsNo(p, 'purse.plain')
    p.tell(TR('lnd.no.gift', need, landsThing(o.want)).color('red'))
    return false
  }
  p.tell(TR('lnd.deal.' + got, landsPostName(i)).color(got == 'cheated' || got == 'early' ? 'red' : 'green'))
  if (op.alarm == 1 && (got == 'cheated' || got == 'early')) p.tell(TR('lnd.alarm').color('yellow'))
  return true // the last captain won over: landsErg sees it within a second
}
function landsStorm(s, p) {
  const op = landsMine(s, p), i = landsHere(p, op)
  if (i < 0) return landsNo(p, 'post')
  if (op.plan != 'fight') return landsNo(p, 'plan')
  const no = landsHeld(s, op)
  if (no) return landsNo(p, no)
  if (!landsAttack(op, i)) return landsNo(p, 'post')
  landsBegun(s, op, 'lnd.go.fight', landsPostName(i))
  return true
}

// ---------- the end of an operation, and the leader ----------
function landsWon(s, op) {
  const d = landsGet(s), st = warGet(s), foes = warFoes(st, op.house), prize = landsPrize(st, op.house, op.land, foes)
  const busy = frontLive(st) && st.front.land == op.land
  const more = landsHook(op).bounty(op)
  landsHush(op)
  landsOwed(s, op)
  landsSettle(d, st, op, true, prize, busy)
  leadNote(st, 'beaten', op.foe, op.house)
  landsRepay(s, op)
  landsClear(s, op)
  landsPut(s)
  warPut(s, st)
  s.tell(TR('lnd.won', landsHouse(op.house), landsName(op.land), TR(landsTx(op.land, 'plan', op.plan))).color('gold'))
  if (typeof cmpLands == 'function') cmpLands(s, op, true) // dune_campaign.js
  landsTell(s, op.house, TR(busy ? 'lnd.end.busy' : 'lnd.end.' + prize, Math.round(st.men[op.land])).color('green'))
  Object.keys(op.hands).forEach(id => {
    let p = frontOnline(s, id)
    fieldGive(s, id, 'dune:solari', LANDS_SHARE + more, 'lands')
    if (p) { p.tell(TR('front.paid', LANDS_SHARE + more).color('yellow')); addRep(p, 4, 'front', op.house) }
    if (p && typeof rnkDeed == 'function') rnkDeed(p, op.house) // dune_ranks.js
  })
}
function landsLost(s, op) {
  const d = landsGet(s), st = warGet(s)
  landsHush(op)
  landsOwed(s, op)
  landsSettle(d, st, op, false, '', false)
  op.men = []
  op.reserve = 0
  landsRepay(s, op)
  landsClear(s, op)
  landsPut(s)
  s.tell(TR('lnd.lost', landsHouse(op.house), landsName(op.land)).color('red'))
  landsTell(s, op.house, TR('lnd.again').color('gray'))
  if (typeof cmpLands == 'function') cmpLands(s, op, false) // dune_campaign.js
}
// What a leader answers, with the choice it leaves
function landsAsk(s, p, a) {
  p.tell(landsSay(s, a.foe, a.kind).color('white'))
  p.tell(TR('lnd.ask.' + a.kind, landsName(a.land), a.day - warGet(s).day).color('yellow'))
  dvTellraw(s, p, [dvButton('lnd.button.' + a.kind, 'green', '/dune_lands answer ' + a.land, TO('war.land.' + a.land))])
}
function landsAnswer(s, p, land) {
  const d = landsGet(s), st = warGet(s), a = landsTold(d, getFaction(p)).filter(q => q.land == land)[0]
  if (!a) return landsNo(p, 'answer')
  if (!landsTakes(s, p, LANDS_ASK[a.kind])) return false
  const solari = landsAccept(d, st, a)
  landsPut(s)
  warPut(s, st)
  if (solari > 0) fieldGive(s, frontId(p), 'dune:solari', solari, 'lands')
  landsTell(s, a.house, TR('lnd.done.' + a.kind, landsName(a.land)).color('green'))
  return true
}
// Called by warDawn (dune_war.js), after the turn of the war
function landsDawn(s, st) {
  const d = landsGet(s), events = landsTurnDay(d, st, landsTemperOf(st))
  events.forEach(ev => {
    if (ev.what == 'told') joueurs(s).filter(p => getFaction(p) == ev.answer.house).forEach(p => landsAsk(s, p, ev.answer))
    else landsTell(s, ev.answer.house, TR('lnd.over.' + ev.answer.kind, landsName(ev.answer.land)).color('gray'))
  })
  if (events.length) warPut(s, st)
  landsOps(s).forEach(op => { if (landsNear(s, op).length) op.day = st.day })
  landsIdle(d, st).filter(op => landsHook(op).keep(op)).forEach(op => landsDrop(s, op, 'lnd.idle'))
  landsPut(s)
}

// ---------- what stands in the world (dune_field.js asks every second) ----------
const landsSeen = (s, op) => !!op.site && fieldNear(s, op.site, landsView(op)).length > 0
function landsShown(s) {
  landsMem.clock++
  landsCalmly(s)
  return landsOps(s).some(op => op.state == 'fight' || landsSeen(s, op))
}
function landsMeasure(s, op) {
  if (op.staged) return // the full walls of the trial command
  let moved = false
  ;(LANDS_COVER[op.plan] || []).forEach((c, i) => {
    let row = landsWall(s, op, i), q = Math.min(1, row / LANDS_WIDE)
    if (row >= 0 && q != op.cover[i]) { op.cover[i] = q; moved = true }
  })
  if (moved) landsPut(s)
}
// Where the men stand: [place, order]
const landsAnchor = op => landsHook(op).anchor(op)
// Where any land puts them first: into the pit where they were brought together, or at the camp before the first fight
function landsHeldAt(op) {
  if (op.state == 'fight' && op.pit) return [op.pit, 'attack']
  if (op.state != 'fight' && op.camp && !op.fought) return [op.camp, 'hold']
  return null
}
// Nobody fell for a while: the two sides cannot reach each other. Both are set down again on the ground where a player stands
function landsPull(op, near) {
  op.pit = { x: Math.floor(near[0].x), z: Math.floor(near[0].z) }
  op.regroup = true
}
// The place at this distance whose height is the nearest to that of the middle
function landsBeside(s, at, far) {
  const level = frontLevel(s), y = frontHigh(level, Math.floor(at.x), Math.floor(at.z))
  let best = at, gap = 999
  Array.from([[1, 0], [0, 1], [-1, 0], [0, -1]]).forEach(d => {
    let q = { x: at.x + d[0] * far, z: at.z + d[1] * far }
    if (!fieldLoaded(s, q.x, q.z)) return
    let g = Math.abs(frontHigh(level, Math.floor(q.x), Math.floor(q.z)) - y)
    if (g < gap) { gap = g; best = q }
  })
  return best
}
const landsToward = (a, b, far) => { const n = Math.max(1, landsOff(a, b)); return { x: a.x + (b.x - a.x) / n * far, z: a.z + (b.z - a.z) / n * far } }
// Where the enemies come from: behind what they hold, away from the players; those of a signal from the side of their post
const landsSource = (s, op, at, from) => landsHook(op).source(s, op, at, from)
// The view follows the figures: missing men appear, those too many leave, orders change with the place
function landsStand(s, ix, op) {
  const key = landsGroup(op, 'm'), g = fieldGroup(ix, key), at = landsAnchor(op), fight = op.state == 'fight'
  const word = at[1] + Math.floor(at[0].x) + ',' + Math.floor(at[0].z), have = {}
  if (!fieldLoaded(s, at[0].x, at[0].z)) return
  op.men.forEach(k => { have[k] = (have[k] || 0) + 1 })
  g.ours = g.ours.filter(en => {
    let k = String(en.type).replace('dune_creatures:', '')
    if (have[k] > 0) { have[k]--; return true }
    en.discard()
    return false
  })
  // one who walked down into a cave under the sand never finds the way out, and the fight waits for him: back on top
  if (!op.pit) g.ours.concat(g.theirs).forEach(en => {
    let y = frontHigh(frontLevel(s), Math.floor(en.x), Math.floor(en.z))
    if (y - en.y >= LANDS_BURIED) en.teleportTo(en.x, y, en.z)
  })
  if (landsMem.post[op.house] != word) {
    let y = frontHigh(frontLevel(s), Math.floor(at[0].x), Math.floor(at[0].z))
    g.ours.forEach(en => en.frontOrder(at[1], at[0].x, y, at[0].z, ''))
    landsMem.post[op.house] = word
  }
  const hook = landsHook(op), from = hook.from(s, op, at[0])
  // ours come from the camp, on foot
  const home = op.camp && !op.pit ? op.camp : from
  Object.keys(have).forEach(k => { for (let n = have[k]; n > 0; n--) landsSummon(s, ix, key, k, 'ours', home, at[0], at[1]) })
  if (!fight || !hook.out(op)) return
  const kinds = hook.kinds(op), aim = hook.aimAt(op) && !op.pit ? at[0] : from
  const room = Math.min(3, op.foes - g.theirs.length, landsAlive(op) - g.theirs.length)
  const out = landsSource(s, op, at[0], from)
  for (let i = 0; i < room; i++) { let k = kinds[(op.foes + i) % kinds.length]; landsSummon(s, ix, key, k, 'theirs', out, aim, 'attack') }
}
// Behind the players, at most 12 blocks from the first of them, on ground of the same height; where they fight if the players went away
function landsRear(s, op, at) {
  const p = landsNear(s, op).sort((a, b) => landsOff(a, at) - landsOff(b, at))[0]
  if (!p || landsOff(p, at) > 40) return at
  const far = Math.max(1, landsOff(p, at)), q = { x: p.x + (p.x - at.x) / far * 6, z: p.z + (p.z - at.z) / far * 6 }
  if (!fieldLoaded(s, q.x, q.z)) return at
  return Math.abs(frontHigh(frontLevel(s), Math.floor(q.x), Math.floor(q.z)) - p.y) > 4 ? { x: p.x, z: p.z } : q
}
// One captain at each post, on the side he serves. During any fight, and while soldiers are still on their way back from one,
// those not won over keep out of sight: the men of the players strike down any enemy within 28 blocks, and a captain struck
// down is no longer for sale
function landsCaptainsStand(s, ix, op) {
  const men = fieldGroup(ix, landsGroup(op, 'm')).ours
  landsPosts(op).forEach((at, i) => {
    let g = fieldGroup(ix, landsGroup(op, i)), o = op.posts[i], want = o.state == 'held' ? (op.state == 'fight' || men.some(m => landsOff(m, at) < 34) ? '' : 'theirs') : o.state == 'bought' || o.state == 'turned' ? 'ours' : ''
    let all = g.ours.concat(g.theirs), right = want ? g[want] : []
    let n = want == 'ours' ? landsShowing(op, i) : 1
    all.forEach(en => { let k = right.indexOf(en); if (k < 0 || k >= n) en.discard() })
    if (!want || right.length >= n || !fieldLoaded(s, at.x, at.z) || !fieldNear(s, at, LANDS_SHOWN).length) return
    landsSummon(s, ix, landsGroup(op, i), 'smuggler_trooper', want, { x: at.x, z: at.z + 3 }, { x: at.x, z: at.z + 3 }, 'hold')
  })
}
const landsMark = (s, p, at) => frontRun(s, `particle minecraft:end_rod ${Math.floor(at.x) + 0.5} ${frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z)) + 1.5} ${Math.floor(at.z) + 0.5} 0.2 1 0.2 0 8 force ${p.username}`)
// Behind a wall that holds: within four blocks of a cover, on the side away from the battery
const landsSafe = (op, p) => landsCovers(op).some((c, i) => landsShelter(op, i) >= 0.5 && landsOff(p, c) <= 4.5)
function landsFire(s, op, ev, near) {
  const level = frontLevel(s), at = landsAnchor(op)[0]
  const spots = ev.aimed ? near.filter(p => landsOff(p, op.site) < LANDS_RANGE).map(p => ({ x: p.x, z: p.z })).concat(op.leg ? [at] : []) : op.plan == 'feint' ? landsCovers(op) : []
  spots.forEach(q => {
    if (!fieldLoaded(s, q.x, q.z)) return
    let y = frontHigh(level, Math.floor(q.x), Math.floor(q.z))
    if (typeof hshBombard == 'function' && hshBombard(s, FRONT_DIM, q.x, y, q.z)) { q.stop = true; return }
    frontRun(s, `particle minecraft:explosion ${q.x} ${y + 1} ${q.z} 2 0.5 2 0 6 force`)
    soundAt(level, q.x, y, q.z, 'minecraft:entity.generic.explode', 'hostile', 2, 0.8)
  })
  if (ev.aimed) near.filter(p => landsOff(p, op.site) < LANDS_RANGE && !landsSafe(op, p) && !spots.some(q => q.stop && q.x == p.x && q.z == p.z)).forEach(p => {
    p.tell(TR('lnd.hit').color('red'))
    landsWounded(p)
    frontRun(s, `damage ${p.username} 8 minecraft:explosion`)
  })
  if (ev.lost) near.forEach(p => p.tell(TR('lnd.fell', ev.lost, landsLeftMen(op)).color('red')))
}
function landsBasin(s, op, near) {
  const start = landsPoint(op, LANDS_START, 0), covers = landsCovers(op)
  if (op.state == 'work' && landsMem.clock % 3 == 0) landsMeasure(s, op)
  // a look from close by, without paying a scout: the guns are only manned on the day
  if (!op.known && op.state != 'fight' && near.some(p => landsOff(p, op.site) < 25)) {
    op.looked++
    if (op.looked >= 10) { op.known = true; landsPut(s); near.forEach(p => landsFact(p, op)) }
  }
  near.forEach(p => {
    if (op.plan && landsOff(p, start) < LANDS_SHOWN) landsMark(s, p, start)
    covers.forEach(c => { if (landsOff(p, c) < LANDS_SHOWN) landsMark(s, p, c) })
  })
  if (op.state != 'fight') {
    if (covers.length) near.forEach(p => {
      let i = 0
      covers.forEach((c, k) => { if (landsOff(p, c) < landsOff(p, covers[i])) i = k })
      fieldBar(s, [p], TJ('lnd.bar.cover', 'gold', String(i + 1), String(Math.round(op.cover[i] * LANDS_WIDE)), String(LANDS_WIDE), String(Math.round(landsOff(p, covers[i])))))
    })
    return
  }
  const leg = Math.max.apply(null, [0].concat(near.map(p => Math.floor((LANDS_START + 4 - landsOff(p, op.site)) / 15))))
  landsCross(op, { near: near.length, leg: Math.min(3, leg), close: near.some(p => landsOff(p, op.site) <= 13) }, Math.random).forEach(ev => {
    if (ev.what == 'salvo') landsFire(s, op, ev, near)
    else if (ev.what == 'won') landsWon(s, op)
    else if (ev.what == 'lost') landsLost(s, op)
    else {
      if (ev.what == 'stuck') landsPull(op, near)
      near.forEach(p => p.tell(TR('lnd.fight.' + ev.what).color(ev.what == 'warn' || ev.what == 'alone' ? 'red' : 'yellow')))
      if (ev.what == 'alone') { landsWarnAlone(s, near); landsPut(s) }
    }
  })
  fieldBar(s, near, op.assault ? TJ('lnd.bar.assault', 'red', String(op.foes), String(landsLeftMen(op))) : TJ('lnd.bar.salvo', 'gold', String(op.salvo), String(landsLeftMen(op)), String(op.foes)))
}
// What the players read of a fight in Habbanya
function landsNews(op, ev) {
  if (ev.what == 'sign') return ev.posts.map(i => TR('lnd.fight.sign', landsPostName(i), op.signs[i].due - op.t).color('red'))
  if (ev.what == 'cut') return [TR('lnd.fight.cut', landsPostName(ev.post)).color('green')]
  if (ev.what == 'help') return [TR('lnd.fight.help', landsPostName(ev.post), ev.n).color('red')]
  if (ev.what == 'offer') return [TR('lnd.fight.offer', landsPostName(ev.post), LANDS_BRIBE).color('gold')]
  if (ev.what == 'proud' || ev.what == 'rallied') return [TR('lnd.fight.' + ev.what, landsPostName(ev.post)).color(ev.what == 'proud' ? 'yellow' : 'green')]
  return [TR('lnd.fight.' + ev.what).color(ev.what == 'taken' || ev.what == 'clear' ? 'green' : 'yellow')]
}
function landsErg(s, op, near) {
  if (op.phase) { landsAfter(s, op, near); return }
  const posts = landsPosts(op)
  if (op.state == 'fight') {
    landsBrawl(op, { near: near.length, hear: landsHearers(op, near), at: [0, 1, 2].filter(i => near.some(p => landsOff(p, posts[i]) <= 6)) }).forEach(ev => {
      if (ev.what == 'lost') landsLost(s, op)
      else {
        if (ev.what == 'stuck') landsPull(op, near)
        landsNews(op, ev).forEach(text => near.forEach(p => p.tell(text)))
        if (ev.what == 'offer') landsOffer(s, near)
      }
    })
    if (op.state != 'fight' || landsGet(s).ops[op.house] !== op) return
    // a column of smoke and the usual light over each signal still burning
    let lit = Object.keys(op.signs || {}).map(Number).sort((a, b) => op.signs[a].due - op.signs[b].due), level = frontLevel(s)
    lit.forEach(i => {
      let at = posts[i], x = Math.floor(at.x), z = Math.floor(at.z)
      if (!fieldLoaded(s, x, z)) return
      if (op.t % 2 == 0) frontRun(s, `particle minecraft:campfire_signal_smoke ${x + 0.5} ${frontHigh(level, x, z) + 2} ${z + 0.5} 0.2 0.5 0.2 0.02 4 force`)
      near.forEach(p => landsMark(s, p, at))
    })
    fieldBar(s, near, op.talk ? TJ('lnd.bar.parley', 'gold', String(op.talk.s), String(LANDS_HEAR)) : lit.length ? TJ('lnd.bar.signal', 'red', TO('lnd.post.' + lit[0]), String(op.signs[lit[0]].due - op.t), String(op.foes), String(landsLeftMen(op))) : TJ('lnd.bar.assault', 'red', String(op.foes), String(landsLeftMen(op))))
    return
  }
  if (!landsLeft(op) && op.state == 'work') { landsComeBack(s, op); return }
  if (near.length && op.alarm >= 2 && !landsHeld(s, op) && landsHunt(op, 'smuggler_trooper')) {
    op.hunt = { x: Math.floor(near[0].x), z: Math.floor(near[0].z) }
    landsBegun(s, op, 'lnd.go.hunt')
    return
  }
  // the last post does not wait to be attacked
  if (near.length && op.plan == 'fight' && landsLeft(op) == 1 && !landsHeld(s, op)) {
    if (landsRush(op)) {
      op.hunt = { x: Math.floor(near[0].x), z: Math.floor(near[0].z) }
      landsBegun(s, op, 'lnd.go.rush', landsPostName(op.at))
      return
    }
    if (op.rush > 0) fieldBar(s, near.filter(p => landsHere(p, op) < 0), TJ('lnd.bar.rush', 'red', String(op.rush)))
  }
  near.forEach(p => {
    let i = landsHere(p, op)
    if (i >= 0) fieldBar(s, [p], TJ(op.posts[i].state == 'held' ? 'lnd.bar.talk' : 'lnd.bar.quiet', 'gold'))
    else landsPosts(op).forEach((at, k) => { if (op.posts[k].state == 'held' && landsOff(p, at) < LANDS_SHOWN) landsMark(s, p, at) })
  })
}
// Returns true while somebody fights
function landsSecond(s, ix) {
  const d = landsGet(s)
  landsOps(s).forEach(op => {
    let near = landsNear(s, op)
    if (!op.site.firm) { if (near.length) landsFirm(s, op, near); return }
    if (near.length) { landsRaise(s, op); landsCampRaise(s, op) }
    let was = op.state, phase = op.phase
    landsHook(op).second(s, op, near)
    if (d.ops[op.house] !== op) return
    landsUpkeep(s, op, near)
    landsOwed(s, op)
    landsWarnEmpty(op, near)
    if (was != op.state || (op.state == 'fight' && op.t % 5 == 0)) landsPut(s)
    if (was == 'fight' && (op.state != 'fight' || op.phase != phase)) { let g = fieldGroup(ix, landsGroup(op, 'm')); g.theirs.forEach(en => en.discard()); g.theirs = [] }
    if (op.regroup) {
      let m = fieldGroup(ix, landsGroup(op, 'm'))
      m.ours.concat(m.theirs).forEach(en => en.discard())
      m.ours = []
      m.theirs = []
      delete op.regroup
      delete landsMem.post[op.house]
      landsPut(s)
    }
    if (!landsSeen(s, op)) return
    if (op.state == 'fight') near.forEach(p => { if (!landsIsDown(op, p)) fieldFighters(p) })
    landsHook(op).stand(s, ix, op)
    landsStand(s, ix, op)
    landsStir(s, ix, op, near)
  })
  // soldiers of an operation that is over, or whose ground nobody sees any more
  Object.keys(ix.groups).filter(k => k.indexOf('land-') == 0).forEach(k => {
    let op = d.ops[k.split('-')[1]]
    if (!op || !landsSeen(s, op)) { fieldDismiss(ix.groups[k]); if (op) delete landsMem.post[op.house] }
  })
  Object.keys(landsMem.post).forEach(h => { if (!d.ops[h]) delete landsMem.post[h] })
  return landsOps(s).some(op => op.state == 'fight' && landsNear(s, op).length > 0)
}

EntityEvents.death(e => {
  const s = e.server || e.entity.server, tags = e.entity.getTags()
  if (!s || !tags.contains('dune_field') || !tags.contains(FIELD_SESSION)) return
  let key = ''
  tags.forEach(t => { if (String(t).indexOf('dfg_land-') == 0) key = String(t).substring(4) })
  const part = key.split('-'), op = key ? landsGet(s).ops[part[1]] : null
  if (!op) return
  if (part[2] == 'm') landsHook(op).died(op, e.entity, tags.contains('dune_field_theirs'))
  if (part[2] != 'm') landsHook(op).fell(op, part[2], tags.contains('dune_field_theirs'))
  else if (tags.contains('dune_field_theirs')) op.foes = Math.max(0, op.foes - 1)
  else {
    let i = op.men.indexOf(String(e.entity.type).replace('dune_creatures:', ''))
    if (i >= 0) {
      op.men.splice(i, 1)
      if (landsFed(op)) op.lost = (op.lost || 0) + 1
    }
  }
  landsPut(s)
})
// The captains speak, and the barrel under the flag shows the card
const landsLater = (e, fn) => {
  const s = e.server, name = String(e.player.username)
  if (String(e.hand) == 'MAIN_HAND') s.scheduleInTicks(1, () => { let p = playerNamed(s, name); if (p) fn(s, p) })
  e.cancel()
}
ItemEvents.entityInteracted(e => {
  if (!e.target || !e.server || !e.target.getTags().contains('dune_field')) return
  let mine = false
  e.target.getTags().forEach(t => { if (/^dfg_land-.*-\d$/.test(String(t))) mine = true })
  if (mine) { let op = landsMine(e.server, e.player); landsLater(e, (op && landsHook(op).talk) || landsTalk) }
})
BlockEvents.rightClicked('minecraft:barrel', e => {
  if (!e.server || !e.player || !landsBlock(e.server, e.block)) return
  // while a captain is ready to talk, his barrel is the way to answer without opening the chat
  const op = landsMine(e.server, e.player)
  landsLater(e, (op && landsHook(op).barrel(op)) || landsCard)
})
BlockEvents.broken(e => { if (e.server && landsBlock(e.server, e.block)) e.cancel() })
PlayerEvents.loggedIn(e => {
  const s = e.server, name = String(e.player.username)
  s.scheduleInTicks(240, () => {
    let p = playerNamed(s, name)
    if (p && (landsMine(s, p) || landsTold(landsGet(s), getFaction(p)).length)) p.tell(TR('csl.lands').color('gold')) // dune_counsel.js
  })
})

// ---------- commands ----------
// The lot 'lands' (dune_lots_engine.js) opens them; an operator: /dune_lands on|off
function landsLive(s) { return s.persistentData.getBoolean('dune_lands_on') == true }
function landsGate(s, p, fn) {
  // an operation already begun can always be finished
  if (landsLive(s) || landsMine(s, p)) fn(s, p)
  else p.tell(TR('front.closed').color('gray'))
}
// For the operators. go: to the ground; cover: full walls in the figures only; fact: tells the hidden fact;
// alarm: hunters; win, lose; day: one war day for the leaders' answers only
function landsTest(s, p, what) {
  const d = landsGet(s), op = landsMine(s, p), st = warGet(s)
  if (what == 'day') {
    Object.keys(d.answers).forEach(k => { d.answers[k].day = st.day })
    landsDawn(s, st)
    return
  }
  if (!op) { landsNo(p, 'none'); return }
  if (what == 'go') {
    let at = landsHook(op).start(op)
    s.runCommandSilent(`execute in ${FRONT_DIM} run spreadplayers ${Math.floor(at.x)} ${Math.floor(at.z)} 0 2 false ${p.username}`)
  }
  if (what == 'cover') { op.cover = [1, 1, 1]; op.hired = false; op.staged = true }
  if (what == 'fact') { op.known = true; landsFact(p, op) }
  landsHook(op).test(s, op, what)
  if (!op.plan && (what == 'win' || what == 'lose')) { landsNo(p, 'plan'); return }
  if (what == 'win') { landsWon(s, op); return }
  if (what == 'lose') { landsLost(s, op); return }
  landsPut(s)
}
ServerEvents.commandRegistry(e => {
  const C = e.commands
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => landsGate(p.server, p, fn))
    return 1
  }
  let root = C.literal('dune_lands').executes(later(landsCard)), open = C.literal('open'), plan = C.literal('plan'), look = C.literal('look'), answer = C.literal('answer')
  Object.keys(LANDS_RULES).forEach(land => {
    open = open.then(C.literal(land).executes(later((s, p) => landsStart(s, p, land))))
    answer = answer.then(C.literal(land).executes(later((s, p) => landsAnswer(s, p, land))))
  })
  Object.keys(LANDS_RULES).reduce((a, land) => a.concat(LANDS_RULES[land].plans), []).forEach(k => { plan = plan.then(C.literal(k).executes(later((s, p) => landsPlan(s, p, k)))); look = look.then(C.literal(k).executes(later((s, p) => landsLook(s, p, k)))) })
  root = root.then(open).then(plan).then(look).then(answer)
  Array.from([['table', landsTable], ['launch', landsGo], ['reinforce', landsReinforce], ['hire', landsDig], ['scout', landsScout], ['stock', landsFill], ['stop', landsStop], ['talk', landsTalk], ['rally', landsRally], ['retreat', landsFallBack],
    ['pay', (s, p) => landsDeal(s, p, 'pay')], ['give', (s, p) => landsDeal(s, p, 'give')], ['attack', landsStorm],
    ['plans', (s, p) => { let op = landsMine(s, p); if (op && op.state != 'fight') landsPlans(s, p, op); else landsCard(s, p) }]]).forEach(q => {
    root = root.then(C.literal(q[0]).executes(later(q[1])))
  })
  Object.keys(LANDS_HOOKS).forEach(land => Object.keys(LANDS_HOOKS[land].commands).forEach(k => {
    root = root.then(C.literal(k).executes(later(LANDS_HOOKS[land].commands[k])))
  }))
  Array.from(['go', 'cover', 'fact', 'alarm', 'win', 'lose', 'day']).forEach(what => {
    root = root.then(C.literal(what).requires(x => x.hasPermission(2)).executes(later((s, p) => landsTest(s, p, what))))
  })
  Array.from(['on', 'off']).forEach(what => {
    root = root.then(C.literal(what).requires(x => x.hasPermission(2)).executes(c => {
      c.source.server.persistentData.putBoolean('dune_lands_on', what == 'on')
      c.source.sendSuccess(TR('lnd.switch.' + what), true)
      return 1
    }))
  })
  e.register(root)
})
