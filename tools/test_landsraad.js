// The contest of the Landsraad off the game: every brief that can be drawn is built and passes, the brief that follows
// turns that work down, and the money, the plots and the restarts are tried. node tools/test_landsraad.js [part of a name]
// node tools/test_landsraad.js --defects puts faults back into the scripts, one at a time, and checks each is caught.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '..', 'server', 'kubejs')
const only = process.argv[2] == '--defects' ? null : process.argv[2]

// ---------- the small world of the commissions test, taken as it is ----------
const other = fs.readFileSync(path.join(__dirname, 'test_commissions.js'), 'utf8')
const from = other.indexOf('// ---------- a small world'), to = other.indexOf('// ---------- the fourteen works')
assert.ok(from > 0 && to > from, 'test_commissions.js has moved: the fake world was not found')
const source = other.slice(from, to).replace('const ctx = {', 'const ctx = G.ctx = {')

// faults that the tests must catch: [file, what is there, what is put instead]
// (dropping 'pair == prev.pair' from the draw changes nothing: an accepted work never refuses its own pair)
const DEFECTS = {
  'a wrong first corner stays for good': ['dune_lct.js', 'cur.a = null\n    lctSave(s, st)', 'lctSave(s, st)'],
  'the next brief may accept the last work': ['dune_lct_engine.js', '|| !lctRefuses(pair, prev.sheet)', ''],
  'low and tall no longer exclude each other': ['dune_lct_engine.js', "tall: [['rise', 6]", "tall: [['rise', 3]"],
  'a contest is settled twice': ['dune_lct_engine.js', 'brief.settled || ', ''],
  'the same work is paid every time': ['dune_lct.js', 'me.done[brief.fn] = done + 1', 'me.done[brief.fn] = done'],
  'the bonus owed is not struck off': ['dune_lct.js', 'delete st.owed[id]', ''],
  'another colony is built on': ['dune_lct.js', "return 'colony'", 'continue'],
  'an unreadable claim is let through': ['dune_lct.js', "return 'claim'\n    }", "continue\n    }"],
  'two plots overlap': ['dune_lct.js', "if (st.taken.some(b => cmsMeet(mine, b))) return 'taken'", ''],
  'a standing building is handed in': ['dune_lct.js', 'job.g.worked > CMS.bare', 'false'],
  'any ground does': ['dune_lct.js', '!ground.ok', 'false'],
  'the contest is open by default': ['dune_lct.js', '!lctOpen(s) && !(cur && cur.test)', 'false'],
  'two plots are read at once': ['dune_lct.js', 'const lctBusy = s => !!lctMem.job', 'const lctBusy = s => false && !!lctMem.job'],
  'a third builder gets in': ['dune_lct.js', "if (brief.entries.length + lctHolders(st, n) >= 2) return lctNo(p, 'full')", '']
}

const failures = []
function test(name, fn) {
  if (only && name.indexOf(only) < 0) return
  try { fn(); if (!process.env.LCT_DEFECT) console.log('ok   ' + name) } catch (e) {
    failures.push(name)
    if (!process.env.LCT_DEFECT) console.log('FAIL ' + name + '\n     ' + String(e.stack).split('\n').slice(0, 7).join('\n     '))
  }
}

const helpers = new Function('require', 'fs', 'path', 'vm', 'assert', 'root', 'read', 'EN', 'DIM', source.replace(/^const (read|EN|DIM).*$/gm, '') +
  '\n;return { game: game, store: store }')
const read = f => {
  let text = fs.readFileSync(path.join(root, 'server_scripts', f), 'utf8').replace(/\r\n/g, '\n')
  const d = DEFECTS[process.env.LCT_DEFECT]
  if (d && d[0] == f) {
    assert.ok(text.indexOf(d[1]) >= 0, 'the defect finds nothing: ' + process.env.LCT_DEFECT)
    text = text.replace(d[1], d[2])
  }
  return text
}
const EN = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'dune', 'lang', 'en_us.json'), 'utf8'))
const H = helpers(require, fs, path, vm, assert, root, read, EN, 'minecraft:overworld')

const FILES = ['dune_tender_engine.js', 'dune_tender.js', 'dune_commission_engine.js', 'dune_roster.js', 'dune_commission.js', 'dune_lct_engine.js', 'dune_lct.js']
function game() {
  const G = H.game()
  G.colony = null   // (x, z) => { manager: ids } or nothing
  G.claim = null    // (x, z) => [member ids] or nothing
  G.broken = false  // the claims cannot be read
  G.warned = []
  Object.defineProperty(G.server, 'tickCount', { get: () => Math.floor(G.now / 50) })
  G.boot = () => {
    G.queue = []
    G.tree = {}
    const hooks = { commands: [], login: [] }
    Object.assign(G.ctx, {
      console: { info: () => {}, warn: m => { G.warned.push(m); if (!G.broken) throw new Error(m) }, error: m => { throw new Error(m) } },
      PlayerEvents: { loggedIn: fn => hooks.login.push(fn) },
      ServerEvents: { tick: () => {}, commandRegistry: fn => hooks.commands.push(fn) },
      ImmColonies: { getInstance: () => ({ getColonyByPosFromWorld: (l, pos) => {
        const c = G.colony && G.colony(pos.x, pos.z)
        return c ? { getPermissions: () => ({ getRank: id => ({ isColonyManager: () => c.indexOf(String(id)) >= 0 }) }) } : null
      } }) },
      ImmClaims: { api: () => {
        if (G.broken) throw new Error('no claims')
        return { isManagerLoaded: () => true, getManager: () => ({ getChunk: pos => {
          const c = G.claim && G.claim(pos.x, pos.z)
          return c ? { getTeamData: () => ({ getTeam: () => ({ getRankForPlayer: id => ({ isMemberOrBetter: () => c.indexOf(String(id)) >= 0 }) }) }) } : null
        } }) }
      } },
      ImmChunkPos: function (level, pos) { this.x = pos.x; this.z = pos.z }
    })
    vm.createContext(G.ctx)
    G.api = vm.runInNewContext('(function () {' + FILES.map(read).join('\n') +
      '\n;return { LCT, LCT_FNS, LCT_PAIRS, lctMem, lctDraw, lctRefuses, lctRules, lctSheet, lctSettle, lctCompare, lctPlot, lctTerrain, CMS_RULES, cmsGrid, cmsPut, cmsLook, cmsUnpack, cmsIdx, cmsSeats, cmsFrom, cmsFeet, cmsAll, CMS_B } })()', G.ctx)
    const node = name => ({ name: name, kids: [], requires(f) { this.need = f; return this }, executes(f) { this.run = f; return this }, then(k) { this.kids.push(k); return this } })
    const args = { INTEGER: { create: () => ({}), getResult: (c, n) => c.args[n] } }
    hooks.commands.forEach(fn => fn({ commands: { literal: node, argument: node }, arguments: args, register: n => { G.tree[n.name] = n } }))
    G.login = p => hooks.login.forEach(fn => fn({ server: G.server, player: p }))
  }
  // typed by a player: refused like the game does when a branch asks for an operator
  G.send = (p, line) => {
    let n = G.tree.dune_landsraad
    const given = {}
    line.split(' ').filter(w => w).forEach(w => {
      const next = n.kids.find(k => k.name == w) || n.kids.find(k => k.name == 'n')
      assert.ok(next, 'no command: ' + line)
      n = next
      if (n.name == 'n') given.n = Number(w)
      if (n.need) assert.ok(n.need({ hasPermission: () => !!p.op }), 'not allowed: ' + line)
    })
    n.run({ source: { player: p, server: G.server }, args: given })
  }
  G.cmd = (p, line) => { G.send(p, line); G.tick(3) }
  G.long = (p, line) => { G.send(p, line); G.tick(60) }
  G.lct = () => JSON.parse(G.data.dune_lct || '{"num":0,"briefs":{},"players":{},"owed":{},"taken":[]}')
  G.me = p => G.lct().players[p.uuid] || { cur: null, done: {} }
  G.server.persistentData.getBoolean = k => !!G.data[k]
  G.server.persistentData.putBoolean = (k, v) => { G.data[k] = v }
  G.boot()
  return G
}
const go = (p, x, y, z) => { p.x = x + 0.5; p.y = y; p.z = z + 0.5 }
const op = (G, name) => { const p = G.player(name || 'Ana'); p.op = true; return p }
const said = (p, key, from) => p.told.slice(from || 0).some(t => t.key == key)

// ---------- the works: one a function, and what each constraint adds to it ----------
const WALL = 'mud_bricks'
const DOOR = (G, x, z) => { G.put(x, 64, z, 'oak_door', 'half=lower,open=false'); G.put(x, 65, z, 'oak_door', 'half=upper,open=false') }
const BED = (G, x, z, dz) => { G.put(x, 64, z, 'white_bed', 'part=head'); G.put(x, 64, z + dz, 'white_bed', 'part=foot') }
// walls three high and a roof: four levels
const house = (G, x2, z2) => { G.fill(0, 64, 0, x2, 66, z2, WALL); G.fill(1, 64, 1, x2 - 1, 66, z2 - 1, null); G.fill(0, 67, 0, x2, 67, z2, WALL) }
// a ring of walls under the open sky, z 8 and south of it
const ring = (G, side, high) => { G.fill(0, 64, 8, side - 1, 63 + high, 8 + side - 1, WALL); G.fill(1, 64, 9, side - 2, 63 + high, 8 + side - 2, null) }
const WORKS = {
  lodging: {
    build(G) {
      house(G, 6, 6)
      ;[1, 3, 5].forEach(x => BED(G, x, 1, 1))
      BED(G, 2, 5, -1)
      G.fill(0, 64, 4, 0, 65, 4, null)
    }
  },
  cistern: {
    build(G) {
      house(G, 6, 5)
      G.fill(1, 63, 1, 3, 63, 4, 'water')
      DOOR(G, 6, 3)
    },
    mark: [5, 64, 3]
  },
  garden: {
    build(G) {
      G.fill(2, 63, 1, 4, 63, 6, 'farmland')
      G.fill(2, 64, 1, 4, 64, 6, 'wheat')
      ;[2, 5].forEach(z => { G.put(3, 63, z, 'water'); G.put(3, 64, z, null) })
    }
  },
  hall: {
    build(G) {
      house(G, 9, 6)
      for (let x = 1; x <= 7; x++) G.put(x, 64, 4, 'mud_brick_stairs', 'half=bottom')
      G.put(1, 64, 2, 'mud_brick_stairs', 'half=bottom')
      DOOR(G, 0, 3)
    },
    mark: [4, 64, 1]
  },
  watch: {
    build(G) {
      const turn = [[2, 2], [3, 2], [4, 2], [4, 3], [4, 4], [3, 4], [2, 4], [2, 3]]
      turn.forEach((c, k) => G.put(c[0], 64 + k, c[1], WALL))
      G.fill(3, 64, 3, 3, 71, 3, WALL)
      G.fill(0, 75, 0, 6, 75, 6, WALL)
      G.fill(6, 64, 6, 6, 74, 6, WALL)
    },
    mark: [2, 72, 3]
  },
  shelter: {
    build(G) {
      house(G, 6, 6)
      G.fill(0, 64, 3, 0, 65, 3, null)
      G.fill(6, 64, 3, 6, 65, 3, null)
    },
    mark: [3, 64, 3]
  },
  storehouse: {
    build(G) {
      house(G, 6, 5)
      ;[1, 3, 5].forEach(x => G.put(x, 64, 1, 'barrel', { inv: H.store(27) }))
      DOOR(G, 0, 3)
    },
    mark: [3, 64, 3]
  },
  court: { build(G) { ring(G, 7, 4) } }
}
const laidIn = G => Object.keys(G.world).filter(k => +k.split(',')[0] < 16 && !/:(water|air)$/.test(G.world[k].id)).length
// what the constraint asks on top of the work
const PAIR = {
  low(G) {
    // a pavement in the ground itself, east of the work, until enough is laid
    for (let x = 15; x >= 8; x--) for (let z = 0; z <= 15; z++) if (laidIn(G) < 146) G.put(x, 63, z, WALL)
  },
  tall(G) { G.fill(13, 64, 13, 13, 69, 13, WALL) },
  court(G) { ring(G, 6, 3) },
  stone() {},
  dim() {}
}

// takes the brief (a forced one unless it is drawn already), marks a 16 by 16 plot out and builds on it
function plot(G, p, at) {
  const x = at || 0
  go(p, x, 64, 0); G.cmd(p, 'corner')
  go(p, x + 15, 64, 15); G.long(p, 'corner')
}
function work(G, p, fn, pair, wrong) {
  WORKS[fn].build(G)
  if (pair != 'court' || fn != 'court') PAIR[pair](G)
  if (wrong) wrong(G)
  const m = WORKS[fn].mark
  if (m) { go(p, m[0], m[1], m[2]); G.cmd(p, 'mark') }
  go(p, -3, 64, -3)
}
function ready(fn, pair, wrong) {
  const G = game(), p = op(G)
  G.cmd(p, 'test ' + fn + ' ' + pair)
  plot(G, p)
  assert.ok(G.me(p).cur.base, 'the plot was not taken: ' + p.told.slice(-3).map(t => t.key))
  work(G, p, fn, pair, wrong)
  return { G: G, p: p }
}
const failing = (p, from) => p.told.slice(from).filter(t => t.key == 'lct.miss').map(t => t.args.length ? t.args[0].key : '?')
// the plot as the game reads it
function grid(G, p) {
  const cur = G.me(p).cur, box = G.api.lctPlot(cur.a, cur.b).box, g = G.api.cmsGrid(box), level = G.server.getLevel()
  g.y0 = Math.max(cur.a.y, cur.b.y)
  g.goods = { full: {}, dirty: -1 }
  const base = G.api.cmsUnpack(cur.base, g.n), job = { id: 'dormitory', g: g, held: [] }
  for (let i = 0; i < g.n; i++) g.bits.length == i && G.api.cmsPut(g, G.api.cmsLook(level, box, g.ox + i % g.w, g.oy + Math.floor(i / g.up), g.oz + Math.floor(i / g.w) % g.d, job), base)
  return g
}
const refusedBy = (G, pair, g) => G.api.LCT_PAIRS[pair].filter(r => !(r[0] == 'rise' ? high(g) >= r[1] : G.api.CMS_RULES[r[0]].apply(null, [g, {}].concat(r.slice(1))).ok)).map(r => r[0])
function high(g) {
  let h = 0
  for (let i = 0; i < g.n; i++) if (g.bits[i] & 2048) h = Math.max(h, Math.floor(i / g.up) + g.oy - g.y0 + 1)
  return h
}

// ---------- the briefs ----------
const PROBE = game().api
const BRIEFS = []
Object.keys(PROBE.LCT_FNS).forEach(fn => PROBE.LCT_FNS[fn].pairs.forEach(pair => BRIEFS.push([fn, pair])))

// every work that can be accepted: it passes as the game judges it, is paid, and the brief after it turns it down
const sheets = []
BRIEFS.forEach(b => test('brief ' + b[0] + ' + ' + b[1] + ': can be built, is paid, and the next brief refuses it', () => {
  const o = ready(b[0], b[1]), G = o.G, p = o.p
  let n = p.told.length
  G.long(p, 'measure')
  assert.deepStrictEqual(failing(p, n), [])
  assert.ok(said(p, 'lct.ready', n), 'not ready: ' + p.told.slice(n).map(t => t.key))
  assert.strictEqual(G.paid, 0, 'an inspection pays nothing')
  const g = grid(G, p), world = JSON.stringify(Object.keys(G.world))
  n = p.told.length
  G.long(p, 'submit')
  assert.ok(said(p, 'lct.accepted', n), 'not accepted: ' + p.told.slice(n).map(t => t.key))
  assert.strictEqual(G.paid, 120)
  assert.strictEqual(JSON.stringify(Object.keys(G.world)), world, 'a block was changed')
  const prev = G.me(p).prev
  sheets.push(prev)
  assert.strictEqual(G.me(p).cur, null)
  // every brief the draw may give next
  const seen = {}
  for (let k = 0; k < 4000; k++) {
    let r = k * 2654435761 % 4294967296
    const next = G.api.lctDraw(() => (r = (r * 1664525 + 1013904223) % 4294967296) / 4294967296, prev)
    assert.ok(next.fn != b[0] && next.pair != b[1], 'drew ' + next.fn + ' ' + next.pair)
    seen[next.pair] = true
  }
  Object.keys(seen).forEach(pair => assert.ok(refusedBy(G, pair, g).length > 0, 'the next pair ' + pair + ' accepts the work of ' + b.join(' + ') + ' as it stands'))
}))

test('draw: there is always another brief, and it refuses the last work, whatever that work was', () => {
  const api = game().api
  ;[1, 4, 6, 9, 16].forEach(h => [0, 60, 150, 200, 400].forEach(laid => [0, 20].forEach(court => [0, 3].forEach(lamps => [0, 1, 2, 3, 4, 5, 6, 7].forEach(m => {
    const sheet = { high: h, laid: laid, court: court, lamps: lamps, wood: !!(m & 1), metal: !!(m & 2), glass: !!(m & 4) }
    BRIEFS.forEach(b => [0, 0.31, 0.62, 0.999].forEach(r => {
      if (api.lctRefuses(b[1], sheet)) return // such a work would not have been accepted
      const next = api.lctDraw(() => r, { fn: b[0], pair: b[1], sheet: sheet })
      assert.ok(next.fn && next.pair, 'nothing to draw after ' + JSON.stringify(sheet))
      assert.ok(next.fn != b[0] && next.pair != b[1] && api.lctRefuses(next.pair, sheet))
    }))
  })))))
})
test('no single box passes everywhere: low and tall exclude each other in a real world', () => {
  // one great building with a bit of everything, at three heights
  ;[3, 5, 9].forEach(top => {
    const G = game(), p = op(G)
    G.cmd(p, 'test court low'); plot(G, p)
    G.fill(0, 64, 0, 9, 63 + top, 9, WALL); G.fill(1, 64, 1, 8, 62 + top, 8, null); G.fill(0, 64, 5, 0, 65, 5, null)
    ring(G, 8, 4)
    const g = grid(G, p)
    assert.ok(refusedBy(G, 'low', g).length + refusedBy(G, 'tall', g).length > 0, 'a box ' + top + ' high passes low and tall')
  })
  assert.ok(BRIEFS.filter(b => b[1] == 'low').length >= 4 && BRIEFS.filter(b => b[1] == 'tall').length >= 4)
})
test('each constraint can turn a work down, and says which rule', () => {
  const wrong = {
    low: G => G.fill(13, 64, 13, 13, 68, 13, WALL),
    tall: G => G.fill(13, 68, 13, 13, 69, 13, null),
    court: G => G.fill(0, 64, 8, 6, 66, 14, null),
    stone: G => G.put(13, 64, 13, 'oak_planks'),
    dim: G => G.put(13, 64, 13, 'glass')
  }
  Object.keys(wrong).forEach(pair => {
    const o = ready('lodging', pair, wrong[pair]), n = o.p.told.length
    o.G.long(o.p, 'submit')
    assert.ok(failing(o.p, n).length > 0, pair + ': nothing is missing')
    assert.ok(o.p.told.slice(n).some(t => t.key == 'lct.not_ready'))
    assert.ok(o.G.paid == 0 && o.G.me(o.p).cur, pair + ': paid or closed')
  })
})
test('an empty plot passes no brief', () => {
  BRIEFS.forEach(b => {
    const G = game(), p = op(G)
    G.cmd(p, 'test ' + b[0] + ' ' + b[1]); plot(G, p)
    const m = WORKS[b[0]].mark
    if (m) { go(p, m[0], 64, m[2]); G.cmd(p, 'mark') }
    G.long(p, 'submit')
    assert.ok(said(p, 'lct.not_ready'), b.join(' + ') + ' passes on bare sand')
  })
})

// ---------- open or closed ----------
test('closed until an operator opens it; a test brief works meanwhile', () => {
  const G = game(), a = op(G), b = G.player('Bo')
  G.cmd(b, 'draw')
  assert.ok(said(b, 'lct.no.closed') && G.lct().num == 0)
  assert.throws(() => G.send(b, 'on'), /not allowed/)
  assert.throws(() => G.send(b, 'test court low'), /not allowed/)
  assert.throws(() => G.send(b, 'reset'), /not allowed/)
  G.cmd(a, 'test court low')
  G.cmd(b, 'join 1')
  assert.ok(!G.me(b).cur, 'a closed contest was joined')
  G.cmd(a, 'on')
  G.cmd(b, 'draw')
  assert.ok(G.me(b).cur)
  G.cmd(a, 'off')
  const n = b.told.length
  G.cmd(b, 'measure')
  assert.ok(said(b, 'lct.no.closed', n))
})
test('no brief says the same rule twice, and the greater number stays', () => {
  const G = game(), A = G.api
  Object.keys(A.LCT_FNS).forEach(fn => A.LCT_FNS[fn].pairs.forEach(pair => {
    const keys = A.lctRules({ fn: fn, pair: pair }).map(r => r[0])
    assert.strictEqual(new Set(keys).size, keys.length, fn + ' ' + pair)
  }))
  assert.ok(A.lctRules({ fn: 'court', pair: 'low' }).some(r => r[0] == 'min_laid' && r[1] == 140))
})
test('a drawn brief shows its ground, each constraint and the next step', () => {
  const G = game(), a = op(G)
  G.cmd(a, 'on'); G.cmd(a, 'draw')
  const brief = G.lct().briefs[1], keys = a.told.map(t => t.key)
  assert.ok(keys.indexOf('lct.terrain.' + brief.terrain) >= 0)
  assert.strictEqual(keys.filter(k => k == 'lct.need').length, G.api.lctRules(brief).length)
  assert.ok(keys.indexOf('lct.merit.' + brief.fn) >= 0 && keys.indexOf('lct.step.corner_a') >= 0)
  assert.ok(G.buttons.indexOf('/dune_landsraad corner') >= 0)
  G.cmd(a, 'draw')
  assert.ok(said(a, 'lct.no.holding') && G.lct().num == 1)
})

// ---------- the ground ----------
const corners = (G, p, x1, z1, x2, z2) => { go(p, x1, 64, z1); G.cmd(p, 'corner'); go(p, x2, 64, z2); G.long(p, 'corner') }
function holding() { const G = game(), p = op(G); G.cmd(p, 'test court low'); return { G: G, p: p } }
const noPlot = (o, key) => { corners(o.G, o.p, 0, 0, 15, 15); assert.ok(said(o.p, 'lct.no.' + key), key + ': ' + o.p.told.slice(-3).map(t => t.key)); assert.ok(!o.G.me(o.p).cur.base) }
test('ground: never in another\'s colony; a manager of the colony may', () => {
  const o = holding()
  o.G.colony = x => x >= 16 ? [] : null   // a colony holds whole chunks
  corners(o.G, o.p, 8, 0, 23, 15)
  assert.ok(said(o.p, 'lct.no.colony') && !o.G.me(o.p).cur.base)
  o.G.colony = () => [o.p.uuid]
  corners(o.G, o.p, 0, 0, 15, 15)
  assert.ok(o.G.me(o.p).cur.base)
})
test('ground: never on another\'s claim, and a claim that cannot be read counts as another\'s', () => {
  let o = holding()
  o.G.claim = (x, z) => [ 'u-else' ]
  noPlot(o, 'claim')
  o = holding()
  o.G.broken = true
  noPlot(o, 'claim')
  o = holding()
  o.G.claim = () => [o.p.uuid]
  corners(o.G, o.p, 0, 0, 15, 15)
  assert.ok(o.G.me(o.p).cur.base)
})
test('ground: a colony founded over the plot later stops the hand-in', () => {
  const o = ready('court', 'low')
  o.G.colony = () => []
  o.G.long(o.p, 'submit')
  assert.ok(said(o.p, 'lct.no.colony') && o.G.paid == 0 && o.G.me(o.p).cur)
})
test('ground: a plot held by another, an accepted one and one of a commission are not given out', () => {
  const o = ready('court', 'low'), G = o.G, b = op(G, 'Bo')
  G.cmd(b, 'test court tall')
  corners(G, b, 10, 10, 25, 25)
  assert.ok(said(b, 'lct.no.taken'), 'overlaps the plot of another')
  G.long(o.p, 'submit')
  assert.ok(said(o.p, 'lct.accepted'))
  Object.keys(G.world).forEach(k => { delete G.world[k] })
  const n = b.told.length
  corners(G, b, 10, 10, 25, 25)
  assert.ok(said(b, 'lct.no.taken', n), 'overlaps an accepted plot')
  G.data.dune_commission = JSON.stringify({ teams: [], taken: [['minecraft:overworld', 100, 61, 100, 115, 79, 115]], owed: [], stray: [], history: [] })
  const m = b.told.length
  corners(G, b, 105, 105, 118, 118)
  assert.ok(said(b, 'lct.no.taken', m), 'overlaps a commission')
})
test('ground: a building that already stands is refused, and so is the wrong ground', () => {
  const o = holding()
  WORKS.court.build(o.G)
  noPlot(o, 'built')
  const G = game(), p = op(G)
  G.cmd(p, 'on'); G.cmd(p, 'draw')
  const st = G.lct()
  st.briefs[1].terrain = 'rock'
  G.data.dune_lct = JSON.stringify(st)
  corners(G, p, 0, 0, 15, 15)
  assert.ok(said(p, 'lct.no.ground_rock') && !G.me(p).cur.base && !G.me(p).cur.a)
})
test('ground: too large, too small, and marking the corners again', () => {
  const o = holding()
  corners(o.G, o.p, 0, 0, 16, 16)
  assert.ok(said(o.p, 'lct.no.size') && !o.G.me(o.p).cur.base)
  assert.ok(!o.G.me(o.p).cur.a, 'the first corner of a refused plot must be forgotten')
  corners(o.G, o.p, 100, 0, 101, 1)
  assert.ok(!o.G.me(o.p).cur.base && !o.G.me(o.p).cur.a)
  corners(o.G, o.p, 0, 0, 8, 8)
  assert.ok(o.G.me(o.p).cur.base, 'a wrong corner must not stay for good')
  o.G.cmd(o.p, 'corner')
  assert.ok(said(o.p, 'lct.no.fixed'))
})

// ---------- two builders ----------
function duel(second) {
  const G = game(), a = op(G, 'Ana'), b = G.player('Bo'), c = G.player('Cy')
  G.cmd(a, 'on')
  G.cmd(a, 'test court low')
  G.cmd(b, 'join 1')
  G.cmd(c, 'join 1')
  plot(G, a); work(G, a, 'court', 'low')
  plot(G, b, 40)
  // the court of the second, forty blocks to the east
  const w = {}
  Object.keys(G.world).forEach(k => { const v = k.split(',').map(Number); if (v[0] < 16) w[(v[0] + 40) + ',' + v[1] + ',' + v[2]] = G.world[k] })
  Object.assign(G.world, w)
  if (second) second(G)
  return { G: G, a: a, b: b, c: c }
}
test('two builders: a third is refused; the better measure wins the bonus, once', () => {
  // a pillar stands in the first court: one calm cell fewer
  const o = duel(G => G.fill(3, 64, 11, 3, 67, 11, WALL))
  const G = o.G
  assert.ok(said(o.c, 'lct.no.full') && !G.me(o.c).cur)
  G.long(o.a, 'submit')
  assert.ok(said(o.a, 'lct.accepted') && said(o.a, 'lct.waiting'))
  assert.strictEqual(G.paid, 120)
  G.cmd(o.a, 'join 1')
  assert.ok(said(o.a, 'lct.no.answered'))
  G.long(o.b, 'submit')
  assert.ok(said(o.b, 'lct.won') && said(o.a, 'lct.lost'), failing(o.b, 0).join() + ' ' + JSON.stringify(G.lct().briefs[1].entries))
  assert.strictEqual(o.b.paid, 180)
  assert.strictEqual(o.a.paid, 120)
  G.long(o.b, 'submit'); G.login(o.a); G.login(o.b); G.boot(); G.login(o.b)
  assert.strictEqual(G.paid, 300)
  assert.strictEqual(G.api.lctSettle(G.lct().briefs[1]), null)
})
test('two builders: equal works share the bonus', () => {
  const o = duel()
  o.G.long(o.a, 'submit'); o.G.long(o.b, 'submit')
  assert.ok(said(o.a, 'lct.equal') && said(o.b, 'lct.equal'), JSON.stringify(o.G.lct().briefs[1].entries))
  assert.strictEqual(o.a.paid, 150)
  assert.strictEqual(o.b.paid, 150)
})
test('two builders: the winner who is away is paid on coming back, once, even after a restart', () => {
  const o = duel(G => G.put(44, 63, 4, WALL)), G = o.G
  G.long(o.a, 'submit')
  G.players.splice(G.players.indexOf(o.a), 1)
  G.long(o.b, 'submit')
  assert.ok(said(o.b, 'lct.lost'), o.b.told.slice(-4).map(t => t.key))
  assert.strictEqual(o.a.paid, 120)
  assert.strictEqual(G.lct().owed[o.a.uuid], 60)
  G.boot()
  G.players.push(o.a)
  G.login(o.a); G.login(o.a)
  assert.strictEqual(o.a.paid, 180)
})

// ---------- money ----------
test('one function pays 120, then 60, then 30, then nothing, and then no bonus either', () => {
  const G = game(), p = op(G)
  const sums = []
  for (let k = 0; k < 4; k++) {
    const before = G.paid
    G.cmd(p, 'test court low'); plot(G, p, k * 40)
    WORKS.court.build(G); PAIR.low(G)
    const w = {}
    Object.keys(G.world).forEach(key => { const v = key.split(',').map(Number); if (v[0] < 16 && k) { w[(v[0] + k * 40) + ',' + v[1] + ',' + v[2]] = G.world[key]; delete G.world[key] } })
    Object.assign(G.world, w)
    go(p, -3, 64, -3)
    G.long(p, 'submit')
    sums.push(G.paid - before)
  }
  assert.deepStrictEqual(sums, [120, 60, 30, 0])
  const settled = G.api.lctSettle({ entries: [{ id: 'a', merit: 9, laid: 1, paid: 0 }, { id: 'b', merit: 1, laid: 1, paid: 120 }] })
  assert.deepStrictEqual(Object.keys(settled.owed), [])
})

// ---------- restarts, departures, the queue ----------
test('a restart while the plot is marked out or judged costs nothing', () => {
  const G = game(), p = op(G)
  G.cmd(p, 'test court low')
  go(p, 0, 64, 0); G.cmd(p, 'corner'); go(p, 15, 64, 15); G.send(p, 'corner'); G.tick(2)
  G.boot()
  G.tick(40)
  assert.ok(!G.me(p).cur.base)
  plot(G, p)
  assert.ok(G.me(p).cur.base, 'the corners cannot be marked again: ' + p.told.slice(-3).map(t => t.key))
  work(G, p, 'court', 'low')
  G.send(p, 'submit'); G.tick(3)
  G.boot()
  G.tick(60)
  assert.strictEqual(G.paid, 0)
  G.long(p, 'submit')
  assert.strictEqual(G.paid, 120)
})
test('a player who leaves during the reading is not paid behind their back, and may hand in later', () => {
  const o = ready('court', 'low'), G = o.G
  G.send(o.p, 'submit'); G.tick(3)
  G.players.splice(0, 1)
  G.tick(80)
  assert.ok(G.paid == 0 && G.me(o.p).cur && !G.api.lctMem.job)
  G.players.push(o.p)
  G.long(o.p, 'submit')
  assert.strictEqual(G.paid, 120)
})
test('one plot is read at a time on the server', () => {
  const o = ready('court', 'low'), G = o.G, b = op(G, 'Bo')
  G.cmd(b, 'test court tall')
  corners(G, b, 40, 0, 55, 15)
  G.fill(40, 64, 0, 40, 64, 0, WALL)
  G.send(o.p, 'submit'); G.tick(2)
  G.send(b, 'measure'); G.tick(2)
  assert.ok(said(b, 'lct.no.busy'), b.told.slice(-3).map(t => t.key) + ' / ' + o.p.told.slice(-4).map(t => t.key))
  G.tick(80)
  assert.ok(said(o.p, 'lct.accepted'))
})
test('giving up asks twice once the plot is marked out, and frees it', () => {
  const o = ready('court', 'low'), G = o.G
  G.cmd(o.p, 'drop')
  assert.ok(G.me(o.p).cur && said(o.p, 'lct.drop_sure'))
  G.cmd(o.p, 'drop sure')
  assert.ok(!G.me(o.p).cur)
})
test('the saved text stays small', () => {
  const G = game(), p = op(G)
  for (let k = 0; k < 60; k++) { G.cmd(p, 'test court low'); G.cmd(p, 'drop') }
  assert.ok(Object.keys(G.lct().briefs).length <= G.api.LCT.keep + 1)
  assert.ok(G.data.dune_lct.length < 20000)
})

if (process.argv[2] == '--defects') {
  const cp = require('child_process')
  let missed = 0
  Object.keys(DEFECTS).forEach(name => {
    const run = cp.spawnSync(process.execPath, [__filename], { env: Object.assign({}, process.env, { LCT_DEFECT: name }), encoding: 'utf8' })
    const caught = run.status == 1 && /^caught by/m.test(run.stdout)
    if (!caught) missed++
    console.log((caught ? 'ok   ' : 'FAIL ') + 'defect "' + name + '"\n     ' + (run.stdout + run.stderr).trim().split('\n').slice(-1)[0].slice(0, 220))
  })
  console.log(missed ? missed + ' defects NOT caught' : Object.keys(DEFECTS).length + ' defects, all caught')
  process.exit(missed ? 1 : 0)
}
if (process.env.LCT_DEFECT) console.log(failures.length ? 'caught by ' + failures.length + ' test(s): ' + failures.slice(0, 3).join(' / ') : 'not caught')
else console.log(failures.length ? failures.length + ' FAILED' : 'all passed')
process.exit(failures.length ? 1 : 0)
