// Water of Life (#243). A Fremen rider (or a Bene Gesserit whom Mohiam has tested) asks for the rite, calls a young
// maker with the hook while crouching, rides it until it tires, drowns it in a full cauldron and drinks: the spice agony
// of dune_acts.js. The survivor shrugs off poison and may hold one feast of the sietch.
const AGONY = { rider: 3, blocks: 80, lifetime: 3600, feast: 16, range: 32 }
const AGONY_SESSION = 'agony_s' + Math.floor(Math.random() * 1e9)   // a young worm without it was left by a restart
let agonyYoung = {}   // player uuid -> { tag, ticks }

const agonyDone = p => p.persistentData.getBoolean('dune_agony')
const agonyMayAsk = p => getFaction(p) == 'bene_gesserit' ? storyWon(p, 'mohiam') : getFaction(p) != 'harkonnen' && p.persistentData.getInt('dune_trial') === AGONY.rider

// Buttons shown by the naib and the Reverend Mother
function agonyOffer(p) {
  if (agonyDone(p)) {
    if (!p.persistentData.getBoolean('dune_feast') && smugNear(p, 'fremen_naib')) dvTellraw(p.server, p, [dvButton('agony.feast_button', 'gold', '/dune_agony feast')])
    return
  }
  if (!agonyMayAsk(p)) return
  if (p.persistentData.getInt('dune_water') === 1) p.tell(TR('agony.how', String(AGONY.blocks)).color('gray'))
  else dvTellraw(p.server, p, [dvButton('agony.ask_button', 'light_purple', '/dune_agony ask')])
}
function agonyGrant(p) {
  p.persistentData.putInt('dune_water', 1)
  if (dvCount(p, 'dune:maker_hook') < 1) p.give(Item.of('dune:maker_hook'))
  p.tell(TR('agony.how', String(AGONY.blocks)).color('gold'))
}
function agonyAsk(s, p) {
  if (agonyDone(p) || !agonyMayAsk(p) || p.persistentData.getInt('dune_water') === 1) return
  if (!smugNear(p, 'fremen_naib') && !smugNear(p, 'reverend_mother')) { p.tell(TR('sietch.too_far').color('gray')); return }
  agonyGrant(p)
}

// ---------- the young maker ----------
function agonyWormGone(chain) {
  new WormParts(chain.segments).forEach(sg => sg.discard())
  chain.discard()
}
function agonyCall(p) {
  const id = String(p.uuid)
  if (agonyYoung[id]) { p.setStatusMessage(TR('agony.already').color('gray')); return }
  for (let i = 0; i < 12; i++) {
    let a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 12
    let x = Math.floor(p.x + Math.cos(a) * d), z = Math.floor(p.z + Math.sin(a) * d)
    let y = wormSand(p.level, x, z)   // dune_survival.js: a number on loaded sand only
    if (typeof y != 'number') continue
    let tag = 'young_' + id.substring(0, 8)
    p.server.runCommandSilent(`execute in dune:arrakis run summon ${WORM} ${x} ${y - 3} ${z} {size:"small",Tags:["dune_young","${tag}","${AGONY_SESSION}"]}`)
    agonyYoung[id] = { tag: tag, ticks: AGONY.lifetime }
    p.addItemCooldown('dune:maker_hook', 40)
    p.tell(TR('agony.called').color('gold'))
    soundAt(p.level, x, y, z, 'minecraft:entity.warden.emerge', 'hostile', 2, 1.4)
    return
  }
  p.tell(TR('agony.no_sand').color('gray'))
}
// Runs before the hook throw of dune_survival.js: crouching calls the young worm instead
ItemEvents.rightClicked('dune:maker_hook', e => {
  const p = e.player
  if (!p.isCrouching() || p.persistentData.getInt('dune_water') !== 1 || !onSand(p) || wormRiders[String(p.uuid)]) return
  agonyCall(p)
  e.cancel()
})

function agonyTaken(p, st) {
  delete wormRiders[String(p.uuid)]
  p.stopRiding()
  if (st.lure.isAlive()) st.lure.discard()
  agonyWormGone(st.chain)
  delete agonyYoung[String(p.uuid)]
  p.potionEffects.add('minecraft:slow_falling', 200, 0, false, false)
  p.potionEffects.add('minecraft:resistance', 200, 4, false, false)
  p.give(Item.of('dune:little_maker'))
  p.tell(TR('agony.taken').color('gold'))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.warden.death', 'hostile', 1, 1.6)
}
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 10 == 0) {
    Object.keys(wormRiders).forEach(id => {
      let st = wormRiders[id], p = s.getPlayer(UUIDj.fromString(id))
      if (p && st.chain.isAlive() && st.chain.tags.contains('dune_young') && st.dist >= AGONY.blocks && p.persistentData.getInt('dune_water') === 1) agonyTaken(p, st)
    })
  }
  if (s.tickCount % 200) return
  Object.keys(agonyYoung).forEach(id => { agonyYoung[id].ticks -= 200 })
  s.getLevel('dune:arrakis').getEntities().forEach(en => {
    if (!en.tags.contains('dune_young')) return
    let owner = Object.keys(agonyYoung).find(id => en.tags.contains(agonyYoung[id].tag))
    let ridden = Object.keys(wormRiders).some(id => wormRiders[id].chain == en)
    if (!ridden && (!en.tags.contains(AGONY_SESSION) || !owner || agonyYoung[owner].ticks <= 0)) agonyWormGone(en)
  })
  Object.keys(agonyYoung).forEach(id => { if (agonyYoung[id].ticks <= 0) delete agonyYoung[id] })
})

// ---------- drown and drink ----------
BlockEvents.rightClicked('minecraft:water_cauldron', e => {
  const p = e.player
  if (String(e.hand) != 'MAIN_HAND' || String(e.item.id) != 'dune:little_maker') return
  if (String(e.block.properties.level) != '3') { p.tell(TR('agony.full').color('gray')); e.cancel(); return }
  e.item.shrink(1)
  e.block.set('minecraft:cauldron')
  p.give(Item.of('dune:water_of_life'))
  p.tell(TR('agony.drowned').color('light_purple'))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.generic.splash', 'player', 1, 0.6)
  e.cancel()
})
ItemEvents.rightClicked('dune:water_of_life', e => {
  const p = e.player
  if (actAgonies[String(p.uuid)]) return
  if (agonyDone(p)) { p.tell(TR('agony.once').color('gray')); return }
  e.item.shrink(1)
  actAgonyBegin(p.server, p, true)   // dune_acts.js
  p.tell(TR('agony.drink').color('light_purple'))
})
function agonyWon(s, p) {
  p.persistentData.putBoolean('dune_agony', true)
  p.persistentData.putInt('dune_water', 2)
  p.tell(TR('agony.won').color('gold'))
  s.runCommandSilent(`title ${p.username} title ${TJ('agony.title', 'light_purple')}`)
  musicMoment(p, 'victory')
  addRep(p, 15, 'agony', 'fremen')
  if (getFaction(p) == 'bene_gesserit' && actOpen(p)) actTriumph(s, p)
}

// ---------- feast of the sietch ----------
function agonyFeast(s, p) {
  if (!agonyDone(p) || p.persistentData.getBoolean('dune_feast')) return
  if (!smugNear(p, 'fremen_naib')) { p.tell(TR('sietch.too_far').color('gray')); return }
  if (dvCount(p, 'dunemm:spice') < AGONY.feast) { p.tell(TR('agony.feast_poor', String(AGONY.feast)).color('gray')); return }
  dvTake(p, 'dunemm:spice', AGONY.feast)
  p.persistentData.putBoolean('dune_feast', true)
  s.players.filter(q => String(q.level.dimension) == String(p.level.dimension) && q.distanceToSqr(p) < AGONY.range * AGONY.range ? true : false).forEach(q => {
    q.potionEffects.add('minecraft:saturation', 200, 0, false, false)
    q.potionEffects.add('minecraft:regeneration', 600, 0, false, false)
    q.potionEffects.add('minecraft:luck', 12000, 0, false, false)
    q.tell(TR('agony.feast', p.username).color('gold'))
    if (getFaction(q) != 'harkonnen' && getFaction(q) != 'corrino') addRep(q, 5, 'feast', 'fremen')
  })
  for (let i = 0; i < 6; i++) p.level.spawnParticles('minecraft:note', true, p.x + Math.random() * 4 - 2, p.y + 2, p.z + Math.random() * 4 - 2, 0.3, 0.3, 0.3, 3, 1)
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.note_block.didgeridoo', 'player', 2, 1)
}

ServerEvents.commandRegistry(e => {
  const C = e.commands, A = e.arguments
  const later = fn => c => { const p = c.source.player, s = c.source.server; s.scheduleInTicks(1, () => fn(s, p)); return 1 }
  const admin = fn => c => {
    const q = A.PLAYER.getResult(c, 'player'), s = c.source.server
    s.scheduleInTicks(1, () => fn(s, q))
    return 1
  }
  e.register(C.literal('dune_agony')
    .then(C.literal('ask').executes(later(agonyAsk)))
    .then(C.literal('feast').executes(later(agonyFeast)))
    .then(C.literal('give').requires(src => src.hasPermission(2)).then(C.argument('player', A.PLAYER.create(e)).executes(admin((s, q) => agonyGrant(q)))))
    .then(C.literal('reset').requires(src => src.hasPermission(2)).then(C.argument('player', A.PLAYER.create(e)).executes(admin((s, q) => {
      ['dune_water', 'dune_agony', 'dune_feast'].forEach(k => q.persistentData.remove(k))
    })))))
})
