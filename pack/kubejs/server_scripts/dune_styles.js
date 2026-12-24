// Building style of the House: proposed first in the build tool, on the planet where the player stands.
// The styles of the other Houses are hidden and refused by the dune-pillards mod (StyleLock.java) once the oath is sworn.
const STYLE_HOUSE = {
  atreides: 'House Atreides - Arrakis', harkonnen: 'House Harkonnen - Giedi Prime', corrino: 'House Corrino - Kaitain',
  bene_gesserit: 'Bene Gesserit - Wallach IX', smugglers: 'Smugglers - Canyon Town', fremen: 'Fremen - Sietch'
}
const StyleLockServer = Java.tryLoadClass('fr.dune.pillards.StyleLock')
// Same news for the kits of the House ships (mods-src/dune-ships, HouseLock.java)
const ShipHouseLock = Java.tryLoadClass('fr.dune.ships.HouseLock')
const styleSent = {}

function styleTell(p) {
  const house = String(p.persistentData.getString('faction'))
  const pack = house == 'atreides' && String(p.level.dimension) == 'dune:caladan' ? 'House Atreides - Caladan' : STYLE_HOUSE[house] || ''
  if (styleSent[String(p.uuid)] == house + pack) return
  styleSent[String(p.uuid)] = house + pack
  if (StyleLockServer) StyleLockServer.server(String(p.uuid), house)
  if (ShipHouseLock) ShipHouseLock.server(String(p.uuid), house)
  p.sendData('dune_style', { house: house, pack: pack })
}

// Nothing is sent before the client asks: it is not listening yet at the login
PlayerEvents.loggedIn(e => {
  if (StyleLockServer) StyleLockServer.server(String(e.player.uuid), String(e.player.persistentData.getString('faction')))
  if (ShipHouseLock) ShipHouseLock.server(String(e.player.uuid), String(e.player.persistentData.getString('faction')))
})
PlayerEvents.loggedOut(e => { delete styleSent[String(e.player.uuid)] })
NetworkEvents.dataReceived('dune_style_ask', e => {
  delete styleSent[String(e.player.uuid)]
  styleTell(e.player)
})
// After a /reload nobody asks again: those who have been here for a while are told anyway
PlayerEvents.tick(e => {
  let p = e.player
  if (p.tickCount % 40 == 10 && (styleSent[String(p.uuid)] !== undefined || p.tickCount > 600)) styleTell(p)
})
