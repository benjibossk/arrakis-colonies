// House of the player, sent by server_scripts/dune_music.js, handed to the music engine of the dune-pillards mod.
const DuneMusic = Java.tryLoadClass('fr.dune.pillards.Musique')

NetworkEvents.dataReceived('dune_music', e => {
  if (!DuneMusic) return
  if (e.data.contains('moment')) DuneMusic.moment(String(e.data.getString('moment')))
  else {
    DuneMusic.maison(String(e.data.getString('house')))
    DuneMusic.colonie(!!e.data.getBoolean('colony'))
    DuneMusic.lieu(String(e.data.getString('place')))
  }
})
