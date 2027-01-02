// The ledger of the solari (dune_ledger_engine.js): what counts as new money, the bounds, and the three alerts.
const fs = require('fs'), path = require('path'), vm = require('vm')
const root = path.join(__dirname, '..')
const fail = []
const ok = (cond, what) => { if (!cond) fail.push(what) }
const ctx = {}
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(path.join(root, 'server/kubejs/server_scripts/dune_ledger_engine.js'), 'utf8') + '\nthis.LED = LED; this.ledNew = ledNew; this.ledTop = ledTop; this.ledPerHour = ledPerHour', ctx)
const L = ctx.LED
const who = (id, day) => ({ id, name: id.toUpperCase(), house: 'atreides', dim: 'dune:arrakis', day: day || 1 })

let st = ctx.ledNew()
ctx.ledAdd(st, who('a'), 'dig', 40)
ctx.ledAdd(st, who('a'), 'dig', 10)
ctx.ledAdd(st, who('a'), 'back.arena', 5)
ctx.ledAdd(st, who('a'), 'xfer.challenge', 20)
ctx.ledAdd(st, who('a'), 'lift', -30)
ok(st.gain.dig === 50 && st.spend.lift === 30 && st.back['back.arena'] === 5 && st.xfer['xfer.challenge'] === 20, 'kinds: ' + JSON.stringify([st.gain, st.spend]))
ok(Object.keys(st.gain).length === 1, 'a deposit returned and a duel stake are not new money')
ok(st.lines.length === 4 && st.lines[0].amount === 50 && st.lines[0].times === 2, 'a run of the same kind is one line')
const line = st.lines[0]
ok(line.day === '1' && line.name === 'A' && line.house === 'atreides' && line.dim === 'dune:arrakis' && line.source === 'dig', 'a line says day, player, House, world, source')

// bounded, whatever is thrown at it
st = ctx.ledNew()
for (let i = 0; i < 2000; i++) ctx.ledAdd(st, who('p' + (i % 3), i), 's' + (i % 5), i % 2 ? 1 : -1)
ok(st.lines.length === L.lines && Object.keys(st.days).length === L.days && Object.keys(st.players.p0.days).length <= L.days, 'bounded')
for (let i = 0; i < 500; i++) ctx.ledAlert(st, 'p0', 'rate', 's' + i, 10)
ok(st.alerts.length === L.alerts, 'alerts bounded')

// rate: over the last active hour, by source and in all
st = ctx.ledNew()
ok(ctx.ledAdd(st, who('a'), 'dig', L.sourceRate) === null, 'at the limit is not an alert')
let a = ctx.ledAdd(st, who('a'), 'dig', 1)
ok(a && a.kind === 'rate' && a.source === 'dig' && a.amount === L.sourceRate + 1 && a.name === 'A', 'rate by source: ' + JSON.stringify(a))
ok(ctx.ledAdd(st, who('a'), 'dig', 1) === null && st.alerts.length === 1 && st.alerts[0].amount === L.sourceRate + 2, 'one alert, that grows')
ctx.ledActive(st, 'a', 3600)
ok(ctx.ledAdd(st, who('a'), 'dig', 100) === null, 'an hour later the window is clean')
st = ctx.ledNew()
for (let i = 0; i < 40; i++) { ctx.ledActive(st, 'a', 900); ok(ctx.ledAdd(st, who('a'), 'x' + (i % 2), 200) === null, 'a steady ' + 800 + ' an hour is normal') }
st = ctx.ledNew()
ctx.ledAdd(st, who('a'), 'x', 800)
a = ctx.ledAdd(st, who('a'), 'y', 800)
ok(a && a.source === '*' && a.amount === 1600, 'rate in all')
ok(ctx.ledAdd(st, who('a'), 'back.y', 5000) === null, 'a refund is no rate')

// holdings: a copy shows, a chest given by a friend does not
st = ctx.ledNew()
ctx.ledSample(st, 'a', 500, 'loose')
ctx.ledSample(st, 'b', 0, 'loose')
ok(st.alerts.length === 0, 'the first look is a baseline')
ctx.ledAdd(st, who('a'), 'dig', 64)
ok(ctx.ledSample(st, 'a', 564, 'loose') === null && st.players.a.loose === 0, 'explained')
ctx.ledSample(st, 'a', 0, 'box')
ok(ctx.ledSample(st, 'b', 564, 'box') === null && st.alerts.length === 0, 'passed through a chest: no one is accused')
ctx.ledSample(st, 'b', 0, 'floor')
ok(ctx.ledSample(st, 'a', 564, 'floor') === null && st.alerts.length === 0, 'and on the ground')
a = ctx.ledSample(st, 'a', 564 + L.loose + 1, 'loose')
ok(a && a.kind === 'unexplained' && a.id === 'a' && a.amount === L.loose + 1, 'money from nowhere: ' + JSON.stringify(a))
st = ctx.ledNew()
ctx.ledSample(st, 'a', 100, 'loose')
ctx.ledWorld(st, 'kill', 3000)
ok(ctx.ledSample(st, 'a', 3100, 'floor') === null, 'what the world dropped may be picked up')
a = ctx.ledSample(st, 'a', 3100 + L.found + 1, 'box')
ok(a && a.kind === 'found' && a.id === 'a' && a.amount === L.found + 1, 'a chest that gives more than ever existed: ' + JSON.stringify(a))
// a give that fell on the ground for want of room is not a loss then a copy
st = ctx.ledNew()
ctx.ledSample(st, 'a', 0, 'loose')
ctx.ledAdd(st, who('a'), 'pot', 64)
ctx.ledSample(st, 'a', 0, 'loose')
ctx.ledSample(st, 'a', 64, 'floor')
ok(st.alerts.length === 0 && st.players.a.loose === 0, 'dropped then picked up')

// loop
st = ctx.ledNew()
ctx.ledTrade(st, 'a', 'buy', 'x:rice', 64, 300)
ok(ctx.ledTrade(st, 'a', 'sell', 'x:rice', 64, 250) === null, 'selling under the price is no loop')
st = ctx.ledNew()
ctx.ledTrade(st, 'a', 'buy', 'x:rice', 64, 300)
a = ctx.ledTrade(st, 'a', 'sell', 'x:rice', 64, 400)
ok(a && a.kind === 'loop' && a.source === 'x:rice' && a.amount === 100, 'a loop that pays: ' + JSON.stringify(a))

// owed to the one who is away: booked when handed over, oldest first
st = ctx.ledNew()
ctx.ledOwe(st, 'a', 'back.spr', 10)
ctx.ledOwe(st, 'a', 'pot', 20)
ctx.ledOwe(st, 'a', 'pot', 5)
ok(JSON.stringify(ctx.ledDue(st, 'a', 30, 'x')) === '[["back.spr",10],["pot",20]]' && JSON.stringify(ctx.ledDue(st, 'a', 7, 'x')) === '[["pot",5],["x",2]]', 'owed')
ok(st.lines.length === 0 && Object.keys(st.gain).length === 0, 'nothing is booked before')

// first purchase, and the hours
st = ctx.ledNew()
ctx.ledActive(st, 'a', 5400)
ctx.ledFirst(st, 'a', 'atomics', 7)
ctx.ledActive(st, 'a', 3600)
ctx.ledFirst(st, 'a', 'atomics', 9)
ok(st.players.a.first.atomics.hours === 1.5 && st.players.a.first.atomics.day === 7, 'the first time only')
ctx.ledAdd(st, who('a'), 'dig', 250)
ok(ctx.ledPerHour(st.players.a) === 100 && ctx.ledTop({ a: 1, b: 3, c: 2 }, 2)[0][0] === 'b', 'per hour and top')
ok(JSON.parse(JSON.stringify(st)).players.a.gain.dig === 250, 'it is plain data: it goes in the world and comes back')

if (fail.length) { console.error('ledger: ' + fail.slice(0, 12).join('\n') + '\n' + fail.length + ' failure(s)'); process.exit(1) }
console.log('ledger: ok')
