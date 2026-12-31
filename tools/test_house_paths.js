// The path of each House (docs/HOUSE_PATHS.md): the book, the texts, the rules, then the game on a false server.
// node tools/test_house_paths.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const ROOT = path.join(__dirname, '..'), SCRIPTS = path.join(ROOT, 'server/kubejs/server_scripts')
const read = f => fs.readFileSync(path.join(SCRIPTS, f), 'utf8')
const HOUSES = ['fremen', 'atreides', 'harkonnen', 'corrino', 'smugglers', 'bene_gesserit']
const PARTS = ['town', 'army', 'make']

const c = vm.createContext({})
vm.runInContext(read('dune_paths_engine.js') + ';this.R = { PATHS, PATH_ENDS, PATH_OPS, pathAct, pathTown, pathForce, pathMake, pathEnd, pathBest, pathDeed, pathDeeds, pathMade }', c)
const R = c.R, same = (a, b, why) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), why)
vm.runInContext(/const STORY_TASKS = \{[\s\S]*?\n\}\n/.exec(read('dune_story.js'))[0] + ';this.T = STORY_TASKS', c)

// ---------- every House has its three acts and its own ending ----------
same(Object.keys(R.PATHS), HOUSES)
same(Object.keys(R.PATH_ENDS), HOUSES)
HOUSES.forEach(h => {
  assert.strictEqual(R.PATHS[h].length, 3, h + ': three acts')
  R.PATHS[h].forEach((act, i) => {
    assert(act.town.hall >= 2 && act.town.folk >= 8 && act.town.hut.length == 2, h + ' ' + i + ': a town')
    assert(act.force.men >= 2 && Object.keys(act.make).length, h + ' ' + i + ': a force and machines')
    if (i) {
      const last = R.PATHS[h][i - 1]
      assert(act.town.hall > last.town.hall && act.town.folk > last.town.folk && act.force.men > last.force.men, h + ' ' + i + ': harder than the act before')
      assert(Object.keys(act.force).length > 1, h + ' ' + i + ': more than guards')
    }
  })
})
assert.strictEqual(new Set(HOUSES.map(h => JSON.stringify(R.PATH_ENDS[h]))).size, 6, 'six endings, none a copy')
assert.strictEqual(new Set(HOUSES.map(h => JSON.stringify(R.PATHS[h].map(a => a.make)))).size, 6)
assert.strictEqual(new Set(HOUSES.map(h => JSON.stringify(R.PATHS[h].map(a => a.town.hut)))).size, 6)

// ---------- the book ----------
const LOCALES = fs.readdirSync(path.join(ROOT, 'tools/quest_text')).map(f => f.slice(0, -5))
assert.strictEqual(LOCALES.length, 11)
const TEXT = {}, LANG = {}
LOCALES.forEach(l => {
  TEXT[l] = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/quest_text', l + '.json'), 'utf8'))
  LANG[l] = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/kubejs/assets/dune/lang', l + '.json'), 'utf8'))
})
const chapters = path.join(ROOT, 'server/config/ftbquests/quests/chapters')
const numbers = t => (t.match(/\d+/g) || []).map(Number).sort((a, b) => a - b)
HOUSES.forEach(h => {
  const book = fs.readFileSync(path.join(chapters, 'cf_' + h + '.snbt'), 'utf8')
  R.PATHS[h].forEach((act, i) => PARTS.forEach(part => {
    const key = 'p' + (i + 1) + '_' + part, id = c.T[h][key]
    assert(id && book.indexOf('"' + id + '"') >= 0, h + '/' + key + ': the script completes a task that is in the book')
    // the numbers the player reads are those the game checks
    const want = part == 'town' ? [act.town.hall, act.town.folk, act.town.hut[1]] : part == 'army' ? Object.keys(act.force).map(k => act.force[k]) :
      Object.keys(act.make).map(k => act.make[k])
    LOCALES.forEach(l => {
      const t = TEXT[l]['cf_' + h + '/' + key]
      assert(t && t[0], l + ' ' + h + '/' + key)
      const line = [].concat(t[1]).pop()
      same(numbers(line), want.sort((a, b) => a - b), l + ' ' + h + '/' + key + ': ' + line)
    })
  }))
  assert(c.T[h].last && c.T[h].war_aim)
  LOCALES.forEach(l => {
    assert.strictEqual(TEXT[l]['cf_' + h + '/war_aim'][1].length, 2, l + ' ' + h + ': the ending says what it needs')
    assert(LANG[l]['dune.path.end.' + h], l + ' ' + h + ': an epilogue')
  })
})
;['last', 'war_aim', 'war_first', 'war_trusted'].forEach(q => LOCALES.forEach(l =>
  assert.strictEqual(new Set(HOUSES.map(h => TEXT[l]['cf_' + h + '/' + q][0])).size, 6, l + ' ' + q + ': a title for each House')))

// ---------- rules ----------
const town = o => Object.assign({ hall: 0, folk: 0, huts: {}, jobs: {}, guards: 0, happy: 0 }, o)
const has = done => k => done.indexOf(k) >= 0
same([R.pathAct(has([])), R.pathAct(has(['p1_town', 'p1_army'])), R.pathAct(has(['p1_town', 'p1_army', 'p1_make'])), R.pathAct(() => true)], [0, 0, 1, 3])
// a town that has everything passes, and each thing taken away closes the step
const none = { squads: 0, ops: 0, runs: 0, sisters: 0 }, all = { squads: 9, ops: 9, runs: 9, sisters: 9 }
HOUSES.forEach(h => R.PATHS[h].forEach((act, i) => {
  const full = () => town({ folk: act.town.folk, huts: { townhall: act.town.hall, [act.town.hut[0]]: act.town.hut[1], barracks: act.force.barracks || 0 }, guards: act.force.men })
  same(R.pathTown(act.town, full()), [])
  ;['townhall', act.town.hut[0]].forEach(k => { const f = full(); f.huts[k]--; assert(R.pathTown(act.town, f).length, h + i + k) })
  same(R.pathForce(h, act.force, full(), all, false), [])
  const weak = full(); weak.guards--
  assert(R.pathForce(h, act.force, weak, all, false).length)
  if (i) assert(R.pathForce(h, act.force, full(), none, false).length, 'an army is also what it did')
  same(R.pathMake(act.make, act.make), [])
  Object.keys(act.make).forEach(k => assert(R.pathMake(act.make, Object.assign({}, act.make, { [k]: act.make[k] - 1 })).length, h + i + k))
}))
assert(R.pathForce('smugglers', { men: 2 }, town({ jobs: { deliveryman: 2 } }), none).length == 0, 'couriers are of the crew')
assert(R.pathForce('atreides', { men: 2 }, town({ jobs: { deliveryman: 2 } }), none).length == 1, 'but no soldiers')
assert(R.pathForce('bene_gesserit', { men: 2 }, town({ jobs: { teacher: 1, student: 1 } }), none).length == 0)
same(R.pathForce('atreides', { men: 0, ops: 2 }, town({}), none, true), [], 'the front closed by the operator blocks nobody')
same(R.pathBest([], () => []), [['colony', 0, 1, '']], 'no colony, no step')
assert.strictEqual(R.pathBest([1, 2], n => n == 1 ? [1, 2] : [1]).length, 1)
const book = {}
R.pathDeed(book, 'a', 'ops', 4); R.pathDeed(book, 'b', 'ops', 4); R.pathDeed(book, 'b', 'ops', 5); R.pathDeed(book, 'a', 'squads', 1); R.pathDeed(book, 'b', 'squads', 1)
same(R.pathDeeds(book, ['a', 'b', 'nobody']), { squads: 2, runs: 0, sisters: 0, ops: 2 }, 'one operation won by two friends is one')
same(R.pathDeeds(book, ['a']).ops, 1)
for (let i = 0; i < 40; i++) R.pathDeed(book, 'a', 'ops', 100 + i)
assert.strictEqual(book.a.ops.length, R.PATH_OPS)

// ---------- the game ----------
function game() {
  const w = { data: {}, colonies: [], team: null, blocks: [], reads: 0, scans: 0, bad: [], on: {}, st: { agents: {} }, later: [], players: [] }
  const bag = d => ({ getInt: k => d[k] || 0, putInt: (k, v) => { d[k] = v }, getBoolean: k => !!d[k], putBoolean: (k, v) => { d[k] = v }, getString: k => d[k] || '', putString: (k, v) => { d[k] = v } })
  const list = a => ({ forEach: f => a.forEach(f), size: () => a.length })
  const colony = x => ({
    getID: () => x.id, getDimension: () => ({ location: () => 'dune:arrakis' }), getOverallHappiness: () => x.happy || 5,
    getPermissions: () => ({ getOwner: () => x.owner, getRank: () => ({ isColonyManager: () => false }) }),
    getServerBuildingManager: () => ({ getBuildings: () => ({ values: () => { w.reads++; return list(Object.keys(x.huts).map(k => ({ getBuildingLevel: () => x.huts[k], getBuildingType: () => ({ getRegistryName: () => ({ getPath: () => k }) }) }))) } }) }),
    getCitizenManager: () => ({ getCurrentCitizenCount: () => x.folk, getCitizens: () => list(Array(x.guards || 0).fill('knight').concat(x.jobs || [], [null]).map(j => ({
      getJob: () => j && { isGuard: () => j == 'knight', getJobRegistryEntry: () => ({ getKey: () => ({ getPath: () => j }) }) } }))) }),
    isCoordInColony: (l, pos) => Math.abs(pos.getX() - x.x) < 64
  })
  const level = { getBlock: (x) => ({ id: w.blocks[x - 1000].id }), getChunkSource: () => ({ getChunkNow: (cx, cz) => {
    w.scans++
    return cx == 1000 >> 4 && cz == 0 ? { getBlockEntities: () => ({ forEach: f => w.blocks.forEach((b, i) => f({ getX: () => 1000 + i, getY: () => 64, getZ: () => 0 }, b.train === undefined ? { getSpeed: () => b.speed } : { getStation: () => ({ getPresentTrain: () => b.train }) })) }) } : null } }) }
  const ctx = vm.createContext({
    Java: { loadClass: n => /IColonyManager/.test(n) ? { getInstance: () => ({ getAllColonies: () => list(w.colonies.map(colony)), getColonyByPosFromWorld: (l, pos) => { const f = w.colonies.find(x => Math.abs(pos.x - x.x) < 64); return f ? colony(f) : null } }) } :
      { api: () => ({ isManagerLoaded: () => true, getManager: () => ({ getTeamForPlayerID: id => ({ isPresent: () => !!w.team && w.team.indexOf(id) >= 0, get: () => ({ getMembers: () => list(w.team) }) }) }) }) } },
    console: { error: t => w.bad.push(t) }, ServerEvents: { tick: f => { w.on.tick = f } }, ItemEvents: { entityInteracted: f => { w.on.talk = f } },
    TR: function (k) { return { key: k, args: [].slice.call(arguments, 1), color() { return this } } }, Item: { of: id => ({ getHoverName: () => id }) },
    Text: { of: () => ({ append: t => ({ color: () => t }) }) }, WAR_KEYS: HOUSES,
    joueurs: () => w.players, getFaction: p => p.house, getRep: (p, h) => (p.rep || {})[h] || 0, storyWebs: p => !!p.webs, warGet: () => w.st, musicMoment() {}, sietchSays: (p, who, t) => p.tell(t),
    frontJson: (s, k, e) => w.data[k] ? JSON.parse(w.data[k]) : e, frontKeep: (s, k, v) => { w.data[k] = JSON.stringify(v) },
    storyWon: (p, k) => !!p.d['story_' + p.house + '_' + k], storyStep: (s, p, k) => { p.d['story_' + p.house + '_' + k] = true; p.steps.push(k) }
  })
  ;['dune_paths.js', 'dune_paths_engine.js'].forEach(f => vm.runInContext(read(f), ctx, { filename: f }))
  vm.runInContext(';this.g = { pathReady, pathHonour, pathNote }', ctx)
  const s = { tickCount: 0, persistentData: bag(w.data), players: list(w.players), scheduleInTicks: (n, f) => f() }
  return {
    w, s, g: ctx.g,
    player(name, house, x) {
      const d = {}, p = { uuid: name, username: name, house, x: x === undefined ? 1000 : x, y: 64, z: 0, d, steps: [], told: [], persistentData: bag(d), level, blockPosition() { return { x: this.x } }, tell(t) { this.told.push(t.key) }, isCrouching: () => false }
      w.players.push(p); return p
    },
    run(sec) { for (let i = 0; i < sec * 20; i++) { s.tickCount++; w.on.tick({ server: s }) } }
  }
}
const spin = (make, out) => { Object.keys(make).forEach(k => { for (let i = 0; i < make[k]; i++) out.push(k == 'train' ? { id: 'create:track_station', train: {} } : { id: k.indexOf(':') < 0 ? 'create:' + k : k, speed: 32 }) }); return out }

// alone, each House goes from the oath to its ending with its citizens, its soldiers and its machines
HOUSES.forEach(h => {
  const G = game(), p = G.player('p0', h), home = { id: 1, x: 1000, owner: 'p0', huts: {}, folk: 0, guards: 0, jobs: [] }
  G.run(12); same(p.steps, [], h + ': nothing without a colony')
  G.w.colonies.push(home)
  R.PATHS[h].forEach((act, i) => {
    assert(!G.g.pathReady(p), h + ': the last act is closed in act ' + (i + 1))
    Object.assign(home.huts, { townhall: act.town.hall, [act.town.hut[0]]: act.town.hut[1], barracks: act.force.barracks || 0 })
    home.folk = act.town.folk; home.guards = act.force.men
    ;['squads', 'runs', 'sisters'].forEach(k => { if (act.force[k]) G.g.pathNote(G.s, 'p0', k, act.force[k]) })
    for (let n = 0; n < (act.force.ops || 0); n++) G.g.pathNote(G.s, 'p0', 'ops', n)
    G.w.blocks = spin(act.make, []).map(b => Object.assign(b, b.train ? { train: null } : { speed: 0 }))
    G.run(60)
    same(p.steps.slice(-2), ['p' + (i + 1) + '_town', 'p' + (i + 1) + '_army'], h + ': machines that stand still do nothing')
    G.w.blocks = spin(act.make, [])
    G.run(60)
    assert.strictEqual(p.steps[p.steps.length - 1], 'p' + (i + 1) + '_make', h)
  })
  assert(G.g.pathReady(p), h + ': the last act opens')
  G.g.pathHonour(G.s, p)
  p.d['story_' + h + '_last'] = true
  Object.assign(home, { guards: 1, jobs: [], happy: 3 }); G.run(12)
  assert(p.steps.indexOf('war_aim') < 0, h + ': the triumph alone is not the ending')
  Object.assign(home, { guards: 12, jobs: Array(4).fill('farmer').concat(Array(3).fill('deliveryman')), happy: 8 })
  home.huts.barracks = 2; p.rep = { fremen: 30, corrino: 20, smugglers: 20, atreides: 20 }; p.webs = true
  G.w.st.agents = { fremen: 1, corrino: 1, atreides: 1 }
  G.run(12)
  assert.strictEqual(p.steps[p.steps.length - 1], 'war_aim', h)
  assert.strictEqual(p.told[p.told.length - 1], 'path.end.' + h)
  same(G.w.bad, [])
})

// a team: the town, the squads and the machines of one count for the other, even away or later
{
  const G = game(), act = R.PATHS.atreides[0], a = G.player('a', 'atreides'), b = G.player('b', 'atreides', 90000), x = G.player('x', 'harkonnen', 90000)
  G.w.colonies.push({ id: 1, x: 1000, owner: 'a', huts: { townhall: 2, cook: 2 }, folk: 8, guards: 2 })
  G.w.blocks = spin(act.make, [])
  G.run(60)
  assert.strictEqual(a.steps.length, 3); same(b.steps, [], 'not yet of the team')
  G.w.team = ['a', 'b']; G.run(12)
  same(b.steps, ['p1_town', 'p1_army', 'p1_make'])
  same(x.steps, [], 'another House has other steps')
}
// a machine that only starts and stops is no machine at work
{
  const G = game(), a = G.player('a', 'fremen')
  G.w.colonies.push({ id: 1, x: 1000, owner: 'a', huts: {}, folk: 0 })
  for (let i = 0; i < 12; i++) { G.w.blocks = i % 2 ? spin(R.PATHS.fremen[0].make, []) : []; G.run(9) }
  same(a.steps, [])
}
// games begun before: whoever was called to the last act, or won, loses nothing
;['act_called_corrino', 'story_corrino_last', 'story_corrino_war_aim'].forEach(flag => {
  const G = game(), p = G.player('old', 'corrino')
  p.d[flag] = true
  assert(G.g.pathReady(p), flag)
  G.g.pathHonour(G.s, p)
  same(p.steps, ['war_aim'])
})
// the guide of the House tells what is missing, not at every click
{
  const G = game(), p = G.player('a', 'fremen'), talk = who => G.w.on.talk({ player: p, server: G.s, hand: 'MAIN_HAND', target: { type: 'easy_npc:humanoid', tags: { contains: t => t == 'dune_npc_' + who } } })
  G.run(1); talk('harkonnen_officer'); same(p.told, [])
  talk('fremen_naib'); assert.strictEqual(p.told[0], 'path.ask'); assert(p.told.indexOf('path.need.colony') > 0 && p.told.indexOf('path.need.turn') > 0)
  const n = p.told.length; talk('fremen_naib'); assert.strictEqual(p.told.length, n)
  p.told.forEach(k => LOCALES.forEach(l => assert(LANG[l]['dune.' + k], l + ' ' + k)))
}
// the cost: eight friends, one colony, a minute
{
  const G = game(); G.w.team = Array.from({ length: 8 }, (_, i) => 'p' + i)
  G.w.team.forEach(n => G.player(n, 'fremen'))
  G.w.colonies.push({ id: 1, x: 1000, owner: 'p0', huts: {}, folk: 0 })
  G.run(60)
  assert(G.w.reads <= 6, 'one reading of the colony for the team every ten seconds: ' + G.w.reads)
  assert(G.w.scans <= 60 * 25, 'at most 25 chunks a second: ' + G.w.scans)
  same(G.w.bad, [])
}

// ---------- the hooks ----------
;[['dune_acts.js', /storyWon\(p, 'war_trusted'\) &&\n[^\n]*pathReady\(p\)/], ['dune_war.js', /pathHonour\(s, p\)/], ['dune_war.js', /kind == 'sister'[^\n]*pathNote\(s, p\.uuid, 'sisters', 1\)/],
  ['dune_company.js', /pathNote\(s, p\.uuid, 'squads', 1\)/], ['dune_front.js', /pathNote\(s, p\.uuid, 'ops', f\.id\)/], ['dune_smugglers.js', /pathNote\(server, p\.uuid, 'runs', 1\)/]]
  .forEach(x => assert(x[1].test(read(x[0])), x[0] + ': ' + x[1]))
// ---------- the lots that are still closed ----------
// No step and no quest may wait for a lot nobody can enter (register: dune_lots_engine.js, once it is there)
if (fs.existsSync(path.join(SCRIPTS, 'dune_lots_engine.js'))) {
  const l = vm.createContext({})
  vm.runInContext(read('dune_lots_engine.js') + ';this.L = LOTS', l)
  const closed = l.L.filter(x => !x.open), files = fs.readdirSync(SCRIPTS).filter(f => f.endsWith('.js') && !/^dune_lots/.test(f)).map(f => [f, read(f)])
  // every lot may be open: what must be there is the register itself
  assert(l.L.length > 60)
  closed.forEach(lot => files.filter(f => f[0].startsWith('dune_' + lot.id) || f[1].indexOf("'" + (lot.key || lot.doc) + "'") >= 0).forEach(f =>
    assert(!/pathNote\(|storyStep\(|duneQuestMark\(|ftbquests change_progress/.test(f[1]), f[0] + ' completes a quest, but the lot ' + lot.id + ' is closed')))
}
console.log('house paths: ok (6 Houses, 3 acts, a town, an army and machines in each, 6 endings)')
