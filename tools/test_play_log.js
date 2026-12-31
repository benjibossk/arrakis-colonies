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
