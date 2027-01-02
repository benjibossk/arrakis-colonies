// Excavations, game side (rules and site card of the camp: dune_dig_engine.js). One dig open at a time; the next
// file names another site (dfmNext), and the four field sites with their puzzles live in dune_dig_fields.js.
//  clue (two marks to cross) -> the camp is uncovered -> brush the squares -> a storm, one last room ->
//  clean and join the pieces -> give them back, show them or sell them.
// The finds belong to the site: the ledger in persistentData is the truth, never an item or a block,
// so a covered square, a crater or a lost relic block nothing. Every step survives a restart.
// Nothing here waits, and nothing is written in chunks that are not loaded.

const DIG_KEY = 'dune_dig'
const DIG_HISTORY = 'dune_dig_history'
const DIG_TEMPLATE = 'dune:dig_site'
const DIG_SITE = 'zensunni_camp'      // the site that is dug square by square
const DIG_HALF = 12                   // half of the 24 x 24 pit
const DIG_WIDE = 26                   // with its sandstone rim, which holds the dunes back
const DIG_WRITE = 400                 // blocks written each tick while the camp is uncovered
const DIG_ARRIVE = 24
// none of them falls; the checkerboard shows the squares
const DIG_FILL = [['minecraft:sandstone', 'minecraft:smooth_sandstone'], ['minecraft:packed_mud', 'minecraft:mud_bricks'],
  ['minecraft:brown_terracotta', 'minecraft:terracotta']]
const DIG_FLOOR = 'minecraft:sandstone'
const DIG_FILL_IDS = [].concat(DIG_FILL[0], DIG_FILL[1], DIG_FILL[2])
// not the salt flats: their ground is salt and quartz, which a dig cannot tell from a building
const DIG_BIOMES = ['dune:erg', 'dune:deep_desert']

let digData = null, digDataServer = null

function digLoad(s) {
  if (digData == null || digDataServer !== s) {
    try { digData = JSON.parse(String(s.persistentData.getString(DIG_KEY)) || '{}') } catch (err) { digData = {} }
    digDataServer = s
    if (!digData.owed) digData.owed = {}
    if (!digData.old) digData.old = []      // grounds still to be given back
    // a save from before the field sites: its worked camp counts, and stays as it was left
    if (!digData.done) {
      digData.done = {}
      if (digData.run && digData.run.phase == 'done') {
        if (digData.run.outcome != 'buried') digData.done[digData.run.site] = 1
        delete digData.site
      }
    }
  }
  return digData
}
function digSave(s) { s.persistentData.putString(DIG_KEY, JSON.stringify(digData)) }
function digLive(data) { return data.run && data.run.phase != 'done' }
function digArrakis(s) { return s.players.filter(p => String(p.level.dimension) === 'dune:arrakis') }
function digJoinTeam(run, p) { const n = String(p.username); if (run.who.indexOf(n) < 0) run.who.push(n) }
// somebody outside the team cannot decide for it, nor enter it from afar, while one of the team is here
function digStranger(s, run, p, dim, site) {
  if (run.who.indexOf(String(p.username)) >= 0 || !run.who.some(n => playerNamed(s, n))) return false
  if (site && String(p.level.dimension) === dim && Math.hypot(p.x - site.x, p.z - site.z) < 64) return false
  p.tell(TR('tr_dig.not_yours').color('gray'))
  return true
}
function digTell(s, run, text) { s.players.forEach(p => { if (run.who.indexOf(String(p.username)) >= 0 || String(p.level.dimension) === 'dune:arrakis') p.tell(text) }) }
function digName(s, key) { return TR('dig.' + digData.run.site + '.' + key) }

// ---------- times ----------
function digAdvance(s, run, id) {
  digReach(run, id).forEach(e => console.info(`[dig] ${run.site} step=${e.step} players=${run.n} seconds=${e.sec} plan=${e.min * 60}`))
}
function digEnd(s, run) {
  digAdvance(s, run, 'end')
  let list = digHistory(s)
  list.unshift({ site: run.site, n: run.n, log: run.log, outcome: run.outcome })
  s.persistentData.putString(DIG_HISTORY, JSON.stringify(list.slice(0, 3)))
  dffClosed(s, digLoad(s))
}
function digHistory(s) {
  try { return JSON.parse(String(s.persistentData.getString(DIG_HISTORY)) || '[]') } catch (err) { return [] }
}
function digTimesOf(p, site, n, log, state) {
  p.tell(TR('dig.time.head', TR(dffKey(site, 'name')), n, TR('dig.time.' + state)).color('gold'))
  log.forEach(e => {
    let who = Object.keys(e.players).map(k => k + ' ' + Math.round(e.players[k] / 6) / 10).join(', ')
    p.tell(TR('dig.time.line', TR((DIG_STEPS.some(k => k[0] == e.step) ? 'dig.step.' : 'tr_dig.step.') + e.step), String(Math.round(e.sec / 6) / 10), e.min, who || '-').color('gray'))
  })
}
// called by /dune_mission times; true when there was something to show
function digTimes(s, p) {
  let data = digLoad(s), run = data.run
  if (digLive(data) && run.step < digSteps(run).length) {
    let now = { step: digSteps(run)[run.step][0], sec: Math.round(run.cur.sec), min: digSteps(run)[run.step][1], players: run.cur.players }
    digTimesOf(p, run.site, run.n, run.log.concat([now]), 'run')
  }
  let past = digHistory(s)
  past.forEach(h => digTimesOf(p, h.site, h.n, h.log, 'done'))
  return digLive(data) || past.length > 0
}

// ---------- opening the file ----------
function digStart(s, p) {
  let data = digLoad(s)
  if (digLive(data)) { digStatus(s, p); return }
  if (String(p.level.dimension) !== 'dune:arrakis') { p.tell(TR('dig.arrakis').color('gray')); return }
  // a spoiled site is opened again, else the file names a site worked less often than the others
  let id = data.next || (data.run && data.run.outcome == 'buried' ? data.run.site : dfmNext(data.done, Math.random))
  delete data.next
  let n = typeof frontPlayerCount == 'function' ? frontPlayerCount(s) : digArrakis(s).length
  data.run = DIG_FIELDS[id] ? dfmNew(id, n, Math.random) : digNew(id, n, Math.random)
  data.site = { ax: Math.floor(p.x), az: Math.floor(p.z), tries: 0 }
  digJoinTeam(data.run, p)
  digSave(s)
  digTell(s, data.run, TR(dffKey(id, 'intro')).color('gold'))
}

// a great storm uncovers something, when nothing is being dug; a sold piece comes back to haunt its sellers
function digStorm(s) {
  let data = digLoad(s)
  if (data.fake) {
    data.fake = false
    digPay(s, data.sellers || [], { rep: { smugglers: -5 }, solari: 0 }, 'dig_fake')
    digTell(s, { who: data.sellers || [] }, TR('dig.fake').color('red'))
    digSave(s)
  }
  let players = digArrakis(s)
  if (!digLive(data) && players.length) digStart(s, players[0])
}

// ---------- finding a place, without generating a single chunk ----------
function digSurface(lvl, x, z) {
  let src = lvl.getChunkSource()
  return src.getGenerator().getBaseHeight(x, z, $Hauteur.WORLD_SURFACE_WG, lvl, src.randomState())
}
function digSeek(s, data) {
  let site = data.site, lvl = s.getLevel('dune:arrakis'), far = dffSheet(data.run.site).far
  let half = [Math.floor(dffBox(data.run.site).w / 2) - 1, Math.floor(dffBox(data.run.site).d / 2) - 1]
  if (!lvl) return
  site.tries++
  // one look at the relief each second; the ground asked for gets rougher if none suits
  for (let i = 0; i < 40; i++) {
    let a = Math.random() * Math.PI * 2, r = far[0] + Math.random() * (far[1] - far[0])
    let x = Math.floor(site.ax + Math.cos(a) * r), z = Math.floor(site.az + Math.sin(a) * r)
    if (DIG_BIOMES.indexOf(String(lvl.getUncachedNoiseBiome(x >> 2, 20, z >> 2).getRegisteredName())) < 0) continue
    if (greenStage(s, x, z) > 0 || !greenFree(lvl, x, z)) continue
    if (deepSites(s).some(d => Math.hypot(d.x - x, d.z - z) < 150)) continue
    // the ground of a finished dig is still to be given back there: it would be written over this one
    if ((data.old || []).some(o => Math.hypot(o.x - x, o.z - z) < 120)) continue
    let h = [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(c => digSurface(lvl, x + c[0] * half[0], z + c[1] * half[1]))
    if (Math.max.apply(null, h) - Math.min.apply(null, h) > (site.tries < 60 ? 6 : 10) || h[0] > 160 || h[0] < -40) break
    site.x = x
    site.z = z
    delete site.base
    delete site.cursor
    delete site.look
    site.marks = digMarks(x, z, Math.random)
    data.run.phase = 'clue'
    digClue(s, data)
    digSave(s)
    return
  }
  if (site.tries >= 200) {
    data.run.outcome = 'lost'
    data.run.phase = 'done'
    digTell(s, data.run, TR('dig.lost').color('gray'))
  }
  digSave(s)
}
function digClueText(data) {
  let m = data.site.marks
  return TR(dffIs(data.run) ? 'tr_dig.clue' : 'dig.' + data.run.site + '.clue', m.east.x, m.east.z, m.northWest.x, m.northWest.z).color('yellow')
}
function digClue(s, data) {
  digTell(s, data.run, digClueText(data))
}

// ---------- uncovering the camp ----------
function digLoaded(lvl, site) {
  let src = lvl.getChunkSource(), x0 = site.x - DIG_HALF - 1, z0 = site.z - DIG_HALF - 1
  for (let cx = x0 >> 4; cx <= (x0 + DIG_WIDE - 1) >> 4; cx++)
    for (let cz = z0 >> 4; cz <= (z0 + DIG_WIDE - 1) >> 4; cz++)
      if (src.getChunkNow(cx, cz) == null) return false
  return true
}
function digState(id) { return Block.getBlock(id).defaultBlockState() }
// ---------- on arrival: the place of the file, else one close by ----------
// Rocks, dunes and buildings are only seen once the chunks are there: nobody walks twice for that. The places
// around are tried nearest first, a few each second.
const DIG_LOOKS = 16
const digSpots = []
for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) if (i * i + j * j <= 64) digSpots.push([i * 8, j * 8])
digSpots.sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1])
// away from moss, buried sites and the ground of a finished dig, as when the file chose its place
function digApart(s, data, x, z) {
  return !(greenStage(s, x, z) > 0) && !deepSites(s).some(d => Math.hypot(d.x - x, d.z - z) < 150)
    && !(data.old || []).some(o => Math.hypot(o.x - x, o.z - z) < 120)
}
// ground(x, z): the level if the box suits there, else null. -> { x, z, base }, 'wait' or null (nothing around)
function digNearPlace(s, data, ground) {
  let site = data.site, lvl = s.getLevel('dune:arrakis'), i = site.look || 0
  for (let n = 0; n < DIG_LOOKS && i < digSpots.length; n++, i++) {
    let x = site.x + digSpots[i][0], z = site.z + digSpots[i][1]
    if (i > 0 && !digApart(s, data, x, z)) continue
    let base = ground(x, z)
    // beside the chosen place even an empty chest, a bed or a furnace is somebody's
    if (base == null || (i > 0 && dffThings(lvl, data.run.site, { x: x, z: z, base: base }) > 0)) continue
    delete site.look
    if (i > 0) digTell(s, data.run, TR('dig.near', x, z).color('yellow'))
    return { x: x, z: z, base: base }
  }
  if (i < digSpots.length) { site.look = i; return 'wait' }
  delete site.look
  return null
}
// the level of the ground if the camp suits there, else null
function digCampGround(lvl, id, x, z) {
  if (!digLoaded(lvl, { x: x, z: z })) return null
  let x0 = x - DIG_HALF - 1, z0 = z - DIG_HALF - 1
  let base = Number(lvl.getHeight($Hauteur.MOTION_BLOCKING_NO_LEAVES, x, z)) - 1
  for (let dx = 0; dx < DIG_WIDE; dx++) for (let dz = 0; dz < DIG_WIDE; dz++) {
    let y = Number(lvl.getHeight($Hauteur.MOTION_BLOCKING_NO_LEAVES, x0 + dx, z0 + dz)) - 1
    if (Math.abs(y - base) > 6 || !deepNatural(String(lvl.getBlock(x0 + dx, y, z0 + dz).id))) return null
    if (dx % 5 == 0 && dz % 5 == 0 && !greenFree(lvl, x0 + dx, z0 + dz)) return null
  }
  return dffHeldAt(lvl, id, { x: x, z: z, base: base }) ? null : base
}
// checks the real ground, saves it, then writes the camp over several ticks
function digPrepare(s, data) {
  let site = data.site, lvl = s.getLevel('dune:arrakis')
  if (!digLoaded(lvl, site)) return
  let found = digNearPlace(s, data, (x, z) => digCampGround(lvl, data.run.site, x, z))
  if (found == 'wait') { digSave(s); return }
  if (!found) {
    // someone has built there, or nothing around is what the generator promised: another camp
    data.run.phase = 'seek'
    site.tries = 0
    digTell(s, data.run, TR('dig.moved').color('gray'))
    digSave(s)
    return
  }
  site.x = found.x
  site.z = found.z
  site.base = found.base
  if (!dffSaveGround(s, lvl, data)) return
  site.cursor = 0
  data.run.phase = 'build'
  digSave(s)
}
function digBuild(s, data) {
  let site = data.site, lvl = s.getLevel('dune:arrakis')
  if (!digLoaded(lvl, site)) return
  let x0 = site.x - DIG_HALF - 1, z0 = site.z - DIG_HALF - 1, total = DIG_WIDE * DIG_WIDE * 16
  let air = digState('minecraft:air'), states = {}
  let state = id => states[id] || (states[id] = digState(id))
  let i = site.cursor
  for (let n = 0; n < DIG_WRITE && i < total; n++, i++) {
    let dy = Math.floor(i / (DIG_WIDE * DIG_WIDE)), dz = Math.floor(i / DIG_WIDE) % DIG_WIDE, dx = i % DIG_WIDE
    let x = x0 + dx, z = z0 + dz, y = site.base - 9 + dy
    let rim = dx == 0 || dz == 0 || dx == DIG_WIDE - 1 || dz == DIG_WIDE - 1
    if (y <= site.base) {
      let id = DIG_FLOOR
      if (dy > 0 && !rim) id = DIG_FILL[Math.floor((site.base - y) / 3)][(Math.floor((dx - 1) / 3) + Math.floor((dz - 1) / 3)) % 2]
      lvl.setBlock(new $Pos(x, y, z), state(id), 18)
    } else if (!rim && deepNatural(String(lvl.getBlock(x, y, z).id))) lvl.setBlock(new $Pos(x, y, z), air, 18)
  }
  site.cursor = i
  if (i >= total) digOpened(s, data)
  digSave(s)
}
function digOpened(s, data) {
  let site = data.site
  data.run.phase = 'dig'
  // nobody stays buried under what has just been written
  digArrakis(s).forEach(p => {
    if (Math.abs(p.x - site.x) <= DIG_HALF + 1 && Math.abs(p.z - site.z) <= DIG_HALF + 1 && p.y < site.base + 1)
      s.runCommandSilent(`execute in dune:arrakis run tp ${p.username} ${p.x} ${site.base + 1} ${p.z}`)
  })
  digTell(s, data.run, TR('dig.' + data.run.site + '.open').color('gold'))
  digTell(s, data.run, TR('dig.how', data.run.budget, data.run.probes).color('yellow'))
  digArrakis(s).forEach(p => { if (data.run.who.indexOf(String(p.username)) >= 0) digKit(p) })
}
function digKit(p) {
  p.give(Item.of('minecraft:brush'))
  p.give(Item.of('minecraft:oak_fence', 8))
  p.give(Item.of('minecraft:scaffolding', 32))
}

// ---------- the brush ----------
function digSquareAt(site, block) {
  let col = Math.floor((block.x - (site.x - DIG_HALF)) / 3), row = Math.floor((block.z - (site.z - DIG_HALF)) / 3)
  if (col < 0 || col > 7 || row < 0 || row > 7 || block.y > site.base + 3 || block.y < site.base - 20) return null
  return { col: col, row: row }
}
// a fence in the square or against it holds the loose sand of the top layer
function digProps(lvl, site, col, row) {
  let x = site.x - DIG_HALF + col * 3, z = site.z - DIG_HALF + row * 3
  for (let dx = -1; dx <= 3; dx++) for (let dz = -1; dz <= 3; dz++) for (let y = site.base - 2; y <= site.base + 2; y++)
    if (String(lvl.getBlock(x + dx, y, z + dz).id).endsWith('_fence')) return true
  return false
}
// only the fill of the camp is removed: anything a player has put there stays
function digClear(lvl, site, col, row, layer) {
  let x = site.x - DIG_HALF + col * 3, z = site.z - DIG_HALF + row * 3, air = digState('minecraft:air')
  for (let dx = 0; dx < 3; dx++) for (let dz = 0; dz < 3; dz++) for (let k = 0; k < 3; k++) {
    let y = site.base - 3 * (layer - 1) - k
    if (DIG_FILL_IDS.indexOf(String(lvl.getBlock(x + dx, y, z + dz).id)) >= 0) lvl.setBlock(new $Pos(x + dx, y, z + dz), air, 3)
  }
}
function digNearText(d) { return d < 0 ? '-' : String(d) }
function digBrush(s, p, data, sq, probe) {
  let run = data.run, site = data.site, sheet = DIGS[run.site], lvl = s.getLevel('dune:arrakis'), at = digLabel(sq.col, sq.row)
  digJoinTeam(run, p)
  if (probe) {
    let r = digProbe(run, sq.col, sq.row)
    if (r.result != 'ok') { p.tell(TR('dig.probe.none').color('gray')); return }
    p.tell(TR('dig.probe.read', at, digNearText(r.near[0]), digNearText(r.near[1]), digNearText(r.near[2]), run.probes).color('aqua'))
    if (r.bones) p.tell(TR('dig.probe.bones').color('gray'))
    digSave(s)
    return
  }
  let r = digStroke(sheet, run, sq.col, sq.row, digDepth(run, sq.col, sq.row) > 0 || digProps(lvl, site, sq.col, sq.row))
  if (r.result != 'open') {
    let key = { prop: 'dig.prop', air: 'dig.air', bones: 'dig.bones', bottom: 'dig.bottom', spent: 'dig.spent' }[r.result]
    if (key) p.tell(TR(key, at).color(r.result == 'bones' ? 'red' : 'gray'))
    digSave(s)
    return
  }
  digAdvance(s, run, 'dig')
  digClear(lvl, site, sq.col, sq.row, r.layer)
  soundAt(lvl, p.x, p.y, p.z, 'minecraft:item.brush.brushing.sand.complete', 'block', 1, 1)
  if (r.piece) {
    digTell(s, run, TR('dig.find', String(p.username), r.piece.n, r.layer, at, digFound(run).length).color('green'))
    p.give(Item.of('dune:relic'))
  } else p.tell(TR('dig.nothing', at, r.layer, digNearText(r.near), run.budget).color('gray'))
  if (r.grave) {
    addRep(p, -5, 'dig_grave', 'fremen')
    p.give(Item.of('dune:solari', 40))
    ledNote(p, 'dig', 40)
    p.tell(TR('dig.grave').color('red'))
  }
  if (digOver(run)) digFinish(s, data)
  digSave(s)
}

// ---------- the last room ----------
function digFinish(s, data) {
  let run = data.run, sheet = DIGS[run.site]
  if (!digComplete(sheet, run).length) {
    if (!digOver(run)) return false
    run.outcome = 'buried'
    run.phase = 'done'
    digTell(s, run, TR('dig.buried').color('red'))
    digEnd(s, run)
    return true
  }
  run.phase = 'room'
  digAdvance(s, run, 'restore')
  let d = s.persistentData
  if (d.getInt('storm_left') == 0 && d.getInt('storm_warn') == 0) stormWarn(s, false, STORM_WARN)
  digRoomAsk(s, data)
  return true
}
function digRoomAsk(s, data) {
  digArrakis(s).forEach(p => {
    p.tell(TR('dig.room.ask').color('gold'))
    dvTellraw(s, p, DIGS[data.run.site].rooms.map(id => dvButton('dig.room.' + id, 'yellow', '/dune_dig room ' + id)))
  })
}
function digRoom(s, p, id) {
  let data = digLoad(s), run = data.run
  if (!digLive(data) || run.phase != 'room') { p.tell(TR('dig.not_now').color('gray')); return }
  if (digStranger(s, run, p, 'dune:arrakis', data.site)) return
  digJoinTeam(run, p)
  run.room = id
  run.phase = 'restore'
  digSave(s)
  if (id == 'stores') digGoods(DIGS[run.site], run).forEach(g => { p.give(Item.of(g[0], g[1])); ledItem(p, g[0], g[1], 'dig') })
  else digPay(s, run.who, { rep: { fremen: 3 }, solari: 0 }, 'dig_writings')
  digTell(s, run, TR('dig.room.done.' + id, String(p.username)).color('yellow'))
  digTell(s, run, TR('dig.clean.how').color('gray'))
  digSave(s)
}

// ---------- restoring ----------
function digClean(s, p, block) {
  let data = digLoad(s), run = data.run
  if (!digLive(data) || run.phase != 'restore') { p.tell(TR('dig.not_now').color('gray')); return }
  if (digStranger(s, run, p, 'dune:arrakis', data.site)) return
  let piece = digDirt(run)[0]
  if (!piece) { p.tell(TR('dig.clean.done').color('gray')); return }
  digJoinTeam(run, p)
  piece.clean = true
  let level = Number(String(block.properties.level))
  if (level > 1) block.set('minecraft:water_cauldron', { level: String(level - 1) })
  else block.set('minecraft:cauldron')
  p.tell(TR('dig.clean.one', piece.n, piece.layer, digLabel(piece.col, piece.row), digDirt(run).length).color('aqua'))
  digSave(s)
}
function digBench(s, p) {
  let data = digLoad(s), run = data.run
  if (!digLive(data) || run.phase != 'restore') { p.tell(TR('dig.not_now').color('gray')); return }
  if (digStranger(s, run, p, 'dune:arrakis', data.site)) return
  p.tell(TR('dig.bench.ask').color('gold'))
  run.pieces.filter(q => q.found && q.clean && !run.objects[q.obj]).forEach(q => {
    dvTellraw(s, p, [dvButton(run.pick.indexOf(q.n) >= 0 ? 'dig.bench.picked' : 'dig.bench.piece', 'aqua', '/dune_dig pick ' + q.n, q.n, q.layer, digLabel(q.col, q.row))])
  })
  digGoodsTell(p, run)
  if (digRestored(run).length) digChoices(s, p)
}
function digGoodsTell(p, run) {
  p.tell(TR('dig.bench.goods').color('gray'))
  digGoods(DIGS[run.site], run).forEach(g => p.tell(Text.of(' ' + g[1] + ' x ').append(Text.translate(Item.of(g[0]).getItem().getDescriptionId())).color('gray')))
}
function digNearTable(p) {
  let x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z)
  for (let dx = -5; dx <= 5; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -5; dz <= 5; dz++)
    if (String(p.level.getBlock(x + dx, y + dy, z + dz).id) === 'minecraft:smithing_table') return true
  return false
}
function digPick(s, p, n) {
  let data = digLoad(s), run = data.run
  if (!digLive(data) || run.phase != 'restore') { p.tell(TR('dig.not_now').color('gray')); return }
  if (digStranger(s, run, p, 'dune:arrakis', data.site)) return
  if (!digNearTable(p)) { p.tell(TR('dig.bench.far').color('gray')); return }
  digJoinTeam(run, p)
  let r = digPickPiece(run, n)
  if (r.result == 'wrong') p.tell(TR('dig.bench.wrong').color('red'))
  if (r.result == 'match') {
    let goods = digGoods(DIGS[run.site], run)
    if (goods.some(g => dvCount(p, g[0]) < g[1])) {
      run.pick = []
      p.tell(TR('dig.bench.missing').color('red'))
      digGoodsTell(p, run)
    } else {
      goods.forEach(g => dvTake(p, g[0], g[1], 'dig'))
      let layer = run.pieces.find(q => q.obj == r.obj).layer
      digJoin(run, r.obj, layer)
      digAdvance(s, run, 'choose')
      digTell(s, run, TR('dig.bench.joined', digName(s, r.obj)).color('green'))
      if (digRestored(run).length == 1) p.give(Item.of('dune:display_case'))
      digChoices(s, p)
    }
  } else if (r.result != 'no') digBench(s, p)
  digSave(s)
}

// ---------- the choice ----------
function digChoices(s, p) {
  p.tell(TR('dig.choose.ask').color('gold'))
  dvTellraw(s, p, [dvButton('dig.choose.give', 'green', '/dune_dig give')])
  p.tell(TR('dig.choose.show').color('aqua'))
  dvTellraw(s, p, [dvButton('dig.choose.sell', 'red', '/dune_dig sell')])
}
// rewards reach those who are away at their next login
function digPay(s, names, pay, why) {
  digOwe(s, names, pay, why)
  digHand(s, names)
}
// Written down as owed first, handed over once the site is closed: an error between the two loses nothing
function digOwe(s, names, pay, why) {
  let data = digLoad(s), solari = Math.ceil((pay.solari || 0) / Math.max(1, names.length))
  names.forEach(name => {
    let list = data.owed[name] || (data.owed[name] = [])
    list.push({ rep: pay.rep, solari: solari, why: why })
  })
  digSave(s)
}
function digHand(s, names) {
  names.forEach(name => {
    let p = playerNamed(s, name)
    if (p) digCollect(s, p)
  })
}
function digCollect(s, p) {
  let data = digLoad(s), name = String(p.username), list = data.owed[name]
  if (!list) return
  delete data.owed[name]
  digSave(s)
  list.forEach(o => {
    Object.keys(o.rep).forEach(f => addRep(p, o.rep[f], o.why, f))
    if (o.solari) routesPay(p, o.solari, 'dig')
  })
}
function digChoose(s, p, choice) {
  let data = digLoad(s), run = data.run
  if (!digLive(data)) { p.tell(TR('dig.not_now').color('gray')); return false }
  if (digStranger(s, run, p, 'dune:arrakis', data.site)) return false
  digJoinTeam(run, p)
  if (dffIs(run)) return dffChoose(s, p, choice)
  let reward = digDecide(DIGS[run.site], run, choice)
  if (!reward) { p.tell(TR('dig.not_now').color('gray')); return false }
  if (data.done[run.site] > 0) {
    reward = dfmAgain(reward, DIGS[run.site].price, digRestored(run).length, run.n)
    digTell(s, run, TR('tr_dig.again').color('gray'))
  }
  if (typeof dgrCut == 'function' && data.site) reward = dgrCut(s, 'a:' + run.site + ':' + data.site.x + ':' + data.site.z, choice, reward)   // dune_dig_rivals.js
  if (reward.fake) { data.fake = true; data.sellers = run.who.slice() }
  digOwe(s, run.who, reward, 'dig_' + choice)
  dffDone(s, data)
  digHand(s, run.who)
  digTell(s, run, TR('dig.done.' + choice, String(p.username)).color('gold'))
  if (reward.lead) digTell(s, run, TR('dig.' + run.site + '.lead').color('light_purple'))
  dffDeed(s)
  return reward
}
// showing: a visitor asks which layer the piece in the case came from
function digShow(s, p) {
  let data = digLoad(s), run = data.run
  if (!digLive(data) || run.phase != 'restore' || !digRestored(run).length) { p.tell(TR('dig.not_now').color('gray')); return }
  if (digStranger(s, run, p, 'dune:arrakis', data.site)) return
  data.asked = String(p.username)
  p.tell(TR('dig.visitor', digName(s, digRestored(run)[0])).color('gold'))
  dvTellraw(s, p, [1, 2, 3].map(l => dvButton('dig.visitor.layer', 'yellow', '/dune_dig answer ' + l, l)))
  digSave(s)
}
function digAnswer(s, p, layer) {
  let data = digLoad(s), run = data.run
  if (!digLive(data) || data.asked !== String(p.username) || !digRestored(run).length) { p.tell(TR('dig.not_now').color('gray')); return }
  delete data.asked
  let right = run.objects[digRestored(run)[0]] == layer
  p.tell(TR(right ? 'dig.visitor.right' : 'dig.visitor.wrong').color(right ? 'green' : 'red'))
  let reward = digChoose(s, p, 'show')
  if (reward && right && typeof planGift == 'function') planGift(s, p, null)
}

// ---------- status, recovery, operator ----------
function digStatus(s, p) {
  let data = digLoad(s), run = data.run
  if (!digLive(data)) {
    p.tell(TR('dig.idle').color('gray'))
    if (typeof dgwLoad == 'function' && !dgwLive(dgwLoad(s))) p.tell(TR('dgw.none').color('gray'))
    if (String(p.level.dimension) == 'dune:arrakis') dvPick(s, p, [['csl.do.dig_start', '/dune_dig start']], 'green')
    return
  }
  p.tell(TR(dffKey(run.site, 'name')).color('gold'))
  if (run.phase == 'seek') p.tell(TR('dig.seeking').color('gray'))
  if (run.phase == 'clue') p.tell(digClueText(data))
  if (run.phase == 'build') p.tell(TR('dig.building').color('gray'))
  if (run.phase == 'dig') {
    p.tell(TR('dig.how', run.budget, run.probes).color('yellow'))
    digFound(run).forEach(q => p.tell(TR('dig.found', q.n, q.layer, digLabel(q.col, q.row)).color('gray')))
    dvTellraw(s, p, [dvButton('dig.close', 'yellow', '/dune_dig close')])
  }
  if (run.phase == 'room') digRoomAsk(s, data)
  if (run.phase == 'restore') {
    p.tell(TR('dig.clean.how').color('gray'))
    if (digRestored(run).length) digChoices(s, p)
  }
  dffStatus(s, p, data)
  dvPick(s, p, [['csl.do.dig_tools', '/dune_dig recover']])
  dvTellraw(s, p, [dvButton('tr_dig.leave', 'dark_gray', '/dune_dig leave')])
}
// The brush, the props and a relic (three full sets a player for a dig, then the brush alone), for whoever lost them or joined late
function digSpare(run, what, p) {
  let key = what + ':' + String(p.username)
  if (!run.spare) run.spare = {}
  if ((run.spare[key] || 0) >= 3) return false
  run.spare[key] = (run.spare[key] || 0) + 1
  return true
}
function digRecover(s, p) {
  let data = digLoad(s)
  if (!digLive(data)) { p.tell(TR('dig.idle').color('gray')); return }
  if (digStranger(s, data.run, p, 'dune:arrakis', data.site)) return
  if (data.run.phase == 'field') { dffRecover(s, p, data); return }
  if (data.run.phase != 'dig' && data.run.phase != 'room' && data.run.phase != 'restore') return
  digJoinTeam(data.run, p)
  if (data.run.phase == 'dig' && dvCount(p, 'minecraft:brush') == 0) {
    if (digSpare(data.run, 'kit', p)) digKit(p)
    else p.give(Item.of('minecraft:brush'))
  }
  if (digFound(data.run).length && dvCount(p, 'dune:relic') == 0) p.give(Item.of('dune:relic'))
  if (digRestored(data.run).length && dvCount(p, 'dune:display_case') == 0 && digSpare(data.run, 'case', p)) p.give(Item.of('dune:display_case'))
  digSave(s)
}
function digClose(s, p) {
  let data = digLoad(s)
  if (!digLive(data) || data.run.phase != 'dig') { p.tell(TR('dig.not_now').color('gray')); return }
  if (digStranger(s, data.run, p, 'dune:arrakis', data.site)) return
  if (!digFinish(s, data)) p.tell(TR('dig.not_yet').color('gray'))
  digSave(s)
}
function digOperator(s, p, what) {
  let data = digLoad(s), run = data.run, site = data.site
  if (what == 'where') {
    if (site && site.x !== undefined) p.tell(`x=${site.x} z=${site.z} base=${site.base}`)
    if (run && run.f) p.tell(JSON.stringify(run.f))
    if (run) run.pieces.forEach(q => p.tell(`${q.n} ${q.obj} ${digLabel(q.col, q.row)} layer=${q.layer} found=${!!q.found}`))
    return
  }
  if (what == 'reset') {
    let lvl = s.getLevel('dune:arrakis')
    if (run && site && site.base !== undefined && dffLoaded(lvl, run.site, site)) dffGiveBack(s, run.site, site)
    else if (run && site && site.base !== undefined) { p.tell('Stand near the site first: its ground is not loaded.'); return }
    delete data.run
    delete data.site
    delete data.next
    data.done = {}
    data.fake = false
    s.persistentData.putString(DIG_HISTORY, '[]')
    digSave(s)
    p.tell('Dig cleared.')
    return
  }
  // skip: brings the dig to its next stage, for a tester
  if (!digLive(data)) return
  if (run.phase == 'clue') s.runCommandSilent(`execute in dune:arrakis run tp ${p.username} ${site.x} ${digSurface(s.getLevel('dune:arrakis'), site.x, site.z) + 1} ${site.z}`)
  else if (run.phase == 'dig') {
    run.pieces.forEach(q => { q.found = true })
    digJoinTeam(run, p)
    p.give(Item.of('dune:relic'))
    digFinish(s, data)
  } else if (run.phase == 'field') {
    digJoinTeam(run, p)
    dffWon(s, data)
  } else if (run.phase == 'room') digRoom(s, p, 'stores')
  else if (run.phase == 'restore') {
    run.pieces.forEach(q => { q.clean = true })
    let left = digComplete(DIGS[run.site], run)
    if (left.length) digJoin(run, left[0], run.pieces.find(q => q.obj == left[0]).layer)
    digAdvance(s, run, 'choose')
    digChoices(s, p)
  }
  digSave(s)
}

// ---------- hooks ----------
ServerEvents.tick(e => {
  let s = e.server, data = digLoad(s), run = data.run
  if (!run || run.phase == 'done') return
  if (run.phase == 'build') { digBuild(s, data); return }
  if (s.tickCount % 20 != 11) return
  let here = digArrakis(s)
  if (run.phase == 'seek') { if (here.length) digSeek(s, data); return }
  if (run.phase == 'clue') {
    let near = here.filter(p => Math.hypot(p.x - data.site.x, p.z - data.site.z) <= DIG_ARRIVE)
    if (near.length) {
      near.forEach(p => digJoinTeam(run, p))
      if (dffIs(run)) dffPrepare(s, data)
      else {
        digAdvance(s, run, 'probe')
        digPrepare(s, data)
      }
    }
  }
  // the clock: finding counts for whoever is on the planet, digging for those at the camp
  let at = []
  if (run.phase == 'clue') at = here
  else if (run.phase == 'dig' || run.phase == 'room' || run.phase == 'field') at = here.filter(p => Math.hypot(p.x - data.site.x, p.z - data.site.z) <= 64)
  else s.players.forEach(p => { if (run.who.indexOf(String(p.username)) >= 0) at.push(p) })
  let names = []
  at.forEach(p => names.push(String(p.username)))
  digClock(run, 1, names)
  if (s.tickCount % 200 == 11) digSave(s)
})

BlockEvents.rightClicked(e => {
  let p = e.player
  if (!p || !e.server || String(e.hand) != 'MAIN_HAND') return
  let s = e.server, held = String(e.item.id), block = String(e.block.id)
  if (held == 'minecraft:brush' && String(p.level.dimension) === 'dune:arrakis') {
    let data = digLoad(s)
    if (!digLive(data) || data.run.phase != 'dig') return
    let sq = digSquareAt(data.site, e.block)
    if (!sq || p.getCooldowns().isOnCooldown(e.item.item)) return
    p.addItemCooldown('minecraft:brush', 10)
    digBrush(s, p, data, sq, p.isCrouching())
    e.cancel()
  } else if (held == 'dune:relic' && block == 'minecraft:water_cauldron') {
    digClean(s, p, e.block)
    e.cancel()
  } else if (held == 'dune:relic' && block == 'minecraft:smithing_table') {
    digBench(s, p)
    e.cancel()
  } else if (held == 'dune:relic' && block == 'dune:display_case') {
    digShow(s, p)
    e.cancel()
  }
})

PlayerEvents.loggedIn(e => { digCollect(e.server, e.player) })

ServerEvents.recipes(e => {
  e.shaped('dune:display_case', ['GGG', 'G G', 'SSS'], { G: 'minecraft:glass_pane', S: 'minecraft:smooth_stone' })
})

ServerEvents.commandRegistry(e => {
  let C = e.commands
  let later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  let op = x => x.hasPermission(2)
  let room = C.literal('room'), pick = C.literal('pick'), answer = C.literal('answer')
  DIGS[DIG_SITE].rooms.forEach(id => { room = room.then(C.literal(id).executes(later((s, p) => digRoom(s, p, id)))) })
  for (let n = 1; n <= DIGS[DIG_SITE].objects.length * 3; n++) {
    let k = n
    pick = pick.then(C.literal(String(k)).executes(later((s, p) => digPick(s, p, k))))
  }
  for (let l = 1; l <= 3; l++) {
    let k = l
    answer = answer.then(C.literal(String(k)).executes(later((s, p) => digAnswer(s, p, k))))
  }
  let trial = C.literal('try').requires(op)
  DFM_SITES.forEach(id => { trial = trial.then(C.literal(id).executes(later((s, p) => dffTry(s, p, id)))) })
  e.register(C.literal('dune_dig').executes(later(digStatus))
    .then(C.literal('start').executes(later(digStart)))
    .then(C.literal('recover').executes(later(digRecover)))
    .then(C.literal('close').executes(later(digClose)))
    .then(C.literal('leave').executes(later(dffLeave)))
    .then(room).then(pick).then(answer).then(trial)
    .then(C.literal('show').executes(later((s, p) => dffChoose(s, p, 'show'))))
    .then(C.literal('give').executes(later((s, p) => digChoose(s, p, 'give'))))
    .then(C.literal('sell').executes(later((s, p) => digChoose(s, p, 'sell'))))
    .then(C.literal('where').requires(op).executes(later((s, p) => digOperator(s, p, 'where'))))
    .then(C.literal('skip').requires(op).executes(later((s, p) => digOperator(s, p, 'skip'))))
    .then(C.literal('reset').requires(op).executes(later((s, p) => digOperator(s, p, 'reset')))))
})
