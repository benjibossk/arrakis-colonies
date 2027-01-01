// Living villages: the people who speak for the villages outside Arrakis, and the affair of the steward on Caladan.
// Rules: dune_villages_houses.js. The card, the share and the claims: dune_villages.js. Texts: vil.v., vil.atreides.
// A light look every ten seconds, for the players on these worlds only, puts back who is missing. Nobody else ticks.
const VIL_LOOK_EVERY = 200, VIL_ANCHOR = 48, VIL_BACK = 24
const vilMissed = {}                         // key of the place -> looks in a row without its person

// The people of a seat, summoned on its markers when its village is written down, and never again: they live as they can.
// The guards do not move: a face at the door, not a defence.
const VIL_GUARD = look => `summon minecraft:villager ~ ~ ~ {CustomName:'{"translate":"dune.vil.guard","insertion":"dune:${look}"}',Tags:["dune_seat_guard"],NoAI:1b,PersistenceRequired:1b,` +
  'VillagerData:{profession:"minecraft:nitwit",type:"minecraft:plains",level:1}}'
const VIL_FOLK = {
  fisher: CAMP_PECHEUR,   // dune_camps.js
  worker: `summon minecraft:villager ~ ~ ~ {CustomName:'{"translate":"dune.vil.harkonnen.worker","insertion":"dune:harkonnen/mechanist"}',Tags:["dune_seat_folk"],PersistenceRequired:1b,` +
    'VillagerData:{profession:"minecraft:nitwit",type:"minecraft:plains",level:1}}'
}

// The place of a House around a point, from the structure which was generated there (as mprPlaceAt, dune_missionaria.js)
function vilPlaceAt(level, x, y, z, house) {
  const law = VIL_HOUSES[house]
  if (String(level.dimension) != law.dim) return null
  const at = new ArkPos(Math.floor(x), Math.floor(y), Math.floor(z))   // dune_arrakeen.js
  let found = null, kind = ''
  law.places.forEach(name => {
    if (kind) return
    found = level.structureManager()['getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)'](at, ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse('dune:' + name)))
    if (found && found.isValid() == true) kind = name
  })
  if (!kind) return null
  const c = found.getChunkPos(), b = found.getBoundingBox()
  const wide = Math.max(Number(b.maxX()) - Number(b.minX()), Number(b.maxZ()) - Number(b.minZ()))
  const own = law.spots ? law.spots[kind] : null
  let spot = null
  if (own) {
    // the box of the piece: the one of the whole structure is 12 blocks larger on each side when the ground is shaped around it
    let piece = found.getPieces().get(0), f = piece.getBoundingBox(), turn = String(piece.getRotation()).toLowerCase()
    let to = stpAt({ box: [Number(f.minX()), 0, Number(f.minZ()), Number(f.maxX()), 0, Number(f.maxZ())], rot: turn.indexOf('counter') >= 0 ? 3 : turn.indexOf('180') >= 0 ? 2 : turn.indexOf('90') >= 0 ? 1 : 0 }, own[0], own[2])   // dune_storyplaces.js
    spot = { x: to[0], y: Number(f.minY()) + own[1], z: to[1] }
  }
  return { spot: spot, k: kind + ':' + Number(c.x) + ',' + Number(c.z), r: Math.ceil(wide / 2) + 16,
    x: Math.floor((Number(b.minX()) + Number(b.maxX())) / 2), z: Math.floor((Number(b.minZ()) + Number(b.maxZ())) / 2) }
}
// A chief whose chunk loaded very late came back beside the one put in their place: the closest to the post stays
function vilTwins(list, v, k) {
  if (list.length < 2) return
  const far = en => Math.hypot(en.x - v.x, en.z - v.z)
  list.sort((a, b) => far(a) - far(b)).slice(1).forEach(en => en.discard())
  console.info(`[dune] village ${k}: ${list.length - 1} second chief taken away`)
}
// Two looks in a row must miss the person: the entities of a chunk may come later than its blocks
function vilSettle(s, p, house) {
  const law = VIL_HOUSES[house], at = vilPlaceAt(p.level, p.x, p.y, p.z, house)
  if (!at || vcoKind(at.k)) return   // a village of colonists puts back its own chief (dune_villages_colonies.js)
  const all = p.level.getEntities()
  if (all.find(en => en.tags.contains(law.npc) == true && Math.hypot(en.x - at.x, en.z - at.z) <= at.r + 16)) { delete vilMissed[at.k]; return }
  const st = vilLoad(s), had = vilGet(st, at.k)
  if (had && Math.hypot(p.x - had.x, p.z - had.z) > VIL_BACK) return
  vilMissed[at.k] = (vilMissed[at.k] || 0) + 1
  if (vilMissed[at.k] < 2) return
  let near = had, far = VIL_ANCHOR
  if (!had && law.anchor) all.forEach(en => {
    const d = en.tags.contains(law.anchor) == true ? Math.hypot(en.x - p.x, en.z - p.z) : Infinity
    if (d < far) { near = en; far = d }
  })
  const marks = []
  if (vilSeat(at)) all.forEach(en => { if (en.tags.contains('dune_seat') == true && Math.hypot(en.x - at.x, en.z - at.z) <= at.r) marks.push(en) })
  const chair = marks.find(en => en.tags.contains('seat_chief') == true)
  if (vilSeat(at) && !chair) return   // the hall is not loaded yet
  const by = at.spot || near || p, spot = chair ? { x: chair.x, y: chair.y, z: chair.z }
    : (at.spot && duelSpot(p.level, by.x, by.y, by.z, 0, 0)) || duelSpot(p.level, by.x, by.y, by.z, 3, had ? 0 : 1)
  if (!spot) return
  const v = vilAdd(st, at.k, law.dim, spot.x, spot.y, spot.z)
  if (!v) return
  delete vilMissed[at.k]
  if (!had) vilSave(s, st)
  s.runCommandSilent(`execute in ${law.dim} run easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${law.preset}.npc.snbt ${spot.x} ${spot.y} ${spot.z}`)
  if (!chair) return
  const on = (mark, cmd) => s.runCommandSilent(`execute as ${mark.uuid} at @s run ${cmd}`)
  on(chair, `tp @e[tag=${law.npc},distance=..2] ~ ~ ~ ~ 0`)   // facing the hall
  if (had) return
  marks.forEach(en => {
    const cmd = en.tags.contains('seat_folk') == true ? VIL_FOLK[law.folk] : en.tags.contains('seat_guard') == true ? VIL_GUARD(law.guard) : ''
    if (!cmd) return
    on(en, cmd)
    on(en, 'tp @e[type=minecraft:villager,distance=..0.8] ~ ~ ~ ~ 0')
  })
}
ServerEvents.tick(e => {
  const s = e.server
  if (s.getTickCount() % VIL_LOOK_EVERY != 83 || !vilOn(s)) return
  joueurs(s).forEach(p => {
    const dim = String(p.level.dimension), house = Object.keys(VIL_HOUSES).find(h => VIL_HOUSES[h].dim == dim && VIL_HOUSES[h].places.some(k => !vcoKind(k)))   // the others are villages of colonists
    if (!house) return
    try { vilSettle(s, p, house) } catch (err) { console.error('[dune] the person of a village was not placed: ' + err) }
  })
})

// ---------- words ----------
const vilVoice = (p, name, text) => p.tell(name.color('gold').append(Text.of(': ').color('gold')).append(text.color('gray')))
function vilMeet(s, p, npc) {
  if (!vilOn(s)) return vilNo(p, 'off')
  const st = vilLoad(s), had = st.list.length, v = vilOf(st, p, npc)
  if (!v) return vilNo(p, 'full')
  if (st.list.length != had) vilSave(s, st)
  vilDress(s, npc, v)
  if (!vilGuest(p, v)) return vilNo(p, vilWord(v, 'side'))
  const team = planTeam(p), led = v.chief && team.indexOf(v.chief) >= 0
  vilVoice(p, vilFace(v) == 'keeper' ? vilSay(v, 'keeper') : vilSay(v, 'naib_of', vilNaib(v)), vilSay(v, 'greet.' + (led ? 2 : vilTier(vilTeam(v, team)) >= 2 ? 1 : 0)))
  dvTellraw(s, p, [dvButton('vil.v.button', 'gold', '/dune_village')])
}
ItemEvents.entityInteracted(e => {
  const p = e.player, en = e.target
  if (!p || !e.server || String(e.hand) != 'MAIN_HAND' || p.isCrouching()) return
  const type = String(en.type)
  if (type == 'easy_npc:humanoid') {
    let house = vilNpcHouse(en)
    if (house != '' && house != 'fremen') vilMeet(e.server, p, en)
    else if (en.tags.contains(VIL_HOUSES.atreides.officer) == true) atrOfficer(e.server, p, en)
    else if (en.tags.contains(VIL_HOUSES.harkonnen.officer) == true) hakOfficer(e.server, p, en)   // dune_villages_harkonnen.js
  } else if (type == 'minecraft:villager' && en.tags.contains(VIL_HOUSES.atreides.anchor) == true && atrFisher(e.server, p, en)) e.cancel()   // their stall opens at the next word
})
// the step of an affair, on the card
function vilCaseCard(s, p, h, q) {
  if (vilHouse(h.v) == 'atreides') atrCard(s, p, h, q)
  else hakCard(s, p, h, q)
}
// the answer to a question: /dune_village name <n>
function vilAnswer(s, p, n) {
  const h = vilHere(p)
  if (!h) return
  const q = vilCase(h.v, String(p.uuid))
  if (!q || q.s != 'open') return vilNo(p, 'v.no.case')
  if (vilHouse(h.v) == 'atreides') atrAccuse(s, p, h, q, n)
  else hakAccuse(s, p, h, q, n)
}

// ---------- Caladan: fish vanish from the stores ----------
const atrTell = (p, v, key, a, b) => vilVoice(p, vilSay(v, 'naib_of', vilNaib(v)), TR('vil.atreides.' + key, a, b))
function atrClaim(s, p, h) {
  const v = h.v, id = String(p.uuid), who = vilWho(s, p, h.st, v), q = vilCase(v, id), why = vilRefuse(v, who, 'fight')
  if (!q) {
    if (why) return vilSayNo(p, v, why, who)
    vilOpen(v, id, vilDay(s))
    vilSave(s, h.st)
    atrTell(p, v, 'open')
    return atrCard(s, p, h, vilCase(v, id))
  }
  if (q.s != 'seal') return atrCard(s, p, h, q)
  // the week of the claimant began with the affair: only what changed since may stop them
  if (['era', 'side', 'many', 'held'].indexOf(why) >= 0) return vilSayNo(p, v, why, who)
  vilCrown(s, p, v.k, true, v.chief ? 'retrust' : 'trust', v.chief)
  musicMoment(p, 'victory')
}
function atrCard(s, p, h, q) {
  if (q.s == 'letter') return atrTell(p, h.v, 'letter')
  if (q.s == 'seal') return dvTellraw(s, p, ['  ', dvButton('vil.atreides.take_button', 'gold', '/dune_village claim')])
  const by = q.by || []
  if (by.length < 2) {
    // nobody left to ask: the steward tells what is missing
    let others = p.level.getEntities().find(en => en.tags.contains(VIL_HOUSES.atreides.anchor) == true && by.indexOf(vilTail(en)) < 0 && Math.hypot(en.x - h.v.x, en.z - h.v.z) < VIL.near)
    if (others) p.tell(TR('vil.atreides.ask', 2 - by.length).color('aqua'))
    else {
      while ((q.by || []).length < 2) atrTell(p, h.v, 'clue.' + vilHear(q, 'steward' + (q.by || []).length))
      vilSave(s, h.st)
    }
  }
  if ((q.by || []).length < 2) return
  p.tell(TR('vil.atreides.known', TR('vil.atreides.clue.' + vilClue(q, 0)), TR('vil.atreides.clue.' + vilClue(q, 1))).color('gray'))
  VIL_SUSPECTS.forEach((o, i) => {
    p.tell(TR('vil.atreides.face.' + (i + 1)).color('white'))
    dvTellraw(s, p, ['  ', dvButton('vil.atreides.who.' + (i + 1), 'yellow', '/dune_village name ' + (i + 1))])
  })
  p.tell(vilSay(h.v, 'price', VIL.lose, VIL.rest).color('gray'))
}
const vilTail = en => String(en.uuid).slice(-8)
// a fisher near the hamlet has seen something. true when they spoke
function atrFisher(s, p, en) {
  if (!vilOn(s)) return false
  const st = vilLoad(s), v = vilNear(st, String(p.level.dimension), en.x, en.z, VIL.near, 'atreides'), q = v ? vilCase(v, String(p.uuid)) : null
  const clue = q ? vilHear(q, vilTail(en)) : null
  if (!clue) return false
  vilSave(s, st)
  vilVoice(p, Text.translate('dune.npc.caladan_fisher'), TR('vil.atreides.clue.' + clue))
  if (q.by.length == 2) p.tell(TR('vil.atreides.back').color('aqua'))
  return true
}
function atrAccuse(s, p, h, q, n) {
  if ((q.by || []).length < 2) return vilNo(p, 'atreides.no.clues')
  if (n < 1 || n > VIL_SUSPECTS.length) return
  const v = h.v, id = String(p.uuid)
  if (n - 1 != vilThief(q)) {
    let cost = vilWrong(v, id, vilDay(s))
    vilSave(s, h.st)
    atrTell(p, v, 'wrong')
    p.tell(TR('vil.v.cost', cost, VIL.rest).color('gray'))
    return
  }
  q.s = 'letter'
  vilSave(s, h.st)
  atrTell(p, v, 'right')
  atrTell(p, v, 'letter')
}
// the letter reaches the officer at the spaceport. Who answers: the Duke, then his last orders, then Gurney Halleck
function atrOfficer(s, p, en) {
  if (!vilOn(s)) return
  const st = vilLoad(s), id = String(p.uuid)
  const v = st.list.find(o => { const q = vilHouse(o) == 'atreides' ? vilCase(o, id) : null; return !!q && q.s == 'letter' })
  if (!v || !vilGuest(p, v)) return
  vilCase(v, id).s = 'seal'
  vilSave(s, st)
  const by = vilEra(s) >= 2 ? 'gurney' : p.persistentData.getBoolean('story_atreides_betrayal') ? 'orders' : 'duke'
  vilVoice(p, Text.translate('entity.dune.npc_atreides_officer'), TR('vil.atreides.' + by, vilSietch(v)))
  p.tell(TR('vil.atreides.sealed', vilSietch(v)).color('aqua'))
}
