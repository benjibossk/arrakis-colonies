// Tells each client what the music engine cannot see (mods-src/dune-pillards, Musique.java): the House the player serves,
// if they stand in their own colony, and the victories. The engine finds the rest by itself: planet, night, fight, worm, death.
const MusicColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const musicSent = {}

function musicTell(p) {
  const house = String(p.persistentData.getString('faction'))
  const colony = MusicColonies.getInstance().getColonyByPosFromWorld(p.level, p.blockPosition())
  const home = colony != null && colony.getPermissions().getPlayers().containsKey(p.uuid)
  if (musicSent[p.uuid] == house + home) return
  musicSent[p.uuid] = house + home
  p.sendData('dune_music', { house: house, colony: home })
}

// moment: 'victory', 'defeat' or 'credits'
function musicMoment(p, moment) {
  p.sendData('dune_music', { moment: moment })
}

PlayerEvents.loggedIn(e => { delete musicSent[e.player.uuid] })
PlayerEvents.loggedOut(e => { delete musicSent[e.player.uuid] })
PlayerEvents.tick(e => { if (e.player.tickCount % 40 == 0) musicTell(e.player) })
