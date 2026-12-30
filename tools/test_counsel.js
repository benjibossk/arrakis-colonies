// The counsellor of the House (dune_counsel.js): one next step for each player, the subjects by theme, one person per place;
// and the news of the war, which must never open a window by itself. node tools/test_counsel.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts'), LANGS = path.join(__dirname, '../server/kubejs/assets/dune/lang')
const read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const { commands } = require('./command_tree.js')
let checks = 0
const ok = (cond, what) => { assert.ok(cond, what); checks++ }
const eq = (a, b, what) => { assert.strictEqual(a, b, what + ': ' + a + ' != ' + b); checks++ }
const src = read('dune_counsel.js')

// ---------- every name it borrows exists (a wrong one is swallowed by cslTry and only hides a button) ----------
const everything = fs.readdirSync(DIR).filter(f => f.endsWith('.js')).map(read).join('\n')
const code = src.replace(/\/\/.*$/gm, '').replace(/`(?:[^`$]|\$(?!\{))*`/g, "''").replace(/'[^'\n]*'/g, "''")
const borrowed = [...new Set([...code.matchAll(/(?<![.\w])([A-Za-z_]\w+)\(/g)].map(m => m[1]))]
  .filter(n => !/^(if|for|while|return|catch|function|String|Object|JSON|Math)$/.test(n))
borrowed.forEach(n => ok(new RegExp(`(function|const|let|class) ${n}\\b`).test(everything) || new RegExp(`(\\(|, )${n}(,|\\)| =>)|\\b${n} =>`).test(src), 'dune_counsel.js calls an unknown function: ' + n))

// ---------- a small false server ----------
const said = []
const T = (key, args) => ({ key, args, color() { return this }, append(o) { this.key += '|' + (o.key || o); return this } })
let state, handlers, server
function boot() {
  state = { faction: 'fremen', home: '', battle: false, mission: false, suit: true, huts: null, travel: true, council: true, today: 'done', front: false }
  handlers = {}
  const W = { entities: [], solid: () => false }
  server = {
    W, tickCount: 37, players: [], lost: 0,
    getLevel: dim => server.level,
    scheduleInTicks: (n, fn) => fn(),
    runCommandSilent(line) {
      const at = line.match(/positioned (\S+) (\S+) (\S+) run (.*)$/), pos = at.slice(1, 4).map(Number), c = at[4]
      let m = c.match(/^easy_npc preset import .*\/(\w+)\.npc\.snbt/)
      if (m) { if (!server.refuse) W.entities.push(body(pos, ['dune_npc_' + m[1]])); return }
      m = c.match(/^tag @e\[(.*)\] (add|remove) (\S+)$/)
      if (m) { pick(m[1], pos).forEach(en => m[2] == 'add' ? en.set.add(m[3]) : en.set.delete(m[3])); return }
      m = c.match(/^data merge entity @e\[(.*?)\] \{CustomName:'(.*)'\}$/)
      assert.ok(m, 'unknown command: ' + c)
      pick(m[1], pos).forEach(en => { en.name = JSON.parse(m[2]) })
    }
  }
  const pick = (sel, pos) => {
    const tags = [...sel.matchAll(/(?<!\w)tag=(!?)(\w+)/g)], far = Number(sel.match(/distance=\.\.(\d+)/)[1])
    return W.entities.filter(en => Math.hypot(en.x - pos[0], en.z - pos[2]) <= far && tags.every(t => en.set.has(t[2]) == !t[1])).slice(0, 1)
  }
  const body = (pos, tags) => {
    const en = { x: pos[0], y: pos[1], z: pos[2], set: new Set(tags), type: 'easy_npc:humanoid', alive: true, level: null }
    en.tags = { contains: t => en.set.has(t) }
    en.getTags = () => en.tags
    en.isAlive = () => en.alive
    en.isRemoved = () => !en.alive
    en.discard = () => { en.alive = false; W.entities = W.entities.filter(o => o !== en) }
    en.level = server.level
    return en
  }
  server.scans = 0
  server.level = { isLoaded: () => true, getEntities: () => { server.scans++; return W.entities.slice() }, getBlock: () => ({ blockState: { blocksMotion: () => W.solid() } }) }
  const colony = { getCenter: () => ({ getX: () => 0, getZ: () => 0 }), getDimension: () => ({ location: () => 'dune:arrakis' }), getID: () => 1, getPermissions: () => ({ getOwner: () => 'u-Ana' }) }
  const ctx = vm.createContext({
    console: { error: m => said.push({ error: m }), info() {} },
    Text: { translate: k => T(k), of: k => T(k) }, TR: (k, ...a) => T(k, a),
    ServerEvents: { commandRegistry() {}, tick: fn => { handlers.tick = fn } },
    EntityEvents: { spawned: (t, fn) => { handlers.spawned = fn } }, ItemEvents: { entityInteracted: fn => { handlers.talk = fn } },
    dvButton: (key, colour, command) => ({ key, colour, command }), dvTellraw: (s, p, parts) => parts.forEach(b => b.command && p.buttons.push(b)),
    getFaction: p => p.faction === undefined ? state.faction : p.faction, homePlanet: () => state.home, battleMem: { run: null }, opsLoad: () => ({ run: 1 }), opsLive: () => state.mission, opsName: () => 'X', opsWhere: () => T('where'),
    dvQuestDone: () => state.suit, DV_ACT_ONE: '', councilMine: () => state.huts ? colony : null, councilAll: () => state.huts ? [colony] : [], councilRank: () => 1,
    councilFacts: () => ({ dim: 'dune:arrakis', buildings: state.huts }), dvTravelOpen: () => state.travel, councilData: () => ({ colonies: {} }), councilKey: () => 'k', councilFresh: () => ({ cur: null }),
    councilNext: () => ({ why: state.council ? 'later' : '' }), councilCycle: () => 0, councilAge: () => 0, warGet: () => ({ orders: { fremen: {} } }), warToday: () => state.today, frontLive: () => state.front,
    pathMissing: () => ({ end: state.end, lines: state.lacks || [] }), pathList: (p, l) => l.forEach(x => p.tell(T(x))),
    joueurs: () => server.players, landAll: () => ({}), dvStored: () => null, duneOrigin: () => ({ x: 9000, y: 70, z: 9000 }), frontHigh: () => 64, LAND_DIM: 'dune:arrakis', FrontPos: function () {},
    dvSafe: (l, x, y, z) => y == 64, playerNamed: (s, n) => server.players.find(p => p.username == n), REP: { fremen: {}, harkonnen: {} }, getRep: () => 12, rankKey: (r, f) => 'rank.' + f + '.0', landsraadInfo: p => p.tell(T('reps')), defectOffers() {}, dvCount: () => 3
  })
  ctx.FIRST_COLONY = vm.runInNewContext(read('dune_first_colony.js').match(/const FIRST_COLONY = (\[[\s\S]*?\n\])/)[1])
  vm.runInContext(src + '\nthis.X = { cslStep, cslCard, cslPage, CSL_PAGES, CSL_COLOR, cslMem, cslPeople, cslTry }', ctx)
  ctx.X.ctx = ctx
  return ctx.X
}
const player = (name, faction) => {
  const p = { username: name, uuid: 'u-' + name, server, x: 3, y: 64, z: 3, level: { dimension: 'dune:arrakis' }, told: [], buttons: [], persistentData: { getInt: () => 7 } }
  if (faction !== undefined) p.faction = faction
  p.tell = t => p.told.push(t)
  server.players.push(p)
  return p
}

// ---------- the next step, in the order a player meets things ----------
let X = boot(), ana = player('Ana')
const step = () => X.cslStep(server, ana).key
const hut = (type, level) => ({ type, level, x: 0, y: 64, z: 0 })
state.faction = ''; eq(step(), 'oath', 'no House yet')
state.faction = 'fremen'; state.home = 'caladan'; eq(step(), 'home', 'still at home')
state.home = ''; state.suit = false; eq(step(), 'suit', 'first chapter')
state.suit = true; eq(step(), 'townhall_0', 'no colony')
state.huts = [hut('townhall', 0)]; eq(step(), 'builder_1', 'no builder')
state.huts.push(hut('builder', 0)); eq(step(), 'builder_1', 'builder placed, not built')
state.huts[1].level = 1; eq(step(), 'residence_1', 'no residence')
state.huts.push(hut('residence', 1)); eq(step(), 'cook_1', 'no restaurant')
state.huts.push(hut('cook', 1)); eq(step(), 'guardtower_1', 'no guard')
state.huts.push(hut('guardtower', 1)); eq(step(), 'townhall_2', 'town hall too small')
state.huts[0].level = 2; state.travel = false; eq(step(), 'spice', 'no passage yet')
state.travel = true; state.council = false; eq(step(), 'council', 'the council waits')
state.council = true; state.today = ''; eq(step(), 'order', 'order of the day unread')
state.today = 'done'; state.front = true; eq(step(), 'front', 'front open')
state.front = false; eq(step(), 'mission', 'nothing presses')
state.lacks = ['guards']; eq(X.cslStep(server, ana).say, 'path.ask', 'the act of the House lacks something')
X.cslCard(server, ana); ok(ana.told.some(t => t.key == 'path.ask') && ana.told.some(t => t.key == 'guards'), 'the counsellor says what is missing')
state.end = true; eq(X.cslStep(server, ana).say, 'path.ask_end', 'the ending lacks something')
state.lacks = []; state.end = false; ana.told.length = 0; ana.buttons.length = 0
state.mission = true; eq(step(), 'mission_run', 'a mission runs')
X.ctx.battleMem.run = {}; eq(step(), 'battle', 'a battle comes before all')

// ---------- the card, the pages, the purse ----------
X = boot(); ana = player('Ana')
X.cslCard(server, ana)
eq(ana.told.filter(t => /^csl\.step\./.test(t.key)).length, 1, 'a single next step')
eq(ana.buttons.filter(b => /^csl\.page/.test(b.key)).length, Object.keys(X.CSL_COLOR).length, 'one button for each subject')
const run = new Set(commands.filter(c => c.x !== false && !c.op).map(c => c.c))
const used = []
Object.keys(X.CSL_PAGES).forEach(k => {
  ok(X.CSL_COLOR[k], 'no colour for the page ' + k)
  X.CSL_PAGES[k].forEach(r => { used.push(r[1]); ok(run.has(r[0]), 'the counsellor sends to a command that does not run alone, or is kept for operators: ' + r[0]) })
})
ok([...src.matchAll(/'\/(dune_[^']+)'/g)].every(m => run.has(m[1].trim()) || m[1].endsWith(' ')), 'a step sends to an unknown command')
Object.keys(X.CSL_COLOR).forEach(k => {
  ana.buttons.length = 0
  X.cslPage(server, ana, k)
  ok(ana.buttons.some(b => b.key == 'csl.back'), 'no way back from ' + k)
})
// a system still closed is not offered
const shut = Object.keys(X.CSL_PAGES).map(k => [k, X.CSL_PAGES[k].find(r => r[3])]).find(e => e[1])
if (shut) {
  const row = shut[1]
  row[3] = () => false; ana.buttons.length = 0; X.cslPage(server, ana, shut[0]); ok(!ana.buttons.some(b => b.key == row[1]), 'a closed system is offered')
  row[3] = () => true; ana.buttons.length = 0; X.cslPage(server, ana, shut[0]); ok(ana.buttons.some(b => b.key == row[1]), 'an open system is hidden')
}
ana.told.length = 0; X.cslPage(server, ana, 'purse')
ok(ana.told.some(t => t.key == 'csl.purse' && t.args.length == 3) && ana.told.some(t => t.key == 'reps') && ana.told.filter(t => t.key == 'csl.rep').length == 2, 'purse and reputations on one page')

// ---------- the texts ----------
const keys = ['entity.dune.npc_counsellor'].concat(['ask', 'back', 'hello', 'purse', 'reach', 'lands'].map(k => 'dune.csl.' + k),
  Object.keys(X.CSL_COLOR).flatMap(k => ['dune.csl.say.' + k, 'dune.csl.page.' + k]), used.map(k => 'dune.' + k),
  [...src.matchAll(/key: '(\w+)'/g)].map(m => 'dune.csl.step.' + m[1]), X.ctx.FIRST_COLONY.map(q => `dune.csl.step.${q.hut}_${q.level}`), [...src.matchAll(/'(csl\.go\.\w+)'/g)].map(m => 'dune.' + m[1]))
fs.readdirSync(LANGS).forEach(f => {
  const lang = JSON.parse(fs.readFileSync(path.join(LANGS, f), 'utf8'))
  keys.forEach(k => ok(lang[k], f + ': missing ' + k))
  Object.values(X.CSL_PAGES).forEach(g => g.forEach(r => ok(!/%/.test(lang['dune.' + r[1]] || ''), f + ': the button of ' + r[0] + ' shows a text with holes')))
})

// ---------- one person per place ----------
X = boot(); state.huts = [hut('townhall', 1)]; ana = player('Ana'); const bob = player('Bob', 'harkonnen')
const folk = () => server.W.entities.length
const round = () => { server.tickCount += 100; handlers.tick({ server }) }
round(); eq(folk(), 1, 'someone stands by the town hall')
const who = server.W.entities[0]
eq(who.name.insertion, 'dune:pnj/fremennaib', 'the outfit of the House of the owner'); eq(who.name.translate, 'entity.dune.npc_counsellor', 'its name')
ok(who.set.has('dune_csl') && !who.set.has('dune_npc_fremen_naib'), 'not taken for the naib')
for (let i = 0; i < 20; i++) round()
eq(folk(), 1, 'never two'); eq(server.scans <= 2, true, 'the world is not read at every round')
who.discard(); round(); round(); eq(folk(), 1, 'comes back when gone')
server.W.entities.push(Object.assign(Object.create(server.W.entities[0]), {})); X.cslMem.folk = {}; round(); eq(folk(), 1, 'a double is removed')
server.players.forEach(p => { p.x = 5000 }); server.W.entities.length = 0; X.cslMem.folk = {}; for (let i = 0; i < 5; i++) round(); eq(folk(), 0, 'nothing runs far from the players')
server.players.forEach(p => { p.x = 3 }); server.refuse = true; X.cslMem.tries = {}; let before = server.scans; for (let i = 0; i < 24; i++) round()
ok(server.scans - before <= 7, 'a place that keeps losing them is not tried at every round: ' + (server.scans - before))
server.refuse = false; for (let i = 0; i < 14; i++) round(); eq(folk(), 1, 'and is served again later')
// two players talk to the same person: each gets their own answer
bob.faction = ''; ana.told.length = bob.told.length = 0
let stopped = 0
;[ana, bob].forEach(p => handlers.talk({ player: p, server, hand: 'MAIN_HAND', target: server.W.entities[0], cancel: () => stopped++ }))
eq(stopped, 2, 'the window of the NPC stays shut')
ok(ana.told.some(t => t.key == 'csl.step.builder_1') && bob.told.some(t => t.key == 'csl.step.oath'), 'each player gets their own step')
// the state of the other systems is not in this false server; their names were checked above
const errors = said.filter(l => l.error && !/ is not defined$/.test(l.error))
ok(!errors.length, 'an error was written: ' + JSON.stringify(errors[0]))

// ---------- news opens no window ----------
// dvTellraw, for real: while dvQuietly runs no button leaves
const voy = read('dune_voyages.js'), cut = name => { const i = voy.search(new RegExp(`^(function|const) ${name}\\b`, 'm')); assert.ok(i >= 0, name); return voy.slice(i, voy.indexOf('\n}', i) + 2) }
const sent = [], q = vm.createContext({ s: { runCommandSilent: l => sent.push(l), runCommand: l => sent.push(l) } })
vm.runInContext('const dvHush = { on: false }\n' + cut('dvQuietly') + '\n' + cut('dvTellraw') + '\nthis.Q = { dvQuietly, dvTellraw, dvHush }', q)
const button = { translate: 'dune.x', clickEvent: { action: 'run_command', value: '/dune_war' } }, talk = parts => q.Q.dvTellraw(q.s, { username: 'Ana' }, parts)
talk([button]); eq(sent.length, 1, 'a button asked for is sent')
q.Q.dvQuietly(() => { talk([{ translate: 'dune.news' }, ' ', button]); talk([button, ' ', button]); talk(['[', button, '] ', button]) })
eq(sent.length, 2, 'a line of buttons alone is not sent'); ok(!/clickEvent/.test(sent[1]) && /dune\.news/.test(sent[1]), 'the news itself is sent, without its button')
assert.throws(() => q.Q.dvQuietly(() => { throw new Error('x') })); eq(q.Q.dvHush.on, false, 'an error does not leave the buttons off')
// and those who speak without being asked go through it
const hushed = { 'dune_war.js': /dvQuietly\(\(\) => warDawn\(s\)\)/, 'dune_eras.js': /dvQuietly/, 'dune_quota.js': /dvQuietly/ }
Object.keys(hushed).forEach(f => ok(hushed[f].test(read(f)), f + ' tells its news with buttons: a window opens in the middle of the game'))
const body = (f, name) => { const t = read(f), i = t.indexOf('function ' + name + '('); assert.ok(i >= 0, name); return t.slice(i, t.indexOf('\n}', i)) }
ok(!/dvButton/.test(body('dune_front.js', 'frontAnnounce')) && !/dvButton/.test(body('dune_battle.js', 'battleMove')), 'the news of the front or of the battle carries a button')
;['dune_war.js', 'dune_council.js', 'dune_lands.js'].forEach(f => {
  const t = read(f)
  ;[...t.matchAll(/PlayerEvents\.loggedIn\(/g)].forEach(m => {
    let i = m.index + m[0].length - 1, d = 0, j = i
    do { d += t[j] == '(' ? 1 : t[j] == ')' ? -1 : 0; j++ } while (d)
    let body = t.slice(i, j).replace(/dvQuietly\(\(\) => \{[\s\S]*?\n    \}\)/g, '')
    ok(!/dvButton|warBoardButton|dvTellraw/.test(body), f + ': a button at login opens a window')
  })
})
console.log('test_counsel: ' + checks + ' checks')
