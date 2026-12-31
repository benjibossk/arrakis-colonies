// Giedi Prime made again (addition 7): the rules, then the five districts played on a false server,
// then defects put back one by one to see that the checks notice them: node tools/test_giedi.js
const assert = require('assert'), vm = require('vm')
const { makeWorld, boot, player, seconds, restart, read, GROUND } = require('./fake_game.js')
const FILES = ['dune_giedi.js', 'dune_giedi_engine.js']   // the game loads them in this order (file names)
const NAMES = ['GDI', 'GDI_ORDER', 'GDI_DISTRICTS', 'GDI_GROUPS', 'GDI_TARGETS', 'GDI_DEALS', 'GDI_SAPLINGS', 'GDI_GROUND_BLOCK', 'gdiSurvey', 'gdiSolve', 'gdiMachine', 'gdiShortest',
  'gdiTurn', 'gdiControls', 'gdiPlanting', 'gdiPermutations', 'gdiHolds', 'gdiLayout', 'gdiForest', 'gdiCut', 'gdiNeeds', 'gdiGuards', 'gdiForests', 'gdiLoad', 'gdiRefuse', 'gdiVeterans', 'gdiPlantLeft', 'gdiShelter', 'gdiSave', 'gdiClean']

// ---------- the rules ----------
function rules() {
  const box = vm.createContext({})
  vm.runInContext(read('dune_giedi_engine.js') + `;this.g = { ${NAMES.slice(0, -7).concat(['gdiForests']).join(', ')} }`, box)
  const g = box.g
  let slow = 0
  g.GDI_ORDER.forEach(key => {
    const d = g.GDI_DISTRICTS[key]
    for (let seed = 1; seed <= 25; seed++) {
      let at = Date.now()
      const q = g.gdiSurvey(d.rule, seed * 977)
      assert.ok(q, key + ': no survey for seed ' + seed)
      const found = g.gdiSolve(d.rule, q.clues)
      assert.strictEqual(found.length, 1, key + ': the survey has one answer')
      assert.strictEqual(String(found[0]), String(q.answer))
      const m = g.gdiMachine(d.machine, seed * 31)
      slow = Math.max(slow, Date.now() - at)
      const short = g.gdiShortest(m)
      assert.ok(short >= { boiler: 9, locks: 5, tanks: 8, shunt: 12, order: 6 }[d.machine], `${key}: ${d.machine} too short (${short})`)
      if (d.machine == 'locks' || d.machine == 'tanks') assert.ok(short <= m.most, key + ': not enough pulls allowed')
      if (d.machine == 'order') assert.strictEqual(g.gdiPermutations(6).filter(o => m.clues.every(c => g.gdiHolds(c, o))).length, 1)
    }
    // nothing of a district stands on another thing of it, and all of it is inside the 64 x 64
    const L = g.gdiLayout(key), used = {}
    const take = (x, z, what) => {
      assert.ok(Math.abs(x) <= g.GDI.radius && Math.abs(z) <= g.GDI.radius, `${key}: ${what} outside`)
      assert.ok(!used[x + ',' + z], `${key}: ${what} on ${used[x + ',' + z]}`)
      used[x + ',' + z] = what
    }
    L.posts.forEach(a => take(a[0], a[1], 'post'))
    take(L.papers[0], L.papers[1], 'papers'); take(L.workers[0], L.workers[1], 'workers'); take(L.heart[0], L.heart[1], 'heart')
    ;['controls', 'cells', 'scrap', 'rail'].forEach(k => L[k].forEach(a => take(a[0], a[1], k)))
    L.patches.forEach(a => { take(a.x, a.z, 'bed'); take(a.x - 1, a.z, 'ground') })
    L.basins.forEach(a => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) take(a[0] + i, a[1] + j, 'basin') })
    L.plots.forEach(a => { for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) take(a[0] + i, a[1] + j, 'plot') })
    assert.strictEqual(L.cells.length, d.oil)
    assert.strictEqual(L.patches.length, d.trees)
    assert.strictEqual(L.scrap.length, d.scrap)
    const forest = g.gdiForest(key, 5)
    assert.ok(forest.length >= 20, key + ': the forest has ' + forest.length + ' trees')
    forest.forEach(t => assert.ok(!used[t[0] + ',' + t[1]], key + ': a tree on ' + used[t[0] + ',' + t[1]]))
  })
  g.GDI_DEALS.forEach(deal => assert.ok(g.gdiShortest({ kind: 'shunt', s: { line: deal.slice(), a: [], b: [], out: 0 }, pulls: 0 }) >= 12, 'deal ' + deal))
  for (let seed = 1; seed <= 40; seed++) {
    const p = g.gdiPlanting(seed)
    assert.strictEqual(g.gdiPermutations(4).filter(m => p.clues.every(c => m[c.g] != c.s)).length, 1, 'one planting')
  }
  assert.ok(!g.gdiCut('reserve', 0) && g.gdiCut('oil', 0))
  assert.ok(g.gdiNeeds('freed', 4, 'apart')[0][1] > g.gdiNeeds('freed', 1, 'apart')[0][1])
  assert.ok(g.gdiNeeds('freed', 1, 'heart')[0][1] > g.gdiNeeds('freed', 1, 'apart')[0][1])
  return slow
}

// ---------- the game ----------
const OPS = (() => {
  const code = read('dune_ops.js').replace(/\r/g, '')
  const line = n => { const m = new RegExp('^const ' + n + ' = .*$', 'm').exec(code); assert(m, n); return m[0] }
  const fn = n => { const m = new RegExp('^function ' + n + '\\([\\s\\S]*?\\n}\\n', 'm').exec(code); assert(m, n); return m[0] }
  return ['opsCmd', 'opsLoaded', 'opsHigh', 'OPS_SHARE'].map(line).concat(['opsSoldiers', 'opsRoom'].map(fn),
    "const opsBlockId = (s, dim, x, y, z) => String(s.getLevel(dim).getBlock(x, y, z).id)").join('\n')
})()
const GIEDI = 'dune:giedi_prime'

function play(defect, districts) {
  const w = makeWorld(7)
  w.soil = () => 'minecraft:sand'
  w.day = 3; w.era = 2
  const deeds = [], won = {}, sparks = []
  let api, g, s
  const more = () => ({ FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, eraLoad: () => ({ era: w.era }), eraWon: (sv, h) => !!won[h], eraDeed: (sv, id) => deeds.push(id), routesPay: (p, n) => { p.money = (p.money || 0) + n },
    crsTowns: () => [], crsFree: () => !w.claimed, attribut: (id, v) => `{id:"${id}",base:${v}d}` })
  const load = () => {
    g = api.g; s = api.s
    vm.runInContext(OPS, api.ctx)
    s.overworld = () => ({ time: w.tick, dayTime: () => w.day * 24000 })
    if (defect) vm.runInContext(defect, api.ctx)
    // the buttons a player is given, and the sparks
    const pick = api.ctx.dvPick, sent = s.runCommandSilent
    api.ctx.dvPick = (sv, p, list) => { p.picks = (p.picks || []).concat(list.map(c => c[1])); return pick(sv, p, list) }
    s.runCommandSilent = c => { const m = /particle minecraft:end_rod (\S+) (\S+) (\S+)/.exec(c); if (m) sparks.push([+m[1], +m[2], +m[3]]); return sent(c) }
  }
  api = boot(w, FILES, NAMES, more()); load()
  const roots = {}
  const commands = () => {
    const node = n => ({ n, kids: {}, run: null, need: null, then(k) { this.kids[k.n] = k; return this }, executes(f) { this.run = f; return this }, requires(f) { this.need = f; return this } })
    api.fire('ServerEvents.commandRegistry', { commands: { literal: node }, register: r => { roots[r.n] = r } })
  }
  commands()
  const person = (name, x, z) => {
    const p = player(w, name, x, z)
    p.server = s; p.world = GIEDI; p.op = false; p.sneak = false
    p.level = { dimension: { toString: () => p.world } }
    p.isCrouching = () => p.sneak
    return p
  }
  const run = (n = 1) => seconds(w, api, n)
  const cmd = (p, text) => {
    let at = roots.dune_giedi
    for (const word of text.split(' ').filter(Boolean)) {
      at = at.kids[word]
      assert.ok(at, 'no command ' + text)
      if (at.need && !at.need({ hasPermission: () => p.op })) return false
    }
    p.told.length = 0
    at.run({ source: { player: p } })
    run()
    return true
  }
  const D = key => g.gdiLoad(s).d[key]
  const k3 = (x, y, z) => x + ',' + y + ',' + z
  const marks = (key, what, i) => D(key).marks.filter(m => m[4] == what && (i === undefined || m[5] == i))
  const click = (p, m, breaking) => {
    let stopped = false
    const e = { player: p, server: s, block: { x: m[0], y: m[1], z: m[2] }, hand: 'MAIN_HAND', level: p.level, cancel: () => { stopped = true } }
    api.fire(breaking ? 'BlockEvents.broken' : 'BlockEvents.rightClicked', e)
    if (breaking && !stopped) delete w.blocks[k3(m[0], m[1], m[2])]
    return stopped
  }
  const go = (p, x, z) => { p.x = x; p.z = z }
  const put = (x, y, z, id) => { w.blocks[k3(x, y, z)] = { id, box: null } }
  const foes = () => w.entities.filter(e => e.alive && e.tags.contains('gdi'))
  const clearFoes = () => foes().forEach(e => e.discard())

  const a = person('paul', 0, 0), b = person('chani', 2, 0)
  const path = m => {
    // breadth first over the pulls that break nothing
    if (m.kind == 'order') return m.order.slice(m.s)
    const seen = { [JSON.stringify(m.s)]: 1 }
    let row = [[m, []]]
    while (row.length) {
      const next = []
      for (const [state, way] of row) for (let k = 0; k < g.gdiControls(m.kind); k++) {
        const t = g.gdiTurn(state, k)
        if (t.fault || t.none) continue
        if (t.done) return way.concat(k)
        const key = JSON.stringify(t.m.s)
        if (!seen[key]) { seen[key] = 1; next.push([t.m, way.concat(k)]) }
      }
      row = next
    }
    assert.fail('no way through ' + m.kind)
  }

  // closed until an operator opens it
  cmd(a, 'survey foundry')
  assert.ok(a.told.indexOf('gdi.no.closed') >= 0 && !D('foundry'), 'closed by default')
  assert.strictEqual(cmd(a, 'on'), false, 'only an operator opens it')
  a.op = true; cmd(a, 'on'); a.op = false

  const pulled = {}
  districts.forEach((key, n) => {
    const cx = 1000 + n * 400, cz = 1000, d = g.GDI_DISTRICTS[key]
    go(a, cx, cz); go(b, cx + 2, cz)
    if (n == 0) {
      w.era = 1; cmd(a, 'survey ' + key); assert.ok(a.told.indexOf('gdi.no.era') >= 0); w.era = 2
      a.world = 'minecraft:overworld'; cmd(a, 'survey ' + key); assert.ok(a.told.indexOf('gdi.no.world') >= 0); a.world = GIEDI
      w.claimed = true; cmd(a, 'survey ' + key); assert.ok(a.told.indexOf('gdi.no.claimed') >= 0 && !D(key)); w.claimed = false
      put(cx, GROUND - 1, cz, 'minecraft:oak_planks')
      cmd(a, 'survey ' + key); assert.ok(a.told.indexOf('gdi.no.built') >= 0 && !D(key), 'not on what somebody built')
      // the plains of Giedi Prime are concrete powder: natural ground
      put(cx, GROUND - 1, cz, 'minecraft:gray_concrete_powder')
      assert.strictEqual(g.gdiRefuse(s, g.gdiLoad(s), key, GIEDI, cx, cz), null, 'on the powder of the plains')
      delete w.blocks[k3(cx, GROUND - 1, cz)]
      // the scenery of the plains is no building, unless there is a lot of it; two rocks do not make a hill, three do
      const why = () => g.gdiRefuse(s, g.gdiLoad(s), key, GIEDI, cx, cz)
      const spots = [[-28, -28], [-14, 0], [0, 14], [28, 28]]
      spots.forEach((p, i) => {
        put(cx + p[0], GROUND - 1, cz + p[1], ['minecraft:acacia_log', 'minecraft:coal_block', 'minecraft:polished_blackstone_bricks', 'minecraft:black_concrete'][i])
        assert.strictEqual(why(), i < 3 ? null : 'built', (i + 1) + ' pieces of scenery')
      })
      spots.forEach(p => delete w.blocks[k3(cx + p[0], GROUND - 1, cz + p[1])])
      spots.slice(0, 3).forEach((p, i) => {
        for (let y = 0; y < 12; y++) put(cx + p[0], GROUND + y, cz + p[1], 'minecraft:basalt')
        assert.strictEqual(why(), i < 2 ? null : 'uneven', (i + 1) + ' high rocks')
      })
      spots.slice(0, 3).forEach(p => { for (let y = 0; y < 12; y++) delete w.blocks[k3(cx + p[0], GROUND + y, cz + p[1])] })
    }
    // a dead tree stands where a post, the papers and a control go: they are put beside it, on the ground
    const L = g.gdiLayout(key), trunks = [L.posts[0], L.papers, L.controls[0]]
    if (n == 0) trunks.forEach(c => { for (let y = 0; y < 5; y++) put(cx + c[0], GROUND + y, cz + c[1], 'minecraft:acacia_log') })
    const grounded = (what, i, c) => {
      const m = marks(key, what, i)
      assert.ok(m.length, key + ': ' + what + ' placed')
      assert.strictEqual(Math.min.apply(null, m.map(q => q[1])), GROUND, what + ' stands on the ground, not on a dead tree')
      assert.ok(Math.hypot(m[0][0] - cx - c[0], m[0][2] - cz - c[1]) < 6 && m.every(q => q[0] == m[0][0] && q[2] == m[0][2]), what + ' in one piece, beside the tree')
    }
    cmd(a, 'survey ' + key)
    assert.ok(D(key), key + ' marked')
    run(5)
    if (n == 0) { grounded('post', 0, L.posts[0]); grounded('papers', 0, L.papers) }
    assert.strictEqual(marks(key, 'post').length, 20, key + ': eight posts, four with a lamp')
    assert.ok(marks(key, 'papers').length && marks(key, 'workers').length)

    // step 1
    click(a, marks(key, 'papers')[0])
    click(b, marks(key, 'workers')[0])
    assert.ok(a.told.indexOf('gdi.num') >= 0 || a.told.indexOf('gdi.clue.is') >= 0, 'the papers say something')
    assert.ok(click(a, marks(key, 'post')[0], true), 'a post cannot be broken')
    if (n == 0) {
      // a post gives the names to choose from, and its district becomes the one the answers are about
      const st = g.gdiLoad(s); st.active = ''; g.gdiSave(s, st)
      a.picks = []; click(a, marks(key, 'post', 3)[0])
      assert.strictEqual(a.picks.join(), g.GDI_TARGETS.map(t => '/dune_giedi name ' + t).join(), 'the post gives its buttons')
      assert.strictEqual(g.gdiLoad(s).active, key, 'the block used says which district')
      // an explosion took a post and the papers: they come back
      const gone = [marks(key, 'post', 5)[0], marks(key, 'papers')[0]]
      gone.forEach(m => delete w.blocks[k3(m[0], m[1], m[2])]); run(6)
      gone.forEach(m => assert.ok(w.blocks[k3(m[0], m[1], m[2])], 'what a blast took is put back: ' + m[4]))
    }
    const nearPost = (p, i) => { const m = marks(key, 'post', i)[0]; go(p, m[0] + 0.5, m[2] + 1.5) }
    if (n == 0) {
      const before = JSON.stringify(D(key).survey)
      nearPost(a, (D(key).survey.answer[0] + 1) % 8)
      cmd(a, 'name pump')
      assert.ok(a.told.indexOf('gdi.wrong') >= 0)
      assert.notStrictEqual(JSON.stringify(D(key).survey), before, 'a wrong name draws the sources again')
    }
    g.GDI_TARGETS.forEach((t, i) => { nearPost(a, D(key).survey.answer[i]); cmd(a, 'name ' + t) })
    assert.strictEqual(D(key).step, 'hold', key + ': the three places found')

    // step 2: the first cut decides, a post holds while its guards live
    const order = [d.first].concat(g.GDI_TARGETS.filter(t => t != d.first))
    order.forEach(t => {
      const i = g.GDI_TARGETS.indexOf(t), post = D(key).survey.answer[i]
      nearPost(a, post); nearPost(b, post); run(3)
      const mine = foes().filter(e => e.tags.contains('gdi_t' + key + i))
      assert.ok(mine.length, key + ': guards at the ' + t)
      assert.ok(foes().length <= g.GDI.most)
      click(a, marks(key, 'post', post)[0])
      assert.ok(!D(key).hold.cut[i], key + ': a guarded post holds')
      mine.forEach(e => e.discard())
      click(a, marks(key, 'post', post)[0])
      assert.ok(D(key).step != 'hold' || D(key).hold.cut[i], key + ': cut once clear')
    })
    assert.strictEqual(D(key).step, 'apart')
    clearFoes()

    // step 3: the machine, then the scrap, then the choice
    go(a, cx, cz); go(b, cx + 2, cz); run(3)
    assert.strictEqual(marks(key, 'control').length, g.gdiControls(d.machine))
    if (n == 0) grounded('control', 0, L.controls[0])
    assert.ok(click(a, marks(key, 'scrap', 0)[0], true), 'the scrap holds while the machine runs')
    cmd(a, 'choose apart'); assert.ok(!D(key).choice)
    a.sneak = true; click(a, marks(key, 'control', 0)[0]); a.sneak = false
    assert.strictEqual(D(key).machine.pulls, 0, 'sneaking reads a control without pulling it')
    const way = path(D(key).machine)
    pulled[key] = way.length
    way.forEach(k => click(a, marks(key, 'control', k)[0]))
    assert.ok(D(key).machine.done, key + ': the machine stands still')
    b.picks = []
    marks(key, 'scrap').forEach(m => click(b, m, true))
    if (n == 0) assert.strictEqual(b.picks.join(), '/dune_giedi choose apart,/dune_giedi choose heart', 'the last piece gives the choice')
    assert.strictEqual(D(key).scrap, 0)
    const heart = n == 1
    cmd(a, 'choose ' + (heart ? 'heart' : 'apart'))
    assert.strictEqual(D(key).step, 'plant')
    run(4)

    // step 4: read from the blocks
    let left = g.gdiPlantLeft(s, D(key))
    assert.strictEqual(left.oil, d.oil)
    assert.strictEqual(left.water, 4)
    marks(key, 'oil').forEach(m => { assert.ok(!click(a, m, true), 'oil comes out'); put(m[0], m[1], m[2], 'minecraft:dirt') })
    const asked = heart ? Math.ceil(d.trees / 2) : d.trees
    assert.strictEqual(marks(key, 'bed').length, asked)
    L.patches.slice(0, asked).forEach(t => put(cx + t.x, GROUND + 1, cz + t.z, 'minecraft:' + g.GDI_SAPLINGS[D(key).planting.map[t.g]] + '_sapling'))
    run(6)
    assert.strictEqual(D(key).step, 'plant', 'not without water')
    sparks.length = 0; run(6)
    if (n == 0) L.basins.forEach(c => assert.ok(sparks.some(q => Math.floor(q[0]) == cx + c[0] && Math.floor(q[2]) == cz + c[1]), 'sparks over a dry basin'))
    // a dead tree on one side of a basin reads far too high: the other sides still find the water
    { let st = g.gdiLoad(s); st.d[key].base[(L.basins[1][0] + 1) + ',' + L.basins[1][1]] = GROUND + 8; g.gdiSave(s, st) }
    // the ground is not flat: a basin lies lower or higher than its rim
    L.basins.forEach((c, i) => put(cx + c[0], GROUND + [0, -2, 1, -3][i], cz + c[1], 'minecraft:water'))
    run(6)
    assert.strictEqual(D(key).step, 'settle', key + ': planted')

    // step 5: a roof, beds, a door, walls and the goods
    const groups = n % 2 ? ['caladan', 'overseers'] : ['freed']
    cmd(a, 'settle ' + groups.join(' '))
    run(4)
    groups.forEach((group, i) => {
      const c = L.plots[i], x = cx + c[0], z = cz + c[1], need = g.GDI_GROUPS[group].beds
      const bin = w.blocks[k3(x, GROUND, z)]
      assert.ok(bin && bin.box, 'a barrel on each plot')
      g.gdiNeeds(group, D(key).n, D(key).choice).forEach((q, j) => { bin.box.slots[j] = { id: q[0], n: q[1] + 3 } })
    })
    run(6)
    assert.strictEqual(D(key).step, 'settle', 'goods alone house nobody')
    groups.forEach((group, i) => {
      const c = L.plots[i], x = cx + c[0], z = cz + c[1], need = g.GDI_GROUPS[group].beds
      for (let j = 1; j < 9; j++) for (let h = 0; h < 3; h++) { put(x + j, GROUND + h, z, 'minecraft:bricks'); put(x + j, GROUND + h, z + 8, 'minecraft:bricks') }
      for (let j = 0; j < need * 2; j++) { put(x + 1 + j % 7, GROUND, z + 2 + Math.floor(j / 7), 'minecraft:red_bed'); put(x + 1 + j % 7, GROUND + 3, z + 2 + Math.floor(j / 7), 'minecraft:bricks') }
      ;[0, 1].forEach(h => { put(x + 4, GROUND + h, z + 6, 'minecraft:oak_door'); put(x + 6, GROUND + h, z + 6, 'minecraft:oak_door') })
    })
    run(6)
    assert.strictEqual(D(key).step, 'done', key + ': settled')
    groups.forEach((group, i) => {
      const bin = w.blocks[k3(cx + L.plots[i][0], GROUND, cz + L.plots[i][1])]
      assert.strictEqual(bin.box.slots[0].n, 3, 'what was asked is taken, the rest stays')
    })
    assert.strictEqual(a.money, 150 * (n + 1), 'paid once a district')
    run(4)
    assert.ok(marks(key, 'rail').length > 20, 'the line is laid')
    if (heart) {
      const h = marks(key, 'heart')[0], had = a.items['minecraft:iron_ingot'] || 0
      click(a, h); click(a, h)
      assert.strictEqual((a.items['minecraft:iron_ingot'] || 0) - had, 8, 'the heart gives once a day')
      w.day++; run(30)
      assert.strictEqual(marks(key, 'tree').length + marks(key, 'grass').length, 0, 'no forest round a kept heart')
    }
  })

  // the forest grows day by day, each stage taking the place of the one before
  const green = districts.filter((k, i) => i != 1)
  const stand = key => { go(a, D(key).x, D(key).z); go(b, D(key).x, D(key).z) }
  const leaves = key => marks(key, 'tree').length
  const sizes = []
  if (green.length) {
    const key = green[0]
    stand(key); w.day = D(key).day; run(120)
    sizes.push(marks(key, 'grass').length)
    assert.ok(sizes[0] > 15 && !leaves(key), 'first grass')
    w.day++; run(400); sizes.push(leaves(key))
    assert.strictEqual(marks(key, 'grass').length, 0, 'the grass makes way')
    w.day++; run(900); sizes.push(leaves(key))
    assert.ok(sizes[2] > sizes[1] * 2, 'grown trees after young ones: ' + sizes)
  }
  return { w, g: () => g, s: () => s, a, b, D, marks, run, cmd, stand, leaves, green, deeds, won, pulled, put, person, foes, click, reboot: () => { api = restart(w, FILES, NAMES, more()); load(); commands(); w.players.forEach(p => { p.server = s }) } }
}

function whole() {
  const t = play('', ['foundry', 'quarters', 'oil', 'yard', 'reserve'])
  assert.deepStrictEqual(t.deeds, ['giedi', 'giedi', 'giedi', 'giedi', 'giedi'])
  t.cmd(t.a, 'call newshore')
  assert.strictEqual(t.D('reserve').name, 'newshore')
  // era 5: one tree in three falls, and two forests send veterans
  assert.ok(!t.g().gdiVeterans(t.s()))
  const key = t.green[0], before = t.leaves(key)
  t.w.era = 5; t.stand(key); t.run(60)
  assert.ok(t.leaves(key) < before * 0.8 && t.leaves(key) > before * 0.4, `famine: ${before} -> ${t.leaves(key)}`)
  assert.ok(t.g().gdiVeterans(t.s()), 'four forests send veterans')
  // a restart keeps all
  t.reboot(); t.run(3)
  assert.strictEqual(t.D('foundry').step, 'done')
  // reset gives the ground back; what players put there stays, and nothing in a barrel is lost
  const spot = t.D('foundry'), bin = [spot.x - 28, GROUND, spot.z + 20].join(',')
  assert.ok(t.w.blocks[bin].box.slots[0])
  t.a.op = true; t.cmd(t.a, 'reset')
  const d0 = { x: spot.x, z: spot.z }
  for (let i = 0; i < 5; i++) { t.a.x = 1000 + i * 400; t.a.z = 1000; t.b.x = t.a.x; t.b.z = 1000; t.run(600) }
  const rest = Object.keys(t.w.blocks).map(k => t.w.blocks[k].id).filter(id => /blackstone_wall|lantern|lectern|campfire|concrete|copper|barrel|rail|oak_leaves|oak_log|moss_carpet|stone_bricks|magma|clay|moss_block|gravel|sandstone/.test(id))
  assert.strictEqual(rest.length, 0, 'left after reset: ' + rest.slice(0, 5))
  assert.ok(t.w.entities.some(e => e.type == 'minecraft:item'), 'the barrel drops what it held')
  assert.ok(Object.keys(t.w.blocks).some(k => t.w.blocks[k].id == 'minecraft:bricks'), 'the houses stay')
  assert.deepStrictEqual(t.w.bad, [])
  return t.pulled
}

// the harkonnen won the war; a failed machine; the guards of an earlier session
function other() {
  const t = play('', [])
  t.won.harkonnen = true
  const a = t.a
  a.x = 5000; a.z = 5000; t.b.x = 9000
  t.cmd(a, 'survey foundry'); t.run(5)
  const g = t.g(), L = g.gdiLayout('foundry')
  const near = i => { a.x = 5000 + L.posts[i][0] + 0.5; a.z = 5000 + L.posts[i][1] + 1.5 }
  g.GDI_TARGETS.forEach((n, i) => { near(t.D('foundry').survey.answer[i]); t.cmd(a, 'name ' + n) })
  near(t.D('foundry').survey.answer[0]); t.run(3)
  assert.strictEqual(t.foes().length, 0, 'no guards before the side is taken')
  t.click(a, t.marks('foundry', 'post', t.D('foundry').survey.answer[0])[0])
  assert.ok(a.told.indexOf('gdi.no.side') >= 0)
  t.cmd(a, 'side owners'); t.run(3)
  assert.ok(t.foes().length && t.foes().every(e => /brigand/.test(e.type)), 'with the owners, the slaves fight')
  const had = t.foes().length
  t.reboot(); t.run(1)
  assert.ok(t.foes().length <= had && t.foes().every(e => e.tags.contains('gdi')), 'old guards are not doubled')
  const now = t.foes().length
  t.run(5)
  assert.strictEqual(t.foes().length, now)
  // a wrong first cut calls the captain
  const posts = t.D('foundry').survey.answer
  ;[1, 2, 0].forEach(i => { near(posts[i]); t.run(3); t.foes().filter(e => e.tags.contains('gdi_tfoundry' + i)).forEach(e => e.discard()); t.click(a, t.marks('foundry', 'post', posts[i])[0]) })
  assert.strictEqual(t.D('foundry').step, 'apart')
  a.x = 5000; a.z = 5000; t.run(3)
  const kind = t.D('foundry').machine
  let k = 0
  while (!t.g().gdiTurn(kind, k).fault) k++
  t.click(a, t.marks('foundry', 'control', k)[0]); t.run(3)
  assert.ok(t.marks('foundry', 'harm').length, 'a wrong valve burns the ground')
  assert.strictEqual(t.D('foundry').machine.pulls, 0, 'and the machine starts again')
  // many blocks far from everybody wait, and do not hold back the ones close by
  const loaded = t.w.loaded, trash = []
  for (let i = 0; i < 500; i++) trash.push([GIEDI, -9000 - i, 90, 0, 'minecraft:oak_log'])
  trash.push([GIEDI, 5000, 64, 5000, 'minecraft:rail'])
  t.w.loaded = x => x > 0
  const st = { trash: trash }
  t.g().gdiClean(t.s(), st)
  assert.strictEqual([st.trash.length, st.trash.some(m => m[1] == 5000)].join(), '500,false', 'far blocks hold back the near ones')
  t.w.loaded = loaded
  assert.deepStrictEqual(t.w.bad, [])
}

const slow = rules()
const pulled = whole()
other()
// every defect below must be noticed
const DEFECTS = {
  'a post is cut with its guards alive': 'gdiGuardsAlive = () => []',
  'the basins are never seen full': 'gdiPlantLeft = (s, D) => { let left = { oil: 0, trees: 0, water: 4, loaded: true, at: [] }; return left }',
  'the goods are not looked at': 'gdiGoods = () => true',
  'a house is not looked at': 'gdiShelter = () => ({ ok: true })',
  'the district pays every time': 'gdiFinish = (function (f) { return function (s, st, D) { st.paid = {}; f(s, st, D); joueurs(s)[0].money += 150 } })(gdiFinish)',
  'the old trees are not taken down': 'gdiRemove = (function (f) { return function (st, D, test) { f(st, D, m => m[4] != "grass" && test(m)) } })(gdiRemove)',
  'what is removed stays in the world': 'gdiClean = (s, st) => { st.trash = []; return 0 }',
  'a wrong name costs nothing': 'gdiSurveyNew = (function (f) { let seen = {}; return function (s, D) { if (!seen[D.key]) { seen[D.key] = 1; f(s, D) } } })(gdiSurveyNew)',
  'anything may be built on': 'gdiRefuse = () => null',
  'a post stands on top of a dead tree': 'gdiSpot = (s, D, x, z) => [x, z]',
  'only a level basin counts': 'gdiPlantLeft = (function (f) { return function (s, D) { let left = f(s, D), y = gdiBase(s, D, gdiLayout(D.key).basins[1][0] + 1, gdiLayout(D.key).basins[1][1]), a = gdiLayout(D.key).basins[1]; if (opsBlockId(s, D.dim, D.x + a[0], y, D.z + a[1]) != "minecraft:water") left.water = Math.max(1, left.water); return left } })(gdiPlantLeft)',
  'a dead tree by a basin hides its water': 'gdiPlantLeft = (function (f) { return function (s, D) { let left = f(s, D), a = gdiLayout(D.key).basins[1], y = gdiBase(s, D, a[0] + 1, a[1]); if (![0, 1, -1, 2, -2, 3, -3].some(h => opsBlockId(s, D.dim, D.x + a[0], y + h, D.z + a[1]) == "minecraft:water")) left.water = Math.max(1, left.water); return left } })(gdiPlantLeft)',
  'a blown post stays gone': 'gdiMend = () => {}',
  'nothing shows what is left': 'gdiShow = () => {}',
  'the last piece gives no choice': 'gdiButtons = (function (f) { return function (s, p, st, D) { if (D && D.step == "apart") return; f(s, p, st, D) } })(gdiButtons)',
  'a post gives no button': 'gdiButtons = (function (f) { return function (s, p, st, D) { if (D && D.step == "survey") return; f(s, p, st, D) } })(gdiButtons)',
  'the block does not say which district': 'gdiHere = () => {}',
  'the forest grows at once': 'gdiPlanGrowth = (function (f) { return function (D) { D.stage = 3; f(D) } })(gdiPlanGrowth)'
}
Object.keys(DEFECTS).forEach(name => {
  let caught = null
  try {
    const t = play(DEFECTS[name], ['foundry'])
    if (name == 'what is removed stays in the world') { t.a.op = true; t.cmd(t.a, 'reset'); t.run(600); assert.ok(!Object.keys(t.w.blocks).some(k => /rail|lectern/.test(t.w.blocks[k].id)), 'left after reset') }
  } catch (e) { caught = e }
  assert.ok(caught, 'defect not noticed: ' + name)
  if (process.env.GIEDI_WHY) console.log(name, '->', caught.message.split('\n')[0], (/test_giedi.js:(\d+)/.exec(caught.stack) || [])[1])
  assert.ok(caught.code == 'ERR_ASSERTION', `defect "${name}" broke the test instead of being noticed: ${caught.stack}`)
})
console.log(`test_giedi: ok (five districts played, ${Object.keys(DEFECTS).length} defects noticed, slowest draw ${slow} ms, pulls ${JSON.stringify(pulled)})`)

// the page of the guide says the numbers of the game
{
  const fs = require('fs'), path = require('path'), kube = path.join(__dirname, '../server/kubejs'), book = path.join(kube, 'assets/dune/patchouli_books/guide'), c = vm.createContext({})
  vm.runInContext(read('dune_giedi_engine.js') + ';this.want = [GDI_ORDER.length, GDI.pay].map(String).sort().join()', c)
  const langs = fs.readdirSync(book).filter(l => fs.existsSync(path.join(book, l, 'entries/ressources.json')))
  assert.strictEqual(langs.length, 11, 'eleven languages')
  langs.forEach(l => {
    const page = JSON.parse(fs.readFileSync(path.join(book, l, 'entries/ressources.json'), 'utf8')).pages.find(q => q.anchor === 'giedi')
    assert.ok(page, l + ': no page')
    assert.strictEqual(page.text.match(/\$\(l\)\d+\$\(\)/g).map(m => m.replace(/\D/g, '')).sort().join(), c.want, l + ': other numbers than the game')
  })
}
