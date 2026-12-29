// Naraj and the flight from Tleilax (dune_story_x6.js), read as data: node tools/test_rakis_story.js
const fs = require('fs'), path = require('path'), assert = require('assert')
const root = path.join(__dirname, '..', 'server', 'kubejs'), dir = path.join(root, 'server_scripts')
const read = p => fs.readFileSync(p, 'utf8').replace(/\r/g, '')
const LANGS = ['en_us', 'fr_fr', 'es_es', 'de_de', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']
const MINE = ['d2_naraj', 'd4_tleilax'], ROLES = ['builder', 'explorer', 'fighter', 'colony']

function data(story) {
  const OPS = {}, OPS_PLACES = {}, CHAPTERS = []
  const item = n => 'OPS_' + n
  new Function('OPS', 'OPS_PLACES', 'CHAPTERS', 'opsStep', 'OPS_WATER', 'OPS_BREAD', 'OPS_WOOL', story)(OPS, OPS_PLACES, CHAPTERS,
    (id, kind, place, roles, min, more) => Object.assign({ id, kind, place, roles, min }, more), item('water'), item('bread'), item('wool'))
  return { OPS, OPS_PLACES, CHAPTERS }
}
function faults(files) {
  const out = [], need = (ok, what) => { if (!ok) out.push(what) }
  const d = data(files.story), tag = JSON.parse(files.tag).values
  MINE.forEach(id => {
    const op = d.OPS[id], chapter = d.CHAPTERS.filter(c => c.parts.indexOf(id) >= 0)[0]
    need(op && chapter && chapter.free === true && chapter.era === op.era, id + ': not a free mission of its era')
    const courses = Object.keys(op.ways).map(w => op.ways[w].map(s => s.kind).join(' '))
    need(new Set(courses).size == courses.length, id + ': two ways, one course')
    Object.keys(op.ways).forEach(way => {
      const steps = op.ways[way]
      ROLES.forEach(r => need(steps.some(s => s.roles.indexOf(r) >= 0), `${id}/${way}: nothing for the ${r}`))
      steps.forEach((s, i) => {
        need(s.place == 'post' || d.OPS_PLACES[s.place], `${id}/${way}: no place ${s.place}`)
        need(!s.from || (s.from != s.place && d.OPS_PLACES[s.from]), `${id}/${way}/${s.id}: starts where it ends`)
        need(!(s.kind == 'go' && i && steps[i - 1].kind == 'go' && steps[i - 1].place == s.place), `${id}/${way}: twice the same road`)
      })
    })
  })
  LANGS.forEach(lang => {
    const t = JSON.parse(files[lang])
    MINE.forEach(id => {
      const voices = d.CHAPTERS.filter(c => c.parts.indexOf(id) >= 0)[0].voices[id], ids = []
      const keys = ['name', 'about', 'won'].map(k => `dune.op.${id}.${k}`)
      Object.keys(d.OPS[id].ways).forEach(w => { keys.push(`dune.op.${id}.way.${w}`); d.OPS[id].ways[w].forEach(s => { ids.push(s.id); keys.push(`dune.op.${id}.step.${s.id}`) }) })
      Object.keys(voices).forEach(s => { need(ids.indexOf(s) >= 0, `${id}: voice for no step ${s}`); keys.push(`dune.era.line.${id}.${s}`) })
      keys.forEach(k => need(t[k], `${lang}: no text ${k}`))
    })
  })
  // a laboratory is only found on Giedi if it may grow in a biome of that world
  need(tag.some(b => files.giedi.indexOf('"' + b + '"') >= 0), 'no laboratory can stand on Giedi')
  const gen = /\('tleilax_lab', 'tleilax_lab', \[([^\]]*)\]/.exec(files.gen)[1].match(/\w+/g).map(b => 'dune:' + b)
  need(gen.join() == tag.join(), 'gen_structures.py would write another tag')
  return out
}

const files = {
  story: read(path.join(dir, 'dune_story_x6.js')),
  tag: read(path.join(root, 'data/dune/tags/worldgen/biome/has_structure/tleilax_lab.json')),
  giedi: read(path.join(root, 'data/dune/dimension/giedi_prime.json')),
  gen: read(path.join(__dirname, 'gen_structures.py'))
}
LANGS.forEach(l => files[l] = read(path.join(root, 'assets/dune/lang', l + '.json')))
assert.deepStrictEqual(faults(files), [])

const DEFECTS = [
  ['no builder on the way of the proof', 'story', "['fighter', 'builder'], 5", "['fighter'], 5"],
  ['both ways of Tleilax walk the same', 'story', 'CHAPTERS.push(', 'OPS.d4_tleilax.ways.people = OPS.d4_tleilax.ways.archive\nCHAPTERS.push('],
  ['the column leaves from the field', 'story', "from: 'd4t_lab', people", "from: 'd4t_field', people"],
  ['a voice for no step', 'story', "late: 'farok'", "later: 'farok'"],
  ['no laboratory on Giedi', 'tag', 'dune:giedi_wastes', 'dune:erg_far'],
  ['a text missing in one language', 'ko_kr', '"dune.op.d4_tleilax.step.masks"', '"x"']
]
const missed = DEFECTS.filter(([name, f, from, to]) => {
  assert.strictEqual(files[f].split(from).length, 2, 'defect no longer fits: ' + name)
  return !faults(Object.assign({}, files, { [f]: files[f].replace(from, () => to) })).length
}).map(d => d[0])
assert.deepStrictEqual(missed, [], 'defects not caught')
console.log(`ok: Naraj and Tleilax, ${DEFECTS.length}/${DEFECTS.length} defects caught`)
