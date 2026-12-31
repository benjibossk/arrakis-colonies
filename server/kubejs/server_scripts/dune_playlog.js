// The play log (docs/PLAY_LOG.md) is written by the dune_pillards mod. This script only hands it the saved state of the
// pack's scripts, so no other script has to call it: it sees operations start and close, steps, lots and ages by itself.
// With an older copy of the mod there is no log and nothing else changes.
let PlayLogJava = null
try { PlayLogJava = Java.loadClass('fr.dune.pillards.journal.PlayLogMod') } catch (err) { console.info('[dune] no play log: the dune_pillards mod is older') }
const PLAY_LOG_LOOK = 200 // ticks
let playLogLooks = 0

const playLogOn = () => PlayLogJava != null && PlayLogJava.on()

function playLogLook(s) {
  PlayLogJava.watch(s, s.persistentData)
  s.players.forEach(p => PlayLogJava.house(p, String(p.persistentData.getString('faction'))))
  // the list of the lots reads many documents: at the first look, then every five minutes
  if (playLogLooks++ % 30 == 0) PlayLogJava.lots(lotsList(s).join('\n')) // dune_lots.js
}

ServerEvents.loaded(e => { playLogLooks = 0 })
ServerEvents.tick(e => {
  if (e.server.getTickCount() % PLAY_LOG_LOOK != 131 || !playLogOn()) return
  try { playLogLook(e.server) } catch (err) {
    console.warn('[dune] the play log stops: ' + err)
    PlayLogJava = null
  }
})
