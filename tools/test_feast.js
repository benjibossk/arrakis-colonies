// The feast of the sietch and its shared water (dune_agony.js): node tools/test_feast.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const kube = path.join(__dirname, '..', 'server', 'kubejs'), src = (...p) => fs.readFileSync(path.join(kube, ...p), 'utf8')
const code = src('server_scripts', 'dune_agony.js'), take = name => { const m = new RegExp(`^function ${name}\\([\\s\\S]*?^}`, 'm').exec(code); assert(m, name); return m[0] }
const lang = JSON.parse(src('assets', 'dune', 'lang', 'en_us.json'))
let later = [], era = 1
const man = (username, d, alive) => { const o = { username, d, told: [], fx: [], level: { dimension: 'dune:arrakis', spawnParticles() {} }, x: 0, y: 0, z: 0, distanceToSqr: () => d * d, isAlive: () => alive != false,
  potionEffects: { add: id => o.fx.push(id) }, tell: t => o.told.push(t.key), persistentData: { flags: {}, getBoolean: k => !!o.persistentData.flags[k], putBoolean: (k, v) => { o.persistentData.flags[k] = v } } }; return o }
const s = { players: [], scheduleInTicks: (n, f) => later.push(f) }
const box = vm.createContext({ AGONY: { feast: 16, range: 32 }, agonyDone: () => true, dvCount: () => 99, dvTake() {}, smugNear: () => true, addRep() {}, getFaction: () => 'atreides', soundAt() {}, eraLoad: () => ({ era }), TR: key => { const t = { key, color: () => t }; return t } })
vm.runInContext(take('agonyVision') + '\n' + take('agonyFeast'), box)
for (era = 1; era <= 6; era++) {
  const host = man('Ann', 0), near = man('Bob', 10), far = man('Cy', 60), dead = man('Di', 5, false), gone = man('Ed', 5)
  s.players = [host, near, far, dead, gone]; later = []
  box.agonyFeast(s, host)
  s.players = s.players.filter(p => p != gone)          // leaves before the cup reaches them
  later.forEach(f => f())
  for (const p of [host, near]) { assert.deepStrictEqual(p.told, ['agony.feast', 'agony.shared', 'agony.vision.' + era]); assert(p.fx.includes('minecraft:darkness')) }
  assert.strictEqual(far.told.length, 0); for (const p of [dead, gone]) assert.deepStrictEqual(p.told, ['agony.feast'])
  assert(lang['dune.agony.vision.' + era] && lang['dune.agony.shared'])
}
console.log('feast: everyone there sees once, one vision for each of the six eras')
