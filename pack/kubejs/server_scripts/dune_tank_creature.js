// The creature that floats in the spice tanks of the Guild. The structures only hold a marker per tank (nav_tank and the
// name of its room); the creature is five item displays at the marker, made and moved here by commands, only while a player
// is near. The drawing and its size come from tools/gen_navigator_model.py (NAV_MODEL): whatever its size, it is scaled
// to the room. No entity is ever held by the script, so a restart or an unloaded chunk changes nothing: a part that is
// there stays, a part that is missing is made again, a part that is there twice is removed.

// the free gas of each tank, in blocks (the marker is at its middle, on its floor); turn: degrees from the marker's facing
const NAV_ROOMS = {
  nav_lower: { w: 5, h: 6, d: 3, turn: 0 },            // lower hall of the Guild house
  nav_upper: { w: 7, h: 8, d: 5, turn: -28 },          // audience hall, three quarters towards the stand
  nav_hold: { w: 7.2, h: 7.6, d: 5, turn: 0 }          // the heighliner
}
const NAV_NEAR = 32          // blocks: farther than that, nothing is computed
const NAV_EVERY = 30         // ticks between two poses; the client glides from one to the next
// how each piece moves: the axis it turns around (creature frame: its left +x, up +y, front +z) and how far, in degrees
const NAV_MOVES = { body: ['x', 0], head: ['x', 4], wing_left: ['z', 6], wing_right: ['z', -6], tail: ['y', 9] }
const NAV_BOB = 0.15         // blocks up and down, the whole creature

// The scale at which the creature fits its room, turned as it is there, with room left to move
function navScale(room) {
  let width = 2 * Math.max(-NAV_MODEL.lo[0], NAV_MODEL.hi[0]), height = NAV_MODEL.hi[1] - NAV_MODEL.lo[1]
  let depth = NAV_MODEL.hi[2] - NAV_MODEL.lo[2], a = Math.abs(room.turn) * Math.PI / 180
  let across = width * Math.cos(a) + depth * Math.sin(a), along = width * Math.sin(a) + depth * Math.cos(a)
  return Math.min((room.w - 0.4) * 16 / across, (room.h - 0.8) * 16 / height, (room.d - 0.2) * 16 / along)
}

// The transformation of one piece in one of the two poses (phase 0 or 1), as SNBT.
// The game draws an item display turned by half a turn around y: the displays are turned half a turn more than the
// creature faces, and x and z are mirrored here.
function navPose(piece, room, phase) {
  let s = navScale(room), sign = phase ? 1 : -1, move = NAV_MOVES[piece.name]
  let cy = (NAV_MODEL.lo[1] + NAV_MODEL.hi[1]) / 2, cz = (NAV_MODEL.lo[2] + NAV_MODEL.hi[2]) / 2
  let t = [-piece.pivot[0] * s / 16, (piece.pivot[1] - cy) * s / 16 + room.h / 2 + sign * NAV_BOB, -(piece.pivot[2] - cz) * s / 16]
  let half = sign * move[1] * Math.PI / 360, q = [0, 0, 0, Math.cos(half)]
  if (move[0] === 'x') q[0] = -Math.sin(half)
  else if (move[0] === 'y') q[1] = Math.sin(half)
  else q[2] = -Math.sin(half)
  let f = list => '[' + list.map(n => n.toFixed(4) + 'f').join(',') + ']'
  return `transformation:{translation:${f(t)},left_rotation:${f(q)},scale:${f([s, s, s])},right_rotation:[0f,0f,0f,1f]}`
}

function navTick(server, phase) {
  let near = 0
  server.players.forEach(p => { near += resultat(server, `execute at ${p.username} run tag @e[type=marker,tag=nav_tank,distance=..${NAV_NEAR}] add nav_near`) })
  if (!near) return
  let run = command => server.runCommandSilent(command)
  // one marker per tank: a structure placed again brings a second one
  run('execute as @e[type=marker,tag=nav_near] at @s run tag @e[type=marker,tag=nav_near,distance=..0.5,limit=1,sort=arbitrary] add nav_first')
  run('kill @e[type=marker,tag=nav_near,tag=!nav_first]')
  Object.keys(NAV_ROOMS).forEach(name => {
    let room = NAV_ROOMS[name], at = `execute as @e[type=marker,tag=nav_near,tag=${name}] at @s`
    NAV_MODEL.pieces.forEach(piece => {
      let part = `type=item_display,tag=nav_p_${piece.name},distance=..0.5`
      run(`${at} unless entity @e[${part}] run summon minecraft:item_display ~ ~ ~ {Tags:["nav_part","nav_new","nav_p_${piece.name}"],` +
        `item:{id:"minecraft:structure_void",count:1,components:{"minecraft:custom_model_data":${piece.cmd}}},item_display:"none",` +
        `brightness:{sky:15,block:13},width:0f,height:0f,${navPose(piece, room, phase)}}`)
      run(`${at} run tag @e[${part},limit=1,sort=arbitrary] add nav_keep`)
      run(`${at} run kill @e[${part},tag=!nav_keep]`)
      run(`${at} run data merge entity @e[${part},limit=1] {start_interpolation:0,interpolation_duration:${NAV_EVERY},${navPose(piece, room, phase)}}`)
    })
    run(`${at} run tp @e[type=item_display,tag=nav_new,distance=..0.5] ~ ~ ~ ~${180 + room.turn} 0`)
    run('tag @e[type=item_display,tag=nav_new] remove nav_new')
    run('tag @e[type=item_display,tag=nav_keep] remove nav_keep')
    // the orange gas, behind the creature
    run(`${at} positioned ^ ^${room.h / 2} ^-${(room.d / 2 - 0.4).toFixed(2)} run particle minecraft:dust{color:[1.0,0.55,0.15],scale:2.0} ~ ~ ~ ${(room.w / 5).toFixed(2)} ${(room.h / 4).toFixed(2)} 0.2 0 14`)
  })
  run('tag @e[type=marker,tag=nav_near] remove nav_first')
  run('tag @e[type=marker,tag=nav_near] remove nav_near')
}

ServerEvents.tick(e => {
  if (e.server.tickCount % NAV_EVERY !== 7) return
  navTick(e.server, Math.floor(e.server.tickCount / NAV_EVERY) % 2)
})
