// The great battles of Arrakeen (/dune_fall): the fall of the city, the bombing of Sietch Tabr, the retaking.
// The rules are in dune_fall_engine.js; here the field, the soldiers one sees, the crates and the players.
// All of it happens in a world of its own (dune:arrakeen_war): every block is placed by this script, noted
// before it is placed, and taken away when the battle ends, a restart included. Closed until /dune_fall on.

const FALL_DIM = 'dune:arrakeen_war', FALL_SESSION = 'dfs' + Math.floor(Math.random() * 1e9), FALL_Y = 64
const FALL_X = [-48, 0, 48]                       // left, centre, right
const FALL_DEPOT = { x: 0, z: -60 }, FALL_POST_Z = -34
const FALL_AGAIN = 3600, FALL_GONE = 600          // seconds: before a chapter is played again; an empty field
const FALL_SOLARI = { a: [20, 60, 120], c: [20, 60, 100], b: [30, 30, 200], r: [20, 60, 150] }
// the words of a chapter: those of Rakis have their own prefix
const fallWord = (word, ch) => ch == 'r' ? 'rks.' + word : 'fall.' + word + '.' + ch
const FALL_OURS = { a: ['atreides_trooper'], c: ['fremen_warrior', 'fremen_rifleman'], b: ['fremen_warrior', 'fremen_rifleman'], r: ['atreides_trooper@tegveteran'] }
const FALL_THEIRS = { a: ['harkonnen_trooper', 'harkonnen_rifleman'], c: ['harkonnen_trooper', 'harkonnen_rifleman'], b: ['sardaukar', 'harkonnen_trooper'], r: ['harkonnen_overseer@matre', 'harkonnen_trooper@matretrooper'] }
// [second, structure, x, z]: z of the north-west corner, on the ground
const FALL_BUILD = {
  a: [[0, 'spaceport', -27, -130], [180, 'block_harkonnen_transport', -68, 66], [181, 'block_harkonnen_transport', -20, 72],
    [182, 'block_harkonnen_transport', 28, 66], [600, 'block_frigate_corrino', -11, 84], [720, 'crusher', -16, 6]],
  c: [[0, 'sietch_tabr', -34, -144], [1, 'block_harkonnen_gunship', 56, 6]],
  b: [[0, 'imperial_flagship', -23, 80]],
  r: []
}
const FALL_SIZE = { spaceport: [55, 16, 55], crusher: [33, 17, 33], imperial_flagship: [47, 43, 55], sietch_tabr: [68, 44, 83],
  block_harkonnen_transport: [41, 18, 45], block_harkonnen_gunship: [23, 31, 19], rakis_apron_transport: [35, 22, 51], rakis_apron_noship: [41, 18, 29], block_frigate_corrino: [23, 28, 60] }
// The Sardaukar frigate lands where the middle transport stood: that one has left, its box is emptied first.
const FALL_LEAVES = { block_frigate_corrino: ['block_harkonnen_transport', -20, 72] }
// The gunship of the bombing hangs in the air, east of the lanes (the right one ends at x 55) and some 70
// blocks from the sietch. It is scenery: nobody flies it, so it calls no worm.
const FALL_HIGH = { block_harkonnen_gunship: 30 }
const FALL_JACKS = [[-6, 5], [0, 5], [6, 5]], FALL_RUBBLE = [[-48, -52], [0, -52], [48, -52]]
const FALL_FILL = 32000

const FallPlace = Java.loadClass('net.minecraft.world.level.levelgen.structure.templatesystem.StructurePlaceSettings')
const FallPos = Java.loadClass('net.minecraft.core.BlockPos')
const FallId = Java.loadClass('net.minecraft.resources.ResourceLocation')

// live: a battle or a clearing is under way, or must be read again after a restart
const fallMem = { live: true, run: false, soldiers: 0, summoning: false, last: null, posts: {}, gov: null, carry: {}, woke: false }

const fallLoad = s => {
  // Rhino writes NaN as it is, and cannot read it back: up to 0.1.0 a battle begun with orders of muster saved one
  const x = JSON.parse((longLoad(s.persistentData, 'dune_fall') || '{}').replace(/:NaN\b/g, ':0'))
  return Object.assign({ on: false, treason: false, a: null, c: null, won: false, free: 0, last: {}, stock: {}, raised: 0,
    run: null, clean: [], back: {}, owed: {}, paid: {} }, x)
}
const fallSave = (s, x) => longSave(s.persistentData, 'dune_fall', JSON.stringify(x))
const fallBusy = () => fallMem.run === true        // one great battle at a time (dune_junction.js, dune_battle.js)
const fallLive = () => fallMem.soldiers || 0       // dune_field.js: counted in the soldiers of the planet

const fallDo = (s, cmd) => s.runCommandSilent(`execute in ${FALL_DIM} run ${cmd}`)
const fallIn = p => String(p.level.dimension) == FALL_DIM
const fallLoaded = (s, x, z) => s.getLevel(FALL_DIM).isLoaded(new FallPos(Math.floor(x), FALL_Y, Math.floor(z)))
const fallHere = s => joueurs(s).filter(p => fallIn(p) && !p.isSpectator())
const fallFront = (b, i) => ({ x: FALL_X[i], z: 10 * b.sectors[i].line })
const fallFar = (p, at) => Math.hypot(p.x - at.x, p.z - at.z)
const fallNearest = (players, en) => players.reduce((m, p) => Math.min(m, Math.hypot(p.x - en.x, p.z - en.z)), 1e9)
const fallNow = s => Math.floor(s.overworld().time / 20)
const fallSay = (s, msg) => fallHere(s).forEach(p => p.tell(msg))
const fallSide = i => TR('battle.sector.' + ['left', 'centre', 'right'][i])
const fallClosest = (b, x) => [0, 1, 2].filter(k => !b.sectors[k].lost).sort((k, l) => Math.abs(x - FALL_X[k]) - Math.abs(x - FALL_X[l]))[0]

// ---------- the field ----------
// Every chunk, one command each: forced only while a battle or its clearing goes on
function fallForce(s, add) {
  for (let cx = -5; cx <= 4; cx++) for (let cz = -9; cz <= 8; cz++) fallDo(s, `forceload ${add ? 'add' : 'remove'} ${cx * 16} ${cz * 16}`)
  if (typeof rkdForce == 'function') rkdForce(s, add)
}
// a box to empty, cut in slices that /fill accepts
function fallSlices(box) {
  const out = [], area = (box[3] - box[0] + 1) * (box[5] - box[2] + 1), high = Math.max(1, Math.floor(FALL_FILL / area))
  for (let y = box[1]; y <= box[4]; y += high) out.push([box[0], y, box[2], box[3], Math.min(box[4], y + high - 1), box[5]])
  return out
}
// noted first, placed after: nothing can be left that is not known
function fallNote(s, x, box) {
  x.run.boxes.push(box)
  fallSave(s, x)
}
function fallBlock(s, x, x0, y0, z0, x1, y1, z1, block) {
  fallNote(s, x, [x0, y0, z0, x1, y1, z1])
  if (x0 == x1 && y0 == y1 && z0 == z1) fallDo(s, `setblock ${x0} ${y0} ${z0} ${block}`)
  else fallDo(s, `fill ${x0} ${y0} ${z0} ${x1} ${y1} ${z1} ${block}`)
}
function fallPiece(s, x, piece, px, pz) {
  const size = FALL_SIZE[piece], y = FALL_Y + (FALL_HIGH[piece] || 0), level = s.getLevel(FALL_DIM)
  fallNote(s, x, [px, y, pz, px + size[0] - 1, y + size[1] - 1, pz + size[2] - 1])
  let ok = false
  try {
    let at = new FallPos(px, y, pz), found = level.getStructureManager().get(FallId.parse('dune:' + piece))
    if (found.isPresent()) ok = found.get().placeInWorld(level, at, at, new FallPlace(), level.random, 2)
  } catch (err) { console.error(`dune_fall: ${piece}: ${err}`) }
  if (!ok) console.error(`dune_fall: ${piece} could not be placed`)
}
// the crates, the posts, the rubble and the Wall: what is not in a structure
function fallDress(s, x) {
  const ch = x.run.ch
  fallBlock(s, x, FALL_DEPOT.x, FALL_Y, FALL_DEPOT.z, FALL_DEPOT.x, FALL_Y, FALL_DEPOT.z, 'minecraft:barrel')
  Array.from([0, 1, 2]).forEach(i => fallBlock(s, x, FALL_X[i], FALL_Y, FALL_POST_Z, FALL_X[i], FALL_Y, FALL_POST_Z, 'minecraft:barrel'))
  if (ch == 'c') FALL_RUBBLE.forEach((r, i) => { if (x.run.b.exits[i] < 10) fallBlock(s, x, r[0] - 3, FALL_Y, r[1] - 1, r[0] + 3, FALL_Y + 2, r[1] + 1, 'minecraft:cobbled_deepslate') })
  fallScenery(s, x)
}
// one job of the clearing, each tick
function fallClean(s, x) {
  const job = x.clean.shift()
  if (!job) return
  if (!fallLoaded(s, job[0], job[2]) || !fallLoaded(s, job[3], job[5])) {
    x.clean.unshift(job)
    return
  }
  fallDo(s, `fill ${job[0]} ${job[1]} ${job[2]} ${job[3]} ${job[4]} ${job[5]} minecraft:air`)
  if (x.clean.length) return
  fallSweep(s)
  fallForce(s, false)
}
function fallSweep(s) {
  s.getLevel(FALL_DIM).getEntities().forEach(en => {
    let tags = en.getTags()
    if (!en.isPlayer() && (tags.contains('dfl') == true || tags.contains('dune_npc_gurney') == true || String(en.type) == 'minecraft:item')) en.discard()
  })
}

// ---------- what one sees, staged on the films ----------
// Fall: the flat apron of the port between long low sheds, pylons along its edge, fireballs on the horizon.
// Retaking: a pale plain, the Shield Wall broken open behind the attackers, the Emperor's sphere over its cone.
const FALL_WALL = { z: -80, deep: 4, gap: 16, high: 34 }, FALL_ORB = { x: 46, y: 88, z: 96, r: 6 }
const fallReady = s => Array.from([[-78, -140], [78, -140], [-78, 134], [78, 134], [0, -60]]).every(at => fallLoaded(s, at[0], at[1]))
function fallScenery(s, x) {
  const ch = x.run.ch
  if (ch != 'c') Array.from([0, 1, 2]).forEach(i => Array.from([-3, 3]).forEach(d =>
    fallBlock(s, x, FALL_X[i] + d, FALL_Y, FALL_POST_Z - 2, FALL_X[i] + d, FALL_Y, FALL_POST_Z - 2, 'minecraft:green_banner')))
  if (ch == 'a') Array.from([-1, 1]).forEach(side => {
    let near = side * 70, far = side * 77, x0 = Math.min(near, far), x1 = Math.max(near, far)
    fallNote(s, x, [x0, FALL_Y, -56, x1, FALL_Y + 9, 50])
    fallDo(s, `fill ${x0} ${FALL_Y} -56 ${x1} ${FALL_Y + 6} 50 minecraft:light_gray_concrete`)
    fallDo(s, `fill ${x0 + 1} ${FALL_Y + 7} -56 ${x1 - 1} ${FALL_Y + 8} 50 minecraft:gray_concrete`)
    for (let z = -48; z <= 48; z += 12) fallBlock(s, x, side * 63, FALL_Y, z, side * 63, FALL_Y + 5, z, 'minecraft:polished_andesite')
  })
  if (ch != 'b') return
  // the Wall: columns of rock of uneven height, closed until the atomics
  fallNote(s, x, [-80, FALL_Y, FALL_WALL.z, 79, FALL_Y + FALL_WALL.high, FALL_WALL.z + FALL_WALL.deep])
  for (let cx = -80, k = 0; cx < 80; cx += 8, k++) {
    let high = 16 + (k * 11 + 5) % 17
    fallDo(s, `fill ${cx} ${FALL_Y} ${FALL_WALL.z} ${cx + 7} ${FALL_Y + high} ${FALL_WALL.z + FALL_WALL.deep} minecraft:${k % 3 ? 'red_sandstone' : 'terracotta'}`)
  }
  const o = FALL_ORB, r = o.r
  fallNote(s, x, [o.x - 9, FALL_Y, o.z - 9, o.x + 9, o.y + r, o.z + 9])
  for (let k = 0; k <= 8; k++) fallDo(s, `fill ${o.x - 8 + k} ${FALL_Y + k * 2} ${o.z - 8 + k} ${o.x + 8 - k} ${FALL_Y + k * 2 + 1} ${o.z + 8 - k} minecraft:smooth_sandstone`)
  for (let dy = -r; dy <= r; dy++) {
    let ring = Math.sqrt(r * r - dy * dy)
    for (let dx = -Math.floor(ring); dx <= ring; dx++) {
      let half = Math.floor(Math.sqrt(ring * ring - dx * dx))
      fallDo(s, `fill ${o.x + dx} ${o.y + dy} ${o.z - half} ${o.x + dx} ${o.y + dy} ${o.z + half} minecraft:iron_block`)
    }
  }
}
// the atomics: a fireball that fills the horizon, and the Wall is open
function fallBreach(s) {
  const z = FALL_WALL.z + 2, g = FALL_WALL.gap
  fallDo(s, `particle minecraft:flash 0 ${FALL_Y + 12} ${z} 8 6 2 0 30 force`)
  fallDo(s, `particle minecraft:explosion_emitter 0 ${FALL_Y + 16} ${z} 20 12 4 0 60 force`)
  fallDo(s, `particle minecraft:campfire_signal_smoke 0 ${FALL_Y + 30} ${z} 14 8 4 0.02 250 force`)
  fallDo(s, `playsound minecraft:entity.generic.explode master @a 0 ${FALL_Y} -60 12 0.4`)
  fallDo(s, `fill ${-g} ${FALL_Y} ${FALL_WALL.z} ${g - 1} ${FALL_Y + FALL_WALL.high} ${FALL_WALL.z + FALL_WALL.deep} minecraft:air`)
}
// fires far off while the port falls
function fallHorizon(s) {
  const x = Math.floor(Math.random() * 120) - 60
  fallDo(s, `particle minecraft:explosion_emitter ${x} ${FALL_Y + 26} 75 6 4 6 0 5 force`)
  fallDo(s, `particle minecraft:flame ${x} ${FALL_Y + 22} 75 6 5 6 0.05 200 force`)
}
// the storm of the retaking: pale dust around each player, nothing else is touched
function fallDust(s, here) {
  here.forEach(p => fallDo(s, `particle minecraft:dust 0.82 0.72 0.55 3 ${p.x} ${p.y + 3} ${p.z} 9 4 9 0 140 force ${p.username}`))
}
// the warning: a furrow of dust across the lane
function fallWormSign(s, f, left) {
  fallDo(s, `particle minecraft:dust 0.55 0.4 0.25 3 ${f.x} ${FALL_Y + 0.5} ${f.z + 6} 8 0.3 1.5 0 90 force`)
  if (left > 0 && left <= 6) fallDo(s, `playsound minecraft:entity.warden.heartbeat master @a ${f.x} ${FALL_Y} ${f.z} 6 0.5`)
}
// three mouths abreast in a wall of dust, as in the second film: drawn, never built
function fallWormRise(s, f) {
  Array.from([-9, 0, 9]).forEach((dx, n) => {
    let high = n == 1 ? 7 : 5
    for (let k = 0; k < 16; k++) {
      let a = k * Math.PI / 8
      fallDo(s, `particle minecraft:dust 0.35 0.24 0.15 4 ${(f.x + dx + 4 * Math.cos(a)).toFixed(2)} ${(FALL_Y + high + 4 * Math.sin(a)).toFixed(2)} ${f.z + 6} 0.4 0.4 0.4 0 8 force`)
    }
  })
  fallDo(s, `particle minecraft:campfire_signal_smoke ${f.x} ${FALL_Y + 6} ${f.z + 3} 10 5 2 0.02 180 force`)
  fallDo(s, `playsound minecraft:entity.warden.roar master @a ${f.x} ${FALL_Y} ${f.z} 8 0.5`)
}

// ---------- who may play what ----------
// the night of treason of any House lived once, or the story night of any player: every House can get there
function fallTreason(s, x) {
  if (x.treason) return true
  const nights = JSON.parse(String(s.persistentData.getString('dune_betrayal') || '{}'))
  x.treason = Object.keys(nights).some(k => nights[k] && nights[k].stage == 'done') || joueurs(s).some(p => storyWon(p, 'betrayal'))
  return x.treason
}
function fallMay(s, x, ch) {
  if (x.run || x.clean.length) return false
  if (x.last[ch] !== undefined && fallNow(s) - x.last[ch] < FALL_AGAIN) return false
  if (ch == 'r') return rakisMay(s)
  if (ch == 'a') return fallTreason(s, x)
  if (ch == 'c') return x.a !== null
  return x.c !== null
}

function fallStart(s, p, ch, forced) {
  const x = fallLoad(s)
  if (!(ch == 'r' ? x.ron : x.on) && !forced) { p.tell(TR('fall.closed').color('gray')); return false }
  if (x.run || x.clean.length || battleBusy() || frontMem.muster || (typeof jnBusy == 'function' && jnBusy())) { p.tell(TR('battle.busy').color('red')); return false }
  if (!forced && !fallMay(s, x, ch)) { p.tell(TR(fallWord('locked', ch)).color('red')); return false }
  const n = battleClamp(joueurs(s).length, 1, 8), b = fallNew(ch, n, ch == 'b' ? x.free : 0, x.stock)
  if (!b) return false
  if (x.raised) { battleRaise(b, x.raised); b.army0 += x.raised }
  x.stock = {}
  x.raised = 0
  x.run = { ch: ch, b: b, boxes: [], built: [], ids: [], alone: 0 }
  fallSave(s, x)
  fallForce(s, true)
  fallMem.live = true
  fallMem.run = true
  fallMem.posts = {}
  fallMem.carry = {}
  fallMem.gov = null
  joueurs(s).forEach(q => dvTellraw(s, q, [TO(fallWord('called', ch)), ' ', dvButton('fall.join.button', 'green', '/dune_fall join')]))
  return true
}

// ---------- in and out ----------
function fallJoin(s, p) {
  const x = fallLoad(s), id = frontId(p)
  if (!x.run) { p.tell(TR('fall.nothing').color('gray')); return }
  if (!fallLoaded(s, FALL_DEPOT.x, FALL_DEPOT.z)) { p.tell(TR('fall.wait').color('gray')); return }
  if (!fallIn(p)) x.back[id] = [String(p.level.dimension), p.x, p.y, p.z, yawOf(p)]
  if (x.run.ids.indexOf(id) < 0) {
    x.run.ids.push(id)
    if (['harkonnen', 'corrino'].indexOf(getFaction(p)) >= 0) p.tell(TR('fall.volunteer').color('yellow'))
  }
  fallSave(s, x)
  fallDepot(s, p)
}
function fallDepot(s, p) {
  graceful(s, p)
  fallDo(s, `tp ${p.username} ${FALL_DEPOT.x + 0.5} ${FALL_Y} ${FALL_DEPOT.z - 3.5} 0 0`)
}
// back to where they came from; with nothing kept, to the port of Arrakis
function fallBack(s, p, x) {
  const id = frontId(p), at = x.back[id]
  delete fallMem.carry[id]
  if (!at) { dvSend(s, p, 'arrakis'); return }
  graceful(s, p)
  s.runCommandSilent(`execute in ${at[0]} run tp ${p.username} ${at[1]} ${at[2]} ${at[3]} ${at[4]} 0`)
  delete x.back[id]
}

function fallPay(s, x, p) {
  const id = frontId(p), owed = x.owed[id]
  if (!owed) return
  delete x.owed[id]
  frontGive(s, p, owed, 'fall')
}

// ---------- the end ----------
// For the play log, which reads done and lost: the retaking is won or lost, the others have a poor, fair or good end
const FALL_NAMES = { a: 'arrakeen', c: 'tabr', b: 'retaking', r: 'rakis' }
function fallOutcome(x, ch, tier, won) {
  const how = ch == 'b' && !won ? 'lost' : 'done'
  x.ends = (x.ends || 0) + 1
  if (!x[how]) x[how] = {}
  x[how][FALL_NAMES[ch] + (ch == 'b' ? '' : '|' + ['poor', 'fair', 'good'][tier] + '_end')] = x.ends
}
function fallEnd(s, x) {
  const run = x.run, b = run.b, ch = run.ch
  const tier = ch == 'r' ? rakisTier(b) : ch == 'b' ? (b.result == 'won' ? 2 : 0) : fallTier(b)
  x.last[ch] = fallNow(s)
  if (ch == 'a') {
    x.a = Math.max(x.a === null ? 0 : x.a, tier)
    x.free = fallFree(x.a)
  }
  if (ch == 'c') x.c = Math.max(x.c === null ? 0 : x.c, tier)
  if (b.result == 'won') x.won = true
  fallOutcome(x, ch, tier, b.result == 'won')
  // once by chapter and by player
  run.ids.forEach(id => {
    const key = ch + ':' + id
    if (x.paid[key] || (ch == 'b' && b.result != 'won')) return
    x.paid[key] = 1
    x.owed[id] = (x.owed[id] || 0) + FALL_SOLARI[ch][tier]
  })
  if (ch == 'r') rakisEnd(s, b, tier)
  else if (ch == 'b') s.tell(TR(b.result == 'won' ? 'fall.end.won' : 'fall.end.failed').color(b.result == 'won' ? 'gold' : 'red'))
  else s.tell(TR('fall.end.' + ch + '.' + tier, String(b.civ.safe), String(b.army)).color('gold'))
  joueurs(s).forEach(p => { fallPay(s, x, p); if (fallIn(p)) fallBack(s, p, x) })
  fallClose(s, x)
}
function fallClose(s, x) {
  const boxes = x.run.boxes
  x.run = null
  boxes.forEach(box => fallSlices(box).forEach(c => x.clean.push(c)))
  // with nothing to empty there is nothing to hold loaded
  if (!x.clean.length) fallForce(s, false)
  fallSweep(s)
  s.runCommandSilent('bossbar remove dune:fall')
  fallMem.live = true
  fallMem.run = false
  fallMem.soldiers = 0
  fallMem.posts = {}
}

// ---------- the soldiers one sees ----------
// k: the place in the ranks, eight abreast
function fallSummon(s, ch, ours, i, at, to, order, k) {
  const kinds = (ours ? FALL_OURS : FALL_THEIRS)[ch], side = ours ? 'ours' : 'theirs'
  const kind = kinds[Math.floor(Math.random() * kinds.length)].split('@')
  // '@look': an errand costume, as in the operations
  const look = kind[1] ? `,CustomName:'{"translate":"dune.errant.${kind[1]}","insertion":"dune:errants/${kind[1]}"}'` : ''
  const px = at.x - 7 + k % 8 * 2, pz = at.z + Math.floor(k / 8) % 6 * (ours ? -2 : 2)
  if (!fallLoaded(s, px, pz) || !fallLoaded(s, to.x, to.z)) return null
  fallMem.summoning = true
  fallMem.last = null
  try {
    fallDo(s, `summon dune_creatures:${kind[0]} ${px + 0.5} ${FALL_Y} ${pz + 0.5} {Tags:["dfl","dfl_${side}","${FALL_SESSION}","fsec${i}"],` +
      `DuneSide:"${side}",DuneGroup:"f${i}",DuneOrder:"${order}",DunePost:[I;${Math.floor(to.x)},${FALL_Y},${Math.floor(to.z)}],PersistenceRequired:1b,` +
      `HandDropChances:[0.0f,0.0f],DeathLootTable:"minecraft:empty"${look}}`)
  } finally { fallMem.summoning = false }
  return fallMem.last
}
function fallScan(s) {
  const out = []
  s.getLevel(FALL_DIM).getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.isEmpty() || !en.isAlive() || tags.contains('dfl') != true) return
    if (tags.contains(FALL_SESSION) != true) { en.discard(); return }
    out.push({ en: en, ours: tags.contains('dfl_ours') == true, sec: battleTagged(en, 'fsec'), follow: tags.contains('dfl_follow') == true })
  })
  return out
}
// a company told to hold, or whose player left: its men go back to the line of their sector, or away with it
function fallRejoin(b, all) {
  return all.filter(r => {
    if (!r.follow) return true
    const id = battleTagged(r.en, 'ffol'), c = b.companies.filter(q => q.id == id)[0]
    if (c && c.n > 0 && c.order == 'follow') return true
    if (!c || c.n <= 0) { r.en.discard(); return false }
    r.en.removeTag('dfl_follow')
    r.en.removeTag('ffol' + id)
    r.en.removeTag('fsec' + r.sec)
    r.en.addTag('fsec' + c.sector)
    r.follow = false
    r.sec = c.sector
    delete fallMem.posts['ours' + c.sector] // the line gets its order again, and they hear it
    return true
  })
}
// the real ones: a share of each sector, never above the limit; those who follow walk with their player
function fallShow(s, x, limit) {
  const b = x.run.b, here = fallHere(s), all = fallRejoin(b, fallScan(s)), mute = fallStorm(b)
  const want = []
  Array.from([0, 1, 2]).forEach(i => {
    want.push({ key: 'ours' + i, ours: true, i: i, follow: false, n: b.sectors[i].lost ? 0 : b.companies.reduce((m, c) => m + (c.sector == i && c.order != 'follow' ? c.n : 0), 0) })
    want.push({ key: 'theirs' + i, ours: false, i: i, follow: false, n: b.sectors[i].lost ? 0 : Math.ceil(b.sectors[i].foe) })
  })
  b.companies.filter(c => c.order == 'follow' && c.n > 0).forEach(c => want.push({ key: 'f' + c.id, ours: true, i: c.sector, follow: true, n: c.n, owner: c.owner, id: c.id }))
  // the companies that walk with a player are seen first: at most half of the room is theirs
  const followers = want.filter(w => w.follow), mine = Math.floor(limit / 2 / Math.max(1, followers.length))
  followers.forEach(w => w.need = Math.min(w.n, mine))
  const taken = followers.reduce((m, w) => m + w.need, 0), lines = want.filter(w => !w.follow)
  const total = lines.reduce((m, w) => m + w.n, 0), share = total > limit - taken ? (limit - taken) / total : 1
  lines.forEach(w => w.need = Math.floor(w.n * share))
  const short = []
  let budget = 8, live = 0
  want.forEach(w => {
    const front = fallFront(b, w.i), men = b.companies.filter(c => c.sector == w.i && c.n > 0 && c.order != 'follow')
    const attack = w.ours && men.reduce((m, c) => m + (c.order == 'attack' ? c.n : 0), 0) * 2 > men.reduce((m, c) => m + c.n, 0)
    const leader = w.follow ? here.filter(p => frontId(p) == w.owner)[0] : null
    let order = w.ours ? (attack ? 'attack' : 'hold') : 'attack', who = ''
    let to = { x: front.x, z: front.z + (w.ours ? (attack ? 6 : -8) : -6) }
    if (leader) { order = 'escort'; who = String(leader.uuid); to = { x: leader.x, z: leader.z } }
    let have = all.filter(r => w.follow ? r.follow && r.en.getTags().contains('ffol' + w.id) == true : !r.follow && r.ours == w.ours && r.sec == w.i)
    const need = w.need, post = order + ':' + who + ':' + b.sectors[w.i].line + ':' + mute
    // an order is given when it changes, never again each second
    if (fallMem.posts[w.key] != post && fallLoaded(s, to.x, to.z)) {
      fallMem.posts[w.key] = post
      have.forEach(r => { r.en.frontOrder(order, Math.floor(to.x), FALL_Y, Math.floor(to.z), who); r.en.frontNoShot(mute) })
    }
    if (have.length > need) {
      have.sort((r, q) => fallNearest(here, q.en) - fallNearest(here, r.en)).slice(0, have.length - need).forEach(r => r.en.discard())
      have = have.slice(have.length - need)
    }
    live += have.length
    if (have.length < need) short.push({ w: w, order: order, who: who, to: to, front: front, leader: leader, have: have.length, need: need })
  })
  // every surplus is gone before anyone is added, and the followers are served first
  short.sort((r, q) => (q.w.follow ? 1 : 0) - (r.w.follow ? 1 : 0)).forEach(r => {
    const w = r.w, order = r.order, who = r.who, to = r.to, front = r.front, leader = r.leader
    // ours come from behind, theirs from the far side: more than forty blocks apart
    const from = leader ? { x: leader.x, z: leader.z - 5 } : { x: front.x, z: front.z + (w.ours ? -22 : 34) }
    for (let k = r.have; k < r.need && budget > 0; k++) {
      let en = fallSummon(s, x.run.ch, w.ours, w.i, from, to, order, k)
      if (!en) break
      if (w.follow) { en.addTag('dfl_follow'); en.addTag('ffol' + w.id) }
      en.frontOrder(order, Math.floor(to.x), FALL_Y, Math.floor(to.z), who)
      en.frontNoShot(mute)
      budget--
      live++
    }
  })
  fallMem.soldiers = live
}

// ---------- once a second ----------
// a mark on the ground five seconds before, then the blast: no block is touched
function fallSalvo(s, x, axis) {
  if (x.run.mark) return
  const b = x.run.b, i = Math.floor(Math.random() * 3)
  x.run.mark = { x: FALL_X[i] + Math.floor(Math.random() * 25) - 12, z: (axis ? -20 : 0) + Math.floor(Math.random() * 25) - 12 + 10 * b.sectors[i].line, wait: 5 }
  fallHere(s).forEach(p => p.setStatusMessage(TR('fall.salvo').color('red')))
}
// the fire leaves the gunship: a flash on its firing face while the mark burns, then a streak down to it
const FALL_GUN = FALL_BUILD.c[1], FALL_MUZZLE = { x: FALL_GUN[2] + 11, y: FALL_Y + FALL_HIGH[FALL_GUN[1]] + 8, z: FALL_GUN[3] }
function fallGuns(s, m) {
  const o = FALL_MUZZLE
  fallDo(s, `particle minecraft:flame ${o.x} ${o.y} ${o.z} 2 2 0.3 0.05 40 force`)
  fallDo(s, `particle minecraft:large_smoke ${o.x} ${o.y + 1} ${o.z} 2 2 0.5 0.02 20 force`)
  if (m.wait > 0) return
  for (let k = 1; k <= 24; k++) {
    let t = k / 25
    fallDo(s, `particle minecraft:flame ${(o.x + (m.x - o.x) * t).toFixed(1)} ${(o.y + (FALL_Y + 1 - o.y) * t).toFixed(1)} ${(o.z + (m.z - o.z) * t).toFixed(1)} 0.3 0.3 0.3 0.01 6 force`)
  }
  fallDo(s, `playsound minecraft:entity.generic.explode master @a ${o.x} ${o.y} ${o.z} 6 0.5`)
}
function fallBlast(s, x) {
  const m = x.run.mark
  if (!m) return
  fallDo(s, `particle minecraft:dust 1 0.2 0.1 2 ${m.x} ${FALL_Y + 0.3} ${m.z} 2.5 0.1 2.5 0 60 force`)
  --m.wait
  if (x.run.ch == 'c') fallGuns(s, m)
  if (m.wait > 0) return
  fallDo(s, `particle minecraft:explosion_emitter ${m.x} ${FALL_Y + 1} ${m.z} 2 1 2 0 6 force`)
  fallDo(s, `playsound minecraft:entity.generic.explode master @a ${m.x} ${FALL_Y} ${m.z} 6 0.8`)
  fallHere(s).filter(p => fallFar(p, m) <= 5 && !p.isCreative()).forEach(p => fallDo(s, `damage ${p.username} 8 minecraft:explosion`))
  fallScan(s).filter(r => Math.hypot(r.en.x - m.x, r.en.z - m.z) <= 5).forEach(r => r.en.setHealth(Math.max(1, r.en.getHealth() - 12)))
  x.run.mark = null
}

function fallEvents(s, x, events) {
  events.forEach(e => {
    if (e.k == 'wave') fallSay(s, TR(fallWord('wave', x.run.ch)).color('red'))
    else if (e.k == 'soon') fallSay(s, TR('fall.soon', fallSide(e.sector)).color('gold'))
    else if (e.k == 'lost') fallSay(s, TR('fall.sector.lost', fallSide(e.sector)).color('dark_red'))
    else if (e.k == 'crusher') {
      fallSay(s, TR('fall.crusher', fallSide(e.sector)).color('red'))
      FALL_JACKS.forEach(j => fallBlock(s, x, j[0], FALL_Y, j[1], j[0], FALL_Y, j[1], 'minecraft:piston'))
      x.run.jacks = [0, 0, 0]
    } else if (e.k == 'gurney') {
      fallSay(s, TR('fall.gurney').color('gold'))
      fallDo(s, `easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/gurney.npc.snbt ${FALL_X[2]} ${FALL_Y} ${FALL_POST_Z + 6}`)
    } else if (e.k == 'thopter') fallSay(s, TR('fall.thopter', String(x.run.b.civ.safe)).color('aqua'))
    else if (e.k == 'salvo') fallSalvo(s, x, e.axis)
    else if (e.k == 'group') fallSay(s, TR('fall.group', fallSide(e.exit)).color('gold'))
    else if (e.k == 'out') fallSay(s, TR('fall.out', String(e.n)).color('aqua'))
    else if (e.k == 'charge') fallSay(s, TR(e.ready ? 'fall.charge.ready' : 'fall.charge.late').color('gold'))
    else if (e.k == 'breach') {
      fallSay(s, TR('fall.breach').color('gold'))
      fallBreach(s)
    } else if (e.k == 'reinforce') fallSay(s, TR(e.korba ? 'fall.korba' : 'fall.gurney.wave', String(e.n)).color('green'))
    else if (e.k == 'ring') fallSay(s, TR('fall.ring').color('gold'))
    else if (e.k.indexOf('rk_') == 0) rakisEvent(s, x, e)
  })
}

// jacks of the crusher, rubble of the exits: hold by them
function fallWorks(s, x, here) {
  const run = x.run, b = run.b
  if (run.ch == 'r') rakisWorks(s, x, here)
  if (run.jacks) FALL_JACKS.forEach((j, k) => {
    if (run.jacks[k] >= 5) return
    const by = here.filter(p => fallFar(p, { x: j[0], z: j[1] }) <= 3)[0]
    run.jacks[k] = by ? run.jacks[k] + 1 : 0
    if (by) by.setStatusMessage(TR('fall.jack', String(run.jacks[k])).color('yellow'))
    if (run.jacks[k] >= 5) {
      b.jacks++
      fallDo(s, `setblock ${j[0]} ${FALL_Y} ${j[1]} minecraft:air`)
      fallSay(s, TR('fall.jack.done', String(b.jacks)).color('green'))
    }
  })
  if (run.ch == 'c') FALL_RUBBLE.forEach((r, i) => {
    if (b.exits[i] >= 10 || b.t < 240 + 160 * i) return
    const by = here.filter(p => fallFar(p, { x: r[0], z: r[1] }) <= 6)
    if (!by.length) return
    b.exits[i] += by.length
    by[0].setStatusMessage(TR('fall.rubble', String(Math.min(10, b.exits[i]))).color('yellow'))
    if (b.exits[i] >= 10) fallDo(s, `fill ${r[0] - 3} ${FALL_Y} ${r[1] - 1} ${r[0] + 3} ${FALL_Y + 2} ${r[1] + 1} minecraft:air`)
  })
}

// crates: picked up at the depot, set down at a sector's post. Carried in memory: nothing goes in a bag
function fallCrates(s, x, here) {
  const b = x.run.b
  here.forEach(p => {
    const id = frontId(p), has = fallMem.carry[id]
    if (!has) {
      if (fallFar(p, FALL_DEPOT) > 3) return
      let need = fallNeed(b)
      if (!need) return
      fallMem.carry[id] = need.good
      p.tell(TR('fall.crate.taken', TR('fall.good.' + need.good), fallSide(need.sector)).color('yellow'))
      return
    }
    s.runCommandSilent(`effect give ${p.username} minecraft:slowness 2 0 true`)
    const i = [0, 1, 2].filter(k => !b.sectors[k].lost && fallFar(p, { x: FALL_X[k], z: FALL_POST_Z }) <= 5)[0]
    if (i === undefined) return
    fallCrate(b, has, i)
    delete fallMem.carry[id]
    p.tell(TR('fall.crate.given', TR('fall.good.' + has)).color('green'))
  })
}

// thumpers: a lane across a sector, shown twenty seconds before the worms take it
function fallThumper(s, p) {
  const x = fallLoad(s), run = x.run
  if (!run || run.ch != 'b' || !fallIn(p)) return
  const b = run.b, i = fallClosest(b, p.x)
  if (b.t < 700 || b.t >= 1060 || b.worms >= 3 || run.lane || i === undefined) { p.tell(TR('fall.thumper.no').color('gray')); return }
  run.lane = { sector: i, at: Math.max(720, b.t + 20) }
  fallSave(s, x)
  fallSay(s, TR('fall.thumper', fallSide(i)).color('red'))
}
function fallLane(s, x) {
  const run = x.run, b = run.b, lane = run.lane
  if (!lane) return
  const f = fallFront(b, lane.sector)
  fallWormSign(s, f, Math.max(0, lane.at - b.t))
  if (b.t < lane.at) return
  const killed = fallWorm(b, lane.sector)
  fallWormRise(s, f)
  fallHere(s).filter(p => Math.abs(p.x - f.x) <= 14 && Math.abs(p.z - f.z - 6) <= 5 && !p.isCreative()).forEach(p => fallDo(s, `damage ${p.username} 10 minecraft:fall`))
  fallSay(s, TR('fall.worm', String(Math.round(killed))).color('green'))
  run.lane = null
}

function fallBar(s, x) {
  const b = x.run.b, left = Math.max(0, FALL_LENGTH[b.ch] - b.t)
  s.runCommandSilent('bossbar add dune:fall ""')
  s.runCommandSilent(`bossbar set dune:fall name ${TJ((b.ch == 'r' ? 'rks.bar.' : 'fall.bar.') + fallPhase(b), 'gold', String(Math.ceil(left / 60)), String(b.army), String(fallFoes(b)))}`)
  s.runCommandSilent(`bossbar set dune:fall max ${FALL_LENGTH[b.ch]}`)
  s.runCommandSilent(`bossbar set dune:fall value ${left}`)
  s.runCommandSilent(`bossbar set dune:fall players @a[nbt={Dimension:"${FALL_DIM}"}]`)
}

function fallSecondGame(s) {
  const x = fallLoad(s), run = x.run
  // nobody stays in that world with no battle of theirs
  joueurs(s).forEach(p => {
    if (!fallIn(p) || p.isCreative() || p.isSpectator()) return
    if (run && run.ids.indexOf(frontId(p)) >= 0) return
    fallBack(s, p, x)
    fallSave(s, x)
  })
  if (!run) {
    fallMem.run = false
    if (!x.clean.length) fallMem.live = false
    else fallForce(s, true)     // a restart drops nothing, but a chunk may have been let go
    return
  }
  fallMem.run = true
  const b = run.b, here = fallHere(s)
  if (!fallReady(s)) { fallForce(s, true); return }
  if (!run.built.length) {
    fallDress(s, x)
    run.built.push('dress')
  }
  // one structure a second
  const next = FALL_BUILD[run.ch].filter(j => j[0] <= b.t && run.built.indexOf(j[1] + j[2]) < 0)[0]
  if (next) {
    run.built.push(next[1] + next[2])
    let gone = FALL_LEAVES[next[1]], size = gone && FALL_SIZE[gone[0]]
    if (gone) fallSlices([gone[1], FALL_Y, gone[2], gone[1] + size[0] - 1, FALL_Y + size[1] - 1, gone[2] + size[2] - 1]).forEach(c => fallDo(s, `fill ${c.join(' ')} minecraft:air`))
    fallPiece(s, x, next[1], next[2], next[3])
  }
  // nobody on the field: the figures wait, then it is given up
  run.alone = here.length ? 0 : run.alone + 1
  if (!here.length) {
    fallLeft(b)
    fallScan(s).forEach(r => r.en.discard())
    fallMem.soldiers = 0
    fallMem.posts = {}
    s.runCommandSilent('bossbar remove dune:fall')
    if (run.alone >= FALL_GONE) { s.tell(TR('fall.abandoned').color('gray')); fallClose(s, x) }
    fallSave(s, x)
    return
  }
  // the orders of a player who is gone are dropped
  const ids = here.map(p => frontId(p))
  b.companies.forEach(c => { if (c.owner && ids.indexOf(c.owner) < 0) { c.order = 'hold'; c.owner = '' } })
  b.companies.filter(c => c.order == 'follow').forEach(c => {
    const p = here.filter(q => frontId(q) == c.owner)[0]
    if (!p) return
    const i = fallClosest(b, p.x)
    if (i !== undefined) c.sector = i
  })
  b.sectors.forEach((c, i) => c.player = here.some(p => fallFar(p, fallFront(b, i)) <= 24))
  fallWorks(s, x, here)
  fallCrates(s, x, here)
  // the door of the ship is held by a player
  if (run.ch == 'b' && b.t >= 1620 && !here.some(p => fallFar(p, { x: 0, z: 78 }) <= 10)) b.door = 0
  fallLane(s, x)
  fallBlast(s, x)
  fallEvents(s, x, fallSecond(b))
  // the ground behind the lines of Rakis (dune_rakis_decor.js)
  if (run.ch == 'r' && !b.result && typeof rkdSecond == 'function') rkdSecond(s, x)
  // the shields fall, then fire from above
  if (run.ch == 'a' && b.t < 180 && b.t % 20 == 0) fallSalvo(s, x, 0)
  if (fallStorm(b)) fallDust(s, here)
  if (run.ch == 'a' && b.t % 6 == 0) fallHorizon(s)
  if (b.result) { fallEnd(s, x); fallSave(s, x); return }
  const cap = fallAt(FALL_REAL, b.n)
  if (!fallMem.gov) fallMem.gov = battleGovernNew(cap)
  battleGovern(fallMem.gov, battleTickTime(s), cap)
  fallShow(s, x, fallMem.gov.limit)
  fallBar(s, x)
  fallSave(s, x)
}

// ---------- events ----------
ServerEvents.tick(e => {
  const s = e.server
  if (!fallMem.woke) {
    fallMem.woke = true
    if (!s.persistentData.getString('dune_fall')) fallMem.live = false
  }
  if (!fallMem.live) return
  if (s.tickCount % 20 == 9) fallSecondGame(s)
  else if (s.tickCount % 2 == 0) {
    let x = fallLoad(s)
    if (x.run || !x.clean.length) return
    fallClean(s, x)
    fallSave(s, x)
  }
})

EntityEvents.spawned(e => { if (fallMem.summoning) fallMem.last = e.entity })

PlayerEvents.loggedIn(e => {
  const p = e.player, s = e.server
  s.scheduleInTicks(40, () => {
    const x = fallLoad(s), mine = x.run && x.run.ids.indexOf(frontId(p)) >= 0
    if (x.owed[frontId(p)]) fallPay(s, x, p)
    if (fallIn(p) && !p.isCreative()) {
      if (mine) fallDepot(s, p)
      else fallBack(s, p, x)
    } else if (x.run) dvTellraw(s, p, [TO(fallWord('called', x.run.ch)), ' ', dvButton('fall.join.button', 'green', '/dune_fall join')])
    fallSave(s, x)
  })
})

// a soldier killed by a player counts in the figures; a player who falls wakes at the depot with all they carry
EntityEvents.death(e => {
  const en = e.entity
  if (en.isPlayer()) {
    if (!fallMem.run || !fallIn(en)) return
    en.setHealth(en.getMaxHealth())
    delete fallMem.carry[frontId(en)]
    fallDepot(e.server, en)
    e.server.runCommandSilent(`effect give ${en.username} minecraft:slowness 10 2 true`)
    e.server.runCommandSilent(`effect give ${en.username} minecraft:weakness 10 1 true`)
    en.tell(TR('fall.down').color('red'))
    e.cancel()
    return
  }
  if (!fallMem.run) return
  const tags = en.getTags()
  if (tags.contains('dfl') != true || !e.source.player) return
  const x = fallLoad(e.server)
  if (!x.run) return
  fallKill(x.run.b, battleTagged(en, 'fsec'), tags.contains('dfl_ours') == true)
  fallSave(e.server, x)
})

// the field is not to be dug, built on or emptied
BlockEvents.broken(e => { if (String(e.level.dimension) == FALL_DIM && !e.player.isCreative()) e.cancel() })
BlockEvents.placed(e => { if (e.entity && e.entity.isPlayer() && String(e.level.dimension) == FALL_DIM && !e.entity.isCreative()) e.cancel() })
BlockEvents.rightClicked(e => {
  if (String(e.level.dimension) == FALL_DIM && !e.player.isCreative() && /chest|barrel|shulker|hopper|furnace|dispenser|dropper/.test(String(e.block.id))) e.cancel()
})
LevelEvents.beforeExplosion(e => { if (String(e.level.dimension) == FALL_DIM) e.cancel() })

// ---------- the card and the commands ----------
function fallCard(s, p) {
  const x = fallLoad(s)
  if (!x.on && !x.run) { p.tell(TR('fall.closed').color('gray')); return }
  p.tell(TR('fall.title').color('gold'))
  const run = x.run
  if (!run) {
    Array.from(['a', 'c', 'b']).forEach(ch => {
      const open = fallMay(s, x, ch)
      dvTellraw(s, p, [TO('fall.name.' + ch), ' ', open ? dvButton('fall.start.button', 'green', `/dune_fall start ${ch}`) : TO('fall.locked.' + ch)])
    })
    dvTellraw(s, p, [dvButton('fall.supply.button', 'yellow', '/dune_fall supply')])
    fallSave(s, x)
    return
  }
  if (!fallIn(p)) { dvTellraw(s, p, [TO(fallWord('name', run.ch)), ' ', dvButton('fall.join.button', 'green', run.ch == 'r' ? '/dune_rakis join' : '/dune_fall join')]); return }
  const b = run.b, names = ['left', 'centre', 'right']
  b.sectors.forEach((c, i) => p.tell(c.lost ? TR('fall.row.lost', TR('battle.sector.' + names[i]))
    : TR('fall.row', TR('battle.sector.' + names[i]), String(b.companies.reduce((m, k) => m + (k.sector == i ? k.n : 0), 0)), String(Math.ceil(c.foe)),
      String(Math.floor(c.stock.water)), String(Math.floor(c.stock.bread)), String(Math.floor(c.stock.powder)), String(Math.floor(c.stock.sheet)))))
  b.companies.filter(c => c.n > 0).forEach(c => {
    const line = [TO('fall.company', String(c.id), String(c.n), TO('battle.sector.' + names[c.sector]), TO('fall.order.' + c.order)), ' ']
    Array.from([0, 1, 2]).forEach(i => line.push(dvButton('fall.go.' + names[i], 'aqua', `/dune_fall order ${c.id} hold ${i}`), ' '))
    line.push(dvButton('fall.order.attack', 'red', `/dune_fall order ${c.id} attack ${c.sector}`), ' ',
      dvButton('fall.order.follow', 'green', `/dune_fall order ${c.id} follow ${c.sector}`))
    if (run.ch == 'a' && b.t >= 960 && b.t < 1200) line.push(' ', dvButton('fall.order.escort', 'gold', `/dune_fall order ${c.id} escort 2`))
    if (run.ch == 'r' && b.t < RK_HAUL[1]) line.push(' ', dvButton('fall.order.escort', 'gold', `/dune_fall order ${c.id} escort ${c.sector}`))
    dvTellraw(s, p, line)
  })
  if (run.ch == 'b' && b.t >= 700 && b.t < 1060) dvTellraw(s, p, [dvButton('fall.thumper.button', 'gold', '/dune_fall thumper')])
  dvPick(s, p, [['csl.do.leave', run.ch == 'r' ? '/dune_rakis leave' : '/dune_fall leave']], 'gray')
}

function fallCommand(s, p, id, order, sector) {
  const x = fallLoad(s)
  if (!x.run || !fallIn(p)) return
  const owner = order == 'hold' ? '' : frontId(p)
  if (!fallOrder(x.run.b, id, order, sector, owner)) { p.tell(TR('fall.order.no').color('gray')); return }
  fallSave(s, x)
  fallCard(s, p)
}

// before a battle: from the bag into the stores
function fallSupply(s, p) {
  const x = fallLoad(s)
  if (!(x.on || x.ron) || x.run) { fallCard(s, p); return }
  const goods = JN_GOODS()
  let any = false
  FALL_GOODS.forEach(k => {
    const take = Math.min(dvCount(p, goods[k]), 200 - (x.stock[k] || 0))
    if (take <= 0) return
    dvTake(p, goods[k], take, 'fall')
    x.stock[k] = (x.stock[k] || 0) + take
    any = true
  })
  const orders = Math.min(dvCount(p, 'dune:muster_mercenary'), Math.floor((48 - x.raised) / 3))
  if (orders > 0) {
    dvTake(p, 'dune:muster_mercenary', orders)
    x.raised += orders * 3
    any = true
  }
  fallSave(s, x)
  p.tell(TR(any ? 'fall.supplied' : 'e6_jn.nothing').color(any ? 'green' : 'gray'))
}

function fallLeave(s, p) {
  const x = fallLoad(s)
  if (!fallIn(p)) return
  if (x.run) {
    x.run.ids = x.run.ids.filter(id => id != frontId(p))
    fallLeft(x.run.b, frontId(p))
  }
  fallBack(s, p, x)
  fallSave(s, x)
}

function fallSwitch(s, p, on) {
  const x = fallLoad(s)
  x.on = on
  fallSave(s, x)
  // the document is written at every login, closed or not: only this says that somebody chose (dune_lots.js)
  lotsSay(s, 'fall')
  fallMem.live = true
  p.tell(TR(on ? 'fall.on' : 'fall.off').color('gold'))
}

// for a test: any chapter at once, any moment of it, and everything put back
function fallTest(s, p, ch) {
  if (fallStart(s, p, ch, true)) p.tell(TR('fall.test').color('gray'))
}
function fallSkip(s, p) {
  const x = fallLoad(s)
  if (!x.run) return
  for (let i = 0; i < 60 && !x.run.b.result; i++) fallEvents(s, x, fallSecond(x.run.b))
  fallSave(s, x)
}
function fallStop(s) {
  const x = fallLoad(s)
  joueurs(s).forEach(q => { if (fallIn(q)) fallBack(s, q, x) })
  if (x.run) fallClose(s, x)
  fallSave(s, x)
  fallMem.live = true
}
function fallReset(s, p) {
  fallStop(s)
  const x = fallLoad(s)
  Object.assign(x, { a: null, c: null, won: false, free: 0, last: {}, paid: {}, treason: false })
  fallSave(s, x)
}

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = act => ctx => {
    const p = ctx.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => act(p.server, p))
    return 1
  }
  const root = C.literal('dune_fall').executes(later((s, p) => fallCard(s, p)))
  const plain = { join: fallJoin, leave: fallLeave, supply: fallSupply, thumper: fallThumper }
  Object.keys(plain).forEach(k => root.then(C.literal(k).executes(later(plain[k]))))
  const start = C.literal('start')
  Array.from(['a', 'c', 'b']).forEach(ch => start.then(C.literal(ch).executes(later((s, p) => fallStart(s, p, ch)))))
  root.then(start)
  const company = C.argument('company', A.INTEGER.create(e))
  Array.from(['hold', 'attack', 'follow', 'escort']).forEach(o => {
    const way = C.literal(o)
    Array.from([0, 1, 2]).forEach(i => way.then(C.literal(String(i)).executes(ctx => {
      const p = ctx.source.player, id = A.INTEGER.getResult(ctx, 'company')
      if (!p) return 0
      p.server.scheduleInTicks(1, () => fallCommand(p.server, p, id, o, i))
      return 1
    })))
    company.then(way)
  })
  root.then(C.literal('order').then(company))
  const op = src => src.hasPermission(2)
  Array.from(['on', 'off']).forEach(k => root.then(C.literal(k).requires(op).executes(later((s, p) => fallSwitch(s, p, k == 'on')))))
  root.then(C.literal('clean').requires(op).executes(later(fallStop)))
  const test = C.literal('test').requires(op)
  Array.from(['a', 'c', 'b']).forEach(ch => test.then(C.literal(ch).executes(later((s, p) => fallTest(s, p, ch)))))
  test.then(C.literal('skip').executes(later(fallSkip))).then(C.literal('reset').executes(later(fallReset)))
  e.register(root.then(test))
})
