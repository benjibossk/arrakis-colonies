// The night of betrayal (dune_betrayal_engine.js and dune_betrayal.js): node tools/test_betrayal.js
// On the false server (fake_game.js), which cannot tell how a soldier walks or fights, nor what the game does with
// a command: that is for a test in game. At the end, the same checks on scripts broken on purpose: each defect must be seen.
const assert = require('assert'), fs = require('fs'), path = require('path')
const { makeWorld, boot, player, seconds, kill, tagged, read } = require('./fake_game.js')

const ENGINE = 'dune_betrayal_engine.js', GAME = 'dune_betrayal.js'
const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js', 'dune_outpost.js',
  'dune_houseshield_engine.js', ENGINE, GAME]
const NAMES = ['BTR', 'BTR_HOUSES', 'HSH', 'FRONT_FOES', 'btrMem', 'btrNew', 'btrClue', 'btrLook', 'btrAccuse', 'btrState', 'btrPlan', 'btrDue', 'btrClueDue', 'btrMayAccuse',
  'btrAll', 'btrPut', 'btrSay', 'btrLookInto', 'btrMend', 'btrOrder', 'btrStart', 'btrForceClue', 'btrForceNight', 'btrReset', 'btrCard']
const HOUSES = ['atreides', 'harkonnen', 'corrino', 'fremen', 'smugglers', 'bene_gesserit']
const HOME = { x: 1000, z: 1000 }

// A House at its base, under its shield. n players, all of the same House and team
function open(house, n, seed) {
  const w = makeWorld(seed || 1), t = { w, fell: 0, saved: 0, day: 1, time: 6000 }
  w.story = true
  w.shields = [{ dim: 'dune:arrakis', x: HOME.x, y: 64, z: HOME.z, owner: 'id-p0', on: true, hp: 100, ch: [50, 50, 50, 50], off: [0, 0, 0, 0] }]
  const extra = {
    hshAll: () => w.shields, hshSave: () => { t.saved++ }, planTeam: () => ['id-p0'], storyWon: () => w.story,
    duelSpot: (level, x, y, z, far) => ({ x: x + far, y: Math.floor(y), z }), actShieldFalls: () => { t.fell++ }
  }
  t.api = boot(w, FILES, NAMES, extra)
  for (let i = 0; i < (n || 1); i++) player(w, 'p' + i, HOME.x + 2 + i, HOME.z + 2, house)
  t.p = w.players[0]
  t.g = t.api.g
  const over = t.api.s.overworld
  t.api.s.overworld = () => Object.assign(over(), { dayTime: () => t.day * 24000 + t.time })
  t.cmds = []
  const run = t.api.s.runCommandSilent
  t.api.s.runCommandSilent = c => { t.cmds.push(String(c)); return run(c) }
  w.players.forEach(p => { p.server = t.api.s })
  w.data.dune_betrayal_on = true
  t.run = (sec, every) => seconds(w, t.api, sec, every)
  t.st = () => t.g.btrAll(t.api.s)[house] || null
  t.night = () => t.g.btrMem.run
  t.ours = () => tagged(w, 'dune_field_ours')
  t.theirs = () => tagged(w, 'dune_field_theirs')
  t.slay = () => t.theirs().forEach(en => kill(w, t.api, en))
  return t
}
const heard = (p, k) => p.told.indexOf('betr.' + k) >= 0
// the three signs, as the operator gives them, looked into or not, then the night of a later day
function signs(t, look) {
  for (let i = 0; i < 3; i++) { t.day++; t.g.btrForceClue(t.api.s, t.p); if (look > i) t.g.btrLookInto(t.api.s, t.p) }
}
function fall(t) { t.day++; t.time = 13000; t.run(4); assert(t.night(), 'the night did not begin') }
// the defenders win: every foe falls as it appears
function hold(t, max) { for (let i = 0; i < (max || 400) && t.night(); i++) { t.run(1); t.slay() } }
const noBlock = t => {
  assert.deepStrictEqual(Object.keys(t.w.blocks), [], 'a block was written')
  assert(!t.cmds.some(c => /\b(setblock|fill|clone|place)\b/.test(c)), 'a block command: ' + t.cmds.find(c => /\b(setblock|fill|clone|place)\b/.test(c)))
}

function testRules() {
  const t = open('atreides'), g = t.g
  HOUSES.forEach(h => {
    assert(g.BTR_HOUSES[h], 'no traitor for ' + h)
    assert(g.FRONT_FOES[g.BTR_HOUSES[h].foe].length, 'no foe for ' + h)
    assert(g.BTR_HOUSES[h].guilty >= 0 && g.BTR_HOUSES[h].guilty < 3)
  })
  const st = g.btrNew(5)
  assert(!g.btrClueDue(st, 5), 'a sign the very day the story starts')
  assert(g.btrClueDue(st, 6))
  g.btrClue(st, 6)
  assert(!g.btrClueDue(st, 6), 'two signs the same day')
  g.btrClue(st, 7); g.btrClue(st, 8)
  assert(!g.btrClueDue(st, 9), 'a fourth sign')
  assert(!g.btrDue(st, 8, 13000), 'the night of the last sign')
  assert(g.btrDue(st, 9, 13000))
  assert(!g.btrDue(st, 9, 6000), 'by day')
  assert.strictEqual(g.btrState('atreides', st), 'surprised')
  assert(!g.btrMayAccuse(st), 'accused with nothing looked into')
  const small = g.btrPlan('surprised', 1), big = g.btrPlan('surprised', 4), sum = q => q.waves.reduce((a, b) => a + b, 0)
  assert(sum(big) >= 2 * sum(small), 'the attack does not grow with the players')
  assert(big.inside > small.inside)
  assert.strictEqual(sum(g.btrPlan('surprised', 12)), sum(big), 'no cap')
  assert(g.btrPlan('unmasked', 1).waves.length < small.waves.length)
}
function testClosed() {
  const t = open('atreides')
  delete t.w.data.dune_betrayal_on
  t.time = 13000
  for (let d = 0; d < 6; d++) { t.day++; t.run(300) }
  assert(!t.night() && !t.st(), 'it runs while closed')
  assert.strictEqual(t.p.told.length, 0)
}
// left to itself: signs over several days, then the night
function testAlone() {
  const t = open('harkonnen', 1, 7)
  t.run(10)
  for (let d = 0; d < 3; d++) {
    t.day++
    for (let i = 0; i < 40 && t.st().clue <= d; i++) t.run(20)
    assert.strictEqual(t.st().clue, d + 1, 'sign ' + (d + 1) + ' never came')
    t.run(60)
    assert.strictEqual(t.st().clue, d + 1, 'two signs in one day')
  }
  t.time = 13000; t.run(10)
  assert(!t.night(), 'the night came the day of the last sign')
  t.time = 6000; t.day++; t.run(10)
  assert(!t.night(), 'the night came at noon')
  fall(t)
  assert.strictEqual(t.night().state, 'surprised')
}
function testNoBase() {
  const t = open('atreides')
  t.w.shields[0].on = false
  signs(t, 0)
  assert(!t.st(), 'a sign with no working shield')
  t.w.shields[0].on = true
  t.p.x = HOME.x + 500; signs(t, 0)
  assert(!t.st(), 'a sign far from the base')
}
function testStoryFirst() {
  const t = open('atreides', 1, 3)
  t.w.story = false
  for (let d = 0; d < 4; d++) { t.day++; t.run(400) }
  assert(!t.st(), 'the Atreides have it before their first betrayal')
  const o = open('corrino', 1, 3)
  o.w.story = false
  o.run(4); o.day++; o.run(600)
  assert(o.st() && o.st().clue > 0, 'another House waits for the Atreides story')
}
// nothing noticed: the shield falls, foes are inside, and the household can still win
function testSurprised(house) {
  const t = open(house)
  signs(t, 0); fall(t)
  assert.strictEqual(t.night().state, 'surprised')
  assert.strictEqual(t.fell, 1, 'the shield is not seen falling')
  t.run(3)
  assert.strictEqual(t.ours().length, 3, 'allies of a surprised household')
  assert.strictEqual(t.theirs().length, 2, 'infiltrators')
  assert.strictEqual(t.w.shields[0].off.join(', '), '3, 3, 3, 3', 'the shield is not held down')
  // dune_field.js takes the tag back at another tick of the second: it must hold all the time (supplies, champions)
  for (let k = 0; k < 40; k++) {
    t.w.tick++
    t.api.fire('ServerEvents.tick', { server: t.api.s })
    assert(t.p.tags.has('dune_front_fighter'), 'the player is not counted as a fighter')
  }
  // too early to mend
  t.g.btrMend(t.api.s, t.p)
  assert(!t.night().mended && heard(t.p, 'mend.wait'), 'mended before the first wave')
  hold(t)
  assert(!t.night(), 'never ends')
  assert.strictEqual(t.st().result, 'won')
  assert.strictEqual(t.st().stage, 'done')
  assert.strictEqual(t.p.items['dune:solari'], 500)
  assert.strictEqual(t.w.shields[0].hp, 100)
  assert.strictEqual(t.w.shields[0].off.join(', '), '0, 0, 0, 0')
  assert.strictEqual(tagged(t.w, 'dune_field').length, 0, 'soldiers left behind')
  assert(heard(t.p, 'end.fled') && heard(t.p, house + '.why'), 'the traitor is never named')
  // once only
  for (let d = 0; d < 6; d++) { t.day++; t.time = 6000; t.run(200); t.time = 13000; t.run(5) }
  assert(!t.night(), 'a second night')
  noBlock(t)
  assert.strictEqual(t.w.bad.join(' | '), '')
}
// read right: the shield stays up
function testUnmasked(house) {
  const t = open(house)
  signs(t, 2)
  const right = t.g.BTR_HOUSES[house].guilty
  t.g.btrSay(t.api.s, t.p, right + 1)
  assert(heard(t.p, 'caught'), 'the traitor is not caught')
  t.g.btrSay(t.api.s, t.p, ((right + 1) % 3) + 1)
  assert.strictEqual(t.st().accused, right, 'accused twice')
  fall(t); t.run(3)
  assert.strictEqual(t.night().state, 'unmasked')
  assert.strictEqual(t.fell, 0, 'the shield falls although the traitor is held')
  assert.strictEqual(t.w.shields[0].off.join(', '), '0, 0, 0, 0')
  assert.strictEqual(t.ours().length, 6)
  assert.strictEqual(t.theirs().filter(en => Math.hypot(en.x - HOME.x, en.z - HOME.z) < 20).length, 0, 'infiltrators although unmasked')
  hold(t)
  assert.strictEqual(t.st().result, 'won')
  assert.strictEqual(t.w.bad.join(' | '), '')
}
function testWrongAndWarned() {
  const t = open('fremen')
  signs(t, 3)
  assert.strictEqual(t.g.btrState('fremen', t.st()), 'forewarned')
  t.g.btrSay(t.api.s, t.p, ((t.g.BTR_HOUSES.fremen.guilty + 1) % 3) + 1)
  assert(heard(t.p, 'wrong'))
  fall(t)
  assert.strictEqual(t.night().state, 'surprised', 'the wrong name costs nothing')
}
function testLost() {
  const t = open('smugglers')
  t.p.items['dune:solari'] = 400
  signs(t, 0); fall(t)
  t.run(3)
  for (let i = 0; i < 400 && t.night(); i++) {
    t.run(1)
    t.theirs().forEach(en => { en.x = HOME.x + 1; en.z = HOME.z + 1; en.y = 64 })
  }
  assert(!t.night(), 'the base cannot be lost')
  assert.strictEqual(t.st().result, 'lost')
  assert.strictEqual(t.p.items['dune:solari'], 250, 'the tribute')
  assert.strictEqual(t.w.shields[0].hp, 25)
  assert.strictEqual(tagged(t.w, 'dune_field').length, 0)
  assert(t.p.alive && heard(t.p, 'end.lost') && heard(t.p, 'end.mend'))
  t.run(30)
  assert(!t.night())
  noBlock(t)
  assert.strictEqual(t.w.bad.join(' | '), '')
}
function testMend() {
  const t = open('atreides')
  signs(t, 0); fall(t)
  for (let i = 0; i < 100 && t.night().wave < 2; i++) { t.run(1); t.slay() }
  t.p.x = HOME.x + 20
  t.g.btrMend(t.api.s, t.p)
  assert(!t.night().mended, 'mended from afar')
  t.p.x = HOME.x + 2
  t.g.btrMend(t.api.s, t.p)
  assert(t.night().mended)
  t.run(3)
  assert.strictEqual(t.w.shields[0].off.join(', '), '0, 0, 0, 0', 'the shield is jammed again after being mended')
}
function testPlayers() {
  const count = n => {
    const t = open('atreides', n)
    signs(t, 0); fall(t)
    let most = 0
    const seen = new Set()
    for (let i = 0; i < 300 && t.night(); i++) { t.run(1); t.theirs().forEach(en => seen.add(en.uuid)); t.slay() }
    return seen.size
  }
  const one = count(1), two = count(2)
  assert.strictEqual(one, 13, 'one player: 2 inside and 3 + 4 + 4')
  assert(two >= one + 5, 'two players: ' + two + ' foes against ' + one)
}
function testOrders() {
  const t = open('atreides')
  signs(t, 0); fall(t); t.run(3)
  t.g.btrOrder(t.api.s, t.p, 'follow')
  assert(t.ours().every(en => en.order == 'follow' && en.leader == t.p.uuid), 'follow')
  t.g.btrOrder(t.api.s, t.p, 'shield')
  assert(t.ours().every(en => en.order == 'hold' && en.to.x == HOME.x && en.to.z == HOME.z), 'guard the projector')
  t.g.btrOrder(t.api.s, t.p, 'attack')
  assert(heard(t.p, 'order.aim'), 'attack without a target')
  const stranger = player(t.w, 'x', HOME.x, HOME.z, 'harkonnen')
  stranger.server = t.api.s
  t.g.btrOrder(t.api.s, stranger, 'follow')
  assert(t.ours().every(en => en.order == 'hold'), 'another House commands them')
  assert.strictEqual(t.w.bad.join(' | '), '')
}
// the night that could not be fought comes again
function testAbort() {
  let t = open('atreides')
  signs(t, 0); fall(t); t.run(3)
  delete t.w.data.dune_betrayal_on
  t.run(2)
  assert(!t.night() && !tagged(t.w, 'dune_field').length, 'closing leaves soldiers')
  assert.notStrictEqual(t.st().stage, 'done')
  t = open('atreides')
  signs(t, 0); fall(t); t.run(3)
  t.p.house = 'none'
  t.run(2)
  assert(!t.night(), 'goes on with nobody of the House')
  assert.notStrictEqual(t.st().stage, 'done', 'lost with nobody there')
}
function testGoneAway() {
  const t = open('atreides')
  signs(t, 0); fall(t); t.run(3)
  t.p.x = HOME.x + 100
  t.run(60)
  assert(t.night(), 'lost at once when stepping away')
  t.run(90)
  assert.strictEqual(t.st().result, 'lost', 'leaving the base costs nothing')
}
function testProjectorDown() {
  const t = open('atreides')
  signs(t, 0); fall(t); t.run(3)
  t.w.shields.length = 0
  t.run(2)
  assert.strictEqual(t.st().result, 'lost')
}
// a forced sign in a House whose story is not open: looking and accusing answer
function testQuiet() {
  { // a House whose story has not begun, away from any base: the commands still answer
    const u = open('atreides')
    u.p.x = HOME.x + 5000
    ;[() => u.g.btrLookInto(u.api.s, u.p), () => u.g.btrSay(u.api.s, u.p, 1)].forEach(f => {
      u.p.told.length = 0
      f()
      assert(u.p.told.join().indexOf('betr.far') >= 0, 'no answer away from the base: ' + u.p.told.join())
    })
  }
  const t = open('atreides')
  t.w.story = false
  t.g.btrForceClue(t.api.s, t.p)
  assert(t.st(), 'no sign forced')
  const quiet = () => t.p.told.filter(k => k == 'betr.status.quiet').length
  t.g.btrLookInto(t.api.s, t.p)
  assert.strictEqual(quiet(), 1, 'look says nothing')
  t.g.btrSay(t.api.s, t.p, 1)
  assert.strictEqual(quiet(), 2, 'accuse says nothing')
}
// who may type what
function testCommands() {
  const t = open('atreides')
  const node = name => ({ name, kids: [], need: null, then(c) { this.kids.push(c); return this }, requires(f) { this.need = f; return this }, executes(f) { this.run = f; return this } })
  let root = null
  t.api.fire('ServerEvents.commandRegistry', { commands: { literal: node, argument: node }, arguments: { INTEGER: { create: () => null, getResult: () => 1 } }, register: r => { root = r } })
  assert(root, 'no command')
  const open4all = root.kids.filter(k => !k.need).map(k => k.name).sort()
  assert.strictEqual(open4all.join(), 'accuse,look,mend,order') // ['accuse', 'look', 'mend', 'order'])
  root.kids.filter(k => k.need).forEach(k => assert(!k.need({ hasPermission: () => false }), k.name))
  delete t.w.data.dune_betrayal_on
  const said = []
  const type = (name, player) => root.kids.find(k => k.name == name).run({ source: { server: t.api.s, player: player, sendSuccess: m => said.push(String(m.key)) } })
  type('on', null)
  assert.strictEqual(t.w.data.dune_betrayal_on, true)
  assert(said[0].indexOf('The night of betrayal is on.') >= 0, 'the console reads a key: ' + said[0])
  type('off', t.p)
  assert(said[1].indexOf('betr.switch.off') >= 0, 'a player reads English: ' + said[1])
}

const TESTS = [testRules, testClosed, testAlone, testNoBase, testStoryFirst, testWrongAndWarned, testLost, testMend, testPlayers, testOrders, testAbort, testGoneAway, testProjectorDown, testQuiet, testCommands]
TESTS.forEach(f => f())
HOUSES.forEach(h => { testSurprised(h); testUnmasked(h) })
console.log('betrayal: signs, accusation, the night of six Houses, won, lost and put off hold')

// ---------- the same checks on broken scripts: each defect must be seen ----------
const oneSurprised = () => testSurprised('corrino'), oneUnmasked = () => testUnmasked('corrino')
const DEFECTS = [
  ['mute before the story', testQuiet, GAME, "if (!st || !btrMay(s, p)) { p.tell(TR('betr.status.quiet').color('gray')); return null }", 'if (!st || !btrMay(s, p)) return null'],
  ['mute away from the base', testQuiet, GAME, "if (!st && BTR_HOUSES[h] && !btrBaseOf(s, p)) { p.tell(TR('betr.far').color('red')); return null }", 'if (!st) return null'],
  ['a key for the console', testCommands, GAME, "c.source.player ? TR('betr.switch.' + what) : Text.of('The night of betrayal is ' + what + '.')", "TR('betr.switch.' + what)"],
  ['open by default', testClosed, GAME, 'if (!btrOn(s) || btrMem.clock % 2) return', 'if (btrMem.clock % 2) return'],
  ['two signs a day', testRules, ENGINE, 'BTR.wait : day > st.day', 'BTR.wait : day >= st.day'],
  ['the night the same day', testRules, ENGINE, 'st.clue >= 3 && day > st.day', 'st.clue >= 3 && day >= st.day'],
  ['the attack ignores the players', testPlayers, ENGINE, 'const n = Math.max(1, Math.min(4, players))', 'const n = 1'],
  ['the shield is not held down', oneSurprised, GAME, 'q.off = [3, 3, 3, 3]', 'q.off = [0, 0, 0, 0]'],
  ['the shield falls when unmasked', oneUnmasked, GAME, "if (state != 'unmasked' && typeof actShieldFalls", "if (typeof actShieldFalls"],
  ['the night comes again', oneSurprised, GAME, "st.stage = 'done'", "st.stage = 'signs'"],
  ['soldiers left after the night', oneSurprised, GAME, 'fieldDismiss(fieldGroup(fieldScan(s), run.key))', ''],
  ['no reward', oneSurprised, GAME, "fieldGive(s, id, 'dune:solari', BTR.solari, 'betrayal')", 'void 0'],
  ['a defeat is free', testLost, GAME, "dvTake(p, 'dune:solari', paid, 'betrayal'); ", ''],
  ['the projector is destroyed', testLost, GAME, 'q.hp = Math.min(q.hp, BTR.hurt)', 'q.hp = 0'],
  ['the foes cannot take the base', testLost, GAME, "if (run.gauge <= 0) return btrEnd(s, 'lost')", ''],
  ['mended from anywhere', testMend, GAME, 'frontFar(p, run.base.x, run.base.z) > BTR.mend ||', 'false &&'],
  ['mended before the first wave', oneSurprised, GAME, "run.state == 'surprised' && (run.wave < 1", "false && (run.wave < 1"],
  ['another House commands', testOrders, GAME, "getFaction(p) != run.h || frontFar(p, run.base.x, run.base.z) > BTR.far) return", 'false) return'],
  ['the fighter tag is taken away', oneSurprised, 'dune_field.js', "&& !(typeof btrBusy == 'function' && btrBusy())", ''],
  ['lost by closing', testAbort, GAME, "if (how == 'off') return", ''],
  ['leaving is free', testGoneAway, GAME, "if (run.away > BTR.away) return btrEnd(s, 'lost')", ''],
  ['the Atreides do not wait', testStoryFirst, GAME, "return h != 'atreides' ||", 'return true ||'],
  ['operator commands for all', testCommands, GAME, '.requires(x => x.hasPermission(2)).executes(later(q[1]))', '.executes(later(q[1]))']
]
const real = fs.readFileSync
let missed = 0, tried = 0
DEFECTS.forEach(([name, test, file, from, to]) => {
  const src = read(file).replace(/\r/g, '')
  tried++
  assert(src.indexOf(from) >= 0, `defect "${name}": the line has changed in ${file}`)
  fs.readFileSync = (p, ...a) => String(p).replace(/\\/g, '/').endsWith('/' + file) ? src.split(from).join(to) : real(p, ...a)
  let caught = ''
  try { test() } catch (x) { if (x.name == 'SyntaxError') throw x; caught = String(x.message).split('\n')[0] || 'failed' } finally { fs.readFileSync = real }
  if (!caught) missed++
  if (process.argv[2] == '-v' || !caught) console.log(`  defect "${name}": ${caught || 'NOT SEEN'}`)
})
assert.strictEqual(missed, 0, missed + ' defects not seen')
console.log(`betrayal ok, ${tried} defects put back and all seen`)
