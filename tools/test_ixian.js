// Ixian machines under inspection: the rules, then the game on a false server.
// node tools/test_ixian.js            the checks
// node tools/test_ixian.js defects    each defect put back in must be noticed
const nodeAssert = require('assert'), fs = require('fs'), path = require('path')
// values made inside the script's realm compare by content
const plain = v => v === undefined ? v : JSON.parse(JSON.stringify(v))
const assert = Object.assign((v, m) => nodeAssert(v, m), { strictEqual: nodeAssert.strictEqual, deepStrictEqual: (a, b, m) => nodeAssert.deepStrictEqual(plain(a), plain(b), m) })
const { makeWorld, boot, player, seconds, restart, GROUND } = require('./fake_game.js')
const FILES = ['dune_ixian_engine.js', 'dune_ixian.js', 'dune_ixian_sources.js']
const NAMES = ['IXN_MACHINES', 'IXN_VALUE', 'IXN_INPUTS', 'IXN_FEED', 'IXN_SEAL', 'ixnCost', 'ixnOrder', 'ixnPlate', 'ixnFeed', 'ixnOwner', 'ixnDay', 'ixnOver',
  'ixnDeclare', 'ixnPay', 'ixnFound', 'ixnWalk', 'ixnRounds', 'ixnSight', 'ixnSearch', 'ixnWorks', 'ixnLoad', 'ixnSave', 'ixnDealer', 'ixnBuy', 'ixnMount', 'ixnCard',
  'ixnSeed', 'ixnStormLead', 'ixnHarvestRest', 'ixnWorm', 'ixnDeclareCmd', 'ixnPayCmd', 'ixnAccuseCmd', 'ixnSwitch', 'ixnTest', 'ixnReset', 'ixnMem',
  'ixnSearchCmd', 'ixnDebtCmd', 'ixnSettle', 'ixnWorkerCmd', 'ixnAnswer', 'ixnCache', 'ixnTrace', 'ixnCaseDue', 'ixnStormShelter', 'ixnLee', 'IXN_WORKERS', 'IXN_RIGHT']
const Y = GROUND, DIM = 'minecraft:overworld'

function play() {
  const w = makeWorld(7)
  w.soil = () => 'minecraft:sand'
  w.day = 1
  w.era = 1
  const MORE = {
    console: { error: m => w.bad.push(m), info() {}, log() {}, warn() {} },
    joueurs: s => { const l = []; s.players.forEach(q => l.push(q)); return l }, getFaction: q => q.house,
    opsCmd: (s, dim, cmd) => s.runCommandSilent(`execute in ${dim} run ${cmd}`),
    opsLoaded: (s, at) => w.loaded(at.x, at.z),
    eraLoad: () => ({ era: w.era }), eraDeed: (s, what) => { (w.deeds = w.deeds || []).push(what) },
    dvGive: require('./fake_give.js'), addRep: (q, n, why, f) => { (w.rep = w.rep || []).push([q.username, n, why, f]) },
    warGet: () => ({ day: w.day }), resultat: (s, cmd) => { w.asked.push(cmd); return w.stored },
    DUEL_TYPE: 'minecolonies:camppirate',
    FRONT_NEEDS: { bread: { item: 'minecraft:bread' }, sheet: { item: 'create:iron_sheet' } },
    frontId: q => String(q.uuid), convoyOwn: () => w.convoy, convoyPlace: () => ({ room: { bread: 64, sheet: 64 } }),
    convoyLoad: (c, room, id, key, n) => { const take = Math.min(n, room[key]); c.load[key] = (c.load[key] || 0) + take; return take },
    convoyPut: () => {}, planGift: () => { w.plans = (w.plans || 0) + 1; return true },
    cseLoad: () => ({ camps: w.camps || {} }),
    deepSites: () => w.wrecks || [], deepBox: () => ({ w: 40, l: 45 }), companyBarracks: () => w.colony ? [{}] : []
  }
  let api, g, s, p, q
  const fit = () => {
    g = api.g; s = api.s
    const run = s.runCommandSilent
    s.runCommandSilent = text => {
      w.sent.push(text)
      const m = /^clear (\S+) (\S+) (\d+)/.exec(text)
      if (!m) return run(text)
      const who = w.players.find(a => a.username == m[1])
      who.items[m[2]] = (who.items[m[2]] || 0) - Number(m[3])
      if (who.items[m[2]] < 0) w.bad.push('cleared more than held: ' + m[2])
    }
    w.players.forEach(a => { a.server = s; a.level.server = s })
  }
  w.asked = []; w.sent = []; w.stored = 3
  api = boot(w, FILES, NAMES, MORE)
  p = player(w, 'p0', 100, 100)
  q = player(w, 'p1', 3000, 3000, 'harkonnen')
  p.mainHandItem = { id: 'minecraft:air' }; q.mainHandItem = { id: 'minecraft:air' }
  let sneak = false
  p.isCrouching = () => sneak
  fit()

  const st = () => g.ixnLoad(s), own = () => g.ixnOwner(st().owners[p.uuid])
  const clean = () => assert.deepStrictEqual(w.bad, [])
  const told = (k, who) => (who || p).told.indexOf(k) >= 0, forget = () => { p.told = []; q.told = []; w.sent = [] }
  const give = (item, n) => { p.items[item] = (p.items[item] || 0) + n }
  const have = item => p.items[item] || 0
  const id = (x, y, z) => (w.blocks[x + ',' + y + ',' + z] || { id: 'minecraft:air' }).id
  const lay = (x, y, z, block) => { w.blocks[x + ',' + y + ',' + z] = { id: block || 'minecraft:stone' } }
  const gone = (x, y, z) => { delete w.blocks[x + ',' + y + ',' + z] }
  const click = (x, y, z, hand, who) => {
    const one = who || p
    one.mainHandItem = { id: hand || 'minecraft:air' }
    let stopped = false
    api.fire('BlockEvents.rightClicked', { player: one, level: one.level, block: { x, y, z, id: id(x, y, z) }, hand: 'MAIN_HAND', cancel: () => { stopped = true } })
    return stopped
  }
  const tell = day => { w.day = day; seconds(w, api, 1) }
  const inspector = () => w.entities.filter(e => e.tags.contains('ixn_npc') && Array.from(e.tags.set).some(t => t.indexOf('ixn_i_') == 0))
  const thieves = () => w.entities.filter(e => e.tags.contains('ixn_thief'))

  // ---------- the rules ----------
  g.IXN_MACHINES.forEach(k => {
    for (let n = 0; n < 40; n++) {
      const order = g.ixnOrder(n * 7919 + 3, 'u/' + k)
      assert.deepStrictEqual(order.slice().sort(), ['coolant', 'shaft', 'signal'])
      assert.deepStrictEqual(order, g.ixnOrder(n * 7919 + 3, 'u/' + k), 'the order changes')
      assert(order[0] != g.ixnPlate(n * 7919 + 3, 'u/' + k), 'the plate lies')
    }
  })
  assert(new Set(Array.from({ length: 200 }, (x, n) => g.ixnOrder(n + 1, 'u/press').join())).size == 6, 'an order never comes')
  {
    const m = { step: 0, done: false }, order = ['coolant', 'shaft', 'signal']
    assert.strictEqual(g.ixnFeed(m, order, 'coolant'), 'next')
    assert.strictEqual(g.ixnFeed(m, order, 'signal'), 'wrong')
    assert.strictEqual(m.step, 0, 'a wrong input does not empty the casing')
    assert.deepStrictEqual(order.map(i => g.ixnFeed(m, order, i)), ['next', 'next', 'done'])
  }
  {
    const made = () => g.ixnOwner({ machines: { harvest: { done: true, at: [DIM, 0, 0, 0] }, watching: { done: true, at: [DIM, 40, 0, 0] } } })
    let o = made()
    assert.strictEqual(g.ixnDay(o, 5), '', 'the first day counts')
    assert.strictEqual(g.ixnDay(o, 5), '')
    assert.strictEqual(g.ixnDay(o, 6), 'announce', 'seven of suspicion bring nobody')
    assert.strictEqual(g.ixnDay(o, 6), '', 'searched the day it is announced')
    assert.strictEqual(g.ixnDay(o, 7), 'search')
    assert.strictEqual(g.ixnDay(o, 30), 'search', 'it is forgotten while the owner is away')
    // paid twice with the same kind of inspector, never three times
    assert.strictEqual(g.ixnPay(o, 1), '')
    o.due = 9; assert.strictEqual(g.ixnPay(o, 2), '')
    o.due = 9; assert.strictEqual(g.ixnPay(o, 1), 'third')
    assert.strictEqual(g.ixnPay(o, 3), '', 'another inspector takes money')
    o.due = 9; assert.strictEqual(g.ixnPay(o, 6), 'thieves')
    // declared machines bring no suspicion
    o = made()
    assert.strictEqual(g.ixnDeclare(o, 'harvest'), '')
    assert.strictEqual(g.ixnDeclare(o, 'harvest'), 'twice')
    assert.strictEqual(g.ixnDeclare(o, 'press'), 'none')
    g.ixnDay(o, 1); g.ixnDay(o, 2)
    assert.strictEqual(o.heat, 3, 'a declared machine is still suspected')
  }
  {
    // sight: a wall hides, glass does not, Leto's guards see through one block and not two
    const walls = {}, get = (x, y, z) => walls[x + ',' + y + ',' + z] || 'minecraft:air'
    const eye = [0.5, 0.5, 0.5], at = [5, 0, 0]
    assert(g.ixnSight(get, eye, at, 0))
    walls['3,0,0'] = walls['3,1,0'] = 'minecraft:stone'
    assert(!g.ixnSight(get, eye, at, 0), 'seen through stone')
    assert(g.ixnSight(get, eye, at, 1), 'guards do not see through one block')
    walls['4,0,0'] = walls['4,1,0'] = 'minecraft:stone'
    assert(!g.ixnSight(get, eye, at, 1), 'two blocks do not stop a guard')
    walls['3,0,0'] = walls['3,1,0'] = walls['4,0,0'] = walls['4,1,0'] = 'minecraft:glass_pane'
    assert(g.ixnSight(get, eye, at, 0), 'glass hides')
    assert(!g.ixnSight(get, eye, [30, 0, 0], 0), 'seen from 30 blocks')
    const o = g.ixnOwner({ machines: { press: { done: true, at: [DIM, 5, 0, 0] } } })
    walls['3,0,0'] = walls['3,1,0'] = walls['4,0,0'] = walls['4,1,0'] = 'minecraft:stone'
    assert(g.ixnSearch(o, 'press', get, eye, 1, 1), 'a running machine is not heard')
    o.machines.press.cut = true
    assert(!g.ixnSearch(o, 'press', get, eye, 1, 1), 'a cut and walled machine is found')
    g.ixnFound(o, 'press', 4, [5, 0, 0])
    assert(!g.ixnWorks(o.machines.press, 6) && g.ixnSearch(o, 'press', get, eye, 1, 6) === false)
    assert.strictEqual(o.machines.press.seal, 4 + g.IXN_SEAL)
    const two = g.ixnOwner({ machines: { counting: { done: true, at: [DIM, 90, 0, 0] }, press: { done: true, at: [DIM, 0, 0, 0] } }, last: [0, 0, 0] })
    assert.deepStrictEqual(g.ixnRounds(two), ['press', 'counting'], 'the last hiding place is not visited first')
  }

  // ---------- closed ----------
  lay(102, Y, 100, 'create:brass_casing')
  g.ixnDealer(s, p)
  assert(told('ixn.no.closed') && !w.entities.length)
  assert(!click(102, Y, 100, 'create:shaft'))
  seconds(w, api, 3)
  assert.strictEqual(w.sent.length, 0, 'closed, yet something is done')
  g.ixnSwitch(s, p, true)

  // ---------- the dealer and the parts ----------
  forget()
  g.ixnBuy(s, p, 'harvest')
  assert(told('ixn.no.dealer'))
  g.ixnDealer(s, p)
  assert.strictEqual(w.entities.length, 1)
  forget(); g.ixnBuy(s, p, 'harvest')
  assert(told('ixn.no.price') && !own().parts.harvest)
  const price = g.ixnCost('harvest', false)
  Object.keys(price).forEach(k => give(k, price[k]))
  g.ixnBuy(s, p, 'harvest')
  assert(own().parts.harvest && Object.keys(price).every(k => have(k) == 0), 'parts not paid once')
  forget(); g.ixnBuy(s, p, 'harvest')
  assert(told('ixn.no.have'))
  seconds(w, api, 320)
  assert(!w.entities.length, 'the dealer stays for ever')

  // ---------- the casing ----------
  const order = () => g.ixnOrder(st().seed || 0, p.uuid + '/harvest')
  assert(!click(102, Y, 100, 'minecraft:air'), 'a bare hand on a bare casing is taken')
  give('create:shaft', 1); give('dune:literjon', 1); give('minecraft:redstone', 3)
  assert(click(102, Y, 100, 'create:shaft'), 'the casing does not take the parts')
  assert(own().machines.harvest && !own().parts.harvest)
  // feed wrong once, then right
  const right = () => order().map(i => g.IXN_FEED[i])
  let m = own().machines.harvest
  const wrong = right()[(m.step + 1) % 3]
  const fuses = have('minecraft:redstone')
  forget(); click(102, Y, 100, wrong)
  assert(p.told.some(k => k.indexOf('ixn.sym.') == 0), 'no symptom')
  assert.strictEqual(have('minecraft:redstone'), fuses - 1, 'no fuse burnt')
  assert.strictEqual(own().machines.harvest.step, 0)
  assert(have('create:shaft') == 1 && have('dune:literjon') == 1, 'an input is lost on a mistake')
  forget(); click(102, Y, 100)
  assert(told('ixn.plate'))
  right().forEach(item => click(102, Y, 100, item))
  assert(own().machines.harvest.done, 'the right order does not wake it')
  assert(have('create:shaft') == 0 && have('dune:literjon') == 0, 'the inputs are not used up')
  // another player cannot work it
  q.x = 102; q.z = 100
  assert(click(102, Y, 100, 'create:shaft', q) && told('ixn.no.theirs', q))
  q.x = 3000; q.z = 3000

  // ---------- effects ----------
  assert.strictEqual(g.ixnHarvestRest(s, 40000), 20000)
  assert.strictEqual(g.ixnStormLead(s, false), 0)
  forget(); g.ixnWorm(s, { key: 'x' }); assert.strictEqual(p.told.length, 1)

  // ---------- the inspection: hidden in time ----------
  tell(1); tell(2)
  assert(!own().due, 'announced on four of suspicion')
  forget(); tell(3)
  assert(own().due == 4 && told('ixn.announce.judges') && told('ixn.tomorrow'), 'not announced')
  sneak = true; assert(click(102, Y, 100)); sneak = false
  assert(own().machines.harvest.cut)
  assert.strictEqual(g.ixnHarvestRest(s, 40000), 40000, 'a cut machine works')
  const box = []
  for (let x = 101; x <= 103; x++) for (let y = Y; y <= Y + 1; y++) for (let z = 99; z <= 101; z++) if (!(x == 102 && y == Y && z == 100)) box.push([x, y, z])
  box.forEach(b => lay(b[0], b[1], b[2]))
  forget(); tell(4)
  assert(inspector().length == 1 && told('ixn.here'), 'nobody comes')
  seconds(w, api, 30)
  assert(told('ixn.passed') && !inspector().length, 'the hidden machine does not pass')
  assert(!own().due && own().heat == 0 && own().clever == 1)
  assert.deepStrictEqual(w.deeds, ['inspection'])
  box.forEach(b => gone(b[0], b[1], b[2]))

  // ---------- the inspection: left running ----------
  sneak = true; click(102, Y, 100); sneak = false
  tell(5); tell(6)
  assert(own().due == 7)
  forget(); tell(7); seconds(w, api, 4)
  assert(told('ixn.found'), 'a running machine is not found')
  assert.strictEqual(own().machines.harvest.seal, 7 + g.IXN_SEAL)
  assert.strictEqual(w.rep.length, 1)
  assert(w.rep[0][1] < 0 && !inspector().length)
  assert.strictEqual(id(102, Y, 100), 'create:brass_casing', 'the casing is destroyed')
  forget(); assert(click(102, Y, 100) && told('ixn.sealed'))
  w.day = 10

  // ---------- nobody while away, and a restart ----------
  const untilAnnounced = from => { for (let d = from; d < from + 12 && !own().due; d++) tell(d) }
  untilAnnounced(10)
  assert(own().due, 'no new inspection once unsealed')
  const day = own().due
  p.x = 5000; p.z = 5000
  tell(day + 3)
  assert(!inspector().length && own().due == day, 'inspected while far away')
  p.x = 100; p.z = 100
  tell(day + 3)
  assert.strictEqual(inspector().length, 1)
  api = restart(w, FILES, NAMES, MORE)
  fit()
  seconds(w, api, 12)
  assert(inspector().length <= 1, 'two inspectors after a restart')
  seconds(w, api, 30)
  assert(!inspector().length, 'the inspector stays')

  // ---------- declare, pay, accuse ----------
  untilAnnounced(40)
  assert(own().due, 'no inspection to answer')
  forget(); g.ixnPayCmd(s, p); assert(told('ixn.no.price') && own().due)
  give('dune:solari', 5000)
  g.ixnPayCmd(s, p); assert(!own().due && told('ixn.paid'))
  forget(); g.ixnAccuseCmd(s, p); assert(told('ixn.no.no_inspection'))
  g.ixnTest(s, p, 'inspect')
  forget(); g.ixnAccuseCmd(s, p); assert(told('ixn.no.proof'))
  w.camps = {}; w.camps[p.uuid] = { n: 1, motive: true }
  g.ixnAccuseCmd(s, p); assert(!own().due && told('ixn.accused'))
  g.ixnTest(s, p, 'inspect')
  forget(); g.ixnAccuseCmd(s, p); assert(told('ixn.no.proof'), 'one proof used twice')
  const money = have('dune:solari'), deeds = w.deeds.length
  g.ixnDeclareCmd(s, p, 'harvest')
  assert(own().machines.harvest.declared && !own().due && have('dune:solari') < money)
  assert.strictEqual(w.deeds.length, deeds + 1)
  forget(); g.ixnDeclareCmd(s, p, 'harvest'); assert(told('ixn.no.twice'))
  assert.strictEqual(g.ixnHarvestRest(s, 40000), 30000, 'declared is not half effect')

  // ---------- the other machines ----------
  const build = (k, x, z) => {
    lay(x, Y, z, 'create:brass_casing')
    g.ixnTest(s, p, k)
    give('create:shaft', 1); give('dune:literjon', 1); give('minecraft:redstone', 9)
    const x0 = st(); g.ixnSeed(x0); g.ixnSave(s, x0)   // drawn at the first use
    g.ixnOrder(st().seed, p.uuid + '/' + k).forEach(i => assert(click(x, Y, z, g.IXN_FEED[i]), k))
    assert(own().machines[k].done, k + ' is not built')
  }
  build('loading', 106, 100)
  w.convoy = { state: 'load', load: {} }
  give('minecraft:bread', 20)
  click(106, Y, 100)
  assert(w.convoy.load.bread == 20 && have('minecraft:bread') == 0, 'the hand does not load')
  w.convoy = { state: 'road', load: {} }
  forget(); click(106, Y, 100); assert(told('ixn.no.convoy'))
  build('press', 110, 100)
  click(110, Y, 100)
  forget(); click(110, Y, 100)
  assert(w.plans == 1 && told('ixn.no.press'), 'two fragments in one age')
  w.era = 2; click(110, Y, 100); assert.strictEqual(w.plans, 2)
  w.era = 1
  build('weather', 114, 100)
  forget()
  assert.strictEqual(g.ixnStormLead(s, true), 2400)
  assert(told('ixn.storm_great') && !told('ixn.storm_great', q))
  build('counting', 118, 100)
  lay(119, Y, 100, 'minecraft:chest')
  forget(); seconds(w, api, 21)
  assert(told('ixn.low') && w.asked.every(c => / 119 /.test(c)), 'the chest is not counted')
  w.stored = 200; forget(); seconds(w, api, 21); assert(!told('ixn.low'))
  build('watching', 122, 100)
  q.x = 130; q.z = 100
  forget(); seconds(w, api, 4)
  assert(w.sent.some(c => /effect give p1 minecraft:glowing/.test(c)) && w.sent.some(c => /type=minecolonies:camppirate/.test(c)), 'the eye marks nobody')
  assert(!w.sent.some(c => /effect give p0 /.test(c)), 'the owner glows')
  q.x = 3000; q.z = 3000

  // ---------- a broken casing gives the parts back ----------
  forget()
  api.fire('BlockEvents.broken', { player: q, block: { x: 122, y: Y, z: 100, id: 'create:brass_casing' } })
  assert(!own().machines.watching, 'a broken casing keeps its machine')
  assert(own().parts.watching)
  gone(118, Y, 100)
  seconds(w, api, 11)
  assert(!own().machines.counting && own().parts.counting, 'parts lost with the casing')

  // ---------- Leto's guards, then thieves ----------
  g.ixnReset(s, p)
  g.ixnSwitch(s, p, true)
  p.items = {}
  lay(102, Y, 100, 'create:brass_casing')
  build('press', 102, 100)
  sneak = true; click(102, Y, 100); sneak = false
  box.forEach(b => lay(b[0], b[1], b[2]))
  w.era = 4
  g.ixnTest(s, p, 'inspect')
  forget(); seconds(w, api, 30)
  assert(told('ixn.found'), 'one wall stops the guards of Leto')
  box.forEach(b => gone(b[0], b[1], b[2]))
  w.day += 10
  w.era = 5
  sneak = true; click(102, Y, 100); sneak = false
  g.ixnTest(s, p, 'inspect')
  forget(); seconds(w, api, 2)
  assert.strictEqual(thieves().length, 2, 'no thieves')
  // they sleep in an unloaded chunk: not beaten
  const asleep = thieves(), seen = w.loaded
  w.entities = w.entities.filter(e => asleep.indexOf(e) < 0); w.loaded = () => false
  seconds(w, api, 2)
  assert(!told('ixn.safe'), 'won while the thieves sleep')
  w.loaded = seen; asleep.forEach(e => w.entities.push(e))
  thieves().forEach(e => e.discard())
  seconds(w, api, 2)
  assert(told('ixn.safe') && !told('ixn.passed') && !told('ixn.raided'), 'thieves beaten, not an inspection')
  g.ixnTest(s, p, 'inspect')
  forget(); seconds(w, api, 95)
  assert(told('ixn.raided') && !told('ixn.found') && !thieves().length, 'thieves left alone take nothing')

  // ---------- machines in the rock: nobody is put inside a wall ----------
  const LANG_EN = JSON.parse(fs.readFileSync(path.join(__dirname, '../server/kubejs/assets/dune/lang/en_us.json'), 'utf8'))
  const people = () => w.sent.map(c => /summon \S+ (\S+) (\S+) (\S+) .*ixn_(npc|thief)/.exec(c)).filter(Boolean).map(m => ({ x: +m[1], y: +m[2], z: +m[3] }))   // where each one was put
  const stands = why => people().forEach(e => {
    const x = Math.floor(e.x), y = Math.floor(e.y), z = Math.floor(e.z)
    assert(id(x, y, z) == 'minecraft:air' && id(x, y + 1, z) == 'minecraft:air' && y >= Y, why + ': inside a wall at ' + [x, y, z])
    assert(y == Y || id(x, y - 1, z) != 'minecraft:air', why + ': in the air at ' + [x, y, z])
  })
  const dressed = () => thieves().forEach(e => {
    const look = /"insertion":"dune:([a-z_]+)\/([a-z_]+)"/.exec(e.summoned), name = /"translate":"([^"]+)"/.exec(e.summoned)
    assert(look && fs.existsSync(path.join(__dirname, '../server/kubejs/assets/minecolonies/textures/entity/citizen', look[1])), 'a thief with no clothes of the desert')
    assert(name && LANG_EN[name[1]], 'a thief with no name')
    assert(/HandItems:\[\{id:/.test(e.summoned), 'a thief with no blade')
  })
  // solid rock around the machine, a cell of one block beside it for the owner
  const rock = [], pillars = []
  for (let x = 92; x <= 112; x++) for (let z = 90; z <= 110; z++) for (let y = Y; y <= Y + 5; y++) {
    if (!(y <= Y + 1 && z == 100 && (x == 101 || x == 100)) && !(x == 102 && y == Y && z == 100)) rock.push([x, y, z])
  }
  ;[5, 3].forEach(r => [[r, 0], [r, r], [0, r], [-r, r], [-r, 0], [-r, -r], [0, -r], [r, -r]].forEach(d => { for (let y = Y; y <= Y + 4; y++) pillars.push([102 + d[0], y, 100 + d[1]]) }))
  const fill = list => list.forEach(b => lay(b[0], b[1], b[2])), dig = list => list.forEach(b => gone(b[0], b[1], b[2]))
  const inspected = () => { forget(); g.ixnTest(s, p, 'inspect'); seconds(w, api, 2); assert.strictEqual(people().length, 1, 'nobody comes underground'); stands('inspector'); seconds(w, api, 30) }
  g.ixnReset(s, p); w.era = 4; w.day += 10
  build('press', 102, 100)
  fill(rock)
  inspected()
  assert(told('ixn.found') && !told('ixn.passed'), 'a machine which runs in the rock is not heard')
  w.day += 10
  sneak = true; click(102, Y, 100); sneak = false
  assert(own().machines.press.cut)
  inspected()
  assert(told('ixn.passed') && !told('ixn.found'), 'a machine cut off in the rock is found')
  dig(rock); fill(pillars)
  w.day += 10
  inspected()
  assert(told('ixn.passed') && !told('ixn.found'), 'seen from a place where nobody stands')
  dig(pillars); fill(rock)
  w.day += 10; w.era = 5
  sneak = true; click(102, Y, 100); sneak = false
  forget(); g.ixnTest(s, p, 'inspect'); seconds(w, api, 2)
  assert.strictEqual(thieves().length, 2, 'no thieves on a buried machine')
  stands('thieves'); dressed()
  thieves().forEach(e => e.discard()); seconds(w, api, 2)
  // the dealer, called from the cell
  w.day += 20; seconds(w, api, 320); w.entities.length = 0
  forget(); g.ixnDealer(s, p)
  assert.strictEqual(people().length, 1, 'no dealer underground')
  stands('dealer')
  dig(rock)
  // a person left on another world is swept too
  {
    let swept = 0
    const all = s.getAllLevels, left = { tags: { contains: k => k == 'ixn_npc', forEach() {} }, getTags() { return this.tags }, discard() { swept++ }, isAlive: () => true }
    s.getAllLevels = () => all().concat([{ getEntities: () => [left] }])
    seconds(w, api, 30)
    s.getAllLevels = all
    assert(swept > 0, 'a person left on another world stays')
  }

  g.ixnSwitch(s, p, false)
  assert(!w.entities.length, 'closing leaves people behind')
  clean()

  // ---------- parts from a wreck of the storms ----------
  g.ixnSwitch(s, p, true)
  g.ixnReset(s, p)
  w.era = 1; p.items = {}; w.rep = []
  const level = p.level
  const inArrakis = () => { p.level = Object.assign({}, level, { dimension: { toString: () => 'dune:arrakis' }, getBlock: (x, y, z) => ({ id: id(x, y, z) }) }); p.level.server = s }
  w.wrecks = [{ s: 'live', x: 2000, z: 2000 }, { s: 'bury', x: 2500, z: 2000 }]
  p.x = 2100; p.z = 2000; inArrakis()
  forget(); g.ixnSearchCmd(s, p)
  assert(told('ixn.no.wreck'), 'searched with no wreck underfoot')
  const hid = g.ixnCache(st().seed || 0, 2000, 2000, 40, 45)
  p.x = 2000.5; p.z = 2000.5
  forget(); g.ixnSearchCmd(s, p)
  assert(!told('ixn.search.found') && p.told.some(k => /^ixn\.search\.(north|south|east|west)$/.test(k)), 'no scrape marks')
  const seed = st().seed
  const at = g.ixnCache(seed, 2000, 2000, 40, 45)
  // follow the marks, a step at a time
  let steps = 0
  while (!told('ixn.search.found') && steps++ < 80) {
    forget(); g.ixnSearchCmd(s, p)
    if (told('ixn.search.north')) p.z -= 3; else if (told('ixn.search.south')) p.z += 3
    else if (told('ixn.search.east')) p.x += 3; else if (told('ixn.search.west')) p.x -= 3
  }
  assert(told('ixn.search.found') && Math.hypot(p.x - at[0], p.z - at[1]) <= 7, 'the marks lead nowhere')
  assert.strictEqual(Object.keys(own().parts).length, 1)
  forget(); g.ixnSearchCmd(s, p)
  assert(told('ixn.no.searched'), 'one wreck gives twice')
  p.x = 2501; p.z = 2001; forget(); g.ixnSearchCmd(s, p)
  assert(told('ixn.no.wreck'), 'a wreck under the sand is searched')

  // ---------- the prisoners' debts ----------
  w.wrecks = []; p.level = level; p.x = 100; p.z = 100; p.items = {}
  const debtor = () => w.entities.filter(e => e.getTags().contains('ixn_npc'))
  forget(); g.ixnSettle(s, p, 'pay')
  assert(told('ixn.no.debtor'), 'paid with nobody there')
  g.ixnDebtCmd(s, p)
  assert(told('ixn.debt.tech.story') && debtor().length == 1)
  p.x = debtor()[0].x || 98
  p.x = 100
  forget(); g.ixnSettle(s, p, 'take'); assert(told('ixn.no.terms'))
  give('dune:literjon', 3); forget(); g.ixnSettle(s, p, 'pay'); assert(told('ixn.no.price') && have('dune:literjon') == 3)
  give('dune:literjon', 1); forget(); g.ixnSettle(s, p, 'pay')
  assert(own().lead && have('dune:literjon') == 0 && told('ixn.debt.lead') && !debtor().length, 'the technician does not tell')
  forget(); g.ixnSearchCmd(s, p); assert(told('ixn.no.far'))
  const goThere = () => { const a = own().lead.at; p.x = a[0]; p.z = a[1]; forget(); g.ixnSearchCmd(s, p) }
  goThere()
  assert(told('ixn.search.found') && own().parts.press && !own().lead)
  // the runner, half paid: his friends come
  p.x = 100; p.z = 100; g.ixnDebtCmd(s, p)
  give('dune:solari', 30); forget(); g.ixnSettle(s, p, 'half')
  assert(own().lead.trap && have('dune:solari') == 0)
  goThere()
  assert(own().parts.loading && told('ixn.debt.trap') && thieves().length == 2, 'no friends at the crate')
  thieves().forEach(e => e.discard())
  // the clerk costs suspicion
  p.x = 100; p.z = 100; g.ixnDebtCmd(s, p)
  const heat = own().heat
  forget(); g.ixnSettle(s, p, 'take')
  assert(own().heat == heat + 3, 'the clerk is free')
  goThere()
  assert(own().parts.watching)
  forget(); g.ixnDebtCmd(s, p); assert(told('ixn.no.debts'), 'a debtor twice')

  // ---------- the workers who saw too much ----------
  g.ixnReset(s, p)
  g.ixnSwitch(s, p, true)
  seconds(w, api, 700)
  p.x = 100; p.z = 100; p.items = {}; w.day = 100
  w.colony = false
  lay(102, Y, 100, 'create:brass_casing')
  build('press', 102, 100)
  seconds(w, api, 11)
  assert(!own().worker, 'a worker without a colony')
  w.colony = true
  seconds(w, api, 11)
  assert(own().worker && own().worker.id == 'porter', 'nobody saw')
  forget(); g.ixnAnswer(s, p, 'pay'); assert(told('ixn.no.price') && own().worker)
  give('dune:solari', 20); give('dune:literjon', 2)
  forget(); g.ixnAnswer(s, p, 'pay')
  assert(told('ixn.worker.good') && !own().worker && have('dune:solari') == 0)
  // the old believer: money is the wrong answer, the machine must really move
  w.day = 102; seconds(w, api, 11)
  assert(own().worker.id == 'elder')
  forget(); g.ixnAnswer(s, p, 'move'); assert(told('ixn.no.move') && own().worker)
  api.fire('BlockEvents.broken', { player: p, block: { x: 102, y: Y, z: 100, id: 'create:brass_casing' } })
  gone(102, Y, 100)
  p.x = 130
  lay(130, Y, 100, 'create:brass_casing')
  build('press', 130, 100)
  forget(); g.ixnAnswer(s, p, 'move')
  assert(told('ixn.worker.good'), 'a moved machine does not answer')
  // the mechanic is shown, with the worker there
  w.day = 104; seconds(w, api, 11)
  assert(own().worker.id == 'mechanic')
  give('create:shaft', 1)
  forget(); g.ixnAnswer(s, p, 'show'); assert(told('ixn.no.show'), 'shown to nobody')
  g.ixnWorkerCmd(s, p)
  const shafts = have('create:shaft')
  forget(); g.ixnAnswer(s, p, 'show')
  assert(told('ixn.worker.good') && have('create:shaft') == shafts - 1)
  // the watchman: cut, and kept cut
  w.day = 106; seconds(w, api, 11)
  assert(own().worker.id == 'informer')
  forget(); g.ixnAnswer(s, p, 'quiet'); assert(told('ixn.no.quiet'))
  sneak = true; click(130, Y, 100); sneak = false
  forget(); g.ixnAnswer(s, p, 'quiet'); assert(told('ixn.worker.wait') && own().worker)
  seconds(w, api, 2); assert(own().worker, 'quiet at once')
  w.day = 107; seconds(w, api, 2)
  assert(!own().worker && own().workers.informer == 'ok')
  w.day = 120; seconds(w, api, 11); assert(!own().worker, 'a fifth worker')
  // a wrong answer, and silence, both cost suspicion
  g.ixnReset(s, p); g.ixnSwitch(s, p, true)
  lay(130, Y, 100, 'create:brass_casing'); build('press', 130, 100)
  w.day = 200; seconds(w, api, 11)
  give('dune:solari', 20); give('dune:literjon', 2)
  sneak = true; click(130, Y, 100); sneak = false
  forget(); g.ixnAnswer(s, p, 'quiet')
  assert(told('ixn.worker.wrong') && own().heat == 3 && own().workers.porter == 'lost')
  sneak = true; click(130, Y, 100); sneak = false
  w.day = 202; seconds(w, api, 11)
  w.day = 205; forget(); seconds(w, api, 2)
  assert(told('ixn.worker.talked'), 'silence costs nothing')

  // ---------- the path of the storm ----------
  build('weather', 110, 100)
  forget(); g.ixnStormLead(s, false)
  assert(told('ixn.path.one') && st().side, 'no path read')
  const side = st().side, d = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] }[side]
  p.x = 100.5; p.z = 100.5; inArrakis()
  assert(!g.ixnStormShelter(s, p), 'open sand shelters')
  lay(100 + 2 * d[0], Y + 1, 100 + 2 * d[1])
  assert(g.ixnStormShelter(s, p), 'a wall upwind does not shelter')
  gone(100 + 2 * d[0], Y + 1, 100 + 2 * d[1])
  lay(100 - 2 * d[0], Y + 1, 100 - 2 * d[1])
  assert(!g.ixnStormShelter(s, p), 'a wall downwind shelters')
  g.ixnSwitch(s, p, false)
  lay(100 + 2 * d[0], Y + 1, 100 + 2 * d[1])
  assert(!g.ixnStormShelter(s, p), 'closed, yet it shelters')
  p.level = level

  // ---------- goods of one's own line at the dealer ----------
  g.ixnSwitch(s, p, true)
  const holds = () => ({ solari: have('dune:solari'), ingot: have('dunemm:plasteel_ingot'), crate: have('dune:cargo_shigawire'), b: have('dune:ind_plate_b'), a: have('dune:ind_plate_a'), reel: have('dune:ind_reel') })
  Object.keys(p.items).forEach(id => { delete p.items[id] })
  forget(); g.ixnDealer(s, p)
  assert(!told('lse.ixn.own'), 'the own line is offered to someone who holds nothing of it')
  forget(); g.ixnBuy(s, p, 'loading', true)
  assert(told('lse.ixn.none') && !own().parts.loading, 'bought with no goods of the own line ')
  const full = g.ixnCost('loading', false)
  give('dune:solari', 200); give('dune:ind_plate_b', 1); give('dune:ind_plate_a', 3); give('dune:cargo_shigawire', 5); give('dunemm:plasteel_ingot', 9)
  w.entities.length = 0; w.day = 300; seconds(w, api, 320); forget(); g.ixnDealer(s, p)
  assert(told('lse.ixn.own'), 'the own line is not offered')
  let before = holds()
  forget(); g.ixnBuy(s, p, 'loading', true)
  assert(own().parts.loading, 'the plates are refused')
  let after = holds()
  assert.deepStrictEqual([before.b - after.b, before.a - after.a, before.ingot - after.ingot, before.crate - after.crate], [1, 1, 0, 2], 'plates: one of each grade replaces the ingots')
  assert.strictEqual(before.solari - after.solari, Math.round(g.ixnCost('loading', false)['dune:solari'] * 0.75), 'one kind is not a quarter off')
  // both kinds at once: the two are off the price
  give('dune:ind_plate_a', 3); give('dune:ind_reel', 3)
  before = holds()
  g.ixnBuy(s, p, 'watching', true)
  after = holds()
  assert(own().parts.watching)
  assert.deepStrictEqual([before.ingot - after.ingot, before.crate - after.crate, before.reel - after.reel, before.b + before.a - after.b - after.a], [0, 0, 3, 3])
  assert.strictEqual(before.solari - after.solari, Math.round(g.ixnCost('watching', false)['dune:solari'] * 0.5), 'two kinds are not a half off')
  // the ordinary purchase never touches them
  give('dune:ind_plate_b', 9); give('dune:ind_reel', 9)
  const price2 = g.ixnCost('counting', false)
  Object.keys(price2).forEach(id => give(id, price2[id]))
  before = holds()
  g.ixnBuy(s, p, 'counting')
  after = holds()
  assert(own().parts.counting && before.b == after.b && before.reel == after.reel, 'the ordinary price takes the own goods')
  g.ixnSwitch(s, p, false)
  clean()
}

// each defect is a piece of the source replaced before it is loaded
const ENGINE = 'dune_ixian_engine.js', GAME = 'dune_ixian.js', SRC = 'dune_ixian_sources.js'
const DEFECTS = {
  'the order is always the same': [ENGINE, 'IXN_ORDERS[ixnMix(seed + \'/\' + k) % 6]', 'IXN_ORDERS[0]'],
  'a wrong input keeps the step': [ENGINE, "{ m.step = 0; return 'wrong' }", "return 'wrong'"],
  'the day of the announce searches': [ENGINE, "if (day < o.due) return ''", ''],
  'money works for ever': [ENGINE, "return 'third'", "o.bribes[who] = 0"],
  'walls do not hide': [ENGINE, '++solid > through) return false', '++solid > 99) return false'],
  'walls always hide': [ENGINE, 'if (x == casing[0] && y == casing[1] && z == casing[2]) return true', 'if (x == casing[0] && y == casing[1] && z == casing[2]) return false'],
  'guards see no better': [ENGINE, "== 'guards' ? 1 : 0", "== 'guards' ? 0 : 0"],
  'a cut machine is heard': [ENGINE, 'return !m.cut || ixnSight', 'return true || ixnSight'],
  'declared keeps full effect': [ENGINE, 'm.declared ? 0.75 : 0.5', '0.5'],
  'sealed machines work': [ENGINE, '(m.seal || 0) > day', 'false'],
  'a broken casing loses the machine': [GAME, '  o.parts[k] = 1\n  o.mount = k\n}', '}'],
  'the parts are free': [ENGINE, "return { 'dune:solari'", "return {} || { 'dune:solari'"],
  'an inspector stays after a restart': [GAME, 'function ixnSweep(s) {', 'function ixnSweep(s) { return'],
  'a lost inspector is never swept': [GAME, 'if (!keep || !tags.contains(IXN_SESSION)) gone.push(en)', "let ins = false; tags.forEach(t => { if (String(t).indexOf('ixn_i_') == 0) ins = true }); if (!ins && (!keep || !tags.contains(IXN_SESSION))) gone.push(en)"],
  'closed is open': [GAME, '{ open: false, seed: 0', '{ open: true, seed: 0'],
  'the proof serves twice': [ENGINE, 'function ixnOver(o) { o.due = 0; o.heat = 0 }', 'function ixnOver(o) { o.due = 0; o.heat = 0; delete o.accused }'],
  'one wreck gives for ever': [SRC, "if (o.searched[key]) return", "if (false) return"],
  'the clerk is free': [SRC, "o.heat += IXN_TALK;", ""],
  'a worker without a colony': [SRC, "!id || !ixnColony(s, p)", "!id"],
  'any answer quiets': [SRC, "if (IXN_RIGHT[w.id] != how)", "if (false)"],
  'silence is free': [SRC, "else if (day >= w.day + IXN_CASE_AGE)", "else if (false)"],
  'a half debt has no friends': [SRC, "if (lead.trap) ixnThieves", "if (false) ixnThieves"],
  'walls downwind shelter': [ENGINE, "const d = IXN_UPWIND[side]\n", "const d = IXN_UPWIND[IXN_SIDES[(IXN_SIDES.indexOf(side) + 2) % 4]]\n"],
  'thieves asleep are beaten': [GAME, ' && ixnLoadedAt(s, at)) {', ') {'],
  'own goods not needed': [ENGINE, 'if (!used) return null', ''],
  'ingots taken with the plates': [ENGINE, "delete cost['dunemm:plasteel_ingot']", ''],
  'crates taken with the reels': [ENGINE, "delete cost['dune:cargo_shigawire']", ''],
  'own goods give no rebate': [ENGINE, '(1 - 0.25 * used)', '1'],
  'the dealer never says it': [GAME, "p.tell(TR('lse.ixn.own').color('aqua'))", '0'],
  'the own price is always asked': [GAME, 'let c = own ? ', 'let c = true ? '],
  'the rock silences a machine': [GAME, 'let blocked = y === null', 'let blocked = y === null; if (blocked) return'],
  'seen through a wall he cannot enter': [GAME, '!(blocked && o.machines[k] && o.machines[k].cut) && ', ''],
  'the inspector starts in the wall': [GAME, 'if (y !== null) q = [b[0], y, b[2]]', 'q = b'],
  'the thieves start in the wall': [GAME, 'let q = ixnRoom(s, dim, at, r, turn)\n', 'let q = [Math.floor(at[0]) + Math.round(r * Math.cos(turn)), Math.floor(at[1]), Math.floor(at[2])]\n'],
  'the dealer starts in the wall': [GAME, 'let spot = ixnRoom(s, ixnDim(p), [p.x, p.y, p.z], 2, 0) || ', 'let spot = [Math.floor(p.x) + 2, Math.floor(p.y), Math.floor(p.z)] || '],
  'thieves in plain clothes': [GAME, ',"insertion":"dune:contrebande/knight"', ''],
  'only two worlds are swept': [GAME, 's.getAllLevels().forEach(', ';[s.getAllLevels()[0]].forEach('],
  'inspected from afar': [GAME, 'if (!near.some(k => ixnAway(p, o.machines[k].at) <= IXN_SITE)) return', '']
}
const readFile = fs.readFileSync
function broken(file, from, to) {
  fs.readFileSync = function (name) {
    const out = readFile.apply(fs, arguments)
    if (path.basename(String(name)) != file) return out
    const text = String(out).replace(/\r\n/g, '\n')
    nodeAssert(text.indexOf(from) >= 0, 'nothing to break in ' + file + ': ' + from)
    return text.replace(from, () => to)
  }
}

if (process.argv[2] == 'defects') {
  let missed = 0
  Object.keys(DEFECTS).forEach(name => {
    try { broken.apply(null, DEFECTS[name]); play(); console.log('MISSED ' + name); missed++ } catch (err) { console.log('caught  ' + name + ': ' + String(err.message).split('\n')[0].slice(0, 90)) }
  })
  process.exit(missed ? 1 : 0)
}
play()
console.log('test_ixian: rules and game pass')

// the page of the guide says the numbers of the game
{
  const vm = require('vm'), kube = path.join(__dirname, '../server/kubejs'), book = path.join(kube, 'assets/dune/patchouli_books/guide'), g = vm.createContext({})
  vm.runInContext(fs.readFileSync(path.join(kube, 'server_scripts/dune_ixian_engine.js'), 'utf8') + '\nthis.want = [IXN_ANNOUNCE, IXN_PAY_TIMES, IXN_SEAL].map(String).sort().join()', g)
  const langs = fs.readdirSync(book).filter(l => fs.existsSync(path.join(book, l, 'entries/ressources.json')))
  nodeAssert.strictEqual(langs.length, 11, 'eleven languages')
  langs.forEach(l => {
    const page = JSON.parse(fs.readFileSync(path.join(book, l, 'entries/ressources.json'), 'utf8')).pages.find(p => p.anchor === 'ixian')
    nodeAssert(page, l + ': no page')
    nodeAssert.strictEqual(page.text.match(/\$\(l\)\d+\$\(\)/g).map(m => m.replace(/\D/g, '')).sort().join(), g.want, l + ': other numbers than the game')
  })
}
