// Supports called in battle, in the game (rules: dune_appuis_engine.js). A lot of dune_lots_engine.js: it opens by itself with the front.
// The quartermaster stands beside the depot of the front (dune_front.js) and of the great battle (dune_battle.js): he
// keeps the reserve, from the hand of a player or from what the operation leaves in the barrel, so belts and trains
// feed it. In battle the command baton marks a place and its window calls the support there (dune_baton.js).
// The war goods (dune_wargoods.js) still act by themselves at each wave: the reserve is apart from them.

const APU_KEY = 'dune_appuis_reserve', APU_MEN = 'dune_appuis_men'
const APU_HIGH = 12                         // blocks above and under a mark that are looked at
const APU_NEAR = 64                         // a player this near for the quartermaster to come
const APU_TOWN = 48                         // no mortar this near the centre of a colony (dune_crossing.js)
const APU_LOOKS = { bene_gesserit: 'benegesserit', smugglers: 'contrebande', atreides: 'atreides', harkonnen: 'harkonnen', corrino: 'corrino', fremen: 'fremen' }
const APU_DUST = { red: '1.0,0.1,0.1', aqua: '0.2,0.6,1.0', white: '0.9,0.9,0.9', yellow: '1.0,0.85,0.2' }
const apuMem = { st: null, fresh: true, shells: [], smoke: null }

const apuOn = s => s.persistentData.getBoolean('dune_appuis')
const apuState = s => {
  if (!apuMem.st) apuMem.st = apuFix(frontJson(s, APU_KEY, null))
  return apuMem.st
}
const apuSave = s => frontKeep(s, APU_KEY, apuMem.st)
const apuName = kind => TR('apu.kind.' + kind).color(APU[kind].color)
// The battle that is fought now, or null. key: another battle, another account
function apuField(s) {
  const run = battleMem.run, bat = frontMem.bat
  if (run) return { battle: true, key: 'b', ids: run.ids, site: battleSite(s) }
  const f = bat ? warGet(s).front : null
  return f && frontSite(s) ? { battle: false, key: 'f' + f.id + ':' + bat.start, ids: bat.ids, site: frontSite(s) } : null
}
const apuTell = (s, field, text) => joueurs(s).filter(p => !field || field.ids.indexOf(frontId(p)) >= 0).forEach(p => p.tell(text))
const apuLoaded = (s, x, z) => frontLevel(s).isLoaded(new FrontPos(Math.floor(x), 64, Math.floor(z)))
// Those with one of the tags, within r of a place: a small box, never the whole world
function apuAround(s, at, r, tags) {
  const out = []
  frontLevel(s).getEntitiesWithin(AABB.of(at.x - r, at.y - APU_HIGH, at.z - r, at.x + r, at.y + APU_HIGH, at.z + r)).forEach(en => {
    if (en.isAlive() == true && tags.some(t => en.getTags().contains(t) == true) && Math.hypot(en.x - at.x, en.z - at.z) <= r) out.push(en)
  })
  return out
}
const APU_OURS = ['dune_front_ours', 'dune_battle_ours'], APU_THEIRS = ['dune_front_theirs', 'dune_battle_theirs']

// ---------- the call ----------
function apuCall(s, p, kind) {
  if (!apuOn(s)) { p.tell(TR('apu.closed').color('gray')); return }
  const st = apuState(s), field = apuField(s), now = frontNow(s)
  if (!field) { p.tell(TR('apu.no_battle').color('gray')); return }
  if (field.ids.indexOf(frontId(p)) < 0) {
    p.tell(TR('apu.join').color('red'))
    dvTellraw(s, p, [dvButton('front.button.join', 'green', field.battle ? '/dune_battle join' : '/dune_front join')])
    return
  }
  if (!p.isAlive() || String(p.level.dimension) != FRONT_DIM) return
  const aim = field.battle ? battlePoint(s, p) : frontAim(s, p)
  const fits = aim && apuLoaded(s, aim.x, aim.z) &&
    (field.battle ? battleOnField(field.site, aim.x, aim.z) : Math.hypot(aim.x - field.site.x, aim.z - field.site.z) <= APU_REACH)
  if (!fits) { p.tell(TR('apu.aim').color('red')); return }
  if (kind == 'mortar' && crsTowns(s, FRONT_DIM).some(c => Math.hypot(c[0] - aim.x, c[1] - aim.z) <= APU_TOWN)) { p.tell(TR('apu.town').color('red')); return }
  const why = apuAsk(st, { kind: kind, x: Math.floor(aim.x), z: Math.floor(aim.z), by: frontId(p), key: field.key }, now)
  if (why) {
    p.tell(TR('apu.why.' + why, apuName(kind), String(why == 'wait' ? apuLeft(st, kind, now) : 0)).color('red'))
    return
  }
  apuSave(s)
  apuTell(s, field, TR('apu.called', String(p.username), apuName(kind), String(APU[kind].delay)).color('gold'))
  apuSignal(s, st.ask)
}
// what everybody sees before it lands; those who stand under a mortar are warned
function apuSignal(s, a) {
  if (!apuLoaded(s, a.x, a.z)) return
  const y = frontHigh(frontLevel(s), a.x, a.z), left = Math.max(0, a.due - frontNow(s)), wide = Math.min(4, APU[a.kind].r / 2)
  frontRun(s, `particle minecraft:dust{color:[${APU_DUST[APU[a.kind].color]}],scale:3.0} ${a.x + 0.5} ${y + 0.4} ${a.z + 0.5} ${wide} 0.2 ${wide} 0 70 force`)
  frontRun(s, `particle minecraft:dust{color:[${APU_DUST[APU[a.kind].color]}],scale:3.0} ${a.x + 0.5} ${y + 5} ${a.z + 0.5} 0.2 2.5 0.2 0 40 force`)
  soundAt(frontLevel(s), a.x, y, a.z, 'minecraft:block.note_block.pling', 'player', 2, a.kind == 'mortar' ? 0.6 : 1.4)
  if (a.kind != 'mortar') return
  joueurs(s).filter(p => frontFar(p, a.x, a.z) <= APU.mortar.r + 3)
    .forEach(p => s.runCommandSilent(`title ${p.username} actionbar ${TJ('apu.under', 'red', String(left))}`))
}
// The buttons in the window of the baton
function apuBaton(s) {
  const field = apuOn(s) ? apuField(s) : null
  if (!field) return []
  const st = apuState(s), now = frontNow(s), grey = o => Object.assign(o, { color: 'gray' })
  if (st.ask) return [' ', grey(TO('apu.coming', TO('apu.kind.' + st.ask.kind)))]
  const have = APU_KINDS.filter(k => apuShots(st, k) > 0)
  if (!have.length) return [' ', grey(TO('apu.nothing'))]
  return have.reduce((out, k) => {
    let left = apuLeft(st, k, now), name = TO('apu.kind.' + k)
    return out.concat([' ', left > 0 ? grey(TO('apu.later', name, String(left))) : dvButton('apu.button', APU[k].color, '/dune_appuis call ' + k, name, String(apuShots(st, k)))])
  }, [])
}

// ---------- the effects: never a block ----------
function apuEffect(s, field, a) {
  const level = frontLevel(s), at = { x: a.x + 0.5, y: frontHigh(level, a.x, a.z), z: a.z + 0.5 }, A = APU[a.kind]
  const sector = field.battle ? battleSectorAt(field.site, at) : 0
  if (a.kind == 'mortar') {
    // the shield of a House stops it, whoever fires (dune_houseshield.js)
    if (typeof hshBombard == 'function' && hshBombard(s, FRONT_DIM, at.x, at.y, at.z)) { apuTell(s, field, TR('apu.shield').color('red')); return }
    APU_SHELLS.forEach((d, i) => {
      let x = at.x + d[0], z = at.z + d[1]
      if (!apuLoaded(s, x, z)) return
      let to = { x: x, y: frontHigh(level, Math.floor(x), Math.floor(z)), z: z }
      // in the great battle it counts as a shell of our guns: the fallen, their guns
      if (field.battle) battleMem.shells.push({ at: to, t: i + 1, who: a.by })
      else apuMem.shells.push({ at: to, t: i })
    })
    apuShells(s)
  } else if (a.kind == 'water') {
    apuAround(s, at, A.r, APU_OURS).forEach(en => en.setHealth(Math.min(en.getMaxHealth(), en.getHealth() + APU_HEAL)))
    joueurs(s).filter(p => p.isAlive() && frontFar(p, at.x, at.z) <= A.r && Math.abs(p.y - at.y) <= APU_HIGH).forEach(p => {
      hydrate(p, APU_DRINK) // dune_survival.js
      s.runCommandSilent(`effect give ${p.username} minecraft:regeneration 6 1 true`)
    })
    if (field.battle) { battleMend(battleMem.run.b, sector, APU_MEND); battleSaveRun(s) }
    frontRun(s, `particle minecraft:splash ${at.x} ${at.y + 1} ${at.z} 3 0.5 3 0.1 150 force`)
    soundAt(level, at.x, at.y, at.z, 'minecraft:item.bottle.empty', 'player', 2, 1)
  } else if (a.kind == 'smoke') {
    apuMem.smoke = { at: at, until: frontNow(s) + A.last, blind: [] }
    if (field.battle) { battleMem.run.b.sectors[sector].smoke = APU_SCREEN; battleSaveRun(s) }
    soundAt(level, at.x, at.y, at.z, 'minecraft:block.fire.extinguish', 'player', 3, 0.6)
    apuSmoke(s, field)
  } else {
    APU_THEIRS.forEach(t => frontRun(s, `effect give @e[tag=${t},x=${a.x},y=${at.y},z=${a.z},distance=..${A.r}] minecraft:glowing ${A.last} 0 true`))
    frontRun(s, `particle minecraft:end_rod ${at.x} ${at.y + 18} ${at.z} 0.5 0.5 0.5 0.12 80 force`)
    soundAt(level, at.x, at.y, at.z, 'minecraft:entity.firework_rocket.blast_far', 'player', 4, 0.8)
  }
}
// The shells of an operation, one a second: they hurt whoever stands there, ours too
function apuShells(s) {
  apuMem.shells = apuMem.shells.filter(sh => {
    let at = sh.at
    if (sh.t-- > 0) return true
    if (!apuLoaded(s, at.x, at.z)) return false
    battleBoom(s, at, 1) // dune_battle.js
    // one tick later: the deaths must be written after the state of this second
    s.scheduleInTicks(1, () => battleHit(s, at, 4, 9))
    return false
  })
}
// The enemies inside cannot shoot; those who leave it, or all when it lifts, can again
function apuSmoke(s, field) {
  const m = apuMem.smoke
  if (!m) return
  const on = !!field && frontNow(s) < m.until && apuLoaded(s, m.at.x, m.at.z)
  const inside = on ? apuAround(s, m.at, APU.smoke.r, APU_THEIRS) : []
  m.blind.filter(en => !inside.some(o => String(o.uuid) == String(en.uuid)) && en.isAlive() == true).forEach(en => en.frontNoShot(typeof itgBlinds == 'function' && itgBlinds(s))) // dune_intrigue.js
  inside.forEach(en => en.frontNoShot(true))
  m.blind = inside
  if (on) frontRun(s, `particle minecraft:campfire_signal_smoke ${m.at.x} ${m.at.y + 1} ${m.at.z} 4 1 4 0.005 30 force`)
  else apuMem.smoke = null
}
// Asked by the war goods (dune_wargoods.js), which let the enemies shoot again each second once their own smoke is gone
const apuBlinds = en => !!apuMem.smoke && apuMem.smoke.blind.some(o => String(o.uuid) == String(en.uuid))

// ---------- the clock ----------
// The support on its way will not land: told once, given back once
function apuCancel(s, st) {
  const kind = apuBack(st)
  if (!kind) return
  apuSave(s)
  joueurs(s).forEach(p => p.tell(TR('apu.back', apuName(kind)).color('yellow')))
}
// The operation starts again from its beginning (frontReopen of dune_front.js)
function apuForget(s) {
  const st = apuState(s)
  apuMem.shells = []
  if (st.spent.key.charAt(0) != 'f') return
  if (apuRewind(st)) joueurs(s).forEach(p => p.tell(TR('apu.rewind').color('yellow')))
  apuSave(s)
}
function apuSecond(s) {
  const st = apuState(s)
  // a call made before a restart: nobody saw its signal
  if (apuMem.fresh) { apuMem.fresh = false; apuCancel(s, st) }
  const field = apuField(s), now = frontNow(s)
  if (!field) apuMem.shells = []
  else if (apuBattle(st, field.key)) { apuBack(st); apuSave(s) }
  if (st.ask && (!field || st.ask.key != field.key || !apuOn(s))) apuCancel(s, st)
  apuShells(s)
  apuSmoke(s, field)
  if (!st.ask) return
  if (now < st.ask.due) { apuSignal(s, st.ask); return }
  if (!apuLoaded(s, st.ask.x, st.ask.z)) { apuCancel(s, st); return }
  const a = apuLand(st, now)
  if (!a) return
  apuSave(s)   // written before it acts: a stop halfway must not make it land twice
  apuEffect(s, field, a)
}
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 20 != 1) return
  if (s.players.size() == 0) {
    if (apuMem.st && apuMem.st.ask) apuCancel(s, apuMem.st)
    apuMem.shells = []
    apuMem.smoke = null
    return
  }
  if (apuMem.fresh || apuMem.smoke || apuMem.shells.length || apuOn(s) && (battleMem.run || frontMem.bat) || apuMem.st && apuMem.st.ask) apuSecond(s)
  if (s.tickCount % 100 == 1) apuDepots(s)
})

// ---------- the quartermaster ----------
// The depots that serve now
function apuSites(s) {
  const out = [], st = warGet(s), front = frontSite(s), field = battleSite(s)
  if (frontLive(st) && front && front.y !== null && !front.idle) out.push({ id: 'front', site: front, house: st.front.house })
  if (field && field.y !== null && field.y !== undefined && !field.idle) out.push({ id: 'battle', site: field, house: battleMem.run ? battleMem.run.b.house : battleDepot(s).house })
  return out
}
const apuMen = s => frontJson(s, APU_MEN, [])
const apuManAt = (s, m) => apuAround(s, { x: m.x + 0.5, y: m.y, z: m.z + 0.5 }, 2, ['apu_' + m.id])
// On the other side of the barrel than its lantern, on ground as high as the depot
function apuSpot(s, site) {
  const level = frontLevel(s), spots = [[2, 0], [2, 1], [2, -1], [0, 2], [0, -2]]
    .map(q => ({ x: site.x + site.dz * q[0] + site.dx * q[1], z: site.z - site.dx * q[0] + site.dz * q[1] })).filter(q => apuLoaded(s, q.x, q.z))
  spots.forEach(q => { q.y = frontHigh(level, q.x, q.z) })
  return spots.filter(q => Math.abs(q.y - site.y) <= 1)[0] || spots[0] || null
}
function apuDepots(s) {
  let men = apuMen(s)
  const on = apuOn(s), sites = on ? apuSites(s) : []
  if (!sites.length && !men.length) return
  const was = JSON.stringify(men), look = w => (APU_LOOKS[w.house] || 'contrebande') + '/courier'
  const fits = m => sites.some(w => w.id == m.id && w.site.x == m.sx && w.site.y == m.sy && w.site.z == m.sz && look(w) == m.look)
  // the one of a depot that serves no more goes as soon as his ground is loaded
  men = men.filter(m => {
    if (fits(m)) return true
    if (!apuLoaded(s, m.x, m.z)) return true
    let found = apuManAt(s, m)
    found.forEach(en => en.discard())
    m.left = found.length ? 9 : (m.left || 0) + 1    // his ground may be loaded a moment before him
    return m.left < 3
  })
  sites.forEach(w => {
    if (!apuLoaded(s, w.site.x, w.site.z) || !joueurs(s).some(p => frontFar(p, w.site.x, w.site.z) <= APU_NEAR)) return
    apuIntake(s, w)
    if (men.some(m => m.id == w.id && !fits(m))) return
    let m = men.filter(q => q.id == w.id)[0]
    if (!m) {
      let at = apuSpot(s, w.site)
      if (!at) return
      m = { id: w.id, x: at.x, y: at.y, z: at.z, sx: w.site.x, sy: w.site.y, sz: w.site.z, look: look(w) }
      men.push(m)
    }
    let there = apuManAt(s, m)
    there.slice(1).forEach(en => en.discard())
    if (there.length) return
    let yaw = Math.round(Math.atan2(m.x - m.sx, m.sz - m.z) * 180 / Math.PI)   // he looks at the barrel
    // his own UUID: the game refuses a second one if the first is only slow to come back
    frontRun(s, `summon villager ${m.x + 0.5} ${m.y} ${m.z + 0.5} {UUID:[I;1095783757,${m.id == 'front' ? 1 : 2},${m.x},${m.z}],NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,Offers:{Recipes:[]},` +
      `Rotation:[${yaw}f,0f],CustomNameVisible:1b,CustomName:'{"translate":"dune.apu.man","insertion":"dune:${m.look}"}',Tags:["apu_man","apu_${m.id}"]}`)
  })
  if (JSON.stringify(men) != was) frontKeep(s, APU_MEN, men)
}
// What the operation itself still waits for stays in the barrel
function apuKept(s, w, item, n) {
  if (w.id == 'front') {
    let f = warGet(s).front
    return f.state == 'open' ? frontTake(JSON.parse(JSON.stringify(f)), item, n).take : 0
  }
  if (item != APU.water.item) return 0
  const run = battleMem.run, now = run ? { n: run.b.n, diff: run.b.diff } : battleDiffN(s)
  return Math.max(0, battleNeeds(now.n, now.diff).water - ((run ? run.b.stock : battleDepot(s).stock).water || 0))
}
function apuIntake(s, w) {
  const block = frontLevel(s).getBlock(w.site.x, w.site.y, w.site.z)
  if (String(block.id) != 'minecraft:barrel') return
  const box = block.entity, st = apuState(s), count = {}
  for (let i = 0; i < box.getContainerSize(); i++) {
    let stack = box.getItem(i), kind = stack.isEmpty() ? '' : apuKindOf(String(stack.id))
    if (kind) count[kind] = (count[kind] || 0) + stack.getCount()
  }
  let some = false
  Object.keys(count).forEach(kind => {
    let left = Math.min(apuRoom(st, kind), Math.max(0, count[kind] - apuKept(s, w, APU[kind].item, count[kind])))
    for (let i = 0; i < box.getContainerSize() && left > 0; i++) {
      let stack = box.getItem(i)
      if (stack.isEmpty() || String(stack.id) != APU[kind].item) continue
      let n = Math.min(left, stack.getCount())
      box.removeItem(i, n)
      left -= apuStore(st, kind, n)
      some = true
    }
  })
  if (!some) return
  box.setChanged()
  apuSave(s)
  joueurs(s).filter(p => frontFar(p, w.site.x, w.site.z) <= FRONT_AT_DEPOT)
    .forEach(p => s.runCommandSilent(`title ${p.username} actionbar ${TJ('apu.taken', 'green')}`))
}
const apuBeside = (s, p) => apuSites(s).some(w => frontFar(p, w.site.x, w.site.z) <= FRONT_AT_DEPOT)
// stack: what the player holds, or null for all he carries
function apuGive(s, p, kind, stack) {
  if (!apuOn(s)) { p.tell(TR('apu.closed').color('gray')); return }
  if (!apuBeside(s, p)) { p.tell(TR('front.at_depot').color('red')); return }
  const st = apuState(s), room = apuRoom(st, kind), n = Math.min(room, stack ? stack.getCount() : dvCount(p, APU[kind].item))
  if (n <= 0) { p.tell(TR(room > 0 ? 'apu.carry' : 'apu.full', Text.translate(ctItem(APU[kind].item).translate)).color('gray')); return }
  if (stack) stack.shrink(n)
  else dvTake(p, APU[kind].item, n, 'appuis')
  apuStore(st, kind, n)
  apuSave(s)
  p.tell(TR('apu.thanks', String(n), Text.translate(ctItem(APU[kind].item).translate), apuName(kind), String(apuShots(st, kind)), String(APU[kind].max)).color('green'))
}
function apuCard(s, p) {
  if (!apuOn(s)) { p.tell(TR('apu.closed').color('gray')); return }
  if (!apuBeside(s, p)) { p.tell(TR('front.at_depot').color('red')); return }
  const st = apuState(s)
  p.tell(TR('apu.card').color('gold'))
  p.tell(TR('apu.how').color('gray'))
  APU_KINDS.forEach(k => {
    p.tell(TR('apu.line', apuName(k), String(apuShots(st, k)), String(APU[k].max), String(APU[k].per), Text.translate(ctItem(APU[k].item).translate)).color('white'))
    p.tell(TR('apu.use.' + k).color('gray'))
  })
  const mine = APU_KINDS.filter(k => apuRoom(st, k) > 0 && dvCount(p, APU[k].item) > 0)
  if (mine.length) dvTellraw(s, p, mine.reduce((out, k) => out.concat([' ', dvButton('apu.give', APU[k].color, '/dune_appuis give ' + k, TO('apu.kind.' + k))]), []).slice(1))
}
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || e.target.getTags().contains('apu_man') != true) return
  if (String(e.hand) == 'MAIN_HAND') {
    let kind = apuKindOf(String(e.item.id))
    if (kind) apuGive(s, p, kind, e.item)
    else apuCard(s, p)
  }
  e.cancel()
})

// ---------- commands: the buttons, and the switch of the operators ----------
function apuSwitch(s, p, on) {
  s.persistentData.putBoolean('dune_appuis', on)
  if (!on) apuCancel(s, apuState(s))
  p.tell(TR(on ? 'apu.on' : 'apu.off').color('light_purple'))
}
ServerEvents.commandRegistry(e => {
  const C = e.commands
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2), call = C.literal('call'), give = C.literal('give')
  APU_KINDS.forEach(k => {
    call.then(C.literal(k).executes(later((s, p) => apuCall(s, p, k))))
    give.then(C.literal(k).executes(later((s, p) => apuGive(s, p, k, null))))
  })
  e.register(C.literal('dune_appuis').executes(later(apuCard)).then(call).then(give)
    .then(C.literal('on').requires(op).executes(later((s, p) => apuSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => apuSwitch(s, p, false))))
    .then(C.literal('fill').requires(op).executes(later((s, p) => {
      APU_KINDS.forEach(k => apuStore(apuState(s), k, apuRoom(apuState(s), k)))
      apuSave(s)
      p.tell(TR('apu.filled').color('light_purple'))
    }))))
})
