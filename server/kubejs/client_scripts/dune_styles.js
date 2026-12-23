// House and style sent by server_scripts/dune_styles.js. The style becomes the one the build tool opens on; the player may still pick
// another one, among those StyleLock.java leaves in the list. MineColonies loads the styles after the login, hence the wait.
const DuneStyleLock = Java.tryLoadClass('fr.dune.pillards.StyleLock')
const DuneStylePacks = Java.tryLoadClass('com.ldtteam.structurize.storage.StructurePacks')
const DuneStyleLoader = Java.tryLoadClass('com.ldtteam.structurize.storage.ClientStructurePackLoader')
let duneStyleWanted = ''
let duneStyleTold = false

ClientEvents.loggedIn(e => { duneStyleTold = false })

NetworkEvents.dataReceived('dune_style', e => {
  duneStyleTold = true
  if (DuneStyleLock) DuneStyleLock.client(String(e.data.getString('house')))
  duneStyleWanted = String(e.data.getString('pack'))
})

ClientEvents.tick(e => {
  if (!DuneStylePacks || !e.player || String(DuneStyleLoader.loadingState) != 'FINISHED_SYNCING') return
  if (!duneStyleTold && e.player.tickCount % 40 == 0) e.player.sendData('dune_style_ask', {})
  if (!duneStyleWanted) return
  if (DuneStylePacks.getStructurePack(duneStyleWanted)) DuneStylePacks['switchSelectedPack(java.lang.String)'](duneStyleWanted)
  else console.warn('Building style not found: ' + duneStyleWanted)
  duneStyleWanted = ''
})
