// Coming back to a battle for Enfeil, joining it from the esplanade, and the guards of the banquet hall.
// Usage: node tools/test_rejoin.js [folder of server_scripts]
const fs = require('fs'), vm = require('vm'), path = require('path')
const DIR = process.argv[2] || path.join(__dirname, '../server/kubejs/server_scripts')
let bad = 0
const check = (name, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) bad++ }

function world() {
  const w = { cmds: [], moved: [], buttons: [], sent: [], ticks: [], logins: [], later: [], store: {} }
  const store = d => ({
    getBoolean: k => !!d[k], putBoolean: (k, v) => { d[k] = v }, getInt: k => d[k] || 0, putInt: (k, v) => { d[k] = v },
    getString: k => d[k] || '', putString: (k, v) => { d[k] = v }
  })
  const text = key => ({ key, color() { return this } })
  w.server = { tickCount: 0, persistentData: store(w.store), players: [], getLevel: () => ({}),
    runCommandSilent: c => { w.cmds.push(c); return 1 }, scheduleInTicks: (n, fn) => w.later.push(fn) }
  class Any { constructor() {} }
  const c = {
    // The steps of the battle itself need a real field: their errors are not the subject here.
    console: { log() {}, info() {}, warn() {}, error() {} }, Java: { loadClass: () => Any }, Text: { of: text }, TR: text,
    ServerEvents: { tick: fn => w.ticks.push(fn), commandRegistry() {}, loaded() {}, unloaded() {} }, PlayerEvents: { loggedIn: fn => w.logins.push(fn), loggedOut() {}, tick() {}, respawned() {} },
    dvId: p => p.id, getFaction: p => p.faction, getRep: p => p.rep, dvButton: (k, col, cmd) => cmd,
    dvTellraw: (s, p, l) => w.buttons.push([p.id, l[0]]), dvSend: (s, p, to) => w.sent.push([p.id, to]), graceful() {}, dvCount: () => 0,
    smugNear: () => false, dvKeyOfDim: () => null, soundAt() {}
  }
  ;['EntityEvents', 'BlockEvents', 'ItemEvents', 'LevelEvents', 'NativeEvents'].forEach(k => { c[k] = new Proxy({}, { get: () => () => {} }) })
  vm.createContext(c)
  w.load = f => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), c, { filename: f })
  w.run = code => vm.runInContext(code, c)
  w.player = (id, dim, x, y, z, o) => {
    const p = Object.assign({ id, username: id, x, y, z, faction: 'fremen', rep: 50, data: {}, said: [], level: { dimension: dim, getEntities: () => [] },
      isCreative: () => false, isSpectator: () => false, isAlive: () => true, tell(t) { this.said.push(t.key) }, server: w.server }, o || {})
    p.persistentData = store(p.data)
    w.server.players.push(p)
    return p
  }
  w.tickAt = n => { w.server.tickCount = n; w.ticks.forEach(fn => fn({ server: w.server })) }
  w.login = p => { w.logins.forEach(fn => fn({ player: p, server: w.server })); w.later.splice(0).forEach(fn => fn()) }
  w.tp = id => w.cmds.filter(k => k.indexOf(` tp ${id} `) >= 0).length
  return w
}
const FIELD = '{ x: 5000, y: 60, z: 5000, r: 0 }'
function battle(step) {
  const w = world()
  w.load('dune_enfeil.js')
  w.run(`enfRun = { step: ${step}, first: 2, t: 0, fight: 500, members: { A: 'A', B: 'B' }, down: {}, seat: 0, f: ${FIELD} }`)
  w.store.enfeil = `{"f":{"x":5000,"y":60,"z":5000,"r":0}}`
  return w
}
const centre = [5036, 70, 5090]

let w = battle(2), b = w.player('B', 'dune:enfeil', centre[0], centre[1], centre[2])
w.login(b)
check('a member who reconnects in the battle goes back into it', w.tp('B') == 1 && w.sent.length == 0)

w = battle(5); b = w.player('B', 'dune:enfeil', centre[0], centre[1], centre[2])
w.login(b)
check('also after the step that closes the doors to newcomers', w.tp('B') == 1 && w.sent.length == 0)

w = battle(2); b = w.player('B', 'dune:enfeil', centre[0], centre[1], centre[2]); b.data.enf_down = true
w.run('enfRun.down.B = 640')
w.login(b)
check('a fallen member who reconnects waits for the end of the count', w.tp('B') == 0 && w.sent.length == 0 && b.data.enf_down === true && b.said.indexOf('enfeil.down') >= 0)

w = battle(2); b = w.player('B', 'dune:enfeil', 0, 66, 0)
w.run('enfJoin')(w.server, b)
check('a member at the port of Enfeil joins with the button', w.tp('B') == 1)

w = battle(2); b = w.player('B', 'dune:enfeil', centre[0], centre[1], centre[2])
w.run('enfJoin')(w.server, b)
check('a member already in the battle is not moved', w.tp('B') == 0)

w = battle(2); const c = w.player('C', 'dune:enfeil', centre[0], centre[1], centre[2])
w.login(c)
check('a stranger who reconnects on the field is still sent to the port', w.sent.length == 1 && w.tp('C') == 0)

const pad = (step, o) => {
  const g = battle(step)
  Object.assign(g.store, { enf_pad: true, enf_pad_x: 100, enf_pad_y: 80, enf_pad_z: 100, dune_war_won_fremen: 1 })
  if (step < 0) g.run('enfRun = null')
  g.who = g.player('C', 'dune:arrakis', 101, 80, 101, o)
  return g
}
w = pad(0, { faction: 'atreides', rep: 15 })
w.tickAt(40)
check('no button below the reputation asked', w.buttons.length == 0)
w.who.rep = 20
w.tickAt(80); w.tickAt(120)
check('a friend who becomes eligible on the esplanade gets the join button, once', JSON.stringify(w.buttons) == '[["C","/dune_enfeil join"]]')
w = pad(-1); w.tickAt(40); w.tickAt(80)
check('without a war party a Fremen gets the call button, once', JSON.stringify(w.buttons) == '[["C","/dune_enfeil call"]]')
w.run(`enfRun = { step: 0, members: { A: 'A' }, down: {}, f: null }`); w.tickAt(120)
check('and the join button when somebody else calls it', JSON.stringify(w.buttons.slice(1)) == '[["C","/dune_enfeil join"]]')
w = pad(4); w.tickAt(40)
check('no button once newcomers are refused', w.buttons.length == 0)

w = world(); w.load('dune_banquet.js')
for (let t = 1; t <= 40; t++) w.tickAt(t)
check('nobody on Kaitain: no command for the hall', w.cmds.length == 0)
w.player('A', 'dune:kaitain', 0, 66, 0)
for (let t = 41; t <= 80; t++) w.tickAt(t)
check('the Sardaukar of the hall are made hosts again, captains and strangers left alone', w.cmds.length == 2 &&
  ['banquet_table', 'tag=camp_corrino', 'tag=!dune_capitaine', 'distance=..24', 'add dune_host'].every(k => w.cmds[0].indexOf(k) >= 0))

console.log(bad ? bad + ' failure(s)' : 'all good')
process.exit(bad ? 1 : 0)
