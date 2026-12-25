// Offline test of the town council: the rules (dune_council_engine.js, dune_council_cards.js), then the game script
// against a small false colony. node tools/test_council.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '..', 'server', 'kubejs')
const read = f => fs.readFileSync(path.join(root, 'server_scripts', f), 'utf8')
const run = (ctx, f) => vm.runInContext(read(f), ctx, { filename: f })
let checks = 0
const ok = (cond, what) => { assert.ok(cond, what); checks++ }
const eq = (a, b, what) => { assert.strictEqual(a, b, what + ': ' + a + ' != ' + b); checks++ }

// ---------- the rules ----------
const pure = vm.createContext({})
run(pure, 'dune_council_cards.js')
run(pure, 'dune_council_engine.js')
const E = vm.runInContext(`({ MATTERS: COUNCIL_MATTERS, GAUGES: COUNCIL_GAUGES, LAWS: COUNCIL_LAWS, HOUSES: COUNCIL_HOUSES,
  goods: councilGoods, men: councilMen, captain: councilCaptain, fresh: councilFresh, missing: councilMissing, next: councilNext,
  closed: councilClosed, begin: councilBegin, take: councilTake, apply: councilApply, decide: councilDecide,
  repeal: councilRepeal, reconsider: councilReconsider, crisis: councilCrisis })`, pure)
const copy = o => JSON.parse(JSON.stringify(o))

eq(E.goods(4, 1), 4, 'goods alone'); eq(E.goods(4, 8), 21, 'goods for eight')
eq(E.men(3, 1), 3, 'men alone'); eq(E.men(3, 8), 11, 'men for eight'); ok(E.men(20, 8) <= 24, 'never more than 24')
eq(E.captain(1), 300, 'captain alone'); eq(E.captain(8), 900, 'captain for eight')

const building = (type, level, x) => ({ type: type, level: level, at: (x || 0) + ',64,0', x: x || 0, y: 64, z: 0 })
// the smallest colony that may hear the three matters, and a larger one
const small = { citizens: 4, dim: 'minecraft:overworld', buildings: [building('townhall', 1), building('residence', 1, 8), building('builder', 1, 16)] }
const large = { citizens: 12, dim: 'dune:arrakis', buildings: ['townhall', 'builder', 'residence', 'residence', 'residence', 'sawmill', 'guardtower', 'warehouse', 'hospital', 'cook']
  .map((t, i) => building(t, t === 'builder' ? 3 : 1, i * 20)) }

eq(E.missing({ citizens: 3, dim: '', buildings: small.buildings }, 'water').key, 'citizens', 'too few citizens')
eq(E.missing({ citizens: 9, dim: '', buildings: [] }, 'water').key, 'building', 'no town hall')
eq(E.missing({ citizens: 9, dim: '', buildings: [building('townhall', 1)] }, 'machines').arg, 'sawmill', 'no workshop')
eq(E.next(E.fresh(), small, 0).id, 'water', 'first matter')

// every law set, both colonies: every card keeps an answer, every chain ends, no gauge closes anything
const lawNames = Object.keys(E.LAWS)
const lawSets = []
for (let m = 0; m < 1 << lawNames.length; m++) lawSets.push(lawNames.filter((l, i) => m >> i & 1))
let paths = 0
const seenAnswers = {}
const walk = (col, facts, id, depth, works) => {
  const cur = col.cur
  if (!cur) { paths++; ok(works > 0, id + ' settled without a work'); return }
  ok(depth < 6, id + ' does not end')
  if (cur.phase === 'see') cur.phase = 'choose'
  const answers = E.MATTERS[id].cards[cur.card].answers
  const open = Object.keys(answers).filter(a => !E.closed(col, facts, answers[a]))
  ok(open.length > 0, id + '.' + cur.card + ' has no answer with laws ' + col.laws)
  open.forEach(a => {
    const c = copy(col)
    seenAnswers[id + '.' + c.cur.card + '.' + a] = true
    eq(E.take(c, facts, a), null, 'take ' + a)
    E.apply(c)
    E.GAUGES.forEach(g => ok(c.g[g] >= 0 && c.g[g] <= 100, 'gauge in bounds'))
    walk(c, facts, id, depth + 1, works + (answers[a].work ? 1 : 0))
  })
}
Object.keys(E.MATTERS).forEach(id => {
  const m = E.MATTERS[id]
  ;[small, large].forEach(facts => {
    if (E.missing(facts, id)) return
    lawSets.forEach(laws => {
      ;[0, 100].forEach(level => {
        const col = E.fresh()
        col.laws = laws.slice()
        E.GAUGES.forEach(g => { col.g[g] = level })
        E.begin(col, id, 1, 0, ['a', 'b', 'c'])
        walk(col, facts, id, 0, 0)
      })
    })
  })
  Object.keys(m.cards).forEach(c => Object.keys(m.cards[c].answers).forEach(a => {
    const x = m.cards[c].answers[a]
    ok(!x.next || m.cards[x.next], 'next card exists')
    Object.keys(x.gauges).forEach(g => ok(E.GAUGES.indexOf(g) >= 0, 'gauge ' + g))
    ok(!x.law || E.LAWS[x.law], 'law ' + x.law)
    ok(!x.work || x.min > 0, 'a work has planned minutes: ' + id + '.' + c + '.' + a)
    ok(seenAnswers[id + '.' + c + '.' + a], 'reachable: ' + id + '.' + c + '.' + a)
  }))
  const first = m.cards[m.first].answers
  ok(Object.keys(first).length >= 3, 'three answers first')
  ok(Object.keys(first).some(a => first[a].work), 'one of them a work')
})
ok(paths > 100, 'paths walked')

const shop = copy(small); shop.buildings.push(building('crusher', 1, 30))
eq(E.missing(shop, 'machines'), null, 'machines with a crusher')
eq(E.closed(E.fresh(), small, E.MATTERS.water.cards.a.answers.account).key, 'building', 'one residence: no accounts')
eq(E.closed(E.fresh(), small, E.MATTERS.shrine.cards.a.answers.grove).key, 'dimension', 'grove only on Arrakis')
ok(E.closed(E.fresh(), small, E.MATTERS.shrine.cards.anger.answers.watch), 'no tower, no watch')
const w = E.fresh(); w.laws = ['water_first']
eq(E.closed(w, large, E.MATTERS.shrine.cards.a.answers.grove).key, 'law', 'a law closes an answer')
ok(E.repeal(w, 'water_first') && w.g.water === 40 && !w.laws.length, 'repeal costs its gauge')

// a house opens once
const h = E.fresh(); E.begin(h, 'water', 1, 0, []); h.cur.phase = 'choose'
E.take(h, large, 'windtraps')
eq(E.apply(h).opened.join(), 'water', 'the guild opens')
h.g.water = 10; eq(E.crisis(h).join(), 'water', 'crisis'); h.g.water = 90
E.take(h, large, 'common'); eq(E.apply(h).opened.join(), '', 'not twice')
eq(E.next(h, large, 0).id, 'machines', 'next matter'); eq(E.next(h, large, 1).id, 'water', 'a new age hears it again')

// reconsider costs nothing
const r = E.fresh(); E.begin(r, 'water', 1, 0, []); r.cur.phase = 'choose'
E.take(r, large, 'windtraps'); ok(E.reconsider(r) && r.cur.phase === 'choose' && r.g.water === 50 && !r.cur.work, 'reconsider')

// votes
const order = ['x', 'y', 'z']
eq(E.decide({ a: 'y' }, ['a'], 'a', order), 'y', 'alone')
eq(E.decide({ a: 'y' }, ['a', 'b'], 'a', order), null, 'waits for the other')
eq(E.decide({ a: 'y', b: 'x' }, ['a', 'b'], 'b', order), 'x', 'tie: the owner')
eq(E.decide({ a: 'z', b: 'z' }, ['a', 'b', 'c'], 'c', order), 'z', 'majority')
eq(E.decide({ gone: 'x' }, ['a'], 'a', order), null, 'a manager who left does not vote')

// ---------- texts: every key the council can ask for, in the eleven languages ----------
const keys = new Set()
read('dune_council.js').replace(/(?:TR|TO|TJ|dvButton)\('((?:council|why)\.[a-z_.]*[a-z_])'/g, (m, k) => keys.add(k))
const types = new Set()
Object.keys(E.MATTERS).forEach(id => {
  keys.add('council.m.' + id + '.title')
  E.MATTERS[id].see.forEach(t => types.add(t))
  Object.keys(E.MATTERS[id].cards).forEach(c => {
    const card = E.MATTERS[id].cards[c], p = 'council.m.' + id + '.' + c + '.'
    keys.add(p + 'intro')
    for (let i = 1; i <= card.say; i++) keys.add(p + 'say' + i)
    ;(card.see || []).forEach(t => types.add(t))
    Object.keys(card.answers).forEach(a => {
      const x = card.answers[a]
      keys.add(p + 'a.' + a); keys.add(p + 'r.' + a)
      ;((x.work && x.work.types) || []).concat((x.needs && x.needs.building) || []).forEach(t => types.add(t))
      if (x.work && x.work.building) types.add(x.work.building)
    })
  })
})
types.forEach(t => keys.add('council.building.' + t))
E.GAUGES.forEach(g => { keys.add('council.gauge.' + g); keys.add('council.house.' + E.HOUSES[g].id) })
Object.keys(E.LAWS).forEach(l => keys.add('council.law.' + l))
;['citizens', 'building', 'law', 'laws_full', 'dimension', 'level', 'all_done', 'not_now'].forEach(k => keys.add('council.why.' + k))
;['see', 'choose', 'work'].forEach(k => keys.add('council.step.' + k))
'de_de en_us es_es fr_fr it_it ja_jp ko_kr pl_pl pt_br ru_ru zh_cn'.split(' ').forEach(lang => {
  const all = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'dune', 'lang', lang + '.json'), 'utf8'))
  eq([...keys].filter(k => all['dune.' + k] === undefined).join(' '), '', 'keys missing in ' + lang)
})

// ---------- no top-level name of the council is taken by another script ----------
const scripts = fs.readdirSync(path.join(root, 'server_scripts')).filter(f => f.endsWith('.js'))
const tops = f => (read(f).match(/^(?:const|let|function)\s+[A-Za-z_]\w*/gm) || []).map(d => d.split(/\s+/)[1])
const owners = {}
scripts.forEach(f => tops(f).forEach(n => { (owners[n] = owners[n] || []).push(f) }))
eq(Object.keys(owners).filter(n => owners[n].length > 1 && owners[n].some(f => f.indexOf('dune_council') === 0))
  .map(n => n + ' (' + owners[n] + ')').join(', '), '', 'duplicate names')

// ---------- the game script against a false colony ----------
const world = { data: {}, blocks: {}, mobs: [], said: [], reps: [], deeds: [], on: {} }
const BlockPos = function (x, y, z) { this.x = x; this.y = y; this.z = z }
const pos = (x, y, z) => ({ x: x, y: y, z: z, getX: () => x, getY: () => y, getZ: () => z })
const facts = copy(large)
const citizens = ['Ada', 'Bo', 'Cy', 'Dee', 'Eli', 'Fay']
const colony = {
  getID: () => 3, getName: () => 'Sietch', getDimension: () => ({ location: () => facts.dim }), getCenter: () => pos(0, 64, 0),
  getPermissions: () => ({ getRank: u => ({ isColonyManager: () => u !== 'guest' }), getOwner: () => 'owner' }),
  getServerBuildingManager: () => ({ getBuildings: () => ({ values: () => facts.buildings.map(b => ({
    getPosition: () => pos(b.x, b.y, b.z), getBuildingLevel: () => b.level,
    getBuildingType: () => ({ getRegistryName: () => ({ getPath: () => b.type }) }) })) }) }),
  getCitizenManager: () => ({ getCurrentCitizenCount: () => facts.citizens, getCitizens: () => citizens.map(n => ({ getName: () => n })) })
}
const inColony = p => Math.hypot(p.x, p.z) < 250 ? colony : null
const text = key => { const t = { key: key, color: () => t, append: () => t }; return t }
const player = (name, uuid) => ({ isCreative: () => false, isSpectator: () => false, isCrouching() { return !!this.sneak }, username: name, uuid: uuid, x: 0, y: 64, z: 0, bag: {}, got: [],
  blockPosition() { return pos(this.x, this.y, this.z) }, tell(t) { world.said.push(t.key) }, give(i) { this.got.push(i) } })
const owner = player('Owner', 'owner'), mate = player('Mate', 'mate'), guest = player('Guest', 'guest')
let online = [owner]
const level = { isLoaded: () => true, getHeight: () => 64, getEntities: () => world.mobs.filter(m => !m.gone),
  getBlock: (x, y, z) => ({ id: world.blocks[x + ',' + y + ',' + z] || 'minecraft:air' }) }
;[owner, mate, guest].forEach(p => { p.level = { get dimension() { return facts.dim } } })
const server = {
  persistentData: { getString: k => world.data[k] || '', putString: (k, v) => { world.data[k] = v } },
  getLevel: () => level, scheduleInTicks: (n, fn) => fn(),
  runCommandSilent: c => {
    const m = c.match(/summon dune_creatures:brigand .*Tags:\[([^\]]*)\]/)
    if (!m) return
    const tags = m[1].split(',').map(t => t.replace(/"/g, '').replace(/'/g, ''))
    const mob = { gone: false, getTags: () => ({ contains: t => tags.indexOf(t) >= 0 }), isAlive() { return !this.gone }, discard() { this.gone = true },
      side: c.match(/DuneSide:"(\w+)"/)[1], prey: null, getTarget() { return this.prey }, setTarget(p) { this.prey = p }, distanceToEntity: p => p.far || 0 }
    world.mobs.push(mob)
  }
}
const events = group => new Proxy({}, { get: (t, what) => function () {
  const a = Array.from(arguments); (world.on[group + '.' + what] = world.on[group + '.' + what] || []).push(a[a.length - 1]) } })
let G
const boot = () => {
  world.on = {}
  const ctx = vm.createContext({
    console: { info: () => {} }, // the chronometer lines are not needed here
    Java: { loadClass: n => n.indexOf('ftbteams') >= 0 ? { api: () => ({ isManagerLoaded: () => false }) }
      : { getInstance: () => ({ getColonyByPosFromWorld: (l, p) => inColony(p), getAllColonies: () => [colony] }) } },
    ServerEvents: events('server'), BlockEvents: events('block'), EntityEvents: events('entity'), PlayerEvents: events('player'),
    TR: k => text(k), TO: k => ({ translate: k }), TJ: k => JSON.stringify({ translate: k }),
    Text: { translate: k => text(k), of: k => text(k) }, Item: { of: (id, n) => ({ id: id, n: n, getHoverName: () => text(id) }) },
    joueurs: () => online, playerNamed: (s, n) => online.filter(p => p.username === n)[0],
    frontJson: (s, k, d) => world.data[k] ? JSON.parse(world.data[k]) : d, frontKeep: (s, k, v) => { world.data[k] = JSON.stringify(v) },
    frontId: p => p.uuid, FrontPos: BlockPos, frontPlayerCount: () => 1, attribut: (id, v) => id + v,
    CampHeightmap: { MOTION_BLOCKING_NO_LEAVES: 0 }, opsTime: s => String(s),
    dvButton: (k, c, cmd) => ({ translate: k, command: cmd }), dvTellraw: (s, p, parts) => parts.forEach(x => world.said.push(x.translate)),
    dvCount: (p, id) => p.bag[id] || 0, dvTake: (p, id, n) => { p.bag[id] -= n },
    addReps: (p, m, why) => world.reps.push([p.username, why, m]), eraLoad: () => ({ cycle: 0 }), eraDeed: (s, id) => world.deeds.push(id)
  })
  // the order KubeJS loads them in
  ;['dune_council.js', 'dune_council_cards.js', 'dune_council_engine.js'].forEach(f => run(ctx, f))
  G = ctx
}
boot()
const call = (name, ...args) => vm.runInContext(name, G)(...args)
const second = n => { for (let i = 0; i < 20 * (n || 1); i++) world.on['server.tick'].forEach(fn => fn({ server: server })) }
const state = () => JSON.parse(world.data.dune_council).colonies[facts.dim + '#3']
const stand = (p, b) => { p.x = b.x; p.z = b.z; p.y = b.y }
const of = type => facts.buildings.filter(b => b.type === type)

// the commands register
const names = []
const node = { then: () => node, executes: () => node, requires: () => node, suggests: () => node }
world.on['server.commandRegistry'].forEach(fn => fn({ register: () => {}, arguments: { STRING: { create: () => node, getResult: () => '' } },
  commands: { literal: n => { names.push(n); return node }, argument: () => node } }))
;['dune_council', 'hear', 'choose', 'give', 'reconsider', 'stop', 'repeal', 'skip', 'reset', 'force'].forEach(n => ok(names.indexOf(n) >= 0, 'command ' + n))

// water: walk to a house, choose windtraps, place them, then the common water
stand(owner, { x: 900, y: 64, z: 0 })
call('councilHear', server, owner, null)
ok(world.said.indexOf('council.stand_in') >= 0, 'hearing needs to stand in the colony')
stand(owner, { x: 5, y: 64, z: 100 })
call('councilHear', server, owner, null)
eq(state().cur.id, 'water', 'water first'); eq(state().cur.phase, 'see', 'go and see')
second(5); eq(state().cur.phase, 'see', 'not there yet')
stand(owner, of('residence')[0]); second()
eq(state().cur.phase, 'choose', 'seen'); eq(state().cur.log[0].sec, 6, 'the step was timed')
call('councilChoose', server, owner, 'windtraps')
eq(state().cur.phase, 'work', 'at work'); eq(state().cur.work.list[0].n, 3, 'three windtraps alone')
const place = (p, id, x) => {
  world.blocks[x + ',64,5'] = id
  world.on['block.placed'].forEach(fn => fn({ server: server, player: p, block: { id: id, x: x, y: 64, z: 5, pos: pos(x, 64, 5) } }))
}
place(guest, 'dune:windtrap', 1); eq(state().cur.work.list[0].at.length, 0, 'a guest does not count')
place(owner, 'dune:windtrap', 900); eq(state().cur.work.list[0].at.length, 0, 'outside the colony does not count')
place(owner, 'dune:windtrap', 1); place(owner, 'dune:windtrap', 1); eq(state().cur.work.list[0].at.length, 1, 'once per spot')
place(owner, 'dune:windtrap', 2)
delete world.blocks['1,64,5'] // taken away without an event
place(owner, 'dune:windtrap', 3); second()
eq(state().cur.work.list[0].at.length, 2, 'a windtrap that is gone is struck off')
// a disconnection and a restart change nothing
online = []; const before = world.data.dune_council; second(10); eq(world.data.dune_council, before, 'nobody online: nothing moves')
boot(); online = [owner]
place(owner, 'dune:windtrap', 4); second()
eq(state().cur.card, 'well', 'the chain goes on'); eq(state().g.water, 68, 'the gauge moved')
ok(owner.got.some(i => i.id === 'dune:literjon'), 'the guild gift'); eq(world.reps.length, 1, 'reputation')
// set aside, the matter changes nothing; heard again, the same card does not pay twice
call('councilStop', server, owner)
ok(!state().cur && state().g.water === 50 && !state().opened.length, 'set aside: the gauges go back')
stand(owner, { x: 5, y: 64, z: 100 }); call('councilHear', server, owner, 'water'); stand(owner, of('residence')[0]); second()
call('councilChoose', server, owner, 'windtraps')
;[5, 6, 7].forEach(x => place(owner, 'dune:windtrap', x)); second()
eq(state().cur.card, 'well', 'played again'); eq(state().g.water, 68, 'the gauge moved once'); eq(world.reps.length, 1, 'paid once')
call('councilChoose', server, owner, 'common')
ok(!state().cur && state().done.water, 'matter closed'); eq(state().laws.join(), 'water_first', 'law kept'); eq(world.deeds.join(), 'matter', 'deed once')

// machines: two managers vote, the paid one is hunted down
online = [owner, mate]; stand(owner, { x: 5, y: 64, z: 100 })
call('councilHear', server, owner, null); eq(state().cur.id, 'machines', 'then the machines')
stand(mate, of('sawmill')[0]); second(); eq(state().cur.phase, 'choose', 'any manager may look')
call('councilChoose', server, owner, 'paid'); eq(state().cur.phase, 'choose', 'one vote of two waits')
call('councilChoose', server, mate, 'paid'); eq(state().cur.phase, 'work', 'both voted')
const at = state().cur.work.at
ok(Math.hypot(at.x, at.z) > 100, 'away from the buildings: ' + at.x + ' ' + at.z)
second(3); eq(world.mobs.length, 0, 'nobody near: nothing is summoned')
owner.far = 15; owner.sneak = true
stand(owner, { x: state().cur.work.at.x, y: 64, z: state().cur.work.at.z }); second(2)
eq(world.mobs.length, 3, 'the paymaster and two men')
ok(world.mobs.every(m => m.side === 'theirs' && !m.getTarget()), 'a sneaking manager is not seen at 15 blocks')
owner.sneak = false; second(); ok(world.mobs.every(m => m.getTarget() === owner), 'the men go for the manager they see')
const die = mob => { mob.gone = true; world.on['entity.death'].forEach(fn => fn({ server: server, entity: mob })) }
die(world.mobs[0]); eq(state().cur.work.dead, 1, 'a death counts')
boot(); second(2)
eq(world.mobs.filter(m => !m.gone).length, 2, 'two left after a restart')
world.mobs.filter(m => !m.gone).forEach(die); second()
eq(state().cur.card, 'judge', 'the band is broken')
call('councilChoose', server, owner, 'pardon'); call('councilChoose', server, mate, 'banish')
ok(!state().cur, 'the owner breaks the tie'); eq(state().done.machines.path[1][1], 'pardon', 'owner choice')

// shrine: a decree, then a level work
online = [owner]; stand(owner, { x: 0, y: 64, z: 0 })
call('councilHear', server, owner, null); stand(owner, of('townhall')[0]); second()
call('councilChoose', server, owner, 'clear'); eq(state().cur.card, 'anger', 'a decree settles at once')
call('councilChoose', server, owner, 'watch'); second(2); eq(state().cur.phase, 'work', 'waits for the builder')
of('guardtower')[0].level = 2; second(); ok(!state().cur, 'the tower was upgraded')

// a visit work and a give work
call('councilHear', server, owner, 'water'); stand(owner, of('residence')[0]); second()
call('councilChoose', server, owner, 'account'); eq(state().cur.work.type, 'visit', 'visit')
of('residence').forEach(b => { stand(owner, b); second() })
eq(state().cur.card, 'hidden', 'three houses seen'); ok(state().laws.indexOf('open_account') >= 0, 'law')
call('councilChoose', server, owner, 'pardon')
call('councilHear', server, owner, 'water'); stand(owner, of('residence')[0]); second()
call('councilChoose', server, owner, 'ration'); call('councilChoose', server, owner, 'pardon')
eq(state().cur.work.type, 'give', 'a decree is followed by a work')
owner.bag['dune:literjon'] = 10; stand(owner, { x: 100, y: 64, z: 100 })
call('councilGive', server, owner); eq(owner.bag['dune:literjon'], 10, 'only at the town hall')
stand(owner, of('townhall')[0]); call('councilGive', server, owner)
eq(owner.bag['dune:literjon'], 4, 'six handed over'); ok(!state().cur, 'closed')
eq(world.deeds.length, 3, 'a matter pays once per team and age')

call('councilLawOff', server, owner, 'water_first'); eq(state().laws.indexOf('water_first'), -1, 'repealed')
ok(call('councilTimes', server, owner) > 0, 'times are told')
call('councilBoard', server, owner)

console.log('test_council: ' + checks + ' checks passed, ' + paths + ' paths')
