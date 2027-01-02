// Sending a hunter-seeker back. A Harkonnen needle that falls is picked up as a captured seeker (dune_armes.js).
// Opened with a snooper in the bags, it flies back toward its operator: kill the operator for the bounty.
// The hideouts live in persistentData 'wkp_nests' { player uuid: { x, z, until, up } }. Our rule, not a fact of the books.
const WKP_SEEK = { near: 90, span: 50, wake: 56, time: 48000, pay: 80, guards: 2 }

function wkpJson(server, key) {
  try { return JSON.parse(String(server.persistentData.getString(key)) || '{}') } catch (err) { return {} }
}
function wkpKeep(server, key, all) { server.persistentData.putString(key, JSON.stringify(all)) }
function wkpNow(server) { return Number(server.overworld().time) }

function wkpBearing(p, nest) {
  return [TR(directionKey(nest.x - p.x, nest.z - p.z)), String(Math.round(Math.hypot(nest.x - p.x, nest.z - p.z)))]
}

function wkpOpenSeeker(p, stack) {
  const server = p.server
  if (String(p.level.dimension) !== 'dune:arrakis') { p.tell(TR('wkp.seek.far').color('gray')); return }
  if (dvCount(p, 'dune:snooper') < 1) { p.tell(TR('wkp.seek.snooper').color('red')); return }
  const all = wkpJson(server, 'wkp_nests'), id = String(p.uuid)
  if (all[id]) {
    let w = wkpBearing(p, all[id])
    p.tell(TR('wkp.seek.already', w[0], w[1]).color('gold'))
    return
  }
  const a = Math.random() * 2 * Math.PI, far = WKP_SEEK.near + Math.random() * WKP_SEEK.span
  const nest = { x: Math.round(p.x + Math.cos(a) * far), z: Math.round(p.z + Math.sin(a) * far), until: wkpNow(server) + WKP_SEEK.time, up: false }
  all[id] = nest
  wkpKeep(server, 'wkp_nests', all)
  if (!p.isCreative()) stack.shrink(1)
  // the needle leaves on the bearing of its operator: a trail of sparks, seen by everybody
  const dx = Math.cos(a), dz = Math.sin(a)
  for (let i = 1; i <= 12; i++) wkpSpark(server, i * 2, p.x + dx * i * 2, p.y + 1.6, p.z + dz * i * 2)
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.bee.loop_aggressive', 'player', 1, 2)
  const w = wkpBearing(p, nest)
  p.tell(TR('wkp.seek.sent', w[0], w[1]).color('gold'))
}
function wkpSpark(server, delay, x, y, z) {
  server.scheduleInTicks(delay, () => server.runCommandSilent(`execute in dune:arrakis run particle electric_spark ${x.toFixed(1)} ${y.toFixed(1)} ${z.toFixed(1)} 0.1 0.1 0.1 0 12 force`))
}

// The operator and the guards appear once somebody comes near: the chunks must be there
function wkpWake(server, id, nest) {
  const level = server.getLevel('dune:arrakis')
  if (!level.hasChunk(nest.x >> 4, nest.z >> 4)) return false
  const y = level.getHeight(HM.MOTION_BLOCKING_NO_LEAVES, nest.x, nest.z)
  const name = `,CustomName:'${JSON.stringify(TO('wkp.seek.operator'))}',CustomNameVisible:1b`
  for (let i = 0; i <= WKP_SEEK.guards; i++) {
    let boss = i == 0
    server.runCommandSilent(`execute in dune:arrakis run summon dune_creatures:${boss ? 'harkonnen_rifleman' : 'harkonnen_trooper'} ${nest.x + 0.5 + i * 2} ${y} ${nest.z + 0.5} ` +
      `{Tags:["dune_wkp","wkp_${id}"${boss ? ',"dune_wkp_op"' : ''}],DuneSide:"harkonnen",DuneGroup:"wkp",DuneOrder:"hold",DunePost:[I;${nest.x},${y},${nest.z}],PersistenceRequired:1b${boss ? name : ''}}`)
  }
  return true
}

function wkpNestClear(server, id) {
  const all = wkpJson(server, 'wkp_nests')
  delete all[id]
  wkpKeep(server, 'wkp_nests', all)
}

function wkpNestTick(server) {
  const all = wkpJson(server, 'wkp_nests'), now = wkpNow(server)
  let changed = false
  Object.keys(all).forEach(id => {
    const nest = all[id]
    let owner = null
    server.players.forEach(p => { if (String(p.uuid) === id) owner = p })
    if (now > nest.until) {
      delete all[id]
      changed = true
      server.runCommandSilent(`execute in dune:arrakis run kill @e[tag=wkp_${id},tag=dune_wkp]`)
      if (owner) owner.tell(TR('wkp.seek.gone').color('gray'))
      return
    }
    if (!owner || String(owner.level.dimension) !== 'dune:arrakis') return
    const d = Math.hypot(nest.x - owner.x, nest.z - owner.z)
    if (!nest.up && d < WKP_SEEK.wake && wkpWake(server, id, nest)) {
      nest.up = true
      changed = true
      owner.tell(TR('wkp.seek.here').color('red'))
    } else if (!nest.up) {
      let w = wkpBearing(owner, nest)
      owner.setStatusMessage(TR('wkp.seek.bar', w[0], w[1]).color('gold'))
    }
  })
  if (changed) wkpKeep(server, 'wkp_nests', all)
}

// The operator is down: everybody close shares the bounty, whoever struck
function wkpOperatorDown(en) {
  let id = null
  en.tags.forEach(t => { if (String(t).indexOf('wkp_') === 0) id = String(t).slice(4) })
  const server = en.server
  if (id == null || !wkpJson(server, 'wkp_nests')[id]) return
  wkpNestClear(server, id)
  const near = []
  server.players.forEach(p => { if (String(p.level.dimension) === String(en.level.dimension) && Math.hypot(p.x - en.x, p.z - en.z) < 48) near.push(p) })
  near.forEach(p => {
    const pay = Math.ceil(WKP_SEEK.pay / near.length)
    p.give(Item.of('dune:solari', pay))
    ledNote(p, 'wikipeople_seeker', pay)
    addRep(p, 3, 'wkp_seek', 'atreides')
    addRep(p, -3, 'wkp_seek', 'harkonnen')
    p.tell(TR('wkp.seek.done', String(pay)).color('green'))
  })
}

// men of a hideout which was given up while its chunk was asleep: they do not come back
;['harkonnen_rifleman', 'harkonnen_trooper'].forEach(type => {
  EntityEvents.spawned('dune_creatures:' + type, e => {
    const tags = e.entity.getTags()
    if (tags.contains('dune_wkp') == true && !Object.keys(wkpJson(e.server, 'wkp_nests')).some(id => tags.contains('wkp_' + id) == true)) e.cancel()
  })
})
ItemEvents.rightClicked('dune:seeker_captured', e => wkpOpenSeeker(e.player, e.item))
EntityEvents.death(e => { if (e.entity.tags.contains('dune_wkp_op')) wkpOperatorDown(e.entity) })
ServerEvents.tick(e => { if (e.server.tickCount % 20 == 3) wkpNestTick(e.server) })
