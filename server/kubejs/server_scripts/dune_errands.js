// Small requests of ordinary inhabitants, on the game side (rules: dune_errands_engine.js; texts: dune.dmd).
// No command for the player: everything goes through the inhabitant and the buttons of their window.
//   /dune_errands open | close | status       op
//   /dune_errands reset <player>              op: forgets the requests of a player
// The state is on the player, so it is saved with them. Nothing here looks further than a few chunks around a player.
const ERR_KEY = 'dune_errands', ERR_DATA = 'dune_err', ERR_CODES = 'dune_err_codes'
const errMem = { offer: {} }          // what each player is being asked right now, gone at a restart
const errOpen = s => s.persistentData.getBoolean(ERR_KEY)
const errGet = p => errRead(p.persistentData.getString(ERR_DATA))
const errPut = (p, st) => p.persistentData.putString(ERR_DATA, JSON.stringify(st))
const errDim = level => String(level.dimension)

function errCodes(s) {
  try { return JSON.parse(String(s.persistentData.getString(ERR_CODES)) || '{}') } catch (err) { return {} }
}
function errCodeSet(s, code, on) {
  const all = errCodes(s)
  if (on) all[code] = 1
  else delete all[code]
  s.persistentData.putString(ERR_CODES, JSON.stringify(all))
}
const errCode = (p, n) => String(p.uuid).substring(0, 8) + '_' + n

function errAround(level, x, y, z, r) {
  return level.getEntitiesWithin(AABB.of(x - r, y - 24, z - r, x + r, y + 24, z + r))
}
const ERR_POSTED = ['worker', 'court', 'sister', 'port', 'fremen']
// who asks, from what the inhabitant is; null: not one of those who ask
function errKind(en) {
  if (!en.isAlive() || en.tags.contains('dune_err') || en.tags.contains('arb_npc') || en.tags.contains('dune_csl') || en.tags.contains('dune_tlr')) return null
  const type = String(en.type)
  if (type == 'easy_npc:humanoid') return en.tags.contains('dune_npc_water_seller') ? 'city' : en.tags.contains('dune_npc_smuggler_contact') ? 'port' : null
  if (type != 'minecraft:villager' || en.tags.contains('dune_seat_guard')) return null
  // those who stand near the keeper of the right to found (dune_found_houses.js)
  const posted = ERR_POSTED.filter(k => en.tags.contains('dune_ask_' + k))[0]
  if (posted) return posted
  if (en.tags.contains('fremen')) return 'fremen'
  if (en.tags.contains('caladan')) return 'fisher'
  if (!en.tags.contains('dune_seat_folk')) return null
  const dim = errDim(en.level)
  return dim == 'dune:giedi_prime' ? 'worker' : dim == 'dune:caladan' ? 'fisher' : 'village'
}
const errFolk = (level, at, r) => {
  const out = []
  errAround(level, at.x, at.y, at.z, r).forEach(en => { if (errKind(en)) out.push(en) })
  return out
}
function errEnt(level, at, uuid) {
  let found = null
  errAround(level, at.x, at.y, at.z, 64).forEach(en => { if (String(en.uuid) == uuid && en.isAlive()) found = en })
  return found
}
const errAt = en => ({ dim: errDim(en.level), x: Math.floor(en.x), y: Math.floor(en.y), z: Math.floor(en.z) })
const errName = en => Text.of('').append(en.getDisplayName())
// said by the inhabitant, so that the window bears their name (dune_ui)
const errSay = (p, en, words) => p.tell(errName(en).append(Text.of(': ')).append(words))
const errFlat = (p, at) => Math.hypot(at.x - p.x, at.z - p.z)

// the players who share the work: the online team, or the player alone
function errTeam(p) {
  const api = FactionTeams.api()   // dune_factions.js
  if (!api.isManagerLoaded()) return [p]
  const team = api.getManager().getTeamForPlayerID(p.uuid)
  if (!team.isPresent()) return [p]
  const out = [p]
  team.get().getOnlineMembers().forEach(q => { if (String(q.uuid) != String(p.uuid)) out.push(q) })
  return out
}
function errCtx(s, p, other) {
  const house = getFaction(p)
  return { day: errDayOf(s.overworld().time), house: house, other: other,
    foe: f => house != '' && DUNE_SIDES[house].enemies.indexOf(f) >= 0,
    friend: f => duneIsFriend(house, f) }
}

// ---------- the offer ----------
function errOfferOf(s, p, st, en, folk) {
  const kind = errKind(en)
  if (!kind) return null
  const other = folk.filter(o => String(o.uuid) != String(en.uuid))[0]
  const ctx = errCtx(s, p, !!other)
  ctx.must = typeof fndWants == 'function' && fndWants(s, p, kind)   // dune_found.js
  return errOffer(errRoll(st, errDayOf(s.overworld().time)), String(en.uuid), kind, ctx)
}
const errButton = (key, color, cmd) => ({ translate: 'dune.dmd.btn.' + key, color: color, clickEvent: { action: 'run_command', value: cmd } })
const errButtons = (s, p, list) => {
  const parts = []
  list.forEach(b => { parts.push('  '); parts.push(b) })
  dvTellraw(s, p, parts)   // dune_voyages.js
}
function errAsk(s, p, en, req) {
  const id = String(en.uuid)
  errMem.offer[String(p.uuid)] = { giver: id, req: req.id }
  if (typeof ttlGreet == 'function') ttlGreet(p, en, true)   // dune_titles.js
  const words = req.fam == 'fetch' ? TR('dmd.ask.' + req.id, String(req.n)) : TR('dmd.ask.' + req.id)
  errSay(p, en, words.color('white'))
  errButtons(s, p, [errButton('yes', 'green', '/dune_errand yes ' + id), errButton('no', 'red', '/dune_errand no ' + id)])
}

// a place to walk to, on real ground in a loaded chunk; null when none is found
function errSpot(level, from, min, max) {
  for (let i = 0; i < 16; i++) {
    let a = Math.random() * Math.PI * 2, d = min + Math.random() * (max - min)
    let x = Math.floor(from.x + Math.cos(a) * d), z = Math.floor(from.z + Math.sin(a) * d)
    if (level.getChunkSource().getChunkNow(x >> 4, z >> 4) == null) continue
    let y = Number(level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z))
    let under = String(level.getBlock(x, y - 1, z).id)
    if (Math.abs(y - from.y) > 10 || under == 'minecraft:water' || under == 'minecraft:lava' || under.indexOf('_leaves') >= 0 || under.indexOf('cactus') >= 0) continue
    return { x: x, y: y, z: z }
  }
  return null
}
const ERR_LOOKS = { fremen: 'fremen/citizen', village: 'fremen/citizen', fisher: 'atreides/fisherman',
  worker: 'harkonnen/mechanist', city: 'fremen/citizen', port: 'contrebande/citizen', court: 'corrino/citizen', sister: 'benegesserit/citizen' }
// the one who is looked for or walked home: dressed like the people of the place
function errPerson(s, dim, at, req, kind, code) {
  s.runCommandSilent(`execute in ${dim} run summon minecraft:villager ${at.x + 0.5} ${at.y} ${at.z + 0.5} ` +
    `{CustomName:'{"translate":"dune.dmd.who.${req.id}","insertion":"dune:${ERR_LOOKS[kind]}"}',Tags:["dune_err","dune_err_${code}"],` +
    `PersistenceRequired:1b,Invulnerable:1b,${req.fam == 'find' ? 'NoAI:1b,' : ''}` +
    'VillagerData:{profession:"minecraft:nitwit",type:"minecraft:plains",level:1}}')
}
function errClear(s, run) {
  errCodeSet(s, run.code, false)
  const at = run.from || run.spot      // an escorted one: where they were last seen
  if (!at) return
  const level = s.getLevel(run.giverAt.dim)
  errAround(level, at.x, at.y, at.z, 96).forEach(en => { if (en.tags.contains('dune_err_' + run.code)) en.discard() })
  // what walked away is removed by the sweep once it is seen again
}

// ---------- taking it ----------
function errAccept(s, p, uuid) {
  const offer = errMem.offer[String(p.uuid)]
  if (!errOpen(s) || !offer || offer.giver != uuid) return
  const en = errEnt(p.level, p, uuid), req = errFind(offer.req)
  if (!en || !req || errFlat(p, en) > 10) { p.tell(TR('dmd.away').color('gray')); return }
  delete errMem.offer[String(p.uuid)]
  const st = errRoll(errGet(p), errDayOf(s.overworld().time)), kind = errKind(en)
  if (!kind || st.run.length >= ERR.max) { errSay(p, en, TR('dmd.full').color('gray')); return }
  const at = errAt(en), dim = at.dim, code = errCode(p, st.seq + 1)
  const data = { giver: uuid, giverAt: at, kind: kind, code: code, who: errName(en).getString() }
  if (req.fam == 'message') {
    let other = errFolk(p.level, at, 48).filter(o => String(o.uuid) != uuid)
    if (other.length == 0) { errSay(p, en, TR('dmd.not_today').color('gray')); return }
    let to = other[Math.floor(Math.random() * other.length)]
    data.to = String(to.uuid); data.toAt = errAt(to); data.toName = errName(to).getString()
  } else if (req.fam == 'escort') {
    data.spot = errSpot(p.level, at, 45, 80)
    data.from = { x: at.x, y: at.y, z: at.z }
  } else if (req.fam == 'find') data.spot = errSpot(p.level, at, 24, 48)
  else if (req.fam == 'bounty') data.spot = errSpot(p.level, at, 50, 80)
  if ((req.fam == 'escort' || req.fam == 'find' || req.fam == 'bounty') && !data.spot) { errSay(p, en, TR('dmd.not_today').color('gray')); return }
  const run = errTake(st, req, data)
  errPut(p, st)
  errCodeSet(s, code, true)
  if (req.fam == 'find') {
    let c = data.spot
    if (req.person) errPerson(s, dim, c, req, kind, code)
    else {
      s.runCommandSilent(`execute in ${dim} run summon minecraft:item_display ${c.x + 0.5} ${c.y + 0.3} ${c.z + 0.5} {Tags:["dune_err","dune_err_${code}"],item:{id:"${req.icon}",count:1},Glowing:1b}`)
      s.runCommandSilent(`execute in ${dim} run summon minecraft:interaction ${c.x + 0.5} ${c.y} ${c.z + 0.5} {Tags:["dune_err","dune_err_${code}"],width:0.9f,height:0.9f}`)
    }
  } else if (req.fam == 'escort') errPerson(s, dim, at, req, kind, code)
  errSay(p, en, errHint(p, req, run).color('yellow'))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:item.book.page_turn', 'player', 0.8, 1)
}
function errHint(p, req, run) {
  const to = run.spot || run.toAt || run.giverAt
  const far = String(Math.round(errFlat(p, to))), way = direction(to.x - p.x, to.z - p.z)   // dune_camps.js
  if (req.fam == 'fetch') return TR('dmd.hint.fetch', String(req.n), Item.of(req.item).getHoverName())
  if (req.fam == 'message') return TR('dmd.hint.message', run.toName, far, way)
  return TR('dmd.hint.' + (req.fam == 'find' && req.person ? 'person' : req.fam), far, way)
}

// ---------- the end of a request ----------
function errFinish(s, p, st, run, en) {
  const req = errFind(run.id), out = errDone(st, run, errDayOf(s.overworld().time))
  errPut(p, st)
  errClear(s, run)
  if (typeof commonPay == 'function') { // dune_common_skills.js
    if (out.solari > 0) commonXp(p, 'errand')
    out.solari = commonPay(p, 'errand', out.solari, 0.25)
    if (out.rep > 0 && commonSkill(p, 'word')) out.rep++
  }
  if (en) errSay(p, en, TR('dmd.thanks.' + run.kind).color('green'))
  if (out.solari > 0) dvGive(s, p, 'dune:solari', out.solari, 'errands')
  p.tell(TR(out.solari > 0 ? 'dmd.done' : 'dmd.capped', String(out.solari)).color('yellow'))
  if (out.rep > 0) addRep(p, out.rep, 'errand', ERR_HOUSE[run.kind])
  if (typeof fndErrand == 'function') fndErrand(s, p, run.kind) // dune_found.js
  if (out.gift) {
    p.give(Item.of(ERR_GIFT[run.kind][0], ERR_GIFT[run.kind][1]))
    p.tell(TR('dmd.gift').color('gray'))
  }
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.experience_orb.pickup', 'player', 0.8, 0.9)
  if (req && typeof ttlLook == 'function') ttlLook(p)   // dune_titles.js
}
// closed because it cannot be done any more: nothing is taken
function errClose(s, p, st, run) {
  errDrop(st, run.n)
  errPut(p, st)
  errClear(s, run)
  p.tell(TR('dmd.closed', run.who).color('gray'))
}

// ---------- clicking somebody ----------
// What a click on this entity does for one request of "owner", clicked by p (owner or teammate). true: something was said
// remind: false for what the click settles, true for what is still awaited (said only when nothing could be settled)
function errTouch(s, p, owner, st, run, en, remind) {
  const req = errFind(run.id), id = String(en.uuid), mine = en.tags.contains('dune_err_' + run.code)
  if (!req) return false
  if (req.fam == 'find' && mine && run.stage != 'back') {
    run.stage = 'back'
    errPut(owner, st)
    errAround(p.level, en.x, en.y, en.z, 3).forEach(o => { if (o.tags.contains('dune_err_' + run.code)) o.discard() })
    p.tell(TR(req.person ? 'dmd.found_person' : 'dmd.found_thing', run.who).color('yellow'))
    soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.item.pickup', 'player', 1, 1)
    return true
  }
  if (req.fam == 'escort' && mine) { errSay(p, en, TR('dmd.follow').color('white')); return true }
  if (req.fam == 'message' && id == run.to) {
    errSay(p, en, TR('dmd.received', run.who).color('white'))
    errFinish(s, owner, st, run, null)
    return true
  }
  if (id != run.giver) return false
  run.giverAt = errAt(en)
  if (req.fam == 'fetch' && dvCount(p, req.item) >= req.n) {   // dune_voyages.js
    dvTake(p, req.item, req.n, 'errands')
    if (req.item == 'minecraft:water_bucket') p.give('minecraft:bucket')
    errFinish(s, owner, st, run, en)
    return true
  }
  if (req.fam == 'find' && run.stage == 'back' || req.fam == 'bounty' && run.stage == 'clear') { errFinish(s, owner, st, run, en); return true }
  if (!remind || String(owner.uuid) != String(p.uuid)) return false
  errSay(p, en, TR('dmd.remind').color('white').append(' ').append(errHint(p, req, run).color('gray')))
  errButtons(s, p, [errButton('drop', 'red', '/dune_errand drop ' + run.n)])
  return true
}
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server, en = e.target
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || !errOpen(s) || p.isCrouching()) return
  if (String(p.mainHandItem.id) == 'dune:poison_vial') return
  const team = errTeam(p)
  // twice: somebody who waits for one thing may also be the one a message is for
  for (var i = 0; i < team.length * 2; i++) {
    let owner = team[i % team.length], st = errGet(owner), runs = st.run.slice()
    for (var k = 0; k < runs.length; k++) if (errTouch(s, p, owner, st, runs[k], en, i >= team.length)) { e.cancel(); return }
  }
  if (!errKind(en)) return
  if (typeof fndClue == 'function' && fndClue(s, p, en)) { e.cancel(); return }   // dune_found.js
  const st = errGet(p), req = errOfferOf(s, p, st, en, errFolk(p.level, en, 48))
  if (req) { errAsk(s, p, en, req); e.cancel(); return }
  if (typeof ttlGreet == 'function') ttlGreet(p, en, false)
})

// ---------- the light look: near the players only ----------
const errParticle = (s, p, x, y, z, rgb) => {
  const run = dy => s.runCommandSilent(`execute in ${errDim(p.level)} run particle minecraft:dust{color:[${rgb}],scale:1.1} ${x} ${y + dy} ${z} 0.03 0.03 0.03 0 3 force ${p.username}`)
  run(0); run(0.35); run(0.5)
}
function errMarks(s, p, st) {
  const folk = errFolk(p.level, p, 20)
  folk.forEach(en => {
    const id = String(en.uuid)
    let rgb = null
    if (st.run.some(r => r.to == id || r.giver == id && (r.stage == 'back' || r.stage == 'clear'))) rgb = '0.3,1.0,0.3'
    else if (errOfferOf(s, p, st, en, folk)) rgb = '1.0,0.6,0.1'
    if (rgb) errParticle(s, p, en.x, en.y + en.bbHeight + 0.35, en.z, rgb)
  })
  st.run.forEach(r => {
    if (r.spot && r.spot.x !== undefined && r.stage != 'back' && r.giverAt.dim == errDim(p.level) && errFlat(p, r.spot) < 40 && errFind(r.id).fam != 'bounty')
      errParticle(s, p, r.spot.x + 0.5, r.spot.y + 1.4, r.spot.z + 0.5, '0.4,0.8,1.0')
  })
}
function errWatch(s, p) {
  const st = errGet(p), dim = errDim(p.level)
  st.run.slice().forEach(run => {
    const req = errFind(run.id)
    if (!req) { errDrop(st, run.n); errPut(p, st); errClear(s, run); return }
    if (run.giverAt.dim != dim) return
    // the one who asked, or the one the word is for, must still be there when we stand where they were
    const need = req.fam == 'message' ? 'to' : 'giver', at = run[need + 'At']
    if (req.fam != 'escort' && errFlat(p, at) < 24) {
      let en = errEnt(p.level, at, run[need])
      if (en) run[need + 'At'] = errAt(en)
      if (errMissed(run, !!en)) { errClose(s, p, st, run); return }
      errPut(p, st)
    }
    if (req.fam == 'bounty' && run.stage != 'clear' && errFlat(p, run.spot) < 40) errBandLook(s, p, st, run, req)
  })
}
function errBandLook(s, p, st, run, req) {
  const tag = 'dune_err_' + run.code, c = run.spot
  if (run.stage != 'out') {
    if (p.level.getChunkSource().getChunkNow(c.x >> 4, c.z >> 4) == null) return
    let y = Number(p.level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, c.x, c.z))
    for (let i = 0; i < req.n; i++)
      s.runCommandSilent(`execute in ${errDim(p.level)} run ${garde(req.band, `${c.x + 0.5 + i * 2 - req.n + 1} ${y} ${c.z + 0.5}`, `,"dune_err","${tag}"`, i == req.n - 1)}`)
    run.stage = 'out'
    errPut(p, st)
    return
  }
  let alive = 0
  errAround(p.level, c.x, c.y, c.z, 64).forEach(en => { if (en.tags.contains(tag) && en.isAlive()) alive++ })
  if (errBand(run, alive)) {
    run.stage = 'clear'
    p.tell(TR('dmd.cleared', run.who).color('yellow'))
  }
  errPut(p, st)
}
function errWalk(s, p) {
  const st = errGet(p)
  st.run.slice().forEach(run => {
    const req = errFind(run.id)
    if (!req || req.fam != 'escort' || run.giverAt.dim != errDim(p.level)) return
    const last = run.from, tag = 'dune_err_' + run.code
    let en = null
    errAround(p.level, p.x, p.y, p.z, 64).forEach(o => { if (o.tags.contains(tag) && o.isAlive()) en = o })
    if (!en) {
      if (errFlat(p, last) < 24 && errMissed(run, false)) { errClose(s, p, st, run); return }
      errPut(p, st)
      return
    }
    run.lost = 0
    run.from = { x: Math.floor(en.x), y: Math.floor(en.y), z: Math.floor(en.z) }
    // the nearest of the team leads
    let lead = p, dist = en.distanceToEntity(p)
    errTeam(p).forEach(q => { if (errDim(q.level) == errDim(en.level) && en.distanceToEntity(q) < dist) { lead = q; dist = en.distanceToEntity(q) } })
    const does = errEscort(dist, Math.hypot(run.spot.x - en.x, run.spot.z - en.z))
    if (does == 'there') { errSay(p, en, TR('dmd.arrived').color('green')); errFinish(s, p, st, run, null); return }
    if (does == 'follow') en.getNavigation().moveTo(lead.x, lead.y, lead.z, 0.7)
    else if (does == 'stay') en.getNavigation().stop()
    else if (does == 'pull' && lead.onGround()) s.runCommandSilent(`execute in ${errDim(en.level)} run tp ${en.uuid} ${lead.x} ${lead.y} ${lead.z}`)
    errPut(p, st)
  })
}
// left behind by a request given up while it was not loaded
function errSweep(s, p) {
  const codes = errCodes(s)
  errAround(p.level, p.x, p.y, p.z, 48).forEach(en => {
    if (!en.tags.contains('dune_err')) return
    let live = false
    en.tags.forEach(t => { if (String(t).indexOf('dune_err_') == 0 && codes[String(t).substring(9)]) live = true })
    if (!live) en.discard()
  })
}
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 20 != 7 || !errOpen(s)) return
  s.players.forEach(p => {
    if (p.isSpectator() || !p.isAlive()) return
    errWalk(s, p)
    errMarks(s, p, errGet(p))
    if (s.tickCount % 60 == 7) errWatch(s, p)
    if (s.tickCount % 200 == 7) errSweep(s, p)
  })
})

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p, c))
    return 1
  }
  const run = C.literal('dune_errand')
  run.then(C.literal('yes').then(C.argument('who', A.WORD.create(e)).executes(c => {
    const who = String(A.WORD.getResult(c, 'who'))
    return later((s, p) => errAccept(s, p, who))(c)
  })))
  run.then(C.literal('no').then(C.argument('who', A.WORD.create(e)).executes(c => {
    const who = String(A.WORD.getResult(c, 'who'))
    return later((s, p) => {
      const offer = errMem.offer[String(p.uuid)]
      if (!offer || offer.giver != who) return
      delete errMem.offer[String(p.uuid)]
      const st = errRoll(errGet(p), errDayOf(s.overworld().time))
      st.no.push(who)
      errPut(p, st)
      p.tell(TR('dmd.refused').color('gray'))
    })(c)
  })))
  run.then(C.literal('drop').then(C.argument('n', A.INTEGER.create(e)).executes(c => {
    const n = A.INTEGER.getResult(c, 'n')
    return later((s, p) => {
      const st = errGet(p), one = errRun(st, n)
      // at the one who asked only
      if (!one || one.giverAt.dim != errDim(p.level) || errFlat(p, one.giverAt) > 12) return
      errDrop(st, n)
      errPut(p, st)
      errClear(s, one)
      p.tell(TR('dmd.dropped').color('gray'))
    })(c)
  })))
  e.register(run)
  const op = C.literal('dune_errands').requires(x => x.hasPermission(2))
  const flag = on => c => { errSwitch(c.source.server, on); c.source.sendSystemMessage(Text.of('errands: ' + (on ? 'open' : 'closed'))); return 1 }
  op.then(C.literal('open').executes(flag(true)))
  op.then(C.literal('close').executes(flag(false)))
  op.then(C.literal('status').executes(c => {
    const s = c.source.server
    c.source.sendSystemMessage(Text.of('errands: ' + (errOpen(s) ? 'open' : 'closed')))
    s.players.forEach(p => {
      const st = errGet(p)
      c.source.sendSystemMessage(Text.of(p.username + ': done ' + st.done + ', today ' + st.solari + ' solari; ' +
        (st.run.map(r => r.n + ' ' + r.id + (r.stage ? ' (' + r.stage + ')' : '') + ' ' + JSON.stringify(r.spot || r.toAt || r.giverAt)).join(', ') || 'nothing held')))
    })
    return 1
  }))
  op.then(C.literal('reset').then(C.argument('player', A.PLAYER.create(e)).executes(c => {
    const p = A.PLAYER.getResult(c, 'player')
    errGet(p).run.forEach(one => errClear(p.server, one))
    p.persistentData.remove(ERR_DATA)
    return 1
  })))
  e.register(op)
})
function errSwitch(s, on) {
  s.persistentData.putBoolean(ERR_KEY, on)
  if (typeof ttlShow == 'function') s.players.forEach(p => ttlShow(s, p))   // dune_titles.js
  if (typeof lotsSay == 'function') lotsSay(s, 'errands')   // dune_lots.js: somebody chose
}
