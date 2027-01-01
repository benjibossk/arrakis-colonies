// The banner carried into the field (dune_standard_engine.js, dune_standard.js): node tools/test_standard.js
// 1. the rules  2. flagpole, bearer, deeds, ambushes, fall, pay on a false server  3. injected defects: each must be seen
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path')
const { makeWorld, Entity, boot, player, seconds, kill, read, GROUND, DIM } = require('./fake_game.js')
const eq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, m)
const ENGINE = 'dune_standard_engine.js', GAME = 'dune_standard.js'

function rules(source) {
  const c = vm.createContext({})
  vm.runInContext(source(ENGINE) + ';this.R = { BNR, bnrBook, bnrRaise, bnrCount, bnrCalls, bnrFoes, bnrWon, bnrBounty, bnrFall, bnrCash, bnrMerge, bnrCloth }', c)
  const R = c.R, B = R.BNR, b = R.bnrBook()
  assert(R.bnrRaise(b, 'T', 'u1', 'fremen', 10)); const run = b.runs.T
  assert(!R.bnrRaise(b, 'T', 'u2', 'fremen', 10), 'one banner for a team')
  assert.strictEqual(R.bnrCount(run, 'u1', 50, 'a'), B.deed); R.bnrCount(run, 'u1', 5, 'a'); R.bnrCount(run, 'u1', 5, 'a')
  assert.strictEqual(R.bnrCount(run, 'u2', 5, 'a'), 0, 'one kind of deed has its limit'); eq(run.with, ['u1'], 'who brought nothing took no part')
  assert(R.bnrCalls(run, 10) && !R.bnrCalls(run, 9)); assert.strictEqual(R.bnrBounty(run), 0, 'nothing before the first grade')
  R.bnrWon(run, 10); assert.strictEqual(run.grade, 1); assert.strictEqual(R.bnrBounty(run), Math.floor(15 * 3 * 1.33)); assert(!R.bnrCalls(run, 10 + B.calm - 1), 'a rest'); assert(R.bnrCalls(run, 10 + B.calm))
  // each grade is worth more and brings more enemies
  for (let i = 1; i < 5; i++) { assert(B.steps[i] > B.steps[i - 1] && B.more[i] > B.more[i - 1]); assert(R.bnrFoes(i, 1) > R.bnrFoes(i - 1, 1)) }
  assert.strictEqual(R.bnrFoes(0, 1), B.first); assert.strictEqual(R.bnrFoes(0, 3), B.first + 2); assert.strictEqual(R.bnrFoes(4, 30), B.crowd)
  for (let i = 0; i < 40; i++) R.bnrCount(run, 'u2', 5, 'w' + i)
  assert.strictEqual(run.pts, B.most); for (let i = 0; i < 9; i++) R.bnrWon(run, 0); assert.strictEqual(run.grade, 5); assert(!R.bnrCalls(run, 1e9)); assert.strictEqual(R.bnrBounty(run), 675)
  // the fall: a companion takes it up one grade lower, and must earn the grade again
  const low = R.bnrFall(b, 'T', 'u3', 100); assert.strictEqual(low.grade, 4); assert.strictEqual(low.pts, B.steps[4] - 1); assert.strictEqual(low.by, 'u3'); assert(low.with.includes('u3')); assert(!R.bnrCalls(low, 1e9))
  // equal parts for those who are there, the remainder for the carrier; once
  run.pts = 67; run.grade = 1; const sum = R.bnrBounty(run), paid = R.bnrCash(b, 'T', ['u2', 'u3', 'zz']); assert.strictEqual(sum % 2, 1); eq(paid.shares, [['u2', (sum - 1) / 2], ['u3', (sum + 1) / 2]]); assert.strictEqual(R.bnrCash(b, 'T', ['u2']), null)
  R.bnrRaise(b, 'T', 'u1', 'fremen', 0); assert.strictEqual(R.bnrFall(b, 'T', null, 0), null); eq(b.runs, {}, 'alone: lost')
  R.bnrRaise(b, 'u1', 'u1', 'fremen', 0); assert(R.bnrMerge(b, 'u1', 'T') && b.runs.T.by == 'u1' && !b.runs.u1); R.bnrRaise(b, 'u5', 'u5', 'fremen', 0); R.bnrMerge(b, 'u5', 'T'); assert(b.runs.T.by == 'u1' && !b.runs.u5); assert(!R.bnrMerge(b, 'T', 'T'))
  assert.strictEqual(R.bnrCloth('smugglers'), 'contrebande'); assert.strictEqual(R.bnrCloth('fremen'), 'fremen')
}

function game(source) {
  const w = makeWorld(5), party = {}, env = { home: true, base: true, paid: {}, peace: 1, faction: {}, high: GROUND, towns: [[0, 0]], room: 99 }
  const extra = {
    planParty: id => party[id] || null, opsLoaded: (s, at) => w.loaded(at.x, at.z), opsHigh: () => env.high, opsRoom: (s, d, n) => Math.min(n, env.room), crsTowns: () => env.towns, CRS_CLEAR: 110,
    councilHere: p => Math.hypot(p.x, p.z) < 60 && env.home ? {} : null, immInBase: p => Math.hypot(p.x, p.z) < 60, getFaction: p => env.faction[p.username] || '', direction: () => 'north',
    DUNE_SIDES: { fremen: { enemies: ['harkonnen'] } }, FRONT_FOES: { harkonnen: ['harkonnen_trooper'] }, DV_PLANETS: { arrakis: { dim: DIM } }, routesPay: (p, n) => { env.paid[p.username] = (env.paid[p.username] || 0) + n; env.log.push('pay') },
    Java: { loadClass: () => function (a, b, c, d, e, f) { this.has = q => q.x >= a && q.x <= d && q.y >= b && q.y <= e && q.z >= c && q.z <= f } },
    resWake: (s, where, type, tags, name) => { w.entities.filter(q => q.tags.contains('bnr_here')).forEach(q => { const k = add(type, q.x, q.y, q.z, tags.replace(/"/g, '').split(',')); k.look = name; q.discard() }) }
  }
  env.log = []; env.notes = {}
  extra.playNote = (s, words) => { assert(/^[a-z_|]{1,40}$/.test(words), 'the log would not write ' + words); env.notes[words] = (env.notes[words] || 0) + 1 }
  extra.fieldFighters = x => { env.hunted.push(x.username) }
  const add = (type, x, y, z, tags) => { const en = new Entity(w, type, x, y, z, tags); w.entities.push(en); return en }
  const files = ['dune_long.js', ENGINE, GAME], real = fs.readFileSync
  fs.readFileSync = (f, o) => { const n = path.basename(String(f)); return n == ENGINE || n == GAME ? source(n) : real(f, o) }
  const start = () => {
    const a = boot(w, files, ['bnrCard', 'bnrDo', 'bnrDeed', 'bnrLoad', 'bnrHunted'], extra), run = a.s.runCommandSilent, lv = a.s.getLevel(DIM)
    lv.getEntitiesWithin = box => w.entities.filter(q => box.has(q))
    a.s.getWorldData = () => ({ getDifficulty: () => ({ getId: () => env.peace }) })
    w.players.forEach(p => { p.server = a.s; p.level = lv })
    a.s.runCommandSilent = cmd => {
      const m = /run summon minecraft:marker (\S+) (\S+) (\S+)/.exec(cmd)
      if (m) { add('minecraft:marker', +m[1], +m[2], +m[3], ['bnr_here']); return }
      return run(cmd)
    }
    return a
  }
  try {
    const p = player(w, 'Ann', 3, 0), q = player(w, 'Bob', 4, 0), z = player(w, 'Zed', 5, 0)
    ;[p, q, z].forEach(x => { env.faction[x.username] = 'fremen'; x.mainHandItem = { id: 'minecraft:air' }; x.offHandItem = { id: 'minecraft:air' }; x.isSpectator = () => false; x.isCreative = () => !!x.free })
    party['id-Ann'] = 'T'; party['id-Bob'] = 'T'
    let api = start(), g = api.g, s = api.s
    const last = who => who.told[who.told.length - 1], run = () => g.bnrLoad(s).runs.T, keepers = () => w.entities.filter(e => e.alive && e.tags.contains('bnr_keeper')), foes = () => w.entities.filter(e => e.alive && e.tags.contains('bnr_foe'))
    const go = (x, ...who) => who.forEach((k, i) => { k.x = x + i; k.z = 0 }), flag = { id: 'dune:etendard_fremen' }, deeds = (who, n) => { for (let i = 0; i < n; i++) g.bnrDeed(who, 5, 'k' + (env.k = (env.k || 0) + 1), 'fremen') }
    // closed by default
    g.bnrCard(s, p); assert.strictEqual(last(p), 'bnr.closed'); g.bnrDo(s, p, 'raise'); assert.strictEqual(last(p), 'bnr.closed'); assert(!run())
    w.data.dune_banner_on = true
    // the flagpole of the House, in a colony: its bearer comes, alone; not for another House's
    for (let x = -4; x <= 6; x++) for (let v = -4; v <= 4; v++) w.blocks[`${x},${GROUND - 1},${v}`] = { id: 'minecraft:stone' }
    const mast = add('minecraft:item_display', 1.5, GROUND, 0.5, ['dune_drapeau']); let cloth = 'dune:mat_harkonnen'; mast.nbt = { getCompound: () => ({ getString: () => cloth }) }
    g.bnrDo(s, p, 'raise'); assert.strictEqual(last(p), 'bnr.far', 'another House'); seconds(w, api, 20); assert.strictEqual(keepers().length, 0); cloth = 'dune:mat_fremen'
    seconds(w, api, 5); assert.strictEqual(keepers().length, 0, 'not at the first look'); seconds(w, api, 12); assert.strictEqual(keepers().length, 1); assert(keepers()[0].look.includes('fremennaib'))
    add('dune_creatures:atreides_trooper', 2.5, GROUND, 0.5, ['bnr_keeper', 'bnr_at_1_' + GROUND + '_0']); seconds(w, api, 7); assert.strictEqual(keepers().length, 1, 'never two')
    // he runs after an enemy: still one, brought back
    const far = keepers()[0]; far.x = 13; far.z = 5; seconds(w, api, 26); assert.strictEqual(keepers().length, 1, 'one, even when he runs'); assert(Math.hypot(far.x - 1.5, far.z - 0.5) <= 4, 'brought back')
    // he walked away with the player beside him: he still speaks for his flagpole, and is brought back from there
    const px = p.x, pz = p.z, bx = q.x, dx = z.x; q.x = z.x = 900; Object.assign(p, { x: 17.5, z: 0.5 }); g.bnrDo(s, p, 'raise'); assert.strictEqual(last(p), 'bnr.far', 'far from the flagpole and from its keeper')
    Object.assign(far, { x: 16.5, z: 0.5 }); g.bnrDo(s, p, 'raise'); assert.strictEqual(last(p), 'bnr.empty', 'the keeper who walked away knows nothing')
    seconds(w, api, 7); assert(Math.hypot(far.x - 1.5, far.z - 0.5) <= 4, 'nobody at the flagpole: he is not brought back'); Object.assign(p, { x: px, z: pz }); q.x = bx; z.x = dx
    env.home = false; g.bnrDo(s, p, 'raise'); assert.strictEqual(last(p), 'bnr.far'); env.home = true
    env.peace = 0; g.bnrCard(s, p); assert.strictEqual(last(p), 'bnr.peace'); env.peace = 1
    // raised with the standard in a hand
    g.bnrDo(s, p, 'raise'); assert.strictEqual(last(p), 'bnr.empty'); p.offHandItem = flag; g.bnrDo(s, p, 'raise'); assert(run() && run().by == 'id-Ann'); g.bnrDo(s, q, 'raise'); assert.strictEqual(run().by, 'id-Ann')
    // deeds: not at home, not for another House, not with the standard put away, not far from it, not by a stranger
    deeds(p, 1); assert.strictEqual(run().pts, 0, 'at home'); go(500, p, q, z)
    g.bnrDeed(p, 5, 'x', 'atreides'); p.offHandItem = { id: 'minecraft:air' }; deeds(p, 1); p.offHandItem = flag; deeds(z, 1); q.x = 600; deeds(q, 1); q.x = 501; assert.strictEqual(run().pts, 0)
    deeds(q, 1); assert.strictEqual(run().pts, 5); assert.strictEqual(foes().length, 0); deeds(p, 1)
    // the ambush: outside, on the ground, away from the towns, not for a builder
    env.high = 0; seconds(w, api, 3); assert.strictEqual(foes().length, 0, 'in the air'); env.high = GROUND; p.free = true; seconds(w, api, 3); assert.strictEqual(foes().length, 0); p.free = false
    env.towns = [[500, 60]]; seconds(w, api, 3); assert.strictEqual(foes().length, 0, 'near a town'); env.towns = [[0, 0]]; p.offHandItem = { id: 'minecraft:air' }; seconds(w, api, 3); assert.strictEqual(foes().length, 0); p.offHandItem = flag
    seconds(w, api, 3); assert.strictEqual(foes().length, 4, 'three and one for the companion'); assert(q.told.includes('bnr.ambush') && !z.told.includes('bnr.ambush')); assert(foes().every(e => /PersistenceRequired:1b.*DeathLootTable:"minecraft:empty"/.test(e.summoned)))
    // its soldiers aim at a player only when he carries the tag of dune_field.js
    const hunted = () => { env.hunted = []; const on = g.bnrHunted(s); return [on].concat(env.hunted.sort()) }
    w.players = [p, q, z]; const zx = z.x; z.x = 900; eq(hunted(), [true, 'Ann', 'Bob'], 'those near, the companion too'); p.free = true; eq(hunted(), [true, 'Bob'], 'not a builder'); p.free = false
    q.alive = false; eq(hunted(), [true, 'Ann'], 'not the dead'); q.alive = true; z.x = zx
    foes().slice(0, 3).forEach(e => kill(w, api, e, p)); assert.strictEqual(hunted()[0], true, 'one is left'); assert.strictEqual(run().grade, 0); kill(w, api, foes()[0], p); assert.strictEqual(run().grade, 1); assert.strictEqual(last(q), 'bnr.won'); eq(hunted(), [false], 'over')
    // a restart keeps the banner; strays of the ambush do not come back
    deeds(p, 1); seconds(w, api, 95); assert(foes().length > 0); const were = foes(); were.forEach(e => { e.alive = false }); eq(hunted(), [false], 'none in the world'); were.forEach(e => { e.alive = true }); api = start(); g = api.g; s = api.s
    const stray = { entity: foes()[0], stop: false, cancel() { this.stop = true } }; api.fire('EntityEvents.spawned', stray, 'dune_creatures:harkonnen_trooper'); assert(stray.stop, 'stray'); foes().forEach(e => e.discard()); assert.strictEqual(run().grade, 1); assert.strictEqual(run().pts, 15)
    // the carrier leaves: a pause, the enemy goes, nothing is lost and nothing is gained
    seconds(w, api, 3); assert(foes().length > 0); w.players = [q, z]; seconds(w, api, 3); assert.strictEqual(foes().length, 0, 'recalled'); assert.strictEqual(run().grade, 1); deeds(q, 1); assert.strictEqual(run().pts, 15)
    go(3, q); g.bnrDo(s, q, 'take'); assert.strictEqual(run().by, 'id-Bob'); assert.strictEqual(run().grade, 0); w.players = [p, q, z]; go(2, p); g.bnrDo(s, p, 'take'); assert.strictEqual(run().by, 'id-Bob', 'its carrier is here')
    // too long: the enemy withdraws, no grade
    q.mainHandItem = flag; go(500, q, p, z); deeds(p, 1); seconds(w, api, 95); assert(foes().length > 0); seconds(w, api, 305); assert.strictEqual(foes().length, 0); assert.strictEqual(run().grade, 0); assert(q.told.includes('bnr.gone'))
    // the fall with a companion near, then alone
    const down = who => { who.alive = false; api.fire('EntityEvents.death', { entity: who, source: {} }, 'minecraft:player'); who.alive = true }
    run().grade = 2; run().pts = 40; down(p); assert.strictEqual(run().by, 'id-Bob', 'only the carrier'); down(q); assert.strictEqual(run().by, 'id-Ann'); assert.strictEqual(run().grade, 1); assert.strictEqual(run().pts, 14)
    // the pay: at the foot of the flagpole, to those who took part, once, written before
    g.bnrDo(s, p, 'cash'); assert.strictEqual(last(p), 'bnr.far'); assert(run()); go(3, p, q, z); z.x = 4; g.bnrDo(s, q, 'cash'); assert(run(), 'only the carrier'); g.bnrDo(s, z, 'cash'); assert(run())
    p.offHandItem = { id: 'minecraft:air' }; g.bnrDo(s, p, 'cash'); assert.strictEqual(last(p), 'bnr.empty'); p.offHandItem = flag
    env.log = []; const put = w.data.dune_banner; g.bnrDo(s, p, 'cash'); g.bnrDo(s, p, 'cash'); eq(env.paid, { Bob: 27, Ann: 28 }); assert(!run()); assert.notStrictEqual(JSON.stringify(w.data.dune_banner), JSON.stringify(put))
    api = start(); g = api.g; s = api.s; assert(!run(), 'written')
    // alone: lost, and the enemy goes home
    party['id-Bob'] = null; g.bnrDo(s, p, 'raise'); go(500, p, q, z); deeds(p, 2); seconds(w, api, 3); assert.strictEqual(foes().length, 3); down(p); assert(!run()); assert.strictEqual(foes().length, 0); assert.strictEqual(last(p), 'bnr.lost'); api = start(); g = api.g; s = api.s; assert(!run(), 'the loss is written')
    // another House: its bounty stays behind
    go(3, p); g.bnrDo(s, p, 'raise'); run().grade = 1; run().pts = 20; run().house = 'atreides'; g.bnrDo(s, p, 'cash'); assert(!run()); eq(env.paid, { Bob: 27, Ann: 28 })
    // lowered with nothing on it
    g.bnrDo(s, p, 'raise'); g.bnrDo(s, p, 'cash'); assert(!run()); eq(env.paid, { Bob: 27, Ann: 28 })
    // no flagpole, no bearer
    mast.discard(); seconds(w, api, 14); assert.strictEqual(keepers().length, 0)
    assert.deepStrictEqual(w.bad, [])
    // what the play log was told (dune_playlog.js)
    eq(env.notes, { 'banner|raised|fremen': 4, 'banner|ambush|harkonnen': 5, 'banner|grade|one': 1, 'banner|ambush_gone': 2, 'banner|taken': 1, 'banner|taken_after_death': 1,
      'banner|paid|one': 1, 'banner|lost|death': 1, 'banner|lost|house_left': 1, 'banner|lowered': 1 })
  } finally { fs.readFileSync = real }
}

const texts = { [ENGINE]: read(ENGINE).replace(/\r/g, ''), [GAME]: read(GAME).replace(/\r/g, '') }
rules(f => texts[f]); game(f => texts[f])
// what the other scripts must keep
assert(read('dune_factions.js').includes("bnrDeed(p, n, why, f)")); assert(read('dune_ops.js').includes("'bnr_foe'"))

const DEFECTS = [
  ...["bnrNote(s, 'raised|' + house)", "bnrNote(s, 'ambush|' + foe)", "bnrNote(s, 'grade|' + BNR_WORDS[run.grade])", "bnrNote(s, 'ambush_gone')", "bnrNote(s, 'taken')", "bnrNote(s, 'taken_after_death')",
    "bnrNote(s, 'lost|death')", "bnrNote(s, 'lost|house_left')", "bnrNote(s, done.sum ? 'paid|' + BNR_WORDS[done.grade] : 'lowered')"].map(note => [GAME, note, '']),
  [GAME, "'paid|' + BNR_WORDS[done.grade]", "'paid|' + done.grade"],
  [GAME, 'return marks.length > 0 && bnrMasts(', 'return false && bnrMasts('], [GAME, 'return marks.length > 0 && bnrMasts(p.level, p.x, p.y, p.z, house, BNR_WIDE).some(m => marks.indexOf(bnrMark(m)) >= 0)', 'return bnrMasts(p.level, p.x, p.y, p.z, house, BNR_WIDE).length > 0'],
  [GAME, 'house, BNR_WIDE)   // as far', 'house)   // as far'],
  [GAME, '.forEach(p => fieldFighters(p))', ''], [GAME, 'p.isAlive() == true && !p.isCreative()', 'p.isAlive() == true'], [GAME, 'p => p.isAlive() == true && !p', 'p => !p'], [GAME, '    left = true\n', ''],
  [GAME, 'Math.hypot(p.x - en.x, p.z - en.z) <= BNR.near', 'true'], [GAME, "    if (!men.length) return\n", ''],
  [ENGINE, 'if (book.runs[id]) return false', ''], [ENGINE, 'BNR.deed, ', ''], [ENGINE, 'BNR.same - got, ', ''], [ENGINE, ', BNR.most - run.pts', ''], [ENGINE, ' && now >= run.next', ''],
  [ENGINE, 'if (run.grade < BNR.steps.length) run.grade++', 'run.grade++'], [ENGINE, 'return run.grade ?', 'return true ?'], [ENGINE, 'run.grade--;', ''], [ENGINE, 'run.pts = Math.min(run.pts, BNR.steps[run.grade] - 1)', ''],
  [ENGINE, 'if (!to) { delete book.runs[id]; return null }', 'if (!to) return null'], [ENGINE, 'sum - each * (who.length - 1)', 'each'], [ENGINE, 'delete book.runs[id]\n  return { sum', 'return { sum'], [ENGINE, 'if (!book.runs[id]) book', 'book'],
  [GAME, "  if (!bnrOn(s)) return p.tell(TR('bnr.closed').color('gray'))\n  if (!p", '  if (!p'], [GAME, ' || run.house != f', ''], [GAME, ' || councilHere(c) != null', ''], [GAME, 'bnrFar(c, p) > BNR.near || ', ''], [GAME, '!bnrHolds(c, run.house)) return', 'false) return'],
  [GAME, 'if (Math.abs(p.y - floor) > BNR.high) return false', ''], [GAME, ' || towns.some(c => Math.hypot(c[0] - x, c[1] - z) < CRS_CLEAR)', ''], [GAME, 'p.isCreative() || ', ''], [GAME, 'c.isAlive() && bnrHolds(c, run.house)', 'c.isAlive()'],
  [GAME, 'if (f.down < f.come) return', ''], [GAME, '=> tags.contains(bnrMem.foes[id].tag) == true)) e.cancel()', '=> true)) e.stop'], [GAME, 'if (c && now < bnrMem.foes[id].until) return', 'if (now < bnrMem.foes[id].until) return'], [GAME, ' || run.by != String(p.uuid)', ''],
  [GAME, 'bnrSave(s)\n  if (!left)', 'if (!left)'], [GAME, "  if (!left) {\n    bnrRecall(s, id)", '  if (!left) {'], [GAME, 'if (bnrCarrier(s, run)) return bnrCard(s, p)', ''], [GAME, 'if (run.by != me) return bnrCard(s, p)', ''],
  [GAME, "  bnrSave(s)   // before the pay: a second click finds nothing\n", ''], [GAME, 'list.slice(1).forEach(en => en.discard())', ''], [GAME, 'bnrMem.gone[k] >= 2', 'bnrMem.gone[k] >= 1'], [GAME, 'if (bnrMem.gone[k] >= 2) en.discard()', ''], [GAME, 'bnrBearers(level, m.x, m.y, m.z, BNR_WIDE)', 'bnrBearers(level, m.x, m.y, m.z, 4)'], [GAME, 'if (spot) en.teleportTo', 'if (false) en.teleportTo'], [GAME, 'if (seen[k]) return', ''],
  [GAME, "if (councilHere(p) == null || BNR_LOOKS[house] == null) return false", 'if (BNR_LOOKS[house] == null) return false'], [GAME, 'if (run.house != house) {', 'if (false) {'], [GAME, " && String(en.nbt.getCompound('item').getString('id')) == id", '']
]
// the entry of the guide says the numbers of the rules, in every language (tools/front_guide.py)
{
  const dir = path.join(__dirname, '../server/kubejs/assets/dune/patchouli_books/guide'), langs = fs.readdirSync(dir).filter(l => fs.existsSync(dir + '/' + l + '/entries/front.json'))
  assert.strictEqual(langs.length, 11)
  langs.forEach(l => {
    const page = JSON.parse(fs.readFileSync(dir + '/' + l + '/entries/front.json', 'utf8')).pages.filter(p => p.anchor == 'banner')[0]
    eq(page.text.replace(/\$\([^)]*\)/g, ' ').match(/\d+/g).map(Number), [5, 64], l)
  })
  assert(/BNR_WORDS = \[('[a-z]+', ){5}'[a-z]+'\]/.test(texts[GAME]), 'a word for no grade and for each of the five')
  assert(/steps: \[(\d+, ){4}\d+\]/.test(texts[ENGINE]) && /near: 64,/.test(texts[ENGINE]), 'five grades, 64 blocks')
}
let seen = 0
DEFECTS.forEach(([file, from, to]) => {
  const src = texts[file]
  assert(src.includes(from), 'defect not found: ' + from)
  const bad = f => f == file ? src.replace(from, () => to) : texts[f]
  let caught = ''
  try { rules(bad); game(bad) } catch (err) { caught = String(err.message).split('\n')[0] }
  if (!caught) { console.log('NOT SEEN: ' + from); process.exitCode = 1; return }
  if (process.env.SHOW) console.log(from.slice(0, 50), '->', caught)
  seen++
})
console.log('banner in the field: rules, bearer, deeds, ambush, fall, pay; ' + seen + ' of ' + DEFECTS.length + ' injected defects seen')
