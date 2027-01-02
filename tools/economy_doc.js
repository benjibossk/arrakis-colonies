// Writes docs/ECONOMY.md: every place that makes or takes solari, read from the files.
//   node tools/economy_doc.js            rewrite the page
//   node tools/economy_doc.js --check    exit code 1 when the page is out of date
const fs = require('fs'), path = require('path'), vm = require('vm')
const root = path.join(__dirname, '..'), at = (...p) => path.join(root, ...p)
const read = f => fs.readFileSync(f, 'utf8').replace(/\r/g, '')
const walk = d => !fs.existsSync(d) ? [] : fs.readdirSync(d, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])
const rel = f => path.relative(root, f).replace(/\\/g, '/')
const cell = s => String(s).replace(/\|/g, '\\|')
const table = (head, rows) => ['| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|']
  .concat(rows.map(r => '| ' + r.map(cell).join(' | ') + ' |')).join('\n')

const SCRIPTS = at('server/kubejs/server_scripts')
const scripts = fs.readdirSync(SCRIPTS).filter(f => f.endsWith('.js') && !f.startsWith('dune_ledger')).sort()

// 1. Calls that reach the ledger, by source name
function calls() {
  const HELPERS = 'dvGive|dvTake|fieldGive|routesPay|frontGive|ledNote|ledItem|ledTakes|ledCoins'
  const call = new RegExp('\\b(' + HELPERS + ')\\(')
  const rows = {}
  scripts.forEach(f => read(path.join(SCRIPTS, f)).split('\n').forEach(line => {
    if (/^\s*(\/\/|function )/.test(line) || !call.test(line)) return
    const name = line.match(call)[1]
    // dvGive and the like with another item than solari are goods, not money
    const goods = /\b(dvGive|dvTake|fieldGive|ledItem|ledTakes)\(.*?'(?!dune:solari')[a-z0-9_.]+:[a-z0-9_/]+'/.test(line)
    if (goods) return
    const tail = line.slice(line.search(call)), second = tail.match(/^(?:ledNote|ledCoins)\([^,]+, '([a-z][a-z0-9_.]*)'/)
    const src = tail.match(/'((?:back\.|xfer\.|pay\.)?[a-z][a-z0-9_.]*)'(?=\s*\))/g)
    const key = second ? second[1] : src ? src.map(s => s.slice(1, -1)).join(', ') : '(passed on by the caller)'
    const kind = /Take/.test(name) ? 'takes' : /Give|Pay/.test(name) ? 'gives' : 'books'
    const row = rows[key + '\t' + f] = rows[key + '\t' + f] || { key, f, n: { gives: 0, takes: 0, books: 0 } }
    row.n[kind]++
  }))
  return Object.values(rows).sort((a, b) => a.key.localeCompare(b.key) || a.f.localeCompare(b.f))
    .map(r => [r.key, r.f, r.n.gives || '', r.n.takes || '', r.n.books || ''])
}

// 2. Offers of the merchants: read at the screen by the ledger, not through a helper
function offers() {
  const rows = []
  const amount = s => s.replace(/^\$\{(.*)\}$/, '$1').replace(/^o\[2\]$/, 'price list in the script')
  const files = scripts.map(f => path.join(SCRIPTS, f)).concat(walk(at('server/kubejs/data')).filter(f => f.endsWith('.npc.snbt')))
  files.forEach(f => {
    const text = read(f), found = { pays: [], earns: [] }
    const add = (k, v) => found[k].indexOf(v) < 0 && found[k].push(v)
    let m
    const buy = /buy:\{(?:id:"dune:solari",count:([^}]+\}?)|count:([^,]+),id:"dune:solari")\}/g
    while ((m = buy.exec(text))) add('pays', amount((m[1] || m[2]).replace(/\}$/, m[1] && m[1].startsWith('${') ? '}' : '')))
    const sell = /sell:\{(?:id:"(?:dune:solari|\$\{sid\})",count:([^}]+\}?)|count:([^,]+),id:"dune:solari")\}/g
    while ((m = sell.exec(text))) if (/dune:solari/.test(m[0])) add('earns', amount((m[1] || m[2]).replace(/\}$/, m[1] && m[1].startsWith('${') ? '}' : '')))
    const deals = /deal\(\['dune:solari', ((?:\w+\[[^\]]*\]|\w+))\](?:, \['dune:solari', (\d+)\])?/g
    while ((m = deals.exec(text))) add('pays', m[2] ? m[1] + ' + ' + m[2] : m[1])
    const war = /o\(\d+, 'dune:solari', ([^,]+),/g
    while ((m = war.exec(text))) add('earns', m[1])
    // the lists of the caravans: o(solari, goods, count, stock)
    const list = Array.from(text.matchAll(/\bo\((\d+), '(?!dune:solari')[\w:.]+', \d+/g), x => Number(x[1]))
    if (list.length) add('pays', `${list.length} caravan offers from ${Math.min(...list)} to ${Math.max(...list)}`)
    if (found.pays.length || found.earns.length) rows.push([rel(f).replace('server/kubejs/', ''), found.earns.join(', '), found.pays.join(', ')])
  })
  return rows
}

// 3. Quest rewards and quest tasks
function quests() {
  const dir = at('server/config/ftbquests/quests/chapters')
  return fs.readdirSync(dir).filter(f => f.endsWith('.snbt')).sort().map(f => {
    const text = read(path.join(dir, f))
    const pick = re => { const out = []; let m; while ((m = re.exec(text))) out.push(Number(m[1])); return out }
    const own = pick(/command: "\/dune_pot \{p\} (\d+)"/g), team = pick(/command: "\/dune_pot_team \{p\} (\d+)"/g)
    const shown = pick(/tasks: \[[^\]]*?count: (\d+)L[^\n]*id: "dune:solari"/g)
    const sum = a => a.length ? a.length + ' for ' + a.reduce((x, y) => x + y, 0) : ''
    return [f.replace('.snbt', ''), sum(own), sum(team), shown.length ? shown.join(', ') : '']
  }).filter(r => r[1] || r[2] || r[3])
}

// 4. Loot tables
function loot() {
  const files = walk(at('server/kubejs/data')).concat(walk(at('mods-src')))
    .filter(f => /loot_table/.test(f.replace(/\\/g, '/')) && f.endsWith('.json') && !/[\\/]build[\\/]/.test(f))
  const range = v => v === undefined ? '1' : typeof v == 'number' ? String(v) : v.min !== undefined ? v.min + '-' + v.max : '?'
  const rows = []
  files.sort().forEach(f => {
    const text = read(f)
    if (text.indexOf('dune:solari') < 0) return
    let mean = 0
    const mid = v => v === undefined ? 1 : typeof v == 'number' ? v : (v.min + v.max) / 2
    const counts = [];
    (JSON.parse(text).pools || []).forEach(p => {
      const total = (p.entries || []).reduce((n, e) => n + (e.weight || 1), 0)
      ;(p.entries || []).filter(e => e.name == 'dune:solari').forEach(e => {
        const set = (e.functions || []).find(x => /set_count/.test(x.function)), c = set ? set.count : undefined
        counts.push(range(c) + ' x ' + range(p.rolls) + ' rolls at ' + (e.weight || 1) + '/' + total)
        mean += mid(c) * mid(p.rolls) * (e.weight || 1) / total
      })
    })
    rows.push([rel(f).replace('server/kubejs/data/', ''), counts.join('; ') || '(nested entry)', counts.length ? mean.toFixed(1) : '?'])
  })
  return rows
}

// 5. Recipes that eat coins
function recipes() {
  return scripts.filter(f => /recipes|commerce/.test(f)).map(f => {
    const n = read(path.join(SCRIPTS, f)).split('\n').filter(l => /'(\d+x )?dune:solari'/.test(l)).length
    return [f, n]
  }).filter(r => r[1])
}

function page() {
  const ctx = vm.createContext({})
  vm.runInContext(read(path.join(SCRIPTS, 'dune_ledger_engine.js')) + '\n;this.LED = LED', ctx)
  return `# Economy: where solari come from and where they go

Written by \`node tools/economy_doc.js\` from the files; do not edit by hand. The test
\`tools/test_ledger_wired.js\` fails when this page is out of date, or when a script moves solari without
telling the ledger.

## The ledger

\`dune:solari\` is an item, so there is no single point in the game where money moves. Each path is booked
by \`server_scripts/dune_ledger.js\` (rules in \`dune_ledger_engine.js\`):

- scripts: every give and take names its source (the file name without \`dune_\`);
- merchants: the offers used are read when the trading screen closes;
- mobs: solari in the drops of a mob killed by a player;
- a chest filled by a loot table is counted once, when first opened or broken (\`chest.\` and the table; the second half of a double chest is not);
- everything else (crafted coins, gifts between players) is not a source: what a player holds
  is sampled, and what the ledger cannot explain raises an alert.

A source starting with \`back.\` is money given back, one starting with \`xfer.\` moves between players;
neither counts as a gain. The save keeps totals by player, source and day, and the last ${ctx.LED.lines} lines
(${ctx.LED.days} days, ${ctx.LED.alerts} alerts). Nothing leaves the world folder.

Alerts only warn operators (\`/dune_ledger\`): no money is removed and no price moves. Thresholds:
${Object.keys(ctx.LED).map(k => '`' + k + '` ' + JSON.stringify(ctx.LED[k])).join(', ')}.

## Scripts (number of call sites)

A row "passed on by the caller" is a helper that only forwards the name it is given.

${table(['source', 'file', 'gives', 'takes', 'books'], calls())}

## Merchant offers (solari per use)

A name in the cells is a price computed in the script.

${table(['file', 'player earns', 'player pays'], offers())}

## Quests

Rewards go to the common pot (\`/dune_pot\`). A solari task only looks at what the player holds
(\`default_consume_items: false\`): it takes nothing.

${table(['chapter', 'own rewards (count, sum)', 'team rewards (count, sum)', 'shown in a task'], quests())}

## Loot tables

Booked as \`chest.\` and the table, once per chest. The last column is the mean number of solari of one opening.

${table(['table', 'entries', 'mean'], loot())}

## Recipes that use coins

${table(['file', 'lines'], recipes())}
`
}

const out = at('docs/ECONOMY.md')
const stale = () => !fs.existsSync(out) || read(out) !== page()
module.exports = { stale, page }
if (require.main === module) {
  if (process.argv.includes('--check')) {
    if (stale()) { console.error('docs/ECONOMY.md is out of date: node tools/economy_doc.js'); process.exit(1) }
    console.log('economy page: ok')
  } else { fs.writeFileSync(out, page()); console.log('written ' + rel(out)) }
}
