// Used by tools/check_style_materials.py: runs the recipe events and the merchant offers of the pack's KubeJS scripts
// in a sandbox and prints what they declare, as JSON. usage: node tools/style_recipes.js <server/kubejs>
const fs = require('fs'), path = require('path'), vm = require('vm')
const root = path.join(process.argv[2], 'server_scripts')

// accepts any property, call or construction
const any = () => new Proxy(function () {}, {
  get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : any(),
  apply: () => any(), construct: () => any()
})

// runs the code, giving a stub to every name the sandbox does not have
function sandbox(code, base, after) {
  const stubs = {}
  for (let i = 0; i < 80; i++) {
    const ctx = vm.createContext(Object.assign({ console: { log() {}, info() {}, warn() {}, error() {} } }, base(), stubs))
    try {
      code.forEach(([file, src]) => vm.runInContext(src, ctx, { filename: file }))
      return after(ctx)
    } catch (e) {
      const m = /^(\S+) is not defined/.exec(e.message)
      if (!m) throw new Error(code.map(c => c[0]).join(' ') + ': ' + e.message)
      stubs[m[1]] = any()
    }
  }
  throw new Error('too many unknown names in ' + code[0][0])
}
// every event group of KubeJS: only ServerEvents.recipes is listened to
const quiet = () => new Proxy({}, { get: () => () => {} })
const EVENTS = ['ServerEvents', 'EntityEvents', 'ItemEvents', 'BlockEvents', 'PlayerEvents', 'LevelEvents', 'NetworkEvents', 'MoreJSEvents', 'LootJS']
const events = () => { const o = {}; EVENTS.forEach(n => { o[n] = quiet() }); return o }

const recipes = [], removed = []
function recorder() {
  const add = r => {
    recipes.push(r)
    const chain = new Proxy({}, { get: (t, k) => (...a) => { if (k === 'id') r.id = String(a[0]); return chain } })
    return chain
  }
  const api = {
    custom: j => add({ json: j }),
    shaped: (out, pattern, key) => add({ type: 'minecraft:crafting_shaped', out: [out], in: Object.keys(key).filter(k => pattern.join('').includes(k)).map(k => key[k]) }),
    shapeless: (out, ins) => add({ type: 'minecraft:crafting_shapeless', out: [out], in: ins }),
    smelting: (out, i) => add({ type: 'minecraft:smelting', out: [out], in: [i] }),
    blasting: (out, i) => add({ type: 'minecraft:blasting', out: [out], in: [i] }),
    smoking: (out, i) => add({ type: 'minecraft:smoking', out: [out], in: [i] }),
    campfireCooking: (out, i) => add({ type: 'minecraft:campfire_cooking', out: [out], in: [i] }),
    stonecutting: (out, i) => add({ type: 'minecraft:stonecutting', out: [out], in: [i] }),
    smithing: (out, t, b, a) => add({ type: 'minecraft:smithing_transform', out: [out], in: [t, b, a] }),
    forEachRecipe() {},   // dune_resources.js adds to drill recipes that exist: they are read from the mods as they are
    remove: f => removed.push(f)
  }
  return new Proxy(api, { get: (t, k) => k in t ? t[k] : () => { throw new Error('unknown recipe call ' + String(k)) } })
}

const read = f => [f, fs.readFileSync(path.join(root, f), 'utf8')]
fs.readdirSync(root).filter(f => f.endsWith('.js')).sort().forEach(f => {
  const [name, src] = read(f)
  if (!src.includes('ServerEvents.recipes')) return
  const handlers = []
  sandbox([[name, src]], () => Object.assign(events(), {
    ServerEvents: new Proxy({}, { get: (t, k) => k === 'recipes' ? h => handlers.push(h) : () => {} }),
    Ingredient: { of: x => x }, Item: { of: (x, n) => typeof n === 'number' ? n + 'x ' + x : x }
  }), () => { const r = recipes.length, m = removed.length
    try { handlers.splice(0).forEach(h => h(recorder())) } catch (e) { recipes.length = r; removed.length = m; throw e } })
})

// merchants: the caravan offers of each House, for a newcomer (rank 0) and for a hero (rank 100)
const offers = {}, banned = {}
const files = ['dune_factions.js', 'dune_wikidesert.js', 'dune_wikismall.js', 'dune_water_poison.js'].map(read)
sandbox(files, () => Object.assign(events(), {
  Ingredient: { of: x => x }, WAR_PRICES: { normal: { sell: 10, buy: 12 } }, warMarket: () => ({ state: 'normal' }), warGet: () => ({}),
  opsLoad: () => ({ done: new Proxy({}, { get: () => true }) }), housePrice: (p, f, id, n) => n
}), ctx => {
  Object.assign(banned, vm.runInContext('CARAVAN_BANNED', ctx))
  for (const f of ['fremen', 'atreides', 'corrino', 'smugglers', 'bene_gesserit', 'harkonnen']) {
    offers[f] = {}
    for (const rank of [0, 100]) {
      ctx.p = { persistentData: { getInt: () => rank, getString: () => '' }, server: any() }
      offers[f][rank] = vm.runInContext(`offers('${f}', p)`, ctx)
    }
  }
})
console.log(JSON.stringify({ recipes, removed, offers, banned }))
