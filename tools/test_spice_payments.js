// Nobody pays in spice: solari are the money, spice is a tribute, a good to sell, an offering or a cargo.
// Every place that takes spice from a player is named here and in docs/SPICE_PAYMENTS.md. A new one fails until it is classed.
// usage: node tools/test_spice_payments.js
const fs = require('fs'), path = require('path')
const ROOT = path.join(__dirname, '..'), at = p => path.join(ROOT, p)
const KUBE = at('server/kubejs')

// file: [how many times it takes spice from the player, what it is]
const TAKES = {
  'dune_imperium.js': [2, 'tribute'],
  'dune_tribute.js': [2, 'tribute'],
  'dune_quota.js': [1, 'tribute'],
  'dune_ladder.js': [1, 'tribute'],
  'dune_leaders.js': [1, 'tribute'],
  'dune_agony.js': [1, 'offering'],
  'dune_guild.js': [1, 'offering'],
  'dune_heighliner.js': [1, 'offering'],
  'dune_temple.js': [1, 'offering'],
  'dune_dry.js': [2, 'material'],
  'dune_missionaria.js': [1, 'material'],
  'dune_line.js': [1, 'cargo'],
  'dune_siege_stake.js': [1, 'cargo']
}
// offers that take spice and give something else than solari
const OFFERS = { 'dune:schematic_guild': 'waits for a decision: 64 solari and 11 spice blocks' }
// English lines that say "pay", "cost" or "price" next to spice, and are right
const LINES = {
  'dune.tbt.next.late0': 1, 'dune.tbt.late1': 1, 'dune.tbt.effect.late': 1, 'dune.tbt.effect.trade': 1, 'dune.tbt.part': 1, 'dune.tbt.go.pay': 1,
  'dune.tbt.go.part': 1, 'dune.tbt.card': 1, 'dune.pay.no_spice': 1, 'dune.war.aim.harkonnen': 1, 'dune.war.crown.harkonnen': 1, 'dune.war.market.normal': 1,
  'dune.war.market.rate': 1, 'dune.school.ability.mentat': 1, 'dune.school.price_tomorrow': 1, 'dune.e4_flag.reserve': 1,
  'dune.e5_ex.saved.tanks': 1, 'dune.e6_event.rain.burn.why': 1, 'dune.lne.intro': 1, 'dune.prv.end.1': 1, 'dune.prv.end.2': 1,
  // a delivery paid in solari, or a remark of the story
  'quest cf_corrino/ledger': 1, 'quest c00s/o_harkonnen': 1, 'quest cf_harkonnen/contract': 1, 'quest cf_smugglers/run': 1,
  'quest cf_bene_gesserit/contract': 1
}

const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)])
const bare = s => s.replace(/\r/g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '')
function load() {
  const w = { scripts: {}, npcs: {}, lang: {}, doc: fs.readFileSync(at('docs/SPICE_PAYMENTS.md'), 'utf8') }
  fs.readdirSync(path.join(KUBE, 'server_scripts')).filter(f => f.endsWith('.js')).forEach(f => { w.scripts[f] = bare(fs.readFileSync(path.join(KUBE, 'server_scripts', f), 'utf8')) })
  walk(path.join(KUBE, 'data')).filter(f => f.endsWith('.snbt')).forEach(f => { w.npcs[path.basename(f)] = fs.readFileSync(f, 'utf8') })
  ;['dune', 'dune_voyages'].forEach(n => Object.assign(w.lang, JSON.parse(fs.readFileSync(path.join(KUBE, 'assets', n, 'lang/en_us.json'), 'utf8'))))
  const quests = JSON.parse(fs.readFileSync(at('tools/quest_text/en_us.json'), 'utf8'))
  const add = (k, v) => { if (typeof v == 'string') w.lang[k] = (w.lang[k] ? w.lang[k] + '\n' : '') + v; else if (v && typeof v == 'object') Object.keys(v).forEach(i => add(Array.isArray(v) ? k : k + '/' + i, v[i])) }
  Object.keys(quests).forEach(k => add('quest ' + k.replace(/^\//, ''), quests[k]))
  return w
}

function check(w) {
  const bad = [], found = {}, names = new Set()
  const consts = {}
  Object.values(w.scripts).forEach(t => { for (const m of t.matchAll(/\b(?:const|let|var) (\w+) = ['"](dunemm:spice(?:_block)?)['"]/g)) consts[m[1]] = m[2] })
  // a money table with spice in it is how passages were paid
  const money = /(?:MONEY|COIN|CURRENC\w*|PRICES?|COSTS?|FEES?)\w* = [^\n]*['"]dunemm:spice(?:_block)?['"]/
  const isSpice = a => /dunemm:spice(?:_block)?['"]/.test(a) || consts[a.trim()]
  Object.keys(w.scripts).forEach(f => {
    const t = w.scripts[f]
    for (const m of t.matchAll(/\b\w*Take\(\s*(?:p|player|t|q)\s*,\s*([^,)]+)/g)) if (isSpice(m[1])) found[f] = (found[f] || 0) + 1
    if (money.test(t)) bad.push(f + ': spice in a table of money: ' + t.match(money)[0].slice(0, 90))
    for (const m of t.matchAll(/deal\((\[[^\]]*\]), (\[[^\]]*\]|null), (?:'([^']+)'|(\w+))/g)) if (/dunemm:spice/.test(m[1] + m[2])) offer(f, m[3] || m[4])
    for (const m of t.matchAll(/buyB?: ?\{[^}]*(?:dunemm:spice(?:_block)?)"[^}]*\}[^`]*?sell: ?\{[^}]*?id: ?"([^"]+)"/g)) offer(f, m[1])
    // the list of a caravan: o(price, goods, count, stock), and the price is solari
    for (const m of t.matchAll(/const o = \(price[^]*?`\{buy:\{id:"([^"]+)"/g)) if (m[1] != 'dune:solari') bad.push(f + ': the list of the caravans asks ' + m[1])
  })
  function offer(f, sells) {
    if (sells == 'dune:solari') return
    if (OFFERS[sells]) names.add(sells); else bad.push(f + ': ' + sells + ' is sold for spice')
  }
  Object.keys(w.npcs).forEach(f => {
    for (const m of w.npcs[f].replace(/[\s"]/g, '').matchAll(/buyB?:\{[^{}]*dunemm:spice(?:_block)?\b[^{}]*\}[^]*?sell:\{([^{}]*)\}/g)) if (!/id:dune:solari/.test(m[1])) offer(f, (m[1].match(/id:([\w:]+)/) || [])[1])
  })
  Object.keys(found).forEach(f => { if (!TAKES[f]) bad.push(f + ': takes spice from the player and is not in the list'); else if (TAKES[f][0] != found[f]) bad.push(`${f}: takes spice ${found[f]} times, ${TAKES[f][0]} known`) })
  Object.keys(TAKES).forEach(f => { if (!found[f]) bad.push(f + ': in the list, and takes no spice any more'); if (w.doc.indexOf(f) < 0) bad.push(f + ': missing in docs/SPICE_PAYMENTS.md') })
  Object.keys(OFFERS).forEach(o => { if (!names.has(o)) bad.push(o + ': in the list, and no longer sold for spice') })
  Object.keys(w.lang).forEach(k => {
    const says = w.lang[k].split(/(?<=[.!?:;])\s|\n/).some(s => /\b(pay|pays|paid|paying|payment|price|prices|cost|costs|buy|hire|fee)\b/i.test(s) && /\bspice\b/i.test(s))
    const known = LINES[k] || LINES[k.replace(/\/[^/]*$/, '')]
    if (says && !known) bad.push(k + ': tells to pay in spice? "' + w.lang[k].slice(0, 90) + '"')
  })
  return bad
}

const bad = check(load())
// put back each old way of paying: every one has to be seen
const faults = [
  ['a passage paid in spice', w => { w.scripts['dune_voyages.js'] += "\nfunction x(p) { dvTake(p, 'dunemm:spice', 24, 'voyages') }" }],
  ['the table of money', w => { w.scripts['dune_voyages.js'] += "\nconst DV_MONEY2 = { solari: 'dune:solari', spice: 'dunemm:spice' }" }],
  ['a second price in a known file', w => { w.scripts['dune_guild.js'] += "\ndvTake(p, 'dunemm:spice', 4)" }],
  ['spice behind a name', w => { w.scripts['dune_acts.js'] += "\nconst ACT_GOOD = 'dunemm:spice'\ndvTake(p, ACT_GOOD, 4)" }],
  ['the caravans', w => { w.scripts['dune_factions.js'] = w.scripts['dune_factions.js'].replace(/(const o = \(price[^]*?`\{buy:\{id:")dune:solari/, '$1dunemm:spice') }],
  ['a plan for spice', w => { w.scripts['dune_factions.js'] += "\ndeal(['dunemm:spice', 48], null, 'dune:schematic_rare', 1)" }],
  ['an offer in a script', w => { w.scripts['dune_scarab.js'] += '\nconst a = `{buy:{id:"dunemm:spice",count:8},sell:{id:"dune:fremkit",count:1}}`' }],
  ['a merchant', w => { w.npcs['x.npc.snbt'] = 'Recipes:[{buy:{count:3,id:"dunemm:spice"},maxUses:9,sell:{count:1,id:"dune:literjon"}}]' }],
  ['a text', w => { w.lang['dune.voyage.pay'] = 'Pay 24 spice' }],
  ['a use that left', w => { w.scripts['dune_temple.js'] = '' }]
]
faults.forEach(([name, spoil]) => { const w = load(), old = JSON.stringify(w); spoil(w); if (JSON.stringify(w) == old) bad.push('fault not put back: ' + name); else if (check(w).length <= bad.length) bad.push('fault not seen: ' + name) })
if (bad.length) { bad.forEach(b => console.log('FAIL ' + b)); process.exit(1) }
console.log(`spice payments: ${Object.keys(TAKES).length} files take spice, none as money; ${faults.length} faults put back, all seen`)
