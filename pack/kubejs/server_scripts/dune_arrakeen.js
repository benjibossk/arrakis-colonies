// Arrakeen, the Atreides stronghold (structure dune:arrakeen, one per world).
// - its officer and guards appear the first time somebody comes near (probe in dune_camps.js)
// - the officer gives standing orders, one at a time, at most one per day: supplies, spice, plasteel,
//   or the death of a Harkonnen captain; paid in solari and Atreides standing
// - the Guild agent on Arrakis gives its coordinates
// Uses dune_smugglers.js (smugNow, smugNear, smugDays), dune_voyages.js (dv*), dune_camps.js (garde).
const ARK_ORDERS = [
  { key: 'bread', item: 'minecraft:bread', n: 32, pay: 60 },
  { key: 'spice', item: 'dunemm:spice', n: 16, pay: 90 },
  { key: 'strike', n: 1, pay: 110 },
  { key: 'steel', item: 'dune:plasteel_sheet', n: 8, pay: 100 }
]
const ARK_REP = 3
const ARK_TOUR = 4               // orders before the reward
const ARK_REWARD = 'dune:holtzman_shield'
const ARK_TASK = '6B1D52C07A9E4F31'   // quest task, chapter cf_atreides

function arrakeenStaff(server, p) {
  const dim = String(p.level.dimension)
  let post = null, posts = []
  p.level.getEntities().forEach(en => {
    if (String(en.type) !== 'minecraft:marker') return
    if (en.tags.contains('atreides_officer')) { if (en.distanceToEntity(p) < 48) post = en }
    else if (en.tags.contains('atreides_g')) posts.push(en)
  })
  // the chunks of the city do not all load at once: every post is manned on its own
  posts.filter(m => m.distanceToEntity(p) < 48).forEach(m => {
    server.runCommandSilent(`execute in ${dim} positioned ${m.x} ${m.y} ${m.z} run ${garde('atreides', '~ ~ ~', ',"dune_post"', Math.random() < 0.5)}`)
    m.discard()
  })
  if (!post) return false
  server.runCommandSilent(`execute in ${dim} run easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/atreides_officer.npc.snbt ${post.x} ${post.y} ${post.z}`)
  if (!p.level.getEntities().find(en => en.tags.contains('dune_npc_atreides_officer') && en.distanceToEntity(post) < 3)) console.error('[dune] atreides_officer could not be placed')
  post.discard()
  return true
}

// ---------- orders ----------
function arkOrder(p) {
  const k = String(p.persistentData.getString('ark_order'))
  return ARK_ORDERS.find(o => o.key === k) || null
}
function arkReady(p, o) { return o.item ? dvCount(p, o.item) >= o.n : p.persistentData.getBoolean('ark_hit') }
function arkClose(p, wait) {
  const d = p.persistentData
  d.putString('ark_order', '')
  d.putBoolean('ark_hit', false)
  d.putDouble('ark_next', smugNow(p.server) + wait)
}
function arkOfficer(server, p) {
  const d = p.persistentData
  const say = text => sietchSays(p, 'atreides_officer', text)
  const o = arkOrder(p)
  if (o) {
    if (arkReady(p, o)) return arkPay(server, p, o)
    say(TR('ark.pending', TR('ark.order.' + o.key, o.n)))
    if (o.item) p.tell(TR('ark.progress', dvCount(p, o.item), o.n).color('gray'))
    dvTellraw(server, p, [dvButton('ark.drop', 'red', '/dune_orders drop')])
    return
  }
  if (getFaction(p) === 'harkonnen' || getRep(p, 'atreides') < 0) return say(TR('ark.refuse'))
  const wait = d.getDouble('ark_next') - smugNow(server)
  if (wait > 0) return say(TR('ark.wait', smugDays(wait)))
  const next = ARK_ORDERS[d.getInt('ark_done') % ARK_ORDERS.length]
  say(TR('ark.hello', TR('ark.order.' + next.key, next.n)))
  dvTellraw(server, p, [dvButton('ark.accept', 'green', '/dune_orders accept', next.pay)])
}
function arkAccept(server, p) {
  const d = p.persistentData
  if (arkOrder(p) || !smugNear(p, 'atreides_officer')) return
  if (getFaction(p) === 'harkonnen' || getRep(p, 'atreides') < 0 || d.getDouble('ark_next') > smugNow(server)) return
  const o = ARK_ORDERS[d.getInt('ark_done') % ARK_ORDERS.length]
  d.putBoolean('ark_hit', false)
  d.putString('ark_order', o.key)
  sietchSays(p, 'atreides_officer', TR('ark.accepted', TR('ark.order.' + o.key, o.n)))
}
function arkDrop(server, p) {
  if (!arkOrder(p)) return
  arkClose(p, SMUG_DAY)
  p.tell(TR('ark.dropped').color('gray'))
}
function arkPay(server, p, o) {
  if (o.item) dvTake(p, o.item, o.n)
  const d = p.persistentData
  const done = d.getInt('ark_done') + 1
  d.putInt('ark_done', done)
  arkClose(p, SMUG_DAY)
  server.runCommandSilent(`give ${p.username} ${DV_MONEY.solari} ${o.pay}`)
  addRep(p, ARK_REP, 'orders', 'atreides')
  sietchSays(p, 'atreides_officer', TR('ark.paid', o.pay))
  if (done === ARK_TOUR) {
    server.runCommandSilent(`give ${p.username} ${ARK_REWARD}`)
    server.runCommandSilent(`ftbquests change_progress ${p.username} complete ${ARK_TASK}`)
    sietchSays(p, 'atreides_officer', TR('ark.reward'))
  } else if (done < ARK_TOUR) p.tell(TR('ark.count', done, ARK_TOUR).color('gray'))
}

// MineColonies raiders walk up to any player and push them around even when they may not hurt them.
// The guards of the city hold their post, and only come alive when an enemy is near or somebody strikes them.
ServerEvents.tick(e => {
  if (e.server.tickCount % 20 != 0) return
  let seen = {}
  e.server.players.forEach(p => {
    if (String(p.level.dimension) !== 'dune:arrakis') return
    p.level.getEntities().forEach(en => {
      if (!en.tags.contains('dune_post') || !en.isAlive() || en.distanceToEntity(p) > 64) return
      const k = String(en.uuid)
      if (!seen[k]) seen[k] = { en: en, up: false }
      if (p.isCreative() || p.isSpectator() || !p.isAlive() || en.distanceToEntity(p) > 24) return
      if (campHostile(p, 'atreides', []) || aAttaque(en, p)) seen[k].up = true
    })
  })
  Object.keys(seen).forEach(k => {
    if (seen[k].en.isNoAi() === seen[k].up) seen[k].en.setNoAi(!seen[k].up)
  })
})

ItemEvents.entityInteracted(e => {
  if (String(e.target.type) !== 'easy_npc:humanoid' || String(e.hand) !== 'MAIN_HAND') return
  if (e.target.tags.contains('dune_npc_atreides_officer')) arkOfficer(e.server, e.player)
})

EntityEvents.death(e => {
  const en = e.entity
  if (!en.tags.contains('dune_capitaine') || !en.tags.contains('camp_harkonnen')) return
  const p = e.source.player
  if (!p) return
  const o = arkOrder(p)
  if (!o || o.key !== 'strike' || p.persistentData.getBoolean('ark_hit')) return
  p.persistentData.putBoolean('ark_hit', true)
  p.tell(TR('ark.hit').color('gold'))
})

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const cmd = C.literal('dune_orders')
  cmd.then(C.literal('accept').executes(later(arkAccept)))
  cmd.then(C.literal('drop').executes(later(arkDrop)))
  cmd.then(C.literal('reset').requires(s => s.hasPermission(2)).then(C.argument('player', A.PLAYER.create(e)).executes(c => {
    const d = A.PLAYER.getResult(c, 'player').persistentData
    d.putString('ark_order', '')
    d.putBoolean('ark_hit', false)
    d.putDouble('ark_next', 0)
    d.putInt('ark_done', 0)
    return 1
  })))
  e.register(cmd)
})

// ---------- where it is ----------
const ArkTagKey = Java.loadClass('net.minecraft.tags.TagKey')
const ArkRegistries = Java.loadClass('net.minecraft.core.registries.Registries')
const ArkRL = Java.loadClass('net.minecraft.resources.ResourceLocation')
const ArkPos = Java.loadClass('net.minecraft.core.BlockPos')
// {x, z} or null; searched once per world, then kept
function arrakeenPos(server) {
  const d = server.persistentData
  if (d.contains('ark_x')) return { x: d.getInt('ark_x'), z: d.getInt('ark_z') }
  let at = null
  try {
    at = server.getLevel('dune:arrakis').findNearestMapStructure(ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse('dune:arrakeen')), new ArkPos(0, 80, 0), 100, false)
  } catch (err) { console.error('[dune] Arrakeen could not be located: ' + err) }
  if (!at) return null
  d.putInt('ark_x', at.x)
  d.putInt('ark_z', at.z)
  return { x: at.x, z: at.z }
}
