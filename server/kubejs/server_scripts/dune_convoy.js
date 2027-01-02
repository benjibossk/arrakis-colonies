// Convoys in the game: loading, the cart, the escort, the ambush, the commands.
// The rules are in dune_convoy_engine.js, the soldiers in dune_field.js. One convoy at a time for each House.
// The cart is a dune-vehicles buggy moved along the road: an NPC cannot drive.

const CONVOY_SHOWN = 64, CONVOY_BESIDE = 12, CONVOY_ON = 7
// all: the convoys by team (undefined: not read yet). run: what stands in the world, by convoy, while a player sees it:
// { cart, c, from, to, tick }
const convoyMem = { all: undefined, seq: 0, run: {}, clock: 0 }

// The team of a player: the House, or the player alone before the oath
const convoyTeam = p => getFaction(p) || frontId(p)
function convoyAll(s) {
  if (convoyMem.all === undefined) {
    let saved = frontJson(s, 'dune_convoy', { seq: 0, all: {} })
    convoyMem.all = saved.all || {}
    convoyMem.seq = saved.seq
  }
  return convoyMem.all
}
const convoyList = s => { const all = convoyAll(s); return Object.keys(all).map(k => all[k]) }
const convoyGet = (s, team) => convoyAll(s)[team] || null
const convoyOwn = (s, p) => convoyGet(s, convoyTeam(p))
const convoySave = s => frontKeep(s, 'dune_convoy', { seq: convoyMem.seq, all: convoyAll(s) })
function convoyPut(s, c) {
  convoyAll(s)[c.team] = c
  convoySave(s)
}
const convoyCarts = () => Object.keys(convoyMem.run).map(k => convoyMem.run[k].cart).filter(en => en.isAlive())
// Those who defend it: its team, the House it brings goods to, and whoever put something in it
const convoyFriend = (c, p) => !!getFaction(p) && (getFaction(p) == c.team || getFaction(p) == c.house) || convoyMate(c, frontId(p))
const convoyMate = (c, id) => id == c.owner || !!c.load[id] || c.squads.some(q => q.owner == id)

// ---------- where a convoy can go ----------
// room: what the place still takes
function convoyPlaces(s, mine) {
  const out = [], st = warGet(s), f = st.front, site = frontSite(s)
  if (frontLive(st) && site) {
    let room = {}
    Object.keys(f.need).forEach(k => { room[k] = Math.max(0, f.need[k] - f.have[k]) })
    out.push({ to: 'front', op: f.id, x: site.x, z: site.z, room: room, house: f.house, foe: f.foe })
  }
  return out.concat(outpostPlaces(s, mine, st))
}
// Another operation at the front is another place
const convoyPlace = (s, c) => convoyPlaces(s, c.house).filter(q => q.to == c.to && (q.op || 0) == c.op)[0] || null
const convoyPlaceName = to => to == 'front' ? TR('convoy.place.front') : TR('convoy.place.post', to.substring(4))
const convoyPlaceJson = to => to == 'front' ? TO('convoy.place.front') : TO('convoy.place.post', to.substring(4))
const convoyGoods = c => frontList(Object.keys(FRONT_NEEDS).filter(k => convoyCount(c, k)).map(k => TR('convoy.goods', convoyCount(c, k), FRONT_NEEDS[k].base ? TR('front.need.' + k) : wgName(k))))
const convoyMates = (s, c) => joueurs(s).filter(p => convoyMate(c, frontId(p)))

// ---------- the card ----------
// c: the convoy of the cart that was clicked; without it, the one of the player
function convoyCard(s, p, seen) {
  const c = seen || convoyOwn(s, p)
  if (!c) {
    let places = convoyPlaces(s, getFaction(p)).filter(q => Object.keys(q.room).some(k => q.room[k] > 0))
    p.tell(TR(places.length ? 'convoy.none' : 'convoy.nowhere').color('gold'))
    places.forEach(q => dvTellraw(s, p, [dvButton('convoy.button.new', 'green', '/dune_convoy load ' + q.to, convoyPlaceJson(q.to))]))
    return
  }
  const at = convoyAt(c, c.d)
  p.tell(TR('convoy.card', convoyPlaceName(c.to), Math.round(c.len - c.d)).color('gold'))
  p.tell(TR('convoy.where', Math.round(at.x), Math.round(at.z)).color('gray'))
  p.tell(convoyTotal(c) ? TR('convoy.holds', convoyGoods(c)).color('gray') : TR('convoy.empty').color('yellow'))
  p.tell(TR('convoy.men', convoyMen(c), CONVOY_SQUADS * FRONT_SQUAD).color(convoyMen(c) ? 'green' : 'yellow'))
  const row = []
  if (c.team != convoyTeam(p)) return // the buttons act on one's own convoy
  if (c.state == 'load') row.push(dvButton('convoy.button.load', 'green', '/dune_convoy load'), ' ')
  if (c.state != 'fight') row.push(dvButton('convoy.button.escort', 'aqua', '/dune_convoy escort'), ' ')
  if (c.state == 'load') row.push(dvButton('convoy.button.go', 'gold', '/dune_convoy go'), ' ', dvButton('convoy.button.cancel', 'gray', '/dune_convoy cancel'))
  if (row.length) dvTellraw(s, p, row)
}
function convoyBeside(p, c) {
  const at = convoyAt(c, c.d)
  if (frontFar(p, at.x, at.z) <= CONVOY_BESIDE) return true
  p.tell(TR('convoy.beside', Math.round(at.x), Math.round(at.z)).color('red'))
  return false
}

// ---------- loading ----------
// A new convoy forms where the player stands, on open ground
function convoyOpen(s, p, to) {
  const place = convoyPlaces(s, getFaction(p)).filter(q => q.to == to)[0]
  if (!place) { p.tell(TR('convoy.nowhere').color('red')); return null }
  if (String(p.level.dimension) != FRONT_DIM || Math.abs(p.y - frontHigh(frontLevel(s), Math.floor(p.x), Math.floor(p.z))) > 3) {
    p.tell(TR('convoy.ground').color('red'))
    return null
  }
  const from = { x: Math.floor(p.x), z: Math.floor(p.z) }, why = convoyRoad(from, place)
  if (why) { p.tell(TR('convoy.' + why, why == 'near' ? CONVOY_MIN : CONVOY_MAX).color('red')); return null }
  if (!Object.keys(FRONT_NEEDS).some(k => place.room[k] > 0 && dvCount(p, FRONT_NEEDS[k].item))) { p.tell(TR('convoy.no_goods').color('red')); return null }
  convoyMem.seq++
  const c = convoyNew(convoyMem.seq, to, place.house, place.foe, from, { x: place.x, z: place.z }, frontId(p), warGet(s).day)
  c.team = convoyTeam(p)
  c.op = place.op || 0
  return c
}
function convoyFill(s, p, to) {
  const c = convoyOwn(s, p) || convoyOpen(s, p, to || 'front')
  if (!c) return
  if (c.state != 'load') { p.tell(TR('convoy.on_road').color('red')); return }
  if (!convoyBeside(p, c)) return
  const place = convoyPlace(s, c)
  let n = 0
  if (place) Object.keys(FRONT_NEEDS).forEach(k => {
    let take = convoyLoad(c, place.room, frontId(p), k, dvCount(p, FRONT_NEEDS[k].item))
    if (take) { dvTake(p, FRONT_NEEDS[k].item, take, 'convoy'); n += take }
  })
  if (n) convoyPut(s, c)
  p.tell(TR(n ? 'convoy.loaded' : 'convoy.no_goods', n).color(n ? 'green' : 'red'))
  if (n) convoyCard(s, p)
}
// A muster order becomes three soldiers of escort
function convoyHire(s, p) {
  const c = convoyOwn(s, p)
  if (!c) { p.tell(TR('convoy.no_convoy').color('gray')); return }
  if (c.state == 'fight' || !convoyBeside(p, c)) return
  const kind = [c.house, 'mercenary'].filter(k => dvCount(p, 'dune:muster_' + k))[0]
  if (!kind) { p.tell(TR('convoy.no_order').color('red')); return }
  if (!convoyEscort(c, frontId(p), kind)) { p.tell(TR('convoy.full').color('red')); return }
  dvTake(p, 'dune:muster_' + kind, 1)
  convoyPut(s, c)
  p.tell(TR('convoy.men', convoyMen(c), CONVOY_SQUADS * FRONT_SQUAD).color('green'))
}
function convoyLeave(s, p) {
  const c = convoyOwn(s, p)
  if (!c || c.state != 'load' || !convoyBeside(p, c)) return
  if (!convoyTotal(c)) { p.tell(TR('convoy.empty').color('red')); return }
  const colonies = frontColonies(s).filter(q => !q.post)
  convoyGo(c, Math.random, (x, z) => frontClear(colonies, x, z))
  convoyPut(s, c)
  s.tell(TR('convoy.leaves', TR('house.' + c.house).color(WAR_TONES[c.house]), convoyPlaceName(c.to)).color('gold'))
  p.tell(TR('convoy.stay').color('yellow'))
}

// ---------- the end ----------
const convoyRefund = (s, back) => Object.keys(back).forEach(id => Object.keys(back[id]).forEach(k => fieldGive(s, id, FRONT_NEEDS[k].item, back[id][k], 'back.convoy')))
// The escort goes on at the place when it can, or its order comes back when two men of three are left
function convoyDisband(s, c, place, st) {
  let joined = 0
  c.squads.filter(q => q.men.length).forEach(q => {
    if (place && place.to == 'front') {
      let f = st.front
      if (f.state == 'open' && (q.kind == f.house || q.kind == 'mercenary') && !frontCanAdd(f, q.owner)) {
        let g = frontAddSquad(f, q.owner, q.kind)
        g.men = q.men.slice()
        frontStand(s, f, frontSite(s), g)
        joined += g.men.length
        return
      }
    } else if (place) {
      let n = outpostJoin(s, place.to, q.men)
      joined += n
      if (n) return
    }
    if (q.men.length >= 2) fieldGive(s, q.owner, 'dune:muster_' + q.kind, 1)
  })
  return joined
}
function convoyEnd(s, c, how) {
  // struck first: whatever happens next, nothing is paid twice
  delete convoyAll(s)[c.team]
  convoySave(s)
  const mates = convoyMates(s, c), place = how == 'arrived' ? convoyPlace(s, c) : null, st = warGet(s)
  const share = convoyShare(c, place ? place.room : null, how == 'lost' ? 0.5 : 1)
  if (place && place.to == 'front') {
    let f = st.front, all = frontJson(s, 'dune_front_gave', {})
    if (all.op != f.id) all = { op: f.id, by: {} }
    Object.keys(share.have).forEach(k => {
      f.have[k] += share.have[k]
      if (f.snap) f.snap.have[k] = Math.min(f.need[k], f.snap.have[k] + share.have[k])
    })
    Object.keys(share.value).forEach(id => { all.by[id] = (all.by[id] || 0) + share.value[id] })
    frontKeep(s, 'dune_front_gave', all)
  } else if (place) {
    outpostStock(s, place.to, share.have)
    // the House pays for the road; what a post eats in a day keeps this small
    Object.keys(share.value).forEach(id => fieldGive(s, id, 'dune:solari', Math.floor(share.value[id] / 6), 'convoy'))
  }
  const joined = convoyDisband(s, c, place, st)
  if (place && place.to == 'front') warPut(s, st)
  convoyRefund(s, share.back)
  if (typeof cmpConvoy == 'function') cmpConvoy(s, c, how, !!place) // dune_campaign.js
  if (how == 'arrived' && place) {
    s.tell(TR('convoy.arrived', convoyPlaceName(c.to)).color('green'))
    if (joined) mates.forEach(p => p.tell(TR('convoy.joined', joined).color('green')))
  } else mates.forEach(p => p.tell(TR('convoy.' + (how == 'arrived' ? 'too_late' : how)).color(how == 'lost' ? 'red' : 'gray')))
}
function convoyCancel(s, p) {
  const c = convoyOwn(s, p)
  if (!c || c.state != 'load') return
  if (frontId(p) != c.owner && frontOnline(s, c.owner)) { p.tell(TR('convoy.not_yours').color('red')); return }
  convoyEnd(s, c, 'home')
}

// ---------- what stands in the world ----------
// Asked every second by dune_field.js, before any look at the entities
function convoyShown(s) {
  let shown = Object.keys(convoyMem.run).length > 0
  convoyMem.clock++
  convoyList(s).forEach(c => {
    let end = convoyWait(s, c)
    if (end) convoyEnd(s, c, end)
    else if (convoySeen(s, c)) shown = true
  })
  return shown
}
const convoySeen = (s, c) => { const at = convoyAt(c, c.d); return fieldLoaded(s, at.x, at.z) && fieldNear(s, at, CONVOY_SHOWN).length > 0 }
// A House has one convoy: a cart that nobody sends or follows must not keep its place
function convoyWait(s, c) {
  if (c.state == 'load') {
    c.wait = (c.wait || 0) + 1
    if (c.wait >= CONVOY_LOAD) return 'home'
    if (c.wait % 60 == 0) convoyPut(s, c)
    return ''
  }
  if (convoyMem.clock % 60) return ''
  const day = warGet(s).day
  if (day == c.day) return ''
  if (fieldNear(s, convoyAt(c, c.d), FIELD_SEE).some(p => convoyFriend(c, p))) { c.day = day; convoyPut(s, c) }
  else if (day - c.day >= CONVOY_DAYS) return c.state == 'fight' ? 'lost' : 'home' // left to the raiders, it is theirs
  return ''
}
const convoyCartsOf = (ix, id) => ix.cart.filter(en => !!en.getTags().contains('dfc' + id))
function convoyHide(ix, c) {
  fieldDismiss(fieldGroup(ix, 'convoy' + c.id))
  convoyCartsOf(ix, c.id).forEach(en => en.discard())
  delete convoyMem.run[c.id]
}
function convoyCart(s, ix, c, at) {
  const here = convoyCartsOf(ix, c.id)
  if (here.length) return here[0]
  const x = Math.floor(at.x), z = Math.floor(at.z)
  fieldRun(s, `summon dune_vehicles:buggy ${x + 0.5} ${frontHigh(frontLevel(s), x, z)} ${z + 0.5} {Invulnerable:1b,Tags:["dune_field","dune_field_cart","dfc${c.id}","${FIELD_SESSION}"]}`)
  let found = null
  frontLevel(s).getEntities().forEach(en => { if (en.getTags().contains('dfc' + c.id) && en.getTags().contains(FIELD_SESSION)) found = en })
  if (found) ix.cart.push(found)
  return found
}
const convoyOff = (en, at) => Math.hypot(en.x - at.x, en.z - at.z)
// The men of the figures stand around the cart; those left behind on the road are brought back
function convoyStand(s, ix, g, c, at) {
  g.ours = g.ours.filter(en => {
    if (c.state == 'fight' || convoyOff(en, at) <= 28) return true
    en.discard()
    ix.total--
    return false
  })
  const cart = convoyMem.run[c.id].cart, have = g.ours.map(en => String(en.type).replace('dune_creatures:', ''))
  // the dead are struck from the figures at once: whoever is missing here was only out of sight
  c.squads.forEach(q => q.men.forEach(troop => {
    let i = have.indexOf(troop)
    if (i >= 0) have.splice(i, 1)
    else fieldSummon(s, ix, 'convoy' + c.id, troop, 'ours', at, at, 'escort', fieldUuid(cart))
  }))
  const y = frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z))
  g.ours.filter(en => String(en.frontOrderName()) != 'escort').forEach(en => en.frontOrder('escort', at.x, y, at.z, String(cart.uuid)))
}
function convoyRaid(s, ix, g, c, at) {
  const kinds = FRONT_FOES[c.foe]
  let bring = Math.min(3, c.raiders - g.theirs.length, FIELD_ALIVE - g.theirs.length, fieldRoom(s, ix))
  for (let i = 0; i < bring; i++) {
    // from both sides of the road
    let a = Math.atan2(c.dest.z - c.from.z, c.dest.x - c.from.x) + (i % 2 ? 1 : -1) * (0.6 + Math.random() * 0.9)
    fieldSummon(s, ix, 'convoy' + c.id, kinds[(c.raiders + i) % kinds.length], 'theirs', { x: at.x + Math.cos(a) * 30, z: at.z + Math.sin(a) * 30 }, at, 'attack', '')
  }
}
// Returns true during an ambush
function convoySecond(s, ix) {
  const live = {}
  let war = false
  convoyList(s).forEach(c => { live[c.id] = true; if (convoyTurn(s, ix, c)) war = true })
  // what is left of a convoy that ended
  const gone = Object.keys(ix.groups).filter(k => k.indexOf('convoy') == 0).map(k => k.substring(6)).concat(Object.keys(convoyMem.run))
  gone.filter(id => !live[id]).forEach(id => convoyHide(ix, { id: id }))
  return war
}
function convoyTurn(s, ix, c) {
  if (!convoySeen(s, c)) { convoyHide(ix, c); return false }
  // only friends make it go on: an enemy alone can neither move the cart nor have it plundered
  const at = convoyAt(c, c.d), g = fieldGroup(ix, 'convoy' + c.id), near = fieldNear(s, at, FIELD_SEE).filter(p => convoyFriend(c, p))
  const cart = convoyCart(s, ix, c, at)
  if (!cart) return false
  const run = convoyMem.run[c.id] = { cart: cart, c: c }
  if (convoyMem.clock % 5 == 0 || c.state == 'fight') convoyStand(s, ix, g, c, at)
  const beside = list => list.filter(x => convoyOff(x, at) <= CONVOY_ON + 5).length
  const on = Math.max(0, g.theirs.filter(en => convoyOff(en, at) <= CONVOY_ON).length - beside(g.ours) - beside(near))
  const what = convoyStep(c, { near: near.length, on: on }, near.length, difficultyName(s)), next = convoyAt(c, c.d)
  run.from = at
  run.to = next
  run.tick = s.tickCount
  if (what == 'ambush') {
    near.forEach(p => s.runCommandSilent(`title ${p.username} title ${TJ('convoy.ambush', 'red')}`))
    soundAt(frontLevel(s), at.x, frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z)), at.z, 'minecraft:event.raid.horn', 'hostile', 4, 1)
  }
  if (what == 'beaten') {
    g.theirs.forEach(en => en.discard())
    near.forEach(p => p.tell(TR('convoy.beaten').color('green')))
  }
  if (what == 'arrived' || what == 'lost') {
    convoyHide(ix, c)
    convoyEnd(s, c, what)
    return false
  }
  if (what || (c.state != 'load' && near.length && convoyMem.clock % 5 == 0)) convoyPut(s, c)
  if (c.state == 'fight') {
    near.forEach(p => fieldFighters(p))
    convoyRaid(s, ix, g, c, at)
    fieldBar(s, near, TJ('convoy.fight', 'red', String(c.raiders), String(Math.round(c.cover))))
  } else if (c.state == 'road') fieldBar(s, near, TJ('convoy.bar', 'gold', String(Math.round(c.len - c.d)), String(convoyMen(c))))
  return c.state == 'fight'
}
// Between two seconds the cart rolls from one point to the next
function convoyRoll(s) {
  Object.keys(convoyMem.run).forEach(id => { let r = convoyMem.run[id]; if (r.to && r.cart.isAlive()) convoyDraw(s, r) })
}
function convoyDraw(s, r) {
  const a = r.from, b = r.to, c = r.c, cart = r.cart
  const t = Math.min(1, Math.max(0, (s.tickCount - r.tick) / 20)), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t
  if (!fieldLoaded(s, x, z)) return
  cart.setPositionAndRotation(x + 0.5, frontHigh(frontLevel(s), Math.floor(x), Math.floor(z)), z + 0.5, r.face != null ? r.face : Math.atan2(c.from.x - c.dest.x, c.dest.z - c.from.z) * 180 / Math.PI, 0)
}

EntityEvents.death(e => {
  const tags = e.entity.getTags()
  if (!tags.contains('dune_field') || !tags.contains(FIELD_SESSION)) return
  let id = ''
  tags.forEach(t => { if (String(t).indexOf('dfg_convoy') == 0) id = String(t).substring(10) })
  const c = id ? convoyList(e.server).filter(q => String(q.id) == id)[0] : null
  if (!c) return
  if (tags.contains('dune_field_theirs')) c.raiders = Math.max(0, c.raiders - 1)
  else convoyFall(c, String(e.entity.type).replace('dune_creatures:', ''))
  convoyPut(e.server, c)
})
ItemEvents.entityInteracted(e => {
  if (!e.target || !e.server || !e.target.getTags().contains('dune_field_cart')) return
  const s = e.server, name = String(e.player.username), tags = e.target.getTags()
  if (String(e.hand) == 'MAIN_HAND') s.scheduleInTicks(1, () => {
    let p = playerNamed(s, name), c = convoyList(s).filter(q => !!tags.contains('dfc' + q.id))[0]
    if (p && c) convoyCard(s, p, c)
  })
  e.cancel()
})

// ---------- an order for a group of the front ----------
// Its men walk with the cart while it is within 48 blocks (Soldier.java); without a cart they stay where they are
function convoyGuide(men) {
  const far = cart => Math.min.apply(null, men.map(en => convoyOff(en, cart)))
  return convoyCarts().filter(cart => far(cart) <= 48).sort((a, b) => far(a) - far(b))[0] || null
}

// ---------- tools of the operators ----------
// ambush: now; near: the cart is 15 blocks from the end; lose
function convoyTest(s, p, what) {
  const c = convoyOwn(s, p)
  if (!c) { p.tell(TR('convoy.no_convoy').color('gray')); return }
  if (what == 'lose') { convoyEnd(s, c, 'lost'); return }
  if (c.state == 'load') return
  if (what == 'ambush') c.ambush = c.d
  if (what == 'near') { c.ambush = -1; c.d = Math.max(c.d, c.len - 15) }
  convoyPut(s, c)
  convoyCard(s, p)
}
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  e.register(C.literal('dune_convoy').executes(later((s, p) => convoyCard(s, p)))
    .then(C.literal('load').executes(later((s, p) => convoyFill(s, p, '')))
      .then(C.literal('front').executes(later((s, p) => convoyFill(s, p, 'front'))))
      .then(C.literal('post').then(C.argument('n', A.INTEGER.create(e)).executes(c => {
        const p = c.source.player, n = A.INTEGER.getResult(c, 'n')
        if (!p) return 0
        p.server.scheduleInTicks(1, () => convoyFill(p.server, p, 'post' + n))
        return 1
      }))))
    .then(C.literal('escort').executes(later(convoyHire)))
    .then(C.literal('go').executes(later(convoyLeave)))
    .then(C.literal('cancel').executes(later(convoyCancel)))
    .then(C.literal('ambush').requires(op).executes(later((s, p) => convoyTest(s, p, 'ambush'))))
    .then(C.literal('near').requires(op).executes(later((s, p) => convoyTest(s, p, 'near'))))
    .then(C.literal('lose').requires(op).executes(later((s, p) => convoyTest(s, p, 'lose')))))
})
