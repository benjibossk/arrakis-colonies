// The place of tools/place_chk.py: the Chapterhouse Keep on Wallach IX, its archives, its two towers and the orchards
// the desert has begun to take. The template carries markers tagged chk_* (never dune_spawn: dune_camps.js would sweep
// them away); the people are woken when a player comes near.
// Closed until /dune_chk on: the building is there, without people nor text, and every mission is played where it was
// before. The same happens in a world generated before it, or when it stands too far.

// cells of the archive floor where a barrel may stand, as saved (x east, y up, z south)
const CHK_SHELVES = [
  [7, 12, 10], [9, 12, 10], [11, 12, 10], [13, 12, 10], [15, 12, 10], [5, 12, 12], [7, 12, 12], [11, 12, 12], [15, 12, 12],
  [17, 12, 14], [5, 12, 16], [13, 12, 16], [9, 12, 18], [17, 12, 18], [7, 12, 24], [15, 12, 26], [9, 12, 28], [13, 12, 30],
  [7, 12, 32], [17, 12, 32]
]
// by place of dune_ops.js, then by mission. spot: the forecourt (a vehicle starts beside it), the court (under the open
// sky) or the dry orchard plot; max: distance in blocks from the place the mission measures this one from
const CHK_AT = {
  school: {
    m6_streggi: { spot: [32, 76], max: 2500, caches: CHK_SHELVES },
    n6_weather: { spot: [32, 32], max: 2500 },
    n6_rabbi: { spot: [32, 32], max: 2500, caches: CHK_SHELVES }
  },
  e6_grove: {
    p6_desert: { spot: [57, 87], max: 1500 }
  }
}
const CHK_WHO = ['archivist', 'gardener', 'guard']

const chkOpen = s => s.persistentData.getInt('chk_open') == 1

// called by opsPlaces (dune_ops.js); false: the place is drawn as if this file did not exist
function chkPlace(s, places, name, from, run, dim) {
  let w = CHK_AT[name] ? CHK_AT[name][run.id] : null
  if (!w || !chkOpen(s)) return false
  let at = opsFind(s, 'chk_keep', from.x, from.z, dim, w.max)
  if (!at) return false
  let start = stpStart(s, 'chk_keep', at)
  if (!start) return false
  stpMove(at, start, w.spot)
  if (Math.hypot(at.x - from.x, at.z - from.z) > w.max) return false
  at.chk = 1
  // served by wplSpot (dune_wikiplaces.js)
  if (w.caches) at.spots = w.caches.map(l => {
    let c = stpAt(start, l[0], l[2])
    return [c[0], start.box[1] + l[1], c[1]]
  })
  places[name] = at
  return true
}

// while a mission is played in the keep, its people are neither targets nor a help for nothing: they are not woken, and
// those already there go back to being markers until it is over
function chkHeld(s, p) {
  let run = opsLoad(s).run
  if (!run || run.state != 'run' || !run.places) return false
  let at = Object.keys(CHK_AT).map(name => run.places[name]).filter(o => !!o && !!o.chk)[0]
  if (!at || String(p.level.dimension) != at.dim || Math.hypot(p.x - at.x, p.z - at.z) > 144) return false
  CHK_WHO.forEach(who => {
    let there = `execute in ${at.dim} positioned ${at.x} ${Math.floor(p.y)} ${at.z} as @e[tag=chk_who_${who},distance=..128] at @s run `
    s.runCommandSilent(`${there}summon minecraft:marker ~ ~ ~ {Tags:["chk","chk_${who}"]}`)
    s.runCommandSilent(`${there}kill @s`)
  })
  return true
}

function chkWake(s, p) {
  const held = chkHeld(s, p)
  const at = `execute at ${p.username} as @e[type=marker,distance=..48,tag=`
  if (!resultat(s, `${at}chk,limit=1] if entity @s`)) return
  // the message of the place, once for each player
  if (!p.persistentData.chkSeen && resultat(s, `${at}chk_keep,limit=1] if entity @s`)) {
    p.persistentData.chkSeen = 1
    p.tell(TR('chk.seen').color('aqua'))
  }
  if (held) return
  CHK_WHO.forEach(who => {
    s.runCommandSilent(`${at}chk_${who}] at @s run summon dune_creatures:atreides_trooper ~ ~ ~ {Tags:["chk_npc","chk_who_${who}"],PersistenceRequired:1b,` +
      `CustomName:'{"translate":"dune.chk.who.${who}","insertion":"dune:pnj/chk${who}"}'}`)
    s.runCommandSilent(`${at}chk_${who}] at @s run kill @s`)
  })
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 40 != 29 || !chkOpen(s)) return
  s.players.forEach(p => {
    if (dvKeyOfDim(p.level.dimension) == 'wallach') chkWake(s, p)
  })
})

ServerEvents.commandRegistry(e => {
  const { commands: Commands } = e
  const set = (ctx, open) => {
    ctx.source.server.persistentData.putInt('chk_open', open ? 1 : 0)
    ctx.source.sendSystemMessage(TR(open ? 'chk.open' : 'chk.closed').color(open ? 'green' : 'gray'))
    return 1
  }
  e.register(Commands.literal('dune_chk').requires(src => src.hasPermission(2))
    .then(Commands.literal('on').executes(ctx => set(ctx, true)))
    .then(Commands.literal('off').executes(ctx => set(ctx, false))))
})
