// Nobody types a command: every command a player may run is behind a button of an NPC, a block, an item or a card.
// The list comes from the scripts themselves (command_tree.js). A new command without its button fails here.
const fs = require('fs'), path = require('path')
const root = path.join(__dirname, '../server/kubejs')
const { commands, errors } = require('./command_tree.js')

// Commands with no button, and why that is right. One line each: a line that is not needed any more fails too.
const WHY = {
  'bug <text>': '/bug alone answers the same thing, and has its button',
  'dune_cistern': 'the naib says the level when a guest talks to them',
  'dune_smugbase': 'the chief of the hideout opens this card when talked to',
  'dune_voyage': 'the agent of the Guild opens this menu',
  'dune_wr <station> <verb>': 'the button of a station writes the two forms of the command',
  'dune_act vote spice': 'an old button, answered with one line: nobody takes spice any more (docs/SPICE_PAYMENTS.md)',
  'dune_voyage join <leader> spice': 'the same',
  'dune_voyage board arrakis spice': 'the same',
  'dune_voyage board caladan spice': 'the same',
  'dune_voyage board enfeil spice': 'the same',
  'dune_voyage board giedi spice': 'the same',
  'dune_voyage board kaitain spice': 'the same',
  'dune_voyage board salusa spice': 'the same',
  'dune_voyage board wallach spice': 'the same',
  'dune_fort list': 'the same card as /dune_fort, which has its button'
}
// Buttons built from a table: the word of the command is a key of that table, so it is never written as a text.
const TABLES = {
  dune_counsel: ['dune_counsel.js', "'/dune_counsel '"],
  dune_works: ['dune_createlife.js', "'/dune_works ' + o.kind"],
  dune_evening: ['dune_d5x.js', '`/dune_evening ${t}`'],
  dune_dry: ['dune_dry.js', "value: '/dune_dry ' + command"],
  dune_exodus: ['dune_exodus.js', "value: '/dune_exodus ' + command"],
  dune_houseshield: ['dune_houseshield.js', 'cmd + side'],
  dune_lands: ['dune_lands.js', "'/dune_lands ' + cmd"],
  dune_terms: ['dune_ops_acts4.js', '/dune_terms '],
  dune_wr: ['dune_written_acts.js', '/dune_wr ${i} ${b[2]} ${b[3]}'],
  dune_battle: ['dune_baton.js', '`/${root} order ${id} ${o}`'],
  dune_front: ['dune_baton.js', '`/${root} order ${id} ${o}`']
}

const texts = {}
for (const d of ['server_scripts', 'client_scripts', 'startup_scripts'])
  for (const f of fs.readdirSync(path.join(root, d)).filter(f => f.endsWith('.js')))
    texts[f] = fs.readFileSync(path.join(root, d, f), 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '')

function look(texts, commands) {
  const doors = [], ANY = '\u0001', bad = [], whole = Object.values(texts).join('\n')
  for (const f in texts) {
    for (const m of texts[f].matchAll(/(['"`])\/((?:dune_|bug\b)(?:(?!\1)[^\\\n]|\\.)*)\1(\s*\+)?/g))
      doors.push(m[2].replace(/\$\{[^}]*\}+/g, ANY) + (m[3] ? ANY : ''))
  }
  // the pages of the counsellor: [command, text, colour, when]
  const pages = /const CSL_PAGES = \{[\s\S]*?\n\}/.exec(texts['dune_counsel.js'])
  for (const m of pages[0].matchAll(/\['([a-z_0-9 ]+)', '[\w.]+', '\w+'/g)) doors.push(m[1])
  const rules = doors.map(s => {
    const at = s.indexOf(ANY)
    return { fixed: at < 0 ? s : s.slice(0, at), rx: new RegExp('^' + s.trim().split(ANY).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$') }
  })
  const used = {}
  for (const l of commands.filter(c => !c.op)) {
    const words = l.c.split(' '), name = words[0], probe = l.c.replace(/<[^>]*>/g, '7')
    if (WHY[l.c]) { used[l.c] = true; continue }
    const table = TABLES[name] && texts[TABLES[name][0]].includes(TABLES[name][1])
    const hits = rules.filter(r => r.rx.test(probe) || r.rx.test(l.c))
    if (!hits.length && !(table && (name == 'dune_houseshield' || words[1] == 'order'))) { bad.push(l.f + ': /' + l.c); continue }
    // reached only by « root + something »: that something has to be written somewhere, outside the command itself
    if (words.length < 2 || words[1][0] == '<' || table || hits.some(r => r.fixed.length > name.length + 1)) continue
    if (!new RegExp("(?<!literal\\()['\"`]" + words[1] + '\\b').test(whole)) bad.push(l.f + ': /' + l.c + ' (no button writes « ' + words[1] + ' »)')
  }
  Object.keys(WHY).filter(k => !used[k]).forEach(k => bad.push('not needed any more in WHY: ' + k))
  return bad
}

let failed = 0
const fail = t => { failed++; console.log('FAIL ' + t) }
errors.forEach(e => fail('a script did not load: ' + e))
const players = commands.filter(c => !c.op)
if (players.length < 500) fail('only ' + players.length + ' commands of players were read')
look(texts, commands).forEach(fail)

// the defects, put back
const without = (file, from, to) => {
  if (!texts[file].includes(from)) { fail(file + ' does not hold ' + from); return {} }
  return Object.assign({}, texts, { [file]: texts[file].split(from).join(to) })
}
const DEFECTS = [
  ['the last fight for Rakis has no door', without('dune_counsel.js', "['dune_rakis', ", "['dune_fall', "), 'dune_rakis'],
  ['the baton lost in the battle is not given back', without('dune_battle.js', "'/dune_battle baton'", "''"), 'dune_battle baton'],
  ['the goods of the carryalls cannot be unloaded', without('dune_freight.js', "'/dune_freight unload'", "''"), 'dune_freight unload']
]
for (const [what, t, word] of DEFECTS)
  if (!Object.keys(t).length || !look(t, commands).some(b => b.includes('/' + word))) fail('not seen: ' + what)
if (!look(texts, commands.concat({ f: 'x.js', c: 'dune_new thing', op: false })).some(b => b.includes('dune_new'))) fail('not seen: a new command without a button')

console.log(failed ? failed + ' problem(s)' : `OK: ${players.length} commands of players, each behind a button; ${DEFECTS.length + 1} defects put back and seen`)
process.exit(failed ? 1 : 0)
