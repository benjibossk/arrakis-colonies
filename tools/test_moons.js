// The two moons in the Arrakis sky (an Ad Astra planet renderer, no shader): node tools/test_moons.js
const fs = require('fs'), path = require('path'), assert = require('assert')
const root = path.join(__dirname, '..')
const file = f => path.join(root, 'server/kubejs', f)
const json = f => JSON.parse(fs.readFileSync(file(f), 'utf8'))

const effects = json('data/dune/dimension_type/arrakis.json').effects
const sky = json('assets/dune/planet_renderers/arrakis.json')
// Ad Astra files the renderer under `dimension`; the game looks it up by the dimension type's `effects`
assert.strictEqual(sky.dimension, effects, 'the dimension type does not point at the renderer')
assert.strictEqual(effects, 'dune:arrakis')

// every field the Ad Astra codecs require: one missing and the whole file is dropped
for (const k of ['dimension', 'custom_clouds', 'custom_sky', 'custom_weather', 'has_thick_fog', 'has_fog', 'sunrise_color',
    'stars', 'sunrise_angle', 'render_in_rain', 'star_colors', 'sky_renderables']) assert(k in sky, 'renderer: ' + k)
for (const r of sky.sky_renderables) {
    for (const k of ['texture', 'scale', 'global_rotation', 'local_rotation', 'movement_type', 'blend', 'back_light_color', 'back_light_scale'])
        assert(k in r, r.texture + ': ' + k)
    assert(r.global_rotation.length == 3 && r.local_rotation.length == 3, r.texture + ': rotation')
}

// only the sky bodies change: clouds, rain and fog stay the vanilla ones
assert(sky.custom_sky === true && sky.custom_clouds === false && sky.custom_weather === false, 'clouds or weather replaced')
assert(sky.has_fog === true && sky.has_thick_fog === false, 'fog changed')

const sun = sky.sky_renderables.filter(r => r.texture == 'minecraft:textures/environment/sun.png')
assert(sun.length == 1 && sun[0].scale == 30 && sun[0].movement_type == 'TIME_OF_DAY' && sun[0].global_rotation.every(v => v === 0),
    'the sun is where the daylight says it is')

const moons = sky.sky_renderables.filter(r => r.texture.startsWith('dune:'))
assert.strictEqual(moons.length, 2, 'two moons')
// where a body stands at time t (0 = noon): Rx Ry Rz applied to straight up, as the renderer stacks them
function up(r, t) {
    const [x, , z] = r.global_rotation.map(v => v * Math.PI / 180)
    const a = z + t * 2 * Math.PI
    return [-Math.sin(a), Math.cos(a) * Math.cos(x), Math.cos(a) * Math.sin(x)]
}
for (const m of moons) {
    assert(m.global_rotation[1] === 0 && m.movement_type == 'TIME_OF_DAY' && m.blend === true, m.texture + ': movement')
    assert(up(m, 0.5)[1] > 0.6, m.texture + ': not high at midnight')
    assert(up(m, 0)[1] < 0, m.texture + ': up at noon')
    const png = fs.readFileSync(file('assets/dune/textures/environment/' + m.texture.split('/').pop()))
    assert(png.readUInt32BE(16) == 64 && png.readUInt32BE(20) == 64, m.texture + ': size')
}
const [big, small] = moons
assert(big.texture.includes('fist') && small.texture.includes('mouse') && big.scale > small.scale, 'the large moon bears the fist')
const apart = Math.acos(up(big, 0.5).reduce((s, v, i) => s + v * up(small, 0.5)[i], 0)) * 180 / Math.PI
assert(apart > 25, 'the moons overlap: ' + apart)

console.log('moons: ok')
