// The ladder of blades: node tools/test_blade.js. The rules alone, then the game on a false server.
// It sees nothing of Minecraft: whether the signs can be read on the bodies is only known in game.
const assert = require('assert'), vm = require('vm')
const { makeWorld, boot, player, restart, tagged, Entity, GROUND } = require('./fake_game.js')
const FILES = ['dune_blade_engine.js', 'dune_blade.js', 'dune_blade_after.js', 'dune_duel.js']
const NAMES = ['BLADE', 'BLADE_STYLES', 'BLADE_GUARDS', 'BLADE_MASTERS', 'BLADE_RUNGS', 'BLADE_CUPS', 'BLADE_PUZZLES', 'bladeBook', 'bladeWhy', 'bladeHp', 'bladeFight', 'bladeBlow', 'bladeTurn', 'bladePoint',
  'bladeWin', 'bladeCupWin', 'bladeCupWhy', 'bladeRanked', 'bladeOther', 'bladeAccount', 'bladeDrug', 'bladeAnswers', 'bladeSaidTrue', 'bladeStyleAt', 'bladeTooFast',
  'bladeMem', 'bladeLoad', 'bladeOf', 'bladeFind', 'bladeAsk', 'bladeWatch', 'bladeStart', 'bladeCup', 'bladePick', 'bladePupil', 'bladeSwitch', 'bladeTest', 'bladeReset', 'bladeCard', 'bladeBodies', 'bladeDrill', 'bladeSquadStand', 'duels', 'duelOf', 'duelSweep']
Entity.prototype.potionEffects = { add() {} }

// what a fighter who knows the answers does about a move announced
const ANSWERS = { roof: { crouch: 5 }, heel: { air: true }, slow: { crouch: 25 }, cut: { struck: 5 }, still: { still: 25 }, measure: { back: 1 } }
const IDLE = { crouch: -1, air: false, struck: 999, still: 0, back: 0, dist: 3 }
// one fight by the rules: a fighter who answers every move and strikes when the guard is open, or uses the weakness
function fightOut(g, o, bot) {
  const f = g.bladeFight(o, 0)
  let hp = o.hp, hurt = 0, last = -999, end = 0
  for (let now = 1; now < 6000 && hp > 0; now++) {
    end = now
    let facts = Object.assign({}, IDLE)
    const m = f.move
    // a guard not learned yet: the style's own weakness instead
    const knows = x => f.guards[g.BLADE_STYLES[x].guard] || f.teach == g.BLADE_STYLES[x].guard
    const weak = bot == 'good' && !f.strict && !knows(f.style) && now > f.open ? f.style : null
    if (bot == 'good' && m && knows(m.style)) Object.assign(facts, ANSWERS[g.BLADE_STYLES[m.style].guard])
    if (weak == 'high') facts.crouch = 5
    if (weak == 'low') facts.air = true
    if (bot == 'good' && m && !knows(m.style)) facts.dist = 7          // out of reach: the move misses
    g.bladeTurn(f, now, hp, facts).forEach(x => { if (x.do == 'land') hurt++ })
    if (f.out) return { won: f.out == 'won', ticks: now, hurt }
    const due = weak == 'shield' ? now - last >= g.BLADE.slow : weak == 'two' ? now - last >= (f.caught == last ? 12 : g.BLADE.slow) :
      weak ? weak != 'taunt' && weak != 'patient' && now - last >= g.BLADE.gap : now <= f.open && now - last >= g.BLADE.gap
    const strike = bot == 'hammer' ? true : due && !g.bladeTooFast(f, now)
    if (!strike) continue
    last = now
    const did = g.bladeBlow(f, now, facts)
    if (did == 'riposte') hurt++
    if (did == 'pass') { if (o.rule == 'blood') g.bladePoint(f); else hp -= g.BLADE.blow }
    if (bot == 'hammer' && hurt > 12) return { won: false, ticks: now, hurt }
  }
  return { won: hp <= 0, ticks: end, hurt, hp }
}

function rules(g) {
  const R = g.BLADE_RUNGS, guardOf = s => g.BLADE_STYLES[s].guard
  assert.strictEqual(R.length, 12)
  // every house named exists as a structure tag, every master stands on a world of the voyages
  const root = require('path').join(__dirname, '..'), fs = require('fs')
  const worlds = fs.readFileSync(root + '/server/kubejs/server_scripts/dune_voyages.js', 'utf8')
  Object.values(g.BLADE_MASTERS).concat(Array.from(g.BLADE_CUPS)).forEach(m => {
    assert(fs.existsSync(`${root}/server/kubejs/data/dune/tags/worldgen/structure/${m.tag}.json`), 'no such house: ' + m.tag)
    assert(worlds.indexOf(`  ${m.world}: { dim:`) >= 0, 'no such world: ' + m.world)
  })
  assert.strictEqual(new Set(R.map(r => r.teach).filter(Boolean)).size, 6, 'six guards, each taught once')
  assert.strictEqual(R.filter(r => r.teach).length, 6)
  // the pages of the guide say these numbers and these guards, in every language (tools/blade_guide.py)
  const dune = root + '/server/kubejs/assets/dune/', nums = [R.length, g.BLADE_CUPS.length, g.BLADE.pay[0], g.BLADE.pay[2], g.BLADE.cup].sort((x, y) => x - y).join()
  const books = fs.readdirSync(dune + 'patchouli_books/guide').filter(l => /^[a-z]{2}_[a-z]{2}$/.test(l))
  assert.strictEqual(books.length, 11)
  books.forEach(l => {
    const pages = JSON.parse(fs.readFileSync(`${dune}patchouli_books/guide/${l}/entries/serment.json`, 'utf8')).pages, page = a => pages.find(p => p.anchor == a).text
    const words = JSON.parse(fs.readFileSync(`${dune}lang/${l}.json`, 'utf8'))
    assert.strictEqual(page('blade').match(/\$\(l\)\d+/g).map(x => +x.slice(4)).sort((x, y) => x - y).join(), nums, l)
    Object.keys(g.BLADE_GUARDS).forEach(k => assert(page('blade_guards').indexOf(words['dune.blade.guard.' + k]) >= 0, l + ' ' + k))
  })
  // the guards needed by a strict master have been taught before him
  const known = {}
  R.forEach((r, i) => {
    if (r.teach) known[r.teach] = true
    if (r.strict) [r.a, r.b].forEach(s => assert(known[guardOf(s)], `rung ${i + 1}: the guard against ${s} comes too late`))
    assert(r.a != r.b, 'two styles mixed')
    if (i % 4 >= 2) assert(r.strict, 'the last two of a row ask two guards')
  })
  // every rung and cup can be finished, by one player and by eight; hammering never does
  let total = 0
  const all = R.map((r, i) => ({ a: r.a, b: r.b, teach: r.teach, strict: r.strict, n: i + 1 })).concat(g.BLADE_CUPS.map(c => ({ a: c.a, b: c.b, rule: c.rule, cup: c })))
  all.forEach(o => {
    [1, 8].forEach(players => {
      const hp = o.cup ? o.cup.hp : g.bladeHp(o.n, players)
      // only what has been learned by then
      const guards = {}
      R.slice(0, o.n ? o.n - 1 : o.cup.after).forEach(r => { if (r.teach) guards[r.teach] = true })
      const full = Object.assign({ hp, players, guards }, o)
      const good = fightOut(g, full, 'good'), name = o.cup ? o.cup.rule : 'rung ' + o.n
      assert(good.won, name + ' cannot be finished: ' + JSON.stringify(good))
      assert.strictEqual(good.hurt, 0, name + ': a fighter who answers everything is still hit')
      if (players == 1) total += good.ticks
      assert(!fightOut(g, full, 'hammer').won, name + ': hammering wins')
    })
  })
  assert(g.bladeHp(5, 4) > g.bladeHp(5, 1), 'more players, more health')
  // without the guard, a strict master does not open
  assert(!fightOut(g, Object.assign({ hp: g.bladeHp(3, 1), guards: {} }, R[2]), 'good').won, 'a strict master opened without the guard')
  // the court: too soon offends, too late tires
  const court = g.bladeFight({ a: 'shield', b: 'patient', hp: 90, rule: 'court' }, 0)
  assert(g.bladeTooFast(court, g.BLADE.court - 1) && !g.bladeTooFast(court, g.BLADE.court))
  assert.strictEqual(g.bladeTurn(court, g.BLADE.tired, 90, IDLE)[0].do, 'slow')
  // first blood lost: three announced moves let through
  assert(!fightOut(g, { a: 'high', b: 'low', hp: 600, rule: 'blood', guards: {} }, 'still').won)
  // too soon after the last blow: nothing
  const f = g.bladeFight({ a: 'high', b: 'low', hp: 60 }, 0)
  g.bladeBlow(f, 100, IDLE)
  assert.strictEqual(g.bladeBlow(f, 105, Object.assign({}, IDLE, { crouch: 1 })), 'soon')
  // each style opens in its own way, and only in it
  const tries = (style, list) => { const x = g.bladeFight({ a: style, b: style, hp: 90 }, 0); return list.map(t => g.bladeBlow(x, t[0], Object.assign({}, IDLE, t[1]))) }
  assert.deepStrictEqual(Array.from(tries('two', [[100], [110], [120], [130], [200], [240]])), ['parry', 'pass', 'parry', 'parry', 'parry', 'parry'], 'two blades')
  assert.deepStrictEqual(Array.from(tries('shield', [[100], [112], [150]])), ['pass', 'parry', 'pass'], 'shield')
  assert.deepStrictEqual(Array.from(tries('high', [[100], [120, { crouch: 2 }], [140, { air: true }]])), ['parry', 'pass', 'parry'], 'high guard')
  assert.deepStrictEqual(Array.from(tries('low', [[100, { crouch: 2 }], [120, { air: true }]])), ['parry', 'pass'], 'low guard')
  assert.deepStrictEqual(Array.from(tries('patient', [[100]])), ['riposte'])
  // doing the right thing without having learned it turns nothing
  const turn = guards => { const x = g.bladeFight({ a: 'taunt', b: 'taunt', hp: 90, strict: true, guards }, 0); g.bladeTurn(x, g.BLADE.first, 90, IDLE); return g.bladeTurn(x, g.BLADE.first + g.BLADE.taunt, 90, Object.assign({}, IDLE, ANSWERS.still))[0].do }
  assert.strictEqual(turn({}), 'land'); assert.strictEqual(turn({ still: 1 }), 'turned')
  // return bouts: two other styles
  R.forEach((r, i) => { for (let t = 0; t < 12; t++) { const o = g.bladeOther(i + 1, t); assert(o.a != o.b && [o.a, o.b].every(s => s != r.a && s != r.b), 'return bout ' + (i + 1) + '/' + t) } })
  // the account: right most of the time, sometimes wrong by one style, the same for one player
  let wrong = 0
  for (let k = 0; k < 300; k++) {
    const n = k % 12 + 1, said = g.bladeAccount('id-' + k, n), r = R[n - 1], off = said.filter(s => s != r.a && s != r.b).length
    assert(off <= 1)
    assert.deepStrictEqual(Array.from(said), Array.from(g.bladeAccount('id-' + k, n)))
    wrong += off
  }
  assert(wrong > 60 && wrong < 140, 'accounts wrong: ' + wrong)
  // the three handlers: one single answer
  assert(g.BLADE_PUZZLES.length >= 6)
  const hit = [0, 0, 0]
  for (let k = 0; k < 200; k++) {
    const d = g.bladeDrug('seed' + k)
    assert.strictEqual(g.bladeAnswers(d.says).length, 1)
    assert.strictEqual(d.says.filter(y => g.bladeSaidTrue(y, d.drugged)).length, 1, 'exactly one handler tells the truth')
    hit[d.drugged]++
  }
  assert(hit.every(n => n > 20), 'one blade is nearly never the drugged one: ' + hit)
  // the book: in order, paid once, the rank asks everything
  const book = g.bladeBook()
  assert.strictEqual(g.bladeWhy(book, 1), 'unfound'); assert.strictEqual(g.bladeWhy(book, 2), 'order'); assert.strictEqual(g.bladeCupWhy(book, 0), 'order')
  let pay = 0
  R.forEach((r, i) => { pay += g.bladeWin(book, i + 1).pay; assert.strictEqual(g.bladeWin(book, i + 1).pay, 0, 'paid twice') })
  assert(!g.bladeRanked(book))
  g.BLADE_CUPS.forEach((c, i) => { pay += g.bladeCupWin(book, i).pay; assert.strictEqual(g.bladeCupWin(book, i).pay, 0) })
  assert(g.bladeRanked(book))
  return { pay, ticks: total }
}

// defect: script put over the loaded one, to see that the checks notice it
function game(defect) {
  const w = makeWorld(3), sent = []
  const MORE = {
    BOUCLIER: { isOn: p => !!p.shield }, boutOf: () => null, boutBlade: it => !!it && /lame_/.test(it.id), shieldIsShot: src => !!src.shot,
    musicTell() {}, musicMoment() {}, actStray: () => false, champStray: () => false, attribut: (id, v) => `{id:"${id}",base:${v}d}`,
    routesPay: (p, n) => { p.paid = (p.paid || 0) + n }, eraDeed: (s, id) => { if (id == 'blade') w.deeds = (w.deeds || 0) + 1 },
    companyBarracks: () => w.barracks || [], vetTeach: (s, id) => { (w.taught = w.taught || []).push(id) },
    frontFar: (q, x, z) => Math.hypot(q.x - x, q.z - z), COMPANY_AT: 128, frontSoldiers: () => (w.squad || []).slice()
  }
  let api, s, g, p
  const load = () => {
    api = api || boot(w, FILES, NAMES, MORE); g = api.g; s = api.s
    const run = s.runCommandSilent
    s.runCommandSilent = t => { sent.push(t); run(t) }
    vm.runInContext('bladeAt = () => !!globalThis.HERE', api.ctx)
    if (defect) { vm.runInContext(defect, api.ctx); g = vm.runInContext(`({ ${NAMES.join(', ')} })`, api.ctx) }
    api.ctx.HERE = true
  }
  load()
  p = player(w, 'p0', 0.5, 0.5)
  const fit = q => {
    q.server = s; q.level = s.getLevel(); q.mainHandItem = { id: 'dune:lame_atreides' }; q.potionEffects = { add: id => (q.effects = q.effects || []).push(id) }
    q.isCrouching = () => !!q.down; q.onGround = () => !q.jumping; q.distanceToEntity = e => Math.hypot(e.x - q.x, e.z - q.z)
  }
  fit(p); s.players.find = fn => w.players.find(fn); s.players.some = fn => w.players.some(fn)
  const refit = () => { s.players.find = fn => w.players.find(fn); s.players.some = fn => w.players.some(fn) }
  const step = n => {
    for (let i = 0; i < n; i++) {
      w.tick++
      const now = w.later.filter(x => x[0] <= w.tick)
      w.later = w.later.filter(x => x[0] > w.tick)
      now.forEach(x => x[1]())
      api.fire('ServerEvents.tick', { server: s })
    }
  }
  // as the game does: the handlers in turn, a cancel ends it
  const hurt = (v, actual, damage, shot) => {
    const e = { entity: v, source: { actual, shot }, damage, cancel: () => { throw 'cancelled' } }
    try { (api.on['EntityEvents.beforeHurt'] || []).forEach(a => a[a.length - 1](e)) } catch (x) { if (x !== 'cancelled') throw x; return 0 }
    return e.damage
  }
  const told = k => p.told.indexOf(k) >= 0, foe = () => tagged(w, 'dune_duel')[0]
  // in the game he walks up to his man; here he is put there
  const start = (...a) => { g.bladeStart(s, p, ...a); close() }
  const close = () => { if (foe()) { foe().x = p.x + 2; foe().z = p.z; foe().y = p.y; foe().server = s } }
  const strike = () => {
    const en = foe(); en.server = s
    const d = hurt(en, p, 11)
    if (d) { en.hp -= d; if (en.hp <= 0) { en.alive = false; w.entities = w.entities.filter(x => x !== en) } }
    return d
  }
  const book = () => g.bladeOf(s, p)
  // the fighter who knows: waits for the move, answers it, strikes while the guard is open
  const winBout = limit => {
    for (let i = 0; i < (limit || 6000) && g.duelOf(p); i++) {
      const bout = g.bladeMem.bouts[p.uuid], f = bout.f, m = f.move, left = m ? m.at - w.tick : 99
      const knows = x => f.guards[g.BLADE_STYLES[x].guard] || f.teach == g.BLADE_STYLES[x].guard
      const guard = m && knows(m.style) && g.BLADE_STYLES[m.style].guard
      // a guard not learned yet: the style's own weakness
      const weak = !f.strict && !knows(f.style) && w.tick > f.open ? f.style : null
      p.down = guard == 'roof' ? left <= 10 : guard == 'slow' || weak == 'high'
      p.jumping = guard == 'heel' && left <= 4 || weak == 'low'
      p.x = 0.5
      if (m && !knows(m.style) && left <= 4) p.x = bout.en.x - 6.5
      if (guard == 'measure') p.x = 0.5 - Math.max(0, 6 - left) * 0.2
      if (guard == 'cut' && left == 8) strike()
      step(1)
      if (g.duelOf(p) && (weak == 'high' || weak == 'low') && w.tick % 11 == 0) strike()
      else if (g.duelOf(p) && w.tick <= f.open && w.tick % 11 == 0 && !(f.rule == 'court' && w.tick - f.start < g.BLADE.court)) strike()
    }
    p.down = false; p.jumping = false; p.x = 0.5
  }

  // closed until an operator opens it
  g.bladeFind(s, p); assert(told('blade.no.closed'))
  start('rung', 1, false); assert(!g.duelOf(p), 'a bout while closed')
  g.bladeSwitch(s, p, true)
  // the master first, his house each time, a blade in hand
  start('rung', 1, false); assert(told('blade.no.unfound') && !g.duelOf(p))
  api.ctx.HERE = false; g.bladeFind(s, p); assert(told('blade.no.nobody') && !book().found.vey); api.ctx.HERE = true
  g.bladeFind(s, p); assert(book().found.vey)
  start('rung', 2, false); assert(told('blade.no.order'))
  api.ctx.HERE = false; start('rung', 1, false); assert(told('blade.no.here') && !g.duelOf(p)); api.ctx.HERE = true
  p.mainHandItem = { id: 'minecraft:stick' }; start('rung', 1, false); assert(told('blade.no.blade') && !g.duelOf(p)); p.mainHandItem = { id: 'dune:lame_atreides' }
  p.items['dune:solari'] = 20; g.bladeAsk(s, p, 1); assert(p.items['dune:solari'] == 4 && told('blade.account')); g.bladeAsk(s, p, 1); assert(told('blade.no.solari'))

  // a lesson watched: it cannot be hurt, ends by itself
  g.bladeWatch(s, p, 1, false)
  assert.strictEqual(tagged(w, 'dune_blade_show').length, 1)
  g.duelSweep && (s.getAllLevels = () => ({ forEach: fn => fn({ getAllEntities: () => w.entities.slice() }) }))
  g.duelSweep(s); assert.strictEqual(tagged(w, 'dune_blade_show').length, 1, 'the lesson was swept while it lasted')
  step(420); assert.strictEqual(tagged(w, 'dune_blade_show').length, 0, 'the lesson never ends')

  // the first rung: a blow standing is parried, ducking lets it in for six, whatever the weapon
  start('rung', 1, false)
  assert(g.duelOf(p) && foe() && told('blade.lesson'))
  step(12); assert.strictEqual(strike(), 0, 'a blow standing up got in')
  step(12); p.down = true; step(2); assert.strictEqual(strike(), 6, 'ducking did not let the blow in'); p.down = false
  // his own blows do nothing; the announced move does, if it is not answered
  assert.strictEqual(hurt(p, foe(), 9), 0, 'the body of the opponent strikes')
  sent.length = 0; step(130); assert(sent.some(t => /damage p0 6 minecraft:magic/.test(t)), 'a move not answered does no harm')
  // answered, it opens the guard
  sent.length = 0
  winBout()
  assert(!g.duelOf(p) && !g.bladeMem.bouts[p.uuid], 'the bout did not end')
  assert(book().won[1] && book().guards.roof && p.paid == 40, 'won: ' + p.paid)
  assert(!sent.some(t => /damage p0/.test(t)), 'an answered move still hurts')
  assert.strictEqual(tagged(w, 'dune_duel').length, 0)

  // a guard outside the bouts: facing, half the blow, then it rests
  const raider = new Entity(w, 'minecraft:husk', 2.5, GROUND, 0.5); raider.potionEffects = { add() {} }
  step(30); p.down = true; step(3)
  assert.strictEqual(hurt(p, raider, 8), 4, 'the guard learned does nothing outside')
  assert.strictEqual(hurt(p, raider, 8), 8, 'the guard never rests')
  step(130); p.down = false; step(2); p.down = true; step(3); p.look = [-1, 0, 0]
  assert.strictEqual(hurt(p, raider, 8), 8, 'a guard turns a blow from behind'); p.look = [1, 0, 0]; p.down = false

  // beaten again: other styles, no pay
  start('again', 1, false)
  const f = g.bladeMem.bouts[p.uuid].f
  assert([f.a, f.b].every(x => x != 'high' && x != 'low'))
  book().guards = { roof: 1, heel: 1, cut: 1, still: 1, slow: 1, measure: 1 }; f.guards = book().guards
  winBout(); assert(!g.duelOf(p) && p.paid == 40, 'a return bout paid')

  // leaving loses, and tells the sign that was missed
  start('rung', 2, false); assert(told('blade.no.unfound'))
  g.bladeFind(s, p); book().found.brask = 1
  start('rung', 2, false); assert(g.duelOf(p))
  strike(); p.told = []; p.x = 100; step(10); p.x = 0.5
  assert(!g.duelOf(p) && !g.bladeMem.bouts[p.uuid] && told('blade.missed.low') && !book().won[2] && !foe())

  // operator off in the middle of a bout
  start('rung', 2, false); g.bladeSwitch(s, p, false)
  assert(!g.duelOf(p) && !foe()); g.bladeSwitch(s, p, true)

  // a restart, during a lesson then during a bout: their people are swept, the book stays
  g.bladeStart(s, p, 'rung', 2, false); assert(g.duelOf(p))
  g.bladeWatch(s, p, 2, false); assert(told('blade.no.busy'))
  const reboot = what => {
    assert.strictEqual(w.entities.length, 1, what)
    api = restart(w, FILES, NAMES, MORE); load(); refit(); fit(p)
    s.getAllLevels = () => ({ forEach: fn => fn({ getAllEntities: () => w.entities.slice() }) })
    g.duelSweep(s)
    assert.strictEqual(w.entities.length, 0, 'people left after a restart during ' + what)
  }
  reboot('a bout')
  g.bladeWatch(s, p, 2, false)
  reboot('a lesson')
  assert(book().won[1] && book().guards.roof, 'the book was lost')

  // all the ladder, to the rank
  Object.keys(g.BLADE_MASTERS).forEach(m => { book().found[m] = 1 })
  delete book().guards.heel
  for (let n = 2; n <= 12; n++) {
    start('rung', n, false); assert(g.duelOf(p), 'rung ' + n)
    winBout(); assert(book().won[n], 'rung ' + n + ' not won')
  }
  assert.strictEqual(Object.keys(book().guards).length, 6)
  g.bladeCup(s, p, 1, false); assert(told('blade.no.order'), 'the second cup before the first')
  start('cup', 0, false); winBout(); assert(book().cups[0] && w.deeds == 1, 'first blood')
  // the drugged blade: a wrong word poisons every cut, the right one does not
  g.bladeCup(s, p, 1, false); assert(told('blade.drug.says') && !g.duelOf(p))
  const truth = () => g.bladeMem.drug[p.uuid].puzzle.drugged, words = JSON.stringify(g.bladeMem.drug[p.uuid].puzzle.says)
  g.bladeCup(s, p, 1, false); assert.strictEqual(JSON.stringify(g.bladeMem.drug[p.uuid].puzzle.says), words, 'asking again changes the words')
  g.bladePick(s, p, (truth() + 1) % 3); close()
  assert(g.duelOf(p) && g.bladeMem.bouts[p.uuid].drugged)
  p.effects = []; step(100); assert(p.effects.indexOf('minecraft:poison') >= 0, 'the drug does nothing')
  p.x = 100; step(10); p.x = 0.5
  g.bladeCup(s, p, 1, false); g.bladePick(s, p, truth()); close(); assert(!g.bladeMem.bouts[p.uuid].drugged)
  winBout(); assert(book().cups[1] && w.deeds == 2)
  // before the court, too fast is a loss
  start('cup', 2, false); p.told = []
  step(12); foe().hp = 6; g.bladeMem.bouts[p.uuid].f.open = w.tick + 5; strike(); step(10)
  assert(!g.duelOf(p) && told('blade.court.early') && !book().cups[2], 'the court saw a quick win')
  start('cup', 2, false); winBout(); assert(book().cups[2] && book().rank && w.deeds == 3, 'no rank')
  assert.strictEqual(p.paid, 12 / 4 * 0 + 4 * (40 + 60 + 80) + 3 * 150, 'pay: ' + p.paid)

  // the rank: one company taught, once; the pupil stands where he was sent
  const bodies = role => tagged(w, role)
  g.bladePupil(s, p); assert(told('blade.no.barracks'))
  w.barracks = [{ id: 'b1', level: 2, x: 500, z: 0 }]; g.bladePupil(s, p); assert(told('blade.no.colony') && !w.taught)
  w.barracks[0].x = 0
  g.bladePupil(s, p); assert.strictEqual(bodies('dune_blade_pupil').length, 1, 'no pupil'); g.bladePupil(s, p)
  assert(w.taught.length == 1 && bodies('dune_blade_pupil').length == 1, 'taught ' + w.taught.length)

  // the drill: the squads of a Swordmaster turn a blow, each soldier in his turn
  const soldier = () => { const e = new Entity(w, 'dune_creatures:soldier', 3.5, GROUND, 0.5, ['dune_front_ours']); e.server = s; e.getTags = () => e.tags; e.level = s.getLevel(); e.potionEffects = { add: id => (e.effects = e.effects || []).push(id) }; return e }
  const ours = soldier(), other = soldier()
  raider.potionEffects = { add: id => (raider.effects = raider.effects || []).push(id) }
  w.squad = [ours]
  assert.strictEqual(hurt(ours, raider, 8), 8, 'a squad that never stood')
  g.bladeSquadStand(s, { id: 'op' }, { id: 1, owner: p.uuid })
  sent.length = 0
  assert.strictEqual(hurt(ours, raider, 8), 4); assert(sent.some(c => / damage /.test(c)), 'no cut in return')
  assert.strictEqual(hurt(ours, raider, 8), 8, 'no rest between two guards')
  assert.strictEqual(hurt(other, raider, 8), 8, 'a soldier of no squad')
  step(101); g.bladeDrill(s, p, 'roof'); assert.strictEqual(hurt(ours, raider, 8), 0, 'the roof guard')
  step(201); g.bladeDrill(s, p, 'heel'); raider.effects = []; assert.strictEqual(hurt(ours, raider, 8), 4); assert(raider.effects.indexOf('minecraft:slowness') >= 0)

  // the master in his house: one body, gone when nobody is near, a hand on him finds him
  step(80); assert.strictEqual(bodies('dune_blade_master').length, 1, 'masters ' + bodies('dune_blade_master').length)
  const master = bodies('dune_blade_master')[0]
  delete book().found.vey
  api.fire('ItemEvents.entityInteracted', { player: p, server: s, hand: 'MAIN_HAND', target: Object.assign(master, { getTags: () => master.tags }), cancel: () => {} }); step(2)
  assert(book().found.vey, 'a hand on the master finds nothing')
  api.ctx.HERE = false; p.x = 200; step(40); p.x = 0.5
  assert(!bodies('dune_blade_master').length && !bodies('dune_blade_pupil').length, 'bodies left behind')
  api.ctx.HERE = true; step(40); assert(bodies('dune_blade_pupil').length == 1 && bodies('dune_blade_master').length == 1)
  // he may stand outside the walls: beside him one is still with him, and he always comes back to the same place
  const stood = bodies('dune_blade_master')[0], home = [stood.x, stood.z], from = p.x
  api.ctx.HERE = false; p.x = stood.x + 2; delete book().found.vey; sent.length = 0
  g.bladeFind(s, p); assert(book().found.vey && !told('blade.no.nobody'), 'nobody beside the master')
  vm.runInContext("bladeBodyDrop('m:vey')", api.ctx); p.x = stood.x + 6; step(40)
  assert(bodies('dune_blade_master').length == 1 && bodies('dune_blade_master')[0].x == home[0] && bodies('dune_blade_master')[0].z == home[1], 'the master walked away from his house')
  p.x = stood.x + 9; sent.length = 0; g.bladeFind(s, p); assert(told('blade.no.nobody'), 'a master heard from too far')
  p.x = from; api.ctx.HERE = true; step(40)
  g.duelSweep(s); assert(bodies('dune_blade_pupil').length == 1, 'the pupil was swept')
  g.bladeSwitch(s, p, false); step(40); assert(!bodies('dune_blade_master').length && !bodies('dune_blade_pupil').length, 'bodies while closed')
  g.bladeSwitch(s, p, true)

  // a test bout writes and pays nothing
  g.bladeReset(s, p); assert(!Object.keys(book().won).length)
  const paid = p.paid
  g.bladeSwitch(s, p, false); g.bladeTest(s, p, 3); close(); assert(g.duelOf(p), 'the operator tests while closed')
  book().guards = { roof: 1, heel: 1 }; g.bladeMem.bouts[p.uuid].f.guards = book().guards
  winBout(); assert(!book().won[3] && p.paid == paid && told('blade.test.won'))
  g.bladeTest(s, p, 14); g.bladePick(s, p, 0); close(); assert(g.duelOf(p) && g.bladeMem.bouts[p.uuid].test)
  api.fire('PlayerEvents.loggedOut', { server: s, player: p })
  assert(!g.duelOf(p) && !g.bladeMem.bouts[p.uuid] && !foe(), 'left on logout')
  assert.deepStrictEqual(w.bad, [])
}

// the rules alone, on the engine, a defect put over it
function engine(defect) {
  const api = boot(makeWorld(1), ['dune_blade_engine.js'], [])
  if (defect) vm.runInContext(defect, api.ctx)
  const NAMED = NAMES.slice(0, NAMES.indexOf('bladeMem'))
  return rules(vm.runInContext(`({ ${NAMED.join(', ')} })`, api.ctx))
}
const out = engine()
game()

// each of these must be seen
const DEFECTS = [
  ['hammering two blades', engine, 'bladeBlow = (function (old) { return (f, now, x) => f.style == "two" ? (f.blow = now, "pass") : old(f, now, x) })(bladeBlow)'],
  ['a strict master opens', engine, 'bladeFight = (function (old) { return (o, now) => old(Object.assign({}, o, { strict: false }), now) })(bladeFight)'],
  ['any answer turns a move', engine, 'bladeKnows = () => true'],
  ['paid twice', engine, 'bladeWin = (function (old) { return (b, n) => { delete b.won[n]; return old(b, n) } })(bladeWin)'],
  ['return bouts paid', 'bladeWon = (function (old) { return (s, p, bout) => { if (bout.kind == "again") routesPay(p, 40); return old(s, p, bout) } })(bladeWon)'],
  ['the lesson never ends', 'bladeDemoTick = () => {}'],
  ['open while closed', 'bladeLoad = (function (old) { return s => Object.assign(old(s), { open: true }) })(bladeLoad)'],
  ['anywhere', 'bladeAt = () => true'],
  ['a guard that never rests', 'bladeGuarded = (function (old) { return (e, p, foe) => { bladeMem.rest = {}; return old(e, p, foe) } })(bladeGuarded)'],
  ['lesson not swept after restart', 'bladeStray = () => false'],
  ['the drug does nothing', 'bladePick = (function (old) { return (s, p, k) => { if (bladeMem.drug[String(p.uuid)]) k = bladeMem.drug[String(p.uuid)].puzzle.drugged; return old(s, p, k) } })(bladePick)'],
  ['the court accepts a quick win', engine, 'bladeTooFast = () => false'],
  ['bouts survive a logout', 'bladeClear = () => {}'],
  ['the company is taught every time', 'bladePupil = (function (old) { return (s, p) => { delete bladeOf(s, p).pupil; return old(s, p) } })(bladePupil)'],
  ['no announced move', engine, 'bladeTurn = () => []'],
  ['no master in the house', 'bladeMasterStand = () => {}'],
  ['bodies never taken back', 'bladeBodySeen = () => true'],
  ['nobody beside a master outside the walls', 'bladeBeside = () => false'],
  ['a master heard from anywhere', 'bladeBeside = () => true'],
  ['a squad guard that never rests', 'bladeSquadGuard = (function (old) { return (e, v, foe) => { Object.keys(bladeSquads).forEach(k => bladeSquads[k].rest = {}); return old(e, v, foe) } })(bladeSquadGuard)'],
  ['the pupil teaches from anywhere', 'frontFar = () => 0'],
  ['a pupil swept away', 'bladeStrayBody = en => en.getTags().contains("dune_blade_body") == true']
]
DEFECTS.forEach(d => {
  let seen = false
  const run = d.length > 2 ? d[1] : game
  try { run(d[d.length - 1]) } catch (err) { if (err.code != 'ERR_ASSERTION') throw err; seen = true }
  assert(seen, 'a defect passed unseen: ' + d[0])
})
console.log(`blade: 12 rungs and 3 cups finished by the rules alone and on a false server; ${out.pay} solari in all; ` +
  `a faultless fighter spends ${(out.ticks / 1200).toFixed(1)} min in the 15 bouts; ${DEFECTS.length} defects put back and all seen`)
