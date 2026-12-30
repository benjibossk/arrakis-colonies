// A block with an unknown sound type stops the server at its start ("Unknown SoundType"), and nothing else sees it.
// Each startup script which names one is run here with a stand-in for KubeJS, and each name it gives is looked up.
const fs = require('fs'), path = require('path'), vm = require('vm')
// the fields of net.minecraft.world.level.block.SoundType in 1.21.1
const KNOWN = new Set(`amethyst amethyst_cluster ancient_debris anvil azalea azalea_leaves bamboo bamboo_sapling bamboo_wood
bamboo_wood_hanging_sign basalt big_dripleaf bone_block calcite candle cave_vines chain cherry_leaves
cherry_sapling cherry_wood cherry_wood_hanging_sign chiseled_bookshelf cobweb copper copper_bulb copper_grate
coral_block crop decorated_pot decorated_pot_cracked deepslate deepslate_bricks deepslate_tiles
dripstone_block empty flowering_azalea froglight frogspawn fungus gilded_blackstone glass glow_lichen grass
gravel hanging_roots hanging_sign hard_crop heavy_core honey_block ladder lantern large_amethyst_bud lily_pad
lodestone mangrove_roots medium_amethyst_bud metal moss moss_carpet mud mud_bricks muddy_mangrove_roots
nether_bricks nether_gold_ore nether_ore nether_sprouts nether_wart nether_wood nether_wood_hanging_sign
netherite_block netherrack nylium packed_mud pink_petals pointed_dripstone polished_deepslate polished_tuff
powder_snow rooted_dirt roots sand scaffolding sculk sculk_catalyst sculk_sensor sculk_shrieker sculk_vein
shroomlight slime_block small_amethyst_bud small_dripleaf snow soul_sand soul_soil sponge spore_blossom stem
stone suspicious_gravel suspicious_sand sweet_berry_bush trial_spawner tuff tuff_bricks twisting_vines vault
vine wart_block weeping_vines wet_grass wet_sponge wood wool`.split(/\s+/))
// answers anything, and notes what soundType receives
function standIn(seen) {
  const any = new Proxy(function () {}, {
    get: (t, k) => k === 'soundType' ? n => { seen.push(String(n)); return any } : k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : any,
    apply: (t, self, args) => { args.forEach(f => { if (typeof f == 'function' && f !== any) f(any, any) }); return any },
    construct: () => any, set: () => true
  })
  return any
}
function names(code) {
  const seen = [], any = standIn(seen)
  const box = new Proxy({}, { has: () => true, get: (t, k) => k === Symbol.unscopables ? undefined : k in t ? t[k] : k in globalThis ? globalThis[k] : any, set: (t, k, v) => { t[k] = v; return true } })
  vm.runInThisContext('(function (box) { with (box) { (function () {' + code + '\n})() } })')(box)
  return seen
}
let bad = 0, total = 0
const say = m => { console.log('FAIL ' + m); bad++ }
// the check itself: a name given straight, one given through a helper
if (names("StartupEvents.registry('block', e => { e.create('a').soundType('sandstone') })").join() != 'sandstone') say('a plain name is not seen')
if (names("StartupEvents.registry('block', e => { const f = (i, s) => e.create(i).soundType(s).box(1); f('a', 'nope') })").join() != 'nope') say('a name behind a helper is not seen')
const dir = path.join(__dirname, '..', 'server', 'kubejs', 'startup_scripts')
fs.readdirSync(dir).filter(f => f.endsWith('.js')).forEach(f => {
  const code = fs.readFileSync(path.join(dir, f), 'utf8')
  if (!/soundType\(/.test(code)) return
  let seen = []
  try { seen = names(code) } catch (err) { return say(f + ' could not be read: ' + err) }
  if (!seen.length) say(f + ' names a sound type which was not reached')
  total += seen.length
  new Set(seen).forEach(n => { if (!KNOWN.has(n)) say(f + ': unknown sound type ' + n) })
})
console.log(total + ' sound types read, ' + bad + ' problem(s)')
process.exit(bad ? 1 : 0)
