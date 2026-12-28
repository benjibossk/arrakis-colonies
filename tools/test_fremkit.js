// The fremkit that holds its tools (mods-src/dune-worms/.../kit, dune_crossing*.js): node tools/test_fremkit.js
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os')
const assert = require('assert'), { execFileSync } = require('child_process')
const root = path.join(__dirname, '..')
const read = f => fs.readFileSync(path.join(root, f), 'utf8')
const script = f => read('server/kubejs/server_scripts/' + f)
const kitDir = 'mods-src/dune-worms/src/main/java/fr/dune/worms/kit/'

// ---------- the pure rules, in Java ----------
const CHECK = `
import fr.dune.worms.kit.KitRules;
public class KitCheck {
    static void is(boolean ok, String what) { if (!ok) throw new AssertionError(what); }
    public static void main(String[] args) {
        is(KitRules.SIZE == 18, "size");
        is(KitRules.menuSlot(0) == 45 && KitRules.menuSlot(8) == 53 && KitRules.menuSlot(40) == -1, "menu slot");
        is(KitRules.frozen(45, false, 0, 0), "the kit cannot be picked up");
        is(KitRules.frozen(47, true, 5, 2), "nor swapped by a number key from its own slot");
        is(KitRules.frozen(3, true, 2, 2), "nor reached by its number key from the load");
        is(KitRules.frozen(3, true, 40, 40), "nor reached by the other-hand key");
        is(!KitRules.frozen(3, true, 1, 2), "another number key is free");
        is(!KitRules.frozen(3, false, 2, 2), "button 2 without swap is free");
        is(!KitRules.frozen(46, false, 0, 0), "another slot is free");
        is(!KitRules.frozen(-999, false, 0, 40), "outside click with a kit in the other hand");
        is(KitRules.spills(true, 0) && KitRules.spills(true, -3), "destroyed: spills");
        is(!KitRules.spills(true, 5), "picked up or despawned: keeps");
        is(!KitRules.spills(false, 0), "unloaded: keeps");
    }
}`
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-'))
const jdk = process.env.JAVA_HOME || 'D:/Dev/jdk/jdk-21.0.13.1+2'
fs.writeFileSync(path.join(tmp, 'KitCheck.java'), CHECK)
execFileSync(path.join(jdk, 'bin/javac'), ['-d', tmp, path.join(root, kitDir, 'KitRules.java'), path.join(tmp, 'KitCheck.java')])
execFileSync(path.join(jdk, 'bin/java'), ['-cp', tmp, 'KitCheck'], { stdio: 'pipe' })
fs.rmSync(tmp, { recursive: true, force: true })

// ---------- the Java side keeps to its own rules ----------
const menu = read(kitDir + 'FremkitMenu.java'), kit = read(kitDir + 'Fremkit.java')
assert.ok(/KitRules\.frozen\(slot, type == ClickType\.SWAP, button, kitSlot\)\) return;/.test(menu), 'the menu locks the kit')
assert.ok(/return Fremkit\.fits\(stack\);/.test(menu) && /slots\.set\(i, slot\)/.test(menu), 'only tools go in')
assert.ok(/getItem\(kitSlot\) == kit/.test(menu), 'the screen closes when the kit is gone')
assert.ok(/stack\.is\(TOOLS\) && !is\(stack\)/.test(kit), 'no kit in a kit')

// ---------- the standard set of a sealed kit is the one the old unpacking gave, and all of it fits ----------
const set = [...kit.matchAll(/add\(container, slot, "([^"]+)", (\d+)\)/g)].map(m => [m[1], Number(m[2])])
assert.deepStrictEqual(set, [['dune:stilltent', 1], ['dune:literjon', 2], ['dune_worms:thumper', 1], ['dune:wkd_paracompass', 1]])
const tag = JSON.parse(read('server/kubejs/data/dune/tags/item/fremkit_tools.json')).values.map(v => v.id || v)
set.forEach(s => assert.ok(tag.includes(s[0]), s[0] + ' may be put back'))
;['dune:maker_hook', 'dune:sand_snorkel', 'dunemm:crysknife'].forEach(id => assert.ok(tag.includes(id), id))
assert.ok(!tag.includes('dune:fremkit'))
JSON.parse(read('server/kubejs/data/dune/tags/item/fremkit_tools.json')).values.forEach(v => {
  if (typeof v == 'string') assert.ok(v.startsWith('minecraft:'), v + ' of a mod must not be required')
})

// ---------- nothing unpacks the kit any more ----------
fs.readdirSync(path.join(root, 'server/kubejs/server_scripts')).forEach(f =>
  assert.ok(!/rightClicked\('dune:fremkit'/.test(script(f)), f + ' still takes the right click'))

// ---------- the road reads what the kit holds ----------
const E = vm.createContext({})
vm.runInContext(script('dune_crossing_engine.js') + ';this.g = { crsWeigh, CRS_KIT }', E)
const { crsWeigh } = E.g
const plain = x => JSON.parse(JSON.stringify(x))
const one = holds => crsWeigh([{ id: 'dune:fremkit', n: 1, holds: holds }])
const full = one('dune:stilltent=1,dune:literjon=2,dune_worms:thumper=1,dune:wkd_paracompass=1')
assert.deepStrictEqual(plain(full.have), { tent: 1, water: 2, thumper: 1, compass: 1 }, 'the paracompass is a compass')
assert.strictEqual(full.weight, 6, 'the standard set weighs what a sealed kit weighs')
assert.strictEqual(crsWeigh([{ id: 'dune:fremkit', n: 1 }]).weight, 6)
const light = one('dune:literjon=1,dune:maker_hook=1')
assert.deepStrictEqual(plain(light.have), { water: 1 })
assert.strictEqual(light.weight, 1)
const empty = one('')
assert.deepStrictEqual(plain(empty.have), {}, 'an emptied kit gives nothing')
assert.strictEqual(empty.weight, 1)
assert.strictEqual(one('minecraft:lead=2,minecraft:lead=1').have.rope, 3)

// the game side reads the item
const G = vm.createContext({ Java: { loadClass: () => ({ CUSTOM_DATA: 'custom' }) }, CRS_KIT: E.g.CRS_KIT })
const code = script('dune_crossing.js').replace(/\r/g, '')
vm.runInContext(/const \$CrsData = .*\n/.exec(code)[0] + /function crsSlot\([\s\S]*?\n}\n/.exec(code)[0] + ';this.g = crsSlot', G)
const stack = (id, tag) => ({ id: id, getCount: () => 1, get: () => tag && { copyTag: () => ({ getBoolean: k => !!tag[k], getString: k => tag[k] || '' }) } })
assert.strictEqual(G.g(stack('dune:fremkit', null)).holds, undefined, 'never opened: sealed')
assert.strictEqual(G.g(stack('dune:fremkit', { dune_packed: true, dune_holds: 'minecraft:lead=1' })).holds, 'minecraft:lead=1')
assert.strictEqual(G.g(stack('dune:fremkit', { dune_packed: true })).holds, '', 'emptied is not sealed')
assert.ok(/out\.push\(crsSlot\(it\)\)/.test(code))
// Java writes the two marks, dune_crossing.js reads them by the same names
const kitJava = read(kitDir + 'Fremkit.java'), crossing = script('dune_crossing.js')
for (const key of ['dune_packed', 'dune_holds']) assert.ok(kitJava.includes(`"${key}"`) && crossing.includes(`'${key}'`), key + ' is not written and read')
console.log('fremkit: ok')
