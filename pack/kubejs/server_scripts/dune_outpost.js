// Outposts in the game: the flag, the garrison, the store, the raid, the commands.
// The rules are in dune_outpost_engine.js, the soldiers in dune_field.js. A post is figures; its garrison stands
// only while a player is near. Nothing is kept in the barrel: it is the button of the card.

const OUTPOST_SHOWN = 64, OUTPOST_AT = 10, OUTPOST_ON = 7, OUTPOST_MUSTER = 30, OUTPOST_FROM = 38
// d: the figures (undefined: not read yet). shown: post -> the second it was last seen. wait: seconds before a raid begins
const outpostMem = { d: undefined, shown: {}, wait: -1, busy: 0, clock: 0 }

function outpostGet(s) {
  if (outpostMem.d === undefined) outpostMem.d = frontJson(s, 'dune_outposts', outpostNew())
  return outpostMem.d
}
const outpostPut = s => frontKeep(s, 'dune_outposts', outpostMem.d)
const outpostTell = (s, house, text) => joueurs(s).filter(p => getFaction(p) == house).forEach(p => p.tell(text))
const outpostDue = (s, raid) => warGet(s).day >= raid.day
const outpostSee = s => {
  const houses = []
  joueurs(s).forEach(p => { let h = getFaction(p); if (h && houses.indexOf(h) < 0) houses.push(h) })
  return { houses: houses, busy: outpostMem.busy, n: frontPlayerCount(s), diff: difficultyName(s) }
}
const outpostFoeOf = st => house => warFoes(st, house).filter(h => !!FRONT_FOES[h])[0] || ''

// ---------- what the convoys and the front ask ----------
// post: true tells the convoys apart from a colony
const outpostPoints = s => outpostGet(s).posts.map(o => ({ x: o.x, z: o.z, owner: '', post: true }))
const outpostPlaces = (s, house, st) => outpostsOf(outpostGet(s), house).map(o =>
  ({ to: 'post' + o.id, x: o.x, z: o.z, room: outpostRoom(o), house: house, foe: outpostFoeOf(st)(house) || 'smugglers' }))
const outpostTo = (s, to) => outpostOf(outpostGet(s), Number(to.substring(4)))
function outpostJoin(s, to, men) {
  const o = outpostTo(s, to), n = o ? outpostEnlist(o, men) : 0
  if (n) outpostPut(s)
  return n
}
function outpostStock(s, to, goods) {
  const o = outpostTo(s, to)
  if (!o) return
  Object.keys(goods).forEach(k => outpostSold(o, k, goods[k]))
  outpostPut(s)
}

// ---------- the ground ----------
const OUTPOST_BLOCKS = ['minecraft:barrel', 'minecraft:white_banner', 'minecraft:dark_oak_fence', 'minecraft:lantern', 'minecraft:sandstone_wall']
const OUTPOST_SWEEP = 250
const outpostFlag = house => {
  const cloth = house == 'smugglers' ? 'contrebande' : house
  return `minecraft:white_banner[rotation=8]{patterns:[{pattern:"dune:maison_${cloth}_toile",color:"white"}]}`
}
// The store, the flag, a lantern on a post, and four low walls to stand behind. Only free places are used
function outpostBuild(s, o) {
  const level = frontLevel(s), want = [[0, 0, 0, `minecraft:barrel[facing=up]{CustomName:'${TJ('outpost.store', 'gold')}'}`], [2, 0, 0, outpostFlag(o.house)],
    [-2, 0, 0, 'minecraft:dark_oak_fence'], [-2, 0, 1, 'minecraft:dark_oak_fence'], [-2, 0, 2, 'minecraft:lantern']]
  Array.from([[6, 0], [-6, 0], [0, 6], [0, -6]]).forEach(w => {
    for (let i = -1; i <= 1; i++) want.push([w[0] + (w[0] ? 0 : i), w[1] + (w[0] ? i : 0), 0, 'minecraft:sandstone_wall'])
  })
  const base = {}
  want.forEach(w => {
    let x = o.x + w[0], z = o.z + w[1], k = x + ',' + z
    if (!level.isLoaded(new FrontPos(x, 64, z))) return
    if (base[k] === undefined) base[k] = frontHigh(level, x, z)
    let y = base[k] + w[2]
    frontRun(s, `setblock ${x} ${y} ${z} ${w[3]} keep`)
    if (w[3].indexOf(String(level.getBlock(x, y, z).id)) == 0) o.blocks.push([x, y, z])
  })
}
function outpostClean(s) {
  const d = outpostGet(s), level = frontLevel(s)
  // from the top: a lantern does not stand without its post. A town is many blocks: a slice each second
  const now = d.rubble.filter(b => level.isLoaded(new FrontPos(b[0], b[1], b[2])))
    // and the foot of a door before its head: the other way round the door drops as an item
    .sort((a, b) => b[1] + (b[4] ? 1.5 : 0) - a[1] - (a[4] ? 1.5 : 0)).slice(0, OUTPOST_SWEEP)
  if (!now.length) return
  now.forEach(b => {
    if (OUTPOST_BLOCKS.indexOf(String(level.getBlock(b[0], b[1], b[2]).id)) >= 0) frontRun(s, `setblock ${b[0]} ${b[1]} ${b[2]} minecraft:air`)
  })
  d.rubble = d.rubble.filter(b => now.indexOf(b) < 0)
  outpostPut(s)
}
const outpostBlock = (s, block) => {
  const d = outpostGet(s)
  if (!d.posts.length || String(block.level.dimension) != FRONT_DIM) return null
  return d.posts.filter(o => Math.abs(o.x - block.x) < 8 && Math.abs(o.z - block.z) < 8 &&
    o.blocks.some(b => b[0] == block.x && b[1] == block.y && b[2] == block.z))[0] || null
}

// ---------- the cards ----------
function outpostNear(s, p) {
  const o = outpostsOf(outpostGet(s), getFaction(p)).filter(q => frontFar(p, q.x, q.z) <= OUTPOST_AT)[0]
  if (!o) p.tell(TR('outpost.go_there').color('red'))
  return o || null
}
function outpostLine(s, p, o) {
  const d = outpostGet(s), raid = d.raid && d.raid.id == o.id ? d.raid : null
  p.tell(TR('outpost.card', String(o.id), o.x, o.z).color('gold'))
  p.tell(TR('outpost.state', o.men.length, OUTPOST_MEN, outpostLasts(o), o.spice).color(o.hunger || !o.men.length ? 'yellow' : 'gray'))
  if (o.hunger) p.tell(TR('outpost.hungry', String(o.id), OUTPOST_HUNGER - o.hunger).color('red'))
  if (raid) {
    p.tell(TR(outpostDue(s, raid) ? 'outpost.raid_now' : 'outpost.raid_told', String(o.id), TR('house.' + raid.foe).color(WAR_TONES[raid.foe]), raid.foes).color('red'))
    p.tell(TR('outpost.enough', outpostEnough(raid.foes)).color('gray'))
  }
}
function outpostCard(s, p) {
  const mine = outpostsOf(outpostGet(s), getFaction(p))
  if (!mine.length) p.tell(TR('outpost.none', OUTPOST_SHEETS).color('gray'))
  mine.forEach(o => outpostLine(s, p, o))
  const at = mine.filter(o => frontFar(p, o.x, o.z) <= OUTPOST_AT)[0]
  if (at) {
    let row = [dvButton('outpost.button.stock', 'green', '/dune_outpost stock'), ' ', dvButton('outpost.button.hire', 'aqua', '/dune_outpost hire')]
    if (at.spice) row.push(' ', dvButton('outpost.button.collect', 'gold', '/dune_outpost collect'))
    if (at.owner == frontId(p)) row.push(' ', dvButton('outpost.button.leave', 'gray', '/dune_outpost leave'))
    dvTellraw(s, p, row)
  } else if (getFaction(p) && mine.length < OUTPOST_MAX) dvTellraw(s, p, [dvButton('outpost.button.build', 'green', '/dune_outpost build')])
}

// ---------- what a player does ----------
const outpostKind = (p, house) => [house, 'mercenary'].filter(k => FRONT_SQUADS[k] && dvCount(p, 'dune:muster_' + k))[0] || ''
function outpostPlace(s, p) {
  const d = outpostGet(s), house = getFaction(p), st = warGet(s), no = (key, n) => { p.tell(TR('outpost.' + key, n || 0).color('red')) }
  if (!house) return no('sworn')
  if (outpostsOf(d, house).length >= OUTPOST_MAX) return no('many', OUTPOST_MAX)
  const x = Math.floor(p.x), z = Math.floor(p.z), level = frontLevel(s)
  if (String(p.level.dimension) != FRONT_DIM || Math.abs(p.y - frontHigh(level, x, z)) > 2 || campRelief(level, x, z) > 5) return no('ground')
  if (immInBase(p)) return no('base')
  const site = frontSite(s), points = frontColonies(s), field = typeof battleSite == 'function' ? battleSite(s) : null
  if (field) battlePoints(field).forEach(q => points.push({ x: q.x, z: q.z }))
  if (site && frontLive(st)) points.push({ x: site.x, z: site.z })
  if (!frontClear(points, x, z)) return no('close', 250)
  // the ground of an operation just won is already fortified
  const won = !!site && !!st.front && st.front.state == 'won' && st.front.house == house && frontFar(p, site.x, site.z) <= 80
    || typeof drdFortified == 'function' && drdFortified(s, p, x, z)   // a fort taken in a raid, dune_raid_six.js
  const price = won ? 0 : OUTPOST_SHEETS, kind = outpostKind(p, house)
  if (dvCount(p, FRONT_NEEDS.sheet.item) < price) return no('sheets', price)
  if (!kind) return no('no_order')
  const o = outpostAdd(d, house, { x: x + 2, z: z + 2 }, frontId(p), st.day)
  if (typeof drdHeld == 'function') drdHeld(s, o, p)
  if (price) dvTake(p, FRONT_NEEDS.sheet.item, price, 'outpost')
  dvTake(p, 'dune:muster_' + kind, 1)
  outpostEnlist(o, FRONT_SQUADS[kind].slice())
  outpostBuild(s, o)
  outpostPut(s)
  s.tell(TR('outpost.built', TR('house.' + house).color(WAR_TONES[house]), x, z).color('gold'))
  p.tell(TR('outpost.feed', OUTPOST_HUNGER).color('yellow'))
}
function outpostGiveFood(s, p) {
  const o = outpostNear(s, p)
  if (!o) return
  let n = 0
  Object.keys(OUTPOST_EATS).forEach(k => {
    let item = FRONT_NEEDS[k].item, take = outpostFill(o, k, dvCount(p, item))
    if (take) { dvTake(p, item, take, 'outpost'); n += take }
  })
  if (n) outpostPut(s)
  p.tell(TR(n ? 'outpost.stocked' : 'outpost.no_food', n).color(n ? 'green' : 'red'))
}
function outpostHire(s, p) {
  const o = outpostNear(s, p)
  if (!o) return
  const kind = outpostKind(p, o.house)
  if (!kind) { p.tell(TR('outpost.no_order').color('red')); return }
  if (!outpostEnlist(o, FRONT_SQUADS[kind].slice())) { p.tell(TR('outpost.full').color('red')); return }
  dvTake(p, 'dune:muster_' + kind, 1)
  outpostPut(s)
  p.tell(TR('outpost.men', o.men.length, OUTPOST_MEN).color('green'))
}
function outpostCollect(s, p) {
  const o = outpostNear(s, p)
  if (!o || !o.spice) return
  const n = o.spice
  o.spice = 0
  outpostPut(s)
  p.give(Item.of('dunemm:spice', n))
  p.tell(TR('outpost.collected', n).color('gold'))
}
// The builder takes the post down: food, spice and whole squads come back, not the sheets
function outpostLeave(s, p) {
  const o = outpostNear(s, p), d = outpostGet(s)
  if (!o || o.owner != frontId(p)) return
  if (outpostMem.busy == o.id) { p.tell(TR('outpost.busy').color('red')); return }
  outpostRemove(d, o.id)
  outpostPut(s)
  Object.keys(o.food).forEach(k => fieldGive(s, o.owner, FRONT_NEEDS[k].item, outpostBack(o, k), 'back.outpost'))
  fieldGive(s, o.owner, 'dunemm:spice', o.spice)
  // whole squads come back as the orders that raised them: the House's men on a House order
  const squads = Math.floor(o.men.length / 3), own = Math.min(squads, Math.round(o.men.filter(m => (FRONT_SQUADS[o.house] || []).indexOf(m) >= 0).length / 3))
  if (own) fieldGive(s, o.owner, 'dune:muster_' + o.house, own)
  if (squads > own) fieldGive(s, o.owner, 'dune:muster_mercenary', squads - own)
  p.tell(TR('outpost.left').color('gray'))
  if (Object.keys(o.food).some(k => outpostBack(o, k) < o.food[k])) p.tell(TR('outpost.left_paid').color('gray'))
}

// ---------- the war day (dune_war.js) ----------
function outpostDawn(s, st) {
  const d = outpostGet(s)
  if (!d.posts.length) return
  outpostTurn(d, st.day, outpostSee(s), outpostFoeOf(st), Math.random).forEach(ev => outpostNews(s, ev))
  outpostPut(s)
}
function outpostNews(s, ev) {
  const o = ev.post, foe = ev.foe ? TR('house.' + ev.foe).color(WAR_TONES[ev.foe]) : null, id = String(o.id)
  if (ev.what == 'hungry') outpostTell(s, o.house, TR('outpost.hungry', id, ev.left).color('red'))
  else if (ev.what == 'last_food') outpostTell(s, o.house, TR('outpost.last_food', id).color('yellow'))
  else if (ev.what == 'starved') outpostTell(s, o.house, TR('outpost.starved', id).color('red'))
  else if (ev.what == 'raid_told' || ev.what == 'raid_now') {
    outpostTell(s, o.house, TR('outpost.' + ev.what, id, foe, ev.foes).color('red'))
    outpostTell(s, o.house, TR('outpost.enough', outpostEnough(ev.foes)).color('gray'))
    outpostTell(s, o.house, TR('outpost.where', o.x, o.z).color('gray'))
  } else outpostTell(s, o.house, TR('outpost.' + ev.what, id, foe).color(ev.what == 'fell' ? 'red' : 'green'))
}

// ---------- what stands in the world ----------
// Asked every second by dune_field.js, before any look at the entities
function outpostShown(s) {
  const d = outpostGet(s)
  outpostMem.clock++
  if (d.rubble.length && (outpostMem.clock % 10 == 0 || d.rubble.length > OUTPOST_SWEEP)) outpostClean(s)
  if (!d.posts.length) return false
  return Object.keys(outpostMem.shown).length > 0 || d.posts.some(o => outpostSeen(s, o))
}
const outpostSeen = (s, o) => fieldNear(s, o, OUTPOST_SHOWN).length > 0 && fieldLoaded(s, o.x, o.z)
function outpostStand(s, ix, g, o) {
  const have = g.ours.map(en => String(en.type).replace('dune_creatures:', ''))
  // the dead are struck from the figures at once: whoever is missing here was only out of sight
  o.men.forEach((troop, i) => {
    let k = have.indexOf(troop), a = i / OUTPOST_MEN * Math.PI * 2
    if (k >= 0) { have.splice(k, 1); return }
    let at = { x: o.x + Math.cos(a) * 5, z: o.z + Math.sin(a) * 5 }
    fieldSummon(s, ix, 'post' + o.id, troop, 'ours', at, at, 'hold', '')
  })
}
const outpostOff = (en, o) => Math.hypot(en.x - o.x, en.z - o.z)
function outpostBegin(s, o, raid, near) {
  if (outpostMem.wait < 0) {
    outpostMem.wait = OUTPOST_MUSTER
    near.forEach(p => p.tell(TR('outpost.coming', OUTPOST_MUSTER).color('red')))
  }
  outpostMem.wait--
  if (outpostMem.wait > 0) { fieldBar(s, near, TJ('outpost.wait', 'gold', String(outpostMem.wait))); return }
  outpostMem.wait = -1
  raid.state = 'fight'
  outpostPut(s)
  near.forEach(p => s.runCommandSilent(`title ${p.username} title ${TJ('outpost.raid', 'red')}`))
  soundAt(frontLevel(s), o.x, frontHigh(frontLevel(s), o.x, o.z), o.z, 'minecraft:event.raid.horn', 'hostile', 4, 1)
}
function outpostFight(s, ix, g, o, raid, near) {
  const beside = list => list.filter(q => outpostOff(q, o) <= OUTPOST_ON + 5).length
  const on = g.theirs.filter(en => outpostOff(en, o) <= OUTPOST_ON).length - beside(g.ours) - beside(near)
  const what = outpostStep(raid, { near: near.length, on: Math.max(0, on) })
  if (what) { outpostOver(s, g, o, raid, near, what); return }
  near.forEach(p => fieldFighters(p))
  const kinds = FRONT_FOES[raid.foe], bring = Math.min(3, raid.foes - g.theirs.length, FIELD_ALIVE - g.theirs.length, fieldRoom(s, ix))
  // from one side, that turns with the post: the defenders can face them
  for (let i = 0; i < bring; i++) {
    let a = o.id * 1.7 + (Math.random() - 0.5) * 1.2
    fieldSummon(s, ix, 'post' + o.id, kinds[(raid.foes + i) % kinds.length], 'theirs', { x: o.x + Math.cos(a) * OUTPOST_FROM, z: o.z + Math.sin(a) * OUTPOST_FROM }, o, 'attack', '')
  }
  if (raid.t % 5 == 0) outpostPut(s)
  fieldBar(s, near, TJ('outpost.fight', 'red', String(raid.foes), String(Math.round(raid.flag)), String(o.men.length)))
}
function outpostOver(s, g, o, raid, near, what) {
  const d = outpostGet(s)
  d.raid = null
  outpostEnded(d, o, raid, what == 'lost' ? 'lost' : 'done')
  outpostMem.busy = 0
  g.theirs.forEach(en => en.discard())
  g.theirs = []
  if (what == 'lost') {
    outpostRemove(d, o.id)
    outpostPut(s)
    fieldDismiss(g)
    outpostNews(s, { what: 'fell', post: o, foe: raid.foe })
    return
  }
  o.spice = Math.min(OUTPOST_SPICE_MAX, o.spice + 4)
  outpostPut(s)
  const pay = Math.round(frontScale(near.length).solari / 5)
  near.forEach(p => {
    fieldGive(s, frontId(p), 'dune:solari', pay, 'outpost')
    addRep(p, 2, 'front', o.house)
  })
  outpostTell(s, o.house, TR('outpost.held', String(o.id), TR('house.' + raid.foe).color(WAR_TONES[raid.foe]), pay).color('green'))
}
// Returns true during a raid
function outpostSecond(s, ix) {
  const d = outpostGet(s)
  outpostMem.busy = 0
  // soldiers of a post that is gone
  Object.keys(ix.groups).forEach(k => { if (k.indexOf('post') == 0 && !outpostTo(s, k)) fieldDismiss(ix.groups[k]) })
  d.posts.slice().forEach(o => {
    let g = fieldGroup(ix, 'post' + o.id), raid = d.raid && d.raid.id == o.id ? d.raid : null
    if (!outpostSeen(s, o)) {
      if (outpostMem.shown[o.id]) { fieldDismiss(g); delete outpostMem.shown[o.id]; if (raid) outpostMem.wait = -1 }
      return
    }
    outpostMem.shown[o.id] = outpostMem.clock
    if (outpostMem.clock % 5 == 0 || !g.ours.length) outpostStand(s, ix, g, o)
    if (!raid || !outpostDue(s, raid)) return
    let near = fieldNear(s, o, FIELD_SEE).filter(p => getFaction(p) == o.house)
    if (!near.length) { outpostMem.wait = -1; return }
    outpostMem.busy = o.id
    if (raid.state == 'fight') outpostFight(s, ix, g, o, raid, near)
    else outpostBegin(s, o, raid, near)
  })
  Object.keys(outpostMem.shown).forEach(id => { if (!outpostOf(d, Number(id))) delete outpostMem.shown[id] })
  return outpostMem.busy > 0 && !!d.raid && d.raid.state == 'fight'
}

EntityEvents.death(e => {
  const tags = e.entity.getTags()
  if (!tags.contains('dune_field') || !tags.contains(FIELD_SESSION)) return
  let key = ''
  tags.forEach(t => { if (String(t).indexOf('dfg_post') == 0) key = String(t).substring(4) })
  const o = key ? outpostTo(e.server, key) : null, raid = outpostGet(e.server).raid
  if (!o) return
  if (tags.contains('dune_field_ours')) outpostFall(o, String(e.entity.type).replace('dune_creatures:', ''))
  else if (raid && raid.id == o.id) raid.foes = Math.max(0, raid.foes - 1)
  outpostPut(e.server)
})
BlockEvents.rightClicked('minecraft:barrel', e => {
  const s = e.server, p = e.player
  if (!s || !p) return
  const o = outpostBlock(s, e.block)
  if (!o) return
  const name = String(p.username)
  if (String(e.hand) == 'MAIN_HAND') {
    if (getFaction(p) != o.house) p.tell(TR('outpost.not_yours', TR('house.' + o.house).color(WAR_TONES[o.house])).color('gray'))
    else s.scheduleInTicks(1, () => { let q = playerNamed(s, name); if (q) outpostCard(s, q) })
  }
  e.cancel()
})
BlockEvents.broken(e => { if (e.server && outpostBlock(e.server, e.block)) e.cancel() })
// Somebody who comes back learns about a raid at once
PlayerEvents.loggedIn(e => {
  const s = e.server, name = String(e.player.username)
  s.scheduleInTicks(220, () => {
    let p = playerNamed(s, name), raid = outpostGet(s).raid, o = raid ? outpostOf(outpostGet(s), raid.id) : null
    if (p && o && getFaction(p) == o.house) outpostLine(s, p, o)
  })
})

// ---------- commands ----------
// For the operators. raid: announced and due now; day: one war day for the posts only; lose: the nearest post falls
function outpostTest(s, p, what) {
  const d = outpostGet(s), st = warGet(s), o = d.posts.filter(q => frontFar(p, q.x, q.z) <= OUTPOST_SHOWN)[0]
  if (!o) { p.tell(TR('outpost.go_there').color('red')); return }
  if (what == 'raid') outpostNews(s, outpostAnnounce(d, o, h => outpostFoeOf(st)(h) || 'smugglers', st.day, outpostSee(s)))
  if (what == 'day') outpostTurn(d, st.day, Object.assign(outpostSee(s), { busy: d.raid ? d.raid.id : 0 }), h => '', () => 1).forEach(ev => outpostNews(s, ev))
  if (what == 'lose') { if (d.raid && d.raid.id == o.id) outpostEnded(d, o, d.raid, 'lost'); outpostRemove(d, o.id); outpostNews(s, { what: 'fell', post: o, foe: outpostFoeOf(st)(o.house) || 'smugglers' }) }
  outpostPut(s)
}
ServerEvents.commandRegistry(e => {
  const C = e.commands
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  let root = C.literal('dune_outpost').executes(later(outpostCard))
  Array.from([['build', outpostPlace], ['stock', outpostGiveFood], ['hire', outpostHire], ['collect', outpostCollect], ['leave', outpostLeave]]).forEach(q => {
    root = root.then(C.literal(q[0]).executes(later(q[1])))
  })
  Array.from(['raid', 'day', 'lose']).forEach(what => {
    root = root.then(C.literal(what).requires(x => x.hasPermission(2)).executes(later((s, p) => outpostTest(s, p, what))))
  })
  e.register(root)
})
