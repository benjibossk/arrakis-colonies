// Living villages: the raids. A band comes for the stores of a village while a player who is known there is present.
// Never without a witness, never twice a day in one village, and nothing is broken: a raid lost closes the trade for a day.
// Design: docs/LIVING_VILLAGES.md, part 5. Rules of a village: dune_villages_engine.js.
// Cost: one look every ten seconds at the players; while a raid lives, one look a second at the soldiers of that world.
// What lives is kept in memory only: a stop of the server ends the raid, and nobody has lost.
const VRD = {
  every: 200, near: 40, looks: 3,    // ticks between two looks; blocks from the chief; looks in a row before they come
  warn: 20, last: 240, gone: 30,     // seconds: the alarm, the fight, and how long nobody may be there
  most: 8, mates: 2, field: 96,      // soldiers at most, guards of the village, and how far one still defends it
  up: 2, guard: 200,                 // seconds on their feet before the people carry back who fell, and ticks of protection then
  hold: 20,                          // blocks from the chief: an enemy who stands there at the end has taken the stores
  raise: 8, words: 10, shut: 24000,  // points for who defended, days they are spoken of, ticks without trade after a loss
  rings: [32, 40, 26], close: [12, 16, 8]
}
// who comes, and who stands with the players
const VRD_SIDES = {
  fremen: [['harkonnen', 'brigands'], 'fremen_warrior'],
  atreides: [['harkonnen', 'brigands'], 'atreides_trooper'],
  harkonnen: [['atreides', 'brigands'], 'harkonnen_trooper'],
  corrino: [['smugglers', 'brigands'], 'corrino_trooper'],
  salusa: [['brigands', 'smugglers'], 'sardaukar'],
  smugglers: [['harkonnen', 'brigands'], 'smuggler_trooper'],
  bene_gesserit: [['brigands'], '']
}
const VRD_TROOPS = {
  harkonnen: ['harkonnen_trooper', 'harkonnen_trooper', 'harkonnen_rifleman'],
  atreides: ['atreides_trooper'],
  smugglers: ['smuggler_trooper'],
  brigands: ['brigand', 'brigand', 'brigand_rifleman']
}
const vrdMem = { run: null, looks: {}, summoning: false, num: 0 }

// ---------- rules ----------
const vrdDue = (v, day) => VIL.raid > 0 && v.rd !== day && (vilHash(v.k + 'raid') + day) % VIL.raid == 0
// the trade of a village is closed for a day after a raid lost. A clock set back opens it
const vilRaided = (v, time) => v.rl !== undefined && time >= v.rl && time - v.rl < VRD.shut
// nobody fights their own House, nor a House which has lost its villages in this era
function vrdFoe(v, day, era, houses) {
  const list = VRD_SIDES[vilHouse(v)][0], foe = list[(vilHash(v.k + 'foe') + day) % list.length], law = VIL_HOUSES[foe]
  return houses.indexOf(foe) >= 0 || (law && law.sleeps && era > law.eras[1]) ? 'brigands' : foe
}
const vrdCount = (v, players, cave) => Math.min(VRD.most, 3 + vilSize(v) + 2 * (players - 1)) - (cave ? 1 : 0)
const vrdTime = s => Number(s.overworld().time)

// ---------- the ground ----------
function vrdFirm(s, at, x, z) {
  if (!opsLoaded(s, { dim: at.dim, x: x, z: z })) return null
  const level = s.getLevel(at.dim), y = opsHigh(s, at, x, z)
  if (/water|lava|leaves|(^|[:_])ice$/.test(opsBlockId(s, at.dim, x, y - 1, z))) return null
  for (let i = 1; i <= 4; i++) if (!level.getBlock(x, y - i, z).blockState.blocksMotion()) return null   // a roof, a bridge
  return y
}
const vrdCave = (s, v) => opsHigh(s, v, v.x, v.z) > v.y + 10
// a flat place on one of the rings round the village, out of reach of the players
function vrdGround(s, v, rings, cave, away) {
  const men = joueurs(s).filter(p => String(p.level.dimension) == v.dim), turn = Math.floor(Math.random() * 12)
  for (let r = 0; r < rings.length; r++) for (let i = 0; i < 12; i++) {
    let a = (turn + i) * Math.PI / 6, x = Math.floor(v.x + Math.cos(a) * rings[r]), z = Math.floor(v.z + Math.sin(a) * rings[r])
    if (men.some(p => Math.hypot(p.x - x, p.z - z) < away)) continue
    let y = vrdFirm(s, v, x, z)
    if (y === null || (!cave && Math.abs(y - v.y) > 6)) continue
    if ([[3, 0], [-3, 0], [0, 3], [0, -3]].every(o => { let h = vrdFirm(s, v, x + o[0], z + o[1]); return h !== null && Math.abs(h - y) <= 2 })) return { dim: v.dim, x: x, y: y, z: z }
  }
  return null
}

// ---------- the soldiers ----------
const VRD_TYPES = Object.keys(VRD_TROOPS).reduce((l, h) => l.concat(VRD_TROOPS[h]), Object.keys(VRD_SIDES).map(h => VRD_SIDES[h][1])).filter((t, i, l) => t && l.indexOf(t) == i)
VRD_TYPES.forEach(type => {
  // one who comes back with its chunk belongs to a raid which is over
  EntityEvents.spawned('dune_creatures:' + type, e => { if (!vrdMem.summoning && e.entity.getTags().contains('vrd') == true) e.cancel() })
  EntityEvents.death('dune_creatures:' + type, e => {
    const run = vrdMem.run || vesMem.run, tags = e.entity.getTags()   // dune_villages_escort.js
    if (!run || tags.contains(run.tag) != true) return
    if (tags.contains('vrd_foe') == true) run.dead++
    else if (run.mates) run.mates--
  })
})
// leader: the beast of a caravan which a guard follows
function vrdSummon(s, run, type, role, at, order, post, leader) {
  let x = at.x + Math.floor(Math.random() * 7) - 3, z = at.z + Math.floor(Math.random() * 7) - 3, y = vrdFirm(s, at, x, z)
  if (y === null || Math.abs(y - at.y) > 2) { x = at.x; y = at.y; z = at.z }
  const to = post || { x: x, y: y, z: z }
  vrdMem.summoning = true
  try {
    opsCmd(s, run.dim, `summon dune_creatures:${type} ${x + 0.5} ${y} ${z + 0.5} {Tags:["vrd","vrd_${role}","${run.tag}"],DuneSide:"${role == 'foe' ? 'theirs' : 'ours'}",DuneGroup:"${run.tag}${role}",` +
      `DuneOrder:"${order}",DunePost:[I;${to.x},${to.y},${to.z}]${leader ? ',DuneLeader:' + leader : ''},PersistenceRequired:1b,HandDropChances:[0.0f,0.0f],DeathLootTable:"minecraft:empty"}`)
  } finally { vrdMem.summoning = false }
}
const vrdFoes = (s, run) => opsSoldiers(s, run.dim, run.tag).filter(en => en.getTags().contains('vrd_foe') == true)

// ---------- a raid ----------
const vrdMen = (s, v) => joueurs(s).filter(p => p.isAlive() && !p.isSpectator() && String(p.level.dimension) == v.dim && Math.hypot(p.x - v.x, p.z - v.z) <= VRD.field && vilGuest(p, v))
const vrdName = run => TR('vil.raid.foe.' + run.foe)
function vrdEdit(s, k, f) {
  const st = vilLoad(s), v = vilGet(st, k)
  if (!v) return null
  f(v)
  vilSave(s, st)
  return v
}
function vrdBusy(s) {
  return !!vrdMem.run || !!vesMem.run || !!landsBusy(s) || cmpRaidLive(s) || cmpSiegeLive()   // dune_lands.js, dune_campaign.js
}
function vrdStart(s, v, men) {
  const day = vilDay(s)
  // written first: a place without ground is not searched again today
  if (!vrdEdit(s, v.k, o => { o.rd = day })) return false
  const cave = vrdCave(s, v), spot = vrdGround(s, v, VRD.rings, cave, 16)
  if (!spot) return false
  const run = { k: v.k, v: v, dim: v.dim, tag: 'vrdr' + Date.now().toString(36) + (++vrdMem.num), cave: cave, spot: spot, t: 0, fight: false, n: 0, dead: 0, gone: 0, away: 0, men: {}, fell: {}, tagged: [],
    foe: vrdFoe(v, day, vilEra(s), men.map(p => getFaction(p))) }
  vrdMem.run = run
  men.forEach(p => {
    p.tell(TR('vil.raid.warn', vilSietch(v), vrdName(run)).color('red'))
    p.tell(TR(cave ? 'vil.raid.out' : 'vil.raid.hold').color('yellow'))
    p.tell(opsWhere(p, spot))
  })
  return true
}
function vrdFight(s, run, men) {
  const v = run.v, n = opsRoom(s, run.dim, vrdCount(v, Math.max(1, men.length), run.cave)), list = VRD_TROOPS[run.foe], mate = VRD_SIDES[vilHouse(v)][1]
  opsSoldiers(s, run.dim, 'vrd').forEach(en => en.discard())
  run.fight = true
  run.t = 0
  for (let i = 0; i < n; i++) vrdSummon(s, run, list[i % list.length], 'foe', run.spot, run.cave ? 'hold' : 'attack', run.cave ? null : v)
  run.n = n
  const near = mate && !run.cave ? vrdGround(s, v, VRD.close, false, 0) : null
  if (near) for (let i = 0; i < VRD.mates; i++) vrdSummon(s, run, mate, 'mate', near, 'hold', null)
  men.forEach(p => {
    p.tell(TR('vil.raid.begin', n).color('red'))
    if (near) p.tell(TR('vil.raid.aid').color('aqua'))
  })
}
function vrdFree(s, run) {
  if (!landsBusy(s) && !cmpSiegeLive()) joueurs(s).filter(p => run.tagged.indexOf(String(p.uuid)) >= 0).forEach(p => p.removeTag('dune_front_fighter'))
}
// how: 'won', 'lost' or 'off'
function vrdEnd(s, run, how) {
  vrdMem.run = null
  opsSoldiers(s, run.dim, run.tag).forEach(en => en.discard())
  vrdFree(s, run)
  if (how == 'off') return
  const here = vrdMen(s, run.v), names = []
  playNote(s, 'raid|' + how + '|' + vilHouse(run.v))   // dune_playlog.js
  if (how == 'lost') {
    let v = vrdEdit(s, run.k, o => { o.rl = vrdTime(s); delete o.rw })
    if (v) joueurs(s).filter(p => run.men[String(p.uuid)]).forEach(p => { p.tell(TR('vil.raid.lost', vilSietch(v)).color('gray')); musicMoment(p, 'defeat') })
    return
  }
  // who stood there when it ended, or fought ten seconds of it and fell
  const won = joueurs(s).filter(p => here.some(q => q.uuid == p.uuid) || run.men[String(p.uuid)] >= 10)
  const v = vrdEdit(s, run.k, o => {
    won.forEach(p => { vilRaise(vilMan(o, String(p.uuid)), VRD.raise); names.push(String(p.username)) })
    if (names.length) o.rw = { by: names.slice(0, 3).join(', '), d: vilDay(s) }
  })
  if (!v) return
  const prize = vilLaw(v).prize || ['dune:literjon', VIL.prize.water]
  won.forEach(p => {
    p.tell(TR('vil.raid.won', vilSietch(v), vilOwn(v, String(p.uuid))).color('green'))
    p.give(Item.of(prize[0], Math.max(1, Math.floor(prize[1] / 4))))
    ledItem(p, prize[0], Math.max(1, Math.floor(prize[1] / 4)), 'villages_raids')
    musicMoment(p, 'victory')
  })
}
// who falls in the fight is carried back beside the leader, once: alone and far away, one death would lose the village
function vrdCarry(s, run) {
  const v = run.v
  joueurs(s).forEach(p => {
    const id = String(p.uuid)
    if (!p.isAlive() || run.fell[id] === undefined || run.fell[id] >= VRD.up || ++run.fell[id] < VRD.up) return   // the spaceport of the world comes first (dune_landing.js)
    if (p.isSpectator() || opsFar(p, v) <= VRD.field) return   // a bed in the village
    opsCmd(s, v.dim, `tp ${p.username} ${v.x + 0.5} ${v.y} ${v.z + 0.5}`)
    p.potionEffects.add('minecraft:resistance', VRD.guard, 2, false, true)
    p.tell(TR('vil.raid.carried', vilSietch(v)).color('aqua'))
  })
}
PlayerEvents.respawned(e => {
  const run = vrdMem.run || vesMem.run, id = String(e.player.uuid)
  if (run && run.fight && run.men[id] && run.fell[id] === undefined) run.fell[id] = 0
})
function vrdStep(s, run) {
  if (run.fight) vrdCarry(s, run)
  const v = run.v, men = vrdMen(s, v)
  run.t++
  if (!joueurs(s).length || !vilOn(s)) return vrdEnd(s, run, 'off')
  if (!run.fight) {
    if (!men.length && ++run.away >= VRD.gone) return vrdEnd(s, run, 'off')   // they left before anybody came
    if (run.t % 2 == 1 && run.t < 12) soundAt(s.getLevel(run.dim), v.x, v.y, v.z, 'minecraft:block.bell.use', 'neutral', 4, 0.8)
    if (run.t >= VRD.warn && men.length) vrdFight(s, run, men)
    return
  }
  men.forEach(p => {
    const id = String(p.uuid)
    p.addTag('dune_front_fighter')   // every time: the end of another fight takes it from everybody
    if (run.tagged.indexOf(id) < 0) run.tagged.push(id)
    run.men[id] = (run.men[id] || 0) + 1
  })
  run.away = men.length ? 0 : run.away + 1
  const foes = vrdFoes(s, run)
  if (!foes.length) {
    run.gone = opsLoaded(s, run.spot) ? run.gone + 1 : 0
    if (run.dead >= run.n || run.gone >= 5) return vrdEnd(s, run, 'won')
  } else run.gone = 0
  if (run.away >= VRD.gone) return vrdEnd(s, run, 'lost')
  if (run.t == VRD.last / 2) foes.forEach(en => en.potionEffects.add('minecraft:glowing', VRD.last * 20, 0, false, false))
  if (run.t >= VRD.last) return vrdEnd(s, run, foes.some(en => run.cave || Math.hypot(en.x - v.x, en.z - v.z) <= VRD.hold) ? 'lost' : 'won')
  men.forEach(p => p.setStatusMessage(TR('vil.raid.left', foes.length, VRD.last - run.t).color('red')))
}

// ---------- when ----------
function vrdLook(s) {
  const seen = {}
  if (VIL.raid > 0 && Number(s.getWorldData().getDifficulty().getId()) > 0 && !vrdBusy(s)) {
    let st = vilLoad(s), day = vilDay(s), era = vilEra(s)
    joueurs(s).forEach(p => {
      if (!p.isAlive() || p.isCreative() || p.isSpectator() || p.getTags().contains('dune_front_fighter') == true) return
      const v = vilNear(st, String(p.level.dimension), p.x, p.z, VRD.near), id = String(p.uuid)
      if (!v || seen[v.k] || VIL.held[vilKind(v)] || !vrdDue(v, day) || !vilAwake(v, era) || !vilGuest(p, v) || vilFighting(v.k)) return
      if (vilOwn(v, id) >= VIL.tiers[1] || v.chief == id) seen[v.k] = (vrdMem.looks[v.k] || 0) + 1
    })
    let k = Object.keys(seen).find(k => seen[k] >= VRD.looks)
    if (k) { delete seen[k]; let v = vilGet(st, k); vrdStart(s, v, vrdMen(s, v)) }
  }
  vrdMem.looks = seen
}
// for a test: at once, for the village where the operator stands
function vrdNow(s, p) {
  const v = vilNear(vilLoad(s), String(p.level.dimension), p.x, p.z, VRD.field)
  if (!v || vrdMem.run || vesMem.run || !vrdStart(s, v, vrdMen(s, v))) p.tell(TR('vil.raid.none').color('gray'))
}
ServerEvents.tick(e => {
  const s = e.server, n = s.getTickCount()
  try {
    if (vrdMem.run && n % 20 == 9) vrdStep(s, vrdMem.run)
    if (n % VRD.every == 151 && vilOn(s)) vrdLook(s)
  } catch (err) {
    console.error('[dune] the raid of a village stopped: ' + err)
    let run = vrdMem.run
    vrdMem.run = null
    if (run) {
      opsSoldiers(s, run.dim, run.tag).forEach(en => en.discard())
      vrdFree(s, run)
    }
  }
})
