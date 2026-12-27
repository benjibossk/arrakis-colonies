// A soldier who follows a player and stays blocked by the ground is brought behind this player.
// Used by the front (dune_front.js), the big battles (dune_battle.js) and the missions (dune_ops.js).
// Nobody moves in sight of a player or near an enemy, and one soldier at most for each leader and second:
// the rest is a few subtractions for each follower, so 120 soldiers cost nothing to speak of.
const FOLLOW_FAR = 14           // blocks from the leader under which nobody needs help
const FOLLOW_LOST = 96          // further than this, the soldier was left behind on purpose
const FOLLOW_STILL = 6          // seconds in the same place before he counts as blocked
const FOLLOW_CALM = 16          // no enemy within this distance of the soldier or of the leader
const FOLLOW_EYES = 4           // lines of sight looked up for each call at most
const FOLLOW_REACH = 30         // the order itself ends beyond 32 blocks (dune-creatures, Soldier.java)
// Every enemy counts, whoever sent him: a patrol on a convoy can pass by the soldiers of the front
const FOLLOW_FOES = ['dune_front_theirs', 'dune_battle_theirs', 'dune_field_theirs', 'dop_foe', 'dop_ambush', 'vet_foe']
const followIsFoe = tags => FOLLOW_FOES.some(t => tags.contains(t) == true)
const followMem = {}            // entity id: { x, y, z, t (when he came there), at (last time he was looked at) }

const followGap = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) + (a.z - b.z) * (a.z - b.z))
// 1: straight ahead of the player, 0: beside, -1: behind
function followAhead(p, at) {
  const look = p.getLookAngle(), dx = at.x - p.x, dy = at.y - (p.y + 1.6), dz = at.z - p.z
  return (look.x() * dx + look.y() * dy + look.z() * dz) / Math.max(0.01, Math.sqrt(dx * dx + dy * dy + dz * dz))
}
// a free place three to five blocks behind the leader, on his own floor, that no player looks at; null: none
function followPlace(p, watchers) {
  const look = p.getLookAngle(), back = Math.atan2(-look.z(), -look.x()), level = p.level
  const gaps = [4, 5, 3], turns = [0, 0.6, -0.6]
  for (let g = 0; g < gaps.length; g++) for (let t = 0; t < turns.length; t++) {
    let x = Math.floor(p.x + Math.cos(back + turns[t]) * gaps[g]), z = Math.floor(p.z + Math.sin(back + turns[t]) * gaps[g])
    for (let h = 1; h >= -2; h--) {
      let y = Math.floor(p.y) + h
      if (!dvSafe(level, x, y, z)) continue
      let at = { x: x + 0.5, y: y, z: z + 0.5 }
      if (!watchers.some(q => followAhead(q, at) > 0.3)) return at
      break
    }
  }
  return null
}
// Once a second for each leader. men: the soldiers told to follow him; foes: the enemies around. True: one was moved.
function followHelp(s, leader, men, foes) {
  const now = Math.floor(Number(s.tickCount) / 20)
  const blocked = []
  men.forEach(en => {
    let id = String(en.uuid), gap = followGap(en, leader), was = followMem[id]
    if (gap <= FOLLOW_REACH && String(en.frontOrderName()) != 'follow') en.frontOrder('follow', leader.x, leader.y, leader.z, String(leader.uuid))
    if (gap <= FOLLOW_FAR || gap > FOLLOW_LOST) { delete followMem[id]; return }
    if (!was || now - was.at > 3 || followGap(en, was) > 4) { followMem[id] = { x: en.x, y: en.y, z: en.z, t: now, at: now }; return }
    was.at = now
    if (now - was.t >= FOLLOW_STILL && en.getTarget() == null) blocked.push(en)
  })
  // memories of soldiers who are gone
  if (now % 60 == 0) Object.keys(followMem).forEach(id => { if (now - followMem[id].at > 60) delete followMem[id] })
  if (!blocked.length || leader.isPassenger() || !leader.onGround() || !leader.isAlive()) return false
  const calm = at => !foes.some(f => followGap(f, at) < FOLLOW_CALM)
  if (!calm(leader)) return false
  const here = String(leader.level.dimension)
  const watchers = joueurs(s).filter(q => q.isAlive() && String(q.level.dimension) == here && followGap(q, leader) < FOLLOW_LOST * 2)
  let eyes = FOLLOW_EYES
  const seen = en => watchers.some(q => followAhead(q, en) > 0.3 && (--eyes < 0 || q.hasLineOfSight(en) === true))
  for (let i = 0; i < blocked.length && eyes > 0; i++) {
    // not always the same first, so that one in sight does not keep the others waiting
    let en = blocked[(i + now) % blocked.length]
    if (!calm(en) || seen(en)) continue
    let at = followPlace(leader, watchers)
    if (!at) return false
    en.teleportTo(at.x, at.y, at.z)
    en.frontOrder('follow', at.x, at.y, at.z, String(leader.uuid))
    delete followMem[String(en.uuid)]
    return true
  }
  return false
}

// The front: who follows whom lives in memory, like the soldiers themselves (they stand at their post again after a restart)
function followFront(s, f) {
  const told = frontMem.follow || {}
  const squads = f.squads.filter(q => q.men.length && told[f.id + ':' + q.id])
  if (!squads.length) return
  const men = {}, foes = []
  frontLevel(s).getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.isEmpty() || !en.isAlive()) return
    if (followIsFoe(tags)) { foes.push(en); return }
    if (!tags.contains('dune_front_ours') || tags.contains('vet_stay')) return // vet_stay: he put the order off (dune_veteran.js)
    squads.forEach(q => { if (tags.contains('dfq' + q.id)) (men[told[f.id + ':' + q.id]] = men[told[f.id + ':' + q.id]] || []).push(en) })
  })
  Object.keys(men).forEach(id => {
    let p = frontOnline(s, id)
    if (p && String(p.level.dimension) == FRONT_DIM) followHelp(s, p, men[id], foes)
  })
}
