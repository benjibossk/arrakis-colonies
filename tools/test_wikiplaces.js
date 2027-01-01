// The places of tools/gen_wikiplaces.py: what was built and never placed (cistern, qanat rings, troop carrier), and the
// places of tools/place_wikiplaces.py with their people, their texts and the missions played there.
// It sees nothing of Minecraft: the look, the generation and the flow of the water are only known in game.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const DATA = path.join(__dirname, '..', 'server', 'kubejs', 'data', 'dune');
const read = (p) => JSON.parse(fs.readFileSync(path.join(DATA, p), 'utf8'));
let bad = 0, done = 0;
const check = (ok, msg) => { done++; if (!ok) { bad++; console.log('FAIL', msg); } };

// a small reader of the saved templates: { size, blocks: Map 'x,y,z' -> block name }
function template(name) {
    const b = zlib.gunzipSync(fs.readFileSync(path.join(DATA, 'structure', `${name}.nbt`)));
    let at = 0;
    const u8 = () => b[at++], i16 = () => (at += 2, b.readInt16BE(at - 2)), i32 = () => (at += 4, b.readInt32BE(at - 4));
    const str = () => { const n = i16(); at += n; return b.toString('utf8', at - n, at); };
    const value = (t) => {
        if (t === 1) return u8();
        if (t === 2) return i16();
        if (t === 3) return i32();
        if (t === 4 || t === 6) return (at += 8, 0);
        if (t === 5) return (at += 4, 0);
        if (t === 7) { const n = i32(); at += n; return 0; }
        if (t === 8) return str();
        if (t === 9) { const of = u8(), n = i32(); return Array.from({ length: n }, () => value(of)); }
        if (t === 10) { const o = {}; for (;;) { const k = u8(); if (!k) return o; const key = str(); o[key] = value(k); } }
        const n = i32(); at += n * (t === 11 ? 4 : 8); return 0;
    };
    u8(); str();
    const root = value(10);
    const blocks = new Map(root.blocks.map((c) => [c.pos.join(), root.palette[c.state].Name]));
    const props = new Map(root.blocks.map((c) => [c.pos.join(), root.palette[c.state].Properties || {}]));
    const loot = root.blocks.filter((c) => c.nbt && c.nbt.LootTable).map((c) => c.nbt.LootTable);
    return { size: root.size, blocks, props, loot, tags: root.entities.map((e) => e.nbt.Tags || []) };
}

// name of the set: the templates of its pool, and its first layer over the ground (tools/test_buried.js says how it is reached)
const PLACES = {
    sietch_cistern: { templates: ['wpl_cistern'], open: 8 },
    qanat_ring: { templates: ['qanat_barrier_ring', 'qanat_barrier_ring_dry'], open: 3 },
    troop_carrier: { templates: ['wpl_troop_carrier'], open: 0 },
    onn_square: { templates: ['wpl_onn_square'], open: 5, beard: true },
    skull_tomb: { templates: ['wpl_skull_tomb'], open: 3, beard: true },
    gammu_keep: { templates: ['wpl_gammu_keep'], open: 8, beard: true },
    desert_watch: { templates: ['wpl_desert_watch'], open: 3, beard: true },
    no_chamber: { templates: ['wpl_no_chamber'], open: 13 }
};
const sets = {};
for (const f of fs.readdirSync(path.join(DATA, 'worldgen', 'structure_set'))) sets[`dune:${f.slice(0, -5)}`] = read(`worldgen/structure_set/${f}`);
const mine = Object.keys(PLACES).map((n) => `dune:${n}`);
const biomesOf = (set) => sets[set].structures.flatMap((e) => read(`tags/worldgen/biome/${read(`worldgen/structure/${e.structure.split(':')[1]}.json`).biomes.split(':')[1]}.json`).values);
for (const [name, p] of Object.entries(PLACES)) {
    const structure = read(`worldgen/structure/${name}.json`), set = sets[`dune:${name}`];
    check(!!set && set.structures[0].structure === `dune:${name}`, `${name}: no structure_set, it is never placed`);
    if (!set) continue;
    const pool = read(`worldgen/template_pool/${name}/start.json`).elements.map((e) => e.element.location.split(':')[1]);
    check(pool.join() === p.templates.join(), `${name}: the pool holds ${pool}`);
    for (const { element } of read(`worldgen/template_pool/${name}/start.json`).elements) {
        const open = (element.ground_level_delta === undefined ? 1 : element.ground_level_delta) - structure.start_height.absolute;
        check(open === p.open, `${name}: layer ${open} of ${element.location} is the first over the ground, expected ${p.open}`);
    }
    check(structure.terrain_adaptation === (p.beard ? 'beard_thin' : 'none'), `${name}: terrain adaptation ${structure.terrain_adaptation}`);
    const foot = set.placement.ground.footprint;
    for (const t of pool) {
        const [x, , z] = template(t).size;
        check(foot.x1 === 0 && foot.z1 === 0 && foot.x2 >= x - 1 && foot.z2 >= z - 1, `${name}: ${t} (${x} x ${z}) hangs past the footprint`);
    }
    const avoided = set.placement.clear_of.map((c) => c.set);
    // the big sites that can stand in one of its biomes
    for (const other of ['arrakeen', 'arrakis_sites', 'sietch_tabr', 'alia_temple'].filter((o) => biomesOf(`dune:${o}`).some((x) => biomesOf(`dune:${name}`).includes(x)))) {
        check(avoided.includes(`dune:${other}`), `${name}: does not keep clear of ${other}`);
    }
    for (const other of avoided.filter((o) => mine.includes(o))) check(!sets[other].placement.clear_of.some((c) => c.set === `dune:${name}`), `${name} and ${other} ask each other forever`);
}

// the cistern: its floor is the top of the sand, the door of its lock one block over it
const c = template('wpl_cistern'), floor = PLACES.sietch_cistern.open - 1;
const doors = [...c.blocks].filter(([, n]) => n === 'create:copper_door').map(([k]) => k.split(',').map(Number));
check(doors.length > 0 && Math.min(...doors.map((d) => d[1])) === floor + 1, 'cistern: the lock door is not at the level of the sand');

// every part of the water barrier built is in a ring that is placed
const names = (t) => new Set(template(t).blocks.values());
const rings = [...names('qanat_barrier_ring'), ...names('qanat_barrier_ring_dry')];
for (const part of ['straight', 'corner', 'bridge', 'pump', 'dry']) {
    const lost = [...names(`qanat_barrier_${part}`)].filter((n) => !rings.includes(n));
    check(!lost.length, `qanat_barrier_${part}: ${lost} is in no placed ring`);
}
// the unturned parts stand in the rings block for block, the dry one in the breached ring only
const holds = (ring, part, ox, oz) => [...template(part).blocks].every(([k, n]) => {
    const [x, y, z] = k.split(',').map(Number);
    // z 4, the inner lip, is shared with the pump behind it
    return z > 3 || n === 'minecraft:air' || template(ring).blocks.get([x + ox, y, z + oz].join()) === n;
});
check(holds('qanat_barrier_ring', 'qanat_barrier_straight', 13, 0), 'ring: the north side lost its straight length');
check(holds('qanat_barrier_ring_dry', 'qanat_barrier_dry', 13, 0), 'breached ring: no dry length on its north side');
check(!holds('qanat_barrier_ring', 'qanat_barrier_dry', 13, 0), 'whole ring: it has a dry length');

// ---------- the new places ----------
const NEW = ['wpl_gammu_keep', 'wpl_onn_square', 'wpl_desert_watch', 'wpl_no_chamber', 'wpl_skull_tomb'];
const T = Object.fromEntries(NEW.map((n) => [n, template(n)]));
const solid = (t, k) => !!t.blocks.get(k) && !/(^|:)(air|cave_air|structure_void)$/.test(t.blocks.get(k));
// every chest or barrel names a table that exists
for (const n of [...NEW, 'wpl_cistern', 'wpl_troop_carrier']) {
    const loot = (T[n] || template(n)).loot;
    for (const l of loot) check(fs.existsSync(path.join(DATA, 'loot_table', `${l.split(':')[1]}.json`)), `${n}: no loot table ${l}`);
    if (n !== 'wpl_onn_square' && n !== 'wpl_skull_tomb') check(loot.length > 0, `${n}: nothing to take`);
}
// the river of Onn: no water block has a side or a floor the water can leave by
const leaks = (t) => [...t.blocks].filter(([, n]) => n === 'minecraft:water').filter(([k]) => {
    const [x, y, z] = k.split(',').map(Number);
    return [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]].some(([a, b, d]) => !solid(t, [x + a, y + b, z + d].join()));
}).map(([k]) => k);
const onn = T.wpl_onn_square;
check([...onn.blocks.values()].includes('minecraft:water'), 'onn: no river');
check(!leaks(onn).length, `onn: the water escapes at ${leaks(onn).slice(0, 5)}`);
const holed = { blocks: new Map(onn.blocks) };
const first = [...onn.blocks].find(([, n]) => n === 'minecraft:water')[0].split(',').map(Number);
holed.blocks.set([first[0], first[1] - 1, first[2]].join(), 'minecraft:air');
check(leaks(holed).length > 0, 'planted hole under the river not caught');
// the deck of the bridge runs unbroken, and its piers go down to the bed
for (let z = 47; z <= 67; z++) for (let x = 20; x <= 26; x++) check(solid(onn, `${x},8,${z}`), `bridge: no deck at ${x} ${z}`);
for (const z of [47, 53, 54, 60, 61, 67]) for (let y = 1; y < 8; y++) check(solid(onn, `23,${y},${z}`), `bridge: pier z ${z} broken at y ${y}`);
// every ladder hangs on a block
const STEP = { north: [0, 1], south: [0, -1], east: [-1, 0], west: [1, 0] };
for (const n of NEW) for (const [k, id] of T[n].blocks) {
    if (!/ladder$/.test(id)) continue;
    const [x, y, z] = k.split(',').map(Number), [a, d] = STEP[T[n].props.get(k).facing];
    check(solid(T[n], [x + a, y, z + d].join()), `${n}: ladder at ${k} hangs in the air`);
}

// ---------- the people and the texts ----------
const KUBE = path.join(__dirname, '..', 'server', 'kubejs'), SCRIPT = (f) => fs.readFileSync(path.join(KUBE, 'server_scripts', f), 'utf8').replace(/\r/g, '');
const WPL = SCRIPT('dune_wikiplaces.js');
const list = (name) => JSON.parse(WPL.match(new RegExp(`const ${name} = (\\[[^\\n]*\\])\\n`))[1].replace(/'/g, '"'));
const jobs = list('WPL_JOBS'), seen = list('WPL_SEEN').map((l) => l[0]);
const known = [...jobs.map((j) => `wpl_${j}`), 'wpl_guard', 'wpl_clue', 'wpl_chamber', ...seen.map((n) => `wpl_${n}_seen`)];
const tags = NEW.flatMap((n) => T[n].tags);
for (const t of tags) {
    check(t.includes('wpl') && !t.includes('dune_spawn'), `marker ${t}: must carry wpl and never dune_spawn`);
    for (const k of t.filter((x) => x !== 'wpl')) check(known.includes(k), `marker ${k}: nothing reads it`);
    // a woken marker is killed: it must not carry anything else
    if (t.some((k) => jobs.includes(k.slice(4)) || k === 'wpl_guard')) check(t.length === 2, `marker ${t}: woken and killed with another role on it`);
}
for (const k of known) check(tags.some((t) => t.includes(k)), `${k}: no marker, never happens`);
for (const lang of fs.readdirSync(path.join(KUBE, 'assets', 'dune', 'lang'))) {
    const words = JSON.parse(fs.readFileSync(path.join(KUBE, 'assets', 'dune', 'lang', lang), 'utf8'));
    for (const key of [...seen.map((n) => `seen.${n}`), 'clue', 'chamber']) check(!!words[`dune.wpl.${key}`], `${lang}: no dune.wpl.${key}`);
    for (const j of jobs) check(!!words[`dune.errant.${j}`], `${lang}: no dune.errant.${j}`);
    for (const a of ['%1$s', '%2$s']) check(words['dune.wpl.clue'].includes(a), `${lang}: the clue lost ${a}`);
}
// the spots of the script are those of the generator, each with a floor and room to stand
const py = fs.readFileSync(path.join(__dirname, 'place_wikiplaces.py'), 'utf8');
const SPOT_IN = { square: ['wpl_onn_square', 4], bridge: ['wpl_onn_square', 8], keep: ['wpl_gammu_keep', 7], watch: ['wpl_desert_watch', 2] };
for (const [spot, [n, floor]] of Object.entries(SPOT_IN)) {
    const js = WPL.match(new RegExp(`${spot}: \\[(\\d+), (\\d+)\\]`)), of = py.match(new RegExp(`'${spot}': \\((\\d+), ?(\\d+)\\)`));
    check(!!js && !!of && js[1] === of[1] && js[2] === of[2], `spot ${spot}: script and generator disagree`);
    if (!js) continue;
    check(solid(T[n], `${js[1]},${floor},${js[2]}`), `spot ${spot}: no floor`);
    for (const up of [1, 2]) check(!solid(T[n], `${js[1]},${floor + up},${js[2]}`) || /ladder$/.test(T[n].blocks.get(`${js[1]},${floor + up},${js[2]}`)), `spot ${spot}: no room at ${up}`);
}

// ---------- the missions, on a world made of nothing ----------
const vm = require('vm');
function boot(world, defect) {
    let wpl = WPL;
    if (defect) { check(wpl.includes(defect[0]), `defect not found: ${defect[0]}`); wpl = wpl.replace(defect[0], () => defect[1]); }
    const ops = SCRIPT('dune_ops.js'), stp = SCRIPT('dune_storyplaces.js');
    const cut = (src, name) => { const a = src.indexOf(`function ${name}(`); return src.slice(a, src.indexOf('\n}\n', a) + 3); };
    const places = ['dune_story_c4.js', 'dune_story_c6.js', 'dune_story_c7.js', 'dune_story_c8.js'].map((f) => {
        const src = SCRIPT(f), a = src.indexOf('Object.assign(OPS_PLACES');
        return src.slice(a, src.indexOf('\n})\n', a) + 4);
    });
    const box = {
        console, Math, OPS_PLACES: {}, OPS_ARRAKIS: 'a', OPS_GIEDI: 'g', garde: () => 'guard', ServerEvents: { tick: () => {} },
        DV_PLANETS: Object.fromEntries(['arrakis', 'giedi', 'wallach', 'caladan', 'kaitain'].map((d) => [d, { dim: d, x: 0, z: 0 }])),
        TR: (k, ...a) => ({ key: k, args: a, color() { return this; } }), dvGive: require('./fake_give.js'), dvKeyOfDim: (d) => d,
        opsSteps: (run) => run.steps,
        opsFind: (s, name, x, z, dim) => { const f = world.found[name]; return f ? { dim: dim || 'a', x: f[0], z: f[1] } : null; },
        stpStart: () => (world.old ? null : { box: [0, 0, 0, 99, 40, 99], rot: 0 }),
        resultat: (s, cmd) => (world.near.some((t) => cmd.includes(`tag=${t},`)) ? 1 : 0),
        opsLoad: () => ({ run: world.run || null })
    };
    vm.createContext(box);
    vm.runInContext([...places, cut(ops, 'opsAround'), cut(ops, 'opsPlaces'), cut(stp, 'stpAt'), cut(stp, 'stpMove'), wpl].join('\n') +
        '\n;globalThis.out = { opsPlaces, wplWake, wplSpot, OPS_PLACES };', box);
    return box.out;
}
const level = { getUncachedNoiseBiome: () => ({ getRegisteredName: () => 'dune:erg' }) };
const server = { getLevel: () => level, commands: [], runCommandSilent(c) { this.commands.push(c); } };
const me = { x: 0, y: 70, z: 0 };
const run = (id, ...names) => ({ id, steps: names.map((place) => ({ place })), marks: [] });
const flat = (f) => { try { return f(); } catch (err) { check(false, `mission: ${err.message}`); return {}; } };
// every point found at the buildings: 300 blocks from the start, the temple and the village
const found = { alia_temple: [300, 0], veterans_district: [0, 0], onn_square: [640, 0], gammu_keep: [500, 500], desert_watch: [400, 0] };
const fresh = { found, old: false, near: [] };
const at = (id, ...names) => flat(() => boot(fresh).opsPlaces(server, me, run(id, ...names)));
let p = at('e4_order', 'e4_onn', 'temple');
check(p.e4_onn && p.e4_onn.x === 23 && p.e4_onn.z === 20, 'e4_onn: not on the square of the building');
check(p.e4_onn && p.e4_onn.cart && p.e4_onn.cart[0] === 22, 'e4_onn: the cart is not on the spot');
p = at('e4_friends', 'e4_bridge');
check(p.e4_bridge && p.e4_bridge.x === 23 && p.e4_bridge.z === 57, 'e4_bridge: not on the middle of the deck');
p = at('e5_keep', 'e5_keep');
check(p.e5_keep && p.e5_keep.x === 22 && p.e5_keep.z === 36 && p.e5_keep.dim === 'giedi', 'e5_keep: not in the keep');
const school = { school: [0, 0] };
Object.assign(found, school);
p = at('r6_watch', 'e6_edge', 'e6_grove');
check(p.e6_edge && p.e6_edge.x === 13 && p.e6_edge.z === 19, 'r6_watch: not at the station');
const road = p.e6_edge && p.e6_grove ? Math.hypot(p.e6_edge.x - p.e6_grove.x, p.e6_edge.z - p.e6_grove.z) : 0;
check(road >= 120 && road <= 500, `r6_watch: the report is run over ${road} blocks`);
p = at('r6_niushe', 'e6_edge', 'e6_grove');
check(p.e6_edge && !(p.e6_edge.x === 13 && p.e6_edge.z === 19), 'another mission was moved to the station');
// a world generated before: nothing of ours is there, the points are drawn as before
const before = (world, id, name, defect) => flat(() => boot(world, defect).opsPlaces(server, me, run(id, name)))[name];
const older = [['e4_order', 'e4_onn', 100, 300], ['e4_friends', 'e4_bridge', 1, 2000], ['r6_watch', 'e6_edge', 1, 1000]];
for (const world of [{ found: { alia_temple: [300, 0] }, old: false, near: [] }, { found, old: true, near: [] }]) {
    for (const [id, name] of older) {
        const q = before(world, id, name);
        check(!!q && !q.cart && !(q.x === 23 && q.z === 20), `${name}: no drawn point in an older world (${world.old ? 'no structure start' : 'not found'})`);
    }
}
const wrong = before({ found, old: true, near: [] }, 'e4_order', 'e4_onn', ['if (!start) return false', 'if (!start) start = { box: [0, 0, 0, 99, 40, 99], rot: 0 }']);
check(wrong && wrong.x === 23, 'planted defect (a building that is not there) not caught');
check(SCRIPT('dune_ops.js').includes('at.cart ? at.cart[0] : at.x - 6'), 'opsScene ignores the cart spot');

// ---------- what happens near a player ----------
const player = () => ({ username: 'P', x: 0, z: 0, level: { dimension: 'arrakis' }, persistentData: {}, said: [], tell(t) { this.said.push(t); } });
const visit = (near, found2, defect) => {
    const who = player(), game = { ...server, commands: [] }, out = boot({ found: found2, near }, defect);
    out.wplWake(game, who); out.wplWake(game, who);
    return { who, commands: game.commands };
};
let v = visit(['wpl', 'wpl_clue'], { no_chamber: [800, -400] });
check(v.who.said.length === 1 && v.who.said[0].args.join() === '800,-400', 'the clue is not told once, with its place');
v = visit(['wpl', 'wpl_clue'], {});
check(!v.who.said.length && !v.who.persistentData.wplClue, 'a clue to nowhere was told');
v = visit(['wpl', 'wpl_chamber'], {});
check(v.commands.filter((c) => c.startsWith('give P')).length === 2, 'the reward of the room is not given once only');
v = visit(['wpl', 'wpl_chamber'], {}, ['p.persistentData.wplChamber = 1', '']);
check(v.commands.filter((c) => c.startsWith('give P')).length === 4, 'planted defect (reward given again) not caught');
for (const j of jobs) check(v.commands.some((c) => c.includes(`dune.errant.${j}`)), `${j}: never woken`);

// ---------- the barrels of a mission ----------
// every step of the stories that puts barrels on the square, the bridge or in the keep
const STEPS = fs.readdirSync(path.join(KUBE, 'server_scripts')).filter((f) => /^dune_story.*\.js$/.test(f)).flatMap((f) =>
    [...SCRIPT(f).matchAll(/opsStep\('(\w+)', '(carry|use|search)', '(e4_onn|e4_bridge|e5_keep)', [^{\n]*(\{[^}\n]*\})/g)].map((m) => {
        const n = (key) => Number((m[4].match(new RegExp(`${key}: (\\d+)`)) || [])[1] || 0);
        return { id: m[1], kind: m[2], place: m[3], caches: n('caches'), loads: n('loads'), spread: n('spread') };
    }));
check(['e4_onn', 'e4_bridge', 'e5_keep'].every((pl) => STEPS.some((st) => st.place === pl)), 'no step with barrels was read for one of the places');
// the barrels as opsCaches puts them, on the template of the place laid at 0 0 0: its height map is the top block of each column
function barrels(step, n, seed, defect) {
    const tpl = T[step.place === 'e5_keep' ? 'wpl_gammu_keep' : 'wpl_onn_square'];
    let ops = SCRIPT('dune_ops.js');
    if (defect) { check(ops.includes(defect[0]), `defect not found: ${defect[0]}`); ops = ops.replace(defect[0], () => defect[1]); }
    const cut = (name) => { const a = ops.indexOf(`function ${name}(`); return ops.slice(a, ops.indexOf('\n}\n', a) + 3); };
    let r = seed;
    const random = () => (r = (r * 16807) % 2147483647) / 2147483647;
    const high = (s, at, x, z) => { for (let y = 60; y >= 0; y--) if (solid(tpl, `${x},${y},${z}`)) return y + 1; return 0; };
    const put = [];
    const box = {
        Math: Object.assign(Object.create(Math), { random }), opsMem: { clock: 0 }, TJ: () => '', opsHigh: high, opsLoaded: () => true,
        opsNow: () => null, opsClearMarks: () => {}, opsClear: () => {}, opsLantern: () => {}, opsUnmark: () => {},
        opsPut: (s, run, dim, x, y, z) => put.push([x, y, z]), opsMarkCount: (run, st) => (st.kind === 'carry' ? Math.ceil(st.loads * n) : st.caches),
        opsBlockId: (s, dim, x, y, z) => tpl.blocks.get(`${x},${y},${z}`)
    };
    vm.createContext(box);
    vm.runInContext(`${cut('opsSpot')}\n${cut('opsCaches')}\n` +
        `${WPL.slice(WPL.indexOf('function wplSpot('), WPL.indexOf('\n}\n', WPL.indexOf('function wplSpot(')) + 3)}\nglobalThis.opsCaches = opsCaches;`, box);
    const q = before({ found, old: false, near: [] }, step.place === 'e5_keep' ? 'e5_keep' : 'e4_order', step.place);
    // the building laid at 0 0 0: the point and its floors are those of the template
    box.opsCaches({ getLevel: () => ({ getBlock: (x, y, z) => ({ id: tpl.blocks.get(`${x},${y},${z}`) || 'minecraft:air' }) }) }, {}, step, q);
    return { put, tpl, q };
}
// a barrel stands on a block that is not water, and takes the place of nothing
const badly = (step, b) => b.put.filter(([x, y, z]) => !solid(b.tpl, `${x},${y - 1},${z}`) ||
    b.tpl.blocks.get(`${x},${y - 1},${z}`) === 'minecraft:water' || solid(b.tpl, `${x},${y},${z}`) || (Math.abs(x - b.q.x) === 2 && Math.abs(z - b.q.z) === 2));
for (const step of STEPS) for (let seed = 1; seed <= 40; seed++) {
    const b = barrels(step, 2, seed);
    const wrong = badly(step, b);
    check(!wrong.length && new Set(b.put.map((c) => c.join())).size === b.put.length, `${step.place} ${step.id} (seed ${seed}): barrel over nothing, over the river or two in one at ${wrong[0]}`);
}
const loose = STEPS.filter((st) => st.place === 'e4_bridge').some((st) => [1, 2, 3, 4, 5, 6, 7, 8].some((seed) =>
    badly(st, barrels(st, 2, seed, ["typeof wplSpot == 'function' ? wplSpot(at, run.caches.at) : null", 'null'])).length));
check(loose, 'planted defect (barrels of the bridge left free) not caught');

// ---------- the people of the keep while e5_keep is played there ----------
const held = { dim: 'giedi', x: 0, z: 0, spots: [[0, 8, 0]] };
const inKeep = (runNow, defect) => {
    const who = { ...player(), level: { dimension: 'giedi' } }, game = { ...server, commands: [] };
    boot({ found: {}, near: ['wpl'], run: runNow }, defect).wplWake(game, who);
    return game.commands;
};
const mission = { id: 'e5_keep', state: 'run', places: { e5_keep: held } };
let cmds = inKeep(mission);
check(!cmds.some((c) => /run guard$|run summon dune_creatures/.test(c)), 'e5_keep: people of the fort are woken during the mission');
for (const j of ['guard', ...jobs]) {
    check(cmds.some((c) => c.includes(`tag=wpl_who_${j},`) && c.endsWith('run kill @s')), `e5_keep: ${j} already awake is not taken away`);
    check(cmds.some((c) => c.includes(`tag=wpl_who_${j},`) && c.includes(`"wpl_${j}"`)), `e5_keep: ${j} leaves no marker to come back`);
}
for (const [what, runNow] of [['no mission', null], ['another mission', { ...mission, id: 'r6_watch' }], ['mission over', { ...mission, state: 'won' }],
    ['a world without the fort', { ...mission, places: { e5_keep: { dim: 'giedi', x: 0, z: 0 } } }]]) {
    cmds = inKeep(runNow);
    check(cmds.some((c) => c.includes('run guard')) && !cmds.some((c) => c.includes('wpl_who_guard,')), `${what}: the guards of the fort are not woken`);
}
cmds = inKeep(mission, ['if (!held) {', 'if (true) {']);
check(cmds.some((c) => c.includes('run guard')), 'planted defect (guards woken during the mission) not caught');

console.log(`${done} checks, ${bad} problem(s)`);
process.exit(bad ? 1 : 0);
