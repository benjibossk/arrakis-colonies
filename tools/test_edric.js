// Edric in the tank of the house of the Guild (dune_edric.js): node tools/test_edric.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const src = fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', 'dune_edric.js'), 'utf8')
const guild = fs.readFileSync(path.join(__dirname, 'place_guild_house.py'), 'utf8')
assert(/v\.mark\(TX, low, TZ, 'nav_tank', 'nav_upper'/.test(guild), 'his tank is the one of the upper hall')

let now, away = 5, plates = 0, told, tick
const has = cmd => {   // the commands ask three things: the tank, near or far, and the name plate
  const m = cmd.match(/^execute at Ann as @e\[type=marker,tag=nav_upper,distance=\.\.(\d+),limit=1\] at @s (.*)$/)
  assert(m, cmd)
  return away <= Number(m[1]) ? m[2] : null
}
const s = { tickCount: 43, runCommandSilent: c => {
  const rest = has(c)
  if (!rest) return
  if (/^run summon text_display /.test(rest)) { JSON.parse(rest.match(/text:'(.*)'\}$/)[1]); plates++ } else { assert(/^run kill @e\[type=text_display,tag=edric_name/.test(rest), rest); plates = 0 }
} }
const p = { username: 'Ann', persistentData: {}, level: { dimension: 'dune:arrakis' }, tell: k => told.push(k), setStatusMessage: k => told.push(k) }
s.players = [p]; s.players.size = () => 1
vm.runInNewContext(src, { eraLoad: () => now, ServerEvents: { tick: f => { tick = f } }, TR: k => ({ color: () => k }), TO: k => ({ translate: k }), TJ: k => JSON.stringify({ translate: k }),
  dvTellraw: (sv, q, parts) => told.push(parts[2].translate), resultat: (sv, c) => { const rest = has(c); return !rest ? 0 : rest == 'if entity @s' ? 1 : plates } })
const look = (era, cycle, d) => { now = { era: era, cycle: cycle }; away = d; told = []; tick({ server: s }); return told.join(' ') }

assert.strictEqual(look(1, 1, 5), ''); assert.strictEqual(plates, 0)
assert.strictEqual(look(2, 1, 40), ''); assert.strictEqual(plates, 0)
assert.strictEqual(look(2, 1, 20), ''); assert.strictEqual(plates, 1)
assert.strictEqual(look(2, 1, 5), 'edric.first edric.shade edric.hidden')
assert.strictEqual(look(2, 1, 5), ''); assert.strictEqual(plates, 1)
look(2, 1, 40); assert.strictEqual(look(2, 1, 5), 'edric.hidden', 'back beside him')
assert.strictEqual(look(3, 1, 5), 'edric.gone'); assert.strictEqual(plates, 0)
assert.strictEqual(look(3, 1, 5), '', 'told once')
assert.strictEqual(look(2, 2, 5), 'edric.first edric.shade edric.hidden', 'a new cycle: he is there again'); assert.strictEqual(plates, 1)
p.persistentData = {}; assert.strictEqual(look(4, 2, 5), '', 'a stranger to him is told nothing'); assert.strictEqual(plates, 0)
console.log('edric: his era only, his name once, his words once a cycle, gone after')
