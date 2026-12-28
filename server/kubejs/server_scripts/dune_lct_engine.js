// priority: 1
// Contest of the Landsraad: rules only, tested with node (tools/test_landsraad.js). The game side is dune_lct.js.
// A brief is one function, one terrain and one pair of constraints that pull against each other. The plot is read
// and judged with the measures of the commissions (dune_commission_engine.js); only 'rise' is added here.

const LCT = {
  side: 16, high: 16, down: 3, least: 5,   // the plot
  pay: [120, 60, 30],  // solari for the first, second, third work of one function; nothing after
  bonus: 60,           // to the better of two works answering the same brief; halved when they are equal
  keep: 40,            // briefs kept in the saved text
  taken: 60            // plots of accepted works that are not given out again
}
// rules: [key of CMS_RULES, numbers...]; mark: the name the player points out; as: what the measures call it
const LCT_FNS = {
  lodging: { rules: [['beds', 4], ['bed_walk'], ['bed_roof']], pairs: ['low', 'tall', 'court', 'stone', 'dim'] },
  cistern: { mark: 'heart', rules: [['tight'], ['reach'], ['water_held', 8, 60]], pairs: ['low', 'tall', 'court', 'dim'] },
  garden: { rules: [['morning', 12], ['plant_water', 4]], pairs: ['low', 'tall', 'court', 'stone', 'dim'] },
  hall: { mark: 'rostrum', rules: [['seats_see', 8], ['hall_doors', 1, 3]], pairs: ['low', 'tall', 'court', 'dim'] },
  watch: { mark: 'lookout', rules: [['tower_high', 8], ['tower_roof'], ['tower_stair']], pairs: ['tall', 'court', 'stone', 'dim'] },
  shelter: { mark: 'heart', rules: [['two_ways'], ['crew', 8], ['heart_roof']], pairs: ['low', 'tall', 'court', 'stone', 'dim'] },
  storehouse: { mark: 'heart', as: 'guard1', rules: [['crates', 3], ['one_door']], pairs: ['low', 'tall', 'court', 'dim'] },
  court: { rules: [['court', 24], ['min_laid', 40]], pairs: ['low', 'tall', 'stone', 'dim'] }
}
// Two constraints that get in each other's way. 'low' and 'tall' cannot both hold, whatever is built.
const LCT_PAIRS = {
  low: [['wall_high', 4], ['min_laid', 140]],
  tall: [['rise', 6], ['max_laid', 180]],
  court: [['court', 16], ['max_laid', 240]],
  stone: [['no_wood'], ['no_metal']],
  dim: [['no_glass'], ['lamps_max', 1]]
}
const LCT_TERRAINS = ['sand', 'rock', 'uneven']

// ---------- the draw ----------
// What an accepted work measured: enough to know which constraints it would already satisfy
function lctSheetOk(rule, sheet) {
  const k = rule[0], n = rule[1]
  if (k == 'wall_high') return sheet.high <= n
  if (k == 'rise') return sheet.high >= n
  if (k == 'min_laid') return sheet.laid >= n
  if (k == 'max_laid') return sheet.laid <= n
  if (k == 'court') return sheet.court >= n
  if (k == 'lamps_max') return sheet.lamps <= n
  return !sheet[k.substring(3)] // no_wood, no_metal, no_glass
}
const lctRefuses = (pair, sheet) => LCT_PAIRS[pair].some(rule => !lctSheetOk(rule, sheet))
// prev: null, or { fn, pair, sheet } of the last accepted work. The new brief asks for another function and another
// pair, and its pair turns that work down.
function lctDraw(rand, prev) {
  let list = []
  Object.keys(LCT_FNS).forEach(fn => LCT_FNS[fn].pairs.forEach(pair => {
    if (prev && (fn == prev.fn || pair == prev.pair || !lctRefuses(pair, prev.sheet))) return
    list.push([fn, pair])
  }))
  // the function first, so that one with many pairs does not come more often
  let fns = []
  list.forEach(x => { if (fns.indexOf(x[0]) < 0) fns.push(x[0]) })
  let fn = fns[Math.floor(rand() * fns.length)]
  let pairs = list.filter(x => x[0] == fn).map(x => x[1])
  return { fn: fn, pair: pairs[Math.floor(rand() * pairs.length)], terrain: LCT_TERRAINS[Math.floor(rand() * LCT_TERRAINS.length)] }
}

// ---------- the plot ----------
// Two corners where the player stood: { box, y0 } or { why, args }
function lctPlot(a, b) {
  if (a.dim != b.dim) return { why: 'dim', args: [] }
  const box = { dim: a.dim, x1: Math.min(a.x, b.x), z1: Math.min(a.z, b.z), x2: Math.max(a.x, b.x), z2: Math.max(a.z, b.z), y1: Math.min(a.y, b.y) - LCT.down }
  box.y2 = box.y1 + LCT.high + LCT.down - 1
  const wx = box.x2 - box.x1 + 1, wz = box.z2 - box.z1 + 1
  if (Math.max(wx, wz) > LCT.side || Math.min(wx, wz) < LCT.least) return { why: 'size', args: [wx, wz, LCT.least, LCT.side] }
  if (Math.abs(a.y - b.y) > 4) return { why: 'slope', args: [] }
  return { box: box, y0: Math.max(a.y, b.y) }
}
// tops: the highest solid block of each column of the bare plot, { sand, y }
function lctGround(tops) {
  if (!tops.length) return { sand: 0, rise: 0 }
  let lo = tops[0].y, hi = tops[0].y, sand = 0
  tops.forEach(t => {
    lo = Math.min(lo, t.y)
    hi = Math.max(hi, t.y)
    if (t.sand) sand++
  })
  return { sand: Math.floor(100 * sand / tops.length), rise: hi - lo }
}
// { ok, got }: share of sand in percent, or difference of height
function lctTerrain(terrain, ground) {
  if (terrain == 'sand') return { ok: ground.sand >= 70, got: ground.sand }
  if (terrain == 'rock') return { ok: ground.sand <= 40, got: 100 - ground.sand }
  if (terrain == 'uneven') return { ok: ground.rise >= 2, got: ground.rise }
  return { ok: true, got: 0 }
}

// ---------- the judging ----------
// a rule asked by both the function and the constraint is said once, with the greater number
const lctRules = brief => {
  const pair = LCT_PAIRS[brief.pair]
  return LCT_FNS[brief.fn].rules.filter(r => !pair.some(q => q[0] == r[0] && q[1] >= r[1])).concat(pair)
}
// levels above the ground that carry a block laid
function lctHigh(g) {
  const l = cmsAll(g, CMS_B.laid)
  let high = 0
  l.forEach(i => { high = Math.max(high, cmsY(g, i) + g.oy - g.y0 + 1) })
  return high
}
// marks: places in the world, by the name the player knows
function lctRule(brief, n, g, marks) {
  const rule = lctRules(brief)[n], f = LCT_FNS[brief.fn], m = {}
  if (f.mark) m[f.as || f.mark] = cmsIdx(g, marks[f.mark])
  let res
  if (rule[0] == 'rise') {
    let high = lctHigh(g)
    res = { ok: high >= rule[1], got: high, at: null, why: null, args: [] }
  } else res = CMS_RULES[rule[0]].apply(null, [g, m].concat(rule.slice(1)))
  return { k: rule[0], need: rule.slice(1), ok: !!res.ok, got: res.got === undefined ? null : res.got,
    at: res.ok || res.at === null || res.at === undefined ? null : cmsAtOf(g, res.at), why: res.ok ? null : res.why, args: res.args || [] }
}
// the measure that separates two works answering the same brief: more is better
function lctMerit(brief, g, marks) {
  const fn = brief.fn
  if (fn == 'lodging') { let beds = cmsBeds(g); return beds.length ? Math.min.apply(null, beds.map(i => g.light[i])) : 0 }
  if (fn == 'cistern') return cmsAll(g, CMS_B.water).length
  if (fn == 'garden') return Number(String(CMS_RULES.morning(g, {}, 0).got).split('/')[0])
  if (fn == 'hall') return cmsSeats(g, cmsIdx(g, marks.rostrum)).see.length
  if (fn == 'watch') return cmsY(g, cmsIdx(g, marks.lookout)) + g.oy - g.y0
  if (fn == 'shelter') return CMS_RULES.crew(g, { heart: cmsIdx(g, marks.heart) }, 0).got
  if (fn == 'storehouse') return cmsCrates(g).length
  return CMS_RULES.court(g, {}, 0).got
}
const lctSheet = g => ({ laid: g.laid, high: lctHigh(g), court: CMS_RULES.court(g, {}, 0).got, lamps: cmsAll(g, CMS_B.lamp).length,
  wood: g.hits.wood !== undefined, metal: g.hits.metal !== undefined, glass: g.hits.glass !== undefined })

// ---------- two works for one brief ----------
// entries { id, name, merit, laid }. 1: the first is better, -1: the second, 0: equal
function lctCompare(a, b) {
  if (a.merit != b.merit) return a.merit > b.merit ? 1 : -1
  if (a.laid != b.laid) return a.laid < b.laid ? 1 : -1
  return 0
}
// done: how many works of this function the player has had accepted before
const lctPay = done => LCT.pay[done] || 0
// Closes a brief with two entries, once: { winner: entry or null, owed: { id: solari } }, or null
function lctSettle(brief) {
  if (brief.settled || brief.entries.length < 2) return null
  const a = brief.entries[0], b = brief.entries[1], side = lctCompare(a, b), owed = {}
  brief.settled = true
  const winner = side > 0 ? a : side < 0 ? b : null
  brief.entries.forEach(e => {
    let sum = winner === e ? LCT.bonus : winner === null ? Math.floor(LCT.bonus / 2) : 0
    // a work of a function paid out already earns no bonus either
    if (sum && e.paid > 0) owed[e.id] = sum
  })
  return { winner: winner, owed: owed }
}
