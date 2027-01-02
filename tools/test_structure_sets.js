// The places keep clear of each other: a set names the sets it avoids. Two sets that avoid each other, directly or in a circle, ask each
// other forever and the server stops while it makes the ground. And no place of Arrakis may stand in the Cursed Pyramid of Cataclysm.
const fs = require('fs'), path = require('path');
const DATA = path.join(__dirname, '..', 'server', 'kubejs', 'data');
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const PYRAMID = 'cataclysm:cursed_pyramid', SANDS = ['dune:erg', 'dune:deep_desert', 'dune:salt_flats', 'dune:shield_wall'];
const bad = [], avoids = {}, sets = {};
for (const ns of fs.readdirSync(DATA)) {
    const dir = path.join(DATA, ns, 'worldgen', 'structure_set');
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
        const id = `${ns}:${f.slice(0, -5)}`, set = read(path.join(dir, f));
        sets[id] = set;
        avoids[id] = (set.placement.clear_of || []).concat((set.placement.apart || { from: [] }).from).map((z) => z.set);
        if (set.placement.exclusion_zone) avoids[id].push(set.placement.exclusion_zone.other_set);
    }
}
avoids[PYRAMID] = read(path.join(DATA, 'cataclysm/tags/worldgen/structure_set/cursed_pyramid_avoid.json')).values.map((v) => v.id || v);
for (const [id, list] of Object.entries(avoids)) {
    for (const other of list) if (!avoids[other]) bad.push(`${id} stays clear of ${other}, which is no set of the pack`);
}
// Castle Caladan: one per world, where its town has room, and every place of Caladan leaves that ground free
{
    const keep = sets['dune:caladan_keep'].placement, town = JSON.stringify((keep.around || {}).area);
    if (keep.type !== 'dune_creatures:one_site' || !town) bad.push('dune:caladan_keep must be a single place, with the ground of its town ("around")');
    // a player of House Atreides lands about 500 blocks from the capital: the port of a home world is at 0, 0, and "around" counts from there
    const from = (keep.around || {}).from, to = (keep.around || {}).to;
    if (!(from >= 400 && to <= 600 && from < to)) bad.push(`dune:caladan_keep: ${from} to ${to} blocks from the port, 400 to 600 asked`);
    if (!/\bcaladan: \{ dim: 'dune:caladan', x: 0, z: 0,/.test(fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_voyages.js'), 'utf8'))) bad.push('the Caladan port left 0, 0: the capital is no longer about 500 blocks away');
    for (const [id, set] of Object.entries(sets)) {
        const z = ((set.placement.apart || {}).from || []).find((o) => o.set === 'dune:caladan_keep');
        if (/^dune:(caladan|osc_ginaz)/.test(id) && id !== 'dune:caladan_keep' && (!z || JSON.stringify(z.box) !== town)) bad.push(`${id} may stand on the ground of the town of Caladan: run tools/keep_apart.py`);
    }
}
const done = new Set();
function walk(id, trail) {
    if (trail.includes(id)) { bad.push(`these sets ask each other forever: ${trail.slice(trail.indexOf(id)).concat(id).join(' > ')}`); return; }
    if (done.has(id)) return;
    for (const other of avoids[id] || []) walk(other, trail.concat(id));
    done.add(id);
}
Object.keys(avoids).forEach((id) => walk(id, []));
function biomes(structure) {
    const [ns, name] = structure.split(':');
    let list = read(path.join(DATA, ns, 'worldgen', 'structure', `${name}.json`)).biomes;
    if (typeof list === 'string' && list[0] === '#') {
        const [tns, tag] = list.slice(1).split(':');
        list = read(path.join(DATA, tns, 'tags', 'worldgen', 'biome', `${tag}.json`)).values.map((v) => v.id || v);
    }
    return [].concat(list);
}
// Any two sets that share a biome: one of them asks where the other stands, or their places run into each other
// (the buried ore deposits lie under the places: they are not paired, only kept out of the Pyramid)
const buried = (s) => { const [ns, name] = s.structure.split(':'); return read(path.join(DATA, ns, 'worldgen', 'structure', `${name}.json`)).type === 'create_rns:deposit'; };
const ours = Object.keys(sets).filter((id) => id.startsWith('dune:') && !sets[id].structures.every(buried)), grows = {};
for (const id of ours) grows[id] = new Set(sets[id].structures.flatMap((s) => biomes(s.structure)));
let pairs = 0;
ours.forEach((a, i) => ours.slice(i + 1).forEach((b) => {
    if (![...grows[a]].some((x) => grows[b].has(x))) return;
    pairs++;
    if (!avoids[a].includes(b) && !avoids[b].includes(a)) bad.push(`${a} and ${b} can stand in each other: run tools/keep_apart.py`);
}));
if (pairs < 500) bad.push(`only ${pairs} pairs share a biome: the test does not read them any more`);
// The sizes written there are those of the places as they are now
const kept = require('child_process').spawnSync('python', ['-X', 'utf8', path.join(__dirname, 'keep_apart.py'), '--check'], { encoding: 'utf8' });
if (kept.status !== 0) bad.push(`keep_apart: ${(kept.stdout + kept.stderr).trim().slice(-600)}`);
let places = 0;
for (const [id, set] of Object.entries(sets)) {
    if (!set.structures.some((s) => s.structure.startsWith('dune:') && biomes(s.structure).some((b) => SANDS.includes(b)))) continue;
    places++;
    if (!avoids[id].includes(PYRAMID) && !avoids[PYRAMID].includes(id)) bad.push(`${id} can stand in the Cursed Pyramid`);
}
if (places < 15) bad.push(`only ${places} sets found on Arrakis: the test does not read them any more`);
// The sets of the other worlds whose places are bigger than the square checked: one footprint, which holds every place of the
// set as it is built, and the same numbers as in tools/gen_structures.py (which writes these files)
const gen = fs.readFileSync(path.join(__dirname, 'gen_structures.py'), 'utf8'), KEYS = ['width', 'depth', 'x1', 'z1', 'x2', 'z2'];
// [x, y, z] of a saved template: the list of three integers named "size"
function sizeOf(name) {
    const nbt = require('zlib').gunzipSync(fs.readFileSync(path.join(DATA, 'dune', 'structure', `${name}.nbt`)));
    const tag = Buffer.from([9, 0, 4, 115, 105, 122, 101, 3, 0, 0, 0, 3]), at = nbt.indexOf(tag) + tag.length;
    return [0, 4, 8].map((o) => nbt.readInt32BE(at + o));
}
for (const name of ['giedi_sites', 'kaitain_sites', 'salusa_sites']) {
    const set = sets[`dune:${name}`], foot = set.placement.ground.footprint;
    if (!foot) { bad.push(`${name} has no footprint: its places are only checked round the middle of their chunk`); continue; }
    for (const s of set.structures) {
        const [x, , z] = sizeOf(s.structure.split(':')[1]);
        if (foot.x1 > 0 || foot.z1 > 0 || foot.x2 < x - 1 || foot.z2 < z - 1 || foot.width < x || foot.depth < z) bad.push(`${name}: ${s.structure} (${x} x ${z}) hangs past the footprint`);
    }
    const line = new RegExp(`^    '${name}': \\((\\d+), (\\d+), (-?\\d+), (-?\\d+), (\\d+), (\\d+)\\),`, 'm').exec(gen);
    if (!line || KEYS.some((k, i) => Number(line[i + 1]) !== foot[k])) bad.push(`${name}: tools/gen_structures.py and the JSON do not give the same footprint`);
}
bad.forEach((b) => console.log('FAIL', b));
console.log(`${Object.keys(sets).length} sets, ${places} on Arrakis, ${pairs} pairs in one biome: ${bad.length} problem(s)`);
process.exit(bad.length ? 1 : 0);
