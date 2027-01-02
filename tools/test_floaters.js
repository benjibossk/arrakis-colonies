// The van, the shuttle and the spotter (dune_vehicles 1.6.0, dune_floaters.js): node tools/test_floaters.js, with JAVA_HOME
// set for the rules of the mod. Offers and command are run, models are measured, the entity is read in its source. No Minecraft.
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), assert = require('assert')
const { execFileSync } = require('child_process')
const root = path.join(__dirname, '..'), mod = path.join(root, 'mods-src', 'dune-vehicles'), main = path.join(mod, 'src', 'main')
const kube = path.join(root, 'server', 'kubejs'), res = path.join(main, 'resources', 'assets', 'dune_vehicles')
const read = f => fs.readFileSync(f, 'utf8').replace(/\r/g, '')
const json = f => JSON.parse(read(f))
const script = name => read(path.join(kube, 'server_scripts', name))
const java = name => read(path.join(main, 'java/fr/dune/vehicles', name))
let count = 0
const test = (name, fn) => { try { fn() } catch (e) { console.error('FAILED: ' + name); throw e } count++ }

// ---------- the command and the offers ----------
const data = {}, commands = {}, said = []
const node = name => ({ name, kids: [], requires(f) { this.need = f; return this }, then(k) { this.kids.push(k); return this }, executes(f) { this.run = f; return this } })
const G = vm.createContext({ ServerEvents: { commandRegistry: f => f({ commands: { literal: node }, register: c => { commands[c.name] = c } }) },
  TR: k => ({ key: k, color() { return this } }), Text: { of: t => t } })
vm.runInContext(script('dune_floaters.js') + '\n;this.offers = floaterOffers', G)
const server = { persistentData: { getBoolean: k => !!data[k], putBoolean: (k, v) => { data[k] = v } } }
const offers = (f, rank) => { const list = []; G.offers(f, rank, server, (a, b, id, uses) => ({ a, b, id, uses }), list); return list }
const run = word => commands.dune_floaters.kids.find(k => k.name === word).run({ source: { server, player: {}, sendSystemMessage: m => said.push(m.key) } })
test('closed until the lot opens; the command is for operators', () => {
  assert.strictEqual(offers('smugglers', 100).length, 0)
  assert.ok(commands.dune_floaters.need({ hasPermission: n => n <= 2 }) && !commands.dune_floaters.need({ hasPermission: n => n < 2 }))
  run('on')
  assert.deepStrictEqual(offers('smugglers', 27), [])
  assert.deepStrictEqual(offers('smugglers', 28).map(o => o.id), ['dune:schematic_suspspotter'])
  assert.deepStrictEqual(offers('smugglers', 40).map(o => o.id), ['dune:schematic_suspspotter', 'dune:schematic_suspshuttle'])
  assert.deepStrictEqual(offers('atreides', 100), [])
})
test('a price fits in the two slots of a trade', () => {
  const pile = Number(/'solari'[^\n]*maxStackSize\((\d+)\)/.exec(read(path.join(kube, 'startup_scripts/dune_items.js')))?.[1] || 64)
  offers('smugglers', 100).forEach(o => assert.ok(o.a[1] <= pile && o.b[1] <= pile, o.id))
})
test('closed again, and the caravan calls it', () => {
  run('off'); assert.strictEqual(offers('smugglers', 100).length, 0); assert.deepStrictEqual(said, ['floaters.on', 'floaters.off'])
  assert.ok(script('dune_factions.js').includes('floaterOffers(f, r, p.server, deal, list)'))
  run('on')
})

// ---------- plans, recipes, names ----------
const langs = ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']
const CRAFT = { GROUNDCAR: ['groundcar', 'groundcar'], SUSPENSOR_SHUTTLE: ['suspensor_shuttle', 'suspshuttle'], SUSPENSOR_SPOTTER: ['suspensor_spotter', 'suspspotter'] }
test('eleven languages', () => {
  for (const l of langs) {
    const v = json(path.join(res, 'lang', l + '.json')), k = json(path.join(kube, 'assets/dune/lang', l + '.json'))
    for (const [id, plan] of Object.values(CRAFT)) assert.ok(v['item.dune_vehicles.' + id] && v['entity.dune_vehicles.' + id] && k['item.dune.schematic_' + plan], l + ' ' + id)
    assert.ok(v['hud.dune_vehicles.no_room'] && k['dune.floaters.on'] && k['dune.floaters.off'], l)
  }
})
test('each recipe keeps its plan, and each plan has its icon', () => {
  const s = script('dune_recipes.js')
  for (const [id, plan] of Object.values(CRAFT)) {
    const at = s.indexOf("'dune_vehicles:" + id + "', '" + plan + "'")
    assert.ok(at > 0, id)
    const body = s.slice(at, s.indexOf('})', at)), pattern = body.match(/\['(...)', '(...)', '(...)'\]/).slice(1).join('')
    for (const c of new Set(pattern)) if (c !== 'Z') assert.ok(body.includes(c + ': '), id + ': no item for ' + c)
    assert.ok(pattern.includes('Z'), id)
    assert.ok(!body.includes('cogwheel'), id + ' has no wheel')
    assert.ok(read(path.join(kube, 'startup_scripts/dune_schematics.js')).includes("'dune:schematic_" + plan + "'"), plan)
    assert.ok(json(path.join(kube, 'assets/dune/models/item/schematic_' + plan + '.json')).elements.length > 8)
    assert.ok(fs.existsSync(path.join(res, 'textures/item', id + '.png')) && fs.existsSync(path.join(res, 'models/item', id + '.json')), id)
  }
})
test('battle blasts spare them, no wheel track in the erg', () => {
  for (const id of ['suspensor_shuttle', 'suspensor_spotter']) assert.ok(script('dune_battle.js').includes('type=!dune_vehicles:' + id), id)
  assert.ok(!/ERG_WHEELS = \[[^\]]*(groundcar|suspensor)/.test(script('dune_lands_land_ergs.js')))
})

// ---------- the models, in pixels (16 to a block): r right, u up, f forward ----------
const kinds = java('VehicleKind.java')
const craft = Object.entries(CRAFT).map(([name, [id]]) => {
  const at = kinds.indexOf(name + '("' + id + '"'), block = kinds.slice(at).split(/\)[,;]\n\s*\/\*\*/)[0] + ')'
  const size = /"[a-z_]+", ([\d.]+)F, ([\d.]+)F/.exec(block), bones = json(path.join(res, 'vehicle_models', id + '.json')).bones
  return { id, bones, cubes: bones.reduce((all, b) => all.concat(b.cubes), []), width: Number(size[1]), height: Number(size[2]),
    seats: [...block.matchAll(/new Vec3\(([-\d.]+), ([-\d.]+), ([-\d.]+)\)/g)].map(m => m.slice(1).map(n => n * 16)) }
})
const [van, shuttle, spotter] = craft
const meets = (c, lo, hi) => [0, 1, 2].every(i => c.min[i] < hi[i] - 1e-6 && c.min[i] + c.size[i] > lo[i] + 1e-6)
const pane = c => c.mat === 'glass' || c.mat === 'smoke'
const low = (k, i) => Math.min(...k.cubes.map(c => c.min[i])) / 16, high = (k, i) => Math.max(...k.cubes.map(c => c.min[i] + c.size[i])) / 16
test('four, eight and one seat, nobody in a wall', () => {
  assert.deepStrictEqual(craft.map(k => k.seats.length), [4, 8, 1])
  for (const k of craft) for (const [r, u, f] of k.seats) {
    assert.ok(k.cubes.some(c => c.min[1] + c.size[1] >= u - 2 && c.min[1] < u && meets(c, [r - 1, u - 2, f - 1], [r + 1, u, f + 1])), k.id + ': nothing to sit on at ' + [r, u, f])
    const head = k.cubes.filter(c => meets(c, [r - 3.7, u + 13, f - 3.7], [r + 3.7, u + 20.4, f + 3.7]) && !k.bones.some(b => b.cubes.includes(c) && b.rot.some(a => a)))
    assert.deepStrictEqual(head.map(c => [c.mat, c.min, c.size]), [], k.id + ': something in the head at ' + [r, u, f])
  }
})
test('the pilot sees ahead: nothing but glass before the eyes', () => {
  for (const k of craft) {
    const [r, u, f] = k.seats[0], eye = [r, u + 16.7, f]
    const still = k.cubes.filter(c => !pane(c) && !k.bones.some(b => b.cubes.includes(c) && b.rot.some(a => a)))
    const blocked = (side, up) => still.some(c => {
      for (let d = 5; d < 48; d += 0.5) {
        const at = [eye[0] + side * d, eye[1] + up * d, eye[2] + d]
        if (at.every((x, i) => x > c.min[i] && x < c.min[i] + c.size[i])) return true
      }
      return false
    })
    for (const side of [-0.25, -0.12, 0, 0.12, 0.25]) for (const up of [-0.1, 0, 0.1]) assert.ok(!blocked(side, up), k.id + ': a wall before the pilot at ' + side + ' ' + up)
  }
})
test('glass, lit texels, 330 boxes at most, no wheel, no box under a pixel', () => {
  for (const k of craft) {
    for (const f of ['.png', '_glow.png']) assert.ok(fs.existsSync(path.join(res, 'textures/entity', k.id + f)), k.id + f)
    assert.ok(k.cubes.some(pane) && k.cubes.some(c => c.mat === 'glow'), k.id)
    assert.ok(k.cubes.length <= 330, k.id + ' ' + k.cubes.length)
    assert.ok(!k.bones.some(b => /^(wheel|steer)/.test(b.name)), k.id)
    assert.deepStrictEqual(k.cubes.filter(c => c.size.some(s => s < 1)), [], k.id)
  }
})
test('they hang in the air, and only the legs of the spotter reach the ground', () => {
  assert.ok(low(van, 1) > 0.5 && low(shuttle, 1) > 0.5)
  const legs = spotter.bones.filter(b => /^(leg|foot)_/.test(b.name))
  assert.deepStrictEqual(legs.map(b => b.name).sort(), ['foot_left', 'foot_rear', 'foot_right', 'leg_left', 'leg_rear', 'leg_right'])
  legs.filter(b => b.name.startsWith('foot')).forEach(b => assert.strictEqual(b.parent, b.name.replace('foot', 'leg')))
  const render = java('client/VehicleRenderer.java')
  assert.ok(render.includes('"leg_') && render.includes('"foot_') && render.includes('"spin"'), 'the renderer moves them')
  assert.ok(spotter.bones.some(b => b.name === 'spin' && b.cubes.some(c => c.mat === 'blades')), 'the blades turn')
})
test('the hull of the shuttle that stops at walls is that of its model', () => {
  const text = java('HullRules.java'), hull = text.slice(text.indexOf('SHUTTLE = '), text.indexOf(';', text.indexOf('SHUTTLE = ')))
  const parts = [...hull.matchAll(/new Part\(([^)]*)\)/g)].map(m => m[1].split(',').map(Number)), box = Number(/new Hull\(([\d.]+)/.exec(hull)[1])
  assert.strictEqual(box * 2, shuttle.width)
  const front = Math.max(...parts.map(p => p[4])), back = Math.min(...parts.map(p => p[3]))
  assert.ok(high(shuttle, 2) - front < 0.15 && high(shuttle, 2) - front > -0.1, 'nose ' + high(shuttle, 2))
  assert.ok(Math.abs(low(shuttle, 2) - back) < 0.05, 'tail ' + low(shuttle, 2))
  // every box of the model that reaches over half a block past the collision box is covered: the shoulders of the nose
  // (half a block), the thin spikes and the fin are left to brush the walls
  const out = shuttle.cubes.filter(c => c.mat !== 'spike' && (c.min[2] / 16 < -box - 0.65 || (c.min[2] + c.size[2]) / 16 > box + 0.55))
  const bare = out.filter(c => !parts.some(([half, lo, hi, from, to]) => {
    const mid = c.min.map((v, i) => (v + c.size[i] / 2) / 16)
    return Math.abs(mid[0]) <= half + 0.15 && mid[1] >= lo - 0.15 && mid[1] <= hi + 0.15 && mid[2] >= from - 0.1 && mid[2] <= to + 0.15
  }))
  assert.ok(out.length > 40 && bare.length <= out.length * 0.15, bare.length + ' of ' + out.length + ' boxes outside the hull')
})

// ---------- the entity, read in its source ----------
const entity = java('VehicleEntity.java')
const says = name => kinds.slice(kinds.indexOf('boolean ' + name + '()')).split('}')[0]
test('they glide, they neither fly nor float, and are lit', () => {
  for (const name of Object.keys(CRAFT)) {
    assert.ok(says('glides').includes(name), name)
    assert.ok(!says('flies').includes(name) && !says('floats').includes(name), name)
  }
  assert.ok(says('lit').includes('glides()'))
})
test('the hull cuts the moves and the turns of the craft itself, never those sent by its driver', () => {
  assert.ok(entity.includes('type != MoverType.SELF') && entity.includes('HullRules.clip(') && entity.includes('HullRules.turn('))
  assert.ok(!/setYRot\(getYRot\(\) \+ turn/.test(entity), 'a turn that forgets the hull')
  assert.ok(java('VehicleItem.java').includes('hullFits()'), 'an item laid in a wall')
})
test('the old cars of the players stay valid', () => {
  assert.ok(kinds.includes('GROUNDCAR("groundcar"'))
  assert.ok(/case "groundcar" -> 9;/.test(java('KitRules.java')) || /"groundcar"[^\n]*9/.test(java('KitRules.java')), 'nine slots')
  for (const key of ['Fuel', 'Trunk']) assert.ok(entity.includes('"' + key + '"'), key)
})
test('the page of the guide says the numbers of the game', () => {
  const slots = id => Number(new RegExp('"' + id + '" -> (\\d+);').exec(java('KitRules.java'))?.[1])
  const car = /r >= (\d+)[\s\S]*?'dune:solari', (\d+)/.exec(script('dune_groundcars.js'))
  const plan = (id, rank) => { const o = offers('smugglers', rank).find(x => x.id === id); assert.ok(o && !offers('smugglers', rank - 1).some(x => x.id === id)); return o.a[1] + o.b[1] }
  const want = [4, 9, Number(car[1]), Number(car[2]), 1, 28, plan('dune:schematic_suspspotter', 28), 8, 27, 40, plan('dune:schematic_suspshuttle', 40)]
  assert.strictEqual(slots('suspensor_shuttle'), 27)
  for (const l of langs) {
    const page = json(path.join(kube, 'assets/dune/patchouli_books/guide', l, 'entries/sables.json')).pages.find(p => p.anchor === 'floaters')
    assert.ok(page, l + ' has no page')
    assert.deepStrictEqual((page.text.match(/\$\(l\)\d+/g) || []).map(n => Number(n.slice(4))), want, l)
  }
})
test('the rules of the mod, compiled alone', () => {
  const bin = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin') + path.sep : ''
  try { execFileSync(bin + 'javac', ['-version'], { stdio: 'ignore' }) } catch (e) { count--; console.log('SKIPPED: the rules of the mod need a JDK, set JAVA_HOME'); return }
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'floaters-')), rules = n => path.join(main, 'java/fr/dune/vehicles', n), tests = n => path.join(root, 'tools/java', n)
  try {
    execFileSync(bin + 'javac', ['-d', out, rules('HullRules.java'), rules('DriftRules.java'), tests('HullRulesTest.java'), tests('DriftRulesTest.java')])
    assert.ok(String(execFileSync(bin + 'java', ['-cp', out, 'DriftRulesTest'])).includes('drift ok'))
    assert.ok(String(execFileSync(bin + 'java', ['-Xmx700m', '-cp', out, 'HullRulesTest'])).includes('hull ok'))
  } finally { fs.rmSync(out, { recursive: true, force: true }) }
})
console.log('floaters: ' + count + ' tests passed')
