// Family atomics and the Great Convention. Each Great House holds a single charge per world, handed by its officer to
// a trusted player. Set on bare rock with nobody around, it breaches the Shield Wall: the storm pours in and the war
// turns. Used near people (players, NPCs, soldiers, a colony) it breaks the Convention.
// No block is ever broken: the blast is light, noise and wounds, so no build can be lost to it.
const ATOMIC = { price: 200, fuse: 30, clear: 96, safe: 48, confirm: 200,
  officers: { atreides: 'atreides_officer', harkonnen: 'harkonnen_officer', corrino: 'sardaukar_bashar' },
  rock: ['minecraft:stone', 'minecraft:andesite', 'minecraft:diorite', 'minecraft:granite', 'minecraft:deepslate', 'minecraft:tuff',
    'minecraft:basalt', 'minecraft:dripstone_block', 'minecraft:packed_mud', 'minecraft:calcite', 'minecraft:sandstone', 'minecraft:red_sandstone', 'minecraft:terracotta'] }

const atomicClaimed = (s, h) => s.persistentData.getBoolean('dune_atomic_' + h)
const atomicRead = s => JSON.parse(String(s.persistentData.getString('dune_atomic_armed') || '') || 'null')
const atomicWrite = (s, a) => s.persistentData.putString('dune_atomic_armed', a ? JSON.stringify(a) : '')
const atomicRock = id => ATOMIC.rock.indexOf(id) >= 0 || id.endsWith('_terracotta')

// Anybody the Convention protects around a point: another player, an NPC, a soldier, a colony
function atomicPeople(level, x, y, z, by) {
  let found = false
  level.server.players.forEach(p => {
    if (String(p.username) != by && !p.isSpectator() && String(p.level.dimension) == String(level.dimension) && Math.hypot(p.x - x, p.z - z) < ATOMIC.clear) found = true
  })
  if (found) return true
  level.getEntities().forEach(en => {
    if (found || en.isPlayer() || Math.hypot(en.x - x, en.z - z) >= ATOMIC.clear) return
    const id = String(en.type)
    if (id == 'easy_npc:humanoid' || KANLY.civilians.indexOf(id) >= 0 || HARKONNEN.includes(id) || SARDAUKAR.includes(id) ||
      FREMEN_PATROL.includes(id) || BRIGANDS.includes(id)) found = true
  })
  if (found) return true
  return [-64, 0, 64].some(dx => [-64, 0, 64].some(dz =>
    ImmColonies.getInstance().getColonyByPosFromWorld(level, level.getBlock(x + dx, y, z + dz).pos) != null))
}

// Only the head of Atreides, Harkonnen or Corrino (dune_ladder.js) is handed the family atomics, and can use them
const atomicHead = p => !!ATOMIC.officers[getFaction(p)] && ladHead(p)
function atomicOffer(s, p, h) {
  if (atomicClaimed(s, h) || !storyWon(p, 'war_trusted')) return
  if (!atomicHead(p)) { p.tell(TR('atomic.head').color('gray')); return }
  dvTellraw(s, p, [dvButton('atomic.claim', 'gold', '/dune_atomic claim', String(ATOMIC.price))])
}
function atomicClaim(s, p) {
  const h = getFaction(p)
  if (!ATOMIC.officers[h] || !storyWon(p, 'war_trusted') || !smugNear(p, ATOMIC.officers[h])) return
  if (atomicClaimed(s, h)) { p.tell(TR('atomic.gone').color('red')); return }
  if (!atomicHead(p)) { p.tell(TR('atomic.head').color('red')); return }
  if (dvCount(p, 'dune:solari') < ATOMIC.price) { p.tell(TR('atomic.poor', String(ATOMIC.price)).color('red')); return }
  dvTake(p, 'dune:solari', ATOMIC.price, 'atomics')
  s.persistentData.putBoolean('dune_atomic_' + h, true)
  p.give('dune:family_atomics')
  p.tell(TR('atomic.given').color('gold'))
}

ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || String(e.target.type) != 'easy_npc:humanoid' || p.isCrouching() || !p.mainHandItem.isEmpty()) return
  const h = getFaction(p)
  if (ATOMIC.officers[h] && e.target.tags.contains('dune_npc_' + ATOMIC.officers[h])) s.scheduleInTicks(3, () => atomicOffer(s, p, h))
})

function atomicArm(s, p, b) {
  const level = p.level
  if (!atomicHead(p)) { p.tell(TR('atomic.head').color('red')); return }
  if (String(level.dimension) != 'dune:arrakis' || !atomicRock(String(b.id)) || !level.canSeeSky(b.pos.above())) {
    p.tell(TR('atomic.rock').color('red'))
    return
  }
  if (atomicRead(s)) { p.tell(TR('atomic.busy').color('red')); return }
  const name = String(p.username)
  if (atomicPeople(level, b.x, b.y, b.z, name) && !(Number(s.overworld().time) < p.persistentData.getLong('atomic_sure'))) {
    p.persistentData.putLong('atomic_sure', Number(s.overworld().time) + ATOMIC.confirm)
    p.tell(TR('atomic.warn').color('dark_red'))
    return
  }
  if (!p.isCreative()) p.mainHandItem.count--
  atomicWrite(s, { x: b.x, y: b.y + 1, z: b.z, left: ATOMIC.fuse, by: name })
  p.tell(TR('atomic.armed', String(ATOMIC.fuse), String(ATOMIC.safe)).color('gold'))
  soundAt(level, b.x, b.y, b.z, 'minecraft:block.beacon.activate', 'master', 4, 0.6)
}

BlockEvents.rightClicked(e => {
  const p = e.player
  if (!p || !e.server || String(e.hand) != 'MAIN_HAND' || String(e.item.id) != 'dune:family_atomics') return
  atomicArm(e.server, p, e.block)
  e.cancel()
})

function atomicBreach(s, p) {
  const mine = getFaction(p), war = warGet(s)
  Object.keys(ATOMIC.officers).forEach(h => warAim(war, h, h == mine ? 5 : -10))
  warPut(s, war)
  if (ATOMIC.officers[mine]) addRep(p, 10, 'atomic_breach', mine)
  s.players.forEach(q => q.tell(TR('atomic.breach', String(p.username)).color('gold')))
  const d = s.persistentData
  if (d.getInt('storm_left') <= 0 && d.getInt('storm_warn') <= 0) stormWarn(s, false, 1200)
}
function atomicCrime(s, p) {
  const mine = getFaction(p)
  if (ATOMIC.officers[mine]) {
    let war = warGet(s)
    warAim(war, mine, -30)
    warPut(s, war)
  }
  Object.keys(REP).forEach(f => addRep(p, f == 'corrino' ? -60 : -30, 'atomic_crime', f))
  s.players.forEach(q => q.tell(TR('atomic.crime', String(p.username)).color('dark_red')))
  sendSardaukar(s, p)
}

// The mushroom cloud is drawn by each client (mods-src/dune-ui): the server only says where it stands.
const ATOMIC_CLOUDS = Java.loadClass('fr.dune.ui.Clouds')

function atomicBlast(s, a, p) {
  const level = s.getLevel('dune:arrakis'), crime = atomicPeople(level, a.x, a.y, a.z, a.by)
  const at = `execute in dune:arrakis positioned ${a.x} ${a.y} ${a.z} run `
  const puff = (particle, dy, spread, speed, n) => s.runCommandSilent(`${at}particle ${particle} ~ ~${dy} ~ ${spread} ${speed} ${n} force`)
  puff('minecraft:flash', 3, '2 2 2', 0, 12)
  puff('minecraft:explosion_emitter', 2, '6 3 6', 0, 14)
  puff('minecraft:campfire_signal_smoke', 8, '12 4 12', 0.02, 300)
  ATOMIC_CLOUDS.start(s.getLevel('dune:arrakis'), a.x + 0.5, a.y, a.z + 0.5)
  s.runCommandSilent(`${at}playsound minecraft:entity.generic.explode master @a[distance=..320] ~ ~ ~ 20 0.5`)
  s.runCommandSilent(`${at}playsound minecraft:entity.lightning_bolt.thunder master @a[distance=..320] ~ ~ ~ 20 0.6`)
  // wounds only: colonists and NPCs are spared, so that nothing is lost for good
  level.getEntities().forEach(en => {
    const id = String(en.type), far = Math.hypot(en.x - a.x, en.z - a.z)
    if (far > ATOMIC.safe) return
    if (en.isPlayer()) {
      s.runCommandSilent(`effect give ${en.username} minecraft:blindness 6 0 true`)
      s.runCommandSilent(`effect give ${en.username} minecraft:nausea 12 0 true`)
      s.runCommandSilent(`damage ${en.username} ${String(en.username) == a.by ? (far < 24 ? 30 : 14) : 8} minecraft:explosion`)
    } else if (HARKONNEN.includes(id) || SARDAUKAR.includes(id) || FREMEN_PATROL.includes(id) || BRIGANDS.includes(id)) {
      s.runCommandSilent(`damage ${en.uuid} 200 minecraft:explosion`)
    }
  })
  if (crime) atomicCrime(s, p)
  else atomicBreach(s, p)
}

// the fuse waits while its owner is away or the server is stopped
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 20 != 13) return
  const a = atomicRead(s)
  if (!a) return
  const p = playerNamed(s, a.by)
  if (!p) return
  a.left--
  if (a.left <= 0) { atomicWrite(s, null); atomicBlast(s, a, p); return }
  atomicWrite(s, a)
  if (a.left <= 10 || a.left % 5 == 0) {
    soundAt(s.getLevel('dune:arrakis'), a.x, a.y, a.z, 'minecraft:block.note_block.pling', 'master', 4, 2)
    p.setStatusMessage(TR('atomic.fuse', String(a.left)).color('red'))
  }
})

// /dune_atomic claim: the button of the officer. Operators: /dune_atomic give <player>, /dune_atomic reset
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  e.register(C.literal('dune_atomic')
    .then(C.literal('claim').executes(c => {
      const p = c.source.player
      if (!p) return 0
      p.server.scheduleInTicks(1, () => atomicClaim(p.server, p))
      return 1
    }))
    .then(C.literal('give').requires(s => s.hasPermission(2)).then(C.argument('player', A.PLAYER.create(e)).executes(c => {
      A.PLAYER.getResult(c, 'player').give('dune:family_atomics')
      return 1
    })))
    .then(C.literal('reset').requires(s => s.hasPermission(2)).executes(c => {
      const s = c.source.server
      Object.keys(ATOMIC.officers).forEach(h => s.persistentData.putBoolean('dune_atomic_' + h, false))
      atomicWrite(s, null)
      return 1
    })))
})

