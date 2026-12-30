// The bridge of the Royal Road (tools/place_rbr.py, dune_rbr_engine.js, dune_rbr.js): the templates hold the river and
// let a player walk out, the points of the scripts fit them, and the fall on a pretend server. It sees nothing of
// Minecraft: the look, the generation, the particles and the cart in the air are only known in game.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), vm = require('vm');
const DATA = path.join(__dirname, '..', 'server', 'kubejs', 'data', 'dune');
const SCRIPTS = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts');
const script = (f) => fs.readFileSync(path.join(SCRIPTS, f), 'utf8').replace(/\r/g, '');
let bad = 0, done = 0;
const check = (ok, msg) => { done++; if (!ok) { bad++; console.log('FAIL', msg); } };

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
    return { size: root.size, blocks: new Map(root.blocks.map((c) => [c.pos.join(), root.palette[c.state].Name])) };
}

const eng = vm.createContext({});
vm.runInContext(script('dune_rbr_engine.js'), eng);
const E = (code) => vm.runInContext(code, eng), J = (code) => JSON.parse(E(`JSON.stringify(${code})`));
const [SPAN, PATCH, WATER, CART, END, RIMS, CACHES, STONE, SIZE] =
    ['RBR_SPAN', 'RBR_PATCH', 'RBR_WATER', 'RBR_CART', 'RBR_END', 'RBR_RIMS', 'RBR_CACHES', 'RBR_STONE', 'RBR_SIZE'].map(J);
const DECK = E('RBR_DECK'), AIR = 'minecraft:air';

// the three templates and the two states of the bridge
const bridge = template('rbr_bridge'), standing = template('rbr_span'), fallen = template('rbr_span_broken');
check(bridge.size.join() === SIZE.join(), `RBR_SIZE ${SIZE} against the template ${bridge.size}`);
const patched = (patch) => {
    const out = new Map(bridge.blocks);
    for (const [k, v] of patch.blocks) { const p = k.split(',').map(Number); out.set([p[0] + PATCH[0], p[1] + PATCH[1], p[2] + PATCH[2]].join(), v); }
    return out;
};
const intact = bridge.blocks, broken = patched(fallen);
let differ = 0;
for (const [k, v] of patched(standing)) if (intact.get(k) !== v) differ++;
check(differ === 0, `rbr_span puts the bridge back as built: ${differ} blocks differ`);
check(standing.size.join() === fallen.size.join(), 'both patches cover the same box');
const gone = [];
for (let x = SPAN.x[0]; x <= SPAN.x[1]; x++) for (let y = SPAN.y[0]; y <= SPAN.y[1]; y++) for (let z = SPAN.z[0]; z <= SPAN.z[1]; z++) if (broken.get(`${x},${y},${z}`) !== AIR) gone.push(`${x},${y},${z}`);
check(gone.filter((k) => +k.split(',')[1] >= DECK - 1).length < 40, 'the broken patch leaves no road over the gap');

// the lists of the generator and of the scripts
const py = fs.readFileSync(path.join(__dirname, 'place_rbr.py'), 'utf8');
const pyStone = (py.match(/^STONE = [\s\S]*?$/m) || [''])[0];
const used = [...new Set(intact.values())].filter((n) => n !== AIR && n !== 'minecraft:ladder').sort();
check(used.every((n) => STONE.includes(n)), `every block of the bridge is protected: ${used.filter((n) => !STONE.includes(n))}`);
check(pyStone.length > 0 && STONE.length === new Set(STONE).size, 'the list of protected blocks');

// the river stays where it is put: beside and under every cell that is filled, a block or another cell that is filled
const inWater = (p) => [0, 1, 2].every((i) => p[i] >= WATER[0][i] && p[i] <= WATER[1][i]);
for (const [state, map] of [['intact', intact], ['broken', broken]]) {
    let leaks = 0, cells = 0;
    for (const [k, v] of map) {
        const p = k.split(',').map(Number);
        if (v !== AIR || !inWater(p)) continue;
        cells++;
        for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) {
            const q = [p[0] + dx, p[1] + dy, p[2] + dz], n = map.get(q.join());
            if (n === undefined || (n === AIR && !inWater(q))) leaks++;
        }
    }
    check(cells > 500 && leaks === 0, `${state}: ${cells} cells of water, ${leaks} leaks`);
}

// walking out: a step up of one block, a drop of three, the ladders, and swimming where the river runs
function reach(map, from, wet) {
    const at = (x, y, z) => map.get(`${x},${y},${z}`);
    const open = (x, y, z) => { const n = at(x, y, z); return n === AIR || n === 'minecraft:ladder' || (n === undefined && y >= DECK); };
    const water = (x, y, z) => wet && at(x, y, z) === AIR && inWater([x, y, z]);
    const holds = (x, y, z) => at(x, y, z) === 'minecraft:ladder' || water(x, y, z) || !open(x, y - 1, z);
    const seen = new Set([from.join()]), todo = [from];
    while (todo.length) {
        const [x, y, z] = todo.pop();
        const next = [];
        const climbs = at(x, y, z) === 'minecraft:ladder' || water(x, y, z);
        if (climbs && open(x, y + 1, z) && open(x, y + 2, z)) next.push([x, y + 1, z]);
        if ((at(x, y - 1, z) === 'minecraft:ladder' || water(x, y - 1, z)) && open(x, y, z)) next.push([x, y - 1, z]);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const a = x + dx, b = z + dz;
            if (a < 0 || b < 0 || a >= SIZE[0] || b >= SIZE[2]) continue;
            if (open(a, y + 1, b) && open(a, y + 2, b) && !open(a, y, b) && open(x, y + 2, z)) next.push([a, y + 1, b]);
            if (!open(a, y, b) || !open(a, y + 1, b)) continue;
            for (let d = 0; d <= 3; d++) {
                if (d > 0 && !open(a, y - d, b)) break;
                if (holds(a, y - d, b)) { next.push([a, y - d, b]); break; }
            }
        }
        for (const p of next) if (!seen.has(p.join())) { seen.add(p.join()); todo.push(p); }
    }
    return seen;
}
const stands = (map, x, y, z) => map.get(`${x},${y},${z}`) === AIR && map.get(`${x},${y + 1},${z}`) !== undefined &&
    map.get(`${x},${y + 1},${z}`) === AIR && ![AIR, 'minecraft:ladder', undefined].includes(map.get(`${x},${y - 1},${z}`));
const onDeck = (map, p) => { const b = (x, y, z) => map.get(`${x},${y},${z}`); return [undefined, AIR].includes(b(p[0], DECK, p[1])) && ![undefined, AIR].includes(b(p[0], DECK - 1, p[1])); };
for (const p of [CART, END, ...RIMS]) check(onDeck(intact, p), `a floor under ${p} at the level of the road`);
for (const p of [END, ...RIMS]) check(onDeck(broken, p), `${p} still stands when the span is gone`);
const across = reach(intact, [END[0], DECK, END[1]], false);
check(across.has([RIMS[1][0], DECK, RIMS[1][1]].join()), 'intact: the road crosses the river');
check([23, 24, 25].every((x) => broken.get(`${x},${DECK - 1},35`) === AIR), 'broken: nothing left of the road in the middle');
// from the floor under the span (rubble included) a way up to a rim, dry and in the river
for (const [state, map, wet] of [['intact dry', intact, false], ['intact wet', intact, true], ['broken dry', broken, false], ['broken wet', broken, true]]) {
    let stuck = [], from = 0;
    for (let x = SPAN.x[0] - 2; x <= SPAN.x[1] + 2; x += 2) for (let z = SPAN.z[0]; z <= SPAN.z[1]; z += 2) {
        let y = 2;
        while (y < 12 && map.get(`${x},${y},${z}`) !== AIR) y++;
        if (!wet && !stands(map, x, y, z)) continue;
        from++;
        const got = reach(map, [x, y, z], wet);
        if (!RIMS.some((r) => got.has([r[0], DECK, r[1]].join()))) stuck.push(`${x},${y},${z}`);
    }
    check(from > 10 && stuck.length === 0, `${state}: ${from} starts, no way out from ${stuck.slice(0, 4).join(' ')}`);
}
check(CACHES.length >= 14, 'enough places for the barrels of the mission');
for (const [x, y, z] of CACHES) {
    check(y === DECK && onDeck(intact, [x, z]) && intact.get(`${x},${y},${z}`) === AIR, `barrel ${x},${y},${z} on the deck`);
    check(z < SPAN.z[0] - 2 || z > SPAN.z[1] + 2, `barrel ${x},${y},${z} clear of the span that falls`);
}

// the timeline and the small rules
const due = [];
for (let t = 0; t <= E('RBR_END_TICK'); t++) J(`rbrDue(${t})`).forEach((a) => due.push({ t, ...a }));
const slices = due.filter((a) => a.k === 'slice').map((a) => a.z).sort((a, b) => a - b);
check(slices.join() === Array.from({ length: SPAN.z[1] - SPAN.z[0] + 1 }, (_, i) => SPAN.z[0] + i).join(), `every slice of the span falls once: ${slices}`);
const ys = due.filter((a) => a.k === 'cart').map((a) => a.y);
check(ys[0] === DECK && ys.every((y, i) => i === 0 || y <= ys[i - 1]) && ys[ys.length - 1] < 8, 'the cart goes from the deck to the river');
check(due.filter((a) => a.k === 'end').length === 1, 'the fall ends once');
check(Math.min(...due.filter((a) => a.k === 'laser').map((a) => a.t)) < Math.min(...due.filter((a) => a.k === 'slice').map((a) => a.t)), 'the shot comes before the fall');
check(E("rbrWater(true, 4, false)") === 'fill' && E("rbrWater(true, 4, true)") === '' && E("rbrWater(true, 3, true)") === 'drain' &&
    E("rbrWater(false, 4, true)") === 'drain' && E("rbrWater(true, 3, false)") === '' && E("rbrWater(false, 4, false)") === '', 'water only in the fourth age, only when open');
check(J("rbrState('')").phase === 'intact', 'a world that never saw the bridge');

// stpAt of dune_storyplaces.js, and rbrLocal that undoes it
const stpAt = (script('dune_storyplaces.js').match(/^function stpAt\([\s\S]*?\n}/m) || [''])[0];
vm.runInContext(stpAt, eng);
const SITE = (rot) => ({ rot, box: rot % 2 ? [1000, 60, -500, 1070, 94, -452] : [1000, 60, -500, 1048, 94, -430] });
for (let rot = 0; rot < 4; rot++) {
    const s = JSON.stringify(SITE(rot));
    for (const p of [[0, 0], [24, 35], [48, 70], [19, 30]]) check(J(`rbrLocal(${s}, ...stpAt(${s}, ${p}))`).join() === p.join(), `rot ${rot}: ${p} and back`);
    const w = J(`stpAt(${s}, 24, 33)`);
    check(J(`rbrAside(${s}, ${w[0]}, ${60 + DECK}, ${w[1]})`).join() === RIMS[0].join(), `rot ${rot}: on the span, sent to the near rim`);
    check(J(`rbrAside(${s}, ${w[0]}, 120, ${w[1]})`) === null, `rot ${rot}: flying high above is left alone`);
}

// ---------- the fall on a pretend server ----------
function world(data) {
    const log = [], handlers = {}, ops = { run: null }, box = { era: 4, loaded: true, found: true, data: data || {} };
    const site = SITE(0);
    const words = (k) => ({ key: k, color: () => words(k) });
    const player = { username: 'Leto', x: 0, y: 0, z: 0, fallDistance: 9, level: { dimension: 'dune:arrakis' }, told: [],
        tell: (w) => player.told.push(w.key), teleportTo: (x, y, z) => { player.x = x; player.y = y; player.z = z; log.push('teleport'); } };
    const d = box.data;
    const server = { tickCount: 0, players: [player], getLevel: () => ({ hasChunk: () => box.loaded }),
        runCommandSilent: (c) => log.push(c),
        persistentData: { getInt: (k) => d[k] || 0, putInt: (k, v) => { d[k] = v; }, getString: (k) => d[k] || '',
            putString: (k, v) => { d[k] = v; log.push(`state ${JSON.parse(v).phase}`); } } };
    const on = (group) => new Proxy({}, { get: (_, name) => (f) => { handlers[`${group}.${name}`] = f; } });
    const ctx = vm.createContext({ console, ServerEvents: on('server'), BlockEvents: on('block'), LevelEvents: on('level'), ItemEvents: on('item'), PlayerEvents: on('player'),
        TR: words, soundAt: () => {}, OPS_ARRAKIS: 'dune:arrakis', OPS_CART_ID: 'dune_vehicles:royal_cart',
        eraLoad: () => ({ era: box.era }), opsLoad: () => ops, opsSave: () => {},
        opsFind: () => (box.found ? { dim: 'dune:arrakis', x: 1000, z: -500 } : null), stpStart: () => site });
    vm.runInContext(script('dune_rbr_engine.js') + '\n' + stpAt + '\n' + script('dune_rbr.js'), ctx);
    const run = (code) => vm.runInContext(code, ctx);
    ctx.server = server;
    const tick = (n) => { for (let i = 0; i < n; i++) { server.tickCount++; handlers['server.tick']({ server }); } };
    const place = (from) => { ctx.places = {}; ctx.from = from || { x: 900, z: -400 }; return run("rbrPlace(server, places, 'e4_bridge', from, { id: 'e4_bridge' }, 'dune:arrakis')") ? ctx.places.e4_bridge : null; };
    return { handlers, box, log, ops, player, server, ctx, run, tick, place };
}

const w = world();
check(w.place() === null, 'closed: the mission keeps the bridge of Onn');
w.tick(200);
check(w.log.length === 0 && Object.keys(w.box.data).length === 0, 'closed: nothing is written and nothing is run');
w.box.data.rbr_open = 1;
w.ctx.places = {};
check(w.run("rbrPlace(server, places, 'e4_bridge', { x: 900, z: -400 }, { id: 'e4_guard' }, 'dune:arrakis')") === false, 'another mission keeps its place');
check(w.place({ x: 9000, z: 0 }) === null, 'too far: the bridge of Onn');
w.box.found = false;
check(w.place() === null, 'not found: the bridge of Onn');
w.box.found = true;
const at = w.place();
check(at && at.rbr && !at.fallen && at.spots.length === CACHES.length && at.x === 1000 + END[0] && at.z === -500 + END[1], 'open: the place on the road, with its barrels');
check(at && at.cart[0] + 1.5 === 1000 + CART[0] + 0.5 && at.cart[1] + 2.5 === -500 + CART[1] + 0.5, 'the cart in the middle of the span');
w.tick(80);
check(w.log.some((c) => / fill .* minecraft:water replace minecraft:air$/.test(c)), 'the river runs');
w.log.length = 0;
w.tick(200);
check(w.log.length === 0, 'nothing more while nothing is due');

// the escort is beaten
Object.assign(w.player, { x: 1024.5, y: 60 + DECK, z: -500 + 34.5 });
w.ops.run = { id: 'e4_bridge', places: { e4_bridge: at } };
w.run("rbrAfter(server, { id: 'e4_guard', places: {} }, 'escort')");
check(w.log.length === 0, 'another mission beats its escort: nothing');
w.ctx.theRun = w.ops.run;
w.run("rbrAfter(server, theRun, 'escort')");
check(w.log[0] === 'state falling', `the fall is written before anything is done: ${w.log[0]}`);
check(at.fallen === true, 'the cart is no longer wanted on the deck');
check(w.run("rbrFalls(server, { getTags: () => ({ contains: (t) => t === 'rbr_fall' }) })") === true && w.run("rbrFalls(server, { getTags: () => ({ contains: () => false }) })") === false, 'only the falling cart is left alone');
w.tick(E('RBR_END_TICK') + 5);
const first = w.log.findIndex((c) => c.includes(' fill ')), moved = w.log.indexOf('teleport');
check(moved >= 0 && moved < first, 'the player leaves the span before the first block goes');
check(w.player.z === -500 + RIMS[0][1] + 0.5 && w.player.y === 60 + DECK && w.player.fallDistance === 0, 'set down on the near rim, unhurt');
check(w.log.filter((c) => c.includes(' fill ') && c.endsWith('minecraft:air')).length === SPAN.z[1] - SPAN.z[0] + 1, 'the span falls slice by slice');
check(w.log.filter((c) => c.includes('place template dune:rbr_span_broken')).length === 1, 'the broken span is put once');
check(w.log.some((c) => c.includes('tp @e[type=dune_vehicles:royal_cart,tag=rbr_fall]')), 'the cart goes down');
check(!w.log.some((c) => /\b(damage|kill|falling_block|lightning_bolt)\b/.test(c.replace('entity.lightning_bolt', ''))), 'nothing that hurts');
check(JSON.parse(w.box.data.rbr_state).phase === 'broken', 'broken for good');
check(w.run("rbrFalls(server, { getTags: () => ({ contains: (t) => t === 'rbr_fall' }) })") === false, 'a cart left after the fall is swept');
w.log.length = 0;
w.run("rbrAfter(server, theRun, 'escort')");
at.fallen = false;
w.run("rbrAfter(server, theRun, 'escort')");
check(w.log.length === 0, 'the bridge falls once');
check(w.place().fallen === true, 'replayed on a fallen bridge: no cart on it');

// who left the game on the span comes back after its fall
const back = (y, dim) => {
    w.log.length = 0;
    Object.assign(w.player, { x: 1024.5, y: y, z: -500 + 34.5, fallDistance: 9, server: w.server, level: { dimension: dim || 'dune:arrakis' } });
    w.handlers['player.loggedIn']({ player: w.player });
    return w.log.includes('teleport');
};
check(back(60 + DECK) && w.player.z === -500 + RIMS[0][1] + 0.5 && w.player.y === 60 + DECK && w.player.fallDistance === 0, 'back on the fallen span: set down on the rim');
check(!back(60 + 6), 'back at the bottom of the gorge: left there');
check(!back(60 + DECK, 'dune:caladan'), 'back in another world: left there');

// a restart in the middle of the fall
const a = world();
a.box.data.rbr_open = 1;
a.ctx.theRun = { id: 'e4_bridge', places: { e4_bridge: a.place() } };
a.run("rbrAfter(server, theRun, 'escort')");
a.tick(100);
const b = world(a.box.data);
b.tick(40);
check(b.log.filter((c) => c.includes('place template dune:rbr_span_broken')).length === 1 && JSON.parse(b.box.data.rbr_state).phase === 'broken', 'after a restart the fall is ended at once');
const c = world(Object.assign({}, a.box.data, { rbr_state: a.box.data.rbr_state.replace('broken', 'falling') }));
c.box.loaded = false;
c.tick(80);
check(!c.log.some((x) => x.includes('place template')), 'not loaded: it waits');

// the age changes: the gorge is dry again
w.log.length = 0;
w.box.era = 5;
w.tick(40);
check(w.log.some((x) => / fill .* minecraft:air replace minecraft:water$/.test(x)), 'another age: no river');
console.log(done + " checks, " + bad + " failed"); process.exit(bad ? 1 : 0);
