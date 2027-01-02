// What the convoys (dune_convoy.js) and the outposts (dune_outpost.js) share: their soldiers, the limit, debts to players.
// docs/LIVING_STORY.md, section 3.8. The figures saved by each system are the truth; an entity is only a view of them,
// shown while a player is near, so a restart or an unloaded chunk can neither copy nor lose anything.
// Nothing here walks the entities unless a system asked for it this second.

const FIELD_SESSION = 'dfd' + Math.floor(Math.random() * 1e9)
const FIELD_CAP = 120          // soldiers on the planet, all systems together (dune_battle.js has the same)
const FIELD_ALIVE = 24         // enemies of one fight at the same time
const FIELD_SEE = 48           // a player this close takes part
const fieldMem = { summoning: false, live: 0, clean: false, owed: true, tagged: [], clock: 0 }

// ---------- soldiers ----------
// One walk: the soldiers of each group, both sides, and those of the other systems
function fieldScan(s) {
  const ix = { groups: {}, cart: [], others: 0, total: 0 }
  frontLevel(s).getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.isEmpty() || !en.isAlive()) return
    if (tags.contains('dune_field')) {
      if (!tags.contains(FIELD_SESSION)) { en.discard(); return }
      if (tags.contains('dune_field_cart')) { ix.cart.push(en); return }
      let key = ''
      tags.forEach(t => { if (String(t).indexOf('dfg_') == 0) key = String(t).substring(4) })
      let g = ix.groups[key] = ix.groups[key] || { ours: [], theirs: [] }
      g[tags.contains('dune_field_ours') ? 'ours' : 'theirs'].push(en)
      ix.total++
    } else if (tags.contains('dune_front') || tags.contains('dune_battle') || tags.contains('dop') || tags.contains('drd') || tags.contains('dco') || tags.contains('dune_gb') ||
      (tags.contains('dune_vet') && !tags.contains('vet_view') && !tags.contains('vet_npc'))) ix.others++
  })
  fieldMem.live = ix.total
  return ix
}
const fieldGroup = (ix, key) => ix.groups[key] || { ours: [], theirs: [] }
// Soldiers standing for a convoy or an outpost, for the limits of the other systems
const fieldLive = () => fieldMem.live
function fieldRoom(s, ix) {
  const set = s.persistentData.getInt('dune_front_soldiers')
  return Math.max(0, (set > 0 ? set : FIELD_CAP) - ix.total - ix.others - (typeof fallLive == 'function' ? fallLive() : 0))
}
const fieldLoaded = (s, x, z) => frontLevel(s).isLoaded(new FrontPos(Math.floor(x), 64, Math.floor(z)))
// at, to: { x, z }. Counted in ix at once, so that one second never goes over the limit
// more: NBT added by the system that calls (dune_lands_fight.js: the health of its soldiers)
function fieldSummon(s, ix, key, troop, side, at, to, order, leader, more) {
  // at.exact: a floor already found (dune_betrayal.js), taken as it is
  const x = Math.floor(at.x + (at.exact ? 0 : Math.random() * 5 - 2)), z = Math.floor(at.z + (at.exact ? 0 : Math.random() * 5 - 2))
  if (!fieldLoaded(s, x, z) || !fieldLoaded(s, to.x, to.z) || fieldRoom(s, ix) <= 0) return false
  const level = frontLevel(s), y = at.exact ? at.y : frontHigh(level, x, z), ty = to.exact ? to.y : frontHigh(level, Math.floor(to.x), Math.floor(to.z))
  fieldRun(s, `summon dune_creatures:${troop} ${x + 0.5} ${y} ${z + 0.5} {Tags:["dune_field","dune_field_${side}","${FIELD_SESSION}","dfg_${key}"],` +
    `DuneSide:"${side}",DuneGroup:"${key}",DuneOrder:"${order}",DunePost:[I;${Math.floor(to.x)},${ty},${Math.floor(to.z)}]${leader ? ',DuneLeader:' + leader : ''},PersistenceRequired:1b${more || ''}}`)
  ix.total++
  fieldMem.live = ix.total
  return true
}
function fieldRun(s, cmd) {
  fieldMem.summoning = true
  try { frontRun(s, cmd) } finally { fieldMem.summoning = false }
}
// The UUID of an entity as the game saves it: four whole numbers
function fieldUuid(en) {
  const hex = String(en.uuid).replace(/-/g, '')
  return '[I;' + Array.from([0, 8, 16, 24]).map(i => parseInt(hex.substring(i, i + 8), 16) | 0).join(',') + ']'
}
const fieldDismiss = g => { g.ours.concat(g.theirs).forEach(en => en.discard()); g.ours = []; g.theirs = [] }
// One that comes back with its ground was left behind: it is not in the figures of the moment
Array.from(['dune_creatures:atreides_trooper', 'dune_creatures:harkonnen_trooper', 'dune_creatures:harkonnen_rifleman',
  'dune_creatures:harkonnen_overseer', 'dune_creatures:corrino_trooper', 'dune_creatures:sardaukar', 'dune_creatures:fremen_warrior',
  'dune_creatures:fremen_rifleman', 'dune_creatures:smuggler_trooper', 'dune_creatures:brigand',
  'dune_creatures:brigand_rifleman', 'dune_vehicles:buggy']).forEach(type => {
  EntityEvents.spawned(type, e => {
    if (!fieldMem.summoning && e.entity.getTags().contains('dune_field')) e.cancel()
  })
})

// ---------- players ----------
// Enemies only aim at players who carry the tag of the front
function fieldFighters(p) {
  p.addTag('dune_front_fighter') // every time: the end of a front or of a battle takes the tag from everybody
  if (fieldMem.tagged.indexOf(frontId(p)) < 0) fieldMem.tagged.push(frontId(p))
}
function fieldPeace(s) {
  if (!fieldMem.tagged.length) return
  if (!frontMem.bat && !frontMem.muster && !(typeof battleBusy == 'function' && battleBusy()) && !(typeof btrBusy == 'function' && btrBusy()))
    joueurs(s).filter(p => fieldMem.tagged.indexOf(frontId(p)) >= 0).forEach(p => p.removeTag('dune_front_fighter'))
  fieldMem.tagged = []
}
const fieldNear = (s, at, far) => joueurs(s).filter(p => p.isAlive() && frontFar(p, at.x, at.z) <= far)
const fieldBar = (s, list, json) => list.forEach(p => s.runCommandSilent(`title ${p.username} actionbar ${json}`))

// Items due to a player: given at once, or when they are back and alive
function fieldGive(s, id, item, n, src) {
  if (n <= 0) return
  const p = frontOnline(s, id)
  if (p && p.isAlive()) {
    for (let left = n; left > 0; left -= 16) p.give(Item.of(item, Math.min(16, left)))
    ledItem(p, item, n, src) // dune_ledger.js
    return
  }
  // src null: handed over from what was owed, which ledAway booked aside
  if (item === 'dune:solari' && src !== null) ledAway(s, id, src, n)
  const all = frontJson(s, 'dune_field_owed', {})
  all[id] = all[id] || {}
  all[id][item] = (all[id][item] || 0) + n
  frontKeep(s, 'dune_field_owed', all)
  fieldMem.owed = true
}
function fieldPay(s) {
  const all = frontJson(s, 'dune_field_owed', {}), ids = Object.keys(all)
  if (!ids.length) { fieldMem.owed = false; return }
  const here = ids.filter(id => { let p = frontOnline(s, id); return !!p && p.isAlive() })
  if (!here.length) return
  const due = here.map(id => [id, all[id]])
  here.forEach(id => { delete all[id] })
  frontKeep(s, 'dune_field_owed', all) // struck before it is given: never twice
  due.forEach(d => {
    Object.keys(d[1]).forEach(item => {
      fieldGive(s, d[0], item, d[1][item], null)
      if (item === 'dune:solari') ledPaid(frontOnline(s, d[0]), d[1][item], 'field.owed')
    })
    frontOnline(s, d[0]).tell(TR('field.owed').color('green'))
  })
}

// ---------- the clock ----------
function fieldSecond(s) {
  fieldMem.clock++
  if (!fieldMem.clean) { fieldMem.clean = true; fieldScan(s) } // soldiers of before a /reload, loaded already
  if (fieldMem.owed && fieldMem.clock % 5 == 0) fieldPay(s)
  // the systems say whether they have something in the world; without it no entity is looked at
  const cart = convoyShown(s), post = outpostShown(s), land = typeof landsShown == 'function' && landsShown(s) // dune_lands.js
  const spice = typeof sprShown == 'function' && sprShown(s) // dune_spr.js
  const amb = typeof ambShown == 'function' && ambShown(s) // dune_ambush.js
  const guide = typeof mprShown == 'function' && mprShown(s) // dune_missionaria.js
  const sup = typeof supHunted == 'function' && supHunted(s) // dune_supply.js: its own soldiers, only the tag is kept here
  const flag = typeof bnrHunted == 'function' && bnrHunted(s) // dune_standard.js: the same
  const busy = cart || post || land || spice || amb || guide
  if (!busy && !fieldMem.live) { if (!sup && !flag) fieldPeace(s); return }
  const ix = fieldScan(s)
  const war = convoySecond(s, ix), siege = outpostSecond(s, ix), day = typeof landsSecond == 'function' && landsSecond(s, ix)
  const harvest = typeof sprSecond == 'function' && sprSecond(s, ix)
  const raid = typeof ambSecond == 'function' && ambSecond(s, ix)
  if (typeof mprSecond == 'function' && guide) mprSecond(s, ix) // guides fight, but nobody is made a target for them
  if (!war && !siege && !day && !harvest && !flag && !sup && !raid) fieldPeace(s)
  fieldMem.live = ix.total
}
ServerEvents.tick(e => {
  if (e.server.tickCount % 20 == 5) {
    if (e.server.players.size() > 0) fieldSecond(e.server)
    else if (fieldMem.live || convoyCarts().length) fieldEmptied(e.server)
  }
  if (e.server.tickCount % 2 == 0) {
    convoyRoll(e.server)
    if (typeof ambRoll == 'function') ambRoll(e.server)
  }
})
// The last player left: nothing stays in the world, the figures wait
function fieldEmptied(s) {
  const ix = fieldScan(s)
  Object.keys(ix.groups).forEach(k => fieldDismiss(ix.groups[k]))
  ix.cart.forEach(en => en.discard())
  convoyMem.run = {}
  fieldMem.live = 0
  fieldMem.tagged = []
}
