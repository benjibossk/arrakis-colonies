// Marriages and murders of the Houses, on a false server: node tools/test_intrigue.js
const assert = require('assert')
const { makeWorld, boot, player, seconds, restart } = require('./fake_game.js')
const FILES = ['dune_leaders_engine.js', 'dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_war_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js', 'dune_outpost.js', 'dune_leaders.js']
const NAMES = ['warGet', 'warPut', 'leadConvey', 'leadRuin', 'leadBanquet', 'leadProtect', 'leadAnswer', 'leadAhead', 'leadDawn', 'leadForce', 'warTurn', 'warSeeded', 'leadInputs']
const w = makeWorld(3)
const MORE = { warHouse: h => 'house.' + h }
let api = boot(w, FILES, NAMES, MORE), g = api.g, s = api.s
const p = player(w, 'p0', 1000, 1000) // of House Atreides
p.server = s
const said = k => p.told.indexOf('lead.' + k) >= 0
const plan = x => { const st = g.warGet(s); assert(g.leadForce(st, x.h, x.kind, g.warSeeded(1)) || st.lead); st.lead.plans = [Object.assign({ id: 9, day: st.day + 2 }, x)]; st.lead.effects = []; g.warPut(s, st) }
const plans = () => g.warGet(s).lead.plans
const turn = () => { const st = g.warGet(s); g.warTurn(st, g.warSeeded(4)); g.warPut(s, st); g.leadDawn(s, st) }

// nothing announced: every answer says so and takes nothing
Object.assign(p.items, { 'dune:muster_atreides': 1, 'dune:muster_mercenary': 1, 'dune:snooper': 1, 'dune:solari': 24 })
const purse = JSON.stringify(p.items)
g.leadConvey(s, p); g.leadRuin(s, p); g.leadProtect(s, p, 'guard'); g.leadProtect(s, p, 'snooper'); g.leadBanquet(s, p)
assert(said('no_marriage') && said('no_assassin'))
assert.strictEqual(JSON.stringify(p.items), purse, 'nothing taken for nothing')

// a marriage of his House
plan({ kind: 'marriage', h: 'corrino', a: 'corrino', b: 'atreides' })
assert(g.leadAnswer(g.warGet(s), 'atreides').length && g.leadAhead(p, g.warGet(s), true) == 1)
g.leadConvey(s, p); g.leadConvey(s, p); g.leadBanquet(s, p); g.leadBanquet(s, p); g.leadRuin(s, p)
assert.deepStrictEqual([p.items['dune:muster_atreides'], p.items['dune:muster_mercenary'], p.items['dune:solari']], [0, 1, 24], 'one escort, paid once')
api = restart(w, FILES, NAMES, MORE); g = api.g; s = api.s; p.server = s
turn(); turn()
const wed = g.warGet(s).lead.effects.filter(e => e.kind == 'marriage')[0]
assert(wed && wed.escort === undefined && wed.lent.atreides == 2 && wed.until - g.warGet(s).day == 13)
g.leadAhead(p, g.warGet(s), false)

// one between two others: he may spoil it, for solari and two grudges
plan({ kind: 'marriage', h: 'bene_gesserit', a: 'corrino', b: 'smugglers' })
g.leadRuin(s, p)
assert(!plans().length && p.items['dune:solari'] == 0 && said('sabotage.known'))

// the leader of his House is the target
plan({ kind: 'assassination', h: 'harkonnen', target: 'atreides', way: 'seeker' })
g.leadProtect(s, p, 'snooper')
assert(plans().length == 1 && p.items['dune:snooper'] == 1, 'a snooper is not taken against a hunter-seeker')
g.leadProtect(s, p, 'guard')
assert(!plans().length && p.items['dune:muster_mercenary'] == 0)
plan({ kind: 'assassination', h: 'harkonnen', target: 'atreides', way: 'poison' })
g.leadAhead(p, g.warGet(s), true)
g.leadProtect(s, p, 'guard')
assert(said('need_squad') && plans().length == 1)
g.leadProtect(s, p, 'snooper')
assert(!plans().length && p.items['dune:snooper'] == 0)
plan({ kind: 'assassination', h: 'harkonnen', target: 'atreides', way: 'poison' })
turn(); turn()
assert(g.warGet(s).lead.effects.some(e => e.kind == 'hurt'))
g.leadAhead(p, g.warGet(s), false)
turn(); turn(); turn(); turn()
seconds(w, api, 2)
assert.deepStrictEqual(w.bad, [])
console.log('intrigues: ok')
