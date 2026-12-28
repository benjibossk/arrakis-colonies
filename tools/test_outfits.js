// The costumes of the late eras: every piece exists, is drawn, is named in every language and can be bought, but only after a mission
// where the troop is met, and never protects better than leather: node tools/test_outfits.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const root = path.join(__dirname, '..'), kube = path.join(root, 'server', 'kubejs')
const src = (...p) => fs.readFileSync(path.join(kube, ...p), 'utf8').replace(/\r/g, '')
const relief = path.join(root, 'mods-src/dune-pillards/src/main/resources/assets/dune_pillards')
const PIECES = ['helmet', 'chestplate', 'leggings', 'boots'], LEATHER = [1, 3, 2, 1]

const armour = vm.runInNewContext(src('startup_scripts', 'dune_armures.js').split('StartupEvents')[0] + ';DUNE_ARMURES')
const code = src('server_scripts', 'dune_factions.js'), from = code.indexOf('const ERA_OUTFITS'), to = code.indexOf('// Offers of each faction')
const { ERA_OUTFITS, eraOutfits } = vm.runInNewContext(code.slice(from, to) + ';({ ERA_OUTFITS, eraOutfits })')
const story = ['c6', 'c7', 'c8'].map(c => src('server_scripts', `dune_story_${c}.js`)).join('\n')
const java = fs.readFileSync(path.join(root, 'mods-src/dune-pillards/src/main/java/fr/dune/pillards/TenueJoueur.java'), 'utf8')

// text of one mission, with the lists of troops (E4_..., E5_...) replaced by their content
const lists = {}
;(story.match(/E[456]_[A-Z]+ = \[[^\]]*\]/g) || []).forEach(l => { lists[l.split(' = ')[0]] = l.split(' = ')[1] })
function mission(id) {
  const at = story.indexOf(`\n  ${id}: {\n    era`)
  assert(at >= 0, 'no mission ' + id)
  return story.slice(at, story.indexOf('\n  }', at)).replace(/E[456]_[A-Z]+/g, n => lists[n] || n)
}

const jobs = Object.keys(ERA_OUTFITS), langs = fs.readdirSync(path.join(kube, 'assets/dune_peuples/lang'))
assert.strictEqual(jobs.length, 12)
assert.strictEqual(langs.length, 11)
jobs.forEach(job => {
  const a = armour[job], o = ERA_OUTFITS[job]
  assert(a, 'no armour ' + job)
  a.defense.forEach((d, i) => assert(d <= LEATHER[i], job + ' protects more than leather'))
  assert(!a.tough && !a.kb, job + ' has a combat bonus')
  assert(new RegExp(`[|"]${job}[|)]`).test(java), job + ' is not drawn in volume by TenueJoueur.java')
  const j = JSON.parse(fs.readFileSync(path.join(relief, 'relief', `tenue_${job}.json`), 'utf8'))
  PIECES.forEach(p => {
    assert(j.parts.some(q => q.slot == p && !q.shell), `${job} ${p}: nothing in volume`)
    assert(fs.existsSync(path.join(kube, 'assets/dune/textures/item', `${job}_${p}.png`)), `no icon ${job}_${p}`)
    langs.forEach(l => assert(JSON.parse(src('assets/dune_peuples/lang', l))[`item.dune.${job}_${p}`], `${l}: no name ${job}_${p}`))
  })
  ;[1, 2].forEach(n => assert(fs.existsSync(path.join(kube, 'assets/dune/textures/models/armor', `${job}_layer_${n}.png`))))
  o.after.forEach(id => {
    assert(mission(id).includes('@' + job), `${id}: ${job} is not met there`)
    const sold = eraOutfits(o.by, { [id]: true }).filter(x => x[0].startsWith(`dune:${job}_`))
    assert.strictEqual(sold.length, 4)
    sold.forEach(x => assert(x[1] > 0 && x[1] <= 64, 'a price is one stack at most'))
  })
})
;['atreides', 'harkonnen', 'corrino', 'fremen', 'smugglers', 'bene_gesserit'].forEach(f => assert.strictEqual(eraOutfits(f, {}).length, 0))
// the two uniforms of the Emperor's own worlds: the palace dress is sold by the Corrino caravan alone, and only from 50 of standing
const shop = (f, rep) => {
  const g = { TO: k => ({ color() { return this } }), getRep: () => rep, housePrice: () => 1, WAR_PRICES: { calm: { sell: 1, buy: 1 } }, warGet: () => ({}), warMarket: () => ({ state: 'calm' }), opsLoad: () => ({ done: {} }) }
  const text = code.slice(from, code.indexOf('// Worlds a faction'))
  return vm.runInNewContext(text + ';offers', g)(f, { server: {} })
}
const court = t => PIECES.filter(p => t.includes(`"dune:kaitain_${p}"`)).length
assert.strictEqual(court(shop('corrino', 50)), 4, 'the palace dress is not sold')
assert.strictEqual(court(shop('corrino', 49)), 0, 'the palace dress is sold too early')
;['atreides', 'harkonnen', 'fremen', 'smugglers', 'bene_gesserit'].forEach(f => assert.strictEqual(court(shop(f, 100)), 0, f + ' sells the palace dress'))
;['kaitain', 'salusa'].forEach(job => PIECES.forEach(p => assert(armour[job] && fs.existsSync(path.join(kube, 'assets/dune/textures/item', `${job}_${p}.png`)), `${job}_${p}`)))
console.log('late era costumes ok:', jobs.length, 'sets,', jobs.length * 4, 'pieces')
