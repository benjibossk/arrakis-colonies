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

// What a script wants told and that leaves no other trace, in words and '|' (at most 40): "notes done: rally village spice".
// The number makes the same words new each time. No rule of the game reads dune_notes; a failure never stops the caller
function playNote(s, words) {
  try {
    if (!playLogOn()) return
    // a player can come in before the first look, which tells nothing: the log must know the document first
    if (!playLogLooks) PlayLogJava.watch(s, s.persistentData)
    let notes = JSON.parse(String(s.persistentData.getString('dune_notes')) || '{}')
    if (!notes.done) notes.done = {}
    notes.n = (notes.n || 0) + 1
    notes.done[words] = notes.n
    s.persistentData.putString('dune_notes', JSON.stringify(notes))
  } catch (err) { console.warn('[dune] not told to the play log: ' + words + ' ' + err) }
}

ServerEvents.loaded(e => {
  playLogLooks = 0
  // the log tells nothing of a document it sees for the first time: it must be there before the first note
  if (!String(e.server.persistentData.getString('dune_notes'))) e.server.persistentData.putString('dune_notes', '{"done":{}}')
})
ServerEvents.tick(e => {
  if (e.server.getTickCount() % PLAY_LOG_LOOK != 131 || !playLogOn()) return
  try { playLogLook(e.server) } catch (err) {
    console.warn('[dune] the play log stops: ' + err)
    PlayLogJava = null
  }
})
