// The ladder of blades in the game (docs/MORE_CONTENT.md, addition 10). Rules: dune_blade_engine.js.
// Saved in persistentData 'dune_blade' { open, p: { uuid: book } }. Closed until an operator writes /dune_blade on.
// A bout is a duel of dune_duel.js (ring, blades only, death or leaving loses it). The opponent's own blows are refused:
// everything he does is a move announced first, turned with a guard, and his style opens him in one other way.

const BLADE_DEMO = 400          // ticks a lesson watched lasts
const BLADE_GUARD_REST = 100    // ticks between two guards used outside a bout
const BLADE_GUARD_SHARE = 0.5   // share of a blow that still gets through such a guard
const BLADE_ORDER = ['cut', 'measure', 'heel', 'slow', 'roof', 'still']
const bladeMem = { st: null, bouts: {}, demos: {}, track: {}, rest: {}, drug: {} }

// name, colour and body of every opponent. Written one by one: tools/test_raider_names.js reads these lines
function bladeFoes() {
  DUELS['blade_1'] = { name: 'dune.blade.foe.1' }
  DUELS['blade_2'] = { name: 'dune.blade.foe.2' }
  DUELS['blade_3'] = { name: 'dune.blade.foe.3' }
  DUELS['blade_4'] = { name: 'dune.blade.foe.4' }
  DUELS['blade_5'] = { name: 'dune.blade.foe.5' }
  DUELS['blade_6'] = { name: 'dune.blade.foe.6' }
  DUELS['blade_7'] = { name: 'dune.blade.foe.7' }
  DUELS['blade_8'] = { name: 'dune.blade.foe.8' }
  DUELS['blade_9'] = { name: 'dune.blade.foe.9' }
  DUELS['blade_10'] = { name: 'dune.blade.foe.10' }
  DUELS['blade_11'] = { name: 'dune.blade.foe.11' }
  DUELS['blade_12'] = { name: 'dune.blade.foe.12' }
  DUELS['blade_cup1'] = { name: 'dune.blade.foe.cup1' }
  DUELS['blade_cup2'] = { name: 'dune.blade.foe.cup2' }
  DUELS['blade_cup3'] = { name: 'dune.blade.foe.cup3' }
}
// the entry dune_duel.js reads: built at the moment of the bout, its health depends on who is playing
function bladeEntry(id, master, hp) {
  bladeFoes()
  let m = BLADE_MASTERS[master], key = 'blade_' + id
  Object.assign(DUELS[key], { color: m.color, look: m.look, blade: m.blade, hp: hp, hit: 1, armor: 0, bare: true })
  return key
}

function bladeLoad(s) {
  if (bladeMem.st) return bladeMem.st
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_blade')) || 'null') } catch (err) { console.error('[dune] the ladder of blades could not be read: ' + err) }
  bladeMem.st = Object.assign({ open: false, p: {} }, st || {})
  return bladeMem.st
}
function bladeSave(s) { s.persistentData.putString('dune_blade', JSON.stringify(bladeLoad(s))) }
function bladeOf(s, p) {
  const st = bladeLoad(s), id = String(p.uuid)
  if (!st.p[id]) st.p[id] = bladeBook()
  return st.p[id]
}
const bladeNo = (p, why) => p.tell(TR('blade.no.' + why).color('red'))
const bladeButtons = (s, p, list) => { if (list.length) dvTellraw(s, p, list.reduce((out, b, i) => out.concat(i ? ['  '] : []).concat([b]), [])) }
const bladeName = id => TR('blade.foe.' + id)
const bladeMasterName = m => TR('blade.master.' + m)

// is he inside the house of the master?
function bladeAt(p, world, tag) {
  if (String(p.level.dimension) != String(DV_PLANETS[world].dim)) return false
  try {
    let at = new ArkPos(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))
    let found = p.level.structureManager()['getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)'](at, ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse('dune:' + tag)))
    return !!found && found.isValid() == true
  } catch (err) { console.error('[dune] the house of a master was not read: ' + err); return false }
}

// The master may stand a few steps outside the walls: beside the place where he was stood, one is still with him.
const BLADE_BESIDE = 8         // blocks around the master
const bladeSpots = {}          // master: { dim, x, y, z }, set only from inside the house
function bladeBeside(p, m) {
  const at = bladeSpots[m]
  return !!at && String(p.level.dimension) == at.dim && Math.hypot(p.x - at.x, p.z - at.z) <= BLADE_BESIDE && Math.abs(p.y - at.y) <= BLADE_BESIDE
}
function bladeWith(p, world, tag) {
  return bladeAt(p, world, tag) || Object.keys(BLADE_MASTERS).some(k => BLADE_MASTERS[k].world == world && BLADE_MASTERS[k].tag == tag && bladeBeside(p, k))
}

// ---------- the card ----------
function bladeCard(s, p) {
  const st = bladeLoad(s), book = bladeOf(s, p)
  p.tell(TR('blade.title').color('gold'))
  if (!st.open) { bladeNo(p, 'closed'); return }
  const n = bladeNext(book), won = BLADE_RUNGS.map((r, i) => i + 1).filter(i => book.won[i])
  p.tell(TR('blade.count', String(won.length), String(Object.keys(book.cups).length)).color('aqua'))
  const guards = BLADE_ORDER.filter(g => book.guards[g])
  guards.forEach(g => p.tell(TR('blade.guard.' + g).color('green')))
  if (book.rank) p.tell(TR('blade.rank').color('light_purple'))
  if (n) {
    let m = BLADE_RUNGS[n - 1].m
    p.tell(TR('blade.next', String(n), bladeName(n), bladeMasterName(m), TR('blade.place.' + m)).color('white'))
    if (BLADE_RUNGS[n - 1].strict) p.tell(TR('blade.strict').color('gray'))
    let row = [dvButton('blade.button.account', 'gray', '/dune_blade account ' + n, String(BLADE.account))]
    if (!book.found[m]) row.unshift(dvButton('blade.button.find', 'gold', '/dune_blade find'))
    else row.unshift(dvButton('blade.button.watch', 'aqua', '/dune_blade watch ' + n), dvButton('blade.button.fight', 'red', '/dune_blade fight ' + n))
    bladeButtons(s, p, row)
  }
  bladeButtons(s, p, BLADE_CUPS.map((c, i) => i).filter(i => !bladeCupWhy(book, i) && !book.cups[i]).map(i => dvButton('blade.button.cup', 'yellow', '/dune_blade cup ' + (i + 1), TO('blade.cup.' + (i + 1)))))
  bladeButtons(s, p, won.map(i => dvButton('blade.button.again', 'dark_gray', '/dune_blade again ' + i, String(i))))
  if (book.rank) bladeAfterCard(s, p, book)
}

// ---------- finding, watching, asking ----------
function bladeFind(s, p) {
  const st = bladeLoad(s), book = bladeOf(s, p)
  if (!st.open) return bladeNo(p, 'closed')
  const m = Object.keys(BLADE_MASTERS).find(k => bladeWith(p, BLADE_MASTERS[k].world, BLADE_MASTERS[k].tag))
  if (!m) return bladeNo(p, 'nobody')
  const beaten = BLADE_RUNGS.some((r, i) => r.m == m && book.won[i + 1])
  book.found[m] = 1
  bladeSave(s)
  p.tell(TR(beaten ? 'blade.greet' : 'blade.found', bladeMasterName(m)).color('gold'))
  bladeCard(s, p)
}
function bladeAsk(s, p, n) {
  const st = bladeLoad(s), book = bladeOf(s, p)
  if (!st.open) return bladeNo(p, 'closed')
  if (n > 1 && !book.won[n - 1]) return bladeNo(p, 'order')
  if (dvCount(p, 'dune:solari') < BLADE.account) return bladeNo(p, 'solari')
  dvTake(p, 'dune:solari', BLADE.account, 'blade')
  const said = bladeAccount(String(p.uuid), n)
  p.tell(TR('blade.account', bladeName(n), TR('blade.style.' + said[0]), TR('blade.style.' + said[1])).color('white'))
  p.tell(TR('blade.account.doubt').color('gray'))
}
// what a style shows on a body: a word, particles, the second blade
function bladeShow(s, dim, en, style) {
  const at = (dy, spread) => `${en.x.toFixed(2)} ${(en.y + dy).toFixed(2)} ${en.z.toFixed(2)} ${spread}`
  const what = { high: ['minecraft:end_rod', at(2.5, '0.2 0.1 0.2 0 4')], low: ['minecraft:cloud', at(0.15, '0.4 0 0.4 0 6')],
    shield: ['minecraft:enchant', at(1, '0.5 0.6 0.5 0 20')], two: ['minecraft:crit', at(1.1, '0.6 0.1 0.6 0 8')],
    taunt: ['minecraft:angry_villager', at(2.2, '0.3 0.1 0.3 0 2')], patient: ['minecraft:smoke', at(1.2, '0.1 0.1 0.1 0 6')] }[style]
  s.runCommandSilent(`execute in ${dim} run particle ${what[0]} ${what[1]} force`)
}
const bladeOffhand = (s, dim, en, style) => s.runCommandSilent(`execute in ${dim} run item replace entity ${en.uuid} weapon.offhand with ${style == 'two' ? 'dune:lame_kindjal' : 'minecraft:air'}`)
const BLADE_SOUNDS = { high: 'minecraft:item.trident.riptide_1', low: 'minecraft:entity.player.attack.sweep', shield: 'minecraft:block.beacon.ambient',
  two: 'minecraft:item.armor.equip_chain', taunt: 'minecraft:entity.pillager.celebrate', patient: 'minecraft:block.note_block.bass' }

function bladeWatch(s, p, n, test) {
  const st = bladeLoad(s), book = bladeOf(s, p), id = String(p.uuid), r = BLADE_RUNGS[n - 1], m = BLADE_MASTERS[r.m]
  if (!test && !st.open) return bladeNo(p, 'closed')
  if (!test && bladeWhy(book, n)) return bladeNo(p, bladeWhy(book, n))
  if (!test && !bladeWith(p, m.world, m.tag)) return bladeNo(p, 'here')
  if (bladeMem.demos[id] || duelOf(p)) return bladeNo(p, 'busy')
  const level = p.level, dim = String(level.dimension), spot = duelSpot(level, p.x, p.y, p.z, 6, 3)
  if (!spot) return bladeNo(p, 'room')
  const k = DUELS[bladeEntry(n, r.m, 40)], mark = 'blade_' + Math.floor(Math.random() * 1e9)
  s.runCommandSilent(`execute in ${dim} run summon ${DUEL_TYPE} ${spot.x} ${spot.y} ${spot.z} ` +
    `{CustomName:'{"translate":"${k.name}","color":"${k.color}","insertion":"dune:${k.look}"}',CustomNameVisible:1b,` +
    `Tags:["dune_blade_show","${mark}"],NoAI:1b,Invulnerable:1b,PersistenceRequired:1b,DeathLootTable:"minecraft:empty",` +
    `HandItems:[{id:"${k.blade}",count:1},{}],HandDropChances:[0f,0f]}`)
  const en = level.getEntities().find(x => x.getTags().contains(mark))
  if (!en) { console.error('[dune] the lesson of rung ' + n + ' did not appear'); return }
  bladeMem.demos[id] = { uuid: String(en.uuid), en: en, dim: dim, n: n, from: s.tickCount }
  p.tell(TR('blade.watch', bladeName(n)).color('gold'))
}
function bladeDemoEnd(s, id) {
  const d = bladeMem.demos[id]
  if (!d) return
  delete bladeMem.demos[id]
  if (d.en.isAlive()) d.en.discard()
}
// left by a restart: dune_duel.js sweeps it away
function bladeStray(en) { return bladeStrayBody(en) || (en.getTags().contains('dune_blade_show') == true && !Object.keys(bladeMem.demos).some(id => bladeMem.demos[id].uuid == String(en.uuid))) }
// every two seconds another style: sign and move, above half health first
function bladeDemoTick(s, id, d) {
  const p = s.players.find(q => String(q.uuid) == id), age = s.tickCount - d.from
  if (!p || age >= BLADE_DEMO || !d.en.isAlive() || String(p.level.dimension) != d.dim) return bladeDemoEnd(s, id)
  const r = BLADE_RUNGS[d.n - 1], style = (age / 100 | 0) % 2 ? r.b : r.a
  if (age % 10 == 0) bladeShow(s, d.dim, d.en, style)
  if (age % 100 == 1) {
    bladeOffhand(s, d.dim, d.en, style)
    p.tell(TR((age / 100 | 0) % 2 ? 'blade.watch.hurt' : 'blade.watch.fresh', TR('blade.sign.' + style)).color('yellow'))
  }
  if (age % 100 == 61) {
    soundAt(p.level, d.en.x, d.en.y, d.en.z, BLADE_SOUNDS[style], 'hostile', 1, 1)
    p.setStatusMessage(TR('blade.move.' + style).color('gold'))
  }
}

// ---------- the bouts ----------
// kind: 'rung' (n 1..12), 'again' (n), 'cup' (n 0..2). extra: { drugged }
function bladeStart(s, p, kind, n, test, extra) {
  const st = bladeLoad(s), book = bladeOf(s, p), id = String(p.uuid), cup = kind == 'cup' ? BLADE_CUPS[n] : null
  const rung = cup ? null : BLADE_RUNGS[n - 1], master = cup ? cup.m : rung.m, m = BLADE_MASTERS[master]
  if (!test) {
    if (!st.open) return bladeNo(p, 'closed')
    if (kind == 'again' && !book.won[n]) return bladeNo(p, 'order')
    let why = kind == 'cup' ? bladeCupWhy(book, n) : kind == 'rung' ? bladeWhy(book, n) : null
    if (why) return bladeNo(p, why)
    if (!bladeWith(p, cup ? cup.world : m.world, cup ? cup.tag : m.tag)) return bladeNo(p, 'here')
  }
  if (bladeMem.demos[id]) bladeDemoEnd(s, id)
  if (duelOf(p) || boutOf(p)) return bladeNo(p, 'busy')
  if (!boutBlade(p.mainHandItem)) return bladeNo(p, 'blade')
  const players = joueurs(s).length
  let styles = cup ? { a: cup.a, b: cup.b } : { a: rung.a, b: rung.b }
  if (kind == 'again') {
    let turn = (book.again && book.again[n]) || 0
    styles = bladeOther(n, turn)
    book.again = book.again || {}
    book.again[n] = turn + 1
    bladeSave(s)
  }
  const hp = cup ? (cup.rule == 'blood' ? cup.hp : Math.round(cup.hp * (1 + 0.08 * (Math.min(8, players) - 1)))) : bladeHp(n, players)
  const foe = cup ? 'cup' + (n + 1) : n, key = bladeEntry(foe, master, hp)
  const bout = { key: key, kind: kind, n: n, test: !!test, drugged: !!(extra && extra.drugged), ticks: 0 }
  if (!duelStart(s, p, key, (sv, q) => bladeWon(sv, q, bout), null)) return
  const d = duelOf(p)
  bout.en = d.ents[0]
  bout.f = bladeFight({ n: n, a: styles.a, b: styles.b, hp: hp, teach: rung && kind == 'rung' ? rung.teach : null,
    strict: rung ? rung.strict : false, rule: cup ? cup.rule : null, guards: book.guards, players: players }, s.tickCount)
  d.end = (q, why) => {
    delete bladeMem.bouts[id]
    if (why != 'won' && bout.f.missed) q.tell(TR('blade.missed.' + bout.f.missed).color('yellow'))
  }
  bladeMem.bouts[id] = bout
  bladeOffhand(s, d.dim, bout.en, bout.f.style)
  p.tell(TR('blade.sign.' + bout.f.style).color('yellow'))
  if (bout.f.teach) p.tell(TR('blade.lesson', TR('blade.guard.' + bout.f.teach)).color('green'))
  p.tell(TR('blade.rule.' + (cup ? cup.rule : bout.f.strict ? 'strict' : 'plain')).color('gray'))
}

function bladeWon(s, p, bout) {
  const book = bladeOf(s, p)
  if (bout.test) return p.tell(TR('blade.test.won').color('gray'))
  if (bout.kind == 'again') return p.tell(TR('blade.again.won').color('gold'))
  if (bout.kind == 'cup') {
    let res = bladeCupWin(book, bout.n)
    bladeSave(s)
    if (!res.first) return
    p.tell(TR('blade.cup.won', TR('blade.cup.' + (bout.n + 1)), String(res.pay)).color('gold'))
    routesPay(p, res.pay, 'blade')
    if (typeof eraDeed == 'function') eraDeed(s, 'blade')
  } else {
    let res = bladeWin(book, bout.n)
    bladeSave(s)
    if (!res.first) return
    p.tell(TR('blade.won', bladeName(bout.n), String(res.pay)).color('gold'))
    routesPay(p, res.pay, 'blade')
    if (res.guard) p.tell(TR('blade.learned', TR('blade.guard.' + res.guard)).color('green'))
  }
  if (!book.rank && bladeRanked(book)) {
    book.rank = true
    bladeSave(s)
    p.tell(TR('blade.ranked').color('light_purple'))
  }
  bladeCard(s, p)
}

// the three handlers speak; the answer chooses the blade one accuses, and the bout begins
function bladeCup(s, p, i, test) {
  const cup = BLADE_CUPS[i]
  if (cup.rule != 'drug') return bladeStart(s, p, 'cup', i, test)
  const st = bladeLoad(s), book = bladeOf(s, p), id = String(p.uuid)
  if (!test && !st.open) return bladeNo(p, 'closed')
  if (!test && bladeCupWhy(book, i)) return bladeNo(p, bladeCupWhy(book, i))
  if (!test && !bladeWith(p, cup.world, cup.tag)) return bladeNo(p, 'here')
  if (duelOf(p) || boutOf(p)) return bladeNo(p, 'busy')
  // the same words until a bout is fought: asking again teaches nothing new
  if (!bladeMem.drug[id]) bladeMem.drug[id] = { i: i, test: !!test, puzzle: bladeDrug(id + ':' + (book.tries || 0)) }
  p.tell(TR('blade.drug.intro').color('gold'))
  bladeMem.drug[id].puzzle.says.forEach((w, k) => p.tell(TR('blade.drug.says', TR('blade.drug.hand.' + k), TR(w.not ? 'blade.drug.not' : 'blade.drug.is', TR('blade.drug.blade.' + w.blade))).color('white')))
  p.tell(TR('blade.drug.one').color('gray'))
  bladeButtons(s, p, [0, 1, 2].map(k => dvButton('blade.drug.blade.' + k, 'red', '/dune_blade pick ' + (k + 1))))
}
function bladePick(s, p, k) {
  const id = String(p.uuid), d = bladeMem.drug[id], book = bladeOf(s, p)
  if (!d) return bladeNo(p, 'cupfirst')
  bladeStart(s, p, 'cup', d.i, d.test, { drugged: k != d.puzzle.drugged })
  if (!bladeMem.bouts[id]) return
  delete bladeMem.drug[id]
  book.tries = (book.tries || 0) + 1
  bladeSave(s)
}

// ---------- the clock ----------
// what the guards are read from: since when he is down, still, or has struck
function bladeTrack(p, now) {
  const id = String(p.uuid)
  let t = bladeMem.track[id]
  if (!t) t = bladeMem.track[id] = { crouch: -1, moved: now, struck: -999, trail: [] }
  const down = p.isCrouching() == true
  if (down && t.crouch < 0) t.crouch = now
  if (!down) t.crouch = -1
  const last = t.trail[t.trail.length - 1]
  if (!last || Math.abs(last[0] - p.x) + Math.abs(last[1] - p.z) > 0.05) t.moved = now
  t.trail.push([p.x, p.z])
  if (t.trail.length > 11) t.trail.shift()
  return t
}
function bladeFacts(p, t, now, foe) {
  const old = t.trail[0] || [p.x, p.z], far = (x, z) => Math.sqrt((x - foe.x) * (x - foe.x) + (z - foe.z) * (z - foe.z))
  return { crouch: t.crouch < 0 ? -1 : now - t.crouch, air: !p.onGround(), struck: now - t.struck,
    still: now - Math.max(t.moved, t.struck), back: far(p.x, p.z) - far(old[0], old[1]), dist: far(p.x, p.z) }
}

// a blow that gets to the fighter: by command, so that armour counts for nothing and no one else is blamed
function bladeHit(s, p, amount) {
  const dim = String(p.level.dimension), name = String(p.username)
  s.scheduleInTicks(1, () => s.runCommandSilent(`execute in ${dim} run damage ${name} ${amount} minecraft:magic`))
}

function bladeBoutTick(s, id, bout) {
  const p = s.players.find(q => String(q.uuid) == id), d = p && duelOf(p)
  if (!d || d.key != bout.key) { delete bladeMem.bouts[id]; return }
  if (!bout.en.isAlive()) return
  const now = s.tickCount, f = bout.f, t = bladeMem.track[id] || bladeTrack(p, now)
  const out = bladeTurn(f, now, bout.en.getHealth(), bladeFacts(p, t, now, bout.en))
  out.forEach(o => {
    if (o.do == 'move') {
      bout.en.potionEffects.add('minecraft:slowness', o.style == 'taunt' ? BLADE.taunt : BLADE.wind, 6, false, false)
      soundAt(p.level, bout.en.x, bout.en.y, bout.en.z, BLADE_SOUNDS[o.style], 'hostile', 1, 1)
      p.setStatusMessage(TR('blade.move.' + o.style).color('gold'))
    } else if (o.do == 'shift') {
      bladeOffhand(s, d.dim, bout.en, o.style)
      p.tell(TR('blade.shift', TR('blade.sign.' + o.style)).color('yellow'))
    } else if (o.do == 'turned' || o.do == 'open') {
      bout.en.potionEffects.add('minecraft:slowness', BLADE.open, 3, false, false)
      soundAt(p.level, bout.en.x, bout.en.y, bout.en.z, 'minecraft:item.shield.block', 'player', 1, 1.4)
      p.setStatusMessage(TR('blade.open').color('green'))
    } else if (o.do == 'land') {
      bladeHit(s, p, BLADE.hurt)
      if (bout.drugged) p.potionEffects.add('minecraft:poison', 80, 0)
      p.setStatusMessage(TR('blade.land').color('red'))
    } else if (o.do == 'slow') {
      p.tell(TR('blade.court.slow').color('red'))
      duelEnd(s, id, 'left')
    } else if (o.do == 'won') {
      d.ents.forEach(en => en.discard())
      duelEnd(s, id, 'won')
    } else if (o.do == 'lost') duelEnd(s, id, 'left')
  })
  if (!bladeMem.bouts[id]) return
  bout.ticks++
  if (bout.ticks % 10 == 0) bladeShow(s, d.dim, bout.en, f.style)
  // the second move overwrites the action bar, so these only speak between two moves
  if (bout.ticks % 40 == 0 && !f.move && now > f.open) {
    if (f.rule == 'blood') p.setStatusMessage(TR('blade.score', String(f.points[0]), String(f.points[1])).color('aqua'))
    if (f.rule == 'court' && now - f.start < BLADE.court) p.setStatusMessage(TR('blade.court.wait', String(Math.ceil((BLADE.court - (now - f.start)) / 20))).color('aqua'))
  }
}

ServerEvents.tick(e => {
  const s = e.server, now = s.tickCount, st = bladeLoad(s)
  s.players.forEach(p => {
    let id = String(p.uuid), book = st.p[id]
    if (bladeMem.bouts[id] || (book && Object.keys(book.guards).length)) bladeTrack(p, now)
  })
  Object.keys(bladeMem.bouts).forEach(id => bladeBoutTick(s, id, bladeMem.bouts[id]))
  Object.keys(bladeMem.demos).forEach(id => bladeDemoTick(s, id, bladeMem.demos[id]))
})

// ---------- blows ----------
// the fighter strikes his opponent: what the blow is worth is for the rules of the style, not the weapon
function bladeStrike(e, bout, p) {
  const v = e.entity, s = v.server, id = String(p.uuid), f = bout.f, now = s.tickCount, t = bladeMem.track[id] || bladeTrack(p, now)
  // shots and shields are refused by dune_duel.js, which reads this blow after us
  if (shieldIsShot(e.source) || BOUCLIER.isOn(p)) return
  if (!boutBlade(p.mainHandItem)) { p.setStatusMessage(TR('blade.no.blade').color('red')); return e.cancel() }
  const facts = bladeFacts(p, t, now, v)
  t.struck = now
  if (f.out) return e.cancel()
  const did = bladeBlow(f, now, facts)
  if (did == 'pass') {
    if (f.rule == 'blood') { bladePoint(f); p.setStatusMessage(TR('blade.score', String(f.points[0]), String(f.points[1])).color('green')); return e.cancel() }
    if (v.getHealth() <= BLADE.blow && bladeTooFast(f, now)) {   // a House is offended
      f.out = 'early'
      p.tell(TR('blade.court.early').color('red'))
      s.scheduleInTicks(1, () => duelEnd(s, id, 'left'))
      return e.cancel()
    }
    e.damage = BLADE.blow
    return
  }
  if (did == 'riposte') { bladeHit(s, p, BLADE.riposte); p.setStatusMessage(TR('blade.riposte').color('red')) }
  else if (did == 'parry') p.setStatusMessage(TR('blade.parry').color('gray'))
  e.cancel()
}

// a guard learned, used on anything which strikes by hand, outside the bouts
function bladeGuarded(e, p, foe) {
  const s = p.server, id = String(p.uuid), book = bladeLoad(s).p[id], now = s.tickCount
  if (!book || duelOf(p) || boutOf(p) || (bladeMem.rest[id] || 0) > now || !boutBlade(p.mainHandItem)) return
  const t = bladeMem.track[id]
  if (!t) return
  const look = p.getLookAngle()
  if (look.x() * (foe.x - p.x) + look.z() * (foe.z - p.z) <= 0) return
  const facts = bladeFacts(p, t, now, foe), guard = BLADE_ORDER.find(g => book.guards[g] && BLADE_GUARDS[g](facts) == true)
  if (!guard) return
  bladeMem.rest[id] = now + BLADE_GUARD_REST
  e.damage = e.damage * BLADE_GUARD_SHARE
  foe.potionEffects.add('minecraft:slowness', 40, 1, false, false)
  foe.potionEffects.add('minecraft:weakness', 40, 0, false, false)
  p.setStatusMessage(TR('blade.turned', TR('blade.guardname.' + guard)).color('green'))
}

EntityEvents.beforeHurt(e => {
  const v = e.entity, foe = e.source.actual
  if (!foe) return
  if (duelIsFoe(v)) {   // the blows of a fighter on his opponent of the ladder
    let id = duelOwner(v), bout = id && bladeMem.bouts[id]
    if (bout && foe.isPlayer() && String(foe.uuid) == id) bladeStrike(e, bout, foe)
    return
  }
  // his opponent's own blows do nothing: what hurts is announced
  if (!foe.isPlayer() && duelIsFoe(foe) && Object.keys(bladeMem.bouts).some(id => bladeMem.bouts[id].en.uuid == foe.uuid)) return e.cancel()
  if (foe.isPlayer() || !foe.getHealth || shieldIsShot(e.source)) return
  if (v.isPlayer()) return bladeGuarded(e, v, foe)
  if (v.getTags().contains('dune_front_ours') == true) return bladeSquadGuard(e, v, foe)
})

function bladeClear(s, id) {
  if (bladeMem.bouts[id]) duelEnd(s, id, 'off')
  delete bladeMem.bouts[id]
  delete bladeMem.drug[id]
  delete bladeMem.track[id]
  delete bladeMem.rest[id]
  bladeDemoEnd(s, id)
}
PlayerEvents.loggedOut(e => bladeClear(e.server, String(e.player.uuid)))

// ---------- the commands ----------
function bladeSwitch(s, p, on) {
  const st = bladeLoad(s)
  st.open = on
  bladeSave(s)
  if (!on) Object.keys(bladeMem.bouts).concat(Object.keys(bladeMem.demos)).forEach(id => bladeClear(s, id))
  p.tell(TR(on ? 'blade.on' : 'blade.off').color('gray'))
}
// for the tests: the rung or the cup at once, anywhere, nothing written or paid
function bladeTest(s, p, n) {
  const book = bladeOf(s, p)
  if (n > BLADE_RUNGS.length) return bladeCup(s, p, n - BLADE_RUNGS.length - 1, true)
  book.found[BLADE_RUNGS[n - 1].m] = book.found[BLADE_RUNGS[n - 1].m] || 0
  bladeStart(s, p, 'rung', n, true)
}
function bladeReset(s, p) {
  Object.keys(bladeMem.bouts).concat(Object.keys(bladeMem.demos)).forEach(id => bladeClear(s, id))
  bladeLoad(s).p = {}
  bladeSave(s)
  bladeMem.drug = {}
  p.tell(TR('blade.reset').color('gray'))
}

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  const numbered = (word, max, fn) => {
    let node = C.literal(word)
    for (let i = 1; i <= max; i++) {
      let k = i
      node = node.then(C.literal(String(k)).executes(later((s, p) => fn(s, p, k))))
    }
    return node
  }
  e.register(C.literal('dune_blade').executes(later(bladeCard))
    .then(C.literal('find').executes(later(bladeFind)))
    .then(numbered('account', 12, bladeAsk))
    .then(numbered('watch', 12, (s, p, n) => bladeWatch(s, p, n, false)))
    .then(numbered('fight', 12, (s, p, n) => bladeStart(s, p, 'rung', n, false)))
    .then(numbered('again', 12, (s, p, n) => bladeStart(s, p, 'again', n, false)))
    .then(numbered('cup', 3, (s, p, n) => bladeCup(s, p, n - 1, false)))
    .then(numbered('pick', 3, (s, p, n) => bladePick(s, p, n - 1)))
    .then(C.literal('pupil').executes(later(bladePupil)))
    .then(BLADE_ORDER.reduce((node, g) => node.then(C.literal(g).executes(later((s, p) => bladeDrill(s, p, g)))), C.literal('drill')))
    .then(C.literal('on').requires(op).executes(later((s, p) => bladeSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => bladeSwitch(s, p, false))))
    .then(numbered('test', 15, bladeTest).requires(op))
    .then(C.literal('reset').requires(op).executes(later(bladeReset))))
})
