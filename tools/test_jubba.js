// The jubba: same cloak on the player and on the Fremen, over the whole stillsuit, in its own slot, modest in a storm.
// Run: node tools/test_jubba.js
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path'), zlib = require('zlib')
const at = p => path.join(__dirname, '..', p)
const text = p => fs.readFileSync(at(p), 'utf8').replace(/\r\n/g, '\n')
const DP = 'mods-src/dune-pillards/src/main/', AS = DP + 'resources/assets/dune_pillards/', K = 'server/kubejs/', S = K + 'server_scripts/'
const ITEMS = ['jubba', 'jubba_linen']

const src = {
  cloak: text(AS + 'relief/tenue_jubba.json'), npc: text(AS + 'relief/pn_sandwatcher.json'), suit: text(AS + 'relief/tenue_stillsuit.json'),
  tag: text(DP + 'resources/data/curios/tags/item/manteau.json'), slot: text(DP + 'resources/data/dune_pillards/curios/slots/manteau.json'),
  entities: text(DP + 'resources/data/dune_pillards/curios/entities/manteau.json'),
  java: text(DP + 'java/fr/dune/pillards/Manteau.java'), client: text(DP + 'java/fr/dune/pillards/ManteauClient.java'),
  layer: text(DP + 'java/fr/dune/pillards/CoucheManteau.java'),
  relief: text(DP + 'java/fr/dune/pillards/CoucheRelief.java'),
  outfit: text(DP + 'java/fr/dune/pillards/TenueJoueur.java'),
  storms: text(S + 'dune_storms.js'), survival: text(S + 'dune_survival.js'), jubba: text(S + 'dune_jubba.js'),
  sietch: text(S + 'dune_sietch.js'), items: text(K + 'startup_scripts/dune_items.js'), recipes: text(S + 'dune_recipes.js')
}

function fn(code, name) {   // a top level function, cut out of its script
  const i = code.indexOf('function ' + name + '('), j = code.indexOf('\n}\n', i)
  assert(i >= 0 && j > i, 'function not found: ' + name)
  return code.slice(i, j + 3)
}

function pixels(file) {   // RGBA 8 bits, no interlace
  const b = fs.readFileSync(at(file)); let i = 8, idat = [], w, h
  while (i < b.length) {
    const n = b.readUInt32BE(i), t = b.toString('latin1', i + 4, i + 8), d = b.subarray(i + 8, i + 8 + n)
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); assert(d[8] === 8 && d[9] === 6, file + ' is not RGBA') }
    if (t === 'IDAT') idat.push(d)
    i += n + 12
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), o = Buffer.alloc(w * h * 4), l = w * 4
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const a = x > 3 ? o[y * l + x - 4] : 0, u = y ? o[(y - 1) * l + x] : 0, c = x > 3 && y ? o[(y - 1) * l + x - 4] : 0, f = raw[y * (l + 1)]
    const p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c)
    o[y * l + x] = raw[y * (l + 1) + 1 + x] + [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f]
  }
  const r = []
  for (let k = 0; k < o.length; k += 4) if (o[k + 3]) r.push([o[k], o[k + 1], o[k + 2]])
  return r
}

function storm(s, o) {   // one blow of the storm on one player
  const seen = { blind: 0, hurt: 0 }
  const player = {
    x: 0, y: 64, z: 0, username: 'a', level: {}, isCreative: () => false, hooded: o.hooded,
    getItemBySlot: slot => ({ id: o.suit ? 'dunemm:stillsuit_helmet' : 'minecraft:air' }),
    potionEffects: { add: (e, t) => { if (e === 'minecraft:blindness') seen.blind = t } }, attack: n => { seen.hurt += n }
  }
  const box = vm.createContext({
    console: { warn() {} }, stormPlayers: () => [player], stormExposed: () => true, onSand: () => true, deepBiome: () => !!o.deep,
    Java: { loadClass: c => { if (o.oldJar) throw new Error('no class'); assert.strictEqual(c, 'fr.dune.pillards.Manteau'); return { hoodUp: p => p.hooded } } }
  })
  vm.runInContext(fn(s.survival, 'isStillsuit') + s.jubba + fn(s.storms, 'stormBlow'), box)
  box.stormBlow({ runCommandSilent() {} }, 400, !!o.great)
  return [seen.blind, seen.hurt]
}

function check(s) {
  // --- same boxes on the player and on the Fremen
  const plain = p => JSON.stringify([p.bone, p.pos, p.rot, p.anim || null, p.pli || null, p.boxes.map(b => [b.from, b.size, b.grow])])
  const shape = p => JSON.stringify([p.bone, p.pos, p.rot, p.boxes.map(b => [b.from, b.size, b.grow])])
  const cloak = JSON.parse(s.cloak).parts, npc = JSON.parse(s.npc).parts, suit = JSON.parse(s.suit).parts
  const has = new Set(npc.map(plain)), bare = new Set(npc.map(shape))
  cloak.forEach(p => assert(['cloak', 'hood_up', 'hood_down'].includes(p.slot), 'part without a slot'))
  const worn = cloak.filter(p => p.slot !== 'hood_down')
  worn.forEach(p => assert(has.has(plain(p)), 'the Fremen does not wear this part: ' + plain(p)))
  assert(cloak.some(p => p.slot === 'hood_up') && cloak.some(p => p.slot === 'hood_down'), 'a hood position is missing')
  assert(cloak.filter(p => /_arm$/.test(p.bone)).every(p => p.slim), 'sleeve without slim arms')
  // --- crouching: below the hinge (11 on the body) the long back hangs, it does not follow the chest
  cloak.filter(p => p.anim === 'cape').forEach(p => {
    const b = p.boxes[0], bottom = p.pos[1] + b.from[1] + b.size[1] + b.grow[1]
    assert(p.pli ? Math.abs(p.pos[1] + p.pli[0] - 11) < .01 : bottom <= 11.01, 'a long piece of the back stays stiff: down to ' + bottom)
  })
  assert(cloak.some(p => p.pli), 'no hinge')
  assert(/p\.xRot = -m\.body\.xRot/.test(s.relief) && /addOrReplaceChild\("bas", cubes/.test(s.relief), 'the hinge is not turned')
  // --- the stillsuit is still there under it: at most the plain skin layer of each limb is drawn another way
  const lost = suit.filter(p => !p.drape && !bare.has(shape(p)))   // the jubba hides the drape
  assert(lost.length <= 7 && new Set(lost.map(p => p.bone + p.slot)).size === lost.length, lost.length + ' parts of the stillsuit are gone')
  assert(/Manteau\.look\(\w+\) != 0/.test(s.outfit) && /p\.has\("drape"\)/.test(s.outfit), 'the drape shows through the jubba')
  assert(!/(jacket|Sleeve|Pants|head|body)\.visible/.test(s.client), 'the cloak hides more than the cape and the hat')
  assert(/cape\.visible = false/.test(s.client) && /m\.hat\.visible = false/.test(s.client))
  // --- its own slot
  const slot = JSON.parse(s.slot), tag = JSON.parse(s.tag).values.map(v => v.id)
  assert.deepStrictEqual(tag, ITEMS.map(i => 'dune:' + i))
  assert.strictEqual(slot.size, 1); assert.deepStrictEqual(slot.validators, ['curios:tag'])
  assert.deepStrictEqual(JSON.parse(s.entities).slots, ['manteau'])
  ITEMS.forEach(i => {
    assert(new RegExp(`e\\.create\\('dune:${i}'\\)[^\\n]*maxStackSize\\(1\\)`).test(s.items), i + ': plain item, one per stack')
    assert(s.recipes.includes(`e.shaped('dune:${i}'`), i + ': no recipe')
    assert(s.java.includes(`"${i}"`), i + ' unknown to the mod')
    assert(fs.existsSync(at(AS + `textures/relief/tenue_${i}.png`)) && fs.existsSync(at(K + `assets/dune/textures/item/${i}.png`)), i + ': texture missing')
    assert.strictEqual(JSON.parse(text(K + `assets/dune/models/item/${i}.json`)).textures.layer0, 'dune:item/' + i)
  })
  // --- a dedicated server never meets a client class
  assert(!/net\.minecraft\.client|neoforge\.client|ManteauClient\.|CoucheManteau\.|lwjgl/.test(s.java.replace(/\/\*[^]*?\*\/|\/\/.*/g, '')), 'client class in the common half')
  assert(/dist = Dist\.CLIENT/.test(s.client), 'the drawing loads everywhere')
  // --- everybody sees the hood: the look is synced, and says if the hood is up
  assert(/"cloak_look",\s*\(\) -> AttachmentType\.builder\(\(\) -> 0\)\.sync\(/.test(s.java), 'the look is not synced')
  assert(/static boolean hood\(int look\) \{\s*return look % 2 == 0;/.test(s.layer) && /1 \+ 2 \* cloth \+ \(p\.getData\(DOWN\.get\(\)\) \? 0 : 1\)/.test(s.java), 'hood coded in two ways')
  // --- storm: nothing, jubba, stillsuit, both
  assert.deepStrictEqual(storm(s, {}), [100, 2], 'nothing')
  assert.deepStrictEqual(storm(s, { hooded: true }), [50, 1], 'jubba')
  assert.deepStrictEqual(storm(s, { suit: true }), [100, 0], 'stillsuit')
  assert.deepStrictEqual(storm(s, { suit: true, hooded: true }), [50, 0], 'both')
  assert.deepStrictEqual(storm(s, { great: true }), [100, 3], 'great storm')
  assert.deepStrictEqual(storm(s, { great: true, hooded: true }), [50, 2], 'great storm, jubba')
  assert.deepStrictEqual(storm(s, { hooded: true, oldJar: true }), [100, 2], 'old jar')
  // --- the Fremen who wears it stands in a sietch, after the two who have a trade
  const placed = [], near = []
  const mark = (x, tag) => ({ type: 'minecraft:marker', x, y: 0, z: 0, tags: { contains: t => t === tag }, distanceToEntity: o => Math.abs(o.x - x), discard() {} })
  const marks = [mark(0, 'fremen_chef'), mark(1, 'fremen_g'), mark(2, 'fremen_g'), mark(3, 'fremen_g'), mark(4, 'fremen_g')]
  const box = vm.createContext({ console: { error() {} }, FREM: j => 'summon ' + j })
  vm.runInContext(fn(s.sietch, 'sietchStaff'), box)
  box.sietchStaff({ runCommandSilent: c => { const m = c.match(/humanoid\/(\w+)\.npc|run (summon)/); placed.push(m[1] || m[2]) } },
    { x: 0, level: { dimension: 'dune:arrakis', getEntities: () => marks.concat(near) }, distanceToEntity: () => 0 })
  assert.deepStrictEqual(placed, ['fremen_naib', 'worm_master', 'water_seller', 'sand_watcher', 'summon'])
}

// colours of the cloth: warp and weft around the palette of the generator, nothing else
const gen = text('tools/tenue_jubba.py'), hex = n => { const m = gen.match(new RegExp(n + "='([0-9a-f]{6})'")); return [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16)) }
const PALETTE = { jubba: ['j_ocre', 'j_clair', 'j_ombre', 'j_ourlet'].map(hex), jubba_linen: ['j_lin', 'j_lin2', 'j_linb'].map(hex) }
// Share of the pixels whose hue is that of the palette, whatever the shade
const inside = (px, pal) => px.filter(c => pal.some(q => {
  const k = (c[0] + c[1] + c[2]) / (q[0] + q[1] + q[2]); return k > .45 && k < 1.5 && c.every((v, i) => Math.abs(v - q[i] * k) < 14)
})).length / px.length
ITEMS.forEach(i => {
  const px = pixels(AS + `textures/relief/tenue_${i}.png`), other = ITEMS.find(j => j !== i)
  assert(inside(px, PALETTE[i]) > .97, i + ': colours out of the palette, ' + inside(px, PALETTE[i]))
  const mean = c => px.reduce((n, p) => n + p[c], 0) / px.length
  const d = pal => Math.min(...pal.map(q => Math.hypot(...q.map((v, c) => v - mean(c)))))
  assert(d(PALETTE[i]) < d(PALETTE[other]), i + ' looks like the other cloth')
})
check(src)

const defects = [
  ['npc', '"pos": [0.0, 0.5, 2.85]', '"pos": [0.0, 0.5, 3.4]'],
  ['cloak', '"slot": "hood_down"', '"slot": "cloak"'],
  ['client', 'cape.visible = false', 'cape.visible = m.jacket.visible = false'],
  ['tag', 'dune:jubba_linen', 'dune:jubba'],
  ['entities', '"manteau"', '"holtzman"'],
  ['items', "e.create('dune:jubba')", "e.create('dune:jubba', 'chestplate')"],
  ['java', '.sync(ByteBufCodecs.VAR_INT.cast())', ''],
  ['layer', 'look % 2 == 0', 'look % 2 == 1'],
  ['java', 'import com.mojang.serialization.Codec;', 'import net.minecraft.client.Minecraft;'],
  ['client', ', dist = Dist.CLIENT', ''],
  ['storms', 'hood ? 50 : 100', '100'],
  ['storms', '- (hood ? 1 : 0)', ''],
  ['storms', "if (!isStillsuit(p, 'head'))", "if (!isStillsuit(p, 'head') && !hood)"],
  ['storms', "if (!isStillsuit(p, 'head'))", ''],
  ['jubba', 'jubCloak !== null && ', ''],
  ['sietch', "'sand_watcher'", "'farok'"],
  ['relief', 'p.xRot = -m.body.xRot', 'p.xRot = 0f'],
  ['cloak', '"pli": [11.0, 1.3]', '"old": [11.0, 1.3]']
]
defects.forEach(([f, a, b]) => {
  assert(src[f].includes(a), 'defect no longer applies: ' + a)
  assert.throws(() => check({ ...src, [f]: src[f].replace(a, b) }), undefined, 'not seen: ' + f + ' ' + a)
})
console.log(`jubba ok, ${defects.length} defects put back and all seen`)
