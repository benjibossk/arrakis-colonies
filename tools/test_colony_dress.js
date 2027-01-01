// The colonies of the players wear a House, and their mercenaries too (server_scripts/dune_colony_dress.js).
// node tools/test_colony_dress.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '..'), KJS = path.join(root, 'server/kubejs/server_scripts')
const read = f => fs.readFileSync(path.join(KJS, f), 'utf8')
const PAUL = '11111111-0000-4000-8000-000000000001', TOWN = 'a7e1de50-0000-4000-8000-00000ca1ada0'

const compound = d => ({ d, getString: k => d[k] || '', putString: (k, v) => { d[k] = String(v) } })
function world(source) {
  const ticks = [], colonies = [], ents = [], data = {}
  const store = { getCompound: k => compound(data[k] ? data[k].d : {}), put: (k, v) => { data[k] = v } }
  const server = { persistentData: store, getAllLevels: () => [{ getAllEntities: () => ents }] }
  const Component = { literal: t => ({ t, insertion: i => ({ t, getStyle: () => ({ getInsertion: () => i }) }) }) }
  const ctx = vm.createContext({
    Java: { loadClass: () => ({ getInstance: () => ({ getAllColonies: () => colonies }) }) },
    ServerEvents: { tick: f => ticks.push(f), commandRegistry: () => {} }, BlockEvents: { rightClicked: () => {} },
    Component, Item: { of: id => ({ id }) }, console: { info: () => {}, error: m => { throw new Error(m) } }
  })
  vm.runInContext(read('dune_colonies.js') + '\n' + read('dune_pillards.js') + '\n' + source + '\nthis.lames = DUNE_LAME_GARDE; this.free = cdrFree', ctx)
  return {
    ctx, ents,
    oath: (id, h) => { if (!data.dune_oaths) data.dune_oaths = compound({}); data.dune_oaths.d[id] = h },
    colony: (owner, pack, style) => {
      const c = { style: style || 'default', names: 'default', renamed: 0, dirty: 0, getDimension: () => ({ location: () => 'dune:arrakis' }), getID: () => colonies.indexOf(c) + 1,
        getPermissions: () => ({ getOwner: () => owner }), getStructurePack: () => pack, getTextureStyleId: () => c.style, getWorld: () => ({ getServer: () => server }),
        setTextureStyle: s => { c.style = s }, setNameStyle: s => { c.names = s }, markDirty: () => { c.dirty++ } }
      colonies.push(c)
      return c
    },
    wait: () => { for (let i = 0; i < 400; i++) ticks.forEach(f => f({ server })) }
  }
}

function check(source) {
  const w = world(source)
  const sworn = w.colony(PAUL, 'Any style'), pack = w.colony('x', 'House Harkonnen - Giedi Prime'), free = w.colony('y', 'Any style')
  const town = w.colony(TOWN, 'House Atreides - Caladan'), chosen = w.colony(PAUL, 'Any style', 'corrino')
  w.oath(PAUL, 'bene_gesserit')
  w.wait()
  assert.deepStrictEqual([sworn, pack, free, chosen].map(c => c.style), ['benegesserit', 'harkonnen', 'contrebande', 'corrino'])
  assert.strictEqual(town.style, 'default', 'a town being built dresses its people itself')
  assert.strictEqual(sworn.names, 'benegesserit')
  assert.deepStrictEqual([sworn, free].map(c => w.ctx.free(c)), [false, true], 'only the plain clothes take no side')
  const before = sworn.dirty
  w.wait()
  assert.strictEqual(sworn.dirty, before, 'dressed once')
  w.oath('y', 'smugglers'); w.oath(PAUL, 'fremen')
  w.wait()
  assert.deepStrictEqual([sworn.style, chosen.style, w.ctx.free(free)], ['fremen', 'corrino', false], 'the oath and the defection are followed')
  sworn.style = 'default'   // "reset" in the town hall
  w.wait()
  assert.strictEqual(sworn.style, 'fremen')
  sworn.style = 'atreides'  // /dune_tenue
  w.wait()
  assert.strictEqual(sworn.style, 'atreides', 'a choice made by hand stays')

  const hire = c => {
    const m = { type: 'minecolonies:mercenary', name: null, hand: '', drop: 1, n: 0, getColony: () => c, getCustomName: () => m.name, setCustomName: n => { m.name = n; m.n++ },
      getTags: () => ({ contains: () => false }), setItemSlot: (s, i) => { assert.strictEqual(s, 'mainhand', 'the armour stays: it protects'); m.hand = i.id }, setDropChance: (s, v) => { m.drop = v } }
    w.ents.push(m)
    return m
  }
  const a = hire(chosen), b = hire(null), d = hire({ getTextureStyleId: () => 'benegesserit' })
  w.wait()
  assert.deepStrictEqual([a, b, d].map(m => [m.name.getStyle().getInsertion(), m.hand, m.drop, m.n]), [
    ['dune:corrino/knight', 'dune:lame_sardaukar', 0, 1], ['dune:contrebande/knight', 'dune:lame_contrebande', 0, 1], ['dune:benegesserit/knight', 'dune:lame_gom_jabbar', 0, 1]])
  w.wait()
  assert.strictEqual(a.n, 1, 'dressed once')
  chosen.style = 'harkonnen'   // the colony changes its House: those already hired change too
  w.wait()
  assert.deepStrictEqual([a.name.getStyle().getInsertion(), a.hand, a.n, b.n], ['dune:harkonnen/knight', 'dune:' + w.ctx.lames.harkonnen, 2, 1])
}
const script = read('dune_colony_dress.js')
check(script)

// the looks exist: textures of the guards, outfit in relief, blades
const rules = JSON.parse(fs.readFileSync(path.join(root, 'mods-src/dune-pillards/src/main/resources/assets/dune_pillards/relief/_regles.json'), 'utf8')).citoyens
const items = fs.readFileSync(path.join(root, 'server/kubejs/startup_scripts/dune_items.js'), 'utf8'), lames = world(script).ctx.lames
const java = fs.readFileSync(path.join(root, 'mods-src/dune-pillards/src/main/java/fr/dune/pillards/PnjRenderer.java'), 'utf8')
Object.keys(lames).forEach(h => {
  const style = h == 'bene_gesserit' ? 'benegesserit' : h
  ;['knight', 'archer', 'druid'].forEach(j => {
    assert(rules[style][j], style + '/' + j + ' has no outfit')
    ;['a', 'b', 'd', 'w'].forEach(v => ['male', 'female'].forEach(g =>
      assert(fs.existsSync(path.join(root, `server/kubejs/assets/minecolonies/textures/entity/citizen/${style}/${j}${g}1_${v}.png`)), `${style}/${j}${g}1_${v}`)))
  })
  assert(items.includes(lames[h] + ':'), lames[h])
  assert(java.includes(`"${style}", "${lames[h]}"`), 'the client draws another blade for ' + style)
})
// no soldier of ours is called with an iron sword in the hand
fs.readdirSync(KJS).forEach(f => assert(!/HandItems:\[\{id:"minecraft:\w+_sword/.test(read(f)), f + ': a vanilla sword in the hand of a soldier'))

// ---------- defects put in on purpose ----------
const broken = [
  ['if (oath) return duneMaison(oath)', ''], ['|| CDR_FREE', "|| 'default'"], ["if (style == 'default') return true", ''],
  ["if (!was || cdrStyle(was) != style) return false", ''], ['return was != want', 'return false'], ['if (owner.indexOf(CDR_OURS) == 0) return', ''],
  ['DUNE_STYLE[h] || h', 'h'], ["== CDR_FREE\n", "!= ''\n"], ["house = 'contrebande'", "house = 'default'"], ["ent.setDropChance('mainhand', 0)", '']
]
broken.forEach(([a, b]) => {
  assert.strictEqual(script.split(a).length, 2, 'defect not placed: ' + a)
  let seen = false
  try { check(script.replace(a, b)) } catch (err) { seen = true }
  assert(seen, 'defect not seen: ' + a)
})
console.log('colony dress: ok, ' + broken.length + ' defects seen')
