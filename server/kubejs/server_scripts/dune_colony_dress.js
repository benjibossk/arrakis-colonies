// The colony of a player wears the outfit of a House, like the villages and the towns.
// MineColonies founds every colony with the texture style "default": its guards then have the vanilla body, and the iron
// or the leather they ask for is drawn on it. Under the style of a House, dune-pillards draws the outfit in relief and
// hides the armour, which keeps protecting. Nobody gave that style to a colony founded from the town hall.
// Every ten seconds, for each colony: the House its owner swore to, else the House of its building style, else the plain
// clothes of the free people (smugglers) until the oath. An oath or a defection is followed.
// A style given by somebody else (/dune_tenue, our villages and towns, a patron's choice) is left alone.
const CDR_EVERY = 200, CDR_KEY = 'dune_colony_dress', CDR_FREE = '?contrebande'
const CDR_OURS = 'a7e1de50-0000-4000-8000-'   // owners of our villages and towns: they dress their people themselves
const CdrColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
let cdrTick = 0

// ---------- rules, without the game ----------
// what a colony should wear: a House, or '?' + House while nothing tells which one
function cdrWant(oath, pack) {
  if (oath) return duneMaison(oath)
  return duneStyleMaison(pack) || CDR_FREE
}
const cdrStyle = want => { let h = want.replace('?', ''); return DUNE_STYLE[h] || h }
// style: worn now; was: what this script gave before ('' = nothing). True when the colony has to be dressed
function cdrDue(style, was, want) {
  if (style == 'default') return true
  if (!was || cdrStyle(was) != style) return false
  return was != want
}

// ---------- the game ----------
const cdrId = c => String(c.getDimension().location()) + '_' + c.getID()
function cdrOne(server, c) {
  const owner = String(c.getPermissions().getOwner())
  if (owner.indexOf(CDR_OURS) == 0) return
  const all = server.persistentData.getCompound(CDR_KEY), id = cdrId(c), was = String(all.getString(id))
  const want = cdrWant(String(server.persistentData.getCompound('dune_oaths').getString(owner)), c.getStructurePack())
  if (!cdrDue(String(c.getTextureStyleId()), was, want)) return
  // the people who live there keep their names: only those who come next take the names of the House
  c.setTextureStyle(cdrStyle(want))
  c.setNameStyle(cdrStyle(want))
  c.markDirty()
  all.putString(id, want)
  server.persistentData.put(CDR_KEY, all)
  console.info('dune_colony_dress: colony ' + id + ' wears ' + want)
}
// The clothes of a colony without a House say nothing of its side in the war (dune_raids.js)
function cdrFree(c) {
  const level = c.getWorld()
  return level != null && String(level.getServer().persistentData.getCompound(CDR_KEY).getString(cdrId(c))) == CDR_FREE
    && String(c.getTextureStyleId()) == cdrStyle(CDR_FREE)
}
ServerEvents.tick(event => {
  if (cdrTick++ % CDR_EVERY != 100) return
  CdrColonies.getInstance().getAllColonies().forEach(c => {
    try { cdrOne(event.server, c) } catch (err) { console.error('dune_colony_dress: ' + err) }
  })
})

// The mercenaries hired at the town hall: golden and chain armour on a vanilla body, a golden sword in the hand.
// They take the look of the House (marker read by dune-pillards) and its blade; the armour stays on them, unseen.
// Their blows do not depend on the weapon. Called by the sweep of dune_pillards.js.
function cdrMercenary(ent) {
  const c = ent.getColony(), style = c == null ? 'default' : String(c.getTextureStyleId())
  let house = duneMaison(style)
  if (!DUNE_LAME_GARDE[house]) house = 'contrebande'
  const look = 'dune:' + cdrStyle(house) + '/knight', named = ent.getCustomName()
  if (named != null && String(named.getStyle().getInsertion() || '') == look) return   // those hired before an oath change with it
  ent.setCustomName(Component.literal('Mercenary').insertion(look))
  ent.setItemSlot('mainhand', Item.of('dune:' + DUNE_LAME_GARDE[house]))
  ent.setDropChance('mainhand', 0)
}
