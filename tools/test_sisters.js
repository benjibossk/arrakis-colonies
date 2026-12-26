// Three sisters hold a court: who wins then, how a House is warned and fights back. node tools/test_sisters.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const src = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_war_engine.js'), 'utf8')
const ctx = vm.createContext({ Math, Object, JSON })
vm.runInContext(src + ';this.api={warNew,warTurn,warSeeded,warTriumph,warOrder,warObey,warHeld,warCourts,WAR_KEYS,WAR_AFTER,WAR_SISTERS,WAR_PAY}', ctx)
const W = ctx.api
const at = (h, sisters) => { const st = W.warNew(); st.agents[h] = sisters; st.aim[h] = 100; return st }

// two sisters: the House wins for itself; three: the victory is the Sisterhood's
let st = at('atreides', 2)
assert.strictEqual(W.warTriumph(st, 'atreides'), 'atreides')
assert.strictEqual(st.ruler, 'atreides')
st = at('atreides', 3)
assert.strictEqual(W.warTriumph(st, 'atreides'), 'bene_gesserit')
assert.strictEqual(st.ruler, 'bene_gesserit')
assert.strictEqual(st.aim.bene_gesserit, W.WAR_AFTER)
assert.strictEqual(st.aim.atreides, W.WAR_AFTER) // its reach is spent
assert.strictEqual(st.agents.atreides, 1)
// the Sisterhood still wins by its own gauge
st = at('bene_gesserit', 0)
assert.strictEqual(W.warTriumph(st, 'bene_gesserit'), 'bene_gesserit')

// from two sisters on, the order of the day of the House sends one away, at any roll
for (const roll of [0.1, 0.4, 0.6, 0.9]) {
  const o = W.warOrder(at('harkonnen', 2), 'harkonnen', () => roll)
  assert.strictEqual(o.kind, 'unveil')
  assert(o.n <= W.WAR_PAY, 'sending a sister away costs more than the order pays')
  assert.notStrictEqual(W.warOrder(at('harkonnen', 1), 'harkonnen', () => roll).kind, 'unveil')
}
st = at('harkonnen', 3)
W.warObey(st, 'harkonnen', W.warOrder(st, 'harkonnen', () => 0.1), 1)
assert.strictEqual(st.agents.harkonnen, 2)
assert(!W.warHeld(st, 'harkonnen'))

// no sister is ever sent to a court that has three
st = W.warNew()
W.WAR_KEYS.filter(h => h != 'bene_gesserit' && h != 'fremen').forEach(h => { st.agents[h] = 3 })
for (let i = 0; i < 100; i++) {
  const o = W.warOrder(st, 'bene_gesserit', W.warSeeded(i * 7919 + 1))
  if (o.kind == 'sister') assert.strictEqual(o.foe, 'fremen')
}
st.agents.fremen = 3
for (let i = 0; i < 100; i++) assert.notStrictEqual(W.warOrder(st, 'bene_gesserit', W.warSeeded(i * 7919 + 1)).kind, 'sister')
for (let g = 1; g <= 50; g++) {
  const s = W.warNew(), rnd = W.warSeeded(g * 7919)
  for (let d = 0; d < 300; d++) {
    const w = W.warTurn(s, rnd)
    W.WAR_KEYS.forEach(h => assert(s.agents[h] >= 0 && s.agents[h] <= W.WAR_SISTERS))
    if (w) W.warTriumph(s, w)
  }
}
// a House held in the morning that reaches its aim that day: the sisters are found out too late
let crowned = 0, unmasked = 0
for (let g = 1; g <= 400; g++) {
  const s = at('harkonnen', 3)
  s.aim.harkonnen = 99.9
  W.WAR_KEYS.forEach(h => { if (h != 'harkonnen') s.aim[h] = 0 })
  const winner = W.warTurn(s, W.warSeeded(g * 7919))
  if (winner == 'harkonnen') { crowned++; assert.strictEqual(W.warTriumph(s, winner), 'bene_gesserit', 'seed ' + g) }
  else if (s.agents.harkonnen < 3) unmasked++   // nobody wins: she is unmasked as before
}
assert(crowned > 100 && unmasked > 0)
console.log('sisters: ok')
