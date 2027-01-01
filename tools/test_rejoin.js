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
  w.day = 0
  w.server = { tickCount: 0, persistentData: store(w.store), players: [], overworld: () => ({ time: w.day * 24000 }), tell() {}, getLevel: () => ({ getEntities: () => [] }),
    runCommandSilent: c => { w.cmds.push(c); return 1 }, scheduleInTicks: (n, fn) => w.later.push(fn) }
  class Any { constructor() {} }
  const c = {
    // The steps of the battle itself need a real field: their errors are not the subject here.
    console: { log() {}, info() {}, warn() {}, error() {} }, Java: { loadClass: () => Any }, Text: { of: text }, TR: text,
    ServerEvents: { tick: fn => w.ticks.push(fn), commandRegistry() {}, loaded() {}, unloaded() {} }, PlayerEvents: { loggedIn: fn => w.logins.push(fn), loggedOut() {}, tick() {}, respawned() {} },
    dvId: p => p.id, getFaction: p => p.faction, getRep: p => p.rep, dvButton: (k, col, cmd) => cmd,
    dvGive: require('./fake_give.js'), dvPick: () => {}, dvTellraw: (s, p, l) => w.buttons.push([p.id, l[0]]), dvSend: (s, p, to) => w.sent.push([p.id, to]), graceful() {}, dvCount: p => p.burner || 0, TJ: k => k,
    smugNear: () => false, dvKeyOfDim: () => null, soundAt() {}, musicMoment() {}, direction: () => 'n',
    dvPlayer: (s, id) => s.players.filter(q => q.id == id)[0] || null
  }
  ;['EntityEvents', 'BlockEvents', 'ItemEvents', 'LevelEvents', 'NativeEvents'].forEach(k => { c[k] = new Proxy({}, { get: () => () => {} }) })
  vm.createContext(c)
  c.TR = c.Text.of
  w.load = f => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), c, { filename: f })
  w.run = code => vm.runInContext(code, c)
  w.player = (id, dim, x, y, z, o) => {
    const p = Object.assign({ id, username: id, x, y, z, faction: 'fremen', rep: 50, data: {}, said: [], level: { dimension: dim, getEntities: () => [] },
      isCreative: () => false, isSpectator: () => false, isAlive: () => true, isPassenger: () => false, addTag() {}, removeTag() {}, setStatusMessage() {}, tell(t) { this.said.push(t.key) }, server: w.server }, o || {})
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
  w.load('dune_enfeil_case.js')
  w.run(`enfRun = { step: ${step}, first: 2, t: 0, fight: 500, members: { A: 'A', B: 'B' }, down: {}, data: {}, forced: [], jobs: [], guns: [], troops: {}, slow: {}, seat: 0, f: ${FIELD} }`)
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

// ---------- gone while the battle goes on ----------
const cleared = id => w.cmds.filter(k => k == `clear ${id} dune:stone_burner`).length

w = battle(5); b = w.player('B', 'dune:enfeil', centre[0], centre[1], centre[2], { burner: 1 })
w.run('enfRun.data = { box: [5036, 68, 5090] }')
w.login(b)
check('the case was put back while its bearer was away: the one they held is taken', cleared('B') == 1)

w = battle(5); b = w.player('B', 'dune:enfeil', centre[0], centre[1], centre[2], { burner: 1 })
w.player('A', 'dune:enfeil', centre[0], centre[1], centre[2], { burner: 1 })
w.run('enfRun.data = { box: null }')
w.login(b)
check('a comrade carries the case put back: no second one', cleared('B') == 1 && cleared('A') == 0)

w = battle(7); b = w.player('B', 'dune:enfeil', centre[0], centre[1], centre[2], { burner: 1 })
w.run('enfRun.data = {}')
w.login(b)
check('the case was set off while they were away: nothing left in their pockets', cleared('B') == 1)

w = battle(5); b = w.player('B', 'dune:enfeil', centre[0], centre[1], centre[2], { burner: 1 })
w.run('enfRun.data = { box: null }')
w.login(b)
check('a bearer back before the case is put back keeps it', cleared('B') == 0 && w.tp('B') == 1)

// a member fallen, then gone: the battle is not held open for them
const empty = (w, n) => { for (let i = 0; i < n; i++) w.tickAt(1); return w.run('enfRun === null') }
const alone = () => {
  const w = battle(2)
  w.run(`Object.assign(enfRun, { step: 1, t: -1e9, members: { B: 'B' }, down: { B: 640 }, empty: 0 })`)
  return w
}
w = alone()
check('a fallen member who left the server does not hold the battle: called off after a minute', empty(w, 1202))
w = alone(); w.player('B', 'dune:enfeil', centre[0], centre[1], centre[2], { isSpectator: () => true })
w.run('enfRun.down.B = 1e9')
check('a fallen member still there is waited for', !empty(w, 1202))
w = alone(); b = w.player('B', 'dune:enfeil', centre[0], centre[1], centre[2], { isSpectator: () => true })
w.run('enfLeave')(w.server, b)
check('a fallen member who withdraws is off the count of the fallen', w.run('Object.keys(enfRun.down).length') == 0)

// ---------- back after the battle is over ----------
const after = () => { const w = world(); w.load('dune_enfeil.js'); w.store.enfeil = `{"f":{"x":5000,"y":60,"z":5000,"r":0}}`; return w }
w = battle(2); b = w.player('B', 'dune:enfeil', 0, 66, 0)
w.run('enfJoin')(w.server, b)
Object.assign(b, { x: centre[0], y: centre[1], z: centre[2] })
w.server.players.splice(0)
w.run('enfFail')(w.server, w.run('enfRun'), 'enfeil.failed')
w.sent.splice(0); w.server.players.push(b); w.login(b)
check('gone when the battle was lost: taken off the field at their return', w.sent.length == 1 && b.data.enf_in === false)
w.login(b)
check('once only', w.sent.length == 1)

w = after(); b = w.player('B', 'dune:enfeil', centre[0], centre[1], centre[2]); b.data.enf_in = true
w.login(b)
check('the server stopped in the middle of the battle: taken off the field', w.sent.length == 1)

w = battle(2); b = w.player('B', 'dune:enfeil', 0, 66, 0)
w.run('enfJoin')(w.server, b)
Object.assign(b, { x: centre[0], y: centre[1], z: centre[2] })
w.run('enfFail')(w.server, w.run('enfRun'), 'enfeil.failed')
w.sent.splice(0); w.login(b)
check('here when it ended: not moved at a later connection', w.sent.length == 0)

w = after(); b = w.player('B', 'dune:enfeil', 0, 66, 0); b.data.enf_in = true
w.login(b)
check('far from the field, the note alone moves nobody', w.sent.length == 0 && b.data.enf_in === false)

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

// ---------- the share of somebody gone before the victory ----------
w = world(); w.load('dune_banquet.js')
const banquetDayOf = w.run('banquetDay')
const won = (fought, o) => {
  const g = battle(7)
  g.load('dune_banquet.js')
  g.run('enfRun.data = {}')
  g.run(`enfRun.fought = { B: ${fought} }`)
  g.day = 4
  g.run('enfWin')(g.server, g.run('enfRun'))
  g.b = g.player('B', 'dune:arrakis', 0, 66, 0, o)
  return g
}
const given = (g, what) => g.cmds.filter(k => k.indexOf(`give B ${what}`) == 0).length
w = won(60); w.login(w.b)
check('gone at the victory after a minute of battle: paid at their return', given(w, 'dune:solari 64') == 1 && given(w, 'dune:lame_synoche') == 1 && w.b.data.enf_won === true && w.b.data.enf_day == 5)
w.login(w.b); w.login(w.b)
check('paid once only, however often they reconnect', given(w, 'dune:solari') == 1 && given(w, 'dune:lame_synoche') == 1)
w = won(60); w.day = 9; w.login(w.b)
check('paid days later: the war day of the victory is what is noted', w.b.data.enf_day == 5)
w = battle(7); w.load('dune_banquet.js'); b = w.player('B', 'dune:arrakis', 0, 66, 0)
w.run('enfRun.data = {}; enfRun.fought = { B: 300 }'); w.run('enfWin')(w.server, w.run('enfRun')); w.login(b)
check('on the server but away from the field at the victory: no note is made', given(w, '') == 0)
w = won(60); const note = w.store.enfeil, after2 = world()
after2.load('dune_enfeil.js'); after2.load('dune_banquet.js'); after2.store.enfeil = note
w = after2; b = w.player('B', 'dune:arrakis', 0, 66, 0)
w.login(b)
check('the note outlives a restart', given(w, 'dune:solari 64') == 1)
const saved = w.store.enfeil, third = world()
third.load('dune_enfeil.js'); third.load('dune_banquet.js'); third.store.enfeil = saved
third.login(third.player('B', 'dune:arrakis', 0, 66, 0, {}))
check('and is struck out for good after the payment', third.cmds.filter(k => k.indexOf('give B') == 0).length == 0)
w = won(59); w.login(w.b)
check('too short a part in the battle: nothing', given(w, '') == 0)
w = won(0); w.login(w.b)
check('never fought: nothing', given(w, '') == 0)
w = won(60); w.b.data.enf_won = true; w.b.data.enf_day = 2; w.login(w.b)
check('a later victory gives the small share', given(w, 'dune:solari 16') == 1 && given(w, 'dune:solari 64') == 0)
w = won(60); w.b.data.enf_won = true; w.b.data.enf_day = 5; w.login(w.b)
check('already paid that war day: nothing more', given(w, '') == 0)
w = battle(7); w.load('dune_banquet.js'); b = w.player('B', 'dune:enfeil', centre[0], centre[1], centre[2])
w.run('enfRun.data = {}; enfRun.fought = { B: 300 }')
w.run('enfWin')(w.server, w.run('enfRun')); w.login(b)
check('here at the victory: paid on the spot and not a second time', given(w, 'dune:solari 64') == 1 && given(w, 'dune:solari') == 1)
w = battle(2); w.run('enfRun.step = 2; enfRun.t = 0')
w.player('A', 'dune:enfeil', centre[0], centre[1], centre[2])
w.player('B', 'dune:arrakis', 0, 66, 0)
for (let i = 0; i < 200; i++) w.tickAt(1)
check('seconds of battle are counted for those on the field only', w.run('enfRun.fought.A') == 10 && !w.run('enfRun.fought.B'))

// ---------- the way back in while the battle goes on ----------
const joins = (g, id) => g.buttons.filter(x => x[0] == id && x[1] == '/dune_enfeil join').length
const ticks = (g, n) => { for (let i = 0; i < n; i++) g.tickAt(1) }
w = battle(2)
w.player('A', 'dune:enfeil', centre[0], centre[1], centre[2])
b = w.player('B', 'dune:arrakis', 0, 66, 0)
ticks(w, 500)
check('a member back on Arrakis during the battle gets the join button, once', joins(w, 'B') == 1 && joins(w, 'A') == 0)
w.login(b); ticks(w, 100)
check('and again after a new connection', joins(w, 'B') == 2)
b.level.dimension = 'dune:enfeil'; Object.assign(b, { x: centre[0], y: centre[1], z: centre[2] }); ticks(w, 100)
b.level.dimension = 'dune:arrakis'; ticks(w, 100)
check('and again after going back and leaving once more', joins(w, 'B') == 3)
w = battle(2); w.player('A', 'dune:enfeil', centre[0], centre[1], centre[2]); w.player('B', 'dune:caladan', 0, 66, 0)
w.player('C', 'dune:arrakis', 0, 66, 0); ticks(w, 300)
check('no button on another world, none for a stranger', joins(w, 'B') == 0 && joins(w, 'C') == 0)

console.log(bad ? bad + ' failure(s)' : 'all good')
process.exit(bad ? 1 : 0)
