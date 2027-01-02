// The great battle in the game: the field, the depot, the card, the soldiers, the guns, the charges, the orders.
// The rules are in dune_battle_engine.js (tools/test_battle.js): docs/LIVING_STORY.md 3.3 to 3.8 and 4.2.
// The figures of the engine are the battle and are saved; the soldiers in the world only show a part of them,
// never more than the single setting (/dune_front soldiers <n>, 120 by default, 40 for a modest host).
// Nothing is forceloaded and no explosion breaks a block: the guns are ours, not Create Big Cannons (which
// keeps its global setting): particles, then /damage on living things, on a field 250 blocks from any colony.

const BATTLE_SESSION = 'dbs' + Math.floor(Math.random() * 1e9) // an entity without it was left by a restart
const BATTLE_LATERAL = [-48, 0, 48]                  // left, centre, right
const BATTLE_LINE = [30, 55, 80, 105, 130]           // where a sector's fight is, from the depot, by line -2..2
const BATTLE_OURGUN = 15, BATTLE_THEIRGUN = 165, BATTLE_POSTU = 162
const BATTLE_SEE = 96, BATTLE_UNSEEN = 10, BATTLE_UNSEEN_NEAR = 48, BATTLE_KEEP = 24
const BATTLE_MUSTER = 30, BATTLE_DEPOT = 16
const BATTLE_GUN_WAIT = 15, BATTLE_PLANT = 8, BATTLE_DEFUSE = 5, BATTLE_FUSE = 20
const BATTLE_PRICE = 24, BATTLE_LEVY = 4, BATTLE_LOAN = 4 // a muster order; orders of a levy; spice fuel of a vehicle
const BATTLE_GROUPS = 3, BATTLE_RAIDS = 2
const BATTLE_SECTORS = ['left', 'centre', 'right', 'reserve']

// run: the battle under way; muster: its count down
const battleMem = { run: null, muster: null, clock: 0, marks: {}, opener: null, seen: {}, last: {}, gov: null, jobs: {}, guns: {}, shells: [], raid: null,
  ix: null, total: 0, summoning: false, site: { raw: '', it: null } }

// ---------- saved data ----------
const battleSaved = s => frontJson(s, 'dune_battle', { won: {}, ops: {}, due: {}, crowned: {}, levy: {} })
const battleKeep = (s, data) => frontKeep(s, 'dune_battle', data)
const battleDepot = s => frontJson(s, 'dune_battle_depot', { house: '', foe: '', stock: {}, raised: 0, free: 0, lines: null, day: -1, scouted: false })
const battleStore = (s, d) => frontKeep(s, 'dune_battle_depot', d)
// asked several times a second: read again only when the saved text changed
const battleSite = s => {
  const raw = String(s.persistentData.getString('dune_battle_site')), kept = battleMem.site
  if (raw != kept.raw) { kept.raw = raw; kept.it = raw == '' ? null : JSON.parse(raw) }
  return kept.it
}
const battleSaveRun = s => { s.persistentData.putString('dune_battle_run', battleMem.run ? JSON.stringify(battleMem.run) : '') }
const battleBusy = () => !!battleMem.run || !!battleMem.muster
const battleDiffN = s => ({ n: frontPlayerCount(s), diff: difficultyName(s) })

// ---------- the story gate ----------
// dune_acts.js: the last act of a House does not give the triumph before the great battle is won
function battleActHeld(s, p, h) {
  const data = battleSaved(s)
  if (s.persistentData.getBoolean('dune_front_off') || h == 'bene_gesserit' || data.won[h]) return false
  data.due[h] = true
  battleKeep(s, data)
  p.tell(TR('battle.act_held').color('gold'))
  dvTellraw(s, p, [dvButton('battle.button.card', 'aqua', '/dune_battle')])
  return true
}
// once a minute: operations won are counted, a triumph uses up the battle, the gauges stop at 95
function battleGate(s) {
  const st = warGet(s), data = battleSaved(s)
  Object.keys(data.won).forEach(h => {
    if (s.persistentData.getInt('dune_war_won_' + h) != (data.crowned[h] || 0)) { delete data.won[h]; delete data.crowned[h] }
  })
  const gate = s.persistentData.getBoolean('dune_front_off') ? [] : battleGated(frontJson(s, 'dune_front_seen', {}), st.day, data.won)
  if (String(gate) != String(st.gate || [])) { st.gate = gate; warPut(s, st) }
  battleKeep(s, data)
}
function battleCountOps(s) {
  const f = warGet(s).front
  if (!f || f.state != 'won') return
  const data = battleSaved(s)
  if (data.lastOp == f.id) return
  data.lastOp = f.id
  data.ops[f.house] = (data.ops[f.house] || 0) + 1
  battleKeep(s, data)
}

// ---------- the field ----------
// u: from the depot toward them; v: to the right
const battleAt = (site, u, v) => ({ x: Math.round(site.x + site.dx * u - site.dz * v), z: Math.round(site.z + site.dz * u + site.dx * v) })
const battleLoaded = (s, at) => frontLevel(s).isLoaded(new FrontPos(at.x, 64, at.z))
// ground that is not loaded says the bottom of the world: the height of the depot is the best guess then
const battleY = (s, at) => {
  const site = battleSite(s)
  return battleLoaded(s, at) || !site || site.y === null ? frontHigh(frontLevel(s), at.x, at.z) : site.y
}
// the points of a field that must be far from any colony
const battlePoints = site => [[0, 0], [90, -60], [90, 60], [180, -60], [180, 60], [90, 0]].map(q => battleAt(site, q[0], q[1]))
// a colony may be founded on the field after it was chosen
const battleClear = (s, site) => {
  const colonies = frontColonies(s)
  return battlePoints(site).every(q => frontClear(colonies, q.x, q.z))
}
const battleFront = (site, b, i, shift) => battleAt(site, BATTLE_LINE[b.sectors[i].line + 2] + (shift || 0), BATTLE_LATERAL[i])

// 300 to 600 blocks from the colony of a sworn player or the spaceport, 250 from any colony and from the front
function battlePlace(s) {
  const level = frontLevel(s), colonies = frontColonies(s), other = frontSite(s)
  const sworn = joueurs(s).filter(p => getFaction(p)).map(frontId)
  const home = colonies.filter(c => sworn.indexOf(c.owner) >= 0)[0]
  const from = home ? { x: home.x, z: home.z } : duneOrigin(s)
  if (other) colonies.push({ x: other.x, z: other.z }, { x: other.x + other.dx * FRONT_CAMP, z: other.z + other.dz * FRONT_CAMP })
  const clear = (x, z) => frontClear(colonies, x, z)
  const sides = [[1, 0], [0, 1], [-1, 0], [0, -1]]
  let found = null
  for (let i = 0; i < 120 && !found; i++) {
    let a = Math.random() * Math.PI * 2, d = 320 + Math.random() * 280
    let site = { x: Math.floor(from.x + Math.cos(a) * d), z: Math.floor(from.z + Math.sin(a) * d), y: null }
    let side = sides[i % 4]
    site.dx = side[0]
    site.dz = side[1]
    let points = battlePoints(site)
    if (points.every(q => clear(q.x, q.z) && (i >= 90 || frontErg(level, q.x, q.z)))) found = site
  }
  if (found) frontKeep(s, 'dune_battle_site', found)
  return found
}
function battleBuildDepot(s, site) {
  const level = frontLevel(s)
  if (!battleLoaded(s, site)) return
  if (site.y !== null) {
    if (String(level.getBlock(site.x, site.y, site.z).id) == 'minecraft:barrel') return
  } else site.y = frontHigh(level, site.x, site.z)
  frontRun(s, `setblock ${site.x} ${site.y} ${site.z} minecraft:barrel[facing=up]{CustomName:'${TJ('battle.depot', 'gold')}'}`)
  const l = battleAt(site, 0, 3), ly = battleY(s, l)
  for (let i = 0; i < 4; i++) frontRun(s, `setblock ${l.x} ${ly + i} ${l.z} minecraft:dark_oak_fence keep`)
  frontRun(s, `setblock ${l.x} ${ly + 4} ${l.z} minecraft:lantern keep`)
  site.post = [l.x, ly, l.z]
  frontKeep(s, 'dune_battle_site', site)
}
// The field is no longer free: what the depot holds goes to the player who is there, the depot goes elsewhere.
// The goods already taken in are figures (dune_battle_depot): they follow.
function battleMove(s, p) {
  const site = battleSite(s)
  if (site.y !== null && battleLoaded(s, site)) {
    battleIntake(s)
  }
  s.persistentData.putString('dune_battle_site', '')
  depotLeave(s, site, p) // dune_depots.js
  const d = battleDepot(s)
  d.lines = null
  d.scouted = false
  battleStore(s, d)
  const found = battlePlace(s)
  s.tell(TR(found ? 'battle.moved' : 'battle.no_field').color('red'))
}

// ---------- the guns: two blocks, placed only in air, removed only if still ours ----------
function battleGunBlocks(s, site, theirs, i, want) {
  const t = battleScale((battleMem.run || { b: { n: 1 } }).b.n)
  const at = battleAt(site, theirs ? BATTLE_THEIRGUN : BATTLE_OURGUN, Math.round((i - (t.guns - 1) / 2) * 24))
  const key = (theirs ? 't' : 'o') + i
  if (!battleLoaded(s, at)) return null
  if (battleMem.guns[key] === undefined) battleMem.guns[key] = { x: at.x, z: at.z, y: battleY(s, at), up: false }
  const gun = battleMem.guns[key]
  if (want == gun.up) return gun
  const face = site.dx == 1 ? 'east' : site.dx == -1 ? 'west' : site.dz == 1 ? 'south' : 'north'
  const back = { east: 'west', west: 'east', south: 'north', north: 'south' }
  const blocks = ['minecraft:polished_blackstone_wall', `minecraft:dispenser[facing=${theirs ? back[face] : face}]`]
  blocks.forEach((block, k) => frontRun(s, want ? `setblock ${gun.x} ${gun.y + k} ${gun.z} ${block} keep` :
    `execute if block ${gun.x} ${gun.y + k} ${gun.z} ${block.split('[')[0]} run setblock ${gun.x} ${gun.y + k} ${gun.z} minecraft:air`))
  gun.up = want
  const run = battleMem.run
  if (run) { if (want) run.blocks[key] = [gun.x, gun.y, gun.z, theirs ? 1 : 0]; else delete run.blocks[key] }
  return gun
}
function battleSyncGuns(s) {
  const run = battleMem.run, b = run.b, site = battleSite(s), t = battleScale(b.n)
  for (let i = 0; i < t.guns; i++) {
    battleGunBlocks(s, site, false, i, i < b.guns)
  }
  let left = b.foeGuns
  for (let i = 0; i < t.guns; i++) {
    let up = run.downed.indexOf(i) < 0 && left > 0
    if (up) left--
    battleGunBlocks(s, site, true, i, up)
  }
}
// blocks left by a battle, also after a restart, once their ground is loaded
function battleDropBlocks(s) {
  const data = battleSaved(s), left = data.blocks || {}
  let changed = false
  Object.keys(left).forEach(k => {
    let g = left[k]
    if (!battleLoaded(s, { x: g[0], z: g[2] })) return
    let kinds = ['minecraft:polished_blackstone_wall', 'minecraft:dispenser']
    kinds.forEach((block, i) => frontRun(s, `execute if block ${g[0]} ${g[1] + i} ${g[2]} ${block} run setblock ${g[0]} ${g[1] + i} ${g[2]} minecraft:air`))
    delete left[k]
    changed = true
  })
  if (changed) { data.blocks = left; battleKeep(s, data) }
}

// ---------- shells and charges: damage only, never a block ----------
// shells and charges go off on the field only: it was chosen 250 blocks from any colony
const battleOnField = (site, x, z) => {
  const u = (x - site.x) * site.dx + (z - site.z) * site.dz, v = -(x - site.x) * site.dz + (z - site.z) * site.dx
  return u >= -10 && u <= 185 && Math.abs(v) <= 80
}
const battleHit = (s, at, radius, amount, spare) => frontRun(s, `execute as @e[x=${at.x},y=${at.y},z=${at.z},distance=..${radius},` +
  `type=!minecraft:item,type=!minecraft:item_frame,type=!minecraft:glow_item_frame,type=!minecraft:painting,type=!minecraft:armor_stand,type=!minecraft:minecart,type=!minecraft:chest_minecart,type=!minecraft:hopper_minecart,type=!minecraft:chest_boat,` +
  `type=!dune_vehicles:sandbike,type=!dune_vehicles:buggy,type=!dune_vehicles:ornithopter,type=!dune_vehicles:groundcar,type=!dune_vehicles:suspensor_sled,type=!dune_vehicles:suspensor_scarab,type=!dune_vehicles:suspensor_shuttle,type=!dune_vehicles:suspensor_spotter,type=!dune_vehicles:royal_cart] at @s ` +
  `unless entity @s[tag=${spare || 'dune_battle_boss'}] run damage @s ${amount} minecraft:explosion`)
const battleBoom = (s, at, size) => {
  frontRun(s, `particle minecraft:explosion_emitter ${at.x} ${at.y + 1} ${at.z} ${size} 0 ${size} 0 3 force`)
  soundAt(frontLevel(s), at.x, at.y, at.z, 'minecraft:entity.generic.explode', 'hostile', 4, 0.8)
}
function battleSilenced(s, i) {
  if (battleMem.run.downed.indexOf(i) >= 0 || !battleSilence(battleMem.run.b)) return false
  battleMem.run.downed.push(i)
  s.tell(TR('battle.gun.silenced').color('green'))
  return true
}
// a red mark for 3 seconds, then the blow. who: 'ours' or 'theirs' or the id of a gunner
function battleShell(s, at, who) {
  if (!battleLoaded(s, at)) return
  battleMem.shells.push({ at: { x: at.x, y: battleY(s, at), z: at.z }, t: 3, who: who })
}
function battleShells(s) {
  const run = battleMem.run, b = run.b, site = battleSite(s)
  battleMem.shells = battleMem.shells.filter(sh => {
    let at = sh.at
    if (--sh.t > 0) {
      frontRun(s, `particle minecraft:dust{color:[1.0,0.1,0.1],scale:3.0} ${at.x} ${at.y + 0.4} ${at.z} 2 0.2 2 0 80 force`)
      return true
    }
    battleBoom(s, at, 1)
    let near = sh.who == 'theirs' || sh.who == 'ours' ? [] :
      battleMem.ix.all.filter(r => !r.ours && !r.boss && r.en.isAlive() && Math.hypot(r.en.x - at.x, r.en.z - at.z) <= 4)
    battleHit(s, at, 4, 9, sh.who == 'theirs' ? 'dune_battle_theirs' : 'dune_battle_boss')
    if (sh.who == 'theirs' || sh.who == 'ours') return false
    s.scheduleInTicks(2, () => {
      if (battleMem.run === run) near.forEach(r => { if (!r.en.isAlive()) battleKill(b, battleSectorAt(site, at)) })
    })
    // a shell on their gun silences it
    for (let i = 0; i < battleScale(b.n).guns; i++) {
      let gun = battleMem.guns['t' + i]
      if (gun && gun.up && Math.hypot(gun.x - at.x, gun.z - at.z) <= 6 && battleSilenced(s, i)) break
    }
    battleRaidHit(s, at, 5)
    return false
  })
}
const battleSectorAt = (site, at) => {
  const v = -(at.x - site.x) * site.dz + (at.z - site.z) * site.dx
  return v < -24 ? 0 : v > 24 ? 2 : 1
}

// A charge planted by a player and never blown is given back: the battle stopped, or the server.
// Somebody absent or dead gets it later.
function battleOwe(s, id, n) {
  const data = battleSaved(s)
  data.owed = data.owed || {}
  data.owed[id] = (data.owed[id] || 0) + n
  battleKeep(s, data)
}
function battlePay(s) {
  const data = battleSaved(s), owed = data.owed || {}
  let paid = false
  Object.keys(owed).forEach(id => {
    let p = frontOnline(s, id)
    if (!p || !p.isAlive()) return
    p.give(Item.of('dune:front_charge', owed[id]))
    delete owed[id]
    paid = true
  })
  if (paid) battleKeep(s, data)
}
function battleGiveBack(s, run) {
  run.fuses.forEach(f => { if (f.by) battleOwe(s, f.by, 1) })
  run.fuses = []
  battlePay(s)
}

// a charge on a gun, a vehicle or the ground: 8 s to plant, 20 s of fuse seen and heard by both camps
function battleCharges(s) {
  const run = battleMem.run, b = run.b
  Object.keys(battleMem.jobs).forEach(id => {
    let job = battleMem.jobs[id], p = frontOnline(s, id)
    let lacks = job.kind == 'plant' && p && !dvCount(p, 'dune:front_charge')
    if (!p || !p.isAlive() || lacks || frontFar(p, job.x, job.z) > 4) {
      if (p) p.tell(TR('battle.plant.stopped').color('red'))
      delete battleMem.jobs[id]
      return
    }
    let need = job.kind == 'plant' ? BATTLE_PLANT : BATTLE_DEFUSE
    job.t++
    s.runCommandSilent(`title ${p.username} actionbar ${TJ('battle.' + job.kind, 'gold', String(Math.max(0, need - job.t)))}`)
    soundAt(frontLevel(s), job.x, job.y, job.z, 'minecraft:block.note_block.hat', 'block', 2, 1.5)
    if (job.t < need) return
    delete battleMem.jobs[id]
    if (job.kind == 'plant') {
      dvTake(p, 'dune:front_charge', 1)
      run.fuses.push({ x: job.x, y: job.y, z: job.z, t: BATTLE_FUSE, theirs: false, by: id })
      battleSaveRun(s)
    } else {
      let found = run.fuses.filter(f => f.theirs && Math.hypot(f.x - job.x, f.z - job.z) <= 3)[0]
      if (!found) return
      run.fuses = run.fuses.filter(f => f !== found)
      if (battleDefuse(b, found.at)) s.tell(TR('battle.defused', p.username).color('green'))
    }
  })
  let blown = false
  run.fuses = run.fuses.filter(f => {
    f.t--
    let loud = f.t < 6 ? 2 : 1.4
    frontRun(s, `particle minecraft:smoke ${f.x} ${f.y + 1.2} ${f.z} 0.2 0.3 0.2 0.02 20 force`)
    frontRun(s, `particle minecraft:dust{color:[1.0,0.6,0.0],scale:2.0} ${f.x} ${f.y + 1.5} ${f.z} 0.1 0.1 0.1 0 10 force`)
    soundAt(frontLevel(s), f.x, f.y, f.z, 'minecraft:block.note_block.bit', 'hostile', 3, loud)
    if (f.t > 0) return true
    battleBoom(s, f, 1)
    battleHit(s, f, 5, 14)
    // their charge on our gun: the engine breaks it at its own time
    if (!f.theirs) {
      for (let i = 0; i < battleScale(b.n).guns; i++) {
        let gun = battleMem.guns['t' + i]
        if (gun && gun.up && Math.hypot(gun.x - f.x, gun.z - f.z) <= 5) battleSilenced(s, i)
      }
      battleRaidHit(s, f, 5)
      blown = true
    }
    return false
  })
  if (blown) battleSaveRun(s)                   // or a restart would give it back
  // their sappers: BATTLE_ALERT seconds before the charge blows, it is seen on one of our guns. When that gun is not
  // in the world yet, the alert waits for it.
  if (b.charges.length && b.charges[0] - b.t <= BATTLE_ALERT && run.shownCharge != b.charges[0]) {
    let gun = battleMem.guns['o' + Math.max(0, b.guns - 1)]
    if (gun && gun.up) {
      run.shownCharge = b.charges[0]
      run.fuses.push({ x: gun.x, y: gun.y, z: gun.z, t: battleClamp(b.charges[0] - b.t, 3, BATTLE_ALERT), theirs: true, at: b.charges[0] })
      s.tell(TR('battle.sapper', gun.x, gun.z, Math.max(3, b.charges[0] - b.t)).color('red'))
    }
  }
}

// ---------- the soldiers ----------
// One walk through the entities of the planet a second, not one for each question. What it finds:
// all: our soldiers and theirs { en, ours, sec, co, raid, boss, mine }; car, loan: vehicles; others: the soldiers of
// the front, the missions, the convoys and the outposts, who count in the same limit; foes: the enemies among them.
function battleScan(s) {
  const ix = { all: [], car: [], loan: [], others: 0, foes: [] }
  frontLevel(s).getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.isEmpty() || !en.isAlive()) return
    if (tags.contains('dune_battle')) {
      let r = { en: en, ours: tags.contains('dune_battle_ours'), sec: -1, co: 0, raid: tags.contains('dune_battle_raid'),
        boss: tags.contains('dune_battle_boss'), mine: tags.contains(BATTLE_SESSION) }
      tags.forEach(t => {
        let tag = String(t)
        if (tag.indexOf('sec') == 0) r.sec = Number(tag.substring(3))
        else if (tag.indexOf('dbc') == 0) r.co = Number(tag.substring(3))
      })
      ix.all.push(r)
    } else if (tags.contains('dune_front') || tags.contains('dop') || tags.contains('dune_field') || tags.contains('drd') || tags.contains('dco')) {
      ix.others++
      if (followIsFoe(tags)) ix.foes.push(en) // dune_follow.js
    }
    else if (tags.contains('dune_battle_car')) ix.car.push({ en: en, mine: tags.contains(BATTLE_SESSION) })
    else if (tags.contains('dune_battle_loan')) ix.loan.push(en)
  })
  battleMem.ix = ix
  return ix
}
// takes some soldiers of the last walk out of the world and out of its list
function battleDiscard(some) {
  some.forEach(r => { r.en.discard(); r.gone = true })
  battleMem.ix.all = battleMem.ix.all.filter(r => !r.gone)
}
// everything of ours goes, but the vehicles on loan
function battleSweep(s) {
  const ix = battleScan(s)
  battleRaidOff(s)
  battleDiscard(ix.all)
  ix.car.forEach(r => r.en.discard())
}
const battleTagged = (en, prefix) => {
  let out = -1
  en.getTags().forEach(t => { if (String(t).indexOf(prefix) == 0) out = Number(String(t).substring(prefix.length)) })
  return out
}
// Soldiers and the raid buggy come in by our own summons only. One that comes back with its ground was left behind
// (by a restart, by a battle that is over, by a walk out of sight): it is not in the figures of the moment.
Array.from(['dune_creatures:atreides_trooper', 'dune_creatures:harkonnen_trooper', 'dune_creatures:harkonnen_rifleman',
  'dune_creatures:harkonnen_overseer', 'dune_creatures:corrino_trooper', 'dune_creatures:sardaukar', 'dune_creatures:fremen_warrior',
  'dune_creatures:fremen_rifleman', 'dune_creatures:smuggler_trooper', 'dune_creatures:brigand',
  'dune_creatures:brigand_rifleman', 'dune_vehicles:buggy']).forEach(type => {
  EntityEvents.spawned(type, e => {
    if (battleMem.summoning) return
    const tags = e.entity.getTags()
    if (tags.contains('dune_battle') || tags.contains('dune_battle_car')) e.cancel()
  })
})
const battleSummonRun = (s, cmd) => {
  battleMem.summoning = true
  try { frontRun(s, cmd) } finally { battleMem.summoning = false }
}
const battleNearest = (players, x, z) => players.reduce((d, p) => Math.min(d, frontFar(p, x, z)), 1e9)

function battleSummon(s, troop, side, sector, company, at, to, order, extra, tags) {
  const x = Math.floor(at.x + Math.random() * 5 - 2), z = Math.floor(at.z + Math.random() * 5 - 2)
  if (!battleLoaded(s, { x: x, z: z })) return
  const y = battleY(s, { x: x, z: z }), ty = battleY(s, to)
  // they leave nothing: thousands fall in a battle that nobody pays for
  battleSummonRun(s, `summon dune_creatures:${troop} ${x + 0.5} ${y} ${z + 0.5} {Tags:["dune_battle","dune_battle_${side}","${BATTLE_SESSION}",` +
    `"sec${sector}","dbc${company}"${tags || ''}],DuneSide:"${side}",DuneGroup:"b${company}",DuneOrder:"${order}",` +
    `DunePost:[I;${to.x},${ty},${to.z}],PersistenceRequired:1b,HandDropChances:[0.0f,0.0f],DeathLootTable:"minecraft:empty"${extra || ''}}`)
}
// enter from behind, never within 48 blocks of a player
function battleEntry(site, b, i, theirs, players) {
  const u = BATTLE_LINE[b.sectors[i].line + 2]
  for (let back = 25; back <= 85; back += 20) {
    let at = battleAt(site, theirs ? u + back : u - back, BATTLE_LATERAL[i])
    if (battleNearest(players, at.x, at.z) >= BATTLE_UNSEEN_NEAR) return at
  }
  return null
}

function battleSector(r, i) {
  if (r.sec == i) return
  r.en.removeTag('sec' + r.sec)
  r.en.addTag('sec' + i)
  r.sec = i
}
// after a change of phase, of line or of sector: the soldiers already in the world get their new post
function battleRepost(s) {
  const b = battleMem.run.b, site = battleSite(s)
  const out = []
  battleMem.ix.all.forEach(r => {
    if (r.boss || r.raid || !r.en.isAlive()) return
    let en = r.en, c = b.companies.filter(x => x.id == r.co)[0], i = c ? c.sector : r.sec
    if (c && c.order == 'follow') return
    if (i < 0 || i >= BATTLE_RESERVE) { out.push(r); return }
    battleSector(r, i)
    let order = c ? (c.order == 'attack' ? 'attack' : 'hold') : 'attack'
    let to = battleFront(site, b, i, c ? (order == 'attack' ? 12 : -8) : -6)
    en.frontOrder(order, to.x, battleY(s, to), to.z, '')
  })
  battleDiscard(out)
}

// What the world shows follows the figures, within the limit
function battleShow(s) {
  const run = battleMem.run, b = run.b, site = battleSite(s), players = joueurs(s), g = battleMem.gov
  const chief = b.boss && b.hp > 0 ? 1 : 0       // the commander has his place in the limit
  const hard = Math.max(0, battleCap(s.persistentData.getInt('dune_front_soldiers')) - battleMem.ix.others - chief)
  const limit = Math.min(hard, Math.max(0, g.limit - chief))
  const seen = [0, 1, 2].map(i => {
    let at = battleFront(site, b, i)
    if (battleNearest(players, at.x, at.z) <= BATTLE_SEE && battleLoaded(s, at)) battleMem.seen[i] = battleMem.clock
    return battleMem.seen[i] !== undefined && battleMem.clock - battleMem.seen[i] < BATTLE_UNSEEN
  })
  const want = battleSplit(b, seen, limit)
  const all = battleMem.ix.all.filter(r => !r.boss && !r.raid && r.en.isAlive())
  all.forEach(r => { r.near = battleNearest(players, r.en.x, r.en.z); r.follows = battleFollows(b, r.co) })
  const followers = all.filter(r => r.follows), posted = all.filter(r => !r.follows)
  const farFirst = (x, y) => y.near - x.near
  let total = all.length + battleMem.ix.all.filter(r => r.raid && r.en.isAlive()).length
  // too many: first the ones farthest from the players
  let extra = []
  for (let i = 0; i < 3; i++) [true, false].forEach(ours => {
    let here = posted.filter(r => r.sec == i && r.ours == ours)
    let surplus = here.length - (ours ? want[i].ours : want[i].foe)
    if (surplus > (seen[i] ? 2 : 0)) extra = extra.concat(here.sort(farFirst).slice(0, surplus))
  })
  battleDiscard(extra)
  total -= extra.length
  if (total > limit) {
    // a slow server spares those close to a player, the setting of the host spares nobody
    let must = total - hard, out = all.filter(r => !r.gone).sort(farFirst).slice(0, total - limit)
      .filter((r, k) => k < must || r.near > BATTLE_KEEP || limit == 0)
    battleDiscard(out)
    total -= out.length
  }
  battleMem.total = total + chief
  if (g.wait && run.shown) return
  // reinforcements take the place of the fallen, a few at a time
  let budget = run.shown ? 6 : 12
  const count = {}
  all.forEach(r => { if (!r.gone && r.ours) count[r.co] = (count[r.co] || 0) + 1 })
  const spawn = (i, side) => {
    let at = battleEntry(site, b, i, side == 'theirs', players)
    if (!at || !battleLoaded(s, at) || total >= limit) return false
    if (side == 'theirs') {
      let kinds = FRONT_FOES[b.foe]
      battleSummon(s, kinds[Math.floor(Math.random() * kinds.length)], side, i, 0, at, battleFront(site, b, i, -6), 'attack')
    } else {
      let companies = b.companies.filter(c => c.sector == i && c.n > 0 && c.order != 'follow')
      let c = companies.sort((x, y) => (count[x.id] || 0) - (count[y.id] || 0))[0]
      if (!c) return false
      count[c.id] = (count[c.id] || 0) + 1
      let kinds = FRONT_SQUADS[b.house]
      battleSummon(s, kinds[c.id % kinds.length], side, i, c.id, at, battleFront(site, b, i, c.order == 'attack' ? 12 : -8),
        c.order == 'attack' ? 'attack' : 'hold')
    }
    total++
    budget--
    return true
  }
  for (let i = 0; i < 3; i++) ['ours', 'theirs'].forEach(side => {
    let have = posted.filter(r => !r.gone && r.sec == i && r.ours == (side == 'ours')).length
    let need = (side == 'ours' ? want[i].ours : want[i].foe) - have
    while (need-- > 0 && budget > 0 && spawn(i, side)) continue
  })
  // companies that follow a player: a soldier follows within 32 blocks only (dune-creatures), so they come in
  // behind the leader, and one left behind is taken out to come back
  const foes = battleMem.ix.all.filter(r => !r.ours && !r.gone && r.en.isAlive()).map(r => r.en).concat(battleMem.ix.foes)
  b.companies.filter(c => c.order == 'follow').forEach(c => {
    let p = frontOnline(s, c.owner)
    if (!p || String(p.level.dimension) != FRONT_DIM) return
    let have = 0
    let lost = [], men = []
    followers.filter(r => r.co == c.id && !r.gone).forEach(r => {
      let en = r.en, far = frontFar(p, en.x, en.z)
      if (have >= c.n || (far > 40 && r.near > BATTLE_KEEP)) { lost.push(r); return }
      have++
      men.push(en)
    })
    followHelp(s, p, men, foes) // dune_follow.js: the order again, and those blocked by the ground
    battleDiscard(lost)
    total -= lost.length
    let back = { x: Math.round(p.x - site.dx * 26), z: Math.round(p.z - site.dz * 26) }
    let near = { x: Math.round(p.x), z: Math.round(p.z) }
    let kinds = FRONT_SQUADS[b.house]
    for (let k = have; k < c.n && budget > 0 && total < limit && battleLoaded(s, back); k++) {
      battleSummon(s, kinds[k % kinds.length], 'ours', 3, c.id, back, near, 'follow')
      total++
      budget--
    }
  })
  battleMem.total = total + chief
  run.shown = true
}
const battleFollows = (b, id) => b.companies.some(c => c.id == id && c.order == 'follow')

// their commander: a real soldier while someone is near, the figures otherwise
function battleBoss(s) {
  const run = battleMem.run, b = run.b, site = battleSite(s), at = battleAt(site, BATTLE_POSTU, 0)
  if (!b.boss) return
  const chiefs = battleMem.ix.all.filter(r => r.boss && r.en.isAlive()), mob = chiefs.length ? chiefs[0].en : null
  if (chiefs.length > 1) battleDiscard(chiefs.slice(1))
  const size = Math.min(1024, b.hpMax), ratio = size / b.hpMax
  if (mob) {
    let hp = mob.getHealth()
    if (run.bossHp !== null && hp < run.bossHp - 0.5) battleHurt(b, (run.bossHp - hp) / ratio)
    if (b.hp <= 0) { mob.discard(); run.boss = false; return }
    run.bossHp = Math.max(1, b.hp * ratio)
    mob.setHealth(run.bossHp)
    return
  }
  run.bossHp = null
  // gone while somebody was there: killed
  if (run.boss && battleMem.bossDead) b.hp = 0
  run.boss = false
  battleMem.bossDead = false
  const players = joueurs(s)
  if (b.hp > 0 && battleNearest(players, at.x, at.z) <= BATTLE_SEE && battleLoaded(s, at)) {
    run.bossHp = Math.max(1, b.hp * ratio)
    battleSummon(s, FRONT_CHIEFS[b.foe], 'theirs', 1, 0, at, at, 'hold', `,Health:${run.bossHp}f,CustomName:'${TJ('battle.commander', 'red')}',` +
      `attributes:[{id:"minecraft:generic.max_health",base:${size}d},{id:"minecraft:generic.scale",base:1.2d}]`, ',"dune_battle_boss"')
    run.boss = true
  }
}

// ---------- vehicles (dune-vehicles): ours on loan against spice fuel, theirs raid a sector ----------
function battleLend(s, d) {
  const site = battleSite(s)
  Array.from(['buggy', 'sandbike']).forEach((kind, i) => {
    let at = battleAt(site, -6, i ? 8 : -8)
    if ((d.stock.fuel || 0) < BATTLE_LOAN || !battleLoaded(s, at)) return
    d.stock.fuel -= BATTLE_LOAN
    frontRun(s, `summon dune_vehicles:${kind} ${at.x + 0.5} ${battleY(s, at)} ${at.z + 0.5} {Fuel:12000,Invulnerable:1b,Tags:["dune_battle_loan","${BATTLE_SESSION}"]}`)
  })
}
// A loaned vehicle leaves when the battle is over, as soon as it is seen: it never becomes an item (dune-vehicles packs
// up a vehicle that can be hurt), and what its trunk holds stays on the ground.
function battleTakeBack(s) {
  if (battleMem.run) return
  battleMem.ix.loan.forEach(en => {
    let nbt = en.nbt, x = en.x, y = en.y, z = en.z, list = nbt && nbt.contains('Trunk') ? nbt.getList('Trunk', 10) : null
    en.ejectPassengers()
    en.discard()
    if (list) for (let i = 0; i < list.size(); i++) frontRun(s, `summon minecraft:item ${x} ${y + 0.5} ${z} {Item:${list.getCompound(i)}}`)
  })
  battleMem.ix.loan = []
}
function battleRaidStart(s) {
  const run = battleMem.run, b = run.b, site = battleSite(s)
  if (battleMem.raid || run.raids >= BATTLE_RAIDS || (b.phase != 'assault' && b.phase != 'counter') || battleMem.gov.wait) return
  if (run.raidAt === undefined || b.t < run.raidAt) { if (run.raidAt === undefined) run.raidAt = 660; return }
  const i = Math.floor(Math.random() * 3), from = battleEntry(site, b, i, true, joueurs(s))
  if (!from || !battleLoaded(s, from) || battleMem.seen[i] === undefined || battleMem.clock - battleMem.seen[i] >= BATTLE_UNSEEN) return
  // battleShow ran just before: what it brought in counts too
  if (battleMem.total + battleMem.ix.others + 2 > battleMem.gov.limit) return
  run.raids++
  run.raidAt = b.t + 420
  battleSummonRun(s, `summon dune_vehicles:buggy ${from.x + 0.5} ${battleY(s, from)} ${from.z + 0.5} {Invulnerable:1b,Tags:["dune_battle_car","${BATTLE_SESSION}"]}`)
  const kinds = FRONT_FOES[b.foe]
  for (let k = 0; k < 2; k++) battleSummon(s, kinds[k % kinds.length], 'theirs', i, 0, from, battleFront(site, b, i, -10), 'attack', '', ',"dune_battle_raid"')
  const ix = battleScan(s), car = ix.car.filter(r => r.mine)[0]
  if (!car) { battleRaidOff(s); return }
  battleMem.raid = { sector: i, x: from.x + 0.5, z: from.z + 0.5, car: car.en }
  ix.all.forEach(r => { if (r.raid && r.mine) r.en.startRiding(car.en, true) })
  s.tell(TR('battle.raid', TR('battle.sector.' + BATTLE_SECTORS[i])).color('red'))
}
const battleCar = () => battleMem.raid && battleMem.raid.car.isAlive() ? battleMem.raid.car : null
function battleRaidOff(s) {
  if (battleMem.ix) battleMem.ix.all.forEach(r => {
    if (!r.raid) return
    r.raid = false
    r.en.stopRiding()
    r.en.removeTag('dune_battle_raid')
  })
  const car = battleCar()
  if (car) car.discard()
  battleMem.raid = null
}
function battleRaidHit(s, at, radius) {
  const car = battleCar()
  if (!car || Math.hypot(car.x - at.x, car.z - at.z) > radius) return false
  battleBoom(s, { x: Math.floor(car.x), y: Math.floor(car.y), z: Math.floor(car.z) }, 1)
  battleRaidOff(s)
  s.tell(TR('battle.raid.stopped').color('green'))
  return true
}
// no NPC drives a vehicle in dune-vehicles: it is moved by hand, every other tick, on the ground
function battleRaidMove(s) {
  const run = battleMem.run, raid = battleMem.raid
  if (!run || !raid) return
  const car = battleCar()
  if (!car) { battleRaidOff(s); return }
  const to = battleFront(battleSite(s), run.b, raid.sector, -10)
  const dx = to.x - raid.x, dz = to.z - raid.z, d = Math.hypot(dx, dz)
  if (d < 4) {
    battleLoss(run.b, raid.sector, 'ours', 3)
    battleRaidOff(s)
    return
  }
  raid.x += dx / d * 0.55
  raid.z += dz / d * 0.55
  const at = { x: Math.floor(raid.x), z: Math.floor(raid.z) }
  if (!battleLoaded(s, at)) { battleRaidOff(s); return }
  car.setPositionAndRotation(raid.x, battleY(s, at), raid.z, Math.atan2(-dx, dz) * 180 / Math.PI, 0)
}

// ---------- the depot ----------
function battleIntake(s) {
  const site = battleSite(s)
  if (!site || site.idle || site.y === null || !battleLoaded(s, site)) return
  const level = frontLevel(s), block = level.getBlock(site.x, site.y, site.z)
  if (String(block.id) != 'minecraft:barrel') return
  const box = block.entity, run = battleMem.run, d = battleDepot(s), n = battleDiffN(s)
  const need = battleNeeds(run ? run.b.n : n.n, run ? run.b.diff : n.diff)
  const stock = run ? run.b.stock : d.stock
  const items = { fuel: 'dunemm:spice_fuel' }
  Object.keys(FRONT_NEEDS).filter(k => FRONT_NEEDS[k].base).forEach(k => { items[k] = FRONT_NEEDS[k].item })
  let changed = false
  for (let i = 0; i < box.getContainerSize(); i++) {
    let stack = box.getItem(i)
    if (stack.isEmpty()) continue
    let key = Object.keys(items).filter(k => items[k] == String(stack.id))[0]
    if (!key) continue
    let take = Math.min(stack.getCount(), need[key] - (stock[key] || 0))
    if (take <= 0) continue
    stock[key] = (stock[key] || 0) + take
    box.removeItem(i, take)
    changed = true
  }
  if (!changed) return
  box.setChanged()
  if (run) battleSaveRun(s)
  else battleStore(s, d)
  const p = battleMem.opener && frontOnline(s, battleMem.opener)
  if (p) s.runCommandSilent(`title ${p.username} actionbar ${TJ('battle.taken', 'green')}`)
}
// a muster order handed in at the depot: 3 soldiers more; in battle they join the reserve
function battleEnlist(s, p, item) {
  const run = battleMem.run, d = run ? null : battleChoose(s, p), house = run ? run.b.house : d ? d.house : ''
  const kind = String(item.id).replace('dune:muster_', '')
  if (!house) return
  if (kind != 'mercenary' && kind != house) { p.tell(TR('front.wrong_order', TR('house.' + kind)).color('red')); return }
  const t = battleScale(run ? run.b.n : battleDiffN(s).n), raised = run ? run.b.raised : d.raised
  if (raised >= t.raise) { p.tell(TR('battle.army.full').color('red')); return }
  item.count--
  const add = Math.min(3, t.raise - raised)
  if (run) {
    battleRaise(run.b, add)
    battleSaveRun(s)
  } else {
    d.raised += add
    battleStore(s, d)
  }
  p.tell(TR('battle.enlisted', raised + add, t.raise).color('green'))
}

// ---------- before the battle ----------
// the House of the player, and its strongest foe
function battleChoose(s, p) {
  const st = warGet(s), h = getFaction(p)
  if (!h || h == 'bene_gesserit') { p.tell(TR('battle.no_house').color('red')); return null }
  const d = battleDepot(s)
  if (d.house == h) return d
  const prepared = d.raised > 0 || Object.keys(d.stock).length > 0
  if (d.house && (battleBusy() || (prepared && joueurs(s).some(q => getFaction(q) == d.house)))) { p.tell(TR('battle.other', TR('house.' + d.house)).color('red')); return null }
  const foe = warFoes(st, h).filter(k => k != 'bene_gesserit').sort((a, b) => st.aim[b] - st.aim[a])[0]
  if (!foe) return null
  d.house = h
  d.foe = foe
  d.scouted = false
  d.raised = 0
  d.free = 0
  d.lines = null
  battleStore(s, d)
  return d
}
const battleReady = (s, h) => {
  const data = battleSaved(s)
  return (data.ops[h] || 0) >= battleScale(battleDiffN(s).n).ops || data.open == h
}
// the battle as it would start now
function battlePlan(s, d, fighters) {
  const st = warGet(s), n = battleDiffN(s)
  return battleNew({ house: d.house, foe: d.foe, n: n.n, b: Math.max(1, fighters), diff: n.diff, stock: JSON.parse(JSON.stringify(d.stock)),
    raised: d.raised, free: (d.free || 0) + (typeof leadKin == 'function' ? leadKin(st, d.house, d.foe) : 0), lines: d.day == st.day ? d.lines : null, seed: Math.floor(Math.random() * 1e8) + 1 })
}
function battleCardSupply(p, stock, need) {
  Object.keys(need).forEach(k => {
    let item = k == 'fuel' ? TR('battle.fuel') : TR('front.need.' + k)
    p.tell(TR('battle.supply', item, stock[k] || 0, need[k]).color((stock[k] || 0) >= need[k] ? 'green' : 'yellow'))
  })
}
// a row of a card is sent as JSON: TO and dvButton, never TR
const battleRow = list => list.reduce((out, part) => out.concat([part, ' ']), [])
function battleCardSectors(s, p, b) {
  for (let i = 0; i < 3; i++) {
    let f = battleForecast(b, i), color = f == 'holds' ? 'green' : f == 'uncertain' ? 'yellow' : 'red'
    p.tell(TR('battle.line', TR('battle.sector.' + BATTLE_SECTORS[i]), battleOurs(b, i), Math.round(b.sectors[i].foe), TR('battle.forecast.' + f)).color(color))
  }
  p.tell(TR('battle.reserve', battleReserve(b)).color('gray'))
}
function battleCard(s, p) {
  const run = battleMem.run
  if (run) {
    let b = run.b
    p.tell(TR('battle.title', TR('house.' + b.house).color(WAR_TONES[b.house]), TR('house.' + b.foe).color(WAR_TONES[b.foe])).color('gold'))
    p.tell(TR('battle.clock', TR('battle.phase.' + b.phase), Math.floor(b.t / 60), battleHeld(b), b.guns, b.foeGuns).color('gray'))
    battleCardSectors(s, p, b)
    let picks = batonBattlePicks(s, p, b) // dune_baton.js
    if (picks.length) batonOpen(s, p, TO('battle.picks'), picks)
    dvTellraw(s, p, battleRow([dvButton('front.button.join', 'green', '/dune_battle join'), dvButton('battle.button.charge', 'gold', '/dune_battle charge'),
      dvButton('battle.button.hire', 'aqua', '/dune_battle hire')]))
    if (!dvCount(p, 'dune:command_baton')) dvPick(s, p, [['front.button.baton', '/dune_battle baton']], 'gray')
    return
  }
  const d = battleChoose(s, p)
  if (!d) return
  const n = battleDiffN(s), t = battleScale(n.n), data = battleSaved(s), b = battlePlan(s, d, 1)
  p.tell(TR('battle.title', TR('house.' + d.house).color(WAR_TONES[d.house]), TR('house.' + d.foe).color(WAR_TONES[d.foe])).color('gold'))
  if (!battleReady(s, d.house)) p.tell(TR('battle.locked', data.ops[d.house] || 0, t.ops).color('red'))
  p.tell(TR(d.scouted ? 'battle.enemy.seen' : 'battle.enemy', d.scouted ? b.foeStart : Math.round(b.foeStart / 10) * 10, b.foeGuns).color('gray'))
  p.tell(TR('battle.army', battleArmy(b), t.army, d.raised, t.raise).color(d.raised >= t.raise ? 'green' : 'yellow'))
  battleCardSupply(p, d.stock, battleNeeds(n.n, n.diff))
  battleCardSectors(s, p, b)
  dvTellraw(s, p, battleRow([dvButton('battle.button.hire', 'aqua', '/dune_battle hire'), dvButton('battle.button.levy', 'aqua', '/dune_battle levy'),
    dvButton('front.button.way', 'gray', '/dune_battle way'), dvButton('front.button.attack', 'red', '/dune_battle attack')]))
}
function battleWay(s, p) {
  const site = battleSite(s) || battlePlace(s)
  if (!site) { p.tell(TR('battle.no_field').color('red')); return }
  if (site.idle) { delete site.idle; frontKeep(s, 'dune_battle_site', site) } // the depot is needed again
  if (String(p.level.dimension) != FRONT_DIM) { p.tell(TR('front.way.arrakis', site.x, site.z).color('aqua')); return }
  p.tell(TR('front.way', site.x, site.z, Math.round(Math.hypot(p.x - site.x, p.z - site.z)), direction(site.x - p.x, site.z - p.z)).color('aqua'))
}
const battleAtDepot = (s, p) => {
  const site = battleSite(s)
  if (site && !site.idle && site.y !== null && frontFar(p, site.x, site.z) <= BATTLE_DEPOT) return true
  p.tell(TR('battle.at_depot').color('red'))
  return false
}
function battleLevy(s, p) {
  const d = battleChoose(s, p), st = warGet(s), data = battleSaved(s), id = frontId(p)
  if (!d) return
  if (getRep(p, d.house) < FRONT_REP) { p.tell(TR('front.levy.no', TR('house.' + d.house), FRONT_REP).color('red')); return }
  if (data.levy[id]) { p.tell(TR('front.levy.used').color('red')); return }
  data.levy[id] = true
  battleKeep(s, data)
  st.pool[d.house] = Math.max(0, st.pool[d.house] - BATTLE_LEVY)
  warPut(s, st)
  p.give(Item.of('dune:muster_' + d.house, BATTLE_LEVY))
  p.tell(TR('front.order_given').color('green'))
}
function battleAttack(s, p) {
  if (battleBusy()) { battleJoin(s, p); return }
  const d = battleChoose(s, p)
  if (!d || !battleAtDepot(s, p)) return
  if (s.persistentData.getBoolean('dune_front_off') || frontMem.bat || frontMem.muster || (typeof jnBusy == 'function' && jnBusy()) || (typeof fallBusy == 'function' && fallBusy())) { p.tell(TR('battle.busy').color('red')); return }
  if (!battleReady(s, d.house)) { p.tell(TR('battle.locked', battleSaved(s).ops[d.house] || 0, battleScale(battleDiffN(s).n).ops).color('red')); return }
  if (!battleClear(s, battleSite(s))) { battleMove(s, p); return }
  battleMem.muster = { left: BATTLE_MUSTER, ids: [frontId(p)] }
  p.addTag('dune_front_fighter')
  s.tell(TR('battle.muster', TR('house.' + d.house)).color('gold'))
  joueurs(s).forEach(q => dvTellraw(s, q, [dvButton('front.button.join', 'green', '/dune_battle join')]))
}
function battleJoin(s, p) {
  const site = battleSite(s)
  if (!battleBusy() || !site || frontFar(p, site.x, site.z) > BATTLE_SEE + 130) { p.tell(TR('front.no_muster').color('red')); return }
  const list = battleMem.muster ? battleMem.muster.ids : battleMem.run.ids
  p.addTag('dune_front_fighter')
  if (list.indexOf(frontId(p)) < 0) list.push(frontId(p))
  p.tell(TR('front.joined').color('green'))
}
function battleBegin(s) {
  const d = battleDepot(s), site = battleSite(s), ids = battleMem.muster.ids
  const here = ids.filter(id => { let p = frontOnline(s, id); return !!p && p.isAlive() && frontFar(p, site.x, site.z) <= BATTLE_SEE })
  battleMem.muster = null
  if (!here.length) { frontFree(s); return }
  if (!battleClear(s, site)) { frontFree(s); battleMove(s, frontOnline(s, here[0])); return }
  battleDropBlocks(s)
  battleLend(s, d)
  if (typeof slsBattleMen == 'function') slsBattleMen(s, d, here) // dune_salusa_marks.js
  const b = battlePlan(s, d, here.length)
  // the family of a marriage sends its companies once (dune_leaders_engine.js), and keeps them when the army is full
  const mine = (d.raised || 0) + (d.free || 0) * BATTLE_COMPANY
  if (typeof leadKinUse == 'function' && mine < battleScale(b.n).raise) {
    let st = warGet(s), kin = leadKinUse(st, d.house, d.foe)
    if (kin) { warPut(s, st); s.tell(TR('lead.kin', TR('house.' + d.house), kin).color('aqua')) }
  }
  battleMem.run = { b: b, ids: ids, fuses: [], blocks: {}, downed: [], raids: 0, boss: false, bossHp: null, shown: false }
  if (typeof drdGunOwed == 'function') drdGunOwed(s, battleMem.run)   // a gun broken in a quiet raid, dune_raid_six.js
  battleMem.gov = battleGovernNew(battleCap(s.persistentData.getInt('dune_front_soldiers')))
  battleMem.seen = {}
  battleMem.guns = {}
  battleMem.last = {}
  battleMem.bossDead = false
  d.stock = {}
  d.raised = 0
  d.free = 0
  d.lines = null
  battleStore(s, d)
  battleSaveRun(s)
  joueurs(s).filter(p => ids.indexOf(frontId(p)) >= 0).forEach(p => { if (!dvCount(p, 'dune:command_baton')) p.give('dune:command_baton') })
  s.tell(TR('battle.phase.guns').color('gold'))
}

// ---------- orders ----------
// where the player points: marked lately with the baton, or looked at
function battlePoint(s, p) {
  const m = battleMem.marks[frontId(p)]
  if (m && battleMem.clock - m.at <= 60) return m
  const hit = p.rayTrace(48)
  return hit && hit.block ? { x: hit.block.x, z: hit.block.z } : null
}
function battleCommand(s, p, id, order, sector) {
  const run = battleMem.run, site = battleSite(s), me = frontId(p)
  if (!run) { p.tell(TR('battle.none').color('gray')); return }
  const b = run.b, c = b.companies.filter(x => x.id == id && x.n > 0)[0]
  if (!c || (c.owner && c.owner != me && frontOnline(s, c.owner))) { p.tell(TR('front.order.not_yours').color('red')); return }
  if (c.owner != me && b.companies.filter(x => x.owner == me && x.n > 0).length >= BATTLE_GROUPS) { p.tell(TR('battle.groups', BATTLE_GROUPS).color('red')); return }
  let aim = null
  if (sector === undefined && order != 'follow') {
    aim = battlePoint(s, p)
    if (order == 'attack' && !aim) { p.tell(TR('front.order.aim').color('red')); return }
    // the sector of the aim, or where the player stands
    let here = aim || { x: p.x, z: p.z }
    if (order == 'attack' && frontFar(p, here.x, here.z) > 48) { p.tell(TR('front.order.far').color('red')); return }
    sector = battleSectorAt(site, here)
  }
  if (battleOrder(b, id, order, sector, me) == 'powder') { p.tell(TR('battle.no_powder').color('red')); return }
  battleSaveRun(s)
  if (order != 'follow') {
    if (aim) {
      let y = battleY(s, aim)
      battleScan(s).all.forEach(r => {
        if (r.co != id || !r.ours || c.sector >= BATTLE_RESERVE) return
        battleSector(r, c.sector)
        r.en.frontOrder(order, aim.x, y, aim.z, '')
      })
    } else { battleScan(s); battleRepost(s) }
  }
  s.runCommandSilent(`title ${p.username} actionbar ${TJ('front.order.done', 'aqua', String(id), TO('front.order.' + order))}`)
}

// ---------- the clock ----------
function battleTell(s, events) {
  const run = battleMem.run, b = run.b, site = battleSite(s)
  if (events.some(ev => ev[0] == 'phase' || ev[0] == 'line' || ev[0] == 'reserve')) battleRepost(s)
  events.forEach(ev => {
    let what = ev[0]
    if (what == 'phase') s.tell(TR('battle.phase.' + ev[1]).color('gold'))
    else if (what == 'warn') s.tell(TR('battle.warn').color('red'))
    else if (what == 'wave' && ev[1].length) ev[1].forEach(k => s.tell(TR('battle.short.' + k).color('red')))
    else if (what == 'line') s.tell(TR(ev[2] > 0 ? 'battle.line.taken' : 'battle.line.lost', TR('battle.sector.' + BATTLE_SECTORS[ev[1]])).color(ev[2] > 0 ? 'green' : 'red'))
    else if (what == 'reserve') joueurs(s).forEach(p => s.runCommandSilent(`title ${p.username} actionbar ${TJ('battle.reserve.up', 'aqua', TO('battle.sector.' + BATTLE_SECTORS[ev[1]]))}`))
    else if (what == 'blown') s.tell(TR('battle.gun.lost').color('red'))
    else if (what == 'charge') run.fuses = run.fuses.filter(f => !f.theirs)
    else if (what == 'boss') s.tell(TR('battle.boss').color('gold'))
    else if (what == 'gun') {
      // the shell is seen only where someone looks
      let i = ev[2]
      if (battleMem.seen[i] === undefined || battleMem.clock - battleMem.seen[i] >= BATTLE_UNSEEN) return
      let at = battleFront(site, b, i, ev[1] == 'theirs' ? -10 : 14)
      battleShell(s, { x: at.x + Math.floor(Math.random() * 13) - 6, z: at.z + Math.floor(Math.random() * 13) - 6 }, ev[1])
    }
  })
}
function battleOver(s) {
  const run = battleMem.run, b = run.b, st = warGet(s), h = b.house, d = battleDepot(s), after = battleAfter(b)
  const data = battleSaved(s)
  data.blocks = Object.assign(data.blocks || {}, run.blocks)
  data.levy = {}
  battleSweep(s)
  d.stock = after.stock
  d.lines = after.lines
  d.day = st.day
  d.free = after.free
  d.raised = 0
  d.scouted = false
  battleStore(s, d)
  battleMem.run = null
  battleMem.shells = []
  battleMem.jobs = {}
  battleMem.guns = {}
  battleSaveRun(s)
  s.tell(TR('battle.' + b.result, TR('house.' + h)).color(b.result == 'won' ? 'green' : 'red'))
  s.tell(TR('battle.toll', b.lost, b.killed).color('gray'))
  if (b.result == 'won') {
    delete data.open
    data.ops[h] = 0
    let due = data.due[h]
    delete data.due[h]
    st.gate = (st.gate || []).filter(k => k != h)
    // the last act was waiting: the triumph is given now and uses up the victory. Otherwise the gauge is free
    let crowned = ''
    if (due) crowned = warTriumph(st, h)
    else {
      data.won[h] = st.day
      data.crowned[h] = s.persistentData.getInt('dune_war_won_' + h)
      warAim(st, h, 6)
    }
    warPut(s, st)
    battleKeep(s, data)
    if (due) warCrown(s, st, crowned, h)
    joueurs(s).filter(p => run.ids.indexOf(frontId(p)) >= 0).forEach(p => {
      p.give(Item.of('dune:solari', 32))
      ledNote(p, 'battle', 32)
      if (typeof rnkDeed == 'function') rnkDeed(p, h) // dune_ranks.js
      if (typeof hlmWin == 'function') hlmWin(p, 'battle', h, 'dune.house.' + h) // dune_hlm.js
    })
    // dune_eras.js counts the great battle of the place it was fought: this one is for Arrakeen
    if (typeof eraDeed === 'function') eraDeed(s, (battleSite(s) || {}).place == 'enfeil' ? 'battle_enfeil' : 'battle_arrakeen')
  } else {
    battleKeep(s, data)
    s.tell(TR('battle.after').color('gray'))
  }
  battleGiveBack(s, run)
  frontFree(s)
  battleDropBlocks(s)
  depotRest(s) // dune_depots.js
}
const battleTickTime = s => {
  try {
    let a = s.getTickTimesNanos(), list = []
    for (let i = 0; i < a.length; i++) list.push(Number(a[i]))
    list.sort((x, y) => x - y)
    return list[Math.floor(list.length * 0.95)] / 1e6
  } catch (err) {
    if (!battleMem.blind) console.warn('battle: tick times not read, the soldiers are not limited by the load: ' + err)
    battleMem.blind = true
    return 0
  }
}
function battleSecond(s) {
  battleMem.clock++
  const clock = battleMem.clock
  if (clock % 5 == 1) battleCountOps(s)
  if (clock % 60 == 2) battleGate(s)
  // after a restart: the figures of the battle are read again
  if (!battleMem.run && clock == 1) {
    let saved = frontJson(s, 'dune_battle_run', null)
    if (saved) {
      battleMem.run = saved
      saved.shown = false
      saved.boss = false
      battleGiveBack(s, saved)
      delete saved.shownCharge
      battleSaveRun(s)
      battleMem.guns = {}
      Object.keys(saved.blocks).forEach(k => { let g = saved.blocks[k]; battleMem.guns[k] = { x: g[0], y: g[1], z: g[2], up: true } })
      battleMem.gov = battleGovernNew(battleCap(s.persistentData.getInt('dune_front_soldiers')))
      s.tell(TR('battle.resumed').color('gold'))
    }
  }
  // one walk a second in battle, one every 5 seconds otherwise, none before a field was chosen
  if (battleMem.run || (clock % 5 == 0 && battleSite(s))) {
    let ix = battleScan(s), on = !!battleMem.run
    // left by a restart or by a battle that ended while their ground was not loaded; the loaned vehicles stay until the end
    battleDiscard(ix.all.filter(r => !on || !r.mine))
    ix.car.forEach(r => { if (!battleMem.raid || String(r.en.uuid) != String(battleMem.raid.car.uuid)) r.en.discard() })
    battleTakeBack(s)
  }
  if (clock % 5 == 0) {
    if (!battleMem.run) battleDropBlocks(s)
    battleIntake(s)
    battlePay(s)
  }
  if (battleMem.muster) {
    if (--battleMem.muster.left <= 0) battleBegin(s)
    return
  }
  const run = battleMem.run
  if (!run) {
    if (clock % 5) return
    let site = battleSite(s)
    if (!site || site.idle) return
    battleBuildDepot(s, site)
    let d = battleDepot(s), camp = battleAt(site, BATTLE_POSTU, 0)
    if (d.house && !d.scouted && joueurs(s).some(p => frontFar(p, camp.x, camp.z) <= 64)) { d.scouted = true; battleStore(s, d) }
    return
  }
  const b = run.b, site = battleSite(s)
  battleBuildDepot(s, site)
  // a leader gone or far from the field: the company holds again
  b.companies.forEach(c => {
    if (c.order != 'follow') return
    let p = frontOnline(s, c.owner)
    if (p && p.isAlive() && frontFar(p, site.x, site.z) <= 260) return
    c.order = 'hold'
    c.owner = ''
    if (c.sector >= BATTLE_RESERVE) c.sector = 1
  })
  const g = battleGovern(battleMem.gov, battleTickTime(s), battleCap(s.persistentData.getInt('dune_front_soldiers')))
  joueurs(s).filter(p => run.ids.indexOf(frontId(p)) >= 0).forEach(p => p.addTag('dune_front_fighter'))
  if (g.abort) {
    s.tell(TR('battle.slow').color('red'))
    battleFinish(b)
    battleOver(s)
    return
  }
  if (clock % BATTLE_STEP == 0) {
    let at = i => battleFront(site, b, i), players = joueurs(s)
    for (let i = 0; i < 3; i++) b.sectors[i].players = players.filter(p => frontFar(p, at(i).x, at(i).z) <= 32).length
    battleTell(s, battleStep(b))
    if (b.result) { battleOver(s); return }
    battleSaveRun(s)
  }
  battleSyncGuns(s)
  battleShow(s)
  battleBoss(s)
  battleShells(s)
  battleCharges(s)
  battleRaidStart(s)
  // the flag of each sector: a column of dust where the line stands
  if (clock % 2 == 0) for (let i = 0; i < 3; i++) {
    let at = battleFront(site, b, i)
    if (battleLoaded(s, at)) frontRun(s, `particle minecraft:dust{color:[${b.sectors[i].line > 0 ? '0.2,0.9,0.3' : '0.95,0.8,0.2'}],scale:4.0} ${at.x} ${battleY(s, at) + 4} ${at.z} 0.2 2 0.2 0 30 force`)
  }
}
// The last player left: the ground is given back at once, the battle waits in figures for the players
function battleEmptied(s) {
  battleMem.muster = null
  const run = battleMem.run
  if (!run || battleMem.empty) return
  battleMem.empty = true
  const site = battleSite(s), t = battleScale(run.b.n)
  battleSweep(s)
  for (let i = 0; i < t.guns; i++) Array.from([false, true]).forEach(theirs => {
    if (battleMem.guns[(theirs ? 't' : 'o') + i]) battleGunBlocks(s, site, theirs, i, false)
  })
  battleMem.shells = []
  battleMem.jobs = {}
  battleMem.seen = {}
  battleGiveBack(s, run)
  delete run.shownCharge
  run.boss = false
  run.shown = false
  battleSaveRun(s)
}
ServerEvents.tick(e => {
  const s = e.server
  if (s.players.size() == 0) {
    if (s.tickCount % 20 == 10) battleEmptied(s)
    return
  }
  battleMem.empty = false
  if (s.tickCount % 20 == 10) battleSecond(s)
  if (s.tickCount % 2 == 0) battleRaidMove(s)
})
ServerEvents.unloaded(e => { if (e.server && battleMem.run) battleSaveRun(e.server) })

EntityEvents.death(e => {
  const en = e.entity, run = battleMem.run
  if (!run || !en.getTags().contains('dune_battle_theirs')) return
  if (en.getTags().contains('dune_battle_boss')) { battleMem.bossDead = true; return }
  const by = e.source ? e.source.player : null
  if (!by) return
  const i = battleTagged(en, 'sec')
  if (i >= 0 && i < 3) battleKill(run.b, i)
})

// ---------- the blocks and the baton ----------
const battleIs = (block, x, y, z) => String(block.level.dimension) == FRONT_DIM && block.x == x && block.y == y && block.z == z
const battleGunAt = block => Object.keys(battleMem.guns).filter(k => {
  const g = battleMem.guns[k]
  return g.up && (battleIs(block, g.x, g.y, g.z) || battleIs(block, g.x, g.y + 1, g.z))
})[0]
// a player serves one of our guns: a mark, then the shell, for one gunpowder
function battleFire(s, p, key) {
  const run = battleMem.run, b = run.b, gun = battleMem.guns[key]
  const aim = battlePoint(s, p)
  if (!aim || !battleOnField(battleSite(s), aim.x, aim.z)) { p.tell(TR('front.order.aim').color('red')); return }
  if (battleMem.clock - (battleMem.last[key] || -999) < BATTLE_GUN_WAIT) return
  if ((b.stock.powder || 0) < 1) { p.tell(TR('battle.no_powder').color('red')); return }
  b.stock.powder--
  battleMem.last[key] = battleMem.clock
  soundAt(frontLevel(s), gun.x, gun.y, gun.z, 'minecraft:entity.generic.explode', 'block', 3, 1.4)
  battleShell(s, { x: aim.x, z: aim.z }, frontId(p))
}
BlockEvents.rightClicked(e => {
  const p = e.player
  if (!p || !e.server) return
  // the enemy guns are no chest, with either hand
  const gunKey = battleMem.run ? battleGunAt(e.block) : undefined
  if (String(e.hand) != 'MAIN_HAND') { if (gunKey) e.cancel(); return }
  const s = e.server, site = battleSite(s), held = String(e.item.id)
  if (!site || String(e.block.level.dimension) != FRONT_DIM) return
  if (site.y !== null && !site.idle && battleIs(e.block, site.x, site.y, site.z)) {
    battleMem.opener = frontId(p)
    if (held.indexOf('dune:muster_') == 0) {
      battleEnlist(s, p, e.item)
      e.cancel()
    } else s.scheduleInTicks(1, () => battleCard(s, p))
    return
  }
  if (!battleMem.run) return
  const key = gunKey
  const at = { x: e.block.x, y: e.block.y, z: e.block.z, t: 0 }
  const enemy = battleMem.run.fuses.some(f => f.theirs && Math.hypot(f.x - at.x, f.z - at.z) <= 3)
  if (enemy) {
    at.kind = 'defuse'
    if (!battleMem.jobs[frontId(p)]) battleMem.jobs[frontId(p)] = at
    e.cancel()
  } else if (held == 'dune:front_charge' && battleOnField(site, at.x, at.z)) {
    at.kind = 'plant'
    if (!battleMem.jobs[frontId(p)]) battleMem.jobs[frontId(p)] = at
    e.cancel()
  } else if (key && key.charAt(0) == 'o') {
    battleFire(s, p, key)
    e.cancel()
  } else if (key) e.cancel()
})
// a gun of a battle that is over, until its ground is loaded and it goes
const battleOldGun = (s, block) => {
  const id = String(block.id)
  if (id != 'minecraft:dispenser' && id != 'minecraft:polished_blackstone_wall') return false
  const left = battleSaved(s).blocks || {}
  return Object.keys(left).some(k => battleIs(block, left[k][0], left[k][1], left[k][2]) || battleIs(block, left[k][0], left[k][1] + 1, left[k][2]))
}
BlockEvents.broken(e => {
  if (!e.server) return
  const site = battleSite(e.server)
  if ((site && site.y !== null && !site.idle && battleIs(e.block, site.x, site.y, site.z)) || battleGunAt(e.block) ||
    battleOldGun(e.server, e.block)) e.cancel()
})
// the baton: dune_baton.js

// ---------- commands ----------
function battleTest(s, p, what) {
  const d = battleChoose(s, p)
  if (!d) return
  if (what == 'open') {
    let data = battleSaved(s)
    data.open = d.house
    battleKeep(s, data)
    battleWay(s, p)
  } else if (what == 'fill') {
    let n = battleDiffN(s)
    if (battleMem.run) battleMem.run.b.stock = battleNeeds(battleMem.run.b.n, battleMem.run.b.diff)
    else { d.stock = battleNeeds(n.n, n.diff); d.raised = battleScale(n.n).raise; battleStore(s, d) }
    battleCard(s, p)
  } else if (battleMem.run && what == 'finish') {
    battleFinish(battleMem.run.b)
    battleOver(s)
  } else if (battleMem.run && what == 'skip') {
    for (let i = 0; i < 24 && !battleMem.run.b.result; i++) battleStep(battleMem.run.b)
    if (battleMem.run.b.result) battleOver(s)
  } else if (what == 'cancel') {
    if (battleMem.muster) { battleMem.muster = null; frontFree(s) }
    if (battleMem.run) { battleMem.run.b.result = 'lost'; battleOver(s) }
  }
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
  const order = C.argument('company', A.INTEGER.create(e)), send = C.argument('company', A.INTEGER.create(e))
  const byCompany = fn => c => {
    const p = c.source.player, id = A.INTEGER.getResult(c, 'company')
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p, id))
    return 1
  }
  Array.from(['follow', 'hold', 'attack']).forEach(o => order.then(C.literal(o).executes(byCompany((s, p, id) => battleCommand(s, p, id, o)))))
  BATTLE_SECTORS.forEach((name, i) => send.then(C.literal(name).executes(byCompany((s, p, id) => {
    const found = battleMem.run && battleMem.run.b.companies.filter(x => x.id == id)[0]
    if (found) battleCommand(s, p, id, found.order == 'follow' ? 'hold' : found.order, i)
  }))))
  let root = C.literal('dune_battle').executes(later(battleCard))
    .then(C.literal('way').executes(later(battleWay)))
    .then(C.literal('hire').executes(later((s, p) => { const d = battleChoose(s, p); if (d) frontBuy(s, p, BATTLE_PRICE, 'dune:muster_mercenary', 'front.order_given') })))
    .then(C.literal('levy').executes(later(battleLevy)))
    .then(C.literal('charge').executes(later((s, p) => frontBuy(s, p, FRONT_CHARGE, 'dune:front_charge', 'front.charge_given'))))
    .then(C.literal('baton').executes(later((s, p) => { if (!dvCount(p, 'dune:command_baton')) p.give('dune:command_baton') })))
    .then(C.literal('attack').executes(later(battleAttack)))
    .then(C.literal('join').executes(later(battleJoin)))
    .then(C.literal('order').then(order))
    .then(C.literal('send').then(send))
    .then(C.literal('group').then(C.argument('company', A.INTEGER.create(e)).executes(byCompany(batonCompany))))
  Array.from(['open', 'fill', 'skip', 'finish', 'cancel']).forEach(w => {
    root.then(C.literal(w).requires(op).executes(later((s, p) => battleTest(s, p, w))))
  })
  e.register(root)
})
