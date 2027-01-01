// The forms of the War of Assassins (dune_forms_engine.js, dune_forms.js): node tools/test_forms.js
const assert = require('assert'), vm = require('vm')
const { makeWorld, boot, player, seconds, kill, tagged, GROUND } = require('./fake_game.js')
const FILES = ['dune_war_engine.js', 'dune_assassins_engine.js', 'dune_case_engine.js', 'dune_case.js', 'dune_assassins.js', 'dune_whisper_engine.js', 'dune_whisper.js', 'dune_forms_engine.js', 'dune_forms.js']
const NAMES = ['cseLoad', 'cseSave', 'cseGo', 'cseWork', 'cseJudge', 'csePlace', 'csePost', 'cseStrike', 'cseSwitch', 'cseDrop', 'cseCard', 'caseDraw', 'caseCampaign', 'caseGuards', 'caseHabit', 'casePlaceOf', 'caseMovesOf',
  'frmCamp', 'frmTraitors', 'frmBreaches', 'frmCanProve', 'frmStrike', 'frmRule', 'frmDeclare', 'frmWitness', 'frmCharge', 'frmAnswer', 'FRM', 'CASE', 'CSE_TRACES', 'CSE_PEOPLE', 'CSE_POSTS', 'CASE_ROLES', 'asnHealth']

function play(defect) {
  const w = makeWorld(7), rep = {}
  const MORE = {
    wormSand: (level, x, z) => !w.loaded(x, z) ? undefined : w.rock ? null : GROUND,
    crsFree: () => true, crsTowns: () => [], CRS_AIR: ['minecraft:air', 'minecraft:cave_air'],
    opsCmd: (s, dim, cmd) => s.runCommandSilent(`execute in ${dim} run ${cmd}`),
    opsBlockId: (s, dim, x, y, z) => s.getLevel(dim).getBlock(x, y, z).id,
    opsLoaded: (s, at) => w.loaded(at.x, at.z),
    opsHandsOff: (p, key) => p.told.push(key), yawTo() {}, eraLoad: () => ({ era: 4 }),
    DUEL_TYPE: 'minecolonies:camppirate', attribut: (id, v) => `{id:"${id}",base:${v}d}`,
    warHouse: h => ({ component: true, color() { return this } }), eraDeed() {},
    dvGive: require('./fake_give.js'), addRep: (p, n, why, f) => { assert.strictEqual(f, 'corrino'); (rep[p.username] = rep[p.username] || []).push([n, why]) }
  }
  const api = boot(w, FILES, NAMES, MORE), g = api.g, s = api.s
  if (defect) vm.runInContext(defect, api.ctx)
  const said = []
  s.tell = t => said.push(t.key)
  const p = player(w, 'p0', 1000, 1000), q = player(w, 'p1', 1003, 1000)
  p.server = s; q.server = s
  p.potionEffects = q.potionEffects = { add() {} }
  const st = () => g.cseLoad(s), run = () => st().runs[0], camp = () => st().camps['id-p0']
  const told = (k, who) => (who || p).told.indexOf('case.' + k) >= 0 || (who || p).told.indexOf(k) >= 0
  const heard = () => { p.told = []; q.told = [] }
  const solari = who => (who || p).items['dune:solari'] || 0
  const set = fn => { const c = st(); fn(c); g.cseSave(s, c) }
  const stand = (who, at) => { who.x = run().x0 + at[0] + 0.5; who.z = run().z0 + at[1] + 0.5 }
  const home = () => { p.x = 1000; p.z = 1000; q.x = 1003; q.z = 1000; heard() }
  const buttons = () => w.rows.filter(b => b.translate).map(b => b.translate.replace('dune.', ''))
  g.cseSwitch(s, p, true)

  // a new war carries the forms; a charge against their false traces wants both traces and what clears the person
  home(); g.cseGo(s, p, null)
  assert(camp().forms && !camp().forms.proof, 'a new war has the forms')
  const d = g.caseDraw(camp().seed, 0), clears = [0, 1, 2, 3, 4, 5].filter(i => d.clues[i].clear === d.frame)
  assert(clears.length, 'somebody clears the framed')
  const read = i => { stand(p, g.CSE_TRACES[i]); g.cseWork(s, p, 'read', i) }
  d.planted.forEach(read)
  stand(p, [9, 6])
  heard(); g.frmCharge(s, p, d.frame)
  assert(told('frm.charge.weak') && !camp().forms.tried.length, 'two traces alone prove nothing')
  read(clears[0]); stand(p, [9, 6])
  heard(); g.frmCharge(s, q, d.frame); assert(told('no.yours', q) && !camp().forms.proof, 'only the owner charges')
  g.frmCharge(s, p, d.frame)
  assert(told('frm.charge.yes') && camp().forms.proof == 1, 'proven')
  heard(); g.frmCharge(s, p, d.frame); assert(camp().forms.proof == 1, 'once per case')
  set(c => { c.camps['id-p0'].forms.tried = [] })
  heard(); g.frmCharge(s, p, (d.frame + 1) % 6); assert(told('frm.charge.no') && camp().forms.proof == 1, 'a wrong name')
  g.cseDrop(s, p, true)

  // the three cases closed: ready to hunt. seed 5 of the first war
  const ready = (more) => {
    set(c => { c.camps['id-p0'] = Object.assign(g.frmCamp(g.caseCampaign(1, 5)), { k: 3, motive: true, move: true }, more || {}); c.done = {}; c.hearings = {}; c.favor = {} })
    home(); Object.keys(rep).forEach(k => delete rep[k]); said.length = 0; w.rows.length = 0
  }
  const habit = g.caseHabit(5).move, place = g.casePlaceOf(habit), traitors = () => g.frmTraitors(camp())
  const sound = () => [0, 1, 2, 3, 4, 5].filter(i => traitors().indexOf(g.CASE_ROLES[i]) < 0)
  const clean = why => {
    assert.strictEqual(Object.keys(w.blocks).length, 0, why + ': blocks left')
    assert.strictEqual(w.entities.length, 0, why + ': people left')
    assert.strictEqual(st().runs.length + st().trash.length, 0, why + ': yards left')
  }
  const captain = () => tagged(w, 'cse_cap')[0]
  const die = () => { kill(w, api, captain()); seconds(w, api, 2) }

  // declared in the forms: two steps, all the choices of a step in one message, the Judge at a way out
  ready()
  g.cseCard(s, p)
  assert(told('frm.offer') && buttons().filter(b => b == 'frm.button.declare').length == 6, 'six wrongs offered')
  heard(); g.frmDeclare(s, q, habit); assert(camp().forms.move === null, 'not the owner')
  g.frmDeclare(s, p, habit)
  const who = sound()
  g.frmWitness(s, p, who[0]); g.frmWitness(s, p, who[0])
  assert.strictEqual(camp().forms.wit.length, 1, 'the same witness twice')
  g.csePlace(s, p, place)
  assert.strictEqual(tagged(w, 'cse_judge').length, 0, 'no Judge before the declaration is filed')
  g.frmWitness(s, p, who[1])
  assert(tagged(w, 'cse_judge').length == 1 && run().hunt.judge == 1 && told('frm.judge.post'), 'the Judge takes a way out')
  heard(); g.frmDeclare(s, p, g.caseMovesOf(5).filter(m => m != habit)[0]); assert(told('frm.no.done') && camp().forms.move == habit, 'filed is filed')
  w.rows.length = 0; g.cseCard(s, p)
  assert(buttons().indexOf('case.button.strike') >= 0 && buttons().indexOf('frm.button.smoke') >= 0, 'both means shown')
  g.csePost(s, p, 1); assert.strictEqual(run().hunt.posts.length, 0, 'the Judge has way out 1')
  g.csePost(s, p, 2)
  w.peaceful = true; g.cseStrike(s, p, false); w.peaceful = false
  assert(told('case.no.peaceful') && !run().fight && !captain(), 'on Peaceful the captain would vanish without a word')
  g.cseStrike(s, p, false)
  assert.strictEqual(captain().hp, g.asnHealth(2), 'a declared captain is not surprised')
  stand(p, g.CSE_POSTS[2]); seconds(w, api, 30)
  assert(run() && run().fight, 'the Judge and one post leave one way only')
  const before = [solari(p), solari(q)]
  die()
  assert(solari(p) == before[0] + g.CASE.hunt && solari(q) == before[1] + g.CASE.hunt, 'paid at once')
  assert(rep.p0.length == 1 && rep.p0[0][0] == g.FRM.standing && rep.p1[0][1] == 'frm_kept', 'standing for the forms kept')
  assert(st().favor['id-p0'] == 1)
  clean('clean war')
  set(c => { c.done = { 'id-p0': { win1: true } } })
  home(); g.cseGo(s, p, null)
  assert.strictEqual(camp().bonus, 1, 'the next war starts with an hour more')
  assert(!st().favor['id-p0'])
  g.cseDrop(s, p, true)

  // struck without a word: the captain surprised, the price held, each answers for themself before the Judge
  ready()
  g.csePlace(s, p, place)
  g.cseStrike(s, p, false)
  assert.strictEqual(captain().hp, Math.round(g.asnHealth(2) * g.FRM.surprise), 'surprised')
  heard(); g.frmDeclare(s, p, habit); assert(told('frm.no.late') && camp().forms.move === null, 'too late to declare')
  let money = [solari(p), solari(q)]
  die()
  assert(solari(p) == money[0] && solari(q) == money[1] && !rep.p0, 'nothing before the answer')
  assert(run() && run().judge && tagged(w, 'cse_judge').length == 1, 'the Judge waits in the yard')
  assert(told('frm.hearing') && told('frm.breach.silent', q))
  heard(); g.cseStrike(s, p, false); assert(tagged(w, 'cse_cap').length == 0, 'no second blow')
  g.csePost(s, p, 3); assert.strictEqual(run().hunt.posts.length, 0)
  heard()
  api.fire('ItemEvents.entityInteracted', { player: p, server: s, target: tagged(w, 'cse_judge')[0], hand: 'MAIN_HAND', cancel() {} })
  assert(told('frm.hearing'), 'the Judge is clicked')
  heard(); g.cseGo(s, p, null); assert(told('frm.hearing') && !camp(), 'no new war before the answer')
  p.x += 30; heard(); g.frmAnswer(s, p, 'confess'); assert(told('no.far') && st().hearings['id-p0'], 'before the Judge')
  p.x -= 30
  p.x = run().x0 + 9; p.z = run().z0 + 4
  g.frmAnswer(s, p, 'confess')
  assert(solari(p) == money[0] + g.CASE.hunt - g.FRM.price && rep.p0[0][0] == -g.FRM.standing, 'the price of one breach')
  assert(said.indexOf('frm.censure') >= 0, 'censured before the server')
  heard(); g.frmAnswer(s, p, 'confess'); assert(told('frm.no.hearing') && rep.p0.length == 1, 'answered once')
  assert(st().runs.length == 1, 'the other still has to answer')
  q.x = run().x0 + 9; q.z = run().z0 + 4
  g.frmAnswer(s, q, 'reprisal')
  assert(solari(q) == money[1] && rep.p1[0][0] == -g.FRM.slander, 'no proof: slander')
  clean('silent war')

  // forbidden smoke, their breach proven, a witness who betrayed once, the yard dropped before the answer
  ready({})
  set(c => { c.camps['id-p0'].forms.proof = 1 })
  g.frmDeclare(s, p, habit)
  g.frmWitness(s, p, g.CASE_ROLES.indexOf(traitors()[0])); g.frmWitness(s, p, sound()[0])
  g.csePlace(s, p, place)
  w.commands && (w.commands.length = 0)
  g.cseStrike(s, p, true)
  assert.strictEqual(captain().hp, Math.round(g.asnHealth(2) * g.FRM.smoke), 'weakened by the smoke')
  p.x += 3; seconds(w, api, 30)
  assert(run() && run().fight && captain(), 'nobody walks out of the smoke')
  money = [solari(p), solari(q)]
  die()
  assert.strictEqual(st().hearings['id-p0'].breaches.join(), 'witness,means')
  g.cseDrop(s, p, true)
  clean('dropped before the answer')
  heard(); g.cseCard(s, p); assert(told('frm.hearing'), 'the summons stays')
  g.frmAnswer(s, p, 'reprisal')
  assert(solari(p) == money[0] && rep.p0[0][0] == -g.FRM.standing && told('frm.excused'), 'one excused, never the smoke')

  // an operator's trial: the hearing is played, nothing is paid and no standing moves
  ready({ test: true })
  g.csePlace(s, p, place)
  g.cseStrike(s, p, false)
  money = [solari(p)]
  die()
  p.x = run().x0 + 9; p.z = run().z0 + 4
  g.frmAnswer(s, p, 'confess')
  assert(solari(p) == money[0] && !rep.p0, 'a trial pays nothing')

  // a war begun before the forms: as it was
  ready({ forms: undefined })
  w.rows.length = 0; g.csePlace(s, p, place)
  assert(!told('frm.offer') && buttons().indexOf('frm.button.smoke') < 0)
  heard(); g.cseStrike(s, p, true); assert(tagged(w, 'cse_cap').length == 0, 'no smoke without the forms')
  assert.deepStrictEqual(w.bad, [])
}

// the rules alone: every war can be brought in the forms, and every case gives the means to prove their breach
function rules() {
  const api = boot(makeWorld(1), FILES, NAMES, {}), g = api.g
  for (let seed = 1; seed <= 300; seed++) [seed, seed + 1000000000].forEach(x => {
    const camp = g.frmCamp(g.caseCampaign(1, x)), habit = g.caseHabit(x).move
    const bad = g.frmTraitors(camp)
    assert(bad.length == g.CASE.cases && g.CASE_ROLES.filter(r => bad.indexOf(r) < 0).length >= g.FRM.witnesses, 'witnesses left ' + x)
    assert.deepStrictEqual(Array.from(g.frmBreaches(camp)), ['silent'])
    camp.forms.move = habit
    camp.forms.wit = g.CASE_ROLES.filter(r => bad.indexOf(r) < 0).slice(0, 2)
    assert.strictEqual(g.frmBreaches(camp).length, 0, 'clean ' + x)
    camp.forms.move = g.caseMovesOf(x).filter(m => m != habit)[0]
    camp.forms.wit = [camp.forms.wit[0], bad[2]]
    camp.forms.smoke = true
    assert.deepStrictEqual(Array.from(g.frmBreaches(camp)), ['grief', 'witness', 'means'], '' + x)
    for (let k = 0; k < g.CASE.cases; k++) {
      const d = g.caseDraw(x, k)
      assert(g.frmCanProve(d, [0, 1, 2, 3, 4, 5]), 'no proof possible ' + x + ' case ' + k)
      assert(!g.frmCanProve(d, d.planted), 'the planted traces alone ' + x)
    }
  })
  const rule = (breaches, proof, how) => { const o = g.frmRule({ breaches, proof, held: 100 }, how); return [o.pay, o.standing, o.excused] }
  assert.deepStrictEqual(rule(['silent'], 0, 'confess'), [60, -5, 0])
  assert.deepStrictEqual(rule(['silent'], 0, 'reprisal'), [0, -10, 0])
  assert.deepStrictEqual(rule(['silent', 'grief'], 1, 'reprisal'), [60, -5, 1])
  assert.deepStrictEqual(rule(['grief', 'witness'], 3, 'reprisal'), [100, 0, 2])
  assert.deepStrictEqual(rule(['silent', 'means'], 3, 'reprisal'), [0, -5, 1])
  assert.deepStrictEqual(rule(['means'], 0, 'confess'), [0, -5, 0])
}

rules()
play(null)
const DEFECTS = [
  ['frmCamp = c => c', 'no forms on a new war'],
  ['frmCanProve = () => true', 'a charge without proof'],
  ['frmExit = () => {}', 'no Judge at a way out'],
  ['frmFiled = () => true', 'a silent blow is clean'],
  ['frmWin = () => false', 'no hearing'],
  ['frmHearing = () => {}', 'a Judge who says nothing'],
  ['frmRule = () => ({ pay: 100, standing: 0, excused: 0 })', 'breaches free'],
  ['frmStrike = c => { c.forms.struck = true; return 1 }', 'no surprise and no smoke'],
  ['frmTraitors = () => []', 'any witness will do'],
  ['cseReward = (s, st, list, key, n) => list.forEach(q => { q.items["dune:solari"] = (q.items["dune:solari"] || 0) + 100 })', 'the price reduced for nobody'],
  ['caseOpenExits = () => 3', 'the smoke and the Judge close nothing']
]
DEFECTS.forEach(([defect, what]) => assert.throws(() => play(defect), () => true, 'not seen: ' + what))
console.log(`test_forms: ok (600 wars, ${DEFECTS.length} defects seen)`)
