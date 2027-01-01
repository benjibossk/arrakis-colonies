// The sea of Caladan in the game: the way there, the pontoon and its bell, the air, the dive, the rival, the taking back.
// Rules in dune_sea_engine.js, blocks in dune_sea_pieces.js (tools/place_sea.py).
// Saved in persistentData 'dune_sea' { open, runs, p, num, owed }. Opened by the lot registry (dune_lots_engine.js); an operator can write /dune_sea on or off.
// Blocks go only where there was water, what grows in it, or air over the sea. Water comes back, and the plants.

const SEA_DIM = 'dune:caladan'
const SEA_FOE_BODY = 'minecolonies:camppirate'
const SEA_BED = /^minecraft:(sand|gravel|stone|dirt|coarse_dirt|grass_block|clay|mud|andesite|diorite|granite|tuff|deepslate|sandstone|calcite|magma_block|podzol)$/
const SEA_RING = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]
const SeaTank = Java.loadClass('com.simibubi.create.content.equipment.armor.BacktankUtil')
// a machine of the crew may be set on the pontoon: anything of Create but what would change a block of ours
const SEA_MACHINE = /^(create|createaddition):/
const SEA_TOOL = /(wrench|casing|bracket|girder|glue|super_glue)$/
const seaMem = { geo: {}, foes: {}, fisher: {}, near: {}, told: {}, busy: true, coming: '', came: null }

function seaLoad(s) {
  let st = null
  try {
    st = JSON.parse(longLoad(s.persistentData, 'dune_sea') || 'null')
  } catch (err) { console.error('[dune] the sea of Caladan could not be read: ' + err) }
  return Object.assign({ open: false, runs: [], p: {}, num: 0, owed: {} }, st || {})
}
function seaSave(s, st) {
  longSave(s.persistentData, 'dune_sea', JSON.stringify(st))
  seaMem.busy = true
}
const seaId = p => String(p.uuid)
const seaRunOf = (st, p) => st.runs.find(run => !run.gone && run.m.indexOf(seaId(p)) >= 0) || null
const seaMembers = (s, run) => joueurs(s).filter(q => run.m.indexOf(seaId(q)) >= 0)
const seaHere = (s, run) => seaMembers(s, run).filter(q => q.isAlive() && !q.isSpectator() && String(q.level.dimension) == SEA_DIM)
const seaSay = (s, run, text) => seaMembers(s, run).forEach(q => q.tell(text))
const seaNo = (p, why) => p.tell(TR('sea.no.' + why).color('red'))
const seaSound = (s, at, sound) => opsCmd(s, SEA_DIM, `playsound ${sound} block @a ${at.x} ${at.y} ${at.z} 1 0.8`)

// ---------- the blocks of a run ----------
const seaDrawOf = run => seaDraw(run.seed, run.ground, run.sea)
function seaGeo(run) {
  let geo = seaMem.geo[run.num]
  if (geo && geo.x == run.site.x && geo.z == run.site.z) return geo
  geo = seaWorld(run.site, seaDrawOf(run), SEA_PIECES)
  geo.x = run.site.x
  geo.z = run.site.z
  seaMem.geo[run.num] = geo
  return geo
}
// is (x, z) over the site, widened by "more"?
function seaInSite(site, x, z, more) {
  let b = SEA_PIECES.box
  return x >= site.x + b[0] - more && x < site.x + b[1] + 1 + more && z >= site.z + b[2] - more && z < site.z + b[3] + 1 + more
}
const seaOnDeck = (site, q) => q.y >= SEA.level - 0.6 && Math.abs(q.x - site.x - 0.5) <= 9 && Math.abs(q.z - site.z - 0.5) <= 6
const seaInBell = (site, q) => Math.abs(q.x - site.x - 0.5) <= 1.6 && Math.abs(q.z - site.z - 0.5) <= 1.6 && q.y >= site.bell - 1.4 && q.y < site.bell + 3
// index of our block at this place, or -1
function seaOwnAt(s, run, x, y, z) {
  let geo = seaGeo(run), k = geo.at[x + ' ' + y + ' ' + z]
  return k !== undefined && k < run.built && run.skip.indexOf(k) < 0 && opsBlockId(s, SEA_DIM, x, y, z) == geo.list[k][3].split('[')[0] ? k : -1
}
function seaOwn(s, dim, x, y, z) {
  if (dim != SEA_DIM) return null
  return seaLoad(s).runs.find(run => run.site && seaInSite(run.site, x, z, 0) && seaOwnAt(s, run, x, y, z) >= 0) || null
}

// ---------- the ground ----------
const seaBiome = (s, x, z) => String(s.getLevel(SEA_DIM).getUncachedNoiseBiome(x >> 2, 12, z >> 2).getRegisteredName())
// open water around a point, told by the biome alone: nothing is loaded. deep: only the deep ocean
function seaOpen(s, x, z, deep) {
  let want = deep ? /caladan_deep_ocean$/ : /caladan_(deep_)?ocean$/
  if (typeof stpSeaRoom == 'function' && !stpSeaRoom(s, x, z)) return false // dune_storyplaces.js: the rock of Buzzell
  return [[0, 0], [40, 0], [-40, 0], [0, 40], [0, -40]].every(d => want.test(seaBiome(s, x + d[0], z + d[1])))
}
// a target from SEA.near to SEA.far, the nearest ring first; null when there is no sea around
function seaTarget(s, x, z, seed, ground) {
  let turn = seaRandom(seed)() * Math.PI * 2, passes = ground == 'cutter' ? [true, false] : [false]
  for (let i = 0; i < passes.length; i++) for (let r = SEA.near; r <= SEA.far; r += 64) for (let a = 0; a < 12; a++) {
    let px = Math.floor(x + Math.cos(turn + a * Math.PI / 6) * r), pz = Math.floor(z + Math.sin(turn + a * Math.PI / 6) * r)
    if (seaOpen(s, px, pz, passes[i])) return { x: px, z: pz }
  }
  return null
}
const seaFloor = (s, x, z) => Number(s.getLevel(SEA_DIM).getHeight(CampHeightmap.OCEAN_FLOOR, x, z))
// candidate n around the target: { site, slope } or null
function seaTry(s, st, run, n) {
  let p = SEA_PIECES, b = p.box, level = s.getLevel(SEA_DIM)
  let x0 = run.target.x + 16 * SEA_RING[Math.floor(n / 11)], z0 = run.target.z - 9 + 16 * SEA_RING[n % 11]
  let left = x0 + b[0], right = x0 + b[1], top = z0 + b[2], low = z0 + b[3]
  if (![[left, top], [right, top], [left, low], [right, low], [x0, z0]].every(c => level.isLoaded(new FrontPos(c[0], 64, c[1])) == true)) return null
  if (st.runs.some(r => r.num != run.num && r.site && Math.hypot(r.site.x - x0, r.site.z - z0) < 96)) return null
  // nobody where the pontoon and the bell will be
  if (joueurs(s).some(q => String(q.level.dimension) == SEA_DIM && Math.abs(q.x - x0) < 11 && Math.abs(q.z - z0) < 7)) return null
  let clear = (x, z) => opsHigh(s, { dim: SEA_DIM }, x, z) == SEA.level && opsBlockId(s, SEA_DIM, x, SEA.level - 1, z) == 'minecraft:water'
  for (let x = left; x <= right; x += 6) for (let z = top; z <= low; z += 7) if (!clear(x, z)) return null
  let ys = []
  for (let z = top; z <= low; z++) for (let x = left; x <= right; x++) ys.push(seaFloor(s, x, z))
  let fit = seaSite(p, ys, run.ground, run.any)
  if (!fit || run.best && fit.slope >= run.best.slope) return null
  // the whole surface where the boats lie, and a natural bed below all we build
  for (let x = -5; x <= 9; x++) for (let z = -5; z <= 5; z++) if (!clear(x0 + x, z0 + z)) return null
  let bed = (x, z) => SEA_BED.test(opsBlockId(s, SEA_DIM, x0 + x, seaAt(p, ys, x, z) - 1, z0 + z))
  for (let x = -7; x <= 7; x += 2) for (let z = -4; z <= 4; z += 2) if (!bed(p.wreck[0] + x, p.wreck[1] + z)) return null
  if (!p.heaps.concat(SEA_CLUES.map(c => p.spots[c])).concat([[0, 0]]).every(c => bed(c[0], c[1]))) return null
  let towns = crsTowns(s, SEA_DIM)
  for (let x = left; x <= right; x += 13) for (let z = top; z <= low; z += 14) if (!crsFree(s, SEA_DIM, x, z, towns)) return null
  return { site: { x: x0, z: z0, base: fit.base, bell: fit.bell, ys: ys }, slope: fit.slope }
}
function seaSearch(s, st, run) {
  if (run.n < SEA.looks) {
    let found = seaTry(s, st, run, run.n++)
    if (found) run.best = found
    if (!run.best || run.best.slope > 2) return
  }
  let best = run.best
  run.best = null
  run.n = 0
  if (best) {
    run.site = best.site
    seaSay(s, run, TR('sea.found').color('gray'))
    return
  }
  // nothing fits here: elsewhere, not far; the third time any depth the bell can reach will do
  run.moves += 1
  if (run.moves >= 2) run.any = true
  let next = seaTarget(s, run.target.x, run.target.z, run.seed + run.moves, run.ground)
  if (!next || run.moves > 5) { seaSay(s, run, TR('sea.nothing').color('yellow')); seaRemove(s, st, run); return }
  run.target = next
  seaSay(s, run, TR('sea.moved', String(next.x), String(next.z)).color('yellow'))
}

// ---------- building and taking back ----------
// a plant we cover is written down, with what stands on it and would die: [x, y, z, 's' seagrass | 't' foot of a tall one | 'k' kelp plant | 'K' its top]
function seaPlant(s, run, x, y, z, id) {
  let keep = (h, code) => { if (run.was.length < 900 && !run.was.some(w => w[0] == x && w[1] == h && w[2] == z)) run.was.push([x, h, z, code]) }
  if (id == 'minecraft:seagrass') keep(y, 's')
  if (id == 'minecraft:tall_seagrass') keep(opsBlockId(s, SEA_DIM, x, y - 1, z) == id ? y - 1 : y, 't')
  if (id != 'minecraft:kelp' && id != 'minecraft:kelp_plant') return
  for (let h = y; h < SEA.level; h++) {
    let up = opsBlockId(s, SEA_DIM, x, h, z)
    if (up == 'minecraft:kelp_plant') keep(h, 'k')
    else { if (up == 'minecraft:kelp') keep(h, 'K'); return }
  }
}
function seaPut(s, run, k) {
  let b = seaGeo(run).list[k], id = opsBlockId(s, SEA_DIM, b[0], b[1], b[2])
  if (!seaFree(id, b[1])) { run.skip.push(k); return }   // whatever is there stays
  if (id != 'minecraft:water') seaPlant(s, run, b[0], b[1], b[2], id)
  opsCmd(s, SEA_DIM, `setblock ${b[0]} ${b[1]} ${b[2]} ${b[3]}`)
}
// up to the block "to"; true when it is reached
function seaBuild(s, run, to) {
  let list = seaGeo(run).list
  for (let n = 0; n < SEA.put && run.built < to; n++, run.built++) {
    if (!opsLoaded(s, { dim: SEA_DIM, x: list[run.built][0], z: list[run.built][2] })) return false
    seaPut(s, run, run.built)
  }
  return run.built >= to
}
// the bell dry or full of water, in one command: its walls stand all the while
function seaFill(s, run, dry) {
  if (!opsLoaded(s, { dim: SEA_DIM, x: run.site.x, z: run.site.z })) return false
  let a = run.site, box = `${a.x - 1} ${a.bell} ${a.z - 1} ${a.x + 1} ${a.bell + 2} ${a.z + 1}`
  opsCmd(s, SEA_DIM, dry ? `fill ${box} minecraft:air replace minecraft:water` : `fill ${box} minecraft:water replace minecraft:air`)
  run.dry = dry
  return true
}
// false: the chunk is away
function seaTake(s, b) {
  if (!opsLoaded(s, { dim: SEA_DIM, x: b[0], z: b[2] })) return false
  if (opsBlockId(s, SEA_DIM, b[0], b[1], b[2]) == b[3].split('[')[0] && !opsFull(s, SEA_DIM, b[0], b[1], b[2])) {
    opsCmd(s, SEA_DIM, `setblock ${b[0]} ${b[1]} ${b[2]} ${b[1] < SEA.level ? 'minecraft:water' : 'minecraft:air'}`)
  }
  return true
}
function seaRemove(s, st, run) {
  seaDismiss(run.num)
  if (run.gone) return
  if (!run.site) { st.runs = st.runs.filter(x => x !== run); return }
  // whoever is still below gets a full breath to come up with
  seaHere(s, run).filter(q => seaInSite(run.site, q.x, q.z, 8)).forEach(q => q.setAirSupply(q.getMaxAirSupply()))
  run.gone = true
  run.cur = run.built - 1
  run.left = -1
  run.m = []
}
// run.left: the last block found in a chunk that is away. Once it is loaded, all is gone through again. false: waiting
function seaClear(s, st, run) {
  let list = seaGeo(run).list, skip = {}
  // no dry hole may stay in the sea
  if (run.dry && !seaFill(s, run, false)) return false
  if (run.cur < 0 && run.left >= 0) {
    let b = list[run.left]
    if (s.tickCount % 20 != 0 || !opsLoaded(s, { dim: SEA_DIM, x: b[0], z: b[2] })) return false
    run.cur = run.built - 1
    run.left = -1
  }
  run.skip.forEach(k => { skip[k] = true })
  for (let n = 0; n < SEA.put && run.cur >= 0; run.cur--) {
    if (skip[run.cur]) continue
    n++
    if (!seaTake(s, list[run.cur])) run.left = run.cur
  }
  if (run.cur >= 0 || run.left >= 0) return true
  // the plants, from the bottom up, a few at a time as well
  run.was.sort((a, b) => a[1] - b[1])
  run.was.splice(0, SEA.put / 2).forEach(w => {
    if (opsBlockId(s, SEA_DIM, w[0], w[1], w[2]) != 'minecraft:water') return
    // a tall one has two halves; with no room for the second it comes back short
    if (w[3] == 't' && opsBlockId(s, SEA_DIM, w[0], w[1] + 1, w[2]) == 'minecraft:water') {
      ['lower', 'upper'].forEach((half, up) => opsCmd(s, SEA_DIM, `setblock ${w[0]} ${w[1] + up} ${w[2]} minecraft:tall_seagrass[half=${half}]`))
      return
    }
    opsCmd(s, SEA_DIM, `setblock ${w[0]} ${w[1]} ${w[2]} ${w[3] == 's' || w[3] == 't' ? 'minecraft:seagrass' : w[3] == 'k' ? 'minecraft:kelp_plant' : 'minecraft:kelp[age=20]'}`)
  })
  if (run.was.length) return true
  st.runs = st.runs.filter(x => x !== run)
  delete seaMem.geo[run.num]
  return true
}
// Create breaks a shaft driven both ways at once: the line of the bell is put back
function seaMend(s, run) {
  let geo = seaGeo(run)
  geo.list.forEach((b, k) => {
    if (k >= run.built || !/^create:(shaft|hand_crank|gearbox)/.test(b[3]) || run.skip.indexOf(k) >= 0) return
    if (opsLoaded(s, { dim: SEA_DIM, x: b[0], z: b[2] }) && seaFree(opsBlockId(s, SEA_DIM, b[0], b[1], b[2]), b[1])) opsCmd(s, SEA_DIM, `setblock ${b[0]} ${b[1]} ${b[2]} ${b[3]}`)
  })
}

// ---------- the fisherman and the rival's men ----------
function seaDismiss(num) {
  (seaMem.foes[num] || []).concat(seaMem.fisher[num] ? [seaMem.fisher[num]] : []).forEach(en => { if (en.isAlive()) en.discard() })
  delete seaMem.foes[num]
  delete seaMem.fisher[num]
}
// at: feet, from the middle of the bell. body: the command from the type on. Only the one being called may enter (below)
function seaSummon(s, run, at, type, tag, more) {
  let mark = 'seam' + Math.floor(Math.random() * 1e9), x = run.site.x + at[0] + 0.5, y = SEA.level + at[1], z = run.site.z + at[2] + 0.5
  seaMem.coming = mark
  seaMem.came = null
  if (type != 'villager') opsCmd(s, SEA_DIM, `summon ${SEA_FOE_BODY} ${x} ${y} ${z} {CustomName:'{"translate":"dune.sea.foe","insertion":"dune:contrebande/knight"}',CustomNameVisible:1b,Tags:["${tag}","sea${run.num}","${mark}"],${more}}`)
  else opsCmd(s, SEA_DIM, `summon minecraft:villager ${x} ${y} ${z} {CustomName:'{"translate":"dune.npc.caladan_fisher","insertion":"dune:atreides/fisherman"}',CustomNameVisible:1b,Tags:["${tag}","sea${run.num}","${mark}"],${more}}`)
  seaMem.coming = ''
  if (!seaMem.came) console.error('[dune] nobody came to the pontoon: ' + tag)
  return seaMem.came
}
function seaFisher(s, run) {
  let en = seaMem.fisher[run.num]
  if (en && en.isAlive()) return
  en = seaSummon(s, run, SEA_PIECES.fisher, 'villager', 'seafisher', 'PersistenceRequired:1b,NoAI:1b,Invulnerable:1b,VillagerData:{profession:"minecraft:fisherman",type:"minecraft:taiga",level:1}')
  if (en) seaMem.fisher[run.num] = en
}
// run.foes: men still to be beaten. The dead are counted off; the missing (unloaded, a restart) come again
function seaFight(s, st, run, here) {
  let list = seaMem.foes[run.num] || []
  run.foes -= list.filter(en => !en.isAlive() && en.getHealth() <= 0).length
  list = list.filter(en => en.isAlive())
  seaMem.foes[run.num] = list
  if (run.foes <= 0) {
    run.foes = 0
    seaSay(s, run, TR('sea.rival.beaten').color('green'))
    seaEnd(s, st, run, false)
    return
  }
  let spots = SEA_PIECES.foes
  // nobody fights under water: a man who falls in climbs back
  list.forEach((en, i) => {
    let at = spots[i % spots.length]
    if (en.y < SEA.level - 0.6 || Math.abs(en.x - run.site.x) > 12 || Math.abs(en.z - run.site.z) > 12) en.teleportTo(run.site.x + at[0] + 0.5, SEA.level + at[1], run.site.z + at[2] + 0.5)
  })
  if (!here.some(q => seaInSite(run.site, q.x, q.z, 8))) return
  for (let i = list.length; i < run.foes; i++) {
    let en = seaSummon(s, run, spots[i % spots.length], 'foe', 'seafoe', `PersistenceRequired:1b,DeathLootTable:"minecraft:empty",HandItems:[{id:"dune:lame_contrebande",count:1},{}],HandDropChances:[0f,0f],Health:20f,attributes:[${attribut('minecraft:generic.max_health', 20)},${attribut('minecolonies:mc_mob_damage', 3)}]`)
    if (!en) return
    list.push(en)
  }
}

// ---------- the end of a dive ----------
function seaPaid(s, st, q, pay) {
  if (pay.solari) { routesPay(q, pay.solari); q.tell(TR('sea.pay', String(pay.solari)).color('gold')) }
  if (pay.relic) { s.runCommandSilent(`give ${q.username} minecraft:${pay.relic}_pottery_sherd 1`); q.tell(TR('sea.pay.relic').color('aqua')) }
  if (pay.rep.cargo) addRep(q, pay.rep.cargo, 'sea', 'atreides')
  if (pay.rep.proof) addRep(q, pay.rep.proof, 'sea', getFaction(q) || 'atreides')
  if (!pay.solari && !pay.relic) q.tell(TR('sea.pay.none').color('gray'))
}
function seaEnd(s, st, run, toll) {
  run.stage = 'ended'
  run.time = 0
  run.foes = 0
  seaSay(s, run, TR('sea.end').color('gray'))
  if (run.test) { seaSay(s, run, TR('sea.test.end', String(run.lifts.length), String(seaShare(run.lifts, run.m.length, toll))).color('gray')); return }
  if (!run.lifts.length) return
  // equal parts for all who dived, those who lost the line too: theirs waits for them
  let draw = seaDrawOf(run), now = Number(s.overworld().time), online = joueurs(s)
  run.m.forEach(id => {
    let book = st.p[id] || (st.p[id] = seaBook()), pay = seaPay(book, draw, run.lifts, run.m.length, toll, now), q = online.filter(x => seaId(x) == id)[0]
    if (q) seaPaid(s, st, q, pay)
    else (st.owed[id] || (st.owed[id] = [])).push(pay)
  })
}
function seaUp(s, st, run, force) {
  run.shut = true
  if (!force && !seaRival(seaDrawOf(run), run.lifts)) { seaEnd(s, st, run, false); return }
  run.stage = 'rival'
  run.time = SEA.fight
  run.foes = 0
  seaSay(s, run, TR('sea.rival').color('red'))
  seaMembers(s, run).forEach(q => seaRivalButtons(s, q))
}
function seaRivalTurn(s, p, how) {
  let st = seaLoad(s), run = seaRunOf(st, p)
  if (!run || run.stage != 'rival' || run.foes) { seaNo(p, 'rival'); return }
  if (how == 'pay') { seaSay(s, run, TR('sea.rival.paid').color('yellow')); seaEnd(s, st, run, true) }
  else if (how == 'trick' && seaKnows(seaDrawOf(run), run.read)) { seaSay(s, run, TR('sea.rival.tricked').color('green')); seaEnd(s, st, run, false) }
  else {
    seaSay(s, run, TR(how == 'trick' ? 'sea.rival.seen' : 'sea.rival.fight').color('red'))
    run.foes = seaFoes(run.m.length)
  }
  seaSave(s, st)
}

// ---------- below ----------
function seaDigAt(s, p, run, mark) {
  let st = seaLoad(s), mine = seaRunOf(st, p)
  if (!mine || mine.num != run.num || mine.stage != 'dive') return
  let draw = seaDrawOf(mine), got = seaDig(mine, draw, mark), at = seaGeo(mine).heaps[mark]
  if (got == 'dug') { p.tell(TR('sea.dig.done').color('gray')); return }
  if (got == 'air') { p.tell(TR('sea.dig.air', String(seaPrice(draw, SEA.dig))).color('red')); return }
  seaSound(s, at, 'minecraft:block.bubble_column.upwards_inside')
  opsCmd(s, SEA_DIM, `particle minecraft:bubble ${at.x + 0.5} ${at.y + 2} ${at.z + 0.5} 0.8 0.8 0.8 0.2 60`)
  if (got == 'wrong') {
    // the diver's own breath suffers too, but never to nothing
    if (p.getAirSupply() > 100) p.setAirSupply(100)
    seaSay(s, mine, TR('sea.dig.wrong', TR('sea.mark.' + mark), String(Math.round(mine.air))).color('yellow'))
  } else {
    seaSay(s, mine, TR('sea.dig.open.' + mine.ground).color('green'))
    seaSay(s, mine, TR('sea.tide', String(SEA.tide)).color('gray'))
    seaMembers(s, mine).forEach(q => seaLiftButtons(s, q, mine))
  }
  seaSave(s, st)
}
function seaLiftNow(s, p, what) {
  let st = seaLoad(s), run = seaRunOf(st, p)
  if (!run || run.stage != 'dive' || !run.site) { seaNo(p, 'none'); return }
  let draw = seaDrawOf(run), got = seaLift(run, draw, what)
  if (got == 'air') { p.tell(TR('sea.lift.air', String(seaPrice(draw, SEA.cost[what])), String(Math.floor(run.air))).color('red')); return }
  if (got != 'up') { seaNo(p, 'lift.' + got); return }
  seaSound(s, { x: run.site.x, y: run.site.bell, z: run.site.z }, 'minecraft:block.chain.place')
  seaSay(s, run, TR('sea.lift.up', TR('sea.lift.' + what), String(Math.floor(run.air))).color('gold'))
  if (run.lifts.length >= SEA.lifts) { run.shut = true; seaSay(s, run, TR('sea.haul').color('gold')) }
  seaMembers(s, run).forEach(q => seaButtons(s, q, [dvButton('sea.button.up', 'gold', '/dune_sea up')]))
  seaSave(s, st)
}
function seaRead(s, st, run, q) {
  let geo = seaGeo(run), draw = null
  SEA_CLUES.forEach(clue => {
    let at = geo.clues[clue], key = run.num + clue + seaId(q)
    if (seaMem.told[key] || q.y > SEA.level - 2 || Math.hypot(q.x - at.x - 0.5, q.z - at.z - 0.5) > 3.5 || Math.abs(q.y - at.y) > 5) return
    seaMem.told[key] = true
    draw = draw || seaDrawOf(run)
    let side = seaClue(draw, clue)
    q.tell(TR(side < 0 ? 'sea.clue.murky' : 'sea.clue.' + clue + '.' + side).color('white'))
    if (side >= 0 && run.read.indexOf(clue) < 0) run.read.push(clue)
  })
}
// out of breath: the line hauls the diver up. It costs air of the bell, never the diver's gear
function seaHaul(s, run) {
  let hauled = false
  if (!run.site || !run.done) return false
  seaHere(s, run).forEach(q => {
    if (q.y >= SEA.level || !seaInSite(run.site, q.x, q.z, 24) || q.getAirSupply() > 0) return
    let at = SEA_PIECES.aboard
    q.setAirSupply(q.getMaxAirSupply())
    q.teleportTo(run.site.x + at[0] + 0.5, SEA.level + at[1], run.site.z + at[2] + 0.5)
    // say what the bell really lost: nothing outside the dive, and never more than it still had
    let had = run.stage == 'dive' ? Math.floor(run.air) : 0, lost = Math.min(SEA.line, had)
    if (run.stage == 'dive') run.air = Math.max(0, run.air - SEA.line)
    q.tell((lost > 0 ? TR('sea.hauled', String(lost)) : TR(run.stage == 'dive' ? 'f30.hauled_empty' : 'f30.hauled')).color('yellow'))
    hauled = true
  })
  return hauled
}
// turns a minute at the head of the bell. An overloaded line gives 0
function seaSpeed(s, run) {
  let v = 0
  try {
    let block = s.getLevel(SEA_DIM).getBlock(run.site.x, run.site.bell + 3, run.site.z)
    if (String(block.id) == 'create:gearbox' && block.entity) v = Number(block.entity.getSpeed())
  } catch (err) { v = 0 }
  return isNaN(v) ? 0 : v
}
// the tank on the back of a diver under the bell, filled from it. Returns the seconds given
function seaTank(q, air) {
  let given = 0
  try {
    let worn = q.getChestArmorItem()
    if (!/backtank$/.test(String(worn.id))) return 0
    let room = Number(SeaTank.maxAir(worn)) - Number(SeaTank.getAir(worn))
    given = Math.max(0, Math.min(SEA.tank, room, Math.floor(air - SEA.open)))
    if (given > 0) SeaTank.consumeAir(q, worn, -given)
  } catch (err) { return 0 }
  return given
}

// ---------- the clock ----------
// a dive, every second
function seaDive(s, st, run, here) {
  let draw = seaDrawOf(run), below = here.filter(q => seaInBell(run.site, q)), speed = seaSpeed(s, run)
  run.air = seaAir(draw, run.air, speed, run.dry ? below.length : 0)
  if (run.dry) below.forEach(q => { run.air = Math.max(0, run.air - seaTank(q, run.air)) })
  let dry = seaDry(run.dry, run.air)
  // said again now and then: a stop of the server may have kept one and not the other
  if (dry != run.dry || run.time % 10 == 0) seaFill(s, run, dry)
  here.forEach(q => seaRead(s, st, run, q))
  let deep = here.filter(q => q.y < SEA.level - 2 && seaInSite(run.site, q.x, q.z, 8))
  if (deep.length) {
    let geo = seaGeo(run)
    SEA_MARKS.map(m => geo.heaps[m]).concat(SEA_CLUES.map(c => geo.clues[c])).forEach(at => opsCmd(s, SEA_DIM, `particle minecraft:bubble ${at.x + 0.5} ${at.y + 2.5} ${at.z + 0.5} 0.3 0.6 0.3 0.05 6`))
  }
  here.filter(q => seaInSite(run.site, q.x, q.z, 12)).forEach(q => {
    s.runCommandSilent(`title ${q.username} actionbar ${TJ('sea.gauge', run.air >= 60 ? 'aqua' : run.air >= SEA.open ? 'yellow' : 'red', String(Math.floor(run.air)), String(SEA.air), String(Math.round(Math.abs(speed))))}`)
  })
  if (run.open && !run.shut && here.length) {
    run.tide -= 1
    if (run.tide == 60) seaSay(s, run, TR('sea.tide', '60').color('yellow'))
    if (run.tide <= 0) {
      run.shut = true
      seaSay(s, run, TR('sea.shut').color('yellow'))
      seaMembers(s, run).forEach(q => seaButtons(s, q, [dvButton('sea.button.up', 'gold', '/dune_sea up')]))
    }
  }
}
function seaSecond(s, st, run) {
  let here = seaHere(s, run)
  let near = here.filter(q => run.site ? seaInSite(run.site, q.x, q.z, SEA.wake) : Math.hypot(q.x - run.target.x, q.z - run.target.z) <= SEA.wake)
  run.seek = !run.site && near.length > 0
  run.idle = near.length ? 0 : run.idle + 1
  if (run.done) {
    if (near.length) { run.time += run.stage == 'rival' ? -1 : 1; seaFisher(s, run) }
    if (run.stage == 'dive') {
      if (near.length) seaDive(s, st, run, near)
      if (run.time > SEA.last) { seaSay(s, run, TR('sea.faded').color('gray')); seaRemove(s, st, run); return }
    }
    if (run.stage == 'rival') {
      if (run.foes) seaFight(s, st, run, near)
      if (run.stage == 'rival' && run.time <= 0) {
        seaDismiss(run.num)
        run.lifts = seaRobbed(run.lifts)
        seaSay(s, run, TR('sea.rival.robbed').color('red'))
        seaEnd(s, st, run, false)
      }
    }
    if (run.stage == 'ended' && (run.time > SEA.after || !here.some(q => seaInSite(run.site, q.x, q.z, 40)))) { seaRemove(s, st, run); return }
  }
  if (run.idle > SEA.away) { seaSay(s, run, TR('sea.faded').color('gray')); seaRemove(s, st, run) }
}
ServerEvents.tick(e => {
  let s = e.server
  // nothing being built or taken back: twice a second is enough
  if (!seaMem.busy && s.tickCount % 10 != 0) return
  let st = seaLoad(s), changed = false, second = s.tickCount % 20 == 0, busy = false
  if (second) joueurs(s).filter(q => q.isAlive() && st.owed[seaId(q)]).forEach(q => {
    st.owed[seaId(q)].forEach(pay => seaPaid(s, st, q, pay))
    delete st.owed[seaId(q)]
    changed = true
  })
  st.runs.slice().forEach(run => {
    if (run.gone) {
      if (seaClear(s, st, run)) { changed = true; busy = true }
      return
    }
    if (s.tickCount % 10 == 0 && seaHaul(s, run)) changed = true
    if (second) { seaSecond(s, st, run); changed = true }
    if (second && run.done && !run.gone && s.tickCount % 200 == 0) seaMend(s, run)
    if (run.gone || st.runs.indexOf(run) < 0) { busy = true; return }
    if (!run.site && run.seek) { seaSearch(s, st, run); changed = true; busy = true }
    if (run.site && !run.done) {
      let built = run.built
      if (seaBuild(s, run, seaGeo(run).hull)) {
        run.done = true
        seaSay(s, run, TR('sea.ready', String(run.site.x), String(run.site.z)).color('gold'))
        seaSay(s, run, TR('sea.state.' + run.sea).color('aqua'))
        seaSay(s, run, TR('sea.how').color('gray'))
        seaSay(s, run, TR('sea.look').color('gray'))
      }
      if (run.built != built || run.done) changed = true
      if (!run.done) busy = true
    }
    // the rival's skiff comes alongside
    if (run.done && run.stage == 'rival' && run.built < seaGeo(run).list.length) {
      let was = run.built
      if (!seaBuild(s, run, seaGeo(run).list.length)) busy = true
      if (run.built != was) changed = true
    }
  })
  if (changed) seaSave(s, st)
  seaMem.busy = busy
})

// ---------- the commands ----------
const seaButtons = (s, p, list) => dvTellraw(s, p, list.reduce((out, b, i) => out.concat(i ? ['  '] : []).concat([b]), []))
const seaRivalButtons = (s, p) => seaButtons(s, p, [dvButton('sea.button.pay', 'yellow', '/dune_sea rival pay'), dvButton('sea.button.trick', 'aqua', '/dune_sea rival trick'), dvButton('sea.button.fight', 'red', '/dune_sea rival fight')])
function seaLiftButtons(s, p, run) {
  let draw = seaDrawOf(run)
  p.tell(TR('sea.choose', String(Math.floor(run.air))).color('white'))
  seaButtons(s, p, SEA_LIFTS.filter(x => run.lifts.indexOf(x) < 0).map(x => dvButton('sea.button.' + x, 'gold', '/dune_sea lift ' + x, String(seaPrice(draw, SEA.cost[x])))))
}
// what the fisherman has seen today: another ground once this one is done
function seaOffer(s, st, p) {
  let book = st.p[seaId(p)] || seaBook(), seed = seaHash(seaId(p) + Math.floor(Number(s.overworld().time) / 24000) + ' ' + book.n)
  return { seed: seed, draw: seaDraw(seed) }
}
function seaShowOffer(s, p, st) {
  let draw = seaOffer(s, st, p).draw, book = st.p[seaId(p)], now = Number(s.overworld().time)
  p.tell(TR('sea.offer.' + draw.ground).color('white'))
  p.tell(TR('sea.state.' + draw.sea).color('aqua'))
  if (book && book.rest > now && book.rest - now <= SEA.rest) p.tell(TR('sea.rest', String(Math.ceil((book.rest - now) / 1200))).color('yellow'))
  seaButtons(s, p, [dvButton('sea.button.go', 'gold', '/dune_sea go')])
}
function seaCard(s, p) {
  let st = seaLoad(s), run = seaRunOf(st, p)
  if (!run) {
    if (!st.open) seaNo(p, 'closed')
    else if (String(p.level.dimension) != SEA_DIM) seaNo(p, 'world')
    else seaShowOffer(s, p, st)
    return
  }
  if (!run.done) p.tell(TR('sea.where', String(run.target.x), String(run.target.z)).color('white'))
  else if (run.stage == 'dive') {
    p.tell(TR('sea.ready', String(run.site.x), String(run.site.z)).color('white'))
    p.tell(TR('sea.state.' + run.sea).color('aqua'))
    if (!run.open) { p.tell(TR('sea.how').color('gray')); p.tell(TR('sea.look').color('gray')) }
    else if (!run.shut) seaLiftButtons(s, p, run)
    if (run.lifts.length || run.shut) seaButtons(s, p, [dvButton('sea.button.up', 'gold', '/dune_sea up')])
  } else if (run.stage == 'rival' && !run.foes) seaRivalButtons(s, p)
  seaButtons(s, p, [dvButton('sea.button.leave', 'red', '/dune_sea leave')])
}
function seaBegin(s, st, p, team, target, seed, draw, test) {
  st.num += 1
  let run = { num: st.num, m: team.map(seaId), seed: seed, ground: draw.ground, sea: draw.sea, target: target, site: null, n: 0, best: null, moves: 0, any: test, built: 0, skip: [], was: [],
    done: false, stage: 'dive', dry: false, air: 0, read: [], dug: [], open: false, shut: false, tide: 0, lifts: [], foes: 0, time: 0, idle: 0, test: test }
  st.runs.push(run)
  seaSave(s, st)
  seaSay(s, run, TR('sea.begin').color('gold'))
  seaSay(s, run, TR('sea.where', String(target.x), String(target.z)).color('white'))
}
function seaGo(s, p) {
  let st = seaLoad(s), id = seaId(p)
  if (!st.open) { seaNo(p, 'closed'); return }
  if (seaRunOf(st, p)) { seaCard(s, p); return }
  if (String(p.level.dimension) != SEA_DIM) { seaNo(p, 'world'); return }
  if (st.runs.filter(run => !run.gone).length >= SEA.runs || st.runs.length >= 12) { seaNo(p, 'busy'); return }
  let offer = seaOffer(s, st, p), target = seaTarget(s, Math.floor(p.x), Math.floor(p.z), offer.seed, offer.draw.ground)
  if (!target) { seaNo(p, 'far'); return }
  let team = [p].concat(joueurs(s).filter(q => seaId(q) != id && q.isAlive() && !q.isSpectator() && String(q.level.dimension) == SEA_DIM &&
    Math.hypot(q.x - p.x, q.z - p.z) <= SEA.team && !seaRunOf(st, q))).slice(0, 8)
  seaBegin(s, st, p, team, target, offer.seed, offer.draw, false)
}
function seaCallUp(s, p) {
  let st = seaLoad(s), run = seaRunOf(st, p)
  if (!run || run.stage != 'dive' || !run.site) { seaNo(p, 'none'); return }
  if (!run.lifts.length && !run.shut) { seaNo(p, 'empty'); return }
  if (!seaOnDeck(run.site, p)) { seaNo(p, 'deck'); return }
  seaUp(s, st, run, false)
  seaSave(s, st)
}
function seaLeave(s, p) {
  let st = seaLoad(s), run = seaRunOf(st, p)
  if (!run) { seaNo(p, 'none'); return }
  run.m = run.m.filter(id => id != seaId(p))
  p.tell(TR('sea.left').color('gray'))
  if (!run.m.length) seaRemove(s, st, run)
  seaSave(s, st)
}
function seaSwitch(s, p, open) {
  let st = seaLoad(s)
  st.open = open
  seaSave(s, st)
  p.tell(TR(open ? 'sea.on' : 'sea.off').color('gray'))
}
// operator: a chosen ground and sea where one stands, at any depth the bell can reach, without pay
function seaTest(s, p, ground, sea) {
  let st = seaLoad(s), old = seaRunOf(st, p)
  if (old) seaRemove(s, st, old)
  if (String(p.level.dimension) != SEA_DIM) { seaNo(p, 'world'); seaSave(s, st); return }
  let seed = 1 + Math.floor(Math.random() * 1e6)
  seaBegin(s, st, p, [p], { x: Math.floor(p.x), z: Math.floor(p.z) }, seed, { ground: ground, sea: sea }, true)
}
// operator: straight to the next step
function seaSkip(s, p) {
  let st = seaLoad(s), run = seaRunOf(st, p)
  if (!run || !run.done || run.stage == 'ended') { seaNo(p, 'none'); return }
  let draw = seaDrawOf(run)
  if (run.stage == 'rival') { seaDismiss(run.num); seaEnd(s, st, run, false) }
  else if (!run.open) { run.air = SEA.air; seaDig(run, draw, draw.good); seaMembers(s, run).forEach(q => seaLiftButtons(s, q, run)) }
  else { if (!run.lifts.length) run.lifts = ['cargo', 'proof']; seaUp(s, st, run, true) }
  p.tell(TR('sea.skip').color('gray'))
  seaSave(s, st)
}
function seaReset(s, p) {
  let st = seaLoad(s)
  st.runs.slice().forEach(run => seaRemove(s, st, run))
  seaSave(s, st)
  p.tell(TR('sea.reset').color('gray'))
}

// ---------- nothing of the site is broken, used or blown up ----------
BlockEvents.broken(e => {
  if (e.server && seaOwn(e.server, String(e.block.level.dimension), e.block.x, e.block.y, e.block.z)) { opsHandsOff(e.player, 'sea.no.touch'); e.cancel() }
})
BlockEvents.rightClicked(e => {
  if (!e.server) return
  let b = e.block, run = seaOwn(e.server, String(b.level.dimension), b.x, b.y, b.z)
  if (!run) return
  let held = String(e.item ? e.item.id : ''), tool = SEA_TOOL.test(held)
  if (String(b.id) == 'create:hand_crank' && !tool) return
  if (b.y >= SEA.level - 1 && SEA_MACHINE.test(held) && !tool) return
  if (e.player && String(e.hand) == 'MAIN_HAND') {
    let heaps = seaGeo(run).heaps, mark = SEA_MARKS.find(m => Math.abs(heaps[m].x - b.x) + Math.abs(heaps[m].z - b.z) <= 1 && b.y < SEA.level - 1)
    if (mark) seaDigAt(e.server, e.player, run, mark)
  }
  e.cancel()
})
// within "more" blocks of a standing site
const seaNear = (s, dim, x, z, more) => dim == SEA_DIM && seaLoad(s).runs.some(run => run.site && seaInSite(run.site, x, z, more))
;['minecraft:water_bucket', 'minecraft:lava_bucket', 'minecraft:bucket', 'minecraft:powder_snow_bucket', 'minecraft:sponge'].forEach(id => ItemEvents.rightClicked(id, e => {
  if (e.server && seaNear(e.server, String(e.level.dimension), Math.floor(e.player.x), Math.floor(e.player.z), 3)) e.cancel()
}))
BlockEvents.placed('minecraft:sponge', e => {
  if (e.server && seaNear(e.server, String(e.block.level.dimension), e.block.x, e.block.z, 8)) e.cancel()
})
LevelEvents.beforeExplosion(e => {
  if (e.level.getServer() && seaNear(e.level.getServer(), String(e.level.dimension), Math.floor(e.x), Math.floor(e.z), 6)) e.cancel()
})
// Only the one being called may enter: one that comes back with its chunk, or from an earlier start, was already
// replaced (an entity unloaded is lost to the scripts), and would be there twice
;[SEA_FOE_BODY, 'minecraft:villager'].forEach(type => EntityEvents.spawned(type, e => {
  let tags = e.entity.getTags()
  if (!tags.contains('seafoe') && !tags.contains('seafisher')) return
  if (seaMem.coming && tags.contains(seaMem.coming)) seaMem.came = e.entity
  else e.cancel()
}))
// the fisherman of the pontoon answers; those of the hamlets tell what they have seen, at most once in half a minute
ItemEvents.entityInteracted(e => {
  let en = e.target, p = e.entity
  if (String(e.hand) != 'MAIN_HAND' || !p.server) return
  if (en.getTags().contains('seafisher')) { seaCard(p.server, p); e.cancel(); return }
  if (String(en.type) != 'minecraft:villager' || !en.getTags().contains('caladan')) return
  let now = Date.now(), st = seaLoad(p.server)
  if (!st.open || seaRunOf(st, p) || now - (seaMem.near[seaId(p)] || 0) < 30000) return
  seaMem.near[seaId(p)] = now
  seaShowOffer(p.server, p, st)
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
  let test = C.literal('test').requires(op), lift = C.literal('lift'), rival = C.literal('rival')
  SEA_GROUNDS.forEach(g => {
    let one = C.literal(g)
    SEA_STATES.forEach(w => { one = one.then(C.literal(w).executes(later((s, p) => seaTest(s, p, g, w)))) })
    test = test.then(one)
  })
  SEA_LIFTS.forEach(x => { lift = lift.then(C.literal(x).executes(later((s, p) => seaLiftNow(s, p, x)))) })
  Array.from(['pay', 'trick', 'fight']).forEach(x => { rival = rival.then(C.literal(x).executes(later((s, p) => seaRivalTurn(s, p, x)))) })
  e.register(C.literal('dune_sea').executes(later(seaCard))
    .then(C.literal('go').executes(later(seaGo)))
    .then(lift).then(rival).then(test)
    .then(C.literal('up').executes(later(seaCallUp)))
    .then(C.literal('leave').executes(later(seaLeave)))
    .then(C.literal('on').requires(op).executes(later((s, p) => seaSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => seaSwitch(s, p, false))))
    .then(C.literal('offer').requires(op).executes(later((s, p) => seaShowOffer(s, p, seaLoad(s)))))
    .then(C.literal('skip').requires(op).executes(later(seaSkip)))
    .then(C.literal('reset').requires(op).executes(later(seaReset))))
})
