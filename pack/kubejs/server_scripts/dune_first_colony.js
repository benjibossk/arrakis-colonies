// First colony: completes chapter c025 (tools/build_quests.py) from the real state of the colony.
// Every manager of a colony gets the credit; FTB Quests shares it with the team.
const FirstColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
// building type, level it must have reached (0: the hut is placed), custom task
const FIRST_COLONY = [
  { hut: 'townhall', level: 0, task: '717465B8769D6221' },
  { hut: 'builder', level: 1, task: '3BF952D47D65CDDA' },
  { hut: 'residence', level: 1, task: '377CEC37EA3C2463' },
  { hut: 'cook', level: 1, task: '105F74B1937CA9DA' },
  { hut: 'guardtower', level: 1, task: '6498B9AE34E3D934' },
  { hut: 'townhall', level: 2, task: '601BE2BC9C96B590' }
]
const firstColonyDone = {}   // player name + task, so that each command runs once per start
let firstColonyError = ''

function firstColonyCheck(s, colony) {
  const rights = colony.getPermissions()
  const who = []
  s.players.forEach(p => { if (rights.getRank(p.uuid).isColonyManager()) who.push(String(p.username)) })
  if (!who.length) return
  const best = {}
  colony.getServerBuildingManager().getBuildings().values().forEach(b => {
    const type = String(b.getBuildingType().getRegistryName().getPath())
    best[type] = Math.max(best[type] || 0, b.getBuildingLevel())
  })
  FIRST_COLONY.forEach(q => {
    if (best[q.hut] === undefined || best[q.hut] < q.level) return
    who.forEach(name => {
      if (firstColonyDone[name + q.task]) return
      firstColonyDone[name + q.task] = true
      s.runCommandSilent(`ftbquests change_progress ${name} complete ${q.task}`)
    })
  })
}

ServerEvents.tick(e => {
  if (e.server.tickCount % 200 != 71) return
  try { FirstColonies.getInstance().getAllColonies().forEach(c => firstColonyCheck(e.server, c)) } catch (err) {
    if (String(err) != firstColonyError) console.error('[dune] first colony: ' + err)
    firstColonyError = String(err)
  }
})
