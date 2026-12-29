// The places of tools/gen_wikiplaces.py: what was built is now placed in the world (cistern, qanat rings, troop carrier).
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
    return { size: root.size, blocks };
}

// name of the set: the templates of its pool, and the layer that meets the sand (lowest layer over the block above it)
const PLACES = {
    sietch_cistern: { templates: ['sietch_cistern'], start: -8 },
    qanat_ring: { templates: ['qanat_barrier_ring', 'qanat_barrier_ring_dry'], start: -3 },
    troop_carrier: { templates: ['block_troop_carrier'], start: 0 }
};
const sets = {};
for (const f of fs.readdirSync(path.join(DATA, 'worldgen', 'structure_set'))) sets[`dune:${f.slice(0, -5)}`] = read(`worldgen/structure_set/${f}`);
const mine = Object.keys(PLACES).map((n) => `dune:${n}`);
for (const [name, p] of Object.entries(PLACES)) {
    const structure = read(`worldgen/structure/${name}.json`), set = sets[`dune:${name}`];
    check(!!set && set.structures[0].structure === `dune:${name}`, `${name}: no structure_set, it is never placed`);
    if (!set) continue;
    const pool = read(`worldgen/template_pool/${name}/start.json`).elements.map((e) => e.element.location.split(':')[1]);
    check(pool.join() === p.templates.join(), `${name}: the pool holds ${pool}`);
    check(structure.start_height.absolute === p.start, `${name}: start height ${structure.start_height.absolute}, expected ${p.start}`);
    check(structure.terrain_adaptation === 'none', `${name}: a beard would dig round the basin`);
    const foot = set.placement.ground.footprint;
    for (const t of pool) {
        const [x, , z] = template(t).size;
        check(foot.x1 === 0 && foot.z1 === 0 && foot.x2 >= x - 1 && foot.z2 >= z - 1, `${name}: ${t} (${x} x ${z}) hangs past the footprint`);
    }
    const avoided = set.placement.clear_of.map((c) => c.set);
    for (const other of ['dune:arrakeen', 'dune:arrakis_sites', 'dune:sietch_tabr', 'cataclysm:cursed_pyramid']) check(avoided.includes(other), `${name}: does not keep clear of ${other}`);
    for (const other of avoided.filter((o) => mine.includes(o))) check(!sets[other].placement.clear_of.some((c) => c.set === `dune:${name}`), `${name} and ${other} ask each other forever`);
}

// the cistern: its floor is the top of the sand, the door of its lock one block over it
const c = template('sietch_cistern'), floor = -PLACES.sietch_cistern.start - 1;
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

console.log(`${done} checks, ${bad} problem(s)`);
process.exit(bad ? 1 : 0);
