// Supply under fire, in the game: /dune_supply (rules: dune_supply_engine.js, design: docs/CREATE_LIFE.md).
// A lot of dune_lots_engine.js: it opens by itself with the front. Three ways for a parcel: in the hand at the barrel of the depot, into
// that barrel by a machine (a train that unloads, a belt, a chute), or dropped from the air beside it.
// Called by dune_front.js and dune_sixfronts.js: supLine (card of the front), supWave (a wave begins).
const supMem = { foes: [], summoning: false }
function supOn(s) { return s.persistentData.getBoolean('dune_supply') }
// The operation that takes parcels now, or null
function supFront(s, st) {
  if (!supOn(s) || !frontLive(st) || !supFits(st.front)) return null
  let site = frontSite(s)
  return site && site.y !== null ? site : null
}
function supGoods(wants) {
  let out = Text.of('')
  Object.keys(wants).forEach((id, i) => { out = out.append(Text.of((i ? ', ' : '') + wants[id] + ' ')).append(Text.translate(ctItem(id).translate)) })   // dune_contracts.js
  return out
}

// ---------- the card ----------
function supLine(s, p, f) {
  if (!supOn(s) || !supFits(f)) return
  let ready = SUP_LOADS.filter((l, k) => supDone(f, k)).length
  p.tell(TR('sup.line', String(ready), String(SUP_LOADS.length)).color(ready == SUP_LOADS.length ? 'green' : 'yellow'))
  dvTellraw(s, p, [dvButton('sup.button', 'aqua', '/dune_supply')])
}
function supCard(s, p) {
  if (!supOn(s)) return p.tell(TR('sup.closed').color('gray'))
  let st = warGet(s), f = st.front
  p.tell(TR('sup.title').color('gold'))
  p.tell(TR('sup.how', SUP.address).color('gray'))
  if (!frontLive(st)) return p.tell(TR('front.none').color('gray'))
  if (!supFits(f)) return p.tell(TR('sup.quiet').color('gray'))
  SUP_LOADS.forEach((l, k) => {
    let name = TR('sup.load.' + l.key)
    p.tell(supDone(f, k) ? TR('sup.ready', name).color('green') : TR('sup.wants', name, supGoods(supMissing(f, k))).color('yellow'))
  })
  p.tell(TR('sup.fire').color('gray'))
  dvTellraw(s, p, [dvButton('front.button.way', 'aqua', '/dune_front way')])
}

// ---------- the parcels ----------
// p: who is thanked, or null. true: the parcel is taken
function supBring(s, st, parcel, p) {
  let f = st.front, done = supTake(f, parcel)
  if (done.why) return false
  warPut(s, st)
  if (p) p.tell(TR('sup.taken').color('green'))
  done.full.forEach(key => {
    joueurs(s).forEach(q => q.tell(TR('sup.full', TR('sup.load.' + key)).color('green')))
    if (p) addRep(p, 1, 'front', f.house)
  })
  return true
}
const supNear = (s, site) => joueurs(s).filter(q => frontFar(q, site.x, site.z) <= SUP.thanks)
  .sort((a, b) => frontFar(a, site.x, site.z) - frontFar(b, site.x, site.z))[0] || null
// The barrel and the ground beside it. The chunk is loaded.
function supCollect(s, st, site) {
  let level = frontLevel(s), block = level.getBlock(site.x, site.y, site.z), by = supNear(s, site)
  if (String(block.id) == 'minecraft:barrel') {
    let box = block.entity
    for (let i = 0; i < box.getContainerSize(); i++) {
      let parcel = clParcel(box.getItem(i))   // dune_createlife.js
      if (!parcel || !supBring(s, st, parcel, by)) continue
      box.removeItem(i, 1)
      box.setChanged()
    }
  }
  let d = SUP.drop, found = []
  level.getEntitiesWithin(AABB.of(site.x - d, site.y - 4, site.z - d, site.x + d, site.y + 8, site.z + d)).forEach(en => {
    if (String(en.type) == 'create:package' && en.isAlive() == true) found.push(en)
  })
  found.forEach(en => {
    let parcel = clParcel(en.getBox())
    if (parcel && supBring(s, st, parcel, by)) en.discard()
  })
}
BlockEvents.rightClicked(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || !supOn(s)) return
  const parcel = clParcel(p.mainHandItem)
  if (!parcel || !frontIsDepot(s, e.block)) return
  const st = warGet(s)
  if (!supFront(s, st)) return
  if (supBring(s, st, parcel, p)) p.mainHandItem.shrink(1)
  else p.tell(TR(parcel.address == SUP.address ? 'sup.no.goods' : 'sup.no.address', SUP.address).color('red'))
  e.cancel()
})

// ---------- under fire ----------
function supCarries(p) {
  let inv = p.inventory
  for (let i = 0; i < inv.getContainerSize(); i++) {
    let parcel = clParcel(inv.getItem(i))
    if (parcel && parcel.address == SUP.address) return true
  }
  return false
}
function supFoesLeft(s) { return opsSoldiers(s, FRONT_DIM, 'sup_foe') }   // dune_ops.js
function supClear(s) {
  supMem.foes = []
  supFoesLeft(s).forEach(en => en.discard())
}
// The enemy waits for the carrier on the way. false: not here, not now
function supAmbush(s, st, p, site) {
  let f = st.front, at = supSpot(p, site), level = frontLevel(s)
  if (!at || !supMeets(f) || supMem.foes.length || s.getWorldData().getDifficulty().getId() == 0) return false
  if (Math.abs(p.y - frontHigh(level, Math.floor(p.x), Math.floor(p.z))) > SUP.high) return false   // in the air, or in a cave
  if (!opsLoaded(s, { dim: FRONT_DIM, x: at.x, z: at.z })) return false
  if (crsTowns(s, FRONT_DIM).some(c => Math.hypot(c[0] - at.x, c[1] - at.z) < CRS_CLEAR)) return false   // dune_crossing.js
  let near = joueurs(s).filter(q => frontFar(q, p.x, p.z) <= 48), kinds = FRONT_FOES[f.foe]
  supMem.summoning = true
  try {
    for (let i = 0; i < supFoes(near.length); i++) {
      let x = at.x + (i % 3 - 1) * 3, z = at.z + Math.floor(i / 3) * 3
      if (!opsLoaded(s, { dim: FRONT_DIM, x: x, z: z })) continue
      let y = frontHigh(level, x, z)
      frontRun(s, `summon dune_creatures:${kinds[i % kinds.length]} ${x + 0.5} ${y} ${z + 0.5} {Tags:["sup_foe"],DuneSide:"theirs",DuneGroup:"0",DuneOrder:"attack",` +
        `DunePost:[I;${Math.floor(p.x)},${Math.floor(p.y)},${Math.floor(p.z)}],PersistenceRequired:1b,HandDropChances:[0.0f,0.0f],DeathLootTable:"minecraft:empty"}`)
    }
  } finally { supMem.summoning = false }
  let come = supFoesLeft(s).length
  if (!come) return false
  supMem.foes = [frontNow(s) + SUP.life]
  f.sup = Object.assign({ got: {}, met: 0 }, f.sup || {})
  f.sup.met++
  warPut(s, st)
  near.forEach(q => {
    q.tell(TR('sup.ambush', String(come), direction(at.x - q.x, at.z - q.z)).color('red'))
    soundAt(q.level, q.x, q.y, q.z, 'minecraft:event.raid.horn', 'hostile', 1, 1)
  })
  return true
}
// Every second, from dune_field.js, which takes the tag back. true: men of the ambush are in the world, and they aim at those near them
function supHunted(s) {
  if (!supMem.foes.length) return false
  let men = supFoesLeft(s)
  joueurs(s).filter(p => p.isAlive() == true && !p.isCreative() && !p.isSpectator() && String(p.level.dimension) == FRONT_DIM &&
    men.some(en => frontFar(p, en.x, en.z) <= 48)).forEach(p => fieldFighters(p))
  return men.length > 0
}
// One that comes back with its ground was left behind by a restart
Object.keys(FRONT_CHIEFS).reduce((l, h) => l.concat(FRONT_FOES[h]), []).filter((t, i, l) => l.indexOf(t) == i).forEach(type => {
  EntityEvents.spawned('dune_creatures:' + type, e => { if (!supMem.summoning && !supMem.foes.length && e.entity.getTags().contains('sup_foe') == true) e.cancel() })
})

// ---------- the battle ----------
// st is the state the caller saves. bat.wave: the wave that begins
function supWave(s, st, mine) {
  let f = st.front, bat = frontMem.bat, k = supCalled(bat.wave)
  if (k < 0 || !supFront(s, st)) return
  let name = TR('sup.load.' + SUP_LOADS[k].key)
  if (!supDone(f, k)) { s.tell(TR('sup.lost', name).color('red')); return }
  let site = frontSite(s), men = supMen(f), touched = []
  if (men.how == 'fill') men.list.forEach(x => {
    x.q.men.push(x.troop)
    if (touched.indexOf(x.q) < 0) touched.push(x.q)
    frontSummon(s, f.id, x.troop, 'ours', x.q.id, wgBack(site, bat.six, x.q), frontPostAt(site, f, x.q.post), 'hold', '', `,"dfq${x.q.id}"`)   // dune_wargoods.js
  })
  else if (men.how == 'squad') {
    let q = frontAddSquad(f, bat.ids[0] || '', f.house)
    frontStand(s, f, site, q)
  } else mine.forEach(en => en.setHealth(en.getMaxHealth()))
  if (typeof cwKindOf == 'function') touched.forEach(q => cwKindOf(s, f, q))   // dune_colonywar.js
  s.tell(TR('sup.relief.' + men.how, name).color('green'))
}

// ---------- the clock ----------
function supTick(s) {
  if (!supOn(s)) return
  let st = warGet(s), site = supFront(s, st)
  if (supMem.foes.length && (!site || frontNow(s) >= supMem.foes[0] || !supFoesLeft(s).length)) supClear(s)
  if (!site) return
  if (opsLoaded(s, { dim: FRONT_DIM, x: site.x, z: site.z })) supCollect(s, st, site)
  if (st.front.state != 'open' && st.front.state != 'battle' || !supMeets(st.front) || supMem.foes.length) return
  let p = joueurs(s).filter(q => q.isAlive() == true && !q.isCreative() && !q.isSpectator() && !!supSpot(q, site) && String(q.level.dimension) == FRONT_DIM && supCarries(q))[0]
  if (p) supAmbush(s, st, p, site)
}
ServerEvents.tick(e => {
  if (e.server.tickCount % 40 != 11) return
  try { supTick(e.server) } catch (err) { console.warn('[dune] supply of the front: ' + err) }
})

// ---------- commands ----------
function supSwitch(s, p, on) {
  s.persistentData.putBoolean('dune_supply', on)
  if (!on) supClear(s)
  p.tell(TR(on ? 'sup.on' : 'sup.closed').color(on ? 'green' : 'gray'))
}
// for a test: the goods of the next load are there
function supFill(s, p) {
  let st = warGet(s)
  if (!supFront(s, st)) return p.tell(TR('front.none').color('gray'))
  for (let k = 0; k < SUP_LOADS.length; k++) {
    if (supDone(st.front, k)) continue
    supBring(s, st, { address: SUP.address, goods: supMissing(st.front, k) }, null)
    break
  }
  supCard(s, p)
}
function supMeet(s, p) {
  let st = warGet(s), site = supFront(s, st)
  if (!site || String(p.level.dimension) != FRONT_DIM || !supAmbush(s, st, p, site)) p.tell(TR('sup.no.ambush', String(SUP.close), String(SUP.sight)).color('gray'))
}
ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  e.register(C.literal('dune_supply').executes(later(supCard))
    .then(C.literal('on').requires(op).executes(later((s, p) => supSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => supSwitch(s, p, false))))
    .then(C.literal('fill').requires(op).executes(later(supFill)))
    .then(C.literal('ambush').requires(op).executes(later(supMeet))))
})
