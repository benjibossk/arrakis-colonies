// The Cold Hollow: the rules of the chief, then the game file driven with a false server (commands, payments,
// papers), and the wiring with the other scripts, the chart and the 11 languages.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '../server/kubejs'), dir = path.join(root, 'server_scripts')
const read = f => fs.readFileSync(path.join(dir, f), 'utf8')
const json = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8').replace(/^\uFEFF/, ''))
let failed = 0
const test = (name, fn) => { try { fn() } catch (err) { failed++; console.log('FAIL ' + name + ': ' + err.message) } }
const same = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m)

// ---------- a false game: it keeps what is given and taken, and knows only what it is told ----------
function game() {
  const g = { ran: [], told: [], said: [], buttons: [], entities: [], later: [], money: 0, rep: 0, dest: '', hooks: {}, cmd: null }
  const data = () => {
    const m = {}
    return { m, getBoolean: k => !!m[k], putBoolean: (k, v) => { m[k] = !!v }, getInt: k => m[k] || 0, putInt: (k, v) => { m[k] = v },
      getString: k => m[k] || '', putString: (k, v) => { m[k] = String(v) } }
  }
  const text = (key, args) => ({ key, args, color() { return this } })
  const server = {
    persistentData: data(), tickCount: 11,
    runCommandSilent: c => { g.ran.push(c); return 0 },
    scheduleInTicks: (n, fn) => g.later.push(fn)
  }
  const player = {
    username: 'Tester', server, persistentData: data(),
    tell: t => g.told.push(t.key),
    level: { dimension: 'dune:arrakis', getEntities: () => Object.assign(g.entities.slice(), { find: f => g.entities.filter(f)[0] || null }) }
  }
  server.players = [player]
  g.server = server
  g.player = player
  g.near = (...tags) => { g.entities = [{ tags: { contains: t => tags.includes(t) }, distanceToSqr: () => 4, discard() {} }] }
  const c = vm.createContext({
    console,
    Java: { loadClass: () => function () { const a = []; a.add = x => a.push(x); return a } },
    ServerEvents: { tick: f => { g.hooks.tick = f }, commandRegistry: f => { g.hooks.commands = f } },
    ItemEvents: { entityInteracted: f => { g.hooks.click = f } },
    TR: (k, ...a) => text('dune.' + k, a), TO: k => text('dune.' + k, []),
    DV_MONEY: { solari: 'dune:solari' },
    dvGive: require('./fake_give.js'), dvCount: () => g.money,
    dvTake: (p, item, n) => { assert.ok(g.money >= n, 'taken without the money'); g.money -= n },
    dvButton: (key, color, command, arg) => ({ key, command, arg }),
    dvTellraw: (s, p, parts) => parts.forEach(b => g.buttons.push(b.command)),
    dvKeyOfDim: d => String(d).split(':')[1],
    getRep: () => g.rep,
    smugDest: () => g.dest,
    sietchSays: (p, who, t) => g.said.push(t.key),
    resultat: (s, cmd) => { g.ran.push(cmd); return g.entities.some(en => en.tags.contains('dune_smb_chief')) ? 1 : 0 }
  })
  vm.runInContext(read('dune_smugglers.js').match(/const SMUG_RUNS = \{[\s\S]*?\n\}/)[0] + '\n' +
    read('dune_smugbase_engine.js') + '\n' + read('dune_smugbase.js') +
    ';this.api={SMB,SMB_PRESET,SMUG_RUNS,smbFresh,smbDue,smbCollect,smbNextGift,smbShareNo,smbPapersNo,smbChartNo,smbOpen,smbCard,smbShare,smbBuyPapers,smbBuyChart,smbPapers}', c)
  g.api = c.api

  // the command tree, as brigadier holds it
  const node = name => ({ name, kids: {}, then(k) { this.kids[k.name] = k; return this }, executes(f) { this.run = f; return this }, requires(f) { this.need = f; return this } })
  const tree = []
  g.hooks.commands({ commands: { literal: node, argument: node }, arguments: { PLAYER: { create: () => null, getResult: () => player } }, register: n => tree.push(n) })
  g.tree = tree[0]
  g.flush = () => { while (g.later.length) g.later.shift()() }
  // types a command as a player of that permission level
  g.type = (words, level) => {
    let n = g.tree
    const src = { player, server, hasPermission: l => level >= l, sendSystemMessage: t => g.told.push(t.key) }
    for (const w of words) { n = n.kids[w]; assert.ok(n, 'no such command: ' + w); if (n.need && !n.need(src)) return false }
    n.run({ source: src })
    g.flush()
    return true
  }
  return g
}
const E = game().api
const gives = g => g.ran.filter(c => c.startsWith('give '))

// ---------- the rules ----------
test('the share follows the crates, never the clock', () => {
  const st = E.smbFresh(5)
  assert.strictEqual(E.smbDue(st, 5).pay, 0, 'crates of before the meeting paid')
  same([E.smbDue(st, 7).n, E.smbDue(st, 7).pay], [2, 2 * E.SMB.share])
  assert.strictEqual(E.smbCollect(st, 7).pay, 2 * E.SMB.share)
  assert.strictEqual(E.smbDue(st, 7).pay, 0, 'paid twice')
})
test('each gift once', () => {
  const st = E.smbFresh(0), got = []
  for (let done = 1; done <= 20; done++) E.smbCollect(st, done).gifts.forEach(x => got.push(x[1]))
  same(got, E.SMB.gifts.map(x => x[1]))
  assert.strictEqual(E.smbNextGift(st, 20), null)
  assert.strictEqual(E.smbCollect(E.smbFresh(20), 20).gifts.length, E.SMB.gifts.length, 'a veteran keeps the gifts earned')
})
test('refusals', () => {
  const ok = { open: true, near: true, rep: 20, money: 999, contract: true, search: true, held: false }
  const no = (f, x) => E[f](Object.assign({}, ok, x), E.smbFresh(0), 1)
  for (const f of ['smbShareNo', 'smbPapersNo', 'smbChartNo']) assert.strictEqual(no(f, { open: false }), 'closed', f)
  assert.strictEqual(no('smbShareNo', {}), null)
  assert.strictEqual(no('smbShareNo', { near: false }), 'far')
  assert.strictEqual(no('smbShareNo', { rep: -1 }), 'rep')
  assert.strictEqual(E.smbShareNo(ok, E.smbFresh(0), 0), 'nothing')
  assert.strictEqual(no('smbPapersNo', {}), null)
  for (const [x, why] of [[{ contract: false }, 'nocontract'], [{ search: false }, 'nosearch'], [{ held: true }, 'held'], [{ money: E.SMB.papers - 1 }, 'poor']])
    assert.strictEqual(no('smbPapersNo', x), why)
  assert.strictEqual(no('smbChartNo', {}), null)
  assert.strictEqual(no('smbChartNo', { near: false }), 'far_boss')
  assert.strictEqual(no('smbChartNo', { rep: E.SMB.chartRep - 1 }), 'unknown')
  assert.strictEqual(no('smbChartNo', { money: E.SMB.chart - 1 }), 'poor')
})

// ---------- the game ----------
test('closed until an operator opens it', () => {
  const g = game()
  g.near('dune_smb_chief', 'dune_npc_smuggler_boss'); g.money = 500; g.rep = 50; g.dest = Object.keys(g.api.SMUG_RUNS)[0]
  g.player.persistentData.putInt('smug_done', 9)
  g.entities = []
  g.hooks.tick({ server: g.server })
  same(g.ran.filter(c => !c.includes(' if entity ')), [], 'something happens in a closed hideout')
  g.ran = []
  g.near('dune_smb_chief', 'dune_npc_smuggler_boss')
  for (const w of [['share'], ['papers'], ['chart']]) g.type(w, 0)
  same(g.ran, [])
  assert.strictEqual(g.money, 500)
  same(g.told, ['dune.smb.no.closed', 'dune.smb.no.closed', 'dune.smb.no.closed'])
  assert.strictEqual(g.type(['on'], 0), false, 'a player opens the hideout')
  assert.strictEqual(g.type(['test'], 0), false)
  assert.strictEqual(g.type(['reset'], 0), false)
  assert.ok(!g.api.smbOpen(g.server))
  assert.ok(g.type(['on'], 2) && g.api.smbOpen(g.server))
  g.type(['off'], 2)
  assert.ok(!g.api.smbOpen(g.server))
})
const open = () => { const g = game(); g.type(['on'], 2); g.near('dune_smb_chief', 'dune_npc_smuggler_boss'); g.told = []; return g }
test('share: paid once, gifts with it', () => {
  const g = open()
  g.type([], 0)   // the first meeting
  g.player.persistentData.putInt('smug_done', 3)
  g.buttons = []
  g.api.smbCard(g.server, g.player)
  same(g.buttons, ['/dune_smugbase share', '/dune_smugbase papers'])
  g.type(['share'], 0)
  g.type(['share'], 0)
  same(gives(g), ['give Tester dune:solari ' + 3 * g.api.SMB.share, 'give Tester dune:literjon 4'])
  assert.ok(g.told.includes('dune.smb.no.nothing'))
  g.player.persistentData.putInt('smug_done', 0)   // contracts reset: nothing owed, then counted again
  g.api.smbCard(g.server, g.player)
  g.player.persistentData.putInt('smug_done', 1)
  g.ran = []
  g.type(['share'], 0)
  same(gives(g), ['give Tester dune:solari ' + g.api.SMB.share], 'after a contract reset')
})
test('somebody the smugglers will not deal with is offered nothing', () => {
  const g = open()
  g.rep = -1
  g.player.persistentData.putInt('smug_done', 3)
  g.buttons = []; g.told = []
  g.api.smbCard(g.server, g.player)
  same([g.buttons, g.told], [[], ['dune.smb.no.rep']])
})
test('away from the chief nothing is paid', () => {
  const g = open()
  g.api.smbCard(g.server, g.player)
  g.player.persistentData.putInt('smug_done', 4)
  g.entities = []
  g.buttons = []
  g.api.smbCard(g.server, g.player)
  g.type(['share'], 0)
  same([g.buttons, gives(g)], [[], []])
})
test('papers: a run that is searched, one patrol only', () => {
  const g = open(), searched = Object.keys(g.api.SMUG_RUNS).filter(k => g.api.SMUG_RUNS[k].search > 0)[0]
  g.money = 100
  g.type(['papers'], 0)
  assert.strictEqual(g.money, 100, 'sold without a contract')
  g.dest = searched
  g.type(['papers'], 0)
  g.type(['papers'], 0)
  assert.strictEqual(g.money, 100 - g.api.SMB.papers)
  assert.strictEqual(g.api.smbPapers(g.player), true)
  assert.strictEqual(g.api.smbPapers(g.player), false, 'the same papers twice')
})
test('chart: at a boss, known to them, on Arrakis', () => {
  const g = open()
  g.money = 100; g.rep = g.api.SMB.chartRep
  g.player.level.dimension = 'dune:caladan'
  g.type(['chart'], 0)
  assert.strictEqual(g.money, 100)
  g.player.level.dimension = 'dune:arrakis'
  g.type(['chart'], 0)
  assert.strictEqual(g.money, 100 - g.api.SMB.chart)
  assert.ok(g.ran.some(c => c.includes('loot give @s loot dune:gameplay/smugglers_chart')))
})
test('the seat: asked for when open, emptied when closed', () => {
  const g = open()
  g.entities = []
  g.hooks.tick({ server: g.server })
  assert.ok(g.ran.some(c => c.includes(g.api.SMB_PRESET) && c.includes('tag=smb_tuek') && c.includes('unless entity @e[tag=dune_smb_chief')), 'no chief, or one more at each pass')
  g.near('dune_smb_chief')
  g.type(['off'], 2)
  g.ran = []
  g.hooks.tick({ server: g.server })
  assert.ok(g.ran.some(c => c.endsWith('add smb_tuek')), 'the seat is not given back')
})

// ---------- the wiring ----------
test('dune_camps.js leaves the seat of the chief in the world', () => {
  const s = require('fs').readFileSync(require('path').join(__dirname, '../server/kubejs/server_scripts/dune_camps.js'), 'utf8')
  const kept = s.indexOf('smb_tuek] run tag @s remove dune_spawn'), kill = s.indexOf('}dune_spawn,tag=!fremen')
  assert.ok(kept > 0 && kill > kept, 'the camps kill the marker of the chief before he sits')
})
test('the chief is a face the pack already has', () => {
  assert.ok(fs.existsSync(path.join(root, 'data/dune_peuples/easy_npc/preset/humanoid/smuggler_boss.npc.snbt')))
})
test('the searches ask for the papers', () => {
  const line = read('dune_smugglers.js').split('\n').filter(l => l.includes('smugSearch(server, p, key, port, trap)') && l.includes('Math.random'))[0]
  const searched = (trap, roll, papers) => {
    let n = 0
    vm.runInNewContext(line.trim(), { trap, Math: { random: () => roll }, SMUG_RUNS: { a: { search: 0.5 } }, dest: 'a', smbPapers: () => papers, smugSearch: () => n++, server: 0, p: 0, key: 0, port: 0 })
    return n
  }
  same([searched(false, 0, false), searched(false, 0, true), searched(true, 0, true), searched(false, 0.9, false)], [1, 0, 1, 0])
})
test('the atlas knows the hideout', () => assert.ok(read('dune_camps.js').includes("['smugglers_hollow', 'smb.seen'")))
test('the chart points to a structure that exists', () => {
  const f = json('data/dune/loot_table/gameplay/smugglers_chart.json').pools[0].entries[0].functions.filter(f => f.function.endsWith('exploration_map'))[0]
  const [ns, id] = f.destination.replace('#', '').split(':')
  const tag = json('data/' + ns + '/tags/worldgen/structure/' + id + '.json')
  tag.values.forEach(v => assert.ok(fs.existsSync(path.join(root, 'data', v.split(':')[0], 'worldgen/structure', v.split(':')[1] + '.json')), v))
})
test('the page of the guide says the numbers of the rules', () => {
  const g = {}
  vm.runInNewContext(read('dune_smugbase_engine.js') + '\nout.SMB = SMB', { out: g })
  const want = [g.SMB.chartRep, g.SMB.chart, g.SMB.share, ...g.SMB.gifts.map(q => q[0]), g.SMB.papers]
  for (const f of fs.readdirSync(path.join(root, 'assets/dune/lang')).filter(f => f.endsWith('.json'))) {
    const page = json('assets/dune/patchouli_books/guide/' + f.slice(0, -5) + '/entries/sables.json').pages.find(p => p.anchor == 'smugbase')
    assert.ok(page, f + ' has no page of the Cold Hollow')
    same((page.text.match(/\$\(l\)\d+/g) || []).map(t => Number(t.slice(4))), want, f)
  }
})
test('11 languages', () => {
  const src = read('dune_smugbase.js') + read('dune_camps.js') + JSON.stringify(json('data/dune/loot_table/gameplay/smugglers_chart.json'))
  const used = new Set([...src.matchAll(/smb\.[a-z_]+(\.[a-z_]+)?/g)].map(m => 'dune.' + m[0]).filter(k => !/[._]$/.test(k)))
  const reasons = [...read('dune_smugbase_engine.js').matchAll(/(?:\? |: )'([a-z_]+)'/g), ...read('dune_smugbase.js').matchAll(/smbNo\(p, '([a-z_]+)'/g)].map(m => m[1])
  for (const r of ['closed', 'far', 'far_boss', 'rep', 'nothing', 'nocontract', 'nosearch', 'held', 'poor', 'unknown', 'world']) assert.ok(reasons.includes(r), 'reason ' + r)
  reasons.forEach(r => used.add('dune.smb.no.' + r))
  used.delete('dune.smb.no')
  const en = json('assets/dune/lang/en_us.json')
  const langs = fs.readdirSync(path.join(root, 'assets/dune/lang')).filter(f => f.endsWith('.json'))
  assert.strictEqual(langs.length, 11)
  for (const f of langs) {
    const l = json('assets/dune/lang/' + f)
    for (const k of used) assert.ok(l[k], f + ' lacks ' + k)
    for (const k of Object.keys(en).filter(k => k.startsWith('dune.smb.'))) same((l[k] || '').split('%s').length, en[k].split('%s').length, f + ' ' + k)
  }
})

console.log(failed ? failed + ' test(s) failed' : 'test_smugbase: OK')
process.exit(failed ? 1 : 0)
