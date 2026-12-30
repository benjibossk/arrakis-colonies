// Test the war goods (dune_wargoods_engine.js): every good asks for its own line, does its own thing at the front, and gives no free matter.
// Usage: node tools/test_wargoods.js [-v]   (-v: the table of the pairs). With DUNE_MODS, ids are read in the jars of the mods.
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process'), os = require('os')
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'server/kubejs/server_scripts')
const ctx = vm.createContext({ console })
const load = f => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f })
load('dune_front_engine.js')
const before = vm.runInContext(`JSON.stringify([1, 2, 4, 8].map(n => [frontNeed(n, 'harsh'), frontPay({ n: n, diff: 'standard', need: frontNeed(n, 'standard') }, { a: 100, b: 30 }, ['a'], 'won')]))`, ctx)
load('dune_wargoods_engine.js')
const E = vm.runInContext(`({ WAR_GOODS, WG_LINES, WG_PER_FRONT, wgSteps, wgStepsOf, wgDraw, wgWorth, wgFx, wgFallen, wgRevive, wgCounter, wgCluster, wgShare, wgAsked,
  frontStart, frontNeed, frontTake, frontSpend, frontMissing, frontPay, frontClose, FRONT_NEEDS, FRONT_FOES })`, ctx)
let bad = 0
const ok = (cond, msg) => { if (!cond) { bad++; console.error('FAIL ' + msg) } }
const ids = Object.keys(E.WAR_GOODS), game = fs.readFileSync(path.join(DIR, 'dune_wargoods.js'), 'utf8')

// ---------- every pair of goods: what each line has that the other has not ----------
const steps = {}
ids.forEach(id => { steps[id] = Array.from(E.wgSteps(id)) })
// crushing wheels also run millstone recipes, so the two count as one machine
const same = k => k == 'mill' ? 'crush' : k
let least = 9, rows = []
ids.forEach((a, i) => ids.slice(i + 1).forEach(b => {
  const A = new Set(steps[a].map(same)), B = new Set(steps[b].map(same))
  const onlyA = [...A].filter(x => !B.has(x)), onlyB = [...B].filter(x => !A.has(x))
  rows.push(`${a} [${onlyA}]  /  ${b} [${onlyB}]`)
  least = Math.min(least, onlyA.length, onlyB.length)
  ok(onlyA.length && onlyB.length, `${a} and ${b}: one line is contained in the other (${steps[a]} / ${steps[b]})`)
}))
if (process.argv.includes('-v')) rows.forEach(r => console.log(r))
const uses = {}
ids.forEach(id => steps[id].forEach(k => { uses[k] = (uses[k] || 0) + 1 }))
Object.keys(uses).forEach(k => ok(uses[k] * 2 <= ids.length, `${k} serves ${uses[k]} goods of ${ids.length}`))
const alone = ids.filter(id => steps[id].some(k => uses[k] == 1))
ok(alone.length * 2 >= ids.length, 'only ' + alone.length + ' goods have a machine of their own')
// no line can answer a whole operation: what three goods share is never a full line
const sum = {}
ids.forEach(id => { (sum[E.WAR_GOODS[id].family] = sum[E.WAR_GOODS[id].family] || []).push(id) })
ok(Object.keys(sum).length >= E.WG_PER_FRONT + 1 && Object.keys(sum).every(f => sum[f].length >= 2), 'families too small to vary')

// ---------- effects ----------
const kinds = ids.map(id => Object.keys(E.WAR_GOODS[id].fx)[0])
ok(new Set(kinds).size == ids.length, 'two goods with the same effect: ' + kinds)
ids.forEach(id => ok(new RegExp(`'${id}'`).test(game) || (id == 'dressing' && /wgRevive/.test(game)) || (id == 'sights' && /wgCounter/.test(game)), id + ' does nothing in the game'))

// ---------- matter: the raw cost of each result, with the most a recipe can give ----------
const lines = Object.values(E.WG_LINES).flat().map(x => x.r)
const outs = r => (r.results || [r.result]).map(x => x.id)
const ins = r => (r.ingredients || [r.ingredient]).concat(r.key ? Object.values(r.key) : []).concat((r.sequence || []).flatMap(s => s.ingredients)).filter(Boolean)
const made = new Set(lines.filter((r, i) => Object.values(E.WG_LINES).flat()[i].ours).flatMap(outs))
const walk = (item, seen) => lines.filter(r => outs(r).includes(item)).forEach(r => ins(r).forEach(i => {
  if (i.item == 'dune:wg_belt_open') return // the half-finished belt goes back in the same series
  ok(!seen.includes(i.item), 'loop: ' + seen.concat(i.item))
  if (i.item && !seen.includes(i.item)) walk(i.item, seen.concat(i.item))
}))
made.forEach(m => { ok(m.indexOf('dune:wg_') == 0, m + ' is made by our recipe: a way back to a material'); walk(m, [m]) })
// nothing else in the pack takes a war good in or sells it back. The supports (dune_appuis) spend them in battle and must never hand out an item
fs.readdirSync(DIR).filter(f => f.endsWith('.js') && !f.startsWith('dune_wargoods') && f != 'dune_appuis_engine.js').forEach(f => ok(!/dune:wg_/.test(fs.readFileSync(path.join(DIR, f), 'utf8')), f + ' uses a war good'))
ok(!/Item\.of|\.give\(|popItem|run give|loot give|summon minecraft:item\b/.test(fs.readFileSync(path.join(DIR, 'dune_appuis.js'), 'utf8')), 'the supports hand out an item')
// a factory only: none of our recipes is for the hand table
lines.forEach((r, i) => { if (Object.values(E.WG_LINES).flat()[i].ours) ok(r.type.indexOf('minecraft:crafting') < 0 && E.wgStepsOf(r).length, r.type + ' needs no machine') })
const mortar = E.WG_LINES.mortar.at(-1).r
ok(mortar.pattern.length > 3 && mortar.pattern.every(l => l.length == mortar.pattern[0].length), 'mortar pattern')

// ---------- the draw ----------
const st = { day: 1, own: { x: 'harkonnen', y: 'corrino' } }, count = {}
let last = []
for (let i = 0; i < 52; i++) {
  const f = E.frontStart(st, 'atreides', i % 2 ? 'x' : 'y', 1, 'standard'), got = Array.from(E.wgAsked(f))
  ok(got.length == E.WG_PER_FRONT && new Set(got.map(g => E.WAR_GOODS[g].family)).size == got.length, 'draw ' + got)
  ok(!got.some(g => last.includes(g)), 'asked twice in a row: ' + got)
  ok(got.every(g => g != 'smoke' || f.foe == 'harkonnen'), 'smoke against an enemy without rifles')
  got.forEach(g => { count[g] = (count[g] || 0) + 1 })
  last = got
  JSON.stringify(f).includes('null') && ok(false, 'NaN in the state')
}
ids.forEach(id => ok(count[id] >= 6, `${id} asked ${count[id] || 0} times in 52 fronts`))
const twin = () => { const s = { day: 1, own: { x: 'corrino' } }; return JSON.stringify([1, 2, 3].map(() => E.frontStart(s, 'atreides', 'x', 2, 'harsh').need)) }
ok(twin() == twin(), 'the draw is not the same twice')

// ---------- a front without war goods is the front of before ----------
const after = vm.runInContext(`JSON.stringify([1, 2, 4, 8].map(n => [frontNeed(n, 'harsh'), frontPay({ n: n, diff: 'standard', need: frontNeed(n, 'standard') }, { a: 100, b: 30 }, ['a'], 'won')]))`, ctx)
ok(before == after, 'needs or pay changed without war goods')
const f = E.frontStart(st, 'atreides', 'x', 1, 'standard')
Object.keys(E.frontNeed(1, 'standard')).forEach(k => { f.have[k] = f.need[k] })
ok(E.frontMissing(f).length == 0, 'a war good keeps the front from being ready')
E.frontSpend(f)
ok(Object.values(f.have).every(Number.isFinite), 'a wave breaks the depot')
ids.forEach(id => {
  const g = E.WAR_GOODS[id], t = E.frontTake(f, g.item, 9999), asked = f.need['wg_' + id] || 0
  ok(t.take == asked && (asked > 0 || !t.key), `depot takes ${t.take} ${id} of ${asked}`)
})
// pay: the others lose nothing, the whole bonus stays under half
;[1, 2, 4, 8].forEach(n => {
  for (let i = 0; i < 13; i++) {
    const g = E.frontStart(st, 'atreides', 'x', n, 'standard'), full = 160 * g.need.bread / E.frontNeed(1, 'standard').bread
    const base = E.frontPay(g, { a: full }, [], 'won').a
    Object.keys(g.need).forEach(k => { g.have[k] = g.need[k] })
    const extra = E.wgWorth(g), pay = E.frontPay(g, { a: full, b: extra }, [], 'won')
    ok(Math.abs(pay.a - base) <= 1, `n ${n}: the baker earns ${pay.a} instead of ${base}`)
    ok(pay.a + pay.b <= base * 1.55, `n ${n}: bonus ${pay.b} on ${base}`)
  }
})

// ---------- rules of the effects ----------
const b = { n: 1, need: { wg_sights: 2, wg_dressing: 12 }, have: { wg_sights: 0, wg_dressing: 12 },
  snap: { squads: [{ id: 1, men: ['t', 't', 'r'] }, { id: 2, men: ['t'] }] }, squads: [{ id: 1, men: ['t'] }, { id: 2, men: ['t'] }] }
ok(E.wgCounter(b) == 0, 'sights 0'); b.have.wg_sights = 1; ok(E.wgCounter(b) == 3, 'sights half'); b.have.wg_sights = 2; ok(E.wgCounter(b) == 2, 'sights full')
ok(Array.from(E.wgFallen(b)).map(x => x.troop + x.q.id).join() == 't1,r1' && E.wgRevive(b) == 2, 'fallen soldiers')
ok(E.wgCluster([{ x: 0, z: 0 }, { x: 50, z: 0 }, { x: 52, z: 0 }], 4) == 1 && E.wgCluster([], 4) == -1, 'cluster')
ok(E.wgFx({ need: {}, have: {} }, 'wire', 'slow') == 0, 'a good that was not asked has an effect')

// ---------- the game script, with a stand-in for the server ----------
const cmds = [], said = [], recipes = []
let revived = 0
const text = t => ({ t: t, color() { return this }, append(o) { this.t += o.t; return this } })
Object.assign(ctx, {
  ServerEvents: { recipes: fn => fn({ custom: r => ({ id: i => recipes.push(i) }) }), commandRegistry() {} },
  Text: { of: text, translate: text }, TR: (k, ...a) => text(k + a.map(x => x.t || x).join()), TJ: k => k, frontList: l => text(l.map(x => x.t).join()),
  frontSite: () => ({ x: 0, z: 0, y: 64, dx: 1, dz: 0, gun: [[40, 64, 0]] }), frontLevel: () => ({}), frontHigh: () => 64,
  frontPostAt: (site, f, i) => ({ x: 16, z: i * 12 - 6 }), frontCampAt: () => ({ x: 40, z: 0 }), frontWaitAt: () => ({ x: -4, z: 0 }),
  frontRun: (s, c) => cmds.push(c), frontDropGun: () => cmds.push('gun down'), frontSummon: (s, op, t) => cmds.push('back ' + t), soundAt() {},
  cwRevived: () => revived++, FRONT_GUN: 12, frontMem: {}
})
load('dune_wargoods.js')
ok(recipes.length == Object.values(E.WG_LINES).flat().filter(x => x.ours).length, 'recipes: ' + recipes)
const s = { tell: t => said.push(t.t), scheduleInTicks: (n, fn) => fn() }
const foe = (x, max) => ({ x, y: 64, z: 0, uuid: 'u' + x, max, hp: max, shot: false, getMaxHealth() { return this.max }, setHealth(h) { this.hp = h }, frontNoShot(v) { this.shot = v } })
const play = (id, part) => {
  const war = { day: 1, own: { x: 'harkonnen' } }, g = E.frontStart(war, 'atreides', 'x', 1, 'standard')
  Object.keys(g.need).filter(k => k.startsWith('wg_')).forEach(k => { delete g.need[k]; delete g.have[k] })
  if (id) { g.need['wg_' + id] = E.WAR_GOODS[id].base; g.have['wg_' + id] = Math.round(E.WAR_GOODS[id].base * part) }
  g.squads = [{ id: 1, post: 0, men: ['t'] }]; g.snap = { squads: [{ id: 1, men: ['t', 't', 't'] }] }
  const foes = [foe(20, 20), foe(21, 300)], bat = { wave: 0, since: 0, gunT: 0, mark: 0, gun: true, captain: false }
  ctx.frontMem.bat = bat; cmds.length = 0; let shots = 0
  for (let w = 1; w <= 3; w++) {
    bat.wave = w; bat.since = 0; bat.captain = w == 3
    ctx.wgWave(s, war, [])
    for (let t = 1; t <= 60; t++) {
      bat.since = t
      ctx.wgSecond(s, war, [], foes)
      if (bat.gun) { bat.gunT++; if (bat.gunT == 9) bat.mark = { x: 1, y: 64, z: 1 }; if (bat.gunT >= 12) { bat.gunT = 0; shots++ } }
    }
  }
  ok(!/NaN|undefined|null/.test(cmds.join()), id + ': ' + cmds.find(c => /NaN|undefined|null/.test(c)))
  return { cmds: cmds.join('\n'), shots, hurt: foes[1].hp, back: g.squads[0].men.length }
}
const none = play(null, 0)
ok(none.cmds == '' && none.shots == 15, 'something happens without war goods')
revived = 0; const dressed = play('dressing', 1)
ok(dressed.back > 1 && revived == dressed.back - 1, 'the colony must not count a revived soldier as fallen: ' + [dressed.back, revived])
const seen = new Set()
ids.forEach(id => {
  const all = play(id, 1), key = JSON.stringify(all)
  ok(key != JSON.stringify(none) || id == 'smoke', id + ' changes nothing')
  ok(!seen.has(key), id + ' does the same as another'); seen.add(key)
  if (id != 'lens') ok(play(id, 0).cmds == '', id + ' works when none was brought')
})
ok(play('cell', 1).shots < none.shots - 4 && play('sights', 1).shots == 5 && play('sights', 0.5).shots == 10, 'gun: ' + play('cell', 1).shots)
ok(play('lens', 1).hurt == 225 && play('dressing', 1).back == 3, 'captain or soldiers back')

// ---------- texts, textures, mods ----------
const LANG = path.join(ROOT, 'pack/kubejs/assets/dune/lang')
const items = [...new Set([...made, 'dune:wg_belt_open'])], startup = fs.readFileSync(path.join(ROOT, 'pack/kubejs/startup_scripts/dune_wargoods_items.js'), 'utf8')
items.forEach(i => {
  ok(startup.includes(`'${i}'`), i + ' is not registered')
  ok(fs.existsSync(path.join(ROOT, `pack/kubejs/assets/dune/textures/item/${i.slice(5)}.png`)), i + ' has no texture')
})
fs.readdirSync(LANG).forEach(l => {
  const t = JSON.parse(fs.readFileSync(path.join(LANG, l), 'utf8'))
  ids.forEach(id => ok(t['dune.wg_fx.' + id], `${l}: wg_fx.${id}`))
  items.forEach(i => ok(t['item.' + i.replace(':', '.')], `${l}: ${i}`))
})
if (process.env.DUNE_MODS) {
  // names come from the lang file of each mod, recipes from its data
  const py = `import zipfile,glob,json,sys
ask=json.load(open(sys.argv[2])); names=set(); rec=set(); types=set()
for j in glob.glob(sys.argv[1]+'/mods/*.jar'):
    try: z=zipfile.ZipFile(j)
    except Exception: continue
    for n in z.namelist():
        p=n.split('/')
        if n.endswith('lang/en_us.json') and p[1] in ask['mods']:
            try: names.update(json.loads(z.read(n)))
            except Exception: pass
        elif len(p)>3 and p[0]=='data' and p[2]=='recipe' and n.endswith('.json'):
            rec.add(p[1]+':'+'/'.join(p[3:])[:-5])
            if p[1] in ask['mods']:
                try: types.add(json.loads(z.read(n)).get('type'))
                except Exception: pass
print(json.dumps([[i for i in ask['items'] if not any(k+i.replace(':','.') in names for k in ('item.','block.'))],[r for r in ask['recipes'] if r not in rec],[t for t in ask['types'] if t not in types]]))`
  const all = Object.values(E.WG_LINES).flat()
  const used = [...new Set(lines.flatMap(r => ins(r).map(i => i.item).concat(outs(r))).concat(ids.map(i => E.WAR_GOODS[i].item)))]
    .filter(i => i && !/^(minecraft|dune):/.test(i) && i != 'createaddition:seed_oil')
  const file = path.join(os.tmpdir(), `wg_ask_${process.pid}.json`)
  fs.writeFileSync(file, JSON.stringify({ items: used, mods: [...new Set(used.map(i => i.split(':')[0]))], recipes: all.map(x => x.id).filter(Boolean),
    types: [...new Set(lines.map(r => r.type).filter(t => !t.startsWith('minecraft:')))] }))
  const run = cp.spawnSync('python', ['-I', '-c', py, process.env.DUNE_MODS, file], { encoding: 'utf8' })
  fs.unlinkSync(file)
  if (run.status !== 0) ok(false, 'reading the mods: ' + run.stderr.slice(-300))
  else JSON.parse(run.stdout).forEach((l, i) => ok(!l.length, ['items', 'recipes', 'recipe types'][i] + ' not in the mods: ' + l))
}

if (bad) process.exit(1)
console.log(`OK: ${ids.length} war goods, ${rows.length} pairs, at least ${least} step(s) of its own on each side, ${alone.length} goods with a machine nobody else uses`)
