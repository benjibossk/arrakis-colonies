// The crust halt of Ix (tools/place_sbo.py) and the switch of the Suboid memories (dune_story_sbo.js). The template
// carries markers tagged sbo_* (never dune_spawn: dune_camps.js would sweep them away); the people are woken when a
// player comes near. Closed until /dune_sbo on: the halt is there, without people nor text, and the two missions are
// not offered. A mission also works in a world generated before the halt: its point is then drawn near.
const SBO_SPOT = [20, 27] // the forecourt at the head of the stairs, as saved (x east, z south)
const SBO_WHO = { captain: 'sbocaptain', foreman: 'sboforeman', worker: 'suboid' }

const sboOpen = s => s.persistentData.getInt('sbo_open') == 1
// read by eraShows (dune_eras.js)
const sboShut = (s, id) => String(id).indexOf('sbo_') == 0 && !sboOpen(s)

// called by opsPlaces (dune_ops.js); false: the place is found or drawn as any other
function sboPlace(s, places, name, from, run, dim) {
  if (name != 'sbo_halt' || !sboOpen(s)) return false
  let at = opsFind(s, 'sbo_halt', from.x, from.z, dim, 2500)
  if (!at || Math.hypot(at.x - from.x, at.z - from.z) > 2500) return false
  let start = stpStart(s, 'sbo_halt', at)
  if (!start) return false
  stpMove(at, start, SBO_SPOT)
  at.sbo = 1
  places[name] = at
  return true
}

// while a mission is played at the halt its people are not woken, and those already there go back to being markers
function sboHeld(s, p) {
  let run = opsLoad(s).run
  if (!run || run.state != 'run' || !run.places) return false
  let at = run.places.sbo_halt
  if (!at || !at.sbo || String(p.level.dimension) != at.dim || Math.hypot(p.x - at.x, p.z - at.z) > 144) return false
  Object.keys(SBO_WHO).forEach(who => {
    let there = `execute in ${at.dim} positioned ${at.x} ${Math.floor(p.y)} ${at.z} as @e[tag=sbo_who_${who},distance=..128] at @s run `
    s.runCommandSilent(`${there}summon minecraft:marker ~ ~ ~ {Tags:["sbo","sbo_${who}"]}`)
    s.runCommandSilent(`${there}kill @s`)
  })
  return true
}

function sboWake(s, p) {
  const held = sboHeld(s, p)
  const at = `execute at ${p.username} as @e[type=marker,distance=..48,tag=`
  if (!resultat(s, `${at}sbo,limit=1] if entity @s`)) return
  // the message of the place, once for each player
  if (!p.persistentData.sboSeen && resultat(s, `${at}sbo_halt,limit=1] if entity @s`)) {
    p.persistentData.sboSeen = 1
    p.tell(TR('sbo.seen').color('aqua'))
  }
  if (held) return
  Object.keys(SBO_WHO).forEach(who => {
    resWake(s, `${at}sbo_${who}`, 'atreides_trooper', `"sbo_npc","sbo_who_${who}"`, `{"translate":"dune.sbo.who.${who}","insertion":"dune:errants/${SBO_WHO[who]}"}`, who != 'captain')
  })
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 40 != 33 || !sboOpen(s)) return
  s.players.forEach(p => {
    if (dvKeyOfDim(p.level.dimension) == 'kaitain') sboWake(s, p)
  })
})

ServerEvents.commandRegistry(e => {
  const { commands: Commands } = e
  const set = (ctx, open) => {
    ctx.source.server.persistentData.putInt('sbo_open', open ? 1 : 0)
    ctx.source.sendSystemMessage(TR(open ? 'sbo.open' : 'sbo.closed').color(open ? 'green' : 'gray'))
    return 1
  }
  e.register(Commands.literal('dune_sbo').requires(src => src.hasPermission(2))
    .then(Commands.literal('on').executes(ctx => set(ctx, true)))
    .then(Commands.literal('off').executes(ctx => set(ctx, false))))
})
