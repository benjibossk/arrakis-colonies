// priority: 0
// The ladder of blades outside the bouts (docs/MORE_CONTENT.md, addition 10): the master in his house, the pupil in the
// colony and the drill of the squads. dune_blade.js holds the bouts, dune_front.js calls bladeSquadStand.
// Bodies are kept in memory: after a restart the old ones are swept by dune_duel.js (bladeStray) and stood again.

const BLADE_NEAR = 48          // blocks: beyond, a body is taken back
const BLADE_DRILL_REST = 100   // ticks between two guards of one soldier
const bladeBodies = {}         // 'm:<master>' or 'p:<player>': { en, uuid, dim }
const bladeSquads = {}         // squad of the front: { owner, men }

function bladeStrayBody(en) { return en.getTags().contains('dune_blade_body') == true && !Object.keys(bladeBodies).some(k => bladeBodies[k].uuid == String(en.uuid)) }
function bladeBodyDrop(key) {
  const b = bladeBodies[key]
  if (!b) return
  delete bladeBodies[key]
  if (b.en.isAlive()) b.en.discard()
}
function bladeBodyPut(s, level, key, at, name, color, look, blade, role) {
  const dim = String(level.dimension), mark = 'blade_' + Math.floor(Math.random() * 1e9)
  s.runCommandSilent(`execute in ${dim} run summon ${DUEL_TYPE} ${at.x} ${at.y} ${at.z} ` +
    `{CustomName:'{"translate":"${name}","color":"${color}","insertion":"dune:${look}"}',CustomNameVisible:1b,` +
    `Tags:["dune_blade_body","${role}","${mark}"],NoAI:1b,Invulnerable:1b,PersistenceRequired:1b,DeathLootTable:"minecraft:empty",` +
    `HandItems:[{id:"${blade}",count:1},{}],HandDropChances:[0f,0f]}`)
  const en = level.getEntities().find(x => x.getTags().contains(mark))
  if (!en) { console.error('[dune] a body of the ladder did not appear: ' + key); return }
  bladeBodies[key] = { en: en, uuid: String(en.uuid), dim: dim }
}
function bladeBodySeen(s, b) { return joueurs(s).some(p => String(p.level.dimension) == b.dim && Math.hypot(p.x - b.en.x, p.z - b.en.z) <= BLADE_NEAR) }
// is this master busy with a bout or a lesson?
const bladeTaken = m => Object.keys(bladeMem.bouts).some(id => {
  const b = bladeMem.bouts[id]
  return (b.kind == 'cup' ? BLADE_CUPS[b.n].m : BLADE_RUNGS[b.n - 1].m) == m
}) || Object.keys(bladeMem.demos).some(id => BLADE_RUNGS[bladeMem.demos[id].n - 1].m == m)

// ---------- the master in his house ----------
function bladeMasterStand(s, p) {
  const m = Object.keys(BLADE_MASTERS).find(k => bladeWith(p, BLADE_MASTERS[k].world, BLADE_MASTERS[k].tag))
  if (!m || bladeBodies['m:' + m] || bladeTaken(m) || duelOf(p)) return
  // beside the walls he comes back to his own place: a new one each time would walk him away from the house
  const home = bladeAt(p, BLADE_MASTERS[m].world, BLADE_MASTERS[m].tag), at = home ? duelSpot(p.level, p.x, p.y, p.z, 5, 2) : bladeSpots[m]
  if (!at) return
  if (home) bladeSpots[m] = { dim: String(p.level.dimension), x: at.x, y: at.y, z: at.z }
  const k = BLADE_MASTERS[m], book = bladeOf(s, p), beaten = BLADE_RUNGS.some((r, i) => r.m == m && book.won[i + 1])
  bladeBodyPut(s, p.level, 'm:' + m, at, 'dune.blade.master.' + m, k.color, k.look, k.blade, 'dune_blade_master')
  if (bladeBodies['m:' + m]) p.tell(TR(beaten ? 'blade.greet' : 'blade.found', bladeMasterName(m)).color('gold'))
}

// ---------- the pupil in the colony ----------
function bladePupilStand(s, p) {
  const book = bladeOf(s, p), id = String(p.uuid), post = book.post
  if (!post || bladeBodies['p:' + id] || String(p.level.dimension) != post[0] || Math.hypot(p.x - post[1], p.z - post[3]) > BLADE_NEAR / 2) return
  const house = getFaction(p)
  const look = house == 'corrino' ? 'corrino/guardsardaukar' : (house == 'harkonnen' || house == 'fremen' ? house : 'atreides') + '/knight'
  bladeBodyPut(s, p.level, 'p:' + id, { x: post[1], y: post[2], z: post[3] }, 'dune.blade.pupil.name', 'light_purple', look, 'dune:lame_atreides', 'dune_blade_pupil')
}
// the first time: the company learns (one squad more a day). Later: the pupil is moved to where one stands
function bladePupil(s, p) {
  const st = bladeLoad(s), book = bladeOf(s, p), id = String(p.uuid)
  if (!st.open) return bladeNo(p, 'closed')
  if (!book.rank) return bladeNo(p, 'rank')
  const all = companyBarracks(s, p).filter(c => c.level > 0)
  if (!all.length) return bladeNo(p, 'barracks')
  const here = all.find(c => (!book.pupil || c.id == book.pupil) && frontFar(p, c.x, c.z) <= COMPANY_AT)
  if (!here) return bladeNo(p, 'colony')
  if (!book.pupil) { vetTeach(s, here.id); book.pupil = here.id }
  book.post = [String(p.level.dimension), Math.floor(p.x) + 0.5, Math.floor(p.y), Math.floor(p.z) + 0.5]
  bladeSave(s)
  bladeBodyDrop('p:' + id)
  bladePupilStand(s, p)
  p.tell(TR('blade.pupil').color('light_purple'))
  bladeDrillCard(s, p, book)
}

// ---------- the drill of the squads ----------
function bladeDrillCard(s, p, book) {
  p.tell(TR('blade.drill.now', TR('blade.guardname.' + (book.drill || 'cut'))).color('aqua'))
  bladeButtons(s, p, BLADE_ORDER.filter(g => book.guards[g] && g != (book.drill || 'cut'))
    .map(g => dvButton('blade.button.drill', 'aqua', '/dune_blade drill ' + g, TO('blade.guardname.' + g))))
}
function bladeAfterCard(s, p, book) {
  bladeDrillCard(s, p, book)
  bladeButtons(s, p, [dvButton('blade.button.pupil', 'light_purple', '/dune_blade pupil')])
}
function bladeDrill(s, p, guard) {
  const st = bladeLoad(s), book = bladeOf(s, p)
  if (!st.open) return bladeNo(p, 'closed')
  if (!book.rank) return bladeNo(p, 'rank')
  book.drill = guard
  bladeSave(s)
  p.tell(TR('blade.drill.set', TR('blade.guardname.' + guard), TR('blade.drill.' + guard)).color('green'))
}
function bladeSquadStand(s, f, q) {
  const book = bladeLoad(s).p[q.owner]
  if (!book || !book.rank) return
  bladeSquads[f.id + ':' + q.id] = { owner: q.owner, men: frontSoldiers(s, 'dfq' + q.id), rest: {} }
}
// a soldier of a Swordmaster struck by hand turns the blow with the guard of the drill
function bladeSquadGuard(e, v, foe) {
  const id = String(v.uuid)
  const key = Object.keys(bladeSquads).find(k => bladeSquads[k].men.some(en => String(en.uuid) == id))
  if (!key) return
  const s = v.server, q = bladeSquads[key], book = bladeLoad(s).p[q.owner]
  if (!bladeLoad(s).open || !book || !book.rank || (q.rest[id] || 0) > s.tickCount) return
  const g = book.drill || 'cut'
  q.rest[id] = s.tickCount + BLADE_DRILL_REST * (g == 'roof' ? 2 : 1)
  s.runCommandSilent(`execute in ${v.level.dimension} run particle minecraft:crit ${v.x.toFixed(2)} ${(v.y + 1.2).toFixed(2)} ${v.z.toFixed(2)} 0.3 0.3 0.3 0 8 force`)
  e.damage = g == 'roof' ? 0 : e.damage * BLADE_GUARD_SHARE
  if (g == 'heel') foe.potionEffects.add('minecraft:slowness', 60, 2, false, false)
  if (g == 'slow') foe.potionEffects.add('minecraft:weakness', 80, 1, false, false)
  if (g == 'measure') v.potionEffects.add('minecraft:resistance', 60, 1, false, false)
  if (g == 'still') v.potionEffects.add('minecraft:regeneration', 80, 1, false, false)
  if (g == 'cut') s.runCommandSilent(`execute in ${v.level.dimension} run damage ${foe.uuid} 4 minecraft:generic`)
}

// ---------- the clock: bodies where a player can see them ----------
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 40 != 17) return
  const open = bladeLoad(s).open
  Object.keys(bladeBodies).forEach(key => {
    const b = bladeBodies[key]
    if (!open || !b.en.isAlive() || !bladeBodySeen(s, b) || (key.indexOf('m:') == 0 && bladeTaken(key.slice(2)))) bladeBodyDrop(key)
  })
  if (!open) return
  joueurs(s).forEach(p => { bladeMasterStand(s, p); bladePupilStand(s, p) })
})

// a hand laid on the master marks him found; on the pupil, the drill
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND') return
  const tags = e.target.getTags()
  if (tags.contains('dune_blade_master') == true) s.scheduleInTicks(1, () => bladeFind(s, p))
  else if (tags.contains('dune_blade_pupil') == true) s.scheduleInTicks(1, () => bladeDrillCard(s, p, bladeOf(s, p)))
  else return
  e.cancel()
})
