// The flags: the Spacing Guild has one, is not a House, and its agent plants it without touching what players built.
// Run: node tools/test_flags.js
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path'), crypto = require('crypto')
const at = p => path.join(__dirname, '..', p)
const text = p => fs.readFileSync(at(p), 'utf8').replace(/\r\n/g, '\n')
const DP = 'mods-src/dune-pillards/src/main/', TEX = DP + 'resources/assets/dune_pillards/textures/drapeau/', K = 'server/kubejs/', S = K + 'server_scripts/'
const HOUSES = ['harkonnen', 'atreides', 'fremen', 'corrino', 'contrebande', 'bene_gesserit'], KINDS = ['mat', 'etendard', 'fanion']
// The canvases of the six Houses, as accepted. Changed on purpose? Look at them in game, then write the new print here.
const HOUSE_PRINT = '32895e1f990cc47cf621c500d66c6f8e75611b3e'

const src = {
  flags: text(DP + 'resources/assets/dune_pillards/drapeaux.json'), java: text(DP + 'java/fr/dune/pillards/Drapeau.java'),
  colonies: text(S + 'dune_colonies.js'), post: text(S + 'dune_guild_flag.js'), voyages: text(S + 'dune_voyages.js'),
  items: text(K + 'startup_scripts/dune_items.js'), recipes: text(S + 'dune_recipes.js'), pattern: text(K + 'data/dune/banner_pattern/maison_guild_toile.json')
}
const langs = fs.readdirSync(at(K + 'assets/dune/lang')).filter(f => f.endsWith('.json')).map(f => [f, JSON.parse(text(K + 'assets/dune/lang/' + f))])

function size(file) { const b = fs.readFileSync(at(file)); return [b.readUInt32BE(16), b.readUInt32BE(20)] }
function fn(code, name) {
  const i = code.indexOf('function ' + name + '('), j = code.indexOf('\n}\n', i)
  assert(i >= 0 && j > i, 'function not found: ' + name)
  return code.slice(i, j + 3)
}

function port(s, blocks, loaded) {   // a spaceport at 100 70 200; solid floor at y 70 unless told otherwise
  const flags = {}, set = [], id = (x, y, z) => blocks[[x, y, z]] || (y === 70 ? 'minecraft:sandstone' : 'minecraft:air')
  const level = {
    dimension: 'dune:caladan',
    getBlock: (x, y, z) => ({ id: id(x, y, z), blockState: { blocksMotion: () => !/air|water|lava/.test(id(x, y, z)) } }),
    server: { runCommandSilent: c => {
      const m = c.match(/^execute in dune:caladan run setblock (\d+) (\d+) (\d+) white_banner\[rotation=(\d+)\]\{patterns:\[\{pattern:"dune:(\w+)"/)
      assert(m, 'unknown command ' + c)
      if (!loaded.now) return
      const p = [m[1], m[2], m[3]].map(Number)
      assert(id(...p) === 'minecraft:air', 'block of a player replaced: ' + id(...p))
      blocks[p] = 'minecraft:white_banner'; set.push([p, m[5]])
    } }
  }
  const server = { persistentData: { getBoolean: k => !!flags[k], putBoolean: (k, v) => { flags[k] = v } }, getLevel: () => level }
  const box = vm.createContext({ console: { error() {} } })
  vm.runInContext(fn(s.colonies, 'duneMat') + s.post, box)
  return { set, flags, visit: () => box.flgPost(server, 'caladan', { x: 100, y: 70, z: 200 }, 'dune:caladan') }
}

function check(s) {
  // --- each item of each power: item, model, name in every language, recipe; textures at the usual sizes
  const made = [], drawn = JSON.parse(s.flags)
  const e = { shaped: (r, rows, keys) => made.push([String(r), rows.join('/'), Object.keys(keys).length]) }
  const cut = s.recipes.slice(s.recipes.indexOf('  const laines ='), s.recipes.indexOf("  e.shaped('dune:jubba'"))
  vm.runInNewContext('(function (e, B, F) {' + cut + '})', {})(e, 'b', 'f')
  HOUSES.concat('guild').forEach(m => {
    KINDS.forEach(k => {
      const id = k + '_' + m
      assert(m === 'guild' ? s.items.includes(`e.create('dune:${id}')`) : s.items.includes(`e.create('dune:${k}_' + m)`) && new RegExp(`maisons = \\{[^}]*\\b${m}:`).test(s.items), id + ': no item')
      assert.strictEqual(JSON.parse(text(K + `assets/dune/models/item/${id}.json`)).parent, 'builtin/entity')
      if (m === 'guild') langs.forEach(([f, l]) => assert(l['item.dune.' + id], id + ': no name in ' + f))
      const mine = made.filter(r => r[0] === 'dune:' + id), model = made.find(r => r[0] === 'dune:' + k + '_atreides')
      assert.strictEqual(mine.length, 1, id + ': no recipe'); assert.deepStrictEqual(mine[0].slice(1), model.slice(1), id + ': another recipe than the Houses')
    })
    const t = drawn[m]; assert(t, m + ' missing from drapeaux.json')
    assert.deepStrictEqual(t.taille, t.sens === 'v' ? [48, 120] : [96, 60], m + ': size')
    ;['', '_embleme'].forEach(x => { assert.deepStrictEqual(size(TEX + m + x + '.png'), t.taille); assert.deepStrictEqual(size(TEX + 'fanion_' + m + x + '.png'), [48, 28]) })
    assert.deepStrictEqual(size(TEX + `toile_${m}.png`), [256, 256]); assert(fs.existsSync(at(TEX + `hampe_${m}.png`)))
    ;['banner', 'shield'].forEach(d => assert(fs.existsSync(at(K + `assets/dune/textures/entity/${d}/maison_${m}_toile.png`)), m + ': ' + d))
    assert(new RegExp('MAISONS = [^;]*"' + m + '"').test(s.java), m + ' unknown to the mod')
  })
  assert.strictEqual(JSON.parse(s.pattern).asset_id, 'dune:maison_guild_toile')
  // --- the Guild is not a House
  const c = vm.createContext({ console, TR: k => k, Java: { loadClass() { throw new Error('went past the refusal') } } })
  const from = s.colonies.indexOf('const DUNE_MAISONS'), to = s.colonies.indexOf('function duneDrapeau(')
  assert(from >= 0 && to > from)
  vm.runInContext(s.colonies.slice(from, to) + fn(s.colonies, 'duneDrapeau') + ';var OUT = { m: DUNE_MAISONS, d: Object.keys(DUNE_DRAPEAUX), f: DUNE_FLAGS_ONLY }', c)
  assert.deepStrictEqual([...c.OUT.m].sort(), [...HOUSES].sort(), 'the list of the Houses changed')
  assert.deepStrictEqual([...c.OUT.d].sort(), [...HOUSES].sort(), 'a colony could fly the flag of the Guild')
  assert.deepStrictEqual([...c.OUT.f], ['guild'])
  const no = []
  assert.strictEqual(c.duneDrapeau({ source: { sendFailure: m => no.push(m) } }, null, 'guild'), 0)
  assert.deepStrictEqual(no, ['colony.houses'], '/dune_drapeau takes the Guild')
  // --- the agent's standard: planted once, on free ground, never in place of something
  let p = port(s, {}, { now: true }); p.visit(); p.visit()
  assert.deepStrictEqual(p.set, [[[103, 71, 195], 'maison_guild_toile']], 'not planted once beside the agent')
  p = port(s, { '103,71,195': 'minecraft:chest', '104,72,195': 'minecraft:glass', '103,70,194': 'minecraft:air', '104,71,194': 'minecraft:water' }, { now: true }); p.visit()
  assert.deepStrictEqual(p.set.map(q => q[0]), [[105, 71, 195]], 'does not look for free ground')
  const full = {}; for (let x = 95; x < 110; x++) for (let z = 190; z < 200; z++) full[[x, 71, z]] = 'minecraft:oak_planks'
  p = port(s, full, { now: true }); p.visit(); assert.strictEqual(p.set.length, 0); assert(p.flags.dune_port_caladan_flag, 'asks again for ever')
  const ready = { now: false }; p = port(s, {}, ready); p.visit(); assert(!p.flags.dune_port_caladan_flag, 'given up on a chunk not loaded')
  ready.now = true; p.visit(); assert.strictEqual(p.set.length, 1, 'never planted after a slow load')
  assert(/function dvStaff\([^]*?\n\}/.exec(s.voyages)[0].includes('flgPost(server, key, port,'), 'nobody calls flgPost')
  assert(s.voyages.includes('d.putBoolean(`dune_port_${key}_flag`, false)'), 'no standard after a rebuild')
}

const print = crypto.createHash('sha1')
HOUSES.forEach(m => [m, m + '_embleme', 'fanion_' + m, 'fanion_' + m + '_embleme', 'hampe_' + m, 'toile_' + m].map(f => TEX + f + '.png')
  .concat(['banner', 'shield'].map(d => K + `assets/dune/textures/entity/${d}/maison_${m}_toile.png`)).forEach(f => print.update(fs.readFileSync(at(f)))))
assert.strictEqual(print.digest('hex'), HOUSE_PRINT, 'the flag of a House changed')
assert.strictEqual(langs.length, 11)
check(src)

const defects = [
  ['flags', '"guild": {"sens": "v", "taille": [48, 120]}', '"guild": {"sens": "v", "taille": [96, 60]}'],
  ['java', '"guild"', '"ix"'],
  ['items', "e.create('dune:fanion_guild')", "e.create('dune:fanion_ix')"],
  ['recipes', ", guild: ['light_gray', 'yellow']", ''],
  ['pattern', 'maison_guild_toile', 'maison_corrino_toile'],
  ['colonies', "const DUNE_MAISONS = [", "const DUNE_MAISONS = ['guild', "],
  ['colonies', 'const DUNE_DRAPEAUX = {}', "const DUNE_DRAPEAUX = { guild: [['dune:maison_guild_toile', 'white']] }"],
  ['post', 'if (d.getBoolean(flag)) return', ''],
  ['post', "String(level.getBlock(x, y, z).id) == 'minecraft:air' &&", ''],
  ['post', "&& String(level.getBlock(x, y + 1, z).id) == 'minecraft:air'", ''],
  ['post', 'level.getBlock(x, y - 1, z).blockState.blocksMotion()', 'true'],
  ['post', "planted')\n      return", "planted')"],
  ['voyages', 'flgPost(server, key, port,', 'nothing('],
  ['voyages', '_flag`, false)', '_flag`, true)']
]
defects.forEach(([f, a, b]) => {
  assert(src[f].includes(a), 'defect no longer applies: ' + a)
  assert.throws(() => check({ ...src, [f]: src[f].replace(a, b) }), undefined, 'not seen: ' + f + ' ' + a)
})
console.log(`flags ok, ${defects.length} defects put back and all seen`)
