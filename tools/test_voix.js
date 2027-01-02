// The Voice (dune_voix.js, dune_voix_school.js) on a small false server: the lessons, who keeps it, who resists, and the sisters who use it.
// node tools/test_voix.js
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path')
const read = f => fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts', f), 'utf8').replace(/\r/g, '')
const FILES = ['dune_voix.js', 'dune_voix_school.js'], NAMES = ['VOIX_LEARN', 'VOIX_ALL', 'NVOIX', 'NVOIX_RANKS', 'VOIX_ORDRES', 'voixTrials']
const TEXTS = JSON.parse(fs.readFileSync(path.join(__dirname, '../server/kubejs/assets/dune/lang/en_us.json'), 'utf8'))

function boot(edit) {
  const w = { now: 1000, level: 0, near: true, bought: [], people: [], chat: [], ticks: [], later: [], commands: {} }
  const store = () => { const d = {}; return { getString: k => d[k] || '', putString: (k, v) => { d[k] = v }, getDouble: k => d[k] || 0, putDouble: (k, v) => { d[k] = v }, getLong: k => d[k] || 0, putLong: (k, v) => { d[k] = v }, getBoolean: k => d[k] === true, putBoolean: (k, v) => { d[k] = v } } }
  const TR = (key, ...a) => { assert(TEXTS['dune.' + key], 'no text: ' + key); return { key, a, color() { return this } } }
  const s = w.s = { persistentData: store(), getTickCount: () => w.now, scheduleInTicks: (n, f) => w.later.push([w.now + n, f]) }
  const world = { dimension: 'dune:caladan', spawnParticles() {}, getEntitiesWithin: () => w.people, get time() { return w.now } }
  const being = (name, more) => {
    const tags = new Set()
    return Object.assign({ uuid: 'id-' + name, username: name, displayName: name, level: world, server: s, x: 0, y: 64, z: 0, eyeHeight: 1.6, eyeY: 65.6, living: true, alive: true, effects: [], sees: true,
      persistentData: store(), tags: { contains: t => tags.has(t) }, getTags: () => ({ contains: t => tags.has(t) }), addTag: t => tags.add(t), potionEffects: { add: k => w.hit.effects.push(k) },
      isAlive() { return this.alive }, isPlayer() { return !!this.player }, distanceToSqr(o) { return (this.x - o.x) ** 2 + (this.z - o.z) ** 2 }, hasLineOfSight() { return this.sees }, getCustomName: () => null,
      setDeltaMovement(v) { this.moved = v } }, more)
  }
  w.player = name => {
    const p = being(name, { player: true, said: [], bar: [], life: 20, low: false, mode: '', hand: null, house: 'bene_gesserit', school: '' })
    Object.assign(p, { tell: m => p.said.push(m.key), setStatusMessage: m => p.bar.push(m.key), isCrouching: () => p.low, isCreative: () => p.mode == 'creative', isSpectator: () => p.mode == 'spectator',
      getHealth: () => p.life, getMaxHealth: () => 20, setHealth: n => { p.life = n }, lookAngle: { x: () => 1, y: () => 0, z: () => 0 }, boundingBox: { inflate: () => null },
      drop: it => (w.ground = { it, setPickUpDelay(n) { this.delay = n } }) })
    Object.defineProperty(p, 'mainHandItem', { get: () => p.hand, set: v => { p.hand = v == 'minecraft:air' ? null : v } })
    p.potionEffects = { add: k => p.effects.push(k) }
    w.people.push(p)
    return p
  }
  w.npc = (name, ...tags) => { const n = being(name, { x: 3 }); tags.forEach(t => n.addTag(t)); return n }
  const node = name => ({ name, then(k) { this[k.name] = k; return this }, requires(f) { this.op = f; return this }, executes(f) { this.run = f; return this } })
  const list = { size: () => w.bought.length, getString: i => w.bought[i] }
  const ctx = vm.createContext({
    TR, Text: { of: x => x }, Vec3d: function (x, y, z) { this.x = x; this.z = z }, console, soundAt() {}, joueurs: () => w.people, playerNamed: (_, n) => w.people.filter(p => p.username == n)[0] || null,
    getFaction: p => p.house, schoolOf: p => p.school, campNow: () => w.now, smugNear: () => w.near, commonTree: () => ({ getExperience: () => ({ get: () => ({ getLevel: () => w.level }) }) }),
    CommonSaved: { getOrCreate: () => ({ getPlayerData: () => ({ writeNbt: () => ({ getCompound: () => ({ getCompound: id => ({ getList: () => id == 'dune:common' ? list : { size: () => 0 } }) }) }) }) }) }, CommonNbt: function () {},
    dvButton: (k, c, cmd) => { TR(k); return cmd }, dvTellraw: (_, p, parts) => { p.button = parts[0] }, duelOf: p => p.duel, boutOf: () => null,
    PlayerEvents: { loggedIn: f => { w.login = p => f({ server: s, player: p }) }, chat: f => { w.say = (p, m) => f({ player: p, message: m }) } },
    ServerEvents: { tick: f => w.ticks.push(f), commandRegistry: f => f({ commands: { literal: node, argument: node }, arguments: { PLAYER: { create() {} }, STRING: { create() {} } }, register: n => { w.commands[n.name] = n } }) },
    EntityEvents: { beforeHurt: f => { w.blow = (from, to) => f({ entity: to, source: { actual: from } }) } },
  })
  vm.runInContext(FILES.map(f => edit ? edit(f, read(f)) : read(f)).join('\n') + '\nthis.R = {' + NAMES.join(',') + '}', ctx)
  w.ctx = ctx
  w.run = (n, each) => { for (let i = 0; i < n; i++) { w.now++; if (each) each(); w.ticks.forEach(f => f({ server: s })); w.later.filter(l => l[0] <= w.now).forEach(l => { w.later.splice(w.later.indexOf(l), 1); l[1]() }) } }
  w.known = p => Array.from(ctx.voixKnown(p))
  w.learn = p => { w.commands.dune_voix_learn.run({ source: { player: p, server: s } }); w.run(1) }
  w.trial = () => Object.values(ctx.R.voixTrials)[0]
  // the good pupil: sneaks a few ticks after each call, and stands up again
  w.obey = (p, wait) => { let n = 0; for (let i = 0; i < 4000 && w.trial(); i++) w.run(1, () => { const t = w.trial(); n = t && t.until ? n + 1 : 0; p.low = n > wait }); p.low = false }
  w.last = p => p.said[p.said.length - 1]
  return w
}

const TESTS = {
  'an order is taught only to a pupil, near the Reverend Mother, at the right level'(w) {
    const p = w.player('a')
    w.level = 5; w.learn(p); assert(!w.trial()); assert.strictEqual(w.last(p), 'voice.teach.level')
    w.level = 6; w.near = false; w.learn(p); assert(!w.trial()); assert.strictEqual(w.last(p), 'voice.teach.far')
    w.near = true; p.house = 'atreides'; w.learn(p); assert(!w.trial()); assert.strictEqual(w.last(p), 'voice.teach.who')
    p.school = 'bene_gesserit'; w.ctx.voixOffer(w.s, p); assert.strictEqual(w.last(p), 'voice.teach.offer'); assert.strictEqual(p.button, '/dune_voix_learn')
    w.learn(p); assert(w.trial())
  },
  'five trials, in order, with a rest between two, give the whole Voice'(w) {
    const p = w.player('a'), all = w.ctx.R.VOIX_LEARN.orders
    w.level = 30
    all.forEach((o, i) => {
      w.learn(p); assert.strictEqual(w.trial().id, o.id); w.obey(p, 3)
      assert.strictEqual(w.last(p), 'voice.teach.won'); assert.deepStrictEqual(w.known(p), Array.from(all.slice(0, i + 1), x => x.id)); assert(p.tags.contains('dune_voix'))
      if (i == 4) return
      w.now += 71000; w.learn(p); assert(!w.trial(), 'no rest after an order'); assert.strictEqual(w.last(p), 'voice.teach.rest'); w.now += 1100
    })
    w.now += 100000; w.learn(p); assert(!w.trial()); assert.strictEqual(w.last(p), 'voice.teach.done')
    for (let i = 1; i < 5; i++) assert(all[i].level > all[i - 1].level && all[i].need > all[i - 1].need && all[i].window < all[i - 1].window, 'it does not get harder')
  },
  'too late, too early, always crouched or gone: the trial is lost'(w) {
    const p = w.player('a'); w.level = 30
    w.learn(p); w.obey(p, 31); assert.strictEqual(w.last(p), 'voice.teach.late'); assert.deepStrictEqual(w.known(p), []); assert(!p.tags.contains('dune_voix'))
    w.now += 23000; w.learn(p); assert(!w.trial(), 'no rest after a failure'); w.now += 1100
    p.low = true; w.learn(p); w.run(400); assert.strictEqual(w.last(p), 'voice.teach.early', 'crouched from the start to the end'); p.low = false
    w.now += 24100; w.learn(p); w.near = false; w.run(40); assert(!w.trial()); assert.strictEqual(w.last(p), 'voice.teach.void')
  },
  'who had the Voice keeps the five orders, a newcomer has none'(w) {
    const old = w.player('old'), tree = w.player('tree'), young = w.player('young')
    old.addTag('dune_voix'); w.login(old); assert.strictEqual(w.known(old).length, 5); assert.deepStrictEqual(old.said, ['voice.kept'])
    w.bought = ['x', 'fight_voice']; w.login(tree); assert.strictEqual(w.known(tree).length, 5); assert(tree.tags.contains('dune_voix'))
    w.login(tree); assert.strictEqual(tree.said.length, 1, 'told at each connection')
    w.bought = ['x']; w.login(young); assert.deepStrictEqual(w.known(young), []); assert(!young.tags.contains('dune_voix')); assert.strictEqual(young.said.length, 0)
  },
  'an order not learned is refused and costs nothing; only who knows an order resists it'(w) {
    const p = w.player('a'), q = w.player('b'); q.x = 5
    w.now = 5000; w.ctx.voixKeep(p, ['back']); w.ctx.voixKeep(q, ['drop'])
    w.say(p, 'sleep'); assert.strictEqual(w.last(p), 'voice.unknown'); assert.strictEqual(q.effects.length, 0)
    w.say(p, 'back'); assert.strictEqual(w.last(p), 'voice.cast', 'the refusal took the recharge, or a Voice without the order resists'); assert(q.moved)
    w.now += 1300; q.moved = null; w.ctx.voixKeep(q, ['back']); w.say(p, 'back'); assert.strictEqual(w.last(p), 'voice.resists'); assert(!q.moved)
  },
  'closed, the sisters are silent'(w) {
    const p = w.player('a'), n = w.npc('n', 'bene_gesserit')
    w.blow(n, p); w.run(60); assert.deepStrictEqual(p.said, [])
  },
  'a sister announces, then commands, once, and rests'(w) {
    const p = w.player('a'), n = w.npc('n', 'bene_gesserit'), other = w.npc('o', 'bene_gesserit'), sword = { isEmpty: () => false, copy: () => 'copy' }
    w.commands.dune_voice.open.run({ source: { server: w.s, sendSystemMessage() {} } })
    p.hand = sword; w.blow(p, n); assert.deepStrictEqual(p.said, ['voice.npc']); assert.deepStrictEqual(p.bar, ['voice.npc_now'])
    w.run(39); assert.strictEqual(p.hand, sword, 'struck before the end of the announce'); w.run(1)
    assert.strictEqual(w.last(p), 'voice.npc_drop'); assert.strictEqual(p.hand, null); assert.strictEqual(w.ground.it, 'copy', 'the weapon is lost'); assert(w.ground.delay <= 40)
    const q = w.player('q'); w.blow(n, q); assert.deepStrictEqual(q.said, [], 'the same sister speaks again at once')
    const n1 = p.said.length; w.blow(n, p); w.blow(other, p); w.run(700); w.blow(other, p); w.run(60); assert.strictEqual(p.said.length, n1, 'no rest')
    w.run(200); w.blow(other, p); assert.strictEqual(w.last(p), 'voice.npc')
  },
  'sneaking, distance, a wall or the lesson learned protect from it'(w) {
    w.s.persistentData.putBoolean('dune_voice_on', true)
    const go = (name, f) => { const p = w.player(name), n = w.npc('n' + name, 'bene_gesserit'); p.hand = { isEmpty: () => false, copy: () => 1 }; w.blow(n, p); f(p, n); w.run(41); assert(p.hand, name); return w.last(p) }
    assert.strictEqual(go('low', p => { p.low = true }), 'voice.npc_held'); assert.strictEqual(go('far', p => { p.x = 30 }), 'voice.npc_lost'); assert.strictEqual(go('wall', (p, n) => { n.sees = false }), 'voice.npc_lost')
    assert.strictEqual(go('wise', p => w.ctx.voixKeep(p, ['drop'])), 'voice.npc_known'); assert.strictEqual(go('dead', (p, n) => { n.alive = false }), 'voice.npc_lost')
  },
  'the Reverend Mother never kills'(w) {
    w.s.persistentData.putBoolean('dune_voice_on', true)
    for (const [life, left] of [[20, 12], [10, 6], [6, 6], [3, 3], [1, 1]]) {
      const p = w.player('p' + life), n = w.npc('m' + life, 'dune_npc_reverend_mother'); p.life = life; w.blow(n, p); w.run(41)
      assert.strictEqual(p.life, left, 'life ' + life); assert.strictEqual(w.last(p), 'voice.npc_turn')
    }
  },
  'duels, creative, champions, other people and beasts are left alone'(w) {
    w.s.persistentData.putBoolean('dune_voice_on', true)
    const p = w.player('a'), n = w.npc('n', 'bene_gesserit')
    p.duel = {}; w.blow(n, p); p.duel = null; p.mode = 'creative'; w.blow(n, p); p.mode = ''
    w.blow(w.npc('c', 'bene_gesserit', 'dune_champion'), p); w.blow(w.npc('g', 'dune_soldier'), p); w.blow(n, w.npc('x')); w.blow(p, w.player('z')); w.blow(null, p); assert.deepStrictEqual(p.said, [])
    // an acolyte, known by the dress under the name
    const aco = w.npc('k'); aco.getCustomName = () => ({ getStyle: () => ({ getInsertion: () => 'dune:benegesserit/acolyte' }) })
    w.blow(aco, p); w.run(41); assert.strictEqual(w.last(p), 'voice.npc_back'); assert(p.moved.x < 0, 'pulled, not pushed'); assert(p.effects.includes('minecraft:slow_falling'), 'a fall could kill')
  },
}

const DEFECTS = [
  ["level < o.level ? 'level' : ", ''], ["now < next ? 'rest' : ''", "''"], ["if (!smugNear(p, 'reverend_mother')) return p.tell(TR('voice.teach.far').color('red'))", ''], ['if (at.why || !voixPupil(p))', 'if (at.why)'],
  ["if (low && now >= t.calm) return 'early'", ''], ["if (now > t.until) return 'late'", ''], ['VOIX_LEARN.rest : VOIX_LEARN.again', '0 : VOIX_LEARN.again'], ['VOIX_LEARN.rest : VOIX_LEARN.again', 'VOIX_LEARN.rest : 0'],
  ['voixKnown(p).concat([t.id])', '[t.id]'], ['(now % 20 == 0 && !smugNear', '(false && !smugNear'], ["p.tags.contains('dune_voix') ? VOIX_ALL : []", '[]'], ['!known.length && voixBought(s, p)', 'false'],
  ["== 'fight_voice'", "!= ''"], ["d.putBoolean('dune_voix_moved', true)", ''], ['!voixKnows(p, ordre.id)', 'false'], ['t.player && voixKnows(t, ordre.id)', "t.player && t.tags.contains('dune_voix')"],
  ['!s || !voixOpen(s)', '!s'], ['(nvoixRests[a] || 0) > now || ', ''], ['(nvoixRests[b] || 0) > now || ', ''], ['s.scheduleInTicks(NVOIX.wait', 's.scheduleInTicks(1'], ['en.distanceToSqr(p) > NVOIX.reach * NVOIX.reach', 'false'],
  ['|| !en.hasLineOfSight(p)', ''], ["if (p.isCrouching()) {", 'if (false) {'], ['if (voixKnows(p, NVOIX_RANKS[rank]))', 'if (false)'], ['Math.max(NVOIX.left, life', 'Math.max(0, life'], ['Math.min(life, Math.max', 'Math.max(0, Math.max'],
  ["if (has('dune_champion')) return ''", ''], ["|| (typeof duelOf == 'function' && duelOf(p))", ''], ['|| p.isCreative() || p.isSpectator()) return false', ') return false'], ["p.potionEffects.add('minecraft:slow_falling', 100, 0, false, false)", ''],
  ['-NVOIX.push', 'NVOIX.push'], ["p.mainHandItem = 'minecraft:air'", ''], ['life: 0.4', 'life: 2']]
const play = edit => { const bad = []; for (const k in TESTS) try { TESTS[k](boot(edit)) } catch (x) { bad.push(k + ': ' + x.message) } return bad }
const bad = play()
bad.forEach(m => console.log('FAIL ' + m))
const code = FILES.map(read).join('\n')
DEFECTS.forEach(([a, b]) => {
  assert(code.includes(a), 'defect not applicable: ' + a)
  if (!play((f, t) => t.replace(a, () => b)).length) { bad.push(a); console.log('DEFECT NOT SEEN ' + a) }
})
if (bad.length) process.exit(1)
console.log('voice: ' + Object.keys(TESTS).length + ' tests; ' + DEFECTS.length + ' defects seen')
