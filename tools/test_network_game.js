// The network of Kynes in the game, on a false server: node tools/test_network_game.js
const assert = require('assert'), vm = require('vm')
const { makeWorld, boot, player, seconds, restart, kill, tagged, GROUND } = require('./fake_game.js')
const FILES = ['dune_network_engine.js', 'dune_network.js', 'dune_network_after.js']
const NAMES = ['netLoad', 'netSave', 'netWork', 'netDeal', 'netOffer', 'netCard', 'netMap', 'netChoose', 'netGreen', 'netSpice', 'netBlown', 'netCompass', 'netBlocks', 'netSwitch', 'netReset', 'netReveal',
  'netDraw', 'netAnswer', 'netEnvoyTalk', 'netToll', 'netSupply', 'netAfter', 'NET_ASK', 'NET_SUPPLY', 'NET_HELD', 'NET_ENVOY_AT', 'NET_KEEPER_AT', 'netSlots', 'netPlaces', 'netBearing', 'NET_IDS', 'NET_TOOL_AT', 'NET_LOG_AT', 'NET_BENCH_AT']

// what the false server lacks, for the two runs
const COMMON = w => { const MORE = {
    Date: Date, console: { error: m => w.bad.push(m), info() {}, log() {}, warn() {} },
    wormSand: (level, x, z) => !w.loaded(x, z) ? undefined : (typeof w.rock == 'function' ? w.rock(x, z) : w.rock) ? null : GROUND,
    crsFree: () => !w.claimed, crsTowns: () => [], CRS_AIR: ['minecraft:air', 'minecraft:cave_air'],
    opsCmd: (s, dim, cmd) => s.runCommandSilent(`execute in ${dim} run ${cmd}`),
    opsBlockId: (s, dim, x, y, z) => s.getLevel(dim).getBlock(x, y, z).id,
    opsLoaded: (s, at) => w.loaded(at.x, at.z),
    opsFind: () => null, opsHandsOff: (p, key) => p.told.push(key), eraLoad: () => ({ era: w.era === undefined ? 4 : w.era }),
    eraDeed: (s, what) => { (w.deeds = w.deeds || []).push(what) },
    DUEL_TYPE: 'minecolonies:camppirate', duelSpot: (level, x, y, z) => ({ x, y, z }),
    dvGive: require('./fake_give.js'), dvCount: (p, id) => p.items[id] || 0, addReps: (p, m, why) => { for (const f in m) MORE.addRep(p, m[f], why, f) },
    addRep: (p, n, why, f) => { w.rep = w.rep || {}; const k = p.username + ':' + f; w.rep[k] = (w.rep[k] || 0) + n }
  }; return MORE }

// defect: script put over the loaded one, to see that the checks notice it
function play(defect) {
  const w = makeWorld(5)
  let now = 1e6
  const MORE = Object.assign(COMMON(w), { Date: { now: () => now } })
  let api, g, s, p, q
  // what the false server lacks: clear, and the doubles of persistentData
  const fit = () => {
    g = api.g; s = api.s
    const run = s.runCommandSilent
    s.runCommandSilent = text => {
      const m = /^clear (\S+) (\S+) (\d+)/.exec(text)
      if (!m) return run(text)
      const who = w.players.find(a => a.username == m[1])
      who.items[m[2]] -= Number(m[3])
      if (who.items[m[2]] < 0) w.bad.push('cleared more than held: ' + m[2])
    }
    s.persistentData.getDouble = k => Number(w.data[k] || 0)
    w.players.forEach(a => { a.server = s; a.level.server = s })
    if (defect) vm.runInContext(defect, api.ctx)
  }
  api = boot(w, FILES, NAMES, MORE)
  p = player(w, 'p0', 1000, 1000)
  q = player(w, 'p1', 1003, 1000, 'harkonnen')
  q.x = 100000
  fit()

  const st = () => g.netLoad(s), rec = id => st().stations[id]
  const told = (k, who) => (who || p).told.indexOf(k) >= 0, forget = () => { p.told = []; w.said = [] }
  const clean = () => assert.deepStrictEqual(w.bad, [])
  const id = (x, y, z) => (w.blocks[x + ',' + y + ',' + z] || { id: 'minecraft:air' }).id
  const ours = () => Object.keys(st().stations).reduce((n, k) => n + st().stations[k].marks.length, 0)
  const theirs = {}
  const lay = (x, y, z, block) => { w.blocks[x + ',' + y + ',' + z] = { id: block }; theirs[x + ',' + y + ',' + z] = block }
  const lift = () => Object.keys(theirs).forEach(k => { delete w.blocks[k]; delete theirs[k] })
  const near = (x, z) => { p.x = x + 0.5; p.z = z + 0.5 }
  const click = (x, y, z, who) => {
    let stopped = false
    api.fire('BlockEvents.rightClicked', { player: who || p, server: s, level: p.level, block: { x, y, z }, hand: 'MAIN_HAND', cancel: () => { stopped = true } })
    return stopped
  }
  const mark = (station, what) => rec(station).marks.filter(m => m[5] == what)[0]
  const work = (station, what) => { const m = mark(station, what); assert(m, 'no ' + what + ' at station ' + station); near(m[0], m[2] + 2); return click(m[0], m[1], m[2]) }
  const kit = () => { p.items['minecraft:copper_ingot'] = (p.items['minecraft:copper_ingot'] || 0) + 2; p.items['minecraft:redstone'] = (p.items['minecraft:redstone'] || 0) + 1 }
  const trial = station => { now += 3000; forget(); kit(); assert(work(station, 'bench')) }
  // the pieces the player brings, on slot i
  const set = (station, i, list) => { const at = rec(station).slots[i]; list.forEach((b, y) => lay(at[0], at[1] + 1 + y, at[2], b)) }
  const scn = station => g.netDraw(station, rec(station).seed)
  // walks to where station is due and lets the game set it out
  const reach = station => {
    const at = rec(station) && rec(station).yard ? [rec(station).yard[0], rec(station).yard[2]] : st().places[station]
    near(at[0], at[1]); seconds(w, api, 2)
    assert(rec(station) && rec(station).yard, 'station ' + station + ' is not set out')
    g = api.g
    return rec(station)
  }
  const solve = station => {
    const d = scn(station)
    if (station == 2) set(2, d.right, ['minecraft:white_concrete'])
    if (station == 3) {
      let done = false
      ;[0, 1, 2].forEach(i => [['minecraft:sandstone', 1], ['minecraft:cut_sandstone', 2], ['minecraft:iron_bars', 1], ['minecraft:iron_bars', 2]].forEach(k => {
        const lands = 2 + 2 * i - (k[0] == 'minecraft:iron_bars' ? k[1] + 2 : k[1]) - (d.strong ? 1 : 0)
        if (!done && lands == d.pit) { done = true; set(3, i, Array(k[1]).fill(k[0])) }
      }))
    }
    if (station == 4) { const i = d.ground.indexOf('sound'); set(4, i, ['create:basin'].concat(d.sunny[i] ? ['minecraft:smooth_stone_slab'] : [])) }
    if (station == 5) ['dune:wkd_grass', 'dune:wkd_grass', 'dune:wkd_grass', 'dune:wkd_grass', 'dune:wkd_creosote'].forEach((b, i) => set(5, d.slip * 6 + i, [b]))
    if (station == 6) set(6, d.good, Array(2 * Math.max(d.ridge[d.good][0], d.ridge[d.good][1]) - 1).fill('create:metal_girder'))
    if (station == 8) set(8, d.w, ['dune:windtrap'])
  }

  const LANG_EN = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../server/kubejs/assets/dune/lang/en_us.json'), 'utf8'))
  const dressed = list => list.forEach(en => assert(/insertion":"dune:(contrebande|harkonnen)\/knight"/.test(en.summoned) && LANG_EN[/"translate":"([^"]+)"/.exec(en.summoned)[1]], 'a plain pirate, or a man with no name'))
  const band = station => tagged(w, 'net_band').filter(x => x.tags.contains('net_s' + station) && x.isAlive())
  const beat = station => { seconds(w, api, 1); band(station).forEach(x => kill(w, api, x)); seconds(w, api, 2) }
  const touch = tag => { const en = tagged(w, tag)[0]; assert(en, 'nobody tagged ' + tag); near(en.x, en.z); api.fire('ItemEvents.entityInteracted', { player: p, server: s, target: en, hand: 'MAIN_HAND', cancel() {} }) }
  const keeper = station => { forget(); w.rows = []; touch('net_s' + station) }
  const toll = station => { near(rec(station).yard[0], rec(station).yard[2]); g.netToll(s, p, station) }

  // closed until an operator opens it
  g.netCard(s, p); assert(told('net.no.closed'))
  near(1000, 1000); seconds(w, api, 3)
  assert(!Object.keys(w.blocks).length && !w.entities.length && !st().anchor)
  g.netSwitch(s, p, true); g.netReset(s, p, 41)
  seconds(w, api, 2)
  assert(st().anchor && st().places[2], 'no chain')
  forget(); g.netCard(s, p); assert(told('net.card.title') && told('net.card.next'))
  forget(); g.netMap(s, p); assert(told('net.map.empty'))

  // not on rock, not in somebody's colony
  const first = st().places[2]
  near(first[0], first[1])
  w.rock = true; seconds(w, api, 2); assert(!ours())
  w.rock = false; w.claimed = true; seconds(w, api, 2); assert(!ours())
  w.claimed = false
  // something of a player where the yard would stand: it goes beside it, and his block stays
  lay(first[0], GROUND, first[1] - 7, 'minecraft:chest')
  reach(2)
  assert.strictEqual(id(first[0], GROUND, first[1] - 7), 'minecraft:chest')
  assert(rec(2).yard[0] != first[0] || rec(2).yard[2] != first[1], 'set out over a chest')
  assert(!rec(3) || !rec(3).yard, 'only the next station is set out')
  clean()

  // ours are not broken; a pedestal does not take the click from the hand
  let stopped = 0
  const bench = mark(2, 'bench'), ped = mark(2, 'slot0')
  api.fire('BlockEvents.broken', { player: p, server: s, level: p.level, block: { x: bench[0], y: bench[1], z: bench[2] }, cancel: () => stopped++ })
  assert(stopped == 1 && told('net.hands_off'))
  near(ped[0], ped[2] + 2); assert(!click(ped[0], ped[1], ped[2]), 'a pedestal keeps the click')

  // the log and the instruments; the trial costs the kit and says why
  forget(); assert(work(2, 'log') && told('net.log.head.now') && told('net.log.2'))
  forget(); assert(work(2, 'tool_dawn') && told('net.r.dawn'))
  forget(); assert(work(2, 'tool_vane') && told('net.r.vane2'))
  now += 3000; forget(); p.items = {}; work(2, 'bench'); assert(told('net.no.kit'))
  set(2, (scn(2).w + 2) % 4, ['minecraft:white_concrete'])
  trial(2); assert(told('net.why.2.dry') && !st().done[2])
  assert(p.items['minecraft:copper_ingot'] === 0 && p.items['minecraft:redstone'] === 0, 'a trial is paid')
  // two clicks in a row: one trial
  kit(); forget(); work(2, 'bench'); assert(p.items['minecraft:redstone'] === 1, 'paid twice')
  p.items = {}
  lift()
  solve(2); trial(2)
  assert(told('net.why.works') && st().done[2] == 'p0' && w.said.indexOf('net.repaired') >= 0 && w.said.indexOf('net.layer.storm') >= 0)
  assert.strictEqual(p.items['dune:solari'], 24)
  assert(!mark(2, 'bench') && tagged(w, 'net_s2').length == 1 && w.deeds.join() == 'station')
  forget(); api.fire('ItemEvents.entityInteracted', { player: p, server: s, target: tagged(w, 'net_s2')[0], hand: 'MAIN_HAND', cancel() {} })
  assert(told('net.keeper.2') && told('net.clue.2'))
  forget(); assert(work(2, 'log') && told('net.clue.2'))
  lift(); clean()
  p.items = {}

  // stations 3 and 4
  reach(3)
  // the third is held: a trial makes them stand up, costs nothing and repairs nothing
  set(3, 0, ['minecraft:sandstone']); p.items = {}; trial(3)
  assert(told('net.held.3') && !st().done[3] && p.items['minecraft:redstone'] === 1, 'held station')
  assert.strictEqual(band(3).length, 3); trial(3); assert.strictEqual(band(3).length, 3, 'a second band')
  seconds(w, api, 2); assert(!rec(3).freed)
  beat(3); assert(rec(3).freed && !rec(3).band && w.said.indexOf('net.held.beaten') >= 0, 'band beaten')
  lift(); p.items = {}
  trial(3); assert(told('net.why.3.none'))
  solve(3); trial(3); assert(st().done[3], 'station 3'); lift()
  forget(); g.netChoose(s, p, 'green'); assert(told('net.no.early'))
  reach(4)
  const leak = scn(4).ground.indexOf('crack')
  set(4, leak, ['create:basin']); trial(4); assert(told('net.why.4.leak')); lift()
  solve(4); trial(4); assert(st().done[4] && w.said.indexOf('net.choice.ready') >= 0); lift()
  clean()

  // the choice, once, in the region of the third station
  const third = st().places[4]
  forget(); g.netChoose(s, p, 'green'); assert(w.said.indexOf('net.choice.done.green') >= 0)
  forget(); g.netChoose(s, p, 'spice'); assert(told('net.no.chosen'))
  assert.deepStrictEqual([w.rep['p0:fremen'], w.rep['p0:corrino'], w.rep['p0:harkonnen']], [5, -3, -2], 'what the sides make of it')
  forget(); g.netCard(s, p); assert(told('net.envoy.wait.factor'))
  // green: the factor asks, the naib gives, once
  near(rec(4).yard[0], rec(4).yard[2]); seconds(w, api, 11)
  assert(tagged(w, 'net_envoy').length == 2, 'two envoys')
  seconds(w, api, 11); assert(tagged(w, 'net_envoy').length == 2, 'envoys twice')
  forget(); g.netAnswer(s, p, 'pay'); assert(told('net.no.far'))
  p.items = {}; forget(); w.rows = []; touch('net_factor'); assert(told('net.envoy.ask.factor') && w.rows.filter(x => x.clickEvent).length == 3)
  forget(); g.netAnswer(s, p, 'pay'); assert(told('net.no.short') && st().after.state == 'open')
  touch('net_naib'); assert(told('net.envoy.glad.naib') && p.items['dune:wkd_grass'] === 8 && st().after.gift)
  seconds(w, api, 11); assert(!tagged(w, 'net_naib').length, 'the naib stays')
  // refused: their men come, and are beaten
  touch('net_factor'); forget(); g.netAnswer(s, p, 'refuse'); assert(w.said.indexOf('net.envoy.answer.green.no') >= 0 && st().after.state == 'raid')
  assert(w.rep['p0:corrino'] == -8 && st().done[4])
  near(rec(4).yard[0], rec(4).yard[2]); seconds(w, api, 2); assert.strictEqual(band(4).length, 5); dressed(band(4)); assert(w.said.indexOf('net.raid.come') >= 0)
  beat(4); assert(st().after.state == 'done' && w.said.indexOf('net.raid.beaten') >= 0, 'raid beaten')
  seconds(w, api, 11); assert(!tagged(w, 'net_envoy').length && !band(4).length)
  forget(); g.netAnswer(s, p, 'pay'); assert(told('net.no.settled'))
  // the keeper of station 2 asks, is given, and tells the rest
  keeper(2); assert(told('net.need.2') && w.rows.filter(x => x.clickEvent).length == 1)
  p.items = {}; forget(); g.netSupply(s, p, 2); assert(told('net.no.short'))
  p.items = { 'minecraft:white_concrete': 10 }; g.netSupply(s, p, 2)
  assert(told('net.since.2') && p.items['minecraft:white_concrete'] === 2 && p.items['dune:solari'] === 16 && st().supplied[2])
  p.items = { 'minecraft:white_concrete': 10 }; forget(); g.netSupply(s, p, 2); assert(told('net.no.settled') && p.items['minecraft:white_concrete'] === 10)
  keeper(2); assert(told('net.since.2') && !told('net.need.2'))
  forget(); near(rec(2).yard[0] + 300, rec(2).yard[2]); g.netSupply(s, p, 3); assert(told('net.no.far'))
  p.items = {}
  assert(g.netGreen(s, third[0], third[1]) === 1 && g.netGreen(s, third[0] + 400, third[1]) === 0 && g.netSpice(s, third[0], third[1]) === 0)
  g.netBlown(s, 1, 2); g.netBlown(s, 3, 4); g.netBlown(s, 5, 6); g.netBlown(s, 7, 8)
  assert.strictEqual(JSON.stringify(st().blows), '[[7,8],[5,6],[3,4]]')

  // station 5: the plants of a wrong face die, the others stay
  reach(5)
  // held too: paid to leave
  p.items = {}; trial(5); assert(told('net.held.5') && band(5).length == 3); dressed(band(5))
  forget(); toll(5); assert(told('net.no.money') && !rec(5).freed)
  p.items = { 'dune:solari': 40 }; toll(5); assert(rec(5).freed && !rec(5).band && p.items['dune:solari'] === 8 && !band(5).length, 'toll')
  seconds(w, api, 2); assert(!rec(5).band)
  forget(); toll(5); assert(told('net.no.settled') && p.items['dune:solari'] === 8)
  p.items = {}
  // the beds are a ground the planting rules of the pack take, for the grass and for the shrub
  const rules = require('fs').readFileSync(__dirname + '/../server/kubejs/server_scripts/dune_wikidesert_plants.js', 'utf8')
  rec(5).slots.forEach(q => assert.strictEqual(id(q[0], q[1], q[2]), 'dunemm:rocksand'))
  assert(/WKD_GRASS_GROUND = \[[^\]]*'dunemm:rocksand'/.test(rules) && /under != 'dunemm:rocksand' && under != 'minecraft:coarse_dirt'/.test(rules))
  const wrong = (scn(5).slip + 1) % 4
  set(5, wrong * 6, ['dune:wkd_grass']); set(5, scn(5).slip * 6 + 5, ['dune:wkd_grass'])
  const dead = rec(5).slots[wrong * 6], kept = rec(5).slots[scn(5).slip * 6 + 5]
  trial(5); assert(told('net.why.5.face'))
  assert(id(dead[0], dead[1] + 1, dead[2]) == 'minecraft:air' && id(kept[0], kept[1] + 1, kept[2]) == 'dune:wkd_grass')
  lift(); solve(5); trial(5); assert(st().done[5], 'station 5'); lift()
  // the shrub has made coarse dirt of its bed: the switch-off must still take it
  const bed = rec(5).slots[scn(5).slip * 6 + 4]; w.blocks[bed.join()] = { id: 'minecraft:coarse_dirt' }
  clean()

  // station 6: the needle, then the relay. A mast far too tall is not read as right
  reach(6)
  const wild = rec(6).slots[scn(6).wild], good = scn(6).good
  near(wild[0], wild[2]); forget(); assert(g.netCompass(p) && told('net.compass.wild'))
  set(6, good, Array(4).fill('create:metal_girder')); trial(6); assert(told('net.why.6.sway'), p.told.join()); lift()
  // the blind post asks for the highest relay, five: all of it is read
  set(6, [0, 1, 2].filter(i => i != good && i != scn(6).wild)[0], Array(5).fill('create:metal_girder'))
  assert.strictEqual(Math.max(...vm.runInContext('netBlocks', api.ctx)(s, 6, rec(6)).map(l => l.length)), 5, 'a mast is cut short')
  lift()
  solve(6); trial(6); assert(st().done[6], 'station 6'); lift()
  clean()

  // the server stops and starts: the same yards, the people once each, what is lost comes back
  const before = tagged(w, 'net_npc').length, marks = ours()
  assert.strictEqual(before, 1 + 1 + 1 + 1 + 1)
  api = restart(w, FILES, NAMES, MORE); fit()
  reach(6); seconds(w, api, 11)
  tagged(w, 'net_s6')[0].discard()
  const gone = mark(6, 'log'); delete w.blocks[gone[0] + ',' + gone[1] + ',' + gone[2]]
  seconds(w, api, 11)
  assert(tagged(w, 'net_s6').length == 1 && ours() == marks && id(gone[0], gone[1], gone[2]) == 'minecraft:lectern')
  const twin = tagged(w, 'net_s6')[0]
  w.entities.push(Object.assign(Object.create(Object.getPrototypeOf(twin)), twin))
  seconds(w, api, 11); assert.strictEqual(tagged(w, 'net_s6').length, 1, 'a keeper twice')
  clean()

  // station 7: three smugglers. Money, water, or by force
  reach(7)
  assert.strictEqual(tagged(w, 'net_s7').length, 3)
  const dealer = i => rec(7).npcs.filter(a => a.n == i)[0]
  const right = scn(7).right, other = (right + 1) % 3
  forget(); near(dealer(0).x + 40, dealer(0).z); g.netOffer(s, p, 0); assert(told('net.no.far'))
  near(dealer(other).x, dealer(other).z)
  forget(); w.rows = []; api.fire('ItemEvents.entityInteracted', { player: p, server: s, target: tagged(w, 'net_a' + other).filter(e => e.tags.contains('net_s7'))[0], hand: 'MAIN_HAND', cancel() {} })
  assert(told('net.deal.shows') && w.rows.filter(b => b.clickEvent).length == 3)
  p.items = {}; forget(); g.netDeal(s, p, 'buy', other); assert(told('net.no.money'))
  p.items = { 'dune:solari': 40 }
  g.netDeal(s, p, 'buy', other); assert(rec(7).cutter === other && p.items['dune:solari'] === 8)
  forget(); g.netDeal(s, p, 'buy', other); assert(told('net.no.held') && p.items['dune:solari'] === 8)
  trial(7); assert(told('net.why.7.mark') && !st().done[7])
  p.items = { 'dune:literjon': 4 }
  near(dealer(right).x, dealer(right).z)
  // a fight broken by a restart wins nothing
  g.netDeal(s, p, 'take', right)
  assert.strictEqual(tagged(w, 'net_foe').length, 2)
  dressed(tagged(w, 'net_foe'))
  forget(); g.netDeal(s, p, 'trade', right); assert(told('net.no.fight') && p.items['dune:literjon'] === 4)
  seconds(w, api, 2)
  api = restart(w, FILES, NAMES, MORE); fit()
  seconds(w, api, 3)
  assert(rec(7).cutter === other && !rec(7).fight && !tagged(w, 'net_foe').length, 'a cutter for a restart')
  // fought for: nothing while one of them stands
  near(dealer(right).x, dealer(right).z)
  g.netDeal(s, p, 'take', right); seconds(w, api, 2)
  kill(w, api, tagged(w, 'net_foe')[0]); seconds(w, api, 2); assert(rec(7).cutter === other)
  forget(); kill(w, api, tagged(w, 'net_foe')[0]); seconds(w, api, 2)
  assert(rec(7).cutter === right && rec(7).angry && w.said.indexOf('net.deal.taken') >= 0)
  // their prices are doubled from then on
  p.items = { 'dune:solari': 40 }
  forget(); near(dealer(other).x, dealer(other).z); g.netDeal(s, p, 'buy', other); assert(told('net.no.money'), 'price not doubled')
  trial(7); assert(st().done[7], 'station 7')
  assert.strictEqual(tagged(w, 'net_s7').length, 1, 'the smugglers stay')
  clean()

  // the eighth is on no chart: the needle finds it
  forget(); g.netCard(s, p); assert(told('net.card.hidden'))
  const eight = st().places[8]
  near(eight[0] + 150, eight[1]); forget(); assert(g.netCompass(p) && told('net.compass.hidden'))
  near(eight[0] + 500, eight[1]); assert(!g.netCompass(p))
  reach(8)
  // a band which is gone before it was ever seen (peaceful) frees nothing; the toll still can
  trial(8); assert(told('net.held.8')); band(8).forEach(x => x.discard()); seconds(w, api, 2); assert(!rec(8).freed && !rec(8).band, 'won without a fight')
  p.items = { 'dune:solari': 32 }; toll(8); assert(rec(8).freed)
  solve(8); trial(8); assert(st().done[8]); lift()
  // all seven supplied: the map gives the wind of tomorrow
  { const x = st(); g.NET_IDS.forEach(i => { x.supplied[i] = true }); g.netSave(s, x) }
  forget(); g.netMap(s, p); assert(told('net.map.wind_next'))
  // years after, the log keeps the names
  w.era = 5; forget(); work(2, 'log'); assert(told('net.record.done') && told('net.record.green')); w.era = 4
  forget(); work(2, 'log'); assert(!told('net.record.done'))
  forget(); g.netCard(s, p); assert(told('net.card.complete'))
  forget(); g.netMap(s, p)
  ;['net.map.title', 'net.map.storm_none', 'net.map.water_none', 'net.map.wind', 'net.map.spice_at', 'net.map.worm_none'].forEach(k => assert(told(k), 'the map lacks ' + k))
  w.data.storm_left = 100; forget(); g.netMap(s, p); assert(told('net.map.storm_now')); delete w.data.storm_left

  // the war around the qanats stops one station, once; the reward is not paid twice
  w.era = 3
  forget(); seconds(w, api, 61)
  assert(w.said.filter(k => k == 'net.war').length == 1 && Object.keys(st().done).length == 6)
  const cut = g.NET_IDS.filter(i => !st().done[i])[0]
  seconds(w, api, 61)
  assert(Object.keys(st().done).length == 6 && w.said.filter(k => k == 'net.war').length == 1)
  reach(cut)
  p.items = {}
  if (cut == 7) { const r = scn(7).right; near(dealer(r).x, dealer(r).z); p.items = { 'dune:solari': 100 }; g.netDeal(s, p, 'buy', r); p.items = {} }
  solve(cut); trial(cut); assert(st().done[cut] && !p.items['dune:solari'], 'paid twice for one station'); lift()
  clean()

  // off: all our blocks and people leave; what a player put down stays, and what is far waits
  lay(9, 9, 9, 'minecraft:chest')
  // one of ours broken and his own put in its place: his stays
  const spot = mark(8, 'log'); lay(spot[0], spot[1], spot[2], 'minecraft:chest')
  near(rec(8).yard[0], rec(8).yard[2])
  g.netSwitch(s, p, false)
  assert(st().trash.length > 0, 'nothing waits for the far yards')
  g.NET_IDS.forEach(i => { if (rec(i)) { const places = st().places[i]; near(places[0], places[1]); seconds(w, api, 2) } })
  assert.strictEqual(st().trash.length, 0)
  assert.deepStrictEqual(Object.keys(w.blocks).filter(k => !theirs[k] && k != first[0] + ',' + GROUND + ',' + (first[1] - 7)), [])
  assert(w.blocks['9,9,9'] && id(spot[0], spot[1], spot[2]) == 'minecraft:chest', 'the chest of a player is gone')
  seconds(w, api, 11)
  assert.deepStrictEqual(w.entities.filter(e => e.tags.contains('net_npc') && w.loaded(e.x, e.z)), [])
  clean()
}

// the other choice: the naib is the angry one, and a refusal stops the station
function spice(defect) {
  const w = makeWorld(6)
  let api = boot(w, FILES, NAMES, Object.assign({}, COMMON(w)))
  const g = api.g, s = api.s, p = player(w, 'p0', 1000, 1000)
  p.server = s; p.level.server = s
  if (defect) vm.runInContext(defect, api.ctx)
  const run = s.runCommandSilent
  s.runCommandSilent = text => { const m = /^clear (\S+) (\S+) (\d+)/.exec(text); if (!m) return run(text); p.items[m[2]] -= Number(m[3]) }
  const st = () => g.netLoad(s)
  g.netSwitch(s, p, true); g.netReset(s, p, 41)
  const x = st(); x.anchor = [1000, 1000]; x.places = g.netPlaces(41, 1000, 1000)
  x.done = { 2: 'p0', 3: 'p0', 4: 'p0' }; x.stations = {}
  ;[2, 3, 4].forEach(i => { x.stations[i] = { seed: 41, marks: [], npcs: [], slots: [], yard: null } })
  g.netSave(s, x)
  g.netChoose(s, p, 'spice')
  assert.deepStrictEqual([w.rep['p0:fremen'], w.rep['p0:corrino']], [-5, 4])
  const near = (a, b) => { p.x = a; p.z = b }
  near(x.places[4][0], x.places[4][1]); seconds(w, api, 22)
  const yard = st().stations[4].yard
  assert(yard && tagged(w, 'net_envoy').length == 2)
  const at = who => near(yard[0] + g.NET_ENVOY_AT[who][0], yard[2] + g.NET_ENVOY_AT[who][1])
  at('factor'); g.netEnvoyTalk(s, p, 'factor'); assert(p.items['dune:solari'] === 48)
  g.netEnvoyTalk(s, p, 'factor'); assert(p.items['dune:solari'] === 48, 'gift twice')
  return { w, g, s, p, api, st, at, yard }
}
function spiceAnswers(defect) {
  let t = spice(defect)
  t.at('naib'); t.p.items = { 'dune:literjon': 9 }; t.g.netAnswer(t.s, t.p, 'pay')
  assert(t.p.items['dune:literjon'] === 1 && t.st().after.state == 'done' && t.st().done[4] && t.w.rep['p0:fremen'] === -2)
  t = spice(defect)
  t.at('naib'); t.g.netAnswer(t.s, t.p, 'refuse')
  assert(t.st().after.state == 'done' && !t.st().done[4] && !t.st().stations[4].yard && t.st().stations[4].seed == 1041 && t.w.rep['p0:fremen'] === -10, 'the station is not stopped')
  assert(!tagged(t.w, 'net_s4').length)
  // switched off: nobody of ours is left
  t = spice(defect)
  t.g.netSwitch(t.s, t.p, false); assert(!tagged(t.w, 'net_envoy').length, 'envoys left after off')
}

// the place of station 2 is a wide rock: the yard is set out beyond it, and those who came are told where
function wide(defect) {
  const w = makeWorld(5), api = boot(w, FILES, NAMES, COMMON(w)), { g, s } = api, p = player(w, 'p0', 1000, 1000)
  s.persistentData.getDouble = k => Number(w.data[k] || 0)
  p.server = s; p.level.server = s
  if (defect) vm.runInContext(defect, api.ctx)
  g.netSwitch(s, p, true); g.netReset(s, p, 41)
  seconds(w, api, 2)
  const at = Array.from(g.netLoad(s).places[2])
  w.rock = (x, z) => Math.hypot(x - at[0], z - at[1]) < 100
  p.x = at[0] + 0.5; p.z = at[1] + 0.5; p.told = []
  seconds(w, api, 7)
  const st = g.netLoad(s), yard = st.stations[2].yard
  assert(yard, 'no yard beyond the rock')
  assert(Math.hypot(yard[0] - at[0], yard[2] - at[1]) >= 100, 'on the rock')
  assert.deepStrictEqual(Array.from(st.places[2]), [yard[0], yard[2]], 'the card points at the rock')
  assert(p.told.indexOf('net.card.next') >= 0, 'nobody is told where it went')
  assert.deepStrictEqual(w.bad, [])
}

play()
spiceAnswers()
wide()
if (process.argv[2] == 'defects') {
  const DEFECTS = {
    'one ring only': 'netShifts = function(){ return NET_SHIFT }',
    'card left behind': 'netBuild = (function(f){return function(s,st,id){ var a=st.places[id]; var r=f(s,st,id); st.places[id]=a; return r }})(netBuild)',
    'closed network acts': 'netSwitch = (function(f){return f})(netSwitch); netLoad = (function(f){return function(s){var t=f(s); t.open=true; return t}})(netLoad)',
    'ground not measured': 'netGround = function(s, plan, extra, cx, cz){ return { mid: 64, at: function(){return 64} } }',
    'breakable': 'netKeys = function(){ return {} }',
    'trial free': 'NET_KIT.length = 0',
    'no debounce': 'netMem.last = new Proxy({}, { get: function(){return undefined}, set: function(){return true} })',
    'reward twice': 'netRepaired = (function(f){return function(s,st,id,p){ st.paid = {}; f(s,st,id,p) }})(netRepaired)',
    'plants never die': 'netJudge = (function(f){return function(a,b,c,d){var r=f(a,b,c,d); r.wither=[]; return r}})(netJudge)',
    'short read': 'netBlocks = function(s,id,rec){ return rec.slots.map(function(q){ var l=[]; for(var y=0;y<3;y++) l.push(opsBlockId(s,"dune:arrakis",q[0],q[1]+(id==5?0:1)+y,q[2])); return netStack(l) }) }',
    'no sweep': 'netSweep = function(){ return {} }',
    'cutter on restart': 'netFight = (function(f){return function(s,st){var r=st.stations[7]; if(r&&r.fight&&r.fight.session!=NET_SESSION){r.cutter=r.fight.i} return f(s,st)}})(netFight)',
    'choice twice': 'netLoad = (function(f){return function(s){var t=f(s); t.choice=null; return t}})(netLoad)',
    'war each time': 'netWar = (function(f){return function(s,st){st.warred=false; return f(s,st)}})(netWar)',
    'off leaves blocks': 'netStrike = function(){}',
    'nobody holds': 'netHeld = function(){ return false }',
    'won unseen': 'netBands = (function(f){return function(s,st,here){ Object.keys(st.stations).forEach(function(i){ var b=st.stations[i].band; if(b) b.seen=true }); return f(s,st,here) }})(netBands)',
    'toll free': 'netToll = function(s,p,id){ var t=netLoad(s); t.stations[id].freed=true; delete t.stations[id].band; netSave(s,t) }; netHeld = (function(f){return function(s,p,st,id){ var r=f(s,p,st,id); if(r) st.stations[id].freed=true; netSave(s,st); return r }})(netHeld)',
    'no choice standing': 'netAfterStart = function(){}',
    'envoys twice': 'netEnvoys = function(s,st){ var r=st.stations[netAfter(st).station]; netEnvoySummon(s,r,"naib"); netEnvoySummon(s,r,"factor") }',
    'gift twice': 'netAfter = (function(f){return function(st){ var a=f(st); if(a) a.gift=false; return a }})(netAfter)',
    'refusal free': 'netStop = function(){}',
    'supply free': 'NET_SUPPLY[2][1] = 0',
    'supply twice': 'netLoad = (function(f){return function(s){ var t=f(s); t.supplied={}; return t }})(netLoad)',
    'envoys left behind': 'netAfterClear = function(){}',
    'takes a replaced block': 'netTake = function(s,m){ if(!opsLoaded(s,{dim:"dune:arrakis",x:m[0],z:m[2]})) return false; opsCmd(s,"dune:arrakis","setblock "+m[0]+" "+m[1]+" "+m[2]+" minecraft:air"); return true }'
  }
  Object.keys(DEFECTS).forEach(name => {
    let caught = ''
    try { play(DEFECTS[name]); spiceAnswers(DEFECTS[name]); wide(DEFECTS[name]) } catch (e) { caught = String(e.message).split('\n')[0].slice(0, 90) }
    console.log((caught ? 'caught  ' : 'MISSED  ') + name + '  ' + caught)
  })
} else console.log('network: stations 2 to 8, smugglers, restart, war and switch-off on the false server')
