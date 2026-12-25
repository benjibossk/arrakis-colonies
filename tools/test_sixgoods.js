// The war goods in the five aims that are not an attack: what is asked, what it does, what it pays.
// The battles run on the false server of tools/test_sixfronts.js, once with the good and once without.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const { world, open } = require('./test_sixfronts.js')
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, 'server/kubejs/server_scripts', f), 'utf8')
const AIMS = ['hold', 'harvest', 'sabotage', 'ambush', 'evacuate'], NEVER = ['lens', 'cell', 'sights']
const ctx = vm.createContext({ Math, Object, JSON, Array, Number, String })
vm.runInContext(['dune_war_engine.js', 'dune_front_engine.js', 'dune_sixfronts_engine.js', 'dune_wargoods_engine.js', 'dune_colonywar_engine.js'].map(read).join(';\n') +
  ';this.api = { WAR_GOODS, WG_AIMS, WG_PER_FRONT, wgAsked, wgAsk, wgDraw, wgMend, wgSize, wgText, wgUseful, frontStart, frontNeed, frontPay, frontValue, frontClose, sixApply, sixTurn, FRONT_FOES, cwServes, CW_AIDS }', ctx)
const E = ctx.api, ids = Object.keys(E.WAR_GOODS), copy = o => JSON.parse(JSON.stringify(o))
const families = list => new Set(list.map(id => E.WAR_GOODS[id].family)).size
const start = (st, aim, foe, n, diff) => {
  E.frontStart(st, 'atreides', 'x', n, diff, true)
  return E.sixApply(st, { aim, foe, land: 'x', why: aim })
}

// ---------- the draw ----------
assert.deepStrictEqual(Object.keys(E.WG_AIMS).sort(), AIMS.slice().sort())
AIMS.forEach(aim => {
  Object.keys(E.WG_AIMS[aim]).forEach(id => assert(E.WAR_GOODS[id] && !NEVER.includes(id), aim + ' ' + id))
  Object.keys(E.FRONT_FOES).filter(h => h != 'atreides').forEach(foe => [1, 2, 4, 8].forEach(n => ['story', 'standard', 'harsh'].forEach(diff => {
    const st = { day: 1, own: { x: foe } }, twin = copy(st), count = {}
    for (let i = 0; i < 24; i++) {
      const f = start(st, aim, foe, n, diff), got = Array.from(E.wgAsked(f)), useful = ids.filter(id => E.wgUseful(f, id))
      assert.strictEqual(got.length, Math.min(E.WG_PER_FRONT, families(useful)), `${aim}: ${got}`)
      assert.strictEqual(families(got), got.length, `${aim}: two of a family, ${got}`)
      assert(got.every(id => useful.includes(id)), `${aim}: useless good in ${got}`)
      assert(Object.keys(f.need).every(k => f.need[k] >= 0 && f.have[k] >= 0), `${aim}: ${JSON.stringify(f)}`)
      assert(got.every(id => Number.isInteger(f.need['wg_' + id]) && f.need['wg_' + id] > 0))
      assert(got.length == 2 || aim != 'sabotage')
      assert.deepStrictEqual(copy(start(twin, aim, foe, n, diff)), copy(f), 'the same war gives the same goods')
      got.forEach(id => { count[id] = (count[id] || 0) + 1 })
      // the pay: one player brings everything the front needs, another every war good
      const full = Object.keys(f.need).filter(k => !k.startsWith('wg_')).reduce((s, k) => s + E.frontValue(k, f.need[k]), 0), bare = E.frontPay(f, { a: full }, [], 'won').a
      got.forEach(id => { f.have['wg_' + id] = f.need['wg_' + id] })
      const extra = got.reduce((s, id) => s + E.frontValue('wg_' + id, f.need['wg_' + id]), 0), paid = E.frontPay(f, { a: full, b: extra }, [], 'won')
      assert(Math.abs(paid.a - bare) <= 1, `${aim}: the baker is paid less, ${paid.a} for ${bare}`)
      // a mortar cannot be cut in pieces: up to nine tenths in the smallest ambush, never as much as the first needs
      assert(paid.b <= bare * 0.9 + 1, `${aim} ${n} ${diff}: ${got} pays ${paid.b} on top of ${bare}`)
    }
    ids.forEach(id => assert(!!count[id] == E.wgUseful(st.front, id), `${aim} against ${foe}: ${id} asked ${count[id] || 0} times`))
  })))
})
{ // an attack chosen among the six asks exactly what an attack always asked
  const a = { day: 1, own: { x: 'harkonnen' } }, b = copy(a)
  for (let i = 0; i < 10; i++) assert.deepStrictEqual(copy(start(a, 'attack', 'harkonnen', 2, 'standard').need), copy(E.frontStart(b, 'atreides', 'x', 2, 'standard').need))
}
{ // an older save: goods without a number (null once written), or without a use there, are drawn again; the rest is kept
  const st = { day: 1, own: { x: 'corrino' } }, f = start(st, 'sabotage', 'corrino', 1, 'standard')
  assert.strictEqual(E.wgMend(st), false, 'nothing to mend')
  E.wgAsked(f).forEach(id => { delete f.need['wg_' + id]; delete f.have['wg_' + id] })
  Object.assign(f.need, { wg_lens: null, wg_belt: null, wg_wire: null }); Object.assign(f.have, { wg_lens: 0, wg_belt: 0, wg_wire: 0, bread: 3 })
  assert.strictEqual(E.wgMend(st), true)
  assert(E.wgAsked(f).length == 2 && E.wgAsked(f).every(id => f.need['wg_' + id] > 0 && E.wgUseful(f, id)) && f.have.bread == 3)
  assert.strictEqual(E.wgMend(st), false, 'once')
  const old = { front: Object.assign(copy(f), { aim: undefined, need: { bread: 32, wg_lens: 8 }, have: { bread: 0, wg_lens: 2 } }) }
  assert(!E.wgMend(old) && old.front.have.wg_lens == 2, 'an operation without an aim is left alone')
}
{ // a harvest that becomes a defence keeps goods that serve it
  const st = { day: 1, own: { x: 'harkonnen' } }
  for (let i = 0; i < 12; i++) { const f = start(st, 'harvest', 'harkonnen', 1, 'standard'); E.sixTurn(st); assert(E.wgAsked(f).every(id => E.wgUseful(f, id)) && !E.wgMend(st)) }
}

// ---------- the colony ----------
Object.keys(E.CW_AIDS).forEach(aid => {
  assert(E.cwServes({}, aid) && E.cwServes({ aim: 'attack' }, aid))
  AIMS.forEach(aim => assert.strictEqual(E.cwServes({ aim }, aid), aid != 'works' && (aid != 'kitchen' || !['sabotage', 'ambush'].includes(aim)), aim + ' ' + aid))
})
{ // refused before anything is taken from the warehouse
  const body = read('dune_colonywar.js').split('function cwAid(')[1].split('\n}')[0]
  assert(body.indexOf('cwServes(') > 0 && body.indexOf('cwServes(') < body.indexOf('cwSend(') && body.indexOf('cwServes(') < body.indexOf('cwTake('))
}

// ---------- the battles ----------
// What the game was told during one battle, and what came out of it
function battle(aim, id, part, foe) {
  const w = world(aim, ['dune_wargoods_engine.js', 'dune_wargoods.js']), cmds = [], shots = [], run = w.s.runCommandSilent, back = []
  w.box.Math = Object.assign(Object.create(Math), { random: () => 0.5 })
  let revived = 0
  w.box.cwRevived = () => { revived++ }
  w.s.scheduleInTicks = (n, fn) => fn()
  w.s.runCommandSilent = c => {
    cmds.push(c.replace(/dfs\d+/g, 'dfs')) // the tag of the session is random
    const n = w.ents.length
    run(c)
    w.ents.slice(n).forEach(e => { e.uuid = 'e'; e.frontNoShot = v => { if (e.noShot !== v) shots.push(w.A.frontMem.bat.six.clock + ':' + v); e.noShot = v } })
  }
  const st = JSON.parse(w.s.war), f = st.front
  f.foe = foe || 'harkonnen'
  Object.keys(f.need).filter(k => k.startsWith('wg_')).forEach(k => { delete f.need[k]; delete f.have[k] })
  if (id) { f.need['wg_' + id] = Math.max(2, Math.round(E.WAR_GOODS[id].base * E.wgSize(f))); f.have['wg_' + id] = Math.round(f.need['wg_' + id] * part) }
  w.s.war = JSON.stringify(st)
  if (aim == 'harvest') w.tick(40)
  w.told.length = 0
  w.begin()
  w.tick(2)
  assert.strictEqual(w.A.frontMem.bat.gun, false, aim + ': there is no gun')
  const plan = w.run().plan, watch = []
  let r = w.run(), fell = false, live = 0, wave = 0, men = 0
  if (aim == 'harvest') { w.p.x = plan.rig.x + 17; w.p.z = plan.rig.z }
  if (aim == 'sabotage') { w.p.x = plan.camp.x - 20; w.p.z = plan.camp.z }
  if (aim == 'ambush') { const at = w.A.sixRoadAt(plan, 0); w.p.x = at.x + 20; w.p.z = at.z } // the escort of the fake server does not walk
  if (aim == 'sabotage' || aim == 'ambush') w.ents = w.ents.filter(e => !e.getTags().includes('dune_front_ours')) // they stayed at the depot, far away
  w.tick(aim == 'ambush' ? 170 : aim == 'sabotage' ? 60 : aim == 'evacuate' ? 230 : 420, () => {
    if (!w.run()) return
    live++
    r = w.run()
    wave = w.A.frontMem.bat.wave
    men = w.front().squads[0].men.length
    // two soldiers of the first squad are dead, once the first assault is there
    if (r.clock == 60 && !fell) { fell = true; const now = JSON.parse(w.s.war); now.front.squads[0].men.splice(0, 2); w.s.war = JSON.stringify(now); back.push(cmds.length) }
    watch.push(r.x.alert || r.x.notice || 0)
  })
  const out = { cmds: cmds.join('\n'), shots: shots.join(' '), watch: watch.join(' '), told: w.told.slice(), live, wave, men, revived, plan,
    late: cmds.slice(back[0] || 0) }
  assert(!/NaN|undefined|null/.test(out.cmds), `${aim} ${id}: ${cmds.find(c => /NaN|undefined|null/.test(c))}`)
  return out
}
const same = o => JSON.stringify([o.cmds, o.shots, o.watch, o.men])
AIMS.forEach(aim => {
  const none = battle(aim, null, 0), seen = {}
  assert.strictEqual(same(battle(aim, null, 0)), same(none), aim + ': two equal battles')
  assert(none.live > 50, `${aim}: the battle lasts, ${none.live}`)
  assert.strictEqual(none.wave, { hold: 3, harvest: 3, evacuate: 3, sabotage: 1, ambush: 1 }[aim], aim + ': waves ' + none.wave)
  Object.keys(E.WG_AIMS[aim]).forEach(id => {
    const all = battle(aim, id, 1), key = same(all)
    assert(key != same(none), `${aim}: ${id} changes nothing`)
    assert(!seen[key], `${aim}: ${id} does the same as ${seen[key]}`)
    seen[key] = id
    assert.strictEqual(all.told.filter(k => k == 'wg_used').length, 1, `${aim}: ${id} is announced once`)
    assert.strictEqual(same(battle(aim, id, 0)), same(none), `${aim}: ${id} acts when none was brought`)
    const times = re => (all.cmds.match(re) || []).length - (none.cmds.match(re) || []).length
    if (id == 'belt') assert.strictEqual(times(/minecraft:strength/g), 3, aim + ': belt, once an assault')
    if (id == 'sandbag') assert.strictEqual(times(/minecraft:resistance/g), 3)
    if (id == 'fuel') { // four burnt at most, once for each of its assaults
      const burnt = times(/minecraft:in_fire/g)
      assert(burnt > 0 && burnt <= 4 * none.wave, `${aim}: ${burnt} burnt`)
    }
    if (id == 'dressing') {
      assert.strictEqual(all.men, 3, aim + ': both came back')
      assert.strictEqual(all.revived, 2, aim + ': the colony knows')
      const p = all.plan.rig || { x: 0, z: 0 }, at = all.late.filter(c => /summon .*dune_front_ours/.test(c)).map(c => /summon \S+ (\S+) \S+ (\S+)/.exec(c).slice(1).map(Number))
      assert.strictEqual(at.length, 2)
      at.forEach(q => assert(Math.hypot(q[0] - p.x, q[1] - p.z) < 48 && (!all.plan.rig || Math.abs(q[0] - p.x) > 16 || Math.abs(q[1] - p.z) > 30), `${aim}: back at ${q}`))
    }
    if (id == 'smoke' && (aim == 'sabotage' || aim == 'ambush')) {
      const top = o => Math.max.apply(null, o.watch.split(' ').map(Number))
      assert(all.shots == none.shots && top(none) > 0 && all.watch.split(' ').reduce((s, v) => s + +v, 0) < none.watch.split(' ').reduce((s, v) => s + +v, 0), aim + ': noticed later')
    }
  })
  NEVER.forEach(id => assert.strictEqual(same(battle(aim, id, 1)), same(none), `${aim}: ${id} has nothing to do there and is not in the list`))
})

// ---------- texts ----------
const LANG = path.join(ROOT, 'pack/kubejs/assets/dune/lang'), langs = fs.readdirSync(LANG)
assert.strictEqual(langs.length, 11)
langs.forEach(l => {
  const t = JSON.parse(fs.readFileSync(path.join(LANG, l), 'utf8'))
  AIMS.forEach(aim => Object.keys(E.WG_AIMS[aim]).forEach(id => assert(t['dune.' + E.wgText({ aim }, id)], `${l}: ${E.wgText({ aim }, id)}`)))
  ;['wg_no_use', 'cw_no.aim'].forEach(k => assert(t['dune.' + k], `${l}: ${k}`))
})
console.log('war goods in the six fronts: ok')
