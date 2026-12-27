// A piston moves nothing of a hunt (dune_hunt.js) or of a fort (dune_fort.js), and pushes nothing into a fort:
// the hands-off rules of both only see hands.
// Drawing back, the head is still in place when the event comes, and the game's own resolver gives up on it. So the
// blocks are followed here: the one two ahead, what slime and honey hold, and what each of them runs into.
// A little too careful (slime and honey do not hold each other), never the other way.
const PST_CHAIN = 80, pstMem = { told: false }
function pstPulls(s, dim, at, face, ours) {
  let far = at.relative(face).relative(face), way = face.getOpposite(), head = at.relative(face), list = [far], seen = {}
  const add = c => {
    let key = c.getX() + ',' + c.getY() + ',' + c.getZ()
    if (seen[key] || list.length >= PST_CHAIN) return
    seen[key] = true
    list.push(c)
  }
  ;[at, head, far].forEach(c => { seen[c.getX() + ',' + c.getY() + ',' + c.getZ()] = true })
  for (let i = 0; i < list.length; i++) {
    let c = list[i], id = opsBlockId(s, dim, c.getX(), c.getY(), c.getZ())
    // air is never drawn: a cell of air of a fort beside the slime stops nothing
    if (/^minecraft:(cave_|void_)?air$/.test(id)) continue
    // what moves is neither taken from what is kept nor drawn into it
    if (ours(c) || ours(c.relative(way))) return true
    add(c.relative(way))
    if (/(slime|honey)_block$/.test(id)) [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(d => add(c.offset(d[0], d[1], d[2])))
  }
  return false
}
function pstWouldTouch(e) {
  let level = e.getLevel(), s = level.getServer()
  if (!s) return false
  // nothing to keep: a factory full of pistons pays nothing for this
  let keys = hntKeys(hntMem.keys ? null : hntLoad(s)), st = frtLoad(s), siege = typeof sgeLoad == 'function' && !!sgeLoad(s)
  if (!Object.keys(keys).length && !st.runs.length && !st.trash.length && !siege) return false
  let dim = String(level.dimension), at = e.getPos(), out = String(e.getPistonMoveType()) == 'EXTEND'
  // a plain piston draws nothing back
  if (!out && opsBlockId(s, dim, at.getX(), at.getY(), at.getZ()) != 'minecraft:sticky_piston') return false
  let ours = c => keys[hntKey(dim, c.getX(), c.getY(), c.getZ())] !== undefined || !!frtOwnIn(st, dim, c.getX(), c.getY(), c.getZ(), 0) || siege && dim == 'dune:arrakis' && sgeHolds(s, c.getX(), c.getZ(), 0)
  if (!out) return pstPulls(s, dim, at, e.getDirection(), ours)
  let moved = e.getStructureHelper()
  if (!moved || !moved.resolve()) return false
  // the head itself
  if (ours(at.relative(e.getDirection()))) return true
  let push = moved.getToPush(), gone = moved.getToDestroy(), way = moved.getPushDirection()
  for (let i = 0; i < push.size(); i++) if (ours(push.get(i)) || ours(push.get(i).relative(way))) return true
  for (let i = 0; i < gone.size(); i++) if (ours(gone.get(i))) return true
  return false
}
NativeEvents.onEvent('net.neoforged.neoforge.event.level.PistonEvent$Pre', e => {
  // an error thrown here would stop the server
  try { if (pstWouldTouch(e)) e.setCanceled(true) } catch (x) { if (!pstMem.told) { pstMem.told = true; console.error('dune_pistons: ' + x) } }
})
