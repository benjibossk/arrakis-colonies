// The four field sites, game side (cards and rules: dune_dig_more.js; the file itself: dune_dig.js), and the
// ground of every finished dig, which is given back once everybody has left.
// The state of the puzzle is the truth and its blocks are only a picture of it: they are drawn again after each
// move, so a broken or blown-up block loses nothing.

const DFF_NEAR = 40                       // nobody closer than this to the edge when the ground comes back
const dffLast = {}                        // name -> tick of the last move: a held button is one move

const dffIs = run => !!run && !!DIG_FIELDS[run.site]
const dffSheet = id => DIG_FIELDS[id] || DIGS[id]
const dffKey = (id, key) => (DIG_FIELDS[id] ? 'tr_dig.' : 'dig.') + id + '.' + key
// the box of a site: its size, and what is saved under the ground level
const dffBox = id => DIG_FIELDS[id] ? { w: DIG_FIELDS[id].box[0], h: DIG_FIELDS[id].box[1], d: DIG_FIELDS[id].box[2], under: DFM_UNDER }
  : { w: DIG_WIDE, h: 9, d: DIG_WIDE, under: 9 }
const dffCorner = (id, site) => ({ x: site.x - Math.floor(dffBox(id).w / 2), z: site.z - Math.floor(dffBox(id).d / 2) })
const dffTemplate = site => site.n === undefined ? DIG_TEMPLATE : 'dune:dig_' + site.n
function dffLoaded(lvl, id, site) {
  const c = dffCorner(id, site), b = dffBox(id), src = lvl.getChunkSource()
  for (let cx = c.x >> 4; cx <= (c.x + b.w - 1) >> 4; cx++) for (let cz = c.z >> 4; cz <= (c.z + b.d - 1) >> 4; cz++)
    if (src.getChunkNow(cx, cz) == null) return false
  return true
}
// the smallest number no ground still waiting uses: a few files at most in the save
function dffNumber(data) { let n = 0; while (data.old.some(o => o.n == n)) n++; return n }
function dffSaveGround(s, lvl, data) {
  const id = data.run.site, site = data.site, b = dffBox(id), c = dffCorner(id, site), manager = s.getStructureManager()
  site.n = dffNumber(data)
  manager.getOrCreate(dffTemplate(site)).fillFromWorld(lvl, new $Pos(c.x, site.base - b.under, c.z), new $Pos(b.w, b.under + b.h, b.d), false, null)
  if (manager.save(dffTemplate(site)) !== false) return true
  console.error('[dig] the ground could not be saved, no site')
  delete site.n
  delete site.base
  return false
}
function dffGiveBack(s, id, site) {
  const c = dffCorner(id, site)
  s.runCommandSilent(`execute in dune:arrakis run place template ${dffTemplate(site)} ${c.x} ${site.base - dffBox(id).under} ${c.z}`)
}

// A chest of a template stays empty. "data remove ... LootTable" does nothing: the chest keeps its table and fills
// itself at the first look, which also made the ground of a dig "somebody's goods" for ever.
function emptyChest(lvl, x, y, z) {
  let be = lvl.getBlockEntity(new $Pos(x, y, z))
  if (be && typeof be.setLootTable == 'function') { be.setLootTable(null); be.setChanged() }
}

// ---------- the ground of finished digs ----------
// Somebody's goods in this box of ground: a chest that is not empty, or a block of another mod that keeps things.
// The chests of our own templates are emptied when they are placed; chunks that are not loaded are not looked at.
// scenery of a template that has a block entity and keeps nothing: the cargo yard was never given back because of its pipe
const DFF_BARE = ['create:fluid_pipe']
function dffHeld(lvl, x0, y0, z0, w, h, d) {
  const src = lvl.getChunkSource()
  let held = false
  for (let cx = x0 >> 4; cx <= (x0 + w - 1) >> 4; cx++) for (let cz = z0 >> 4; cz <= (z0 + d - 1) >> 4; cz++) {
    let chunk = src.getChunkNow(cx, cz)
    if (chunk) chunk.getBlockEntities().forEach((pos, be) => {
      const x = pos.getX(), y = pos.getY(), z = pos.getZ()
      if (held || !be || x < x0 || x >= x0 + w || z < z0 || z >= z0 + d || y < y0 || y >= y0 + h) return
      if (typeof be.isEmpty == 'function') held = !be.isEmpty()
      else {
        let id = String(lvl.getBlock(x, y, z).id)
        held = ['minecraft', 'dune'].indexOf(id.split(':')[0]) < 0 && DFF_BARE.indexOf(id) < 0
      }
    })
  }
  return held
}
const dffHeldAt = (lvl, id, site) => {
  const c = dffCorner(id, site), b = dffBox(id)
  return dffHeld(lvl, c.x, site.base - b.under, c.z, b.w, b.under + b.h, b.d)
}
// chests, beds and the like in the box: more than when it was written means that somebody lives there
function dffThings(lvl, id, site) {
  const c = dffCorner(id, site), b = dffBox(id), src = lvl.getChunkSource()
  let n = 0
  for (let cx = c.x >> 4; cx <= (c.x + b.w - 1) >> 4; cx++) for (let cz = c.z >> 4; cz <= (c.z + b.d - 1) >> 4; cz++)
    src.getChunkNow(cx, cz).getBlockEntities().forEach((pos, be) => {
      const x = pos.getX(), y = pos.getY(), z = pos.getZ()
      if (x >= c.x && x < c.x + b.w && z >= c.z && z < c.z + b.d && y >= site.base - b.under && y < site.base + b.h
        && String(lvl.getBlock(x, y, z).id) != 'dune:display_case') n++
    })
  return n
}
function dffClosed(s, data) {
  const site = data.site
  if (site && site.base !== undefined) {
    data.old.push({ id: data.run.site, x: site.x, z: site.z, base: site.base, n: site.n, things: site.things || 0 })
    digTell(s, data.run, TR('tr_dig.closing').color('gray'))
  }
  delete data.site
}
function dffRestore(s, data) {
  const lvl = s.getLevel('dune:arrakis')
  if (!lvl) return
  const players = digArrakis(s)
  const left = data.old.filter(o => {
    const b = dffBox(o.id), c = dffCorner(o.id, o)
    if (players.some(p => Math.hypot(p.x - o.x, p.z - o.z) < Math.max(b.w, b.d) / 2 + DFF_NEAR) || !dffLoaded(lvl, o.id, o)) return true
    // a claim, a colony or somebody's chest there since: the place is theirs now
    const free = [0, 0.5, 1].every(i => [0, 0.5, 1].every(j => greenFree(lvl, c.x + Math.floor(i * (b.w - 1)), c.z + Math.floor(j * (b.d - 1)))))
    if (free && dffThings(lvl, o.id, o) <= o.things && !dffHeldAt(lvl, o.id, o)) dffGiveBack(s, o.id, o)
    return false
  })
  if (left.length == data.old.length) return
  data.old = left
  digSave(s)
}

// ---------- building ----------
// the level of the ground if the box suits, else null
function dffGround(lvl, id, x, z) {
  const b = dffBox(id), c = dffCorner(id, { x: x, z: z })
  if (!dffLoaded(lvl, id, { x: x, z: z })) return null
  let low = 9999, high = -9999
  for (let dx = 0; dx < b.w; dx++) for (let dz = 0; dz < b.d; dz++) {
    let y = Number(lvl.getHeight($Hauteur.MOTION_BLOCKING_NO_LEAVES, c.x + dx, c.z + dz)) - 1
    low = Math.min(low, y)
    high = Math.max(high, y)
    if (high - low > DFM_UNDER - 1) return null
    if (!deepNatural(String(lvl.getBlock(c.x + dx, y, c.z + dz).id))) return null   // dune_storms.js
    if ((dx % 8 == 0 || dx == b.w - 1) && (dz % 8 == 0 || dz == b.d - 1) && !greenFree(lvl, c.x + dx, c.z + dz)) return null   // dune_green.js
  }
  return dffHeldAt(lvl, id, { x: x, z: z, base: high }) ? null : high
}
function dffPrepare(s, data) {
  const run = data.run, site = data.site, lvl = s.getLevel('dune:arrakis'), id = run.site
  if (!dffLoaded(lvl, id, site)) return
  const found = digNearPlace(s, data, (x, z) => dffGround(lvl, id, x, z))
  if (found == 'wait') { digSave(s); return }
  if (!found) {
    run.phase = 'seek'
    site.tries = 0
    digTell(s, run, TR('dig.moved').color('gray'))
    digSave(s)
    return
  }
  site.x = found.x
  site.z = found.z
  site.base = found.base
  if (!dffSaveGround(s, lvl, data)) return
  dffBuild(s, lvl, data)
  site.things = dffThings(lvl, id, site)
  run.phase = 'field'
  digAdvance(s, run, 'puzzle')
  digTell(s, run, TR(dffKey(id, 'found')).color('gold'))
  digTell(s, run, TR(dffKey(id, 'how')).color('yellow'))
  digArrakis(s).forEach(p => { if (run.who.indexOf(String(p.username)) >= 0 && dvCount(p, 'minecraft:brush') == 0) p.give(Item.of('minecraft:brush')) })
  digSave(s)
}
function dffBuild(s, lvl, data) {
  const id = data.run.site, site = data.site, sheet = DIG_FIELDS[id], b = dffBox(id), c = dffCorner(id, site), y = site.base
  const cmd = text => s.runCommandSilent('execute in dune:arrakis run ' + text)
  // nobody is walled in: whoever stands there is set down on the clear side
  digArrakis(s).forEach(p => {
    if (p.x >= c.x - 1 && p.x <= c.x + b.w + 1 && p.z >= c.z - 1 && p.z <= c.z + b.d + 1) cmd(`tp ${p.username} ${c.x + sheet.stand[0]} ${y + sheet.stand[1]} ${c.z + sheet.stand[2]}`)
  })
  cmd(`place template ${sheet.template} ${c.x} ${y} ${c.z}`)
  // the ground may be lower on one side: nothing hangs in the air
  cmd(`fill ${c.x} ${y - DFM_UNDER + 1} ${c.z} ${c.x + b.w - 1} ${y - 1} ${c.z + b.d - 1} minecraft:sandstone replace minecraft:air`)
  if (sheet.pad) cmd(`fill ${c.x + sheet.pad[0]} ${y} ${c.z + sheet.pad[1]} ${c.x + sheet.pad[2]} ${y} ${c.z + sheet.pad[3]} minecraft:smooth_sandstone`)
  // the people of the template are not at home (dune_camps.js), and its chests are empty
  cmd(`kill @e[type=minecraft:marker,tag=dune_spawn,x=${c.x},y=${y},z=${c.z},dx=${b.w},dy=${b.h},dz=${b.d}]`)
  sheet.caches.forEach(k => emptyChest(lvl, c.x + k[0], y + k[1], c.z + k[2]))
  dffDraw(lvl, data)
}
function dffDraw(lvl, data) {
  const o = dffOrigin(data)
  dfmPuzzle(data.run).cells(data.run.f).forEach(k => {
    const x = o.x + k[0], y = o.y + k[1], z = o.z + k[2]
    if (String(lvl.getBlock(x, y, z).id) != k[3]) lvl.setBlock(new $Pos(x, y, z), digState(k[3]), 18)
  })
}
function dffOrigin(data) {
  const at = DIG_FIELDS[data.run.site].at, c = dffCorner(data.run.site, data.site)
  return { x: c.x + at[0], y: data.site.base + at[1], z: c.z + at[2] }
}

// ---------- playing ----------
// the cell of the puzzle that a block is, or null
function dffCell(data, block) {
  const o = dffOrigin(data), x = block.x - o.x, y = block.y - o.y, z = block.z - o.z
  return dfmPuzzle(data.run).cells(data.run.f).some(k => k[0] == x && k[1] == y && k[2] == z) ? [x, y, z] : null
}
const dffAt = (s, level, block) => {
  const data = digLoad(s)
  return dffIs(data.run) && data.run.phase == 'field' && String(level.dimension) === 'dune:arrakis' ? dffCell(data, block) : null
}
function dffLogText(run, i) {
  const w = run.f.log[i]
  return TR('tr_dig.yard.log', i + 1, w.left.join(' '), w.right.join(' '), TR('tr_dig.' + DFM_SAYS[String(w.tip)]))
}
function dffPlay(s, p, cell, brush) {
  const name = String(p.username), data = digLoad(s), run = data.run
  if (dffLast[name] !== undefined && s.tickCount >= dffLast[name] && s.tickCount - dffLast[name] < 5) return
  dffLast[name] = s.tickCount
  const rule = dfmPuzzle(run), r = brush ? rule.brush(run.f, cell) : rule.touch(run.f, cell)
  if (!r) return
  digJoinTeam(run, p)
  dffDraw(s.getLevel('dune:arrakis'), data)
  soundAt(s.getLevel('dune:arrakis'), p.x, p.y, p.z, brush ? 'minecraft:item.brush.brushing.sand.complete' : 'minecraft:block.stone_button.click_on', 'block', 1, 1)
  if (r.log) digTell(s, run, dffLogText(run, r.log - 1).color('aqua'))
  if (r.say) digTell(s, run, TR.apply(null, ['tr_dig.' + r.say].concat(r.args)).color(r.args.length ? 'aqua' : 'gray'))
  if (r.win) dffWon(s, data)
  else if (r.lost) {
    digTell(s, run, TR('tr_dig.spoiled').color('red'))
    dffLose(s, data)
  }
  digSave(s)
}
function dffWon(s, data) {
  data.run.phase = 'choose'
  digAdvance(s, data.run, 'decide')
  digTell(s, data.run, TR(dffKey(data.run.site, 'won')).color('green'))
  digArrakis(s).forEach(p => { if (data.run.who.indexOf(String(p.username)) >= 0) dffAsk(s, p, data.run) })
}
function dffLose(s, data) {
  data.run.outcome = 'buried'
  data.run.phase = 'done'
  digEnd(s, data.run)
}
function dffAsk(s, p, run) {
  p.tell(TR('dig.choose.ask').color('gold'))
  ;[['give', 'green'], ['show', 'aqua'], ['sell', 'red']].forEach(c => dvTellraw(s, p, [dvButton(dffKey(run.site, c[0]), c[1], '/dune_dig ' + c[0])]))
}
function dffChoose(s, p, choice) {
  const data = digLoad(s), run = data.run
  if (!dffIs(run) || run.phase != 'choose') { p.tell(TR('dig.not_now').color('gray')); return false }
  if (digStranger(s, run, p, 'dune:arrakis', data.site)) return false   // /dune_dig show comes straight here
  digJoinTeam(run, p)
  const again = data.done[run.site] > 0
  let reward = dfmReward(run, choice)
  if (again) reward = dfmAgain(reward, DIG_FIELDS[run.site].price, 1, run.n)
  if (typeof dgrCut == 'function') reward = dgrCut(s, 'a:' + run.site + ':' + data.site.x + ':' + data.site.z, choice, reward)   // dune_dig_rivals.js
  run.outcome = choice
  run.phase = 'done'
  digOwe(s, run.who, reward, 'dig_' + choice)
  dffDone(s, data)
  digHand(s, run.who)
  digTell(s, run, TR('tr_dig.done', String(p.username)).color('gold'))
  if (again) digTell(s, run, TR('tr_dig.again').color('gray'))
  if (reward.plan && typeof planGift == 'function') planGift(s, p, null)
  dffDeed(s)
  return reward
}
// common to the camp and to the fields: the site is closed and written down, before anything is handed over
function dffDeed(s) { if (typeof eraDeed == 'function') eraDeed(s, 'dig') }
function dffDone(s, data) {
  data.done[data.run.site] = (data.done[data.run.site] || 0) + 1
  if (typeof dmuEarned == 'function') dmuEarned(s, data.run.who, data.run.site)   // dune_dig_museum.js
  digEnd(s, data.run)
  digSave(s)
}

// ---------- status, leaving, operator ----------
function dffStatus(s, p, data) {
  const run = data.run
  if (run.phase == 'field') {
    p.tell(TR(dffKey(run.site, 'how')).color('yellow'))
    p.tell(TR('tr_dig.where', data.site.x, data.site.z, run.f.tries).color('gray'))
    ;(run.f.log || []).forEach((w, i) => p.tell(dffLogText(run, i).color('gray')))
  }
  if (run.phase == 'choose') dffAsk(s, p, run)
}
// A file nobody wants any more never blocks the next one: its team closes it, or anybody once the team is away
function dffLeave(s, p) {
  const data = digLoad(s), run = data.run
  if (!digLive(data) || run.phase == 'build') { p.tell(TR('dig.not_now').color('gray')); return }
  if (run.who.indexOf(String(p.username)) < 0 && run.who.some(n => playerNamed(s, n))) { p.tell(TR('tr_dig.not_yours').color('gray')); return }
  digTell(s, run, TR('tr_dig.left', String(p.username)).color('gray'))
  run.outcome = 'left'
  run.phase = 'done'
  digEnd(s, run)
  digSave(s)
}
function dffRecover(s, p, data) {
  if (dvCount(p, 'minecraft:brush') == 0) p.give(Item.of('minecraft:brush'))
  if (dffLoaded(s.getLevel('dune:arrakis'), data.run.site, data.site)) dffDraw(s.getLevel('dune:arrakis'), data)
}
function dffTry(s, p, id) {
  const data = digLoad(s)
  if (digLive(data)) { p.tell('A dig is open: /dune_dig leave or reset first.'); return }
  data.next = id
  digStart(s, p)
}

// ---------- hooks ----------
BlockEvents.rightClicked(e => {
  if (!e.player || !e.server || String(e.hand) != 'MAIN_HAND') return
  const cell = dffAt(e.server, e.player.level, e.block)
  if (!cell) return
  dffPlay(e.server, e.player, cell, String(e.item.id) == 'minecraft:brush')
  e.cancel()
})
BlockEvents.broken(e => {
  if (!e.player || !e.server || !dffAt(e.server, e.player.level, e.block)) return
  e.player.tell(TR('tr_dig.hands').color('gray'))
  e.cancel()
})
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 100 != 37) return
  const data = digLoad(s)
  if (data.old.length) dffRestore(s, data)
})
