// A false server for the scripts of the side roads (tools/test_routes_game.js): commands, players, people, time.
// It stands in for Minecraft, not for Rhino (tools/check_rhino_const.py) nor for a real game.
const fs = require('fs'), vm = require('vm'), path = require('path')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')

function makeWorld() {
  const w = { data: {}, players: [], entities: [], later: [], tick: 100, time: 24000, sent: [], bars: {}, bad: [], place: null, teams: {}, next: 0, walks: 0, view: 128, base: false }
  w.loaded = (dim, x, z) => w.players.some(p => p.dim == dim && Math.hypot(p.x - x, p.z - z) <= w.view)
  return w
}
class Tags {
  constructor(list) { this.set = new Set(list) }
  contains(t) { return this.set.has(t) }
  forEach(fn) { this.set.forEach(t => fn(t)) }
}
const nbt = d => ({ getInt: k => Math.trunc(Number(d[k] || 0)), putInt: (k, v) => { d[k] = v }, getLong: k => Number(d[k] || 0), putLong: (k, v) => { d[k] = v },
  getDouble: k => Number(d[k] || 0), putDouble: (k, v) => { d[k] = v }, getString: k => d[k] === undefined ? '' : String(d[k]), putString: (k, v) => { d[k] = String(v) },
  getBoolean: k => !!d[k], putBoolean: (k, v) => { d[k] = v }, remove: k => { delete d[k] }, contains: k => d[k] !== undefined })
const effects = o => ({ add: (id, t, a) => { o.effects[id] = [t, a] }, isActive: id => !!o.effects[id] })
const dimension = d => ({ toString: () => d })

function boot(w, files, names) {
  const on = {}, tree = {}
  const group = name => new Proxy({}, { get: (t, what) => function () { (on[name + '.' + what] = on[name + '.' + what] || []).push(Array.from(arguments)) } })
  const levels = {}
  const level = dim => levels[dim] = levels[dim] || {
    dimension: dimension(dim), server: null,
    getEntities() { w.walks++; return w.entities.filter(e => e.dim == dim) }, getAllEntities() { w.walks++; return w.entities.filter(e => e.dim == dim) },
    getBlock: (x, y, z) => ({ blockState: { blocksMotion: () => y < 64 } }), isLoaded: p => w.loaded(dim, p.x, p.z),
    structureManager: () => ({ 'getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)': (pos, tag) => w.place && w.place.tag == tag ? { isValid: () => true, getChunkPos: () => ({ x: w.place.cx, z: w.place.cz }) } : { isValid: () => false } })
  }
  const command = text => {
    w.sent.push(text)
    if (/NaN|undefined|\[object/.test(text)) w.bad.push(text.slice(0, 200))
    const dim = (/^execute in (\S+)/.exec(text) || [, 'dune:arrakis'])[1], cmd = text.replace(/^execute in \S+ (positioned \S+ \S+ \S+ )?run /, '')
    let m = /^summon (\S+) (\S+) (\S+) (\S+) ?(.*)$/.exec(cmd)
    if (m) {
      if (!w.loaded(dim, +m[2], +m[4])) return
      const tags = (/Tags:\[([^\]]*)\]/.exec(m[5]) || [, ''])[1].split(',').map(t => t.replace(/"/g, '').trim()).filter(Boolean)
      const hp = Number((/Health:([\d.]+)f/.exec(m[5]) || [, 20])[1]), t = new Tags(tags)
      const en = { uuid: 'e' + (++w.next), type: m[1], dim, x: +m[2], y: +m[3], z: +m[4], hp, max: hp, alive: true, effects: {}, text: m[5], getTags: () => t, isPlayer: () => false,
        isAlive() { return this.alive }, getHealth() { return this.hp }, getMaxHealth() { return this.max }, setHealth(h) { this.hp = h; if (h <= 0) this.alive = false },
        discard() { this.alive = false; w.entities = w.entities.filter(e => e !== this) }, teleportTo(x, y, z) { this.x = x; this.y = y; this.z = z }, setTarget(p) { this.prey = p } }
      en.potionEffects = effects(en)
      en.level = level(dim)
      w.entities.push(en)
      return
    }
    m = /^tp (\S+) (\S+) (\S+) (\S+)$/.exec(cmd)
    if (m) { const p = w.players.find(q => q.username == m[1]); if (p) { p.x = +m[2]; p.y = +m[3]; p.z = +m[4] } return }
    m = /^damage (\S+) (\S+) /.exec(cmd)
    if (m) { const p = w.players.find(q => q.username == m[1]); if (p) { (w.harm = w.harm || []).push(p.warTags.indexOf('dune_foe_harm') >= 0); p.setHealth(p.hp - m[2]) } return }
    m = /^bossbar (\w+) (\S+) ?(\w*) ?(.*)$/.exec(cmd)
    if (m && m[1] == 'add') w.bars[m[2]] = {}
    else if (m && m[1] == 'remove') delete w.bars[m[2]]
    else if (m && w.bars[m[2]]) w.bars[m[2]][m[3]] = m[4]
  }
  const s = { get tickCount() { return w.tick }, get players() { return w.players }, persistentData: nbt(w.data), overworld: () => ({ time: w.time }), getLevel: d => level(String(d)),
    getAllLevels: () => Object.keys(levels).map(level), runCommandSilent: command, scheduleInTicks: (n, fn) => w.later.push([w.tick + n, fn]), tell: t => w.players.forEach(p => p.tell(t)) }
  const text = k => { const t = { component: true, key: k, color: () => t, append: () => t, toJSON() { throw new Error('TR in JSON: ' + k) } }; return t }
  const TR = function (k) {
    for (let i = 1; i < arguments.length; i++) {
      if (arguments[i] === undefined) throw new Error('undefined in ' + k)
      if (arguments[i] && typeof arguments[i] == 'object' && !arguments[i].component) throw new Error('TO in TR: ' + k)
    }
    w.keys = w.keys || new Set(); w.keys.add('dune.' + k)
    return text(k)
  }
  const TO = function (k) { w.keys = w.keys || new Set(); w.keys.add('dune.' + k); JSON.stringify(Array.from(arguments)); return { translate: 'dune.' + k, with: Array.prototype.slice.call(arguments, 1) } }
  const count = (p, id) => p.items[id] || 0
  const dims = { arrakis: 'dune:arrakis', caladan: 'dune:caladan', giedi: 'dune:giedi_prime', kaitain: 'dune:kaitain', salusa: 'dune:salusa_secundus', wallach: 'dune:wallach_ix', enfeil: 'dune:enfeil' }
  const node = name => {
    const n = { name, kids: {}, req: null, run: null, requires(f) { n.req = f; return n }, executes(f) { n.run = f; return n }, then(k) { n.kids[k.name] = k; return n } }
    return n
  }
  const ctx = vm.createContext({ ...require('./fake_ledger.js'),
    console: { warn: t => w.bad.push(String(t)), error: t => w.bad.push(String(t)), info() {}, log() {} },
    ServerEvents: group('ServerEvents'), EntityEvents: group('EntityEvents'), PlayerEvents: group('PlayerEvents'), ItemEvents: group('ItemEvents'), BlockEvents: group('BlockEvents'),
    Item: { of: (id, n) => { if (n > 64) w.bad.push('a pile of ' + n + ' ' + id); return { id, n: n || 1, getDescriptionId: () => 'item.' + id } } }, Text: { translate: text, of: text }, TR, TO,
    TJ: function (k) { return JSON.stringify(TO(k)) }, joueurs: () => w.players.slice(), attribut: (id, v) => `{id:"${id}",base:${v}d}`, campNow: () => w.tick,
    FactionTeams: { api: () => ({ isManagerLoaded: () => true, getManager: () => ({ getTeamForPlayerID: id => { const t = Object.values(w.teams).find(l => l.indexOf(String(id)) >= 0); return { isPresent: () => !!t, get: () => ({ getMembers: () => new Set(t) }) } } }) }) },
    ArkPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, ArkRL: { parse: x => x }, ArkRegistries: {}, ArkTagKey: { create: (r, id) => id },
    deepSites: () => w.wrecks || [], deepBox: () => ({ w: 30, h: 10, l: 30 }), getRep: (p, f) => p.rep === undefined ? 50 : p.rep, addRep() {}, getFaction: p => p.house || 'atreides', leadEmbargo: () => !!w.embargo, warGet: () => ({}),
    eraLegacy: (sv, id) => w.legacy == id, dvTravelOpen: p => !p.locked, DV_VOUCH: 25, musicMoment() {}, musicTell() {}, soundAt() {}, immInBase: () => w.base, foeAim: (en, p) => { en.prey = p },
    duelSpot: (l, x, y, z, far) => w.noRoom ? null : { x: x + far, y, z }, duelOf: () => null, boutOf: () => null, playerNamed: (sv, n) => w.players.find(p => p.username == n) || null, shieldIsShot: src => !!src.shot,
    frontActive: () => w.front || {}, battleMem: w.battle = w.battle || { run: null, muster: null }, DUEL_TYPE: 'minecolonies:camppirate',
    MusicColonies: { getInstance: () => ({ getColonyByPosFromWorld: () => w.colony || null }) }, poisonNow: () => w.time, warHouse: h => h,
    dvCount: count, dvTake: (p, id, n) => { if (count(p, id) < n) throw new Error('took too much ' + id); p.items[id] = count(p, id) - n },
    dvButton: (k, color, value) => { TO(k); return { translate: k, color, clickEvent: { value } } }, dvPick: (sv, p, choices) => choices.forEach(c => { if (typeof c[0] == 'string') TO(c[0]) }),
    dvTellraw: (sv, p, parts) => { command('tellraw ' + p.username + ' ' + JSON.stringify([''].concat(parts))) },
    dvKeyOfDim: d => Object.keys(dims).find(k => dims[k] == String(d)) || null, dvName: k => text('voyage.dest.' + k), dvAtTerminal: (sv, p) => p.port ? Object.keys(dims).find(k => dims[k] == p.dim) : null,
    DV_PLANETS: Object.fromEntries(Object.entries(dims).map(([k, d]) => [k, { dim: d }]))
  })
  files.forEach(f => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f }))
  vm.runInContext(';this.g = {' + names.join(',') + '}', ctx)
  const fire = (name, e) => { const list = on[name] || []; for (const a of list) { let stop = false; a[a.length - 1](Object.assign(e, { server: s, cancel: () => { stop = true } })); if (stop) return true } return false }
  fire('ServerEvents.commandRegistry', { commands: { literal: node }, arguments: { INTEGER: { create: () => 'i', getResult: (c, k) => c.args[k] } }, register: n => { tree[n.name] = n } })
  const api = { s, w, g: ctx.g, on, fire, command, level }
  api.run = (p, line, op) => {
    let n = null, args = {}
    const src = { player: p, hasPermission: () => !!op }
    for (const word of line.split(' ')) {
      n = n ? n.kids[word] : tree[word]
      if (!n) throw new Error('no command ' + line)
      if (n.req && !n.req(src)) return false
    }
    if (!n.run) throw new Error('nothing to run: ' + line)
    n.run({ source: src, args })
    api.ticks(2)
    return true
  }
  // each: called on every tick, before the scripts
  api.ticks = (n, each) => {
    for (let i = 0; i < n; i++) {
      w.tick++; w.time++
      if (each) each(w.tick)
      const due = w.later.filter(l => l[0] <= w.tick)
      w.later = w.later.filter(l => l[0] > w.tick)
      due.forEach(l => l[1]())
      fire('ServerEvents.tick', {})
    }
  }
  w.players.forEach(p => { p.server = s })
  api.enter = (name, dim, x, z) => {
    const kept = w.away && w.away[name]
    const p = kept || { username: name, uuid: 'id-' + name, items: {}, data: {}, told: [], effects: {}, hp: 20, alive: true, crouch: false, y: 64, isPlayer: () => true,
      isAlive() { return this.alive }, getHealth() { return this.hp }, getMaxHealth: () => 20, setHealth(h) { this.hp = h; if (h <= 0) this.alive = false }, tell(t) { this.told.push(t.key) }, setStatusMessage(t) { this.told.push(t.key) },
      give(it) { const id = typeof it == 'string' ? it : it.id; this.items[id] = (this.items[id] || 0) + (it.n || 1) }, isCrouching() { return this.crouch }, isPassenger: () => false, warTags: [], getTags() { return new Tags(this.warTags) }, addTag(t) { this.warTags = this.warTags.filter(x => x != t).concat([t]) }, removeTag(t) { this.warTags = this.warTags.filter(x => x != t) }, blockPosition: () => ({}), isCreative: () => false, isSpectator: () => false,
      attack(src, n) { this.hp -= typeof n == 'number' ? n : src; if (this.hp <= 0) this.alive = false } }
    if (!kept) { p.persistentData = nbt(p.data); p.potionEffects = effects(p); Object.defineProperty(p, 'level', { get: () => level(p.dim) }) }
    Object.assign(p, { dim: dim || p.dim, x: x === undefined ? p.x || 0 : x, z: z === undefined ? p.z || 0 : z })
    p.server = s
    w.players.push(p)
    fire('PlayerEvents.loggedIn', { player: p })
    return p
  }
  api.leave = p => {
    w.players = w.players.filter(q => q !== p)
    ;(w.away = w.away || {})[p.username] = p
    fire('PlayerEvents.loggedOut', { player: p })
  }
  api.hurt = (victim, from, amount, extra) => {
    const ev = { entity: victim, source: Object.assign({ actual: from }, extra), damage: amount }
    const stop = fire('EntityEvents.beforeHurt', ev)
    if (!stop) victim.setHealth(victim.getHealth() - ev.damage)
    return !stop
  }
  return api
}
module.exports = { makeWorld, boot }
