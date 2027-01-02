// Offline test of the town council: the rules (dune_council_engine.js, dune_council_cards.js, dune_council_more.js), then the game script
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
run(pure, 'dune_council_more.js')
const E = vm.runInContext(`({ MATTERS: COUNCIL_MATTERS, GAUGES: COUNCIL_GAUGES, LAWS: COUNCIL_LAWS, HOUSES: COUNCIL_HOUSES,
  goods: councilGoods, men: councilMen, captain: councilCaptain, fresh: councilFresh, missing: councilMissing, next: councilNext,
  closed: councilClosed, begin: councilBegin, take: councilTake, apply: councilApply, decide: councilDecide,
  repeal: councilRepeal, reconsider: councilReconsider, crisis: councilCrisis,
  FOES: COUNCIL_FOES, MORE: COUNCIL_MORE_BUILDINGS, WORDS: COUNCIL_FIRST_WORDS, CAP: COUNCIL_REP_CAP, LAWCAP: COUNCIL_LAW_CAP, drop: councilDrop, unfit: councilUnfit, trail: councilTrail,
  inquiry: councilInquiry, guilty: councilGuilty, accuse: councilAccuse, share: councilRepShare, mkey: councilMatterKey, word: councilWordKey })`, pure)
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
eq(E.next(E.fresh(), small, 0, 1).id, 'water', 'first matter')

// every law set, both colonies: every card keeps an answer, every chain ends, no gauge closes anything
const lawNames = Object.keys(E.LAWS)
const lawSets = []
for (let m = 0; m < 1 << lawNames.length; m++) lawSets.push(lawNames.filter((l, i) => m >> i & 1))
for (let i = lawSets.length - 1; i >= 0; i--) if (lawSets[i].length > E.LAWCAP) lawSets.splice(i, 1) // the game never holds more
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
eq(E.next(h, large, 0, 1).id, 'machines', 'next matter'); eq(E.next(h, large, 1, 1).id, 'water', 'a new age hears it again')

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
read('dune_council.js').replace(/(?:TR|TO|TJ|dvButton)\('((?:council|why|tr_[a-z]+)\.[a-z_.]*[a-z_])'/g, (m, k) => keys.add(k))
const types = new Set()
Object.keys(E.MATTERS).forEach(id => {
  keys.add(E.mkey(id) + '.title')
  E.MATTERS[id].see.forEach(t => types.add(t))
  Object.keys(E.MATTERS[id].cards).forEach(c => {
    const card = E.MATTERS[id].cards[c], p = E.mkey(id) + '.' + c + '.'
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
E.WORDS.building.concat(E.MORE).forEach(t => types.add(t))
types.forEach(t => { keys.add(E.word('building', t)); ok(E.WORDS.building.indexOf(t) >= 0 || E.MORE.indexOf(t) >= 0, 'building with a name: ' + t) })
E.GAUGES.forEach(g => { keys.add('council.gauge.' + g); keys.add('council.house.' + E.HOUSES[g].id) })
Object.keys(E.LAWS).forEach(l => keys.add(E.word('law', l)))
;['citizens', 'building', 'law', 'laws_full', 'dimension', 'level', 'all_done', 'not_now'].forEach(k => keys.add('council.why.' + k))
;['see', 'choose', 'work'].forEach(k => keys.add('council.step.' + k))
'de_de en_us es_es fr_fr it_it ja_jp ko_kr pl_pl pt_br ru_ru zh_cn'.split(' ').forEach(lang => {
  const all = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'dune', 'lang', lang + '.json'), 'utf8'))
  eq([...keys].filter(k => all['dune.' + k] === undefined).join(' '), '', 'keys missing in ' + lang)
})

// ---------- what the second part of the matters adds ----------
eq(Object.keys(E.MATTERS).length, 30, 'thirty matters')
const extra = new Set(['tr_trail.deep', 'tr_trail.light', 'tr_inq.not', 'tr_inq.or', 'tr_inq.hear_all', 'tr_inq.cleared', 'tr_rule.near', 'tr_rule.apart', 'tr_rule.high'])
Object.keys(E.FOES).filter(f => f !== 'paymaster').forEach(f => { extra.add('tr_foe.' + f); extra.add('tr_foe.' + f + '.captain') })
const kinds = {}, openers = {}
Object.keys(E.MATTERS).forEach(id => Object.keys(E.MATTERS[id].cards).forEach(c => Object.keys(E.MATTERS[id].cards[c].answers).forEach(a => {
  const x = E.MATTERS[id].cards[c].answers[a]
  if (x.work) {
    kinds[x.work.type] = (kinds[x.work.type] || 0) + 1
    if (x.work.foe) ok(E.FOES[x.work.foe], 'foe ' + x.work.foe)
    if (x.work.type === 'trail') ok(['deep', 'light'].indexOf(x.work.mark) >= 0, 'mark ' + x.work.mark)
  }
  if (x.open) { ok(E.MATTERS[x.open] && x.open !== id, 'opens a matter'); (openers[x.open] = openers[x.open] || []).push(id) }
})))
eq(Object.keys(kinds).sort().join(), 'blocks,fight,give,inquiry,level,trail,visit', 'kinds of work')
Object.keys(E.MATTERS).filter(id => E.MATTERS[id].only).forEach(id => {
  ok(openers[id], id + ' can be opened')
  // the matter that opens it is heard in an age where it may be heard
  ok(openers[id].some(o => (E.MATTERS[o].era || 1) >= (E.MATTERS[id].era || 1) || !E.MATTERS[id].era), id + ' may be heard once opened')
})
'de_de en_us es_es fr_fr it_it ja_jp ko_kr pl_pl pt_br ru_ru zh_cn'.split(' ').forEach(lang => {
  const all = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'dune', 'lang', lang + '.json'), 'utf8'))
  eq([...extra].filter(k => all['dune.' + k] === undefined).join(' '), '', 'more keys missing in ' + lang)
})

// a whole age, with every answer drawn at random: it always ends, and no house ever gives more than its limit
const draw = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const heard = {}
for (let seed = 1; seed <= 400; seed++) {
  const rand = draw(seed * 7919), age = seed % 2 + 1, col = E.fresh(), used = {}, sum = {}, facts = seed % 3 ? large : small
  let count = 0, next
  while (!(next = E.next(col, facts, 5, age)).why) {
    ok(++count <= 30, 'an age ends')
    ok((E.MATTERS[next.id].era || 1) <= age, next.id + ' is not heard too early')
    heard[next.id] = true
    E.begin(col, next.id, 1, 5, ['a', 'b', 'c'])
    while (col.cur) {
      col.cur.phase = 'choose'
      const answers = E.MATTERS[next.id].cards[col.cur.card].answers
      const open = Object.keys(answers).filter(a => !E.closed(col, facts, answers[a]))
      const pick = open[Math.floor(rand() * open.length)]
      eq(E.take(col, facts, pick), null, 'taken')
      const given = E.share(used, E.apply(col).reps)
      Object.keys(given).forEach(k => { if (given[k] > 0) sum[k] = (sum[k] || 0) + given[k] })
    }
  }
  Object.keys(sum).forEach(k => ok(sum[k] <= E.CAP, k + ' gave ' + sum[k]))
}
eq(Object.keys(E.MATTERS).filter(id => !heard[id]).join(), '', 'every matter is heard in some game')
eq(JSON.stringify(E.share({ fremen: 19 }, { fremen: 3, corrino: -2 })), '{"fremen":1,"corrino":-2}', 'the limit, and losses without a limit')

// an opened matter waits for another one, and is forgotten with a matter set aside
const o = E.fresh(); E.begin(o, 'press', 1, 5, []); o.cur.phase = 'choose'; E.take(o, large, 'hide'); E.apply(o)
ok(o.open.secret, 'opened'); ok(E.next(o, large, 5, 1).id !== 'secret', 'not at once')
E.begin(o, 'water', 1, 5, []); o.cur.phase = 'choose'; E.take(o, large, 'common')
while (o.cur) { if (o.cur.phase === 'work') { E.apply(o); continue } o.cur.phase = 'choose'
  const an = E.MATTERS.water.cards[o.cur.card].answers; E.take(o, large, Object.keys(an).filter(a => !E.closed(o, large, an[a]))[0]) }
eq(E.next(o, large, 5, 1).id, 'secret', 'then it comes back')
const o2 = E.fresh(); E.begin(o2, 'crate', 1, 5, []); o2.cur.phase = 'choose'; E.take(o2, large, 'keep'); E.apply(o2)
ok(o2.open.semuta && o2.cur, 'opened midway'); E.drop(o2); ok(!o2.open.semuta && !o2.cur, 'forgotten')

// inquiries: one guilty person, always the one the statements point to, and a wrong name never blocks
for (let seed = 1; seed <= 2000; seed++) {
  const q = E.inquiry(draw(seed * 101))
  const g = E.guilty(q.list); ok(g.length === 1 && g[0] === q.liar, 'one guilty person')
  ok(q.list.every((st, i) => st.a !== i && st.b !== i && st.a !== st.b), 'nobody speaks of themselves')
}
const fall = E.inquiry(() => 0); eq(E.guilty(fall.list).join(), String(fall.liar), 'the one kept in reserve works')
const q = E.fresh(); E.begin(q, 'prowler', 1, 0, []); q.cur.phase = 'choose'; E.take(q, large, 'inquiry')
Object.assign(q.cur.work, E.inquiry(draw(5)))
eq(E.accuse(q, 0).why, 'hear_all', 'hear them all first'); q.cur.work.heard = [0, 1, 2, 3]
const wrong = [0, 1, 2, 3].filter(i => i !== q.cur.work.liar)
wrong.forEach(i => ok(E.accuse(q, i).wrong, 'innocent')); eq(q.g.order, 32, 'each mistake costs order')
eq(E.accuse(q, wrong[0]).why, 'cleared', 'not twice'); ok(E.accuse(q, q.cur.work.liar).done, 'found in the end')

// trails: always away from the town, the two tracks far enough apart to be told from each other
for (let seed = 1; seed <= 500; seed++) {
  const legs = E.trail(draw(seed * 31), 100, -50, 180)
  eq(legs.length, 3, 'three legs')
  legs.forEach((l, i) => {
    ;[[l.x, l.z], l.good, l.bad].forEach(a => ok(Math.hypot(a[0] - 100, a[1] + 50) >= 178, 'outside the town'))
    ok(Math.hypot(l.good[0] - l.bad[0], l.good[1] - l.bad[1]) >= 85, 'two different tracks')
    if (i) ok(l.x === legs[i - 1].good[0] && l.z === legs[i - 1].good[1], 'one leg leads to the next')
  })
}
// where a block has to stand
const line = (rule, at) => ({ rule: rule, at: at || [] })
eq(E.unfit(small, line({ near: ['residence'], r: 6 }), [10, 64, 0]), null, 'near'); eq(E.unfit(small, line({ near: ['residence'], r: 6 }), [30, 64, 0]), 'near', 'too far')
eq(E.unfit(small, line({ apart: 8 }, [[0, 64, 0]]), [5, 80, 0]), 'apart', 'a tower of lamps does not count'); eq(E.unfit(small, line({ apart: 8 }, [[0, 64, 0]]), [9, 64, 0]), null, 'apart')
eq(E.unfit(small, line({ high: 10 }), [0, 73, 0]), 'high', 'too low'); eq(E.unfit(small, line({ high: 10 }), [0, 74, 0]), null, 'high enough')
eq(E.closed(E.fresh(), small, { work: { type: 'blocks', list: [['x', 1, true, { near: ['hospital'], r: 5 }]] } }).key, 'building', 'no such building: closed')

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
  getID: () => world.colony || 3, getName: () => 'Sietch', getDimension: () => ({ location: () => facts.dim }), getCenter: () => pos(0, 64, 0),
  getPermissions: () => ({ getRank: u => ({ isColonyManager: () => u !== 'guest' }), getOwner: () => world.owner || 'owner' }),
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
const level = { isLoaded: () => true, getHeight: () => 64, spawnParticles: () => { world.dust = (world.dust || 0) + 1 }, getEntities: () => world.mobs.filter(m => !m.gone),
  getBlock: (x, y, z) => ({ id: world.blocks[x + ',' + y + ',' + z] || 'minecraft:air' }) }
;[owner, mate, guest].forEach(p => { p.level = { get dimension() { return facts.dim } } })
const server = {
  persistentData: { getInt: () => world.limit || 0, getString: k => world.data[k] || '', putString: (k, v) => { world.data[k] = v } },
  getLevel: () => level, scheduleInTicks: (n, fn) => fn(),
  runCommandSilent: c => {
    const m = c.match(/summon dune_creatures:\w+ .*Tags:\[([^\]]*)\]/)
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
  const ctx = vm.createContext({ ...require('./fake_ledger.js'),
    console: { info: () => {} }, // the chronometer lines are not needed here
    Java: { loadClass: n => n.indexOf('ftbteams') >= 0 ? { api: () => ({ isManagerLoaded: () => !!world.team, getManager: () => ({ getTeamForPlayerID: () => ({ isPresent: () => true, get: () => ({ getId: () => world.team, getMembers: () => world.members }) }) }) }) }
      : { getInstance: () => ({ getColonyByPosFromWorld: (l, p) => inColony(p), getAllColonies: () => [colony] }) } },
    ServerEvents: events('server'), BlockEvents: events('block'), EntityEvents: events('entity'), PlayerEvents: events('player'),
    TR: k => text(k), TO: k => ({ translate: k }), TJ: k => JSON.stringify({ translate: k }),
    Text: { translate: k => text(k), of: k => text(k) }, Item: { of: (id, n) => ({ id: id, n: n, getMaxStackSize: () => 16, getHoverName: () => text(id) }) },
    joueurs: () => online, playerNamed: (s, n) => online.filter(p => p.username === n)[0],
    frontJson: (s, k, d) => world.data[k] ? JSON.parse(world.data[k]) : d, frontKeep: (s, k, v) => { world.data[k] = JSON.stringify(v) },
    frontId: p => p.uuid, FrontPos: BlockPos, frontPlayerCount: () => 1, attribut: (id, v) => id + v,
    CampHeightmap: { MOTION_BLOCKING_NO_LEAVES: 0 }, opsTime: s => String(s),
    dvButton: (k, c, cmd) => ({ translate: k, command: cmd }), dvTellraw: (s, p, parts) => parts.forEach(x => world.said.push(x.translate)),
    dvCount: (p, id) => p.bag[id] || 0, dvTake: (p, id, n) => { p.bag[id] -= n },
    addReps: (p, m, why) => world.reps.push([p.username, why, m]), eraLoad: () => ({ era: 1, cycle: 0 }), EnfDust: function () {}, EnfVec3f: function () {}, eraDeed: (s, id) => world.deeds.push(id)
  })
  // the order KubeJS loads them in
  ;['dune_council.js', 'dune_council_cards.js', 'dune_council_engine.js', 'dune_council_more.js'].forEach(f => run(ctx, f))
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

// ---------- the new works in the game ----------
online = [owner]; call('councilOperator', server, owner, 'reset')
const key3 = () => JSON.parse(world.data.dune_council)
const hear = id => { stand(owner, { x: 5, y: 64, z: 100 }); call('councilHear', server, owner, id)
  const see = E.MATTERS[id].cards.a.see; stand(owner, facts.buildings.filter(b => see.indexOf(b.type) >= 0)[0]); second(); eq(state().cur.phase, 'choose', id + ' seen') }
// a trail: the wrong track says so, a restart midway keeps the place, the right one ends the work
hear('refugees'); call('councilChoose', server, owner, 'guide'); eq(state().cur.work.legs.length, 3, 'a trail is drawn')
const go = a => { stand(owner, { x: a[0], y: 70, z: a[1] }); second() }
const first3 = state().cur.work.legs[0]
go(first3.good); eq(state().cur.work.step, 0, 'the end without the sign does not count')
go([first3.x, first3.z]); second(2); ok(world.dust > 10, 'steps are drawn'); go(first3.bad); ok(world.said.indexOf('tr_trail.lost') >= 0, 'the wrong track is told')
eq(state().cur.work.step, 0, 'and leads nowhere'); boot()
for (let i = 0; i < 3; i++) { const l = state().cur.work.legs[i]; go([l.x, l.z]); go(l.good) }
ok(!state().cur && state().done.refugees, 'the trail ends the matter')
// an inquiry: heard at four places, a wrong name, a restart, the right one
hear('bitter'); call('councilChoose', server, owner, 'culprit')
let inq = state().cur.work; eq(inq.names.length + '/' + new Set(inq.names).size, '4/4', 'four different people')
call('councilName', server, owner, inq.liar + 1); ok(state().cur, 'nobody is accused before all are heard')
inq.where.forEach(b => { stand(owner, b); second() }); eq(state().cur.work.heard.length, 4, 'all heard'); boot()
const o0 = state().g.order; call('councilName', server, owner, (inq.liar + 1) % 4 + 1); eq(state().g.order, o0 - 6, 'a wrong name costs order')
call('councilName', server, owner, inq.liar + 1); ok(!state().cur && state().done.bitter, 'the guilty one ends it')
// a band that flees, with the planet nearly full of soldiers
hear('press'); call('councilChoose', server, owner, 'ambush'); world.mobs = []
const other = tag => ({ gone: false, getTags: () => ({ contains: t => t === tag }), isAlive() { return !this.gone }, discard() { this.gone = true } })
world.limit = 40; for (let i = 0; i < 40; i++) world.mobs.push(other('dune_front'))
const ours = () => world.mobs.filter(m => !m.gone && m.getTags().contains('dco'))
const spot1 = state().cur.work.at; stand(owner, { x: spot1.x, y: 64, z: spot1.z }); second(40)
eq(ours().length, 0, 'the limit of soldiers is respected'); eq(state().cur.work.dead, 0, 'and nobody is counted dead while waiting')
world.mobs[0].gone = world.mobs[1].gone = world.mobs[2].gone = true; second(40); eq(ours().length, 3, 'they come as places are freed'); eq(state().cur.work.dead, 0, 'still nobody dead')
world.mobs.forEach(m => { if (!m.getTags().contains('dco')) m.gone = true }); second(2); eq(ours().length, 5, 'then all of them')
eq(ours().filter(m => m.getTags().contains('dco_captain')).length, 0, 'the captain is elsewhere')
ours().slice(0, 2).forEach(die); second(); eq(ours().length, 0, 'the others ran'); const spot2 = state().cur.work.at
ok(Math.hypot(spot2.x - spot1.x, spot2.z - spot1.z) > 60, 'to another place'); boot()
for (let i = 0; i < 4; i++) { stand(owner, { x: state().cur.work.at.x, y: 64, z: state().cur.work.at.z }); second() } // it may move once more, out of the colony
eq(ours().length, 3, 'three left'); eq(ours().filter(m => m.getTags().contains('dco_captain')).length, 1, 'with the captain')
ours().forEach(die); second(); ok(!state().cur && state().done.press, 'the troop is beaten'); world.limit = 0
// blocks: placed at the right place, then kept by the town
const put = (id, x, y, z) => { world.blocks[x + ',' + y + ',' + z] = id
  world.on['block.placed'].forEach(fn => fn({ server: server, player: owner, block: { id: id, x: x, y: y, z: z, pos: pos(x, y, z) } })) }
let cancelled = 0
const hit = (id, x, y, z) => { cancelled = 0
  world.on['block.broken'].forEach(fn => fn({ server: server, player: owner, cancel: () => { cancelled++ }, block: { id: id, x: x, y: y, z: z, pos: pos(x, y, z), set: b => { world.blocks[x + ',' + y + ',' + z] = b } } })); return cancelled }
hear('prowler'); call('councilChoose', server, owner, 'lamps')
put('dune:glowglobe', 0, 64, 50); put('dune:glowglobe', 2, 64, 50); eq(state().cur.work.list[0].at.length, 1, 'too close to the first')
eq(hit('dune:glowglobe', 0, 64, 50), 0, 'free to take back before the end'); eq(state().cur.work.list[0].at.length, 0, 'struck off')
for (let i = 0; i < 6; i++) put('dune:glowglobe', i * 10, 64, 50)
second(); ok(!state().cur && state().done.prowler, 'the streets are lit')
eq(hit('dune:glowglobe', 10, 64, 50), 1, 'the first blow warns'); eq(world.blocks['10,64,50'], 'dune:glowglobe', 'and changes nothing')
boot(); eq(hit('dune:glowglobe', 10, 64, 50), 1, 'known after a restart'); eq(hit('dune:glowglobe', 10, 64, 50), 1, 'the second one'); eq(world.blocks['10,64,50'], 'minecraft:air', 'breaks it for nothing')
eq(hit('dune:glowglobe', 10, 64, 50), 0, 'a new block there is free')
eq(hit('dune:glowglobe', 500, 64, 50), 0, 'other lamps are free')
ok(call('councilTimes', server, owner) > 0, 'times of the new works')

// ---------- a work dropped halfway ----------
// what was handed over comes back to the manager who drops it, once
online = [owner]; call('councilOperator', server, owner, 'reset')
const handOver = () => { hear('water'); call('councilChoose', server, owner, 'ration'); if (state().cur.card !== 'well') call('councilChoose', server, owner, 'pardon')
  eq(state().cur.work.type, 'give', 'goods are asked'); owner.bag['dune:literjon'] = 2; stand(owner, of('townhall')[0]); call('councilGive', server, owner)
  eq(state().cur.work.have, 2, 'two handed over'); owner.got.length = 0 }
const back = () => owner.got.filter(i => i.id === 'dune:literjon').reduce((n, i) => n + i.n, 0)
handOver(); call('councilStop', server, owner); eq(back(), 2, 'set aside: the goods come back')
call('councilStop', server, owner); eq(back(), 2, 'only once')
handOver(); call('councilBack', server, owner); eq(back(), 2, 'chosen again: the goods come back')
call('councilStop', server, owner); eq(back(), 2, 'not a second time')
owner.got.length = 0; call('councilRefund', owner, { type: 'give', item: 'dune:solari', n: 90, have: 40 })
eq(owner.got.map(i => i.n).join(), '16,16,8', 'never more than a stack at a time')
// soldiers in ground that was not loaded when their fight ended do not come back with it
const joins = tags => { let gone = false; world.on['entity.spawned'][0]({ server: server, entity: { getTags: () => ({ contains: t => tags.indexOf(t) >= 0 }) }, cancel: () => { gone = true } }); return !gone }
const session = vm.runInContext('COUNCIL_SESSION', G), town = vm.runInContext('councilTag', G)(colony)
ok(!joins(['dco', session, town]), 'the fight is over: the straggler goes')
ok(joins(['dune_front']), 'soldiers of others are left alone')
hear('press'); call('councilChoose', server, owner, 'ambush')
ok(joins(['dco', session, town]), 'the band of a fight under way comes'); ok(!joins(['dco', 'dcos1', town]), 'not the one of a former session')
eq(world.on['entity.spawned'].length, new Set([].concat(...Object.keys(E.FOES).map(f => E.FOES[f].troops))).size, 'every kind of soldier is watched')

// ---------- one pay, whatever the team ----------
{
  world.members = ['owner', 'mate']; world.team = 'team-a'
  online = [owner]; call('councilOperator', server, owner, 'reset')
  // from the start of the water to its first card settled
  let x = 40
  const play = () => { world.blocks = {}; hear('water'); call('councilChoose', server, owner, 'windtraps'); for (let i = 0; i < 3; i++) place(owner, 'dune:windtrap', x++); second() }
  const reps = () => world.reps.length, gifts = () => owner.got.filter(i => i.id === 'dune:literjon').length
  const r0 = reps(); owner.got.length = 0
  play(); eq(reps(), r0 + 1, 'the first team is paid'); eq(gifts(), 1, 'and has the gift')
  call('councilStop', server, owner); world.team = 'team-b'; world.members = ['owner']
  play(); eq(reps(), r0 + 1, 'a new team is paid again'); eq(gifts(), 1, 'the gift of the house comes twice')
  call('councilStop', server, owner)
  // the mate, paid with the first team, founds a colony: nothing the second time
  world.team = 'team-c'; world.members = ['mate']; world.owner = 'mate'
  const other = () => JSON.parse(world.data.dune_council).colonies[facts.dim + '#4']
  world.colony = 4
  stand(owner, { x: 5, y: 64, z: 100 }); call('councilHear', server, owner, 'water'); stand(owner, of('residence')[0]); second()
  call('councilChoose', server, owner, 'windtraps'); for (let i = 0; i < 3; i++) place(owner, 'dune:windtrap', x++); second()
  eq(other().cur.card, 'well', 'the second colony plays its matter'); eq(reps(), r0 + 1, 'a member who left is paid again elsewhere')
  // somebody who never was in it is paid
  call('councilStop', server, owner); world.team = 'team-d'; world.members = ['new']; world.owner = 'new'; world.colony = 5
  stand(owner, { x: 5, y: 64, z: 100 }); call('councilHear', server, owner, 'water'); stand(owner, of('residence')[0]); second()
  call('councilChoose', server, owner, 'windtraps'); for (let i = 0; i < 3; i++) place(owner, 'dune:windtrap', x++); second()
  eq(reps(), r0 + 2, 'another colony of other people is paid')
  world.team = null; world.owner = null; world.colony = null
}

console.log('test_council: ' + checks + ' checks passed, ' + paths + ' paths')
