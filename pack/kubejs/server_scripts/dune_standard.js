// The banner carried into the field, in the game (rules: dune_standard_engine.js). A standard-bearer keeps the foot of the
// House's flagpole planted in a colony. Raised there, the banner counts what the House owes its carrier while the
// standard is held in a hand; each grade brings an ambush. The bounty is paid at the foot of the flagpole, nowhere else.
// A lot of dune_lots_engine.js: it opens by itself. Called by addRep (dune_factions.js).
const BnrBox = Java.loadClass('net.minecraft.world.phys.AABB')
const BNR_LOOKS = { atreides: 'atreidesofficer', harkonnen: 'harkonnenofficer', corrino: 'sardaukarbashar', fremen: 'fremennaib', smugglers: 'smugglercontact', bene_gesserit: 'sistera' }
// foes: team -> { tag, until, come, down }
let bnrMem = { book: null, foes: {}, summoning: false, gone: {}, count: 0 }
function bnrOn(s) { return s.persistentData.getBoolean('dune_banner_on') }
function bnrLoad(s) {
  if (!bnrMem.book) {
    let raw = longLoad(s.persistentData, 'dune_banner')   // dune_long.js
    bnrMem.book = raw ? JSON.parse(raw) : bnrBook()
  }
  return bnrMem.book
}
function bnrSave(s) { longSave(s.persistentData, 'dune_banner', JSON.stringify(bnrLoad(s))) }
function bnrSecond(s) { return Math.floor(Number(s.overworld().time) / 20) }
function bnrId(p) { return planParty(String(p.uuid)) || String(p.uuid) }   // dune_plans.js
function bnrTeam(s, p) {
  let id = bnrId(p)
  if (bnrMerge(bnrLoad(s), String(p.uuid), id)) bnrSave(s)
  return id
}
function bnrCarrier(s, run) { return joueurs(s).filter(q => String(q.uuid) == run.by)[0] || null }
function bnrFar(p, q) { return String(p.level.dimension) == String(q.level.dimension) ? Math.hypot(p.x - q.x, p.z - q.z) : 1e9 }
function bnrMates(s, id, p, r) { return joueurs(s).filter(q => q.isAlive() && bnrId(q) == id && bnrFar(p, q) <= r) }
function bnrHolds(p, house) {
  let id = 'dune:etendard_' + bnrCloth(house)
  return String(p.mainHandItem.id) == id || String(p.offHandItem.id) == id
}
function bnrGrade(run) { return TR('bnr.grade.' + run.grade) }
// Told to the play log (dune_playlog.js): words only, no digit
function bnrNote(s, words) { playNote(s, 'banner|' + words) }
const BNR_WORDS = ['none', 'one', 'two', 'three', 'four', 'five']
function bnrTell(s, id, make) { joueurs(s).forEach(q => { if (bnrId(q) == id) q.tell(make()) }) }

// ---------- deeds ----------
// A standing that rises (dune_factions.js): the deed counts when the House of the banner is the one that is grateful
function bnrDeed(p, n, why, f) {
  let s = p.server
  if (!s || !bnrOn(s)) return
  let id = bnrId(p), run = bnrLoad(s).runs[id]
  if (!run || run.house != f) return
  let c = bnrCarrier(s, run)
  if (!c || !c.isAlive() || bnrFar(c, p) > BNR.near || councilHere(c) != null || !bnrHolds(c, run.house)) return   // dune_council.js
  let add = bnrCount(run, String(p.uuid), n, why)
  if (!add) return
  bnrSave(s)
  p.tell(TR('bnr.deed', String(add), bnrGrade(run), String(bnrBounty(run))).color('gold'))
}

// ---------- the enemy ----------
function bnrAll(s, tag) {
  let out = []
  Object.keys(DV_PLANETS).forEach(k => {   // dune_voyages.js
    let level = s.getLevel(DV_PLANETS[k].dim)
    if (level) level.getEntities().forEach(en => { if (en.getTags().contains(tag)) out.push(en) })
  })
  return out
}
function bnrRecall(s, id) {
  let f = bnrMem.foes[id]
  if (!f) return
  delete bnrMem.foes[id]
  bnrAll(s, f.tag).forEach(en => en.discard())
}
// false: not here, not now
function bnrAmbush(s, id, run, p) {
  let dim = String(p.level.dimension)
  if (!Object.keys(DV_PLANETS).some(k => DV_PLANETS[k].dim == dim) || s.getWorldData().getDifficulty().getId() == 0) return false
  if (p.isCreative() || p.isSpectator() || immInBase(p)) return false   // dune_immersion.js
  let floor = opsHigh(s, { dim: dim }, Math.floor(p.x), Math.floor(p.z))   // dune_ops.js
  if (Math.abs(p.y - floor) > BNR.high) return false   // in the air, or in a cave
  let towns = crsTowns(s, dim), from = Math.random() * Math.PI * 2, at = null   // dune_crossing.js
  for (let i = 0; i < 6 && !at; i++) {
    let x = Math.floor(p.x + Math.cos(from + i * Math.PI / 3) * BNR.away), z = Math.floor(p.z + Math.sin(from + i * Math.PI / 3) * BNR.away)
    if (!opsLoaded(s, { dim: dim, x: x, z: z }) || towns.some(c => Math.hypot(c[0] - x, c[1] - z) < CRS_CLEAR)) continue
    if (Math.abs(opsHigh(s, { dim: dim }, x, z) - floor) <= BNR.high) at = [x, z]
  }
  if (!at) return false
  let mates = bnrMates(s, id, p, BNR.near), foes = DUNE_SIDES[run.house].enemies, foe = foes[Math.floor(Math.random() * foes.length)] || 'harkonnen'
  let kinds = FRONT_FOES[foe], many = opsRoom(s, dim, bnrFoes(run.grade, mates.length)), tag = 'bnr_t' + (++bnrMem.count)
  bnrMem.summoning = true
  try {
    for (let i = 0; i < many; i++) {
      let x = at[0] + (i % 3 - 1) * 3, z = at[1] + Math.floor(i / 3) * 3
      if (!opsLoaded(s, { dim: dim, x: x, z: z })) continue
      s.runCommandSilent(`execute in ${dim} run summon dune_creatures:${kinds[i % kinds.length]} ${x + 0.5} ${opsHigh(s, { dim: dim }, x, z)} ${z + 0.5} {Tags:["bnr_foe","${tag}"],DuneSide:"theirs",DuneGroup:"0",DuneOrder:"attack",` +
        `DunePost:[I;${Math.floor(p.x)},${Math.floor(p.y)},${Math.floor(p.z)}],PersistenceRequired:1b,HandDropChances:[0.0f,0.0f],DeathLootTable:"minecraft:empty"}`)
    }
  } finally { bnrMem.summoning = false }
  let come = bnrAll(s, tag).length
  if (!come) return false
  bnrMem.foes[id] = { tag: tag, dim: dim, until: bnrSecond(s) + BNR.life, come: come, down: 0 }
  bnrNote(s, 'ambush|' + foe)
  mates.forEach(q => {
    q.tell(TR('bnr.ambush', String(come), TR('faction.' + foe), direction(at[0] - q.x, at[1] - q.z)).color('red'))   // dune_camps.js
    soundAt(q.level, q.x, q.y, q.z, 'minecraft:event.raid.horn', 'hostile', 1, 1)   // main.js
  })
  return true
}
// Every second, from dune_field.js, which takes the tag back. true: men of an ambush are in the world, and they aim at those near them
function bnrHunted(s) {
  let left = false
  Object.keys(bnrMem.foes).forEach(id => {
    let f = bnrMem.foes[id], level = s.getLevel(f.dim), men = []
    if (level) level.getEntities().forEach(en => { if (en.isAlive() == true && en.getTags().contains(f.tag) == true) men.push(en) })
    if (!men.length) return
    left = true
    joueurs(s).filter(p => p.isAlive() == true && !p.isCreative() && !p.isSpectator() && String(p.level.dimension) == f.dim &&
      men.some(en => Math.hypot(p.x - en.x, p.z - en.z) <= BNR.near)).forEach(p => fieldFighters(p))
  })
  return left
}
// One that comes back with its ground was left behind by a restart
Object.keys(FRONT_FOES).reduce((l, h) => l.concat(FRONT_FOES[h]), []).filter((t, i, l) => l.indexOf(t) == i).forEach(type => {
  EntityEvents.spawned('dune_creatures:' + type, e => {
    if (bnrMem.summoning) return
    let tags = e.entity.getTags()
    if (tags.contains('bnr_foe') == true && !Object.keys(bnrMem.foes).some(id => tags.contains(bnrMem.foes[id].tag) == true)) e.cancel()
  })
})
EntityEvents.death(e => {
  let tags = e.entity.getTags()
  if (tags.contains('bnr_foe') != true) return
  let id = Object.keys(bnrMem.foes).filter(k => tags.contains(bnrMem.foes[k].tag) == true)[0], s = e.entity.server
  if (!id || !s) return
  let f = bnrMem.foes[id], run = bnrLoad(s).runs[id]
  f.down++
  if (f.down < f.come) return
  delete bnrMem.foes[id]
  if (!run) return
  bnrWon(run, bnrSecond(s))
  bnrSave(s)
  bnrNote(s, 'grade|' + BNR_WORDS[run.grade])
  bnrTell(s, id, () => TR('bnr.won', bnrGrade(run), String(bnrBounty(run))).color('gold'))
  let c = bnrCarrier(s, run)
  if (c) soundAt(c.level, c.x, c.y, c.z, 'minecraft:item.goat_horn.sound.0', 'players', 1, 1)
})

// ---------- the carrier falls ----------
EntityEvents.death('minecraft:player', e => {
  const p = e.entity, s = p.server
  if (!s || !bnrOn(s)) return
  let id = bnrTeam(s, p), run = bnrLoad(s).runs[id]
  if (!run || run.by != String(p.uuid)) return
  let next = bnrMates(s, id, p, BNR.near).filter(q => String(q.uuid) != run.by).sort((a, b) => bnrFar(p, a) - bnrFar(p, b))[0]
  let left = bnrFall(bnrLoad(s), id, next ? String(next.uuid) : null, bnrSecond(s))
  bnrSave(s)
  if (!left) {
    bnrRecall(s, id)
    bnrNote(s, 'lost|death')
    return bnrTell(s, id, () => TR('bnr.lost').color('red'))
  }
  bnrNote(s, 'taken_after_death')
  bnrTell(s, id, () => TR('bnr.taken', String(next.username), bnrGrade(left)).color('yellow'))
})

// ---------- the standard-bearer ----------
// A soldier on hold runs up to 12 blocks after an enemy: each bearer carries the place of his flagpole, and is looked for wide
const BNR_WIDE = 24
function bnrAround(level, x, y, z, r) {
  let h = r >= BNR_WIDE ? 24 : 6
  return level.getEntitiesWithin(new BnrBox(x - r, y - h, z - r, x + r, y + h, z + r))
}
function bnrMark(m) { return 'bnr_at_' + Math.floor(m.x) + '_' + Math.floor(m.y) + '_' + Math.floor(m.z) }
function bnrMasts(level, x, y, z, house, r) {
  let out = [], id = 'dune:mat_' + bnrCloth(house)
  bnrAround(level, x, y, z, r || BNR.mast).forEach(en => {
    if (en.getTags().contains('dune_drapeau') && String(en.nbt.getCompound('item').getString('id')) == id) out.push(en)
  })
  return out
}
function bnrBearers(level, x, y, z, r) {
  let out = []
  bnrAround(level, x, y, z, r).forEach(en => { if (en.getTags().contains('bnr_keeper')) out.push(en) })
  return out
}
function bnrMarkOf(en) {
  let out = ''
  en.getTags().forEach(t => { if (String(t).indexOf('bnr_at_') == 0) out = String(t) })
  return out
}
// Beside the flagpole, on its own level first, then up to two blocks higher or lower: a dune is seldom flat
function bnrSpot(level, m) {
  let x = Math.floor(m.x), z = Math.floor(m.z), air = (a, b, c) => ['minecraft:air', 'minecraft:cave_air'].indexOf(String(level.getBlock(a, b, c).id)) >= 0
  let spots = Array.from([[1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]])
  for (let dy of [0, 1, -1, 2, -2]) {
    let y = Math.floor(m.y) + dy
    let spot = spots.filter(d => air(x + d[0], y, z + d[1]) && air(x + d[0], y + 1, z + d[1]) && !air(x + d[0], y - 1, z + d[1]))[0]
    if (spot) return [x + spot[0], y, z + spot[1]]
  }
  return null
}
function bnrWake(s, level, m, house) {
  let spot = bnrSpot(level, m)
  if (!spot) return false
  s.runCommandSilent(`execute in ${level.dimension} run summon minecraft:marker ${spot[0] + 0.5} ${spot[1]} ${spot[2] + 0.5} {Tags:["bnr_here"]}`)
  resWake(s, 'execute as @e[type=minecraft:marker,tag=bnr_here', 'atreides_trooper', `"bnr_keeper","${bnrMark(m)}"`, `{"translate":"dune.bnr.keeper","insertion":"dune:pnj/${BNR_LOOKS[house]}"}`, true)   // dune_residents.js
  return true
}
// Around a player at home: one bearer for each flagpole of the House. Two looks without one before he comes.
// seen: the flagpoles already looked at in this round, two players at home are one look
function bnrKeep(s, p, seen) {
  let house = String(getFaction(p) || ''), level = p.level
  if (!BNR_LOOKS[house] || councilHere(p) == null) return
  let masts = bnrMasts(level, p.x, p.y, p.z, house, BNR_WIDE)   // as far as he may run, or he is never brought back
  masts.forEach(m => {
    let list = bnrBearers(level, m.x, m.y, m.z, BNR_WIDE).filter(en => bnrMarkOf(en) == bnrMark(m)), k = [level.dimension, Math.floor(m.x), Math.floor(m.y), Math.floor(m.z)].join(',')
    if (seen[k]) return
    seen[k] = true
    list.slice(1).forEach(en => en.discard())
    if (list.length) {
      bnrMem.gone[k] = 0
      let en = list[0], spot = Math.hypot(en.x - m.x, en.z - m.z) > 4 || Math.abs(en.y - m.y) > 3 ? bnrSpot(level, m) : null
      if (spot) en.teleportTo(spot[0] + 0.5, spot[1], spot[2] + 0.5)
      return
    }
    bnrMem.gone[k] = (bnrMem.gone[k] || 0) + 1
    if (bnrMem.gone[k] >= 2 && bnrWake(s, level, m, house)) bnrMem.gone[k] = 0
  })
  // the flagpole was taken away: two looks as well, it may still be coming in
  let poles = []
  bnrAround(level, p.x, p.y, p.z, BNR_WIDE * 2).forEach(m => { if (m.getTags().contains('dune_drapeau')) poles.push(bnrMark(m)) })
  bnrBearers(level, p.x, p.y, p.z, BNR_WIDE).forEach(en => {
    let mark = bnrMarkOf(en), k = level.dimension + ',' + mark
    if (seen[k]) return
    seen[k] = true
    bnrMem.gone[k] = poles.indexOf(mark) >= 0 ? 0 : (bnrMem.gone[k] || 0) + 1
    if (bnrMem.gone[k] >= 2) en.discard()
  })
}
function bnrHome(p) {
  let house = String(getFaction(p) || '')
  if (councilHere(p) == null || BNR_LOOKS[house] == null) return false
  if (bnrMasts(p.level, p.x, p.y, p.z, house).length > 0) return true
  // beside a bearer who walked away from his flagpole: he answers as if he stood under it
  let marks = bnrBearers(p.level, p.x, p.y, p.z, 6).map(en => bnrMarkOf(en))
  return marks.length > 0 && bnrMasts(p.level, p.x, p.y, p.z, house, BNR_WIDE).some(m => marks.indexOf(bnrMark(m)) >= 0)
}

// ---------- the card ----------
function bnrCard(s, p) {
  if (!bnrOn(s)) return p.tell(TR('bnr.closed').color('gray'))
  let id = bnrTeam(s, p), run = bnrLoad(s).runs[id], home = bnrHome(p)
  p.tell(TR('bnr.title').color('gold'))
  if (!run) {
    p.tell(TR('bnr.how').color('gray'))
    if (s.getWorldData().getDifficulty().getId() == 0) return p.tell(TR('bnr.peace').color('gray'))
    if (home) dvTellraw(s, p, [dvButton('bnr.raise', 'green', '/dune_banner raise')])   // dune_voyages.js
    else p.tell(TR('bnr.far').color('gray'))
    return
  }
  let c = bnrCarrier(s, run), mine = run.by == String(p.uuid)
  p.tell(TR('bnr.state', bnrGrade(run), String(run.pts), String(bnrBounty(run))).color('yellow'))
  p.tell((run.grade < BNR.steps.length ? TR('bnr.next', String(BNR.steps[run.grade]), String(BNR.more[run.grade])) : TR('bnr.top')).color('gray'))
  p.tell((mine ? TR('bnr.mine') : c ? TR('bnr.his', String(c.username)) : TR('bnr.absent')).color('gray'))
  if (!home) return p.tell(TR('bnr.far').color('gray'))
  if (mine) dvTellraw(s, p, [dvButton('bnr.cash', 'green', '/dune_banner cash', String(bnrBounty(run)))])
  else if (!c) dvTellraw(s, p, [dvButton('bnr.take', 'yellow', '/dune_banner take')])
}
function bnrDo(s, p, what) {
  if (!bnrOn(s)) return p.tell(TR('bnr.closed').color('gray'))
  if (!p.isAlive() || !bnrHome(p)) return p.tell(TR('bnr.far').color('red'))
  let id = bnrTeam(s, p), book = bnrLoad(s), run = book.runs[id], me = String(p.uuid), house = String(getFaction(p) || ''), now = bnrSecond(s)
  if (what == 'raise') {
    if (run) return bnrCard(s, p)
    if (!bnrHolds(p, house)) return p.tell(TR('bnr.empty', TR('faction.' + house)).color('red'))
    bnrRaise(book, id, me, house, now)
    bnrSave(s)
    bnrNote(s, 'raised|' + house)
    bnrTell(s, id, () => TR('bnr.raised', String(p.username)).color('gold'))
    return soundAt(p.level, p.x, p.y, p.z, 'minecraft:item.goat_horn.sound.0', 'players', 1, 1)
  }
  if (!run) return bnrCard(s, p)
  if (run.house != house) {   // the House was left on the way: its bounty stays with it
    bnrFall(book, id, null, now)
    bnrSave(s)
    bnrRecall(s, id)
    bnrNote(s, 'lost|house_left')
    return bnrTell(s, id, () => TR('bnr.lost').color('red'))
  }
  if (what == 'take') {
    if (bnrCarrier(s, run)) return bnrCard(s, p)
    bnrFall(book, id, me, now)
    bnrSave(s)
    bnrNote(s, 'taken')
    return bnrTell(s, id, () => TR('bnr.taken', String(p.username), bnrGrade(run)).color('yellow'))
  }
  if (run.by != me) return bnrCard(s, p)
  if (!bnrHolds(p, house)) return p.tell(TR('bnr.empty', TR('faction.' + house)).color('red'))
  let here = bnrMates(s, id, p, BNR.hand), done = bnrCash(book, id, here.map(q => String(q.uuid)))
  bnrSave(s)   // before the pay: a second click finds nothing
  bnrRecall(s, id)
  bnrNote(s, done.sum ? 'paid|' + BNR_WORDS[done.grade] : 'lowered')
  if (!done.sum) return bnrTell(s, id, () => TR('bnr.lowered').color('gray'))
  done.shares.forEach(x => {
    let q = here.filter(m => String(m.uuid) == x[0])[0]
    if (x[1] > 0) routesPay(q, x[1], 'standard')   // dune_plans.js
    q.tell(TR('bnr.paid', String(x[1]), TR('bnr.grade.' + done.grade)).color('gold'))
  })
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.bell.use', 'players', 1, 1)
}

// ---------- the clock ----------
ServerEvents.tick(e => {
  const s = e.server, t = s.tickCount
  if (t % 40 != 17 || !bnrOn(s)) return
  let book = bnrLoad(s), now = bnrSecond(s)
  Object.keys(bnrMem.foes).forEach(id => {
    let run = book.runs[id], c = run ? bnrCarrier(s, run) : null
    if (c && now < bnrMem.foes[id].until) return
    bnrRecall(s, id)
    if (!run) return
    run.next = now + BNR.calm
    bnrSave(s)
    bnrNote(s, 'ambush_gone')
    if (c) c.tell(TR('bnr.gone').color('gray'))
  })
  Object.keys(book.runs).forEach(id => {
    let run = book.runs[id]
    if (bnrMem.foes[id] || !bnrCalls(run, now)) return
    let c = bnrCarrier(s, run)
    if (c && c.isAlive() && bnrHolds(c, run.house)) bnrAmbush(s, id, run, c)
  })
  if (t % 120 != 17) return
  let seen = {}
  joueurs(s).forEach(p => { if (p.isAlive()) bnrKeep(s, p, seen) })
})
ItemEvents.entityInteracted(e => {
  if (!e.target || !e.server || !e.target.getTags().contains('bnr_keeper')) return
  let s = e.server, name = String(e.player.username)
  if (String(e.hand) == 'MAIN_HAND') s.scheduleInTicks(1, () => { let p = playerNamed(s, name); if (p) bnrCard(s, p) })
  e.cancel()
})
// ---------- commands (the buttons) ----------
ServerEvents.commandRegistry(e => {
  const C = e.commands
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  let root = C.literal('dune_banner').executes(later(bnrCard))
  Array.from(['raise', 'cash', 'take']).forEach(what => { root = root.then(C.literal(what).executes(later((s, p) => bnrDo(s, p, what)))) })
  Array.from(['on', 'off']).forEach(what => {
    root = root.then(C.literal(what).requires(x => x.hasPermission(2)).executes(c => {
      const s = c.source.server
      s.persistentData.putBoolean('dune_banner_on', what == 'on')
      if (what == 'off') Object.keys(bnrMem.foes).forEach(id => bnrRecall(s, id))
      c.source.sendSystemMessage(TR('bnr.' + what))
      return 1
    }))
  })
  e.register(root)
})
