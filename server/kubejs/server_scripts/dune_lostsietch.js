// The lost sietches in the game: the way there, the building in slices, the traces, the answer, the taking back.
// Rules in dune_lostsietch_engine.js, blocks in dune_lostsietch_pieces.js (tools/place_lostsietch.py).
// Saved in persistentData 'dune_lsi' { open, runs, p, num }. Opened by the register of the lots (dune_lots_engine.js).
// A place is put in the air only and taken back block by block; only the site and the number put are saved, the
// list of blocks comes again from the seed.

const LSI_SESSION = 'lsi' + Math.floor(Math.random() * 1e9)
const LSI_DIM = 'dune:arrakis'
const LSI_FOE_BODY = 'minecolonies:camppirate'
// ground a place may stand on: what the world made, nothing cut or dressed by a hand. The salt pans are crusted with
// two blocks which only there are taken for the world's own
const LSI_GROUND = /^(minecraft|create):(.*_)?(sand|sandstone|stone|terracotta|gravel|dirt|calcite|packed_mud|dripstone_block|deepslate|tuff|ochrum|andesite|granite|diorite)$/
const LSI_WORKED = /(smooth|cut|chiseled|polished|cobble|brick)/
const LSI_SALT = /^minecraft:(smooth_quartz|white_concrete_powder)$/
const LSI_RING = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]
const lsiMem = { geo: {}, foes: {}, eaten: {}, thrown: {}, asked: {}, busy: true }

function lsiLoad(s) {
  let st = null
  try {
    st = JSON.parse(longLoad(s.persistentData, 'dune_lsi') || 'null')
  } catch (err) { console.error('[dune] the lost sietches could not be read: ' + err) }
  return Object.assign({ open: false, runs: [], p: {}, num: 0 }, st || {})
}
function lsiSave(s, st) {
  longSave(s.persistentData, 'dune_lsi', JSON.stringify(st))
  lsiMem.busy = true
}
const lsiId = p => String(p.uuid)
const lsiRunOf = (st, p) => st.runs.find(run => !run.gone && run.m.indexOf(lsiId(p)) >= 0) || null
const lsiMembers = (s, run) => joueurs(s).filter(q => run.m.indexOf(lsiId(q)) >= 0)
const lsiHere = (s, run) => lsiMembers(s, run).filter(q => q.isAlive() && !q.isSpectator() && String(q.level.dimension) == run.dim)
const lsiSay = (s, run, text) => lsiMembers(s, run).forEach(q => q.tell(text))
const lsiNo = (p, why) => p.tell(TR('lsi.no.' + why).color('red'))
const lsiFate = fate => TR('lsi.fate.' + fate)

// ---------- the blocks of a run ----------
// { draw, place, list: [[x,y,z,id]] in the order of building, at: {"x y z": index} }, once the site is known
function lsiGeo(run) {
  let key = run.num + ' ' + run.seed + ' ' + (run.site ? run.site.x0 + ' ' + run.site.base + ' ' + run.site.z0 : '')
  let geo = lsiMem.geo[run.num]
  if (geo && geo.key == key) return geo
  let draw = lsiDraw(run.seed, run.fate), place = lsiPlace(draw, LSI_PIECES)
  let list = lsiWorld(place, run.site), at = {}
  list.forEach((b, i) => { at[b[0] + ' ' + b[1] + ' ' + b[2]] = i })
  lsiMem.geo[run.num] = { key: key, draw: draw, place: place, list: list, at: at }
  return lsiMem.geo[run.num]
}
// a point of the place, in the world
const lsiPoint = (run, rel) => ({ x: run.site.x0 + rel[0], y: run.site.base + rel[1], z: run.site.z0 + rel[2] })
const lsiEntrance = run => lsiPoint(run, [4, 1, 0])
// is (x, z) inside the site, widened by "more"?
function lsiInSite(site, x, z, more) {
  let m = LSI.margin + more
  return x >= site.x0 - m && x < site.x0 + 17 + LSI.margin + more && z >= site.z0 - m && z < site.z0 + 25 + LSI.margin + more
}
// the run whose standing block is at this place, or null
function lsiOwn(s, dim, x, y, z) {
  let st = lsiLoad(s)
  for (let i = 0; i < st.runs.length; i++) {
    let run = st.runs[i]
    if (!run.site || run.dim != dim || !lsiInSite(run.site, x, z, 0) && !(x >= run.site.x0 + 3 && x <= run.site.x0 + 5 && z < run.site.z0 && z >= run.site.z0 - LSI.margin - LSI.walk)) continue
    let geo = lsiGeo(run), k = geo.at[x + ' ' + y + ' ' + z]
    if (k !== undefined && k < run.built && opsBlockId(s, dim, x, y, z) == geo.list[k][3].split('[')[0]) return run
  }
  return null
}

// ---------- the site ----------
// is somebody in the rock of the site or where its steps come down?
const lsiTaken = (s, dim, site) => joueurs(s).some(q => {
  if (String(q.level.dimension) != dim) return false
  let x = Math.floor(q.x), z = Math.floor(q.z)
  return lsiInSite(site, x, z, 4) || x >= site.x0 && x <= site.x0 + 8 && z < site.z0 && z >= site.z0 - LSI.margin - LSI.walk
})
// the block under the first air y is the world's own
function lsiNatural(s, dim, x, y, z) {
  let under = opsBlockId(s, dim, x, y - 1, z)
  if (LSI_SALT.test(under)) return String(s.getLevel(dim).getUncachedNoiseBiome(x >> 2, (y - 1) >> 2, z >> 2).getRegisteredName()) == 'dune:salt_flats'
  if (!LSI_GROUND.test(under) || LSI_WORKED.test(under)) return false
  return true
}
// candidate n around the target, kept only if its heights differ by cap at most:
// { site, range } or { no: 'far' (chunks away) | 'ground' }
function lsiTry(s, st, run, n, cap) {
  let m = LSI.margin, dim = run.dim, level = s.getLevel(dim)
  let x0 = run.target.x - 8 + 16 * LSI_RING[Math.floor(n / 11)], z0 = run.target.z - 12 + 16 * LSI_RING[n % 11]
  let left = x0 - m, top = z0 - m, wide = lsiWide(), deep = lsiDeep(), north = top - LSI.walk
  let corners = [[left, north], [left + wide - 1, north], [left, top + deep - 1], [left + wide - 1, top + deep - 1]]
  if (!corners.every(c => level.isLoaded(new FrontPos(c[0], 64, c[1])) == true)) return { no: 'far' }
  if (st.runs.some(r => r.num != run.num && r.site && r.dim == dim && Math.hypot(r.site.x0 - x0, r.site.z0 - z0) < 64)) return { no: 'ground' }
  if (lsiTaken(s, dim, { x0: x0, z0: z0 })) return { no: 'ground' }
  let high = (x, z) => opsHigh(s, { dim: dim }, x, z), low = 1e9, top1 = -1e9
  let rough = y => { if (y < low) low = y; if (y > top1) top1 = y; return top1 - low > cap }
  // a few columns first: most refusals cost little
  for (let z = 0; z < deep; z += 10) for (let x = 0; x < wide; x += 11) if (rough(high(left + x, top + z))) return { no: 'ground' }
  let ys = []
  for (let z = 0; z < deep; z++) for (let x = 0; x < wide; x++) {
    let y = high(left + x, top + z)
    if (rough(y)) return { no: 'ground' }
    ys.push(y)
  }
  let base = top1
  // the steps first: they cost less than the ground under the whole site
  let front = [3, 4, 5].map(i => { let f = []; for (let k = 0; k < LSI.walk; k++) f.push(high(x0 + i, top - 1 - k)); return f })
  let steps = lsiFront(front[1], base)
  if (steps === null) return { no: 'ground' }
  for (let k = 0; k < steps + 3; k++) for (let i = 0; i < 3; i++) if (!lsiNatural(s, dim, x0 + 3 + i, front[i][k], top - 1 - k)) return { no: 'ground' }
  for (let z = 0; z < deep; z++) for (let x = 0; x < wide; x++) if (!lsiNatural(s, dim, left + x, ys[z * wide + x], top + z)) return { no: 'ground' }
  let towns = crsTowns(s, dim)
  for (let i = 0; i < 12; i++) if (!crsFree(s, dim, left + 11 * (i % 3), top + 10 * Math.floor(i / 3), towns)) return { no: 'ground' }
  if (!crsFree(s, dim, x0 + 4, top - 10, towns) || !crsFree(s, dim, x0 + 4, north, towns)) return { no: 'ground' }
  return { site: { x0: x0, z0: z0, base: base, ys: ys, front: front }, range: top1 - low }
}
// one candidate a tick; the least rough so far is kept in the run and taken when all have been looked at
function lsiSearch(s, st, run) {
  if (run.n < LSI.looks) {
    let found = lsiTry(s, st, run, run.n++, run.best ? run.best.range - 1 : LSI.slope)
    if (found.site) run.best = found
    return
  }
  let best = run.best
  run.best = null
  run.n = 0
  if (best) {
    if (lsiTaken(s, run.dim, best.site)) return   // somebody walked in: look again
    run.site = best.site
    run.built = 0
    run.skip = []
    lsiSay(s, run, TR('lsi.found').color('gray'))
    return
  }
  // nothing fits here: elsewhere, not far
  run.target = opsAround(s, run.dim, run.target.x, run.target.z, 60, 140, false)
  lsiSay(s, run, TR('lsi.moved', String(run.target.x), String(run.target.z)).color('yellow'))
}

// ---------- building and taking back ----------
function lsiBuild(s, run) {
  let geo = lsiGeo(run), list = geo.list, n = 0
  for (; n < LSI.put && run.built < list.length; n++, run.built++) {
    let b = list[run.built]
    if (!opsLoaded(s, { dim: run.dim, x: b[0], z: b[2] })) return false
    if (CRS_AIR.indexOf(opsBlockId(s, run.dim, b[0], b[1], b[2])) < 0) { run.skip.push(run.built); continue }   // whatever is there stays
    opsCmd(s, run.dim, `setblock ${b[0]} ${b[1]} ${b[2]} ${b[3]} keep`)
  }
  return run.built >= list.length
}
// false: the chunk is away
function lsiTake(s, run, b) {
  if (!opsLoaded(s, { dim: run.dim, x: b[0], z: b[2] })) return false
  if (opsBlockId(s, run.dim, b[0], b[1], b[2]) == b[3].split('[')[0] && !opsFull(s, run.dim, b[0], b[1], b[2])) opsCmd(s, run.dim, `setblock ${b[0]} ${b[1]} ${b[2]} minecraft:air`)
  return true
}
// some blocks of a door or of the sealed wall: air, and never taken back again
function lsiOpen(s, run, rels) {
  let geo = lsiGeo(run)
  rels.forEach(rel => {
    let at = lsiPoint(run, rel), k = geo.at[at.x + ' ' + at.y + ' ' + at.z]
    if (k === undefined || run.skip.indexOf(k) >= 0) return
    if (lsiTake(s, run, geo.list[k])) run.skip.push(k)
  })
}
// the place goes: from the last block put to the first. Nothing built: the run is forgotten at once
function lsiRemove(s, st, run) {
  lsiDismiss(run.num)
  if (run.gone) return
  if (!run.site) { st.runs = st.runs.filter(x => x !== run); return }
  run.gone = true
  run.cur = run.built - 1
  run.left = -1
  run.m = []
}
// run.left: the last block found in a chunk that is away. Once it is loaded, all is gone through again. false: waiting
function lsiClear(s, st, run) {
  let geo = lsiGeo(run), skip = {}
  if (run.cur < 0 && run.left >= 0) {
    let b = geo.list[run.left]
    if (s.tickCount % 20 != 0 || !opsLoaded(s, { dim: run.dim, x: b[0], z: b[2] })) return false
    run.cur = run.built - 1
    run.left = -1
  }
  run.skip.forEach(k => { skip[k] = true })
  for (let n = 0; n < LSI.put && run.cur >= 0; run.cur--) {
    if (skip[run.cur]) continue
    n++
    if (!lsiTake(s, run, geo.list[run.cur])) run.left = run.cur
  }
  if (run.cur < 0 && run.left < 0) {
    st.runs = st.runs.filter(x => x !== run)
    delete lsiMem.geo[run.num]
  }
  return true
}

// ---------- the smugglers ----------
function lsiDismiss(num) {
  (lsiMem.foes[num] || []).forEach(en => { if (en.isAlive()) en.discard() })
  delete lsiMem.foes[num]
  delete lsiMem.eaten[num]
}
function lsiSummon(s, run, at) {
  let mark = 'lsim' + Math.floor(Math.random() * 1e9), tags = `["lsifoe","lsi${run.num}","${LSI_SESSION}","${mark}"]`
  lsiMem.coming = mark
  lsiMem.came = null
  opsCmd(s, run.dim, `summon ${LSI_FOE_BODY} ${at.x + 0.5} ${at.y} ${at.z + 0.5} {CustomName:'{"translate":"dune.lsi.foe","insertion":"dune:contrebande/knight"}',CustomNameVisible:1b,` +
    `Tags:${tags},PersistenceRequired:1b,DeathLootTable:"minecraft:empty",HandItems:[{id:"dune:lame_contrebande",count:1},{}],HandDropChances:[0f,0f],Health:24f,` +
    `attributes:[${attribut('minecraft:generic.max_health', 24)},${attribut('minecolonies:mc_mob_damage', 4)}]}`)
  lsiMem.coming = ''
  // taken at the door: just after a restart the level does not list him yet
  let en = lsiMem.came
  if (!en) { console.error('[dune] a smuggler of the lost sietch did not appear'); return false }
  ;(lsiMem.foes[run.num] || (lsiMem.foes[run.num] = [])).push(en)
  return true
}
// run.fight: smugglers still to be beaten. The dead are counted off; the missing (unloaded, a restart) come again
function lsiFight(s, st, run) {
  let list = lsiMem.foes[run.num] || [], near = lsiHere(s, run).some(q => lsiInSite(run.site, q.x, q.z, 8))
  let dead = list.filter(en => !en.isAlive() && en.getHealth() <= 0).length
  run.fight -= dead
  run.eaten = (run.eaten || 0) + (lsiMem.eaten[run.num] || 0)
  delete lsiMem.eaten[run.num]
  list = list.filter(en => en.isAlive())
  lsiMem.foes[run.num] = list
  if (run.fight <= 0) {
    run.fight = 0
    // the whole band taken by the worm: the hall is theirs all the same, but nobody beat anybody
    lsiSay(s, run, TR(run.eaten >= lsiFoeCount(run.n_team) ? 'f30.lsi.eaten' : 'lsi.cleared').color('green'))
    lsiOpen(s, run, LSI_PIECES.exit)
    lsiEnd(s, st, run)
    return
  }
  if (!near) return
  let spots = lsiGeo(run).place.foes
  for (let i = list.length; i < run.fight; i++) if (!lsiSummon(s, run, lsiPoint(run, spots[i % spots.length]))) return
}

// ---------- the answer and the end ----------
function lsiEnd(s, st, run) {
  run.ended = Date.now()
  if (!run.won) return
  // 40: the smugglers run after those who flee, and may fall outside
  lsiHere(s, run).filter(q => lsiInSite(run.site, q.x, q.z, 40)).forEach(q => {
    if (run.test) { q.tell(TR('lsi.test.won').color('gray')); return }
    let id = lsiId(q), book = st.p[id] || (st.p[id] = lsiBook())
    let pay = lsiPay(book, lsiGeo(run).draw, run.tries, Number(s.overworld().time))
    if (!pay.solari) { q.tell(TR('lsi.pay.none').color('gray')); return }
    routesPay(q, pay.solari)
    q.tell(TR('lsi.pay', String(pay.solari)).color('gold'))
    if (pay.water) {
      s.runCommandSilent(`give ${q.username} dune:literjon ${pay.water}`)
      q.tell(TR('lsi.pay.water', String(pay.water)).color('aqua'))
    }
  })
}
const lsiAtCouncil = (run, q) => {
  let at = lsiPoint(run, lsiGeo(run).place.council)
  return Math.hypot(q.x - at.x, q.z - at.z) <= 4.5 && Math.abs(q.y - at.y) <= 3
}
function lsiSayFate(s, p, fate) {
  let st = lsiLoad(s), run = lsiRunOf(st, p)
  if (!run) { lsiNo(p, 'none'); return }
  if (!run.done) { lsiNo(p, 'early'); return }
  if (!lsiAtCouncil(run, p)) { lsiNo(p, 'council'); return }
  let draw = lsiGeo(run).draw, got = lsiAnswer(run, draw, fate)
  if (got == 'done') { lsiNo(p, 'said'); return }
  if (got == 'wrong') lsiSay(s, run, TR('lsi.wrong', lsiFate(fate)).color('yellow'))
  if (got == 'lost') {
    lsiSay(s, run, TR('lsi.lost', lsiFate(draw.fate)).color('red'))
    lsiEnd(s, st, run)
  }
  if (got == 'right') {
    lsiSay(s, run, TR('lsi.right.' + draw.fate).color('green'))
    if (draw.fate == 'smugglers') run.fight = lsiFoeCount(run.n_team)
    else {
      if (draw.fate == 'raid') lsiOpen(s, run, lsiGeo(run).place.seal)
      lsiOpen(s, run, LSI_PIECES.exit)
      lsiEnd(s, st, run)
    }
  }
  lsiSave(s, st)
}

// ---------- the traces ----------
function lsiRead(s, st, run, p, i) {
  let draw = lsiGeo(run).draw
  if (run.read.indexOf(i) < 0) run.read.push(i)
  p.tell(TR('lsi.clue.' + draw.rooms[i] + '.' + draw.out[i]).color('white'))
  p.tell(TR('lsi.read', String(run.read.length), String(draw.rooms.length)).color('gray'))
  lsiSave(s, st)
}
// a right click on a block of a place: a candle tells its trace; nothing else is used or taken
function lsiClick(s, p, run, block, main) {
  let st = lsiLoad(s), mine = lsiRunOf(st, p)
  if (!mine || mine.num != run.num || !main) return
  let clues = lsiGeo(mine).place.clues
  for (let i = 0; i < clues.length; i++) {
    let at = lsiPoint(mine, clues[i])
    if (at.x == block.x && at.y == block.y && at.z == block.z) { lsiRead(s, st, mine, p, i); return }
  }
}

// ---------- the commands ----------
const lsiButtons = (s, p, list) => dvTellraw(s, p, list.reduce((out, b, i) => out.concat(i ? ['  '] : []).concat([b]), []))
function lsiFateButtons(s, p) {
  lsiButtons(s, p, LSI.fates.map(f => dvButton('lsi.button.' + f, 'gold', '/dune_lostsietch say ' + f)))
}
function lsiCard(s, p) {
  let st = lsiLoad(s), run = lsiRunOf(st, p)
  if (!run) {
    if (!st.open) { lsiNo(p, 'closed'); return }
    p.tell(TR('lsi.offer').color('white'))
    lsiButtons(s, p, [dvButton('lsi.button.go', 'gold', '/dune_lostsietch go')])
    return
  }
  if (!run.done) { p.tell(TR('lsi.where', String(run.target.x), String(run.target.z)).color('white')) }
  else {
    let at = lsiEntrance(run)
    p.tell(TR('lsi.entrance', String(at.x), String(at.y), String(at.z)).color('white'))
    p.tell(TR('lsi.read', String(run.read.length), '4').color('gray'))
    if (!run.ended && !run.fight) { p.tell(TR('lsi.say').color('gray')); lsiFateButtons(s, p) }
  }
  lsiButtons(s, p, [dvButton('lsi.button.leave', 'red', '/dune_lostsietch leave')])
}
function lsiBegin(s, st, p, team, target, fate, test) {
  st.num += 1
  let run = { num: st.num, sess: LSI_SESSION, lead: lsiId(p), m: team.map(lsiId), n_team: team.length, dim: String(p.level.dimension),
    seed: 1 + Math.floor(Math.random() * 1e6), fate: fate, target: { x: target.x, z: target.z }, site: null, n: 0, built: 0, skip: [], done: false,
    tries: 0, won: false, over: false, fight: 0, read: [], ended: 0, at: Date.now(), test: test }
  st.runs.push(run)
  lsiSave(s, st)
  lsiSay(s, run, TR('lsi.begin').color('gold'))
  lsiSay(s, run, TR('lsi.where', String(run.target.x), String(run.target.z)).color('white'))
}
function lsiGo(s, p) {
  let st = lsiLoad(s), id = lsiId(p)
  if (!st.open) { lsiNo(p, 'closed'); return }
  if (lsiRunOf(st, p)) { lsiCard(s, p); return }
  if (String(p.level.dimension) != LSI_DIM) { lsiNo(p, 'world'); return }
  if (st.runs.length >= LSI.runs) { lsiNo(p, 'busy'); return }
  let team = [p].concat(joueurs(s).filter(q => lsiId(q) != id && q.isAlive() && !q.isSpectator() && String(q.level.dimension) == LSI_DIM &&
    Math.hypot(q.x - p.x, q.z - p.z) <= LSI.team && !lsiRunOf(st, q))).slice(0, 8)
  lsiBegin(s, st, p, team, opsAround(s, LSI_DIM, Math.floor(p.x), Math.floor(p.z), LSI.near, LSI.far, true), null, false)
}
function lsiLeave(s, p) {
  let st = lsiLoad(s), run = lsiRunOf(st, p)
  if (!run) { lsiNo(p, 'none'); return }
  run.m = run.m.filter(id => id != lsiId(p))
  p.tell(TR('lsi.left').color('gray'))
  if (run.lead == lsiId(p)) run.lead = run.m[0] || ''
  if (!run.m.length) lsiRemove(s, st, run)
  lsiSave(s, st)
}
function lsiSwitch(s, p, open) {
  let st = lsiLoad(s)
  st.open = open
  lsiSave(s, st)
  p.tell(TR(open ? 'lsi.on' : 'lsi.off').color('gray'))
}
// operator: a place of a chosen fate just ahead, without pay
function lsiTest(s, p, fate) {
  let st = lsiLoad(s), old = lsiRunOf(st, p)
  if (old) lsiRemove(s, st, old)
  if (String(p.level.dimension) != LSI_DIM) { lsiNo(p, 'world'); lsiSave(s, st); return }
  lsiBegin(s, st, p, [p], { x: Math.floor(p.x), z: Math.floor(p.z) + 32 }, fate, true)
}
function lsiReset(s, p) {
  let st = lsiLoad(s)
  st.runs.slice().forEach(run => lsiRemove(s, st, run))
  lsiSave(s, st)
  p.tell(TR('lsi.reset').color('gray'))
}

// ---------- the clock ----------
// every second: arrival, the council, the fight, the leaving
function lsiSecond(s, st, run) {
  let here = lsiHere(s, run), now = Date.now()
  if (!run.site) {
    run.seek = here.some(q => Math.hypot(q.x - run.target.x, q.z - run.target.z) <= LSI.wake)
    if (run.seek) run.at = now
  } else if (here.some(q => lsiInSite(run.site, q.x, q.z, LSI.wake))) run.at = now
  if (run.done && !run.ended && run.fight) lsiFight(s, st, run)
  if (run.done && !run.ended && !run.fight) here.filter(q => lsiAtCouncil(run, q) && !lsiMem.asked[run.num + lsiId(q)]).forEach(q => {
    lsiMem.asked[run.num + lsiId(q)] = true
    q.tell(TR('lsi.council').color('gold'))
    lsiFateButtons(s, q)
  })
  let empty = run.site && !here.some(q => lsiInSite(run.site, q.x, q.z, 40))
  if (run.ended && (empty && here.length || now - run.ended > LSI.after)) lsiRemove(s, st, run)
  else if (now - run.at > LSI.away) { lsiSay(s, run, TR('lsi.faded').color('gray')); lsiRemove(s, st, run) }
}
ServerEvents.tick(e => {
  let s = e.server
  // nothing being built or taken back: twice a second is enough
  if (!lsiMem.busy && s.tickCount % 10 != 0) return
  let st = lsiLoad(s), changed = false, second = s.tickCount % 20 == 0, busy = false
  st.runs.slice().forEach(run => {
    if (run.gone) {
      if (lsiClear(s, st, run)) { changed = true; busy = true }
      return
    }
    if (run.sess != LSI_SESSION) { run.sess = LSI_SESSION; changed = true }
    if (second) {
      let before = JSON.stringify(run)
      lsiSecond(s, st, run)
      if (JSON.stringify(run) != before || st.runs.indexOf(run) < 0) changed = true
    }
    if (run.gone || st.runs.indexOf(run) < 0) { busy = true; return }
    if (!run.site && run.seek) {
      lsiSearch(s, st, run)
      changed = true
      busy = true
    }
    if (run.site && !run.done) {
      let built = run.built
      if (lsiBuild(s, run)) {
        run.done = true
        let at = lsiEntrance(run)
        lsiSay(s, run, TR('lsi.entrance', String(at.x), String(at.y), String(at.z)).color('gold'))
        lsiSay(s, run, TR('lsi.how').color('gray'))
      }
      if (run.built != built || run.done) changed = true
      if (!run.done) busy = true
    }
  })
  if (changed) lsiSave(s, st)
  lsiMem.busy = busy
})

// ---------- nothing of the place is broken, used or blown up ----------
BlockEvents.broken(e => {
  if (e.server && lsiOwn(e.server, String(e.block.level.dimension), e.block.x, e.block.y, e.block.z)) { opsHandsOff(e.player, 'lsi.no.touch'); e.cancel() }
})
BlockEvents.rightClicked(e => {
  if (!e.server) return
  let run = lsiOwn(e.server, String(e.block.level.dimension), e.block.x, e.block.y, e.block.z)
  if (!run) return
  if (e.player) lsiClick(e.server, e.player, run, e.block, String(e.hand) == 'MAIN_HAND')
  e.cancel()
})
// within "more" blocks of a standing place
const lsiNear = (s, dim, x, z, more) => lsiLoad(s).runs.some(run => run.site && run.dim == dim && lsiInSite(run.site, x, z, more))
;['minecraft:water_bucket', 'minecraft:lava_bucket', 'minecraft:bucket', 'minecraft:powder_snow_bucket'].forEach(id => ItemEvents.rightClicked(id, e => {
  if (e.server && lsiNear(e.server, String(e.level.dimension), Math.floor(e.player.x), Math.floor(e.player.z), 3)) e.cancel()
}))
LevelEvents.beforeExplosion(e => {
  if (e.level.getServer() && lsiNear(e.level.getServer(), String(e.level.dimension), Math.floor(e.x), Math.floor(e.z), 6)) e.cancel()
})
// Only the smuggler being called may enter: one that comes back with its chunk, or from an earlier start, was already
// replaced by lsiFight (an entity unloaded is lost to the scripts), and would be there twice
EntityEvents.spawned(LSI_FOE_BODY, e => {
  let tags = e.entity.getTags()
  if (!tags.contains('lsifoe')) return
  if (lsiMem.coming && tags.contains(lsiMem.coming)) lsiMem.came = e.entity
  else e.cancel()
})

// The worm hits, then throws: a smuggler who dies of the fall within ten seconds was still taken by the worm
EntityEvents.beforeHurt(LSI_FOE_BODY, e => {
  if (String(e.source.getType()) == 'worm' && e.entity.getTags().contains('lsifoe')) lsiMem.thrown[String(e.entity.uuid)] = e.entity.server.tickCount
})
// which smugglers the worm took (its damage is 'worm'): counted apart from those the walkers beat
EntityEvents.death(LSI_FOE_BODY, e => {
  let tags = e.entity.getTags()
  if (!tags.contains('lsifoe') || !tags.contains(LSI_SESSION)) return
  let how = String(e.source.getType()), id = String(e.entity.uuid), hit = lsiMem.thrown[id]
  delete lsiMem.thrown[id]
  if (how != 'worm' && !(how == 'fall' && hit != null && e.entity.server.tickCount - hit <= 200)) return
  tags.forEach(t => {
    let num = String(t).match(/^lsi([0-9]+)$/)
    if (num) lsiMem.eaten[num[1]] = (lsiMem.eaten[num[1]] || 0) + 1
  })
})

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  let say = C.literal('say'), test = C.literal('test').requires(op)
  LSI.fates.forEach(f => {
    say = say.then(C.literal(f).executes(later((s, p) => lsiSayFate(s, p, f))))
    test = test.then(C.literal(f).executes(later((s, p) => lsiTest(s, p, f))))
  })
  e.register(C.literal('dune_lostsietch').executes(later(lsiCard))
    .then(C.literal('go').executes(later(lsiGo)))
    .then(say)
    .then(C.literal('leave').executes(later(lsiLeave)))
    .then(C.literal('on').requires(op).executes(later((s, p) => lsiSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => lsiSwitch(s, p, false))))
    .then(test)
    .then(C.literal('reset').requires(op).executes(later(lsiReset))))
})
