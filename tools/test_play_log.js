// The play log: node tools/test_play_log.js
// Its plain Java part is compiled and run here (grouped errors, size cap, player numbers, no path or address), then
// tools/read_play_log.py reads the file it left. Without a JDK the Java part is skipped and says so.
const fs = require('fs')
const os = require('os')
const path = require('path')
const assert = require('assert')
const { execFileSync, spawnSync } = require('child_process')

const root = path.join(__dirname, '..')
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8')

const version = /^version = "([^"]+)"/m.exec(read('pack', 'pack.toml'))[1]
assert.strictEqual(read('server', 'kubejs', 'config', 'arrakis_version.txt').trim(), version, 'kubejs/config/arrakis_version.txt must follow pack.toml')
for (const f of ['server_scripts/dune_playlog.js', 'config/arrakis_version.txt'])
  assert.strictEqual(read('pack', 'kubejs', ...f.split('/')), read('server', 'kubejs', ...f.split('/')), 'pack copy differs: ' + f)

// playNote: each note is new for the log, and every word it can be given fits what Watch.java accepts
{
  const saved = {}, on = {}
  const s = { persistentData: { getString: k => saved[k] || '', putString: (k, v) => { saved[k] = v } } }
  const events = { loaded: f => { on.loaded = f }, tick: () => {} }
  const c = require('vm').createContext({ ServerEvents: events, Java: { loadClass: () => ({ on: () => true, watch: (server, data) => { on.looks = (on.looks || 0) + 1; on.known = data.getString('dune_notes') } }) }, console })
  require('vm').runInContext(read('server', 'kubejs', 'server_scripts', 'dune_playlog.js') + '\n;this.playNote = playNote', c)
  on.loaded({ server: s })
  assert.strictEqual(saved.dune_notes, '{"done":{}}', 'the document is there before the first note')
  for (const w of ['rally|village|war', 'teller|asked|saga', 'rally|village|war']) c.playNote(s, w)
  assert(on.known.startsWith('{"done":{'), 'the log knows the document before a note of the first seconds')
  assert.strictEqual(saved.dune_notes, JSON.stringify({ done: { 'rally|village|war': 3, 'teller|asked|saga': 2 }, n: 3 }))
  on.loaded({ server: s })
  assert(saved.dune_notes.includes('"n":3'), 'a restart keeps the notes')

  const code = f => read('server', 'kubejs', 'server_scripts', f)
  const got = require('vm').createContext({ console })
  require('vm').runInContext(['dune_rally_engine.js', 'dune_teller_engine.js', 'dune_intrigue_engine.js', 'dune_front_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_lands_engine.js'].map(code).join('\n') +
    '\n;this.K = { roles: Object.keys(RLY_ROLES), tales: Object.keys(TLR_TALES).concat("none"), beats: Object.keys(TLR_BEATS).concat("heavy_loss", "raid_refused"), posts: Object.keys(ITG_POSTS), cards: Object.keys(ITG_CARDS), lands: Object.keys(LANDS_RULES) }', got)
  const K = got.K, words = [].concat(
    K.roles.map(r => 'rally|village|' + r), K.roles.map(r => 'rally|goods_taken|' + r), ['rally|step|three', 'intrigue|cards_given_back', 'oath|waits_in_the_hold', 'town|founded|atreides'],
    K.lands.map(l => 'lands|given_back|' + l),
    K.tales.map(t => 'teller|asked|' + t), ...K.tales.map(t => K.beats.map(b => 'teller|' + t + '|' + b)),
    K.posts.map(p => 'intrigue|post_taken|' + p), K.cards.map(k => 'intrigue|card_won|' + k), K.cards.map(k => 'intrigue|card_played|' + k))
  for (const w of words) assert(/^[a-z_|]{1,40}$/.test(w), 'the log would not write ' + w)
  const calls = ['dune_rally.js', 'dune_teller.js', 'dune_intrigue.js', 'dune_lands.js', 'dune_heighliner.js', 'dune_villages_town.js'].map(f => (code(f).match(/playNote\(/g) || []).length)
  assert.strictEqual(calls.join(), '3,3,4,1,1,1', 'notes of the rally, the storyteller, the intrigue, the lands and the hold')
}

const jdk = [process.env.JAVA_HOME, 'D:/Dev/jdk/jdk-21.0.13.1+2'].filter(Boolean).map(h => path.join(h, 'bin')).concat([''])
  .find(bin => { const r = spawnSync(path.join(bin, 'javac'), ['-version'], { encoding: 'utf8' }); return r.status === 0 && Number((/javac (\d+)/.exec(r.stdout + r.stderr) || [])[1]) >= 21 })
if (jdk === undefined) {
  console.log('play log: no JDK 21, the Java part is NOT tested')
  process.exit(0)
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'playlog-'))
try {
  const src = path.join('mods-src', 'dune-pillards', 'src', 'main', 'java', 'fr', 'dune', 'pillards', 'journal')
  const sources = ['PlayLog.java', 'Watch.java', 'Lag.java'].map(f => path.join(src, f)).concat(path.join('tools', 'playlog', 'PlayLogCheck.java'))
  const classes = path.join(tmp, 'classes'), game = path.join(tmp, 'game')
  fs.mkdirSync(game)
  execFileSync(path.join(jdk, 'javac'), ['-encoding', 'utf-8', '-d', classes, ...sources], { cwd: root, stdio: 'inherit' })
  const sample = execFileSync(path.join(jdk, 'java'), ['-cp', classes, 'PlayLogCheck', game], { encoding: 'utf8' }).trim()
  if (process.argv[2] === '--show') console.log(fs.readFileSync(sample, 'utf8'))
  const python = ['python3', 'python'].find(p => spawnSync(p, ['-c', '']).status === 0)
  const page = execFileSync(python, ['-X', 'utf8', path.join('tools', 'read_play_log.py'), path.dirname(sample)], { cwd: root, encoding: 'utf8' })
  if (process.argv[2] === '--show') console.log(page)
  for (const s of ['1 session(s)', 'stopped cleanly', 'pack 0.1.1', '240x in 1 session(s)', 'dune_raid.js#88', 'deaths 1', 'closed without a final state 1'])
    assert(page.includes(s), 'the summary lacks ' + s + '\n' + page)
  assert(page.split('\n').length < 70, 'one page')
  console.log('play log: ok')
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
