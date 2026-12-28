// Shared by the three town lands: Arrakeen, Carthag and Sietch Tabr (dune_lands_land_*.js, one file each).
// Everything that matters is in the saved operation; soldiers are only a view of it, so a restart neither adds nor loses anybody.
// op.phase 1: the day has begun once, and the plan is kept from then on.
const TOWN_START = 20, TOWN_LIMIT = 900
const townSpot = (c, side) => ({ x: c.x - c.dz * side, z: c.z + c.dx * side })
const townSize = (op, base) => Math.max(1, Math.round(base * (1 + 0.4 * (op.n - 1)) * op.hard))

// The day begins, or goes on after the players went away. begin(op) runs the first time only
function townGo(s, p, land, key, begin) {
  const op = landsMine(s, p)
  if (!op || op.land != land) return landsNo(p, 'none')
  const no = landsHeld(s, op)
  if (no) return landsNo(p, no)
  if (frontFar(p, op.site.x, op.site.z) > TOWN_START) { p.tell(TR('lnd.no.start', Math.floor(op.site.x), Math.floor(op.site.z)).color('red')); return false }
  landsLaunch(op)
  if (!op.phase) {
    op.phase = 1
    op.t = 0
    begin(op)
  }
  // used on the day: stores do not come back once the day has begun
  delete op.paid.bread
  delete op.paid.water
  delete op.paid.solari
  delete landsMem.post[op.house]
  landsBegun(s, op, key + '.go.' + op.plan)
  return true
}
// One second of the day, before the land's own rule. false: nothing to play now
function townDay(s, op, near) {
  if (op.state != 'fight') return false
  if (!near.length) {
    if (++op.away >= LANDS_AWAY) { landsBack(op); landsPut(s) }
    return false
  }
  op.away = 0
  op.t++
  if (op.foes > 0 && landsHook(op).out(op)) {
    let still = landsStill(op)
    if (still == 'stuck') landsPull(op, near)
    else if (still == 'drawn') { landsBack(op); near.forEach(p => p.tell(TR('lnd.town.drawn').color('yellow'))); return false }
  } else op.still = 0
  return true
}
// The events of a land's rule: won, lost, or a word to the players
function townTell(s, op, near, key, events, won, lost) {
  events.forEach(ev => {
    if (ev == 'won') { landsWon(s, op); if (won) won(s, op) }
    else if (ev == 'lost') { if (lost) lost(s, op); landsLost(s, op) }
    else near.forEach(p => p.tell(TR(key + '.say.' + ev).color('yellow')))
  })
}
// The shells that fell: those men leave the field, the next second brings the ones who are left
function townClearShelled(s, ix, op) {
  if (!op.shelled) return
  fieldGroup(ix, landsGroup(op, 'm')).theirs.splice(0, op.shelled).forEach(en => en.discard())
  op.shelled = 0
  landsPut(s)
}
