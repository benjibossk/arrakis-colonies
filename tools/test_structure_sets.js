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
        avoids[id] = (set.placement.clear_of || []).map((z) => z.set);
    }
}
avoids[PYRAMID] = read(path.join(DATA, 'cataclysm/tags/worldgen/structure_set/cursed_pyramid_avoid.json')).values.map((v) => v.id || v);
for (const [id, list] of Object.entries(avoids)) {
    for (const other of list) if (!avoids[other]) bad.push(`${id} stays clear of ${other}, which is no set of the pack`);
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
let places = 0;
for (const [id, set] of Object.entries(sets)) {
    if (!set.structures.some((s) => s.structure.startsWith('dune:') && biomes(s.structure).some((b) => SANDS.includes(b)))) continue;
    places++;
    if (!avoids[id].includes(PYRAMID) && !avoids[PYRAMID].includes(id)) bad.push(`${id} can stand in the Cursed Pyramid`);
}
if (places < 15) bad.push(`only ${places} sets found on Arrakis: the test does not read them any more`);
bad.forEach((b) => console.log('FAIL', b));
console.log(`${Object.keys(sets).length} sets, ${places} on Arrakis: ${bad.length} problem(s)`);
process.exit(bad.length ? 1 : 0);
