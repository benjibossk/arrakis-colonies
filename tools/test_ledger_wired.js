// No script gives or takes solari without telling the ledger (server_scripts/dune_ledger.js).
// A new way to hand out or take an item must book it, or be listed below with why it cannot be money.
const fs = require('fs')
const path = require('path')

const DIR = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const COIN = 'dune:solari'

// "file: piece of the line" -> never money
const NEVER_MONEY = {
  'dune_chz_fog.js: b.popItem(Item.of(chzFogStage': 'sculptures of the spice fog',
  'dune_chz_vine.js: p.give(Item.of(id))': 'the envoy sells plants and tools',
  'dune_colonies.js: player.give(objet)': 'the colony block taken back',
  'dune_depots.js: to.give(box.removeItem': 'moved out of a box a player filled: seen as box money',
  'dune_errands.js: p.give(Item.of(ERR_GIFT': 'ERR_GIFT holds goods only',
  'dune_front.js: p.give(item)': 'what the front depot sells',
  'dune_handarms.js: p.give(one)': 'a weapon or a dose handed back',
  'dune_lift.js: crew[0].give(stack)': 'a cargo of spice',
  'dune_plans.js: p.give(planItem(plan))': 'a schematic',
  'dune_shuttle.js: p.give(Item.of(SHT_PLAN))': 'a schematic',
  'dune_poison.js: p.give(one)': 'a dose handed back',
  'dune_quota.js: p.give(Item.of(QUOTA_SPICE': 'spice',
  'dune_sietch.js: p.give(Item.of(dressId': 'clothes',
  'dune_signet.js: p.give(sgn': 'rings and sealed orders',
  'dune_smugglers.js: p.give(Item.of(SMUG_CRATE))': 'the crate to carry',
  'dune_surplus.js: p.give(Item.of(SUR_BLOCK': 'a block',
  'dune_tleilax.js: q.give(Item.of(blade))': 'a blade',
  'dune_trade.js: p.give(Item.of(tradeItem(k)': 'trade goods',
  'dune_welcome.js: forEach(i => p.give(i))': 'the starting kit, no money in it',
  'dune_voix.js: popItem(it.copy())': 'what a player held, dropped at their feet',
  'dune_flm.js: p.give(Item.of(\'dune:\' + id))': 'FLM gear',
  'dune_handarms.js: p.give(Item.of(\'dune:\' + id))': 'weapons',
  'dune_found.js: ${FND_HALL}': 'the town hall hut',
  'dune_ixian.js: ${IXN_FEED[i]}': 'metals fed to a device',
  'dune_network.js: NET_KIT.forEach': 'copper and redstone',
  'dune_poison.js: p.give(Item.of(\'dune:\' + id))': 'doses',
  'dune_props3.js: m.outfit': 'clothes',
  'dune_tirs.js: ${arme.munition}': 'ammunition',
}
const allowed = (file, line) => Object.keys(NEVER_MONEY).some(k => k.startsWith(file + ': ') && line.includes(k.slice(file.length + 2)))

// helpers whose last argument says where the money comes from
// [arguments with the source, place of the item]: a literal item that is not the coin needs no source
const ARITY = { dvGive: [5, 2], dvTake: [4, 1], fieldGive: [5, 2], routesPay: [3, -1], frontGive: [4, -1] }

function args(text, open) {
  let depth = 1, quote = null, from = open
  const out = []
  for (let j = open; j < text.length; j++) {
    const c = text[j]
    if (quote) {
      if (c === '\\') j++
      else if (c === quote) quote = null
      continue
    }
    if (c === '"' || c === "'" || c === '`') quote = c
    else if (c === '(' || c === '[' || c === '{') depth++
    else if (c === ')' || c === ']' || c === '}') { if (--depth === 0) { out.push(text.slice(from, j).trim()); return out } }
    else if (c === ',' && depth === 1) { out.push(text.slice(from, j).trim()); from = j + 1 }
  }
  return out
}

const problems = []
fs.readdirSync(DIR).filter(f => f.endsWith('.js') && !f.startsWith('dune_ledger')).sort().forEach(file => {
  const text = fs.readFileSync(path.join(DIR, file), 'utf8').replace(/\r/g, '')
  const lines = text.split('\n')
  const near = (i, re) => re.test(lines.slice(Math.max(0, i - 2), i + 4).join('\n'))
  lines.forEach((line, i) => {
    if (line.trim().startsWith('//')) return
    const bad = why => { if (!allowed(file, line)) problems.push(`${file}:${i + 1}: ${why}: ${line.trim().slice(0, 140)}`) }
    const literal = line.match(/\.(?:give|popItem)\((?:Item\.of\()?'(?:\d+x )?([a-z0-9_.]+:[a-z0-9_/]+)'/)
    if (/\.(give|popItem)\(/.test(line) && (!literal || literal[1] === COIN) && !near(i, /led(Item|Note|Paid|Coins)\(/)) bad('given without the ledger')
    const clear = line.match(/(?<!effect )\bclear \$\{[^}]+\} (\S+?)[ `'"]/)
    if (clear && !/^(?!dune:solari)[a-z0-9_]+:[a-z0-9_]+$/.test(clear[1]) && !near(i, /ledTakes\(/)) bad('taken without the ledger')
    if (/summon item |loot give /.test(line) && line.includes(COIN)) bad('money left in the world without the ledger')
  })
  Object.keys(ARITY).forEach(name => {
    const re = new RegExp('\\b' + name + '\\(', 'g')
    let m
    while ((m = re.exec(text))) {
      const start = text.lastIndexOf('\n', m.index) + 1, before = text.slice(start, m.index)
      if (/function\s+$/.test(before) || before.includes('//')) continue
      const list = args(text, m.index + m[0].length), want = ARITY[name]
      const goods = /^'(?!dune:solari')[a-z0-9_.]+:[a-z0-9_/]+'$/.test(list[want[1]] || '') || /^'dune:muster_' \+/.test(list[want[1]] || '')
      if (list.length < want[0] && !goods) problems.push(`${file}:${text.slice(0, m.index).split('\n').length}: ${name} without its source`)
    }
  })
})

if (problems.length) {
  console.error(problems.join('\n'))
  console.error(`ledger wiring: ${problems.length} problem(s)`)
  process.exit(1)
}
if (require('./economy_doc.js').stale()) { console.error('docs/ECONOMY.md is out of date: node tools/economy_doc.js'); process.exit(1) }
console.log('ledger wiring: ok')
