// The goods of each land (docs/BALANCE.md, "Resources by land"): node tools/test_resources.js
// The deposit templates are looked up in the jar of Create: Rock & Stone (RNS_JAR, or a mods folder), when there is one.
const assert = require('assert'), fs = require('fs'), path = require('path')
const ROOT = path.join(__dirname, '../server/kubejs'), DATA = path.join(ROOT, 'data')
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'))
const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : []
const LANGS = 'en_us fr_fr de_de es_es it_it pt_br pl_pl ru_ru ja_jp ko_kr zh_cn'.split(' ')

// every data file, as 'namespace/rest' -> content
function load() {
  const files = {}
  walk(DATA).filter(f => f.endsWith('.json')).forEach(f => { files[path.relative(DATA, f).split(path.sep).join('/')] = json(f) })
  return files
}
const biomesOf = (files, dim) => {
  const source = files[`dune/dimension/${dim}.json`].generator.biome_source
  return [...new Set((source.biomes || [{ biome: source.biome }]).map(b => b.biome || b))]
}

const DEPOSITS = 'iron coal zinc copper gold lapis redstone'.split(' ')
const ARRAKIS = ['shield_wall', 'erg', 'salt_flats', 'deep_desert', 'polar_cap']
// most veins per chunk a land may keep: far under what the vanilla features it replaces gave
const MOST = { coal: 16, copper: 10, iron: 10, redstone: 4, lapis: 2 }
// planet: [its own good, how it is found]
const PLANETS = { caladan: 'rice, wine, fruit, fish', giedi_prime: 'diamonds', salusa_secundus: 'shigawire', kaitain: 'gold', wallach_ix: 'amethyst' }

function check(defect) {
  const files = load()
  if (defect) defect(files)
  const get = (f, why) => { assert(files[f], `${why}: no file ${f}`); return files[f] }
  const id = s => s.split(':')
  const modifiers = Object.entries(files).filter(([f]) => f.startsWith('neoforge/neoforge/biome_modifier/')).map(([, v]) => v)
  const tagBiomes = ref => {
    const [ns, name] = id(ref.slice(1))
    return get(`${ns}/tags/worldgen/biome/${name}.json`, ref).values.map(v => v.id || v)
  }
  const inModifier = (m, biome) => [].concat(m.biomes).some(b => b.startsWith('#') ? tagBiomes(b).includes(biome) : b === biome)
  const added = biome => modifiers.filter(m => m.type === 'neoforge:add_features' && inModifier(m, biome)).flatMap(m => [].concat(m.features))
  const removed = biome => modifiers.filter(m => m.type === 'neoforge:remove_features' && inModifier(m, biome)).flatMap(m => [].concat(m.features))
  const features = biome => {
    const own = get(`dune/worldgen/biome/${id(biome)[1]}.json`, biome).features.flat()
    return own.concat(added(biome)).filter(f => !removed(biome).includes(f))
  }

  // a placed feature named by a biome or a modifier exists, and once only in a biome (twice stops the world)
  const dims = ['arrakis', 'caladan', 'giedi_prime', 'kaitain', 'salusa_secundus', 'wallach_ix']
  const every = dims.flatMap(d => biomesOf(files, d))
  every.forEach(b => {
    const list = features(b)
    list.forEach(f => {
      const [ns, name] = id(f)
      if (ns === 'dune') get(`dune/worldgen/placed_feature/${name}.json`, `${b} names ${f}`)
      assert(list.indexOf(f) === list.lastIndexOf(f), `${b}: ${f} twice`)
    })
  })

  // Arrakis: what the first days need stays everywhere, in small quantity
  assert.deepStrictEqual(biomesOf(files, 'arrakis').map(b => id(b)[1]).sort(), [...ARRAKIS].sort())
  biomesOf(files, 'arrakis').forEach(b => {
    Object.keys(MOST).forEach(ore => {
      assert(features(b).includes(`dune:ores/${ore}_poor`), `${b}: no ${ore}`)
      const count = get(`dune/worldgen/placed_feature/ores/${ore}_poor.json`, ore).placement.find(p => p.type === 'minecraft:count').count
      assert(count <= MOST[ore], `${ore}: ${count} veins, at most ${MOST[ore]}`)
    })
    assert(features(b).includes('create:zinc_ore'), `${b}: no zinc`)
    assert(!features(b).some(f => /ore_(diamond|emerald)/.test(f)), `${b}: diamonds or emeralds in the ground`)
  })

  // the deposits
  const set = get('dune/worldgen/structure_set/deposits.json', 'the set').structures.map(s => s.structure)
  const listed = get('create_rns/tags/worldgen/structure/deposits.json', 'the tag of the mod').values
  const land = {} // biome -> resources
  Object.keys(files).filter(f => f.startsWith('dune/worldgen/structure/deposit_')).forEach(f => {
    const s = files[f], res = path.basename(f, '.json').slice(8), name = `dune:deposit_${res}`
    assert.strictEqual(s.type, 'create_rns:deposit')
    assert(s.height.max < 0, `${name}: height is added to the ground height, positive hangs it in the air`)
    assert(set.includes(name), `${name} not in the set: never generated`)
    assert(listed.includes(name), `${name} not in the tag of the mod`)
    const specs = Object.entries(files).filter(([k, v]) => k.startsWith('dune/create_rns/deposit_spec/') && v.structure === name)
    assert.strictEqual(specs.length, 1, `${name}: the scanner needs one spec`)
    const dim = id(specs[0][1].dimension)[1], here = biomesOf(files, dim)
    tagBiomes(s.biomes).forEach(b => {
      assert(here.includes(b), `${name}: ${b} is not a biome of ${dim}`)
      ;(land[b] = land[b] || []).push(res)
    })
    s.structures.forEach(t => {
      const [ns, p] = id(t.processor)
      const rule = get(`${ns}/worldgen/processor_list/${p}.json`, name).processors[0].rules[0]
      assert.strictEqual(rule.input_predicate.block, 'minecraft:end_stone', 'the templates of the mod are end stone')
      assert.strictEqual(rule.output_state.Name, `create_rns:${res}_deposit_block`)
    })
  })
  set.forEach(n => get(`dune/worldgen/structure/${id(n)[1]}.json`, 'the set'))
  const of = b => (land['dune:' + b] || []).slice().sort().join('+')
  ARRAKIS.forEach(b => assert(of(b), `${b}: rich in nothing`))
  assert.strictEqual(new Set(ARRAKIS.map(of)).size, ARRAKIS.length, 'two regions are rich in the same')
  assert.strictEqual(ARRAKIS.flatMap(b => land['dune:' + b]).length, new Set(ARRAKIS.flatMap(b => land['dune:' + b])).size, 'a deposit in two regions')

  // each planet has its own
  const dimsWith = test => dims.filter(d => biomesOf(files, d).some(test))
  const has = re => b => features(b).some(f => re.test(f))
  assert.deepStrictEqual(dimsWith(has(/ore_diamond/)), ['giedi_prime'], 'diamond veins')
  assert.deepStrictEqual(dimsWith(has(/ore_gold|ores\/gold/)).filter(d => d !== 'arrakis'), [], 'gold veins outside Arrakis (deep)')
  assert.deepStrictEqual(dimsWith(b => (land[b] || []).includes('gold')), ['kaitain'], 'gold deposits')
  assert.deepStrictEqual(dimsWith(has(/geode/)), ['wallach_ix'], 'geodes')
  assert(fs.readFileSync(path.join(ROOT, 'server_scripts/dune_industry_engine.js'), 'utf8').includes('shigawire'))
  assert(fs.existsSync(path.join(ROOT, 'server_scripts/dune_freight_engine.js')))

  // the ground of each world lets the veins in (vanilla ore features replace what the stone tag holds)
  const stone = ['minecraft:stone', ...((files['minecraft/tags/block/stone_ore_replaceables.json'] || {}).values || []).map(v => v.id || v)]
  dims.forEach(d => {
    const block = get(`dune/worldgen/noise_settings/${d}.json`, d).default_block.Name
    assert(stone.includes(block), `${d}: no vein replaces ${block}`)
  })

  // told in the game, in the 11 languages
  LANGS.forEach(l => {
    const lang = json(path.join(ROOT, `assets/dune/lang/${l}.json`))
    ;['dune.res.factor.arrakis', 'dune.res.factor.how', 'dune.res.factor.worlds', ...ARRAKIS.map(b => 'biome.dune.' + b)].forEach(k => assert(lang[k], `${l}: ${k}`))
    const page = json(path.join(ROOT, `assets/dune/patchouli_books/guide/${l}/entries/ressources.json`))
    assert.strictEqual(page.pages.length, 13, `${l}: pages of the guide`)
    DEPOSITS.forEach(k => assert(lang['dune.structure.deposit_' + k], `${l}: name of the ${k} deposit`))
  })
  return files
}

check()

// the drill reaches the deposits the scanner finds (an erg covers them with 6 to 7 blocks, Kaitain with 17)
;['server', 'pack'].forEach(d => {
  const depth = /^miningDepth = (\d+)/m.exec(fs.readFileSync(path.join(__dirname, `../${d}/config/create_rns-server.toml`), 'utf8'))
  assert(depth && Number(depth[1]) >= 24, `${d}: miningDepth`)
})
// the mod speaks the 11 languages: English, Russian and Chinese are its own, ours complete them
const names = LANGS.filter(l => l !== 'en_us').map(l => [l, Object.keys(json(path.join(ROOT, `assets/create_rns/lang/${l}.json`)))])
const full = names.find(n => n[0] === 'fr_fr')[1]
names.forEach(([l, keys]) => assert.strictEqual(keys.length, /^(ru|zh)_/.test(l) ? 11 : full.length, `create_rns ${l}`))

// a drill brings something out of every deposit that is generated, without resonators. As read in the game on 31/12:
// the mod does it for three of them, holds the others back until resonators are on the drill, and has nothing for lapis
{
  const y = (item, ...catalysts) => ({ chance: 0.5, items: [{ item }], catalysts: catalysts.concat('overclock').map(c => 'create_rns:' + c) })
  const recipes = {}
  ;['iron', 'coal', 'copper'].forEach(k => { recipes[`create_rns:${k}_deposit_block`] = { deposit_block: `create_rns:${k}_deposit_block`, yields: [{ items: [{ item: 'minecraft:cobblestone' }] }, y(k)] } })
  ;['zinc', 'gold', 'redstone'].forEach(k => { recipes[`create_rns:${k}_deposit_block`] = { deposit_block: `create_rns:${k}_deposit_block`, yields: [{ items: [{ item: 'minecraft:cobblestone' }] }, y(k, 'faint_resonance')] } })
  const event = {
    shapeless: () => ({ id() {} }),
    forEachRecipe: (f, use) => { if (recipes[f.id]) use({ json: JSON.stringify(recipes[f.id]) }) },
    remove: f => { delete recipes[f.id] },
    custom: json => ({ id: n => { recipes[n] = JSON.parse(JSON.stringify(json)) } })
  }
  const warned = []
  require('vm').runInNewContext(fs.readFileSync(path.join(ROOT, 'server_scripts/dune_resources.js'), 'utf8'), {
    ItemEvents: { entityInteracted() {} }, ServerEvents: { recipes: f => f(event) }, console: { warn: t => warned.push(t) } })
  assert.deepStrictEqual(warned, [])
  DEPOSITS.forEach(k => {
    const own = Object.values(recipes).filter(v => v.deposit_block === `create_rns:${k}_deposit_block`)
    assert.strictEqual(own.length, 1, `${k}: ${own.length} drill recipes`)
    assert(own[0].yields.some(v => !/cobblestone|resonant/.test(v.items[0].item) && !(v.catalysts || []).some(c => /resonance/.test(c))), `${k}: nothing without resonators`)
  })
  assert.deepStrictEqual(Object.keys(load()).filter(f => f.startsWith('dune/worldgen/structure/deposit_')).map(f => path.basename(f, '.json').slice(8)).sort(), [...DEPOSITS].sort())
}

// the templates are in the jar of the mod
const jar = [process.env.RNS_JAR, path.join(__dirname, '../server/mods/create_rns-1.3.1-1.21.1-6.jar'), 'D:/Dev/tmp/mods_commerce/jars/create_rns-1.3.1-1.21.1-6.jar'].find(f => f && fs.existsSync(f))
if (jar) {
  const names = fs.readFileSync(jar).toString('latin1')
  Object.values(load()).filter(v => v.type === 'create_rns:deposit').forEach(s => s.structures.forEach(t =>
    assert(names.includes(`data/create_rns/structure/${t.id.split(':')[1]}.nbt`), `${t.id}: not in the mod`)))
} else console.log('templates not checked: no jar of create_rns (RNS_JAR)')

// the test sees the defects
const veins = b => files => files[`dune/worldgen/biome/${b}.json`].features.find(s => s.includes('dune:ores/iron_poor'))
const defects = {
  'iron gone from a region': f => { const s = veins('erg')(f); s.splice(s.indexOf('dune:ores/iron_poor'), 1) },
  'a vein twice': f => veins('erg')(f).push('dune:ores/iron_poor'),
  'a feature that does not exist': f => veins('erg')(f).push('dune:ores/none'),
  'too many veins': f => { f['dune/worldgen/placed_feature/ores/iron_poor.json'].placement[0].count = 90 },
  'two regions alike': f => { f['dune/tags/worldgen/biome/has_deposit/copper.json'].values = ['dune:shield_wall'] },
  'a biome that does not exist': f => f['dune/tags/worldgen/biome/has_deposit/gold.json'].values.push('dune:kaitain'),
  'a deposit on Caladan': f => f['dune/tags/worldgen/biome/has_deposit/iron.json'].values.push('dune:caladan_forest'),
  'a deposit never generated': f => f['dune/worldgen/structure_set/deposits.json'].structures.pop(),
  'no spec for the scanner': f => { delete f['dune/create_rns/deposit_spec/zinc.json'] },
  'diamonds on every planet': f => f['neoforge/neoforge/biome_modifier/dune_home_ores.json'].features.push('minecraft:ore_diamond_buried'),
  'a stone no vein replaces': f => { f['dune/worldgen/noise_settings/giedi_prime.json'].default_block.Name = 'minecraft:blackstone' }
}
Object.entries(defects).forEach(([name, d]) => assert.throws(() => check(d), assert.AssertionError, `not seen: ${name}`))
console.log(`resources: ok (${Object.keys(defects).length} defects seen)`)
