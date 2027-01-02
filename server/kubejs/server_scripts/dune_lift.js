// Carryall lift: the pilot of a carryall hooks the patrol harvester (dune_harvest.js) and flies it to the spaceport.
// At worm sign the crew calls for the lift: whoever is not its enemy saves machine and crew, for pay and standing.
// Once its captain is dead the machine is a prize: whoever brings it in is paid for it and keeps the spice of the hold.
// Hook, winch, flight and wrecks are in the dune_ships mod (Lifts.java); this script says what may be taken, and pays.

const LIFT_PAY = { saved: 60, taken: 120 }    // solari, shared by the pilot and everybody aboard
const LIFT_REP = 6, LIFT_DROP = -3
const LIFT_NEAR = 96, LIFT_LOW = 40, LIFT_SLOW = 2    // blocks from the port, height above it, blocks per second

let duneLifts = null
try { duneLifts = Java.loadClass('fr.dune.ships.Lifts') } catch (err) { console.warn('[dune] dune_ships jar missing or older than the pack: no carryall lift') }

function liftAll(server) {
  try { return JSON.parse(String(server.persistentData.getString('harvest_cargo')) || '{}') } catch (err) { return {} }
}
function liftSave(server, all) { server.persistentData.putString('harvest_cargo', JSON.stringify(all)) }

function liftWelcome(p, f) {
  const mine = getFaction(p)
  return duneIsFriend(mine, f) || (getRep(p, f) >= 0 && DUNE_SIDES[f].enemies.indexOf(mine) < 0)
}

// Called every second while the machine stands: 27 x 21 x 53 blocks, 12 inside its site
// the box a carryall takes up: two corners, the harvester without the sand around it
const liftBox = site => [site.x + 12, site.g, site.z + 12, site.x + 38, site.g + 20, site.z + 64]
function liftOffer(lvl, site) {
  if (duneLifts == null) return
  let b = liftBox(site)
  duneLifts.offer(lvl, site.id, b[0], b[1], b[2], b[3], b[4], b[5], site.g + 20)
}

function liftRefuse(p, why) { p.tell(TR('harvest.' + why).color('red')); return false }

function liftHook(p, key) {
  if (key.indexOf('spr') == 0) return sprHook(p, key)     // the leased harvester (dune_spr.js)
  const server = p.server, site = harvSite(server)
  if (site == null || site.id !== key || site.s !== 'live') return liftRefuse(p, 'lift_late')
  if (site.phase === 'left') return liftRefuse(p, 'lift_late')
  const mode = site.phase === 'taken' ? 'taken' : 'saved'
  if (mode === 'saved') {
    if (!liftWelcome(p, site.f)) return liftRefuse(p, 'lift_enemy')
    if (!site.sign) return liftRefuse(p, 'lift_early')
    storyHarvest(server, site, 'left')
    finirCamp(server, site.id)      // the crew is inside: the camp sweep takes the guards away
  }
  const all = liftAll(server)
  all[key] = { f: site.f, mode: mode, p: String(p.username) }
  liftSave(server, all)
  site.s = 'bury'                   // the sand closes over the tracks
  harvSave(server, site)
  const port = dvPort(server, 'arrakis')
  if (port) p.tell(TR('harvest.lift_go', String(port.x), String(port.z)).color('gold'))
  return true
}

function liftLost(level, key) {
  const server = level.server, all = liftAll(server), run = all[key]
  if (run == null) return
  delete all[key]
  liftSave(server, all)
  stormPlayers(server).forEach(p => {
    if (String(p.username) !== run.p) return
    p.tell(TR('harvest.lift_lost').color('red'))
    if (run.mode === 'saved') addRep(p, LIFT_DROP, 'lift_lost', run.f)
  })
}

function liftDeliver(server, cargo, run) {
  const crew = []
  cargo.aboard().forEach(n => { const p = playerNamed(server, n); if (p) crew.push(p) })
  if (crew.length == 0) return      // nobody to pay: it waits under its carryall
  const spice = Number(cargo.count('dunemm:spice'))
  const key = String(cargo.key()), all = liftAll(server)
  delete all[key]
  liftSave(server, all)
  // what the crew stowed in the machine comes back to the first of them, the pilot when there is one
  cargo.unload('dunemm:spice').forEach(stack => crew[0].give(stack))
  cargo.deliver()
  if (run.mode === 'spr') {         // a leased machine brought home: its owner has the lease back, and 20 more
    fieldGive(server, run.owner, DV_MONEY.solari, run.pay, 'lift')
    return
  }
  const solari = Math.ceil(LIFT_PAY[run.mode] / crew.length)
  const share = Math.floor((run.mode === 'taken' ? spice : spice / 2) / crew.length)
  crew.forEach(p => {
    p.give(Item.of(DV_MONEY.solari, solari))
    ledNote(p, 'lift', solari)
    for (let left = share; left > 0; left -= 64) p.give(Item.of('dunemm:spice', Math.min(64, left)))
    if (run.mode === 'saved') addRep(p, LIFT_REP, 'lift', run.f)
    p.tell(TR('harvest.lift_paid', String(solari), String(share)).color('green'))
  })
}

function liftTick(server) {
  const port = dvStored(server, 'arrakis')
  if (port == null) return
  const all = liftAll(server)
  duneLifts.carried(server).forEach(c => {
    const run = all[String(c.key())]
    if (run == null || String(c.level().dimension) !== 'dune:arrakis') return
    if (Math.hypot(c.x() - port.x, c.z() - port.z) > LIFT_NEAR || c.y() - port.y > LIFT_LOW || c.speed() > LIFT_SLOW) return
    liftDeliver(server, c, run)
  })
}

if (duneLifts != null) {
  duneLifts.setGuard((player, key) => liftHook(player, String(key)))
  duneLifts.setLost((level, key) => liftLost(level, String(key)))
}

let liftError = ''
ServerEvents.tick(e => {
  if (duneLifts == null || e.server.tickCount % 20 != 15) return
  try { liftTick(e.server) } catch (err) {
    if (String(err) !== liftError) console.error('[dune] carryall lift: ' + err)
    liftError = String(err)
  }
})
