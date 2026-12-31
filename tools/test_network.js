// The network of Kynes, rules only: node tools/test_network.js
// Each fault is solved here the way a player would: from what the instruments show and what the log says, never from
// the drawn truth. The judge must then agree.
const assert = require('assert'), fs = require('fs'), path = require('path')
const read = f => fs.readFileSync(path.join(__dirname, '../server/kubejs', f), 'utf8')
const LANG = JSON.parse(read('assets/dune/lang/en_us.json'))
const NAMES = 'NET_IDS, NET_DIRS, NET_TOOLS, NET_MARKS, NET_LAYERS, NET_TOOL_AT, netDraw, netSlots, netFixed, netRead, netLog, netJudge, netStack, netPlaces, netBearing, netError, netClue, netNext, netCountDone, netLayers, netRaised'
const g = new Function(read('server_scripts/dune_network_engine.js') + '\nreturn {' + NAMES + '}')()

function known(lines) {
  lines.forEach(l => {
    const keys = [l].concat(l.slice(1).filter(a => String(a).charAt(0) == '@').map(a => [String(a).substring(1)]))
    keys.forEach(k => assert(LANG['dune.' + k[0]] !== undefined, 'no text: ' + k[0]))
    const text = LANG['dune.' + l[0]]
    const want = Math.max(0, (text.match(/%s/g) || []).length, ...(text.match(/%(\d)\$s/g) || []).map(x => +x[1]))
    assert.strictEqual(l.length - 1, want, 'arguments of ' + l[0])
  })
}
const empty = id => g.netSlots(id, g.netDraw(id, 1)).map(() => [])
const put = (id, slot, list) => { const p = empty(id); p[slot] = list; return p }
const dirOf = a => Number(String(a).split('.').pop())
const show = (id, d, name, placed) => { const l = g.netRead(id, d, name, placed || empty(id)); known(l); return l }
const faces = new Set(), rights = [new Set(), new Set(), new Set(), new Set(), new Set(), new Set(), new Set(), new Set(), new Set()]

for (let seed = 1; seed <= 600; seed++) {
  g.NET_IDS.forEach(id => {
    const d = g.netDraw(id, seed)
    assert.strictEqual(JSON.stringify(d), JSON.stringify(g.netDraw(id, seed)))
    g.NET_TOOLS[id].forEach(t => show(id, d, t[0]))
    known(g.netLog(id, d, 4)); known(g.netLog(id, d, 5))
    assert(!g.netJudge(id, d, empty(id), -1).ok, 'nothing placed, station ' + id)
    // no two of our own blocks on one spot, none on a slot
    const spots = g.netFixed(id, d).map(f => f[0] + ',' + f[1] + ',' + f[2])
    assert.strictEqual(new Set(spots).size, spots.length, 'two blocks on one spot, station ' + id)
    const slots = g.netRaised(id) ? g.netSlots(id, d).map(q => q.join()) : []
    g.netFixed(id, d).forEach(f => assert(slots.indexOf(f[0] + ',' + f[2]) < 0, 'a block on a pedestal, station ' + id))
  })

  // 2: the collector goes to the colder of the sides the night wind reaches
  let d = g.netDraw(2, seed)
  const winds = show(2, d, 'vane')[0].slice(1).map(dirOf), dawn = show(2, d, 'dawn')[0].slice(1)
  const pick = winds.sort((a, b) => dawn[a] - dawn[b])[0]
  assert(g.netJudge(2, d, put(2, pick, ['minecraft:white_concrete'])).ok, 'dew, seed ' + seed)
  const dew = []
  for (let i = 0; i < 4; i++) ['minecraft:white_concrete', 'minecraft:black_concrete', 'minecraft:dirt'].forEach(b => { if (g.netJudge(2, d, put(2, i, [b])).ok) dew.push(i + b) })
  assert.deepStrictEqual(dew, [pick + 'minecraft:white_concrete'])
  assert.notStrictEqual(dawn.indexOf(Math.min.apply(null, dawn)), pick, 'the coldest side of all is not a trap')
  rights[2].add(pick)

  // 3: the wall that lets the sand fall in the pit
  d = g.netDraw(3, seed)
  const wind = dirOf(show(3, d, 'vane')[0][1])
  const strong = show(3, d, 'gauge')[0][0] == 'net.r.gauge.strong'
  const tale = show(3, d, 'tale')[0], pit = (tale[0] == 'net.r.tale.lee' ? -1 : 1) * tale[1]
  const slots = g.netSlots(3, d)
  slots.forEach((q, i) => assert.deepStrictEqual(q, [g.NET_DIRS[wind][0] * (2 + 2 * i), g.NET_DIRS[wind][1] * (2 + 2 * i)]))
  let good = 0, said = new Set()
  slots.forEach((q, i) => [['minecraft:sandstone', 1], ['minecraft:cut_sandstone', 2], ['minecraft:iron_bars', 1], ['minecraft:iron_bars', 2]].forEach(w => {
    const lands = 2 + 2 * i - (w[0] == 'minecraft:iron_bars' ? w[1] + 2 : w[1]) - (strong ? 1 : 0)
    const r = g.netJudge(3, d, put(3, i, Array(w[1]).fill(w[0])))
    assert.strictEqual(r.ok, lands == pit, 'the log rule, seed ' + seed)
    said.add(r.why)
    if (r.ok) good++
  }))
  assert(good >= 1 && good <= 3, 'walls that work: ' + good + ', seed ' + seed)
  assert.strictEqual(g.netJudge(3, d, put(3, 0, ['minecraft:sandstone', 'minecraft:iron_bars'])).why, '3.what')

  // 4: solid ground without crust, a slab where the sun shines
  d = g.netDraw(4, seed)
  const probe = show(4, d, 'probe'), scale = show(4, d, 'scale'), sun = show(4, d, 'sun')
  const sound = [0, 1, 2].filter(i => probe[i][0] == 'net.r.probe.solid' && scale[i][0] == 'net.r.scale.clean')
  assert.strictEqual(sound.length, 1)
  const at = sound[0], lid = sun[at][0] == 'net.r.sun.full'
  assert(g.netJudge(4, d, put(4, at, ['create:basin'].concat(lid ? ['minecraft:smooth_stone_slab'] : []))).ok, 'basin, seed ' + seed)
  if (lid) assert.strictEqual(g.netJudge(4, d, put(4, at, ['create:basin'])).why, '4.sun')
  ;[0, 1, 2].filter(i => i != at).forEach(i => assert(!g.netJudge(4, d, put(4, i, ['create:basin', 'minecraft:smooth_stone_slab'])).ok))
  rights[4].add(at + (lid ? 'lid' : ''))

  // 5: four grass then a shrub, on the face away from the wind
  d = g.netDraw(5, seed)
  const lee = (dirOf(show(5, d, 'vane')[0][1]) + 2) % 4
  const plant = (face, list, p) => { const out = p || empty(5); list.forEach((b, i) => { out[face * 6 + i] = [b] }); return out }
  const G = 'dune:wkd_grass', S = 'dune:wkd_creosote'
  assert(g.netJudge(5, d, plant(lee, [G, G, G, G, S])).ok, 'slip face, seed ' + seed)
  for (let f = 0; f < 4; f++) if (f != lee) {
    const r = g.netJudge(5, d, plant(f, [G, G, G, G, S]))
    assert(!r.ok && r.why == '5.face' && r.wither.length == 5)
  }
  assert.strictEqual(g.netJudge(5, d, plant(lee, [G, G, G])).why, '5.few')
  assert.strictEqual(g.netJudge(5, d, plant(lee, [G, G, G, G])).why, '5.bare')
  const early = g.netJudge(5, d, plant(lee, ['dunemm:mesquite_sapling', G]))
  assert(early.why == '5.early' && early.wither.join() == String(lee * 6))
  const soil = show(5, d, 'soil', plant(lee, [G, G, S]))
  assert(soil[lee][2] == 2 && soil[lee][3] == 1 && soil[(lee + 1) % 4][2] == 0)
  faces.add(lee)

  // 6: a post whose ridges the line clears, no higher than needed; the post with the wild needle never
  d = g.netDraw(6, seed)
  const sight = show(6, d, 'sight')
  let works = []
  for (let i = 0; i < 3; i++) for (let h = 1; h <= 6; h++) {
    const clears = (h + 2) / 2 > Math.max(sight[i][2], sight[i][3])
    const least = h == 1 || (h - 1 + 2) / 2 <= Math.max(sight[i][2], sight[i][3])
    const r = g.netJudge(6, d, put(6, i, Array(h).fill('create:metal_girder')))
    if (r.ok) works.push(i)
    // whole courses: the least height is 2r - 1
    if (i != d.wild) assert.strictEqual(r.ok, clears && least, 'relay seed ' + seed + ' post ' + i + ' h ' + h)
    else assert.strictEqual(r.why, '6.wild')
  }
  assert(works.indexOf(d.good) >= 0 && works.indexOf(d.wild) < 0)

  // 7: the cutter which bears the stamp of the rack and the wrap of the log
  d = g.netDraw(7, seed)
  const stamp = show(7, d, 'rack')[0][1].split('.').pop(), wrap = g.netLog(7, d, 4)[1][1].split('.').pop()
  const mine = d.marks.map((m, i) => i).filter(i => g.NET_MARKS.wrap[d.marks[i][0]] == wrap && g.NET_MARKS.stamp[d.marks[i][1]] == stamp)
  assert.strictEqual(mine.length, 1)
  assert(d.marks.filter(m => g.NET_MARKS.wrap[m[0]] == wrap).length == 2 && d.marks.filter(m => g.NET_MARKS.stamp[m[1]] == stamp).length == 2, 'one clue alone decides')
  for (let i = 0; i < 3; i++) assert.strictEqual(g.netJudge(7, d, [], i).ok, i == mine[0])

  // 8: the windtrap faces the wind
  d = g.netDraw(8, seed)
  const from = dirOf(show(8, d, 'vane')[0][1])
  for (let i = 0; i < 4; i++) assert.strictEqual(g.netJudge(8, d, put(8, i, ['dune:windtrap'])).ok, i == from)

  // the eighth station: two lines from the clues cross on it
  const places = g.netPlaces(seed, 1000, -500)
  const l3 = g.netClue(3, seed, places)[1], wrong = g.netClue(6, seed, places)[1], near = g.netClue(5, seed, places)
  known([g.netClue(3, seed, places), g.netClue(6, seed, places), near])
  const l6 = wrong - (near[0] == 'net.clue.5.east' ? 1 : -1) * near[1]
  const ray = deg => [Math.sin(deg * Math.PI / 180), -Math.cos(deg * Math.PI / 180)]
  const a = places[3], b = places[6], u = ray(l3), v = ray(l6), det = u[0] * -v[1] + v[0] * u[1]
  assert(Math.abs(det) > 0.25, 'the two lines are nearly parallel, seed ' + seed)
  const t = ((b[0] - a[0]) * -v[1] + v[0] * (b[1] - a[1])) / det
  const cross = [a[0] + u[0] * t, a[1] + u[1] * t]
  assert(t > 0 && Math.hypot(cross[0] - places[8][0], cross[1] - places[8][1]) < 40, 'the lines miss the eighth, seed ' + seed)
  g.NET_IDS.forEach(i => g.NET_IDS.forEach(j => assert(i == j || Math.hypot(places[i][0] - places[j][0], places[i][1] - places[j][1]) > 150)))
}
assert(faces.size == 4 && rights[2].size == 4 && rights[4].size == 6, 'the draws do not vary')
;[2, 3, 4, 5, 6, 7, 8].forEach(id => { assert(LANG['dune.net.keeper.' + id]); if (id != 3 && id != 5 && id != 6) assert(LANG['dune.net.clue.' + id]) })
assert.strictEqual(g.netNext({}), 2)
assert.strictEqual(g.netNext({ 2: 'a', 4: 'b' }), 3)
assert.strictEqual(g.netNext({ 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 }), undefined)
assert.deepStrictEqual(g.netLayers({}), [])
assert.strictEqual(g.netLayers({ 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 }).length, 5)
g.NET_LAYERS.forEach(l => assert(LANG['dune.net.layer.' + l]))
assert.deepStrictEqual(g.netStack(['a', 'minecraft:air', 'b']), ['a'])
console.log('network: the rules hold over 600 draws')

// the page of the guide says the numbers of the game
{
  const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
  const kube = path.join(__dirname, '../server/kubejs'), book = path.join(kube, 'assets/dune/patchouli_books/guide'), g = vm.createContext({})
  vm.runInContext(fs.readFileSync(path.join(kube, 'server_scripts/dune_network_engine.js'), 'utf8') + '\nthis.want = NET_KIT.map(k => k[1]).concat([NET_PAY, NET_CHOICE_AT]).map(String).sort().join()', g)
  const langs = fs.readdirSync(book).filter(l => fs.existsSync(path.join(book, l, 'entries/sables.json')))
  assert.strictEqual(langs.length, 11, 'eleven languages')
  langs.forEach(l => {
    const page = JSON.parse(fs.readFileSync(path.join(book, l, 'entries/sables.json'), 'utf8')).pages.find(p => p.anchor === 'network')
    assert(page, l + ': no page')
    assert.strictEqual(page.text.match(/\$\(l\)\d+\$\(\)/g).map(m => m.replace(/\D/g, '')).sort().join(), g.want, l + ': other numbers than the game')
  })
}
