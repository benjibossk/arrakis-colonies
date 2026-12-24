// Ritual duels: one player, one opponent, a ring drawn on the ground, blades only (docs/VISION.md, "One last act per House").
// The Fremen call it the Amtal, the Great Houses kanly. A duel is opened by the story (dune_acts.js) and wins a story step.
// Rules: nobody else can strike or be struck, no shot counts, nobody leaves the ring, and without shields when the
// opponent carries none (bare). Death, a disconnection or a teleport lose the duel; it can always be asked again.
const DUEL_RING = 9            // blocks, radius of the ring
const DUEL_LOST = 32           // farther than this from the centre: the player was taken away
const DUEL_TYPE = 'minecolonies:camppirate' // only the body: the name carries the look (dune_pillards mod, PnjRenderer)
const DUEL_SESSION = 'duel_s' + Math.floor(Math.random() * 1e9) // an opponent without it was left by a restart
// name: language key; look: marker of the drawn person; hp, hit, armor: attributes; bare: no shields; spur: poison below half health
const DUELS = {
  jamis: { name: 'entity.dune.npc_jamis', color: 'gold', look: 'pnj/jamis', blade: 'dune:lame_crys', hp: 36, hit: 4, armor: 4, bare: true },
  slave: { name: 'dune.duel.slave', color: 'green', look: 'atreides/knight', blade: 'dune:lame_atreides', hp: 60, hit: 6, armor: 8, bare: true },
  feyd: { name: 'entity.dune.npc_feyd', color: 'red', look: 'pnj/feyd', blade: 'dune:lame_kindjal', hp: 80, hit: 7, armor: 10, bare: true, spur: true }
}
const duels = {}               // uuid of the player -> { key, foe, name, dim, x, y, z, last, won, after }

// The raiders of MineColonies ignore the vanilla target: they strike whoever is first in their threat table
function foeAim(en, prey) {
  if (!en.getThreatTable) { en.setTarget(prey); return }
  const table = en.getThreatTable(), now = table.getTargetMob()
  if (now && (!prey || String(now.uuid) != String(prey.uuid))) table.removeCurrentTarget()
  if (prey && (!now || String(now.uuid) != String(prey.uuid))) table.addThreat(prey, 20)
}
const duelBar = p => 'dune:duel_' + String(p.uuid)
const duelOf = p => duels[String(p.uuid)]
const duelIsFoe = en => en.getTags().contains('dune_duel')
const duelOwner = en => Object.keys(duels).find(id => duels[id].foe == String(en.uuid))

function duelFree(level, x, y, z) {   // room for a person standing on something
  const solid = dy => level.getBlock(Math.floor(x), Math.floor(y) + dy, Math.floor(z)).blockState.blocksMotion()
  return solid(-1) && !solid(0) && !solid(1)
}
// A place to stand between near and far blocks from a point, or null
function duelSpot(level, x, y, z, far, near) {
  for (let r = far; r >= near; r--) {
    for (let a = 0; a < 12; a++) {
      let px = Math.floor(x + Math.cos(a * Math.PI / 6) * r) + 0.5, pz = Math.floor(z + Math.sin(a * Math.PI / 6) * r) + 0.5
      let dy = [0, 1, -1, 2, -2].find(d => duelFree(level, px, y + d, pz))
      if (dy !== undefined) return { x: px, y: Math.floor(y) + dy, z: pz }
    }
  }
  return null
}

// won(server, player) runs once, on victory. Returns false, with the reason told to the player, when it cannot start.
// Never call it inside a command: nested commands are delayed (scheduleInTicks first).
function duelStart(s, p, key, won) {
  const k = DUELS[key], level = p.level, dim = String(level.dimension)
  if (duelOf(p)) return false
  const refuse = why => { p.tell(TR('duel.' + why).color('red')); return false }
  if (k.bare && BOUCLIER.isOn(p)) return refuse('shield_off')
  if (p.isPassenger()) return refuse('on_foot')
  const spot = duelSpot(level, p.x, p.y, p.z, 6, 3)
  if (!spot) return refuse('no_room')
  const mark = 'duel_' + Math.floor(Math.random() * 1e9)
  s.runCommandSilent(`execute in ${dim} run summon ${DUEL_TYPE} ${spot.x} ${spot.y} ${spot.z} ` +
    `{CustomName:'{"translate":"${k.name}","color":"${k.color}","bold":true,"insertion":"dune:${k.look}"}',CustomNameVisible:1b,` +
    `Tags:["dune_duel","${DUEL_SESSION}","${mark}"],PersistenceRequired:1b,DeathLootTable:"minecraft:empty",` +
    `HandItems:[{id:"${k.blade}",count:1},{}],HandDropChances:[0f,0f],Health:${k.hp}f,` +
    `attributes:[${attribut('minecraft:generic.max_health', k.hp)},${attribut('minecraft:generic.armor', k.armor)},` +
    `${attribut('minecraft:generic.knockback_resistance', 0.5)},${attribut('minecolonies:mc_mob_damage', k.hit)}]}`)
  const foe = level.getEntities().find(en => en.getTags().contains(mark))
  if (!foe) { console.error(`[dune] the opponent of the duel ${key} did not appear at ${spot.x} ${spot.y} ${spot.z}`); return false }
  duels[String(p.uuid)] = { key: key, foe: String(foe.uuid), ent: foe, name: String(p.username), dim: dim, x: p.x, y: p.y, z: p.z,
    last: [p.x, p.y, p.z], won: won }
  foeAim(foe, p)
  const bar = duelBar(p)
  s.runCommandSilent(`bossbar add ${bar} {"translate":"${k.name}","color":"${k.color}"}`)
  s.runCommandSilent(`bossbar set ${bar} max ${k.hp}`)
  s.runCommandSilent(`bossbar set ${bar} value ${k.hp}`)
  s.runCommandSilent(`bossbar set ${bar} color ${k.color == 'gold' ? 'yellow' : k.color}`)
  s.runCommandSilent(`bossbar set ${bar} players ${p.username}`)
  p.tell(TR('duel.start').color('gold'))
  p.tell(TR(k.bare ? 'duel.rules_bare' : 'duel.rules').color('gray'))
  soundAt(level, p.x, p.y, p.z, 'minecraft:item.trident.return', 'hostile', 1, 0.6)
  musicTell(p)
  return true
}

// why: 'won', 'dead', 'left' or 'off'
function duelEnd(s, id, why) {
  const d = duels[id]
  if (!d) return
  delete duels[id]
  s.runCommandSilent('bossbar remove dune:duel_' + id)
  if (why != 'won' && d.ent && d.ent.isAlive()) d.ent.discard()
  const p = s.players.find(q => String(q.uuid) == id)
  if (!p) return
  musicTell(p)
  if (why == 'won') {
    soundAt(p.level, p.x, p.y, p.z, 'minecraft:ui.toast.challenge_complete', 'player', 0.8, 0.8)
    musicMoment(p, 'victory')
    d.won(s, p)
  } else p.tell(TR('duel.lost').color('red'))
}

function duelRing(s, d) {
  const n = 24
  for (let i = 0; i < n; i++) {
    let a = i * 2 * Math.PI / n
    s.runCommandSilent(`execute in ${d.dim} run particle minecraft:wax_on ${(d.x + Math.cos(a) * DUEL_RING).toFixed(2)} ` +
      `${(d.y + 0.3).toFixed(2)} ${(d.z + Math.sin(a) * DUEL_RING).toFixed(2)} 0 0.1 0 0 1 force`)
  }
}

ServerEvents.tick(e => {
  const s = e.server, t = s.tickCount
  if (t % 200 == 13) duelSweep(s)
  if (t % 5 != 2) return
  Object.keys(duels).forEach(id => {
    let d = duels[id], p = s.players.find(q => String(q.uuid) == id)
    if (!p) return duelEnd(s, id, 'off')
    if (!p.isAlive()) return duelEnd(s, id, 'dead')
    let far = en => Math.sqrt((en.x - d.x) * (en.x - d.x) + (en.z - d.z) * (en.z - d.z))
    if (String(p.level.dimension) != d.dim || far(p) > DUEL_LOST) return duelEnd(s, id, 'left')
    if (!d.ent.isAlive()) return duelEnd(s, id, d.ent.getHealth() <= 0 ? 'won' : 'left')
    if (far(p) > DUEL_RING) {
      s.runCommandSilent(`execute in ${d.dim} run tp ${d.name} ${d.last.map(v => v.toFixed(2)).join(' ')}`)
      p.setStatusMessage(TR('duel.ring').color('red'))
    } else if (far(p) < DUEL_RING - 0.5 && p.onGround()) d.last = [p.x, p.y, p.z]
    if (far(d.ent) > DUEL_RING + 1 || Math.abs(d.ent.y - p.y) > 6) d.ent.teleportTo(d.last[0], d.last[1], d.last[2])
    if (t % 10 == 2) foeAim(d.ent, p)
    if (t % 20 == 2) duelRing(s, d)
    s.runCommandSilent(`bossbar set dune:duel_${id} value ${Math.max(0, Math.ceil(d.ent.getHealth()))}`)
  })
})
// Opponents left behind by a restart or a reload of the scripts
function duelSweep(s) {
  s.getAllLevels().forEach(level => {
    let old = []
    level.getAllEntities().forEach(en => { if ((duelIsFoe(en) && !duelOwner(en)) || actStray(en)) old.push(en) })
    old.forEach(en => en.discard())
  })
}

EntityEvents.beforeHurt(e => {
  const v = e.entity, foe = e.source.actual
  if (duelIsFoe(v)) {   // only the blade of the player who fights
    let d = duels[duelOwner(v)]
    if (!d) return
    if (!foe || !foe.isPlayer() || String(foe.username) != d.name) return e.cancel()
    if (shieldIsShot(e.source)) { foe.setStatusMessage(TR('duel.blade_only').color('red')); return e.cancel() }
    if (DUELS[d.key].bare && BOUCLIER.isOn(foe)) { foe.setStatusMessage(TR('duel.shield_off').color('red')); return e.cancel() }
    return
  }
  if (foe && duelIsFoe(foe)) {   // he strikes nobody else
    let mine = duels[duelOwner(foe)]
    if (!mine || !v.isPlayer() || String(v.username) != mine.name) return e.cancel()
    if (DUELS[mine.key].spur && foe.getHealth() <= foe.getMaxHealth() / 2) {   // the poisoned spur at his hip
      if (!mine.spur) { mine.spur = true; v.tell(TR('duel.spur').color('dark_red')) }
      v.potionEffects.add('minecraft:poison', 80, 0)
    }
    return
  }
  if (v.isPlayer() && duelOf(v) && foe && foe.isPlayer()) e.cancel()   // nor does anyone strike the fighter
})
PlayerEvents.loggedOut(e => duelEnd(e.server, String(e.player.uuid), 'off'))
PlayerEvents.loggedIn(e => { e.server.runCommandSilent('bossbar remove ' + duelBar(e.player)) })
