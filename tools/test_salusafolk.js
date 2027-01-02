// The people of the shigawire workshop on Salusa (dune_salusafolk_engine.js, dune_salusafolk.js): the rules, then two
// players on a small false server (stacks really emptied, entities really there, a save really read again), then the
// place itself: footprint, a way in on foot, one site only. The game itself is not proven here.
// node tools/test_salusafolk.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const structure = require('./structure_blocks.js')
const kjs = path.join(__dirname, '..', 'server', 'kubejs')
const read = f => fs.readFileSync(path.join(kjs, f), 'utf8').replace(/\r/g, '')
const script = f => read('server_scripts/' + f)
const json = f => JSON.parse(read('data/dune/' + f + '.json'))
const LANG = JSON.parse(read('assets/dune/lang/en_us.json'))
const SALUSA = 'dune:salusa_secundus', SOLARI = 'dune_test:solari', VINE = 'dune:ind_vine_cut', THREAD = 'dune:ind_thread', WATER = 'legendarysurvivaloverhaul:purified_water_bottle'
const E = new Function(script('dune_salusafolk_engine.js') + ';return { SLH, SLH_JOBS, slhNew, slhHere, slhPrice, slhLots, slhSold, slhOffers, slhGive }')()
let done = 0
const test = (name, fn) => { try { fn(); done++ } catch (err) { console.error('FAIL ' + name); throw err } }

// ---------- the rules ----------
test('the letter goes one way only', () => {
  const b = E.slhNew()
  assert.deepStrictEqual(E.slhOffers(b), ['rumour'])
  assert(!E.slhGive(b, 'guard'), 'a letter never taken was given')
  b.r = 1
  assert.deepStrictEqual(E.slhOffers(b), ['rumour', 'letter'])
  b.l = 'held'
  assert(E.slhGive(b, 'smuggler') && !E.slhGive(b, 'guard'))
  assert.strictEqual(b.l, 'smuggler')
})
test('no loop pays: vine under its cost by order, thread sold nowhere for as much', () => {
  const src = new Function(script('dune_industry_engine.js') + ';return IND_SOURCES')().vine
  assert(E.SLH.vine.pay / E.SLH.vine.n < src.cost / 16, 'vine by order would be sold with a gain')
  // thread bought here at its best price, sold again: no script buys thread or reels from a player
  const sellers = fs.readdirSync(path.join(kjs, 'server_scripts')).filter(f => !/^dune_(industry|salusafolk)/.test(f) && /ind_(thread|reel)\b/.test(script(f)))
  // the alarm wire and the Ixian dealer only take reels as a price, never against solari; a snare is made of one, and nobody buys a snare
  assert.deepStrictEqual(sellers.sort(), ['dune_assassins.js', 'dune_handarms_recipes.js', 'dune_ixian_engine.js'], 'thread is named elsewhere: look whether it is bought back')
  sellers.forEach(f => assert.strictEqual((script(f).match(/ind_(thread|reel)\b/g) || []).length, 1, f))
  assert(/dvTake\(p, ASN_REEL, ASN_REELS, 'assassins'\)/.test(script('dune_assassins.js')) && !/(give|Item\.of)\([^)]*ASN_REEL/.test(script('dune_assassins.js')))
  assert(/shapeless\('4x dune:shigawire_snare', \['dune:ind_reel'/.test(script('dune_handarms_recipes.js')))
  const I = new Function(script('dune_ixian_engine.js') + ';return { IXN_VALUE, ixnCost, ixnOwnCost }')()
  Object.keys(I.IXN_VALUE).forEach(k => {
    const own = I.ixnOwnCost(k, false, () => 9999)
    assert(own['dune:solari'] > 0 && own['dune:ind_reel'] == I.IXN_VALUE[k] && !own['dune:cargo_shigawire'], k)
  })
  assert(E.SLH.thread.smuggler / E.SLH.thread.n > E.SLH.vine.pay / E.SLH.vine.n, 'thread cheaper than its own vine')
  assert(E.SLH.thread.smuggler < E.SLH.thread.none && E.SLH.thread.none < E.SLH.thread.guard)
})

// ---------- the game ----------
const cut = (file, name) => { const t = script(file), a = t.indexOf('function ' + name + '('); assert(a >= 0, name); return t.slice(a, t.indexOf('\n}\n', a) + 3) }
const REAL = [['dune_voyages.js', 'dvStored'], ['dune_voyages.js', 'dvCount'], ['dune_voyages.js', 'dvTake'], ['dune_voyages.js', 'dvButton'], ['dune_voyages.js', 'dvTellraw'], ['dune_ops.js', 'opsWhere']].map(a => cut(a[0], a[1])).join('\n')
class Tags { constructor(l) { this.l = new Set(l) } contains(t) { return this.l.has(t) } }
const uid = n => 'a0000000-0000-4000-8000-' + String(n).padStart(12, '0')
const MARKS = structure('salusa_workshop').entities.map(e => ({ tags: e.nbt.Tags, x: e.pos[0] + 600, y: e.pos[1] + 63, z: e.pos[2] + 600 }))
const PORT = { x: 100, y: 64, z: 100 }

function world(open) {
  const w = { data: { dune_port_salusa: 1, dune_port_salusa_x: 100, dune_port_salusa_y: 64, dune_port_salusa_z: 100 }, ents: [], players: [], all: {}, tick: 0, clock: 1000, era: 1, blocks: {}, bad: [], searches: 0, place: { salusa_workshop: [612, 609], salusa_prison: [-900, 400] }, buttons: [], reps: [] }
  const add = (type, x, y, z, tags, name) => { const en = { type, x, y, z, tags: new Tags(tags), named: name, live: true, isAlive: () => en.live, discard() { en.live = false; w.ents = w.ents.filter(o => o !== en) } }; w.ents.push(en); return en }
  MARKS.forEach(m => { add('minecraft:marker', m.x, m.y, m.z, m.tags); if (m.tags.includes('slh_bed')) w.blocks[[Math.floor(m.x), Math.floor(m.y) - 1, Math.floor(m.z)]] = 'minecraft:coarse_dirt' })
  add('easy_npc:humanoid', PORT.x, PORT.y, PORT.z, ['dune_npc_smuggler_contact'])
  const text = (k, args) => {
    const t = LANG['dune.' + k]
    if (t === undefined) throw new Error('no text ' + k)
    const n = t.match(/%(\d\$)?s/g) || []
    if (args.slice(0, n.length).some(a => a === undefined || a === '') || args.length < n.length) throw new Error('missing words in ' + k)
  }
  const s = {
    persistentData: { getString: k => w.data[k] || '', putString: (k, v) => { assert(Buffer.byteLength(v) < 65535); w.data[k] = v }, getBoolean: k => !!w.data[k], getInt: k => w.data[k] || 0 },
    getTickCount: () => w.tick, overworld: () => ({ time: w.clock }), scheduleInTicks: (n, fn) => { w.later.push(fn) },
    getLevel: dim => ({ dim, getBlock: (x, y, z) => ({ id: w.blocks[[x, y, z]] || 'minecraft:air' }),
      getChunkSource: () => ({ getGeneratorState: () => ({ possibleStructureSets: () => ({ forEach: fn => ['salusa_sites', 'salusa_workshop'].forEach(n => fn({ n, getRegisteredName: () => 'dune:' + n })) }),
        hasStructureChunkInRange: (h, x, z, r) => { const q = w.place[h.n == 'salusa_sites' ? 'salusa_prison' : h.n]; return !!q && Math.max(Math.abs((q[0] >> 4) - x), Math.abs((q[1] >> 4) - z)) <= r } }) }) }),
    runCommandSilent: c => {
      if (/NaN|undefined|\[object/.test(c)) w.bad.push(c)
      let m = /^give (\S+) (\S+) (\d+)$/.exec(c)
      if (m) { w.all[m[1]].bag.push({ id: m[2], n: Number(m[3]) }); return }
      m = /^tellraw (\S+) (.*)$/.exec(c)
      if (m) { JSON.parse(m[2]).forEach(o => { if (o.clickEvent) w.buttons.push(o.clickEvent.value.replace('/dune_salusafolk ', '')) }); return }
      w.bad.push(c)
    }
  }
  const cmd = (dim, c) => {
    if (/NaN|undefined/.test(c) || dim != SALUSA) w.bad.push(c)
    let m = /^summon (\S+) (\S+) (\S+) (\S+) (\{.*\})$/.exec(c)
    if (m) { add(m[1], +m[2], +m[3], +m[4], /Tags:\[([^\]]*)\]/.exec(m[5])[1].split(',').map(q => q.replace(/"/g, '')), JSON.parse(/CustomName:'([^']*)'/.exec(m[5])[1])); assert(/NoAI:1b/.test(m[5]) && /PersistenceRequired:1b/.test(m[5]) && /Recipes:\[\]/.test(m[5])); return }
    m = /^setblock (\S+) (\S+) (\S+) (\S+) keep$/.exec(c)
    if (m) { const k = [m[1], m[2], m[3]].join(); assert(!w.blocks[k], 'a block of a player is covered'); w.blocks[k] = m[4]; return }
    w.bad.push(c)
  }
  const boot = () => {
    w.on = {}; w.later = []
    const ev = o => new Proxy({}, { get: (_, n) => fn => { (w.on[o + '.' + n] = w.on[o + '.' + n] || []).push(fn) } })
    const comp = k => { const t = { key: k, color: () => t }; return t }
    const TO = function (k) { const a = Array.prototype.slice.call(arguments, 1); text(k, a); if (a.some(x => typeof x != 'string')) throw new Error('not a text in TO ' + k); return { translate: 'dune.' + k, with: a } }
    const ctx = vm.createContext({ ...require('./fake_ledger.js'), Math, Object, Array, Number, String, JSON, Array, console: { error: m => w.bad.push(m), warn: m => w.bad.push(m), log() {} },
      TR: function (k) { const a = Array.prototype.slice.call(arguments, 1); text(k, a.filter(x => x !== '')); const t = comp(k); t.args = a; return t }, TO,
      ServerEvents: ev('S'), ItemEvents: ev('I'), DV_MONEY: { solari: SOLARI }, OPS_ARRAKIS: 'dune:arrakis', OPS_GIEDI: 'dune:giedi', opsPlanet: () => 'salusa', opsFar: (p, at) => Math.hypot(at.x - p.x, at.z - p.z),
      opsFind: (q, n, x, z, dim) => { w.searches++; assert.strictEqual(dim, SALUSA); const at = w.place[n]; return at ? { dim, x: at[0], z: at[1] } : null },
      opsBlockId: (q, dim, x, y, z) => w.blocks[[x, y, z]] || 'minecraft:air', opsCmd: (q, dim, c) => cmd(dim, c),
      eraLoad: () => ({ era: w.era }), joueurs: () => w.players.slice(), playerNamed: (q, n) => w.players.find(p => p.username == n) || null,
      dvGive: require('./fake_give.js'), sietchSays: (p, who, t) => { assert.strictEqual(who, 'smuggler_contact'); p.tell(t) }, addRep: (p, n, why, f) => { text('why.' + why, []); w.reps.push([p.username, n, f]) } })
    vm.runInContext(REAL + script('dune_salusafolk_engine.js') + script('dune_salusafolk.js') + ';this.near = slhNear; this.contact = slhContact; this.where = slhPlace; this.load = slhLoad', ctx)
    w.ctx = ctx
  }
  boot()
  w.restart = boot
  w.run = n => { for (let i = 0; i < n * 20; i++) { w.tick++; const l = w.later; w.later = []; l.forEach(f => f()); w.on['S.tick'].forEach(f => f({ server: s })) } }
  w.join = (name, x, z, dim) => {
    const p = { username: name, uuid: uid(Object.keys(w.all).length + 1), x, y: 64, z, bag: [], told: [], server: s, ui: dim || SALUSA }
    const stack = o => ({ get id() { return o.id }, isEmpty: () => o.n < 1, getCount: () => o.n, shrink: k => { o.n -= k; assert(o.n >= 0) }, hasTag: t => t == 'minecraft:saplings' && /_sapling$/.test(o.id) })
    p.getInventory = () => ({ getContainerSize: () => p.bag.length, getItem: i => stack(p.bag[i]), setChanged() {} })
    p.tell = m => { p.told.push(m.key) }
    p.level = { dimension: { toString: () => p.ui }, getEntitiesWithin: b => p.ui == SALUSA ? w.ents.filter(en => Math.abs(en.x - b.x) <= b.r && Math.abs(en.z - b.z) <= b.r) : [] }
    p.boundingBox = { inflate: r => ({ x: p.x, z: p.z, r }) }
    w.all[name] = p; w.players.push(p)
    return p
  }
  w.count = (p, id) => p.bag.reduce((n, o) => n + (o.id == id ? o.n : 0), 0)
  w.root = () => {
    const node = name => ({ name, kids: [], then(k) { this.kids.push(k); return this }, executes(f) { this.run = f; return this }, requires(r) { this.need = r; return this } })
    let root
    w.on['S.commandRegistry'].forEach(f => f({ commands: { literal: node }, register: n => { root = n } }))
    return root
  }
  w.say = (p, word) => {
    const at = w.root().kids.find(k => k.name == word)
    if (at.need && !at.need({ hasPermission: () => !!p.op })) return 'forbidden'
    p.told = []; w.buttons = []
    at.run({ source: { player: p } }); w.run(1)
    return p.told
  }
  // a click on the person of that job, standing next to them
  w.talk = (p, job) => {
    const en = w.folk(job)[0]
    assert(en, 'no ' + job)
    p.x = en.x + 1; p.z = en.z; p.told = []; w.buttons = []
    let stopped = false
    w.on['I.entityInteracted'].forEach(f => f({ player: p, server: s, hand: 'MAIN_HAND', target: en, cancel: () => { stopped = true } }))
    assert(stopped, 'the trade window of the villager opens')
    w.run(1)
    return p.told
  }
  w.folk = job => w.ents.filter(en => en.tags.contains('slh_' + job))
  w.port = p => { p.x = PORT.x + 2; p.z = PORT.z; p.told = []; w.buttons = []; w.ctx.contact(s, p); return p.told }
  w.server = s
  w.op = w.join('op', 5000, 5000); w.op.op = true
  if (open !== false) w.say(w.op, 'on')
  return w
}
const at = (p, x, z) => { p.x = x; p.z = z }
const has = (told, key) => assert(told.includes(key), key + ' not in ' + told)

test('closed until an operator opens it, and closed again it empties', () => {
  const w = world(false), a = w.join('a', 612, 609)
  w.run(5)
  assert.strictEqual(w.ents.filter(en => en.type == 'minecraft:villager').length, 0)
  has(w.say(a, 'rumour'), 'slh.no.closed')
  assert.strictEqual(w.say(a, 'on'), 'forbidden')
  assert.strictEqual(w.say(a, 'reset'), 'forbidden')
  at(a, PORT.x, PORT.z); a.told = []; w.run(5)
  assert.deepStrictEqual(a.told, [])
  w.say(w.op, 'on'); at(a, 612, 609); w.run(3)
  assert.strictEqual(w.ents.filter(en => en.type == 'minecraft:villager').length, 3)
  w.say(w.op, 'off'); w.run(3)
  assert.strictEqual(w.ents.filter(en => en.type == 'minecraft:villager').length, 0)
  assert.deepStrictEqual(w.bad, [])
})
test('one of each, in relief, through a restart; the gardener comes with the second era', () => {
  const w = world(), a = w.join('a', 612, 609), b = w.join('b', 610, 612)
  w.run(6); w.restart(); w.run(6)
  Array.from(['convict', 'spinner', 'guard']).forEach(j => assert.strictEqual(w.folk(j).length, 1, j))
  assert.strictEqual(w.folk('gardener').length, 0)
  w.era = 2; w.run(3)
  assert.strictEqual(w.folk('gardener').length, 1)
  const look = { convict: 'salusa/convict', spinner: 'salusa/spinner', gardener: 'salusa/gardener', guard: 'corrino/salusaguard' }
  Object.keys(look).forEach(j => { const n = w.folk(j)[0].named; assert.strictEqual(n.insertion, 'dune:' + look[j]); assert(LANG[n.translate], n.translate)
    const at = look[j].split('/'), dir = path.join(kjs, 'assets/minecolonies/textures/entity/citizen', at[0])
    assert(fs.readdirSync(dir).some(f => f.startsWith(at[1] + 'male1')), 'no outfit ' + look[j]) })
  // one too many is sent away
  const c = w.folk('convict')[0]
  w.server.getTickCount(); w.ents.push(Object.assign({}, c, { discard() { w.ents = w.ents.filter(o => o !== this) } }))
  assert.strictEqual(w.folk('convict').length, 2)
  w.run(3)
  assert.strictEqual(w.folk('convict').length, 1)
  assert.deepStrictEqual(w.bad, [])
})
test('the place is told once to each, near the port, and looked for once', () => {
  const w = world(), a = w.join('a', PORT.x, PORT.z), b = w.join('b', PORT.x + 200, PORT.z)
  w.run(6)
  assert.strictEqual(a.told.filter(k => k == 'slh.near').length, 1)
  assert(!b.told.includes('slh.near'), 'told far from the port')
  w.restart(); at(b, PORT.x, PORT.z); w.run(6)
  assert.strictEqual(a.told.filter(k => k == 'slh.near').length, 1)
  assert.strictEqual(b.told.filter(k => k == 'slh.near').length, 1)
  assert.strictEqual(w.searches, 1)
  const v = world(); v.place = {}
  const c = v.join('c', PORT.x, PORT.z); v.run(20)
  assert.deepStrictEqual(c.told, []); assert.strictEqual(v.searches, 1, 'an old world is searched again and again')
})
test('the rumours are paid one by one, then the letter; death and restart lose nothing', () => {
  const w = world(), a = w.join('a', 612, 609); w.run(3)
  has(w.talk(a, 'convict'), 'slh.says'); assert.deepStrictEqual(w.buttons, ['rumour'])
  has(w.say(a, 'letter'), 'slh.no.silent')
  has(w.say(a, 'rumour'), 'slh.no.money')
  a.bag.push({ id: SOLARI, n: 35 })
  w.say(a, 'rumour'); assert.strictEqual(w.count(a, SOLARI), 25)
  assert.deepStrictEqual(w.buttons, ['rumour', 'letter'])
  has(w.say(a, 'letter'), 'slh.letter')
  a.bag = a.bag.filter(o => o.id == SOLARI); w.restart()   // dead: what he carried is gone, the letter is not a thing
  w.players = [w.op]; w.run(2); w.players.push(a)
  w.talk(a, 'convict')
  w.say(a, 'rumour'); w.say(a, 'rumour'); assert.strictEqual(w.count(a, SOLARI), 5)
  has(w.say(a, 'rumour'), 'slh.no.rumour'); assert.strictEqual(w.count(a, SOLARI), 5)
  has(w.port(a), 'slh.contact.letter'); assert.deepStrictEqual(w.buttons, ['smuggler'])
  assert.deepStrictEqual(w.bad, [])
})
test('one choice for each player, and the other player keeps his own', () => {
  const w = world(), a = w.join('a', 612, 609), b = w.join('b', 612, 609); w.run(3)
  Array.from([a, b]).forEach(p => { p.bag.push({ id: SOLARI, n: 10 }); w.talk(p, 'convict'); w.say(p, 'rumour'); has(w.say(p, 'letter'), 'slh.letter') })
  w.talk(a, 'guard'); assert.deepStrictEqual(w.buttons, ['guard'])
  w.say(a, 'guard'); assert.strictEqual(w.count(a, SOLARI), 40)
  has(w.say(a, 'guard'), 'slh.no.letter'); assert.strictEqual(w.count(a, SOLARI), 40)
  assert.deepStrictEqual(w.port(a), []); has(w.say(a, 'smuggler'), 'slh.no.letter')
  w.talk(a, 'convict'); assert.deepStrictEqual(w.buttons, []); has(w.say(a, 'rumour'), 'slh.no.silent')
  has(w.port(b), 'slh.contact.letter'); has(w.say(b, 'smuggler'), 'slh.contact.sent'); w.say(b, 'smuggler')
  assert.deepStrictEqual(w.reps, [['b', 3, 'smugglers']])
  w.talk(b, 'guard'); assert.deepStrictEqual(w.buttons, []); has(w.say(b, 'guard'), 'slh.no.letter')
  // the prices follow
  Array.from([[a, 32], [b, 16]]).forEach(c => {
    c[0].bag = [{ id: SOLARI, n: 40 }]
    w.talk(c[0], 'spinner'); w.say(c[0], 'buy')
    assert.strictEqual(w.count(c[0], SOLARI), 40 - c[1]); assert.strictEqual(w.count(c[0], THREAD), 8)
  })
  a.bag = [{ id: SOLARI, n: 31 }]; has(w.say(a, 'buy'), 'slh.no.money'); assert.strictEqual(w.count(a, THREAD), 0)
  assert.deepStrictEqual(w.bad, [])
})
test('the letter goes out of the port of Salusa only', () => {
  const w = world(), a = w.join('a', 612, 609); w.run(3)
  a.bag.push({ id: SOLARI, n: 10 }); w.talk(a, 'convict'); w.say(a, 'rumour'); w.say(a, 'letter')
  has(w.say(a, 'smuggler'), 'slh.no.far')
  a.ui = 'dune:arrakis'; assert.deepStrictEqual(w.port(a), []); has(w.say(a, 'smuggler'), 'slh.no.far')
  assert.deepStrictEqual(w.reps, [])
})
test('vine twice a day from each, by eight, never paid without it', () => {
  const w = world(), a = w.join('a', 612, 609), b = w.join('b', 612, 609); w.run(3)
  w.talk(a, 'spinner'); a.bag.push({ id: VINE, n: 7 })
  has(w.say(a, 'sell'), 'slh.no.vine'); assert.strictEqual(w.count(a, SOLARI), 0)
  a.bag.push({ id: VINE, n: 23 })
  w.say(a, 'sell'); w.say(a, 'sell'); assert.strictEqual(w.count(a, SOLARI), 24); assert.strictEqual(w.count(a, VINE), 14)
  w.restart(); has(w.say(a, 'sell'), 'slh.no.day'); assert.strictEqual(w.count(a, VINE), 14)
  w.talk(b, 'spinner'); b.bag.push({ id: VINE, n: 8 }); has(w.say(b, 'sell'), 'slh.sold')
  w.clock += 24000; w.talk(a, 'spinner'); has(w.say(a, 'sell'), 'slh.sold'); assert.strictEqual(w.count(a, VINE), 6)
  at(a, 0, 0); has(w.say(a, 'sell'), 'slh.no.far')
})
test('the garden: once for each, on a free place, nothing of a player covered', () => {
  const w = world(), a = w.join('a', 612, 609), b = w.join('b', 612, 609); w.era = 2; w.run(3)
  const beds = w.ents.filter(en => en.tags.contains('slh_bed')), spot = en => [Math.floor(en.x), Math.floor(en.y), Math.floor(en.z)].join()
  assert.strictEqual(beds.length, 6)
  w.blocks[spot(beds[0])] = 'minecraft:chest'   // a player put it there
  w.talk(a, 'gardener'); assert.deepStrictEqual(w.buttons, ['garden'])
  a.bag.push({ id: WATER, n: 4 }, { id: 'minecraft:oak_sapling', n: 3 })
  has(w.say(a, 'garden'), 'slh.no.garden'); assert.strictEqual(w.count(a, WATER), 4)
  a.bag.push({ id: 'minecraft:birch_sapling', n: 5 }, { id: WATER, n: 4 })
  w.say(a, 'garden'); w.say(a, 'garden')
  assert.strictEqual(w.count(a, SOLARI), 30); assert.strictEqual(w.count(a, WATER), 4)
  assert.strictEqual(w.count(a, 'minecraft:oak_sapling') + w.count(a, 'minecraft:birch_sapling'), 4)
  assert.strictEqual(w.blocks[spot(beds[0])], 'minecraft:chest')
  assert.strictEqual(w.blocks[spot(beds[1])], 'minecraft:azalea')
  assert.strictEqual(w.ents.filter(en => en.tags.contains('slh_bed')).length, 5)
  // no place left: thanked and paid all the same
  w.ents = w.ents.filter(en => !en.tags.contains('slh_bed'))
  w.talk(b, 'gardener'); b.bag.push({ id: WATER, n: 4 }, { id: 'minecraft:oak_sapling', n: 4 })
  w.say(b, 'garden'); assert.strictEqual(w.count(b, SOLARI), 30)
  assert.deepStrictEqual(w.bad, [])
})
test('the save of three hundred players fits, and reset forgets them', () => {
  const w = world(), st = w.ctx.load(w.server)
  for (let i = 0; i < 300; i++) st.p[uid(i)] = Object.assign(E.slhNew(), { r: 3, l: 'smuggler', g: 1, d: 99999, v: 2, t: 2, k: 1 })
  w.data.dune_slh = JSON.stringify(st)
  assert(Buffer.byteLength(w.data.dune_slh) < 65535, w.data.dune_slh.length + ' bytes')
  has(w.say(w.op, 'reset'), 'slh.reset')
  assert.deepStrictEqual(Object.keys(w.ctx.load(w.server).p), []); assert.strictEqual(w.ctx.load(w.server).open, true)
})
test('no leg of the trial over the workshop, and the prison does not count', () => {
  const w = world(), near = (x, z, dim) => w.ctx.near(w.server, dim || SALUSA, x, z)
  assert(near(612, 609) && near(640, 609)); assert(!near(720, 609)); assert(!near(-900, 400)); assert(!near(612, 609, 'dune:arrakis'))
  assert(/if \(typeof slhNear == 'function' && slhNear\(s, dim, x0 \+ 6, z0 \+ 8\)\) continue/.test(cut('dune_salusa.js', 'slsSite')))
  const talk = script('dune_smugglers.js'), a = talk.indexOf("contains('dune_npc_smuggler_contact')")
  assert(/slhContact\(e\.server, e\.player\)[^\n]*\n\s*smugContact\(e\.server, e\.player\)/.test(talk.slice(a, a + 300)), 'the smuggler lost his own business')
})

// ---------- the place ----------
const b = structure('salusa_workshop'), set = json('worldgen/structure_set/salusa_workshop')
const GROUND = 0   // the layer level with the ground
test('one site, its own ground read, away from the others in one way only', () => {
  const p = set.placement, f = p.ground.footprint
  assert.strictEqual(p.type, 'dune_creatures:one_site')
  assert.deepStrictEqual([f.width, f.depth, f.x1, f.x2, f.z1, f.z2], [b.size[0], b.size[2], 0, b.size[0] - 1, 0, b.size[2] - 1])
  assert.strictEqual(-json('worldgen/structure/salusa_workshop').start_height.absolute - 1, GROUND)
  assert(p.clear_of.some(c => c.set == 'dune:salusa_sites'))
  assert(!/salusa_workshop/.test(JSON.stringify(json('worldgen/structure_set/salusa_sites'))), 'two sets that look at each other never end')
  assert(!b.entities.some(e => e.nbt.Tags.some(t => /^dune_spawn/.test(t))), 'a marker the other scripts would people while it is closed')
})
function walk(broken) {
  const at = (x, y, z) => (broken && broken(x, y, z)) || b.at(x, y, z) || (y > GROUND ? 'minecraft:air' : 'minecraft:stone')
  const open = n => structure.open(n), stands = (x, y, z) => open(at(x, y, z)) && open(at(x, y + 1, z)) && !open(at(x, y - 1, z))
  const seen = new Set(), todo = []
  for (let x = -1; x <= b.size[0]; x++) for (let z = -1; z <= b.size[2]; z++) if (x < 0 || z < 0 || x == b.size[0] || z == b.size[2]) { seen.add([x, GROUND + 1, z].join()); todo.push([x, GROUND + 1, z]) }
  for (let i = 0; i < todo.length; i++) {
    const c = todo[i]
    Array.from([[1, 0], [-1, 0], [0, 1], [0, -1]]).forEach(d => {
      const x = c[0] + d[0], z = c[2] + d[1]
      if (x < 0 || z < 0 || x >= b.size[0] || z >= b.size[2]) return
      for (let y = c[1] + 1; y >= c[1] - 3; y--) {
        if (!stands(x, y, z) || (y > c[1] && !/_(stairs|slab)$/.test(at(x, y - 1, z)))) continue
        if (!seen.has([x, y, z].join())) { seen.add([x, y, z].join()); todo.push([x, y, z]) }
        break
      }
    })
  }
  // spoken to from the next cell, standing or over a counter
  const near = e => { const c = [Math.floor(e.pos[0]), Math.floor(e.pos[1] + 0.1), Math.floor(e.pos[2])]; return [-1, 0, 1].some(i => [-1, 0, 1].some(j => [-1, 0, 1].some(k => seen.has([c[0] + i, c[1] + k, c[2] + j].join())))) }
  return b.entities.filter(e => /slh_at_/.test(e.nbt.Tags.join()) && !near(e)).map(e => e.nbt.Tags.join())
}
test('one walks to each of the four without a jump, and each stands in the open', () => {
  assert.deepStrictEqual(walk(), [])
  E.SLH_JOBS.forEach(j => {
    const m = b.entities.filter(e => e.nbt.Tags.includes('slh_at_' + j))
    assert.strictEqual(m.length, 1, j)
    const c = [Math.floor(m[0].pos[0]), Math.floor(m[0].pos[1] + 0.1), Math.floor(m[0].pos[2])]
    Array.from([0, 1]).forEach(h => assert(structure.open(b.at(c[0], c[1] + h, c[2]) || 'minecraft:air'), j + ' in a block'))
    assert(!structure.open(b.at(c[0], c[1] - 1, c[2]) || 'minecraft:air'), j + ' in the air')
  })
  assert(walk((x, y, z) => (y > 0 && y < 4 && (x == 0 || z == 0 || x == b.size[0] - 1 || z == b.size[2] - 1) ? 'minecraft:stone' : null)).length == 4, 'a wall all round is not seen')
})
console.log('salusafolk: ' + done + ' tests')
