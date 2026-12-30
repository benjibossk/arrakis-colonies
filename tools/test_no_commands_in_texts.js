// Nothing that a player reads may ask for a command: people, blocks and buttons do that work (dune_counsel.js).
// Reads the translations of the pack and of our own mods, the quests, the guide book, the skill trees, the player
// guide and the literal texts of the scripts. Command rewards of the quests are not text: they are left out.
const fs = require('fs'), path = require('path')
const ROOT = path.join(__dirname, '..'), at = p => path.join(ROOT, p)
let bad = [], read = 0
// Texts that only an operator ever sees, with the reason. An entry that no longer matches is an error too.
const OPERATOR = {
  'dune.colony.flag_usage': 'answer of /dune_drapeau, a command that needs level 2'
}
// "/word" at the start of a text or after a space or a bracket; "and/or", "24/7" and web addresses do not match.
const SLASH = /(^|[\s(（「『【\[`"'«:：。，、])\/[a-z][a-z_]{2,}/
// The word for a typed command, where the language keeps one for it, or a call to type one. The "commandos" of the jihad
// are soldiers: they stay out of these patterns.
const WORDS = {
  en_us: /\b(same|all|this|the following) commands?\b|\b[Tt]ype (the|this|a|mat)\b/, fr_fr: /\b(même|toutes les|cette) commandes? |[Tt]apez /,
  es_es: /\b(mismo|este) comando\b|todos los comandos/i, pt_br: /\b(mesmo|este) comando\b|todos os comandos|\b[Dd]igite\b/i, pl_pl: /\bkomend(a|ę|y|ą)(?!\p{L})/iu, ja_jp: /コマンド(?!部隊| %s)/, ko_kr: /명령어/, zh_cn: /指令|输入/
}
// Words of the list above with an innocent meaning in the pack
const INNOCENT = /baton|bâton|bastón|commandes? (d['’e]|de )|puesto de|军/i
const used = {}
function look(where, text, lang) {
  read++
  let m = SLASH.exec(text) || (WORDS[lang] && !INNOCENT.test(text) && WORDS[lang].exec(text))
  if (!m) return
  let key = where.split('|').pop()
  if (OPERATOR[key]) { used[key] = true; return }
  bad.push(where + ': ' + text.slice(Math.max(0, m.index - 30), m.index + 60))
}
function walk(o, f) {
  if (typeof o === 'string') f(o, '')
  else if (o && typeof o === 'object') Object.keys(o).forEach(k => walk(o[k], (s, p) => f(s, k + (p ? '/' + p : ''))))
}
function files(dir, ok, out) {
  out = out || []
  if (!fs.existsSync(dir)) return out
  fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
    let p = path.join(dir, e.name)
    if (e.isDirectory()) { if (!/^(build|node_modules|\.gradle|bin)$/.test(e.name)) files(p, ok, out) } else if (ok(p.replace(/\\/g, '/'))) out.push(p)
  })
  return out
}
const short = p => path.relative(ROOT, p).replace(/\\/g, '/'), json = p => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))

// 1. translations: the pack, our mods
let langs = files(at('server/kubejs/assets'), p => /\/lang\/[a-z_]+\.json$/.test(p)).concat(files(at('mods-src'), p => /\/src\/.*\/lang\/[a-z_]+\.json$/.test(p)))
langs.forEach(p => { let l = path.basename(p, '.json'); walk(json(p), (s, k) => look(short(p) + '|' + k, s, l)) })
let seen = new Set(langs.filter(p => /assets[\\/]dune[\\/]lang/.test(p)).map(p => path.basename(p)))
if (seen.size < 11) bad.push('only ' + seen.size + ' languages of the pack were read')
// 2. quests: the source texts and what the game loads
files(at('tools/quest_text'), p => /\.json$/.test(p)).forEach(p => walk(json(p), (s, k) => look(short(p) + '|' + k, s, path.basename(p, '.json'))))
let snbt = files(at('server/config/ftbquests/quests/lang'), p => /\.snbt$/.test(p))
if (snbt.length < 11) bad.push('only ' + snbt.length + ' quest languages were read')
snbt.forEach(p => fs.readFileSync(p, 'utf8').split('\n').forEach((s, i) => (s.match(/"(?:[^"\\]|\\.)*"/g) || []).forEach(t => look(short(p) + '|line ' + (i + 1), t.slice(1, -1), path.basename(p, '.snbt')))))
// 3. the guide book and the skill trees
files(at('mods-src/dune-guide/src/main/resources'), p => /patchouli_books\/.*\.json$/.test(p)).concat(files(at('server/kubejs/data'), p => /(patchouli_books|puffish_skills)\/.*\.json$/.test(p)))
  .forEach(p => walk(json(p), (s, k) => { if (!/command/.test(k)) look(short(p) + '|' + k, s, 'en_us') }))
// 4. the player guide, but for the part written for the server owner
let guide = fs.readFileSync(at('docs/PLAYER_GUIDE.md'), 'utf8').split(/^## For the server owner/m)
if (guide.length !== 2) bad.push('PLAYER_GUIDE.md: the part for the server owner is missing')
guide[0].split('\n').forEach((s, i) => look('docs/PLAYER_GUIDE.md|line ' + (i + 1), s, 'en_us'))
// 5. texts written straight in a script instead of a translation
files(at('server/kubejs/server_scripts'), p => /\.js$/.test(p)).forEach(p => fs.readFileSync(p, 'utf8').split('\n').forEach((s, i) => {
  let m = /(?:\.tell|\.sendFailure|\.sendSuccess|setStatusMessage|Text\.\w+)\(\s*(['"`])((?:(?!\1).)*)\1/g, t
  while ((t = m.exec(s))) if (!/OPERATOR/.test(s)) look(short(p) + '|line ' + (i + 1), t[2], 'en_us')
}))
Object.keys(OPERATOR).forEach(k => { if (!used[k]) bad.push('exception no longer needed: ' + k) })

if (bad.length) { console.error(bad.length + ' text(s) ask for a command:\n' + bad.slice(0, 60).join('\n')); process.exit(1) }
console.log('OK: ' + read + ' texts read, none asks for a command')
