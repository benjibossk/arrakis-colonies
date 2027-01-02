// The night of betrayal in the game: the signs, the accusation, the fight around the shield projector, its end.
// The rules are in dune_betrayal_engine.js. Closed until an operator writes /dune_betrayal on.
// It reuses the house shield (dune_houseshield.js) for the base, the soldiers of dune_field.js and their orders.
// No block of the world is ever written: a lost night costs solari and leaves a damaged projector, plasteel mends it.

const btrMem = { run: null, clock: 0, told: '' }

const btrAll = s => frontJson(s, 'dune_betrayal', {})
const btrPut = (s, all) => frontKeep(s, 'dune_betrayal', all)
const btrOn = s => s.persistentData.getBoolean('dune_betrayal_on')
const btrDay = s => Math.floor(Number(s.overworld().dayTime()) / 24000)
const btrTime = s => Number(s.overworld().dayTime()) % 24000
const btrBusy = () => !!btrMem.run
const btrSquad = h => FRONT_SQUADS[h] || FRONT_SQUADS.mercenary
const btrName = (h, i) => TO('betr.' + h + '.n' + i)

// the Atreides have their first betrayal in the story (dune_acts.js): the night of the base only comes after it
function btrMay(s, p) {
  const h = getFaction(p)
  if (!BTR_HOUSES[h]) return false
  return h != 'atreides' || typeof storyWon != 'function' || storyWon(p, 'betrayal') === true
}
// the working projector of the team of the player, close to the player
function btrBaseOf(s, p) {
  if (typeof hshAll != 'function') return null
  const team = planTeam(p)
  return hshAll(s).find(q => q.dim == FRONT_DIM && q.on && q.hp > 0 && team.indexOf(q.owner) >= 0 && frontFar(p, q.x, q.z) <= BTR.near) || null
}
const btrProjector = (s, at) => hshAll(s).find(q => q.dim == FRONT_DIM && q.x == at.x && q.y == at.y && q.z == at.z) || null
const btrOfHouse = (s, h) => joueurs(s).filter(p => getFaction(p) == h && !p.isSpectator())
const btrAt = (s, h, at, far) => btrOfHouse(s, h).filter(p => p.isAlive() && frontFar(p, at.x, at.z) <= far)

// ---------- the signs ----------
function btrSuspects(s, p, h) {
  p.tell(TR('betr.accuse.ask').color('gold'))
  // one message for the three: the window keeps the buttons of the last message only
  let row = []
  for (let i = 0; i < 3; i++) {
    p.tell(TR('betr.' + h + '.w' + i).color('gray'))
    row.push(dvButton('betr.button.accuse', 'red', '/dune_betrayal accuse ' + (i + 1), btrName(h, i)), ' ')
  }
  dvTellraw(s, p, row)
}
function btrGiveClue(s, h, st, seen) {
  btrClue(st, btrDay(s))
  seen.forEach(p => {
    p.tell(TR('betr.' + h + '.c' + (st.clue - 1)).color('gray'))
    dvTellraw(s, p, [dvButton('betr.button.look', 'dark_gray', '/dune_betrayal look')])
  })
}
function btrSigns(s, h) {
  const all = btrAll(s)
  let st = all[h]
  if (st && st.stage == 'done') return
  const bases = []
  btrOfHouse(s, h).forEach(p => {
    let b = p.isAlive() && btrMay(s, p) ? btrBaseOf(s, p) : null
    if (b) bases.push(b) })
  if (!bases.length) return
  const b = bases[0], seen = btrAt(s, h, b, BTR.near)
  if (!st) { all[h] = btrNew(btrDay(s)); btrPut(s, all); return }
  if (btrClueDue(st, btrDay(s))) {
    if (Math.random() >= 1 / 60) return // not the moment a player expects it
    st.base = { x: b.x, y: b.y, z: b.z }
    btrGiveClue(s, h, st, seen)
    btrPut(s, all)
  } else if (btrDue(st, btrDay(s), btrTime(s))) btrStart(s, h, st, b)
}
// the player stands at the base of the story of the House, or at one of its own
function btrHere(s, p) {
  const h = getFaction(p), all = btrAll(s), st = all[h]
  if (!btrOn(s)) { p.tell(TR('betr.status.off').color('gray')); return null }
  if (!st && BTR_HOUSES[h] && !btrBaseOf(s, p)) { p.tell(TR('betr.far').color('red')); return null }
  if (!st || !btrMay(s, p)) { p.tell(TR('betr.status.quiet').color('gray')); return null }
  if (!btrBaseOf(s, p)) { p.tell(TR('betr.far').color('red')); return null }
  return { h: h, all: all, st: st }
}
function btrLookInto(s, p) {
  const k = btrHere(s, p)
  if (!k) return
  const i = btrLook(k.st)
  if (i < 0) { p.tell(TR('betr.look.nothing').color('gray')); return }
  btrPut(s, k.all)
  btrAt(s, k.h, btrBaseOf(s, p), BTR.near).forEach(q => q.tell(TR('betr.' + k.h + '.f' + i).color('yellow')))
  if (btrMayAccuse(k.st)) btrSuspects(s, p, k.h)
}
function btrSay(s, p, n) {
  const k = btrHere(s, p)
  if (!k || n < 1 || n > 3) return
  if (!btrMayAccuse(k.st)) { p.tell(TR('betr.accuse.no').color('gray')); return }
  const right = btrAccuse(k.h, k.st, n - 1)
  btrPut(s, k.all)
  btrAt(s, k.h, btrBaseOf(s, p), BTR.near).forEach(q => {
    q.tell(TR(right ? 'betr.caught' : 'betr.wrong', TR('betr.' + k.h + '.n' + (n - 1))).color(right ? 'green' : 'red'))
    if (right) q.tell(TR('betr.' + k.h + '.why').color('aqua'))
  })
}

// ---------- the night ----------
const btrBarSet = (s, list, run) => {
  list.forEach(q => q.addTag('btr_bar'))
  s.runCommandSilent('bossbar set dune:betrayal players @a[tag=btr_bar]')
  list.forEach(q => q.removeTag('btr_bar'))
  s.runCommandSilent(`bossbar set dune:betrayal value ${Math.max(0, Math.ceil(run.gauge))}`)
  s.runCommandSilent(`bossbar set dune:betrayal name ${TJ('betr.bar', 'red', Math.min(run.wave, run.plan.waves.length), run.plan.waves.length)}`)
}
function btrButtons(s, p) {
  const run = btrMem.run
  const row = []
  Array.from(['follow', 'hold', 'attack', 'shield']).forEach(o => row.push(dvButton('betr.order.' + o, 'aqua', '/dune_betrayal order ' + o), ' '))
  if (run && !run.mended) row.push(dvButton('betr.button.mend', 'gold', '/dune_betrayal mend'))
  dvTellraw(s, p, row)
}
function btrStart(s, h, st, b) {
  if (btrMem.run || (typeof battleBusy == 'function' && battleBusy())) return false
  const seen = btrAt(s, h, b, BTR.near)
  if (!seen.length) return false
  const state = btrState(h, st)
  const run = btrMem.run = { h: h, key: 'btr-' + h, base: { x: b.x, y: b.y, z: b.z }, state: state, plan: btrPlan(state, seen.length),
    wave: 0, rest: BTR.lead, time: 0, clock: 0, gauge: BTR.gauge, mended: state == 'unmasked', away: 0, men: false, order: 'hold', ids: [] }
  s.runCommandSilent(`bossbar add dune:betrayal ${TJ('betr.bar', 'red', 1, run.plan.waves.length)}`)
  s.runCommandSilent('bossbar set dune:betrayal color red')
  s.runCommandSilent(`bossbar set dune:betrayal max ${BTR.gauge}`)
  seen.forEach(p => {
    run.ids.push(frontId(p))
    p.tell(TR('betr.night.' + state).color('gold'))
    p.tell(TR('betr.night.hold').color('yellow'))
    btrButtons(s, p)
    soundAt(p.level, p.x, p.y, p.z, 'minecraft:event.raid.horn', 'hostile', 4, 0.8)
  })
  if (state != 'unmasked' && typeof actShieldFalls == 'function') actShieldFalls(s, frontLevel(s), b.x + 0.5, b.y, b.z + 0.5, seen)
  return true
}
// while the generator is sabotaged, no side of the dome comes back up
function btrJam(s, run) {
  const q = btrProjector(s, run.base)
  if (!q || run.mended) return
  q.off = [3, 3, 3, 3]
  q.ch = [0, 0, 0, 0]
  hshSave(s)
}
// a free floor near the projector, on its own level; the ground above when there is none
function btrSpot(s, run, far, near) {
  const at = duelSpot(frontLevel(s), run.base.x + 0.5, run.base.y, run.base.z + 0.5, far, near)
  return at ? { x: at.x, y: at.y, z: at.z, exact: true } : { x: run.base.x + near, z: run.base.z }
}
function btrMen(s, ix, run) {
  const list = btrSquad(run.h), at = btrSpot(s, run, 10, 3)
  for (let i = 0; i < run.plan.allies; i++) fieldSummon(s, ix, run.key, list[i % list.length], 'ours', btrSpot(s, run, 10, 3), at, 'hold', '')
  for (let i = 0; i < run.plan.inside; i++) {
    let foes = FRONT_FOES[BTR_HOUSES[run.h].foe]
    fieldSummon(s, ix, run.key, foes[i % foes.length], 'theirs', btrSpot(s, run, 12, 6), at, 'march', '')
  }
  run.men = true
}
// false: not one of them could appear, the wave is tried again
function btrWave(s, ix, run) {
  const foes = FRONT_FOES[BTR_HOUSES[run.h].foe], n = run.plan.waves[run.wave], to = { x: run.base.x, y: run.base.y, z: run.base.z, exact: true }
  let came = 0
  const a = Math.random() * 2 * Math.PI
  for (let i = 0; i < n; i++) {
    let r = 34 + Math.random() * 6, at = { x: run.base.x + Math.cos(a + i * 0.12) * r, z: run.base.z + Math.sin(a + i * 0.12) * r }
    let chief = i == 0 && run.wave == run.plan.waves.length - 1
    if (fieldSummon(s, ix, run.key, chief ? FRONT_CHIEFS[BTR_HOUSES[run.h].foe] : foes[i % foes.length], 'theirs', at, to, 'march', '')) came++
  }
  return came > 0
}
function btrSecondRun(s) {
  const run = btrMem.run
  if (!btrOn(s)) return btrEnd(s, 'off')
  if (!btrOfHouse(s, run.h).length) return btrEnd(s, 'off') // nobody of the House on the server: it comes again
  const q = btrProjector(s, run.base)
  if (!q || q.hp <= 0) return btrEnd(s, 'lost') // taking the projector down does not end the night well
  const near = btrAt(s, run.h, run.base, BTR.far)
  run.away = near.length ? 0 : run.away + 1
  if (run.away > BTR.away) return btrEnd(s, 'lost')
  if (!near.length) return // soldiers of an unloaded ground are not counted as beaten
  run.time++
  near.forEach(p => { fieldFighters(p); if (run.ids.indexOf(frontId(p)) < 0) run.ids.push(frontId(p)) })
  btrJam(s, run)
  const ix = fieldScan(s)
  if (!run.men) btrMen(s, ix, run)
  const g = fieldGroup(fieldScan(s), run.key)
  const at = g.theirs.filter(en => Math.hypot(en.x - run.base.x, en.z - run.base.z) <= BTR.heart && Math.abs(en.y - run.base.y) < 6).length
  run.gauge -= Math.min(at, BTR.crowd) * BTR.harm * (run.mended ? 1 : 2)
  if (run.gauge <= 0) return btrEnd(s, 'lost')
  if (run.time >= BTR.length) return btrEnd(s, 'won')
  const last = run.wave >= run.plan.waves.length
  if (!g.theirs.length && last) return btrEnd(s, 'won')
  if (!last && (!g.theirs.length || run.clock > BTR.long)) {
    if (run.rest > 0) run.rest--
    else if (btrWave(s, ix, run)) {
      run.wave++
      run.clock = 0
      run.rest = BTR.rest
      near.forEach(p => soundAt(p.level, p.x, p.y, p.z, 'minecraft:event.raid.horn', 'hostile', 4, 0.8))
    }
  } else run.clock++
  if (run.time > BTR.long) g.theirs.forEach(en => en.setGlowing(true)) // nobody has to look for the last one
  const leader = near.find(p => frontId(p) == run.leader)
  if (run.order == 'follow' && leader) followHelp(s, leader, g.ours, g.theirs)
  btrBarSet(s, near, run)
}
function btrMend(s, p) {
  const run = btrMem.run
  if (!run || getFaction(p) != run.h || run.mended) return
  if (frontFar(p, run.base.x, run.base.z) > BTR.mend || Math.abs(p.y - run.base.y) > BTR.mend) { p.tell(TR('betr.mend.far').color('red')); return }
  // taken by surprise, the household has to beat the first wave before anybody knows what was cut
  if (run.state == 'surprised' && (run.wave < 1 || (run.wave == 1 && fieldGroup(fieldScan(s), run.key).theirs.length))) { p.tell(TR('betr.mend.wait').color('red')); return }
  run.mended = true
  const q = btrProjector(s, run.base)
  if (q) { q.off = [0, 0, 0, 0]; hshSave(s) }
  btrAt(s, run.h, run.base, BTR.far).forEach(m => m.tell(TR('betr.mend.done').color('green')))
}
function btrOrder(s, p, order) {
  const run = btrMem.run
  if (!run || getFaction(p) != run.h || frontFar(p, run.base.x, run.base.z) > BTR.far) return
  const g = fieldGroup(fieldScan(s), run.key)
  let place = { x: p.x, z: p.z }, how = order, y = null
  if (order == 'shield') { place = run.base; how = 'hold'; y = run.base.y }
  else if (order == 'attack') {
    let aim = frontAim(s, p)
    if (!aim) { p.tell(TR('betr.order.aim').color('red')); return }
    place = aim
  }
  if (y === null) y = order == 'attack' ? frontHigh(frontLevel(s), Math.floor(place.x), Math.floor(place.z)) : p.y
  run.order = order
  run.leader = frontId(p)
  g.ours.forEach(en => en.frontOrder(how, place.x, y, place.z, how == 'follow' ? frontId(p) : ''))
  s.runCommandSilent(`title ${p.username} actionbar ${TJ('betr.order.done', 'aqua', TO('betr.order.' + order))}`)
}
// how: 'won', 'lost', or 'off': the night did not happen and will come again
function btrEnd(s, how) {
  const run = btrMem.run
  if (!run) return
  btrMem.run = null
  s.runCommandSilent('bossbar remove dune:betrayal')
  fieldDismiss(fieldGroup(fieldScan(s), run.key))
  const q = btrProjector(s, run.base)
  if (q) {
    q.off = [0, 0, 0, 0]
    if (how == 'won') q.hp = HSH.hp
    if (how == 'lost') q.hp = Math.min(q.hp, BTR.hurt)
    hshSave(s)
  }
  if (how == 'off') return
  const all = btrAll(s), st = all[run.h] || btrNew(btrDay(s))
  st.stage = 'done'
  st.result = how
  all[run.h] = st
  btrPut(s, all)
  const traitor = TR('betr.' + run.h + '.n' + BTR_HOUSES[run.h].guilty)
  run.ids.forEach(id => {
    if (how == 'won') fieldGive(s, id, 'dune:solari', BTR.solari, 'betrayal')
    const p = frontOnline(s, id)
    if (!p) return
    p.tell(TR('betr.end.' + how).color(how == 'won' ? 'green' : 'red'))
    if (run.state != 'unmasked') {
      p.tell(TR(how == 'won' ? 'betr.end.fled' : 'betr.end.gone', traitor).color('gray'))
      p.tell(TR('betr.' + run.h + '.why').color('aqua'))
    }
    if (how == 'won') {
      addRep(p, 10, 'betrayal_night', run.h)
      if (typeof musicMoment == 'function') musicMoment(p, 'victory')
      return
    }
    addRep(p, -5, 'betrayal_night', run.h)
    const paid = Math.min(BTR.tribute, dvCount(p, 'dune:solari'))
    if (paid > 0) { dvTake(p, 'dune:solari', paid, 'betrayal'); p.tell(TR('betr.end.tribute', paid).color('red')) }
    if (q) p.tell(TR('betr.end.mend').color('gray'))
  })
}

// ---------- the clock ----------
function btrSecond(s) {
  btrMem.clock++
  if (btrMem.run) return btrSecondRun(s)
  if (!btrOn(s) || btrMem.clock % 2) return
  const houses = []
  joueurs(s).forEach(p => { const h = getFaction(p); if (BTR_HOUSES[h] && houses.indexOf(h) < 0) houses.push(h) })
  houses.forEach(h => { if (!btrMem.run) btrSigns(s, h) })
}
ServerEvents.tick(e => {
  if (e.server.tickCount % 20 != 11) return
  try {
    if (e.server.players.size() > 0) btrSecond(e.server)
    else if (btrMem.run) btrEnd(e.server, 'off')
    btrMem.told = ''
  } catch (err) {
    if (String(err) != btrMem.told) console.warn('[dune] betrayal night: ' + err)
    btrMem.told = String(err)
  }
})

// ---------- commands ----------
function btrCard(s, p) {
  if (!btrOn(s)) { p.tell(TR('betr.status.off').color('gray')); return }
  const h = getFaction(p), st = btrAll(s)[h], run = btrMem.run
  if (run && run.h == h) { btrButtons(s, p); return }
  if (st && st.stage == 'done') { p.tell(TR('betr.status.' + st.result).color('gray')); return }
  if (!st || !st.clue) { p.tell(TR('betr.status.quiet').color('gray')); return }
  p.tell(TR('betr.status.signs', st.clue, btrFound(st)).color('yellow'))
  for (let i = 0; i < 3; i++) if (st.found[i]) p.tell(TR('betr.' + h + '.f' + i).color('gray'))
  if (btrMayAccuse(st)) btrSuspects(s, p, h)
}
// operators: the next sign at once
function btrForceClue(s, p) {
  const h = getFaction(p), b = btrBaseOf(s, p), all = btrAll(s)
  if (!btrOn(s) || !BTR_HOUSES[h] || !b) { p.tell(TR('betr.far').color('red')); return }
  const st = all[h] = all[h] || btrNew(btrDay(s))
  if (st.stage == 'done' || st.clue >= 3) { p.tell(TR('betr.look.nothing').color('gray')); return }
  st.base = { x: b.x, y: b.y, z: b.z }
  btrGiveClue(s, h, st, btrAt(s, h, b, BTR.near))
  btrPut(s, all)
}
// operators: the night at once, with what was learned so far
function btrForceNight(s, p) {
  const h = getFaction(p), b = btrBaseOf(s, p)
  if (!btrOn(s) || !BTR_HOUSES[h] || !b) { p.tell(TR('betr.far').color('red')); return }
  const st = btrAll(s)[h] || btrNew(btrDay(s))
  if (st.stage == 'done' || !btrStart(s, h, st, b)) p.tell(TR('betr.busy').color('red'))
}
function btrReset(s, p) {
  btrEnd(s, 'off')
  const all = btrAll(s)
  delete all[getFaction(p)]
  btrPut(s, all)
  p.tell(TR('betr.reset').color('gray'))
}
ServerEvents.commandRegistry(e => {
  const C = e.commands, A = e.arguments
  // answered first, done at the next tick: it runs commands
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    const s = p.server
    s.scheduleInTicks(1, () => fn(s, p))
    return 1
  }
  let root = C.literal('dune_betrayal').executes(later(btrCard))
  root = root.then(C.literal('look').executes(later(btrLookInto)))
  root = root.then(C.literal('mend').executes(later(btrMend)))
  root = root.then(C.literal('accuse').then(C.argument('n', A.INTEGER.create(e)).executes(c => {
    const n = A.INTEGER.getResult(c, 'n')
    return later((s, p) => btrSay(s, p, n))(c)
  })))
  let order = C.literal('order')
  Array.from(['follow', 'hold', 'attack', 'shield']).forEach(o => { order = order.then(C.literal(o).executes(later((s, p) => btrOrder(s, p, o)))) })
  root = root.then(order)
  Array.from([['now', btrForceNight], ['clue', btrForceClue], ['reset', btrReset]]).forEach(q => {
    root = root.then(C.literal(q[0]).requires(x => x.hasPermission(2)).executes(later(q[1])))
  })
  Array.from(['on', 'off']).forEach(what => {
    root = root.then(C.literal(what).requires(x => x.hasPermission(2)).executes(c => {
      c.source.server.persistentData.putBoolean('dune_betrayal_on', what == 'on')
      // the console and RCON cannot read a language key
      c.source.sendSuccess(c.source.player ? TR('betr.switch.' + what) : Text.of('The night of betrayal is ' + what + '.'), true)
      return 1
    }))
  })
  e.register(root)
})
