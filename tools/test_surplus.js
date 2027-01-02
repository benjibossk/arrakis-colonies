// The surplus counter (dune_surplus_engine.js, dune_surplus.js): node tools/test_surplus.js
// 1. the rules  2. the desk, its barrels and its shop on a false server  3. injected defects: each must be seen
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path')
const { makeWorld, boot, player, seconds, read, GROUND, DIM } = require('./fake_game.js')
const eq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, m)
const ENGINE = 'dune_surplus_engine.js', GAME = 'dune_surplus.js', ALLOY = 'create:andesite_alloy', BRASS = 'create:brass_casing', TUBE = 'create:electron_tube', FINE = 'create:precision_mechanism'

function rules(source) {
  const c = vm.createContext({})
  vm.runInContext(source(ENGINE) + ';this.R = { SUR, SUR_GOODS, SUR_SHOP, surNew, surPrice, surWorth, surWeigh, surTurn, surBuy, surPurse, surMerge, surPlace, surRemove, surOwner, surPercent }', c)
  const R = c.R, r = R.surNew()
  assert.strictEqual(R.surPrice(r), 20)
  for (let i = 0; i < 40; i++) R.surWeigh(r, ALLOY)
  assert.strictEqual(R.surWorth(r, ALLOY), 25, 'one good only is worth a quarter')
  assert.strictEqual(r.got, 0, 'forty lots of the cheapest good alone are not yet a token')
  R.surWeigh(r, BRASS); assert(R.surWorth(r, ALLOY) > 25, 'other goods let the price climb back')
  // four goods in turn never tire the counter
  const mix = R.surNew(), four = [ALLOY, BRASS, TUBE, 'create:brass_sheet']
  for (let i = 0; i < 40; i++) R.surWeigh(mix, four[i % 4])
  assert(four.every(id => R.surWorth(mix, id) >= 88), 'a varied workshop is paid in full')
  assert(mix.got >= 3 && mix.got <= 6, 'forty varied lots: ' + mix.got)
  assert(R.surPrice(mix) > 20, 'the next token is dearer')
  mix.got = 5000; assert.strictEqual(R.surPrice(mix), 140, 'and there is a limit')
  // whole lots only, listed goods only, six in a turn
  const t = R.surNew(); eq(R.surTurn(t, { [ALLOY]: 63, 'minecraft:diamond': 640 }), { take: {}, won: 0 })
  const out = R.surTurn(t, { [ALLOY]: 640, [BRASS]: 130 })
  assert.strictEqual(Object.values(out.take).reduce((a, b) => a + b), R.SUR.turn * 64); assert.strictEqual(out.take[BRASS], 128, 'never more than there is')
  // the shop
  const b = R.surNew(); b.got = 1; assert.strictEqual(R.surBuy(b, 6), null); assert.strictEqual(R.surPurse(b), 1)
  assert(R.surBuy(b, 0)); assert.strictEqual(R.surPurse(b), 0); assert.strictEqual(R.surBuy(b, 0), null); assert.strictEqual(R.surBuy(b, 99), null)
  assert(R.SUR_SHOP.every(x => /^dune:sur_/.test(x.id) && x.id != 'dune:sur_scale'), 'decorations only')
  // the desks
  const book = { teams: {} }, at = n => [DIM, n, 64, 0]
  assert.strictEqual(R.surPlace(book, 'a', at(1)), ''); assert.strictEqual(R.surPlace(book, 'a', at(1)), ''); assert.strictEqual(book.teams.a.sc.length, 1)
  assert.strictEqual(R.surPlace(book, 'b', at(1)), 'other'); R.surPlace(book, 'a', at(2)); R.surPlace(book, 'a', at(3)); assert.strictEqual(R.surPlace(book, 'a', at(4)), 'many')
  assert(R.surRemove(book, at(2)) && !R.surRemove(book, at(2)))
  // alone, then in a team: nothing doubled, nothing lost
  book.teams.a.got = 4; book.teams.a.used = 1; book.teams.a.given = true; book.teams.t = R.surNew(); book.teams.t.got = 2
  assert(R.surMerge(book, 'a', 't')); assert(!book.teams.a && R.surPurse(book.teams.t) == 5 && book.teams.t.given && book.teams.t.sc.length == 2)
  assert(!R.surMerge(book, 'a', 't') && !R.surMerge(book, 't', 't') && book.teams.t)
}

function game(source) {
  const w = makeWorld(3), party = {}, near = { on: true }
  const extra = { planParty: id => party[id] || null, smugNear: () => near.on, opsLoaded: (s, at) => w.loaded(at.x, at.z), ctItem: id => ({ translate: id }) }
  const files = ['dune_long.js', ENGINE, GAME]
  const real = fs.readFileSync
  fs.readFileSync = (f, o) => { const n = path.basename(String(f)); return n == ENGINE || n == GAME ? source(n) : real(f, o) }
  const names = ['surCard', 'surList', 'surTake', 'surDesk', 'surLoad', 'surCounter', 'surPoll']
  const start = () => { const a = boot(w, files, names, extra); w.players.forEach(p => { p.server = a.s }); return a }
  try {
    const p = player(w, 'Ann', 0, 0), q = player(w, 'Bob', 4, 0)
    let api = start(), g = api.g, s = api.s
    const at = (x, z) => ({ x, y: GROUND, z, level: { dimension: { toString: () => DIM } } })
    const click = (who, x, z, hand) => { let stop = false; api.fire('BlockEvents.rightClicked', { player: who, server: s, hand: hand || 'MAIN_HAND', block: at(x, z), cancel: () => { stop = true } }, 'dune:sur_scale'); return stop }
    const barrel = (x, z, y) => { api.command(`setblock ${x} ${y || GROUND} ${z} minecraft:barrel`); return w.blocks[x + ',' + (y || GROUND) + ',' + z].box.slots }
    const last = who => who.told[who.told.length - 1]
    // closed by default: no line, no card, no desk
    g.surCounter(s, p); assert(!w.rows, 'closed: no line at the factor'); g.surDesk(s, p); assert.strictEqual(last(p), 'sur.closed'); assert(!p.items['dune:sur_scale'])
    w.data.dune_surplus_on = true
    // the first desk is lent once, whatever the clicks; the next is paid
    g.surDesk(s, p); g.surDesk(s, p); g.surDesk(s, p); assert.strictEqual(p.items['dune:sur_scale'], 1, 'one desk lent')
    p.items['dune:solari'] = 45; g.surDesk(s, p); assert.strictEqual(p.items['dune:sur_scale'], 2); assert.strictEqual(p.items['dune:solari'], 5)
    near.on = false; g.surDesk(s, p); assert.strictEqual(last(p), 'choam.far'); near.on = true
    // placed; the barrels that touch it, and only those, give whole lots
    w.blocks['1,64,1'] = { id: 'dune:sur_scale' }
    api.fire('BlockEvents.placed', { player: p, server: s, block: at(1, 1) }, 'dune:sur_scale'); assert.strictEqual(last(p), 'sur.placed')
    const one = barrel(2, 1), top = barrel(1, 1, GROUND + 1), away = barrel(5, 5)
    one[0] = { id: BRASS, n: 64 }; one[1] = { id: ALLOY, n: 40 }; one[2] = { id: ALLOY, n: 40 }; one[3] = { id: 'minecraft:diamond', n: 64 }; top[0] = { id: TUBE, n: 64 }; away[0] = { id: BRASS, n: 64 }
    seconds(w, api, 5)
    eq([one[0], one[1], one[2], top[0]], [null, null, { id: ALLOY, n: 16 }, null], 'whole lots, over two stacks')
    assert.strictEqual(one[3].n, 64, 'a thing not asked stays'); assert.strictEqual(away[0].n, 64, 'a barrel that does not touch stays')
    assert.strictEqual(g.surLoad(s).teams['id-Ann'].lots, 3)
    // nobody near: nothing moves
    one[0] = { id: FINE, n: 64 }; p.x = 100; q.x = 100; seconds(w, api, 6); assert.strictEqual(one[0].n, 64, 'nobody near'); p.x = 0; q.x = 4
    seconds(w, api, 5); assert.strictEqual(one[0], null); assert(p.told.includes('sur.won')); assert(!q.told.includes('sur.won'), 'told to the team only')
    // the other hand and a crouching player leave the desk alone; another team is told so
    assert(!click(p, 1, 1, 'OFF_HAND')); assert(click(p, 1, 1)); click(q, 1, 1); assert.strictEqual(last(q), 'sur.other')
    // buying: one token, one thing, even with two clicks and a restart between them
    near.on = false; g.surTake(s, p, 0); g.surTake(s, p, 0); assert.strictEqual(p.items['dune:sur_claustra'], 8, 'one token, one thing'); assert.strictEqual(last(p), 'sur.poor')
    api = start(); g = api.g; s = api.s; g.surTake(s, p, 0); assert.strictEqual(p.items['dune:sur_claustra'], 8, 'a restart gives nothing back')
    // far from the desk and from the factor
    p.x = 30; g.surTake(s, p, 0); assert.strictEqual(last(p), 'sur.far'); p.x = 0
    // joins a team: the desk and the purse follow
    party['id-Ann'] = 'T'; party['id-Bob'] = 'T'; g.surCard(s, p); eq(Object.keys(g.surLoad(s).teams), ['T']); click(q, 1, 1); assert.notStrictEqual(last(q), 'sur.other')
    g.surList(s, p); assert.strictEqual(last(p), 'sur.tired')
    // broken by hand, or gone without a word
    api.fire('BlockEvents.broken', { player: p, server: s, block: at(1, 1) }, 'dune:sur_scale'); assert.strictEqual(g.surLoad(s).teams.T.sc.length, 0, 'broken')
    click(p, 1, 1); assert.strictEqual(g.surLoad(s).teams.T.sc.length, 1); delete w.blocks['1,64,1']; seconds(w, api, 5); assert.strictEqual(g.surLoad(s).teams.T.sc.length, 0, 'gone')
    // closed again: the barrels are left alone
    w.blocks['1,64,1'] = { id: 'dune:sur_scale' }; click(p, 1, 1); w.data.dune_surplus_on = false; one[0] = { id: BRASS, n: 64 }; seconds(w, api, 6); assert.strictEqual(one[0].n, 64, 'closed')
    eq(w.bad, [])
  } finally { fs.readFileSync = real }
}
const texts = { [ENGINE]: read(ENGINE).replace(/\r/g, ''), [GAME]: read(GAME).replace(/\r/g, '') }, plain = f => texts[f]
rules(plain); game(plain)
// every row of the shop and the desk exist as a block with a model
const blocks = fs.readFileSync(path.join(__dirname, '../server/kubejs/startup_scripts/dune_surplus_blocks.js'), 'utf8')
;['scale', 'claustra', 'runner', 'lamp', 'bull', 'fish', 'worm', 'colossus'].forEach(k => {
  assert(blocks.includes(`deco('sur_${k}'`), k)
  ;['blockstates', 'models/block', 'models/item'].forEach(d => assert(fs.existsSync(path.join(__dirname, `../server/kubejs/assets/dune/${d}/sur_${k}.json`)), d + ' ' + k))
})

const DEFECTS = [
  [ENGINE, 'r.w[id] = Math.min(SUR.tires, (r.w[id] || 0) + SUR.tired)', ''], [ENGINE, 'if (k != id && --r.w[k] <= 0) delete r.w[k]', ''], [ENGINE, 'left[ids[0]] -= SUR.lot', ''],
  [ENGINE, 'left[id] >= SUR.lot', 'left[id] >= 1'], [ENGINE, 'r.used += row.cost', ''], [ENGINE, 'delete book.teams[from]', ''], [ENGINE, "return who == id ? '' : 'other'", "return ''"],
  [ENGINE, 'if (SUR_GOODS[id]) left[id]', 'left[id]'], [ENGINE, 'r.sc.length >= SUR.scales', 'false'], [ENGINE, 'Math.min(r.got, SUR.last)', 'r.got'],
  [GAME, '    r.given = true\n    surSave(s, book)', ''], [GAME, "dvTake(p, 'dune:solari', SUR.price, 'surplus')", ''], [GAME, '  surSave(s, book)\n  p.give(Item.of(row.id', '  p.give(Item.of(row.id'],
  [GAME, '!r || !surHere(p, r)', '!r'], [GAME, 'turn.take[id] -= want', ''], [GAME, '  if (changed) surSave(s, book)', ''], [GAME, "e.server.tickCount % SUR.every == 57 && surOn(e.server)", 'e.server.tickCount % SUR.every == 57'],
  [GAME, '<= SUR.near)) return', '<= 1e9)) return'], [GAME, "String(e.hand) != 'MAIN_HAND' || ", ''], [GAME, 'if (surRemove(book, surAt(e.block))) surSave(s, book)', ''], [GAME, '{ surRemove(book, at); changed = true; return }', 'return']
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
console.log('surplus counter: rules, desk, barrels, shop, team; ' + seen + ' injected defects seen')
