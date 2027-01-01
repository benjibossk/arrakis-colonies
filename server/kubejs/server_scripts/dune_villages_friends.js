// What a village does for a friend (docs/LIVING_VILLAGES.md, section 4): 40 of standing for the team, and no raid lost today.
// A bed: who dies comes back in the village, until they sleep elsewhere.
// A guide: the way to the last rumour this player heard here, above the hotbar, until they are there or the next day is over.
// A better price: the trader of the day asks about a third less. It is the game's own discount, for one player at a time.
const VFR = {
  tier: 2, home: 48,        // VIL.tiers; blocks from the chief to the trader, and around a bed already taken
  every: 20, near: 96,      // ticks between two looks; blocks: the place is there (VRU.there)
  deal: 20                  // ticks of the discount: only the opening of the stall counts
}
const VFR_KEY = 'dune_guide'

// ---------- rules ----------
const vfrFriend = (s, p, v) => vilGuest(p, v) && vilTier(vilTeam(v, planTeam(p))) >= VFR.tier && !vilRaided(v, vrdTime(s))
function vfrGuide(p) {
  const raw = String(p.persistentData.getString(VFR_KEY) || '')
  return raw ? JSON.parse(raw) : null
}
// the last place this player heard of here
function vfrPlace(v, id) {
  const m = v.folk[id]
  return m && m.h && m.h.length ? m.h[m.h.length - 1] : null
}
// does this player already come back in this village?
function vfrSleeps(p, v) {
  const at = p.getRespawnPosition()
  return !!at && String(p.getRespawnDimension().location()) == v.dim && Math.hypot(at.getX() - v.x, at.getZ() - v.z) <= VFR.home
}

// ---------- the card (dune_villages.js) ----------
function vfrCard(s, p, v) {
  if (!vfrFriend(s, p, v)) return
  const row = []
  if (!vfrSleeps(p, v)) row.push('  ', dvButton('vil.bed_button', 'aqua', '/dune_village bed'))
  if (vfrGuide(p)) row.push('  ', dvButton('vil.guide_stop_button', 'dark_gray', '/dune_village guide'))
  else if (vfrPlace(v, String(p.uuid))) row.push('  ', dvButton('vil.guide_button', 'aqua', '/dune_village guide'))
  if (row.length) dvTellraw(s, p, row)
}
// the village where the player stands, when they are a friend there; or null with the reason told
function vfrHere(s, p) {
  const h = vilHere(p)
  if (!h) return null
  if (vilRaided(h.v, vrdTime(s))) return vilNo(p, 'raid.shut') || null
  return vfrFriend(s, p, h.v) ? h.v : vilNo(p, 'friend_no', VIL.tiers[VFR.tier]) || null
}
function vfrBed(s, p) {
  const v = vfrHere(s, p)
  if (!v) return
  if (!p.onGround()) return vilNo(p, 'bed_ground')
  const at = p.blockPosition()
  tentSet(p, `${v.dim} ${at.getX()} ${at.getY()} ${at.getZ()}`, true)   // dune_landing.js
  p.tell(TR('vil.bed', vilSietch(v)).color('green'))
}
function vfrAsk(s, p) {
  if (vfrGuide(p)) {   // the same button sends the guide away, wherever the player asked for them
    p.persistentData.putString(VFR_KEY, '')
    return p.tell(TR('vil.guide_left').color('gray'))
  }
  const v = vfrHere(s, p)
  if (!v) return
  const o = vfrPlace(v, String(p.uuid))
  if (!o) return vilNo(p, 'guide_none')
  p.persistentData.putString(VFR_KEY, JSON.stringify({ x: o[0], z: o[1], w: o[2], dim: v.dim, d: vilDay(s) }))
  p.tell(TR('vil.guide', TR('vil.place.' + o[2])).color('green'))
}

// ---------- the way ----------
function vfrWay(s, p, day) {
  const g = vfrGuide(p)
  if (!g) return
  if (day > g.d + 1) {
    p.persistentData.putString(VFR_KEY, '')
    return p.tell(TR('vil.guide_left').color('gray'))
  }
  if (String(p.level.dimension) != g.dim) return   // the guide waits
  const dx = g.x - p.x, dz = g.z - p.z, far = Math.hypot(dx, dz)
  if (far > VFR.near) return p.setStatusMessage(TR('vil.guide_bar', TR('vil.place.' + g.w), TR(directionKey(dx, dz)), Math.round(far / 10) * 10).color('gold'))   // dune_camps.js
  p.persistentData.putString(VFR_KEY, '')
  p.setStatusMessage(TR('vil.guide_there', TR('vil.place.' + g.w)).color('green'))
}
ServerEvents.tick(e => {
  const s = e.server
  if (s.getTickCount() % VFR.every != 9 || !vilOn(s)) return
  const day = vilDay(s)
  joueurs(s).forEach(p => {
    try { vfrWay(s, p, day) } catch (err) {
      console.error('[dune] a guide lost the way: ' + err)
      p.persistentData.putString(VFR_KEY, '')
    }
  })
})

// ---------- the price ----------
ItemEvents.entityInteracted(e => {
  const en = e.target, p = e.player, s = e.server
  if (!en || String(en.type) != 'minecraft:villager' || en.tags.contains('vil_guest') != true || !vilOn(s)) return
  const v = vilNear(vilLoad(s), String(p.level.dimension), en.x, en.z, VFR.home)
  if (v && vfrFriend(s, p, v)) p.potionEffects.add('minecraft:hero_of_the_village', VFR.deal, 0, true, false)
})
