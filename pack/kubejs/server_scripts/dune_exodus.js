// The Exodus of Rakis in the game (rules: dune_exodus_engine.js, docs/LIVING_STORY.md 6.7).
// State of the group: persistentData 'dune_exodus', kept across a restart. Command: /dune_exodus.
// Nothing here places or removes a block: the group builds, this file looks. Goods are taken only from the hands of the
// player who gives, and from the barrel that player has shown, and only the goods of the stage.
const ExodusAction = Java.loadClass('com.minecolonies.api.colony.permissions.Action')
const ExodusProtection = Java.loadClass('dev.ftb.mods.ftbchunks.api.Protection')
const EXODUS_REACH = { barrel: 3, side: 11, down: 4, up: 7 }
const exodusMem = { looked: {} } // player -> last look at a site, in ticks of the server

const exodusRead = s => exodusState(String(s.persistentData.getString('dune_exodus') || ''))
// x.key: the sixth era (dune_dry.js) has works of the same kinds and its own state
const exodusWrite = (s, x) => s.persistentData.putString(x.key || 'dune_exodus', JSON.stringify(x))
const exodusEra = s => eraLoad(s).era
const exodusItem = id => ({ translate: String(Item.of(id).getDescriptionId()) })

// dune_ops.js, a mission starts: the run keeps what it will meet
function exodusStart(s, run) {
  const era = exodusEra(s)
  if (!exodusIn(era) || OPS[run.id].era != EXODUS_ERA) return
  run.flags = exodusFlags(exodusRead(s), era)
  const seen = []
  exodusTurns(run.id, run.way, run.flags).forEach(t => { if (seen.indexOf(t.when) < 0) seen.push(t.when) })
  seen.forEach(flag => s.tell(TR('e5_flag.' + flag.replace('.', '_')).color('aqua')))
}
// dune_ops.js, a mission is won for the first time. The last one closes the ships
function exodusLeaves(s, run) {
  const x = exodusRead(s), saved = exodusWon(x, exodusEra(s), run.id, run.way)
  if (!saved) return
  exodusWrite(s, x)
  if (!OPS[run.id].leaves) return
  s.tell(TR('e5_ex.left').color('gold'))
  if (!saved.length) s.tell(TR('e5_ex.left_empty').color('gray'))
  saved.forEach(c => {
    s.tell(TR('e5_ex.saved.' + c).color('yellow'))
    joueurs(s).forEach(p => { if (EXODUS_THANKS[c]) EXODUS_THANKS[c](s, p) })
  })
}
// What each cargo brings back to those who are here when the ships leave. The sandtrout bring only their page of the story
const EXODUS_THANKS = {
  families: (s, p) => addRep(p, 12, 'mission', 'fremen'),
  library: (s, p) => s.runCommandSilent(`experience add ${p.username} 6 levels`),
  tanks: (s, p) => p.give(Item.of('dunemm:spice', Math.ceil(40 / joueurs(s).length))),
  veterans: (s, p) => { if (String(joueurs(s)[0].username) == String(p.username)) p.give(Item.of('dune:muster_mercenary', 2)) }
}

// A deed counts from the moment its stage opens, not from the first look at it
function exodusOpens(s, x, work) {
  const stage = exodusStage(x, work)
  if (stage && stage.kind == 'deed') exodusSince(x.works[work], exodusDeeds(stage, eraLoad(s).tally))
}

// dune_eras.js, a new cycle: the works, the ways and the ships start again. Only goods that no finished stage has used stay
function exodusReset(s) {
  const next = exodusState('')
  next.spare = exodusKeep(exodusRead(s))
  exodusWrite(s, next)
}

// ---------- the card ----------
// the goods of the last cycle that wait for a work (also the card of dune_dry.js)
function exodusSpare(s, p, x) {
  const ids = Object.keys(x.spare)
  if (!ids.length) return
  p.tell(TR('e6_dry.spare').color('gray'))
  ids.forEach(id => dvTellraw(s, p, [{ text: '  ' + x.spare[id] + ' ', color: 'gray' }, Object.assign(exodusItem(id), { color: 'gray' })]))
}
function exodusButton(key, command, color, hover) {
  const out = Object.assign(TO(key), { color: color, clickEvent: { action: 'run_command', value: '/dune_exodus ' + command } })
  if (hover) out.hoverEvent = { action: 'show_text', contents: TO(hover) }
  return out
}
function exodusCard(s, p) {
  if (!exodusIn(exodusEra(s))) { p.tell(TR('e5_ex.none').color('gray')); return }
  const x = exodusRead(s), t = exodusTotals(x)
  p.tell(TR('e5_ex.title').color('gold'))
  p.tell(TR('e5_ex.totals', String(t.used), String(t.berths), String(t.walls)).color('white'))
  Object.keys(EXODUS_WORKS).forEach(work => {
    const w = x.works[work], line = [Object.assign(TO('e5_ex.work.' + work), { color: 'yellow' }), ' ']
    if (w) line.push(Object.assign(TO('e5_ex.plan.' + w.plan), { color: 'green' }), ` ${w.stage}/${EXODUS_WORKS[work][w.plan].length} `)
    if (!x.saved && (!w || !w.stage)) exodusPlans(work).forEach(plan => { if (!w || w.plan != plan) line.push(exodusButton('e5_ex.pick.' + plan, work + ' ' + plan, 'aqua', 'e5_ex.about.' + plan), ' ') })
    dvTellraw(s, p, line)
    const stage = exodusStage(x, work)
    if (stage) dvTellraw(s, p, ['  ', Object.assign(TO('e5_ex.stage.' + w.plan + '.' + stage.id), { color: 'gray' }), ' ', exodusButton('e5_ex.do.' + stage.kind, work + ' do', 'green')])
    if (stage && stage.kind == 'feed') p.tell(TR('e5_ex.beat', String(w.got.beat || 0), String(EXODUS.beat)).color('gray'))
  })
  exodusSpare(s, p, x)
  if (x.saved) { p.tell(TR('e5_ex.closed').color('gray')); return }
  const cargo = [Object.assign(TO('e5_ex.cargo'), { color: 'yellow' })]
  Object.keys(EXODUS_CARGO).forEach(c => cargo.push(' ', exodusButton('e5_ex.load.' + c, 'load ' + c, x.load.indexOf(c) >= 0 ? 'green' : 'gray', 'e5_ex.why.' + c)))
  dvTellraw(s, p, cargo)
}

// ---------- what a player does ----------
function exodusChoose(s, p, work, plan) {
  const x = exodusRead(s)
  if (!exodusIn(exodusEra(s))) { exodusCard(s, p); return }
  if (!exodusPick(x, work, plan)) { p.tell(TR('e5_ex.no_change').color('gray')); return }
  exodusOpens(s, x, work)
  exodusWrite(s, x)
  s.tell(TR('e5_ex.chosen', p.username, TR('e5_ex.plan.' + plan)).color('gold'))
  exodusCard(s, p)
}
function exodusPack(s, p, cargo) {
  const x = exodusRead(s)
  if (!exodusIn(exodusEra(s))) { exodusCard(s, p); return }
  if (!exodusLoad(x, cargo)) { p.tell(TR(x.saved ? 'e5_ex.closed' : 'e5_ex.full', String(EXODUS_CARGO[cargo])).color('red')); return }
  exodusWrite(s, x)
  exodusCard(s, p)
}
// A stage is finished: berths or walls, and at the end of a plan the pay of the Sisterhood, shared by those who are here
function exodusEnd(s, x, work) {
  const plan = x.works[work].plan, how = exodusNext(x, work), t = exodusTotals(x)
  exodusOpens(s, x, work)
  exodusWrite(s, x)
  s.tell(TR('e5_ex.stage_done', TR('e5_ex.plan.' + plan), String(t.berths), String(t.walls)).color('green'))
  const here = joueurs(s)
  if (how == 'plan') {
    s.tell(TR('e5_ex.plan_done.' + plan).color('gold'))
    let share = Math.floor(EXODUS.pay * opsRow(here.length)[3] / Math.max(1, here.length))
    here.forEach(q => frontGive(s, q, share, 'exodus')) // dune_front.js
  }
  here.forEach(q => soundAt(q.level, q.x, q.y, q.z, 'minecraft:ui.toast.challenge_complete', 'master', 0.6, 1))
  here.forEach(q => exodusCard(s, q))
}
const EXODUS_DO = {
  site: (s, p, x, w, stage) => {
    if (String(p.level.dimension) != OPS_ARRAKIS) { p.tell(TR('e5_ex.on_arrakis').color('red')); return false }
    const now = s.getTickCount(), id = String(p.uuid)
    if (now - (exodusMem.looked[id] || -100) < 40) return false
    exodusMem.looked[id] = now
    const seen = exodusLook(p), lacks = exodusLacks(stage, seen.found, seen.open)
    if (!lacks.length) return true
    p.tell(TR('e5_ex.lacks').color('red'))
    lacks.forEach(i => p.tell(TR('e5_ex.need.' + i[0], String(i[1])).color('gray')))
    return false
  },
  feed: (s, p, x, w) => {
    if (String(p.level.dimension) != OPS_ARRAKIS) { p.tell(TR('e5_ex.on_arrakis').color('red')); return false }
    const at = exodusBarrel(p)
    if (!at) { p.tell(TR('e5_ex.no_barrel').color('red')); return false }
    // another barrel: what it holds already is counted from now, what was delivered stays.
    // The same one shown again changes nothing: its goods have been counted
    if (String(w.got.at) != String(at)) w.got = { beat: w.got.beat || 0, at: at }
    exodusWrite(s, x)
    p.tell(TR('e5_ex.barrel', String(at[0]), String(at[1]), String(at[2])).color('green'))
    return false
  },
  bring: (s, p, x, w, stage) => {
    const n = frontPlayerCount(s)
    let some = false
    exodusOwed(stage, w, n).forEach(i => {
      let take = Math.min(i[1], dvCount(p, i[0]))
      if (take <= 0) return
      dvTake(p, i[0], take, 'exodus')
      w.got[i[0]] = (w.got[i[0]] || 0) + take
      some = true
    })
    if (some) exodusWrite(s, x)
    const owed = exodusOwed(stage, w, n)
    if (!owed.length) return true
    p.tell(TR(some ? 'e5_ex.some' : 'e5_ex.owed').color(some ? 'green' : 'red'))
    owed.forEach(i => dvTellraw(s, p, [Object.assign({ text: '  ' + i[1] + ' ' }, { color: 'gray' }), Object.assign(exodusItem(i[0]), { color: 'gray' })]))
    return false
  },
  deed: (s, p, x, w, stage) => {
    const done = exodusSince(w, exodusDeeds(stage, eraLoad(s).tally))
    exodusWrite(s, x)
    if (done >= stage.n) return true
    p.tell(TR('e5_ex.not_yet').color('red'))
    return false
  },
  colony: (s, p, x, w, stage) => {
    const c = councilMine(p) // dune_council.js: the colony the player runs
    if (!c) { p.tell(TR('e5_ex.no_colony').color('red')); return false }
    const levels = exodusLevels(stage, councilFacts(c).buildings), key = councilKey(c)
    // each town is counted from its own state: another player's town does not erase the first one
    const towns = w.got.towns || (w.got.towns = {}), town = towns[key] || (towns[key] = { got: {} })
    const ok = exodusGrown(stage, town, levels)
    exodusWrite(s, x)
    if (!ok) p.tell(TR('e5_ex.grown', String(Math.max(0, levels - town.got.from)), String(stage.gain)).color('red'))
    return ok
  },
  ports: (s, p, x, w, stage) => {
    const here = dvKeyOfDim(p.level.dimension)
    if (!here || stage.worlds.indexOf(here) < 0) { p.tell(TR('e5_ex.other_world').color('red')); return false }
    if (w.got[here]) { p.tell(TR('e5_ex.signed').color('gray')); return false }
    if (dvCount(p, OPS_SOLARI) < stage.price) { p.tell(TR('e5_ex.price', String(stage.price)).color('red')); return false }
    dvTake(p, OPS_SOLARI, stage.price, 'exodus')
    w.got[here] = true
    exodusWrite(s, x)
    const n = Object.keys(w.got).length
    s.tell(TR('e5_ex.count', p.username, String(n), String(stage.n)).color('green'))
    return n >= stage.n
  },
  search: (s, p, x, w, stage) => {
    const kind = exodusSite(p, stage)
    if (!kind) { p.tell(TR('e5_ex.no_place').color('red')); return false }
    if (w.got[kind]) { p.tell(TR('e5_ex.place_known').color('gray')); return false }
    w.got[kind] = true
    exodusWrite(s, x)
    const n = Object.keys(w.got).length
    s.tell(TR('e5_ex.count', p.username, String(n), String(stage.n)).color('green'))
    return n >= stage.n
  }
}
function exodusDo(s, p, work) {
  const x = exodusRead(s), stage = exodusStage(x, work)
  if (!exodusIn(exodusEra(s)) || !stage || x.saved) { exodusCard(s, p); return }
  if (stage.kind == 'bring' && exodusSpend(x, x.works[work], exodusOwed(stage, x.works[work], frontPlayerCount(s)))) {
    exodusWrite(s, x)
    p.tell(TR('e6_dry.spare_used').color('green'))
  }
  if (EXODUS_DO[stage.kind](s, p, x, x.works[work], stage)) exodusEnd(s, x, work)
}

// ---------- looking at the world ----------
// The blocks around the player by use, and whether the sky is seen from there: a landing place, or a roof
function exodusLook(p) {
  const level = p.level, r = EXODUS_REACH, bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z), found = {}, uses = {}
  let sky = 0
  for (let dx = -r.side; dx <= r.side; dx++) for (let dz = -r.side; dz <= r.side; dz++) {
    if (!level.isLoaded(new ArkPos(bx + dx, by, bz + dz))) continue
    if (Math.abs(dx) <= 4 && Math.abs(dz) <= 4 && level.canSeeSky(new ArkPos(bx + dx, by + 1, bz + dz))) sky++
    for (let dy = -r.down; dy <= r.up; dy++) {
      let id = String(level.getBlock(bx + dx, by + dy, bz + dz).id)
      if (uses[id] === undefined) uses[id] = exodusUse(id)
      if (uses[id]) found[uses[id]] = (found[uses[id]] || 0) + 1
    }
  }
  return { found: found, open: sky >= 60 } // of 81
}
// The rights a hand would need: the town's, then the claim's
function exodusMay(p, at) {
  const pos = new ArkPos(at[0], at[1], at[2]), c = ImmColonies.getInstance().getColonyByPosFromWorld(p.level, pos) // dune_immersion.js
  if (c != null && c.getPermissions().hasPermission(p, ExodusAction.OPEN_CONTAINER) != true) return false
  const claims = ImmClaims.api()
  return !claims.isManagerLoaded() || claims.getManager().shouldPreventInteraction(p, 'MAIN_HAND', pos, ExodusProtection.INTERACT_BLOCK, null) != true
}
function exodusBarrel(p) {
  const r = EXODUS_REACH.barrel
  let best = null, far = 99
  for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
    let at = [Math.floor(p.x) + dx, Math.floor(p.y) + dy, Math.floor(p.z) + dz], d = Math.abs(dx) + Math.abs(dy) + Math.abs(dz)
    if (d < far && String(p.level.getBlock(at[0], at[1], at[2]).id) == 'minecraft:barrel' && exodusMay(p, at)) { best = at; far = d }
  }
  return best
}
function exodusSite(p, stage) {
  if (String(p.level.dimension) != OPS_ARRAKIS) return ''
  const at = new ArkPos(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)), kinds = Object.keys(stage.places)
  for (let i = 0; i < kinds.length; i++) {
    try {
      let found = p.level.structureManager()['getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)'](at, ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse('dune:' + stage.places[kinds[i]])))
      if (found && found.isValid()) return kinds[i]
    } catch (err) { console.error('[dune] place of the exodus not read: ' + err); return '' }
  }
  return ''
}

// ---------- the lines, every ten seconds ----------
// end(s, x, work): what a finished line does. world: where the barrel stands when it is not on Arrakis
function exodusFeed(s, x, work, stage, end) {
  const w = x.works[work], at = w.got.at, world = w.got.world || OPS_ARRAKIS, level = s.getLevel(world)
  if (!at || !level.isLoaded(new ArkPos(at[0], at[1], at[2]))) return
  const block = level.getBlock(at[0], at[1], at[2])
  if (String(block.id) != 'minecraft:barrel') return
  const box = block.entity, held = {}
  for (let i = 0; i < box.getContainerSize(); i++) {
    let stack = box.getItem(i), id = String(stack.id)
    if (!stack.isEmpty() && stage.parts[id]) held[id] = (held[id] || 0) + stack.getCount()
  }
  const take = exodusBeat(stage, w, held)
  if (!take) { exodusWrite(s, x); return }
  Object.keys(take).forEach(id => {
    let left = take[id]
    for (let i = 0; i < box.getContainerSize() && left > 0; i++) {
      let stack = box.getItem(i)
      if (stack.isEmpty() || String(stack.id) != id) continue
      let n = Math.min(left, stack.getCount())
      box.removeItem(i, n)
      left -= n
    }
  })
  box.setChanged()
  if (w.got.beat >= EXODUS.beat) { end(s, x, work); return }
  exodusWrite(s, x)
  joueurs(s).forEach(p => {
    if (String(p.level.dimension) != world || Math.hypot(p.x - at[0], p.z - at[2]) > 32) return
    s.runCommandSilent(`title ${p.username} actionbar ${TJ('e5_ex.beat', 'green', String(w.got.beat), String(EXODUS.beat))}`)
  })
}
let exodusTicks = 0
ServerEvents.tick(e => {
  if (++exodusTicks % EXODUS.pulse != 0) return
  const s = e.server
  if (!joueurs(s).length) return // a kept chunk still runs: the last beat would pay nobody
  if (!String(s.persistentData.getString('dune_exodus') || '') || !exodusIn(exodusEra(s))) return
  Object.keys(EXODUS_WORKS).forEach(work => {
    const x = exodusRead(s), stage = exodusStage(x, work)
    if (stage && stage.kind == 'feed' && !x.saved) exodusFeed(s, x, work, stage, exodusEnd)
  })
})

// ---------- the Honored Matres are swift ----------
// Only the soldiers a mission of this era has called; the overseers stand for the Matres until they have their own model
EntityEvents.spawned('dune_creatures:harkonnen_overseer', e => {
  const en = e.entity
  if (en.getTags().contains('dop') != true || en.getTags().contains('dop_hurt') == true) return // nor the ones who are led
  const s = en.level.server, run = opsLoad(s).run
  if (!run || OPS[run.id].era != EXODUS_ERA) return
  const how = exodusFoe(exodusRead(s), exodusEra(s))
  if (how.swift) en.potionEffects.add('minecraft:speed', 72000, 1, false, false)
  if (how.seen) en.potionEffects.add('minecraft:glowing', 72000, 0, false, false)
})

ServerEvents.commandRegistry(e => {
  const C = e.commands
  // a command that writes to the chat from a command waits one tick
  const later = act => ctx => {
    const p = ctx.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => act(p.server, p))
    return 1
  }
  const root = C.literal('dune_exodus').executes(later((s, p) => exodusCard(s, p)))
  const test = C.literal('test').requires(src => src.hasPermission(2)), next = C.literal('next')
  Object.keys(EXODUS_WORKS).forEach(work => {
    let node = C.literal(work).then(C.literal('do').executes(later((s, p) => exodusDo(s, p, work))))
    exodusPlans(work).forEach(plan => { node = node.then(C.literal(plan).executes(later((s, p) => exodusChoose(s, p, work, plan)))) })
    root.then(node)
    // for a test: ends the stage of this work
    next.then(C.literal(work).executes(later((s, p) => { const x = exodusRead(s); if (exodusStage(x, work)) exodusEnd(s, x, work) })))
  })
  const load = C.literal('load')
  Object.keys(EXODUS_CARGO).forEach(c => load.then(C.literal(c).executes(later((s, p) => exodusPack(s, p, c)))))
  test.then(next).then(C.literal('clear').executes(later((s, p) => { exodusWrite(s, exodusState('')); exodusCard(s, p) })))
  e.register(root.then(load).then(test))
})
