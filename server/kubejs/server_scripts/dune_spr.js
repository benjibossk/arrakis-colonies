// The player's own spice harvest: you lease a harvester and its crew, choose the field, place your men, run the harvest
// and decide when the carryall takes it all up. Rules in dune_spr_engine.js. Opened by the lots (dune_lots_engine.js).
// The machine, the saved sand and the loading ticket are those of the storm wrecks (dune_storms.js), the worm, the
// thumper decoy and the air spotter those of the harvest patrols (dune_harvest.js), the carryall of a player that of
// dune_lift.js, the soldiers and what is owed to an absent player those of dune_field.js.
// One harvest at a time on a server. State: 'spr_run' (the harvest) and 'spr_site' (the sand it stands on).

const SPR_SLOT = 21               // saved terrain dune:deep_21, away from the wrecks and the patrol (20)
const SPR_READY = 900             // seconds to give the order to start, then the lease is paid back
const SPR_NEAR = 200, SPR_HEAR = 600
const SPR_JOIN = 48               // blocks from the machine to join its crew
const SPR_ON = 4, SPR_GUARD = 16  // blocks from the machine: raiders who drain the hold, men who keep them off
const SPR_FROM = 56               // blocks from the machine where raiders appear
const SPR_MADE = 'harvester_smugglers'
const SPR_STORES = ['chest', 'barrel', 'furnace', 'hopper', 'shulker']

const sprMem = { run: undefined, site: undefined, shown: false, over: 0, offers: {}, test: false, error: '', waited: 0 }
let sprWakeId = null

function sprRead(s, key) {
  try { return JSON.parse(String(s.persistentData.getString(key)) || 'null') } catch (err) { return null }
}
function sprRun(s) { if (sprMem.run === undefined) sprMem.run = sprRead(s, 'spr_run'); return sprMem.run }
function sprSite(s) { if (sprMem.site === undefined) sprMem.site = sprRead(s, 'spr_site'); return sprMem.site }
function sprKeep(s, run) { sprMem.run = run; s.persistentData.putString('spr_run', JSON.stringify(run)) }
function sprKeepSite(s, site) { sprMem.site = site; s.persistentData.putString('spr_site', JSON.stringify(site)) }
const sprOpen = s => s.persistentData.getBoolean('spr_on')

// the middle of the machine, and how far a point is from its sides
const sprMid = site => ({ x: site.x + deepBox(site).w / 2, z: site.z + deepBox(site).l / 2 })
function sprGap(site, x, z) {
  let dx = Math.max(site.x + DEEP_MARGIN - x, 0, x - (site.x + deepBox(site).w - DEEP_MARGIN))
  let dz = Math.max(site.z + DEEP_MARGIN - z, 0, z - (site.z + deepBox(site).l - DEEP_MARGIN))
  return Math.sqrt(dx * dx + dz * dz)
}

// Who gives the orders: the one who leased, or a member who stands in while that one is out of the game
const sprChief = run => run.chief || run.owner
const sprName = (run, id) => (run.names || {})[id] || '?'

function sprLead(s, run, site) {
  let chief = sprChief(run), here = joueurs(s).map(frontId), next = null
  if (chief != run.owner && here.indexOf(run.owner) >= 0) next = run.owner
  else if (here.indexOf(chief) < 0) next = run.crew.filter(id => here.indexOf(id) >= 0)[0]
  if (next == null) return
  run.chief = next
  sprKeep(s, run)
  sprSay(s, run, site, TR(next == run.owner ? 'spr.chief_back' : 'spr.chief_new', sprName(run, next)).color('yellow'))
}

// A player of the chief's FTB team comes in at once; without teams to read, a player of the same House does
function sprKin(run, p) {
  let mine = planParty(frontId(p)), theirs = planParty(run.owner)   // dune_plans.js
  if (mine != null && theirs != null) return mine == theirs
  let house = getFaction(p)
  return house != '' && house == run.house
}

function sprTakeIn(s, run, site, id, name) {
  run.crew.push(id)
  run.names[id] = name
  sprKeep(s, run)
  sprSay(s, run, site, TR('spr.joined', name, String(run.crew.length)).color('green'))
}

// the chief's button for someone who asked (the number is the place in the list of those who did)
function sprAskShow(s, run, p, i) {
  let id = run.asked[i]
  dvTellraw(s, p, [TO('spr.join_ask', sprName(run, id)), ' ', dvButton('spr.btn_accept', 'green', '/dune_spicerun accept ' + (i + 1))])
}

// one more man at a post; those of the machine move first (sprAssign)
function sprPosts(s, p, run) {
  dvPick(s, p, SPR.posts.filter(w => run.posts[w] < sprMen(run)).map(w => [TO('csl.do.spr_more', TO('spr.post_' + w)), '/dune_spicerun post ' + w + ' ' + Math.min(6, run.posts[w] + 1)]))
}
const sprCrew = (s, run) => stormPlayers(s).filter(p => run.crew.indexOf(frontId(p)) >= 0)
const sprHere = (s, run, site, far) => sprCrew(s, run).filter(p => p.isAlive() && !p.isSpectator() && sprGap(site, p.x, p.z) < far)
function sprHearers(s, run, site) {
  return stormPlayers(s).filter(p => run.crew.indexOf(frontId(p)) >= 0 || site != null && site.x != null && sprGap(site, p.x, p.z) < SPR_HEAR)
}
function sprSay(s, run, site, text) { sprHearers(s, run, site).forEach(p => p.tell(text)) }

// ---------- the field ----------
function sprSeedOf(s, p) {
  let n = Math.floor(campNow(s) / 12000) * 31
  String(p.uuid).split('').forEach(c => { n = (n * 33 + c.codePointAt(0)) % 1000003 })
  return n
}

function sprShowOffer(s, p) {
  let list = sprOffer(sprSeedOf(s, p))
  sprMem.offers[frontId(p)] = list
  dvTellraw(s, p, [Object.assign(TO('spr.offer', String(SPR.fee)), { color: 'gold' })])
  list.forEach((o, i) => {
    let f = SPR_FIELDS[o.kind]
    // one line per field: two lines each and the third one slid under the buttons
    dvTellraw(s, p, [TO('spr.field_' + o.kind, String(i + 1), String(o.far), TO(directionKey(Math.cos(o.way), Math.sin(o.way))),
      String(f.spice), String(Math.round(f.sign / 60 * 10) / 10), String(f.waves.length)), ' ',
      dvButton('spr.btn_hire', 'green', '/dune_spicerun hire ' + (i + 1))])
  })
  dvPick(s, p, [['csl.do.spr_depot', '/dune_spicerun depot']])
}

// Refusals are said in the chat; returns true when the lease is signed
function sprHire(s, p, pick) {
  let no = why => { p.tell(TR('spr.' + why).color('red')); return false }
  if (!sprOpen(s)) return no('closed')
  if (sprRun(s) != null || sprSite(s) != null) return no('busy')
  if (String(p.level.dimension) !== 'dune:arrakis') return no('not_here')
  let list = sprMem.offers[frontId(p)], o = list && list[pick - 1]
  if (!o) return no('no_offer')
  let next = Number(s.persistentData.getDouble('spr_next'))
  if (!sprMem.test && campNow(s) < next) { p.tell(TR('spr.rest', String(Math.ceil((next - campNow(s)) / 1200))).color('red')); return false }
  if (!sprMem.test) {
    if (dvCount(p, DV_MONEY.solari) < SPR.fee) return no('no_money')
    dvTake(p, DV_MONEY.solari, SPR.fee, 'spr')
  }
  let n = s.persistentData.getInt('spr_count') + 1
  s.persistentData.putInt('spr_count', n)
  let depot = sprRead(s, 'spr_depot_' + frontId(p))
  let run = sprNew({ id: n, owner: frontId(p), kind: o.kind, house: getFaction(p), wait: WORMSIGN.harvester.s, spot: sprSpotEarly(),
    lure: HARV_LURED / 20, seed: campNow(s) + n, depot: depot ? depot.gives : {}, test: sprMem.test })
  run.way = o.way
  run.chief = run.owner
  run.names = {}
  run.names[run.owner] = String(p.username)
  run.asked = []
  run.fee = sprMem.test ? 0 : SPR.fee
  sprMem.over = 0
  sprMem.waited = 0
  sprKeep(s, run)
  sprKeepSite(s, { n: SPR_SLOT, s: 'seek', k: SPR_MADE, t: 0, b: 0, near: true,
    at: { x: p.x + Math.cos(o.way) * o.far, z: p.z + Math.sin(o.way) * o.far, r: 150 } })
  p.tell(TR('spr.hired').color('gold'))
  return true
}
// seconds by which an airborne spotter sees the wake before the crew of a patrol hears it
function sprSpotEarly() { return (HARV_SIGN - HARV_SPOT) / 20 }

// Once the machine stands: no soldiers of the camps aboard, an empty hold
function sprInstall(s, lvl, run, site) {
  if (!deepLoaded(s, lvl, site)) return
  site.w = (site.w || 0) + 1
  let b = deepBox(site)
  let marks = '@e[type=minecraft:marker,tag=dune_spawn,x=' + site.x + ',y=' + (site.y - 2) + ',z=' + site.z + ',dx=' + b.w + ',dy=' + (b.h + 4) + ',dz=' + b.l + ']'
  if (site.w < 30 && !resultat(s, 'execute in dune:arrakis if entity ' + marks)) { sprKeepSite(s, site); return }  // entities load after blocks
  deepRun(s, 'kill ' + marks)
  let hold = harvAt(site, HARV_HOLD)
  for (let i = 0; i < 27; i++) deepRun(s, `item replace block ${hold} container.${i} with minecraft:air`)
  deepRun(s, `data modify block ${hold} Items set value []`)
  deepForce(s, site, false)
  sprKeepSite(s, site)
  run.phase = 'ready'
  run.ready = 0
  sprKeep(s, run)
  let mid = sprMid(site)
  sprCrew(s, run).forEach(p => {
    p.tell(TR('spr.ready', String(Math.round(mid.x)), String(Math.round(mid.z)), String(SPR.men)).color('gold'))
    if (frontId(p) == sprChief(run)) dvTellraw(s, p, [TO('spr.ready_how'), ' ', dvButton('spr.btn_go', 'green', '/dune_spicerun go')])
    if (frontId(p) == sprChief(run)) sprPosts(s, p, run)
  })
}

// ---------- money ----------
// The harvest is over: struck and saved first, paid after, so nothing is ever paid twice
function sprFinish(s, run, site) {
  if (sprRun(s) !== run) return      // two orders in the same tick
  let what = run.result, shares = sprShares(run)
  sprSay(s, run, site, TR('spr.' + what).color(what == 'taken' ? 'red' : 'green'))
  if (what == 'saved' && !run.own) sprFerryAway(s, run, site)   // before the sand comes back
  if (!run.test) s.persistentData.putDouble('spr_next', campNow(s) + SPR.rest)
  sprKeep(s, null)
  if (site.s === 'live') { site.s = 'spr_end'; sprKeepSite(s, site) }
  Object.keys(shares).forEach(id => {
    if (shares[id] <= 0) return
    fieldGive(s, id, DV_MONEY.spice, shares[id], 'spr')
    let p = frontOnline(s, id)
    if (p) p.tell(TR('spr.paid', String(shares[id])).color('gold'))
  })
}

// Given up before any work: the lease comes back
function sprCancel(s, run, site, why) {
  if (sprRun(s) !== run) return
  sprSay(s, run, site, TR('spr.' + why).color('yellow'))
  sprKeep(s, null)
  if (site != null) {
    sprDrop(s, site)
  }
  if (run.fee > 0) fieldGive(s, run.owner, DV_MONEY.solari, run.fee, 'back.spr')
}

// The site is no longer wanted: once the ground has been touched, it is put back from the saved terrain
function sprDrop(s, site) {
  if (site.s === 'live' || site.s === 'shape' || site.s === 'spr_end') { site.s = 'spr_end'; sprKeepSite(s, site); return }
  if (site.x != null) deepForce(s, site, false)
  sprKeepSite(s, null)
}

// The sand takes its place back. The machine has flown, or the worm has had it
function sprRestore(s, lvl, site) {
  if (!deepLoaded(s, lvl, site)) return
  if (deepOwned(lvl, site)) { deepForce(s, site, false); sprKeepSite(s, null); return }  // somebody settled there meanwhile
  let b = deepBox(site)
  let box = 'x=' + site.x + ',y=' + (site.y - 2) + ',z=' + site.z + ',dx=' + b.w + ',dy=' + (b.h + 4) + ',dz=' + b.l
  deepRun(s, 'place template dune:deep_' + site.n + ' ' + site.x + ' ' + site.y + ' ' + site.z)
  // only what the replaced machine has just spilled: what a dead player dropped is older, and stays
  deepRun(s, 'kill @e[type=item,nbt={Age:0s},' + box + ']')
  deepRun(s, 'kill @e[type=marker,tag=dune_spawn,' + box + ']')
  // whoever stood in the machine or where the dune comes back is set on the new ground
  stormPlayers(s).filter(p => !p.isSpectator() && p.vehicle == null && p.x >= site.x && p.x < site.x + b.w && p.z >= site.z && p.z < site.z + b.l).forEach(p => {
    let top = frontHigh(lvl, Math.floor(p.x), Math.floor(p.z))
    if (p.y < top) deepRun(s, `tp ${p.username} ${p.x} ${top} ${p.z}`)
    s.runCommandSilent(`effect give ${p.username} minecraft:slow_falling 15 0 true`)
  })
  deepForce(s, site, false)
  sprKeepSite(s, null)
}

// ---------- the clock ----------
function sprWake(s, lvl, run, site) {
  let speed = run.test ? 4 : 1, left = run.signed ? run.worm - run.t : 0, mid = sprMid(site)
  // drawn aside by a thumper, the worm turns away and comes back later
  if (left <= 0 || left > run.wait) { sprWakeStop(); return }
  if (duneWakes == null) return
  if (sprWakeId == null || !duneWakes.running(sprWakeId)) sprWakeId = wakeStart(lvl, 'harvester', mid.x, site.g, mid.z, left / speed, run.way)
  if (sprWakeId != null && run.warned && left % 30 == 0) sprHere(s, run, site, HARV_NEAR).forEach(p => {
    let seen = wakeSeen(sprWakeId, p)
    p.setStatusMessage(TR('wake.track', seen.way, seen.d).color('gold'))
  })
}
function sprWakeStop() { wakeDrop(sprWakeId); sprWakeId = null }

function sprTellEvent(s, lvl, run, site, ev) {
  let mid = sprMid(site)
  if (ev.what == 'call') {
    // everybody hears the question, the chief answers it
    sprCrew(s, run).forEach(p => {
      let line = [Object.assign(TO('spr.call_' + ev.id), { color: 'aqua' })]
      if (frontId(p) == sprChief(run)) line = line.concat([' ', dvButton('spr.btn_yes', 'green', '/dune_spicerun yes'), ' ',
        dvButton('spr.btn_no', 'red', '/dune_spicerun no')])
      else if (sprGap(site, p.x, p.z) >= SPR_HEAR) return
      dvTellraw(s, p, line)
    })
    soundAt(lvl, mid.x, site.g + 10, mid.z, 'minecraft:block.note_block.bell', 'blocks', 3, 1.2)
    return
  }
  if (ev.what == 'lapsed') sprSay(s, run, site, TR('spr.lapsed').color('gray'))
  if (ev.what == 'scouted') sprSay(s, run, site, TR('spr.scouted', TR('spr.side_' + ev.side), String(ev.left)).color('yellow'))
  if (ev.what == 'wave') run.foeSide = ev.side
  if (ev.what == 'wave') sprSay(s, run, site, TR('spr.wave', String(ev.n), TR('spr.side_' + ev.side)).color('red'))
  if (ev.what == 'bought') sprSay(s, run, site, TR('spr.bought').color('green'))
  if (ev.what == 'spotted') sprSay(s, run, site, TR('spr.spotted', String(ev.left)).color('yellow'))
  if (ev.what == 'lured') sprSay(s, run, site, TR(ev.by == 'decoy' ? 'harvest.lured_decoy' : 'harvest.lured').color('yellow'))
  if (ev.what == 'warn') {
    sprSay(s, run, site, TR(ev.seen ? 'spr.warn' : 'spr.warn_late', String(ev.left)).color('red'))
    soundAt(lvl, mid.x, site.g, mid.z, 'minecraft:entity.warden.nearby_closest', 'hostile', 6, 0.5)
    sprCrew(s, run).filter(p => frontId(p) == sprChief(run)).forEach(p =>
      dvTellraw(s, p, [TO('spr.lift_now', String(sprFlight(run))), ' ', dvButton('spr.btn_lift', 'gold', '/dune_spicerun lift')]))
  }
}

function sprWork(s, lvl, run, site) {
  let speed = run.test ? 4 : 1, mid = sprMid(site)
  let loaded = lvl.getChunkSource().getChunkNow(Math.floor(mid.x) >> 4, Math.floor(mid.z) >> 4) != null
  let online = joueurs(s).some(p => run.crew.indexOf(frontId(p)) >= 0)
  // the crew of the machine counts as the lookout only while somebody stands watch
  for (let i = 0; i < speed && run.phase == 'work'; i++) {
    let see = {
      present: loaded && sprHere(s, run, site, SPR_NEAR).length > 0, online: online, over: loaded ? sprMem.over : 0,
      lookouts: run.posts.watch, air: loaded && harvSpotter(s, site) != null,
      lured: loaded && run.signed && !run.lured && harvDecoy(lvl, site),
      players: Math.max(1, sprCrew(s, run).length), diff: difficultyName(s)
    }
    sprStep(run, see).forEach(ev => sprTellEvent(s, lvl, run, site, ev))
  }
  if (run.phase == 'done') {
    if (run.result == 'taken' && loaded) { harvStrike(s, site, sprWakeId); sprWakeId = null }
    sprWakeStop()
    if (run.result != 'taken') soundAt(lvl, mid.x, site.g + 10, mid.z, 'minecraft:item.elytra.flying', 'neutral', 8, 0.6)
    sprFinish(s, run, site)
    return
  }
  sprKeep(s, run)
  sprWake(s, lvl, run, site)
  if (loaded) {
    sprFerryCall(s, lvl, run, site)
    sprLiftOffer(lvl, run, site)
    if (run.t % 3 == 0) deepRun(s, `particle minecraft:campfire_cosy_smoke ${mid.x} ${site.g + 14} ${mid.z} 4 1 8 0.01 12 force`)
  }
  if (loaded && run.t % 2 == 0) {
    let bar = TJ('spr.bar', 'gold', String(Math.floor(run.spice)), String(SPR.holdMax),
      run.eta === null ? TO(run.carry == 'circle' ? 'spr.air' : 'spr.ground') : TO('spr.coming', String(Math.max(0, Math.ceil(run.eta - run.t)))))
    fieldBar(s, sprHere(s, run, site, SPR_NEAR), bar)
  }
}

// The carryall of a player may hook the machine (dune_lift.js)
function sprLiftOffer(lvl, run, site) { liftOffer(lvl, { id: 'spr' + run.id, x: site.x, z: site.z, g: site.g }) }

function sprHook(p, key) {
  let s = p.server, run = sprRun(s), site = sprSite(s)
  if (run == null || site == null || run.phase != 'work' || 'spr' + run.id != key) return liftRefuse(p, 'lift_late')
  if (run.crew.indexOf(frontId(p)) < 0) return liftRefuse(p, 'lift_enemy')
  // a member's own carryall serves only once the chief has decided to lift
  if (frontId(p) != sprChief(run) && run.eta === null) {
    p.tell(TR('spr.chief_only', sprName(run, sprChief(run))).color('red'))
    return false
  }
  run.own = true
  // the hold is paid at the hook; bringing the machine to the spaceport gives the lease back (dune_lift.js)
  let all = liftAll(s)
  all[key] = { mode: 'spr', p: String(p.username), owner: run.owner, pay: run.fee + 20 }
  liftSave(s, all)
  sprClose(run, 'saved', [])
  sprWakeStop()
  sprFinish(s, run, site)
  let port = dvPort(s, 'arrakis')
  if (port) p.tell(TR('harvest.lift_go', String(port.x), String(port.z)).color('gold'))
  return true
}

function sprTick(s) {
  let lvl = stormLevel(s), run = sprRun(s), site = sprSite(s)
  if (lvl == null) return
  if (site == null) {
    if (run != null) sprCancel(s, run, null, 'nowhere')
    return
  }
  // the sand waits while the hired carryall climbs clear with the harvester
  if (site.s === 'spr_end') { if (!sprFerryClimbing(s)) sprRestore(s, lvl, site); return }
  if (run == null) { sprDrop(s, site); return }   // nobody runs it any more
  if (run.phase == 'done') { sprFinish(s, run, site); return }
  sprLead(s, run, site)
  if (DEEP_STEPS[site.s] != null) {
    // a field that cannot be reached is given up: the lease comes back
    if (++sprMem.waited > 600) { sprCancel(s, run, site, 'nowhere'); return }
    if (!DEEP_STEPS[site.s](s, lvl, site)) return
    if (site.s === 'gone') { sprCancel(s, run, site, 'nowhere'); return }
    sprKeepSite(s, site)
    return
  }
  if (run.phase == 'new') { sprInstall(s, lvl, run, site); return }
  if (run.phase == 'ready') {
    if (++run.ready >= SPR_READY) { sprCancel(s, run, site, 'too_long'); return }
    sprKeep(s, run)
    return
  }
  if (run.phase == 'work') sprWork(s, lvl, run, site)
}

// ---------- soldiers (called by dune_field.js, once a second) ----------
const sprShown = s => sprMem.shown || sprRun(s) != null && (sprRun(s).phase == 'ready' || sprRun(s).phase == 'work')

function sprPost(site, post) {
  let mid = sprMid(site), b = deepBox(site)
  if (post == 'watch') return { x: mid.x, z: mid.z }               // on the roof of the machine
  if (post == 'north') return { x: mid.x, z: site.z + 4 }
  if (post == 'south') return { x: mid.x, z: site.z + b.l - 5 }
  if (post == 'west') return { x: site.x + 4, z: mid.z }
  if (post == 'east') return { x: site.x + b.w - 5, z: mid.z }
  return { x: site.x + DEEP_MARGIN - 3, z: mid.z }                  // beside the machine
}

function sprFoe(run) {
  let side = DUNE_SIDES[run.house], list = side ? side.enemies.filter(f => FRONT_FOES[f] != null) : []
  return list.length ? list[run.id % list.length] : 'smugglers'
}

// the men who follow go with the chief, or with whoever of the crew is at the machine
function sprLeader(s, run, site) {
  let here = sprHere(s, run, site, SPR_NEAR)
  return here.filter(p => frontId(p) == sprChief(run))[0] || here[0]
}

function sprSecond(s, ix) {
  let run = sprRun(s), site = sprSite(s)
  let on = run != null && site != null && site.x != null && (run.phase == 'ready' || run.phase == 'work')
  let tag = on ? 'spr' + run.id + '-' : ''
  // men of an earlier harvest, or of a machine nobody sees
  let seen = on && fieldLoaded(s, sprMid(site).x, sprMid(site).z) && sprHere(s, run, site, SPR_NEAR).length > 0
  Object.keys(ix.groups).forEach(k => { if (k.indexOf('spr') == 0 && (!seen || k.indexOf(tag) != 0)) fieldDismiss(ix.groups[k]) })
  sprMem.over = 0
  if (!seen) { sprMem.shown = false; return false }
  sprMem.shown = true
  let mid = sprMid(site), troops = FRONT_SQUADS[run.house] || FRONT_SQUADS.smugglers, spare = []
  // those above their number walk to where one is wanted
  SPR.posts.forEach(post => {
    let men = fieldGroup(ix, tag + post).ours
    while (men.length > run.posts[post]) spare.push({ en: men.pop(), from: post })
  })
  SPR.posts.forEach(post => {
    let have = fieldGroup(ix, tag + post).ours.length
    while (have < run.posts[post]) {
      let at = sprPost(site, post), y = frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z)), lead = sprLeader(s, run, site)
      let order = post == 'follow' ? 'follow' : 'hold', who = post == 'follow' && lead ? frontId(lead) : ''
      let man = spare.pop()
      if (man) {
        man.en.removeTag('dfg_' + tag + man.from)
        man.en.addTag('dfg_' + tag + post)
        man.en.frontOrder(order, at.x, y, at.z, who)
      } else {
        if (!fieldSummon(s, ix, tag + post, troops[have % troops.length], 'ours', at, at, 'hold', '')) break
      }
      have++
    }
  })
  spare.forEach(m => m.en.discard())
  // the men who follow take the order once they stand: a summoned man holds first
  let lead = sprLeader(s, run, site)
  if (lead) fieldGroup(ix, tag + 'follow').ours.filter(en => String(en.frontOrderName()) != 'follow')
    .forEach(en => en.frontOrder('follow', lead.x, lead.y, lead.z, frontId(lead)))
  if (run.phase != 'work') return false
  let foes = fieldGroup(ix, tag + 'foe').theirs
  if (foes.length < run.raiders) {
    let side = run.foeSide || 'north'
    let dx = side == 'east' ? 1 : side == 'west' ? -1 : 0, dz = side == 'south' ? 1 : side == 'north' ? -1 : 0
    let from = { x: mid.x + dx * SPR_FROM, z: mid.z + dz * SPR_FROM }, list = FRONT_FOES[sprFoe(run)]
    for (let i = foes.length; i < Math.min(run.raiders, FIELD_ALIVE); i++) {
      if (!fieldSummon(s, ix, tag + 'foe', list[i % list.length], 'theirs', from, { x: mid.x + dx * 14, z: mid.z + dz * 28 }, 'attack', '')) break
    }
  }
  sprHere(s, run, site, SPR_NEAR).forEach(p => { if (foes.length) fieldFighters(p) })
  let raiding = foes.filter(en => sprGap(site, en.x, en.z) <= SPR_ON).length, guards = sprHere(s, run, site, SPR_GUARD).length
  SPR.posts.forEach(post => { guards += fieldGroup(ix, tag + post).ours.filter(en => sprGap(site, en.x, en.z) <= SPR_GUARD).length })
  sprMem.over = Math.max(0, raiding - guards)
  return run.raiders > 0
}

EntityEvents.death(e => {
  let tags = e.entity.getTags()
  if (!tags.contains('dune_field') || !tags.contains(FIELD_SESSION)) return
  let s = e.server, run = sprRun(s)
  if (run == null) return
  let head = 'dfg_spr' + run.id + '-', post = ''
  tags.forEach(t => { if (String(t).indexOf(head) == 0) post = String(t).substring(head.length) })
  if (post == '') return
  if (post == 'foe') { if (run.raiders > 0) run.raiders-- }
  else if (sprFall(run, post)) {
    let site = sprSite(s)
    sprSay(s, run, site, TR('spr.man_down', String(sprMen(run))).color('red'))
  }
  sprKeep(s, run)
})

// ---------- the machine is leased: nothing is taken from it, nothing is built on it ----------
function sprInside(level, block) {
  let site = sprMem.site
  if (site == null || site.x == null || site.g == null || String(level.dimension) !== 'dune:arrakis') return false
  let b = deepBox(site), x = block.x, y = block.y, z = block.z
  return x >= site.x && x < site.x + b.w && z >= site.z && z < site.z + b.l && y >= site.y && y < site.y + b.h
}
// at the level of the ground the box also holds the desert, which stays free; the foot of the stairs does not
const sprGround = block => block.y <= sprMem.site.g && /sand|stone|mud|terracotta|calcite|spice/.test(String(block.id))
BlockEvents.broken(e => {
  if (e.player == null || e.player.isCreative() || !sprInside(e.level, e.block) || sprGround(e.block)) return
  e.player.tell(TR('spr.leased').color('yellow'))
  e.cancel()
})
BlockEvents.placed(e => {
  if (e.player == null || e.player.isCreative() || !sprInside(e.level, e.block)) return
  e.player.tell(TR('spr.leased').color('yellow'))
  e.cancel()
})
BlockEvents.rightClicked(e => {
  if (e.player == null || e.player.isCreative() || !sprInside(e.level, e.block)) return
  let id = String(e.block.id)
  if (!SPR_STORES.some(k => id.indexOf(k) >= 0)) return
  e.player.tell(TR('spr.leased').color('yellow'))
  e.cancel()
})

// ---------- the depot: the blocks of your base that help ----------
function sprDepotSet(s, p) {
  let lvl = p.level, x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z), ids = []
  if (/sand$/.test(String(lvl.getBlock(x, y - 1, z).id))) { p.tell(TR('spr.depot_sand').color('red')); return }
  for (let dx = -4; dx <= 4; dx++) for (let dy = -1; dy <= 2; dy++) for (let dz = -4; dz <= 4; dz++) ids.push(String(lvl.getBlock(x + dx, y + dy, z + dz).id))
  let gives = sprDepot(ids)
  s.persistentData.putString('spr_depot_' + frontId(p), JSON.stringify({ x: x, y: y, z: z, gives: gives }))
  p.tell(TR('spr.depot_set', TR(gives.repair ? 'spr.yes' : 'spr.no'), TR(gives.fuel ? 'spr.yes' : 'spr.no'), TR(gives.sort ? 'spr.yes' : 'spr.no')).color('gold'))
}

// ---------- commands ----------
// Only the state changes here; soldiers, sand and worm move with the clock
function sprCommand(s, p, verb, arg, n) {
  let no = why => {
    p.tell(TR('spr.' + why).color('red'))
    let next = { busy: ['csl.do.spr_join', 'join'], not_crew: ['csl.do.spr_join', 'join'], none: ['csl.do.spr_offer', 'offer'], use_lift: ['csl.do.spr_lift', 'lift'] }[why]
    if (next) dvPick(s, p, [[next[0], '/dune_spicerun ' + next[1]]])
    return 0
  }
  let run = sprRun(s), site = sprSite(s)
  if (verb == 'offer' || verb == 'status' && run == null) {
    if (!sprOpen(s)) return no('closed')
    if (run != null || site != null) return no('busy')
    if (String(p.level.dimension) !== 'dune:arrakis') return no('not_here')
    s.scheduleInTicks(1, () => sprShowOffer(s, p))
    return 1
  }
  if (verb == 'hire') { s.scheduleInTicks(1, () => sprHire(s, p, n)); return 1 }
  if (verb == 'depot') { sprDepotSet(s, p); return 1 }
  if (run == null) return no('none')
  sprLead(s, run, site)
  let chief = sprChief(run), only = () => { p.tell(TR('spr.chief_only', sprName(run, chief)).color('red')); return 0 }
  if (verb == 'accept') {
    if (frontId(p) != chief) return only()
    let id = run.asked[n - 1], who = id == null || run.crew.indexOf(id) >= 0 ? null : frontOnline(s, id)
    if (who == null) return no('accept_gone')
    if (run.signed || run.eta !== null) return no('too_late')
    sprTakeIn(s, run, site, id, sprName(run, id))
    return 1
  }
  if (verb == 'join') {
    if (run.crew.indexOf(frontId(p)) >= 0) return no('joined_already')
    if (run.signed || run.eta !== null) return no('too_late')
    // one joins at the machine, not from across the planet
    if (site.x == null || String(p.level.dimension) !== 'dune:arrakis' || sprGap(site, p.x, p.z) > SPR_JOIN) return no('join_far')
    let id = frontId(p)
    if (sprKin(run, p)) { sprTakeIn(s, run, site, id, String(p.username)); return 1 }
    // a stranger asks, and the chief decides: asking again does not ring the chief again
    if (run.asked.indexOf(id) < 0) {
      if (run.asked.length >= 8) return no('accept_full')
      run.asked.push(id)
      run.names[id] = String(p.username)
      sprKeep(s, run)
      let boss = frontOnline(s, chief)
      if (boss) sprAskShow(s, run, boss, run.asked.length - 1)
    }
    p.tell(TR('spr.join_asked', sprName(run, chief)).color('yellow'))
    return 1
  }
  if (run.crew.indexOf(frontId(p)) < 0) return no('not_crew')
  if (verb == 'status') {
    let mid = site.x != null && run.phase != 'new' ? sprMid(site) : null
    if (mid == null) return no('looking')
    p.tell(TR('spr.status', String(Math.round(mid.x)), String(Math.round(mid.z)), String(Math.floor(run.spice)), String(sprMen(run))).color('gold'))
    SPR.posts.forEach(post => { if (run.posts[post] > 0) p.tell(TR('spr.stands', TR('spr.post_' + post), String(run.posts[post])).color('gray')) })
    if (frontId(p) == chief && !run.signed && run.eta === null) run.asked.forEach((id, i) => {
      if (run.crew.indexOf(id) < 0 && frontOnline(s, id)) sprAskShow(s, run, p, i)
    })
    if (frontId(p) == chief && run.phase != 'new') {
      sprPosts(s, p, run)
      let act = run.phase == 'ready' ? [['csl.do.spr_go', '/dune_spicerun go']] : run.signed ? [['csl.do.spr_lift', '/dune_spicerun lift']]
        : [['csl.do.spr_circle', '/dune_spicerun carry circle'], ['csl.do.spr_ground', '/dune_spicerun carry ground'], ['csl.do.spr_lift', '/dune_spicerun lift']]
      if (run.phase == 'ready' || !run.signed) act.push(['csl.do.spr_stop', '/dune_spicerun stop'])
      dvPick(s, p, act, 'yellow')
    }
    return 1
  }
  if (frontId(p) != chief) return only()
  if (run.phase == 'new') return no('looking')
  if (verb == 'post') {
    let got = sprAssign(run, arg, n)
    if (got < 0) return no('bad_post')
    sprKeep(s, run)
    p.tell(TR('spr.stands', TR('spr.post_' + arg), String(got)).color('green'))
    sprPosts(s, p, run)
    return 1
  }
  if (verb == 'go') {
    if (run.phase != 'ready') return no('already')
    run.phase = 'work'
    let d = sprRead(s, 'spr_depot_' + run.owner)
    run.depot = d ? d.gives : {}
    sprKeep(s, run)
    sprSay(s, run, site, TR('spr.started', String(sprFlight(run))).color('gold'))
    return 1
  }
  if (verb == 'stop') {
    if (run.phase == 'ready') { s.scheduleInTicks(1, () => sprCancel(s, run, site, 'called_off')); return 1 }
    if (run.signed) return no('use_lift')
    sprClose(run, 'recalled', [])
    s.scheduleInTicks(1, () => { sprWakeStop(); sprFinish(s, run, site) })
    return 1
  }
  if (run.phase != 'work') return no('not_started')
  if (verb == 'yes' || verb == 'no') {
    if (!run.call) return no('no_call')
    if (run.call.id == 'scout' && verb == 'yes' && !run.test) {
      if (dvCount(p, DV_MONEY.solari) < SPR.scout) return no('no_money')
      dvTake(p, DV_MONEY.solari, SPR.scout, 'spr')
    }
    let id = sprAnswer(run, verb == 'yes')
    sprKeep(s, run)
    sprSay(s, run, site, TR('spr.' + verb + '_' + id).color('gray'))
    return 1
  }
  if (verb == 'circle' || verb == 'ground') {
    if (!sprCircle(run, verb == 'circle')) return no('already')
    sprKeep(s, run)
    sprSay(s, run, site, TR('spr.carry_' + verb, String(sprFlight(run))).color('gold'))
    return 1
  }
  if (verb == 'lift') {
    if (sprLift(run) === null) return no('already')
    sprKeep(s, run)
    sprSay(s, run, site, TR('spr.lift_called', String(sprFlight(run))).color('gold'))
    return 1
  }
  return 0
}

// Operator: the tester's mode (no fee, no rest, the clock four times as fast) and jumps in the harvest
function sprOp(s, what) {
  let run = sprRun(s), site = sprSite(s)
  if (what == 'on') { s.persistentData.putBoolean('spr_on', true); return 'Spice campaign open' }
  if (what == 'off') {
    s.persistentData.putBoolean('spr_on', false)
    if (run != null) s.scheduleInTicks(1, () => {
      sprWakeStop()
      if (run.phase == 'work') { sprClose(run, 'recalled', []); sprFinish(s, run, site) }
      else sprCancel(s, run, site, 'called_off')
    })
    return 'Spice campaign closed'
  }
  if (what == 'test') { sprMem.test = !sprMem.test; return 'Test mode ' + (sprMem.test ? 'on: no fee, no rest, clock x4 (next lease)' : 'off') }
  if (run == null || run.phase != 'work') return 'No harvest at work'
  if (what == 'sign') run.sign = run.t + 1
  if (what == 'wave') { if (run.waves.length) run.waves[0] = run.t + SPR.early; else run.waves.push(run.t + SPR.early) }
  if (what == 'end') run.worm === null ? run.sign = run.t + 1 : run.worm = run.t + 5
  sprKeep(s, run)
  return 'Spice campaign: ' + what
}

ServerEvents.tick(e => {
  if (e.server.tickCount % 20 != 12 || e.server.players.size() == 0) return
  try { sprTick(e.server) } catch (err) {
    if (String(err) !== sprMem.error) console.error('[dune] spice campaign: ' + err)
    sprMem.error = String(err)
  }
  // apart: a carryall that cannot be flown never stops the harvest, and leaves even once the harvest is over
  try { sprFerryTick(e.server) } catch (err) {
    if (String(err) !== sprMem.ferryError) console.error('[dune] spice campaign carryall: ' + err)
    sprMem.ferryError = String(err)
  }
})

ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event
  const word = v => Commands.literal(v).executes(c => c.source.player == null ? 0 : sprCommand(c.source.server, c.source.player, v, '', 0))
  let root = Commands.literal('dune_spicerun')
    .executes(c => c.source.player == null ? 0 : sprCommand(c.source.server, c.source.player, 'status', '', 0))
  Array.from(['offer', 'join', 'status', 'go', 'yes', 'no', 'lift', 'stop', 'depot']).forEach(v => root.then(word(v)))
  let carry = Commands.literal('carry')
  Array.from(['circle', 'ground']).forEach(v => carry.then(word(v)))
  root.then(carry)
  let hire = Commands.literal('hire')
  Array.from([1, 2, 3]).forEach(i => hire.then(Commands.literal(String(i)).executes(c =>
    c.source.player == null ? 0 : sprCommand(c.source.server, c.source.player, 'hire', '', i))))
  root.then(hire)
  let accept = Commands.literal('accept')
  Array.from([1, 2, 3, 4, 5, 6, 7, 8]).forEach(i => accept.then(Commands.literal(String(i)).executes(c =>
    c.source.player == null ? 0 : sprCommand(c.source.server, c.source.player, 'accept', '', i))))
  root.then(accept)
  let post = Commands.literal('post')
  Array.from(SPR.posts).forEach(name => {
    let one = Commands.literal(name)
    Array.from([0, 1, 2, 3, 4, 5, 6]).forEach(n => one.then(Commands.literal(String(n)).executes(c =>
      c.source.player == null ? 0 : sprCommand(c.source.server, c.source.player, 'post', name, n))))
    post.then(one)
  })
  root.then(post)
  Array.from(['on', 'off', 'test', 'sign', 'wave', 'end']).forEach(v => root.then(Commands.literal(v).requires(s => s.hasPermission(2)).executes(c => {
    let said = sprOp(c.source.server, v)
    c.source.sendSuccess(Component.literal(said), false)
    return 1
  })))
  event.register(root)
})
