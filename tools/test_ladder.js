// The ladder of power: the rules (dune_ladder_engine.js) and the game side (dune_ladder.js) on a small false server.
// The climb, the title of a House, the posts, the claim to the throne, the way in and out of the challenge, the atomics.
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
const LANGS = path.join(__dirname, '../server/kubejs/assets/dune/lang')
const read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const ENGINE = 'dune_ladder_engine.js', GAME = 'dune_ladder.js', ATOMICS = 'dune_atomics.js', TITLES = 'dune_titles_engine.js'
const NAMES = 'LAD, LAD_TITLES, LAD_POSTS, LAD_HELD, LAD_FLAGS, ladTitle, ladNeeds, ladMissing, ladReady, ladRead, ladHolds, ladHead, ladMore, ladFacts, ladAll, ladState, ladBattle, ladChallenge, ladChallengeEnd, ladCourt, ladCard, atomicHead'

function boot(edit) {
  const w = { real: 1.9e12, time: 24000 * 10, players: [], colonies: [], ticks: [], commands: {}, led: {}, notes: [], errors: [] }
  const src = f => (edit && edit[f] ? edit[f](read(f)) : read(f))
  const store = () => {
    const d = {}
    return { d, getString: k => String(d[k] === undefined ? '' : d[k]), putString: (k, v) => { d[k] = String(v) }, getInt: k => Number(d[k] || 0), putInt: (k, v) => { d[k] = v },
      getBoolean: k => d[k] === true, putBoolean: (k, v) => { d[k] = v }, getCompound: k => d[k] || store(), put: (k, v) => { d[k] = v } }
  }
  const TR = (key, ...a) => { const m = { key, a }; m.color = c => { m.c = c; return m }; return m }
  const s = { persistentData: store(), tickCount: 0, overworld: () => ({ time: w.time }), scheduleInTicks: (n, f) => f(), runCommandSilent: () => {}, tell: m => w.notes.push(m) }
  s.persistentData.put('dune_oaths', store())
  // brigadier, flattened: 'dune_ladder post heir' -> its function
  const node = name => ({ name, kids: [], then(k) { this.kids.push(k); return this }, requires(f) { this.op = f; return this }, executes(f) { this.run = f; return this } })
  const flat = (n, at) => { const k = (at ? at + ' ' : '') + n.name; if (n.run) w.commands[k] = n; n.kids.forEach(x => { if (n.op && !x.op) x.op = n.op; flat(x, k) }) }
  const none = { commandRegistry() {}, tick() {}, loaded() {}, unloaded() {} }
  const ctx = vm.createContext({
    console: { error: m => w.errors.push(String(m)), log() {}, info() {}, warn() {} },
    Date: { now: () => w.real }, PlayerEvents: { loggedIn: f => { w.login = p => f({ server: s, player: p }) } },
    Java: { loadClass: () => ({ fromString: x => x }) },
    ServerEvents: Object.assign({}, none, { tick: f => w.ticks.push(f), commandRegistry: f => f({ commands: { literal: node, argument: n => node('<' + n + '>') }, arguments: { PLAYER: { create: () => 0, getResult: (c, k) => c[k] }, INTEGER: { create: () => 0, getResult: (c, k) => c[k] } }, register: r => flat(r, '') }) }),
    joueurs: () => w.players.filter(p => p.on), getFaction: p => p.house, playerNamed: (_, n) => w.players.filter(p => p.on && p.username == n)[0] || null,
    REP: { atreides: 1, harkonnen: 1, corrino: 1, fremen: 1, smugglers: 1 }, getRep: (p, h) => p.rep[h] || 0,
    longLoad: (d, k) => d.getString(k), longSave: (d, k, v) => d.putString(k, v), eraLoad: () => ({ era: w.era || 1 }),
    TR, TJ: key => key, TO: key => key, dvButton: (key, c, cmd) => ({ button: key, cmd }), dvTellraw: (_, p, parts) => parts.forEach(x => x.cmd && p.buttons.push(x.cmd)), dvPick: (_, p, list) => list.forEach(x => p.buttons.push(x[1])),
    dvGive: (_, p, id, n) => { p.bag[id] = (p.bag[id] || 0) + n }, dvCount: (p, id) => p.bag[id] || 0, dvTake: (p, id, n) => { p.bag[id] -= n },
    musicMoment() {}, playNote() {}, planTeam: p => p.team, councilAll: () => w.colonies, councilFacts: c => ({ buildings: [{ type: 'townhall', level: c.hall }, { type: 'house', level: 5 }] }),
    raidGuards: c => c.guards, storyWon: (p, q) => p.won.includes(q), rnkRead: p => ({ deeds: p.deeds }), vilLoad: () => ({}), vilEra: () => 1, vilLed: (_, team) => team.reduce((n, id) => n + (w.led[id] || 0), 0),
    gbOn: () => !!w.city, gbHolds: (_, id) => (w.caps || {})[id] || 0, spcCount: (_, p) => (w.towns || {})[p.uuid] || 0,
    opsLoad: () => ({ done: { emp_audience: !!w.audience } }), empEnemy: p => !!p.foe,
    ttlGet: p => p.titles, ttlPut() {}, ttlShow() {}, ttlLook() {}, ttlFlag: p => f => p.persistentData.getBoolean('story_' + p.house + '_' + f)
  })
  ;[ENGINE, TITLES, GAME].forEach(f => vm.runInContext(src(f), ctx, { filename: f }))
  // of the atomics, only who may have them: the rest of the script is the explosion
  const at = src(ATOMICS)
  vm.runInContext('const ATOMIC = { officers: { atreides: 1, harkonnen: 1, corrino: 1 } }\n' + at.split('\n').filter(l => l.startsWith('const atomicHead')).join('\n'), ctx)
  const api = vm.runInContext('({' + NAMES + '})', ctx)
  const player = (name, house) => {
    const p = { username: name, uuid: 'u-' + name, house, on: true, server: s, rep: {}, bag: {}, won: [], deeds: 0, team: ['u-' + name], said: [], buttons: [], persistentData: store(), titles: { n: {}, bear: '' }, near: [] }
    p.tell = m => p.said.push(m)
    p.level = { getEntities: () => p.near }
    if (house) s.persistentData.getCompound('dune_oaths').putString(p.uuid, house)
    w.players.push(p)
    return p
  }
  // ranks: uuid -> owner | officer | friend. A chief of village is an officer who is not a "colony manager"
  const colony = (id, hall, citizens, guards, ranks, allied) => {
    const R = { owner: { getId: () => 0, isColonyManager: () => true }, officer: { getId: () => 1, isColonyManager: () => false }, friend: { getId: () => 2, isColonyManager: () => false } }
    const c = { id, hall, guards, getID: () => id, getDimension: () => ({ location: () => 'dune:arrakis' }), getCitizenManager: () => ({ getCurrentCitizenCount: () => citizens }),
      getConnectionManager: () => ({ getColonyDiplomacyStatus: x => ((allied || []).includes(x) ? 'ALLIES' : 'NEUTRAL') }),
      getPermissions: () => ({ getRank: u => R[ranks[u]] || null, getRankOwner: () => R.owner, getRankOfficer: () => R.officer, getOwner: () => Object.keys(ranks).filter(u => ranks[u] == 'owner')[0] }) }
    w.colonies.push(c)
    return c
  }
  // a button: what the player sees and can press afterwards
  const press = (p, cmd, args) => {
    p.said = []; p.buttons = []
    const n = w.commands[cmd]
    assert(n, 'no command ' + cmd)
    n.run(Object.assign({ source: { player: p } }, args))
    return p.said.map(m => m.key)
  }
  return Object.assign({ w, s, player, colony, press, ctx, step: p => JSON.parse(p.persistentData.getString('lad') || '{"lv":1}').lv }, api)
}
const has = (p, cmd) => p.buttons.includes('/' + cmd)
const said = (p, key) => p.said.filter(m => m.key == key)[0]
// a player who meets everything up to the last step they climb alone, and the five colonies
function grown(g, name, house, base) {
  const p = g.player(name, house), id = p.uuid
  p.won = ['war_first', 'war_trusted', 'war_aim', 'last']; p.deeds = 3; g.w.led[id] = 3
  g.colony(base, 5, 30, 10, { [id]: 'owner' })
  ;[1, 2, 3, 4].forEach(i => g.colony(base + i, 3, 10, 6, { [id]: 'officer' }))
  return p
}

const DAY = 86400000
// real days that go by with the server open, by half days; a minute of the game at the end of each
function days(g, n) {
  for (let left = n; left > 0; left -= 0.5) { g.w.real += Math.min(0.5, left) * DAY; g.s.tickCount = 677; for (let i = 0; i < 4; i++) g.w.ticks.forEach(f => f({ server: g.s })) }
}
// a head, the heir they named, and another who asked
function court(g) {
  const l = [grown(g, 'Ana', 'atreides', 10), grown(g, 'Bor', 'atreides', 20), grown(g, 'Cid', 'atreides', 30)]
  ;['dune_ladder', 'dune_ladder ask', 'dune_ladder claim'].forEach(k => g.press(l[0], k))
  g.press(l[2], 'dune_ladder'); g.press(l[2], 'dune_ladder ask')
  g.press(l[0], 'dune_ladder name heir <player>', { player: l[1] })
  return l
}

const T = {
  'eight steps, one title for each House and step': g => {
    assert.equal(Object.keys(g.LAD.need).length, 8)
    Object.keys(g.LAD_TITLES).forEach(h => assert.equal(new Set(g.LAD_TITLES[h]).size, 8, h))
    assert.equal(g.ladTitle('atreides', 7, 1), 'duke')
    assert.equal(g.ladTitle('', 3, 1), 'newcomer')
    assert.equal(g.ladTitle('fremen', 4, 1), 'champion')
    assert.equal(g.ladTitle('fremen', 4, 2), 'fedaykin')
  },
  'the card says what is missing, and only that': g => {
    const p = g.player('Ana', 'atreides')
    g.colony(1, 1, 5, 2, { [p.uuid]: 'owner' })
    const k = g.press(p, 'dune_ladder')
    assert.deepEqual(k, ['lad.card', 'lad.next', 'lad.need.missions', 'lad.need.citizens'])
    assert.deepEqual(said(p, 'lad.need.citizens').a, ['5', '8'])
    assert.deepEqual(said(p, 'lad.next').a.slice(1), ['2', '4'])
    assert(has(p, 'dune_ladder steps') && has(p, 'dune_ladder house') && has(p, 'dune_counsel self'))
  },
  'without an oath: the first step, and no page of a House': g => {
    const p = g.player('Nobody', null)
    assert(g.press(p, 'dune_ladder').includes('lad.need.oath'))
    assert(!has(p, 'dune_ladder house'))
    g.press(p, 'dune_ladder steps')
    assert.equal(p.said.filter(m => m.key == 'lad.line').length, 8)
    g.press(p, 'dune_ladder house'); g.press(p, 'dune_ladder claim'); g.press(p, 'dune_ladder ask'); g.press(p, 'dune_ladder throne')
    assert.equal(g.step(p), 1)
  },
  'an old world climbs at once, each step paid once': g => {
    const p = grown(g, 'Ana', 'atreides', 10)
    g.press(p, 'dune_ladder')
    assert.equal(g.step(p), 5)
    assert.equal(p.bag['dune:solari'], 50 + 100 + 200 + 400)
    g.press(p, 'dune_ladder')
    assert.equal(p.bag['dune:solari'], 750)
    assert.equal(g.w.errors.length, 0, g.w.errors[0])
  },
  'missions are worth the victories of an officer': g => {
    const f = { citizens: 16, guards: 5, victories: 0, missions: 5 }
    assert(!g.ladReady(4, f)); assert(g.ladReady(4, Object.assign(f, { missions: 6 })))
  },
  'a step climbed is kept when a colony is lost; another House starts over, unpaid': g => {
    const p = grown(g, 'Ana', 'atreides', 10)
    g.press(p, 'dune_ladder'); g.w.colonies.length = 0; g.press(p, 'dune_ladder')
    assert.equal(g.step(p), 5)
    p.house = 'harkonnen'; g.w.led = {}
    g.press(p, 'dune_ladder')
    assert.equal(g.ladState(p).lv, 1)
    g.w.led[p.uuid] = 3; g.colony(50, 5, 30, 10, { [p.uuid]: 'owner' })
    g.press(p, 'dune_ladder'); assert.equal(g.step(p), 5)
    assert.equal(p.bag['dune:solari'], 750)
  },
  'the heir: at once without a head, after fourteen real days without one': g => {
    const a = grown(g, 'Ana', 'atreides', 10)
    g.press(a, 'dune_ladder'); assert(has(a, 'dune_ladder ask'))
    g.press(a, 'dune_ladder ask'); assert.equal(g.step(a), 6)
    g.press(a, 'dune_ladder claim')
    const b = grown(g, 'Bor', 'atreides', 20)
    g.press(b, 'dune_ladder'); g.press(b, 'dune_ladder ask')
    assert.equal(g.step(b), 5); assert.equal(said(b, 'lad.asked').a[0], '14'); assert(!has(b, 'dune_ladder ask'))
    assert(said(a, 'lad.asks'))
    // the days of the game do not count, and a head who is connected is never silent
    g.w.time += 24000 * 400; g.press(b, 'dune_ladder'); assert.equal(g.step(b), 5)
    days(g, 20); g.press(b, 'dune_ladder'); assert.equal(g.step(b), 5); assert.equal(g.ladHead(a), true)
    a.on = false
    days(g, 13); g.press(b, 'dune_ladder'); assert.equal(g.step(b), 5); assert.equal(said(b, 'lad.asked').a[0], '1')
    days(g, 1); assert.deepEqual([g.ladHead(a), g.ladHead(b)], [false, true], 'nobody was named: the one who asked')
  },
  'the heir takes the title after fourteen real days, the old head is told once': g => {
    const [a, b, c] = court(g), H = () => g.ladAll(g.s).atreides
    a.on = false
    days(g, 13.9); assert.equal(g.ladHead(a), true); assert.equal(H().head.name, 'Ana')
    g.press(b, 'dune_ladder'); assert.deepEqual(said(b, 'lad.heir').a, ['Ana', '1'])
    // the one who only asked does not pass before the heir, and the title waits for an heir who is away
    b.on = false; days(g, 3); assert.equal(H().head.name, 'Ana', 'the heir is away: the title waits')
    b.on = true; days(g, 0.01); assert.equal(H().head.name, 'Bor')
    assert.equal(g.w.notes.filter(m => m.key == 'lad.passed').length, 1); assert.equal(b.titles.bear, 'ruler')
    assert.equal(H().posts.warmaster.name, 'Ana'); assert(!H().posts.heir)
    a.on = true; a.said = []; g.w.login(a)
    assert.deepEqual(said(a, 'lad.lost').a, ['14', 'Bor']); assert(said(a, 'lad.lost_post')); assert.equal(a.titles.bear, '')
    a.said = []; g.w.login(a); assert(!said(a, 'lad.lost'), 'told once')
    assert.equal(g.w.errors.length, 0, g.w.errors[0])
  },
  'a head who comes back in time, even on the last day, keeps the title': g => {
    const [a, b] = court(g)
    a.on = false; b.on = false; g.w.real += 30 * DAY; days(g, 0.01)
    a.on = true; g.w.login(a); b.on = true; g.w.login(b); days(g, 0.01)
    assert.equal(g.ladHead(a), true)
    a.on = false; days(g, 13); a.on = true; g.w.login(a); a.on = false; days(g, 13); assert.equal(g.ladHead(a), true)
  },
  'an older save, and a server that was closed: nobody falls': g => {
    const [a, b] = court(g), all = g.ladAll(g.s)
    delete all.atreides.head.seen; g.s.persistentData.putString('dune_ladder', JSON.stringify(all)); g.s.persistentData.putString('dune_ladder_beat', '')
    a.on = false; days(g, 1); assert.equal(g.ladHead(a), true)
    g.w.real += 60 * DAY; g.w.login(b); g.press(b, 'dune_ladder'); assert.equal(g.ladHead(a), true, 'closed for sixty days')
    days(g, 12); assert.equal(g.ladHead(a), true); days(g, 1.6); assert.equal(g.ladHead(b), true)
    // the clock of the machine put back: nothing breaks, the count starts from the new date
    b.on = false; g.w.real -= 500 * DAY; days(g, 1); assert.equal(g.ladHead(b), true)
    days(g, 15); assert.equal(g.ladHead(b), false, 'a date in the future holds the title')
  },
  'the head names the heir, one post each': g => {
    const a = grown(g, 'Ana', 'atreides', 10), b = grown(g, 'Bor', 'atreides', 20), c = g.player('Cid', 'harkonnen')
    ;['dune_ladder', 'dune_ladder ask', 'dune_ladder claim'].forEach(k => g.press(a, k))
    g.press(b, 'dune_ladder')
    g.press(a, 'dune_ladder house'); assert(has(a, 'dune_ladder post heir'))
    g.press(a, 'dune_ladder post heir')
    assert.deepEqual(a.buttons.filter(x => x.includes(' name ')), ['/dune_ladder name heir Bor'])
    g.press(a, 'dune_ladder name mentat <player>', { player: b }); g.press(a, 'dune_ladder name heir <player>', { player: b })
    assert.deepEqual(Object.keys(g.ladAll(g.s).atreides.posts), ['heir'])
    assert.equal(g.step(b), 6)
    g.press(b, 'dune_ladder name mentat <player>', { player: a }); g.press(b, 'dune_ladder name mentat <player>', { player: g.player('Dio', 'atreides') }); g.press(a, 'dune_ladder name mentat <player>', { player: c }); g.press(a, 'dune_ladder name mentat <player>', { player: a })
    assert.deepEqual(Object.keys(g.ladAll(g.s).atreides.posts), ['heir'])
  },
  'the posts asked for, and the two old ones kept by who holds them': g => {
    assert.deepEqual([...g.LAD_POSTS].sort(), ['counsellor', 'heir', 'mentat', 'spicemaster', 'swordmaster', 'warmaster'])
    const [a, b] = court(g), d = g.player('Dio', 'atreides'), all = g.ladAll(g.s)
    Object.assign(all.atreides.posts, { governor: { id: d.uuid, name: 'Dio' }, assassin: { id: 'u-gone', name: 'Eve' } })
    g.s.persistentData.putString('dune_ladder', JSON.stringify(all))
    g.press(a, 'dune_ladder house')
    assert.deepEqual(a.said.filter(m => m.key == 'lad.post').map(m => m.a[1]), ['Bor', 'Eve', 'Dio']); assert(said(a, 'lad.old'))
    assert(!a.buttons.some(x => /post (governor|assassin)/.test(x))); assert(!g.w.commands['dune_ladder post governor'])
    assert.equal(a.buttons.filter(x => x.includes(' post ')).length, 6)
    g.press(a, 'dune_ladder name spicemaster <player>', { player: d })
    const P = g.ladAll(g.s).atreides.posts
    assert.deepEqual(Object.keys(P).sort(), ['assassin', 'heir', 'spicemaster'], 'one post each, and the old post of another stays')
  },
  'one head for a House: the first who claims': g => {
    const a = grown(g, 'Ana', 'atreides', 10), b = grown(g, 'Bor', 'atreides', 20), c = grown(g, 'Cid', 'harkonnen', 30)
    ;[a, b, c].forEach(p => { g.press(p, 'dune_ladder'); g.press(p, 'dune_ladder ask') })
    g.press(a, 'dune_ladder'); assert(has(a, 'dune_ladder claim'))
    g.press(a, 'dune_ladder claim'); g.press(b, 'dune_ladder claim'); g.press(c, 'dune_ladder claim')
    assert.deepEqual([a, b, c].map(p => g.ladHead(p)), [true, false, true])
    assert(said(b, 'lad.held')); assert(!has(b, 'dune_ladder claim'))
    assert(!has(b, 'dune_ladder challenge'), 'no battle yet: no button')
    assert.equal(a.titles.bear, 'ruler')
    // the title does not pass by itself: the head offline keeps it, the head who swears elsewhere loses it
    a.on = false; assert.equal(g.ladHead(a), true); a.on = true
    a.house = 'harkonnen'; g.press(b, 'dune_ladder'); assert(has(b, 'dune_ladder claim'))
    g.press(a, 'dune_ladder'); assert.notEqual(a.titles.bear, 'ruler')
  },
  'five colonies: owned, helped, or of an ally of the same House; level 3': g => {
    const a = g.player('Ana', 'atreides'), b = g.player('Bor', 'atreides'), c = g.player('Cid', 'harkonnen'), d = g.player('Dio', 'atreides')
    const count = () => g.ladFacts(g.s, a, { h: 'atreides', lv: 6, ask: 0 }, { posts: {} }).colonies
    g.colony(1, 3, 1, 1, { [a.uuid]: 'owner' }, [3, 4]); g.colony(2, 3, 1, 1, { [a.uuid]: 'officer' })
    assert.equal(count(), 2)
    g.colony(3, 3, 1, 1, { [b.uuid]: 'owner' }); g.colony(4, 3, 1, 1, { [c.uuid]: 'owner' }); g.colony(5, 3, 1, 1, { [d.uuid]: 'owner' })
    assert.equal(count(), 3, 'the ally of the House counts, the ally of another House and the stranger do not')
    a.team = [a.uuid, c.uuid, d.uuid]
    assert.equal(count(), 4, 'the team counts, when it is of the House')
    g.colony(6, 2, 1, 1, { [a.uuid]: 'officer' }); g.colony(7, 3, 1, 1, { [a.uuid]: 'friend' }); g.colony(8, 3, 1, 1, { [a.uuid]: 'officer', [b.uuid]: 'owner' })
    assert.equal(count(), 5, 'town hall too low, mere friend: no. Shared: once')
  },
  'a region master may lead one village more': g => {
    const p = grown(g, 'Ana', 'atreides', 10)
    assert.equal(g.ladMore(p), 0); g.press(p, 'dune_ladder'); assert.equal(g.ladMore(p), 1)
  },
  'the throne: before Shaddam, everything asked, the spice taken': g => {
    const a = grown(g, 'Ana', 'atreides', 10)
    ;['dune_ladder', 'dune_ladder ask', 'dune_ladder claim'].forEach(k => g.press(a, k))
    g.w.audience = true; a.persistentData.putInt('navigator_count', 3); a.rep = { fremen: 30, smugglers: 30, atreides: 90 }; a.bag['dunemm:spice'] = 255
    g.press(a, 'dune_ladder'); assert(said(a, 'lad.need.spice')); assert(!said(a, 'lad.court'))
    a.bag['dunemm:spice'] = 300
    g.press(a, 'dune_ladder'); assert(said(a, 'lad.court')); assert(!has(a, 'dune_ladder throne'))
    g.press(a, 'dune_ladder throne'); assert.equal(a.bag['dunemm:spice'], 300, 'not before the Emperor')
    a.near = [{ tags: { contains: t => t == 'emp_who_shaddam' }, distanceToSqr: () => 9 }]
    a.buttons = []; g.ladCourt(g.s, a); assert(has(a, 'dune_ladder throne'))
    g.press(a, 'dune_ladder throne')
    assert.equal(a.bag['dunemm:spice'], 44); assert(said(a, 'lad.pretender'))
    assert.equal(g.ladAll(g.s).atreides.throne.name, 'Ana')
  },
  'the throne by force, for the enemies of the Emperor': g => {
    const a = grown(g, 'Ana', 'fremen', 10)
    ;['dune_ladder', 'dune_ladder ask', 'dune_ladder claim'].forEach(k => g.press(a, k))
    a.foe = true; a.persistentData.putInt('navigator_count', 3); a.rep = { atreides: 30, smugglers: 30 }; a.bag['dunemm:spice'] = 256; a.titles.n.siege = 2
    g.press(a, 'dune_ladder'); assert.deepEqual(said(a, 'lad.need.walls').a, ['2', '3']); assert(!has(a, 'dune_ladder throne'))
    a.titles.n.siege = 3
    g.press(a, 'dune_ladder'); assert(has(a, 'dune_ladder throne'))
  },
  'the challenge: closed without a battle, one way in, one way out': g => {
    const a = grown(g, 'Ana', 'atreides', 10), b = grown(g, 'Bor', 'atreides', 20)
    ;[a, b].forEach(p => { g.press(p, 'dune_ladder'); g.press(p, 'dune_ladder ask') })
    g.press(a, 'dune_ladder claim')
    assert.equal(g.ladChallenge(g.s, b), false)
    assert.equal(g.ladAll(g.s).atreides.fight, undefined)
    let seen = null
    g.ladBattle.start = (s, h, fight) => { seen = { h, fight } }
    g.press(b, 'dune_ladder'); assert(has(b, 'dune_ladder challenge'))
    assert.equal(g.ladChallenge(g.s, a), false, 'not against oneself')
    // the Emperor has the last word (dune_tribute.js): late, or stripped of the title and not forgiven, nobody fights for it
    ;['tbtFrozen', 'tbtBarred'].forEach(k => { g.ctx[k] = p => p == b; assert.equal(g.ladChallenge(g.s, b), false, k); delete g.ctx[k] })
    assert.equal(g.ladChallenge(g.s, b), true)
    assert.deepEqual([seen.h, seen.fight.from.name, seen.fight.to.name], ['atreides', 'Bor', 'Ana'])
    assert.equal(g.ladChallenge(g.s, b), false, 'one fight at a time')
    assert.equal(g.ladChallengeEnd(g.s, 'atreides', 'u-stranger'), false)
    assert.equal(g.ladHead(a), true)
    const had = g.w.colonies.length
    assert.equal(g.ladChallengeEnd(g.s, 'atreides', b.uuid), true)
    assert.deepEqual([g.ladHead(a), g.ladHead(b)], [false, true])
    const H = g.ladAll(g.s).atreides
    assert.equal(Object.keys(H.posts).filter(k => H.posts[k].name == 'Ana').length, 1, 'the loser has a post')
    assert(!Object.keys(H.posts).some(k => H.posts[k].name == 'Bor'))
    assert.equal(g.w.colonies.length, had)
    assert.deepEqual([a.titles.bear, b.titles.bear], ['', 'ruler'])
    assert.equal(g.ladChallengeEnd(g.s, 'atreides', a.uuid), false, 'the result is taken once')
    // nobody won, or it could not start: nothing changes
    g.ladChallenge(g.s, a); g.ladChallengeEnd(g.s, 'atreides', ''); assert.equal(g.ladHead(b), true)
    g.ladBattle.start = () => false
    assert.equal(g.ladChallenge(g.s, a), false); assert.equal(g.ladAll(g.s).atreides.fight, undefined)
  },
  'the atomics: the head of Atreides, Harkonnen or Corrino': g => {
    const a = grown(g, 'Ana', 'atreides', 10), b = grown(g, 'Bor', 'atreides', 20), c = grown(g, 'Cid', 'fremen', 30)
    ;[a, b, c].forEach(p => ['dune_ladder', 'dune_ladder ask', 'dune_ladder claim'].forEach(k => g.press(p, k)))
    assert.deepEqual([a, b, c].map(p => g.ladHead(p)), [true, false, true])
    assert.deepEqual([a, b, c].map(p => g.atomicHead(p)), [true, false, false])
  },
  'the turn of a minute climbs without the card': g => {
    const p = grown(g, 'Ana', 'atreides', 10)
    g.s.tickCount = 676; g.w.ticks.forEach(f => f({ server: g.s })); assert.equal(g.step(p), 1)
    g.s.tickCount = 677; g.w.ticks.forEach(f => f({ server: g.s })); assert.equal(g.step(p), 5)
  },
  'a system that breaks does not take the ladder down': g => {
    const p = grown(g, 'Ana', 'atreides', 10)
    g.w.colonies.push({ getPermissions: () => { throw new Error('gone') } })
    g.press(p, 'dune_ladder'); assert.equal(g.step(p), 5); assert(g.w.errors.length > 0)
  },
  'the commands of the operators are closed to the others': g => {
    Object.keys(g.w.commands).filter(k => k.includes(' admin ')).forEach(k => assert(g.w.commands[k].op && !g.w.commands[k].op({ hasPermission: () => false }), k))
    assert.equal(Object.keys(g.w.commands).filter(k => k.includes(' admin ')).length, 3)
  },
  'the title with the great battle open: a capital and three towns, no longer five colonies': g => {
    g.w.city = true
    const p = grown(g, 'Ana', 'atreides', 10)
    p.won.push('last')
    g.press(p, 'dune_ladder'); g.press(p, 'dune_ladder ask'); assert.equal(g.step(p), 6)
    const miss = g.press(p, 'dune_ladder')
    assert(miss.includes('lad.need.capital') && miss.includes('lad.need.towns') && !miss.includes('lad.need.colonies'))
    g.press(p, 'dune_ladder claim'); assert(!g.ladHead(p), 'five colonies are no longer enough')
    g.w.caps = { [p.uuid]: 1 }; g.w.towns = { [p.uuid]: 2 }
    g.press(p, 'dune_ladder claim'); assert(!g.ladHead(p), 'two towns are not enough')
    g.w.towns[p.uuid] = 3
    g.w.colonies.length = 0
    g.press(p, 'dune_ladder'); g.press(p, 'dune_ladder claim'); assert(g.ladHead(p), 'possible alone')
    g.press(p, 'dune_ladder steps'); assert(p.said.some(m => m.key == 'lad.line' && m.a[2].key == 'lad.ask.7b'))
  },
  'a duke of an older save stays duke when the condition changes': g => {
    const p = grown(g, 'Ana', 'atreides', 10)
    g.press(p, 'dune_ladder'); g.press(p, 'dune_ladder ask'); g.press(p, 'dune_ladder claim'); assert(g.ladHead(p))
    g.w.city = true
    g.press(p, 'dune_ladder'); assert(g.ladHead(p))
  },
  'a rival needs the towns, not the capital; no button while a battle waits or the great battle is closed': g => {
    const a = grown(g, 'Ana', 'atreides', 10)
    g.press(a, 'dune_ladder'); g.press(a, 'dune_ladder ask'); g.press(a, 'dune_ladder claim')
    const b = grown(g, 'Bor', 'atreides', 20)
    g.press(b, 'dune_ladder'); g.press(b, 'dune_ladder ask')
    g.w.city = true; g.w.towns = { [b.uuid]: 3 }
    g.ladBattle.start = () => {}
    // the head is here: nobody is named, and a rival may challenge seven game days after asking
    g.w.time += 24000 * 6; g.press(b, 'dune_ladder'); assert.equal(g.step(b), 5); assert(!has(b, 'dune_ladder challenge'), 'six days')
    g.w.time += 24000; g.press(b, 'dune_ladder'); assert.equal(g.step(b), 5); assert(has(b, 'dune_ladder challenge'), 'seven days')
    g.w.towns = {}
    let open = true, word = null, started = 0
    g.ladBattle.start = () => { started++ }; g.ladBattle.open = () => open; g.ladBattle.word = () => word
    g.press(b, 'dune_ladder'); assert(!has(b, 'dune_ladder challenge'), 'the towns are missing')
    g.w.towns = { [b.uuid]: 3 }
    const k = g.press(b, 'dune_ladder')
    assert(has(b, 'dune_ladder challenge')); assert(k.includes('gb.stakes')); assert(!k.includes('lad.need.capital'))
    word = g.ctx.TR('gb.rest', '3'); g.press(b, 'dune_ladder'); assert(!has(b, 'dune_ladder challenge')); assert(said(b, 'gb.rest'))
    word = null; open = false; g.press(b, 'dune_ladder'); assert(!has(b, 'dune_ladder challenge'))
    g.press(b, 'dune_ladder challenge'); assert.equal(started, 0)
    open = true; g.press(b, 'dune_ladder challenge'); assert.equal(started, 1)
  }
}

// every text the code asks for, in the 11 languages, short
function texts() {
  const g = boot(), code = read(GAME), keys = new Set()
  ;(code.match(/'lad\.[a-z_.]+[a-z]'/g) || []).forEach(k => keys.add(k.slice(1, -1)))
  Object.keys(g.LAD_TITLES).forEach(h => g.LAD_TITLES[h].forEach(t => keys.add('lad.title.' + t)))
  ;['newcomer', 'champion'].forEach(t => keys.add('lad.title.' + t))
  Object.keys(g.LAD.need).forEach(n => { keys.add('lad.ask.' + n); Object.keys(g.LAD.need[n]).forEach(k => keys.add('lad.need.' + k)) })
  Object.keys(g.LAD.city).forEach(k => keys.add('lad.need.' + k))
  keys.add('lad.need.walls'); keys.add('atomic.head')
  g.LAD_HELD.forEach(k => keys.add('lad.post.' + k))
  assert(keys.size > 80)
  const files = fs.readdirSync(LANGS).filter(f => f.endsWith('.json'))
  assert.equal(files.length, 11)
  files.forEach(f => {
    const d = JSON.parse(fs.readFileSync(path.join(LANGS, f), 'utf8'))
    keys.forEach(k => { const t = d['dune.' + k]; assert(t, f + ' ' + k); assert(t.length <= 210, f + ' too long ' + k) })
  })
  return keys.size
}

Object.keys(T).forEach(name => { try { T[name](boot()) } catch (err) { console.error('FAILED: ' + name); throw err } })
const n = texts()

// A test that passes on broken rules proves nothing: each of these defects must be seen
const swap = (f, a, b) => ({ name: a + ' -> ' + b, edit: { [f]: t => { assert(t.includes(a), 'defect not placed: ' + a); return t.replace(a, b) } } })
const DEFECTS = [
  swap(ENGINE, 'if (H.head) return false', ''),
  swap(ENGINE, 'ladIsHead(H, who.id)) return false', 'false) return false'),
  swap(ENGINE, 'c.hall >= LAD.hall && ', ''),
  swap(ENGINE, 'if (n <= st.paid) return 0', ''),
  swap(ENGINE, '|| ladNum(f.missions) >= LAD.envoy', ''),
  swap(ENGINE, '= LAD_POSTS.concat(LAD_OLD)', '= LAD_POSTS'),
  swap(ENGINE, '{ LAD_HELD.forEach', '{ LAD_POSTS.forEach'),
  swap(ENGINE, 'away: 14', 'away: 7'),
  swap(ENGINE, '!was || on(k.id) ? now', '!was ? now'),
  swap(ENGINE, '!was || on(k.id) ? now', 'on(k.id) ? now'),
  swap(ENGINE, 'was + shut', 'was'),
  swap(ENGINE, 'Math.min(now, was + shut)', 'was + shut + 0 * now'),
  swap(ENGINE, 'heir ? heir.id != who.id : ', ''),
  swap(ENGINE, 'if (post) ladGive(H, post, lost)', ''),
  swap(GAME, 'delete o.H.past[ladId(p)]', ''),
  swap(ENGINE, 'delete H.fight\n  if (!winner)', 'if (!winner)'),
  swap(ENGINE, 'ladGive(H, post, lost)', ''),
  swap(GAME, '&& sworn(id) == h', ''),
  swap(GAME, 'ladLate(p) || ladBarred(p) || ladNoFight', 'ladLate(p) || ladNoFight'),
  swap(GAME, 'ladLate(p) || ladBarred(p) || ladNoFight', 'ladBarred(p) || ladNoFight'),
  swap(GAME, '|| rank.getId() == perm.getRankOfficer().getId()', ''),
  swap(GAME, "if (!ladThroneOk(p, o)) return", ''),
  swap(GAME, 'if (!ladIsHead(o.H, ladId(p)) || !ladGive', 'if (!ladGive'),
  swap(GAME, 'ladUnwear(s, q, h, o.H)', ''),
  swap(ENGINE, 'n == 7 && f.city ? LAD.city', 'false ? LAD.city'),
  swap(ENGINE, 'capital: 1, towns: 3', 'capital: 0, towns: 3'),
  swap(ENGINE, 'towns: 3 }', 'towns: 2 }'),
  swap(ENGINE, "filter(x => x.id != 'capital')", 'filter(x => true)'),
  swap(GAME, '(!ladBattle.open || ladBattle.open(s))', 'true'),
  swap(GAME, 'if (wait) p.tell', 'if (false) p.tell'),
  swap(ATOMICS, '&& ladHead(p)', '')
]
DEFECTS.forEach(d => {
  const seen = Object.keys(T).some(name => { let g; g = boot(d.edit); try { T[name](g); return false } catch (err) { return true } })
  assert(seen, 'defect not seen: ' + d.name)
})
console.log(`ladder: ${Object.keys(T).length} tests, ${DEFECTS.length} defects seen, ${n} texts in 11 languages`)
