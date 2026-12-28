// Small gaps of the wiki (dune_wikismall*.js, tools/wikismall_assets.py) against a false server, plus the files themselves.
// What it cannot tell: how the game draws the models, whether it accepts the recipes and the written books.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const G = require('./fake_game.js')
const KJS = path.join(__dirname, '../server/kubejs'), ASSETS = path.join(KJS, 'assets/dune')
const read = f => fs.readFileSync(path.join(KJS, f), 'utf8')
const json = f => JSON.parse(read(f))
const LANGS = ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']
const LANG = {}
LANGS.forEach(l => { LANG[l] = json('assets/dune/lang/' + l + '.json') })

// the startup script, against a registry that only takes notes
const made = {}
function register(kind) {
  return (id, type) => {
    const o = made[id] = { kind, type, calls: {} }
    const b = new Proxy({}, { get: (t, what) => (...a) => {
      o.calls[what] = a
      if (what === 'item' || what === 'food') a[0](new Proxy({}, { get: (t2, w2) => function f() { o.calls[what + '.' + w2] = 1; return this } }))
      return b
    } })
    return b
  }
}
vm.runInNewContext(read('startup_scripts/dune_wikismall_items.js'), {
  Text: { translate: k => ({ key: k, gray() { return this } }) },
  StartupEvents: { registry: (kind, fn) => fn({ create: register(kind) }) }
})

// the server script
const api = G.boot(G.makeWorld(3), ['dune_wikismall.js'], ['wksBook', 'wksOffers', 'WKS_PAGES'], {})
const g = api.g
const recipes = {}
const note = (type, out, ingredients) => ({ id: id => { assert(!recipes[id], 'two recipes ' + id); recipes[id] = { type, out, ingredients } } })
api.fire('ServerEvents.recipes', {
  shaped: (out, pattern, key) => {
    pattern.join('').split('').forEach(c => assert(c === ' ' || key[c], out + ': no key ' + c))
    return note('shaped', out, pattern.join('').split('').filter(c => c !== ' ').map(c => key[c]))
  },
  shapeless: (out, ins) => note('shapeless', out, ins),
  custom: r => note('book', r.result, r.ingredients.map(i => i.item))
})

let n = 0
function test(name, fn) {
  try { fn(); n++ } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1 }
}
const outOf = r => typeof r.out === 'string' ? r.out.replace(/^\d+x /, '') : r.out.id

test('every block and item has its model, its texture and its name in 11 languages', () => {
  assert.strictEqual(Object.keys(made).length, 10)
  Object.keys(made).forEach(full => {
    const id = full.split(':')[1], o = made[full], kind = o.kind
    const model = json('assets/dune/models/' + kind + '/' + id + '.json')
    assert(model.elements.length >= 8, id + ' is flat')
    Object.values(model.textures).forEach(t => assert(fs.existsSync(path.join(ASSETS, 'textures', t.split(':')[1] + '.png')), id + ': no texture ' + t))
    model.elements.forEach(el => {
      el.from.concat(el.to).forEach(c => assert(c >= -16 && c <= 32, id + ': box out of bounds ' + c))
      if (el.rotation) assert([-45, -22.5, 0, 22.5, 45].indexOf(el.rotation.angle) >= 0, id + ': angle ' + el.rotation.angle)
    })
    if (kind === 'block') {
      const keys = Object.keys(json('assets/dune/blockstates/' + id + '.json').variants)
      assert.strictEqual(keys.length, o.type === 'cardinal' ? 4 : 1, id + ': blockstate does not match the block type')
      assert.strictEqual(json('assets/dune/models/item/' + id + '.json').parent, 'dune:block/' + id)
    }
    LANGS.forEach(l => assert(LANG[l][kind + '.dune.' + id], l + ': no name for ' + id))
    if (o.calls.tooltip) LANGS.forEach(l => assert(LANG[l][o.calls.tooltip[0].key], l + ': no tooltip for ' + id))
  })
})

test('every text of the lot is written in the 11 languages, and not left in English', () => {
  const mine = Object.keys(LANG.en_us).filter(k => /(^dune\.wks\.)|(dune\.wks_)/.test(k))
  assert(mine.length >= 35, 'only ' + mine.length + ' texts')
  LANGS.slice(1).forEach(l => {
    mine.forEach(k => assert(LANG[l][k], l + ': missing ' + k))
    const same = mine.filter(k => LANG[l][k] === LANG.en_us[k] && LANG.en_us[k].length > 14)
    assert.strictEqual(same.length, 0, l + ' left in English: ' + same.join(', '))
  })
  assert(/creosote/i.test(LANG.en_us['dune.wks.plants.p1']) && /Two moons/.test(LANG.en_us['dune.wks.storms.p3']))
})

test('the books: every page exists, in the recipe as in the chests', () => {
  const books = {}
  const see = (content, where) => {
    assert(content.title.length <= 32, where + ': title too long')
    content.pages.forEach(p => { const key = JSON.parse(p).translate; LANGS.forEach(l => assert(LANG[l][key], where + ': no page ' + key + ' in ' + l)) })
    // dune.wks.<book>.p<page>, or a journal of the Citadel: dune.bks.journal.<book>.<page>
    const first = JSON.parse(content.pages[0]).translate, journal = /^dune\.bks\.journal\.\d+\./.exec(first)
    const name = journal ? 'journal' + journal[0].split('.')[3] : first.split('.')[2]
    const written = Object.keys(LANG.en_us).filter(k => journal ? k.indexOf(journal[0]) === 0 && /\.\d+$/.test(k) : k.indexOf('dune.wks.' + name + '.p') === 0).length
    assert.strictEqual(content.pages.length, written, where + ': ' + name + ' has ' + content.pages.length + ' pages of ' + written)
    books[name] = (books[name] || '') + where + ' '
  }
  Object.keys(recipes).filter(id => recipes[id].type === 'book').forEach(id => see(recipes[id].out.components['minecraft:written_book_content'], id))
  const chests = 'data/dune/loot_table/chests/'
  fs.readdirSync(path.join(KJS, chests)).forEach(f => {
    const table = json(chests + f), here = []
    table.pools.forEach(pool => pool.entries.filter(en => en.name === 'minecraft:written_book').forEach(en => {
      const c = en.functions[0].components
      see(c['minecraft:written_book_content'], f)
      JSON.parse(c['minecraft:custom_name'])
      here.push(c['minecraft:written_book_content'].pages[0])
    }))
    assert.strictEqual(new Set(here).size, here.length, f + ': the same book twice')
  })
  assert.deepStrictEqual(Object.keys(books).sort(), ['bible', 'chenoeh', 'journal1', 'journal2', 'plants', 'storms'])
  assert(recipes['dune:wks_bible'] && recipes['dune:wks_plants'] && recipes['dune:wks_storms'])
  assert(!recipes['dune:wks_chenoeh'], 'the notes of Sister Chenoeh are found, never made')
})

test('rice and fur: out of a crate, never back into one, and nothing to sell', () => {
  const all = Object.values(recipes)
  assert.strictEqual(recipes['dune:wks_open_rice'].out, '8x dune:wks_pundi_rice')
  assert.strictEqual(recipes['dune:wks_open_fur'].out, '4x dune:wks_whale_fur')
  assert(recipes['dune:wks_pundi_bowl'].ingredients.indexOf('dune:wks_pundi_rice') >= 0)
  all.forEach(r => assert(!/cargo_|solari|dunemm:spice$|wg_/.test(outOf(r)), 'a recipe makes ' + outOf(r)))
  const elsewhere = ['dune_factions.js', 'dune_trade.js', 'dune_routes.js', 'dune_war_engine.js'].filter(f => fs.existsSync(path.join(KJS, 'server_scripts', f)))
    .filter(f => /dune:wks_(pundi|whale)/.test(read('server_scripts/' + f)))
  assert.strictEqual(elsewhere.length, 0, 'sold somewhere: ' + elsewhere)
})

test('every made thing can be had: a recipe, or the merchants for the fogwood', () => {
  const offers = (f, r) => { const list = []; g.wksOffers(f, r, (cost, item, count, uses) => ({ cost, item, count, uses }), list); return list }
  ;['smugglers', 'corrino'].forEach(f => assert.deepStrictEqual(offers(f, 0).map(x => x.item), ['dune:wks_fogwood']))
  ;['fremen', 'atreides', 'harkonnen', 'bene_gesserit'].forEach(f => assert.strictEqual(offers(f, 100).length, 0))
  assert(offers('smugglers', 0)[0].cost >= 10)
  const crafted = Object.values(recipes).map(outOf)
  Object.keys(made).forEach(id => assert(id === 'dune:wks_fogwood' ? crafted.indexOf(id) < 0 : crafted.indexOf(id) >= 0, id + ' cannot be had'))
  assert(/wksOffers\(f, r, o, list\)/.test(read('server_scripts/dune_factions.js')), 'the caravans never call wksOffers')
})

test('the bowl comes back after the rice', () => {
  const given = []
  api.fire('ItemEvents.foodEaten', { player: { give: x => given.push(x) } }, 'dune:wks_pundi_bowl')
  assert.deepStrictEqual(given, ['minecraft:bowl'])
})

console.log('test_wikismall: ' + n + ' tests passed' + (process.exitCode ? ', with failures' : ''))
