// The places of the books (tools/place_booksites.py): Shuloch, Goygoa, the Citadel; on Kaitain (place_junction_ix.py)
// Junction and the workshop of Ix. Their templates carry
// markers tagged bks_* (never dune_spawn: dune_camps.js would sweep them away). The people are woken when a player
// comes near, and Shuloch keeps the stranger who finds it until water is paid at its wall.

const BKS_WARD = 19          // blocks from the heart of Shuloch: beyond, a held stranger is brought back
const BKS_PATIENCE = 6000    // five minutes, then the outcasts let go on their own: nobody stays stuck for good
const BKS_PLACES = [['shuloch', 'gold'], ['goygoa', 'green'], ['citadel', 'gold'], ['junction', 'gray'], ['ix', 'aqua']]
const BKS_SPEAKER = (job, type) => `summon dune_creatures:${type || 'atreides_trooper'} ~ ~ ~ {Tags:["bks_${job}_npc"],PersistenceRequired:1b,` +
  `CustomName:'{"translate":"dune.errant.${job}","insertion":"dune:errants/${job}"}'}`
// those of Kaitain who come with the later eras: the Matres in the tower of Junction, the Tleilaxu in Ix
const BKS_LATE = 5

function bksWake(s, p) {
  const at = `execute at ${p.username} as @e[type=marker,distance=..48,tag=`
  if (!resultat(s, `${at}bks,limit=1] if entity @s`)) return
  const once = (tag, cmd) => {
    s.runCommandSilent(`${at}${tag}] at @s run ${cmd}`)
    s.runCommandSilent(`${at}${tag}] at @s run kill @s`)
  }
  once('bks_guard', garde('fremen', '~ ~ ~', '', Math.random() < 0.4))
  once('bks_folk', FREM('farmer'))
  once('bks_trout', 'summon dune_creatures:sandtrout ~ ~ ~ {PersistenceRequired:1b}')
  once('bks_speaker', BKS_SPEAKER('fishspeaker'))
  once('bks_commander', BKS_SPEAKER('fishcommander'))
  once('bks_wolf', 'summon dune_creatures:d_wolf ~ ~ ~ {PersistenceRequired:1b}')
  once('bks_veteran', BKS_SPEAKER('tegveteran'))
  once('bks_signaller', BKS_SPEAKER('signaller'))
  once('bks_weigher', BKS_SPEAKER('weigher'))
  // their markers wait until the story has got that far
  if (eraLoad(s).era >= BKS_LATE) {
    once('bks_matre', BKS_SPEAKER('matre', 'harkonnen_overseer'))
    once('bks_matretrooper', BKS_SPEAKER('matretrooper', 'harkonnen_trooper'))
    once('bks_tleilaxu', BKS_SPEAKER('tleilaxu'))
  }
  Array.from(['junction', 'ix']).forEach(n => {
    if (p.persistentData['bksMemory_' + n] || !resultat(s, `execute at ${p.username} if entity @e[type=marker,tag=bks_memory_${n},distance=..4]`)) return
    p.persistentData['bksMemory_' + n] = 1
    p.tell(TR('bks.memory.' + n).color('light_purple'))
  })
  BKS_PLACES.forEach(l => {
    if (p.persistentData['bksSeen_' + l[0]]) return
    if (!resultat(s, `${at}bks_heart_${l[0]},limit=1] if entity @s`)) return
    p.persistentData['bksSeen_' + l[0]] = 1
    p.tell(TR('bks.seen.' + l[0]).color(l[1]))
  })
}

// held is the tick the stranger walked in, plus one (0: free to go)
function bksHold(s, p) {
  if (p.isCreative() || p.isSpectator() || p.persistentData.bksPaid) return
  const heart = dist => `@e[type=marker,tag=bks_heart_shuloch,distance=${dist},limit=1,sort=nearest]`
  const near = dist => resultat(s, `execute at ${p.username} if entity ${heart(dist)}`)
  const held = Number(p.persistentData.bksHeld || 0)
  // sent here by the story (n3): no stranger
  if (!held && !near('..11')) return
  const data = opsLoad(s)
  if (opsLive(data) && data.run.places.n3_shuloch && opsFar(p, data.run.places.n3_shuloch) < 64) { p.persistentData.bksHeld = 0; return }
  if (!held) {
    p.persistentData.bksHeld = s.tickCount + 1
    p.tell(TR('bks.held').color('red'))
    return
  }
  // taken far away (death, a ship, a command): the hold ends there
  if (!near('..48')) { p.persistentData.bksHeld = 0; return }
  if (s.tickCount + 1 - held >= BKS_PATIENCE || s.tickCount + 1 < held - 1) {
    p.persistentData.bksPaid = 1
    p.persistentData.bksHeld = 0
    p.tell(TR('bks.released').color('gray'))
    return
  }
  if (near('..' + BKS_WARD)) return
  s.runCommandSilent(`execute at ${p.username} run tp ${p.username} ${heart('..48')}`)
  p.tell(TR('bks.back').color('red'))
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 40 != 33) return
  s.players.forEach(p => {
    let where = dvKeyOfDim(p.level.dimension)
    if (where != 'arrakis' && where != 'kaitain') return
    bksWake(s, p)
    if (where == 'arrakis') bksHold(s, p)
  })
})

BlockEvents.rightClicked('dune:water_measure_wall', e => {
  const p = e.player
  if (String(e.hand) != 'MAIN_HAND' || !Number(p.persistentData.bksHeld || 0)) return
  if (!resultat(e.server, `execute at ${p.username} if entity @e[type=marker,tag=bks_heart_shuloch,distance=..24]`)) return
  if (String(e.item.id) != 'dune:literjon') { p.tell(TR('bks.price').color('yellow')); return }
  if (!p.isCreative()) p.mainHandItem.count--
  p.persistentData.bksPaid = 1
  p.persistentData.bksHeld = 0
  p.tell(TR('bks.paid').color('green'))
})

EntityEvents.death('minecraft:player', e => { e.entity.persistentData.bksHeld = 0 })
