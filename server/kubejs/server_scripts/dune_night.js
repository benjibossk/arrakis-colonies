// "A Night in the Open", chapter c07: the team spends one night in the deep desert, under the sky.
// Looked at every five seconds. At dawn each team mate who is online must have spent most of that night
// out there: a small storm leaves time for a shelter. Sleeping does not count, a death loses the night.
const NIGHT = { from: 13000, to: 23000, every: 100, need: 60 }   // 60 looks out of 100
const NIGHT_TASK = '0C2ADD5244B59B26'

function nightOut(p) {
  return String(p.level.dimension) == 'dune:arrakis' && !p.isSleeping() && stormExposed(p) && deepBiome(p.level, Math.floor(p.x), Math.floor(p.z))
}
function nightLook(p, night) {
  const d = p.persistentData
  if (d.getInt('night_of') != night) { d.putInt('night_of', night); d.putInt('night_looks', 0) }
  const n = d.getInt('night_looks')
  if (n < 0 || !nightOut(p)) return
  if (n == 0 && !d.getBoolean('night_won')) p.tell(TR('night.start').color('gold'))
  d.putInt('night_looks', n + 1)
}
// Dawn: true when this player held this very night
const nightHeld = (p, night) => p.persistentData.getInt('night_of') == night && p.persistentData.getInt('night_looks') >= NIGHT.need
function nightDawn(s, night) {
  const held = {}   // every online player, by id
  s.players.forEach(p => { held[String(p.uuid)] = nightHeld(p, night) })
  s.players.forEach(p => {
    if (!held[String(p.uuid)] || tributeTeam(p).some(id => held[id] === false)) return
    s.runCommandSilent(`ftbquests change_progress ${p.username} complete ${NIGHT_TASK}`)
    if (p.persistentData.getBoolean('night_won')) return   // told once
    p.persistentData.putBoolean('night_won', true)
    p.tell(TR('night.won').color('gold'))
  })
}

let nightLast = -1   // the night being watched, -1 by day
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % NIGHT.every != 61) return
  const time = Number(s.overworld().dayTime()), hour = time % 24000
  if (hour >= NIGHT.from && hour < NIGHT.to) {
    nightLast = Math.floor(time / 24000) + 1
    s.players.forEach(p => nightLook(p, nightLast))
  } else if (nightLast >= 0) {
    nightDawn(s, nightLast)
    nightLast = -1
  }
})
EntityEvents.death('minecraft:player', e => { e.entity.persistentData.putInt('night_looks', -1) })
