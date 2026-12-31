// The great rally of the villages (dune_rally_engine.js, dune_rally.js): node tools/test_rally.js
// 1. the rules: who may ask, what a role gives, what it costs  2. the texts and the guide say the numbers of the game
// 3. the other parts of the game really ask the rally  4. injected defects: each must be seen (SHOW=1 prints by which check)
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts'), read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const ASSETS = path.join(__dirname, '../server/kubejs/assets/dune')

function engine(defect) {
  let src = read('dune_rally_engine.js')
  if (defect) { const was = src; src = defect(src); assert(src != was, 'the defect changes something') }
  const c = vm.createContext({ console })
  vm.runInContext(src + '\n;this.R = { RLY, RLY_ROLES, rlyRoles, rlyRead, rlyRole, rlyRefuse, rlySoon, rlyChoose, rlyCount, rlyStep, rlyDry, rlyOwed, rlyTake, rlyMen, rlyRest, rlyGreenAt }', c)
  return c.R
}
const goods = list => list.map(g => g.join(' ')).join()
const world = (o) => Object.assign({ dim: 'dune:arrakis', x: 0, z: 0, chief: '', team: ['a', 'b'], sum: id => ({ a: 30, b: 10, c: 39, d: 40, e: 90 })[id] || 0, day: 10 }, o)

function rules(R) {
  let st = R.rlyRead('')
  assert.strictEqual(JSON.stringify(st), '{"open":false,"v":{},"told":{}}', 'a new world: closed and empty')
  assert.strictEqual(R.rlyRead('{broken').open, false, 'a broken state is an empty one')
  assert.strictEqual(R.rlyRead('{"open":true}').open, true, 'the state is read')
  // who may ask
  const no = (role, o) => R.rlyRefuse(st, 'k', role, world(o))
  assert.strictEqual(no('spice'), '', 'a team of 30 and 10 may ask')
  assert.strictEqual(no('spice', { team: ['c'] }), 'trust', '39 is not enough')
  assert.strictEqual(no('fields'), 'place', 'no field in the sand')
  assert.strictEqual(no('spice', { dim: 'dune:caladan' }), 'place', 'no spice on Caladan')
  assert.strictEqual(no('fields', { dim: 'dune:caladan' }), '', 'fields on Caladan')
  assert.strictEqual(no('war', { dim: 'dune:caladan' }), '', 'war everywhere')
  assert.strictEqual(no('war', { chief: 'z', team: ['e'] }), 'chief', 'the chief is of another team')
  assert.strictEqual(no('war', { chief: 'c', team: ['c'] }), '', 'a chief needs no trust')
  // a role is kept a while, and by those who are better liked
  R.rlyChoose(st, 'k', 'spice', world({ x: 10.4, z: -3.6 }))
  assert.strictEqual(R.rlyRole(st, 'k'), 'spice', 'the role is kept')
  assert.strictEqual([st.v.k.x, st.v.k.z].join(), '10,-4', 'the place is kept, rounded')
  assert.strictEqual(no('spice', { day: 20 }), 'same', 'twice the same role')
  assert.strictEqual(no('war', { day: 12 }), 'soon', 'two days later')
  assert.strictEqual(R.rlySoon(st, 'k', 12), 1, 'one day left')
  assert.strictEqual(no('war', { day: 13 }), '', 'three days later')
  assert.strictEqual(no('war', { day: 20, team: ['d'] }), 'others', 'as well liked as those who chose: they keep it')
  assert.strictEqual(no('war', { day: 20, team: ['e'] }), '', 'better liked: they choose')
  assert.strictEqual(no('war', { day: 20, team: ['b', 'c'] }), '', 'a teammate of those who chose is one of them')
  // the goods of a day of work
  const owed = (day, step, team) => goods(R.rlyOwed(st, 'k', team || ['a', 'b'], day, step || 0))
  assert.strictEqual(owed(10), '', 'nothing on the day of the choice')
  assert.strictEqual(owed(11), 'dunemm:spice 10', 'one day')
  assert.strictEqual(owed(13), 'dunemm:spice 30', 'three days')
  assert.strictEqual(owed(50), 'dunemm:spice 30', 'never more than three days')
  assert.strictEqual(owed(11, 2), 'dunemm:spice 12', 'more at the second step')
  assert.strictEqual(goods(R.rlyTake(st, 'k', ['a', 'b'], 12, 0)), 'dunemm:spice 20', 'taken')
  assert.strictEqual(owed(12), '', 'not twice in a day')
  assert.strictEqual(owed(12, 0, ['b', 'z']), '', 'nor by a teammate')
  assert.strictEqual(owed(12, 0, ['z']), 'dunemm:spice 20', 'another team has its own part')
  assert.strictEqual(owed(13), 'dunemm:spice 10', 'the next day')
  assert.strictEqual(goods(R.rlyOwed(st, 'nowhere', ['a'], 99, 0)), '', 'a village without a role owes nothing')
  // the green desert costs spice
  const green = (k, x, dim) => R.rlyChoose(st, k, 'green', world({ x: x, dim: dim || 'dune:arrakis' }))
  green('far', 1600)
  green('other', 100, 'dune:caladan')
  assert.strictEqual(R.rlyDry(st, 'k'), 1, 'far, or on another world: nothing changes')
  green('g1', 1400)
  assert.strictEqual(R.rlyDry(st, 'k'), 0.75, 'a green village nearby')
  assert.strictEqual(owed(13), 'dunemm:spice 8', 'less spice')
  ;['g2', 'g3', 'g4', 'g5'].forEach(k => green(k, 500))
  assert.strictEqual(R.rlyDry(st, 'k'), 0.25, 'never the last quarter')
  assert.strictEqual(goods(R.rlyOwed(st, 'g1', ['a'], 12, 0)), 'dune:literjon 4,dunemm:mesquite_sapling 2', 'water and saplings are not dried')
  assert.strictEqual([R.rlyGreenAt(st, 1400, 150), R.rlyGreenAt(st, 1400, 170), R.rlyGreenAt(st, -300, 0)].join(), '1,0,0', 'greener around a green village only')
  // soldiers
  R.rlyChoose(st, 'w', 'war', world())
  assert.strictEqual([R.rlyMen(st, 'k', 8, 0), R.rlyMen(st, 'w', 8, 0), R.rlyMen(st, 'none', 8, 3), R.rlyMen(st, 'w', 8, 3)].join(), '4,12,8,15', 'spice sends fewer, war more, the steps add')
  assert.strictEqual([R.rlyMen(st, 'k', 4, 0), R.rlyMen(st, 'w', 0, 3)].join(), '2,0', 'two at least, and nobody from a village that sends nobody')
  assert.strictEqual([R.rlyRest(st, 'w'), R.rlyRest(st, 'k'), R.rlyRest(st, 'none')].join(), '1,0,0', 'war rests less')
  // the steps
  assert.strictEqual(R.rlyCount(st, ['k', 'w', 'none']), 2, 'a village without a role is not counted')
  assert.strictEqual([0, 2, 3, 5, 6, 8, 9, 30].map(R.rlyStep).join(), '0,0,1,1,2,2,3,3', 'the steps')
  // every role costs something: no role is better than all the others
  Object.keys(R.RLY_ROLES).forEach(r => { const o = R.RLY_ROLES[r]; assert(o.goods.length > 0 != o.men > 0, r + ': goods or soldiers, never both') })
}
rules(engine())

// ---------- the texts ----------
const R = engine(), langs = fs.readdirSync(path.join(ASSETS, 'lang')).filter(f => f.endsWith('.json'))
assert.strictEqual(langs.length, 11)
const used = ['title', 'how', 'count', 'full', 'line', 'line_ready', 'more', 'now', 'ask', 'b.take', 'chosen', 'took', 'on', 'off', 'role.none']
Object.keys(R.RLY_ROLES).forEach(r => used.push('role.' + r, 'does.' + r, 'b.' + r))
R.RLY.steps.forEach((n, i) => used.push('step.' + (i + 1)))
;['closed', 'place', 'chief', 'trust', 'same', 'others', 'soon', 'nothing'].forEach(w => used.push('no.' + w))
const count = t => (t.match(/%s/g) || []).length
const en = JSON.parse(fs.readFileSync(path.join(ASSETS, 'lang/en_us.json'), 'utf8'))
langs.forEach(f => {
  const l = JSON.parse(fs.readFileSync(path.join(ASSETS, 'lang', f), 'utf8'))
  used.forEach(k => { assert(l['dune.rly.' + k], f + ': no text ' + k); assert.strictEqual(count(l['dune.rly.' + k]), count(en['dune.rly.' + k]), f + ' ' + k) })
  assert.strictEqual(Object.keys(l).filter(k => k.startsWith('dune.rly.')).length, used.length, f + ': texts nobody says')
})
const guide = path.join(ASSETS, 'patchouli_books/guide')
const want = [R.RLY.trust, R.RLY.change].concat(R.RLY.steps).join()
langs.forEach(f => {
  const page = JSON.parse(fs.readFileSync(path.join(guide, f.replace('.json', ''), 'entries/fremen.json'), 'utf8')).pages.find(p => p.anchor == 'rally')
  assert(page, f + ': no page of the rally')
  assert.strictEqual(page.text.match(/\$\(l\)\d+\$\(\)/g).map(m => m.replace(/\D/g, '')).join(), want, f + ': other numbers than the game')
})

// ---------- the game asks the rally ----------
const asks = { 'dune_villages.js': /rlyVillage\(/, 'dune_green.js': /rlyGreen\(/, 'dune_banners.js': /rlyCompany\([\s\S]*rlySooner\(/, 'dune_lots.js': /rally: \(s, q, on\) => rlySwitch\(/, 'dune_counsel.js': /\['dune_rally', 'rly\.title'/ }
Object.keys(asks).forEach(f => assert(asks[f].test(read(f)), f + ' does not ask the rally'))

// ---------- injected defects ----------
const defects = {
  'trust not asked': s => s.replace("if (!mine && have < RLY.trust) return 'trust'", ''),
  'a foreign chief ignored': s => s.replace("if (w.chief && !mine) return 'chief'", ''),
  'roles change every day': s => s.replace("w.day < e.day + RLY.change ? 'soon' : ''", "''"),
  'the first choice is lost at once': s => s.replace(">= have) return 'others'", "> have) return 'others'"),
  'goods without end': s => s.replace('Math.min(RLY.keep, Math.max(0, day - last))', 'Math.max(0, day - last)'),
  'a teammate takes again': s => s.replace('team.forEach(id => { st.v[k].took[id] = day })', 'st.v[k].took[team[0]] = day'),
  'green costs nothing': s => s.replace('Math.max(RLY.floor, 1 - RLY.less * green)', '1'),
  'green of another world': s => s.replace(' && g.dim == e.dim', ''),
  'spice villages dried to nothing': s => s.replace('Math.max(RLY.floor, 1 - RLY.less * green)', '1 - RLY.less * green'),
  'soldiers from nobody': s => s.replace('size && st.v[k] ?', 'st.v[k] ?'),
  'villages without a role counted': s => s.replace('trusted.filter(k => !!st.v[k]).length', 'trusted.length'),
  'spice everywhere': s => s.replace("dim == 'dune:arrakis' ?", 'true ?')
}
Object.keys(defects).forEach(name => {
  let seen = ''
  const bad = engine(defects[name])
  try { rules(bad) } catch (err) { seen = String(err.message).split('\n')[0] }
  assert(seen, 'defect not seen: ' + name)
  if (process.env.SHOW) console.log(name + ' -> ' + seen)
})
console.log('rally: ok, ' + Object.keys(defects).length + ' defects seen')
