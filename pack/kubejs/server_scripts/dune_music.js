// Tells each client what the music engine cannot see (mods-src/dune-pillards, Musique.java): the House the player serves,
// if they stand in their own colony, in a sietch, Arrakeen or near a harvest, and the victories and other moments.
// The engine finds the rest by itself: planet, night, fight, worm, death, funeral, ornithopter flight.
const MusicColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const musicSent = {}
const DuneLieux = Java.tryLoadClass('fr.dune.pillards.Lieux')
// Spice sand dug by hand: MUSIC_DUG blocks within a minute are a harvest, for 45 seconds after the last one
const MUSIC_DUG = 6
const musicDug = {}      // uuid -> { n, from, until }, in server ticks

// 'duel', 'harvest', 'sietch', 'arrakeen' or ''. duelOf comes from dune_duel.js, harvSite, deepBox and harvDist come from dune_harvest.js and dune_storms.js
function musicPlace(p) {
  if (duelOf(p)) return 'duel'
  if (String(p.level.dimension) != 'dune:arrakis') return ''
  const dug = musicDug[p.uuid]
  if (dug && p.server.tickCount < dug.until) return 'harvest'
  const site = harvSite(p.server)
  if (site != null && site.phase == 'work' && harvDist(site, p).d < 80) return 'harvest'
  return DuneLieux ? String(DuneLieux.de(p)) : ''
}

BlockEvents.broken('dunemm:spice_sand', e => {
  const p = e.player
  if (!p) return
  const now = p.server.tickCount
  let dug = musicDug[p.uuid]
  if (!dug || (now - dug.from > 1200 && now >= dug.until)) dug = musicDug[p.uuid] = { n: 0, from: now, until: 0 }
  if (++dug.n >= MUSIC_DUG) dug.until = now + 900
})

function musicTell(p) {
  const house = String(p.persistentData.getString('faction'))
  const colony = MusicColonies.getInstance().getColonyByPosFromWorld(p.level, p.blockPosition())
  const home = colony != null && colony.getPermissions().getPlayers().containsKey(p.uuid)
  const place = musicPlace(p)
  const state = house + home + place
  if (musicSent[p.uuid] == state) return
  musicSent[p.uuid] = state
  p.sendData('dune_music', { house: house, colony: home, place: place })
}

// moment: 'victory', 'defeat', 'credits', 'voyage' or 'council'
function musicMoment(p, moment) {
  p.sendData('dune_music', { moment: moment })
}

PlayerEvents.loggedIn(e => { delete musicSent[e.player.uuid] })
PlayerEvents.loggedOut(e => { delete musicSent[e.player.uuid]; delete musicDug[e.player.uuid] })
PlayerEvents.tick(e => { if (e.player.tickCount % 40 == 0) musicTell(e.player) })
