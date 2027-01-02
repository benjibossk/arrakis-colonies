// A false server for the scripts of the war: it stands in for Minecraft, not for Rhino (tools/check_rhino_const.py)
// nor for a real game. Used by tools/test_convoy_game.js and the tests after it; same idea as tools/test_battle_game.js.
// Soldiers walk toward their order, so that an ambush or a raid really comes close.
const fs = require('fs'), vm = require('vm'), path = require('path')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
const LANG = JSON.parse(fs.readFileSync(path.join(__dirname, '../server/kubejs/assets/dune/lang/en_us.json'), 'utf8'))
const read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const DIM = 'dune:arrakis', GROUND = 64
const FRONT_WITH = ['dune_depots.js', 'dune_baton.js', 'dune_follow.js']

function makeWorld(seed) {
  let r = seed || 1
  const random = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296 }
  const w = { blocks: {}, entities: [], players: [], colonies: [], data: {}, later: [], tick: 0, commands: 0, walks: 0, bad: [], said: [], bars: [], random, view: 160, next: 0, moved: 0, hill: null, places: [], heights: 0 }
  // soil: (x, z) => id of the ground, for the tests that look at it
  // hill: (x, z) => blocks above the flat ground, for the tests that need a relief; places: { id, x, z } of the world
  w.ground = (x, z) => GROUND + (w.hill ? Math.floor(w.hill(Number(x), Number(z))) : 0)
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
// the game writes a longer text as an empty one (NBT: 65535 bytes), and all it held is lost at the next start
const kept = (k, v) => {
  if (Buffer.byteLength(String(v)) > 65535) throw new Error('too long to be saved: ' + k + ', ' + Buffer.byteLength(String(v)) + ' bytes')
  return v
}
class Entity {
  constructor(w, type, x, y, z, tags) {
    const id = ++w.next
    Object.assign(this, { w, type, x, y, z, tags: new Tags(tags || []), hp: 20, alive: true, order: '', to: null, leader: '', data: {}, uuid: 'f0000000-0000-4000-8000-' + String(id).padStart(12, '0') })
    this.persistentData = { getString: k => this.data[k] || '', putString: (k, v) => { this.data[k] = kept(k, v) } }
  }
  getTags() { return this.tags }
  isPlayer() { return false }
  addTag(t) { this.tags.set.add(t) }
  removeTag(t) { this.tags.set.delete(t) }
  isAlive() { return this.alive }
  discard() { this.alive = false; this.w.entities = this.w.entities.filter(e => e !== this) }
  getHealth() { return this.hp }
  getMaxHealth() { return 20 }
  setHealth(h) { this.hp = h }
  setNoAi(v) { this.still = v }
  isNoAi() { return !!this.still }
  setInvulnerable(v) { this.safe = v }
  isInvulnerable() { return !!this.safe }
  setCustomName(n) { this.named = n }
  setCustomNameVisible(v) { this.shown = v }
  setGlowing(v) { this.glow = v }
  setPose(v) { this.pose = v }
  frontNoShot() {}
  frontOrder(o, x, y, z, who) { if ([x, y, z].some(v => !isFinite(v))) this.w.bad.push('order without a place'); if (typeof who != 'string') throw new TypeError('frontOrder: the leader is a text, never null'); this.order = o; this.to = { x, z }; this.leader = who; this.told = (this.told || 0) + 1; this.target = null }
  frontOrderName() { return this.order }
  getTarget() { return this.target || null }
  setTarget(t) { this.target = t }
  distanceToEntity(p) { return Math.hypot(p.x - this.x, p.z - this.z) }
  teleportTo(x, y, z) { this.x = x; this.y = y; this.z = z; this.w.moved++ }
  setPositionAndRotation(x, y, z) { this.x = x; this.y = y; this.z = z }
  moveTo(x, y, z) { this.x = x; this.y = y; this.z = z }
  startRiding() { return true }
  stopRiding() {}
  ejectPassengers() {}
  getPassengers() { return [] }
}
function box() {
  const slots = Array.from({ length: 27 }, () => null)
  const stack = it => ({ id: it ? it.id : 'minecraft:air', isEmpty: () => !it, getCount: () => it ? it.n : 0, n: it ? it.n : 0 })
  return { slots, getContainerSize: () => 27, getItem: i => stack(slots[i]), setChanged() {},
    removeItem(i, n) { const it = slots[i], out = stack({ id: it.id, n: Math.min(n, it.n) }); it.n -= n; if (it.n <= 0) slots[i] = null; return out } }
}
const uuidOf = ints => { const h = ints.map(i => (Number(i) >>> 0).toString(16).padStart(8, '0')).join(''); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-') }

// One run of the scripts: a restart is a second one on the same world. names: what the test wants to call
function boot(w, files, names, extra) {
  const on = {}
  const group = name => new Proxy({}, { get: (t, what) => function () { const a = Array.from(arguments); (on[name + '.' + what] = on[name + '.' + what] || []).push(a) } })
  const key = (x, y, z) => x + ',' + y + ',' + z
  const dimension = { toString: () => DIM }
  const blockAt = (x, y, z) => { const b = w.blocks[key(x, y, z)]; return { id: b ? b.id : w.soil && w.loaded(x, z) && y < w.ground(x, z) ? w.soil(x, z) : 'minecraft:air', x, y, z, level: { dimension }, entity: b ? b.box : null, properties: b && b.properties,
    blockState: { blocksMotion: () => y < w.ground(x, z) || !!b, isAir: () => y >= w.ground(x, z) && !b, canBeReplaced: () => y >= w.ground(x, z) && (!b || b.wild === true),
      // a door opens as a whole, by the door itself
      getBlock: () => ({ setOpen(who, l, state, pos, v) { [pos.y - 1, pos.y, pos.y + 1].forEach(h => { const o = w.blocks[key(pos.x, h, pos.z)]; if (o && /_door$/.test(o.id)) o.open = v }) } }) },
    pos: { x, y, z } } }
  const source = {
    getGenerator: () => ({ getBaseHeight: (x, z) => { w.heights++; return w.ground(x, z) } }), randomState: () => ({}),
    getGeneratorState: () => ({ possibleStructureSets: () => ({ forEach: fn => Array.from(new Set(w.places.map(q => q.id))).forEach(id => fn({ id, getRegisteredName: () => 'dune:' + id })) }),
      hasStructureChunkInRange: (h, x, z, r) => w.places.some(q => q.id == h.id && Math.max(Math.abs((q.x >> 4) - x), Math.abs((q.z >> 4) - z)) <= r) })
  }
  const level = {
    getChunkSource: () => source,
    dimension, isLoaded: p => w.loaded(p.x, p.z), getBlock: blockAt, getUncachedNoiseBiome: () => ({ getRegisteredName: () => 'dune:erg' }),
    getHeight(m, x, z) { if (!w.loaded(x, z)) { w.blind = (w.blind || 0) + 1; return -64 } let y = w.ground(x, z); while (w.blocks[key(x, y, z)] && !w.blocks[key(x, y, z)].soft && w.blocks[key(x, y, z)].id != 'minecraft:short_grass') y++; return y },
    getEntities() { w.walks++; return w.unlisted ? [] : w.entities.slice() }  // unlisted: just after a restart
  }
  const join = en => {
    let stop = false
    ;(on['EntityEvents.spawned'] || []).filter(a => a.length == 1 || a[0] == en.type).forEach(a => a[a.length - 1]({ entity: en, server: s, cancel: () => { stop = true } }))
    if (stop) en.alive = false
    else { en.alive = true; w.entities.push(en) }
  }
  const summon = (type, x, y, z, nbt) => {
    const tags = (/Tags:\[([^\]]*)\]/.exec(nbt) || [, ''])[1].split(',').map(t => t.replace(/"/g, '').trim()).filter(Boolean)
    const en = new Entity(w, type, x, y, z, tags), post = /DunePost:\[I;(-?\d+),(-?\d+),(-?\d+)\]/.exec(nbt), who = /DuneLeader:\[I;([^\]]+)\]/.exec(nbt)
    const hp = /Health:([\d.]+)f/.exec(nbt)
    en.summoned = nbt
    en.order = (/DuneOrder:"(\w*)"/.exec(nbt) || [, ''])[1]
    if (post) en.to = { x: +post[1], z: +post[3] }
    if (/Invulnerable:1b/.test(nbt)) en.safe = true
    if (who) en.leader = uuidOf(who[1].split(','))
    if (hp) en.hp = Number(hp[1])
    // the game refuses a second entity with the same UUID
    const own = /UUID:\[I;([^\]]+)\]/.exec(nbt)
    if (own) {
      en.uuid = uuidOf(own[1].split(','))
      if (w.entities.some(o => o.uuid == en.uuid)) { w.bad.push('two entities with one UUID'); return }
    }
    if (/dune_creatures/.test(type) && type != 'dune_creatures:kulon' && !/DuneSide/.test(nbt)) w.bad.push('soldier without a side')
    join(en)
  }
  const command = text => {
    w.commands++
    if (/@e/.test(text)) w.walks++
    if (/NaN|undefined|\[object/.test(text)) w.bad.push(text.slice(0, 160))
    if (/actionbar/.test(text)) w.bars.push(text)
    const cmd = text.replace(/^execute in \S+ run /, '')
    let m = /^give (\S+) (\S+) (\d+)/.exec(cmd)
    if (m) { const p = w.players.find(q => q.username == m[1]); p.items[m[2]] = (p.items[m[2]] || 0) + Number(m[3]); return }
    m = /^summon (\S+) (\S+) (\S+) (\S+) ?(.*)$/.exec(cmd)
    if (m) { if (w.loaded(+m[2], +m[4])) summon(m[1], +m[2], +m[3], +m[4], m[5]); else w.bad.push('unloaded: ' + cmd.slice(0, 80)); return }
    m = /^kill @e\[type=[\w:]+,tag=(\w+)\]$/.exec(cmd)
    if (m) { w.entities.filter(e => e.tags.contains(m[1])).forEach(e => { e.alive = false }); w.entities = w.entities.filter(e => !e.tags.contains(m[1])); return }
    m = /^setblock (\S+) (\S+) (\S+) ([^\s[{]+)\S*(?:.*?)( keep)?$/.exec(cmd)
    if (!m) return
    const k = key(m[1], m[2], m[3])
    if (!w.loaded(+m[1], +m[3])) { w.bad.push('unloaded: ' + cmd.slice(0, 80)); return }
    if (m[5] && w.blocks[k]) return
    if (m[4] == 'minecraft:air') {
      const old = w.blocks[k]
      if (old && old.box) old.box.slots.filter(Boolean).forEach(it => { const en = new Entity(w, 'minecraft:item', +m[1], +m[2], +m[3]); en.item = it; w.entities.push(en) })
      delete w.blocks[k]
    } else w.blocks[k] = { id: m[4], box: m[4] == 'minecraft:barrel' ? box() : null }
  }
  const s = {
    get tickCount() { return w.tick },
    getTickCount: () => w.tick,
    players: { size: () => w.players.length, forEach: fn => w.players.forEach(p => fn(p)) },
    getWorldData: () => ({ getDifficulty: () => ({ getId: () => w.peaceful ? 0 : 2 }) }),
    persistentData: { getString: k => w.data[k] === undefined ? '' : String(w.data[k]), putString: (k, v) => { w.data[k] = kept(k, v) }, getInt: k => Number(w.data[k] || 0),
      putInt: (k, v) => { w.data[k] = v }, getBoolean: k => !!w.data[k], putBoolean: (k, v) => { w.data[k] = v } },
    getLevel: () => level, getAllLevels: () => [level], overworld: () => ({ time: w.tick }), runCommandSilent: command,
    scheduleInTicks: (n, fn) => w.later.push([w.tick + n, fn]), tell: t => w.said.push(t.key),
    getTickTimesNanos: () => Array(100).fill(20e6)
  }
  w.players.forEach(p => { p.server = s })
  w.server = s
  // a text must exist in English and be given all it shows
  const known = (k, n) => {
    const text = LANG['dune.' + k]
    if (text === undefined) { w.bad.push('no text: ' + k); return }
    const want = Math.max(0, (text.match(/%s/g) || []).length, ...(text.match(/%(\d)\$s/g) || []).map(x => +x[1]))
    if (n < want) w.bad.push(`text ${k}: ${n} of ${want}`)
  }
  // TR gives a text component: it cannot be sent in JSON, and takes no plain object
  const TR = function (k) {
    const args = Array.prototype.slice.call(arguments, 1)
    known(k, args.length)
    args.forEach(a => { if (a === undefined || (a && typeof a == 'object' && !a.component)) throw new Error('TO in TR: ' + k) })
    const t = { component: true, key: k, args, color: () => t, append: () => t, toJSON() { throw new Error('TR in JSON: ' + k) } }
    return t
  }
  const TO = function (k) {
    const args = Array.prototype.slice.call(arguments, 1)
    known(k, args.length)
    if (args.some(a => a === undefined || (a && a.component))) throw new Error('TR in TO: ' + k)
    return { translate: 'dune.' + k, with: args }
  }
  const text = k => { const t = { component: true, key: k, color: () => t, append: () => t }; return t }
  const count = (p, id) => p.items[id] || 0
  const M = Object.create(Math, { random: { value: w.random } })
  Object.getOwnPropertyNames(Math).forEach(k => { if (k != 'random') Object.defineProperty(M, k, { value: Math[k] }) })
  const values = list => ({ values: () => ({ forEach: fn => list.forEach(x => fn(x)) }) })
  const colonies = () => w.colonies.map(c => c === null ? {} : ({ getID: () => c.id || 1, getCenter: () => ({ getX: () => c.x, getZ: () => c.z }),
    getPermissions: () => ({ getOwner: () => c.owner, getRank: id => ({ isColonyManager: () => c.owner == id }) }),
    getServerBuildingManager: () => ({ getBuildings: () => values((c.buildings || []).map(b => ({ getBuildingLevel: () => b[1], getBuildingType: () => ({ getRegistryName: () => ({ getPath: () => b[0] }) }) }))) }) }))
  const ctx = vm.createContext(Object.assign({
    Math: M, console: { warn: t => w.bad.push(String(t)), info() {}, log() {} },
    Java: { loadClass: n => n.indexOf('BlockPos') >= 0 || n.indexOf('phys.Vec3') >= 0 ? function (x, y, z) { this.x = x; this.y = y; this.z = z } : n.indexOf('IColonyManager') >= 0 ? { getInstance: () => ({ getColonies: colonies }) } : n.indexOf('ships.Aboard') >= 0 ? { of: p => p.aboard || null, find: (level, id) => w.craft && w.craft.id() == id ? w.craft : null } : {} },
    wkpAboard: p => p.aboard || null,    // replaced by the one of dune_wikipeople_storm.js when that file is loaded
    CampHeightmap: {}, ServerEvents: group('ServerEvents'), EntityEvents: group('EntityEvents'), BlockEvents: group('BlockEvents'), ItemEvents: group('ItemEvents'), NativeEvents: group('NativeEvents'),
    PlayerEvents: group('PlayerEvents'), LevelEvents: group('LevelEvents'), Item: { of: (id, n) => ({ id, n: n || 1 }) }, Text: { of: text, translate: text },
    TR, TO, TJ: function (k, c) { return JSON.stringify(TO.apply(null, [k].concat(Array.prototype.slice.call(arguments, 2)))) },
    joueurs: () => w.players.slice(), playerNamed: (sv, n) => w.players.find(p => p.username == n) || null, difficultyName: () => w.diff || 'standard',
    getFaction: p => p.house, getRep: () => 500, playNote() {}, addRep: (p, n) => { p.rep = (p.rep || 0) + n }, duneOrigin: () => ({ x: 0, z: 0 }), immInBase: () => !!w.base,
    dvButton: function (k, color, value) { return Object.assign(TO.apply(null, [k].concat(Array.prototype.slice.call(arguments, 3))), { color, clickEvent: { value } }) },
    dvPick: (sv, p, choices, color) => { const parts = []; choices.forEach(c => parts.push('  ', ctx.dvButton('csl.pick', color || 'aqua', c[1], typeof c[0] == 'string' ? TO(c[0]) : c[0]))); if (parts.length) ctx.dvTellraw(sv, p, parts) },
    dvTellraw: (sv, p, parts) => { ;(w.rows = w.rows || []).push(...parts); command('tellraw ' + p.username + ' ' + JSON.stringify([''].concat(parts))) },
    dvGive: require('./fake_give.js'), dvCount: count, dvTake: (p, id, n) => { p.items[id] = count(p, id) - n; if (p.items[id] < 0) w.bad.push('taken more than held: ' + id) },
    ...require('./fake_ledger.js'),
    soundAt() {}, direction: () => 'n', campRelief: (lvl, x, z) => {
      let low = 999, high = -999
      for (let a = -8; w.hill && a <= 8; a += 4) for (let b = -8; b <= 8; b += 4) { const y = w.ground(x + a, z + b); low = Math.min(low, y); high = Math.max(high, y) }
      return w.hill ? high - low : 0
    }, $Hauteur: {}, surSable: () => true, warTriumph() {}, warCrown() {}, WAR_TONES: {},
    battleMem: { run: null }, battleSite: () => null, battleBusy: () => false // dune_battle.js takes their place when a test loads it
  }, extra || {}))
  const war = "\nfunction warGet(s) { const raw = s.persistentData.getString('war'); if (raw) return JSON.parse(raw); const st = warNew(); warPut(s, st); return st }" +
    "\nfunction warPut(s, st) { s.persistentData.putString('war', JSON.stringify(st)) }\n"
  vm.runInContext(/function dvSafe\([\s\S]*?\n}\n/.exec(read('dune_voyages.js').replace(/\r/g, ''))[0], ctx)
  // as the game loads them: each file sees the names of the others when it runs
  ;(files.indexOf('dune_long.js') < 0 ? ['dune_long.js'] : []).concat(files).forEach(f => {
    vm.runInContext(read(f), ctx, { filename: f })
    if (f == 'dune_war_engine.js') vm.runInContext(war, ctx)
    // the front never goes without its depot, its baton and those who follow
    if (f == 'dune_front.js') FRONT_WITH.filter(x => files.indexOf(x) < 0).forEach(x => vm.runInContext(read(x), ctx, { filename: x }))
  })
  vm.runInContext(`;this.g = { ${names.join(', ')} }`, ctx)
  const fire = (name, e, item) => (on[name] || []).filter(a => a.length == 1 || !item || a[0] == item).forEach(a => a[a.length - 1](e))
  return { s, g: ctx.g, on, fire, join, command, blockAt, ctx }
}
function player(w, name, x, z, house) {
  const p = { teleportTo(a, b, c) { this.x = a; this.y = b; this.z = c }, username: name, uuid: 'id-' + name, house: house || 'atreides', x, y: GROUND, z, items: {}, tags: new Set(), alive: true, told: [], server: w.server,
    level: { dimension: { toString: () => DIM } }, isAlive() { return this.alive }, addTag(t) { this.tags.add(t) }, removeTag(t) { this.tags.delete(t) },
    getTags() { return new Tags(this.tags) }, tell(t) { this.told.push(t.key) }, rayTrace: () => null, look: [1, 0, 0],
    getLookAngle() { return { x: () => this.look[0], y: () => this.look[1], z: () => this.look[2] } }, isCrouching: () => false, isCreative: () => false, isSpectator: () => false, setStatusMessage() {},
    isPlayer: () => true, hp: 20, getHealth() { return this.hp }, getMaxHealth: () => 20, setHealth(h) { this.hp = h },
    onGround: () => true, isPassenger: () => false, hasLineOfSight: () => true,
    give(it) { const id = typeof it == 'string' ? it : it.id; this.items[id] = (this.items[id] || 0) + (it.n || 1) } }
  w.players.push(p)
  return p
}
function walk(w) {
  w.entities.forEach(e => {
    if (!e.to) return
    const lead = e.leader && w.entities.find(q => q.uuid == e.leader)
    if (e.order == 'escort' && !lead) { e.order = 'hold'; e.to = { x: e.x, z: e.z } }
    const to = lead || e.to, far = Math.hypot(to.x - e.x, to.z - e.z)
    if (far > 3) { e.x += (to.x - e.x) / far * Math.min(4, far); e.z += (to.z - e.z) / far * Math.min(4, far) }
  })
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
    walk(w)
    if (every && every(i) === false) return
  }
}
// a mortal blow. A script can refuse the death; the game still takes away one whose health stays at zero
function kill(w, api, en, by) {
  if (en.safe) return
  let stop = false
  Object.assign(en, { server: api.s, alive: false, hp: 0 })
  api.fire('EntityEvents.death', { entity: en, server: api.s, source: { player: null, getType: () => by || 'player' }, cancel: () => { stop = true } }, String(en.type))
  if (stop && en.hp > 0) { en.alive = true; return }
  if (stop) w.bad.push('death refused without health')
  w.entities = w.entities.filter(e => e !== en)
}
const tagged = (w, tag) => w.entities.filter(e => e.tags.contains(tag))
// the server stops: soldiers are saved in their chunks, and come back when those are loaded
function restart(w, files, names, extra) {
  const saved = w.entities.filter(e => e.type != 'minecraft:item')
  w.entities = w.entities.filter(e => e.type == 'minecraft:item')
  w.later = []
  const api = boot(w, files, names, extra)
  saved.forEach(e => api.join(e))
  return api
}
module.exports = { makeWorld, Entity, boot, player, seconds, kill, tagged, restart, read, GROUND, DIM }
