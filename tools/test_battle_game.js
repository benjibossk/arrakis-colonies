// Plays the great battle of dune_battle.js on a false server: what is left behind, the limit of soldiers, the load.
// node tools/test_battle_game.js [--load] [another dune_battle.js to compare the load with]
// It stands in for Minecraft, not for Rhino (tools/check_rhino_const.py) nor for a real game.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
const read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const args = process.argv.slice(2), loadOnly = args.indexOf('--load') >= 0, other = args.filter(a => a != '--load')[0]
const DIM = 'dune:arrakis', GROUND = 64

function makeWorld(seed) {
  let r = seed || 1
  const random = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296 }
  const w = { blocks: {}, entities: [], players: [], colonies: [], data: {}, later: [], tick: 0, commands: 0, walks: 0, by: {}, bad: [], random, view: 160 }
  w.loaded = (x, z) => w.players.some(p => Math.hypot(p.x - x, p.z - z) <= w.view)
  return w
}
// a java.util.Set as Rhino shows it: contains and forEach, no filter
class Tags {
  constructor(list) { this.set = new Set(list) }
  contains(t) { return this.set.has(t) }
  isEmpty() { return this.set.size == 0 }
  size() { return this.set.size }
  forEach(fn) { this.set.forEach(t => fn(t)) }
}
class Entity {
  constructor(w, type, x, y, z, tags) { Object.assign(this, { w, type, x, y, z, tags: new Tags(tags || []), hp: 20, alive: true, order: '', nbt: null, uuid: 'e' + (w.next = (w.next || 0) + 1) }) }
  getTags() { return this.tags }
  addTag(t) { this.tags.set.add(t) }
  removeTag(t) { this.tags.set.delete(t) }
  isAlive() { return this.alive }
  discard() { this.alive = false; this.w.entities = this.w.entities.filter(e => e !== this) }
  getHealth() { return this.hp }
  setHealth(h) { this.hp = h }
  frontOrder(o) { this.order = o }
  frontOrderName() { return this.order }
  getTarget() { return this.target || null }
  teleportTo(x, y, z) { this.x = x; this.y = y; this.z = z; this.brought = (this.brought || 0) + 1 }
  startRiding(car) { this.car = car; return true }
  stopRiding() { this.car = null }
  ejectPassengers() { this.ejected = true }
  getPassengers() { return [] }
  setPositionAndRotation(x, y, z) { this.x = x; this.y = y; this.z = z }
  moveTo(x, y, z) { this.x = x; this.y = y; this.z = z }
}
function box(w) {
  const slots = Array.from({ length: 27 }, () => null)
  const stack = it => ({ id: it ? it.id : 'minecraft:air', isEmpty: () => !it, getCount: () => it ? it.n : 0, n: it ? it.n : 0 })
  return { slots, getContainerSize: () => 27, getItem: i => stack(slots[i]), setChanged() {},
    removeItem(i, n) { const it = slots[i], out = stack({ id: it.id, n: Math.min(n, it.n) }); it.n -= n; if (it.n <= 0) slots[i] = null; return out } }
}

// one run of the scripts: a restart is a second one on the same world
function boot(w, file) {
  const on = {}
  const group = name => new Proxy({}, { get: (t, what) => function () { const a = Array.from(arguments); (on[name + '.' + what] = on[name + '.' + what] || []).push(a) } })
  const key = (x, y, z) => x + ',' + y + ',' + z
  const dimension = { toString: () => DIM }
  const blockAt = (x, y, z) => { const b = w.blocks[key(x, y, z)]; return { id: b ? b.id : 'minecraft:air', x, y, z, level: { dimension }, entity: b ? b.box : null } }
  const level = {
    dimension, isLoaded: p => w.loaded(p.x, p.z), getHeight: (m, x, z) => w.loaded(x, z) ? GROUND : -64,
    getBlock: blockAt, getUncachedNoiseBiome: () => ({ getRegisteredName: () => 'dune:erg' }),
    getEntities() { w.walks++; return w.entities.slice() }
  }
  const summon = (type, x, y, z, nbt) => {
    const tags = (/Tags:\[([^\]]*)\]/.exec(nbt) || [, ''])[1].split(',').map(t => t.replace(/"/g, '').trim()).filter(Boolean)
    const en = new Entity(w, type, x, y, z, tags), order = /DuneOrder:"(\w*)"/.exec(nbt), hp = /Health:([\d.]+)f/.exec(nbt)
    if (order) en.order = order[1]
    if (hp) en.hp = Number(hp[1])
    en.text = nbt
    join(en)
  }
  const join = en => {
    let stop = false
    ;(on['EntityEvents.spawned'] || []).filter(a => a[0] == en.type).forEach(a => a[1]({ entity: en, cancel: () => { stop = true } }))
    if (stop) en.alive = false
    else w.entities.push(en)
  }
  const command = text => {
    w.commands++
    if (w.heard && /^tellraw/.test(text)) w.heard(text)
    const word = (/run (?:execute .* run )?(\w+)/.exec(text) || [, text.split(' ')[0]])[1]
    w.by[word] = (w.by[word] || 0) + 1
    if (/@e/.test(text)) w.walks++
    if (/NaN|undefined|\[object/.test(text)) w.bad.push(text.slice(0, 160))
    const cmd = text.replace(/^execute in \S+ run /, '')
    let m = /^summon (\S+) (\S+) (\S+) (\S+) ?(.*)$/.exec(cmd)
    if (m) { if (w.loaded(+m[2], +m[4])) summon(m[1], +m[2], +m[3], +m[4], m[5]); else w.bad.push('unloaded: ' + cmd.slice(0, 80)); return }
    m = /^(?:execute if block (\S+) (\S+) (\S+) (\S+) run )?setblock (\S+) (\S+) (\S+) ([^\s[{]+)\S*(?:.*?)( keep)?$/.exec(cmd)
    if (!m) return
    const k = key(m[5], m[6], m[7]), old = w.blocks[k]
    if (!w.loaded(+m[5], +m[7]) || (m[1] && (!old || old.id != m[4])) || (m[9] && old)) return
    if (m[8] == 'minecraft:air') delete w.blocks[k]
    else w.blocks[k] = { id: m[8], box: m[8] == 'minecraft:barrel' ? box(w) : null }
  }
  const s = {
    get tickCount() { return w.tick },
    players: { size: () => w.players.length, forEach: fn => w.players.forEach(p => fn(p)) },
    persistentData: { getString: k => w.data[k] === undefined ? '' : String(w.data[k]), putString: (k, v) => { w.data[k] = v }, getInt: k => Number(w.data[k] || 0),
      putInt: (k, v) => { w.data[k] = v }, getBoolean: k => !!w.data[k], putBoolean: (k, v) => { w.data[k] = v } },
    getLevel: () => level, overworld: () => ({ time: w.tick }), runCommandSilent: command,
    scheduleInTicks: (n, fn) => w.later.push([w.tick + n, fn]), tell: t => w.said.push(t.key),
    getTickTimesNanos: () => Array(100).fill((w.ms || 20) * 1e6)
  }
  w.said = []
  // TR gives a text component: it cannot be sent in JSON, and takes no plain object
  const TR = function (k) {
    for (let i = 1; i < arguments.length; i++) if (arguments[i] && typeof arguments[i] == 'object' && !arguments[i].component) throw new Error('TO in TR: ' + k)
    const t = { component: true, key: k, color: () => t, append: () => t, toJSON() { throw new Error('TR in JSON: ' + k) } }
    return t
  }
  const TO = function (k) { return { translate: 'dune.' + k, with: Array.prototype.slice.call(arguments, 1) } }
  const count = (p, id) => p.items[id] || 0
  const M = Object.create(Math, { random: { value: w.random } })
  Object.getOwnPropertyNames(Math).forEach(k => { if (k != 'random') Object.defineProperty(M, k, { value: Math[k] }) })
  const ctx = vm.createContext({ ...require('./fake_ledger.js'),
    Math: M, console: { warn: t => w.bad.push(String(t)), info() {}, log() {} },
    Java: { loadClass: n => n.indexOf('BlockPos') >= 0 ? function (x, y, z) { this.x = x; this.y = y; this.z = z } : n.indexOf('IColonyManager') >= 0 ?
      { getInstance: () => ({ getColonies: () => w.colonies.map(c => ({ getCenter: () => ({ getX: () => c.x, getZ: () => c.z }), getPermissions: () => ({ getOwner: () => c.owner }) })) }) } : {} },
    CampHeightmap: {}, ServerEvents: group('ServerEvents'), EntityEvents: group('EntityEvents'), BlockEvents: group('BlockEvents'), ItemEvents: group('ItemEvents'),
    PlayerEvents: group('PlayerEvents'), LevelEvents: group('LevelEvents'), Item: { of: (id, n) => ({ id, n: n || 1 }) },
    TR, TO, TJ: function (k, c) { return JSON.stringify(TO.apply(null, [k].concat(Array.prototype.slice.call(arguments, 2)))) },
    joueurs: () => w.players.slice(), difficultyName: () => w.diff || 'standard', getFaction: p => p.house, getRep: () => 500, duneOrigin: () => ({ x: 0, z: 0 }),
    dvButton: (k, color, value) => ({ translate: k, clickEvent: { value } }), dvTellraw: (sv, p, parts) => { command('tellraw ' + p.username + ' ' + JSON.stringify([''].concat(parts))) },
    dvCount: count, dvTake: (p, id, n) => { p.items[id] = count(p, id) - n }, soundAt() {}, direction: () => 'n', campRelief: () => 0, surSable: () => true,
    dvSafe: (l, x, y) => y == GROUND, // dune_voyages.js
    warTriumph() {}, warCrown() {}, WAR_TONES: {}
  })
  const war = "\nfunction warGet(s) { const raw = s.persistentData.getString('war'); if (raw) return JSON.parse(raw); const st = warNew(); warPut(s, st); return st }" +
    "\nfunction warPut(s, st) { s.persistentData.putString('war', JSON.stringify(st)) }\n"
  ;['dune_leaders_engine.js', 'dune_war_engine.js', 'dune_front_engine.js', 'dune_battle_engine.js'].forEach(f => vm.runInContext(read(f), ctx, { filename: f }))
  vm.runInContext(war, ctx)
  const keep = Object.assign({}, on)
  vm.runInContext(read('dune_front.js'), ctx, { filename: 'dune_front.js' })
  Object.keys(on).forEach(k => delete on[k])       // the front does not play here
  ;['dune_depots.js', 'dune_baton.js', 'dune_follow.js'].forEach(f => vm.runInContext(read(f), ctx, { filename: f }))
  vm.runInContext(fs.readFileSync(file || path.join(DIR, 'dune_battle.js'), 'utf8') +
    '\n;this.g = { battleMem, frontBuildDepot, batonCompany, battleSite, battleAt, battleAttack, battleJoin, battleCard, battleCommand, battleTest, battlePlace, battleDepot, battleEnlist, battleClear: typeof battleClear == \'function\' ? battleClear : null, frontPlace, ' +
    'FRONT_SQUADS, FRONT_FOES, FRONT_CHIEFS, battleScale, battleStore, BATTLE_COMPANY, warGet, warPut, leadNew, leadKin }', ctx, { filename: 'dune_battle.js' })
  const fire = (name, e) => (on[name] || []).forEach(a => a[a.length - 1](e))
  return { s, g: ctx.g, on, fire, summon, join, blockAt, command }
}
function player(w, name, x, z) {
  const p = { username: name, uuid: 'id-' + name, house: 'atreides', x, y: GROUND, z, items: {}, tags: new Set(), alive: true, level: { dimension: { toString: () => DIM } }, told: [],
    isAlive() { return this.alive }, addTag(t) { this.tags.add(t) }, removeTag(t) { this.tags.delete(t) }, getTags() { return new Tags(this.tags) },
    tell(t) { this.told.push(t.key) }, give(it) { const id = typeof it == 'string' ? it : it.id; this.items[id] = (this.items[id] || 0) + (it.n || 1) }, rayTrace: () => null,
    getLookAngle: () => ({ x: () => 1, y: () => 0, z: () => 0 }), onGround: () => true, isPassenger: () => false, hasLineOfSight: () => false }
  w.players.push(p)
  return p
}
// each second is 20 ticks; every: what the players and the fight do
function seconds(w, api, n, every) {
  for (let i = 0; i < n; i++) {
    for (let t = 0; t < 20; t++) {
      w.tick++
      const now = w.later.filter(x => x[0] <= w.tick)
      w.later = w.later.filter(x => x[0] > w.tick)
      now.forEach(x => x[1]())
      api.fire('ServerEvents.tick', { server: api.s })
    }
    if (every && every(i) === false) return
  }
}
const troops = w => w.entities.filter(e => e.tags.contains('dune_battle') || e.tags.contains('dune_front') || e.tags.contains('dop')).length
const guns = w => Object.values(w.blocks).filter(b => /dispenser|blackstone/.test(b.id)).length
const kill = (w, api, en, by) => { en.alive = false; w.entities = w.entities.filter(e => e !== en); api.fire('EntityEvents.death', { entity: en, source: { player: by || null } }) }
function start(n, opt) {
  const o = opt || {}, w = makeWorld(o.seed)
  w.data.dune_players = String(n)
  w.data.dune_front_soldiers = o.cap || 0
  const api = boot(w, o.file)
  const site = api.g.battlePlace(api.s)
  for (let i = 0; i < n; i++) player(w, 'p' + i, site.x + i, site.z)
  seconds(w, api, 5)
  if (o.before) o.before(w, api)
  api.g.battleTest(api.s, w.players[0], 'open')
  if (!o.empty) api.g.battleTest(api.s, w.players[0], 'fill')
  api.g.battleAttack(api.s, w.players[0])
  w.players.slice(1).forEach(p => api.g.battleJoin(api.s, p))
  seconds(w, api, 31)
  return { w, api, site: api.g.battleSite(api.s) }
}
// the players stand on the three lines, shell and fight: the busiest a battle can be
function spread(w, api) {
  const run = api.g.battleMem.run, site = api.g.battleSite(api.s)
  w.players.forEach((p, i) => {
    const k = i % 3, at = api.g.battleAt(site, [30, 55, 80, 105, 130][run.b.sectors[k].line + 2] - 4, [-48, 0, 48][k])
    p.x = at.x + i; p.z = at.z
  })
}
function fight(w, api, i) {
  if (!api.g.battleMem.run) return false
  spread(w, api)
  const list = w.entities.filter(e => e.tags.contains('dune_battle') && !e.tags.contains('dune_battle_boss'))
  for (let k = 0; k < 2 && list.length; k++) kill(w, api, list[Math.floor(w.random() * list.length)], k ? w.players[0] : null)
  return true
}

function load(file, n) {
  const { w, api } = start(n, { file })
  const rows = []
  let c = w.commands, k = w.walks, most = 0
  w.by = {}
  seconds(w, api, 3000, i => {
    rows.push([w.commands - c, w.walks - k])
    c = w.commands; k = w.walks
    most = Math.max(most, troops(w))
    return fight(w, api, i)
  })
  const top = j => Math.max.apply(null, rows.map(r => r[j])), mean = j => rows.reduce((a, r) => a + r[j], 0) / rows.length
  const p95 = j => rows.map(r => r[j]).sort((a, b) => a - b)[Math.floor(rows.length * 0.95)]
  return { seconds: rows.length, commands: [mean(0).toFixed(1), p95(0), top(0)], walks: [mean(1).toFixed(1), p95(1), top(1)], most, by: w.by }
}
if (loadOnly) {
  for (const f of other ? [other, undefined] : [undefined]) for (const n of [1, 8]) {
    const r = load(f, n)
    console.log(`${f ? 'other' : 'this '} ${n} players, ${r.seconds} s: commands a second mean/p95/max ${r.commands.join('/')}, entity walks ${r.walks.join('/')}, soldiers ${r.most}`)
    if (n == 8) console.log('   ', JSON.stringify(r.by))
  }
  process.exit(0)
}

// ---------- the list of types that are refused when their ground comes back ----------
{
  const w = makeWorld(), api = boot(w), types = new Set((api.on['EntityEvents.spawned'] || []).map(a => a[0].split(':')[1]))
  Object.keys(api.g.FRONT_SQUADS).forEach(h => api.g.FRONT_SQUADS[h].forEach(t => assert(types.has(t), t)))
  Object.keys(api.g.FRONT_FOES).forEach(h => api.g.FRONT_FOES[h].concat(api.g.FRONT_CHIEFS[h]).forEach(t => assert(types.has(t), t)))
}
// ---------- companies lent by a marriage ----------
{
  const saved = w => JSON.parse(w.data.war), lent = w => saved(w).lead.effects[0].lent
  const wed = (w, api, a, b, set) => {
    const st = api.g.warGet(api.s)
    st.lead = api.g.leadNew(1)
    st.lead.effects.push({ id: 1, kind: 'marriage', h: a, a, b, until: st.day + 10, lent: { [a]: 2, [b]: 1 } })
    if (set) set(st)
    api.g.warPut(api.s, st)
  }
  const told = w => w.said.filter(k => k == 'lead.kin').length
  // empty depot: the army is far from its limit, so every company counts
  const run = (a, b, set) => start(1, { seed: 5, empty: true, before: a && ((w, api) => wed(w, api, a, b, set)) })
  const army = r => r.api.g.battleMem.run.b.companies.reduce((n, c) => n + c.n, 0)
  const alone = run(), foe = JSON.parse(alone.w.data.dune_battle || '{}').foe || alone.api.g.battleMem.run.b.foe
  const third = ['corrino', 'fremen', 'smugglers', 'harkonnen'].filter(h => h != foe)[0]
  const kin = run(third, 'atreides')
  assert.strictEqual(army(kin), army(alone) + alone.api.g.BATTLE_COMPANY, 'the family sends its company')
  assert.strictEqual(kin.api.g.battleMem.run.b.raised, 0, 'it is no effort of the players')
  assert.strictEqual(told(kin.w), 1)
  assert.deepStrictEqual(lent(kin.w), { [third]: 2, atreides: 0 }, 'used once, and the other House keeps its own')
  // a second battle of the same marriage brings nobody
  const st = saved(kin.w)
  assert.strictEqual(kin.api.g.leadKin(st, 'atreides', foe), 0)
  // the server stops during the battle: the men are still there, and the loan is not taken again
  const men = army(kin)
  seconds(kin.w, kin.api, 5)
  const again = boot(kin.w)
  seconds(kin.w, again, 5)
  assert(again.g.battleMem.run, 'the battle goes on')
  assert(army({ api: again }) > 0 && army({ api: again }) <= men, 'no company twice')
  assert.strictEqual(told(kin.w), 0, 'nor said twice')
  assert.strictEqual(lent(kin.w).atreides, 0)
  // the battle was prepared against a House that marries ours since: its family does not fight itself, and the loan is kept
  const enemy = start(1, { seed: 5, empty: true, before: (w, api) => { api.g.battleTest(api.s, w.players[0], 'open'); wed(w, api, foe, 'atreides')
    const d = api.g.battleDepot(api.s); d.raised = 1; api.g.battleStore(api.s, d) } })
  assert.strictEqual(enemy.api.g.battleMem.run.b.foe, foe)
  assert.strictEqual(army(enemy), army(alone) + 1)
  assert.strictEqual(told(enemy.w), 0)
  assert.strictEqual(lent(enemy.w).atreides, 1)
  // every company is raised: there is no room, so the family is not asked and its company waits for another battle
  const full = start(1, { seed: 5, before: (w, api) => wed(w, api, third, 'atreides') })
  assert.strictEqual(army(full), full.api.g.battleScale(1).army)
  assert.strictEqual(told(full.w), 0)
  assert.strictEqual(lent(full.w).atreides, 1)
  // the leaders are switched off: as before them
  const off = run(third, 'atreides', st => { st.leadOff = true })
  assert.strictEqual(army(off), army(alone))
  for (const r of [alone, kin, enemy, off]) assert.deepStrictEqual(r.w.bad, [])
}
// ---------- a whole battle: the limit, the load, nothing left ----------
for (const [n, cap] of [[1, 0], [4, 40], [8, 0], [8, 120]]) {
  const { w, api } = start(n, { seed: n * 7 + cap, cap })
  assert(api.g.battleMem.run, 'the battle starts')
  const loans = w.entities.filter(e => e.tags.contains('dune_battle_loan'))
  assert.strictEqual(loans.length, 2)
  // a trunk is given back on the ground, once
  loans[0].nbt = { contains: k => k == 'Trunk', getList: () => ({ size: () => 1, getCompound: () => '{id:"dune:solari",count:3}' }) }
  for (let k = 0; k < 9; k++) w.entities.push(new Entity(w, 'dune_creatures:sardaukar', 0, 64, 0, ['dop']))
  let c = w.commands, k = w.walks, most = 0, shown = 0, raids = 0, boss = 0, mates = 0
  seconds(w, api, 3200, i => {
    const dc = w.commands - c, dk = w.walks - k
    c = w.commands; k = w.walks
    assert(dc <= 45, `${dc} commands in a second`)
    assert(dk <= 12, `${dk} entity walks in a second`)
    shown = Math.max(shown, troops(w))
    if (i > 2) assert(troops(w) <= (cap || 120), `${troops(w)} soldiers`)
    raids += w.entities.some(e => e.tags.contains('dune_battle_car')) ? 1 : 0
    const chiefs = w.entities.filter(e => e.tags.contains('dune_battle_boss')).length
    boss += chiefs
    assert(chiefs <= 1 && w.entities.filter(e => e.tags.contains('dune_battle_car')).length <= 1)
    if (i == 100) api.g.battleCommand(api.s, w.players[0], api.g.battleMem.run.b.companies.filter(q => q.n)[0].id, 'follow')
    if (i % 50 == 0 && api.g.battleMem.run) api.g.battleCard(api.s, w.players[0])
    if (i > 100 && i < 140) mates += w.entities.filter(e => e.order == 'follow').length
    if (i == 700) w.players[0].alive = false
    if (i == 730) w.players[0].alive = true
    return fight(w, api, i)
  })
  assert(!api.g.battleMem.run, 'the battle ends')
  assert(shown > (cap ? 30 : n == 1 ? 25 : 100), `only ${shown} soldiers seen`)
  assert(mates > 0, 'a company follows')
  assert(raids > 0, 'a raid came')
  w.players.forEach(p => { p.x = api.g.battleSite(api.s).x + 90; p.z = api.g.battleSite(api.s).z })
  seconds(w, api, 12)
  assert.strictEqual(w.entities.filter(e => /dune_battle/.test(Array.from(e.tags.set).join())).length, 0, 'entities left')
  assert.strictEqual(guns(w), 0, 'guns left')
  assert.strictEqual(w.entities.filter(e => e.type == 'minecraft:item').length, 1, 'the trunk')
  assert(w.players.every(p => !p.tags.has('dune_front_fighter')))
  assert.deepStrictEqual(w.bad, [])
}
// ---------- their sappers: a minute to come back and defuse, 5 seconds near the gun ----------
{
  const { w, api } = start(1, { seed: 3 }), p = w.players[0]
  const theirs = () => api.g.battleMem.run.fuses.filter(f => f.theirs)
  const click = f => {
    let held = false
    api.fire('BlockEvents.rightClicked', { player: p, server: api.s, hand: 'MAIN_HAND', item: { id: 'minecraft:air' }, block: api.blockAt(f.x, f.y, f.z), cancel() { held = true } })
    assert(held, 'the click on the charge is ours')
  }
  // stops at the first alert of the counter-attack
  let alert = 0
  for (let i = 0; i < 1400 && !alert && fight(w, api, i); i++) { seconds(w, api, 1); if (api.g.battleMem.run && theirs().length) alert = theirs()[0].t }
  assert(alert >= 50 && alert <= 60, 'an alert of ' + alert + ' s')
  const run = api.g.battleMem.run, guns = run.b.guns, left = run.b.charges.length, f = theirs()[0]
  // too far: the job stops at once and the charge still burns
  p.x = f.x + 40; p.z = f.z; click(f); seconds(w, api, 2)
  assert(!Object.keys(api.g.battleMem.jobs).length && theirs().length == 1)
  // near, with an empty hand
  p.x = f.x + 2; click(f); seconds(w, api, 6)
  assert.strictEqual(theirs().length, 0, 'defused')
  assert.strictEqual(run.b.charges.length, left - 1)
  assert.strictEqual(run.b.guns, guns, 'the gun is saved')
  // it does not blow later, and the next one is told a minute before too
  let next = 0
  for (let i = 0; i < 130 && !next; i++) { seconds(w, api, 1); if (theirs().length) next = theirs()[0].t }
  if (left > 1) assert(next >= 50, 'the next alert: ' + next + ' s')
}
// ---------- everybody leaves, then a restart: the charge is given back, no soldier twice ----------
{
  const { w, api } = start(4, { seed: 5 })
  seconds(w, api, 520, i => fight(w, api, i))
  const p = w.players[0], gun = Object.keys(api.g.battleMem.guns).filter(k => k[0] == 't' && api.g.battleMem.guns[k].up)[0]
  const g = api.g.battleMem.guns[gun]
  const plant = a => {
    w.players.forEach(q => { q.x = g.x + 1; q.z = g.z })
    a.fire('BlockEvents.rightClicked', { player: p, server: a.s, hand: 'MAIN_HAND', item: { id: 'dune:front_charge' }, block: a.blockAt(g.x, g.y, g.z), cancel() {} })
    seconds(w, a, 10)
  }
  p.items['dune:front_charge'] = 1
  plant(api)
  assert.strictEqual(p.items['dune:front_charge'], 0)
  assert.strictEqual(api.g.battleMem.run.fuses.filter(f => !f.theirs).length, 1)
  const stale = w.entities.filter(e => e.tags.contains('dune_battle'))
  assert(stale.length > 10)
  // the server stops, the soldiers are saved in their chunks
  w.entities = w.entities.filter(e => !e.tags.contains('dune_battle'))
  w.later = []
  const again = boot(w)
  stale.forEach(e => again.join(e))
  assert.strictEqual(w.entities.filter(e => e.tags.contains('dune_battle')).length, 0, 'a soldier of before the restart')
  seconds(w, again, 3)
  assert(again.g.battleMem.run, 'the battle goes on')
  assert.strictEqual(p.items['dune:front_charge'], 1, 'the charge is given back')
  seconds(w, again, 3)
  assert.strictEqual(p.items['dune:front_charge'], 1, 'and only once')
  // the players leave with a charge that burns
  plant(again)
  const gone = w.players
  const before = again.g.battleMem.run.b.t
  w.held = w.view; w.view = 1e6
  w.players = []
  w.loaded = () => true
  seconds(w, again, 30)
  assert.strictEqual(w.entities.filter(e => e.tags.contains('dune_battle')).length, 0, 'soldiers left without players')
  assert.strictEqual(guns(w), 0, 'guns left without players')
  assert.strictEqual(again.g.battleMem.run.b.t, before, 'the battle waits')
  assert.strictEqual(p.items['dune:front_charge'], 0)
  w.players = gone
  p.alive = false
  seconds(w, again, 6)
  assert.strictEqual(p.items['dune:front_charge'], 0, 'not to a dead player')
  p.alive = true
  seconds(w, again, 6)
  assert.strictEqual(p.items['dune:front_charge'], 1)
  assert(guns(w) > 0 && w.entities.some(e => e.tags.contains('dune_battle')), 'the field fills again')
  again.g.battleTest(again.s, p, 'cancel')
  seconds(w, again, 6)
  assert.strictEqual(guns(w), 0)
  assert.deepStrictEqual(w.bad, [])
}
// ---------- a colony founded on the field: the depot moves with what it holds ----------
{
  let was
  const { w, api } = start(1, { seed: 9, before: (w, api) => {
    was = api.g.battleSite(api.s)
    const barrel = Object.values(w.blocks).filter(b => b.box)[0]
    barrel.box.slots[3] = { id: 'minecraft:diamond', n: 5 }
    w.colonies = [{ x: was.x + was.dx * 90, z: was.z + was.dz * 90, owner: 'x' }]
  } })
  const site = api.g.battleSite(api.s)
  assert(!api.g.battleMem.run && !api.g.battleMem.muster && w.said.indexOf('battle.moved') >= 0)
  assert(site.x != was.x && api.g.battleClear(api.s, site))
  assert.strictEqual(w.players[0].items['minecraft:diamond'], 5)
  assert.strictEqual(Object.keys(w.blocks).length, 0, 'the old depot is gone')
  // the front keeps away from the field
  for (let i = 0; i < 20; i++) {
    w.data.dune_front_site = ''
    const f = api.g.frontPlace(api.s)
    if (f) assert(Math.hypot(f.x - site.x, f.z - site.z) >= 250)
  }
}
// ---------- the orders handed in, the guns that are no chest ----------
{
  const { w, api } = start(1, { seed: 3, empty: true })
  const p = w.players[0], wrong = { id: 'dune:muster_harkonnen', count: 2 }, right = { id: 'dune:muster_mercenary', count: 60 }
  api.g.battleEnlist(api.s, p, wrong)
  assert.strictEqual(wrong.count, 2)
  const cap = api.g.battleScale(1).raise
  for (let i = 0; i < 60; i++) if (right.count) api.g.battleEnlist(api.s, p, right)
  assert.strictEqual(60 - right.count, Math.ceil(cap / 3), 'orders are not taken for nothing')
  assert.strictEqual(api.g.battleMem.run.b.raised, cap)
  const gun = Object.keys(api.g.battleMem.guns).filter(k => k[0] == 't' && api.g.battleMem.guns[k].up).map(k => api.g.battleMem.guns[k])[0]
  if (gun) for (const hand of ['MAIN_HAND', 'OFF_HAND']) {
    let stop = false
    api.fire('BlockEvents.rightClicked', { player: p, server: api.s, hand, item: { id: 'minecraft:air' }, block: api.blockAt(gun.x, gun.y + 1, gun.z), cancel() { stop = true } })
    assert(stop, hand)
  }
}
// ---------- the depot that serves no more (dune_depots.js) ----------
{
  const depot = w => Object.values(w.blocks).filter(b => /barrel|fence|lantern/.test(b.id)).length
  for (const left of [false, true]) {
    const { w, api } = start(1, { seed: 11 }), p = w.players[0], site = api.g.battleSite(api.s)
    assert.strictEqual(depot(w), 6)
    if (left) Object.values(w.blocks).filter(b => b.box)[0].box.slots[5] = { id: 'minecraft:diamond', n: 7 }
    // everybody is far when it ends: the ground is not loaded
    p.x = site.x + 5000
    api.g.battleTest(api.s, p, 'finish')
    seconds(w, api, 12)
    assert.strictEqual(depot(w), 6, 'the ground is not loaded: nothing can be removed')
    p.x = site.x + 60; p.z = site.z
    seconds(w, api, 12)
    assert.strictEqual(depot(w), left ? 6 : 0, 'a depot with goods waits for somebody')
    p.x = site.x + 3
    seconds(w, api, 12)
    assert.strictEqual(depot(w), 0)
    assert.strictEqual(p.items['minecraft:diamond'] || 0, left ? 7 : 0)
    assert.strictEqual(w.data.dune_old_depots, '[]')
    seconds(w, api, 20)
    assert.strictEqual(depot(w), 0, 'it is not built again')
    // asked for again: the same field serves, and nothing removes it
    api.g.battleTest(api.s, p, 'open')
    seconds(w, api, 20)
    assert.strictEqual(depot(w), 6)
    assert.deepStrictEqual(w.bad, [])
  }
}
// the front between two operations: its depot too, even from a version that did not write its post down
for (const old of [false, true]) {
  const w = makeWorld(3), api = boot(w), site = api.g.frontPlace(api.s)
  player(w, 'p', site.x + 20, site.z)
  api.g.frontBuildDepot(api.s, site)
  assert.strictEqual(Object.keys(w.blocks).length, 5)
  if (old) w.data.dune_front_site = JSON.stringify(Object.assign({}, site, { post: undefined }))
  seconds(w, api, 6)
  assert.strictEqual(Object.keys(w.blocks).length, 0, 'the depot of the front is gone')
  api.g.frontBuildDepot(api.s, api.g.frontPlace(api.s))
  assert.strictEqual(Object.keys(w.blocks).length, 5, 'the next operation builds it again')
}
// ---------- the command baton (dune_baton.js): one window for each click ----------
{
  const { w, api } = start(4, { seed: 13 }), p = w.players[0], sent = []
  w.heard = c => sent.push(c)
  const click = () => { sent.length = 0; api.fire('ItemEvents.rightClicked', { player: p, server: api.s }) }
  const said = () => JSON.parse(sent[0].replace(/^tellraw \S+ /, '')).filter(x => x && x.clickEvent)
  click()
  assert.strictEqual(sent.length, 1, 'one message for a click')
  const picks = said()
  assert(picks.length > 1 && picks.length <= 8)
  assert.strictEqual(new Set(picks.map(b => b.clickEvent.value)).size, picks.length)
  assert(picks.every(b => /^\/dune_battle group \d+$/.test(b.clickEvent.value)))
  click()
  assert.strictEqual(sent.length, 0, 'a held button does not repeat the message')
  seconds(w, api, 1)
  const id = Number(picks[0].clickEvent.value.split(' ')[2])
  api.g.batonCompany(api.s, p, id)
  const orders = said().map(b => b.clickEvent.value)
  assert.strictEqual(orders.length, 6, 'three orders and the three other sectors')
  assert.strictEqual(new Set(orders).size, 6)
  assert(orders.every(o => o.indexOf(' ' + id + ' ') > 0))
}
console.log('battle in the game: ok')
