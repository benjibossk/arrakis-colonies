// Home world prologue: an oath sworn in the hold of the Heighliner (or near the wreck, in older worlds) starts the game on the planet of the House
// (docs/GAMEPLAY_DESIGN.md, 5.2). An officer gives the mission; the passage to Arrakis is bought at the Guild counter.
// Nobody can be stuck: whoever has no money earns it from the officer (a day's duty, HOME_DUTY), on every home world.
// Arriving on Arrakis by any way ends the prologue the same way.
// Player data: dune_prologue is the planet, dune_prologue_there is true once the player has arrived.
// meet and ship: custom tasks of chapter c00h (tools/build_quests.py)
const HOME_PEOPLE = {
  atreides: { officer: 'atreides_officer', meet: '2558BA7714CB2ECD', ship: '41484B9AE868572F' },
  harkonnen: { officer: 'harkonnen_officer', meet: '44BF5D79F9E79F02', ship: '2B7BCE2415666D95' },
  corrino: { officer: 'sardaukar_bashar', meet: '4D924EE72EB7221B', ship: '4117FC9C366E102C' },
  bene_gesserit: { officer: 'reverend_mother', meet: '00628299ACFB1429', ship: '6A73059256EE84F2' }
}
// What the officer pays for while the player waits for a passage: any of these, three times a game day.
// Stone is under every home world; three duties pay one passage.
const HOME_DUTY = { pay: 10, perDay: 3, goods: [['minecraft:cobblestone', 32], ['minecraft:cobbled_deepslate', 32],
  ['minecraft:oak_log', 16], ['minecraft:spruce_log', 16], ['minecraft:birch_log', 16], ['minecraft:dark_oak_log', 16]] }
const homeWork = {}      // planet -> players (uuid) waiting for its spaceport

function homePlanet(p) { return String(p.persistentData.getString('dune_prologue')) }
function homeTask(p, step) {
  const h = HOME_PEOPLE[getFaction(p)]
  if (h) p.server.runCommandSilent(`ftbquests change_progress ${p.username} complete ${h[step]}`)
}
// what the passage costs and how to pay it; never a free ship
function homeMoney(server, p) {
  p.tell(TR('home.passage', String(DV_PLANETS.arrakis.solari)).color('gray'))
  dvTellraw(server, p, [dvButton('home.duty_button', 'aqua', '/dune_prologue duty')])
}
function homeDuty(server, p) {
  const key = homePlanet(p)
  if (key === '' || !p.persistentData.getBoolean('dune_prologue_there')) { p.tell(TR('home.known').color('gray')); return }
  if (dvAtTerminal(server, p, 32) !== key) { p.tell(TR('home.duty_far').color('red')); return }
  const day = Math.floor(Number(server.overworld().time) / 24000), data = p.persistentData
  const done = data.getInt('dune_duty_day') === day ? data.getInt('dune_duty_n') : 0
  if (done >= HOME_DUTY.perDay) { p.tell(TR('home.duty_done').color('gold')); return }
  const g = HOME_DUTY.goods.find(x => dvCount(p, x[0]) >= x[1])
  if (!g) { p.tell(TR('home.duty_none').color('red')); return }
  dvTake(p, g[0], g[1], 'homeworld')
  dvGive(server, p, 'dune:solari', HOME_DUTY.pay, 'homeworld')
  data.putInt('dune_duty_day', day)
  data.putInt('dune_duty_n', done + 1)
  p.tell(TR('home.duty_paid', String(HOME_DUTY.pay), String(done + 1), String(HOME_DUTY.perDay)).color('green'))
}

// Called one tick after the oath, and at login when the departure was cut short.
function homeStart(server, p, key) {
  p.persistentData.putString('dune_prologue', key)
  p.persistentData.putBoolean('dune_prologue_there', false)
  OathScreens.leaving(p, getFaction(p))
  p.tell(TR('home.depart', dvName(key)).color('gold'))
  landReady(server, getFaction(p)) // the site on Arrakis is built during the prologue
  if (homeWork[key]) { if (homeWork[key].indexOf(dvId(p)) < 0) homeWork[key].push(dvId(p)); return }
  homeWork[key] = [dvId(p)]
  homePort(server, key)
}
// The first visit builds the spaceport. Its chunks are generated one by one, so that an oath never freezes the server.
function homePort(server, key) {
  const P = DV_PLANETS[key], chunks = []
  if (!dvStored(server, key)) {
    for (let cx = (P.x - DV_HALF) >> 4; cx <= (P.x + DV_HALF) >> 4; cx++) {
      for (let cz = (P.z - DV_HALF) >> 4; cz <= (P.z + DV_HALF) >> 4; cz++) chunks.push([cx, cz])
    }
  }
  const force = (c, add) => server.runCommandSilent(`execute in ${P.dim} run forceload ${add ? 'add' : 'remove'} ${c[0] * 16} ${c[1] * 16}`)
  const step = i => {
    try {
      if (i < chunks.length) {
        force(chunks[i], true)
        server.getLevel(P.dim).getChunk(chunks[i][0], chunks[i][1])
        server.scheduleInTicks(2, () => step(i + 1))
        return
      }
    } catch (err) { console.error(`[dune] ${key} home world: ${err}`) }
    const waiting = homeWork[key] || []
    delete homeWork[key]
    waiting.forEach(id => {
      const p = dvPlayer(server, id)
      if (p && homePlanet(p) === key) homeArrive(server, p, key)
    })
    chunks.forEach(c => force(c, false))
  }
  step(0)
}
function homeArrive(server, p, key) {
  let sent = false
  try { sent = dvSend(server, p, key) } catch (err) { console.error(`[dune] ${key} home world: ${err}`) }
  if (!sent) { landGo(server, p); return } // no spaceport: straight to Arrakis
  p.persistentData.putBoolean('dune_prologue_there', true)
  p.persistentData.remove('dune_hold_oath')
  OathScreens.done(p)
  const port = dvStored(server, key)
  server.runCommandSilent(`execute in ${DV_PLANETS[key].dim} run spawnpoint ${p.username} ${port.x} ${port.y + 1} ${port.z}`)
  graceful(server, p)
  p.tell(TR('home.arrived', dvName(key), Text.translate('entity.dune.npc_' + HOME_PEOPLE[getFaction(p)].officer)).color('gold'))
  homeMoney(server, p)
}

// ---------- the officer ----------
ItemEvents.entityInteracted(e => {
  const p = e.player
  if (!p || !e.server || String(e.hand) !== 'MAIN_HAND' || String(e.target.type) !== 'easy_npc:humanoid') return
  if (String(p.level.dimension) === LAND_DIM || p.isCrouching() || String(p.mainHandItem.id) == 'dune:poison_vial') return
  const f = Object.keys(HOME_PEOPLE).find(k => e.target.tags.contains('dune_npc_' + HOME_PEOPLE[k].officer))
  if (!f) return
  if (homePlanet(p) === '' || getFaction(p) !== f) {
    // the Bashar also collects the tribute (dune_imperium.js)
    if (f !== 'corrino') sietchSays(p, HOME_PEOPLE[f].officer, TR(getFaction(p) === f ? 'home.known' : 'home.stranger'))
    if (getFaction(p) === f) cslButton(e.server, p)   // dune_counsel.js
    return
  }
  sietchSays(p, HOME_PEOPLE[f].officer, TR('home.brief_' + f))
  homeTask(p, 'meet')
  homeMoney(e.server, p)
})

// ---------- never stuck ----------
ServerEvents.tick(e => {
  const server = e.server, t = server.getTickCount()
  if (t % 40 !== 11) return
  server.players.forEach(p => {
    if (homePlanet(p) === '' || !p.isAlive() || !p.persistentData.getBoolean('dune_prologue_there')) return
    if (p.persistentData.getBoolean('dune_site_wait')) return
    if (String(p.level.dimension) !== LAND_DIM) return
    landGo(server, p) // came by a paid passage
    landOffer[dvId(p)] = t + LAND_OFFER
    landTellFriends(server, p)
  })
})
PlayerEvents.loggedIn(e => {
  const key = homePlanet(e.player)
  if (key === '' || e.player.persistentData.getBoolean('dune_site_wait')) return
  const server = e.server, id = dvId(e.player)
  server.scheduleInTicks(40, () => {
    const p = dvPlayer(server, id)
    if (!p || homePlanet(p) !== key) return
    if (!p.persistentData.getBoolean('dune_prologue_there')) { homeStart(server, p, key); return }
    homeMoney(server, p)
  })
})

ServerEvents.commandRegistry(e => {
  const C = e.commands
  e.register(C.literal('dune_prologue').then(C.literal('duty').executes(c => {
    const p = c.source.player
    if (!p) return 0
    homeDuty(p.server, p)
    return 1
  })))
})
