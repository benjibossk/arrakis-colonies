// The places of tools/place_oldschools.py: the wood behind the wall of the Citadel (Arrakis) and the school of the
// swordmasters (Caladan stands in for Ginaz). Their templates carry markers tagged osc_* (never dune_spawn:
// dune_camps.js would sweep them away); the people are woken when a player comes near.
// Closed until /dune_osc on: the buildings are there, without people nor text, and every mission is played at a point
// drawn as before. The same happens in a world generated before them, or when they stand too far.

const OSC_ERA = 4 // the wolves and the runaways of the wood come with the God Emperor, as in his Citadel
// spot and caches: points of the templates as saved (x east, y up, z south); y is the block a barrel takes
// max: distance in blocks from the place the mission measures this one from
const OSC_AT = {
  e4_wood: { find: 'osc_wood', spot: [30, 30], max: 1200, caches: [
    [6, 5, 31], [11, 5, 16], [14, 5, 15], [19, 5, 21], [20, 5, 16], [20, 5, 25], [22, 5, 28], [23, 5, 15], [45, 5, 46], [26, 5, 19],
    [26, 5, 24], [26, 5, 34], [28, 5, 17], [30, 5, 47], [33, 5, 20], [35, 5, 18], [35, 5, 34], [35, 5, 45], [38, 5, 33], [40, 5, 35]] },
  castle: { find: 'osc_ginaz', spot: [28, 35], max: 1200, run: 'd1_ginaz' }
}
const OSC_WHO = {
  master: ['atreides_trooper', 'tegveteran'],
  pupil: ['atreides_trooper', ''],
  friend: ['fremen_rifleman', '']
}
const OSC_SEEN = [['wood', 'dark_green'], ['ginaz', 'gold']]

const oscOpen = s => s.persistentData.getInt('osc_open') == 1

// called by opsPlaces (dune_ops.js); false: the place is drawn as if this file did not exist
function oscPlace(s, places, name, from, run, dim) {
  let w = OSC_AT[name]
  if (!w || (w.run && run.id != w.run) || !oscOpen(s)) return false
  let at = opsFind(s, w.find, from.x, from.z, dim, w.max)
  if (!at) return false
  let start = stpStart(s, w.find, at)
  if (!start) return false
  stpMove(at, start, w.spot)
  if (Math.hypot(at.x - from.x, at.z - from.z) > w.max) return false
  at.osc = w.find
  // served by wplSpot (dune_wikiplaces.js)
  if (w.caches) at.spots = w.caches.map(l => {
    let c = stpAt(start, l[0], l[2])
    return [c[0], start.box[1] + l[1], c[1]]
  })
  places[name] = at
  return true
}

// while a mission is played in one of the two places, its people are neither targets nor a help for nothing: they are not
// woken, and those already there go back to being markers until it is over
function oscHeld(s, p) {
  let run = opsLoad(s).run
  if (!run || run.state != 'run' || !run.places) return false
  let at = Object.keys(OSC_AT).map(name => run.places[name]).filter(o => !!o && !!o.osc)[0]
  if (!at || String(p.level.dimension) != at.dim || Math.hypot(p.x - at.x, p.z - at.z) > 112) return false
  Object.keys(OSC_WHO).forEach(who => {
    let there = `execute in ${at.dim} positioned ${at.x} ${Math.floor(p.y)} ${at.z} as @e[tag=osc_who_${who},distance=..96] at @s run `
    s.runCommandSilent(`${there}summon minecraft:marker ~ ~ ~ {Tags:["osc","osc_${who}"]}`)
    s.runCommandSilent(`${there}kill @s`)
  })
  return true
}

function oscWake(s, p) {
  const held = oscHeld(s, p)
  const at = `execute at ${p.username} as @e[type=marker,distance=..48,tag=`
  if (!resultat(s, `${at}osc,limit=1] if entity @s`)) return
  const once = (tag, cmd) => {
    s.runCommandSilent(`${at}${tag}] at @s run ${cmd}`)
    s.runCommandSilent(`${at}${tag}] at @s run kill @s`)
  }
  const who = name => once('osc_' + name, `summon dune_creatures:${OSC_WHO[name][0]} ~ ~ ~ {Tags:["osc_npc","osc_who_${name}"],PersistenceRequired:1b,` +
    `CustomName:'{"translate":"dune.osc.who.${name}"${OSC_WHO[name][1] ? `,"insertion":"dune:errants/${OSC_WHO[name][1]}"` : ''}}'}`)
  if (!held) {
    if (!(typeof lwkSparring == 'function' && lwkSparring())) who('master') // in a bout (dune_lwk.js)
    who('pupil')
    // their markers wait until the story has got that far
    if (eraLoad(s).era >= OSC_ERA) {
      once('osc_wolf', 'summon dune_creatures:d_wolf ~ ~ ~ {PersistenceRequired:1b}')
      who('friend')
    }
  }
  OSC_SEEN.forEach(l => {
    if (p.persistentData['oscSeen_' + l[0]] || !resultat(s, `${at}osc_heart_${l[0]},limit=1] if entity @s`)) return
    p.persistentData['oscSeen_' + l[0]] = 1
    p.tell(TR('osc.seen.' + l[0]).color(l[1]))
  })
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 40 != 23 || !oscOpen(s)) return
  s.players.forEach(p => {
    if (['arrakis', 'caladan'].indexOf(dvKeyOfDim(p.level.dimension)) >= 0) oscWake(s, p)
  })
})

ServerEvents.commandRegistry(e => {
  const { commands: Commands } = e
  const set = (ctx, open) => {
    ctx.source.server.persistentData.putInt('osc_open', open ? 1 : 0)
    ctx.source.sendSystemMessage(TR(open ? 'osc.open' : 'osc.closed').color(open ? 'green' : 'gray'))
    return 1
  }
  e.register(Commands.literal('dune_osc').requires(src => src.hasPermission(2))
    .then(Commands.literal('on').executes(ctx => set(ctx, true)))
    .then(Commands.literal('off').executes(ctx => set(ctx, false))))
})
