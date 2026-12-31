// Supports called in battle (dune_appuis_engine.js, dune_appuis.js) on a false server: the reserve, the waits, two calls
// at once, a player who leaves, a restart, a battle that ends while a shell is on its way. Then defects are put in, one
// at a time: each must be seen. node tools/test_appuis.js
const assert = require('assert'), fs = require('fs')
const { makeWorld, Entity, boot, player, seconds, restart, GROUND } = require('./fake_game.js')
const FILES = ['dune_leaders_engine.js', 'dune_war_engine.js', 'dune_front_engine.js', 'dune_front.js', 'dune_battle_engine.js', 'dune_battle.js',
  'dune_appuis_engine.js', 'dune_appuis.js']
const NAMES = ['APU', 'APU_KINDS', 'apuFix', 'apuAsk', 'apuLand', 'apuBack', 'apuRewind', 'apuStore', 'apuShots', 'apuRoom', 'apuLeft', 'apuMem', 'apuState', 'apuCall', 'apuGive', 'apuCard', 'apuBaton',
  'apuSwitch', 'apuSave', 'apuBlinds', 'frontForceOpen', 'frontSite', 'frontMem', 'frontBegin', 'frontReopen', 'frontEnd', 'frontNow', 'warGet', 'warPut', 'battleMend', 'battlePlace', 'battleSite', 'battleTest', 'battleAttack',
  'battleJoin', 'battleMem', 'battleSectorAt', 'battleNeeds', 'BATTLE_COMPANY', 'FRONT_SESSION']
const WATER = 'legendarysurvivaloverhaul:purified_water_bottle'

const extra = w => ({
  AABB: { of: (a, b, c, d, e, f) => ({ a, b, c, d, e, f }) }, crsTowns: () => w.towns || [], ctItem: id => ({ translate: id }),
  hydrate: (p, n) => { p.drunk = (p.drunk || 0) + n }, hshBombard: () => !!w.shield
})
// what the false server lacks: a search by box, the shots of a soldier, the commands
function wire(w, api) {
  api.s.getLevel().getEntitiesWithin = q => {
    w.boxes = (w.boxes || 0) + 1
    return w.entities.filter(e => e.x >= q.a && e.y >= q.b && e.z >= q.c && e.x <= q.d && e.y <= q.e && e.z <= q.f)
  }
  Entity.prototype.frontNoShot = function (v) { this.blind = v }
  const run = api.s.runCommandSilent
  w.log = w.log || []
  if (!api.wired) api.s.runCommandSilent = c => { w.log.push(String(c)); return run(c) }
  api.wired = true
  w.players.forEach(p => { p.server = api.s; p.level = api.s.getLevel() })
  return api
}
const hits = w => w.log.filter(c => /tag=dune_battle_boss\] run damage @s 9/.test(c)).length
const told = (p, k) => p.told.filter(x => x == k).length
const mark = (t, dx, dz) => ({ x: Math.floor(t.site.x + (dx || 0)), z: Math.floor(t.site.z + (dz || 0)), at: t.g.frontNow(t.s) })
const men = (t, n, tag, x, z) => Array.from({ length: n }, () => {
  const en = new Entity(t.w, 'dune_creatures:atreides_trooper', x, GROUND, z, ['dune_front', tag, t.g.FRONT_SESSION, 'dfo' + t.g.warGet(t.s).front.id].concat(tag == 'dune_front_ours' ? 'dfq1' : []))
  t.w.entities.push(en)
  return en
})
function use(t, api) { t.api = wire(t.w, api); t.g = api.g; t.s = api.s }
// an operation being fought, two players on its ground
function front(closed) {
  const w = makeWorld(5), t = { w }
  w.view = 400
  w.data.dune_players = '2'
  use(t, boot(w, FILES, NAMES, extra(w)))
  t.a = player(w, 'ann', 4000, 4000); t.b = player(w, 'bob', 4002, 4000)
  wire(w, t.api)
  seconds(w, t.api, 2)
  const own = t.g.warGet(t.s).own
  t.g.frontForceOpen(t.s, t.a, 'atreides', Object.keys(own).filter(l => own[l] == 'harkonnen')[0])
  t.site = t.g.frontSite(t.s)
  t.a.x = t.site.x + 3; t.a.z = t.site.z; t.b.x = t.site.x; t.b.z = t.site.z + 3
  if (!closed) t.g.apuSwitch(t.s, t.a, true)
  seconds(w, t.api, 6)
  t.site = t.g.frontSite(t.s)
  t.fight = () => {
    const st = t.g.warGet(t.s), f = st.front
    delete f.six; delete f.aim
    f.squads = [{ id: 1, men: ['atreides_trooper', 'atreides_trooper'], owner: '', post: 0 }]
    t.g.warPut(t.s, st)
    t.g.frontMem.muster = { ids: ['id-ann', 'id-bob'] }
    t.g.frontBegin(t.s, st)
    assert(t.g.frontMem.bat, 'the operation did not begin')
    // the rest of the operation is tried in its own tests: only its clock is stopped here
    t.g.frontMem.bat.start = 1
  }
  t.fill = () => { const st = t.g.apuState(t.s); t.g.APU_KINDS.forEach(k => t.g.apuStore(st, k, 99)); t.g.apuSave(t.s) }
  t.aim = (p, dx, dz) => { t.g.frontMem.marks['id-' + p.username] = mark(t, dx, dz) }
  t.goods = () => Object.assign({}, t.g.apuState(t.s).goods)
  return t
}
const clean = t => assert.deepStrictEqual(t.w.bad, [])
const wait = (t, n) => seconds(t.w, t.api, n)

const TESTS = {
  // the entry of the guide says the numbers of the rules, in every language (tools/front_guide.py)
  guide() {
    const w = makeWorld(1), g = boot(w, FILES, NAMES.concat('APU_REACH', 'APU_REST'), extra(w)).g
    const dir = require('path').join(__dirname, '../server/kubejs/assets/dune/patchouli_books/guide')
    const langs = fs.readdirSync(dir).filter(l => fs.existsSync(dir + '/' + l + '/entries/front.json'))
    assert.strictEqual(langs.length, 11, 'the supports in the guide in 11 languages')
    langs.forEach(l => {
      const page = JSON.parse(fs.readFileSync(dir + '/' + l + '/entries/front.json', 'utf8')).pages.filter(p => p.anchor == 'supports')[0]
      const said = page.text.replace(/\$\([^)]*\)/g, ' ').match(/\d+/g).map(Number)
      assert(g.APU_KINDS.every(k => g.APU[k].max == said[0]), l + ': the supports kept')
      assert.deepStrictEqual(said.slice(1), [g.APU_REACH, g.APU_REST], l + ': the reach and the wait')
    })
  },
  rules() {
    const w = makeWorld(1), g = boot(w, FILES, NAMES, extra(w)).g
    const st = g.apuFix(null), q = k => ({ kind: k, x: 1, z: 2, by: 'a', key: 'f1' })
    assert.strictEqual(g.apuAsk(st, q('mortar'), 100), 'empty')
    assert.strictEqual(g.apuStore(st, 'mortar', 99), 4, 'the reserve is limited')
    assert.strictEqual(g.apuStore(st, 'smoke', 7), 7)
    assert.strictEqual(g.apuShots(st, 'smoke'), 3)
    assert.strictEqual(g.apuAsk(st, q('mortar'), 100), '')
    assert.strictEqual(st.goods.mortar, 3)
    assert.strictEqual(g.apuAsk(st, q('mortar'), 100), 'busy')
    assert.strictEqual(g.apuAsk(st, q('smoke'), 100), 'busy')
    assert.strictEqual(g.apuLand(st, 105), null, 'before its delay')
    assert.strictEqual(g.apuLand(st, 106).kind, 'mortar')
    assert.strictEqual(g.apuLand(st, 107), null, 'it lands once')
    assert.strictEqual(g.apuAsk(st, q('smoke'), 110), 'wait', 'a rest after any support')
    assert.strictEqual(g.apuAsk(st, q('smoke'), 116), '')
    assert.strictEqual(g.apuBack(st), 'smoke')
    assert.strictEqual(g.apuBack(st), '', 'given back once')
    assert.strictEqual(st.goods.smoke, 7)
    assert.strictEqual(g.apuAsk(st, q('mortar'), 165), 'wait')
    assert.strictEqual(g.apuAsk(st, q('mortar'), 166), '')
    // a clock set back does not close them for ever
    st.ask.due = 99999
    assert.strictEqual(g.apuLand(st, 50).kind, 'mortar')
    assert(g.apuLeft(st, 'mortar', 0) <= 60)
    // fought again from its beginning: two mortars back, once
    assert.strictEqual(st.goods.mortar, 2)
    assert.strictEqual(g.apuRewind(st), true)
    assert.strictEqual(st.goods.mortar, 4)
    assert.strictEqual(g.apuRewind(st), false)
    assert.strictEqual(st.goods.mortar, 4)
    const bad = g.apuFix({ goods: { mortar: 'x', water: -3, smoke: 2.7 }, ask: { kind: 'atomics', x: 1, z: 1, due: 1 } })
    assert.deepStrictEqual([bad.goods.mortar, bad.goods.water, bad.goods.smoke, bad.ask], [0, 0, 2, null])
    // the wounded: never more than have fallen, never above a full company
    const b = { lost: 1, companies: [{ sector: 0, n: 3 }, { sector: 1, n: 3 }] }
    g.battleMend(b, 0, 2)
    assert.deepStrictEqual([b.lost, b.companies[0].n, b.companies[1].n], [0, 4, 3])
    const full = { lost: 9, companies: [{ sector: 0, n: g.BATTLE_COMPANY }] }
    g.battleMend(full, 0, 2)
    assert.deepStrictEqual([full.lost, full.companies[0].n], [9, g.BATTLE_COMPANY])
  },
  closed() {
    const t = front(true)
    t.fill(); t.fight(); t.aim(t.a, 30)
    const boxes = t.w.boxes || 0
    t.g.apuCall(t.s, t.a, 'mortar')
    assert.strictEqual(told(t.a, 'apu.closed'), 1)
    assert.strictEqual(t.g.apuBaton(t.s).length, 0)
    wait(t, 12)
    assert.strictEqual(hits(t.w), 0)
    assert.strictEqual(t.w.boxes || 0, boxes, 'a closed lot looks for nobody')
    assert(!t.w.entities.some(e => e.tags.contains('apu_man')))
    clean(t)
  },
  mortar() {
    const t = front()
    t.fill()
    t.g.apuCall(t.s, t.a, 'mortar')
    assert.strictEqual(told(t.a, 'apu.no_battle'), 1, 'nothing outside a battle')
    t.fight(); t.aim(t.a, 30); t.aim(t.b, 40)
    // a double click, and a friend at the same instant: one is paid
    t.g.apuCall(t.s, t.a, 'mortar'); t.g.apuCall(t.s, t.a, 'mortar'); t.g.apuCall(t.s, t.b, 'mortar')
    assert.strictEqual(t.goods().mortar, 3, 'paid once')
    assert.strictEqual(told(t.b, 'apu.called'), 1, 'the friend is told')
    assert(t.w.log.some(c => /particle minecraft:dust/.test(c)), 'it is announced')
    wait(t, 4)
    assert.strictEqual(hits(t.w), 0, 'nothing before the delay')
    wait(t, 7)
    assert.strictEqual(hits(t.w), 3, 'three shells')
    assert(!t.w.log.some(c => /setblock|fill |explosion_power|summon tnt/.test(c) && /apu/.test(c)))
    t.g.apuCall(t.s, t.b, 'mortar')
    assert.strictEqual(t.goods().mortar, 3, 'the same one must wait')
    // too far, a colony, a House shield
    wait(t, 60)
    t.aim(t.a, 260); t.g.apuCall(t.s, t.a, 'mortar')
    assert.strictEqual(told(t.a, 'apu.aim'), 1)
    t.aim(t.a, 30); t.w.towns = [[t.site.x + 40, t.site.z]]; t.g.apuCall(t.s, t.a, 'mortar')
    assert.strictEqual(told(t.a, 'apu.town'), 1)
    assert.strictEqual(t.goods().mortar, 3)
    t.w.towns = []; t.w.shield = true; t.g.apuCall(t.s, t.a, 'mortar'); wait(t, 10)
    assert.strictEqual(hits(t.w), 3, 'the shield stops it')
    clean(t)
  },
  effects() {
    const t = front()
    t.fill(); t.fight()
    const near = men(t, 1, 'dune_front_ours', t.site.x + 2, t.site.z)[0], far = men(t, 1, 'dune_front_ours', t.site.x + 30, t.site.z)[0]
    near.hp = 4; far.hp = 4; t.a.drunk = 0
    t.aim(t.a); t.g.apuCall(t.s, t.a, 'water'); wait(t, 6)
    assert.deepStrictEqual([near.hp, far.hp, t.a.drunk], [14, 4, 8])
    wait(t, 10)
    const foe = men(t, 1, 'dune_front_theirs', t.site.x + 30, t.site.z)[0], other = men(t, 1, 'dune_front_theirs', t.site.x + 60, t.site.z)[0]
    t.aim(t.a, 30); t.g.apuCall(t.s, t.a, 'smoke'); wait(t, 5)
    assert.deepStrictEqual([foe.blind, !!other.blind], [true, false])
    assert.deepStrictEqual([t.g.apuBlinds(foe), t.g.apuBlinds(other)], [true, false], 'what the war goods ask')
    const goods = fs.readFileSync(require('path').join(__dirname, '../server/kubejs/server_scripts/dune_wargoods.js'), 'utf8')
    assert(goods.split('.frontNoShot(').length == 2 && /frontNoShot\(blind \|\| [^\n]*apuBlinds\(en\)( \|\| [^\n]*itgBlinds\(s\))?\)/.test(goods), 'the war goods lift the smoke of a support')
    foe.x += 20; wait(t, 1)
    assert.strictEqual(foe.blind, false, 'out of the smoke it shoots again')
    foe.x -= 20; wait(t, 2)
    assert.strictEqual(foe.blind, true)
    wait(t, 22)
    assert.strictEqual(foe.blind, false, 'the smoke lifts')
    assert.strictEqual(t.g.apuBlinds(foe), false)
    const boxes = t.w.boxes
    t.aim(t.a, 30); t.g.apuCall(t.s, t.a, 'flare'); wait(t, 4)
    assert(t.w.log.some(c => /minecraft:glowing 20/.test(c)))
    clean(t)
    assert(t.w.boxes - boxes <= 4, 'no search for people while nothing needs it')
  },
  leaves() {
    // the one who asked goes away, the friend stays: it lands
    let t = front()
    t.fill(); t.fight(); t.aim(t.a, 30)
    t.g.apuCall(t.s, t.a, 'mortar')
    t.w.players = [t.b]
    wait(t, 11)
    assert.strictEqual(hits(t.w), 3)
    clean(t)
    // everybody goes away: the operation begins again, all is given back, once
    t = front()
    t.fill(); t.fight(); t.aim(t.a, 30)
    t.g.apuCall(t.s, t.a, 'water'); wait(t, 16)
    t.g.apuCall(t.s, t.a, 'mortar')
    t.w.players = []
    wait(t, 12)
    assert.strictEqual(hits(t.w), 0)
    assert.deepStrictEqual([t.goods().mortar, t.goods().water], [4, 24])
    clean(t)
  },
  restart() {
    const t = front()
    t.fill(); t.fight(); t.aim(t.a, 30)
    t.g.apuCall(t.s, t.a, 'mortar'); wait(t, 1)
    assert.strictEqual(t.goods().mortar, 3)
    use(t, restart(t.w, FILES, NAMES, extra(t.w)))
    wait(t, 12)
    assert.strictEqual(hits(t.w), 0, 'it does not land after a restart')
    assert.strictEqual(t.goods().mortar, 4, 'given back once')
    // after it has landed nothing comes back but by the rewind of the operation
    clean(t)
  },
  ends() {
    const t = front()
    t.fill(); t.fight(); t.aim(t.a, 30)
    t.g.apuCall(t.s, t.a, 'mortar'); wait(t, 2)
    const st = t.g.warGet(t.s)
    t.g.frontEnd(t.s, st, 'won')
    t.g.frontMem.bat = null
    wait(t, 12)
    assert.strictEqual(hits(t.w), 0, 'no shell after the battle')
    assert.strictEqual(t.goods().mortar, 4)
    assert.strictEqual(told(t.a, 'apu.back'), 1)
    clean(t)
  },
  off() {
    const t = front()
    t.fill(); t.fight(); t.aim(t.a, 30)
    t.g.apuCall(t.s, t.a, 'mortar')
    t.g.apuSwitch(t.s, t.a, false)
    wait(t, 12)
    assert.strictEqual(hits(t.w), 0)
    assert.strictEqual(t.goods().mortar, 4)
    assert(!t.w.entities.some(e => e.tags.contains('apu_man')), 'the quartermaster goes')
    clean(t)
  },
  depot() {
    const t = front()
    const him = () => t.w.entities.filter(e => e.tags.contains('apu_man'))
    assert.strictEqual(him().length, 1, 'one quartermaster')
    assert(/insertion":"dune:atreides\/courier/.test(him()[0].summoned))
    use(t, restart(t.w, FILES, NAMES, extra(t.w)))
    wait(t, 12)
    assert.strictEqual(him().length, 1, 'still one after a restart')
    // from the hand
    const click = item => {
      let stopped = false
      const e = { player: t.a, server: t.s, target: him()[0], hand: 'MAIN_HAND', item, cancel() { stopped = true } }
      t.api.fire('ItemEvents.entityInteracted', e)
      assert(stopped, 'the trade window of a villager must not open')
    }
    const hand = { id: 'dune:wg_mortar', n: 6, getCount() { return this.n }, shrink(k) { this.n -= k } }
    click(hand)
    assert.deepStrictEqual([t.goods().mortar, hand.n], [4, 2], 'the rest stays in the hand')
    click(hand)
    assert.strictEqual(hand.n, 2)
    t.a.items['dune:wg_smoke'] = 3
    click({ id: 'minecraft:air' })
    assert(t.w.rows.some(r => r && r.clickEvent && r.clickEvent.value == '/dune_appuis give smoke'))
    t.g.apuGive(t.s, t.a, 'smoke', null)
    assert.deepStrictEqual([t.goods().smoke, t.a.items['dune:wg_smoke']], [3, 0])
    t.a.x += 100; t.a.items['dune:wg_smoke'] = 2; t.g.apuGive(t.s, t.a, 'smoke', null)
    assert.strictEqual(t.goods().smoke, 3, 'not from afar')
    t.a.x -= 100
    // from the barrel: only what the operation does not wait for
    const st = t.g.warGet(t.s)
    st.front.need = { water: 10 }; st.front.have = { water: 4 }
    t.g.warPut(t.s, st)
    const box = Object.values(t.w.blocks).filter(b => b.box)[0].box
    box.slots[0] = { id: WATER, n: 20 }; box.slots[1] = { id: 'minecraft:diamond', n: 3 }; box.slots[2] = { id: 'dune:wg_flare', n: 30 }
    wait(t, 6)
    const now = t.g.warGet(t.s).front.have.water, left = box.slots.filter(q => q && q.id == WATER).reduce((n, q) => n + q.n, 0)
    assert.strictEqual(now + left - 4 + t.goods().water, 20, 'no bottle is lost')
    assert(now + left >= 10, 'the operation has its own first')
    assert.strictEqual(t.goods().water, 14)
    assert.strictEqual(t.goods().flare, 8)
    assert.deepStrictEqual([box.slots[1].n, box.slots[2].n], [3, 22])
    clean(t)
  },
  battleRestart() { TESTS.battle(true) },
  battle(again) {
    const w = makeWorld(11), t = { w }
    w.data.dune_players = '2'
    use(t, boot(w, FILES, NAMES, extra(w)))
    const field = t.g.battlePlace(t.s)
    t.a = player(w, 'ann', field.x + 1, field.z); t.b = player(w, 'bob', field.x + 2, field.z)
    wire(w, t.api)
    t.g.apuSwitch(t.s, t.a, true)
    wait(t, 5)
    t.g.battleTest(t.s, t.a, 'open'); t.g.battleTest(t.s, t.a, 'fill')
    wait(t, 6)
    assert.strictEqual(w.entities.filter(e => e.tags.contains('apu_battle')).length, 1, 'the quartermaster of the great battle')
    t.g.battleAttack(t.s, t.a)
    wait(t, 31)
    const run = t.g.battleMem.run
    assert(run, 'the battle did not begin')
    const st = t.g.apuState(t.s)
    t.g.APU_KINDS.forEach(k => t.g.apuStore(st, k, 99))
    const aim = () => { t.g.battleMem.marks['id-ann'] = { x: Math.floor(t.a.x), z: Math.floor(t.a.z), at: t.g.battleMem.clock } }
    t.site = t.g.battleSite(t.s)
    t.goods = () => Object.assign({}, t.g.apuState(t.s).goods)
    t.a.x = t.site.x + t.site.dx * 60; t.a.z = t.site.z + t.site.dz * 60
    aim()
    t.g.apuCall(t.s, t.b, 'smoke')
    assert.strictEqual(told(t.b, 'apu.join'), 1, 'only those who fight')
    t.g.apuCall(t.s, t.a, 'smoke')
    assert.strictEqual(st.goods.smoke, 6, t.a.told.slice(-3).join())
    wait(t, 4)
    assert(run.b.sectors.some(s => s.smoke > 0), 'the figures of the battle know the smoke')
    wait(t, 12)
    aim()
    const before = hits(w)
    t.g.apuCall(t.s, t.a, 'mortar')
    wait(t, 12)
    assert(hits(w) >= before + 3, 'three shells')
    assert.strictEqual(t.g.battleMem.shells.filter(x => x.who == 'id-ann').length, 0)
    // a restart while one is on its way: this battle goes on, the shells do not
    wait(t, 60); aim()
    const had = st.goods.mortar
    t.g.apuCall(t.s, t.a, 'mortar')
    assert.strictEqual(st.goods.mortar, had - 1)
    if (again) {
      const shot = hits(w)
      while (w.tick % 20 != 5) w.tick++   // the battle is read again before the supports look: its second is at 10, theirs at 1
      use(t, restart(w, FILES, NAMES, extra(w)))
      wait(t, 14)
      assert(t.g.battleMem.run, 'the great battle goes on')
      assert.strictEqual(t.goods().mortar, had, 'given back once')
      assert.strictEqual(hits(w), shot, 'it does not land after a restart')
      clean(t)
      return
    }
    // ended while one is on its way
    wait(t, 70); aim()
    if (t.g.battleMem.run) {
      const n = st.goods.mortar
      t.g.apuCall(t.s, t.a, 'mortar')
      assert.strictEqual(st.goods.mortar, n - 1, t.a.told.slice(-2).join())
      t.g.battleTest(t.s, t.a, 'finish')
      wait(t, 4)
      assert.strictEqual(st.goods.mortar, n)
      clean(t)
    } else throw new Error('the battle ended too early for the test')
  }
}

const E = 'dune_appuis_engine.js', G = 'dune_appuis.js'
const DEFECTS = [
  [E, "if (st.ask) return 'busy'", '', 'two calls at once'],
  [E, 'st.goods[q.kind] -= A.per', '', 'a support that costs nothing'],
  [E, 'Math.min(apuWhole(n), apuRoom(st, kind))', 'apuWhole(n)', 'a reserve without a limit'],
  [E, "if (apuLeft(st, q.kind, now) > 0) return 'wait'", '', 'no wait'],
  [E, 'now < a.due &&', 'false &&', 'no delay'],
  [E, "const a = st.ask\n  if (!a) return ''\n  st.ask = null", "const a = st.ask\n  if (!a) return ''", 'given back again and again'],
  [E, 'st.spent.goods[a.kind] = Math.max(0, st.spent.goods[a.kind] - APU[a.kind].per)', 'st.spent.goods[a.kind] += 0', 'given back twice by the rewind'],
  [G, 'if (apuMem.fresh) { apuMem.fresh = false; apuCancel(s, st) }', 'apuMem.fresh = false', 'lands after a restart'],
  [G, 'if (st.ask && (!field || st.ask.key != field.key || !apuOn(s))) apuCancel(s, st)', '', 'lands after the battle'],
  [G, "if (!on) apuCancel(s, apuState(s))", "if (!on) apuState(s).ask = null", 'closed: the goods are lost'],
  [G, 'if (!apuOn(s)) { p.tell(TR(\'apu.closed\').color(\'gray\')); return }\n  const st = apuState(s), field', 'const st = apuState(s), field', 'open though closed'],
  [G, 'Math.max(0, count[kind] - apuKept(s, w, APU[kind].item, count[kind]))', 'count[kind]', 'it takes what the operation waits for'],
  [G, 'left -= apuStore(st, kind, n)', 'left -= n', 'goods lost at the barrel'],
  ['dune_wargoods.js', ' && apuBlinds(en)', '', 'the war goods lift the smoke of a support'],
  [G, 'm.blind = inside', 'm.blind = []', 'enemies blind for ever'],
  [G, "there.length) return\n", "false) return\n", 'a quartermaster every five seconds'],
  [G, "  e.cancel()\n", "", 'the trade window opens'],
  [G, "if (field.ids.indexOf(frontId(p)) < 0) {", "if (false) {", 'one who does not fight calls'],
  [G, 'else apuMem.shells.push({ at: to, t: i })', '', 'a mortar without shells'],
  ['dune_front.js', "if (typeof apuForget == 'function') apuForget(s)", '', 'an operation begun again gives nothing back'],
  ['dune_battle_engine.js', 'let left = Math.min(n, b.lost)', 'let left = n', 'more wounded than have fallen']
]
const readFile = fs.readFileSync
const all = () => Object.keys(TESTS).forEach(k => TESTS[k]())
if (process.argv[2]) TESTS[process.argv[2]]()
else {
  Object.keys(TESTS).forEach(k => { TESTS[k](); console.log('ok   ' + k) })
  let missed = 0
  DEFECTS.forEach(d => {
    let put = false
    fs.readFileSync = function (f) {
      const text = readFile.apply(fs, arguments)
      if (typeof text != 'string' || !String(f).replace(/\\/g, '/').endsWith('/' + d[0])) return text
      const clean = text.replace(/\r/g, '')
      assert(clean.split(d[1]).length == 2, 'defect not placed: ' + d[3])
      put = true
      return clean.replace(d[1], () => d[2])
    }
    let seen = false
    try { all() } catch (e) { if (/defect not placed/.test(e.message)) { fs.readFileSync = readFile; throw e } seen = true }
    fs.readFileSync = readFile
    if (!seen || !put) { missed++; console.log('NOT SEEN: ' + d[3]) }
  })
  console.log(`${DEFECTS.length - missed} of ${DEFECTS.length} defects seen`)
  if (missed) process.exit(1)
}
