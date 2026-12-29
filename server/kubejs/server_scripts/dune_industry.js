// Three industries, in the game: the places of the raw goods, the workshops of the town, the two buyers and the proofs.
// Rules and recipes in dune_industry_engine.js. Saved in persistentData 'dune_industry' { open, runs, paid, sold, trash, num }.
// The recipes are always open; the places and the commands are closed until an operator writes /dune_industry on.
// Blocks go in the air only, on natural ground that is nobody's, are noted, and are taken back; one no longer ours is left alone.

const IColonyManagerInd = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const IND_KINDS = ['stravidium', 'creosote', 'vine']
const IND_GROUND = /sand|stone|gravel|dirt|grass_block|terracotta|basalt|tuff|andesite|granite|diorite|podzol|deepslate|concrete_powder/
// where the six blocks of a place may stand, from its middle: the first six that fit are taken
const IND_SPOTS = [[0, 0], [4, 2], [-3, 4], [2, -4], [-4, -2], [6, -1], [-1, 7], [-7, 1], [3, 6], [1, -7], [7, 4], [-6, 5], [-5, -6], [5, -6], [8, 0], [0, 9]]
// keys: our blocks, rebuilt after each save; work: a place to build or a block to take back (null: not known yet)
const indMem = { keys: null, work: null }

// "between two storms": the vine is not cut under a thunderstorm. Salusa has no sky of its own, it wears the server's
// weather (so it thunders there during a Coriolis storm of Arrakis too). 0: it may be cut; else the minutes left.
const IndRules = Java.loadClass('net.minecraft.world.level.GameRules')
function indStormLeft(s, dim) {
  if (!s.getLevel(dim).isThundering()) return 0
  // a weather held still would never pass: nobody is made to wait for it
  if (!s.overworld().getGameRules().getBoolean(IndRules.RULE_WEATHER_CYCLE)) return 0
  let sky = s.overworld().getLevelData()
  // the last seconds, the sky still dark: the counters already run towards the next storm
  if (!sky.isThundering() || !sky.isRaining()) return 1
  return Math.max(1, Math.ceil(Math.min(sky.getThunderTime(), sky.getRainTime()) / 1200))
}
// true: a storm holds the harvest of this place, and it has been said
function indStorm(s, p, run) {
  let left = run.kind == 'vine' ? indStormLeft(s, run.dim) : 0
  if (left) p.tell(TR('stc.storm', String(left)).color('yellow'))
  return left > 0
}

function indLoad(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_industry')) || 'null') } catch (err) { console.error('[dune] the industries could not be read: ' + err) }
  return Object.assign({ open: false, runs: [], paid: {}, sold: {}, trash: [], num: 0 }, st || {})
}
function indSave(s, st) {
  s.persistentData.putString('dune_industry', JSON.stringify(st))
  indMem.keys = null
  indMem.work = st.trash.length > 0 || st.runs.some(r => !r.built)
}
const indUid = p => String(p.uuid)
const indKey = (dim, x, y, z) => dim + ' ' + x + ' ' + y + ' ' + z
function indKeys(s) {
  if (indMem.keys === null) {
    let keys = {}
    indLoad(s).runs.forEach(r => r.marks.forEach(m => { keys[indKey(m[0], m[1], m[2], m[3])] = r.num }))
    indMem.keys = keys
  }
  return indMem.keys
}
const indRunOf = (st, p) => st.runs.find(r => r.m.indexOf(indUid(p)) >= 0)
const indWay = (p, x, z) => ['north', 'east', 'south', 'west'][((Math.round(Math.atan2(x - p.x, p.z - z) / (Math.PI / 2)) % 4) + 4) % 4]
const indNo = (p, why) => p.tell(TR('ind.no.' + why).color('red'))
const indName = id => Text.translate((IND_BLOCKS.indexOf(id) >= 0 ? 'block.' : 'item.') + id.replace(':', '.'))
const IND_BLOCKS = ['dune:ind_stravidium_rock', 'dune:ind_creosote', 'dune:ind_vine']

function indPay(s, p, n) {
  if (n > 0) s.runCommandSilent(`give ${p.username} dune:solari ${n}`)
  p.tell(TR('ind.pay', String(n)).color('gold'))
}

// ---------- the places ----------
// false: the chunk is away, left for later
function indTake(s, m) {
  if (!opsLoaded(s, { dim: m[0], x: m[1], z: m[3] })) return false
  if (opsBlockId(s, m[0], m[1], m[2], m[3]) == m[4]) opsCmd(s, m[0], `setblock ${m[1]} ${m[2]} ${m[3]} minecraft:air`)
  return true
}
// the guards still standing around a place. Looked for on a blow or a look at the card only, never each tick.
function indGuardsLeft(s, run) {
  let left = []
  s.getLevel(run.dim).getEntities().forEach(en => {
    if (en.getTags().contains('ind' + run.num) != true || !en.isAlive()) return
    // one that has wandered off no longer guards anything
    if (Math.hypot(en.x - run.x, en.z - run.z) > IND.near) en.discard()
    else left.push(en)
  })
  return left.length
}
function indStop(s, st, run) {
  st.runs = st.runs.filter(x => x !== run)
  run.marks.forEach(m => { if (!indTake(s, m)) st.trash.push(m) })
  if (!run.built) return
  let gone = []
  s.getLevel(run.dim).getEntities().forEach(en => { if (en.getTags().contains('ind' + run.num) == true) gone.push(en) })
  gone.forEach(en => en.discard())
}
// six free spots on natural ground around the middle, nearly level: [[x, y, z]] or null
function indSite(s, run) {
  let level = s.getLevel(run.dim), towns = crsTowns(s, run.dim), found = [], low = 999, high = -999
  for (let i = 0; i < IND_SPOTS.length && found.length < IND.sources; i++) {
    let x = run.x + IND_SPOTS[i][0], z = run.z + IND_SPOTS[i][1]
    if (!opsLoaded(s, { dim: run.dim, x: x, z: z })) continue
    let y = Number(level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z))
    if (!IND_GROUND.test(String(level.getBlock(x, y - 1, z).id)) || CRS_AIR.indexOf(String(level.getBlock(x, y, z).id)) < 0) continue
    if (Math.max(high, y) - Math.min(low, y) > 3 || !crsFree(s, run.dim, x, z, towns)) continue
    low = Math.min(low, y); high = Math.max(high, y)
    found.push([x, y, z])
  }
  return found.length >= IND.sources ? found : null
}
function indBuild(s, st, run, near) {
  let spots = indSite(s, run)
  if (!spots) {
    // bad ground or somebody's: the place is a little further, and it is said
    run.tries = (run.tries || 0) + 1
    if (run.tries % 3 != 0) return
    run.x += 40; run.z += 24
    near.forEach(q => q.tell(TR('ind.moved', TR('ind.way.' + indWay(q, run.x, run.z)), String(Math.round(Math.hypot(run.x - q.x, run.z - q.z)))).color('yellow')))
    return
  }
  let src = IND_SOURCES[run.kind]
  spots.forEach(at => {
    opsCmd(s, run.dim, `setblock ${at[0]} ${at[1]} ${at[2]} ${src.block} keep`)
    run.marks.push([run.dim, at[0], at[1], at[2], src.block])
  })
  run.built = true
  run.y = spots[0][1]
  // saved before the guards arrive: they are looked up as they join the world
  indSave(s, st)
  let n = indGuards(run.m.length)
  for (let i = 0; i < n; i++) {
    let a = i * Math.PI * 2 / n, x = Math.floor(run.x + 6 * Math.cos(a)), z = Math.floor(run.z + 6 * Math.sin(a))
    let y = opsLoaded(s, { dim: run.dim, x: x, z: z }) ? Number(s.getLevel(run.dim).getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z)) : run.y
    opsCmd(s, run.dim, `summon minecolonies:camppirate ${x + 0.5} ${y} ${z + 0.5} ` +
      `{CustomName:'{"translate":"dune.ind.guard","color":"dark_red","insertion":"dune:harkonnen/knight"}',CustomNameVisible:1b,Tags:["ind_guard","ind${run.num}"],PersistenceRequired:1b,DeathLootTable:"minecraft:empty",` +
      `HandItems:[{id:"dune:lame_harkonnen",count:1},{}],HandDropChances:[0f,0f],Health:30f,attributes:[${attribut('minecraft:generic.max_health', 30)},${attribut('minecraft:generic.armor', 8)},${attribut('minecolonies:mc_mob_damage', 6)}]}`)
  }
  near.forEach(q => { q.tell(TR('ind.found.' + run.kind, String(n)).color('gold')); indStorm(s, q, run) })
}
// the guards are gone: the place is secured, and each of the party is paid once for this kind of place
function indSecure(s, st, run) {
  if (run.secured) return
  run.secured = true
  joueurs(s).filter(q => run.m.indexOf(indUid(q)) >= 0).forEach(q => {
    let paid = st.paid[indUid(q)] || (st.paid[indUid(q)] = {})
    q.tell(TR('ind.secured').color('green'))
    if (paid['site_' + run.kind]) return
    paid['site_' + run.kind] = 1
    indPay(s, q, run.test ? 0 : IND.pay)
  })
}
function indSeek(s, p, kind, test) {
  let st = indLoad(s), src = IND_SOURCES[kind]
  if (!st.open && !test) return indNo(p, 'closed')
  if (indRunOf(st, p)) return indNo(p, 'busy')
  if (String(p.level.dimension) != src.dim) return indNo(p, 'world.' + kind)
  let a = Math.random() * Math.PI * 2, d = test ? 12 : IND.from + Math.random() * (IND.to - IND.from)
  st.num += 1
  let team = joueurs(s).filter(q => indUid(q) != indUid(p) && !indRunOf(st, q) && String(q.level.dimension) == src.dim && Math.hypot(q.x - p.x, q.z - p.z) <= 16)
  let run = { num: st.num, m: [indUid(p)].concat(team.map(indUid)), kind: kind, dim: src.dim, x: Math.floor(p.x + d * Math.cos(a)), z: Math.floor(p.z + d * Math.sin(a)), marks: [], built: false, secured: false, test: test }
  st.runs.push(run)
  indSave(s, st)
  p.tell(TR('ind.seek.' + kind, TR('ind.way.' + indWay(p, run.x, run.z)), String(Math.round(Math.hypot(run.x - p.x, run.z - p.z)))).color('gold'))
}
// a blow on one of our blocks. false: refused
function indHarvest(s, p, key) {
  let st = indLoad(s), run = st.runs.find(r => r.num == indKeys(s)[key])
  if (!run) return true
  if (run.m.indexOf(indUid(p)) < 0) { opsHandsOff(p, 'ind.no.yours'); return false }
  if (!run.secured && indGuardsLeft(s, run) > 0) { opsHandsOff(p, 'ind.no.guards'); return false }
  if (indStorm(s, p, run)) return false
  let src = IND_SOURCES[run.kind]
  if (src.shears && String(p.mainHandItem.id) != 'minecraft:shears') { opsHandsOff(p, 'ind.no.shears'); return false }
  indSecure(s, st, run)
  run.marks = run.marks.filter(m => indKey(m[0], m[1], m[2], m[3]) != key)
  s.runCommandSilent(`give ${p.username} ${src.raw} ${IND.give}`)
  if (!run.marks.length) { indStop(s, st, run); p.tell(TR('ind.done').color('green')) }
  indSave(s, st)
  return true
}

// ---------- the town, the buyers, the proofs ----------
// the colony one stands in, if one of its managers; null otherwise
function indTown(p) {
  let c = IColonyManagerInd.getInstance().getColonyByPosFromWorld(p.level, p.blockPosition())
  return c && c.getPermissions().getRank(p.uuid).isColonyManager() ? c : null
}
function indHut(c, hut) {
  let found = false
  c.getServerBuildingManager().getBuildings().values().forEach(b => { if (String(b.getBuildingType().getRegistryName().getPath()) == hut && b.getBuildingLevel() >= 1) found = true })
  return found
}
const indHouse = p => IND_HOUSES.indexOf(String(getFaction(p))) >= 0 ? String(getFaction(p)) : 'atreides'
function indWorkshop(s, p, key) {
  let st = indLoad(s), w = IND_WORKSHOPS[key]
  if (!st.open) return indNo(p, 'closed')
  let town = indTown(p)
  if (!town) return indNo(p, 'town')
  if (!indHut(town, w.hut)) return indNo(p, 'hut.' + key)
  let n = Math.min(IND.rework, dvCount(p, w.from), w.tool ? dvCount(p, w.tool) : IND.rework), to = w.to.replace('{house}', indHouse(p))
  if (n < 1) return p.tell(TR('ind.need.' + key).color('red'))
  dvTake(p, w.from, n)
  if (w.tool) dvTake(p, w.tool, n)
  s.runCommandSilent(`give ${p.username} ${to} ${n}`)
  p.tell(TR('ind.worked.' + key, String(n)).color('green'))
}
function indSell(s, p, who) {
  let st = indLoad(s), b = IND_BUYERS[who], house = indHouse(p), day = Math.floor(Number(s.overworld().time) / 24000)
  if (!st.open) return indNo(p, 'closed')
  if (who == 'fremen' ? String(p.level.dimension) != 'dune:arrakis' : !indTown(p)) return indNo(p, who == 'fremen' ? 'desert' : 'town')
  let sold = st.sold[indUid(p)] || (st.sold[indUid(p)] = {})
  if (sold[who] === day) return indNo(p, 'tomorrow')
  let short = indShort(b.asks, house, id => dvCount(p, id))
  if (short) return p.tell(TR('ind.short', String(short[1]), indName(short[0])).color('red'))
  b.asks.forEach(a => dvTake(p, a[0].replace('{house}', house), a[1]))
  sold[who] = day
  indSave(s, st)
  indPay(s, p, b.pay)
}
function indProve(s, p, chain) {
  let st = indLoad(s)
  if (!st.open) return indNo(p, 'closed')
  let paid = st.paid[indUid(p)] || (st.paid[indUid(p)] = {})
  if (paid['proof_' + chain]) return indNo(p, 'proven')
  let short = indShort(IND_PROOFS[chain], '', id => dvCount(p, id))
  if (short) return p.tell(TR('ind.short', String(short[1]), indName(short[0])).color('red'))
  IND_PROOFS[chain].forEach(a => dvTake(p, a[0], a[1]))
  paid['proof_' + chain] = 1
  indSave(s, st)
  p.tell(TR('ind.proven.' + chain).color('gold'))
  indPay(s, p, IND.proofPay)
  if (typeof eraDeed == 'function') eraDeed(s, 'industry')
}
// more of a raw good whose place one has secured once: the Guild brings it, for solari
function indOrder(s, p, kind) {
  let st = indLoad(s), src = IND_SOURCES[kind]
  if (!st.open) return indNo(p, 'closed')
  if (!(st.paid[indUid(p)] || {})['site_' + kind]) return indNo(p, 'unknown')
  if (dvCount(p, 'dune:solari') < src.cost) return p.tell(TR('ind.short', String(src.cost), Text.translate('item.dune.solari')).color('red'))
  dvTake(p, 'dune:solari', src.cost)
  s.runCommandSilent(`give ${p.username} ${src.raw} ${IND.lot}`)
  p.tell(TR('ind.ordered', String(IND.lot), indName(src.raw)).color('green'))
}

// ---------- the card ----------
function indButtons(s, p, parts) {
  let row = []
  parts.forEach(b => row.push(b, ' '))
  dvTellraw(s, p, row)
}
function indCard(s, p) {
  let st = indLoad(s), run = indRunOf(st, p)
  if (!st.open && !run) return indNo(p, 'closed')
  p.tell(TR('ind.intro').color('gold'))
  ;['plasteel', 'fibre', 'wire'].forEach(k => p.tell(TR('ind.how.' + k).color('gray')))
  if (run) {
    if (run.built && !run.secured && String(p.level.dimension) == run.dim && Math.hypot(p.x - run.x, p.z - run.z) <= IND.near && indGuardsLeft(s, run) == 0) { indSecure(s, st, run); indSave(s, st) }
    p.tell(TR('ind.current.' + run.kind, TR('ind.way.' + indWay(p, run.x, run.z)), String(Math.round(Math.hypot(run.x - p.x, run.z - p.z)))).color('white'))
    if (run.built) indStorm(s, p, run)
    indButtons(s, p, [dvButton('ind.button.drop', 'red', '/dune_industry drop')])
  } else indButtons(s, p, IND_KINDS.map(k => dvButton('ind.button.seek.' + k, 'aqua', '/dune_industry seek ' + k)))
  let known = st.paid[indUid(p)] || {}
  let orders = IND_KINDS.filter(k => known['site_' + k]).map(k => dvButton('ind.button.order.' + k, 'yellow', '/dune_industry order ' + k))
  if (orders.length) indButtons(s, p, orders)
  indButtons(s, p, Object.keys(IND_WORKSHOPS).map(k => dvButton('ind.button.work.' + k, 'green', '/dune_industry workshop ' + k)))
  indButtons(s, p, Object.keys(IND_BUYERS).map(k => dvButton('ind.button.sell.' + k, 'green', '/dune_industry sell ' + k)))
  let proofs = Object.keys(IND_PROOFS).filter(k => !known['proof_' + k]).map(k => dvButton('ind.button.prove.' + k, 'light_purple', '/dune_industry prove ' + k))
  if (proofs.length) indButtons(s, p, proofs)
}
function indDrop(s, p) {
  let st = indLoad(s), run = indRunOf(st, p)
  if (!run) return indCard(s, p)
  indStop(s, st, run)
  indSave(s, st)
  p.tell(TR('ind.dropped').color('gray'))
}
function indSwitch(s, p, open) {
  let st = indLoad(s)
  st.open = open
  if (!open) st.runs.slice().forEach(run => indStop(s, st, run))
  indSave(s, st)
  p.tell(TR(open ? 'ind.on' : 'ind.off').color('gray'))
}

// ---------- events ----------
BlockEvents.broken(e => {
  if (!e.player || !e.server) return
  let b = e.block, key = indKey(String(e.level.dimension), b.x, b.y, b.z)
  if (indKeys(e.server)[key] === undefined) return
  if (!indHarvest(e.server, e.player, key)) e.cancel()
})
// (the type is written out: dune_duel.js, which names it, loads after this script)
EntityEvents.death('minecolonies:camppirate', e => {
  let tags = e.entity.getTags()
  if (tags.contains('ind_guard') != true) return
  let s = e.server, num = indLoad(s).runs.filter(r => tags.contains('ind' + r.num) == true).map(r => r.num)[0]
  if (num === undefined) return
  s.scheduleInTicks(1, () => {
    let st = indLoad(s), run = st.runs.find(r => r.num == num)
    // guards asleep in an unloaded chunk are not down: the card, asked on the spot, looks again
    if (run && !run.secured && opsLoaded(s, { dim: run.dim, x: run.x, z: run.z }) && indGuardsLeft(s, run) == 0) { indSecure(s, st, run); indSave(s, st) }
  })
})
// a guard whose place is gone, loaded again later, does not come back
EntityEvents.spawned('minecolonies:camppirate', e => {
  let tags = e.entity.getTags()
  if (tags.contains('ind_guard') == true && !indLoad(e.server).runs.some(r => tags.contains('ind' + r.num) == true)) e.cancel()
})
ServerEvents.tick(e => {
  let s = e.server
  if (s.tickCount % 20 != 0 || indMem.work === false) return
  let st = indLoad(s), moved = false, before = st.trash.length
  st.trash = st.trash.filter(m => !indTake(s, m))
  moved = st.trash.length != before
  st.runs.filter(r => !r.built).forEach(run => {
    let near = joueurs(s).filter(q => run.m.indexOf(indUid(q)) >= 0 && String(q.level.dimension) == run.dim && Math.hypot(q.x - run.x, q.z - run.z) <= IND.near)
    if (!near.length || !opsLoaded(s, { dim: run.dim, x: run.x, z: run.z })) return
    indBuild(s, st, run, near)
    moved = true
  })
  if (moved) indSave(s, st)
  else indMem.work = st.trash.length > 0 || st.runs.some(r => !r.built)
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
  e.register(C.literal('dune_industry').executes(later(indCard))
    .then(each('seek', IND_KINDS, (s, p, k) => indSeek(s, p, k, false)))
    .then(each('order', IND_KINDS, indOrder))
    .then(each('workshop', Object.keys(IND_WORKSHOPS), indWorkshop))
    .then(each('sell', Object.keys(IND_BUYERS), indSell))
    .then(each('prove', Object.keys(IND_PROOFS), indProve))
    .then(C.literal('drop').executes(later(indDrop)))
    .then(C.literal('on').requires(op).executes(later((s, p) => indSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => indSwitch(s, p, false))))
    // for the tests: a place 12 blocks away, which pays nothing
    .then(each('here', IND_KINDS, (s, p, k) => indSeek(s, p, k, true)).requires(op))
    .then(C.literal('reset').requires(op).executes(later((s, p) => {
      let st = indLoad(s)
      st.runs.slice().forEach(run => indStop(s, st, run))
      st.paid = {}; st.sold = {}
      indSave(s, st)
      p.tell(TR('ind.reset').color('gray'))
    }))))
})
