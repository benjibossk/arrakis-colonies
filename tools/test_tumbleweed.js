// Tumbleweeds and dry bushes: resources read as the game reads them, then the pure physics run by Java.
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process')
const root = path.join(__dirname, '..')
const mod = path.join(root, 'mods-src/dune-pillards/src/main')
const res = path.join(mod, 'resources/assets/dune_pillards')
const kube = path.join(root, 'server/kubejs/assets')
let failed = 0
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL ' + what) } }
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'))

// rolling bushes: three twig lists inside the unit ball, filling it
for (const n of [1, 2, 3]) {
  const t = json(path.join(res, `virevoltant/${n}.json`)).twigs
  check(t.length >= 100 && t.length <= 300, `model ${n}: ${t.length} twigs (100 to 300)`)
  check(t.every(s => s.length === 8 && s.every(Number.isFinite) && s[6] > 0 && Number.isInteger(s[7]) && s[7] >= 0 && s[7] < 4), `model ${n}: twig format`)
  const far = t.flatMap(s => [s.slice(0, 3), s.slice(3, 6)])
  check(far.every(p => Math.hypot(...p) <= 1.08), `model ${n}: inside the ball`)
  for (const axis of [0, 1, 2]) {
    const v = far.map(p => p[axis])
    check(Math.min(...v) < -0.7 && Math.max(...v) > 0.7, `model ${n}: fills the ball on axis ${axis}`)
  }
  check(t.every((s, i) => i === 0 || s[6] <= t[i - 1][6] + 1e-9), `model ${n}: thickest twigs first (the far view draws only those)`)
}
check(fs.existsSync(path.join(res, 'textures/misc/virevoltant.png')), 'rolling bush texture')

// dry bushes: every state of minecraft:dead_bush points to a legal model
const state = json(path.join(kube, 'minecraft/blockstates/dead_bush.json'))
const share = own => state.variants[''].filter(v => v.model.startsWith('dune:') === own).reduce((n, v) => n + (v.weight || 1), 0)
check(share(false) === share(true), 'half of the dry bushes keep the vanilla look')
const used = new Set(state.variants[''].map(v => v.model).filter(id => id !== 'minecraft:block/dead_bush'))
check(used.size >= 3 && used.size <= 4, 'three or four dry bush shapes')
for (const id of used) {
  const [ns, p] = id.split(':')
  const m = json(path.join(kube, ns, 'models', p + '.json'))
  for (const t of Object.values(m.textures)) {
    const [tn, tp] = t.split(':')
    check(fs.existsSync(path.join(kube, tn, 'textures', tp + '.png')), `${id}: texture ${t}`)
  }
  for (const e of m.elements) {
    check([...e.from, ...e.to].every(v => v >= -16 && v <= 32), `${id}: element out of bounds`)
    check(!e.rotation || [-45, -22.5, 0, 22.5, 45].includes(e.rotation.angle), `${id}: illegal angle`)
    check(Object.values(e.faces).every(f => m.textures[f.texture.slice(1)]), `${id}: unknown texture key`)
  }
}

// the option is named in the eleven languages
const langs = 'de_de en_us es_es fr_fr it_it ja_jp ko_kr pl_pl pt_br ru_ru zh_cn'.split(' ')
const keys = Object.keys(json(path.join(res, 'lang/en_us.json'))).sort().join()
for (const l of langs) {
  const d = json(path.join(res, `lang/${l}.json`))
  check(Object.keys(d).sort().join() === keys && Object.values(d).every(v => v.trim()), `lang ${l}`)
}

// client only, nothing sent, nothing spawned
const java = f => fs.readFileSync(path.join(mod, 'java/fr/dune/pillards', f), 'utf8')
const dir = path.join(mod, 'java/fr/dune/pillards')
check(/@Mod\(value = DunePillards\.MODID, dist = Dist\.CLIENT\)|dist = Dist\.CLIENT/.test(java('DunePillards.java')), 'the mod class is client only')
check(fs.readdirSync(dir).filter(f => f.endsWith('.java') && f !== 'Virevoltants.java' && java(f).includes('Virevoltants.')).join() === 'DunePillards.java', 'only the client mod class reaches the tumbleweeds')
check(!/PacketDistributor|CustomPacketPayload|addFreshEntity|addEntity|EntityType|playSound|gameEvent/.test(java('Virevoltants.java')), 'no packet, entity, sound or game event')
check(!/^import (net|com)\./m.test(java('VirevoltantPhysique.java')), 'the physics stays free of Minecraft')

// physics, run by Java
const exe = n => process.platform === 'win32' ? n + '.exe' : n
const homes = [process.env.JAVA_HOME, ...(fs.existsSync('D:/Dev/jdk') ? fs.readdirSync('D:/Dev/jdk').map(d => 'D:/Dev/jdk/' + d) : [])]
const home = homes.find(h => h && fs.existsSync(path.join(h, 'bin', exe('javac'))))
const tool = n => home ? path.join(home, 'bin', exe(n)) : n
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'tumbleweed-'))
const c = spawnSync(tool('javac'), ['-encoding', 'utf8', '-J-Xmx256m', '-d', out, path.join(dir, 'VirevoltantPhysique.java'), path.join(__dirname, 'tumbleweed/Essai.java')], { encoding: 'utf8' })
if (c.error) console.log('PHYSICS SKIPPED: no javac (set JAVA_HOME)')
else if (c.status !== 0) check(false, 'javac: ' + c.stderr)
else {
  const r = spawnSync(tool('java'), ['-Xmx256m', '-cp', out, 'fr.dune.pillards.Essai'], { encoding: 'utf8', timeout: 50000 })
  process.stdout.write(r.stdout || '')
  check(r.status === 0, 'physics ' + (r.stderr || ''))
}
fs.rmSync(out, { recursive: true, force: true })
console.log(failed ? `tumbleweeds: ${failed} failure(s)` : 'tumbleweeds: OK')
process.exit(failed ? 1 : 0)
