// Glowglobe: a lamp on suspensors. Placed as a block it stays where it is put (break it to take it back);
// used in the air it leaves the pack and follows its owner. The follower is an item display with a light
// block under it, moved a few times a second.

const GLOW_TAG = 'dune_glow'            // on the owner while the globe follows, and on the display
const GLOW_EVERY = 4                    // ticks between two moves
const GLOW_SEEN = 'dune_glow_seen'      // a display that comes back with its chunk is a left-over

const glowGlobes = {}                   // player name -> display entity (only while following)

// Where each light block is, so that none stays behind after a logout, a crash or a script reload
function glowLights(server) {
  try { return JSON.parse(String(server.persistentData.getString('glow_lights')) || '{}') } catch (err) { return {} }
}
function glowSaveLights(server, lights) { server.persistentData.putString('glow_lights', JSON.stringify(lights)) }

// false while the chunk of the light is not loaded: try again later
function glowDouse(server, at) {
  let pos = at[1] + ' ' + at[2] + ' ' + at[3]
  if (!resultat(server, `execute in ${at[0]} if loaded ${pos}`)) return false
  server.runCommandSilent(`execute in ${at[0]} if block ${pos} minecraft:light run setblock ${pos} minecraft:air`)
  return true
}

// The record moves to a waiting name: the next sweep douses it, whenever its chunk is there
function glowForget(server, name) {
  let lights = glowLights(server), at = lights[name]
  if (!at) return
  delete lights[name]
  if (!glowDouse(server, at)) lights['~' + Date.now() + name] = at
  glowSaveLights(server, lights)
}

function glowDiscard(server, name) {
  let globe = glowGlobes[name]
  if (globe && globe.isAlive()) globe.discard()
  delete glowGlobes[name]
  glowForget(server, name)
}

function glowStop(p) {
  p.removeTag(GLOW_TAG)
  glowDiscard(p.server, String(p.username))
}

function glowMove(p) {
  let name = String(p.username), dim = String(p.level.dimension)
  let look = p.getLookAngle(), len = Math.max(0.01, Math.sqrt(look.x() * look.x() + look.z() * look.z()))
  let fx = look.x() / len, fz = look.z() / len
  // beside the right shoulder, a little behind, bobbing on its suspensors
  let x = p.x - fz * 0.8 - fx * 0.3, z = p.z + fx * 0.8 - fz * 0.3
  let y = p.y + 1.9 + Math.sin(p.server.tickCount / 12) * 0.08
  let globe = glowGlobes[name]
  if (!globe || !globe.isAlive() || String(globe.level.dimension) !== dim) {
    if (globe && globe.isAlive()) globe.discard()
    p.server.runCommandSilent(`execute in ${dim} run kill @e[type=minecraft:item_display,tag=${GLOW_TAG}_${name}]`)
    globe = p.level.createEntity('minecraft:item_display')
    globe.mergeNbt('{item:{id:"dune:glowglobe",count:1},brightness:{sky:15,block:15},billboard:"vertical",teleport_duration:4}')
    globe.setPosition(x, y, z)
    globe.addTag(GLOW_TAG)
    globe.addTag(GLOW_TAG + '_' + name)
    globe.spawn()
    glowGlobes[name] = globe
  } else globe.setPosition(x, y, z)

  let at = [dim, Math.floor(x), Math.floor(y), Math.floor(z)]
  let lights = glowLights(p.server), old = lights[name]
  if (old && old.join(' ') === at.join(' ')) return
  // only ever light a block of air: walls, water and other people's lamps stay as they are
  if (!resultat(p.server, `execute in ${dim} if block ${at[1]} ${at[2]} ${at[3]} minecraft:air run setblock ${at[1]} ${at[2]} ${at[3]} minecraft:light[level=15]`)) return
  glowForget(p.server, name)
  lights = glowLights(p.server)
  lights[name] = at
  glowSaveLights(p.server, lights)
}

ItemEvents.rightClicked('dune:glowglobe', e => {
  const p = e.player
  if (p.isSpectator()) return
  if (p.getTags().contains(GLOW_TAG)) {
    glowStop(p)
    p.setStatusMessage(TR('glow.back').color('gray'))
  } else {
    p.addTag(GLOW_TAG)
    glowMove(p)
    p.setStatusMessage(TR('glow.follow').color('gold'))
  }
  p.swing(e.hand, true)
})

ServerEvents.tick(e => {
  const server = e.server, t = server.tickCount
  if (t % GLOW_EVERY === 1) server.players.forEach(p => {
    if (!p.getTags().contains(GLOW_TAG)) return
    if (p.isSpectator() || !p.isAlive() || p.inventory.countItem(Item.of('dune:glowglobe').item) < 1) glowStop(p)
    else glowMove(p)
  })
  if (t % 100 !== 41) return
  // lights without a follower: left by a crash or a reload, or waiting for their chunk
  let lights = glowLights(server), changed = false
  Object.keys(lights).forEach(name => {
    if (glowGlobes[name] || !glowDouse(server, lights[name])) return
    delete lights[name]
    changed = true
  })
  if (changed) glowSaveLights(server, lights)
})

PlayerEvents.loggedOut(e => glowStop(e.player))
PlayerEvents.loggedIn(e => e.player.removeTag(GLOW_TAG))

EntityEvents.spawned('minecraft:item_display', e => {
  const display = e.entity
  if (!display.getTags().contains(GLOW_TAG)) return
  if (display.persistentData.getBoolean(GLOW_SEEN)) e.cancel()
  else display.persistentData.putBoolean(GLOW_SEEN, true)
})
