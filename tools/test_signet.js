// Seal rings and sealed orders: the rules (dune_signet_engine.js), the game side (dune_signet.js) and the two
// lines it hooks (dune_story.js, dune_siege_hold.js), on a small false server.
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
const ASSETS = path.join(__dirname, '../server/kubejs/assets/dune')
const read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const FILES = ['dune_long.js', 'dune_ranks_engine.js', 'dune_ranks.js', 'dune_signet_engine.js', 'dune_signet.js', 'dune_siege_hold.js']

function boot(open) {
  const handlers = {}, queue = [], w = { time: 1000, entities: [], players: [], war: { aim: { atreides: 10, harkonnen: 10 } }, siege: null, ran: [], commands: [] }
  const store = () => {
    const d = {}, sub = {}
    return { data: d, getString: k => d[k] || '', putString: (k, v) => { d[k] = String(v) }, getInt: k => Number(d[k] || 0),
      getBoolean: k => !!d[k], putBoolean: (k, v) => { d[k] = v }, getCompound: k => sub[k] || (sub[k] = store()), put: () => {} }
  }
  function Tag() { this.d = {} }
  Tag.prototype = { putString(k, v) { this.d[k] = v }, putInt(k, v) { this.d[k] = v }, getString(k) { return this.d[k] || '' }, getInt(k) { return this.d[k] || 0 } }
  const copy = t => { const c = new Tag(); c.d = Object.assign({}, t.d); return c }
  const item = (id, count) => ({ id: id, count: count === undefined ? 1 : count, custom: null,
    isEmpty() { return this.id == 'minecraft:air' || this.count < 1 }, get() { return this.custom }, set(k, v) { this.custom = v },
    clone() { const c = item(this.id, this.count); c.custom = this.custom; return c } })
  const air = () => item('minecraft:air')
  const level = { dimension: 'dune:arrakis', getEntities: () => w.entities.slice(), server: null }
  const s = {
    persistentData: store(), players: w.players, overworld: () => ({ time: w.time }), getAllLevels: () => [level],
    tell() {}, scheduleInTicks: (n, f) => queue.push(f),
    runCommandSilent: cmd => {
      w.ran.push(cmd)
      const m = /summon dune_creatures:\w+ .*Tags:\[([^\]]*)\]/.exec(cmd)
      if (!m) return
      const tags = m[1].split(',').map(t => t.replace(/"/g, ''))
      w.entities.push({ persistentData: store(), getTags: () => ({ contains: t => tags.indexOf(t) >= 0, forEach: f => tags.forEach(f) }),
        isAlive: () => true, discard() { w.entities = w.entities.filter(e => e !== this) }, frontOrder() {}, level: level })
    }
  }
  level.server = s
  const player = (name, house) => {
    const slots = Array.from({ length: 41 }, air), worn = [air()], said = []
    const p = {
      uuid: 'u-' + name, username: name, server: s, level: level, x: 5, y: 64, z: 5, alive: true, persistentData: store(), said: said, slots: slots, worn: worn,
      isAlive() { return this.alive }, tell: m => said.push(m.key), getInventory: () => ({ getContainerSize: () => slots.length, getItem: i => slots[i], setItem: (i, v) => { slots[i] = v } }),
      getMainHandItem: () => slots[0], getOffhandItem: () => slots[40],
      give: v => { const i = slots.findIndex((q, n) => n > 0 && q.isEmpty()); slots[i] = v },
      // test helpers
      find: id => slots.concat(worn).filter(q => !q.isEmpty() && q.id == id),
      last: () => said[said.length - 1],
      wear() { const i = slots.findIndex(q => !q.isEmpty() && q.id.indexOf('dune:signet_') == 0); worn[0] = slots[i]; slots[i] = air() }
    }
    p.persistentData.putString('faction', house)
    p.persistentData.putString('rep_' + house, 50)
    p.persistentData.putString('rnk', JSON.stringify({ h: house, lv: 3, deeds: 9, days: {} }))
    w.players.push(p)
    s.persistentData.getCompound('dune_oaths').putString(p.uuid, house)
    return p
  }
  const events = name => new Proxy({}, { get: (t, k) => (a, b) => { handlers[name + '.' + k] = b || a } })
  const ctx = {
    console: console, ServerEvents: events('server'), EntityEvents: events('entity'), PlayerEvents: events('player'), ItemEvents: events('item'),
    Item: { of: id => item(id) },
    Java: { loadClass: n => {
      if (n.endsWith('DataComponents')) return { CUSTOM_DATA: 'custom_data' }
      if (n.endsWith('CustomData')) return { of: t => ({ copyTag: () => copy(t) }) }
      if (n.endsWith('CompoundTag')) return Tag
      return { getCuriosInventory: p => ({ orElse: () => ({ getStacksHandler: () => ({ orElse: () => ({ getStacks: () => ({
        getSlots: () => p.worn.length, getStackInSlot: i => p.worn[i], setStackInSlot: (i, v) => { p.worn[i] = v } }) }) }) }) }) }
    } },
    TR: key => ({ key: key, color() { return this } }),
    getFaction: p => p.persistentData.getString('faction'), getRep: (p, f) => p.persistentData.getInt('rep_' + f),
    noteOath: p => s.persistentData.getCompound('dune_oaths').putString(p.uuid, p.persistentData.getString('faction')),
    storyWon: (p, k) => p.persistentData.getBoolean('story_' + p.persistentData.getString('faction') + '_' + k),
    joueurs: () => w.players.slice(), musicMoment: () => {}, dvButton: () => '', dvPick: () => {}, dvTellraw: () => {},
    warGet: () => w.war, warPut: () => {}, DUNE_SIDES: { atreides: { enemies: ['harkonnen'] }, harkonnen: { enemies: ['atreides'] } },
    campsFinis: () => [], getCamps: () => [], duneCampOf: () => '',
    frontId: p => String(p.uuid), sgeLoad: () => w.siege, sgeMine: (st, p) => !!st && !st.robot && st.owner == p.uuid,
    sgeNo: (p, k) => { p.tell({ key: 'sge.no.' + k }); return false }, sgeMem: { arm: false, live: {} }, SGE_WIDE: 64, SGE_HEART: 32
  }
  vm.createContext(ctx)
  FILES.forEach(f => vm.runInContext(read(f), ctx, { filename: f }))
  const get = n => vm.runInContext(n, ctx)
  s.persistentData.putString('rnk_on', '1')
  if (open !== false) s.persistentData.putString('sgn_on', '1')
  const flush = () => { while (queue.length) queue.shift()() }
  // the player's seal, given by the story step and put on the finger
  const earn = p => { get('sgnStory')(s, p, get('SGN_STORY')[p.persistentData.getString('faction')]); p.wear() }
  const seal = (p, kind) => {
    p.give(item('minecraft:paper'))
    const done = get('sgnSeal')(s, p, kind)
    return done ? p.find('dune:sealed_order').slice(-1)[0] : null
  }
  const use = (p, stack) => get('sgnUse')(s, p, stack)
  const reg = () => get('sgnLoad')(s)
  return { s, w, ctx, get, handlers, player, earn, seal, use, reg, flush, item }
}
const day = b => Math.floor(b.w.time / 24000)
let tests = 0
const test = (name, fn) => { tests++; try { fn() } catch (err) { console.error('FAILED: ' + name); throw err } }

test('the story step gives the seal once, to its own House only', () => {
  const b = boot(), a = b.player('ann', 'atreides')
  b.get('sgnStory')(b.s, a, 'halleck')
  assert.strictEqual(a.find('dune:signet_atreides').length, 0)
  b.get('sgnStory')(b.s, a, 'betrayal')
  b.get('sgnStory')(b.s, a, 'betrayal')
  assert.strictEqual(a.find('dune:signet_atreides').length, 1)
  // every House has a seal step, and that step is one its story really has
  Array.from(Object.keys(b.get('SGN_STORY'))).forEach(h => assert.ok(new RegExp(h + ': \\{[^}]*\\b' + b.get('SGN_STORY')[h] + ':').test(read('dune_story.js')), h))
  assert.ok(read('dune_story.js').indexOf("if (typeof sgnStory == 'function') sgnStory(s, p, key)") >= 0)
})

test('the office is spent once, at sealing', () => {
  const b = boot(), a = b.player('ann', 'atreides'), c = b.player('cid', 'atreides')
  b.earn(a)
  const order = b.seal(a, 'guard')
  assert.ok(order)
  assert.strictEqual(JSON.parse(a.persistentData.getString('rnk')).days.guard, day(b))
  assert.strictEqual(b.seal(a, 'guard'), null)
  assert.strictEqual(a.last(), 'rnk.no.day')
  b.get('rnkOffice')(b.s, a, 'guard')
  assert.strictEqual(a.last(), 'rnk.no.day')
  assert.strictEqual(b.use(c, order), true)
  assert.strictEqual(b.w.entities.length, 4, 'the bearer gets the guard')
  assert.ok(b.w.entities[0].getTags().contains('dg_u-cid'))
  assert.strictEqual(order.count, 0)
})

test('a copied order is refused', () => {
  const b = boot(), a = b.player('ann', 'atreides'), c = b.player('cid', 'atreides'), d = b.player('dee', 'atreides')
  b.earn(a)
  const order = b.seal(a, 'order'), twin = order.clone()
  assert.strictEqual(b.use(c, order), true)
  assert.strictEqual(b.w.war.aim.atreides, 13)
  assert.strictEqual(b.use(d, twin), false)
  assert.strictEqual(d.last(), 'sgn.no.void')
  assert.strictEqual(b.w.war.aim.atreides, 13)
})

test('another House cannot use it, nor its author', () => {
  const b = boot(), a = b.player('ann', 'atreides'), h = b.player('hal', 'harkonnen')
  b.earn(a)
  const order = b.seal(a, 'order')
  assert.strictEqual(b.use(h, order), false)
  assert.strictEqual(h.last(), 'sgn.no.house_other')
  assert.strictEqual(b.use(a, order), false)
  assert.strictEqual(a.last(), 'sgn.no.self')
  assert.strictEqual(b.w.war.aim.atreides, 10)
  assert.strictEqual(order.count, 1)
})

test('an order past its day is refused and struck out', () => {
  const b = boot(), a = b.player('ann', 'atreides'), c = b.player('cid', 'atreides')
  b.earn(a)
  const order = b.seal(a, 'order')
  b.w.time += 24000
  assert.strictEqual(b.use(c, order), false)
  assert.strictEqual(c.last(), 'sgn.no.expired')
  b.seal(a, 'guard')
  assert.strictEqual(Object.keys(b.reg().orders).length, 1, 'purged')
})

test('a revoked order is worth nothing', () => {
  const b = boot(), a = b.player('ann', 'atreides'), c = b.player('cid', 'atreides')
  b.earn(a)
  const order = b.seal(a, 'order')
  b.get('sgnTakeBack')(b.s, a)
  assert.strictEqual(b.use(c, order), false)
  assert.strictEqual(c.last(), 'sgn.no.void')
})

test('an order of one who went over to another House is refused', () => {
  const b = boot(), a = b.player('ann', 'atreides'), c = b.player('cid', 'atreides')
  b.earn(a)
  const order = b.seal(a, 'order')
  a.persistentData.putString('faction', 'harkonnen')
  b.ctx.noteOath(a)
  assert.strictEqual(b.use(c, order), false)
  assert.strictEqual(c.last(), 'sgn.no.defected')
  // the old ring is dead metal under the new oath
  assert.strictEqual(b.seal(a, 'guard'), null)
  assert.strictEqual(a.last(), 'sgn.no.noring')
})

test('another player\'s ring is inert', () => {
  const b = boot(), a = b.player('ann', 'atreides'), c = b.player('cid', 'atreides')
  b.earn(a)
  c.worn[0] = a.worn[0].clone()
  assert.strictEqual(b.seal(c, 'guard'), null)
  assert.strictEqual(c.last(), 'sgn.no.noring')
  b.handlers['entity.death']({ entity: c })
  assert.strictEqual(c.find('dune:signet_atreides').length, 1, 'it falls like any other thing')
})

test('a ring lost and given again leaves the old one dead', () => {
  const b = boot(), a = b.player('ann', 'atreides')
  b.earn(a)
  a.persistentData.putBoolean('story_atreides_betrayal', true)
  const old = a.worn[0]
  a.worn[0] = b.item('minecraft:air')
  b.get('sgnCard')(b.s, a)
  assert.strictEqual(a.find('dune:signet_atreides').length, 1)
  a.slots[0] = old
  a.slots.forEach((q, i) => { if (i && q.id == 'dune:signet_atreides') a.slots[i] = b.item('minecraft:air') })
  assert.strictEqual(b.seal(a, 'guard'), null)
  assert.strictEqual(a.last(), 'sgn.no.noring')
})

test('the ring is given back once after death', () => {
  const b = boot(), a = b.player('ann', 'atreides')
  b.earn(a)
  a.alive = false
  b.handlers['entity.death']({ entity: a })
  assert.strictEqual(a.find('dune:signet_atreides').length, 0, 'nothing left to drop')
  b.flush()
  assert.strictEqual(a.find('dune:signet_atreides').length, 0, 'not to a corpse')
  a.alive = true
  b.handlers['player.respawned']({ server: b.s, player: a })
  b.handlers['player.loggedIn']({ server: b.s, player: a })
  b.flush()
  b.get('sgnReturn')(b.s, a)
  assert.strictEqual(a.find('dune:signet_atreides').length, 1)
  assert.strictEqual(b.seal(a, 'guard') !== null, false, 'back in the bag, not on the finger')
  a.wear()
  assert.ok(b.seal(a, 'guard'))
})

test('a siege order opens neither the building nor the stock', () => {
  const b = boot(), a = b.player('ann', 'atreides'), c = b.player('cid', 'atreides'), d = b.player('dee', 'atreides')
  b.earn(a)
  b.w.siege = { owner: a.uuid, phase: 'assault', x: 0, z: 0, posts: [] }
  const order = b.seal(a, 'siege'), twin = order.clone()
  assert.ok(order)
  assert.strictEqual(b.get('sghFighting')(b.s, c, 'here'), null, 'nothing before the order is taken')
  assert.strictEqual(b.use(c, order), true)
  assert.strictEqual(b.get('sghFighting')(b.s, c, 'here'), b.w.siege)
  b.w.siege.phase = 'build'
  assert.strictEqual(b.get('sghBuilding')(b.s, c), null)
  assert.strictEqual(c.last(), 'sge.no.none')
  assert.strictEqual(b.get('sghHolder')(b.s, c), null, 'the stock is the holder\'s')
  assert.strictEqual(b.use(d, twin), false)
  assert.strictEqual(b.use(c, twin), false)
  assert.strictEqual(c.last(), 'sgn.no.used')
  b.w.time += 24000
  b.w.siege.phase = 'assault'
  assert.strictEqual(b.get('sgnSiege')(b.s, c), null, 'over with the day')
})

test('a siege order ends when revoked or when the siege changes hands', () => {
  const b = boot(), a = b.player('ann', 'atreides'), c = b.player('cid', 'atreides')
  b.earn(a)
  b.w.siege = { owner: a.uuid, phase: 'assault', x: 0, z: 0, posts: [] }
  b.use(c, b.seal(a, 'siege'))
  b.w.siege.owner = 'u-other'
  assert.strictEqual(b.get('sgnSiege')(b.s, c), null)
  b.w.siege.owner = a.uuid
  assert.ok(b.get('sgnSiege')(b.s, c))
  b.get('sgnTakeBack')(b.s, a)
  assert.strictEqual(b.get('sgnSiege')(b.s, c), null)
})

test('closed: no ring, no sealing, no use, no hook', () => {
  const b = boot(), a = b.player('ann', 'atreides'), c = b.player('cid', 'atreides')
  b.earn(a)
  b.w.siege = { owner: a.uuid, phase: 'assault', x: 0, z: 0, posts: [] }
  const order = b.seal(a, 'order'), siege = b.seal(a, 'siege')
  b.use(c, siege)
  assert.ok(b.get('sgnSiege')(b.s, c))
  b.s.persistentData.putString('sgn_on', '0')
  const saved = b.s.persistentData.getString('dune_signet')
  assert.strictEqual(b.get('sgnSiege')(b.s, c), null)
  assert.strictEqual(b.get('sghFighting')(b.s, c, 'here'), null)
  assert.strictEqual(b.use(c, order), false)
  assert.strictEqual(c.last(), 'sgn.no.off')
  assert.strictEqual(b.seal(a, 'guard'), null)
  b.get('sgnCard')(b.s, a)
  b.handlers['entity.death']({ entity: a })
  b.flush()
  assert.strictEqual(a.find('dune:signet_atreides').length, 1, 'left alone')
  const d = b.player('dee', 'atreides')
  b.get('sgnStory')(b.s, d, 'betrayal')
  assert.strictEqual(d.find('dune:signet_atreides').length, 0)
  assert.strictEqual(b.s.persistentData.getString('dune_signet'), saved)
  assert.strictEqual(boot(false).get('sgnOn')(boot(false).s), false, 'closed by default')
})

test('on and off are for operators', () => {
  const b = boot(), made = []
  const node = name => ({ name: name, kids: [], op: null, then(k) { this.kids.push(k); return this }, executes() { return this }, requires(f) { this.op = f; return this } })
  b.handlers['server.commandRegistry']({ commands: { literal: node }, register: n => made.push(n) })
  const kids = made[0].kids
  Array.from(['on', 'off']).forEach(n => {
    const k = kids.filter(q => q.name == n)[0]
    assert.strictEqual(k.op({ hasPermission: l => l <= 1 }), false)
    assert.strictEqual(k.op({ hasPermission: l => l <= 2 }), true)
  })
  assert.strictEqual(kids.filter(q => q.name == 'seal')[0].kids.length, 4)
})

test('every text exists in the eleven languages, every ring has its model, tag and name', () => {
  const src = read('dune_signet.js'), keys = []
  src.replace(/TR\('(sgn\.[a-z_.]*[a-z_])'/g, (m, k) => keys.push('dune.' + k))
  Array.from(['guard', 'report', 'order', 'siege']).forEach(k => keys.push('dune.sgn.kind.' + k))
  Array.from(['off', 'house', 'house_other', 'notyet', 'noring', 'nopaper', 'nosiege', 'siege', 'void', 'expired', 'self', 'defected', 'used']).forEach(k => keys.push('dune.sgn.no.' + k))
  const houses = ['atreides', 'harkonnen', 'corrino', 'smugglers', 'bene_gesserit', 'fremen']
  houses.forEach(h => keys.push('item.dune.signet_' + h))
  keys.push('item.dune.sealed_order')
  const langs = fs.readdirSync(path.join(ASSETS, 'lang'))
  assert.strictEqual(langs.length, 11)
  langs.forEach(f => {
    const t = JSON.parse(fs.readFileSync(path.join(ASSETS, 'lang', f), 'utf8'))
    keys.forEach(k => assert.ok(t[k], f + ' ' + k))
  })
  const tag = require('../server/kubejs/data/curios/tags/item/ring.json')
  houses.forEach(h => {
    assert.ok(tag.values.indexOf('dune:signet_' + h) >= 0)
    const model = JSON.parse(fs.readFileSync(path.join(ASSETS, 'models/item/signet_' + h + '.json'), 'utf8'))
    assert.ok(model.base.elements.length < 400, h + ' ' + model.base.elements.length)
  })
})

console.log('test_signet: ' + tests + ' tests passed')
