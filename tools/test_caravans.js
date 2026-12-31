// The wares of the caravans (config/dune-caravans.json, read by dune-pillards): node tools/test_caravans.js
// Every ware exists, nothing comes from a closed lot, and no trip between a caravan, a House and a contract makes solari.
const assert = require('assert'), fs = require('fs'), path = require('path')
const ROOT = path.join(__dirname, '..'), JS = path.join(ROOT, 'server/kubejs')
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8')
const wares = JSON.parse(read('server/config/dune-caravans.json'))
let failed = 0
const test = (name, fn) => { try { fn() } catch (err) { failed++; console.log('FAIL ' + name + ': ' + err.message) } }

// Chronicle Caravans 2.1.0: market x guild x town. The best a player can get, and the worst the caravan can ask.
const CHEAPEST = 0.75 * (1 - 0.18) * 0.8    // a glut, both haggling skills, a town full of stalls
const DEAREST = 1.5 * 1.25 / 0.8            // a shortage, the fair seller, a town
// spice at a House: 4 for 11 solari at the least (dune_war_engine.js); the best House price is 0.75 x 0.9 x 0.9
const SPICE = 11 / 4 * 0.75 * 0.9 * 0.9
const SOLD = ['goods', 'treasures', 'SUPPLIES', 'TREASURES']
const sold = SOLD.flatMap(l => wares[l].map(w => Object.assign({ list: l }, w)))
const cost = w => (w.solari + (w.with ? w.with_count * 11 / 4 : 0)) / (w.count || 1)

// git may write one of the two with Windows line ends
const lf = t => t.replace(/\r\n/g, '\n')
test('the pack ships the file of the server', () => assert.strictEqual(lf(read('pack/config/dune-caravans.json')), lf(read('server/config/dune-caravans.json'))))

test('a stall can be filled: 3 basics and 5 better wares, 2 supplies, 3 wants, treasures', () => {
  assert.deepStrictEqual(Object.keys(wares).sort(), SOLD.concat('wants').sort())
  assert.ok(wares.goods.filter(w => !w.level).length >= 3)
  assert.ok(wares.goods.filter(w => w.level).length >= 5)
  assert.ok(wares.SUPPLIES.length >= 2 && wares.wants.length >= 3 && wares.treasures.length >= 1 && wares.TREASURES.length >= 2)
})

test('counts and prices fit in a stack; a ware is in one list only', () => {
  const seen = {}
  sold.concat(wares.wants).forEach(w => {
    assert.ok(!seen[w.item], w.item + ' twice'); seen[w.item] = 1
    ;[w.solari, w.count || 1, w.with_count || 1].forEach(n => assert.ok(Number.isInteger(n) && n >= 1 && n <= 64, w.item + ' ' + n))
  })
})

test('every item of ours exists', () => {
  const dir = path.join(JS, 'startup_scripts')
  const made = fs.readdirSync(dir).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
  sold.concat(wares.wants).filter(w => w.item.startsWith('dune:')).forEach(w => {
    const id = w.item.slice(5)
    assert.ok(made.includes(`'${id}'`) || made.includes(`'dune:${id}'`), w.item)
  })
})

test('no ware of a planet of its own (gold, diamonds, shigawire, amethyst)', () => {
  sold.forEach(w => assert.ok(!/gold_ingot|raw_gold|diamond|shigawire|amethyst/.test(w.item), w.item))
})

test('goods of Caladan cost more here than on Caladan', () => {
  const crate = k => Number(read('server/kubejs/server_scripts/dune_trade_engine.js').match(new RegExp(k + ': \\{.*?cost: (\\d+)'))[1])
  const of = id => cost(sold.find(w => w.item == id))
  assert.ok(of('dune:wks_pundi_rice') > crate('rice') / 8)
  assert.ok(of('dune:wks_whale_fur') > crate('fur') / 4)
  assert.ok(of('dune:wks_fur_rug') > crate('fur'))
})

test('what a caravan buys is never cheaper at a House', () => {
  const offers = [...read('server/kubejs/server_scripts/dune_factions.js').matchAll(/\bo\((\d+), '([a-z_]+:[a-z_]+)', (\d+)/g)]
  assert.ok(offers.length > 40)
  wares.wants.forEach(w => offers.filter(o => o[2] == w.item).forEach(o => {
    assert.ok(w.solari * DEAREST / w.count < o[1] * SPICE / o[3], `${w.item}: bought ${w.solari * DEAREST / w.count}, sold ${o[1] * SPICE / o[3]}`)
  }))
})

test('the wants of one caravan stay a small income: under a contract', () => {
  const best = wares.wants.map(w => w.solari).sort((a, b) => b - a).slice(0, 3).reduce((s, n) => s + n, 0) * 6
  assert.ok(best <= 60, String(best))
})

test('told in the 11 languages, with the same keys and placeholders, and in the guide', () => {
  const dir = path.join(JS, 'assets/chroniclecaravans/lang'), json = f => JSON.parse(fs.readFileSync(f, 'utf8'))
  const en = json(path.join(dir, 'en_us.json')), holes = s => (s.match(/%(\d\$)?s|%%/g) || []).length
  const langs = fs.readdirSync(dir)
  assert.strictEqual(langs.length, 11)
  langs.forEach(f => {
    const l = json(path.join(dir, f))
    assert.deepStrictEqual(Object.keys(l).sort(), Object.keys(en).sort(), f)
    Object.keys(en).forEach(k => assert.strictEqual(holes(l[k]), holes(en[k]), `${f} ${k}`))
    // the button of the freight tab is 30 pixels wide in the author's screen (letters of 6, narrow ones less, 9 for Korean, Chinese and Japanese)
    const wide = Array.from(l['gui.chroniclecaravans.freight.go']).reduce((n, c) => n + (/[ilíI ]/.test(c) ? 4 : /[\u3000-\u9fff\uac00-\ud7af]/.test(c) ? 9 : 6), 0)
    assert.ok(wide <= 32, f + ': the button is too narrow for its word')
    assert.ok(l['gui.chroniclecaravans.news.shortage'], f + ': the news')
    const page = json(path.join(JS, `assets/dune/patchouli_books/guide/${f.slice(0, 5)}/entries/caravanes.json`))
    assert.strictEqual(page.pages.length, 6, f)
    page.pages.forEach(q => assert.ok(!/\$\(l\)W\$\(\)/.test(q.text), f + ': the key W'))
    assert.ok(Object.keys(l).length > 290, f + ': the words of the author show through')
  })
})

test('the button that builds a road is 30 pixels wide: its word fits, and no article before the name of a region', () => {
  const dir = path.join(JS, 'assets/chroniclecaravans/lang')
  // widths of the vanilla font, the space after the letter included
  const wide = c => c.charCodeAt(0) > 0x2E80 ? 9 : 'i!.,:'.includes(c) ? 2 : 'l'.includes(c) ? 3 : 'It'.includes(c) ? 4 : 'fk'.includes(c) ? 5 : 6
  fs.readdirSync(dir).forEach(f => {
    const l = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
    const w = [...l['gui.chroniclecaravans.build']].reduce((s, c) => s + wide(c), 0)
    assert.ok(w <= 27, `${f}: ${w}`)
    assert.ok(!/^(De la|Von der|Dalla|Da) %s/.test(l['gui.chroniclecaravans.from']), f)
  })
})

if (failed) process.exit(1)
console.log(`caravans: ${sold.length} wares sold, ${wares.wants.length} bought, no easy solari`)
