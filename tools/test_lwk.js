// The lessons of the swordmaster and the Ixian navigation machine (dune_lwk.js), run against the real ring of dune_duel.js.
// It sees nothing of Minecraft: the look of the man in the ring and the click on the Create blocks are only known in game.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const kjs = path.join(__dirname, '../server/kubejs'), read = f => fs.readFileSync(path.join(kjs, f), 'utf8').replace(/\r/g, '')
const script = f => read('server_scripts/' + f)
const cut = (src, re) => { const m = re.exec(src); assert(m, String(re)); return m[0] }
const VOY = script('dune_voyages.js')
const voyage = [/^const DV_PLANETS = \{[\s\S]*?\n\}\n/m, /^const DV_MONEY = .*\n/m, /^const DV_VOUCH = .*\n/m, /^function dvButton\([\s\S]*?\n\}\n/m, /^function dvRefusal\([\s\S]*?\n\}\n/m]
  .map(re => cut(VOY, re)).join('')
const swap = (src, defect) => { if (!defect) return src; assert(src.includes(defect[0]), 'defect not found: ' + defect[0]); return src.replace(defect[0], () => defect[1]) }
const STOP = {}

function world(defect, keep) {
  const w = keep || { data: {}, entities: [], players: [], later: [], tick: 0, marks: 0, ship: [100, 60, 100, 140, 80, 140] }
  const on = {}
  const group = name => new Proxy({}, { get: (t, what) => (...a) => (on[name + '.' + what] = on[name + '.' + what] || []).push(a[a.length - 1]) })
  const text = (key, ...args) => { const t = { key: 'dune.' + key, args, color: () => t }; return t }
  const tags = list => ({ contains: x => list.includes(x), forEach: fn => list.forEach(fn) })
  const level = () => ({ dimension: 'dune:caladan', structureManager: () => ({ 'getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)': (at, key) => { const b = w.ship; return key == 'dune:no_ship' && b && at.x >= b[0] && at.y >= b[1] && at.z >= b[2] && at.x <= b[3] && at.y <= b[4] && at.z <= b[5] ? { isValid: () => true } : null } }), getBlock: (x, y) => ({ blockState: { blocksMotion: () => y < 64 } }), getEntities: () => ({ find: fn => w.entities.find(fn) }), getAllEntities: () => w.entities.slice() })
  const s = {
    get players() { return w.players }, get tickCount() { return w.tick },
    persistentData: { getInt: k => w.data[k] || 0, putInt: (k, v) => { w.data[k] = v } },
    getAllLevels: () => [level()],
    scheduleInTicks: (n, fn) => w.later.push([w.tick + n, fn]),
    runCommandSilent: cmd => {
      let m = /summon minecolonies:camppirate (\S+) (\S+) (\S+) (.*)$/.exec(cmd)
      if (m) {
        const list = JSON.parse('[' + /Tags:\[([^\]]*)\]/.exec(m[4])[1] + ']'), hp = Number(/Health:(\d+)f/.exec(m[4])[1])
        const en = { uuid: 'foe' + (++w.marks), x: +m[1], y: +m[2], z: +m[3], hp, tags: list, getTags: () => tags(list), isAlive: () => en.hp > 0 && !en.gone,
          getHealth: () => en.hp, getMaxHealth: () => hp, discard: () => { en.gone = true; w.entities = w.entities.filter(o => o !== en) }, setTarget() {}, teleportTo() {}, potionEffects: { add() {} } }
        w.entities.push(en)
      }
      // the standing master and the marker that waits for him
      if (/tag=osc_who_master.*summon minecraft:marker .*"osc_master"/.test(cmd) && w.master == 'standing') w.master = 'marked'
      if (/tag=osc_who_master.*run kill @s/.test(cmd) && w.master == 'standing') w.master = 'killed without a marker'
    }
  }
  const ctx = vm.createContext({ ...require('./fake_ledger.js'),
    console, Math, JSON, Object, String, Number,
    ServerEvents: group('ServerEvents'), EntityEvents: group('EntityEvents'), PlayerEvents: group('PlayerEvents'), ItemEvents: group('ItemEvents'), BlockEvents: group('BlockEvents'),
    TR: text, TO: text, Item: { of: (id, n) => ({ id, n }) }, BOUCLIER: { isOn: p => !!p.shield }, attribut: () => '', soundAt() {}, musicTell() {}, musicMoment() {},
    boutOf: () => null, boutBlade: st => /:lame_|_sword$/.test(st.id), shieldIsShot: () => false,
    actStray: () => false, champStray: () => false,
    dvKeyOfDim: d => String(d) == 'dune:wallach_ix' ? 'wallach' : 'other', dvShut: (sv, k) => k == 'enfeil' && !w.enfeil,
    dvInCombat: () => !!w.combat, dvTravelOpen: () => !w.locked, eraOf: () => ({ n: 0 }), eraLoad: () => 0,
    dvCanPay: (p, k, cur) => true, dvCount: (p, id) => p.items[id] || 0, dvTake: (p, id, n) => { p.items[id] -= n },
    dvBusy: () => !!w.busy, dvSend: (sv, p, k) => { if (w.noPort) return false; p.sent.push(k); return true },
    dvTellraw: (sv, p, parts) => { p.rows = parts.filter(o => typeof o == 'object') },
    ArkPos: function (x, y, z) { Object.assign(this, { x, y, z }) }, ArkTagKey: { create: (reg, id) => id }, ArkRegistries: {}, ArkRL: { parse: id => id },
    opsLoad: () => ({ done: w.done || {} })
  })
  vm.runInContext(voyage + script('dune_duel.js') + swap(script('dune_lwk.js'), defect) + '\n;this.g = { duels, DUELS, lwkSparring, LWK_MACHINE }', ctx)
  const fire = (name, e) => { try { (on[name] || []).forEach(fn => fn(e)) } catch (x) { if (x !== STOP) throw x } }
  const run = n => { for (let i = 0; i < n; i++) { w.tick++; const now = w.later.filter(x => x[0] <= w.tick); w.later = w.later.filter(x => x[0] > w.tick); now.forEach(x => x[1]()); fire('ServerEvents.tick', { server: s }) } }
  const commands = {}
  const C = { literal: name => { const n = { name, kids: [], then(k) { this.kids.push(k); return this }, executes(f) { this.run = f; return this }, requires(f) { this.need = f; return this } }; return n } }
  fire('ServerEvents.commandRegistry', { commands: C, register: n => { commands[n.name] = n } })
  const command = (p, line, op) => {
    let node = commands[line.split(' ')[0]]
    line.split(' ').slice(1).forEach(word => { node = node && node.kids.find(k => k.name == word); if (node && node.need && !node.need({ hasPermission: () => !!op })) node = null })
    if (!node || !node.run) return false
    node.run({ source: { player: p, server: s, sendSystemMessage() {} } })
    run(2)
    return true
  }
  const player = name => {
    const p = { username: name, uuid: 'id-' + name, x: 0.5, y: 64, z: 0.5, hp: 20, items: {}, told: [], sent: [], rows: null, server: s, level: level(), mainHandItem: { id: 'dune:lame_crys' },
      getTags: () => tags([]), tell(t) { this.told.push(t.key) }, setStatusMessage() {}, isPlayer: () => true, isAlive: () => p.hp > 0, isCrouching: () => !p.standing, isPassenger: () => !!p.riding,
      onGround: () => true, getHealth: () => p.hp, give(st) { this.items[st.id] = (this.items[st.id] || 0) + st.n } }
    w.players.push(p)
    return p
  }
  const click = (p, tag) => {
    let cancelled = false
    fire('ItemEvents.entityInteracted', { player: p, server: s, hand: 'MAIN_HAND', target: { tags: tags([tag || 'osc_who_master']) }, cancel: () => { cancelled = true; throw STOP } })
    return cancelled
  }
  // a blow, as the game gives it: the ring's rule first, then ours; armour only lowers what is left
  const hit = (victim, from, damage) => {
    let cancelled = false
    const e = { entity: victim, damage, source: { actual: from }, cancel: () => { cancelled = true; throw STOP } }
    fire('EntityEvents.beforeHurt', e)
    if (!cancelled) victim.hp -= e.damage
    return !cancelled
  }
  const press = (p, id, x, y, z, dim) => {
    p.level = Object.assign(level(), { dimension: dim || 'dune:wallach_ix' })
    Object.assign(p, { x: x + 1, y, z })
    let cancelled = false
    fire('BlockEvents.rightClicked', { player: p, server: s, hand: 'MAIN_HAND', block: { id, x, y, z }, cancel: () => { cancelled = true; throw STOP } })
    return cancelled
  }
  return { w, s, g: ctx.g, fire, run, command, player, click, hit, press }
}
const foeOf = (a, p) => a.w.entities.find(en => a.g.duels[p.uuid] && a.g.duels[p.uuid].foes.includes(en.uuid))
const open = (defect, keep) => { const a = world(defect, keep); const op = a.player('Op'); a.command(op, 'dune_lwk on', true); a.w.players = []; return a }

const checks = {
  closed(d) {
    const a = world(d), p = a.player('A')
    assert(!a.click(p), 'closed: the master answers')
    assert(!a.press(p, 'create:flywheel', 120, 70, 120) && !p.rows, 'closed: the machine answers')
    assert(!a.command(p, 'dune_lwk on', false), 'anyone can open the lot')
    a.command(p, 'dune_lwk jump caladan')
    assert.strictEqual(p.sent.length, 0, 'closed: the machine sends')
  },
  asking(d) {
    const a = open(d), p = a.player('A')
    a.w.master = 'standing'
    p.standing = true
    a.click(p)
    assert(!a.g.duels[p.uuid] && p.told.includes('dune.lwk.master.hint'), 'a plain visit starts a bout')
    p.standing = false
    p.mainHandItem = { id: 'minecraft:bread' }
    a.click(p)
    assert(!a.g.duels[p.uuid], 'a bout without a blade')
    p.mainHandItem = { id: 'dune:lame_crys' }
    p.shield = true
    a.click(p)
    assert(!a.g.duels[p.uuid] && a.w.master == 'standing', 'a shield does not stop the bout, or the master left for nothing')
    p.shield = false
    a.click(p)
    assert(a.g.duels[p.uuid] && a.w.master == 'marked' && a.g.lwkSparring(), 'the bout did not start, or the master still stands there')
    assert(p.told.includes('dune.lwk.master.start') && !p.told.some(t => /duel\.start$/.test(t)), 'the lesson is announced as a duel to the death')
  },
  win(d) {
    const a = open(d), p = a.player('A')
    a.click(p)
    const foe = foeOf(a, p)
    assert(a.hit(foe, p, 500) && foe.hp >= 1, 'one great blow kills the master')
    a.run(10)
    assert(!a.g.duels[p.uuid] && !a.w.entities.length, 'the master does not yield')
    assert.strictEqual(p.items['dune:solari'], 40)
    assert.strictEqual(p.items['dune:lame_atreides'], 1)
    a.click(p)
    a.hit(foeOf(a, p), p, 50)
    a.run(10)
    assert(p.items['dune:solari'] == 40 && p.items['dune:lame_atreides'] == 1, 'paid twice')
    // the reward is remembered by the world, not by this run of the scripts
    const b = world(d, a.w)
    b.w.players = []
    const q = b.player('A')
    b.click(q)
    b.hit(foeOf(b, q), q, 500)
    b.run(10)
    assert(!q.items['dune:solari'], 'paid again after a restart')
  },
  spared(d) {
    const a = open(d), p = a.player('A')
    a.click(p)
    const foe = foeOf(a, p)
    assert(a.hit(p, foe, 8) && p.hp == 12, 'his blows do not land')
    assert(!a.hit(p, foe, 30) && p.hp == 12, 'the player can be killed')
    a.run(2)
    assert(!a.g.duels[p.uuid] && !a.w.entities.length && p.told.includes('dune.lwk.master.again') && !p.items['dune:solari'], 'the bout goes on, or is won')
    a.click(p)
    assert(a.g.duels[p.uuid], 'no second chance')
  },
  others(d) {
    const a = open(d), p = a.player('A'), q = a.player('B')
    a.click(p)
    const foe = foeOf(a, p)
    assert(!a.hit(foe, q, 5) && !a.hit(q, foe, 5) && !a.hit(p, q, 5), 'the second player takes part')
    q.hp = 3
    assert(a.hit(q, { isPlayer: () => false, getTags: () => ({ contains: () => false }) }, 2), 'the second player is made safe')
    // gone in the middle: the ring is emptied and nothing keeps the master away
    a.fire('PlayerEvents.loggedOut', { server: a.s, player: p })
    assert(!a.g.lwkSparring() && !a.w.entities.length, 'a disconnection leaves the bout open')
    a.click(q)
    assert(a.g.duels[q.uuid], 'the other player cannot fight afterwards')
    // a restart in the middle: the man left in the ring is swept away
    const b = world(d, a.w)
    b.w.players = []
    b.run(220)
    assert(!b.w.entities.length && !b.g.lwkSparring(), 'the man of the ring outlives a restart')
  },
  machine(d) {
    const a = open(d), p = a.player('A')
    assert(!a.press(p, 'create:flywheel', 500, 70, 500), 'a flywheel outside the ship')
    assert(!a.press(p, 'create:flywheel', 120, 70, 120, 'dune:arrakis'), 'the machine works off Wallach')
    assert(!a.press(p, 'minecraft:stone', 120, 70, 120), 'any block is the machine')
    assert(a.press(p, 'create:flywheel', 120, 70, 120) && !p.rows && p.told.includes('dune.lwk.nav.locked'), 'the machine answers before its mission')
    p.items['dunemm:spice'] = 100
    a.command(p, 'dune_lwk jump caladan')
    assert(!p.sent.length, 'the command goes round the mission')
    a.w.done = { e4_order: true }
    assert(a.press(p, 'create:flywheel', 120, 70, 120) && p.rows.length == 5, 'menu: five worlds (not Wallach, not the closed Enfeil), got ' + (p.rows && p.rows.length))
    const fare = { arrakis: 18, caladan: 24, giedi: 24, kaitain: 48, salusa: 60 }
    p.rows.forEach(r => { const k = r.clickEvent.value.split(' ')[2]; assert.strictEqual(r.args[1], String(fare[k]), 'price of ' + k) })
    p.items['dunemm:spice'] = 23
    a.command(p, 'dune_lwk jump caladan')
    assert(!p.sent.length && p.items['dunemm:spice'] == 23, 'sent without the fare')
    p.items['dunemm:spice'] = 100
    ;['combat', 'locked', 'busy', 'noPort'].forEach(why => {
      a.w[why] = true
      a.command(p, 'dune_lwk jump caladan')
      assert(!p.sent.length && p.items['dunemm:spice'] == 100, 'sent or paid in spite of ' + why)
      a.w[why] = false
    })
    a.command(p, 'dune_lwk jump enfeil')
    assert(!p.sent.length, 'a closed world')
    p.x += 30
    a.command(p, 'dune_lwk jump caladan')
    assert(!p.sent.length, 'from far away')
    p.x -= 30
    a.command(p, 'dune_lwk jump caladan')
    assert(p.sent.join() == 'caladan' && p.items['dunemm:spice'] == 76, 'no voyage')
    a.command(p, 'dune_lwk jump kaitain')
    assert.strictEqual(p.sent.length, 1, 'one touch, two voyages')
  }
}
Object.keys(checks).forEach(name => checks[name]())

// each defect put back on purpose must be caught
const DEFECTS = [
  ['win', 'e.damage = Math.min(e.damage, Math.max(0, v.getHealth() - 1))', 'void 0'],
  ['spared', 'v.getHealth() - e.damage > LWK_FLOOR', 'true'],
  ['win', 'if (s.persistentData.getInt(key) > 0)', 'if (false)'],
  ['closed', "!lwkOpen(e.server) || !t.tags", '!t.tags'],
  ['machine', 'if (!dvSend(s, p, key)) return', 'dvSend(s, p, key)'],
  ['machine', '!!opsLoad(s).done[LWK_MISSION]', 'true'],
  ['asking', 's.runCommandSilent(`${there}summon', 's.runCommandSilent(`${there}nothing']
]
DEFECTS.forEach(([name, from, to]) => assert.throws(() => checks[name]([from, to]), assert.AssertionError, 'defect not caught: ' + from))

// the standing master is not woken while somebody is in the ring with him
assert(script('dune_oldschools.js').includes("if (!(typeof lwkSparring == 'function' && lwkSparring())) who('master')"), 'oldschools wakes a second master')
// texts in the eleven languages
const used = Array.from(new Set((script('dune_lwk.js').match(/'lwk\.[a-z._]+'/g) || []).map(k => 'dune.' + k.slice(1, -1))))
'en_us fr_fr de_de es_es it_it ja_jp ko_kr pl_pl pt_br ru_ru zh_cn'.split(' ').forEach(l => {
  const t = JSON.parse(read('assets/dune/lang/' + l + '.json'))
  used.forEach(k => assert(t[k], l + ' lacks ' + k))
})
console.log(`lwk: ${Object.keys(checks).length} scenarios, ${DEFECTS.length} defects caught, ${used.length} texts x 11: ok`)
