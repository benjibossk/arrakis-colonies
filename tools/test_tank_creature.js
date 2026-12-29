// The creature of the Guild tanks (dune_tank_creature.js) in a false world that knows the few commands it sends:
// one set of five parts per tank, after a restart, an unloaded chunk, a structure placed again, with two players;
// then the parts, as the script places them, stay inside the gas of each tank of the real templates.
// The last checks put defects back in the script: the test must see them. Usage: node tools/test_tank_creature.js
const fs = require('fs'), vm = require('vm'), path = require('path'), zlib = require('zlib')
const KJS = path.join(__dirname, '../server/kubejs')
const src = f => fs.readFileSync(path.join(KJS, 'server_scripts', f), 'utf8')
const MODEL = src('dune_navigator_model.js'), SCRIPT = src('dune_tank_creature.js')

// ---------- the false world ----------
function makeWorld() { return { entities: [], players: [], commands: 0, particles: 0, next: 0 } }
const loaded = (w, e) => w.players.some(p => p.dim === e.dim && Math.hypot(p.x - e.x, p.z - e.z) <= 96)
function add(w, type, dim, x, y, z, tags, more) {
  const e = Object.assign({ id: ++w.next, type: type.replace('minecraft:', ''), dim, x, y, z, yaw: 0, tags: new Set(tags) }, more)
  w.entities.push(e)
  return e
}
function select(w, text, at) {
  const m = text.match(/^@e\[(.*)\]$/)
  if (!m) throw new Error('selector ' + text)
  let limit = Infinity, list = w.entities.filter(e => loaded(w, e))
  for (const part of m[1].split(',')) {
    const [k, v] = part.split('=')
    if (k === 'type') list = list.filter(e => e.type === v)
    else if (k === 'tag') list = list.filter(e => v[0] === '!' ? !e.tags.has(v.slice(1)) : e.tags.has(v))
    else if (k === 'distance') list = list.filter(e => e.dim === at.dim && Math.hypot(e.x - at.x, e.y - at.y, e.z - at.z) <= Number(v.slice(2)))
    else if (k === 'limit') limit = Number(v)
    else if (k !== 'sort') throw new Error('selector argument ' + k)
  }
  return list.slice(0, limit)
}
const numbers = (text, key) => { const m = text.match(new RegExp(key + ':\\[([^\\]]*)\\]')); return m && m[1].split(',').map(parseFloat) }
function transformation(text) {
  const t = { translation: numbers(text, 'translation'), left: numbers(text, 'left_rotation'), scale: numbers(text, 'scale') }
  if (!t.translation || !t.left || !t.scale || !numbers(text, 'right_rotation')) throw new Error('transformation ' + text)
  return t
}
function exec(w, cmd, at) {
  let m
  if ((m = cmd.match(/^execute at (\S+) run (.*)$/))) return exec(w, m[2], w.players.find(p => p.name === m[1]))
  if ((m = cmd.match(/^execute as (@e\[[^\]]*\]) at @s(.*?) run (.*)$/))) {
    let n = 0
    for (const s of select(w, m[1], at || {})) {
      if (!w.entities.includes(s)) continue
      const here = { dim: s.dim, x: s.x, y: s.y, z: s.z, yaw: s.yaw, self: s }
      const unless = m[2].match(/^ unless entity (@e\[[^\]]*\])$/), moved = m[2].match(/^ positioned \^ \^(\S+) \^(\S+)$/)
      if (m[2] && !unless && !moved) throw new Error('execute ' + m[2])
      if (unless && select(w, unless[1], here).length) continue
      n += exec(w, m[3], here)
    }
    return n
  }
  if ((m = cmd.match(/^tag (@e\[[^\]]*\]) (add|remove) (\S+)$/))) {
    const list = select(w, m[1], at || {}).filter(e => e.tags.has(m[3]) === (m[2] === 'remove'))
    for (const e of list) m[2] === 'add' ? e.tags.add(m[3]) : e.tags.delete(m[3])
    return list.length
  }
  if ((m = cmd.match(/^kill (@e\[[^\]]*\])$/))) {
    const list = select(w, m[1], at || {})
    w.entities = w.entities.filter(e => !list.includes(e))
    return list.length
  }
  if ((m = cmd.match(/^summon minecraft:item_display ~ ~ ~ (\{.*\})$/))) {
    const tags = m[1].match(/Tags:\[([^\]]*)\]/)[1].split(',').map(t => t.replace(/"/g, ''))
    const data = Number(m[1].match(/custom_model_data":(\d+)/)[1])
    add(w, 'item_display', at.dim, at.x, at.y, at.z, tags, { cmd: data, shape: transformation(m[1]) })
    return 1
  }
  if ((m = cmd.match(/^data merge entity (@e\[[^\]]*limit=1\]) (\{.*\})$/))) {
    const [e] = select(w, m[1], at)
    if (e) e.shape = transformation(m[2])
    return e ? 1 : 0
  }
  if ((m = cmd.match(/^tp (@e\[[^\]]*\]) ~ ~ ~ ~(-?[\d.]+) 0$/))) {
    const list = select(w, m[1], at)
    for (const e of list) { e.x = at.x; e.y = at.y; e.z = at.z; e.yaw = at.yaw + Number(m[2]) }
    return list.length
  }
  if (/^particle minecraft:dust\{color:\[[\d.,]+\],scale:[\d.]+\} ~ ~ ~ [\d.]+ [\d.]+ [\d.]+ 0 \d+$/.test(cmd)) { w.particles++; return 1 }
  throw new Error('unknown command: ' + cmd)
}
// one run of the scripts; a restart is a second one on the same world
function boot(w, script) {
  const handlers = []
  const ctx = vm.createContext({ ServerEvents: { tick: f => handlers.push(f) }, resultat: (s, c) => { w.commands++; return exec(w, c) }, console })
  vm.runInContext(MODEL + '\n' + script + '\nthis.NAV_ROOMS = NAV_ROOMS; this.NAV_MODEL = NAV_MODEL', ctx)
  const server = { tickCount: 0, get players() { return w.players.map(p => ({ username: p.name })) }, runCommandSilent: c => { w.commands++; return exec(w, c) } }
  return { ctx, run: (ticks = 90) => { for (let i = 0; i < ticks; i++) { server.tickCount++; handlers.forEach(f => f({ server })) } } }
}

// ---------- the templates ----------
function nbt(file) {
  const b = zlib.gunzipSync(fs.readFileSync(file))
  let i = 0
  const u = n => { const v = b.readUIntBE(i, n); i += n; return v }
  const str = () => { const n = u(2); i += n; return b.toString('utf8', i - n, i) }
  const read = type => {
    if (type === 1) return u(1)
    if (type === 2) return u(2)
    if (type === 3) { i += 4; return b.readInt32BE(i - 4) }
    if (type === 4) { i += 8; return 0 }
    if (type === 5) { i += 4; return b.readFloatBE(i - 4) }
    if (type === 6) { i += 8; return b.readDoubleBE(i - 8) }
    if (type === 7 || type === 11 || type === 12) { const n = u(4); i += n * (type === 7 ? 1 : type === 11 ? 4 : 8); return [] }
    if (type === 8) return str()
    if (type === 9) { const t = u(1), n = u(4); return Array.from({ length: n }, () => read(t)) }
    const o = {}
    for (let t = u(1); t; t = u(1)) { const k = str(); o[k] = read(t) }
    return o
  }
  u(1); str()
  return read(10)
}
function template(name) {
  const t = nbt(path.join(KJS, 'data/dune/structure', name + '.nbt'))
  const at = {}
  for (const c of t.blocks) at[c.pos.join(',')] = t.palette[c.state].Name
  return { at, markers: t.entities.filter(e => e.nbt.Tags.includes('nav_tank')), all: t.entities }
}

// ---------- the scenarios ----------
const GAS = ['minecraft:air', 'minecraft:light']
// where the corners of every box of a part are in the world, as the game draws an item display
function corners(e) {
  const piece = e.piece, model = JSON.parse(fs.readFileSync(path.join(KJS, 'assets/dune/models/item', `navigator_${piece}.json`)))
  const [qx, qy, qz, qw] = e.shape.left, s = e.shape.scale[0], yaw = e.yaw * Math.PI / 180, out = []
  for (const el of model.elements) for (let k = 0; k < 8; k++) {
    const c = [0, 1, 2].map(i => ((k >> i & 1 ? el.to : el.from)[i] - 8) / 16 * s)
    let v = [-c[0], c[1], -c[2]]                                    // the half turn of the game's item display
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    const t = cross([qx, qy, qz], v).map(n => 2 * n), u = cross([qx, qy, qz], t)
    v = v.map((n, i) => n + qw * t[i] + u[i] + e.shape.translation[i])
    out.push([e.x + v[0] * Math.cos(yaw) - v[2] * Math.sin(yaw), e.y + v[1], e.z + v[0] * Math.sin(yaw) + v[2] * Math.cos(yaw)])
  }
  return out
}

function check(script) {
  const errors = []
  const ok = (cond, text) => { if (!cond) errors.push(text) }
  const parts = w => w.entities.filter(e => e.type === 'item_display')
  const markers = w => w.entities.filter(e => e.type === 'marker')
  const whole = (w, tanks, when) => {
    ok(parts(w).length === 5 * tanks, `${when}: ${parts(w).length} parts for ${tanks} tank(s)`)
    ok(new Set(parts(w).map(e => e.cmd + '@' + e.x + ',' + e.y + ',' + e.z)).size === parts(w).length, `${when}: a part twice`)
    ok(parts(w).every(e => !e.tags.has('nav_new') && !e.tags.has('nav_keep')), `${when}: a passing tag stays`)
    ok(markers(w).every(e => !e.tags.has('nav_near') && !e.tags.has('nav_first')), `${when}: a passing tag stays on a marker`)
  }
  const marker = (w, x, room, yaw) => add(w, 'marker', 'arrakis', x, 70, 0.5, ['nav_tank', room], { yaw: yaw || 0 })
  const w = makeWorld()
  w.players.push({ name: 'Anna', dim: 'arrakis', x: 500, y: 70, z: 0 })
  marker(w, 0.5, 'nav_lower'); marker(w, 20.5, 'nav_upper')
  let game = boot(w, script)
  game.run()
  whole(w, 0, 'no player near'); ok(w.commands <= 4, `no player near: ${w.commands} commands for 3 poses`)
  w.players[0].x = 10
  game.run(); whole(w, 2, 'first coming')
  ok(w.particles > 0, 'no gas')
  w.players.push({ name: 'Bruno', dim: 'arrakis', x: 12, y: 70, z: 3 })
  game.run(); whole(w, 2, 'two players')
  game = boot(w, script)
  game.run(); whole(w, 2, 'after a restart')
  w.players.forEach(p => { p.x = 900 })
  game.run(); game = boot(w, script); game.run()
  w.players.forEach(p => { p.x = 10 })
  game.run(); whole(w, 2, 'back after the chunk was unloaded')
  // a part lost, a part twice, a second marker (a structure placed again)
  w.entities.splice(w.entities.findIndex(e => e.type === 'item_display'), 1)
  const twin = parts(w)[0]
  add(w, 'item_display', twin.dim, twin.x, twin.y, twin.z, [...twin.tags], { cmd: twin.cmd, shape: twin.shape, yaw: twin.yaw })
  marker(w, 20.5, 'nav_upper')
  game.run(); whole(w, 2, 'repaired'); ok(markers(w).length === 2, `repaired: ${markers(w).length} markers for 2 tanks`)
  // the two poses differ, and every part is turned with its marker
  const before = JSON.stringify(parts(w).map(e => e.shape)); game.run(30)
  ok(JSON.stringify(parts(w).map(e => e.shape)) !== before, 'the creature does not move')
  const turned = makeWorld()
  turned.players.push({ name: 'Anna', dim: 'hold', x: 0, y: 70, z: 0 })
  add(turned, 'marker', 'hold', 0.5, 70, 0.5, ['nav_tank', 'nav_hold'], { yaw: 180 })
  boot(turned, script).run()
  whole(turned, 1, 'the hold'); ok(parts(turned).every(e => e.yaw === 360), 'the hold: parts not turned with the marker')

  // ---------- in the tanks of the templates ----------
  const guild = template('guild_house'), hold = template('block_heighliner')
  ok(guild.markers.length === 2 && hold.markers.length === 1, 'markers in the templates')
  ok([...guild.markers, ...hold.markers].every(m => !m.nbt.Tags.includes('dune_spawn') && m.nbt.Rotation), 'a tank marker the camps would remove, or not turned')
  for (const [t, m] of [...guild.markers.map(m => [guild, m]), [hold, hold.markers[0]]]) {
    const room = m.nbt.Tags.find(x => x !== 'nav_tank')
    const one = makeWorld()
    one.players.push({ name: 'Anna', dim: 'd', x: m.pos[0], y: m.pos[1], z: m.pos[2] })
    add(one, 'marker', 'd', m.pos[0], m.pos[1], m.pos[2], m.nbt.Tags, { yaw: m.nbt.Rotation[0] })
    const run = boot(one, script), cmds = run.ctx.NAV_MODEL.pieces
    run.run(30)
    let out = 0, total = 0
    for (let pose = 0; pose < 2; pose++) {
      run.run(30)
      for (const e of parts(one)) {
        e.piece = cmds.find(p => p.cmd === e.cmd).name
        for (const c of corners(e)) {
          total++
          const name = t.at[c.map(Math.floor).join(',')]
          if (!GAS.includes(name)) out++
        }
      }
    }
    ok(total > 0 && out === 0, `${room}: ${out} of ${total} corners of the creature are in a block, not in the gas`)
  }
  return errors
}

const errors = check(SCRIPT)
errors.forEach(e => console.log('FAIL', e))
// defects put back: each one must be seen
const DEFECTS = {
  'parts made without looking, doubles kept': s => s.replace('unless entity @e[${part}] ', '').replace('run kill @e[${part},tag=!nav_keep]', 'run tag @e[${part},tag=!nav_keep] add nav_seen'),
  'doubles of a marker kept': s => s.replace("run('kill @e[type=marker,tag=nav_near,tag=!nav_first]')", ''),
  'displays not mirrored': s => s.replace('~${180 + room.turn}', '~${room.turn}')
}
let unseen = 0
for (const [name, defect] of Object.entries(DEFECTS)) {
  const bad = defect(SCRIPT)
  if (bad === SCRIPT) { console.log('FAIL defect not applied:', name); unseen++; continue }
  const seen = check(bad)
  if (!seen.length) { console.log('FAIL defect not seen:', name); unseen++ } else console.log('defect seen:', name, '->', seen[0])
}
if (errors.length || unseen) process.exit(1)
console.log('tank creature: all checks pass')
