// The war table: the player asks the officer or chief of their side, and the map of the war opens (dune_ui).
// Rules: dune_warmap_engine.js. A player whose dune_ui is older reads the same in words.
// Closed until its trial (lot 'warmap' of dune_lots_engine.js); for an operator: /dune_warmap on|off
const WARMAP_KEY = 'dune_warmap_on', WARMAP_SEEN = 'dune_map_seen'
let WarMapJava = null
try { WarMapJava = Java.loadClass('fr.dune.ui.WarMap') } catch (err) { console.warn('[dune] dune_ui jar older than the pack: the war table speaks in words') }

const warmapLive = s => s.persistentData.getBoolean(WARMAP_KEY) == true
const warmapNear = p => !!WARMAP_CHIEFS[getFaction(p)] && smugNear(p, WARMAP_CHIEFS[getFaction(p)])
function warmapLast(p) {
  try { return JSON.parse(String(p.persistentData.getString(WARMAP_SEEN) || '') || 'null') } catch (err) { return null }
}
// The operations on the lands of this side (dune_lands.js), only as far as they are open
function warmapOps(s, p, st) {
  const ops = { mine: '', open: [] }, house = getFaction(p)
  const op = landsMine(s, p)
  if (op) ops.mine = op.land
  else if (landsLive(s)) Object.keys(LANDS_RULES).forEach(l => {
    if (!landsClosed(landsGet(s), st, house, l) && !(frontLive(st) && st.front.land == l)) ops.open.push(l)
  })
  return ops
}
function warmapShow(s, p) {
  if (!warmapLive(s)) return
  if (!warmapNear(p)) { p.tell(TR('map.far').color('gray')); return }
  const st = warGet(s), mine = getFaction(p), seen = warmapLast(p), o = st.orders[mine]
  const order = o && o.kind == 'strike' && warToday(p, st) == '' ? o.foe : ''
  const data = warmapData(st, mine, seen, warMarket(st), warmapOps(s, p, st), order, dvKeyOfDim(p.level.dimension))
  data.worlds = WAR_HOMES
  if (!WarMapJava || !WarMapJava.send(p, JSON.stringify(data))) warmapTell(s, p, data)
  p.persistentData.putString(WARMAP_SEEN, JSON.stringify(warmapSeen(st)))
}
// In words: who holds what (dune_war.js), then what changed and where the fight is
function warmapTell(s, p, data) {
  warWorlds(s, p)
  data.lands.filter(l => l.change).forEach(l =>
    p.tell(TR('map.change.' + l.change, TR('war.land.' + l.id), warHouse(l.was), warHouse(l.owner)).color(l.change == 'loss' ? 'red' : l.change == 'gain' ? 'green' : 'gray')))
  const f = data.front
  if (f) p.tell(TR('map.front', warHouse(f.house), TR('war.land.' + f.land), warHouse(f.foe), f.left).color('gold'))
}

ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || String(e.target.type) != 'easy_npc:humanoid' || p.isCrouching() || !p.mainHandItem.isEmpty()) return
  const who = WARMAP_CHIEFS[getFaction(p)]
  if (!who || !warmapLive(s) || !e.target.tags.contains('dune_npc_' + who)) return
  // the window of dune-ui closes 3 ticks after the last words: later than that, the table gets a window of its own
  s.scheduleInTicks(1, () => dvTellraw(s, p, [TO('map.table'), ' ', dvButton('map.button', 'gold', '/dune_warmap')]))
})

ServerEvents.commandRegistry(e => {
  const C = e.commands
  const turn = on => c => {
    c.source.server.persistentData.putBoolean(WARMAP_KEY, on)
    return 1
  }
  e.register(C.literal('dune_warmap').executes(c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => warmapShow(p.server, p))
    return 1
  }).then(C.literal('on').requires(x => x.hasPermission(2)).executes(turn(true)))
    .then(C.literal('off').requires(x => x.hasPermission(2)).executes(turn(false))))
})
