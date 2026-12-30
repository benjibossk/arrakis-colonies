// The halls of the museum: each closed file leaves named sherds. A covered room that shows all the sherds of one
// world in item frames gives a short story and one small gift. One gift at a time; nothing is ever taken.
// Tested by tools/test_dig_worlds.js.

const DMU_KEY = 'dune_dig_museum'
const DmuData = Java.loadClass('net.minecraft.core.component.DataComponents')
const DMU_GIFT = 1200            // seconds: 20 minutes
const DMU_REACH = 8              // blocks around the visitor that make the room
const DMU_WAIT = 72000           // ticks before a sherd that was lost can be claimed again
// world -> pieces: [id, sherd]. site: the Arrakis file that leaves it; on the other worlds a closed file leaves all three
const DMU_HALLS = {
  arrakis: { effect: 'minecraft:luck', pieces: [['camp', 'miner'], ['station', 'brewer'], ['cliff', 'sheaf'], ['shrine', 'mourner'], ['yard', 'prize']],
    sites: ['zensunni_camp', 'station', 'cliff', 'shrine', 'yard'] },
  caladan: { effect: 'minecraft:dolphins_grace', pieces: [['reed', 'angler'], ['bull', 'skull'], ['terrace', 'plenty']] },
  giedi: { effect: 'minecraft:haste', pieces: [['ledger', 'burn'], ['chain', 'blade'], ['furnace', 'danger']] },
  kaitain: { effect: 'minecraft:hero_of_the_village', pieces: [['seal', 'heart'], ['fan', 'arms_up'], ['step', 'friend']] },
  salusa: { effect: 'minecraft:resistance', pieces: [['tooth', 'howl'], ['number', 'shelter'], ['banner', 'explorer']] }
}
let dmuData = null, dmuServer = null
function dmuLoad(s) {
  if (dmuData == null || dmuServer !== s) {
    try { dmuData = JSON.parse(String(longLoad(s.persistentData, DMU_KEY)) || '{}') } catch (err) { dmuData = {} }
    dmuServer = s
    if (!dmuData.told) dmuData.told = {}
    if (!dmuData.claimed) dmuData.claimed = {}
    if (!dmuData.gift) dmuData.gift = {}
  }
  return dmuData
}
function dmuSave(s) { longSave(s.persistentData, DMU_KEY, JSON.stringify(dmuData)) }
// the sherd of the museum that this stack is, or ''
function dmuId(stack) {
  if (!stack || stack.isEmpty()) return ''
  const data = stack.get(DmuData.CUSTOM_DATA)
  return data == null ? '' : String(data.copyTag().getString('dune_find'))
}
// the pieces that closed files have earned: ['arrakis.camp', 'caladan.reed']
function dmuEarnedList(s) {
  const out = [], dig = digLoad(s), far = typeof dgwLoad == 'function' ? dgwLoad(s) : { done: {} }
  Object.keys(DMU_HALLS).forEach(world => {
    const hall = DMU_HALLS[world]
    hall.pieces.forEach((q, i) => {
      if (hall.sites ? (dig.done[hall.sites[i]] || 0) > 0 : (far.done[world] || 0) > 0) out.push(world + '.' + q[0])
    })
  })
  return out
}
const dmuSherd = id => { const part = id.split('.'); return DMU_HALLS[part[0]].pieces.filter(q => q[0] == part[1])[0][1] }
function dmuGive(s, p, id) {
  s.runCommandSilent(`give ${p.username} minecraft:${dmuSherd(id)}_pottery_sherd[minecraft:custom_data={dune_find:"${id}"},minecraft:custom_name='{"translate":"dune.dgw.find.${id}","italic":false,"color":"gold"}'] 1`)
}
function dmuCarried(p) {
  const out = [], inv = p.getInventory()
  for (let i = 0; i < inv.getContainerSize(); i++) { let id = dmuId(inv.getItem(i)); if (id) out.push(id) }
  return out
}
// every earned sherd that this player does not carry and has not claimed lately
function dmuClaim(s, p) {
  const data = dmuLoad(s), name = String(p.username), had = data.claimed[name] || (data.claimed[name] = {}), mine = dmuCarried(p), now = Number(s.overworld().time)
  const due = dmuEarnedList(s).filter(id => mine.indexOf(id) < 0 && (had[id] === undefined || now - had[id] >= DMU_WAIT))
  due.forEach(id => { had[id] = now; dmuGive(s, p, id) })
  dmuSave(s)
  p.tell(due.length ? TR('dgw.museum.claimed', due.length).color('green') : TR('dgw.museum.nothing').color('gray'))
}
function dmuEarned(s, names, site) {
  names.forEach(n => { const p = playerNamed(s, n); if (p) p.tell(TR('dgw.museum.earned').color('aqua')) })
}
// the ids shown in frames under a roof around the player
function dmuShown(p) {
  const out = []
  p.level.getEntities().forEach(en => {
    const type = String(en.type)
    if (type != 'minecraft:item_frame' && type != 'minecraft:glow_item_frame') return
    if (Math.abs(en.x - p.x) > DMU_REACH || Math.abs(en.z - p.z) > DMU_REACH || Math.abs(en.y - p.y) > 4) return
    // a roof: something solid over the frame, glass too
    if (Number(p.level.getHeight($Hauteur.MOTION_BLOCKING_NO_LEAVES, Math.floor(en.x), Math.floor(en.z))) <= Math.floor(en.y) + 1) return
    const id = dmuId(en.getItem())
    if (id) out.push(id)
  })
  return out
}
function dmuVisit(s, p) {
  const data = dmuLoad(s), name = String(p.username), shown = dmuShown(p), now = Number(s.overworld().time)
  dvPick(s, p, [['csl.do.museum', '/dune_museum claim']])
  const world = Object.keys(DMU_HALLS).filter(w => DMU_HALLS[w].pieces.every(q => shown.indexOf(w + '.' + q[0]) >= 0) === true)
  if (!world.length) {
    // the hall that is closest to whole is the one that is named
    let best = Object.keys(DMU_HALLS).map(w => ({ w: w, n: DMU_HALLS[w].pieces.filter(q => shown.indexOf(w + '.' + q[0]) >= 0).length })).sort((a, b) => b.n - a.n)[0]
    p.tell(best.n ? TR('dgw.museum.partial', TR('dgw.museum.hall.' + best.w), best.n, DMU_HALLS[best.w].pieces.length).color('yellow') : TR('dgw.museum.empty').color('gray'))
    return
  }
  // a room with several whole halls: the one not yet told comes first
  const told = data.told[name] || (data.told[name] = [])
  const pick = world.filter(w => told.indexOf(w) < 0)[0] || world[0]
  if (told.indexOf(pick) < 0) {
    told.push(pick)
    p.tell(TR('dgw.museum.story.' + pick).color('gold'))
  }
  const gift = data.gift[name]
  if (gift && now < gift.until && now >= gift.until - DMU_GIFT * 20) {
    p.tell(TR('dgw.museum.still', TR('dgw.museum.hall.' + gift.world), Math.ceil((gift.until - now) / 1200)).color('gray'))
  } else {
    data.gift[name] = { world: pick, until: now + DMU_GIFT * 20 }
    s.runCommandSilent(`effect give ${p.username} ${DMU_HALLS[pick].effect} ${DMU_GIFT} 0 true`)
    p.tell(TR('dgw.museum.gift', TR('dgw.museum.hall.' + pick)).color('green'))
  }
  dmuSave(s)
}
// death takes the effect away: the hall can give it again
function dmuDeath(s, en) {
  if (!en.isPlayer()) return
  const data = dmuLoad(s), name = String(en.username)
  if (!data.gift[name]) return
  delete data.gift[name]
  dmuSave(s)
}

EntityEvents.death(e => dmuDeath(e.server, e.entity))
ServerEvents.commandRegistry(e => {
  let C = e.commands
  let later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  e.register(C.literal('dune_museum').executes(later(dmuVisit))
    .then(C.literal('claim').executes(later(dmuClaim))))
})
