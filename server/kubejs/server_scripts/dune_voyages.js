// Spacing Guild: spaceports and travel between planets.
// Airships and other vehicles stay on their planet; only the Guild crosses space.
// Fares are taken at the instant of departure, so a restart or a logout never loses money.

const DV_HALF = 27 // pad is 55 x 55 (tools/gen_ships.py)
const DV_PLANETS = {
  arrakis: { dim: 'dune:arrakis', x: 80, z: 0, solari: 30, spice: 12, ships: ['atreides:-1:-1', 'harkonnen:1:-1', 'smugglers:-1:1', 'guild:1:1'] },
  caladan: { dim: 'dune:caladan', x: 0, z: 0, solari: 40, spice: 16, ships: ['atreides:-1:-1', 'guild:1:1', 'cargo_yard:1:-1', 'cargo_yard:-1:1'] },
  giedi: { dim: 'dune:giedi_prime', x: 0, z: 0, solari: 40, spice: 16, ships: ['harkonnen:1:-1', 'guild:1:1', 'cargo_yard:-1:-1', 'cargo_yard:-1:1'] },
  kaitain: { dim: 'dune:kaitain', x: 0, z: 0, solari: 80, spice: 32, ships: ['corrino:1:-1', 'guild:1:1', 'cargo_yard:-1:-1', 'cargo_yard:-1:1'] },
  // nobody's home: worlds to visit, the dearest of the Guild's fares
  salusa: { dim: 'dune:salusa_secundus', x: 0, z: 0, solari: 100, spice: 40, ships: ['corrino:1:-1', 'guild:1:1', 'cargo_yard:-1:1'] },
  wallach: { dim: 'dune:wallach_ix', x: 0, z: 0, solari: 100, spice: 40, ships: ['guild:1:1', 'cargo_yard:-1:-1'] },
  // the world of House Synoche: closed until the Fremen have won their war (dune_enfeil.js)
  enfeil: { dim: 'dune:enfeil', x: 0, z: 0, solari: 100, spice: 40, ships: ['guild:1:1'], needs: 'dune_war_won_fremen' }
}
// ... or until the second era, whoever won: its siege is for every House (dune_eras.js)
const dvShut = (server, key) => !!DV_PLANETS[key].needs && !(server.persistentData.getInt(DV_PLANETS[key].needs) > 0) && eraOf(eraLoad(server)).n < 2
const DV_SHIP_SIZE = { harkonnen: [21, 23], atreides: [21, 23], corrino: [17, 21], smugglers: [16, 22], guild: [17, 23], cargo_yard: [20, 18] } // [x, z] of the templates, printed by tools/gen_ships.py
const DV_MONEY = { solari: 'dune:solari', spice: 'dunemm:spice' }

// Volatile state, keyed by player uuid
const dvBoarding = {} // leader -> { key, sec, members: { uuid: currency } }
const dvTransit = {}  // uuid -> true between end of countdown and teleport
const dvRescue = {}   // uuid -> seconds left
const dvHome = {}     // uuid -> { key, sec }, free passage to the world of the player's House
// Fremen and smugglers live on Arrakis; the Sisterhood trains on Wallach IX
const DV_HOMEWORLD = { atreides: 'caladan', harkonnen: 'giedi', corrino: 'kaitain', bene_gesserit: 'wallach' }
const dvFought = {}   // uuid -> server tick of the last fight
const dvFailed = {}   // planet -> true when the automatic build failed, to avoid retrying forever

const DvHeightmap = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')

function dvId(p) { return String(p.uuid) }
function dvPlayer(server, id) {
  let found = null
  server.players.forEach(p => { if (dvId(p) === id) found = p })
  return found
}
function dvKeyOfDim(dim) {
  return Object.keys(DV_PLANETS).filter(k => DV_PLANETS[k].dim === String(dim))[0] || null
}
function dvName(key) { return TR('voyage.dest.' + key) }

// ---------- spaceports ----------
function dvStored(server, key) {
  const d = server.persistentData
  if (!d.getBoolean(`dune_port_${key}`)) return null
  return { x: d.getInt(`dune_port_${key}_x`), y: d.getInt(`dune_port_${key}_y`), z: d.getInt(`dune_port_${key}_z`) }
}

function dvForce(server, dim, x, z, add) {
  server.runCommandSilent(`execute in ${dim} run forceload ${add ? 'add' : 'remove'} ${x - DV_HALF} ${z - DV_HALF} ${x + DV_HALF} ${z + DV_HALF}`)
}

function dvLoadChunks(lvl, x, z, visit) {
  var cx, cz
  for (cx = (x - DV_HALF) >> 4; cx <= (x + DV_HALF) >> 4; cx++) {
    for (cz = (z - DV_HALF) >> 4; cz <= (z + DV_HALF) >> 4; cz++) visit(lvl.getChunk(cx, cz))
  }
}

// A site is taken when it holds containers or machines, or when players have lived there for an hour
function dvTaken(lvl, x, z) {
  let taken = false
  dvLoadChunks(lvl, x, z, c => { if (c.getBlockEntitiesPos().size() > 0 || c.getInhabitedTime() > 72000) taken = true })
  return taken
}

function dvBuild(server, key, x, z) {
  const P = DV_PLANETS[key]
  const lvl = server.getLevel(P.dim)
  const run = c => server.runCommandSilent(`execute in ${P.dim} run ${c}`)
  dvForce(server, P.dim, x, z, true)
  dvLoadChunks(lvl, x, z, c => {})

  const heights = []
  var i, j
  for (i = -2; i <= 2; i++) {
    for (j = -2; j <= 2; j++) heights.push(lvl.getHeight(DvHeightmap.WORLD_SURFACE, x + i * 12, z + j * 12))
  }
  heights.sort((a, b) => a - b)
  // never below sea level + 2, never near the build limit
  const y = Math.max(65, Math.min(200, heights[12] - 1))
  const top = Math.min(y + 53, heights[24] + 6)
  const x1 = x - DV_HALF, z1 = z - DV_HALF, x2 = x + DV_HALF, z2 = z + DV_HALF

  for (i = y + 14; i <= top; i += 10) run(`fill ${x1} ${i} ${z1} ${x2} ${Math.min(i + 9, top)} ${z2} air`)
  run(`fill ${x1} ${y - 12} ${z1} ${x2} ${y - 3} ${z2} stone replace water`)
  run(`fill ${x1} ${y - 12} ${z1} ${x2} ${y - 3} ${z2} stone replace air`)
  run(`place template dune:spaceport ${x1} ${y - 2} ${z1}`)
  P.ships.forEach(entry => {
    const parts = entry.split(':')
    const size = DV_SHIP_SIZE[parts[0]]
    const sx = x + Number(parts[1]) * 14 - Math.floor(size[0] / 2)
    const sz = z + Number(parts[2]) * 14 - Math.floor(size[1] / 2)
    run(`place template dune:ship_${parts[0]} ${sx} ${y + 1} ${sz}`)
  })

  const ok = lvl.getBlock(x, y + 2, z - 4).id === 'minecraft:lodestone'
  if (ok) {
    run(`kill @e[type=minecraft:text_display,tag=dune_port_label,x=${x},y=${y + 4},z=${z - 4},distance=..6]`)
    run(`summon minecraft:text_display ${x + 0.5} ${y + 3.6} ${z - 3.5} {Tags:["dune_port_label"],billboard:"center",alignment:"center",text:'${TJ('voyage.booth', 'gold')}'}`)
    let d = server.persistentData
    d.putBoolean(`dune_port_${key}`, true)
    d.putBoolean(`dune_port_${key}_staff`, false)
    d.putBoolean(`dune_port_${key}_flag`, false)
    d.putBoolean(`dune_port_${key}_garrison`, false)
    d.putBoolean(`dune_port_${key}_smugglers`, false)
    d.putBoolean(`dune_port_${key}_house`, false)
    d.putInt(`dune_port_${key}_x`, x)
    d.putInt(`dune_port_${key}_y`, y)
    d.putInt(`dune_port_${key}_z`, z)
    console.info(`[dune] spaceport ${key} built at ${x} ${y} ${z}`)
  } else {
    console.error(`[dune] spaceport ${key} could not be placed at ${x} ${y} ${z} (template dune:spaceport missing?)`)
  }
  dvForce(server, P.dim, x, z, false)
  return ok ? { x: x, y: y, z: z } : null
}

// Staff of the booth: the Guild agent opens the same menu as the terminal, the CHOAM factor trades.
// Placed once per spaceport, when a player is near (their chunks tick then), so older spaceports get them too.
const DV_STAFF = { guild_agent: 2, choam_factor: -2 }
// Same thing with its own flag, for the people only one planet has. The Bashar collects the tribute (dune_imperium.js).
// The Reverend Mother is here, not in DV_HOUSE, so that spaceports of Wallach IX built before her arrival get her too.
const DV_GARRISON = { kaitain: { sardaukar_bashar: 5 }, wallach: { reverend_mother: 8 } }
// Gives the mission of the prologue (dune_homeworld.js); the Bashar does it for House Corrino
// the officer stands well off the Guild agent: closer, their names are read over one another
const DV_HOUSE = { caladan: { atreides_officer: 8 }, giedi: { harkonnen_officer: 8 }, kaitain: { sister_a: -5 }, wallach: { sister_a: 5, sister_b: -5 } }
// [dx, dz, yaw]: next to the smugglers' ship on Arrakis, in the free corner elsewhere
const DV_SMUGGLERS = {
  arrakis: { smuggler_boss: [-6, 12, -90] },
  caladan: { smuggler_contact: [-18, 18, -135] },
  giedi: { smuggler_contact: [-18, 18, -135] },
  kaitain: { smuggler_contact: [-18, 18, -135] },
  salusa: { smuggler_contact: [-18, 18, -135] }
}
function dvStaff(server, key, port) {
  dvPlaceStaff(server, key, port, DV_STAFF, 'staff')
  if (typeof flgPost == 'function') flgPost(server, key, port, DV_PLANETS[key].dim)   // dune_guild_flag.js
  if (DV_GARRISON[key]) dvPlaceStaff(server, key, port, DV_GARRISON[key], 'garrison')
  if (DV_HOUSE[key]) dvPlaceStaff(server, key, port, DV_HOUSE[key], 'house')
  if (DV_SMUGGLERS[key]) dvPlaceStaff(server, key, port, DV_SMUGGLERS[key], 'smugglers')
  if (typeof chzPost == 'function') chzPost(server, key, port)   // dune_chz.js
  if (typeof fndFolk == 'function') fndFolk(server, key, port)   // dune_found.js
}
// Placed long ago and missing now. Entities load after their chunk, so one look proves nothing:
// somebody is gone after three looks in a row, ten seconds apart, with a player near the booth all along.
const DV_STAFF_LOOKS = 3
const dvStaffMissed = {}
function dvStaffGone(server, key, port, dim, names) {
  const now = server.getTickCount()
  const here = {}
  server.getLevel(dim).getEntities().forEach(en => {
    if (Math.abs(en.x - port.x) > 40 || Math.abs(en.z - port.z) > 40) return
    names.forEach(name => { if (en.tags.contains(`dune_npc_${name}`)) here[name] = true })
  })
  return names.filter(name => {
    const id = `${key}/${name}`
    if (here[name]) { delete dvStaffMissed[id]; return false }
    let m = dvStaffMissed[id]
    // two players at one booth are one look, and a look from an earlier visit does not count
    if (m && m.at === now) return false
    if (!m || now - m.at > 200) m = { n: 0, at: now }
    m.n++
    m.at = now
    dvStaffMissed[id] = m
    if (m.n < DV_STAFF_LOOKS) return false
    delete dvStaffMissed[id]
    return true
  })
}
// Is every place of this group in a chunk whose entities are awake? Before that, somebody summoned there cannot be
// found again: he is taken for missing and placed a second time. A player can see the booth and still be too far.
function dvStaffAwake(lvl, port, staff) {
  return Object.keys(staff).every(name => {
    const spot = staff[name]
    const dx = typeof spot === 'number' ? spot : spot[0]
    const dz = typeof spot === 'number' ? -4 : spot[1]
    return lvl.isPositionEntityTicking(new FrontPos(port.x + dx, port.y + 1, port.z + dz)) == true
  })
}
function dvPlaceStaff(server, key, port, staff, group) {
  const flag = `dune_port_${key}_${group}`
  const dim = DV_PLANETS[key].dim
  // the next look, ten seconds later, tries again
  if (!dvStaffAwake(server.getLevel(dim), port, staff)) return
  let names = Object.keys(staff)
  if (server.persistentData.getBoolean(flag)) {
    names = dvStaffGone(server, key, port, dim, names)
    if (!names.length) return
    console.info(`[dune] ${key} spaceport: ${names.join(', ')} gone, placed again`)
  }
  const run = c => server.runCommandSilent(`execute in ${dim} run ${c}`)
  let ok = true
  names.forEach(name => {
    let spot = staff[name]
    // a plain number is a place behind the booth, facing the arrival spot to the south
    let dx = typeof spot === 'number' ? spot : spot[0]
    let dz = typeof spot === 'number' ? -4 : spot[1]
    let yaw = typeof spot === 'number' ? 0 : spot[2]
    const at = `${port.x + dx + 0.5} ${port.y + 1} ${port.z + dz + 0.5}`
    const near = `@e[type=easy_npc:humanoid,tag=dune_npc_${name},x=${port.x + dx},y=${port.y + 1},z=${port.z + dz},distance=..8]`
    run(`kill ${near}`)
    run(`easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${name}.npc.snbt ${at}`)
    run(`execute as ${near} at @s run tp @s ~ ~ ~ ${yaw} 0`)
    const found = server.getLevel(dim).getEntities().find(en => en.tags.contains(`dune_npc_${name}`) &&
      Math.abs(en.x - port.x - dx) < 8 && Math.abs(en.z - port.z - dz) < 8)
    if (!found) ok = false
  })
  if (ok) server.persistentData.putBoolean(flag, true)
  else console.error(`[dune] ${group} of the ${key} spaceport could not be placed`)
}

// Existing spaceport, or a new one. Call from events or scheduled tasks only:
// inside a command, nested commands are delayed and the placement cannot be checked.
function dvPort(server, key) {
  const known = dvStored(server, key)
  if (known) return known
  const P = DV_PLANETS[key]
  const lvl = server.getLevel(P.dim)
  if (!lvl) { console.error('[dune] dimension missing: ' + P.dim); return null }
  const o = key === 'arrakis' ? duneOrigin(server) : { x: 0, z: 0 }
  const z = o.z + P.z
  var i, x
  for (i = 0; i < 12; i++) {
    x = o.x + P.x + i * 80
    dvForce(server, P.dim, x, z, true)
    if (!dvTaken(lvl, x, z)) return dvBuild(server, key, x, z)
    dvForce(server, P.dim, x, z, false)
  }
  console.error(`[dune] no free site for the ${key} spaceport, use /dune_voyage port ${key} here`)
  return null
}

function dvTerminalDist(p, port) {
  const dx = p.x - (port.x + 0.5), dy = p.y - (port.y + 2), dz = p.z - (port.z - 3.5)
  return Math.sqrt(dx * dx + dy * dy + dz * dz)
}
function dvAtTerminal(server, p, range) {
  const key = dvKeyOfDim(p.level.dimension)
  if (!key) return null
  const port = dvStored(server, key)
  return port && dvTerminalDist(p, port) <= range ? key : null
}

function dvSafe(lvl, x, y, z) {
  return lvl.getBlock(x, y - 1, z).blockState.blocksMotion() &&
    lvl.getBlock(x, y, z).blockState.isAir() && lvl.getBlock(x, y + 1, z).blockState.isAir()
}

// Teleports to the planet's arrival circle. Returns false when there is no spaceport.
function dvSend(server, p, key) {
  const port = dvPort(server, key)
  if (!port) { p.tell(TR('voyage.port.failed').color('red')); return false }
  const P = DV_PLANETS[key]
  const lvl = server.getLevel(P.dim)
  dvForce(server, P.dim, port.x, port.z, true)
  dvLoadChunks(lvl, port.x, port.z, c => {})
  const y = port.y + 1
  let spot = null
  var r, dx, dz
  for (r = 0; r <= 6 && !spot; r++) {
    for (dx = -r; dx <= r && !spot; dx++) {
      for (dz = -r; dz <= r && !spot; dz++) {
        if (dvSafe(lvl, port.x + dx, y, port.z + dz)) spot = [port.x + dx, port.z + dz]
      }
    }
  }
  if (!spot) {
    // somebody walled the arrival circle in: clear one column
    spot = [port.x, port.z]
    server.runCommandSilent(`execute in ${P.dim} run setblock ${port.x} ${y - 1} ${port.z} polished_andesite`)
    server.runCommandSilent(`execute in ${P.dim} run fill ${port.x} ${y} ${port.z} ${port.x} ${y + 1} ${port.z} air destroy`)
  }
  const name = p.username
  if (p.isPassenger()) server.runCommandSilent(`ride ${name} dismount`)
  server.runCommandSilent(`execute in ${P.dim} run tp ${name} ${spot[0] + 0.5} ${y} ${spot[1] + 0.5} 180 0`)
  server.runCommandSilent(`title ${name} title ${JSON.stringify(Object.assign(TO('voyage.dest.' + key), { color: 'gold' }))}`)
  server.runCommandSilent(`title ${name} subtitle ${TJ('voyage.arrived', 'yellow')}`)
  musicMoment(p, 'voyage')
  server.scheduleInTicks(200, () => dvForce(server, P.dim, port.x, port.z, false))
  return true
}

// ---------- money ----------
// n of an item, whose text may carry components. Never the command `give`: it also throws a false item on the ground for the
// sound, which MineColonies refuses on the land of a village and puts back in the bag, one item too many
function dvGive(s, p, what, n, src) {
  for (let left = Number(n); left > 0; left -= 64) p.give(Item.of(what, Math.min(64, left)))
  ledItem(p, what, Number(n), src) // dune_ledger.js
}

function dvCount(p, id) {
  const inv = p.getInventory()
  var i, n = 0, st
  for (i = 0; i < inv.getContainerSize(); i++) {
    st = inv.getItem(i)
    if (!st.isEmpty() && String(st.id) === id) n += st.getCount()
  }
  return n
}
function dvTake(p, id, amount, src) {
  const inv = p.getInventory()
  var i, st, take, left = amount
  for (i = 0; i < inv.getContainerSize() && left > 0; i++) {
    st = inv.getItem(i)
    if (!st.isEmpty() && String(st.id) === id) {
      take = Math.min(left, st.getCount())
      st.shrink(take)
      left -= take
    }
  }
  inv.setChanged()
  ledItem(p, id, left - amount, src)
}
function dvCanPay(p, key, cur) { return dvCount(p, DV_MONEY[cur]) >= DV_PLANETS[key][cur] }

// ---------- checks ----------
function dvInCombat(server, p) {
  const t = dvFought[dvId(p)]
  return t !== undefined && server.getTickCount() - t < 200
}
// ---------- the travel lock (docs/GAMEPLAY_DESIGN.md, 3) ----------
// The Guild sells passages once the team has brought in its first spice, or once a House vouches for the player.
// Smugglers know a captain: the end of act 1 is enough. The way back to Arrakis is never locked.
// The quest progress belongs to the FTB team, so a friend who joins late is not locked behind acts already done.
const DV_FIRST_SPICE = '794853A4E5854B35' // quest c04/spice (tools/build_quests.py)
const DV_ACT_ONE = '4106348254AC6E83'     // quest c01/suit
const DV_VOUCH = 25                       // reputation with any House
let dvBookError = ''
function dvQuestDone(p, id) {
  try {
    let team = StoryTeam.get(p), done = false // dune_story.js
    StoryQuests.INSTANCE.getAllTasks().forEach(t => {
      if (!done && String(t.getQuest().getCodeString()) === id) done = team.isCompleted(t.getQuest())
    })
    return done
  } catch (err) {
    if (dvBookError !== String(err)) console.error('[dune] travel lock: ' + err)
    dvBookError = String(err)
    return false // reputation still opens space
  }
}
// Once open, a passage stays open, even for a player who leaves the team
function dvTravelOpen(p) {
  const d = p.persistentData
  if (d.getBoolean('dune_travel_open')) return true
  const vouched = ['fremen', 'atreides', 'harkonnen', 'corrino', 'smugglers', 'bene_gesserit'].some(f => getRep(p, f) >= DV_VOUCH)
  if (!vouched && !dvQuestDone(p, DV_FIRST_SPICE) && !(getFaction(p) === 'smugglers' && dvQuestDone(p, DV_ACT_ONE))) return false
  d.putBoolean('dune_travel_open', true)
  p.tell(TR('voyage.opened').color('green'))
  return true
}
function dvHomeOpen(p) {
  const d = p.persistentData
  if (d.getBoolean('dune_home_open')) return true
  if (!dvQuestDone(p, DV_ACT_ONE) && !dvTravelOpen(p)) return false
  d.putBoolean('dune_home_open', true)
  return true
}
function dvTickLocks(server) {
  server.players.forEach(p => {
    if (getFaction(p) === '' || homePlanet(p) !== '') return
    if (String(p.level.dimension) === DV_PLANETS.arrakis.dim) p.persistentData.putBoolean('dune_home_back', false)
    dvTravelOpen(p)
    if (!p.persistentData.getBoolean('dune_home_open') && dvHomeOpen(p)) dvOfferHome(server, p)
  })
}

// null when the player may leave, otherwise the reason
function dvRefusal(server, p, key, cur) {
  if (!p.isAlive()) return TR('voyage.aborted')
  if (dvInCombat(server, p)) return TR('voyage.combat')
  if (p.isPassenger()) return TR('voyage.riding')
  if (key !== 'arrakis' && !dvTravelOpen(p)) return TR('voyage.locked', DV_VOUCH)
  if (dvShut(server, key)) return TR('enfeil.locked')
  if (!dvCanPay(p, key, cur)) return TR('voyage.funds', DV_PLANETS[key][cur], TR('voyage.money.' + cur))
  return null
}
function dvBusy(id) {
  return dvTransit[id] || dvRescue[id] !== undefined || dvHome[id] !== undefined ||
    Object.keys(dvBoarding).some(l => dvBoarding[l].members[id] !== undefined)
}

// ---------- menu ----------
function dvButton(key, color, command) {
  const o = Object.assign(TO.apply(null, [key].concat(Array.prototype.slice.call(arguments, 3))), { color: color })
  o.clickEvent = { action: 'run_command', value: command }
  return o
}
// A row of choices: [[lang key without "dune." (or a text object), command], ...]. A card shows only what can be done now
function dvPick(server, p, choices, color) {
  const parts = []
  choices.forEach(c => parts.push('  ', dvButton('csl.pick', color || 'aqua', c[1], typeof c[0] == 'string' ? TO(c[0]) : c[0])))
  if (parts.length) dvTellraw(server, p, parts)
}
// News nobody asked for (the dawn of the war, the words at login) is read, never answered: a line with a button opens the
// window of dune_ui in the middle of the game. While dvQuietly runs, the buttons are left out; the player finds them again
// with the counsellor (dune_counsel.js).
const dvHush = { on: false }
function dvQuietly(fn) {
  const was = dvHush.on
  dvHush.on = true
  try { fn() } finally { dvHush.on = was }
}
// The window (dune_ui) knows a message of ours by its first text: a dash or spaces before it would leave the
// buttons in the chat only.
function dvTellraw(server, p, parts) {
  if (typeof dvHush != 'undefined' && dvHush.on) {
    parts = parts.filter(c => typeof c == 'string' || !c.clickEvent)
    if (parts.every(c => typeof c == 'string' && /^[\s\[\]-]*$/.test(c))) return   // brackets left without their button
  }
  let from = 0
  while (from < parts.length - 1 && typeof parts[from] == 'string' && /^[\s-]*$/.test(parts[from])) from++
  server.runCommandSilent(`tellraw ${p.username} ${JSON.stringify([''].concat(parts.slice(from)))}`)
}
function dvMenu(server, p) {
  const here = dvKeyOfDim(p.level.dimension)
  if (!here) return
  // said by the agent, so that the window bears a name (dune_ui)
  p.tell(Text.translate('entity.dune.npc_guild_agent').color('gold').append(Text.of(': ').color('gold')).append(TR('voyage.menu.title').color('gold')))
  const open = dvTravelOpen(p)
  if (!open) p.tell(TR('voyage.locked', DV_VOUCH).color('gray'))
  Object.keys(DV_PLANETS).filter(k => k !== here && (open || k === 'arrakis')).forEach(k => {
    if (dvShut(server, k)) { p.tell(TR('enfeil.locked').color('dark_gray')); return }
    const P = DV_PLANETS[k]
    dvTellraw(server, p, [Object.assign(TO('voyage.dest.' + k), { color: 'yellow' }), '  ',
      dvButton('voyage.menu.pay_solari', 'green', `/dune_voyage board ${k} solari`, P.solari), '  ',
      dvButton('voyage.menu.pay_spice', 'gold', `/dune_voyage board ${k} spice`, P.spice)])
  })
  if (open) hlMenuLine(server, p)   // dune_heighliner.js
  if (open) dvTellraw(server, p, [dvButton('trade.button.open', 'gold', '/dune_trade'), ' ', dvButton('order.open', 'gold', '/dune_factory'), ' ',
    dvButton('plan.open', 'gold', '/dune_plans'), ' ', dvButton('champ.open', 'gold', '/dune_champion'), ' ', dvButton('ct_open', 'gold', '/dune_contracts'),
    ' ', dvButton('chr.open', 'gold', '/dune_charter')])   // dune_charter.js, dune_trade.js, dune_orders.js, dune_plans.js, dune_champions.js
  if (open && typeof clMenuRow == 'function') clMenuRow(server, p)   // dune_createlife.js
  if (open && typeof cldMenuRow == 'function') cldMenuRow(server, p)   // dune_freight.js
  if (here !== 'arrakis' && homePlanet(p) === '' && !dvCanPay(p, 'arrakis', 'solari') && !dvCanPay(p, 'arrakis', 'spice')) {
    dvTellraw(server, p, [dvButton('voyage.menu.emergency', 'aqua', '/dune_voyage rescue')])
  }
  if (dvHomeworld(p) && dvHomeworld(p) !== here) {
    if (!dvHomeOpen(p)) p.tell(TR('voyage.home.later', dvName(dvHomeworld(p))).color('gray'))
    else dvTellraw(server, p, [dvButton('voyage.home.button', 'aqua', '/dune_voyage home', TO('voyage.dest.' + dvHomeworld(p)))])
  }
  if (here === 'arrakis') CITY_NAMES.forEach(name => {   // dune_arrakeen.js
    if (DUNE_CITIES[name].many) return
    let at = cityPos(server, name)
    if (at) p.tell(TR(DUNE_CITIES[name].k + '.where', at.x, at.z).color('aqua'))
  })
  if (here === 'arrakis') guildWhere(server, p)   // dune_guild.js
  const place = dvPlace(server, here)
  if (place) p.tell(TR('voyage.place', place.x, place.z).color('aqua'))
  p.tell(TR('voyage.vehicles').color('gray'))
}

// Nearest settlement or building of another world, for the Guild's chart: searched once per world, then kept.
// Tags of data/dune/tags/worldgen/structure, also asked by the quests of chapter c09.
function dvPlace(server, key) {
  if (key === 'arrakis') return null
  const d = server.persistentData, k = `dune_place_${key}`, P = DV_PLANETS[key]
  if (d.contains(k + '_x')) return { x: d.getInt(k + '_x'), z: d.getInt(k + '_z') }
  let at = null
  try {
    at = server.getLevel(P.dim).findNearestMapStructure(ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse(`dune:${key}_places`)), new ArkPos(P.x, 80, P.z), 32, false) // dune_arrakeen.js
  } catch (err) { console.error(`[dune] no chart of ${key}: ${err}`) }
  if (!at) return null
  d.putInt(k + '_x', at.x)
  d.putInt(k + '_z', at.z)
  return { x: at.x, z: at.z }
}

// ---------- boarding ----------
function dvStartBoarding(server, p, key, cur) {
  const id = dvId(p)
  const here = dvAtTerminal(server, p, 8)
  if (!here) { p.tell(TR('voyage.need_terminal').color('red')); return }
  if (here === key) { p.tell(TR('voyage.same_planet').color('red')); return }
  if (dvBusy(id)) { p.tell(TR('voyage.busy').color('red')); return }
  const why = dvRefusal(server, p, key, cur)
  if (why) { p.tell(why.color('red')); return }
  if (key === 'arrakis' && typeof fndWarn == 'function') fndWarn(p)   // dune_found.js
  const members = {}
  members[id] = cur
  dvBoarding[id] = { key: key, from: here, sec: 10, members: members }
  p.tell(TR('voyage.countdown', dvName(key), 10).color('gold'))
  const port = dvStored(server, here)
  server.players.forEach(q => {
    if (dvId(q) === id || String(q.level.dimension) !== DV_PLANETS[here].dim || dvTerminalDist(q, port) > 16) return
    dvTellraw(server, q, [Object.assign(TO('voyage.invite', p.username, TO('voyage.dest.' + key)), { color: 'gold' }), '  ',
      dvButton('voyage.menu.pay_solari', 'green', `/dune_voyage join ${p.username} solari`, DV_PLANETS[key].solari), '  ',
      dvButton('voyage.menu.pay_spice', 'gold', `/dune_voyage join ${p.username} spice`, DV_PLANETS[key].spice)])
  })
}

function dvJoin(server, p, leader, cur) {
  const b = dvBoarding[dvId(leader)]
  if (!b || dvId(p) === dvId(leader)) { p.tell(TR('voyage.nothing_to_join').color('red')); return }
  if (dvBusy(dvId(p))) { p.tell(TR('voyage.busy').color('red')); return }
  if (dvAtTerminal(server, p, 16) !== b.from) { p.tell(TR('voyage.need_terminal').color('red')); return }
  const why = dvRefusal(server, p, b.key, cur)
  if (why) { p.tell(why.color('red')); return }
  if (b.key === 'arrakis' && typeof fndWarn == 'function') fndWarn(p)
  b.members[dvId(p)] = cur
  p.tell(TR('voyage.countdown', dvName(b.key), b.sec).color('gold'))
  leader.tell(TR('voyage.joined', p.username).color('yellow'))
}

function dvDepart(server, id, key, cur, from) {
  delete dvTransit[id]
  const p = dvPlayer(server, id)
  if (!p) return
  const why = dvRefusal(server, p, key, cur) || (dvAtTerminal(server, p, 16) === from ? null : TR('voyage.aborted'))
  if (why) { p.tell(why.color('red')); return }
  // the destination must exist before any money changes hands
  if (!dvPort(server, key)) { p.tell(TR('voyage.port.failed').color('red')); return }
  const price = DV_PLANETS[key][cur]
  dvTake(p, DV_MONEY[cur], price, 'voyages')
  p.tell(TR('voyage.paid', price, TR('voyage.money.' + cur)).color('gray'))
  if (!hlBoard(server, p, key)) dvSend(server, p, key)   // dune_heighliner.js
}

function dvTickBoarding(server) {
  Object.keys(dvBoarding).forEach(leader => {
    const b = dvBoarding[leader]
    const lp = dvPlayer(server, leader)
    if (!lp || !lp.isAlive() || dvAtTerminal(server, lp, 16) !== b.from) {
      Object.keys(b.members).forEach(id => { const m = dvPlayer(server, id); if (m) m.tell(TR('voyage.aborted').color('red')) })
      delete dvBoarding[leader]
      return
    }
    b.sec--
    if (b.sec > 0) {
      if (b.sec <= 5) Object.keys(b.members).forEach(id => {
        const m = dvPlayer(server, id)
        if (!m) return
        server.runCommandSilent(`title ${m.username} actionbar ${TJ('voyage.countdown', 'gold', TO('voyage.dest.' + b.key), b.sec)}`)
        server.runCommandSilent(`execute at ${m.username} run playsound minecraft:block.note_block.bell master ${m.username}`)
      })
      return
    }
    delete dvBoarding[leader]
    Object.keys(b.members).forEach(id => {
      const m = dvPlayer(server, id)
      if (!m) return
      const cur = b.members[id]
      const why = dvRefusal(server, m, b.key, cur)
      if (why) { m.tell(why.color('red')); return }
      dvTransit[id] = true
      const n = m.username
      server.runCommandSilent(`effect give ${n} minecraft:darkness 6 0 true`)
      server.runCommandSilent(`effect give ${n} minecraft:slowness 4 3 true`)
      server.runCommandSilent(`title ${n} title ${TJ('voyage.departing', 'gold')}`)
      server.runCommandSilent(`title ${n} subtitle ${TJ('voyage.departing_to', 'yellow', TO('voyage.dest.' + b.key))}`)
      server.runCommandSilent(`execute at ${n} run playsound minecraft:block.portal.trigger master ${n} ~ ~ ~ 0.6 0.6`)
      server.scheduleInTicks(70, () => dvDepart(server, id, b.key, cur, b.from))
    })
  })
}

// ---------- emergency passage ----------
function dvStartRescue(server, p) {
  const id = dvId(p)
  const here = dvKeyOfDim(p.level.dimension)
  if (!here || here === 'arrakis') { p.tell(TR('voyage.rescue.not_needed').color('red')); return }
  if (homePlanet(p) !== '') { p.tell(TR('home.no_free').color('red')); homeMoney(server, p); return } // paid work is on the spot
  if (dvCanPay(p, 'arrakis', 'solari') || dvCanPay(p, 'arrakis', 'spice')) { p.tell(TR('voyage.rescue.can_pay').color('red')); return }
  if (dvBusy(id)) { p.tell(TR('voyage.busy').color('red')); return }
  if (dvInCombat(server, p)) { p.tell(TR('voyage.combat').color('red')); return }
  dvRescue[id] = 30
  p.tell(TR('voyage.rescue.start', 30).color('aqua'))
  dvPick(server, p, [['csl.do.cancel', '/dune_voyage cancel']], 'gray')
}

function dvTickRescue(server) {
  Object.keys(dvRescue).forEach(id => {
    const p = dvPlayer(server, id)
    if (!p || !p.isAlive() || dvKeyOfDim(p.level.dimension) === 'arrakis') { delete dvRescue[id]; return }
    if (dvInCombat(server, p)) { p.tell(TR('voyage.combat').color('red')); delete dvRescue[id]; return }
    dvRescue[id] = dvRescue[id] - 1
    if (dvRescue[id] > 0) {
      server.runCommandSilent(`title ${p.username} actionbar ${TJ('voyage.rescue.wait', 'aqua', dvRescue[id])}`)
      return
    }
    delete dvRescue[id]
    dvSend(server, p, 'arrakis')
  })
}

// ---------- passage to the homeworld: free, optional, once per player ----------
// A round trip: on the home world, the same passage leads back to Arrakis.
// null when the House has no other world or the passage was already used
function dvHomeworld(p) {
  if (p.persistentData.getBoolean('dune_home_back') && String(p.level.dimension) !== DV_PLANETS.arrakis.dim) return 'arrakis'
  if (p.persistentData.getBoolean('dune_home_used')) return null
  return DV_HOMEWORLD[String(p.persistentData.getString('faction'))] || null
}
// called right after the oath, then when act 1 is done
function dvOfferHome(server, p) {
  const key = dvHomeworld(p)
  if (!key || dvKeyOfDim(p.level.dimension) === key) return
  if (!dvHomeOpen(p)) { p.tell(TR('voyage.home.later', dvName(key)).color('gold')); return }
  p.tell(TR('voyage.home.offer', dvName(key)).color('gold'))
  dvTellraw(server, p, [dvButton('voyage.home.button', 'aqua', '/dune_voyage home', TO('voyage.dest.' + key))])
}
function dvStartHome(server, p) {
  const id = dvId(p)
  const key = dvHomeworld(p)
  if (!key) { p.tell(TR('voyage.home.none').color('red')); return }
  if (key !== 'arrakis' && !dvHomeOpen(p)) { p.tell(TR('voyage.home.later', dvName(key)).color('red')); return }
  if (dvKeyOfDim(p.level.dimension) === key) { p.tell(TR('voyage.same_planet').color('red')); return }
  if (!p.isAlive()) return
  if (dvBusy(id)) { p.tell(TR('voyage.busy').color('red')); return }
  if (dvInCombat(server, p)) { p.tell(TR('voyage.combat').color('red')); return }
  if (p.isPassenger()) { p.tell(TR('voyage.riding').color('red')); return }
  dvHome[id] = { key: key, sec: 10 }
  p.tell(TR('voyage.home.start', dvName(key), 10).color('aqua'))
  dvPick(p.server, p, [['csl.do.cancel', '/dune_voyage cancel']], 'gray')
}
function dvTickHome(server) {
  Object.keys(dvHome).forEach(id => {
    const h = dvHome[id]
    const p = dvPlayer(server, id)
    if (!p || !p.isAlive()) { delete dvHome[id]; return }
    if (dvInCombat(server, p)) { p.tell(TR('voyage.combat').color('red')); delete dvHome[id]; return }
    if (p.isPassenger()) { p.tell(TR('voyage.riding').color('red')); delete dvHome[id]; return }
    h.sec = h.sec - 1
    if (h.sec > 0) {
      server.runCommandSilent(`title ${p.username} actionbar ${TJ('voyage.home.wait', 'aqua', h.sec)}`)
      return
    }
    delete dvHome[id]
    if (!dvSend(server, p, h.key)) return
    p.persistentData.putBoolean('dune_home_back', h.key !== 'arrakis')
    if (h.key !== 'arrakis') p.persistentData.putBoolean('dune_home_used', true)
  })
}

// ---------- events ----------
ServerEvents.loaded(e => {
  const server = e.server
  server.scheduleInTicks(200, () => dvPort(server, 'arrakis'))
})

ServerEvents.tick(e => {
  const server = e.server
  const t = server.getTickCount()
  if (t % 20 !== 0) return
  dvTickBoarding(server)
  dvTickRescue(server)
  dvTickHome(server)
  if (t % 100 === 0) dvTickLocks(server)
  // a planet gets its spaceport the first time anybody is there, however they arrived
  if (t % 200 === 0) server.players.forEach(p => {
    const key = dvKeyOfDim(p.level.dimension)
    if (key && !dvShut(server, key) && !dvStored(server, key) && !dvFailed[key] && !dvPort(server, key)) dvFailed[key] = true
    const port = key ? dvStored(server, key) : null
    if (port && dvTerminalDist(p, port) < 48) dvStaff(server, key, port)
  })
})

EntityEvents.beforeHurt(e => {
  const attacker = e.source.actual
  if (!attacker || !e.server) return
  const now = e.server.getTickCount()
  if (e.entity.isPlayer()) dvFought[dvId(e.entity)] = now
  if (attacker.isPlayer()) dvFought[dvId(attacker)] = now
})

BlockEvents.rightClicked('minecraft:lodestone', e => {
  const p = e.player
  if (!p || !e.server) return
  const key = dvKeyOfDim(e.level.dimension)
  const port = key ? dvStored(e.server, key) : null
  if (!port || e.block.x !== port.x || e.block.y !== port.y + 2 || e.block.z !== port.z - 4) return
  if (String(e.hand) === 'MAIN_HAND') dvMenu(e.server, p)
  e.cancel()
})

ItemEvents.entityInteracted(e => {
  const p = e.player
  if (!p || !e.server || String(e.target.type) !== 'easy_npc:humanoid' || !e.target.tags.contains('dune_npc_guild_agent')) return
  // the agent also answers away from a spaceport, but only the terminal range sells passages
  if (String(e.hand) === 'MAIN_HAND') dvMenu(e.server, p)
})

// Spaceports and their ships cannot be dismantled (operators in creative mode excepted)
BlockEvents.broken(e => {
  const p = e.player
  if (!p || p.isCreative()) return
  const key = dvKeyOfDim(e.level.dimension)
  const port = key ? dvStored(e.server, key) : null
  if (!port) return
  if (Math.abs(e.block.x - port.x) > DV_HALF || Math.abs(e.block.z - port.z) > DV_HALF) return
  if (e.block.y < port.y - 2 || e.block.y > port.y + 14) return
  p.tell(TR('voyage.protected').color('red'))
  e.cancel()
})

// ---------- commands ----------
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const op = s => s.hasPermission(2)
  const self = fn => c => {
    const p = c.source.player
    if (!p) return 0
    fn(p.server, p, c)
    return 1
  }
  let root = C.literal('dune_voyage').executes(self((server, p) => {
    if (dvAtTerminal(server, p, 8)) dvMenu(server, p)
    else p.tell(TR('voyage.need_terminal').color('yellow'))
  }))

  root = root.then(C.literal('rescue').executes(self((server, p) => dvStartRescue(server, p))))
  root = root.then(C.literal('home').executes(self((server, p) => dvStartHome(server, p))))
  root = root.then(C.literal('cancel').executes(self((server, p) => {
    const id = dvId(p)
    delete dvRescue[id]
    delete dvHome[id]
    delete dvBoarding[id]
    Object.keys(dvBoarding).forEach(l => { delete dvBoarding[l].members[id] })
    p.tell(TR('voyage.cancelled').color('yellow'))
  })))

  const board = C.literal('board')
  const join = C.literal('join')
  const leader = C.argument('leader', A.PLAYER.create(e))
  const port = C.literal('port').requires(op)
  Object.keys(DV_MONEY).forEach(cur => {
    leader.then(C.literal(cur).executes(self((server, p, c) => dvJoin(server, p, A.PLAYER.getResult(c, 'leader'), cur))))
  })
  Object.keys(DV_PLANETS).forEach(key => {
    const dest = C.literal(key)
    Object.keys(DV_MONEY).forEach(cur => {
      dest.then(C.literal(cur).executes(self((server, p) => dvStartBoarding(server, p, key, cur))))
    })
    board.then(dest)

    // operators: instant travel, free
    const travel = (server, target) => server.scheduleInTicks(1, () => dvSend(server, target, key))
    root = root.then(C.literal(key).requires(op)
      .executes(self((server, p) => travel(server, p)))
      .then(C.argument('target', A.PLAYER.create(e)).executes(c => {
        travel(c.source.server, A.PLAYER.getResult(c, 'target'))
        return 1
      })))

    port.then(C.literal(key)
      .executes(c => {
        const server = c.source.server
        const source = c.source
        server.scheduleInTicks(1, () => {
          const at = dvPort(server, key)
          source.sendSystemMessage(at ? TR('voyage.port.at', dvName(key), at.x, at.y + 1, at.z) : TR('voyage.port.failed'))
        })
        return 1
      })
      // rebuild around the operator (the old pad stays and loses its terminal function)
      .then(C.literal('here').executes(self((server, p) => {
        if (dvKeyOfDim(p.level.dimension) !== key) { p.tell(TR('voyage.same_planet_needed').color('red')); return }
        const x = Math.floor(p.x), z = Math.floor(p.z)
        server.scheduleInTicks(1, () => {
          server.persistentData.putBoolean(`dune_port_${key}`, false)
          const at = dvBuild(server, key, x, z)
          if (!at) { p.tell(TR('voyage.port.failed').color('red')); return }
          dvSend(server, p, key)
        })
      }))))
  })
  join.then(leader)
  e.register(root.then(board).then(join).then(port))
})
