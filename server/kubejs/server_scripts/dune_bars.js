// priority: 5
// The game saves its boss bars, our fights only live in memory. After a restart or a /reload in the middle of a
// siege, a raid or a night of treason, the bar would stay on the screen of the players for ever.
// On the first tick, before any fight can begin, the bars left by a former session go.
const BARS_LEFT = ['dune:act_', 'dune:betrayal', 'dune:raid', 'dune:duel_', 'dune:fall']
let barsSwept = false

function barsSweep(s) {
  const ids = s.customBossEvents.ids.toArray()
  let gone = 0
  for (let i = 0; i < ids.length; i++) {
    let id = String(ids[i])
    if (!BARS_LEFT.some(k => id.startsWith(k))) continue
    s.runCommandSilent('bossbar remove ' + id)
    gone++
  }
  return gone
}

ServerEvents.tick(e => {
  if (barsSwept) return
  barsSwept = true
  const gone = barsSweep(e.server)
  if (gone) console.info(`dune_bars: ${gone} bar(s) of a former session removed`)
})
