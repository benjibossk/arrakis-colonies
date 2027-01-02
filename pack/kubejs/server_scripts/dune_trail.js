// Trails and caches made by players: the game side. Rules in dune_trail_engine.js. Command /dune_trail, shut until an
// operator says on. Saved in persistentData 'dune_trail'.
// No block is set, broken or replaced, and no item is taken or moved: the cache is a barrel or a chest its author set
// down with their own hands, a sign is a place kept in the save. Only the pay is given by the script, written down first.
// With nobody on a trail and nothing owed, the second ends at once.

const TRL_DIM = 'dune:arrakis'
const TRL_CLEAR = 110       // blocks between a sign or a cache and the heart of a colony
const TRL_PEOPLE = 48       // nor this near the people of one of our places
const TRL_BOXES = ['minecraft:barrel', 'minecraft:chest']
const trlMem = { st: null, warned: false }
const trlId = p => String(p.uuid)

function trlLoad(s) {
  if (trlMem.st) return trlMem.st
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_trail')) || 'null') } catch (err) { console.error('[dune] the trails could not be read: ' + err) }
  trlMem.st = Object.assign(trlNew(), st || {})
  return trlMem.st
}
function trlSave(s) { s.persistentData.putString('dune_trail', JSON.stringify(trlLoad(s))) }
function trlTell(p, color, key) { p.tell(TR.apply(null, ['trl.' + key].concat(Array.prototype.slice.call(arguments, 3))).color(color)) }
const trlOnline = (s, who) => joueurs(s).find(q => trlId(q) === who) || null
// the pay is in the save before it is in a pocket: nobody is paid twice, and nothing is lost by leaving
function trlSettle(s, st) {
  let pay = []
  joueurs(s).forEach(q => {
    let n = st.owed[trlId(q)]
    if (!n || !q.isAlive()) return
    delete st.owed[trlId(q)]
    pay.push([q, n])
  })
  if (!pay.length) return
  trlSave(s)
  pay.forEach(x => {
    routesPay(x[0], x[1], 'trail')   // dune_plans.js
    trlTell(x[0], 'gold', 'paid', String(x[1]))
  })
}

// ---------- where a trail may go ----------
// nobody's ground: no colony near, no claim, no siege work. '' or the reason
function trlTaken(s, dim, x, z) {
  let level = s.getLevel(dim), colony = false
  ImmColonies.getInstance().getColonies(level).forEach(c => {   // dune_immersion.js
    if (Math.hypot(c.getCenter().getX() - x, c.getCenter().getZ() - z) < TRL_CLEAR) colony = true
  })
  if (colony) return 'colony'
  let claims = ImmClaims.api()
  if (claims.isManagerLoaded() && claims.getManager().getChunk(new ImmChunkPos(level, new FrontPos(x, 64, z))) != null) return 'claim'
  if (typeof sgeHolds == 'function' && sgeHolds(s, x, z, 100)) return 'work'
  return ''
}
// the same for a place someone stands on: also none of our own places (a structure of the world, or its people)
function trlRefused(s, p, x, y, z) {
  if (String(p.level.dimension) !== TRL_DIM) return 'dim'
  let why = trlTaken(s, TRL_DIM, x, z)
  if (why) return why
  try {
    if (p.level.structureManager().hasAnyStructureAt(new FrontPos(x, y, z))) return 'place'
  } catch (err) {
    if (!trlMem.warned) console.error('[dune] trails: the structures could not be asked: ' + err)
    trlMem.warned = true
  }
  let people = false
  p.level.getEntities().forEach(en => {
    if (String(en.type).indexOf('easy_npc:') === 0 && Math.hypot(en.x - x, en.z - z) < TRL_PEOPLE) people = true
  })
  return people ? 'place' : ''
}
// is the cache still there, with something in it? Only looked at: nothing is taken
function trlHolds(level, at) {
  let block = level.getBlock(at[0], at[1], at[2])
  if (TRL_BOXES.indexOf(String(block.id)) < 0) return false
  let box = block.entity
  if (!box) return false
  for (let i = 0; i < box.getContainerSize(); i++) if (!box.getItem(i).isEmpty()) return true
  return false
}
// a chest joined to another one is half someone else's
const trlDouble = (level, b) => String(b.id) === 'minecraft:chest' &&
  [[1, 0], [-1, 0], [0, 1], [0, -1]].some(d => String(level.getBlock(b.x + d[0], b.y, b.z + d[1]).id) === 'minecraft:chest')

// ---------- the player's side ----------
function trlShut(s, p) {
  if (trlLoad(s).on) return false
  trlTell(p, 'gray', 'off')
  return true
}
const trlFeet = p => [Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)]

function trlShow(s, p) {
  if (trlShut(s, p)) return
  let st = trlLoad(s), who = trlId(p), mine = null
  if (trlSweep(st, Date.now())) trlSave(s)
  if (st.news[who]) {
    trlTell(p, 'green', 'news', String(st.news[who]))
    delete st.news[who]
    trlSave(s)
  }
  mine = trlOwn(st, who)
  trlTell(p, 'gold', 'title')
  trlTell(p, 'gray', 'how')
  let words = () => TRL_WORDS.map(w => dvButton('trl.word.' + w, 'yellow', '/dune_trail sign ' + w))
  if (!mine) dvTellraw(s, p, [dvButton('trl.button.new', 'green', '/dune_trail new'), ' ', dvButton('trl.button.fremen', 'aqua', '/dune_trail fremen')])
  else if (mine.phase === 'open') {
    trlTell(p, 'green', 'mine.open', String(mine.num), String(mine.wins))
    dvTellraw(s, p, [dvButton('trl.button.drop', 'red', '/dune_trail drop'), ' ', dvButton('trl.button.fremen', 'aqua', '/dune_trail fremen')])
  } else {
    trlTell(p, 'yellow', mine.cache ? 'mine.walk' : 'mine.draft', String(mine.signs.length), String(TRL.signsMax))
    let row = []
    if (!mine.cache && mine.signs.length < TRL.signsMax) words().forEach(b => row.push(b, ' '))
    if (!mine.cache && mine.signs.length >= TRL.signsMin) row.push(dvButton('trl.button.cache', 'gold', '/dune_trail cache'), ' ')
    if (mine.cache) row.push(dvButton('trl.button.walk', 'green', '/dune_trail walk'), ' ')
    row.push(dvButton('trl.button.drop', 'red', '/dune_trail drop'))
    dvTellraw(s, p, row)
  }
  if (trlPending(s, st, who)) dvTellraw(s, p, [dvButton('trl.button.funeral', 'aqua', '/dune_trail funeral')])
  if (st.walk[who]) dvTellraw(s, p, [dvButton('trl.button.stop', 'gray', '/dune_trail stop')])
  let others = st.trails.filter(t => t.phase === 'open' && (t.by !== who || st.test)).slice(-8)
  if (!others.length) trlTell(p, 'gray', 'none')
  others.forEach(t => {
    let done = (st.done[who] || []).indexOf(t.num) >= 0
    dvTellraw(s, p, [dvButton('trl.button.follow', done ? 'gray' : 'green', '/dune_trail follow ' + t.num, String(t.name), String(t.signs.length))])
  })
}
function trlNewTrail(s, p) {
  if (trlShut(s, p)) return
  let st = trlLoad(s), why = trlStart(st, trlId(p), String(p.username), Date.now())
  if (why) { trlTell(p, 'red', 'no.' + why); return }
  trlSave(s)
  trlTell(p, 'gold', 'new', String(TRL.signsMin), String(TRL.signsMax))
  trlShow(s, p)
}
function trlPutSign(s, p, word) {
  if (trlShut(s, p)) return
  let st = trlLoad(s), at = trlFeet(p), why = trlRefused(s, p, at[0], at[1], at[2])
  if (!why) why = trlSign(st, trlId(p), at[0], at[1], at[2], word)
  if (why) { trlTell(p, 'red', 'no.' + why, String(st.test ? TRL.testLeg : TRL.legMin), String(TRL.legMax)); return }
  let t = trlOwn(st, trlId(p))
  t.at = Date.now()
  trlSave(s)
  trlTell(p, 'green', 'signed', String(t.signs.length), TR('trl.word.' + word))
  trlShow(s, p)
}
function trlAskCache(s, p) {
  if (trlShut(s, p)) return
  let st = trlLoad(s), t = trlOwn(st, trlId(p))
  if (!t || t.phase !== 'draft' || t.cache) { trlTell(p, 'red', 'no.nodraft'); return }
  if (t.signs.length < TRL.signsMin) { trlTell(p, 'red', 'no.signs', String(TRL.signsMin)); return }
  t.await = true
  trlSave(s)
  trlTell(p, 'yellow', 'place')
}
// the barrel or chest the author sets down now is the cache: it is theirs without any doubt
function trlSetDown(e) {
  let p = e.player, s = e.server
  if (!p || !s) return
  let st = trlLoad(s)
  if (!st.on) return
  let t = trlOwn(st, trlId(p)), b = e.block
  if (!t || !t.await || TRL_BOXES.indexOf(String(b.id)) < 0) return
  let why = trlRefused(s, p, b.x, b.y, b.z) || (trlDouble(p.level, b) ? 'double' : '') || trlCache(st, trlId(p), b.x, b.y, b.z)
  if (why) { trlTell(p, 'red', 'no.' + why, String(st.test ? TRL.testTotal : TRL.total), String(TRL.legMax)); return }
  t.at = Date.now()
  trlSave(s)
  trlTell(p, 'green', 'cached')
  trlShow(s, p)
}
function trlWalkOwn(s, p) {
  if (trlShut(s, p)) return
  let st = trlLoad(s), why = trlProve(st, trlId(p))
  if (why) { trlTell(p, 'red', 'no.' + why); return }
  trlSave(s)
  trlTell(p, 'yellow', 'prove')
}
function trlDrop(s, p) {
  if (trlShut(s, p)) return
  let st = trlLoad(s), t = trlOwn(st, trlId(p))
  if (!t) { trlTell(p, 'red', 'no.nodraft'); return }
  trlClose(st, t.num)
  trlSave(s)
  trlTell(p, 'gray', 'dropped')
}
function trlDirect(p, color, key, to) {
  let args = Array.prototype.slice.call(arguments, 4)
  trlTell.apply(null, [p, color, key].concat(args, [TR('trl.wind.' + trlWind(to[0] - p.x, to[2] - p.z)), String(trlPaces(trlFlat(to, p.x, p.z)))]))
}
function trlTake(s, p, num) {
  if (trlShut(s, p)) return
  if (String(p.level.dimension) !== TRL_DIM) { trlTell(p, 'red', 'no.dim'); return }
  let st = trlLoad(s), why = trlFollow(st, trlId(p), num)
  if (why) { trlTell(p, 'red', 'no.' + why); return }
  trlSave(s)
  let t = trlTrail(st, num)
  if ((st.done[trlId(p)] || []).indexOf(num) >= 0) trlTell(p, 'gray', 'walked')
  trlDirect(p, 'yellow', 'start', t.signs[0], String(t.name))
}
function trlAskFremen(s, p) {
  if (trlShut(s, p)) return
  if (String(p.level.dimension) !== TRL_DIM) { trlTell(p, 'red', 'no.dim'); return }
  let st = trlLoad(s), at = trlFeet(p), w = null
  // a few tries for a way clear of colonies and claims
  for (let i = 0; i < 8 && !w; i++) {
    let got = trlFremen(st, Math.random, at[0], at[1], at[2])
    if (got.signs.concat([got.cache]).every(q => !trlTaken(s, TRL_DIM, q[0], q[2]))) w = got
  }
  if (!w) { trlTell(p, 'red', 'no.fremen'); return }
  st.walk[trlId(p)] = w
  trlSave(s)
  trlDirect(p, 'aqua', 'fremen.start', w.signs[0])
}
function trlStop(s, p) {
  if (trlShut(s, p)) return
  let st = trlLoad(s)
  delete st.walk[trlId(p)]
  trlSave(s)
  trlTell(p, 'gray', 'stopped')
}

// ---------- the rites of a fallen companion ----------
// the named men are those of dune_veteran.js, only read: who has been mourned is kept in this save
const trlPending = (s, st, who) => typeof vetGet == 'function' ? trlMourn(st, who, vetOf(vetGet(s), who)) : null
// called by the card of the company (dune_veteran.js)
function trlFuneralRow(s, p, row) {
  let st = trlLoad(s)
  if (st.on && trlPending(s, st, trlId(p))) row.push(' ', dvButton('trl.button.funeral', 'aqua', '/dune_trail funeral'))
}
function trlByStill(p) {
  let at = trlFeet(p)
  for (let dx = -6; dx <= 6; dx++)
    for (let dz = -6; dz <= 6; dz++)
      for (let dy = -3; dy <= 3; dy++)
        if (String(p.level.getBlock(at[0] + dx, at[1] + dy, at[2] + dz).id) === 'dune:death_still') return true
  return false
}
function trlFuneral(s, p) {
  if (trlShut(s, p)) return
  let st = trlLoad(s), who = trlId(p), man = trlPending(s, st, who)
  // for the testers: a companion cannot be made to fall by command, so test mode mourns a stand-in
  if (!man && st.test) man = { id: 0, key: 'odrec' }
  // the still takes nothing from a Harkonnen or an imperial (dune_deathstill.js)
  if (STILL.refuse.indexOf(String(getFaction(p))) >= 0) { p.tell(TR('still.refused').color('red')); return }
  if (!man) { trlTell(p, 'gray', 'no.mourned'); return }
  if (!p.isAlive() || !trlByStill(p)) { trlTell(p, 'red', 'no.still'); return }
  // written down before the rings are given: once a man, whatever happens
  trlMourned(st, who, man.id)
  trlSave(s)
  p.give(Item.of('dune:water_ring', TRL.rings))
  trlTell(p, 'aqua', 'funeral.words', vetCalled(man))
  trlTell(p, 'gold', 'funeral.rings', String(TRL.rings))
  s.runCommandSilent(`execute in ${p.level.dimension} run particle minecraft:falling_water ${p.x} ${p.y + 1.5} ${p.z} 0.4 0.3 0.4 0 25`)
}

// ---------- the second ----------
function trlGlimmer(s, p, at, anyHeight) {
  if (trlFlat(at, p.x, p.z) > TRL.see) return
  let y = anyHeight ? Math.floor(p.y) : at[1]
  s.runCommandSilent(`execute in ${TRL_DIM} run particle minecraft:end_rod ${at[0] + 0.5} ${y + 1} ${at[2] + 0.5} 0.2 0.8 0.2 0.01 8 force ${p.username}`)
}
function trlAuthorSecond(s, st, p, t) {
  let at = trlFeet(p), points = trlPoints(t), step = t.step
  trlGlimmer(s, p, points[step], false)
  // the last point is the cache itself: it must still hold something
  if (step === points.length - 1 && trlNear(points[step], at[0], at[1], at[2], false) && !trlHolds(p.level, t.cache)) {
    t.cache = null
    t.phase = 'draft'
    trlSave(s)
    trlTell(p, 'red', 'no.empty')
    return
  }
  let got = trlAuthorAt(st, t, at[0], at[1], at[2])
  if (!got) return
  t.at = Date.now()
  trlSave(s)
  if (got === 'open') { trlTell(p, 'gold', 'open', String(t.num)); return }
  trlDirect(p, 'green', 'own', points[t.step], String(step + 1))
}
function trlFollowerSecond(s, st, p) {
  let who = trlId(p), w = st.walk[who], points = trlWalkPoints(st, w)
  if (points) {
    let next = points[w.step]
    trlGlimmer(s, p, next, !w.num)
    // the cache of a player is looked at once the follower is there
    if (w.num && w.step === points.length - 1 && trlNear(next, p.x, p.y, p.z, false) && !trlHolds(p.level, next)) {
      let t = trlTrail(st, w.num), author = trlOnline(s, t.by)
      trlClose(st, t.num)
      delete st.walk[who]
      trlSave(s)
      trlTell(p, 'red', 'gone.cache')
      if (author) trlTell(author, 'red', 'gone.mine')
      return
    }
  }
  let trail = w.num ? trlTrail(st, w.num) : null, got = trlFollowerAt(st, who, p.x, p.y, p.z)
  if (!got) return
  if (got.gone) { trlSave(s); trlTell(p, 'gray', 'gone.trail'); return }
  if (got.step !== undefined) {
    trlSave(s)
    let here = got.points[got.step], to = got.points[got.step + 1]
    let word = w.num ? trail.signs[got.step][3] : w.signs[got.step][3]
    trlTell(p, 'yellow', 'sign', String(got.step + 1), TR('trl.word.' + word))
    trlTell(p, 'yellow', 'next', TR('trl.wind.' + trlWind(to[0] - here[0], to[2] - here[2])), String(trlPaces(trlFlat(here, to[0], to[2]))))
    return
  }
  delete st.walk[who]
  if (!got.end) {
    let n = trlFremenPay(st, who, Date.now())
    trlTell(p, 'aqua', n ? 'fremen.end' : 'fremen.again')
  } else {
    let pay = trlPay(st, trail, who, Date.now())
    trlTell(p, 'gold', 'found', String(trail.name))
    if (pay.why) trlTell(p, 'gray', 'nopay.' + pay.why)
    if (trail.by !== who) {
      let author = trlOnline(s, trail.by)
      if (author) trlTell(author, 'green', 'followed', String(p.username))
      else st.news[trail.by] = (st.news[trail.by] || 0) + 1
    }
  }
  trlSave(s)
}
function trlSecond(s) {
  let st = trlLoad(s)
  if (!st.on) return
  if (!Object.keys(st.walk).length && !Object.keys(st.owed).length && !st.trails.some(t => t.phase === 'walk')) return
  joueurs(s).forEach(p => {
    if (!p.isAlive() || p.isSpectator() || String(p.level.dimension) !== TRL_DIM) return
    let t = trlOwn(st, trlId(p))
    if (t && t.phase === 'walk') trlAuthorSecond(s, st, p, t)
    if (st.walk[trlId(p)]) trlFollowerSecond(s, st, p)
  })
  trlSettle(s, st)
}
ServerEvents.tick(e => { if (e.server.getTickCount() % 20 === 7) trlSecond(e.server) })
BlockEvents.placed(trlSetDown)

// ---------- the operators ----------
function trlOps(s, p, what) {
  if (what === 'reset') trlMem.st = trlNew()
  let st = trlLoad(s)
  if (what === 'on') { st.on = true; st.test = false }
  if (what === 'off') st.on = false
  if (what === 'test') { st.on = true; st.test = !st.test }
  trlSave(s)
  trlTell(p, 'gray', 'op.' + (what === 'test' ? (st.test ? 'test' : 'on') : what))
}
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e, op = src => src.hasPermission(2)
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const root = C.literal('dune_trail').executes(later(trlShow))
  const acts = { new: trlNewTrail, cache: trlAskCache, walk: trlWalkOwn, drop: trlDrop, fremen: trlAskFremen, stop: trlStop, funeral: trlFuneral }
  Object.keys(acts).forEach(k => root.then(C.literal(k).executes(later(acts[k]))))
  const sign = C.literal('sign')
  TRL_WORDS.forEach(w => sign.then(C.literal(w).executes(later((s, p) => trlPutSign(s, p, w)))))
  root.then(sign)
  root.then(C.literal('follow').then(C.argument('n', A.INTEGER.create(e)).executes(c => {
    const num = A.INTEGER.getResult(c, 'n')
    return later((s, p) => trlTake(s, p, num))(c)
  })))
  ;['on', 'off', 'test', 'reset'].forEach(k => root.then(C.literal(k).requires(op).executes(later((s, p) => trlOps(s, p, k)))))
  e.register(root)
})
