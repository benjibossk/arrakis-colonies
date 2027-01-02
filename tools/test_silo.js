// The spice silo of a colony (mods-src/dune-pillards/.../silo, dune_silo.js): node tools/test_silo.js
// 1. the sums, in Java, and a long game of two players  2. the script: closed by default, the switch, the door for the
// next lots  3. words, screen, recipe, guide  4. the 40 models  5. injected defects: each must be seen
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os'), zlib = require('zlib')
const assert = require('assert'), { execFileSync } = require('child_process')
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r/g, '')
const RES = 'mods-src/dune-pillards/src/main/resources/', SRC = 'mods-src/dune-pillards/src/main/java/fr/dune/pillards/silo/'
const ROOMS = [300, 600, 1200, 2000, 3000], HUT = 'dune_pillards:blockhutspicesilo', TYPE = 'dune_pillards:spicesilo'

// ---------- 1. the sums ----------
const CHECK = `
import fr.dune.pillards.silo.SiloRules;
import java.util.Random;
public class SiloCheck {
    static void is(boolean ok, String what) { if (!ok) throw new AssertionError(what); }
    public static void main(String[] args) {
        int[] rooms = {0, ${ROOMS.join(', ')}};
        is(SiloRules.MAX_LEVEL == 5, "five levels");
        for (int i = 0; i < 6; i++) is(SiloRules.capacity(i) == rooms[i], "room of level " + i);
        is(SiloRules.capacity(-1) == 0 && SiloRules.capacity(9) == 3000, "level out of range");
        is(SiloRules.room(900, 600) == 0, "a silo over its room takes nothing");
        is(SiloRules.depositBlocks(8, 5, 100) == 0 && SiloRules.depositBlocks(100, 5, 17) == 1, "a block goes in whole or not at all");
        is(SiloRules.change(Integer.MIN_VALUE, 50, 300) == -50 && SiloRules.change(Integer.MAX_VALUE, 50, 300) == 250, "a change beyond the edges");
        // two players, three systems, levels that go up and down: the spice of the world never changes
        Random dice = new Random(7);
        for (int game = 0; game < 300; game++) {
            int stock = 0, level = 1, given = 0;
            int[] loose = {dice.nextInt(2300), dice.nextInt(300)}, blocks = {dice.nextInt(200), dice.nextInt(20)};
            int all = loose[0] + loose[1] + 9 * (blocks[0] + blocks[1]);
            for (int step = 0; step < 400; step++) {
                int p = dice.nextInt(2), cap = SiloRules.capacity(level), was = stock;
                int asked = new int[] {1, 64, Integer.MAX_VALUE}[dice.nextInt(3)];
                switch (dice.nextInt(5)) {
                    case 0, 1 -> {
                        int in = SiloRules.depositLoose(asked, loose[p], SiloRules.room(stock, cap));
                        loose[p] -= in; stock += in;
                        int b = SiloRules.depositBlocks(asked - in, blocks[p], SiloRules.room(stock, cap));
                        blocks[p] -= b; stock += b * SiloRules.BLOCK;
                        is(in >= 0 && b >= 0 && (long) in + b * 9L <= asked, "never more than asked");
                        is(stock <= Math.max(cap, was), "never above the room");
                    }
                    case 2 -> {
                        int out = SiloRules.withdraw(asked, stock, dice.nextInt(500));
                        is(out >= 0 && out <= asked, "never more than asked, out");
                        stock -= out; loose[p] += out;
                    }
                    case 3 -> { int d = SiloRules.change(dice.nextInt(801) - 400, stock, cap); stock += d; given += d; is(d <= 0 || stock <= cap, "a system never fills above the room"); }
                    default -> level = Math.max(0, Math.min(5, level + dice.nextInt(3) - 1));
                }
                is(stock >= 0 && loose[0] >= 0 && loose[1] >= 0 && blocks[0] >= 0 && blocks[1] >= 0, "nothing below zero");
                is(stock + loose[0] + loose[1] + 9 * (blocks[0] + blocks[1]) == all + given, "no spice lost or made");
            }
        }
    }
}`
const jdk = process.env.JAVA_HOME || 'D:/Dev/jdk/jdk-21.0.13.1+2'
function sums(src) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'silo-'))
  try {
    fs.writeFileSync(path.join(tmp, 'SiloRules.java'), src); fs.writeFileSync(path.join(tmp, 'SiloCheck.java'), CHECK)
    execFileSync(path.join(jdk, 'bin/javac'), ['-d', tmp, path.join(tmp, 'SiloRules.java'), path.join(tmp, 'SiloCheck.java')], { stdio: 'pipe' })
    execFileSync(path.join(jdk, 'bin/java'), ['-cp', tmp, 'SiloCheck'], { stdio: 'pipe' })
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
}

// ---------- the Java around the sums ----------
function wiring(get) {
  const mod = get('SiloModule.java'), msg = get('SiloMessage.java'), hut = get('SiloBuilding.java'), block = get('SiloBlock.java')
  assert(/in \? Action\.ACCESS_HUTS : Action\.MANAGE_HUTS/.test(msg) && /permissionNeeded\(\) \{\s*return right\(in\)/.test(msg), 'the rights')
  assert(/if \(in && !SiloBook\.isOpen\(\)\)/.test(msg), 'closed: nothing goes in, everything may come out')
  assert(/asked <= 0 \|\| !player\.isAlive\(\)/.test(msg), 'no negative number, no dead player')
  assert(/stock = 0;[\s\S]*addFreshEntity/.test(mod.split('void onDestroyed')[1]), 'a broken hut leaves the spice, once')
  assert(/setUnlimitedLifetime\(\)/.test(mod) && /setInvulnerable\(true\)/.test(mod), 'the spice on the ground stays')
  assert(/putInt\(TAG, stock\)/.test(mod) && /stock = Math\.max\(0, tag\.getInt\(TAG\)\)/.test(mod), 'the stock is saved')
  ;['change', 'moved'].forEach(f => assert(/markDirty\(\)/.test(mod.split(new RegExp('(?:int|void) ' + f + '\\('))[1].split('\n    }')[0]), f + ' marks the colony to be saved'))
  assert(/isComponentsPatchEmpty/.test(mod), 'a marked stack stays with its owner')
  assert(/if \(SiloBook\.isOpen\(\)\) super\.requestUpgrade/.test(hut) && /SiloBook\.isOpen\(\)/.test(block), 'closed: no new work')
}

// ---------- 2. the script ----------
function script(src) {
  const calls = [], told = [], on = {}, data = {}
  const Book = { setOpen: v => calls.push(v), silos: (l, id) => id == 1 ? ['a', 'b', 'gone'] : [], stock: (l, p) => ({ a: 40, b: 900, gone: -1 })[p], capacity: (l, p) => p == 'a' ? 300 : 600, change: (l, p, n) => n }
  const s = { persistentData: { getBoolean: k => !!data[k], putBoolean: (k, v) => { data[k] = v } } }
  const node = name => ({ name, kids: {}, requires(f) { this.guard = f; return this }, then(k) { this.kids[k.name] = k; return this }, executes(f) { this.run = f; return this } })
  const make = book => {
    const c = vm.createContext({ Java: { tryLoadClass: () => book }, TR: k => ({ k, color() { return this } }), console,
      ServerEvents: { loaded: f => { on.loaded = f }, commandRegistry: f => { on.cmd = f } } })
    vm.runInContext(src, c); return c
  }
  const c = make(Book); let cmd
  on.loaded({ server: s }); assert.deepStrictEqual(calls, [false], 'a new world: closed')
  on.cmd({ commands: { literal: node }, register: r => { cmd = r } })
  assert(cmd.name == 'dune_silo' && !cmd.guard({ hasPermission: n => n < 2 }), 'for operators only')
  const ctx = { source: { server: s, sendSystemMessage: t => told.push(t.k) } }
  cmd.kids.on.run(ctx); assert(data.dune_silo === true && calls.pop() === true); on.loaded({ server: s }); assert.strictEqual(calls.pop(), true, 'still open after a restart')
  cmd.kids.off.run(ctx); assert(data.dune_silo === false && calls.pop() === false); assert.deepStrictEqual(told, ['silo.on', 'silo.off'])
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.siloList({}, 1))), [{ pos: 'a', stock: 40, room: 260 }, { pos: 'b', stock: 900, room: 0 }])
  assert.strictEqual(c.siloMove({}, 'a', -12.7), -12, 'whole spice only')
  const old = make(null); on.loaded({ server: s }); assert.strictEqual(old.siloMove({}, 'a', 5), 0); assert.deepStrictEqual(Array.from(old.siloList({}, 1)), [], 'an older mod breaks nothing')
}

// ---------- 3. words, screen, recipe, guide ----------
function words() {
  const dir = path.join(root, RES, 'assets/dune_pillards/lang'), langs = fs.readdirSync(dir), java = ['SiloWindow', 'SiloMessage', 'SiloBlock', 'SiloBuilding'].map(f => read(SRC + f + '.java')).join('\n')
  const xml = read(RES + 'assets/dune_pillards/gui/silo.xml')
  const keys = ['block.' + HUT.replace(':', '.'), 'block.minecolonies.blockhutspicesilo', 'com.dune_pillards.building.spicesilo', 'com.dune_pillards.building.spicesilo.desc', 'com.minecolonies.coremod.info.com.dune_pillards.building.spicesilo.0']
    .concat('held give take all carried next top closed unbuilt full no_right no_taking no_pockets no_spice ready in out'.split(' ').map(k => 'dune_pillards.silo.' + k))
  ;(xml.match(/\$\(dune_pillards\.[\w.]+\)/g) || []).forEach(k => assert(keys.includes(k.slice(2, -1)), k))
  ;(java.match(/"dune_pillards\.silo\.[a-z_]+"/g) || []).forEach(k => assert(keys.includes(k.slice(1, -1)), k))
  assert.strictEqual(langs.length, 11)
  langs.forEach(l => {
    const d = JSON.parse(fs.readFileSync(path.join(dir, l), 'utf8'))
    keys.forEach(k => assert(d[k], l + ': ' + k))
    ;['carried', 'in', 'out'].forEach(k => assert.strictEqual(d['dune_pillards.silo.' + k].split('%s').length, 2, l + ': ' + k))
    assert(/%1\$s.*%2\$s/.test(d['dune_pillards.silo.next']), l)
    const info = d['com.minecolonies.coremod.info.com.dune_pillards.building.spicesilo.0']
    ROOMS.forEach(n => assert(info.includes(String(n)), l + ': ' + n))
    const pages = JSON.parse(read('server/kubejs/assets/dune/patchouli_books/guide/' + l.slice(0, 5) + '/entries/epice.json')).pages.filter(p => p.anchor == 'silo')
    assert.strictEqual(pages.length, 1, l + ': guide'); ROOMS.forEach(n => assert(pages[0].text.includes('$(l)' + n + '$()'), l + ': guide ' + n)); assert(pages[0].text.includes('$(l)7$()'))
    const game = JSON.parse(read('server/kubejs/assets/dune/lang/' + l)); assert(game['dune.silo.on'] && game['dune.silo.off'], l)
  })
  ;(xml.match(/dune_pillards:textures\/[\w/]+\.png/g) || []).forEach(f => assert(fs.existsSync(path.join(root, RES, 'assets/dune_pillards', f.split(':')[1])), f))
  const ids = new Set((xml.match(/ id="\w+"/g) || []).map(x => x.slice(5, -1)))
  ;['in_1', 'in_64', 'in_all', 'out_1', 'out_64', 'out_all', 'build', 'name', 'editName', 'inventory', 'stock', 'status', 'next', 'carried', 'gauge'].forEach(i => assert(ids.has(i), 'the screen lacks ' + i))
  const r = JSON.parse(read(RES + 'data/dune_pillards/recipe/blockhutspicesilo.json'))
  assert(r.result.id == HUT && r.key.B.item == 'dunemm:spice_block' && r.pattern.join('').split('X').length == 8)
  assert.strictEqual(JSON.parse(read(RES + 'data/dune_pillards/loot_table/blocks/blockhutspicesilo.json')).pools[0].entries[0].name, HUT)
}

// ---------- 4. the models ----------
function nbt(b) {
  let i = 0
  const n = { 1: () => b.readInt8((i += 1) - 1), 2: () => b.readInt16BE((i += 2) - 2), 3: () => b.readInt32BE((i += 4) - 4), 4: () => b.readBigInt64BE((i += 8) - 8), 5: () => b.readFloatBE((i += 4) - 4), 6: () => b.readDoubleBE((i += 8) - 8) }
  const str = () => { const l = b.readUInt16BE(i); i += 2 + l; return b.toString('utf8', i - l, i) }
  const raw = w => { const l = n[3]() * w; i += l; return b.subarray(i - l, i) }
  const val = t => {
    if (n[t]) return n[t]()
    if (t == 7) return raw(1); if (t == 8) return str(); if (t == 11) return raw(4); if (t == 12) return raw(8)
    if (t == 9) { const k = n[1](), l = n[3](), o = []; for (let j = 0; j < l; j++) o.push(val(k)); return o }
    const o = {}; for (let k = n[1](); k; k = n[1]()) { const name = str(); o[name] = val(k) } return o
  }
  i = 1; str(); return val(10)
}
const PACKS = path.join(root, RES, 'blueprints/dune_pillards')
function model(r, pack, level) {
  const where = pack + ' ' + level, file = 'craftsmanship/storage/silo' + level + '.blueprint', at = r.optional_data.structurize.primary_offset
  const size = r.size_x * r.size_y * r.size_z, cell = (x, y, z) => r.blocks.readUInt16BE(2 * (x + r.size_x * (z + r.size_z * y)))
  assert(r.size_x == 27 && r.size_z == 27, where + ': ground'); let huts = 0
  for (let k = 0; k < size; k++) { const p = r.palette[r.blocks.readUInt16BE(2 * k)]; assert(p, where + ': palette'); if (p.Name == HUT) huts++ }
  assert.strictEqual(huts, 1, where + ': one hut'); assert.strictEqual(r.palette[cell(at.x, at.y, at.z)].Name, HUT, where + ': the hut at its anchor')
  assert(!r.palette.some(p => p.Name.startsWith('minecolonies:blockhut')), where + ': no other hut')
  const tiles = r.tile_entities.filter(t => t.x == at.x && t.y == at.y && t.z == at.z); assert.strictEqual(tiles.length, 1, where)
  const t = tiles[0], d = t.blueprintDataProvider
  assert(t.id == 'minecolonies:colonybuilding' && t.type == TYPE && t.pack == pack && t.path == file, where + ': tile')
  assert(d.pack == pack && d.path == file && d.schematicName == 'silo' + level && r.name == d.schematicName, where + ': data')
  assert(d.posTagMap.some(p => p.tagNameList.some(q => q.tagName == 'groundlevel')), where + ': ground level')
  assert(r.required_mods.includes('dune_pillards'), where)
  return at.x + ',' + at.y + ',' + at.z + ',' + JSON.stringify(r.palette[cell(at.x, at.y, at.z)].Properties)
}
const load = (style, level) => nbt(zlib.gunzipSync(fs.readFileSync(path.join(PACKS, style, 'craftsmanship/storage/silo' + level + '.blueprint'))))
function models() {
  const styles = fs.readdirSync(PACKS).filter(s => fs.existsSync(path.join(PACKS, s, 'pack.json'))); let n = 0
  styles.forEach(s => {
    const pack = JSON.parse(fs.readFileSync(path.join(PACKS, s, 'pack.json'), 'utf8')).name, anchors = new Set()
    for (let level = 1; level <= 5; level++) { anchors.add(model(load(s, level), pack, level)); n++ }
    assert.strictEqual(anchors.size, 1, s + ': the hut moves between two levels')
  })
  return n
}

const rules = read(SRC + 'SiloRules.java'), js = read('server/kubejs/server_scripts/dune_silo.js'), java = f => read(SRC + f)
sums(rules); wiring(java); script(js); words(); const count = models()
assert(/id: 'silo'.*open: true/.test(read('server/kubejs/server_scripts/dune_lots_engine.js')), 'open since its server trial')

// ---------- 5. injected defects ----------
const swap = (src, a, b) => { const out = src.replace(a, b); assert(out != src, 'the defect changes something: ' + a); return out }
const one = (file, a, b) => () => wiring(f => f == file ? swap(java(f), a, b) : java(f))
const DEFECTS = {
  'a level holds another number': () => sums(swap(rules, '1200', '1100')),
  'room below zero': () => sums(swap(rules, 'Math.max(0, capacity - stock)', 'capacity - stock')),
  'a block goes in for less than it is worth': () => sums(swap(rules, 'Math.min(asked, room) / BLOCK', '(Math.min(asked, room) + BLOCK - 1) / BLOCK')),
  'more comes out than it holds': () => sums(swap(rules, 'Math.min(stock, pockets)', 'pockets')),
  'a system takes more than it holds': () => sums(swap(rules, '-Math.min(stock, ', '-Math.max(stock, ')),
  'anybody takes': one('SiloMessage.java', 'Action.MANAGE_HUTS', 'Action.ACCESS_HUTS'),
  'closed, but spice goes in': one('SiloMessage.java', 'in && !SiloBook.isOpen()', 'false'),
  'the stock is not saved': one('SiloModule.java', 'tag.putInt(TAG, stock)', ''),
  'the spice fades on the ground': one('SiloModule.java', 'drop.setUnlimitedLifetime();', ''),
  'a hut broken twice pays twice': one('SiloModule.java', /stock = 0;/, ''),
  'open in a new world': () => script(swap(js, 'setOpen(siloOn(e.server))', 'setOpen(true)')),
  'a player has the switch': () => script(swap(js, 'hasPermission(2)', 'hasPermission(0)')),
  'the switch forgets the mod': () => script(swap(js, 'SILO_BOOK.setOpen(on)', 'on')),
  'the model of another level': () => model(load('fremen_sietch', 2), 'Fremen - Sietch', 3),
  'the model of another style': () => model(load('fremen_sietch', 2), 'House Corrino - Kaitain', 2)
}
Object.keys(DEFECTS).forEach(name => { let seen = null; try { DEFECTS[name]() } catch (e) { seen = e } assert(seen && !/changes something/.test(seen.message), 'not seen: ' + name + (seen ? ' ' + seen.message : '')); if (process.env.SHOW) console.log(name + ': ' + String(seen.stderr || seen.message).split('\n')[0]) })
console.log('silo: ' + count + ' models, 120000 moves without a loss, 11 languages; ' + Object.keys(DEFECTS).length + ' defects seen')
