// Prisoner, not dead. A blow of the Harkonnen or of the Sardaukar that would kill is held back for twenty seconds:
// surrender, or die. Silence is the normal death. Surrender leads to a cell outside Carthag, the jailer and a Fremen
// prisoner next door; way out by digging, by friends who beat the guards, or by leaving the server.
// Leaving during the twenty seconds does not dodge the death: it lands on return, unless the server has stopped
// or the idea has been closed meanwhile. The ground under the cell is kept and put back when it closes.
// Nothing is ever taken from or given to the prisoner: the inventory is not touched. Rules: dune_prisoner_engine.js.
// An operator closes and opens it: /dune_prisoner off, on. State: 'dune_prisoner'.

const PRI_KEY = 'pri_on'
const PRI_DX = 115                 // from the start of Carthag: its pieces reach 90 at most
const PRI_NPCS = [['giedi_overseer', 'jailer', 3, 5], ['sand_watcher', 'fremen', 6, 2]]

// any: true at first, so a /reload finds its prisoners again
// boot: this run of the server, never saved, so a restart or a crash forgives. due: seconds before a leaver's death
const priRunMark = () => Date.now() + '-' + Math.random()
const priMem = { downed: {}, dying: {}, due: {}, gone: {}, boot: priRunMark(), any: true }
// what a leaver carries: the run they left, and how many times the idea had been closed by then
const priStamp = s => priMem.boot + '/' + s.persistentData.getInt('pri_shut')
const priOpen = s => s.persistentData.getBoolean(PRI_KEY)
const priState = s => {
  if (priMem.state == null) priMem.state = frontJson(s, 'dune_prisoner', { cell: null, held: {}, rescue: null, fast: false })
  return priMem.state
}
const priSave = s => frontKeep(s, 'dune_prisoner', priState(s))
const priHeld = p => p.persistentData.getBoolean('pri_held')
const priSay = (p, who, text) => p.tell(TR('pri.name.' + who).color('gold').append(Text.of(': ').color('gold')).append(text.color('gray')))
const priBar = (s, p, json) => s.runCommandSilent(`title ${p.username} actionbar ${json}`)
const priRun = (s, cmd) => s.runCommandSilent('execute in dune:arrakis run ' + cmd)
const priOnline = s => joueurs(s).filter(p => priState(s).held[frontId(p)] != null)

// ---------------- the fall ----------------

// a scene with its own fall keeps it: the piercer's case, the Heighliner, the flight, the arena, a duel, an operation
function priAway(s, p) {
  const dim = String(p.level.dimension)
  if (dim == 'dune:enfeil' || dim == 'dune:heighliner') return true
  if (p.persistentData.getInt('dune_flight') > 0) return true
  if (typeof arenaRuns != 'undefined' && arenaRuns[String(p.uuid)]) return true
  if (typeof duelOf == 'function' && duelOf(p)) return true
  if (typeof landsMine == 'function' && landsMine(s, p)) return true
  return false
}

const priTotem = p => String(p.mainHandItem.id) == 'minecraft:totem_of_undying' || String(p.offHandItem.id) == 'minecraft:totem_of_undying'

function priSite(s) {
  const st = priState(s)
  if (st.cell) return st.cell
  const c = cityPos(s, 'carthag')
  return c ? { x: c.x + PRI_DX, y: null, z: c.z } : null
}

function priFall(s, p, source) {
  const id = frontId(p)
  priMem.downed[id] = { left: PRI_RULES.choose, source: source, taking: false, tries: 0 }
  priMem.any = true
  p.persistentData.putBoolean('pri_down', true)
  p.setHealth(4)
  s.runCommandSilent(`effect give ${p.username} minecraft:slowness ${PRI_RULES.choose + 2} 6 true`)
  s.runCommandSilent(`title ${p.username} times 5 ${PRI_RULES.choose * 20 - 20} 5`)
  s.runCommandSilent(`title ${p.username} subtitle ${TJ('pri.ask.how', 'gray')}`)
  s.runCommandSilent(`title ${p.username} title ${TJ('pri.ask.title', 'red')}`)
  p.tell(TR('pri.ask.text', PRI_RULES.choose).color('gold'))
  dvTellraw(s, p, [dvButton('pri.b.yield', 'gold', '/dune_prisoner yield'), '  ', dvButton('pri.b.die', 'gray', '/dune_prisoner die')])
}

function priStandUp(s, p) {
  const id = frontId(p), d = priMem.downed[id]
  delete priMem.downed[id]
  delete priMem.due[id]
  delete priMem.gone[id]
  if (d && d.taking) priUnload(s, priSite(s))
  p.persistentData.putBoolean('pri_down', false)
  p.persistentData.putString('pri_left', '')
  s.runCommandSilent(`effect clear ${p.username} minecraft:slowness`)
  s.runCommandSilent(`title ${p.username} clear`)
}

// the death that would have been: same blow, so the same words and the same loot rules
function priDie(s, p) {
  const id = frontId(p), d = priMem.downed[id]
  if (!d && priMem.due[id] == null) return
  let source = d ? d.source : priMem.gone[id]
  const totem = priTotem(p)
  priStandUp(s, p)   // the mark goes first: one death, never two
  priMem.dying[id] = true
  p.invulnerableTime = 0
  if (source) try { p.attack(source, 100000) } catch (err) { console.error('[dune] prisoner: ' + err) }
  // a totem that takes the blow has saved its bearer: killing them then would waste it
  if (p.isAlive() && !(totem && source)) p.kill()
  delete priMem.dying[id]
}

function priAnswer(s, p, answer) {
  const d = priMem.downed[frontId(p)]
  if (!d || d.taking) return
  const choice = priChoose(d.left, answer)
  if (choice == 'die') { priDie(s, p); return }
  if (choice != 'yield') return
  const site = priSite(s)
  if (!site) { p.tell(TR('pri.no_cell').color('red')); priDie(s, p); return }
  d.taking = true
  priRun(s, `forceload add ${site.x} ${site.z} ${site.x + 10} ${site.z + 9}`)
}

// ---------------- the cell ----------------

function priBuild(s, c) {
  const fill = (x1, y1, z1, x2, y2, z2, block) => priRun(s, `fill ${c.x + x1} ${c.y + y1} ${c.z + z1} ${c.x + x2} ${c.y + y2} ${c.z + z2} ${block}`)
  const set = (x, y, z, block) => fill(x, y, z, x, y, z, block)
  const wall = 'minecraft:polished_blackstone_bricks'
  fill(0, -4, 0, 10, -1, 7, 'minecraft:smooth_sandstone')
  fill(0, 0, 0, 10, 0, 9, 'minecraft:polished_blackstone')
  fill(0, 1, 0, 10, 3, 7, wall)
  fill(1, 1, 1, 9, 3, 6, 'minecraft:air')
  fill(0, 4, 0, 10, 4, 7, 'minecraft:polished_blackstone_slab')
  fill(PRI_CELL.bars, 1, 1, PRI_CELL.bars, 3, 3, 'minecraft:iron_bars[north=true,south=true]')
  fill(1, 1, 4, 9, 3, 4, 'minecraft:iron_bars[east=true,west=true]')
  fill(5, 1, 7, 5, 2, 7, 'minecraft:air')
  fill(0, 1, 8, 10, 4, 9, 'minecraft:air')
  set(1, 1, 0, 'minecraft:cracked_polished_blackstone_bricks')
  set(2, 3, 2, 'minecraft:soul_lantern[hanging=true]')
  set(8, 3, 2, 'minecraft:soul_lantern[hanging=true]')
  set(5, 3, 5, 'minecraft:lantern[hanging=true]')
  priClearNpcs(s)
  PRI_NPCS.forEach(n => {
    priRun(s, `easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${n[0]}.npc.snbt ${c.x + n[2] + 0.5} ${c.y + 1} ${c.z + n[3] + 0.5}`)
    priRun(s, `execute positioned ${c.x + n[2] + 0.5} ${c.y + 1} ${c.z + n[3] + 0.5} run tag @e[type=easy_npc:humanoid,distance=..1.5] add dune_pri_npc`)
    priRun(s, `execute positioned ${c.x + n[2] + 0.5} ${c.y + 1} ${c.z + n[3] + 0.5} run tag @e[tag=dune_pri_npc,distance=..1.5] add dune_pri_${n[1]}`)
    // their usual talk and offers stay with their usual selves
    priRun(s, `tag @e[tag=dune_pri_${n[1]}] remove dune_npc_${n[0]}`)
    priRun(s, `data merge entity @e[tag=dune_pri_${n[1]},limit=1] {CustomName:'${TJ('pri.name.' + n[1], 'gray')}'}`)
  })
}

const priClearNpcs = s => { priRun(s, 'kill @e[tag=dune_pri_npc]'); priRun(s, 'kill @e[tag=dune_pri_guard]') }

// ---------------- the ground ----------------

const priGround = s => frontJson(s, 'dune_prisoner_ground', null)

// once, before the first block is laid: a cell already standing is never taken for the ground
function priKeepGround(s, lvl, c) {
  if (priGround(s)) return
  const states = priBoxPlaces().map(at => {
    const found = String(lvl.getBlockState(new $Pos(c.x + at[0], c.y + at[1], c.z + at[2]))).match(/^Block\{([^}]+)\}(.*)$/)
    return found ? found[1] + found[2] : 'minecraft:air'
  })
  frontKeep(s, 'dune_prisoner_ground', priPack(states))
}

function priPutBack(s, c) {
  const kept = priGround(s)
  if (!kept) return
  priUnpack(kept).forEach(l => priRun(s, `fill ${c.x + l[0]} ${c.y + l[2]} ${c.z + l[3]} ${c.x + l[1]} ${c.y + l[2]} ${c.z + l[3]} ${l[4]}`))
  frontKeep(s, 'dune_prisoner_ground', null)
  // whoever stands where the cell was is set on the ground as it is again
  const lvl = s.getLevel('dune:arrakis')
  joueurs(s).forEach(p => {
    if (String(p.level.dimension) != 'dune:arrakis' || p.x < c.x - 1 || p.x > c.x + PRI_BOX.dx + 2 || p.z < c.z - 1 || p.z > c.z + PRI_BOX.dz + 2) return
    if (p.y < c.y + PRI_BOX.low || p.y > c.y + PRI_BOX.high + 1) return
    const high = frontHigh(lvl, Math.floor(p.x), Math.floor(p.z))
    if (high > 0) priRun(s, `tp ${p.username} ${p.x} ${high} ${p.z}`)
  })
}

function priTake(s, p, d) {
  const lvl = s.getLevel('dune:arrakis'), st = priState(s), site = priSite(s)
  const high = frontHigh(lvl, site.x + 5, site.z + 5)
  if (!(high > 0)) {
    // the ground is not there yet; after five tries the prisoner is let go, alive, where they stand
    if (++d.tries > 5) { priStandUp(s, p); priUnload(s, site); p.tell(TR('pri.no_cell').color('red')) }
    return
  }
  st.cell = { x: site.x, y: st.cell ? st.cell.y : high, z: site.z }
  const id = frontId(p), c = st.cell
  if (Object.keys(st.held).length == 0) {
    priKeepGround(s, lvl, c)
    priBuild(s, c)
  }
  st.held[id] = priRecord()
  priSave(s)
  priStandUp(s, p)
  p.persistentData.putBoolean('pri_held', true)
  p.persistentData.putString('pri_gm', p.isCreative() ? 'creative' : 'survival')
  if (p.isPassenger()) s.runCommandSilent(`ride ${p.username} dismount`)
  s.runCommandSilent(`gamemode adventure ${p.username}`)
  priPut(s, p, c)
  priSay(p, 'jailer', TR('pri.jailer.welcome'))
  p.tell(TR('pri.cell.how', Math.round(PRI_RULES.max / 60)).color('yellow'))
  joueurs(s).filter(q => frontId(q) != id).forEach(q => q.tell(TR('pri.taken', p.username).color('gold')))
}

function priPut(s, p, c) {
  priRun(s, `tp ${p.username} ${c.x + PRI_CELL.stand[0]} ${c.y + PRI_CELL.stand[1]} ${c.z + PRI_CELL.stand[2]} 0 0`)
}

function priUnload(s, site) {
  if (Object.keys(priState(s).held).length == 0) priRun(s, `forceload remove ${site.x} ${site.z} ${site.x + 10} ${site.z + 9}`)
}

// the one way out of the cell: whatever the reason, gamemode back and set down outside
function priRelease(s, p, why, stay) {
  const st = priState(s), c = st.cell
  delete st.held[frontId(p)]
  if (Object.keys(st.held).length == 0) st.rescue = null
  priSave(s)
  p.persistentData.putBoolean('pri_held', false)
  s.runCommandSilent(`gamemode ${String(p.persistentData.getString('pri_gm') || 'survival')} ${p.username}`)
  if (c && !stay) {
    // outside the door; on the bare ground if the cell has been taken down while they were away
    let y = c.y + 1
    if (!priGround(s)) {
      let high = frontHigh(s.getLevel('dune:arrakis'), Math.floor(c.x + PRI_CELL.out[0]), Math.floor(c.z + PRI_CELL.out[1]))
      if (high > 0) y = high
    }
    priRun(s, `tp ${p.username} ${c.x + PRI_CELL.out[0]} ${y} ${c.z + PRI_CELL.out[1]} 0 0`)
  }
  p.tell(TR('pri.free.' + why).color('green'))
  if (c && Object.keys(st.held).length == 0) { priClearNpcs(s); priUnload(s, c) }
}

// ---------------- the rescue ----------------

const priNearCell = (p, c, r) => String(p.level.dimension) == 'dune:arrakis' && Math.hypot(p.x - (c.x + 5), p.z - (c.z + 5)) < r
const priRescuers = (s, r) => joueurs(s).filter(p => p.isAlive() && !priHeld(p) && !p.isSpectator() && priNearCell(p, priState(s).cell, r))

function priRescueStart(s, p) {
  const st = priState(s), c = st.cell
  if (Object.keys(st.held).length == 0 || !c) { priSay(p, 'jailer', TR('pri.jailer.empty')); return }
  if (st.rescue) { priSay(p, 'jailer', TR('pri.jailer.alarm')); return }
  const n = priGuards(priRescuers(s, 24).length)
  for (let i = 0; i < n; i++) {
    let gx = c.x - 3 + (i % 4) * 5, gz = c.z + 12 + (i > 3 ? 3 : 0)
    priRun(s, `summon dune_creatures:${i % 2 ? 'harkonnen_rifleman' : 'harkonnen_trooper'} ${gx} ${c.y + 1} ${gz} {Tags:["dune_pri_guard"],PersistenceRequired:1b}`)
  }
  st.rescue = { idle: 0 }
  priSave(s)
  priSay(p, 'jailer', TR('pri.jailer.alarm'))
  priOnline(s).forEach(q => q.tell(TR('pri.rescue.here', p.username).color('green')))
}

function priRescueTick(s) {
  const st = priState(s)
  if (!st.rescue || !st.cell) return
  let guards = 0
  s.getLevel('dune:arrakis').getEntities().forEach(en => { if (en.isAlive() && en.tags.contains('dune_pri_guard')) guards++ })
  const out = priRescueStep(st.rescue, priRescuers(s, 48).length, guards)
  if (out == 'freed') priOnline(s).forEach(p => priRelease(s, p, 'friends'))
  else if (out == 'lapsed') { priRun(s, 'kill @e[tag=dune_pri_guard]'); st.rescue = null; priSave(s) }
}

// ---------------- the seconds ----------------

function priSecond(s) {
  Object.keys(priMem.downed).forEach(id => {
    const d = priMem.downed[id], p = frontOnline(s, id)
    if (!p) { delete priMem.downed[id]; return }
    if (d.taking) { priTake(s, p, d); return }
    d.left--
    if (d.left <= 0) priDie(s, p)
    else priBar(s, p, TJ('pri.ask.left', 'red', d.left))
  })
  Object.keys(priMem.due).forEach(id => {
    const p = frontOnline(s, id)
    if (!p) { delete priMem.due[id]; return }
    priMem.due[id]--
    if (priMem.due[id] <= 0) priDie(s, p)
  })
  const st = priState(s), c = st.cell
  priOnline(s).forEach(p => {
    const rec = st.held[frontId(p)]
    if (!p.isAlive() || !c) return
    if (String(p.level.dimension) != 'dune:arrakis' || !priInCell(c, p.x, p.y, p.z)) { priPut(s, p, c); return }
    const digging = p.isCrouching() && priAtStone(c, p.x, p.y, p.z)
    const out = priStep(rec, digging, st.fast)
    if (out == 'dug' || out == 'time') { priRelease(s, p, out); return }
    const phase = priRound(rec.served), pct = Math.floor(rec.work * 100 / priNeed(st.fast))
    if (out == 'caught') { priSay(p, 'jailer', TR('pri.jailer.caught')); priBar(s, p, TJ('pri.bar.caught', 'red', pct)) }
    else if (!rec.told) priBar(s, p, TJ('pri.bar.ask', 'gray'))
    else if (phase == 'near') priBar(s, p, TJ('pri.bar.near', 'red', pct))
    else if (phase == 'warn') priBar(s, p, TJ('pri.bar.warn', 'gold', pct))
    else priBar(s, p, TJ(digging ? 'pri.bar.dig' : 'pri.bar.away', 'green', pct))
  })
  priRescueTick(s)
  priSave(s)
  priMem.any = Object.keys(priMem.downed).length + Object.keys(priMem.due).length + priOnline(s).length > 0
}

ServerEvents.tick(e => {
  if (e.server.tickCount % 20 != 11 || !priMem.any) return
  priSecond(e.server)
})

// ---------------- events ----------------

EntityEvents.beforeHurt(e => {
  const p = e.entity
  if (!p.isPlayer()) return
  const s = p.server, id = frontId(p)
  // a death already owed is never held back again
  if (priMem.dying[id] || priMem.due[id] != null || String(e.source.getType()) == 'genericKill') return
  // down or in the cell, nothing hurts
  if (priMem.downed[id] || priHeld(p)) return e.cancel()
  const by = e.source.actual
  if (!by || by.isPlayer()) return
  const hit = {
    foe: String(by.type), damage: e.damage, health: p.health + p.getAbsorptionAmount(), busy: false,
    totem: priTotem(p),
    gameMode: p.isCreative() ? 'creative' : p.isSpectator() ? 'spectator' : 'survival', away: false
  }
  if (!priEligible(priOpen(s), hit)) return
  hit.away = priAway(s, p)
  if (!priEligible(true, hit)) return
  priFall(s, p, e.source)
  e.cancel()   // last: cancel() leaves the handler at once
})

// an operator's /kill, or the void: the death is real, nothing of the cell stays on the player
EntityEvents.death('minecraft:player', e => {
  const s = e.server, p = e.entity
  if (!s) return
  if (priMem.downed[frontId(p)] || priMem.due[frontId(p)] != null) priStandUp(s, p)
})

PlayerEvents.respawned(e => {
  const p = e.player
  // only an operator's kill gets here: the player comes back where they would, free
  if (priHeld(p) || priState(e.server).held[frontId(p)] != null) priRelease(e.server, p, 'restart', true)
})

// a prisoner gone and back, or the server restarted: free, with everything.
// someone who left as the blow was falling gets it now, in a few seconds (a player just arrived cannot be hurt)
PlayerEvents.loggedIn(e => {
  const s = e.server, p = e.player
  if (p.persistentData.getBoolean('pri_down')) {
    if (priOpen(s) && String(p.persistentData.getString('pri_left')) == priStamp(s)) {
      priMem.due[frontId(p)] = PRI_RULES.back
      priMem.any = true
      s.runCommandSilent(`effect clear ${p.username} minecraft:slowness`)
      s.runCommandSilent(`title ${p.username} clear`)
      p.tell(TR('pri.left').color('red'))
    } else priStandUp(s, p)
  }
  if (priHeld(p)) {
    let name = String(p.username)
    s.scheduleInTicks(40, () => {
      const q = playerNamed(s, name)
      if (q && priHeld(q)) priRelease(s, q, 'restart')
    })
  }
})
PlayerEvents.loggedOut(e => {
  const s = e.server, p = e.player, id = frontId(p)
  const d = priMem.downed[id]
  if (d && d.taking) priStandUp(s, p)   // they had surrendered: a prisoner who leaves is free
  else if (d || priMem.due[id] != null) {
    if (d) priMem.gone[id] = d.source
    delete priMem.downed[id]
    delete priMem.due[id]
    p.persistentData.putString('pri_left', priStamp(s))
  }
  // the cell lets go now; the player's own flag puts them outside when they come back
  const st = priState(s)
  if (st.held[id] == null) return
  delete st.held[id]
  if (Object.keys(st.held).length == 0 && st.cell) { st.rescue = null; priClearNpcs(s); priUnload(s, st.cell) }
  priSave(s)
})

ServerEvents.loaded(e => {
  const s = e.server
  priMem.state = null
  priMem.downed = {}
  priMem.dying = {}
  priMem.due = {}
  priMem.gone = {}
  priMem.boot = priRunMark()
  priMem.any = false
  const st = priState(s)
  if (Object.keys(st.held).length == 0) return
  st.held = {}
  st.rescue = null
  priSave(s)
  if (st.cell) priUnload(s, st.cell)
})

function priPlan(s, p, rec) {
  rec.told = true
  priSave(s)
  priSay(p, 'fremen', TR('pri.fremen.plan', PRI_RULES.near))
}

// the bars between the two cells stop the click meant for the Fremen: a prisoner who touches them talks through them
BlockEvents.rightClicked('minecraft:iron_bars', e => {
  const p = e.player
  if (!p || String(e.hand) !== 'MAIN_HAND' || !priHeld(p)) return
  const s = e.server, st = priState(s), rec = st.held[frontId(p)], c = st.cell, b = e.block
  if (!rec || !c || String(b.level.dimension) != 'dune:arrakis') return
  if (b.x != c.x + PRI_CELL.bars || b.z < c.z + 1 || b.z > c.z + 3 || b.y < c.y + 1 || b.y > c.y + 3) return
  priPlan(s, p, rec)
  e.cancel()
})

ItemEvents.entityInteracted(e => {
  const t = e.target
  if (String(t.type) !== 'easy_npc:humanoid' || !t.tags.contains('dune_pri_npc')) return
  if (String(e.hand) === 'MAIN_HAND') {
    let p = e.player, s = e.server, rec = priState(s).held[frontId(p)]
    if (t.tags.contains('dune_pri_fremen')) {
      if (!rec) priSay(p, 'fremen', TR('pri.fremen.outsider'))
      else priPlan(s, p, rec)
    } else if (rec) priSay(p, 'jailer', TR('pri.jailer.held'))
    else priRescueStart(s, p)
  }
  e.cancel()
})

function priCloseAll(s) {
  s.persistentData.putInt('pri_shut', s.persistentData.getInt('pri_shut') + 1)   // forgives those who are away
  Object.keys(priMem.downed).concat(Object.keys(priMem.due)).forEach(id => { const p = frontOnline(s, id); if (p) priStandUp(s, p) })
  priMem.downed = {}
  priMem.due = {}
  priMem.gone = {}
  priOnline(s).forEach(p => priRelease(s, p, 'closed'))
  const st = priState(s), c = st.cell
  st.held = {}
  st.rescue = null
  st.fast = false
  priSave(s)
  if (!c) return
  // the cell goes and the ground comes back
  priRun(s, `forceload add ${c.x} ${c.z} ${c.x + 10} ${c.z + 9}`)
  s.scheduleInTicks(40, () => {
    if (priOpen(s)) return
    priClearNpcs(s)
    priPutBack(s, c)
    priUnload(s, c)
  })
}

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const answer = a => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => priAnswer(p.server, p, a))
    return 1
  }
  const op = fn => c => {
    fn(c.source.server, text => c.source.sendSystemMessage(text))
    return 1
  }
  const admin = name => C.literal(name).requires(src => src.hasPermission(2))
  const cmd = C.literal('dune_prisoner')
  cmd.then(C.literal('yield').executes(answer('yield')))
  cmd.then(C.literal('die').executes(answer('die')))
  cmd.then(admin('on').executes(op((s, say) => {
    s.persistentData.putBoolean(PRI_KEY, true)
    say(Text.of('surrender open'))
  })))
  cmd.then(admin('off').executes(op((s, say) => {
    s.persistentData.putBoolean(PRI_KEY, false)
    priCloseAll(s)
    say(Text.of('surrender closed, every prisoner freed'))
  })))
  cmd.then(admin('test').executes(op((s, say) => {
    priState(s).fast = !priState(s).fast
    priSave(s)
    say(Text.of('short stay for testing: ' + priState(s).fast))
  })))
  cmd.then(admin('status').executes(op((s, say) => {
    const st = priState(s)
    say(Text.of('open ' + priOpen(s) + ', down ' + Object.keys(priMem.downed).length + ', held ' + Object.keys(st.held).length +
      ', cell ' + (st.cell ? [st.cell.x, st.cell.y, st.cell.z].join(' ') : 'not built')))
  })))
  e.register(cmd)
})
