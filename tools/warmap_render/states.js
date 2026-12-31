// Three states of the war, made with the real rules (dune_war_engine.js, dune_warmap_engine.js), for the renders.
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = path.join(__dirname, '..', '..', 'server', 'kubejs', 'server_scripts')
const code = ['dune_war_engine.js', 'dune_warmap_engine.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
const e = vm.runInNewContext(code + '\n;({ warNew, warTake, warMarket, warmapData, warmapSeen })', {})
const homes = { caladan: 'atreides', giedi: 'harkonnen', kaitain: 'corrino', salusa: 'corrino', wallach: 'bene_gesserit' }
const data = (st, mine, seen, ops, order, here) =>
  Object.assign(e.warmapData(st, mine, seen, e.warMarket(st), ops, order, here), { worlds: homes })

const first = e.warNew()
first.day = 1
const calm = data(first, 'atreides', null, { mine: '', open: ['imperial_basin', 'habbanya'] }, '', 'arrakis')

const war = e.warNew()
war.day = 6
const before = e.warmapSeen(war)
war.day = 9
e.warTake(war, 'imperial_basin', 'atreides'); e.warTake(war, 'arrakeen', 'harkonnen'); e.warTake(war, 'habbanya', 'fremen')
war.news.push(['taken', 'atreides', 'imperial_basin', 'harkonnen'])
war.front = { state: 'open', land: 'imperial_basin', house: 'harkonnen', foe: 'atreides', until: 11 }
const busy = data(war, 'atreides', before, { mine: '', open: ['imperial_basin', 'habbanya'] }, 'harkonnen', 'arrakis')

const late = e.warNew()
late.day = 30
const old = e.warmapSeen(late)
late.day = 47
for (const l of ['arrakeen', 'carthag', 'imperial_basin', 'funeral_plain']) e.warTake(late, l, 'fremen')
e.warTake(late, 'southern_ergs', 'bene_gesserit'); e.warTake(late, 'polar_cap', 'smugglers'); e.warTake(late, 'sietch_tabr', 'corrino')
late.news.push(['held', 'corrino', 'carthag'])
late.front = { state: 'battle', land: 'sietch_tabr', house: 'fremen', foe: 'corrino', until: 48 }
const last = data(late, 'fremen', old, { mine: 'habbanya', open: [] }, '', 'caladan')

const jobs = []
const sizes = [['small', 320, 240, 3], ['large', 640, 360, 2]]
const add = (name, d, lang, size, select) => jobs.push(Object.assign({ name: name + '_' + lang + '_' + size[0],
  data: d, lang: lang, w: size[1], h: size[2], scale: size[3] }, select === undefined ? {} : { select: select }))
for (const size of sizes) for (const lang of ['fr_fr', 'en_us']) {
  add('1_calm', calm, lang, size)
  add('2_war', busy, lang, size)
  add('3_late_news', last, lang, size, '')
}
for (const lang of ['de_de', 'ru_ru', 'pl_pl', 'ja_jp']) { add('2_war', busy, lang, sizes[0]); add('3_late_news', last, lang, sizes[0], '') }
add('3_late_world', last, 'fr_fr', sizes[0], 'caladan')
add('3_late_land', last, 'fr_fr', sizes[0], 'sietch_tabr')
add('2_war', busy, 'fr_fr', ['mid', 427, 240, 3])
process.stdout.write(JSON.stringify(jobs))
