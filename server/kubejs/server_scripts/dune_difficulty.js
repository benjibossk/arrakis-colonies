// /dune_difficulty story|standard|harsh: one setting for the whole server, changed by operators at any time
// (docs/GAMEPLAY_DESIGN.md, section 6.4). Without argument, everybody can read it.
// days: between two tributes; squad: Sardaukar (fixed number, or added to the usual one); camp: chance every 5 min.
const DIFFICULTY = {
  story: { days: 8, squad: 1, squadMore: 0, camp: 0.2, noise: 0.6, storm: 0.5, color: 'green' },
  standard: { days: 5, squad: 0, squadMore: 0, camp: 0.35, noise: 1, storm: 1, color: 'yellow' },
  harsh: { days: 3, squad: 0, squadMore: 1, camp: 0.5, noise: 1.25, storm: 1.25, color: 'red' }
}
function difficultyName(s) {
  const n = String(s.persistentData.getString('dune_difficulty'))
  return DIFFICULTY[n] ? n : 'standard'
}
const difficulty = s => DIFFICULTY[difficultyName(s)]
function difficultyText(s) {
  const n = difficultyName(s)
  return TR('difficulty.now', TR('difficulty.' + n), DIFFICULTY[n].days).color(DIFFICULTY[n].color)
}

PlayerEvents.loggedIn(e => {
  const s = e.server, name = e.player.username
  s.scheduleInTicks(110, () => { const p = playerNamed(s, name); if (p) p.tell(difficultyText(s)) })
})

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const root = C.literal('dune_difficulty').executes(c => { c.source.sendSystemMessage(difficultyText(c.source.server)); return 1 })
  Object.keys(DIFFICULTY).forEach(n => {
    root.then(C.literal(n).requires(s => s.hasPermission(2)).executes(c => {
      const s = c.source.server
      s.persistentData.putString('dune_difficulty', n)
      s.tell(difficultyText(s))
      return 1
    }))
  })
  e.register(root)
})
