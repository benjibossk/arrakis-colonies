// The right to found, the five Houses after the Atreides (dune_found_houses.js, docs/FOUNDING_RIGHT.md): each mission
// played from the oath to the town hall against a small stand-in for the game, alone and with friends, then rules
// broken on purpose: each must be seen (SHOW=1 prints by which check).
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts'), read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const EN = Object.assign({}, ...['dune', 'dune_quests'].map(n => JSON.parse(fs.readFileSync(path.join(__dirname, `../server/kubejs/assets/${n}/lang/en_us.json`), 'utf8'))))
const HALL = 'minecolonies:blockhuttownhall', TOOL = 'structurize:sceptergold', KEY = 'team-0001'
const CAMPS = (src => src.slice(0, src.indexOf('const getCamps')))(read('dune_camps.js'))
const SRC = { found: read('dune_found.js'), houses: read('dune_found_houses.js') }

function text(key, args) {
  const full = 'dune.' + key
  assert(EN[full] !== undefined, 'no text for ' + key)
  const want = (EN[full].match(/%(\d\$)?s/g) || []).length
  assert(args.length === want, `${key}: ${want} words wanted, ${args.length} given`)
  args.forEach(a => assert(a !== undefined && String(a) !== 'NaN' && String(a) !== 'undefined', key + ': ' + a))
}
function world(names, house, defect) {
  const w = { players: [], ents: [], said: [], bar: [], ran: [], marks: {}, buttons: [], ticks: 0, night: 1000, n: 0, booked: [], flat: true }
  const data = () => { const m = {}; return { contains: k => k in m, getBoolean: k => !!m[k], putBoolean: (k, v) => { m[k] = v }, getInt: k => m[k] || 0, putInt: (k, v) => { m[k] = v }, getString: k => m[k] || '', putString: (k, v) => { assert(v.length < 65535); m[k] = v } } }
  const levels = {}
  const levelOf = dim => levels[dim] = levels[dim] || {
    dimension: dim, getHeight: () => 64, getUncachedNoiseBiome: () => ({ getRegisteredName: () => 'dune:plain' }), getBlock: () => ({ id: 'minecraft:stone' }),
    getBlockState: () => ({ isAir: () => false }), getChunkSource: () => ({ getChunkNow: () => ({}) }), isPositionEntityTicking: () => true, getEntities: () => w.ents.filter(e => e.dim === dim)
  }
  const summon = (dim, cmd) => {
    const m = /^summon (\S+) (\S+) (\S+) (\S+) \{/.exec(cmd), tags = /Tags:\[([^\]]*)\]/.exec(cmd)[1].split(',').map(t => t.replace(/"/g, ''))
    // the raiders of these two Houses are dressed by the game itself (dune_camps.js CAMP_LOOK)
    const look = (/"insertion":"dune:([a-z]+\/\w+)"/.exec(cmd) || [])[1] || (/"camp_(harkonnen|corrino)"/.exec(cmd) && m[1] !== 'minecraft:villager' ? 'raider' : '')
    assert(look, 'somebody without a look: ' + cmd)
    assert(!/capitaine/.test(tags.join()), 'the captain of a camp: its death would pay and strike a camp')
    const name = /"translate":"dune\.([^"]+)"/.exec(cmd)
    if (name) text(name[1], [])
    const en = { dim, type: m[1], x: +m[2], y: +m[3], z: +m[4], uuid: 'e' + (++w.n), look, cmd, tags: { contains: t => tags.indexOf(t) >= 0 }, getTags: () => tags, isAlive: () => w.ents.indexOf(en) >= 0, discard: () => { const i = w.ents.indexOf(en); if (i >= 0) w.ents.splice(i, 1) } }
    w.ents.push(en)
  }
  const run = (dim, c) => {
    w.ran.push(c)
    if (/^summon /.test(c)) return summon(dim, c)
    let m
    if (m = /^kill @e\[type=minecraft:villager,tag=([^\]]+)\]$/.exec(c)) { w.ents = w.ents.filter(e => !(e.dim === dim && e.tags.contains(m[1]))); return }
    if (m = /^setblock (-?\d+) (-?\d+) (-?\d+) (\S+)/.exec(c)) { const k = m.slice(1, 4).join(); if (m[4] === 'air') delete w.marks[k]; else w.marks[k] = m[4]; return }
    assert(/^(particle|tp|execute as @e)/.test(c), 'unexpected command ' + c)
  }
  const server = w.server = {
    persistentData: data(), getLevel: levelOf, overworld: () => ({ dayTime: () => w.night }),
    runCommandSilent: c => {
      let m
      if (m = /^execute in (\S+) run (.*)$/.exec(c)) return run(m[1], m[2])
      if (/^effect give \S+ minecraft:slowness /.test(c)) return
      if (m = /^title (\S+) actionbar (.*)$/.exec(c)) { w.bar.push(m[2]); return }
      m = /^clear (\S+) (\S+) (\d+)$/.exec(c)
      assert(m, 'unexpected command ' + c)
      const p = w.players.find(q => q.username === m[1])
      assert((p.inv[m[2]] || 0) >= +m[3], 'takes more than held')
      p.inv[m[2]] -= +m[3]
    }
  }
  const teams = {}
  names.forEach(n => {
    const p = { uuid: n + '-uuid-0000', username: n, x: 0, y: 64, z: 0, level: levelOf('dune:nowhere'), inv: {}, sneak: false, persistentData: data(), isAlive: () => true, isCrouching: () => p.sneak, server }
    p.tell = t => w.said.push(t.key)
    teams[p.uuid] = KEY
    w.players.push(p)
  })
  const teamOf = uuid => ({ isPresent: () => true, get: () => ({ getId: () => teams[uuid], getMembers: () => Object.keys(teams) }) })
  w.sides = {}
  const say = (key, args) => { text(key, args); const o = { key, color: () => o }; return o }
  const ctx = {
    console, FactionTeams: { api: () => ({ isManagerLoaded: () => true, getManager: () => ({ getTeamForPlayerID: teamOf }) }) },
    Java: { loadClass: () => ({ getInstance: () => ({ getAllColonies: () => [] }) }) },
    dvStored: () => ({ x: 100, y: 64, z: 100 }), dvStaffAwake: () => true, dvStaffGone: (sv, key, port, dim, list) => list.filter(n => !w.ents.some(e => e.tags.contains('dune_npc_' + n))),
    TR: (key, ...a) => say(key, a), TO: (key, ...a) => { text(key, a); return { translate: 'dune.' + key } }, TJ: (key, color, ...a) => { text(key, a); return key },
    joueurs: () => w.players.slice(), playerNamed: (s, n) => w.players.find(p => p.username === n), getFaction: () => house,
    dvGive: (s, p, what, n) => { p.inv[what] = (p.inv[what] || 0) + n }, dvCount: (p, id) => p.inv[id] || 0,
    dvButton: (key, color, cmd, ...a) => { text(key, a); return { key, cmd } }, dvTellraw: (s, p, parts) => { w.buttons = parts.filter(b => b.cmd).map(b => b.cmd) },
    errKind: () => null, errSay: () => {}, errSpot: (lv, from, min, max) => w.noSpot ? null : (a => ({ x: Math.floor(from.x + Math.cos(a) * min), y: 64, z: Math.floor(from.z + Math.sin(a) * min) }))(w.n * 1.3),
    opsCmd: (s, dim, cmd) => run(dim, cmd), opsSoldiers: () => [], CampHeightmap: {}, smugNear: () => w.at !== false, FrontPos: function () {},
    landFree: () => true, landAll: () => ({ fremen: { x: 300, y: 64, z: 300 } }), landReady: () => {},
    ServerEvents: { tick: f => { w.tick = f }, commandRegistry: () => {} }, BlockEvents: { placed: (id, f) => { w.placed = f } }, ItemEvents: { entityInteracted: f => (w.clicks = w.clicks || []).push(f) }
  }
  Object.assign(ctx, require('./fake_ledger.js'), { ledTakes: (p, item, n, source) => { w.booked.push([item, Number(n), source].join()) } })
  vm.createContext(ctx)
  const src = Object.assign({}, SRC)
  if (defect) { src[defect[0]] = src[defect[0]].split(defect[1]).join(defect[2]); assert(src[defect[0]] !== SRC[defect[0]], 'the defect changes something: ' + defect[1]) }
  // the soldiers as the camps really make them
  vm.runInContext(CAMPS.slice(CAMPS.indexOf('const DUNE_CAMPS')), ctx)
  vm.runInContext(src.found + '\n' + src.houses + '\nObject.assign(this, { FND, FNH, FND_POSTS, FND_MISSIONS, FNH_ASKERS, fndStage, fndState })', ctx)
  w.ctx = ctx
  w.st = () => ctx.fndState(server, KEY + '/' + house)
  w.sec = n => { for (let i = 0; i < n * 20; i++) w.tick({ server }) }
  w.go = (at, off) => w.players.forEach(p => { p.x = at.x + (off || 0); p.z = at.z; p.y = 64 })
  w.foes = () => w.ents.filter(e => e.tags.contains('dune_fnd_foe'))
  w.kill = () => w.foes().forEach(e => e.discard())
  w.heard = k => w.said.filter(t => t === k).length
  w.card = p => { w.buttons = []; ctx.fndCard(server, p || w.players[0]) }
  w.press = (cmd, p) => ctx.fndHouseDo(server, p || w.players[0], cmd.replace('/dune_found ', '').replace(' ', ''))
  w.click = (en, p) => w.clicks.forEach(f => f({ player: p || w.players[0], server, hand: 'MAIN_HAND', target: en }))
  w.home = () => w.players.forEach(p => { p.level = levelOf(ctx.FND_POSTS[house].dim) })
  w.key = KEY + '/' + house
  return w
}
const stand = w => w.players.forEach(p => { p.sneak = false })
const sneak = w => w.players.forEach(p => { p.sneak = true })
// a fight: they come, none is a camp captain, they fall
function fight(w, at, least) {
  w.go(at)
  w.sec(2)
  const n = w.foes().length
  assert(n >= least, `a fight of ${least} at least: ${n}`)
  w.foes().forEach(e => { assert(e.type !== 'minecraft:villager') })
  w.sec(4)
  assert.strictEqual(w.foes().length, n, 'nothing won while they stand')
  w.kill()
  w.sec(5)
  return n
}
const near = (w, at, lo, hi, c) => { const d = Math.hypot(at.x - (c || w.st().x.home).x, at.z - (c || w.st().x.home).z); assert(d >= lo - 1 && d <= hi + 1, `${d.toFixed(0)} blocks away, ${lo} to ${hi} wanted`) }

const PLAY = {
  harkonnen: w => {
    const a = w.players[0], n = w.players.length, s = w.st().x.s
    s.forEach(at => near(w, at, 70, 120))
    // the first two are fed, the third is broken
    ;[0, 1].forEach(i => {
      w.go(s[i]); w.sec(2)
      const crowd = w.ents.filter(e => e.type === 'minecraft:villager' && Math.hypot(e.x - s[i].x, e.z - s[i].z) < 20)
      assert.strictEqual(crowd.length, 3, 'a shift of three')
      w.click(crowd[0])
      assert(w.buttons.length === 2, 'feed or break')
      a.inv['minecraft:bread'] = 7; w.press(w.buttons[0])
      assert(!w.st().x.s[i].d, 'not with too little bread')
      a.inv['minecraft:bread'] = 9; w.press(w.buttons[0])
      assert.strictEqual(a.inv['minecraft:bread'], 1)
      assert.strictEqual(w.st().n, i + 1)
    })
    w.go(s[2]); w.sec(2)
    w.go({ x: 0, z: 0 }); w.press('break2')
    assert(!w.st().x.s[2].d, 'not from afar')
    w.go(s[2]); w.press('break2')
    assert.strictEqual(fight(w, s[2], 3), 3 + n - 1)
    w.sec(2)
    const c = w.st().x.c
    assert(c, 'the ringleader is named')
    near(w, c, 190, 240)
    w.go(c); w.sec(2)
    assert.strictEqual(w.foes().length, 3 + 1 + 2 * (n - 1) + 1, 'the broken shift joins him')
    w.foes().filter(e => e.look === 'harkonnen/mechanist' && /chief_name/.test(e.cmd)).forEach(e => e.discard())
    w.sec(4)
    assert.strictEqual(w.foes().length, 0, 'the rest run when he falls')
  },
  fremen: w => {
    const a = w.players[0], F = w.ctx.FNH, water = () => a.persistentData.getInt('dune_found_water')
    w.st().x.w.forEach(at => near(w, at, 80, 140))
    w.night = 1000
    let guard = 0
    while (!w.st().x.c && guard++ < 12) {
      w.st().x.w.forEach((at, i) => {
        if (w.st().x.c) return
        stand(w); w.go(at); w.sec(3)
        if (!guard) assert.strictEqual(water(), 0)
        sneak(w); w.sec(4)
        if (w.foes().length) { w.kill(); w.sec(4) }
        w.sec(12)
        assert(water() > 0 && water() <= F.carry, 'carries ' + water())
        stand(w)
        const had = water()
        w.go({ x: 300, z: 300 }); w.sec(25)
        assert(water() < had, 'the sun takes some')
        w.players.forEach(p => w.card(p))
        assert.strictEqual(water(), 0, 'poured')
      })
    }
    const x = w.st().x
    assert(x.c, 'the cistern after the water: ' + JSON.stringify(x))
    assert(w.heard('found.fre.patrol') >= 1, 'a patrol came')
    near(w, x.c, 190, 240)
    sneak(w)
    fight(w, x.c, 4)
    w.sec(8)
    assert(water() > 0)
    w.go({ x: 300, z: 300 }); stand(w)
    w.card()
  },
  corrino: w => {
    const F = w.ctx.FNH
    w.st().x.p.forEach(at => near(w, at, 75, 100))
    // the first try is too slow
    w.go(w.st().x.p[0]); w.sec(2)
    assert.strictEqual(w.st().x.i, 1)
    const t = w.st().x.t
    w.go({ x: 0, z: 0 }); w.sec(t + 1)
    assert.strictEqual(w.st().x.i, 0, 'too late: from the first banner')
    assert.strictEqual(w.heard('found.cor.late'), w.players.length)
    for (let i = 0; i < 5; i++) {
      if (w.st().x.r) break
      const at = w.st().x.p[w.st().x.i]
      if (i) {
        const from = w.st().x.p[w.st().x.i - 1], far = Math.hypot(at.x - from.x, at.z - from.z)
        assert(w.st().x.t >= far / 5.6, `can be run: ${far.toFixed(0)} blocks in ${w.st().x.t} s`)
      }
      w.go(at); w.sec(2)
    }
    const r = w.st().x.r
    assert(r, 'the ring is named')
    near(w, r, 55, 80)
    w.go(r); w.sec(7)
    const one = w.foes().length
    assert.strictEqual(one, w.players.length, 'one against one')
    w.go(r, F.ring + 4); w.sec(8)
    assert.strictEqual(w.foes().length, 0, 'the ring left: void')
    assert.strictEqual(w.st().x.d, 0)
    for (let i = 0; i < F.duels + 1; i++) { w.go(w.st().x.r); w.sec(7); assert(w.foes().length >= 1); w.kill(); w.sec(4) }
  },
  bene_gesserit: w => {
    w.st().x.s.forEach(at => near(w, at, 45, 80))
    const talk = () => w.st().x.s.forEach((at, i) => {
      w.go(at); w.sec(2)
      const en = w.ents.find(e => e.tags.contains('fnd_ben_' + KEY.substring(0, 8) + '_s' + i))
      assert(en, 'a sister stands there')
      w.click(en)
    })
    w.card(); assert.strictEqual(w.buttons.length, 0, 'nobody named before all four are heard')
    talk()
    w.card(); assert.strictEqual(w.buttons.length, 4)
    // what they say is enough: one liar only makes it hold
    const solve = q => [0, 1, 2, 3].filter(l => {
      const ok = [0, 1, 2, 3].filter(i => i !== l)
      return ok.every(i => q[i][1] < 0 ? ok.every(j => j === i || q[j][0] !== q[i][0]) : q[i][1] === l ? false : q[q[i][1]][0] === q[i][0] && q[q[i][1]][1] === i) && ok.every(i => ok.every(j => i === j || q[i][0] !== q[j][0] || q[i][1] === j))
    })
    for (let i = 0; i < 300; i++) { const x = w.ctx.fnhWitness(), l = solve(x.q); assert.deepStrictEqual(l, [x.liar], 'one answer only: ' + JSON.stringify(x)) }
    const liar = w.st().x.liar
    w.press('name' + (liar + 1) % 4)
    assert(!w.st().x.c && w.st().x.h.every(h => !h), 'wrong: they must be heard again')
    talk()
    w.at = false; w.press('name' + w.st().x.liar); assert(!w.st().x.c, 'only before the Reverend Mother'); w.at = true
    w.press('name' + solve(w.st().x.q)[0])
    const c = w.st().x.c
    assert(c, 'the meeting')
    near(w, c, 190, 240)
    sneak(w); w.go(c, 15); w.sec(5)
    assert(w.st().x.l >= 3 && !w.foes().length, 'heard without a fight')
    w.sec(20)
    assert(!w.st().x.seen)
    assert.strictEqual(w.foes().length, 2 + w.players.length - 1, 'fewer of them')
    w.kill(); w.sec(5); stand(w)
  },
  smugglers: w => {
    const a = w.players[0], boss = { x: 94, z: 112 }
    w.st().x.c.forEach(at => near(w, at, 80, 130))
    // the first two are taken behind the guards' backs, the third by force
    ;[0, 1].forEach(i => {
      const at = w.st().x.c[i]
      sneak(w); w.go(at, 20); w.sec(2)
      assert.strictEqual(w.ents.filter(e => e.look === 'corrino/knight').length >= 2, true, 'two guards')
      // in from the side they do not look at, as somebody would
      for (let t = 0; t < 60 && w.st().x.c[i].d !== 2; t++) {
        const yaw = w.st().x.c[i].a + w.ctx.FNH.turn, rad = yaw * Math.PI / 180, o = w.st().x.c[i]
        w.players.forEach((p, k) => { p.x = o.x + 0.5 + (k ? 30 : Math.sin(rad) * 2); p.z = o.z + 0.5 + (k ? 0 : -Math.cos(rad) * 2) })
        w.sec(1)
      }
      assert.strictEqual(w.st().x.c[i].d, 2, 'taken unseen: ' + JSON.stringify(w.st().x.c[i]))
      assert(!w.foes().length)
      if (!i) { // dropped: back to its place, not lost for good
        a.isAlive = () => false; w.sec(1); a.isAlive = () => true
        assert.strictEqual(w.st().x.c[0].d, 0)
        w.ents = w.ents.filter(e => !/^fnd_smu/.test(e.getTags().join()))
        const o = w.st().x.c[0]
        for (let t = 0; t < 60 && w.st().x.c[0].d !== 2; t++) {
          const rad = (w.st().x.c[0].a + w.ctx.FNH.turn) * Math.PI / 180
          w.players.forEach((p, k) => { p.x = o.x + 0.5 + (k ? 30 : Math.sin(rad) * 2); p.z = o.z + 0.5 + (k ? 0 : -Math.cos(rad) * 2) })
          w.sec(1)
        }
      }
      w.go(boss); w.sec(2)
      assert.strictEqual(w.st().n, i + 1, 'brought')
    })
    stand(w)
    const force = at => {
      w.go(at, 5); w.sec(18)
      assert(w.heard('found.smu.awake') >= 1 && w.foes().length >= 2, 'seen: they fight')
      w.kill(); w.sec(5); w.go(at); w.sec(5)
      w.go(boss); w.sec(2)
    }
    force(w.st().x.c[2])
    const r = w.st().x.r
    assert(r, 'the register')
    near(w, r, 190, 240)
    force(r)
  }
}

function chain(house, n, defect) {
  const w = world(['a', 'b', 'c', 'd', 'e'].slice(0, n), house, defect), { ctx, server } = w, a = w.players[0], post = ctx.FND_POSTS[house]
  w.home()
  w.players.forEach(p => ctx.fndOath(p, house))
  assert(w.heard('found.' + post.t + '.brief') === n, 'told at the oath')
  a.inv[HALL] = 1
  w.sec(1)
  assert.strictEqual(a.inv[HALL], 0, 'hall kept back')
  let stopped = false
  w.placed({ player: a, cancel: () => { stopped = true } })
  assert(stopped, 'placing refused before the title')
  ctx.fndAccept(server, a); ctx.fndBuy(server, a)
  assert.strictEqual(ctx.fndStage(w.st()), 'trust', 'nothing is skipped')
  ctx.fndErrand(server, a, 'city')
  assert.strictEqual(w.st().t, 0, 'somebody else\'s request does not count')
  assert(ctx.fndWants(server, a, post.kind), 'they ask')
  for (let i = 0; i < 6; i++) ctx.fndErrand(server, w.players[i % n], post.kind)
  assert.strictEqual(w.st().t, ctx.FND.trust)
  w.card(); assert.strictEqual(w.buttons.join(), '/dune_found accept')
  ctx.fndAccept(server, a)
  assert.strictEqual(ctx.fndStage(w.st()), 'work')
  w.card()
  PLAY[house](w)
  assert.strictEqual(ctx.fndStage(w.st()), 'buy', house + ' ends: ' + JSON.stringify(w.st()))
  const mine = e => e.getTags().some(t => t.indexOf('fnd_' + post.t + '_') === 0)
  w.go({ x: 100, z: 100 }); w.sec(3)
  assert.strictEqual(w.foes().filter(mine).length, 0, 'no soldier is left')
  const left = Object.keys(w.marks).filter(k => !/well/.test(k))
  assert.strictEqual(left.length, 0, 'blocks left behind: ' + left.map(k => w.marks[k]))
  a.inv['dune:solari'] = ctx.FND.price - 1; ctx.fndBuy(server, a)
  assert(!w.st().r, 'not without the price')
  a.inv['dune:solari'] = ctx.FND.price + 5; ctx.fndBuy(server, a)
  assert.strictEqual(a.inv['dune:solari'], 5)
  assert.deepStrictEqual(w.booked.filter(x => /solari/.test(x)), [`dune:solari,${ctx.FND.price},found`], 'the price is booked once in the ledger')
  assert.strictEqual(a.inv[HALL], 2, 'the hall of the title and the one kept back')
  assert.strictEqual(a.inv[TOOL], 1)
  w.sec(2)
  assert(w.players.every(p => p.persistentData.getBoolean('dune_found_done')), 'the right for the whole team')
  stopped = false
  w.placed({ player: a, cancel: () => { stopped = true } })
  assert(!stopped, 'free afterwards')
  return w
}
const HOUSES = Object.keys(PLAY)
HOUSES.forEach(h => { chain(h, 1); chain(h, 5) })

// the people who ask: four at each port, in the dress of the place, none added twice; what they sell costs something
HOUSES.filter(h => h !== 'fremen').forEach(h => {
  const w = world(['a'], h), post = w.ctx.FND_POSTS[h], port = { x: 100, y: 63, z: 100 }
  const many = () => w.ents.filter(e => e.tags.contains('dune_ask_' + post.kind)).length
  w.ctx.fndFolk(w.server, post.port, port); assert.strictEqual(many(), 4)
  w.ctx.fndFolk(w.server, post.port, port); assert.strictEqual(many(), 4)
  w.ents.pop(); w.ctx.fndFolk(w.server, post.port, port); assert.strictEqual(many(), 4, 'the missing one is back')
})
{
  const w = world(['a'], 'fremen')
  w.home(); w.ctx.fndOath(w.players[0], 'fremen'); w.go({ x: 300, z: 300 }); w.ctx.errSpot = (lv, from) => ({ x: from.x + 4 * (++w.n % 5), y: 64, z: from.z + 4 * (w.n % 7) })
  w.sec(20)
  assert.strictEqual(w.ents.filter(e => e.tags.contains('dune_npc_fnd_water')).length, 1, 'the water-master')
  assert.strictEqual(w.ents.filter(e => e.tags.contains('dune_ask_fremen')).length, 4)
  w.sec(40)
  assert.strictEqual(w.ents.length, 5, 'set once')
}
// no ground for a soldier anywhere: never a dead end
{
  const w = world(['a'], 'harkonnen')
  w.home(); w.ctx.fndOath(w.players[0], 'harkonnen')
  for (let i = 0; i < 4; i++) w.ctx.fndErrand(w.server, w.players[0], 'worker')
  w.ctx.fndAccept(w.server, w.players[0])
  w.noSpot = true
  w.st().x.s.forEach((at, i) => { w.go(at); w.sec(2); w.press('break' + i); w.sec(15) })
  assert(w.st().x.c, 'goes on')
  w.go(w.st().x.c); w.sec(15)
  assert.strictEqual(w.ctx.fndStage(w.st()), 'buy')
}
// a House that is left, or the lot closed: nobody is held up; a team with the title of another House founds
{
  const w = world(['a', 'b'], 'corrino'), [a, b] = w.players
  w.home(); w.players.forEach(p => w.ctx.fndOath(p, 'corrino')); a.inv[HALL] = 1; w.sec(1)
  w.ctx.getFaction = p => p === a ? 'atreides' : 'corrino'
  w.sec(2)
  assert.strictEqual(a.inv[HALL], 1, 'handed back to who left the House')
  w.ctx.fndSave(w.server, KEY, Object.assign(w.ctx.fndState(w.server, KEY), { r: 1, won: [a.uuid] }))
  let stop = false
  w.placed({ player: b, cancel: () => { stop = true } })
  assert(!stop, 'the title of one House is the right of the team')
}

// bad ground: another place close by, said once; bad ground all around: where it is, and nothing said
function ground(wide, defect) {
  const w = world(['a'], 'harkonnen', defect), at = { x: 200, z: 0 }
  w.home(); w.ctx.fndOath(w.players[0], 'harkonnen')
  const level = w.players[0].level
  level.getBlock = (x, y, z) => ({ id: Math.hypot(x - 200, z) <= wide ? 'minecraft:water' : 'minecraft:stone' })
  let stands = false
  for (let i = 0; i < 6 && !stands; i++) { w.go(at); stands = w.ctx.fnhSettle(w.server, w.st(), at, w.players, { key: 'x' }) }
  assert(stands, 'the place stands in the end')
  const told = w.heard('found.g.moved'), far = Math.hypot(at.x - 200, at.z)
  if (wide < 100) assert(told === 1 && far > wide && far <= 60, `moved once to good ground close by: ${told} times, ${Math.round(far)} blocks`)
  else assert(told === 0 && far <= 16, `nowhere better: it stays, ${told} times, ${Math.round(far)} blocks`)
}
for (let i = 0; i < 20; i++) { ground(24); ground(500) }
;[['at.x = g.x\n      at.z = g.z\n      fndTell', 'fndTell'], ["fndTell(team, TR('found.g.moved').color('gold'))", '']].forEach(d => {
  const was = SRC.houses, nl = s => was.indexOf('\r\n') >= 0 ? s.replace(/\n/g, '\r\n') : s
  let seen = ''
  try { ground(24, ['houses', nl(d[0]), d[1]]) } catch (err) { seen = String(err.message) }
  assert(/moved once|stands in the end/.test(seen), 'a broken rule is not seen: ' + d[0] + ' ' + seen)
})

// the same rules broken on purpose
const DEFECTS = [
  ['harkonnen', 'houses', "if (dvCount(p, 'minecraft:bread') < FNH.feed)", 'if (false)'],
  ['harkonnen', 'houses', 'n: 3 + x.b + 2 * more', 'n: 3 + 2 * more'],
  ['harkonnen', 'houses', 'if (band.chief && !chief.length && foes.length', 'if (false'],
  ['harkonnen', 'houses', ".replace('\"harkonnen_capitaine\",', '')", ''],
  ['harkonnen', 'houses', 'home, 70, 120', 'home, 300, 400'],
  ['fremen', 'houses', 'fnhSetWater(p, fnhWater(p) - 1);', ''],
  ['fremen', 'houses', 'x.w.forEach(a => fnhUnmark(s, st, a))', ''],
  ['fremen', 'houses', 'fnhUnmark(s, st, x.c); ', ''],
  ['fremen', 'houses', 'if (at.w.won || at.h >= FNH.well && !at.w.o) return', 'return'],
  ['corrino', 'houses', "if (x.t <= 0)", 'if (false)'],
  ['corrino', 'houses', '/ 4) + FNH.margin', '/ 40)'],
  ['corrino', 'houses', '++x.v > 5', 'false'],
  ['corrino', 'houses', "fnhUnmark(s, st, x.r); ", ''],
  ['bene_gesserit', 'houses', 'q[who[3]] = [room[0], ', 'q[who[3]] = [room[2], '],
  ['bene_gesserit', 'houses', 'Object.assign(x, fnhWitness())', ''],
  ['bene_gesserit', 'houses', 'if (!fndAtOfficer(p))', 'if (false)'],
  ['bene_gesserit', 'houses', '!p.isCrouching() || fnhFar(p, x.c)', 'fnhFar(p, x.c) > 0 || fnhFar(p, x.c)'],
  ['smugglers', 'houses', 'off <= FNH.cone', 'true'],
  ['smugglers', 'houses', "at.d = at.w.won ? 1 : 0", "at.d = 3"],
  ['smugglers', 'houses', 'x: x.home.x - 6, z: x.home.z + 12', 'x: x.home.x - 60, z: x.home.z + 12'],
  ['smugglers', 'found', "FND_POSTS[f].kind != kind ||", ''],
  ['corrino', 'found', "dvCount(p, 'dune:solari') < FND.price", 'false'],
  ['fremen', 'found', "ledTakes(p, 'dune:solari', FND.price, 'found')", ''],
  ['harkonnen', 'found', "st.m ? (st.t >= FND.trust ? 'offer' : 'trust') : st.a", "st.m ? 'offer' : st.a"]
]
DEFECTS.forEach(d => {
  let seen = ''
  for (let i = 0; i < 3 && !seen; i++) try { chain(d[0], 1, d.slice(1)) } catch (err) { seen = String(err.message).split('\n')[0] }
  assert(seen, 'a broken rule is not seen: ' + d.join(' | '))
  assert(!/the defect changes/.test(seen), seen)
  if (process.env.SHOW) console.log(d[0], d[2].slice(0, 50), '->', seen.slice(0, 110))
})
console.log(`found, Houses: ${HOUSES.length} missions alone and with five, ${DEFECTS.length + 2} defects seen`)
