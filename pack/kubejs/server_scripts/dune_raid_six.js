// The quiet raids, second half, in the game: the plan at the cartography table, the tool, the false seal and the word of
// the day, the false prisoner, the gun, and the fort taken for an outpost. Rules in dune_raid_plan.js, the raid itself in
// dune_raid.js and dune_raid_aims.js, which call the drdSix* functions below.
// Kept in persistentData 'dune_raid' besides the raid: card, tool, decoyNext (the next raid), deed, held (forts), gunBroken.

const DRD_DEED = 1800       // seconds a taken fort waits for an outpost
const DRD_FORT_NEAR = 48    // blocks from its middle
const drdSixTell = (p, color, key, a, b) => p.tell((b != null ? TR(key, a, b) : a != null ? TR(key, a) : TR(key)).color(color))
const drdAir = (level, x, y, z) => String(level.getBlock(x, y, z).id) == 'minecraft:air'
const drdInFort = (site, x, z) => x >= site.x && x < site.x + drdPlaceOf(site).size[0] && z >= site.z && z < site.z + drdPlaceOf(site).size[2]
const drdWaysOf = place => DRD_WAYS.filter(w => DRD_PLACES[place].zones.some(z => z[0] == w))

// ---------- the table ----------
function drdAtTable(p) {
  const x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z)
  for (let dx = -4; dx <= 4; dx++) for (let dy = -1; dy <= 2; dy++) for (let dz = -4; dz <= 4; dz++) {
    if (String(p.level.getBlock(x + dx, y + dy, z + dz).id) == 'minecraft:cartography_table') return true
  }
  return false
}
// The data when a plan may be drawn or a tool made, else null and the reason said
function drdTableReady(s, p) {
  const data = drdLoad(s)
  if (drdLive(data)) { drdSixTell(p, 'red', 'raid.busy'); return null }
  if (!drdAtTable(p)) { drdSixTell(p, 'yellow', 'rs6.table.need'); return null }
  if (!data.com) data.com = drdCommander(Math.floor(Math.random() * 1e6))
  return data
}
function drdPlanCmd(s, p, card) {
  const data = drdTableReady(s, p)
  if (!data) return
  if (DRD_WAYS.indexOf(card) >= 0 && drdWaysOf(drdPlaceId(data.com)).indexOf(card) < 0) { drdSixTell(p, 'yellow', 'rs6.plan.no_way'); return }
  data.card = card
  drdSave(s)
  drdSixTell(p, 'aqua', 'rs6.plan.' + card)
}
function drdToolCmd(s, p, id) {
  const data = drdTableReady(s, p)
  if (!data) return
  if (data.tool) { drdSixTell(p, 'yellow', 'rs6.tool.have', TR('rs6.tool.' + data.tool + '.name')); return }
  const cost = DRD_TOOLS[id].cost, short = cost.filter(c => dvCount(p, c[0]) < c[1])
  if (short.length) { drdSixTell(p, 'red', 'rs6.tool.cost.' + id); return }
  cost.forEach(c => dvTake(p, c[0], c[1], 'raid_six'))
  data.tool = id
  drdSave(s)
  drdSixTell(p, 'aqua', 'rs6.tool.' + id + '.made')
}

// ---------- the start, the card ----------
function drdSixStart(s, data, p) {
  const run = data.run
  if (data.deed) { data.old.push(data.deed.site); data.deed = null }
  if (data.card) {
    if (DRD_WAYS.indexOf(data.card) < 0 || drdWaysOf(run.place).indexOf(data.card) >= 0) run.card = data.card
    if (run.card == 'rounds') run.known = true
  }
  if (data.tool) run.tool = { id: data.tool, used: false }
  run.asks = drdAsksWord(data.com)
  run.word = drdWordOfDay(run, Math.floor(Number(s.overworld().dayTime()) / 24000))
  if (run.id == 'free' && (data.com.won > 0 || data.decoyNext)) run.decoy = drdDecoyCell(run)
  data.card = null
  data.tool = null
  data.decoyNext = false
}
function drdSixCard(s, p, data) {
  const run = data.run
  if (!drdLive(data)) {
    let ways = drdWaysOf(data.com ? drdPlaceId(data.com) : 'bunker')
    drdSixTell(p, 'gray', 'rs6.table.about')
    if (data.card) drdSixTell(p, 'aqua', 'rs6.plan.' + data.card)
    if (data.tool) drdSixTell(p, 'aqua', 'rs6.tool.' + data.tool + '.made')
    dvTellraw(s, p, DRD_CARDS.filter(c => DRD_WAYS.indexOf(c) < 0 || ways.indexOf(c) >= 0)
      .reduce((row, c) => row.concat([dvButton('rs6.plan.button.' + c, 'yellow', '/dune_raid plan ' + c), ' ']), []))
    if (!data.tool) dvTellraw(s, p, Object.keys(DRD_TOOLS).reduce((row, t) => row.concat(['[', dvButton('rs6.tool.' + t + '.name', 'aqua', '/dune_raid tool ' + t), '] ']), []))
    return
  }
  if (run.card) drdSixTell(p, 'aqua', 'rs6.plan.' + run.card)
  if (run.decoy != null) drdSixTell(p, 'yellow', 'rs6.decoy.hint')
  if (run.knows) drdSixTell(p, 'aqua', 'rs6.word.known', TR('tr_raid.word.' + DRD_WORDS[run.word]))
  if (run.tool && !run.tool.used) {
    drdSixTell(p, 'aqua', 'rs6.tool.' + run.tool.id + '.how')
    dvTellraw(s, p, [dvButton('rs6.tool.button', 'gold', '/dune_raid use')])
  }
}
function drdSixReset(data) {
  if (data.deed) data.old.push(data.deed.site)
  Object.assign(data, { card: null, tool: null, deed: null, decoyNext: false })
}

// ---------- the tools in the fort ----------
function drdUseCmd(s, p) {
  const data = drdLoad(s), name = String(p.username)
  if (!drdLive(data) || !data.run.built || String(p.level.dimension) != DRD_DIM || drdDist(p, data.site) > 96) { drdSixTell(p, 'gray', 'raid.none'); return }
  const run = data.run, tool = run.tool
  if (!tool || tool.used) { drdSixTell(p, 'yellow', 'rs6.tool.none'); return }
  if (tool.id == 'charge') {
    run.armed = name
    drdSixTell(p, 'gold', 'rs6.tool.charge.armed')
  } else {
    if (tool.id == 'line' && !drdClimb(data, p)) { drdSixTell(p, 'yellow', 'rs6.tool.line.no'); return }
    if (tool.id == 'seal') {
      if (String((p.headArmorItem || {}).id) != DRD_LIVERY[0] || String((p.chestArmorItem || {}).id) != DRD_LIVERY[1]) { drdSixTell(p, 'yellow', 'rs6.tool.seal.no'); return }
      (run.cover || (run.cover = {}))[name] = true
    }
    if (tool.id == 'mask') run.mask = { name: name, left: DRD_MASK.sec }
    if (tool.id == 'lure') { run.lure = { x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) }; run.lureT = DRD_LURE.sec }
    tool.used = true
    drdSixTell(p, 'gold', 'rs6.tool.' + tool.id + '.done')
  }
  drdPart(run, name)
  drdSave(s)
}
// The line: up to the first ledge ahead with room to stand, inside the fort only
function drdClimb(data, p) {
  const look = p.getLookAngle(), flat = Math.hypot(look.x(), look.z())
  if (flat < 0.1) return false
  for (let f = 1; f <= 3; f++) {
    let x = Math.floor(p.x + look.x() / flat * f), z = Math.floor(p.z + look.z() / flat * f)
    if (!drdInFort(data.site, x, z)) continue
    for (let h = 2; h <= DRD_CLIMB; h++) {
      let y = Math.floor(p.y) + h
      if (drdAir(p.level, x, y - 1, z) || !drdAir(p.level, x, y, z) || !drdAir(p.level, x, y + 1, z)) continue
      p.teleportTo(x + 0.5, y, z + 0.5)
      return true
    }
  }
  return false
}
// The muffled charge: two blocks of the fort's own wall, without a sound. True when the click was for it
function drdBreach(s, data, p, b) {
  const run = data.run, site = data.site
  if (run.armed != String(p.username) || !drdHasTool(run, 'charge') || !p.isCrouching()) return false
  const fits = y => !drdKept(data, { x: b.x, y: y, z: b.z }) && !/air$|chest|barrel|shulker|bedrock/.test(String(b.level.getBlock(b.x, y, b.z).id))
  if (!drdInFort(site, b.x, b.z) || b.y <= site.y || !fits(b.y)) { drdSixTell(p, 'yellow', 'rs6.tool.charge.no'); return true }
  drdPut(s, b, 'minecraft:air')
  if (fits(b.y + 1)) drdPut(s, { x: b.x, y: b.y + 1, z: b.z }, 'minecraft:air')
  drdCmd(s, `particle minecraft:smoke ${b.x + 0.5} ${b.y + 1} ${b.z + 0.5} 0.4 0.6 0.4 0.01 40 force`)
  run.tool.used = true
  run.armed = null
  drdSixTell(p, 'gold', 'rs6.tool.charge.done')
  drdPart(run, p.username)
  drdSave(s)
  return true
}
// The nearest calm men walk to the thumping
function drdLured(run, men) {
  const out = {}
  if (!run.lure || run.alert != 'calm') return out
  const far = en => Math.hypot(en.x - run.lure.x, en.z - run.lure.z)
  men.filter(en => far(en) <= 32).sort((a, b) => far(a) - far(b)).slice(0, DRD_LURE.men).forEach(en => { out[String(en.uuid)] = true })
  return out
}

// ---------- the false seal ----------
function drdPasses(run, p, en) {
  if (!run.cover && !run.ask) return false
  return drdCovered(run, { name: String(p.username), head: String((p.headArmorItem || {}).id), chest: String((p.chestArmorItem || {}).id),
    crouch: p.isCrouching(), sprint: p.isSprinting(), dist: Math.hypot(p.x - en.x, p.y - en.y, p.z - en.z), guard: drdIdOf(en) })
}
function drdUncover(run, p) {
  const name = String(p.username)
  if (!run.cover || !run.cover[name]) return
  delete run.cover[name]
  drdSixTell(p, 'red', 'rs6.seal.blown')
}
function drdRefused(s, data, at) {
  if (!drdAlarm(data.run, at)) return
  drdTellNear(s, data, 'raid.alarm', 'red')
  drdSoldiers(s, drdTag(data)).forEach(g => drdPace(s, g, false))
}
function drdWordCmd(s, p, word) {
  const data = drdLoad(s), name = String(p.username)
  if (!drdLive(data) || !data.run.ask || data.run.ask.name != name) { drdSixTell(p, 'gray', 'rs6.word.no_ask'); return }
  const run = data.run
  run.ask = null
  if (word == run.word) {
    (run.passed || (run.passed = {}))[name] = true
    drdSixTell(p, 'green', 'rs6.word.ok')
  } else {
    delete run.cover[name]
    drdSixTell(p, 'red', 'rs6.word.wrong')
    drdRefused(s, data, { x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) })
  }
  drdSave(s)
}
function drdWordSecond(s, data, raiders) {
  const run = data.run
  if (!run.asks || !run.tool || run.tool.id != 'seal' || run.alert != 'calm') { run.ask = null; return }
  // the word is in the talk of the guards, for whoever crouches close to one long enough
  if (!run.knows) {
    let talk = drdPlaceOf(run).talk || ['gate_w', 'officer']
    let ear = drdSoldiers(s, drdTag(data)).some(en => talk.indexOf(drdIdOf(en)) >= 0
      && raiders.some(p => p.isCrouching() && Math.hypot(p.x - en.x, p.y - en.y, p.z - en.z) <= DRD_HEAR.range))
    if (ear) run.ear = (run.ear || 0) + 1
    if ((run.ear || 0) >= DRD_HEAR.sec) {
      run.knows = true
      drdTellNear(s, data, 'rs6.word.known', 'aqua', TR('tr_raid.word.' + DRD_WORDS[run.word]))
    }
  }
  if (!run.cover) return
  if (run.ask) {
    if (--run.ask.t > 0) return
    let p = raiders.filter(q => String(q.username) == run.ask.name)[0]
    delete run.cover[run.ask.name]
    run.ask = null
    if (p) drdRefused(s, data, { x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) })
    return
  }
  const at = raiders.filter(p => run.cover[String(p.username)] && !(run.passed && run.passed[String(p.username)])
    && drdZone(drdPlaceId(run), drdRel(data.site, p)) == 'gate')[0]
  if (!at) return
  run.ask = { name: String(at.username), t: DRD_ASK }
  drdSixTell(at, 'red', 'rs6.word.ask', String(DRD_ASK))
  dvTellraw(s, at, DRD_WORDS.map((w, i) => dvButton('tr_raid.word.' + w, 'yellow', '/dune_raid word ' + i)))
}

// ---------- the false prisoner ----------
const drdFalseMan = (s, data) => drdSoldiers(s, drdTag(data)).filter(en => drdIdOf(en) == 'decoy')[0]
function drdDecoyOut(s, data) {
  const en = drdFalseMan(s, data)
  if (en) en.discard()
}
// The click on a hatch when there are two men: true when it was the false one's, or shut the true one in
function drdDecoyHatch(s, data, p, b, cell) {
  const run = data.run, place = drdPlaceOf(run)
  if (run.decoy == null || !run.key) return false
  const hatch = state => {
    drdPut(s, drdSpot(data.site, place.cells[cell].at), 'minecraft:iron_trapdoor' + (state ? '[open=true]' : ''))
    soundAt(b.level, b.x, b.y, b.z, state ? 'minecraft:block.iron_trapdoor.open' : 'minecraft:block.iron_trapdoor.close', 'block', 1, 0.8)
  }
  // crouched, a man standing by his hatch is sent down again: the same words for both
  const front = drdSpot(data.site, place.cells[cell].front), by = at => !!at && Math.hypot(at.x - front.x, at.z - front.z) <= 4
  if (run.copied && cell == drdCell(run)) {
    if (!p.isCrouching() || !by(run.at)) return false
    drdSoldiers(s, 'drg_escort').forEach(en => en.discard())
    drdLost(run)
    hatch(false)
    drdSixTell(p, 'yellow', 'rs6.decoy.shut')
    drdSave(s)
    return true
  }
  if (cell != run.decoy) return false
  const fake = run.fake
  if (!fake || fake.state == 'shut') {
    run.fake = { state: 'up', at: front, follow: false, holder: null, walked: 0, waited: 0 }
    hatch(true)
    drdSixTell(p, 'green', 'tr_raid.got.free')
  } else if (fake.state == 'up' && p.isCrouching() && by(fake.at)) {
    drdDecoyOut(s, data)
    fake.state = 'shut'
    hatch(false)
    drdSixTell(p, 'yellow', 'rs6.decoy.shut')
  } else drdSixTell(p, 'yellow', 'tr_raid.hatch.done')
  drdSave(s)
  return true
}
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server, en = e.target
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || !en.getTags().contains('drg_decoy')) return
  const data = drdLoad(s)
  if (!drdLive(data) || !en.getTags().contains(drdTag(data)) || !data.run.fake) return
  const fake = data.run.fake, name = String(p.username)
  if (fake.holder == name) fake.follow = !fake.follow
  else { fake.holder = name; fake.follow = true }
  drdPart(data.run, name)
  drdSixTell(p, 'aqua', fake.follow ? 'tr_raid.escort.follows' : 'tr_raid.escort.waits')
  drdSave(s)
  e.cancel()
})
// He behaves as the true one does, but for his eyes
function drdDecoyTick(s, data, raiders) {
  const run = data.run, fake = run.fake
  const men = drdSoldiers(s, drdTag(data))
  if (run.decoy != null && run.copied && run.wait) {
    let lead = raiders.filter(p => String(p.username) == run.holder)[0]
    men.filter(en => drdIdOf(en) == 'escort').forEach(en => { if (lead) drdFace(en, drdToward(en, lead)) })
  }
  if (!fake || fake.state != 'up') return
  const en = men.filter(x => drdIdOf(x) == 'decoy')[0]
  const lead = raiders.filter(p => String(p.username) == fake.holder)[0]
  if (!en) {
    if (!drdLoaded(s, fake.at.x, fake.at.z)) return
    drdSummon(s, data, 'decoy', drdCaptive(run).troop, fake.at)
    s.scheduleInTicks(1, () => drdSoldiers(s, 'drg_decoy').forEach(x => {
      if (x.getTags().contains('drd_new')) { x.removeTag('drd_new'); x.setInvulnerable(true) }
    }))
    return
  }
  en.setTarget(null)
  fake.at = { x: Math.floor(en.x), y: Math.floor(en.y), z: Math.floor(en.z) }
  if (drdDecoySecond(fake)) {
    fake.state = 'gone'
    en.discard()
    drdTellNear(s, data, 'rs6.decoy.cry', 'red')
    drdRefused(s, data, fake.at)
    return
  }
  if (fake.follow && lead) {
    if (Math.hypot(en.x - lead.x, en.z - lead.z) > 10 || Math.abs(en.y - lead.y) > 2) en.teleportTo(lead.x, lead.y, lead.z)
    if (String(en.frontOrderName()) != 'follow') en.frontOrder('follow', lead.x, lead.y, lead.z, String(lead.uuid))
    return
  }
  if (String(en.frontOrderName()) != 'hold') en.frontOrder('hold', fake.at.x, fake.at.y, fake.at.z, '')
  const far = g => Math.hypot(g.x - en.x, g.z - en.z)
  const guard = men.filter(g => ['escort', 'decoy'].indexOf(drdIdOf(g)) < 0).sort((a, b) => far(a) - far(b))[0]
  if (guard) drdFace(en, drdToward(en, guard))
}

// ---------- the gun ----------
function drdGunBuild(s, data) {
  const gun = drdPlaceOf(data.run).gun
  gun.body.forEach(c => drdPut(s, drdSpot(data.site, c), 'minecraft:polished_basalt[axis=z]'))
  gun.parts.forEach(c => drdPut(s, drdSpot(data.site, c), 'minecraft:blast_furnace'))
}
function drdGunTouch(s, data, p, b) {
  const run = data.run
  if (run.id != 'gun') return false
  let part = -1
  drdPlaceOf(run).gun.parts.forEach((c, i) => { if (drdSame(b, drdSpot(data.site, c))) part = i })
  if (part < 0) return false
  if (!p.isCrouching()) { drdSixTell(p, 'yellow', 'raid.cache.sneak'); return true }
  drdPart(run, p.username)
  const out = drdPlant(run, part)
  if (out == 'first' || out == 'armed') soundAt(b.level, b.x, b.y, b.z, 'minecraft:entity.tnt.primed', 'block', 0.6, 1.4)
  // a lit fuse is everybody's business, the rest is for the one who touched the gun
  if (out == 'first' || out == 'armed') drdTellNear(s, data, 'rs6.gun.' + out, out == 'armed' ? 'gold' : 'yellow')
  else if (out) drdSixTell(p, 'yellow', 'rs6.gun.' + out)
  drdSave(s)
  return true
}
function drdGunTick(s, data) {
  const run = data.run
  if (run.id != 'gun' || !run.charges) return
  const gun = drdPlaceOf(run).gun
  // a lone charge is found by a man who comes close
  if (!run.blast) Object.keys(run.charges).forEach(i => {
    const at = drdSpot(data.site, gun.parts[Number(i)])
    const found = drdSoldiers(s, drdTag(data)).some(en => Math.hypot(en.x - at.x - 0.5, en.y - at.y, en.z - at.z - 0.5) <= DRD_FOUND)
    if (!found) return
    delete run.charges[i]
    drdTellNear(s, data, 'rs6.gun.found', 'red')
    drdDisturb(s, data, at)
  })
  const out = drdFuse(run)
  if (out == 'fizzle') drdTellNear(s, data, 'rs6.gun.fizzle', 'yellow')
  if (out != 'boom') return
  const mid = drdSpot(data.site, gun.body[1])
  drdCmd(s, `particle minecraft:explosion_emitter ${mid.x} ${mid.y + 1} ${mid.z} 1 0 1 0 3 force`)
  soundAt(s.getLevel(DRD_DIM), mid.x, mid.y, mid.z, 'minecraft:entity.generic.explode', 'hostile', 4, 0.8)
  gun.parts.concat(gun.body).forEach(c => drdPut(s, drdSpot(data.site, c), 'minecraft:air'))
  drdTellNear(s, data, 'rs6.got.gun', 'green')
  drdRefused(s, data, mid)
}
function drdGunPrize(s, data, here) {
  data.gunBroken = true
  drdSave(s)
  here.forEach(p => drdSixTell(p, 'aqua', 'rs6.prize.nogun'))
}
// The great battle against the Harkonnen begins with one gun missing (dune_battle.js)
function drdGunOwed(s, fight) {
  const data = drdLoad(s)
  if (!data.gunBroken || fight.b.foe != 'harkonnen' || !battleSilence(fight.b)) return
  fight.downed.push(0)
  data.gunBroken = false
  drdSave(s)
  s.tell(TR('rs6.gun.missing').color('green'))
}

// ---------- the hand on a block, the second, the way ----------
function drdSixTouch(s, data, p, b) {
  if (data.run.state != 'run' || !data.run.built) return false
  return drdGunTouch(s, data, p, b) || drdBreach(s, data, p, b)
}
function drdSixSecond(s, data, raiders, near) {
  const run = data.run
  if (run.mask && --run.mask.left <= 0) run.mask = null
  if (run.lure && --run.lureT <= 0) run.lure = null
  drdWordSecond(s, data, near)
  drdDecoyTick(s, data, raiders)
  drdGunTick(s, data)
}
// A way was named on the plan and another is taken: the garrison was waiting for something
function drdSixWay(s, data) {
  const run = data.run
  if (DRD_WAYS.indexOf(run.card) < 0 || run.way == run.card) return
  const p = drdRaiders(s).filter(q => drdZone(drdPlaceId(run), drdRel(data.site, q)) == run.way)[0]
  if (p && drdSearch(run, { x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) })) drdTellNear(s, data, 'rs6.plan.other_way', 'yellow')
}

// ---------- the fort taken ----------
function drdTaken(s, data, site, names) {
  if (data.deed) data.old.push(data.deed.site)
  data.deed = { site: site, names: names, left: DRD_DEED }
  names.forEach(name => {
    const p = playerNamed(s, name)
    if (p) drdSixTell(p, 'gold', 'rs6.fort.deed', String(DRD_DEED / 60))
  })
}
const drdNearFort = (site, x, z) => { const c = drdCenter(site); return Math.hypot(x - c.x, z - c.z) <= DRD_FORT_NEAR }
// Asked by dune_outpost.js: may this player found an outpost here for nothing?
function drdFortified(s, p, x, z) {
  const deed = drdLoad(s).deed
  return !!deed && deed.names.indexOf(String(p.username)) >= 0 && drdNearFort(deed.site, x, z)
}
function drdHeld(s, o, p) {
  const data = drdLoad(s)
  // the outpost stands 2 blocks beside its founder: one founded on the very edge is still in the fort
  const deed = data.deed, mid = deed && drdCenter(deed.site)
  if (!deed || deed.names.indexOf(String(p.username)) < 0 || Math.hypot(o.x - mid.x, o.z - mid.z) > DRD_FORT_NEAR + 4) return
  ;(data.held || (data.held = [])).push({ site: data.deed.site, post: o.id })
  data.deed = null
  drdSave(s)
  drdSixTell(p, 'gold', 'rs6.fort.held')
}
// No new fort over a taken one
function drdOverHeld(s, at) {
  const data = drdLoad(s), size = drdPlaceOf(at).size
  return (data.held || []).map(h => h.site).concat(data.deed ? [data.deed.site] : []).some(old => {
    const other = drdPlaceOf(old).size
    return at.x < old.x + other[0] + 8 && old.x < at.x + size[0] + 8 && at.z < old.z + other[2] + 8 && old.z < at.z + size[2] + 8
  })
}
// The ground is given back when no outpost came in time, or once the outpost is gone
function drdHeldSecond(s, data) {
  let changed = false
  if (data.deed && --data.deed.left <= 0) {
    data.old.push(data.deed.site)
    data.deed = null
    changed = true
  }
  if (data.held && data.held.length && typeof outpostGet == 'function') {
    let posts = outpostGet(s), left = data.held.filter(h => !!outpostOf(posts, h.post))
    if (left.length < data.held.length) {
      data.held.filter(h => left.indexOf(h) < 0).forEach(h => data.old.push(h.site))
      data.held = left
      changed = true
    }
  }
  if (changed || data.deed && data.deed.left % 30 == 0) drdSave(s)
}

// ---------- the commands ----------
function drdSixCommands(root, C, later, op) {
  const plan = C.literal('plan'), tool = C.literal('tool'), word = C.literal('word')
  DRD_CARDS.forEach(c => plan.then(C.literal(c).executes(later((s, p) => drdPlanCmd(s, p, c)))))
  Object.keys(DRD_TOOLS).forEach(t => tool.then(C.literal(t).executes(later((s, p) => drdToolCmd(s, p, t)))))
  DRD_WORDS.forEach((w, i) => word.then(C.literal(String(i)).executes(later((s, p) => drdWordCmd(s, p, i)))))
  return root.then(plan).then(tool).then(word)
    .then(C.literal('use').executes(later(drdUseCmd)))
    // operators: the next prisoner raid has its false man, whatever the commander knows
    .then(C.literal('decoy').requires(op).executes(later((s, p) => { const data = drdLoad(s); data.decoyNext = true; drdSave(s); drdSixTell(p, 'gray', 'rs6.decoy.next') })))
}
