// The trophy hall (dune_trophyhall_engine.js, dune_trophyhall.js): node tools/test_trophyhall.js
// 1. the rules  2. the stand, its keeper, the choice and the road on a false server  3. injected defects: each must be seen
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path')
const { makeWorld, boot, player, seconds, kill, read, GROUND, DIM } = require('./fake_game.js')
const eq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, m)
const ENGINE = 'dune_trophyhall_engine.js', GAME = 'dune_trophyhall.js', BLOCK = 'dune:trophy_stand'

function rules(source) {
  const c = vm.createContext({})
  vm.runInContext(source(ENGINE) + ';this.R = { THR, THR_POWERS, thrBook, thrSettle, thrForget, thrMerge, thrChoose, thrTurn, thrOwner }', c)
  const R = c.R, b = R.thrBook(), at = n => [DIM, n, 64, 0], all = Object.keys(R.THR_POWERS)
  assert.strictEqual(R.thrChoose(b, 'a', 'fremen', all, ['u1'], 0).why, 'none')
  assert.strictEqual(R.thrSettle(b, 'a', at(1)), ''); assert.strictEqual(R.thrSettle(b, 'b', at(1)), 'other')
  assert.strictEqual(R.thrChoose(b, 'a', 'fremen', ['atreides'], ['u1'], 0).why, 'missing'); assert.strictEqual(R.thrChoose(b, 'a', 'x', ['x'], ['u1'], 0).why, 'missing')
  assert.strictEqual(R.thrChoose(b, 'a', 'fremen', all, [], 0).why, 'none')
  eq(R.thrChoose(b, 'a', 'fremen', all, ['u1', 'u2'], 0), { why: '', lost: [] })
  assert.strictEqual(R.thrChoose(b, 'a', 'corrino', all, ['u1'], R.THR.wait - 1).why, 'wait')
  // moving the stand does not shorten the wait
  R.thrSettle(b, 'a', at(2)); assert.strictEqual(R.thrChoose(b, 'a', 'corrino', all, ['u1'], R.THR.wait - 1).why, 'wait', 'moved'); assert.strictEqual(R.thrOwner(b, at(1)), null)
  R.thrForget(b, at(2)); R.thrSettle(b, 'a', at(3)); assert.strictEqual(R.thrChoose(b, 'a', 'corrino', all, ['u1'], R.THR.wait - 1).why, 'wait', 'broken and set down again')
  // a new choice: the absent lose the former one, a team never holds two
  eq(R.thrChoose(b, 'a', 'corrino', all, ['u1'], R.THR.wait), { why: '', lost: ['u2'] }); eq(Object.keys(b.out), ['u1'])
  // time of play, water on the way, the end
  let n = 0, sips = 0, r
  b.out.u1.k = 'atreides'
  while ((r = R.thrTurn(b, 'u1')) && !r.end) { n++; if (r.sip) sips++ }
  assert.strictEqual(n + 1, R.THR.last / R.THR.step); assert.strictEqual(sips, R.THR.last / R.THR.sip - 1); assert.strictEqual(R.thrTurn(b, 'u1'), null)
  b.out.u1 = { k: 'fremen', left: R.THR.sip + R.THR.step, t: 'a' }; assert(!R.thrTurn(b, 'u1').sip, 'water with one trophy only')
  // alone, then in a party
  const m = R.thrBook(); R.thrSettle(m, 'u9', at(5)); R.thrChoose(m, 'u9', 'fremen', all, ['u9'], 100); R.thrSettle(m, 'T', at(6))
  assert(R.thrMerge(m, 'u9', 'T') && !R.thrMerge(m, 'u9', 'T') && !R.thrMerge(m, 'T', 'T')); eq(m.halls, { T: { at: at(6), next: 100 + R.THR.wait } }); assert.strictEqual(m.out.u9.t, 'T')
}

function game(source) {
  const w = makeWorld(3), party = {}, env = { colony: true, roof: 90, worn: {}, drunk: 0, items: {} }
  const extra = {
    planParty: id => party[id] || null, opsLoaded: (s, at) => w.loaded(at.x, at.z), councilHere: () => env.colony ? {} : null, hydrate: () => { env.drunk++ }, $Hauteur: {},
    SCHOOL_POISONS: ['minecraft:poison'], Java: { loadClass: () => function (a, b, c, d, e, f) { this.has = q => q.x >= a && q.x <= d && q.y >= b && q.y <= e && q.z >= c && q.z <= f } },
    resWake: (s, where, type, tags, name) => { w.entities.filter(q => q.tags.contains('thr_here')).forEach(q => { const k = w.add(type, q.x, q.y, q.z, tags.replace(/"/g, '').split(',')); k.look = name; q.discard() }) }
  }
  const files = ['dune_long.js', ENGINE, GAME], real = fs.readFileSync
  fs.readFileSync = (f, o) => { const n = path.basename(String(f)); return n == ENGINE || n == GAME ? source(n) : real(f, o) }
  const start = () => {
    const a = boot(w, files, ['thrCard', 'thrTake', 'thrLoad', 'thrHas', 'thrNoise'], extra), run = a.s.runCommandSilent
    w.players.forEach(p => { p.server = a.s })
    a.s.getLevel(DIM).getEntitiesWithin = box => w.entities.filter(q => box.has(q))
    a.s.getLevel(DIM).getHeight = () => env.roof
    w.players.forEach(p => { p.level = a.s.getLevel(DIM) })
    a.s.runCommandSilent = cmd => {
      let m = /^attribute (\S+) \S+ modifier (add|remove)/.exec(cmd)
      if (m) { env.worn[m[1]] = m[2] == 'add'; return }
      m = /run attribute @e\[tag=thr_keeper,tag=(\S+),limit=1\] minecraft:generic\.movement_speed base set 0$/.exec(cmd)
      if (m) { w.entities.filter(q => q.alive && q.tags.contains(m[1])).slice(0, 1).forEach(q => { q.halts = (q.halts || 0) + 1 }); return }
      m = /^effect clear (\S+) (\S+)/.exec(cmd)
      if (m) { delete w.players.find(q => q.username == m[1]).fx[m[2]]; return }
      m = /run summon minecraft:marker (\S+) (\S+) (\S+)/.exec(cmd)
      if (m) { w.add('minecraft:marker', +m[1], +m[2], +m[3], ['thr_here']); return }
      return run(cmd)
    }
    return a
  }
  w.add = (type, x, y, z, tags) => { const { Entity } = require('./fake_game.js'); const en = new Entity(w, type, x, y, z, tags); w.entities.push(en); return en }
  const body = p => { p.fx = {}; p.fallDistance = 0; p.vehicle = null; p.potionEffects = { isActive: k => !!p.fx[k], add: k => { p.fx[k] = true } } }
  try {
    const p = player(w, 'Ann', 0, 0), q = player(w, 'Bob', 4, 0), z = player(w, 'Zed', 5, 0)
    ;[p, q, z].forEach(body); party['id-Ann'] = 'T'; party['id-Bob'] = 'T'
    let api = start(), g = api.g, s = api.s
    const last = who => who.told[who.told.length - 1], frames = {}
    const block = (x, zz) => ({ x, y: GROUND, z: zz, level: Object.assign({}, { dimension: { toString: () => DIM }, getEntitiesWithin: b => w.entities.filter(e => b.has(e)) }) })
    const ev = (who, x, zz, hand) => { const e = { player: who, server: s, hand: hand || 'MAIN_HAND', block: block(x, zz), stop: false, cancel: () => { e.stop = true } }; return e }
    const click = (who, x, zz, hand) => { const e = ev(who, x, zz, hand); api.fire('BlockEvents.rightClicked', e, BLOCK); return e.stop }
    const hang = (k, x, zz) => { frames[k] = w.add('minecraft:item_frame', x, GROUND + 1, zz, []); frames[k].getItem = () => ({ id: 'dune:trophy_' + k }) }
    const keepers = () => w.entities.filter(e => e.alive && e.tags.contains('thr_keeper')).length
    // closed by default
    g.thrCard(s, p); assert.strictEqual(last(p), 'thr.closed'); g.thrTake(s, p, 'fremen'); assert.strictEqual(last(p), 'thr.closed'); assert.strictEqual(g.thrNoise(p), 1)
    w.data.dune_trophies_on = true
    // the stand: in a colony; the keeper comes, alone
    w.blocks['1,' + GROUND + ',1'] = { id: BLOCK }; env.colony = false; api.fire('BlockEvents.placed', ev(p, 1, 1), BLOCK); assert.strictEqual(last(p), 'thr.colony')
    env.colony = true; api.fire('BlockEvents.placed', ev(p, 1, 1), BLOCK); assert.strictEqual(last(p), 'thr.placed')
    seconds(w, api, 5); assert.strictEqual(keepers(), 0, 'not at the first look'); seconds(w, api, 21); assert.strictEqual(keepers(), 1, 'one keeper')
    w.add('dune_creatures:atreides_trooper', 1.5, GROUND, 0.5, ['thr_keeper', 'thr_at_1_' + GROUND + '_1']); seconds(w, api, 6); assert.strictEqual(keepers(), 1, 'never two')
    // he runs after an enemy: still one, brought back; the keeper of another stand is left alone
    const far = w.entities.find(e => e.alive && e.tags.contains('thr_keeper')); far.x = 13; far.z = 5; seconds(w, api, 26); assert.strictEqual(keepers(), 1, 'one, even when he runs'); assert(Math.hypot(far.x - 1.5, far.z - 1.5) <= 3, 'brought back')
    assert.strictEqual(far.halts, 1, 'the keeper does not walk, told once')
    far.x = 4.1; far.z = 1.5; seconds(w, api, 6); assert(Math.hypot(far.x - 1.5, far.z - 1.5) <= 2, 'pushed off his stand: brought back')
    const other = w.add('dune_creatures:atreides_trooper', 3, GROUND, 1, ['thr_keeper', 'thr_at_9_' + GROUND + '_1']); g.thrLoad(s).halls.U = { at: [DIM, 9, GROUND, 1], next: 0 }; w.blocks['9,' + GROUND + ',1'] = { id: BLOCK }
    seconds(w, api, 6); assert.strictEqual(keepers(), 2, 'of another stand'); assert(other.alive)
    // the other team moves its hall far away: the keeper of its first stand does not stay behind
    g.thrLoad(s).halls.U.at = [DIM, 900, GROUND, 1]; seconds(w, api, 6); assert.strictEqual(keepers(), 1, 'the keeper of a stand left behind'); assert(!other.alive)
    delete g.thrLoad(s).halls.U; delete w.blocks['9,' + GROUND + ',1']
    // the trophies around it, and only those
    g.thrCard(s, p); assert.strictEqual(last(p), 'thr.empty'); hang('fremen', 3, 3); hang('harkonnen', -3, 2); hang('atreides', 0, 5); hang('corrino', 2, 5); hang('bene_gesserit', 4, 5); hang('smugglers', 40, 0)
    assert(!click(p, 1, 1, 'OFF_HAND')); assert(click(p, 1, 1)); click(z, 1, 1); assert.strictEqual(last(z), 'thr.other')
    g.thrTake(s, p, 'smugglers'); assert.strictEqual(last(p), 'thr.missing', 'a trophy too far')
    env.roof = GROUND; g.thrTake(s, p, 'fremen'); assert.strictEqual(last(p), 'thr.roof'); env.roof = 90
    env.colony = false; g.thrTake(s, p, 'fremen'); assert.strictEqual(last(p), 'thr.colony'); env.colony = true
    g.thrTake(s, z, 'fremen'); assert.strictEqual(last(z), 'thr.far', 'another team')
    // the choice: the companions who are there, not the stranger; twice the same click is one choice
    g.thrTake(s, p, 'harkonnen'); assert(g.thrHas(p, 'harkonnen') && g.thrHas(q, 'harkonnen') && !g.thrHas(z, 'harkonnen')); assert(env.worn.Ann && env.worn.Bob)
    g.thrTake(s, p, 'fremen'); assert.strictEqual(last(p), 'thr.wait'); assert(g.thrHas(p, 'harkonnen'))
    // a new choice after the wait, one companion far away: they lose the old one
    q.x = 100; g.thrLoad(s).halls.T.next = 0; g.thrTake(s, p, 'fremen'); assert(g.thrHas(p, 'fremen') && !g.thrHas(q, 'harkonnen')); assert(!env.worn.Ann && !env.worn.Bob, 'the body forgets'); assert.strictEqual(last(q), 'thr.replaced')
    assert.strictEqual(g.thrNoise(p), 0.5); assert.strictEqual(g.thrNoise(q), 1)
    // a restart keeps the choice and the wait; time runs only for those who play
    const before = g.thrLoad(s).out['id-Ann'].left
    api = start(); g = api.g; s = api.s; assert(g.thrHas(p, 'fremen'), 'kept'); g.thrTake(s, p, 'corrino'); assert.strictEqual(last(p), 'thr.wait', 'the wait is kept')
    seconds(w, api, 10); assert.strictEqual(g.thrLoad(s).out['id-Ann'].left, before - 200, 'time of play')
    // water, poison, fall
    const give = k => { g.thrLoad(s).out['id-Ann'] = { k, left: 48000, t: 'T' } }
    give('atreides'); seconds(w, api, 245); assert.strictEqual(env.drunk, 1, 'one sip in four minutes')
    p.fx['minecraft:poison'] = true; seconds(w, api, 1); assert(p.fx['minecraft:poison'], 'not with this one'); give('bene_gesserit'); seconds(w, api, 1); assert(!p.fx['minecraft:poison'])
    give('corrino'); p.fallDistance = 2; seconds(w, api, 1); assert(!p.fx['minecraft:slow_falling']); p.fallDistance = 9; seconds(w, api, 1); assert(p.fx['minecraft:slow_falling'])
    // the end of the time, then death
    give('harkonnen'); g.thrLoad(s).out['id-Ann'].left = 100; env.worn.Ann = true; seconds(w, api, 6); assert(!g.thrHas(p, 'harkonnen') && !env.worn.Ann, 'the end'); assert(p.told.includes('thr.end'))
    give('fremen'); seconds(w, api, 6); assert(JSON.stringify(w.data).includes('id-Ann')); p.type = 'minecraft:player'; api.fire('EntityEvents.death', { entity: p }, 'minecraft:player'); assert(!g.thrHas(p, 'fremen'), 'dies with its bearer')
    assert(!JSON.stringify(w.data).includes('id-Ann'), 'the death is written')
    // broken: the keeper leaves; gone without a word: the same
    api.fire('BlockEvents.broken', ev(p, 1, 1), BLOCK); assert.strictEqual(keepers(), 0, 'the keeper leaves'); g.thrLoad(s).halls.T.next = 0; g.thrTake(s, p, 'fremen'); assert.strictEqual(last(p), 'thr.far')
    click(p, 1, 1); seconds(w, api, 11); assert.strictEqual(keepers(), 1); delete w.blocks['1,' + GROUND + ',1']; g.thrTake(s, p, 'fremen'); assert.strictEqual(last(p), 'thr.far', 'no stand, no breath')
    // closed again: nothing works any more
    give('fremen'); w.data.dune_trophies_on = false; assert.strictEqual(g.thrNoise(p), 1, 'closed'); eq(w.bad, [])
  } finally { fs.readFileSync = real }
}
const texts = { [ENGINE]: read(ENGINE).replace(/\r/g, ''), [GAME]: read(GAME).replace(/\r/g, '') }, plain = f => texts[f]
rules(plain); game(plain)
// each power has its trophy, its texts and the place where it works
const root = path.join(__dirname, '../server/kubejs'), en = JSON.parse(fs.readFileSync(root + '/assets/dune/lang/en_us.json', 'utf8'))
;['atreides', 'harkonnen', 'fremen', 'bene_gesserit', 'smugglers', 'corrino'].forEach(k => { assert(texts[ENGINE].includes(`  ${k}: '`), k); assert(en['dune.thr.of.' + k] && en['dune.thr.gives.' + k]); assert(fs.existsSync(root + `/assets/dune/models/item/trophy_${k}.json`)) })
assert(read('dune_survival.js').includes('thrNoise(p)')); assert((read('dune_storms.js').match(/if \(!breath\)/g) || []).length == 2)
;['blockstates', 'models/block', 'models/item'].forEach(d => assert(fs.existsSync(root + `/assets/dune/${d}/trophy_stand.json`)))

const DEFECTS = [
  [ENGINE, 'next: book.halls[id] ? book.halls[id].next : 0', 'next: 0'], [ENGINE, "return who == id ? '' : 'other'", "return ''"], [ENGINE, '|| shown.indexOf(k) < 0', ''], [ENGINE, "if (now < hall.next) return { why: 'wait' }", ''],
  [ENGINE, 'book.out[u].t == id || ', ''], [ENGINE, 'hall.next = now + THR.wait', ''], [ENGINE, 'team.next = Math.max(team.next, mine.next)', ''], [ENGINE, '  delete book.halls[own]\n', ''],
  [ENGINE, 'r.left -= THR.step', 'r.left -= 1'], [ENGINE, '{ delete book.out[uuid]; return', '{ return'], [ENGINE, "r.k == 'atreides' && ", ''], [ENGINE, 'if (!who.length)', 'if (false)'],
  [GAME, "if (!thrOn(s)) return p.tell(TR('thr.closed').color('gray'))\n  let id = thrTeam(s, p), book = thrLoad(s), hall = book.halls[id]\n", 'let id = thrTeam(s, p), book = thrLoad(s), hall = book.halls[id]\n'],
  [GAME, "if (!s || !thrOn(s)) return false", ''], [GAME, '  thrStray(book, people)\n', ''], [GAME, 'list.slice(1).forEach(en => en.discard())', ''], [GAME, "if (!en.getTags().contains('thr_still')) {", 'if (false) {'], [GAME, "      en.addTag('thr_still')\n", ''], [GAME, 'en.z - at[3] - 0.5) > 2 ?', 'en.z - at[3] - 0.5) > 3 ?'], [GAME, 'thrMem.gone[k] >= 2', 'thrMem.gone[k] >= 1'], [GAME, 'thrAround(level, at, 24, 16)', 'thrAround(level, at, 3, 3)'], [GAME, 'if (spot) en.teleportTo', 'if (false) en.teleportTo'], [GAME, 'contains(mark)', "contains('thr_keeper')"], [GAME, 'thrAround(level, at, THR.reach, THR.high)', 'thrAround(level, at, 99, THR.high)'],
  [GAME, " && (planParty(String(q.uuid)) || String(q.uuid)) == id", ''], [GAME, 'if (done.lost.indexOf(u) >= 0) { thrBody(s, q);', 'if (done.lost.indexOf(u) >= 0) {'], [GAME, "if (done.why) return p.tell(TR('thr.' + done.why, String(thrMinutes(hall.next - now))).color('red'))\n  thrSave(s)", "if (done.why) return p.tell(TR('thr.' + done.why, String(thrMinutes(hall.next - now))).color('red'))"],
  [GAME, "councilHere(p) == null ? 'colony' : !thrRoof(p.level, hall.at) ? 'roof' : ''", "councilHere(p) == null ? 'colony' : ''"], [GAME, "councilHere(p) == null ? 'colony' : !thrRoof", '!thrRoof'], [GAME, "councilHere(p) == null ? 'colony' : thrSettle", 'thrSettle'],
  [GAME, "String(e.hand) != 'MAIN_HAND' || ", ''], [GAME, '  delete book.out[u]\n  thrSave(s)', '  delete book.out[u]'], [GAME, '  delete book.out[u]\n', ''], [GAME, 'if (r.end) { thrBody(s, p);', 'if (r.end) {'],
  [GAME, 'p.fallDistance > THR.fall && ', ''], [GAME, 'thrKeepers(e.block.level, thrAt(e.block)).forEach(en => en.discard())', ''], [GAME, "if (String(p.level.getBlock(hall.at[1], hall.at[2], hall.at[3]).id) != THR_BLOCK)", 'if (false)']
]
let seen = 0
DEFECTS.forEach(([file, from, to]) => {
  const src = texts[file]
  assert(src.includes(from), 'defect not found: ' + from)
  const bad = f => f == file ? src.replace(from, to) : texts[f]
  let caught = ''
  try { rules(bad); game(bad) } catch (err) { caught = String(err.message).split('\n')[0] }
  assert(caught, 'not seen: ' + from)
  if (process.env.SHOW) console.log(from.slice(0, 50), '->', caught)
  seen++
})
// the page of the guide says the numbers of the rules, in every language (tools/trophyhall_guide.py)
{
  const dir = path.join(__dirname, '../server/kubejs/assets/dune/patchouli_books/guide'), langs = fs.readdirSync(dir).filter(l => fs.existsSync(dir + '/' + l + '/entries/equipe.json'))
  const n = k => { const m = texts[ENGINE].match(new RegExp('[{ ]' + k + ': (\\d+)')); return Number(m[1]) }
  assert.strictEqual(langs.length, 11)
  langs.forEach(l => {
    const page = JSON.parse(fs.readFileSync(dir + '/' + l + '/entries/equipe.json', 'utf8')).pages.filter(p => p.anchor == 'trophies')[0]
    eq(page.text.replace(/\$\([^)]*\)/g, ' ').match(/\d+/g).map(Number), [n('reach'), n('last') / 1200, n('wait') / 1200], l)
  })
}
console.log('trophy hall: rules, stand, keeper, choice, road; ' + seen + ' injected defects seen')
