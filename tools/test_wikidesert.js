// Stillsuit fit and filters, paracompass, baliset and pioneer plants (dune_wikidesert*.js) on the false server of
// tools/fake_game.js, with the real dune_survival.js and dune_green.js.   node tools/test_wikidesert.js
const F = require('./fake_game.js')
const FILES = ['dune_wikidesert_engine.js', 'dune_survival.js', 'dune_green.js', 'dune_wikidesert.js', 'dune_wikidesert_plants.js']
const NAMES = ['WKD', 'WKD_TUNES', 'wkdBonus', 'wkdCache', 'wkdNearest', 'wkdPitch', 'wkdUnder', 'wkdSuitBonus', 'wkdSuitOf', 'wkdFilter',
  'wkdFit', 'wkdCompass', 'wkdPlay', 'wkdOffers', 'wkdSongs', 'wkdPalm', 'wkdDay', 'greenCell', 'greenData', 'greenDay', 'greenKey']

let failed = 0, count = 0
function ok(cond, what) { count++; if (!cond) { failed++; console.log('FAIL', what) } }

function make() {
  const w = F.makeWorld(7)
  w.soil = () => 'minecraft:sand'
  const sounds = [], water = [], reps = []
  let naib = false, sites = []
  const custom = () => {
    const tag = data => ({ data, getBoolean: k => !!data[k], getInt: k => data[k] | 0, putBoolean: (k, v) => { data[k] = v }, putInt: (k, v) => { data[k] = v }, copyTag: () => tag(Object.assign({}, data)) })
    return { tag, data: { CUSTOM_DATA: 'custom' }, custom: { of: t => tag(Object.assign({}, t.data)) } }
  }
  const C = custom()
  const extra = {
    global: { wkdHooks: {} },
    Java: { loadClass: n => n.endsWith('DataComponents') ? C.data : n.endsWith('CustomData') ? C.custom : n.endsWith('CompoundTag') ? function () { return C.tag({}) } : function () {} },
    soundAt: (level, x, y, z, sound, source, volume, pitch) => sounds.push({ sound, source, x, y, z, pitch, t: w.tick }),
    sietchGuest: p => p.house != 'harkonnen', smugNear: () => naib, sietchSays: (p, who, t) => p.told.push(t.key),
    addRep: (p, n, why) => reps.push([p.username, n, why]), getRep: p => p.standing === undefined ? 20 : p.standing,
    deepSites: () => sites, deepBox: () => ({ w: 10, l: 10 }), eraLoad: () => ({}), eraChoice: () => '', hydrated: water,
    BOUCLIER: { isOn: () => false }, wormPending: {}, wormWorld: () => false, wormSpares: () => false, calmGround: () => false, awaitingOath: () => false, eruptionsEpice() {}, stormPlayers: () => []
  }
  const api = F.boot(w, FILES, NAMES, extra)
  return { w, api, x: extra, g: api.g, sounds, water, reps, C, naib: v => { naib = v }, sites: v => { sites = v } }
}

const stack = (C, id, n) => {
  let data = null
  const s = { id: id || 'minecraft:air', count: n === undefined ? 1 : n, get: () => data, set: (k, v) => { data = v }, isEmpty: () => !id || s.count <= 0 }
  return s
}
function human(m, name, x, z, house) {
  const p = F.player(m.w, name, x || 0, z || 0, house || 'fremen')
  const data = {}, slots = {}
  Object.assign(p, {
    persistentData: { getInt: k => data[k] | 0, putInt: (k, v) => { data[k] = v }, getString: k => data[k] || '', putString: (k, v) => { data[k] = v } },
    data, slots, getItemBySlot: s => slots[s] || stack(m.C, null), effects: [], bars: [], crouch: false, sky: true,
    isCrouching() { return this.crouch }, setStatusMessage(t) { this.bars.push(t.key) }, blockPosition: () => ({}),
    mainHandItem: stack(m.C, null), offHandItem: stack(m.C, null)
  })
  p.potionEffects = { add: (id, ticks) => p.effects.push([id, ticks]) }
  p.block = { pos: {}, offset: () => ({ id: 'minecraft:stone' }), down: { id: 'minecraft:stone' } }
  p.level = { dimension: { toString: () => F.DIM }, canSeeSky: () => p.sky, getBlock: m.api.blockAt, server: m.api.s }
  return p
}
const dress = (m, p, kind) => ['head', 'chest', 'legs', 'feet'].forEach(slot => { p.slots[slot] = stack(m.C, (kind || 'dunemm:stillsuit_') + slot) })
const hold = (m, p, id) => { p.mainHandItem = stack(m.C, id); return p.mainHandItem }
const run = (m, n) => F.seconds(m.w, m.api, n)

// ---------- stillsuit ----------
{
  const m = make(), p = human(m, 'Ada'), q = human(m, 'Bo', 2, 0)
  dress(m, p); dress(m, q)
  const sum = (x, n) => { let t = 0; for (let i = 0; i < n; i++) t += m.g.wkdSuitBonus(x); return t }
  ok(sum(p, 10) == 0, 'a plain suit gives nothing more')
  const mine = stack(m.C, 'dune:wkd_filter', 3)
  ok(m.g.wkdFilter(p, p, mine) && mine.count == 2, 'the filters go in and one is used')
  ok(!m.g.wkdFilter(p, p, mine) && mine.count == 2, 'fresh filters are not wasted')
  ok(sum(p, m.g.WKD.filter) == m.g.WKD.filter / 2, 'filters alone: one more water every other cycle')
  ok(sum(p, 20) == 0 && p.told.indexOf('wkd.suit.spent') >= 0, 'filters run out, and it is said')
  ok(m.g.wkdFilter(p, q, mine) && m.g.wkdSuitOf(q).filter == m.g.WKD.friendFilter, 'a friend sets them better')
  p.items['dunemm:spice'] = 10
  m.g.wkdFit(m.api.s, p); ok(!m.g.wkdSuitOf(p).fit && p.items['dunemm:spice'] == 10, 'no fitting away from the naib')
  m.naib(true); p.standing = 3
  m.g.wkdFit(m.api.s, p); ok(!m.g.wkdSuitOf(p).fit, 'no fitting for a stranger')
  p.standing = 20
  m.g.wkdFit(m.api.s, p); ok(m.g.wkdSuitOf(p).fit && p.items['dunemm:spice'] == 10 - m.g.WKD.fitSpice, 'the fitting is paid and kept')
  ok(sum(p, 40) == 20, 'fit alone: one more water every other cycle')
  m.g.wkdFilter(p, p, mine)
  ok(sum(p, 40) == 40, 'fit and filters: one more water every cycle')
  const r = human(m, 'Cy'); dress(m, r, 'dune:fremen_')
  ok(m.g.wkdSuitOf(r).fit, 'the Fremen dress is already fitted')
  const bare = human(m, 'Di')
  ok(m.g.wkdSuitOf(bare) == null && !m.g.wkdFilter(bare, bare, mine), 'no suit, no filters')
  // through the real survival tick: the water of a cycle is 1 + the bonus
  const k = make(), s = human(k, 'Ed'); dress(k, s); s.slots.chest.set(0, k.C.custom.of(k.C.tag({ dune_fit: true })))
  const drunk = []
  k.api.ctx.hydrate = (x, n) => drunk.push(n)
  run(k, 80)
  ok(drunk.length == 4 && drunk.reduce((a, b) => a + b, 0) == 6, 'the survival tick adds the bonus: ' + drunk)
  ok(!m.w.bad.length && !k.w.bad.length, 'stillsuit texts: ' + m.w.bad.concat(k.w.bad))
}

// ---------- paracompass ----------
{
  const m = make(), p = human(m, 'Ada', 100, 100)
  m.api.s.persistentData.putInt('wkd_salt', 12345)
  const c = m.g.wkdNearest(100, 100, 12345, {}, 1)
  ok(c && m.g.wkdCache(Math.floor(c.x / 320), Math.floor(c.z / 320), 12345).x == c.x, 'a cache has a fixed place')
  const spread = new Set()
  for (let i = -6; i < 6; i++) for (let j = -6; j < 6; j++) {
    const a = m.g.wkdCache(i, j, 12345)
    ok(a.x >= i * 320 + 40 && a.x <= i * 320 + 280 && a.z >= j * 320 + 40 && a.z <= j * 320 + 280, 'cache inside its cell ' + a.key)
    spread.add((a.x - i * 320) + ',' + (a.z - j * 320))
  }
  ok(spread.size > 130, 'caches are spread: ' + spread.size)
  m.g.wkdCompass(p)
  ok(p.told.indexOf('wkd.compass.anomaly') >= 0 && p.told.indexOf('wkd.compass.how') >= 0, 'it reads the way')
  p.crouch = true; m.g.wkdCompass(p); p.crouch = false
  ok(p.data.wkd_mark == '100,100', 'the mark is kept')
  m.sites([{ s: 'live', x: 500, z: 500, k: 'x' }]); m.w.data.storm_left = 5
  m.g.wkdCompass(p)
  ok(['wkd.compass.mark', 'wkd.compass.wreck', 'wkd.compass.storm'].every(k => p.told.indexOf(k) >= 0), 'mark, wreck and storm')
  m.sites([{ s: 'seek' }])
  p.x = c.x; p.z = c.z; p.sky = false
  m.g.wkdCompass(p)
  ok(!p.items['dune:solari'] && p.told.indexOf('wkd.compass.above') >= 0, 'no cache opened from under a roof')
  p.sky = true; m.g.wkdCompass(p)
  const got = p.items['dune:solari']
  ok(got >= 4 && got <= 10 && p.items['dune:literjon'] >= 1, 'the cache is opened')
  m.g.wkdCompass(p); ok(p.items['dune:solari'] == got, 'a cache is opened once')
  m.w.tick += 24000 * m.g.WKD.refill
  m.g.wkdCompass(p); ok(p.items['dune:solari'] > got, 'and fills again after ten days')
  p.level.dimension = { toString: () => 'minecraft:overworld' }
  p.told.length = 0; m.g.wkdCompass(p)
  ok(p.told.join() == 'wkd.compass.no_chart', 'nothing off Arrakis')
  ok(!m.w.bad.length, 'compass texts: ' + m.w.bad)
}

// ---------- baliset ----------
{
  const m = make(), p = human(m, 'Ada'), q = human(m, 'Bo', 3, 0), far = human(m, 'Cy', 80, 0)
  Object.keys(m.g.WKD_TUNES).forEach(k => ok(m.g.WKD_TUNES[k].every(n => n[0] >= 0 && n[0] <= 24 && n[1] > 0 && m.g.wkdUnder(n[0]) <= n[0]), 'notes of ' + k))
  ok(m.g.wkdPitch(0) == 0.5 && m.g.wkdPitch(24) == 2, 'two octaves')
  hold(m, p, 'dune:wkd_baliset')
  m.g.wkdPlay(p); m.g.wkdPlay(p)
  run(m, 20)
  ok(m.sounds.length == m.g.WKD_TUNES.dunes.length, 'one air, once: ' + m.sounds.length)
  ok(m.sounds.every(s => s.sound.indexOf('minecraft:block.note_block.') == 0 && s.source == 'record'), 'vanilla note blocks only')
  ok(q.effects.length == 1 && p.effects.length == 1 && !far.effects.length && q.effects[0][1] == m.g.WKD.song, 'those who hear it rest')
  m.g.wkdPlay(p); run(m, 20); ok(q.effects.length == 1, 'once a day')
  ok(!m.reps.length, 'no thanks away from a sietch')
  p.crouch = true; m.g.wkdPlay(p); p.crouch = false
  m.w.tick += 24000; m.sounds.length = 0; m.naib(true)
  hold(m, q, 'dune:wkd_baliset')
  m.g.wkdPlay(p); m.g.wkdPlay(q); run(m, 20)
  const n = m.g.WKD_TUNES.water.length
  ok(m.sounds.filter(s => s.sound.endsWith('guitar')).length == n && m.sounds.filter(s => s.sound.endsWith('banjo')).length >= n - 1, 'the second air, in two voices')
  ok(q.effects.length == 2 && q.effects[1][1] == m.g.WKD.duetSong, 'a duet rests longer')
  ok(m.reps.length == 2 && m.reps.every(r => r[1] == 2 && r[2] == 'wkd'), 'the naib thanks both: ' + JSON.stringify(m.reps))
  m.sounds.length = 0
  m.g.wkdPlay(p); run(m, 1)
  hold(m, p, null); run(m, 20)
  ok(m.sounds.length < n && Object.keys(m.g.wkdSongs).length == 0, 'the air stops when the baliset is put away')
  ok(!m.w.bad.length, 'song texts: ' + m.w.bad)
}

// ---------- plants ----------
{
  const m = make(), p = human(m, 'Ada', 0, 0)
  const key = (x, y, z) => x + ',' + y + ',' + z
  const idAt = (x, y, z) => m.api.blockAt(x, y, z).id
  const ground = (x, z, id) => { m.w.blocks[key(x, 63, z)] = { id } }
  for (let x = -20; x <= 20; x++) for (let z = -20; z <= 20; z++) ground(x, z, 'minecraft:sand')
  const place = (id, x, z) => {
    let cancelled = false
    const before = m.w.blocks[key(x, 64, z)]
    m.w.blocks[key(x, 64, z)] = { id }
    const block = { x, y: 64, z, id, down: m.api.blockAt(x, 63, z) }
    m.api.fire('BlockEvents.placed', { block, level: p.level, player: p, server: m.api.s, cancel: () => { cancelled = true } }, id)
    if (cancelled) { if (before) m.w.blocks[key(x, 64, z)] = before; else delete m.w.blocks[key(x, 64, z)] }
    run(m, 1)
    return !cancelled
  }
  const click = (x, y, z, item) => {
    let cancelled = false
    const held = stack(m.C, item)
    m.api.fire('BlockEvents.rightClicked', { player: p, hand: 'MAIN_HAND', item: held, block: m.api.blockAt(x, y, z), cancel: () => { cancelled = true } }, idAt(x, y, z))
    return { cancelled, held }
  }
  ok(!place('dune:wkd_creosote', 0, 0), 'no creosote on bare sand')
  ok(!place('dune:wkd_shoot', 0, 0), 'no palm on bare sand')
  ground(9, 9, 'minecraft:stone'); ok(!place('dune:wkd_grass', 9, 9), 'no grass on stone')
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ok(place('dune:wkd_grass', x, z), 'grass in sand')
  ok(idAt(1, 63, 0) == 'dunemm:rocksand', 'the grass fixes its sand: ' + idAt(1, 63, 0))
  ok(!place('dune:wkd_creosote', 2, 2), 'creosote not on loose sand')
  for (const [x, z] of [[2, 0], [-2, 0], [0, 2]]) ground(x, z, 'dunemm:rocksand')
  for (const [x, z] of [[2, 0], [-2, 0], [0, 2]]) ok(place('dune:wkd_creosote', x, z), 'creosote on fixed ground among grass')
  ok(idAt(2, 63, 0) == 'minecraft:coarse_dirt', 'the shrubs make soil')
  ground(0, 0, 'minecraft:coarse_dirt')
  ok(place('dune:wkd_shoot', 0, 0), 'the date stone in soil among creosote')
  const no = click(0, 64, 0, 'minecraft:stick'); ok(!no.cancelled, 'a stick waters nothing')
  m.w.blocks[key(0, 67, 0)] = { id: 'minecraft:stone' }
  const blocked = click(0, 64, 0, 'dune:literjon')
  ok(idAt(0, 64, 0) == 'dune:wkd_shoot' && idAt(0, 67, 0) == 'minecraft:stone' && blocked.held.count == 1, 'no palm through a ceiling, no water lost')
  delete m.w.blocks[key(0, 67, 0)]
  const yes = click(0, 64, 0, 'dune:literjon')
  ok(yes.cancelled && yes.held.count == 0, 'the literjon is poured')
  ok(idAt(0, 64, 0) == 'minecraft:jungle_log' && idAt(0, 67, 0) == 'minecraft:jungle_log' && idAt(1, 67, 0) == 'dune:wkd_date_cluster', 'the palm stands with its dates')
  const cell = m.g.greenCell(m.api.s, 0, 0)
  ok(cell.p.length == 1 && cell.w == 1, 'the palm counts in its green region')
  m.api.s.getLevel().hasChunk = () => true
  m.g.greenDay(m.api.s)
  ok(m.g.greenCell(m.api.s, 0, 0).p.length == 1, 'the palm is still counted after a day')
  const pour = click(0, 65, 0, 'dune:literjon')
  ok(pour.cancelled && m.g.greenCell(m.api.s, 0, 0).w >= 1, 'water poured at the palm')
  const bare = (x, y, z) => click(x, y, z, null)
  bare(1, 67, 0); const dates = p.items['dune:wkd_date']
  bare(1, 67, 0)
  ok(dates == 3 && p.items['dune:wkd_date'] == 3 && p.bars.indexOf('wkd.plant.tomorrow') >= 0, 'dates once a day')
  bare(2, 64, 0); ok(p.items['dune:wkd_creosote_leaf'] == 2, 'creosote leaves')
  bare(1, 64, 0); ok(p.items['dune:wkd_grass'] == 1, 'a tuft from the grass')
  m.w.tick += 24000; bare(1, 67, 0); ok(p.items['dune:wkd_date'] == 6, 'and again the next day')
  ok(!m.w.bad.length, 'plant texts and commands: ' + m.w.bad.slice(0, 3))
  // a protected ground: the plant is taken back before its soil changes
  for (let x = 14; x <= 16; x++) ground(x, 14, 'minecraft:sand')
  m.w.blocks[key(15, 64, 14)] = { id: 'dune:wkd_grass' }
  m.api.fire('BlockEvents.placed', { block: { x: 15, y: 64, z: 14, down: m.api.blockAt(15, 63, 14) }, level: p.level, player: p, cancel() {} }, 'dune:wkd_grass')
  delete m.w.blocks[key(15, 64, 14)]
  run(m, 1)
  ok(idAt(15, 63, 14) == 'minecraft:sand', 'no soil changed for a refused plant')
}

// ---------- no plant in the air, none taken back ----------
{
  const m = make(), p = human(m, 'Ada', 0, 0)
  const key = (x, y, z) => x + ',' + y + ',' + z
  const set = (x, y, z, id) => {
    if (id) m.w.blocks[key(x, y, z)] = { id }
    else delete m.w.blocks[key(x, y, z)]
  }
  // what is dug out goes through the player's hand, what is replaced through the plant's own random tick
  const changed = (x, y, z, id) => {
    set(x, y, z, id)
    if (!id || id == 'minecraft:air') m.api.fire('BlockEvents.broken', { level: p.level, block: { x, y, z }, player: p })
    else [[x, y + 1, z], [x, y - 1, z]].forEach(([a, b, c]) => {
      if (there(a, b, c)) m.x.global.wkdHooks.plantTick({ block: { level: p.level, x: a, y: b, z: c } })
    })
    run(m, 1)
  }
  const there = (x, y, z) => m.api.blockAt(x, y, z).id != 'minecraft:air'
  const plants = [['dune:wkd_grass', 'minecraft:sand'], ['dune:wkd_creosote', 'minecraft:coarse_dirt'], ['dune:wkd_shoot', 'minecraft:coarse_dirt']]
  plants.forEach(([id, soil], i) => {
    for (const gone of [null, 'minecraft:stone']) {
      set(i, 63, 0, soil); set(i, 64, 0, id)
      changed(i, 63, 0, soil)
      ok(there(i, 64, 0), id + ' stays on its ground')
      changed(i, 63, 0, gone || 'minecraft:air')
      ok(!there(i, 64, 0), id + ' falls when its ground is ' + (gone || 'dug out'))
    }
  })
  set(5, 67, 0, 'minecraft:jungle_leaves'); set(5, 66, 0, 'dune:wkd_date_cluster')
  changed(5, 65, 0, 'minecraft:stone'); ok(there(5, 66, 0), 'the cluster hangs from its leaves')
  changed(5, 67, 0, null); ok(!there(5, 66, 0), 'and falls with them')
  ok(!m.w.bad.length, 'falling plants: ' + m.w.bad.slice(0, 3))
  // what the registry says of the blocks
  const fs = require('fs'), vm = require('vm'), kept = {}
  const registry = { create: id => {
    const b = new Proxy({ drops: true }, { get: (t, what) => what == 'drops' ? t.drops : () => { if (what == 'noDrops') t.drops = false; return b } })
    kept[id] = b
    return b
  } }
  vm.runInNewContext(fs.readFileSync(require('path').join(__dirname, '../server/kubejs/startup_scripts/dune_wikidesert_items.js'), 'utf8'),
    { global: {}, StartupEvents: { registry: (kind, fn) => { if (kind == 'block') fn(registry) } } })
  ok(!kept['dune:wkd_grass'].drops && !kept['dune:wkd_creosote'].drops, 'a plant that changed its soil is not taken back')
  ok(kept['dune:wkd_shoot'].drops, 'the date stone, which changes nothing, is')
}

// ---------- where they are found ----------
{
  const m = make(), o = (cost, id) => id
  const got = (f, r) => { const l = []; m.g.wkdOffers(f, r, o, l); return l }
  ok(got('fremen', 0).indexOf('dune:wkd_paracompass') < 0 && got('fremen', 10).indexOf('dune:wkd_paracompass') >= 0, 'the Fremen sell the paracompass to friends')
  ok(got('smugglers', 0).indexOf('dune:wkd_baliset') >= 0 && !got('atreides', 50).length, 'the smugglers sell the baliset')
  const made = []
  const recipe = (out) => ({ id: () => made.push(out.replace(/^\dx /, '')) })
  m.api.fire('ServerEvents.recipes', { shapeless: recipe, shaped: recipe })
  ok(['filter', 'paracompass', 'baliset', 'grass', 'creosote'].every(n => made.indexOf('dune:wkd_' + n) >= 0), 'recipes: ' + made)
  const tree = {}
  const node = name => ({ name, sub: [], executes(f) { this.run = f; return this }, then(x) { this.sub.push(x); return this }, requires() { return this } })
  m.api.fire('ServerEvents.commandRegistry', { commands: { literal: node, argument: node }, arguments: { INTEGER: { create: () => ({}) } }, register: n => { tree[n.name] = n } })
  const p = human(m, 'Ada'); dress(m, p); m.naib(true); p.items['dunemm:spice'] = 6
  tree.dune_suit.sub[0].run({ source: { server: m.api.s, player: p } }); run(m, 1)
  ok(m.g.wkdSuitOf(p).fit, '/dune_suit fit')
  tree.dune_suit.run({ source: { server: m.api.s, player: p } }); run(m, 1)
  ok(p.told.indexOf('wkd.suit.status_fit') >= 0, '/dune_suit')
}

console.log(failed ? `test_wikidesert: ${failed} of ${count} FAILED` : `test_wikidesert: ${count} checks passed`)
process.exit(failed ? 1 : 0)
