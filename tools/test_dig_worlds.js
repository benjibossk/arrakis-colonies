// Excavations of the other worlds (dune_dig_worlds.js), rival diggers (dune_dig_rivals.js) and the halls of the museum
// (dune_dig_museum.js), played against a fake game. Every puzzle is solved from what the player is shown, by a solver
// written here and not taken from the scripts. Defects are then put back in the scripts and each must be seen.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const root = path.join(__dirname, '..', 'server', 'kubejs'), dir = path.join(root, 'server_scripts')
const structure = require('./structure_blocks.js')
const FILES = ['dune_long.js', 'dune_dig_engine.js', 'dune_dig_more.js', 'dune_dig.js', 'dune_dig_fields.js',
  'dune_dig_worlds.js', 'dune_dig_rivals.js', 'dune_dig_museum.js']
const REAL = {}
FILES.forEach(f => { REAL[f] = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r/g, '') })
const LANGS = ['de_de', 'en_us', 'es_es', 'fr_fr', 'it_it', 'ja_jp', 'ko_kr', 'pl_pl', 'pt_br', 'ru_ru', 'zh_cn']
const lang = {}
LANGS.forEach(l => { lang[l] = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'dune', 'lang', l + '.json'), 'utf8')) })
const plain = x => JSON.parse(JSON.stringify(x))
const DIMS = { arrakis: 'dune:arrakis', caladan: 'dune:caladan', giedi: 'dune:giedi_prime', kaitain: 'dune:kaitain', salusa: 'dune:salusa_secundus' }
const WORLDS = ['caladan', 'giedi', 'kaitain', 'salusa']

// ---------- the fake game ----------
function game(src) {
  let seed = 7
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  const store = {}, handlers = {}, said = [], commands = [], saved = {}, entities = [], claims = new Set(), unloaded = new Set()
  const on = name => f => { (handlers[name] = handlers[name] || []).push(f) }
  const levels = {}
  const key = (x, y, z) => x + ',' + y + ',' + z
  function level(dim) {
    if (levels[dim]) return levels[dim]
    const blocks = new Map(), things = new Map()
    const idAt = (x, y, z) => blocks.get(key(x, y, z)) || (y <= 70 ? 'minecraft:sand' : 'minecraft:air')
    const lvl = {
      dimension: dim, blocks: blocks, things: things, idAt: idAt, server: null,
      getChunkSource: () => ({ getChunkNow: (cx, cz) => unloaded.has(dim) ? null : {
        getBlockEntities: () => ({ forEach: f => things.forEach((full, k) => {
          const [x, y, z] = k.split(',').map(Number)
          if (x >> 4 == cx && z >> 4 == cz) f({ getX: () => x, getY: () => y, getZ: () => z }, { isEmpty: () => !full })
        }) })
      } }),
      getHeight: (t, x, z) => { for (let y = 120; y > 70; y--) if (idAt(x, y, z) != 'minecraft:air') return y + 1; for (let y = 70; y > 40; y--) if (idAt(x, y, z) != 'minecraft:air') return y + 1; return 41 },
      getBlock: (x, y, z) => ({ id: idAt(x, y, z) }),
      getBlockEntity: () => null,
      setBlock: (pos, state) => blocks.set(key(pos.x, pos.y, pos.z), state.id),
      getEntities: () => ({ forEach: f => entities.filter(e => e.dim === dim && !e.gone && !e.hidden).forEach(f) })
    }
    lvl.server = server
    return (levels[dim] = lvl)
  }
  function mob(dim, x, y, z, tags, noai) {
    const e = {
      dim: dim, x: x, y: y, z: z, noai: noai, health: 20, gone: false, hidden: false, type: 'minecolonies:camppirate',
      getTags: () => ({ contains: t => tags.indexOf(t) >= 0 }), isAlive: () => e.health > 0 && !e.gone,
      discard: () => { e.gone = true }, setNoAi: v => { e.noai = v }, getHealth: () => e.health, getMaxHealth: () => 20,
      teleportTo: (a, b, c) => { e.x = a; e.y = b; e.z = c }, isPlayer: () => false
    }
    entities.push(e)
    return e
  }
  function run(c) {
    commands.push(c)
    let m = /^give (\S+) (\S+?)\[minecraft:custom_data=\{dune_find:"([^"]+)"\}/.exec(c)
    if (m) { server.players.find(p => p.username == m[1]).inv.push(sherd(m[3])); return }
    if (/^effect give /.test(c) || / run playsound /.test(c)) return
    const d = /^execute in (\S+) (?:run )?(.*)$/.exec(c)
    assert(d, 'command without a dimension: ' + c)
    const lvl = level(d[1]), body = d[2]
    m = /^place template (\S+) (-?\d+) (-?\d+) (-?\d+)/.exec(body)
    if (m) {
      const x0 = +m[2], y0 = +m[3], z0 = +m[4], t = saved[m[1]], st = t ? null : structure(m[1]), size = t ? [t.size.x, t.size.y, t.size.z] : st.size
      let i = 0
      for (let x = 0; x < size[0]; x++) for (let y = 0; y < size[1]; y++) for (let z = 0; z < size[2]; z++) {
        const id = t ? t.at[i++] : st.at(x, y, z)
        if (id) lvl.blocks.set(key(x0 + x, y0 + y, z0 + z), id)
      }
      return
    }
    m = /^fill (-?\d+) (-?\d+) (-?\d+) (-?\d+) (-?\d+) (-?\d+) (\S+)( replace minecraft:air)?$/.exec(body)
    if (m) {
      for (let x = +m[1]; x <= +m[4]; x++) for (let y = +m[2]; y <= +m[5]; y++) for (let z = +m[3]; z <= +m[6]; z++)
        if (!m[8] || lvl.idAt(x, y, z) == 'minecraft:air') lvl.blocks.set(key(x, y, z), m[7])
      return
    }
    if (/^effect give \S+ minecraft:slow_falling 60 0 true$/.test(body)) return
    m = /^tp (\S+) (\S+) (\S+) (\S+)$/.exec(body)
    if (m) { const p = server.players.find(q => q.username == m[1]); p.x = +m[2]; p.y = +m[3]; p.z = +m[4]; return }
    m = /^summon minecolonies:camppirate (\S+) (\S+) (\S+) (\{.*\})$/.exec(body)
    if (m) {
      assert(/"translate":"dune\.dgw\.rival\.name","insertion":"dune:contrebande\/knight"/.test(m[4]), 'a man in relief under a translated name')
      mob(d[1], +m[1], +m[2], +m[3], JSON.parse(/Tags:(\[[^\]]*\])/.exec(m[4])[1]), /NoAI:1b/.test(m[4]))
      return
    }
    assert.fail('command not understood: ' + c)
  }
  const server = {
    tickCount: 0, players: [], time: 0, difficulty: 2,
    persistentData: { getString: k => store[k] || '', putString: (k, v) => { store[k] = String(v) }, getInt: k => store[k] || 0 },
    getLevel: dim => level(String(dim)),
    overworld: () => ({ time: server.time }),
    getWorldData: () => ({ getDifficulty: () => ({ getId: () => server.difficulty }) }),
    getStructureManager: () => ({
      getOrCreate: id => ({ fillFromWorld: (lvl, from, size) => {
        saved[id] = { size: size, at: [] }
        for (let x = 0; x < size.x; x++) for (let y = 0; y < size.y; y++) for (let z = 0; z < size.z; z++) saved[id].at.push(lvl.idAt(from.x + x, from.y + y, from.z + z))
      } }),
      save: () => true
    }),
    runCommandSilent: run, scheduleInTicks: (n, f) => f()
  }
  const sherd = id => ({ id: id, isEmpty: () => false, get: () => ({ copyTag: () => ({ getString: () => id }) }) })
  const TR = function (k) {
    const t = { key: 'dune.' + k, args: Array.prototype.slice.call(arguments, 1), color: () => t }
    LANGS.forEach(l => {
      assert(lang[l][t.key] !== undefined, l + ' lacks ' + t.key)
      assert.strictEqual((lang[l][t.key].match(/%(\d\$)?s/g) || []).length, t.args.length, l + ': arguments of ' + t.key)
    })
    return t
  }
  const sandbox = {
    Math: Object.assign(Object.create(Math), { random: rnd }), Object: Object, JSON: JSON, Array: Array,
    console: { info: () => {}, error: () => {} },
    ServerEvents: { tick: on('tick'), recipes: () => {}, commandRegistry: () => {} },
    BlockEvents: { rightClicked: on('click'), broken: on('broken') },
    PlayerEvents: { loggedIn: on('login') }, EntityEvents: { death: on('death') },
    Java: { loadClass: () => ({ CUSTOM_DATA: 'custom_data' }) },
    TR: TR,
    Text: { of: t => ({ append: () => ({ color: () => ({ key: t }) }) }), translate: k => k },
    Item: { of: (id, n) => ({ id: id, n: n || 1 }) },
    Block: { getBlock: id => ({ defaultBlockState: () => ({ id: id }) }) },
    $Pos: function (x, y, z) { this.x = x; this.y = y; this.z = z },
    $Hauteur: { WORLD_SURFACE_WG: 0, MOTION_BLOCKING_NO_LEAVES: 1 },
    greenStage: () => 0, greenFree: (l, x, z) => !claims.has(l.dimension), deepSites: () => [],
    frontPlayerCount: () => server.players.length, stormWarn: () => {}, STORM_WARN: 1200,
    soundAt: (l, x, y, z, id, source) => { assert(l && l.server, 'soundAt takes a level'); assert(['block', 'player', 'neutral'].indexOf(source) >= 0) },
    dvKeyOfDim: d => Object.keys(DIMS).find(k => DIMS[k] === String(d)) || null, dvStored: () => ({ x: 0, z: 0 }),
    dvPick: () => {}, dvTellraw: () => {}, dvButton: k => { TR(k); return {} },
    dvGive: require('./fake_give.js'), dvCount: (p, id) => p.items[id] || 0, dvTake: (p, id, n) => { assert((p.items[id] || 0) >= n, 'took more than carried: ' + id); p.items[id] -= n },
    addRep: (p, n, why, f) => { assert(lang.fr_fr['dune.why.' + why], 'no reason text: ' + why); p.rep[f] = (p.rep[f] || 0) + n },
    routesPay: (p, n) => { p.items['dune:solari'] = (p.items['dune:solari'] || 0) + n },
    planGift: () => true, eraDeed: () => {},
    playerNamed: (s, name) => s.players.find(p => p.username == name) || null
  }
  const c = vm.createContext(sandbox)
  const load = () => {
    Object.keys(handlers).forEach(k => delete handlers[k])
    vm.runInContext(FILES.map(f => src[f]).join('\n').replace(/^(const|let) /gm, 'var '), c)
  }
  load()
  function player(name, dim) {
    const p = {
      username: name, level: level(dim), x: 0, y: 72, z: 0, items: {}, rep: {}, inv: [], crouch: false, server: server,
      give: i => { p.items[i.id] = (p.items[i.id] || 0) + i.n }, tell: t => said.push(t), isCrouching: () => p.crouch, isPlayer: () => true,
      getInventory: () => ({ getContainerSize: () => p.inv.length, getItem: i => p.inv[i] })
    }
    server.players.push(p)
    return p
  }
  const tick = n => { for (let i = 0; i < (n || 1); i++) { server.tickCount++; server.time++; handlers.tick.forEach(f => f({ server: server })) } }
  const click = (p, held, pos) => {
    let cancelled = false
    server.tickCount += 6
    handlers.click.forEach(f => { if (!cancelled) f({ player: p, server: server, hand: 'MAIN_HAND', item: { id: held }, block: pos, cancel: () => { cancelled = true } }) })
    return cancelled
  }
  const broken = (p, pos) => { let kept = false; handlers.broken.forEach(f => f({ player: p, server: server, block: pos, cancel: () => { kept = true } })); return kept }
  const death = en => handlers.death.forEach(f => f({ server: server, entity: en }))
  const heard = k => said.some(t => t.key === 'dune.' + k)
  return { c, server, level, player, tick, click, broken, death, said, heard, commands, entities, claims, unloaded, mob, sherd, store, load, rnd, idAt: (dim, x, y, z) => level(dim).idAt(x, y, z) }
}

// ---------- solving from what is shown ----------
const PERMS = list => list.length < 2 ? [list] : [].concat(...list.map((v, i) => PERMS(list.slice(0, i).concat(list.slice(i + 1))).map(q => [v].concat(q))))
const board = (g, run, dim) => { const o = plain(g.c.dgwOrigin(run)); return { o, at: (x, y, z) => ({ x: o.x + x, y: o.y + y, z: o.z + z }), id: (x, y, z) => g.idAt(dim, o.x + x, o.y + y, o.z + z) } }
const run = g => g.c.dgwLoad(g.server).run

const SOLVE = {
  // lamps: the nine blocks are seen; every set of presses is tried on them
  caladan(g, p, b) {
    const lit = () => [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => b.id(1 + 2 * (i % 3), 1, 1 + 2 * Math.floor(i / 3)) == 'minecraft:sea_lantern' ? 1 : 0)
    const press = (l, i) => l.map((v, k) => Math.abs(k % 3 - i % 3) + Math.abs(Math.floor(k / 3) - Math.floor(i / 3)) <= 1 ? 1 - v : v)
    const from = lit(), ways = []
    assert(from.indexOf(0) >= 0, 'not solved when it opens')
    for (let m = 0; m < 512; m++) {
      let l = from
      for (let i = 0; i < 9; i++) if (m >> i & 1) l = press(l, i)
      if (l.every(v => v == 1)) ways.push(m)
    }
    assert.strictEqual(ways.length, 1, 'one set of presses')
    for (let i = 0; i < 9; i++) if (ways[0] >> i & 1) assert(g.click(p, 'minecraft:air', b.at(1 + 2 * (i % 3), 1, 1 + 2 * Math.floor(i / 3))))
  },
  // lockers: the six plates are read; exactly two true
  giedi(g, p, b) {
    const read = []
    for (let i = 0; i < 6; i++) {
      g.said.length = 0
      assert(g.click(p, 'minecraft:air', b.at(1 + 3 * (i % 3), 1, 1 + 3 * Math.floor(i / 3))))
      const t = g.said.find(x => x.key.indexOf('dune.dgw.lockers.') == 0)
      assert(t && t.args[0] == i + 1, 'the plate is read')
      read.push([t.key.split('.').pop()].concat(t.args.slice(1)))
    }
    const truth = (pl, x) => pl[0] == 'here' ? x == pl[1] : pl[0] == 'not' ? x != pl[1] : pl[0] == 'either' ? x == pl[1] || x == pl[2] : x != pl[1] && x != pl[2]
    const fit = [1, 2, 3, 4, 5, 6].filter(x => read.filter(pl => truth(pl, x)).length == 2)
    assert.strictEqual(fit.length, 1, 'one locker: ' + JSON.stringify(read))
    const i = fit[0] - 1
    g.click(p, 'minecraft:brush', b.at(1 + 3 * (i % 3), 1, 1 + 3 * Math.floor(i / 3)))
  },
  // banners: the clues are read on the white stone, the seats turned, the lodestone touched
  kaitain(g, p, b) {
    g.said.length = 0
    g.click(p, 'minecraft:air', b.at(2, 1, 5))
    const colours = ['red', 'blue', 'green', 'yellow', 'white']
    const clues = g.said.filter(t => t.key.indexOf('dune.dgw.clue.') == 0).map(t => [t.key.split('.').pop(), t.args[0].key.split('.').pop(),
      typeof t.args[1] == 'number' ? t.args[1] - 1 : t.args[1].key.split('.').pop()])
    assert(clues.length, 'clues are given')
    const ok = (c, q) => { const i = q.indexOf(c[1]); if (c[0] == 'notat') return i != c[2]; const j = q.indexOf(c[2]); return c[0] == 'before' ? i < j : c[0] == 'beside' ? Math.abs(i - j) == 1 : Math.abs(i - j) > 1 }
    const fit = PERMS(colours).filter(q => clues.every(c => ok(c, q)))
    assert.strictEqual(fit.length, 1, 'one order: ' + JSON.stringify(clues))
    clues.forEach((c, k) => assert(PERMS(colours).filter(q => clues.every((d, j) => j == k || ok(d, q))).length > 1, 'no idle clue'))
    for (let i = 0; i < 5; i++) for (let guard = 0; b.id(i * 2, 1, 2) != 'minecraft:' + fit[0][i] + '_concrete'; guard++) {
      assert(guard < 6)
      g.click(p, 'minecraft:air', b.at(i * 2, 1, 2))
    }
    g.click(p, 'minecraft:air', b.at(4, 1, 5))
  },
  // plates: the colours of the board are the counts
  salusa(g, p, b) {
    const shades = ['white', 'yellow', 'orange', 'red', 'brown'], shown = {}
    for (let i = 0; i < 16; i++) {
      const m = /^minecraft:(\w+)_terracotta$/.exec(b.id(1 + i % 4, 1, 1 + Math.floor(i / 4)))
      if (m) shown[i] = shades.indexOf(m[1])
    }
    const near = (a, c) => a != c && Math.abs(a % 4 - c % 4) <= 1 && Math.abs(Math.floor(a / 4) - Math.floor(c / 4)) <= 1
    const fits = []
    for (let m = 0; m < 65536; m++) {
      const set = [...Array(16).keys()].filter(i => m >> i & 1)
      if (set.length != 4 || set.some(i => shown[i] !== undefined)) continue
      if (Object.keys(shown).every(k => set.filter(i => near(i, +k)).length == shown[k])) fits.push(set)
    }
    assert.strictEqual(fits.length, 1, 'one place for the four caches: ' + JSON.stringify(shown))
    fits[0].forEach(i => g.click(p, 'minecraft:brush', b.at(1 + i % 4, 1, 1 + Math.floor(i / 4))))
    g.click(p, 'minecraft:air', b.at(6, 1, 2))
  }
}
// walks to the marks, which give one place
function arrive(g, p) {
  const r = run(g), at = plain(g.c.digSolve(r.marks))
  assert.deepStrictEqual(at, { x: r.x, z: r.z }, 'the two marks give one place')
  p.x = at.x
  p.z = at.z
  g.tick(40)
  assert.strictEqual(run(g).phase, 'puzzle', 'the site is built')
}
const snapshot = (g, dim, site, planet) => {
  const c = plain(g.c.dgwCorner(planet, site)), b = plain(g.c.dgwBox(planet)), out = []
  for (let x = -1; x <= b.w; x++) for (let z = -1; z <= b.d; z++) for (let y = 70 - 7; y <= 70 + b.h; y++) out.push(g.idAt(dim, c.x + x, y, c.z + z))
  return out
}
const bare = (g, dim, site, planet) => snapshot(g, dim, site, planet).join() === (() => {
  const b = plain(g.c.dgwBox(planet)), out = []
  for (let x = -1; x <= b.w; x++) for (let z = -1; z <= b.d; z++) for (let y = 70 - 7; y <= 70 + b.h; y++) out.push(y <= 70 ? 'minecraft:sand' : 'minecraft:air')
  return out.join()
})()

// ---------- the suite ----------
function suite(src, rounds) {
  const g = game(src), c = g.c
  // every world, several boards: solved from what is seen, paid, ground given back
  WORLDS.forEach(planet => {
    const dim = DIMS[planet]
    g.server.players.length = 0
    const p = g.player('ann', dim), q = g.player('bob', dim)
    for (let n = 0; n < rounds; n++) {
      p.x = 300; p.z = 40 * n; q.x = 300; q.z = 40 * n
      g.said.length = 0
      c.dgwStart(g.server, p)
      assert.strictEqual(run(g).planet, planet)
      assert(Math.hypot(run(g).x, run(g).z) >= 100, 'away from the port')
      arrive(g, p)
      const site = plain(run(g).site)
      assert(!bare(g, dim, site, planet))
      assert(p.items['minecraft:brush'] >= 1 && q.items['minecraft:brush'] >= 1, 'a brush for the team')
      const b = board(g, run(g), dim)
      assert(g.broken(p, b.at(1, 1, 1)) || planet == 'kaitain', 'the board cannot be broken')
      SOLVE[planet](g, p, b)
      assert.strictEqual(run(g).phase, 'choose', planet + ' solved')
      const money = p.items['dune:solari'] || 0, rep = JSON.stringify(p.rep), choice = ['sell', 'give', 'show'][n % 3]
      c.dgwChoose(g.server, p, choice)
      assert.strictEqual(run(g).phase, 'done')
      if (n == 0) assert.strictEqual(p.items['dune:solari'] - money, Math.round(c.DGW_WORLDS[planet].price * c.digScale(2) / 2), 'a sale is shared')
      if (n == 1) assert.strictEqual(JSON.stringify(p.rep), planet == 'kaitain' || n ? JSON.stringify(p.rep) : rep)
      const paid = JSON.stringify([p.rep, p.items])
      c.dgwChoose(g.server, p, 'sell'); c.dgwChoose(g.server, p, 'give')
      assert.strictEqual(JSON.stringify([p.rep, p.items]), paid, 'paid once')
      g.tick(200)
      assert.strictEqual(c.dgwLoad(g.server).old.length, 1, 'not under their feet')
      p.x += 500; q.x += 500
      g.unloaded.add(dim)
      g.tick(200)
      assert.strictEqual(c.dgwLoad(g.server).old.length, 1, 'not on unloaded ground')
      g.unloaded.delete(dim)
      g.tick(200)
      assert.strictEqual(c.dgwLoad(g.server).old.length, 0)
      assert(bare(g, dim, site, planet), planet + ': the ground is given back')
    }
    // a site already studied pays only a sale, and less
    assert(c.dgwLoad(g.server).done[planet] >= 1)
  })

  // the branches, on a new game
  const h = game(src), k = h.c
  const open = (planet, name) => {
    const p = h.server.players.find(x => x.username == name) || h.player(name, DIMS[planet])
    p.level = h.level(DIMS[planet]); p.x = 300; p.z = 0
    k.dgwStart(h.server, p)
    arrive(h, p)
    return p
  }
  const stranger = h.player('zed', 'dune:arrakis')
  k.dgwStart(h.server, stranger)
  assert(h.heard('dgw.nowhere'))
  k.dgwStatus(h.server, stranger); k.dgwRecover(h.server, stranger); k.dgwLeave(h.server, stranger)
  assert(h.heard('dgw.none'))
  // lamps: the oil runs out after 24 touches
  let p = open('caladan', 'ann')
  k.dgwStart(h.server, p)
  assert(h.heard('dgw.busy'))
  k.dgwChoose(h.server, p, 'sell')
  assert(h.heard('dgw.not_now'))
  for (let i = 0; i < 24; i++) h.click(p, 'minecraft:air', board(h, run(h), DIMS.caladan).at(1, 1, 1))
  assert.strictEqual(run(h).outcome, 'buried')
  assert(h.heard('dgw.spoiled') && h.heard('dgw.lamps.left'))
  // lockers: two wrong lockers bury the site; the same locker twice costs nothing
  p = open('giedi', 'ann')
  let b = board(h, run(h), DIMS.giedi)
  const right = plain(k.dgwHolds(run(h).f.plates))[0], wrong = [0, 1, 2, 3, 4, 5].filter(i => i != right)
  const locker = i => b.at(1 + 3 * (i % 3), 1, 1 + 3 * Math.floor(i / 3))
  h.click(p, 'minecraft:brush', locker(wrong[0])); h.click(p, 'minecraft:brush', locker(wrong[0]))
  assert.strictEqual(run(h).f.tries, 1)
  // a restart in the middle: the same plates, the same opened locker
  const before = JSON.stringify(run(h).f)
  h.load()
  assert.strictEqual(JSON.stringify(run(h).f), before, 'kept over a restart')
  h.click(p, 'minecraft:brush', locker(wrong[1]))
  assert.strictEqual(run(h).outcome, 'buried')
  // banners: three wrong judgements; a reconnection gives the brush and the clues back
  p = open('kaitain', 'ann')
  b = board(h, run(h), DIMS.kaitain)
  h.server.players.splice(h.server.players.indexOf(p), 1)
  p = h.player('ann', DIMS.kaitain)
  h.said.length = 0
  k.dgwRecover(h.server, p)
  assert(p.items['minecraft:brush'] == 1 && h.said.some(t => t.key.indexOf('dune.dgw.clue.') == 0), 'brush and clues again')
  // somebody elsewhere neither enters the file nor closes it while its team is here
  const seen = run(h).phase
  run(h).phase = 'choose'
  k.dgwRecover(h.server, stranger); k.dgwChoose(h.server, stranger, 'sell')
  assert(run(h).phase == 'choose' && run(h).who.indexOf('zed') < 0 && h.heard('tr_dig.not_yours'), 'the file of others')
  run(h).phase = seen
  // a seat changed behind the script's back is drawn again
  h.level(DIMS.kaitain).blocks.set([b.o.x, b.o.y + 1, b.o.z + 2].join(), 'minecraft:air')
  k.dgwRecover(h.server, p)
  assert.strictEqual(b.id(0, 1, 2), 'minecraft:white_concrete')
  for (let i = 0; i < 3; i++) h.click(p, 'minecraft:air', b.at(4, 1, 5))
  assert.strictEqual(run(h).outcome, 'buried')
  // plates: fewer than four marks cost nothing, a mark can be taken off, three wrong judgements
  p = open('salusa', 'ann')
  b = board(h, run(h), DIMS.salusa)
  h.click(p, 'minecraft:air', b.at(6, 1, 2))
  assert(h.heard('dgw.plates.four') && run(h).f.tries == 3)
  const fit = plain(k.dgwFits(run(h).f.shown))[0], shown = run(h).f.shown.map(s => s[0])
  const dark = [...Array(16).keys()].filter(i => shown.indexOf(i) < 0 && fit.indexOf(i) < 0)
  const cell = i => b.at(1 + i % 4, 1, 1 + Math.floor(i / 4))
  h.click(p, 'minecraft:air', cell(shown[0])); h.click(p, 'minecraft:air', cell(fit[0])); h.click(p, 'minecraft:brush', cell(shown[0]))
  assert(h.heard('dgw.plates.count') && h.heard('dgw.plates.blank') && run(h).f.marks.length == 0)
  h.click(p, 'minecraft:brush', cell(fit[0])); h.click(p, 'minecraft:brush', cell(fit[0]))
  assert.strictEqual(run(h).f.marks.length, 0)
  const spare = dark.length ? dark[0] : null
  if (spare !== null) {
    fit.slice(0, 3).concat([spare]).forEach(i => h.click(p, 'minecraft:brush', cell(i)))
    for (let i = 0; i < 3; i++) h.click(p, 'minecraft:air', b.at(6, 1, 2))
    assert.strictEqual(run(h).outcome, 'buried')
  } else k.dgwLeave(h.server, p)

  // no ground under a claim: other marks. Unloaded chunks: it waits.
  k.dgwStart(h.server, p)
  const marks = JSON.stringify(run(h).marks)
  h.claims.add(DIMS.salusa)
  p.x = run(h).x; p.z = run(h).z
  h.tick(20)
  assert(h.heard('dgw.moved') && run(h).phase == 'clue' && JSON.stringify(run(h).marks) != marks)
  h.claims.delete(DIMS.salusa)
  h.unloaded.add(DIMS.salusa)
  p.x = run(h).x; p.z = run(h).z
  h.said.length = 0
  h.tick(40)
  assert(run(h).phase == 'clue' && !h.heard('dgw.moved'), 'waits for the chunks')
  h.unloaded.delete(DIMS.salusa)
  arrive(h, p)
  // others cannot close it while its team is here; they can once it is gone
  const other = h.player('eve', DIMS.salusa)
  k.dgwLeave(h.server, other)
  assert(h.heard('dgw.not_yours') && run(h).phase == 'puzzle')
  h.server.players.splice(h.server.players.indexOf(p), 1)
  k.dgwLeave(h.server, other)
  assert.strictEqual(run(h).phase, 'done')
  // a chest put there since: the ground is left as it is
  const site = plain(run(h).site), corner = plain(k.dgwCorner('salusa', site))
  other.x = 9999
  const chest = [corner.x + 1, site.base + 1, corner.z + 1].join()
  h.level(DIMS.salusa).things.set(chest, true)
  k.dgwLoad(h.server).old[k.dgwLoad(h.server).old.length - 1].things = 1 // a chest of the decor, filled since: the count alone says nothing
  h.level(DIMS.salusa).blocks.set(chest, 'minecraft:chest')
  h.tick(200)
  assert.strictEqual(h.idAt(DIMS.salusa, corner.x + 1, site.base + 1, corner.z + 1), 'minecraft:chest', 'a full chest is never overwritten')
  h.level(DIMS.salusa).things.clear()

  // the operator: where, skip (lands softly), reset
  k.dgwOperator(h.server, other, 'skip')
  other.level = h.level(DIMS.caladan)
  k.dgwStart(h.server, other)
  k.dgwOperator(h.server, other, 'where')
  h.commands.length = 0
  k.dgwOperator(h.server, other, 'skip')
  assert(/slow_falling/.test(h.commands[0]) && other.y == 200, 'no deadly fall')
  h.tick(40)
  k.dgwOperator(h.server, other, 'skip')
  assert.strictEqual(run(h).phase, 'choose')
  k.dgwOperator(h.server, other, 'reset')
  assert.strictEqual(run(h).phase, 'done')

  rivals(src)
  museum(src)
}

// ---------- the rivals ----------
function rivals(src) {
  const open = players => {
    const g = game(src), dim = DIMS.giedi
    const team = players.map(n => { const p = g.player(n, dim); p.x = 300; return p })
    g.c.dgwStart(g.server, team[0])
    arrive(g, team[0])
    const site = plain(run(g).site)
    team.forEach(p => { p.x = site.x; p.z = site.z })
    return { g, c: g.c, team, p: team[0], site, men: () => g.entities.filter(e => !e.gone && e.health > 0) }
  }
  const come = w => {
    w.g.tick(w.c.DGR_WORK - 60)
    assert(!w.c.dgrLoad(w.g.server).cur, 'not before the work is done')
    w.g.tick(120)
    assert(w.c.dgrLoad(w.g.server).cur, 'they come')
    w.g.tick(80)
  }
  // fight: the count follows the players; they stand within sight; beaten, they pay
  let w = open(['ann', 'bob', 'cat', 'dan'])
  come(w)
  assert.strictEqual(w.men().length, Math.round(2 * w.c.digScale(4)))
  assert(Math.round(2 * w.c.digScale(1)) < w.men().length, 'fewer for one')
  w.men().forEach(e => assert(e.noai && Math.hypot(e.x - w.site.x, e.z - w.site.z) <= w.c.DGR_SIGHT))
  w.c.dgrAnswer(w.g.server, w.p, 'fight')
  w.g.tick(40)
  assert(w.men().every(e => !e.noai))
  const stay = w.men()[0]
  stay.x += 100
  w.g.tick(20)
  assert(Math.hypot(stay.x - w.site.x, stay.z - w.site.z) <= w.c.DGR_SIGHT, 'brought back')
  w.c.dgrAnswer(w.g.server, w.p, 'share')
  assert(w.g.heard('dgw.rival.too_late'))
  const money = w.p.items['dune:solari'] || 0
  w.men().forEach(e => { e.health = 0; w.g.death(e) })
  assert(!w.c.dgrLoad(w.g.server).cur && w.g.heard('dgw.rival.end.beaten'))
  assert(w.p.items['dune:solari'] > money)
  w.g.tick(w.c.DGR_WORK * 2)
  assert.strictEqual(w.men().length, 0, 'once for each file')

  // a restart and unloaded chunks never double them
  w = open(['ann'])
  come(w)
  const n = w.men().length
  w.c.dgrAnswer(w.g.server, w.p, 'fight')
  const first = w.men()[0]
  first.health = 0
  w.g.death(first)
  w.g.load()
  w.g.tick(100)
  assert.strictEqual(w.men().length, n - 1, 'after a restart: the count saved')
  w.men().forEach(e => { e.hidden = true })
  w.g.tick(100)
  w.g.entities.forEach(e => { e.hidden = false })
  w.g.tick(100)
  assert.strictEqual(w.men().length, n - 1, 'those who come back are not added')

  // struck while they talk
  w = open(['ann'])
  come(w)
  w.men()[0].health = 10
  w.g.tick(20)
  assert.strictEqual(w.c.dgrLoad(w.g.server).cur.mode, 'fight')

  // the false find: needs its three things, takes two, and the next band knows it
  w = open(['ann'])
  come(w)
  const far = w.p.x
  w.p.x = far + 200
  w.c.dgrAnswer(w.g.server, w.p, 'decoy')
  assert(w.g.heard('dgw.rival.far'))
  w.p.x = far
  w.c.dgrAnswer(w.g.server, w.p, 'decoy')
  assert(w.g.heard('dgw.rival.need_decoy'))
  Object.assign(w.p.items, { 'minecraft:brick': 2, 'minecraft:clay_ball': 2 })
  w.c.dgrAnswer(w.g.server, w.p, 'decoy')
  assert(!w.c.dgrLoad(w.g.server).cur && w.p.items['minecraft:brick'] == 1 && w.p.items['minecraft:clay_ball'] == 1 && w.p.items['minecraft:brush'] == 1)
  w.g.tick(100)
  assert.strictEqual(w.men().length, 0)
  w.c.dgrLoad(w.g.server).seen = {}
  come(w)
  w.c.dgrAnswer(w.g.server, w.p, 'decoy')
  assert(w.g.heard('dgw.rival.known') && w.c.dgrLoad(w.g.server).cur)
  // sharing
  w.c.dgrAnswer(w.g.server, w.p, 'share')
  assert(w.g.heard('dgw.rival.need_solari'))
  w.p.items['dune:solari'] = 1000
  w.c.dgrAnswer(w.g.server, w.p, 'share')
  assert(!w.c.dgrLoad(w.g.server).cur && w.p.items['dune:solari'] == 1000 - Math.round(30 * w.c.digScale(1)) && w.p.rep.smugglers == 2)
  w.c.dgrAnswer(w.g.server, w.p, 'fight')
  assert(w.g.heard('dgw.rival.none'))

  // no answer: they help themselves and the sale pays half; so does leaving, or selling under their eyes
  const sale = (how) => {
    const v = open(['ann'])
    if (how != 'none') come(v)
    if (how == 'wait') v.g.tick(v.c.DGR_PARLEY)
    if (how == 'away') { v.p.x += 500; v.g.tick(v.c.DGR_FAR + 40); v.p.x -= 500 }
    v.g.server.players.forEach(q => { q.x = v.site.x })
    SOLVE.giedi(v.g, v.p, board(v.g, run(v.g), DIMS.giedi))
    const had = v.p.items['dune:solari'] || 0
    v.c.dgwChoose(v.g.server, v.p, 'sell')
    assert(!v.c.dgrLoad(v.g.server).cur)
    v.g.tick(100)
    assert.strictEqual(v.men().length, 0, how + ': nobody stays')
    return v.p.items['dune:solari'] - had
  }
  const full = sale('none')
  ;['wait', 'away', 'now'].forEach(how => assert.strictEqual(sale(how), Math.floor(full / 2), how + ': half'))
  // the ground of the file goes with it: they leave
  w = open(['ann'])
  come(w)
  w.c.dgwLeave(w.g.server, w.p)
  w.g.tick(60)
  assert(!w.c.dgrLoad(w.g.server).cur && w.men().length == 0)
  // peaceful: nobody comes
  w = open(['ann'])
  w.g.server.difficulty = 0
  w.g.tick(w.c.DGR_WORK + 100)
  assert(!w.c.dgrLoad(w.g.server).cur && w.men().length == 0)

  // the digs of Arrakis: the camp, and a site of fields whose sale is halved through its own choice
  const g = game(src), c = g.c, p = g.player('ann', 'dune:arrakis')
  const data = c.digLoad(g.server)
  data.run = { site: 'zensunni_camp', phase: 'dig', who: ['ann'], n: 1, log: [], step: 99 }
  data.site = { x: 400, z: 400, base: 70 }
  assert.deepStrictEqual(plain(c.dgrFiles(g.server)).map(f => [f.dim, f.work]), [['dune:arrakis', true]])
  p.x = 400; p.z = 400
  c.dgrArrive(g.server, c.dgrFiles(g.server)[0])
  g.tick(80)
  assert.strictEqual(g.entities.filter(e => !e.gone && e.dim == 'dune:arrakis').length, Math.round(2 * c.digScale(1)))
  c.dgrAnswer(g.server, p, 'fight')
  const gross = plain(c.dfmReward({ site: 'station', n: 1 }, 'sell')).solari
  data.run = { site: 'station', phase: 'choose', who: ['ann'], n: 1, log: [], pieces: [], step: 99 }
  data.site = { x: 400, z: 400, base: 70 }
  c.dgrLoad(g.server).cur = null
  c.dgrLoad(g.server).cut['a:station:400:400'] = 1
  const thief = g.player('thief', 'dune:arrakis'); thief.x = 4000; thief.z = 4000
  c.digChoose(g.server, thief, 'sell'); c.digRecover(g.server, thief)
  assert(data.run.phase == 'choose' && data.run.who.indexOf('thief') < 0 && !thief.items['dune:solari'], 'nobody sells the dig of others from afar')
  c.digChoose(g.server, p, 'sell')
  assert.strictEqual(p.items['dune:solari'], Math.floor(gross / 2), 'halved on Arrakis too')
}

// ---------- the museum ----------
function museum(src) {
  const g = game(src), c = g.c, p = g.player('ann', 'dune:caladan')
  c.dmuClaim(g.server, p)
  assert(g.heard('dgw.museum.nothing'))
  c.dmuVisit(g.server, p)
  assert(g.heard('dgw.museum.empty'))
  c.dgwLoad(g.server).done.caladan = 1
  c.dmuClaim(g.server, p)
  assert.strictEqual(p.inv.length, 3)
  c.dmuClaim(g.server, p)
  assert.strictEqual(p.inv.length, 3, 'not twice')
  const kept = p.inv.splice(0, 3)
  c.dmuClaim(g.server, p)
  assert.strictEqual(p.inv.length, 0, 'a lost sherd does not come back at once')
  g.server.time += c.DMU_WAIT
  c.dmuClaim(g.server, p)
  assert.strictEqual(p.inv.length, 3, 'it does later')
  // the sherds of Arrakis come file by file
  c.digLoad(g.server).done.station = 1
  c.dmuClaim(g.server, p)
  assert.deepStrictEqual(p.inv.slice(3).map(s => s.id), ['arrakis.station'])

  const frames = []
  const hang = (id, x) => {
    const stack = g.sherd(id)
    const e = { dim: 'dune:caladan', type: 'minecraft:item_frame', x: x, y: 72.5, z: 1, gone: false, health: 1, getItem: () => stack }
    g.entities.push(e)
    frames.push(e)
  }
  kept.forEach((s, i) => hang(s.id, i))
  p.x = 0; p.z = 0
  g.said.length = 0
  c.dmuVisit(g.server, p)
  assert(g.heard('dgw.museum.empty'), 'open air is no hall')
  for (let x = -2; x < 6; x++) g.level('dune:caladan').blocks.set([x, 76, 1].join(), 'minecraft:glass')
  frames[2].x = 60
  c.dmuVisit(g.server, p)
  assert(g.heard('dgw.museum.partial'), 'two of three, the third too far')
  frames[2].x = 2
  const effects = () => g.commands.filter(x => /^effect give ann minecraft:dolphins_grace 1200 0 true$/.test(x)).length
  c.dmuVisit(g.server, p)
  assert(g.heard('dgw.museum.story.caladan') && g.heard('dgw.museum.gift') && effects() == 1)
  g.said.length = 0
  c.dmuVisit(g.server, p)
  assert(g.heard('dgw.museum.still') && !g.heard('dgw.museum.story.caladan') && effects() == 1, 'one gift at a time')
  // a second whole hall: its story, no second gift
  ;['ledger', 'chain', 'furnace'].forEach((q, i) => hang('giedi.' + q, i + 3))
  c.dmuVisit(g.server, p)
  assert(g.heard('dgw.museum.story.giedi') && g.commands.filter(x => /^effect give/.test(x)).length == 1, 'gifts do not add up')
  g.load()
  c.dmuVisit(g.server, p)
  assert(g.commands.filter(x => /^effect give/.test(x)).length == 1, 'kept over a restart')
  g.death(p)
  c.dmuVisit(g.server, p)
  assert.strictEqual(g.commands.filter(x => /^effect give/.test(x)).length, 2, 'death takes the effect: given again')
  g.server.time += c.DMU_GIFT * 20 + 1
  c.dmuVisit(g.server, p)
  assert.strictEqual(g.commands.filter(x => /^effect give/.test(x)).length, 3)
  assert.strictEqual(frames.filter(f => !f.gone && !f.getItem().isEmpty()).length, 6, 'nothing is taken')
}

suite(REAL, 6)
console.log('dig worlds ok: 4 sites, 24 boards solved from what is shown, rivals, museum')

// ---------- the puzzles by the thousand ----------
{
  const g = game(REAL), c = g.c
  for (let i = 0; i < 1500; i++) assert.strictEqual(plain(c.dgwHolds(c.dgwPlates(g.rnd))).length, 1)
  for (let i = 0; i < 150; i++) {
    const f = plain(c.DGW_BANNERS.make(g.rnd))
    assert.strictEqual(plain(c.dgwOrders(f.clues)).length, 1)
    assert.strictEqual(plain(c.DGW_PLATES.make(g.rnd)).shown.length < 12, true, 'something to deduce')
  }
  console.log('puzzles ok: 1500 sets of lockers, 150 of banners and of plates, one answer each')
}

// ---------- defects put back ----------
const put = (file, from, to) => {
  assert(REAL[file].indexOf(from) >= 0, `the line has changed in ${file}: ${from}`)
  return Object.assign({}, REAL, { [file]: REAL[file].replace(from, to) })
}
let defects = 0
;[
  ['two sets of plates agree', 'dune_dig_worlds.js', 'dgwHolds(plates).length == 1 &&', 'dgwHolds(plates).length >= 1 &&'],
  ['a board with two places', 'dune_dig_worlds.js', 'if (dgwFits(rest).length == 1) shown = rest', 'if (dgwFits(rest).length <= 3) shown = rest'],
  ['clues with two orders', 'dune_dig_worlds.js', 'left > 1; i++', 'left > 4; i++'],
  ['a chest is overwritten', 'dune_dig_worlds.js', ' && !dgwHeld(lvl, o.planet, o)) dgwCmd', ') dgwCmd'],
  ['the men of before stay', 'dune_dig_rivals.js', ' || !en.getTags().contains(DGR_SESSION)) en.discard()', ') en.discard()'],
  ['a sale not halved', 'dune_dig_rivals.js', '(reward.solari || 0) / 2', '(reward.solari || 0)'],
  ['no half on Arrakis', 'dune_dig_fields.js', "if (typeof dgrCut == 'function') reward", 'if (false) reward'],
  ['a hall under the sky', 'dune_dig_museum.js', '<= Math.floor(en.y) + 1) return', '< -999) return'],
  ['sherds for ever', 'dune_dig_museum.js', 'had[id] = now; dmuGive', 'dmuGive'],
  ['gifts add up', 'dune_dig_museum.js', 'if (gift && now < gift.until', 'if (gift && gift.world == pick && now < gift.until']
].forEach(d => {
  assert.throws(() => suite(put(d[1], d[2], d[3]), 6), undefined, 'not seen: ' + d[0])
  defects++
})
console.log(`dig worlds: ${defects} defects put back and all seen`)
