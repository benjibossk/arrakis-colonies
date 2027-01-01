// The ladder of armour of a House: every step exists, protects better than the one below, is made from it, has a name in every
// language, an icon and a worn look: node tools/test_armour_tiers.js
// --no-art: without the pictures, while they are being drawn
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const root = path.join(__dirname, '..'), kube = path.join(root, 'server', 'kubejs'), art = !process.argv.includes('--no-art')
const src = (...p) => fs.readFileSync(path.join(kube, ...p), 'utf8').replace(/\r/g, '')
const PIECES = ['helmet', 'chestplate', 'leggings', 'boots'], STEPS = ['recruit', 'trooper', '', 'elite', 'champion']
const start = src('startup_scripts', 'dune_armures.js').split('StartupEvents')[0]
const read = s => vm.runInNewContext(s + ';({ A: DUNE_ARMURES, H: DUNE_TIER_HOUSES })')
const recipes = s => {
  const made = [], e = {
    shaped(out, rows, keys) { rows.forEach(r => assert.strictEqual(r.length, rows[0].length, out)); made.push({ out, rows, keys }); return { id() {} } },
    smithing(out, template, base, add) { made.push({ out, template, base, add }) }
  }
  vm.runInNewContext(s, { ServerEvents: { recipes: f => f(e) } })
  return made
}
const set = (h, t) => h + (t ? '_' + t : '')

function check(start, kitchen) {
  const { A, H } = read(start), made = recipes(kitchen)
  const grids = made.filter(r => r.rows).map(r => r.rows.map(l => l.split('').map(c => c == ' ' ? ' ' : r.keys[c]).join()).join('/'))
  assert.strictEqual(new Set(grids).size, grids.length, 'two recipes with the same grid')
  H.forEach(h => STEPS.forEach((t, i) => {
    const a = A[set(h, t)]
    assert(a, 'no ' + set(h, t))
    const sum = x => x.defense.reduce((n, d) => n + d, 0) + x.tough * 2 + x.kb * 10
    if (i) {
      const low = A[set(h, STEPS[i - 1])]
      assert(sum(a) > sum(low), set(h, t) + ' is no better than the step below')
      assert(a.defense.every((d, n) => d >= low.defense[n]), set(h, t) + ': a piece is worse than the step below')
      assert(a.dur > low.dur, set(h, t) + ' wears out sooner')
      PIECES.forEach(p => assert(made.some(r => r.out == `dune:${set(h, t)}_${p}` && JSON.stringify(r).includes(`"dune:${set(h, STEPS[i - 1])}_${p}"`)), set(h, t) + '_' + p + ' is not made from the step below'))
    } else PIECES.forEach(p => assert(made.some(r => r.out == `dune:${set(h, t)}_${p}`), 'no way to make ' + set(h, t) + '_' + p))
  }))
  return H
}

const kitchen = src('server_scripts', 'dune_recettes_armures.js'), H = check(start, kitchen)
const langs = fs.readdirSync(path.join(kube, 'assets/dune_peuples/lang'))
assert.strictEqual(langs.length, 11)
langs.forEach(l => {
  const d = JSON.parse(src('assets/dune_peuples/lang', l)), names = []
  H.forEach(h => STEPS.forEach(t => PIECES.forEach(p => { const n = d[`item.dune.${set(h, t)}_${p}`]; assert(n, `${l}: no name ${set(h, t)}_${p}`); names.push(n) })))
  assert.strictEqual(new Set(names).size, names.length, l + ': two pieces with one name')
})
if (art) {
  const relief = path.join(root, 'mods-src/dune-pillards/src/main/resources/assets/dune_pillards/relief')
  H.forEach(h => STEPS.forEach(t => {
    const j = JSON.parse(fs.readFileSync(path.join(relief, `tenue_${set(h, t)}.json`), 'utf8'))
    PIECES.forEach(p => {
      // the robe of a Sister comes down to the ground: her boots are only the cloth layer
      if (set(h, t) + p != 'bene_gesseritboots') assert(j.parts.some(q => q.slot == p && !q.shell), `${set(h, t)} ${p}: nothing in volume`)
      assert(fs.existsSync(path.join(kube, 'assets/dune/textures/item', `${set(h, t)}_${p}.png`)), `no icon ${set(h, t)}_${p}`)
    })
    ;[1, 2].forEach(n => assert(fs.existsSync(path.join(kube, 'assets/dune/textures/models/armor', `${set(h, t)}_layer_${n}.png`))))
  }))
}

// the check sees what it is for
const wrong = [
  [s => s.replace('defense: [2, 5, 4, 1], dur: 18', 'defense: [1, 2, 2, 1], dur: 18'), 0, 'trooper under the recruit'],
  [s => s.replace('dur: 40', 'dur: 20'), 0, 'champion wears out sooner'],
  [s => s.replace("at('elite'), 'dunemm:wormteeth'", "at(''), 'dunemm:wormteeth'"), 1, 'a step skipped'],
  [s => s.replace("X: at('recruit')", "X: 'minecraft:leather'"), 1, 'trooper made from nothing'],
  [s => s.replace("e.shaped(at('recruit')", "0 && e.shaped(at('recruit')"), 1, 'no recruit recipe']
]
let seen = 0
wrong.forEach(([change, which, name]) => {
  const a = which ? start : change(start), b = which ? change(kitchen) : kitchen
  assert(a != start || b != kitchen, name + ': nothing changed')
  let bad = false
  try { check(a, b) } catch (e) { bad = true }
  if (bad) seen++; else assert.fail('not seen: ' + name)
})
console.log('armour ladders ok:', H.length, 'Houses,', H.length * 20, 'pieces,', seen, 'defects seen', art ? '' : '(pictures not checked)')
