// What the three town lands stand in the sand (dune_lands_build.js): node tools/test_lands_build.js
const assert = require('assert')
const T = require('./lands_town_fake.js')

const LANDS = {
  arrakeen: { file: 'dune_lands_land_arrakeen.js', plan: 'shell', go: 'ark_go', orders: 0 },
  carthag: { file: 'dune_lands_land_carthag.js', plan: 'cut', go: 'car_go' },
  sietch_tabr: { file: 'dune_lands_land_tabr.js', plan: 'pour', go: 'tab_go' }
}
const count = (t, id) => Object.keys(t.w.blocks).filter(k => t.w.blocks[k] && t.w.blocks[k].id == 'minecraft:' + id).length
const total = t => Object.keys(t.w.blocks).filter(k => t.w.blocks[k]).length
function open(land, before) {
  const d = LANDS[land], t = T.open(d.file, land, d.plan, 1, 7)
  t.op().fact = 'none'
  if (before) before(t)
  return t
}
// the day under way, nobody fighting: the builder has all the time it wants
const begin = t => { const d = LANDS[t.op().land]; t.ready(d.go); aside(t) }
// the players stand aside while it is built (a block waits for whoever is in its place)
const aside = t => { t.p.x = t.op().site.x + 24; t.p.z = t.op().site.z + 24 }
function over(t, why) {
  if (t.op()) {
    t.to(t.op().site)
    t.op().t = 100000
    t.run(3)
  }
  T.empty(t, why)
}
// every block of the operation is written down once, and all that stands is written down (the barrel of a camp aside)
function written(t, why) {
  const keys = t.op().blocks.map(b => b.slice(0, 3).join(','))
  assert.strictEqual(new Set(keys).size, keys.length, why + ': a block written twice')
  return keys.length
}

const WHAT = {
  arrakeen: t => {
    assert.strictEqual(count(t, 'dark_oak_door'), 14, 'seven houses, seven doors')
    assert.strictEqual(count(t, 'lightning_rod'), 2, 'the two guns of the shell plan')
  },
  carthag: t => {
    assert.strictEqual(count(t, 'cracked_polished_blackstone_bricks'), 9, 'the gate of the fort')
    assert(count(t, 'polished_blackstone_bricks') > 200, 'no wall')
    const at = t.spot(45)
    assert(t.op().blocks.some(b => Math.abs(b[0] - at.x) <= 1 && Math.abs(b[2] - at.z) <= 1 && b[3] == 'pad'), 'no pad where the rules want it')
  },
  sietch_tabr: t => assert.strictEqual(count(t, 'water_cauldron'), 9, 'the water of the basin')
}

// only the first ticks of the builder are let through
function half(t) {
  const tick = t.api.ctx.lndbTick
  let k = 0
  t.api.ctx.lndbTick = sv => { if (k++ < 2) tick(sv) }
}

function checks(show) {
  Object.keys(LANDS).forEach(land => {
    const t = open(land)
    begin(t)
    t.run(30)
    WHAT[land](t)
    const doors = t.op().blocks.filter(b => String(t.w.blocks[b.slice(0, 3).join(',')] && t.w.blocks[b.slice(0, 3).join(',')].id) == 'minecraft:dark_oak_door')
    let soft = false
    const cleared = [], run = t.api.s.runCommandSilent
    t.api.s.runCommandSilent = cmd => { const m = /setblock (\S+) (\S+) (\S+) minecraft:air/.exec(cmd); if (m) cleared.push(m.slice(1).join(',')); if (/slow_falling/.test(cmd)) soft = true; return run(cmd) }
    const n = written(t, land)
    if (show) console.log(land, n, 'blocks')
    assert(n > 100 && total(t) >= n, land + ': nothing built')
    assert.deepStrictEqual(t.w.bad, [], land)
    over(t, land)
    assert(soft, land + ': whoever stands on a floor falls when it goes')
    doors.forEach(b => {
      if (!b[4]) return
      assert(cleared.indexOf(b.slice(0, 3).join(',')) >= 0, land + ': the door is never taken down')
      assert(cleared.indexOf(b.slice(0, 3).join(',')) < cleared.indexOf([b[0], b[1] + 1, b[2]].join(',')), land + ': the head of a door goes first, it drops as an item')
    })
    if (land == 'arrakeen') assert.strictEqual(doors.filter(b => b[4]).length, 7, 'the foot of each door is not known')
    // a restart while it is being built: it goes on, the same in the end
    const r = open(land)
    half(r)
    begin(r)
    assert(written(r, land) < n, land + ': the restart is not in the middle')
    r.again()
    aside(r)
    r.run(30)
    WHAT[land](r)
    assert.strictEqual(written(r, land + ' restarted'), n, land + ': not the same after a restart')
    over(r, land + ' restarted')
    // the day ends while it is being built: nothing more is set, nothing is left
    const e = open(land)
    half(e)
    begin(e)
    over(e, land + ' ended while building')
    // a slope: floors are level, the gap under them is filled, nothing is dug
    const h = open(land, t => { t.w.hill = (x, z) => Math.floor((x % 16 + 16) % 16 / 4) })
    begin(h)
    h.run(40)
    WHAT[land](h)
    h.op().blocks.forEach(b => assert(b[1] >= h.w.ground(b[0], b[2]), land + ': dug into the ground'))
    over(h, land + ' on a slope')
    // somebody's ground (a siege field, a claim...) and something made by hand: nothing is set there
    // (taken after the ground was chosen: a ground already held is not chosen)
    const later = (t, change) => { const tick = t.api.ctx.lndbTick; t.api.ctx.lndbTick = () => {}; begin(t); change(); t.api.ctx.lndbTick = tick }
    const held = open(land)
    later(held, () => { held.api.ctx.sgeHolds = () => true })
    held.run(30)
    assert.strictEqual(held.op().blocks.filter(b => b[3]).length, 0, land + ': built on held ground')
    over(held, land + ' held')
    const made = open(land)
    later(made, () => { made.w.soil = () => 'minecraft:oak_planks' })
    made.run(30)
    assert.strictEqual(made.op().blocks.filter(b => b[3]).length, 0, land + ': built over a floor made by hand')
    over(made, land + ' made')
  })
  // a few blocks each tick
  const s = open('carthag'), tick = s.api.ctx.lndbTick
  let most = 0
  s.api.ctx.lndbTick = sv => { const was = total(s); tick(sv); most = Math.max(most, total(s) - was) }
  begin(s)
  s.run(20)
  assert(most > 0 && most <= 120, 'too many blocks in one tick: ' + most)
  // whoever stands where a tub goes is not walled in: it waits, and is set when they have left
  const w = open('sietch_tabr')
  w.ready('tab_go')
  w.run(20)
  const here = w.op().blocks.filter(b => b[3] == 'basin' && b[0] == w.p.x && b[2] == w.p.z && b[1] > w.p.y)
  assert.strictEqual(here.length, 0, 'walled in')
  aside(w)
  w.run(20)
  assert.strictEqual(count(w, 'water_cauldron'), 9, 'never finished after they left')
  over(w, 'walled in')
  // a cliff right under the basin or the fort: the ground is refused, and one where it stands is found
  Array.from([['sietch_tabr', 'water_cauldron', 9], ['carthag', 'cracked_polished_blackstone_bricks', 9]]).forEach(q => {
    const c = open(q[0]), at = c.op().site, x0 = at.x, z0 = at.z
    c.w.hill = (x, z) => x >= x0 && x < x0 + 40 && Math.abs(z - z0) < 12 ? 15 : 0
    c.to(at)
    for (let k = 0; k < 40 && !c.op().site.firm; k++) { c.to(c.op().site); c.run(1) }
    c.ready(LANDS[q[0]].go)
    aside(c)
    c.run(40)
    assert.strictEqual(count(c, q[1]), q[2], q[0] + ': not built on a cliff, and nobody is told')
    c.w.hill = null
  })
  // whoever stands in the hollow that a floor fills is lifted on top of it
  Array.from([-5, 0, 5]).forEach(dz => {
    const u = open('carthag'), tick = u.api.ctx.lndbTick, at = u.op().site
    u.w.hill = (x, z) => x < at.x ? 0 : 9
    u.api.ctx.lndbTick = () => {}
    u.to(at)
    for (let k = 0; k < 40 && !u.op().site.firm; k++) { u.to(u.op().site); u.run(1) }
    u.do('car_go')
    u.p.x = at.x - 3; u.p.z = at.z + dz; u.p.y = u.w.ground(u.p.x, u.p.z)
    const from = u.p.y
    u.api.ctx.lndbTick = sv => {
      tick(sv)
      const x = Math.floor(u.p.x), y = Math.floor(u.p.y), z = Math.floor(u.p.z)
      ;[y, y + 1].forEach(h => assert(!u.w.blocks[[x, h, z].join(',')], 'buried under the fort'))
    }
    u.run(20)
    assert(u.p.y > from + 8, 'the hollow was not filled: ' + u.p.y + ' from ' + from)
  })
  // the gate goes when the wall is open, and stays gone
  s.op().stage = 'keep'
  s.to(s.op().site)
  s.run(5)
  assert.strictEqual(count(s, 'cracked_polished_blackstone_bricks'), 0, 'the gate is still shut')
  s.run(10)
  assert.strictEqual(count(s, 'cracked_polished_blackstone_bricks'), 0, 'the gate comes back')
  over(s, 'gate')
  // the soldiers of a house of Arrakeen come out in front of its door, outside every house
  const a = T.open(LANDS.arrakeen.file, 'arrakeen', 'doors', 1, 7)
  a.ready('ark_go')
  a.run(30)
  for (let door = 1; door <= 7; door++) {
    a.op().door = door
    const at = a.api.g.LANDS_HOOKS.arrakeen.source(a.api.s, a.op(), [a.op().site.x, a.op().site.z], null)
    assert(!a.op().blocks.some(b => String(b[3]).indexOf('house') == 0 && b[0] == at.x && b[2] == at.z && b[1] > a.w.ground(at.x, at.z)), 'out of the door and into a wall')
    const leaves = a.op().blocks.filter(b => b[3] == 'house' + (door - 1)).map(b => a.w.blocks[b.slice(0, 3).join(',')]).filter(b => b && b.id == 'minecraft:dark_oak_door')
    assert(leaves.length == 2 && leaves.every(b => b.open === true), 'the men come out through a shut door')
    assert(Math.hypot(at.x - a.op().site.x, at.z - a.op().site.z) < 14, 'not at the door: ' + JSON.stringify(at))
  }
  assert(Object.keys(a.w.blocks).length > 0)
  over(a, 'doors')
  // the orders given come back as they were
  const o = open('carthag'), paid = o.op().orderKinds.length
  assert(paid == 2 && o.op().orderKinds.every(k => k == 'atreides'), JSON.stringify(o.op().orderKinds))
  o.p.items['dune:muster_atreides'] = 1
  o.p.items['dune:muster_mercenary'] = 0
  o.api.g.landsPlan(o.api.s, o.p, 'buy')
  assert.strictEqual(o.op().plan, 'buy', o.p.told.join())
  assert.strictEqual(o.p.items['dune:muster_mercenary'], 0, 'a house order came back as a mercenary one')
  assert.strictEqual(o.p.items['dune:muster_atreides'], paid, 'orders lost or made')
  // a land we hold already: the card says what the garrison really grows by
  const g = open('carthag'), st = g.api.g.warGet(g.api.s)
  st.own.carthag = 'atreides'
  g.api.g.warPut(g.api.s, st)
  g.op().state = 'plan'
  g.p.told = []
  g.api.g.landsCard(g.api.s, g.p)
  assert(g.p.told.includes('lnd.prizegain.hold') && !g.p.told.includes('lnd.gain'), 'a whole garrison announced for a land already held: ' + g.p.told)
}

const BUILD = 'dune_lands_build.js'
const DEFECTS = [
  ['nothing is built', 'dune_lands.js', 'if (landsHook(op).build) lndbRaise(s, op)', ''],
  ['the blocks are not written down', BUILD, "op.blocks.push(c[3].indexOf('half=lower') < 0 ? [x, y, z, piece.id] : [x, y, z, piece.id, 1])", '0'],
  ['a restart writes nothing', BUILD, 'if (!op.site.lay) op.site.lay = {}', 'op.site.lay = {}'],
  ['the floor follows the sand', BUILD, 'return { f: high,', 'return { f: low,'],
  ['built on anybody', BUILD, 'no: made || held ||', 'no: made ||'],
  ['built over a floor', BUILD, 'no: made || held ||', 'no: held ||'],
  ['doors dropped', 'dune_outpost.js', '.sort((a, b) => b[1] + (b[4] ? 1.5 : 0) - a[1] - (a[4] ? 1.5 : 0))', '.sort((a, b) => b[1] - a[1])'],
  ['walled in', BUILD, 'if (c[1] > 0 && lndbAt(s, x, y, z).length) break', ''],
  ['a fall at the end', 'dune_lands.js', 'if (landsHook(op).build && op.site) joueurs(s)', 'if (false) joueurs(s)'],
  ['buried', BUILD, 'if (c[1] <= 0) lndbLift(s, x, y, z)', ''],
  ['any ground will do', 'dune_lands.js', 'if (!fits) continue', ''],
  ['the door stays shut', 'dune_lands_land_arrakeen.js', 'state.getBlock().setOpen(null, level, state, foot.pos, true)', ''],
  ['all at once', BUILD, 'const LNDB_PER_TICK = 120', 'const LNDB_PER_TICK = 100000'],
  ['the gate stays', 'dune_lands_land_carthag.js', "until: op => op.stage == 'keep' && !!op.phase", 'until: op => false'],
  ['the gate is only forgotten', BUILD, 'frontRun(s, `setblock ${b[0]} ${b[1]} ${b[2]} minecraft:air`)', '0'],
  ['the guns are not there', 'dune_lands_land_arrakeen.js', "op.plan == 'shell' && !!op.phase", 'false'],
  ['out into the wall', 'dune_lands_land_arrakeen.js', 'x + out[0] * 4, z: z + out[1] * 4', 'x, z: z'],
  ['mercenaries for all', 'dune_lands.js', "kinds[i] || 'mercenary'", "'mercenary'"],
  ['the whole garrison announced', 'dune_lands.js', "if (prize == 'hold')", 'if (false)']
]

checks(process.argv[2] == 'x')
T.defects(DEFECTS, () => checks(), 'lands build')
