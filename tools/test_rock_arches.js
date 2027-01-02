// The great rock arches (tools/gen_arches.py): the pieces fit together, nothing floats, our vehicles get through,
// no air is stored (an arch never digs) and the arches stay clear of every place of the sands, one way only.
// Usage: node tools/test_rock_arches.js [datapack root of the arches, server/kubejs by default]
const fs = require('fs'), path = require('path'), zlib = require('zlib'), assert = require('assert');
const DATA = path.join(__dirname, '..', 'server', 'kubejs', 'data');
const MINE = path.join(process.argv[2] || path.join(__dirname, '..', 'server', 'kubejs'), 'data', 'dune');
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'));

function nbt(file) {
    const d = zlib.gunzipSync(fs.readFileSync(file)); let i = 0;
    const num = (n, f) => { const v = d[f](i); i += n; return v; };
    const str = () => { const n = num(2, 'readUInt16BE'); i += n; return d.toString('utf8', i - n, i); };
    const read = t => {
        if (t === 1) return num(1, 'readInt8');
        if (t === 2) return num(2, 'readInt16BE');
        if (t === 3) return num(4, 'readInt32BE');
        if (t === 4) return num(8, 'readBigInt64BE');
        if (t === 5) return num(4, 'readFloatBE');
        if (t === 6) return num(8, 'readDoubleBE');
        if (t === 8) return str();
        if (t === 9) { const u = num(1, 'readInt8'), n = num(4, 'readInt32BE'); return Array.from({ length: n }, () => read(u)); }
        if (t === 10) { const o = {}; for (let u; (u = num(1, 'readInt8'));) { const k = str(); o[k] = read(u); } return o; }
        if (t === 7 || t === 11 || t === 12) { const n = num(4, 'readInt32BE'); return Array.from({ length: n }, () => read({ 7: 1, 11: 3, 12: 4 }[t])); }
        throw new Error('NBT tag ' + t + ' in ' + file);
    };
    num(1, 'readInt8'); str(); return read(10);
}

// The whole arch, put together through its jigsaws as the game does: {"x,y,z" -> block}
function assemble(name) {
    const rock = new Map(); let pool = `dune:${name}/start`, at = null, pieces = 0;
    while (pool !== 'minecraft:empty') {
        const element = json(path.join(MINE, 'worldgen', 'template_pool', pool.slice(5) + '.json')).elements[0].element;
        const piece = nbt(path.join(MINE, 'structure', element.location.slice(5) + '.nbt'));
        assert(piece.size[0] <= 48, `${element.location}: ${piece.size[0]} wide, a piece is 48 at most`);
        assert(!piece.palette.some(p => p.Name === 'minecraft:air'), `${element.location}: air stored, the arch would dig`);
        const jigsaws = piece.blocks.filter(b => piece.palette[b.state].Name === 'minecraft:jigsaw');
        const enter = jigsaws.find(b => piece.palette[b.state].Properties.orientation === 'west_up');
        const leave = jigsaws.find(b => piece.palette[b.state].Properties.orientation === 'east_up');
        if (at) assert(enter && enter.nbt.name === at.target, `${element.location}: no jigsaw answering ${at.target}`);
        const shift = at ? [at.x + 1 - enter.pos[0], at.y - enter.pos[1], at.z - enter.pos[2]] : [0, 0, 0];
        for (const b of piece.blocks) {
            const p = b.pos.map((v, k) => v + shift[k]), key = p.join();
            assert(!rock.has(key), `${element.location}: two pieces overlap at ${key}`);
            rock.set(key, piece.palette[b.state].Name === 'minecraft:jigsaw' ? b.nbt.final_state : piece.palette[b.state].Name);
        }
        pieces++;
        pool = leave ? leave.nbt.pool : 'minecraft:empty';
        if (leave) at = { x: leave.pos[0] + shift[0], y: leave.pos[1] + shift[1], z: leave.pos[2] + shift[2], target: leave.nbt.target };
    }
    return { rock, pieces };
}

const set = json(path.join(MINE, 'worldgen', 'structure_set', 'rock_arches.json'));
const ground = set.placement.ground, foot = ground.footprint;
// [width, height] a way through must have at ground level, from the craft of the repository: the harvester is 27x18, the crawler 19x15 (gate and span)
const PASSAGE = { rock_arch_gate: [29, 21], rock_arch_window: [19, 15], rock_arch_span: [29, 21] };
assert.deepStrictEqual(set.structures.map(s => s.structure).sort(), Object.keys(PASSAGE).map(n => 'dune:' + n).sort());

for (const [name, [width, height]] of Object.entries(PASSAGE)) {
    const s = json(path.join(MINE, 'worldgen', 'structure', name + '.json'));
    const { rock, pieces } = assemble(name);
    assert.strictEqual(pieces, s.size + 1, `${name}: ${pieces} pieces for a jigsaw of size ${s.size}`);
    const cells = [...rock.keys()].map(k => k.split(',').map(Number));
    const lo = [0, 1, 2].map(k => cells.reduce((m, c) => Math.min(m, c[k]), Infinity));
    const hi = [0, 1, 2].map(k => cells.reduce((m, c) => Math.max(m, c[k]), -Infinity));
    // nothing floats: every block holds, face to face, to the lowest layer
    const todo = cells.filter(c => c[1] === lo[1]), seen = new Set(todo.map(String));
    while (todo.length) {
        const c = todo.pop();
        for (let k = 0; k < 6; k++) {
            const q = c.slice(); q[k >> 1] += k & 1 ? 1 : -1;
            if (rock.has(q.join()) && !seen.has(q.join())) { seen.add(q.join()); todo.push(q); }
        }
    }
    assert.strictEqual(seen.size, rock.size, `${name}: ${rock.size - seen.size} floating blocks`);
    // the game seats the start piece (the middle one of a long arch is its lintel alone): the roots must be its own
    assert.strictEqual(lo[1], 0, `${name}: a piece goes ${-lo[1]} below the start piece`);
    // the roots go under the sand, deeper than the ground is allowed to drop
    const sink = 1 - s.start_height.absolute, sand = lo[1] + sink;
    assert(ground.max_rise < sink, `${name}: the ground may drop ${ground.max_rise}, the roots are only ${sink} deep`);
    // a way right through, under rock
    const used = new Set(cells.filter(c => c[1] >= sand && c[1] < sand + height).map(c => c[0]));
    let run = 0, way = 0;
    for (let x = lo[0]; x <= hi[0]; x++) {
        run = !used.has(x) && cells.some(c => c[0] === x && c[1] >= sand + height) ? run + 1 : 0;
        way = Math.max(way, run);
    }
    assert(way >= width, `${name}: the way through is ${way} wide at ${height} high, ${width} needed`);
    // the ground check covers the whole arch, and the arch stays in the reach of the jigsaw
    assert(foot.x1 <= 0 && foot.z1 <= 0 && foot.x2 >= hi[0] - lo[0] && foot.z2 >= hi[2] - lo[2], `${name}: bigger than the ground checked`);
    assert(hi[0] - lo[0] - 16 <= s.max_distance_from_center, `${name}: longer than max_distance_from_center allows`);
    console.log(`${name}: ${rock.size} blocks in ${pieces} pieces, ${hi[0] - lo[0] + 1}x${hi[1] - lo[1] + 1 - sink}x${hi[2] - lo[2] + 1} over the sand, way through ${way}x${height}`);
}

// every set that puts a place on the sands is avoided, and none of them avoids the arches
const SANDS = ['dune:erg', 'dune:deep_desert', 'dune:salt_flats', 'dune:shield_wall'];
const data = (id, ...dir) => { const [ns, n] = id.replace('#', '').split(':'); const f = path.join(DATA, ns, ...dir, n + '.json'); return fs.existsSync(f) ? json(f) : null; };
const biomes = id => {
    const s = data(id, 'worldgen', 'structure'); if (!s) return [];
    const b = s.biomes, list = typeof b !== 'string' ? b : b[0] === '#' ? data(b, 'tags', 'worldgen', 'biome').values : [b];
    return list.map(v => v.id || v);
};
const clear = new Set(set.placement.clear_of.map(z => z.set));
const missed = [], back = [];
for (const ns of fs.readdirSync(DATA)) {
    const dir = path.join(DATA, ns, 'worldgen', 'structure_set');
    for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
        const id = `${ns}:${f.slice(0, -5)}`, other = json(path.join(dir, f));
        if (id === 'dune:rock_arches') continue;
        if (JSON.stringify(other.placement).includes('dune:rock_arches')) back.push(id);
        if (other.structures.some(s => (data(s.structure, 'worldgen', 'structure') || {}).type !== 'create_rns:deposit' && biomes(s.structure).some(b => SANDS.includes(b))) && !clear.has(id)) missed.push(id);
    }
}
assert.deepStrictEqual(missed, [], 'the arches may cover ' + missed + ': run tools/gen_arches.py again');
assert.deepStrictEqual(back, [], back + ' avoids the arches: the avoidance goes one way only');
assert(clear.has('cataclysm:cursed_pyramid'), 'the arches may cover the cursed pyramid');
console.log(`rock arches ok: clear of ${clear.size} sets`);
