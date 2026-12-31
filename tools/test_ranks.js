// House ranks: the rules (dune_ranks_engine.js) and the game side (dune_ranks.js) on a small false server.
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
const LANGS = path.join(__dirname, '../server/kubejs/assets/dune/lang')
const read = f => fs.readFileSync(path.join(DIR, f), 'utf8')

function boot() {
  const handlers = { tick: [], hurt: [], spawned: [], commands: [] }, w = { searches: 0, time: 1000, entities: [], players: [], war: { aim: { atreides: 10 } }, camps: [], ran: [] }
  const store = () => { const d = {}; return { getString: k => d[k] || '', putString: (k, v) => { d[k] = String(v) }, getInt: k => Number(d[k] || 0) } }
  const tags = list => { const s = new Set(list); return { contains: t => s.has(t), forEach: f => s.forEach(t => f(t)), add: t => s.add(t) } }
  const entity = (over) => {
    const en = Object.assign({ x: 0, y: 64, z: 0, alive: true, persistentData: store(), effects: [], tags: tags([]), level: null,
      isAlive() { return this.alive }, isLiving: () => true, isPlayer: () => false, getTags() { return this.tags },
      discard() { this.alive = false; w.entities = w.entities.filter(e => e !== this) },
      canAttack: () => true, setTarget(t) { this.target = t }, frontOrder(o) { this.order = o } }, over)
    en.potionEffects = { add: id => en.effects.push(id) }
    en.level = level
    return en
  }
  const level = { dimension: 'dune:arrakis', getEntities: () => { w.searches++; return w.entities.slice() }, server: null }
  const s = {
    persistentData: store(), players: w.players, overworld: () => ({ time: w.time }), getAllLevels: () => [level],
    tell() {}, scheduleInTicks: (n, f) => f(),
    runCommandSilent: cmd => {
      w.ran.push(cmd)
      const m = /summon dune_creatures:(\w+) .*Tags:\[([^\]]*)\]/.exec(cmd)
      if (m) w.entities.push(entity({ type: m[1], server: s, tags: tags(m[2].split(',').map(t => t.replace(/"/g, ''))) }))
    }
  }
  level.server = s
  const TR = (key, ...a) => ({ key: key, args: a, color() { return this } })
  const ctx = vm.createContext({
    JSON, Math, Number, String, Object, TR, musicMoment() {}, followHelp() {},
    ServerEvents: { tick: f => handlers.tick.push(f), commandRegistry: f => handlers.commands.push(f) },
    EntityEvents: { beforeHurt: f => handlers.hurt.push(f), spawned: f => handlers.spawned.push(f) },
    DUNE_SIDES: { atreides: { enemies: ['harkonnen', 'corrino'] } },
    getFaction: p => p.house, getRep: p => p.rep, joueurs: () => w.players.slice(),
    getCamps: () => w.camps, campsFinis: () => [], duneCampOf: en => en.camp,
    warGet: () => w.war, warPut: (_, st) => { w.war = st },
    dvPick: () => {}, dvButton: key => ({ button: key }), dvTellraw: (_, p, parts) => p.shown.push(parts), eraLoad: () => ({ era: w.era || 1 })
  })
  // in the order KubeJS reads them
  vm.runInContext(read('dune_ranks.js'), ctx)
  vm.runInContext(read('dune_ranks_engine.js'), ctx)
  const names = vm.runInContext('({ RNK, RNK_OFFICES, rnkState, rnkOf, rnkLevel, rnkTitle, rnkRefuse, rnkSpend, rnkMen, rnkRaise, rnkWind, rnkNearest, rnkDeed, rnkCard, rnkOffice, rnkRead, rnkDismiss })', ctx)
  const player = (name, house, rep) => {
    const p = entity({ username: name, uuid: 'u-' + name, house: house, rep: rep, server: s, isPlayer: () => true, said: [], shown: [] })
    p.tell = m => p.said.push(m.key)
    w.players.push(p)
    return p
  }
  const tick = () => { for (let i = 0; i < 20; i++) handlers.tick.forEach(f => f({ server: s })) }
  const hurt = (a, v) => handlers.hurt.forEach(f => f({ source: { actual: a }, entity: v }))
  // does the world let this entity in?
  const joins = en => { let ok = true; handlers.spawned.forEach(f => f({ entity: en, level: level, cancel() { ok = false } })); return ok }
  return Object.assign(names, { joins, w, s, player, tick, hurt, entity, tags, open: () => s.persistentData.putString('rnk_on', '1'), last: p => p.said[p.said.length - 1] })
}

// ---------- rules ----------
let t = boot()
assert.strictEqual(t.rnkLevel('atreides', 9, 50, 0), 0, 'standing below the first step')
assert.strictEqual(t.rnkLevel('atreides', 10, 0, 0), 0, 'no rank without a deed')
assert.strictEqual(t.rnkLevel('atreides', 10, 1, 0), 1)
assert.strictEqual(t.rnkLevel('atreides', 100, 2, 0), 1, 'deeds bound the rank')
assert.strictEqual(t.rnkLevel('atreides', 100, 99, 0), 3)
assert.strictEqual(t.rnkLevel('corrino', 100, 99, 0), 4)
assert.strictEqual(t.rnkLevel('atreides', -20, 0, 2), 2, 'a rank given is kept')
assert.strictEqual(t.rnkLevel('bene_gesserit', 100, 99, 0), 0)
assert.strictEqual(t.rnkTitle('fremen', 2, 1), 'champion', 'no Fedaykin before Muad\'Dib')
assert.strictEqual(t.rnkTitle('fremen', 2, 2), 'fedaykin')
const st = t.rnkOf(t.rnkState('{"h":"atreides","lv":3,"deeds":9,"days":{"guard":4}}'), 'harkonnen')
assert.deepStrictEqual([st.lv, st.deeds, st.days.guard], [0, 0, 4], 'a new oath starts over, the day stays spent')
assert.strictEqual(t.rnkState('rubbish').lv, 0)
const held = { h: 'atreides', lv: 1, deeds: 1, days: {} }
assert.strictEqual(t.rnkRefuse(false, held, 50, 'guard', 1), 'off')
assert.strictEqual(t.rnkRefuse(true, held, 50, 'report', 1), 'rank')
assert.strictEqual(t.rnkRefuse(true, held, 9, 'guard', 1), 'trust')
assert.strictEqual(t.rnkRefuse(true, held, 50, 'guard', 1), '')
assert.strictEqual(t.rnkRefuse(true, t.rnkSpend(held, 'guard', 1), 50, 'guard', 1), 'day')
assert.strictEqual(t.rnkRefuse(true, held, 50, 'guard', 2), '')
assert.strictEqual(t.rnkRaise(10), 13)
assert.strictEqual(t.rnkRaise(98), 99)
assert.strictEqual(t.rnkRaise(100), 100, 'never lowers an aim')
assert.strictEqual(t.rnkWind(0, -10), 'n'); assert.strictEqual(t.rnkWind(10, 0), 'e'); assert.strictEqual(t.rnkWind(-10, 10), 'sw')
const near = t.rnkNearest([{ f: 'atreides', x: 1, z: 0 }, { f: 'harkonnen', x: 0, z: 500 }, { f: 'corrino', x: 100, z: 0 }], 0, 0, ['harkonnen', 'corrino'])
assert.deepStrictEqual(near.map(c => c.f + c.wind + c.dist), ['corrinoe100', 'harkonnens500'], 'enemies only, the nearest first')

// ---------- in game ----------
t = boot()
const p = t.player('Ann', 'atreides', 60)
t.rnkOffice(t.s, p, 'guard')
assert.strictEqual(t.last(p), 'rnk.no.off', 'closed by default')
t.rnkDeed(p)
assert.strictEqual(t.rnkRead(p).lv, 0, 'no promotion while closed')
t.open()
t.rnkDeed(p)
assert.strictEqual(t.rnkRead(p).lv, 1, 'two deeds: captain')
assert(p.said.indexOf('rnk.promoted') >= 0)
t.rnkOffice(t.s, p, 'order')
assert.strictEqual(t.last(p), 'rnk.no.rank')

// the guard comes, follows, takes up the quarrel and leaves in time
t.rnkOffice(t.s, p, 'guard')
assert.strictEqual(t.w.entities.length, 2)
assert(t.w.entities.every(e => e.type == 'atreides_trooper' && e.order == 'follow'))
const foe = t.entity({ server: t.s }), friend = t.player('Bob', 'atreides', 0)
t.w.searches = 0
t.hurt(p, foe)
assert.strictEqual(t.w.searches, 0, 'a blow never searches the worlds')
assert(t.w.entities.every(e => e.target === foe))
t.w.entities.forEach(e => { e.target = null })
t.hurt(p, friend)
assert(t.w.entities.every(e => !e.target), 'never set on a player')
t.rnkOffice(t.s, p, 'guard')
assert.strictEqual(t.last(p), 'rnk.no.day')
t.tick()
assert.strictEqual(t.w.entities.length, 2)
t.w.time += 6000
t.tick()
assert.strictEqual(t.w.entities.length, 0, 'five minutes and they are gone')
// with no guard left, neither the clock nor a blow searches the worlds
t.w.searches = 0
t.tick(); t.hurt(p, foe)
assert.strictEqual(t.w.searches, 0, 'no search without a guard')
const late = t.entity({ server: t.s, tags: t.tags(['dune_guard', 'dg_u-Ann']) })
assert(t.joins(late), 'a guard being summoned comes in')
late.persistentData.putString('rnk_until', '1')
assert(!t.joins(late), 'a guard waking with its chunk after its time is turned away')
t.w.time += 24000
t.rnkOffice(t.s, p, 'guard')
assert.strictEqual(t.w.entities.length, 2)
t.w.players.splice(t.w.players.indexOf(p), 1)
t.tick()
assert.strictEqual(t.w.entities.length, 0, 'no guard without its officer')
t.w.players.push(p)

// report and war order; an office that can do nothing is not spent
while (t.rnkRead(p).lv < 3) t.rnkDeed(p)
t.rnkOffice(t.s, p, 'report')
assert.strictEqual(t.last(p), 'rnk.nothing.report')
t.w.camps = [{ id: 'a', f: 'harkonnen', dim: 'dune:arrakis', x: 50, z: 0 }]
const chief = t.entity({ camp: 'harkonnen', x: 50, tags: t.tags(['dune_capitaine']) })
const ours = t.entity({ camp: 'atreides', x: 20, tags: t.tags(['dune_capitaine']) })
t.w.entities.push(chief, ours)
p.said.length = 0
t.rnkOffice(t.s, p, 'report')
assert(p.said.indexOf('rnk.report.camp') >= 0 && chief.effects.indexOf('minecraft:weakness') >= 0)
assert.strictEqual(ours.effects.length, 0, 'our own captain is not poisoned')
t.rnkOffice(t.s, p, 'order')
assert.strictEqual(t.w.war.aim.atreides, 13)

// ---------- every text in every language ----------
const need = ['off', 'opened', 'closed', 'house', 'promoted', 'card', 'deeds', 'next', 'report.head', 'report.camp', 'report.poison',
  'ordered', 'guard', 'dismissed', 'title.none', 'title.champion', 'no.off', 'no.house', 'no.office', 'no.rank', 'no.trust', 'no.day']
  .concat(...Object.values(t.RNK).map(l => l.map(r => 'title.' + r.id)), t.RNK_OFFICES.map(o => 'button.' + o), t.RNK_OFFICES.map(o => 'nothing.' + o),
    ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'].map(x => 'wind.' + x)).map(k => 'dune.rnk.' + k)
const langs = fs.readdirSync(LANGS).filter(f => f.endsWith('.json'))
assert.strictEqual(langs.length, 11)
const en = JSON.parse(fs.readFileSync(path.join(LANGS, 'en_us.json'), 'utf8'))
langs.forEach(f => {
  const l = JSON.parse(fs.readFileSync(path.join(LANGS, f), 'utf8'))
  need.concat('item.dune.lame_rapiere', 'item.dune.lame_slip_tip').forEach(k => {
    assert(l[k], f + ' lacks ' + k)
    assert.strictEqual(l[k].split('%s').length, en[k].split('%s').length, f + ' ' + k + ': placeholders')
  })
})
// the camps feed the deeds
assert(read('dune_camps.js').indexOf("typeof rnkDeed == 'function') rnkDeed(q)") >= 0)
// so do the battles and the sieges; a battle won for another House does not
{
  const r = boot(), q = r.player('Duncan', 'atreides', 50)
  r.rnkDeed(q, 'harkonnen'); assert.strictEqual(r.rnkRead(q).deeds, 0, 'won for another House')
  r.rnkDeed(q, 'atreides'); assert.strictEqual(r.rnkRead(q).deeds, 1)
}
[['dune_front.js', 'rnkDeed(p, f.house)'], ['dune_lands.js', 'rnkDeed(p, op.house)'], ['dune_battle.js', 'rnkDeed(p, h)'], ['dune_siege.js', 'rnkDeed(d)']]
  .forEach(h => assert(read(h[0]).indexOf("typeof rnkDeed == 'function') " + h[1]) >= 0, h[0]))
// the holder of a siege is paid twice and counted once
assert(read('dune_siege.js').indexOf('.filter((id, i, all) => all.indexOf(id) == i).forEach(id => {') >= 0)
// the page of the guide says the numbers of the rules, in every language (tools/ranks_guide.py)
langs.forEach(f => {
  const dir = path.join(LANGS, '../patchouli_books/guide', f.slice(0, -5), 'entries/serment.json')
  const page = JSON.parse(fs.readFileSync(dir, 'utf8')).pages.filter(p => p.anchor == 'ranks')[0]
  const men = vm.runInNewContext(read('dune_ranks_engine.js') + ';JSON.stringify([RNK_GUARD.men[1], RNK_GUARD.men[4], RNK_GUARD.minutes])')
  assert.strictEqual(JSON.stringify(page.text.replace(/\$\([^)]*\)/g, ' ').match(/\d+/g).map(Number)), men, f)
})
console.log('test_ranks: ok')
