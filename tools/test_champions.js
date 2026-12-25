// Rules of the six champions (dune_champions_engine.js): each has one answer that works, and a reward is never paid twice.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const ctx = vm.createContext({})
vm.runInContext(fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_champions_engine.js'), 'utf8') +
  ';this.api={CHAMPIONS,CHAMP,champRow,champNew,champTurn,champTakes,champBook,champWait,champReward,champAsk,champFree,champTurnOf,champTook}', ctx)
const E = ctx.api
let failed = 0
const test = (name, fn) => { try { fn() } catch (err) { failed++; console.log('FAIL ' + name + ': ' + err.message) } }
const me = (x, crouch) => ({ id: 'a', x: x || 0, y: 64, z: 0, crouch: !!crouch })
const same = (a, b) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b))
// plays a fight: act(now, f) -> { people, foes }, returns everything that happened
const play = (k, ids, ticks, look) => {
  const f = E.champNew(k, ids, 0), seen = []
  for (let t = 5; t <= ticks; t += 5) { const v = look(t, f); E.champTurn(f, t, v.people, v.foes, 0).forEach(o => seen.push(Object.assign({ t }, o))) }
  return { f, seen, all: what => seen.filter(o => o.do == what) }
}
const still = f => f.foes.map(o => ({ x: 0, y: 64, z: 0, hp: o.hp }))

test('more fighters, a harder champion, never a harder share for each', () => {
  let last = 0
  ;[1, 2, 4, 8].forEach(n => { const r = E.champRow(n); assert.ok(r[1] > last && r[1] / n <= 150); last = r[1] })
  assert.strictEqual(E.champRow(3)[0], 2); assert.strictEqual(E.champRow(30)[0], 8)
  same(E.champNew('corrino', ['a'], 0).foes.length, 2)
})
test('the worm strikes who stays, and stuns the sandrider lured into the mark', () => {
  const stay = play('fremen', ['a'], 170, (t, f) => ({ people: [me()], foes: still(f) }))
  same(stay.all('mark').length, 1); same(stay.all('strike')[0].hits, ['a'])
  same(stay.all('strike')[0].t - stay.all('mark')[0].t, 60)
  const lure = play('fremen', ['a'], 170, (t, f) => ({ people: [me(f.mark && t > f.mark.t - 20 ? 8 : 0)], foes: still(f) }))
  same(lure.all('strike')[0].hits, []); assert.ok(lure.all('strike')[0].foe && lure.all('strike')[0].lose == 18)
  same(E.champTakes(lure.f, 175), 1); same(E.champTakes(lure.f, 5), 1); same(E.champTakes(lure.f, 9000), E.CHAMP.worm.hard)
})
test('the Voice spares who kneels', () => {
  const up = play('bene_gesserit', ['a'], 160, (t, f) => ({ people: [me()], foes: still(f) })), down = play('bene_gesserit', ['a'], 160, (t, f) => ({ people: [me(0, true)], foes: still(f) }))
  same(up.all('voice')[0].hits, ['a']); same(down.all('voice')[0].hits, [])
  same(up.all('voice')[0].t - up.all('kneel')[0].t, 50)
})
test('mines: never more than five, two seconds to leave, one harm for each', () => {
  const stay = play('smugglers', ['a'], 145, (t, f) => ({ people: [me()], foes: still(f) }))
  same(stay.all('blast').length, 1); same(stay.all('blast')[0].t - stay.all('mine')[0].t, 40)
  const run = play('smugglers', ['a'], 3000, (t, f) => { assert.ok(f.mines.length <= 5); return { people: [me(t)], foes: still(f) } })
  same(run.all('blast').length, 0)
})
test('the pair: the fallen one rises after fifteen seconds, both down together is the victory', () => {
  const slow = play('corrino', ['a'], 420, (t, f) => ({ people: [me()], foes: [{ x: 0, y: 64, z: 0, hp: t == 100 ? 0 : f.foes[0].hp }, { x: 0, y: 64, z: 0, hp: 90 }] }))
  same(slow.all('rise').map(o => [o.t, o.hp]), [[400, 45]])
  const quick = play('corrino', ['a'], 380, (t, f) => ({ people: [me()], foes: [{ x: 0, y: 64, z: 0, hp: t >= 100 ? 0 : 90 }, { x: 0, y: 64, z: 0, hp: t >= 380 ? 0 : 90 }] }))
  same(quick.all('won').length, 1)
})
test('nobody left for ten seconds, or eight minutes: lost', () => {
  const none = play('atreides', ['a'], 205, (t, f) => ({ people: [], foes: still(f) }))
  same(none.all('lost').map(o => [o.t, o.why]), [[205, 'gone']])
  const long = play('atreides', ['a'], 9605, (t, f) => ({ people: [me()], foes: still(f) }))
  same(long.all('lost').map(o => o.why), ['time'])
})
test('the line: first refused, first served, and a turn not taken is lost', () => {
  const line = { ids: [], until: 0 }, all = ['a', 'b', 'c']
  same(E.champTurnOf(line, 'a', all, 0), true); same(E.champFree(line, all, 0), null)
  ;['b', 'c', 'b'].forEach(id => E.champAsk(line, id)); same(line.ids, ['b', 'c'])
  same(E.champFree(line, all, 100), 'b')
  same(['a', 'c', 'b'].map(id => E.champTurnOf(line, id, all, 200)), [false, false, true])
  E.champTook(line, 'b'); same(line, { ids: ['c'], until: 0 })
  same(E.champFree(line, all, 5000), 'c'); same(E.champTurnOf(line, 'a', all, 5000 + E.CHAMP.turn - 1), false)
  same(E.champTurnOf(line, 'a', all, 5000 + E.CHAMP.turn), true); same(line, { ids: [], until: 0 })
  E.champAsk(line, 'b'); same(E.champFree(line, ['a'], 9000), null)   // gone before the end of the fight
  E.champAsk(line, 'b'); E.champFree(line, all, 9000); same(E.champTurnOf(line, 'a', ['a'], 9001), true)
})
test('rewards: who struck, once in five days, one fragment for a team, one trophy for ever', () => {
  const st = E.champBook({}), f = E.champNew('atreides', ['a', 'b', 'c', 'd'], 0), team = id => ({ a: ['a', 'b'], b: ['a', 'b'], c: ['c'], d: ['d'] })[id]
  f.blows = { a: true, b: true, c: true }
  E.champReward(st, f, 10, team); E.champReward(st, f, 14, team)
  same(st.o, { a: [{ k: 'atreides', trophy: true, plan: true }], b: [{ k: 'atreides', trophy: true, plan: false }], c: [{ k: 'atreides', trophy: true, plan: true }] })
  same([E.champWait(st, 'a', 'atreides', 14), E.champWait(st, 'a', 'atreides', 15), E.champWait(st, 'a', 'corrino', 10)], [1, 0, 0])
  E.champReward(st, f, 15, team)
  same(st.o.a[1], { k: 'atreides', trophy: false, plan: true })
})
test('the six champions earn less in a day than one smuggler contract', () => {
  const day = Object.keys(E.CHAMPIONS).length * (E.CHAMP.solari + E.CHAMP.plain) / E.CHAMP.days
  assert.ok(day <= 240, String(day))
})
console.log(failed ? failed + ' failure(s)' : 'champions: all good')
process.exit(failed ? 1 : 0)
