// Officers taken alive. A captain of a camp or of a garrison who is struck down to his last quarter of strength by an
// enemy lays down his blade instead of dying. His captor chooses: ransom him, turn him to their own House, or execute
// him. The camp is broken whatever the choice (campBroken, dune_camps.js). Left three minutes, he gets up and fights.
// Not the Warden, not the city posts, not the soldiers of a story act.
const OFFICER = { yieldAt: 0.25, wait: 3600, ransom: 40, aim: 3, reach: 8 }

function officerMayYield(v, p, damage) {
  const t = v.tags
  if (!t.contains('dune_capitaine') || t.contains('dune_yielded') || t.contains('dune_boss') || t.contains('bene_gesserit') ||
    t.contains('dune_post') || t.contains('dune_act')) return false
  const f = duneCampOf(v)
  if (!DUNE_CAMPS[f] || !DUNE_SIDES[f] || duneIsFriend(getFaction(p), f)) return false
  const left = v.health - damage
  // a dazed captain gives up sooner (dune_handarms.js)
  return typeof hnaOfficerYields == 'function' ? hnaOfficerYields(v, left) : left <= v.maxHealth * OFFICER.yieldAt
}
const officerOf = (p, reach) => p.level.getEntities().find(en => en.tags.contains('dune_prisoner') && en.isAlive() &&
  String(en.persistentData.getString('officer_by')) == String(p.username) && en.distanceToEntity(p) < reach)
const officerCanRecruit = (p, f) => {
  const mine = getFaction(p)
  return mine != f && WAR_KEYS.indexOf(mine) >= 0
}
function officerMenu(server, p, f) {
  const parts = [dvButton('officer.ransom', 'gold', '/dune_officer ransom', String(OFFICER.ransom)), '  ']
  if (officerCanRecruit(p, f)) parts.push(dvButton('officer.recruit', 'green', '/dune_officer recruit'), '  ')
  parts.push(dvButton('officer.execute', 'red', '/dune_officer execute'))
  dvTellraw(server, p, parts)
}
// Game time: a restart, or a captain unloaded with his chunk, loses the timer below; the next blow then frees him.
const officerClock = server => Number(server.overworld().time)
function officerFree(server, v) {
  v.removeTag('dune_prisoner')
  server.runCommandSilent(`data merge entity ${v.uuid} {NoAI:0b}`)
}
function officerYield(server, p, v) {
  const id = String(v.uuid), f = duneCampOf(v)
  v.addTag('dune_prisoner')
  v.addTag('dune_yielded')
  v.persistentData.putString('officer_by', String(p.username))
  v.persistentData.putDouble('officer_until', officerClock(server) + OFFICER.wait)
  server.scheduleInTicks(1, () => {
    server.runCommandSilent(`data merge entity ${id} {NoAI:1b,Health:${Math.max(6, Math.floor(v.maxHealth * OFFICER.yieldAt))}f}`)
    p.tell(TR('officer.yields', TR('faction.' + f)).color('gold'))
    officerMenu(server, p, f)
  })
  server.scheduleInTicks(OFFICER.wait, () => {
    if (!v.isAlive() || !v.tags.contains('dune_prisoner')) return
    officerFree(server, v)
    if (p.isAlive()) p.tell(TR('officer.escaped').color('red'))
  })
}

EntityEvents.beforeHurt(e => {
  const v = e.entity
  if (v.tags.contains('dune_prisoner')) {
    if (officerClock(v.server) > v.persistentData.getDouble('officer_until')) { officerFree(v.server, v); return }
    return e.cancel()   // a prisoner is not struck: decide
  }
  const p = e.source.actual
  if (!p || !p.isPlayer() || !officerMayYield(v, p, e.damage)) return
  officerYield(p.server, p, v)
  e.cancel()
})

ItemEvents.entityInteracted(e => {
  const v = e.target, p = e.entity
  if (String(e.hand) != 'MAIN_HAND' || !v.tags.contains('dune_prisoner')) return
  if (String(v.persistentData.getString('officer_by')) != String(p.username)) p.tell(TR('officer.not_yours').color('gray'))
  else officerMenu(p.server, p, duneCampOf(v))
})

function officerDecide(server, p, choice) {
  const v = officerOf(p, OFFICER.reach)
  if (!v) { p.tell(TR('officer.none').color('gray')); return }
  const f = duneCampOf(v), mine = getFaction(p), d = p.persistentData
  const day = Math.floor(Number(server.overworld().time) / 24000) + 1
  if (choice == 'recruit' && (!officerCanRecruit(p, f) || d.getInt('officer_recruit_day') == day)) {
    p.tell(TR('officer.no_recruit').color('gray'))
    return
  }
  v.removeTag('dune_prisoner')
  if (choice == 'execute') {
    // a true blow of the player: the camp falls, the body is left and the tasks count, as for any captain killed
    server.runCommandSilent(`damage ${v.uuid} 100000 minecraft:player_attack by ${p.username}`)
    addRep(p, -5, 'executed', f)
    tlRemember(p, f)      // dune_tleilax.js
    p.tell(TR('officer.executed').color('red'))
    return
  }
  campBroken(v, p)        // dune_camps.js
  cityStrike(v, p)        // dune_arrakeen.js
  v.discard()
  if (choice == 'ransom') {
    let n = killAllowed(p, 'solari', OFFICER.ransom, KILL_CAP.solari)
    if (n > 0) { p.give(Item.of('dune:solari', n)); ledNote(p, 'officers', n) }
    addRep(p, 2, 'ransom', f)
    p.tell(TR('officer.ransomed', String(n)).color('gold'))
    return
  }
  d.putInt('officer_recruit_day', day)
  const st = warGet(server)
  if (st.aim[mine] < 99) { st.aim[mine] = Math.min(99, st.aim[mine] + OFFICER.aim); warPut(server, st) }
  addRep(p, 3, 'turned', mine)
  addRep(p, -5, 'turned', f)
  p.tell(TR('officer.recruited', TR('house.' + mine)).color('green'))
  if (mine) companyOfficer(server, p, mine) // dune_company.js: he leads one squad
}

ServerEvents.commandRegistry(e => {
  const C = e.commands
  let root = C.literal('dune_officer')
  ;['ransom', 'recruit', 'execute'].forEach(choice => {
    root = root.then(C.literal(choice).executes(c => {
      const p = c.source.player
      if (!p) return 0
      p.server.scheduleInTicks(1, () => officerDecide(p.server, p, choice))
      return 1
    }))
  })
  e.register(root)
})
