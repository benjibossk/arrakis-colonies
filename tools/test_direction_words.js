// Every sentence that receives a direction word must read right with all of them, in every language.
// node tools/test_direction_words.js
const fs = require('fs')
const path = require('path')
const root = path.join(__dirname, '..', 'server', 'kubejs')
const LANGS = ['en_us', 'fr_fr', 'es_es', 'it_it', 'de_de', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']
const WINDS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']
const FOUR = ['north', 'east', 'south', 'west']
const each = (keys, at) => keys.split(' ').reduce((o, k) => { o[k] = at; return o }, {})

// word family -> [its keys, {sentence key: places of the direction among the arguments}]
const FAMILIES = {
  dir: [[0, 1, 2, 3, 4, 5, 6, 7].map(i => 'dir.' + i), Object.assign(
    { 'front.way': [4], 'brg.where': [4], 'sup.ambush': [2], 'bnr.ambush': [3], 'camp.spotted': [3], 'chr.way': [2], 'front.post_lost': [1], 'harvest.arrive': [5], 'harvest.spotted': [2],
      'srt.bar_leave': [3], 'srt.bar_spice': [4], 'srt.bar_beacons': [4], 'srt.bar_salvage': [4], 'srt.bar_cache': [4], 'harvest.sign': [1], 'wake.track': [1], 'wake.seen': [1], 'lnd.where': [2], 'school.wreck': [5], sf_rig_far: [2], sf_warn: [1],
      sf_convoy: [1], sf_seen_lanes: [1, 2, 3], sf_seen_harvest: [2], sf_seen_ambush: [2], 'vet.say.scout': [3], 'vet.meet': [3],
      'vil.heard': [2], 'vil.guide_bar': [2], 'vil.escort.find': [1], 'vet.way': [3], 'vet.say.ambush': [3], 'war.burn.found': [3], 'wtl.open_at': [2] },
    each('spr.field_calm spr.field_rich spr.field_contested spr.field_open spr.field_storm', [3]),
    each('wkd.compass.anomaly wkd.compass.wreck wkd.compass.mark wkp.dye.seen.pickup wkp.dye.seen.danger wkp.dye.seen.drop', [2]),
    each('wkp.seek.already wkp.seek.sent wkp.seek.bar', [1]))],
  trail: [WINDS.map(w => 'trl.wind.' + w), { 'trl.own': [2], 'trl.start': [2], 'trl.fremen.start': [1], 'trl.next': [1] }],
  industry: [FOUR.map(w => 'ind.way.' + w), each('ind.moved ind.seek.stravidium ind.seek.creosote ind.seek.vine ind.current.stravidium ind.current.creosote ind.current.vine', [1])],
  network: [[0, 1, 2, 3].map(i => 'net.dir.' + i), { 'net.map.wind': [1], 'net.r.vane': [1], 'net.r.vane2': [1, 2], 'net.r.soil': [1] }],
  column: [WINDS.map(w => 'gue.way.' + w), { 'gue.track': [1] }],
  spicerun: [FOUR.map(w => 'spr.side_' + w), { 'spr.scouted': [1], 'spr.wave': [2] }],
  ixian: [FOUR.map(w => 'ixn.side.' + w), { 'ixn.path.one': [1], 'ixn.path.two': [1, 2] }],
  shield: [FOUR.map(w => 'hsh.side.' + w), { 'hsh.overload': [1], 'brk.dome_down': [1] }],
  errands: [[0, 1, 2, 3, 4, 5, 6, 7].map(i => 'dir.' + i), { 'dmd.hint.find': [2], 'dmd.hint.person': [2], 'dmd.hint.escort': [2], 'dmd.hint.bounty': [2], 'dmd.hint.message': [3] }],
  belt: [FOUR.map(w => 'blt.dir.' + w), { 'blt.staked': [2], 'blt.head': [2] }],
}

// forms known to be wrong
const BAD = {
  fr_fr: [/(^|\s)(au|de|du|vers|le) (est|ouest)(?![a-zé-])/i, /(^|\s)de (nord|sud)(?![a-z-])/i],
  pt_br: [/(^|\s)a (a|ao) /, /(^|\s)a (norte|sul|leste|oeste|nordeste|sudeste|sudoeste|noroeste)(?![a-z])/, /para a leste/],
  ru_ru: [/направление:\s*[а-яё-]+е(?![а-яё-])/i],
  ko_kr: [/쪽\s*쪽/],
  de_de: [/Blöcke (Norden|Süden|Osten|Westen|Nordosten|Südosten|Südwesten|Nordwesten)/],
}

// The files that ask for a `dune.dir.N` word, and how many times. A new call: add its sentence above, then count it here.
const CALL = /\b(direction|directionKey|wtlHeading|sixSide|wkdLine|wkpBearing)\(|TR\('dir\.'/g
const CALLS = {
  'dune_battle.js': 1, 'dune_errands.js': 1, 'dune_buriedrig.js': 1, 'dune_supply.js': 1, 'dune_standard.js': 1, 'dune_camps.js': 2, 'dune_charter.js': 1, 'dune_front.js': 2, 'dune_harvest.js': 3, 'dune_lands.js': 1,
  'dune_schools.js': 1, 'dune_sixfronts.js': 7, 'dune_sortie.js': 1, 'dune_spr.js': 1, 'dune_veteran.js': 4, 'dune_villages_escort.js': 1, 'dune_villages_friends.js': 1, 'dune_villages_rumours.js': 1, 'dune_war_burn.js': 1, 'dune_waterline.js': 2,
  'dune_wikidesert.js': 5, 'dune_wikipeople_dye.js': 1, 'dune_wikipeople_seeker.js': 5, 'dune_wormsign.js': 1,
}

let problems = 0
const fail = msg => { problems++; console.log('FAIL ' + msg) }

const scripts = path.join(root, 'server_scripts')
fs.readdirSync(scripts).filter(f => f.endsWith('.js')).forEach(f => {
  const n = (fs.readFileSync(path.join(scripts, f), 'utf8').match(CALL) || []).length
  if (n !== (CALLS[f] || 0)) fail(f + ': ' + n + ' direction calls, ' + (CALLS[f] || 0) + ' known')
})

const assets = path.join(root, 'assets')
let composed = 0
LANGS.forEach(lang => {
  const text = {}
  fs.readdirSync(assets).forEach(space => {
    const file = path.join(assets, space, 'lang', lang + '.json')
    if (fs.existsSync(file)) Object.assign(text, JSON.parse(fs.readFileSync(file, 'utf8')))
  })
  Object.keys(FAMILIES).forEach(name => {
    const [words, sentences] = FAMILIES[name]
    Object.keys(sentences).forEach(key => {
      const form = text['dune.' + key]
      if (form === undefined) return fail(lang + ' dune.' + key + ': missing')
      words.forEach(w => {
        const word = text['dune.' + w]
        if (word === undefined) return fail(lang + ' dune.' + w + ': missing')
        let next = 0, seen = []
        const line = form.replace(/%(?:(\d+)\$)?s/g, (all, i) => {
          const at = i ? Number(i) : ++next
          seen.push(at)
          return sentences[key].indexOf(at) >= 0 ? word : '7'
        })
        composed++
        if (sentences[key].some(at => seen.indexOf(at) < 0)) fail(lang + ' dune.' + key + ': no place for the direction')
        if ((BAD[lang] || []).some(re => re.test(line))) fail(lang + ' dune.' + key + ': ' + line)
      })
    })
  })
})

console.log(composed + ' sentences composed, ' + problems + ' problem(s)')
process.exit(problems ? 1 : 0)
