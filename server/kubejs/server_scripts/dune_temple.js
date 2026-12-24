// The temple of the desert (structure dune:alia_temple, one per world, between Arrakeen and Carthag).
// Under the meditation room lies a relic in a red case: once a game day a player may leave spice there. The case answers
// with a short blessing, and the first offerings raise the standing with the Fremen; the later ones do not,
// so that the shrine never replaces the story.
// The marker alia_shrine stays in the world (dune_camps.js only takes its dune_spawn tag away). Search of the place: placePos.
const SHRINE = { spice: 4, rep: 2, paid: 10, reach: 6, refuse: ['harkonnen', 'corrino'] }

function shrineOffer(p) {
  const d = p.persistentData, day = Math.floor(Number(p.server.overworld().time) / 24000) + 1
  if (SHRINE.refuse.indexOf(String(getFaction(p))) >= 0) { p.tell(TR('temple.refused').color('red')); return }
  if (d.getInt('shrine_day') == day) { p.tell(TR('temple.done').color('gray')); return }
  if (dvCount(p, 'dunemm:spice') < SHRINE.spice) { p.tell(TR('temple.ask', String(SHRINE.spice)).color('gold')); return }
  d.putInt('shrine_day', day)   // first, so that two quick clicks take one offering
  dvTake(p, 'dunemm:spice', SHRINE.spice)
  p.potionEffects.add('minecraft:regeneration', 400, 0)
  p.potionEffects.add('minecraft:absorption', 6000, 1)
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.beacon.power_select', 'player', 1, 0.6)
  p.tell(TR('temple.blessed').color('gold'))
  const n = d.getInt('shrine_count') + 1
  d.putInt('shrine_count', n)
  if (n <= SHRINE.paid) addRep(p, SHRINE.rep, 'shrine', 'fremen')
}
// The whole altar answers, not only the glass: standing in front of it one aims at the pillar or at the shelf.
const SHRINE_BLOCKS = ['minecraft:red_stained_glass', 'minecraft:polished_blackstone_slab', 'minecraft:chiseled_polished_blackstone', 'minecraft:shroomlight']
SHRINE_BLOCKS.forEach(id => BlockEvents.rightClicked(id, e => {
  const p = e.player, b = e.block
  if (!p || String(e.hand) != 'MAIN_HAND' || String(p.level.dimension) != 'dune:arrakis') return
  if (!resultat(e.server, `execute in dune:arrakis positioned ${b.x} ${b.y} ${b.z} if entity @e[type=marker,tag=alia_shrine,distance=..${SHRINE.reach + 4}]`)) return
  shrineOffer(p)
  e.cancel()
}))

// Where a place built once per world stands: searched once, then kept. The naib of a sietch tells it to those his people know,
// the Keep of Muad'Dib only to those the Fremen trust.
const KEEP_TRUST = 40
function placePos(server, key, structure) {
  const d = server.persistentData
  if (d.contains(key + '_x')) return { x: d.getInt(key + '_x'), z: d.getInt(key + '_z') }
  let at = null
  try {
    at = server.getLevel('dune:arrakis').findNearestMapStructure(ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse(structure)), new ArkPos(0, 80, 0), 100, false)
  } catch (err) { console.error(`[dune] ${structure} could not be located: ${err}`) }
  if (!at) return null
  d.putInt(key + '_x', at.x)
  d.putInt(key + '_z', at.z)
  return { x: at.x, z: at.z }
}
function templeTold(p) {
  const at = placePos(p.server, 'temple', 'dune:alia_temple')
  if (at) p.tell(TR('temple.where', String(at.x), String(at.z)).color('aqua'))
  const old = placePos(p.server, 'veterans', 'dune:veterans_district')
  if (old) p.tell(TR('temple.veterans', String(old.x), String(old.z)).color('aqua'))
  if (getRep(p, 'fremen') < KEEP_TRUST) return
  const keep = placePos(p.server, 'keep', 'dune:imperial_keep')
  if (keep) p.tell(TR('temple.keep', String(keep.x), String(keep.z)).color('aqua'))
}
