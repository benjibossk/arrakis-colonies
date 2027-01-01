// What people say in a village (docs/LIVING_VILLAGES.md, section 5).
// Rumours: the rumour of the day names a real place not far away. It is known from the placement of its set, like the villages of
// dune_villages_roads.js: nothing is generated, no chunk is loaded, and one square of the grid is looked at in a tick. Who heard it
// and goes there is better known in the village, and the village speaks of another place.
// Passers-by: once a day, somebody who walks near says what the village needs, or who led it before.
const VRU = {
  every: 100, far: 900, close: 160,   // ticks between two looks; blocks from the village to a place worth a word
  there: 96, give: 4,                 // blocks: the place is found; points for it
  heard: 3, seen: 24,                 // rumours a player keeps in mind for a village; places a village no longer speaks of
  home: 48, talk: 14                  // blocks from the chief; from a passer-by
}
// by world: the sets and the words for them (dune.vil.place.*). The great places of the story are not given away
const VRU_WORLDS = {
  'dune:arrakis': [['crashed_ornithopter', 'thopter'], ['harvester_wreck', 'harvester'], ['carryall_drop', 'carryall'], ['fremen_ruins', 'ruins'], ['sietch_cistern', 'cistern'],
    ['desert_watch', 'watch'], ['qanat_ring', 'qanat'], ['rock_arches', 'arch'], ['fremen_village', 'village'], ['smugglers_village', 'village']],
  'dune:caladan': [['caladan_village', 'village'], ['caladan_hamlet', 'hamlet'], ['caladan_keep', 'keep']],
  'dune:giedi_prime': [['giedi_village', 'village'], ['giedi_outpost', 'outpost'], ['giedi_sites', 'works']],
  'dune:kaitain': [['kaitain_village', 'village'], ['kaitain_sites', 'palace']],
  'dune:salusa_secundus': [['salusa_village', 'village'], ['salusa_sites', 'yard']],
  'dune:wallach_ix': [['wallach_village', 'village'], ['wallach_school', 'school'], ['wallach_domes', 'dome']]
}

// ---------- rules, without the game (tools/test_villages.js) ----------
const vruKey = o => o[0] + ',' + o[1]
// places: [[x, z, word]]. The one the village speaks of today, or null when all of them were found
function vruPick(v, places, day) {
  const left = places.filter(o => (v.seen || []).indexOf(vruKey(o)) < 0)
  return left.length ? left[(vilHash(v.k + 'r') + day) % left.length] : null
}
// this player heard of it. False when they already had it in mind
function vruHear(v, id, o) {
  const m = vilMan(v, id), had = m.h || []
  if (had.some(q => vruKey(q) == vruKey(o))) return false
  m.h = had.concat([o]).slice(-VRU.heard)
  return true
}
// the place this player heard of and now stands at, or null. It is then no longer a rumour
function vruFind(v, id, x, z) {
  const m = v.folk[id], o = m && m.h ? m.h.find(q => Math.hypot(q[0] - x, q[1] - z) <= VRU.there) : null
  if (!o) return null
  m.h = m.h.filter(q => q !== o)
  if (!m.h.length) delete m.h
  if ((v.seen || []).indexOf(vruKey(o)) < 0) v.seen = (v.seen || []).concat([vruKey(o)]).slice(-VRU.seen)
  vilRaise(m, VRU.give)
  return o
}
const vruFar = (v, o) => Math.max(50, Math.round(Math.hypot(o[0] - v.x, o[1] - v.z) / 50) * 50)

// ---------- the places around a village ----------
const vruMem = { places: {}, work: [], told: {}, near: {} }
// how many blocks wide a square of this set is
const vruSet = (level, set) => level.registryAccess().registryOrThrow(ArkRegistries.STRUCTURE_SET).get(ArkRL.parse('dune:' + set))
function vruSpan(level, set) { return Number(vruSet(level, set).placement().spacing()) * 16 }
// the place of this set in this square: [x, z] in blocks, or null
function vruSite(level, set, rx, rz) {
  const all = vruSet(level, set), place = all.placement(), state = level.getChunkSource().getGeneratorState(), n = Number(place.spacing())
  const at = place.getPotentialStructureChunk(state.getLevelSeed(), rx * n, rz * n), x = Number(at.x), z = Number(at.z)
  let there = false
  if (place.isStructureChunk(state, x, z)) all.structures().forEach(o => {
    if (!there && String(level.structureManager().checkStructurePresence(at, o.structure().value(), place, false)) != 'START_NOT_PRESENT') there = true
  })
  return there ? [x * 16 + 8, z * 16 + 8] : null
}
// the search is asked once for each village, and again after a restart
function vruAsk(v) {
  if (vruMem.places[v.k] || vruMem.work.some(w => w.k == v.k)) return
  vruMem.work.push({ k: v.k, dim: v.dim, x: v.x, z: v.z, sets: (VRU_WORLDS[v.dim] || []).slice(), jobs: [], found: [] })
}
// one look for each tick: a set is cut in squares, or one square is asked
function vruStep(s) {
  const w = vruMem.work[0]
  if (!w) return
  const level = s.getLevel(w.dim)
  if (w.jobs.length) {
    let j = w.jobs.pop(), at = vruSite(level, j[0], j[2], j[3])
    if (!at) return
    let d = Math.hypot(at[0] - w.x, at[1] - w.z)
    if (d >= VRU.close && d <= VRU.far) w.found.push([at[0], at[1], j[1]])
  } else if (w.sets.length) {
    let o = w.sets.pop(), n = vruSpan(level, o[0])
    for (let rx = Math.floor((w.x - VRU.far) / n); rx <= Math.floor((w.x + VRU.far) / n); rx++)
      for (let rz = Math.floor((w.z - VRU.far) / n); rz <= Math.floor((w.z + VRU.far) / n); rz++) w.jobs.push([o[0], o[1], rx, rz])
  } else {
    vruMem.places[w.k] = w.found.sort((a, b) => a[0] - b[0] || a[1] - b[1])   // the same order after every restart
    console.info('[dune] rumours of ' + w.k + ': ' + vruMem.places[w.k].map(o => o[2] + ' ' + Math.round(o[0]) + ' ' + Math.round(o[1])).join(', '))
    vruMem.work.shift()
  }
}

// ---------- the words ----------
// the line of the card (dune_villages.js). The old sayings stay for a village with nothing around it
function vruWord(s, p, st, v, day) {
  const o = vruPick(v, vruMem.places[v.k] || [], day)
  if (!o) return vilSay(v, 'rumour.' + vilRumour(v, day))
  if (vruHear(v, String(p.uuid), o)) vilSave(s, st)
  return TR('vil.heard', TR('vil.place.' + o[2]), TR(directionKey(o[0] - v.x, o[1] - v.z)), vruFar(v, o))   // dune_camps.js
}
// what a passer-by has to say today, or null
function vruTalk(v, id, day, shut) {
  const says = []
  if (!shut && !vilGave(v, id, day)) { let need = vilNeed(v, day); says.push(TR('vil.passer.need', need[1], vilThing(need[0]))) }
  if (v.past) says.push(v.chief ? TR('vil.past.' + v.past[1], v.past[0], v.name) : TR('vil.past.left', v.past[0]))
  return says.length ? says[(vilHash(v.k) + day) % says.length] : null
}
const vruPasser = p => p.level.getEntitiesWithin(AABB.of(p.x - VRU.talk, p.y - 5, p.z - VRU.talk, p.x + VRU.talk, p.y + 5, p.z + VRU.talk)).find(en => String(en.type) == 'minecolonies:citizen' && en.isAlive()) || null
function vruLook(s) {
  const st = vilLoad(s), day = vilDay(s), near = {}
  let kept = false
  joueurs(s).forEach(p => {
    if (!p.isAlive() || p.isSpectator()) return
    const id = String(p.uuid), dim = String(p.level.dimension)
    st.list.forEach(v => {
      if (v.dim != dim) return
      const o = vruFind(v, id, p.x, p.z)
      if (!o) return
      kept = true
      playNote(s, 'village|place_found|' + vilHouse(v))   // dune_playlog.js
      p.tell(TR('vil.found', TR('vil.place.' + o[2]), vilSietch(v), vilOwn(v, id)).color('green'))
    })
    const v = vilNear(st, dim, p.x, p.z, VRU.home)
    if (!v || !vilGuest(p, v)) return
    vruAsk(v)
    const k = id + v.k
    if (vruMem.told[k] == day) return
    near[k] = true
    if (!vruMem.near[k] || (vrdMem.run && vrdMem.run.k == v.k) || vilFighting(v.k)) return   // somebody who stays a little, in peace
    const who = vruPasser(p), says = who && vruTalk(v, id, day, vilRaided(v, vrdTime(s)))
    if (!says) return
    vruMem.told[k] = day
    vilVoice(p, Text.of(String(who.name.string)), says)   // dune_villages_people.js
  })
  vruMem.near = near
  if (kept) vilSave(s, st)
}
ServerEvents.tick(e => {
  const s = e.server, n = s.getTickCount()
  try {
    if (vruMem.work.length) vruStep(s)
    if (n % VRU.every == 77 && vilOn(s)) vruLook(s)
  } catch (err) {
    console.error('[dune] the rumours of a village stopped: ' + err)
    let w = vruMem.work.shift()
    if (w) vruMem.places[w.k] = []   // not asked again before the next start
  }
})
