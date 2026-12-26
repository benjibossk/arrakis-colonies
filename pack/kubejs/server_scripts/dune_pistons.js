// A piston moves nothing of a hunt (dune_hunt.js) or of a fort (dune_fort.js), and pushes nothing into a fort:
// the hands-off rules of both only see hands.
function pstWouldTouch(e) {
  let level = e.getLevel(), s = level.getServer()
  if (!s) return false
  // nothing to keep: a factory full of pistons pays nothing for this
  let keys = hntKeys(hntMem.keys ? null : hntLoad(s)), st = frtLoad(s)
  if (!Object.keys(keys).length && !st.runs.length && !st.trash.length) return false
  let dim = String(level.dimension), at = e.getPos(), out = String(e.getPistonMoveType()) == 'EXTEND'
  // a plain piston draws nothing back
  if (!out && opsBlockId(s, dim, at.getX(), at.getY(), at.getZ()) != 'minecraft:sticky_piston') return false
  let moved = e.getStructureHelper()
  if (!moved || !moved.resolve()) return false
  let ours = c => keys[hntKey(dim, c.getX(), c.getY(), c.getZ())] !== undefined || !!frtOwnIn(st, dim, c.getX(), c.getY(), c.getZ(), 0)
  // the head itself
  if (out && ours(at.relative(e.getDirection()))) return true
  let push = moved.getToPush(), gone = moved.getToDestroy(), way = moved.getPushDirection()
  for (let i = 0; i < push.size(); i++) if (ours(push.get(i)) || ours(push.get(i).relative(way))) return true
  for (let i = 0; i < gone.size(); i++) if (ours(gone.get(i))) return true
  return false
}
NativeEvents.onEvent('net.neoforged.neoforge.event.level.PistonEvent$Pre', e => { if (pstWouldTouch(e)) e.setCanceled(true) })
