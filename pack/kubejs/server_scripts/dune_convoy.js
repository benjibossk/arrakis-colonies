// Convoys in the game: loading, the cart, the escort, the ambush, the commands.
// The rules are in dune_convoy_engine.js, the soldiers in dune_field.js. One convoy at a time on the server.
// The cart is a dune-vehicles buggy moved along the road: an NPC cannot drive.

const CONVOY_SHOWN = 64, CONVOY_BESIDE = 12, CONVOY_ON = 7
// c: the convoy (undefined: not read yet, null: none). cart: its vehicle, while a player sees it
const convoyMem = { c: undefined, seq: 0, cart: null, from: null, to: null, tick: 0, clock: 0 }

function convoyGet(s) {
  if (convoyMem.c === undefined) {
    let saved = frontJson(s, 'dune_convoy', { seq: 0, c: null })
    convoyMem.c = saved.c
    convoyMem.seq = saved.seq
  }
  return convoyMem.c
}
function convoyPut(s, c) {
  convoyMem.c = c
  frontKeep(s, 'dune_convoy', { seq: convoyMem.seq, c: c })
}

// ---------- where a convoy can go ----------
// room: what the place still takes
function convoyPlaces(s, mine) {
  const out = [], st = warGet(s), f = st.front, site = frontSite(s)
  if (frontLive(st) && site) {
    let room = {}
    Object.keys(f.need).forEach(k => { room[k] = Math.max(0, f.need[k] - f.have[k]) })
    out.push({ to: 'front', x: site.x, z: site.z, room: room, house: f.house, foe: f.foe })
  }
  return out.concat(outpostPlaces(s, mine, st))
}
const convoyPlace = (s, c) => convoyPlaces(s, c.house).filter(q => q.to == c.to)[0] || null
const convoyPlaceName = to => to == 'front' ? TR('convoy.place.front') : TR('convoy.place.post', to.substring(4))
const convoyPlaceJson = to => to == 'front' ? TO('convoy.place.front') : TO('convoy.place.post', to.substring(4))
const convoyGoods = c => frontList(Object.keys(FRONT_NEEDS).filter(k => convoyCount(c, k)).map(k => TR('convoy.goods', convoyCount(c, k), TR('front.need.' + k))))
const convoyMates = (s, c) => joueurs(s).filter(p => frontId(p) == c.owner || c.load[frontId(p)] || c.squads.some(q => q.owner == frontId(p)))

// ---------- the card ----------
function convoyCard(s, p) {
  const c = convoyGet(s)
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
  return convoyNew(convoyMem.seq, to, place.house, place.foe, from, { x: place.x, z: place.z }, frontId(p), warGet(s).day)
}
function convoyFill(s, p, to) {
  const old = convoyGet(s), c = old || convoyOpen(s, p, to || 'front')
  if (!c) return
  if (c.state != 'load') { p.tell(TR('convoy.on_road').color('red')); return }
  if (!convoyBeside(p, c)) return
  const place = convoyPlace(s, c)
  let n = 0
  if (place) Object.keys(FRONT_NEEDS).forEach(k => {
    let take = convoyLoad(c, place.room, frontId(p), k, dvCount(p, FRONT_NEEDS[k].item))
    if (take) { dvTake(p, FRONT_NEEDS[k].item, take); n += take }
  })
  if (n) convoyPut(s, c)
  p.tell(TR(n ? 'convoy.loaded' : 'convoy.no_goods', n).color(n ? 'green' : 'red'))
  if (n) convoyCard(s, p)
}
// A muster order becomes three soldiers of escort
function convoyHire(s, p) {
  const c = convoyGet(s)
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
  const c = convoyGet(s)
  if (!c || c.state != 'load' || !convoyBeside(p, c)) return
  if (!convoyTotal(c)) { p.tell(TR('convoy.empty').color('red')); return }
  const colonies = frontColonies(s).filter(q => !q.post)
  convoyGo(c, Math.random, (x, z) => frontClear(colonies, x, z))
  convoyPut(s, c)
  s.tell(TR('convoy.leaves', TR('house.' + c.house).color(WAR_TONES[c.house]), convoyPlaceName(c.to)).color('gold'))
  p.tell(TR('convoy.stay').color('yellow'))
}

// ---------- the end ----------
const convoyRefund = (s, back) => Object.keys(back).forEach(id => Object.keys(back[id]).forEach(k => fieldGive(s, id, FRONT_NEEDS[k].item, back[id][k])))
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
  convoyPut(s, null)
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
    Object.keys(share.value).forEach(id => fieldGive(s, id, 'dune:solari', Math.floor(share.value[id] / 6)))
  }
  const joined = convoyDisband(s, c, place, st)
  if (place && place.to == 'front') warPut(s, st)
  convoyRefund(s, share.back)
  if (how == 'arrived' && place) {
    s.tell(TR('convoy.arrived', convoyPlaceName(c.to)).color('green'))
    if (joined) mates.forEach(p => p.tell(TR('convoy.joined', joined).color('green')))
  } else mates.forEach(p => p.tell(TR('convoy.' + (how == 'arrived' ? 'too_late' : how)).color(how == 'lost' ? 'red' : 'gray')))
}
function convoyCancel(s, p) {
  const c = convoyGet(s)
  if (!c || c.state != 'load') return
  if (frontId(p) != c.owner && frontOnline(s, c.owner)) { p.tell(TR('convoy.not_yours').color('red')); return }
  convoyEnd(s, c, 'home')
}

// ---------- what stands in the world ----------
// Asked every second by dune_field.js, before any look at the entities
function convoyShown(s) {
  const c = convoyGet(s)
  if (!c) return !!convoyMem.cart
  convoyMem.clock++
  const at = convoyAt(c, c.d), seen = fieldLoaded(s, at.x, at.z) && fieldNear(s, at, CONVOY_SHOWN).length > 0
  if (convoyMem.clock % 60 == 0) {
    let day = warGet(s).day
    if (seen && c.day != day) { c.day = day; convoyPut(s, c) }
    else if (!seen && day - c.day >= CONVOY_DAYS) { convoyEnd(s, c, 'home'); return !!convoyMem.cart }
  }
  return seen || !!convoyMem.cart
}
function convoyHide(ix) {
  fieldDismiss(fieldGroup(ix, 'convoy'))
  ix.cart.forEach(en => en.discard())
  ix.cart = []
  convoyMem.cart = null
}
function convoyCart(s, ix, at) {
  if (ix.cart.length) return ix.cart[0]
  const x = Math.floor(at.x), z = Math.floor(at.z)
  fieldRun(s, `summon dune_vehicles:buggy ${x + 0.5} ${frontHigh(frontLevel(s), x, z)} ${z + 0.5} {Invulnerable:1b,Tags:["dune_field","dune_field_cart","${FIELD_SESSION}"]}`)
  let found = null
  frontLevel(s).getEntities().forEach(en => { if (en.getTags().contains('dune_field_cart') && en.getTags().contains(FIELD_SESSION)) found = en })
  if (found) ix.cart = [found]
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
  const cart = convoyMem.cart, have = g.ours.map(en => String(en.type).replace('dune_creatures:', ''))
  // the dead are struck from the figures at once: whoever is missing here was only out of sight
  c.squads.forEach(q => q.men.forEach(troop => {
    let i = have.indexOf(troop)
    if (i >= 0) have.splice(i, 1)
    else fieldSummon(s, ix, 'convoy', troop, 'ours', at, at, 'escort', fieldUuid(cart))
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
    fieldSummon(s, ix, 'convoy', kinds[(c.raiders + i) % kinds.length], 'theirs', { x: at.x + Math.cos(a) * 30, z: at.z + Math.sin(a) * 30 }, at, 'attack', '')
  }
}
// Returns true during an ambush
function convoySecond(s, ix) {
  const c = convoyGet(s)
  if (!c) { convoyHide(ix); return false }
  const at = convoyAt(c, c.d)
  if (!fieldLoaded(s, at.x, at.z) || !fieldNear(s, at, CONVOY_SHOWN).length) { convoyHide(ix); return false }
  const g = fieldGroup(ix, 'convoy'), near = fieldNear(s, at, FIELD_SEE)
  convoyMem.cart = convoyCart(s, ix, at)
  if (!convoyMem.cart) return false
  if (convoyMem.clock % 5 == 0 || c.state == 'fight') convoyStand(s, ix, g, c, at)
  const beside = list => list.filter(x => convoyOff(x, at) <= CONVOY_ON + 5).length
  const on = Math.max(0, g.theirs.filter(en => convoyOff(en, at) <= CONVOY_ON).length - beside(g.ours) - beside(near))
  const what = convoyStep(c, { near: near.length, on: on }, near.length, difficultyName(s)), next = convoyAt(c, c.d)
  convoyMem.from = at
  convoyMem.to = next
  convoyMem.tick = s.tickCount
  if (what == 'ambush') {
    near.forEach(p => s.runCommandSilent(`title ${p.username} title ${TJ('convoy.ambush', 'red')}`))
    soundAt(frontLevel(s), at.x, frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z)), at.z, 'minecraft:event.raid.horn', 'hostile', 4, 1)
  }
  if (what == 'beaten') {
    g.theirs.forEach(en => en.discard())
    near.forEach(p => p.tell(TR('convoy.beaten').color('green')))
  }
  if (what == 'arrived' || what == 'lost') {
    convoyHide(ix)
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
  const a = convoyMem.from, b = convoyMem.to, cart = convoyMem.cart, c = convoyMem.c
  if (!a || !b || !c || !cart.isAlive()) return
  const t = Math.min(1, Math.max(0, (s.tickCount - convoyMem.tick) / 20)), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t
  if (!fieldLoaded(s, x, z)) return
  cart.setPositionAndRotation(x + 0.5, frontHigh(frontLevel(s), Math.floor(x), Math.floor(z)), z + 0.5, Math.atan2(c.from.x - c.dest.x, c.dest.z - c.from.z) * 180 / Math.PI, 0)
}

EntityEvents.death(e => {
  const tags = e.entity.getTags()
  if (!tags.contains('dfg_convoy') || !tags.contains(FIELD_SESSION)) return
  const c = convoyGet(e.server)
  if (!c) return
  if (tags.contains('dune_field_theirs')) c.raiders = Math.max(0, c.raiders - 1)
  else convoyFall(c, String(e.entity.type).replace('dune_creatures:', ''))
  convoyPut(e.server, c)
})
ItemEvents.entityInteracted(e => {
  if (!e.target || !e.server || !e.target.getTags().contains('dune_field_cart')) return
  const s = e.server, name = String(e.player.username)
  if (String(e.hand) == 'MAIN_HAND') s.scheduleInTicks(1, () => { let p = playerNamed(s, name); if (p) convoyCard(s, p) })
  e.cancel()
})

// ---------- an order for a group of the front ----------
// Its men walk with the cart while it is within 48 blocks (Soldier.java); without a cart they stay where they are
function convoyGuide(men) {
  const cart = convoyMem.cart
  return cart && cart.isAlive() && men.some(en => convoyOff(en, cart) <= 48) ? cart : null
}

// ---------- tools of the operators ----------
// ambush: now; near: the cart is 15 blocks from the end; lose
function convoyTest(s, p, what) {
  const c = convoyGet(s)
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
  e.register(C.literal('dune_convoy').executes(later(convoyCard))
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
