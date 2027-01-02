// The Jihad: after the Fremen or the Atreides triumph, ten days of commandos on the other worlds (days of the war,
// which wait when nobody is online). Fremen and Atreides players march on a garrison there; the players of the other
// Houses are hunted by commandos and hold their ground. Each fight is a siege of dune_acts.js, one a day and a player;
// the first one won each day on each side moves the war. The colony raids of the victor come from the war itself.
// Kept in server.persistentData 'dune_jihad': {h, until, won, held, marched, stood} (the last two: day already counted).

const JIHAD_DAYS = 10
const JIHAD_SIDE = ['fremen', 'atreides']
// each world and the garrison the legions find there. Caladan, home of House Atreides, was the one world spared:
// Enfeil is a world the Jihad conquered
const JIHAD_WORLDS = { 'dune:enfeil': 'synoche', 'dune:giedi_prime': 'harkonnen', 'dune:kaitain': 'corrino',
  'dune:salusa_secundus': 'corrino', 'dune:wallach_ix': 'corrino' }
// The warriors of Enfeil are no camp House: their summon is here (same relief look as in dune_enfeil.js)
const JIHAD_ENFEIL = { sword: ['campbarbarian', 26, 6, 4], archer: ['camparcherbarbarian', 20, 6, 4], officer: ['campchiefbarbarian', 80, 14, 6] }
const jihadSynoche = (kind, tags) => {
  const k = JIHAD_ENFEIL[kind]
  const name = kind == 'officer' ? '{"translate":"entity.dune.synoche_officer","insertion":"dune:synoche/officer"}'
    : `{"translate":"entity.dune.pillard_synoche","insertion":"dune:synoche/${kind}"}`
  return `summon minecolonies:${k[0]} ~ ~ ~ {CustomName:'${name}',Tags:["synoche"${tags}],PersistenceRequired:1b,` +
    `HandItems:[{id:"${kind == 'archer' ? 'minecraft:bow' : 'dune:lame_synoche'}",count:1},{}],HandDropChances:[0f,0f],Health:${k[1]}f,` +
    `attributes:[${attribut('minecraft:generic.max_health', k[1])},${attribut('minecraft:generic.armor', k[2])},${attribut('minecolonies:mc_mob_damage', k[3])}` +
    `${kind == 'officer' ? ',' + attribut('minecraft:generic.scale', 1.15) : ''}]}`
}
const JIHAD_WAIT = 12          // steps of five seconds on a world before the war finds a player
const JIHAD_PAY = 80
const JIHAD_PORT = 96          // the Guild's truce: no fight this close to a spaceport

function jihadGet(s) {
  const raw = String(s.persistentData.getString('dune_jihad'))
  return raw ? JSON.parse(raw) : null
}
const jihadPut = (s, j) => s.persistentData.putString('dune_jihad', j ? JSON.stringify(j) : '')

// Called by warCrown (dune_war.js) for every triumph, and by the operator command
function jihadStart(s, day, h) {
  if (JIHAD_SIDE.indexOf(h) < 0) return
  jihadPut(s, { h: h, until: day + JIHAD_DAYS, won: 0, held: 0, marched: 0, stood: 0 })
  s.tell(TR('jihad.start', warHouse(h), String(JIHAD_DAYS)).color('gold'))
  s.players.forEach(p => {
    p.persistentData.putInt('jihad_day', 0)
    p.persistentData.putInt('jihad_offer', 0)
    let mine = getFaction(p)
    if (mine) p.tell(TR(JIHAD_SIDE.indexOf(mine) >= 0 ? 'jihad.join.march' : 'jihad.join.hold').color('yellow'))
  })
}
function jihadEnd(s) {
  const j = jihadGet(s)
  if (!j) return
  jihadPut(s, null)
  s.tell(TR(j.won > j.held ? 'jihad.end.fire' : 'jihad.end.held', String(j.won), String(j.held)).color('gold'))
}

// The victory of a commando: everybody of the House who stood there is paid; the war moves once a day and a side
function jihadWon(s, p, march) {
  actMates(s, p, ACT_NEAR).forEach(q => {
    q.give(Item.of('dune:solari', JIHAD_PAY))
    ledNote(q, 'jihad', JIHAD_PAY)
    addRep(q, 6, 'jihad', getFaction(q))
    q.tell(TR(march ? 'jihad.won.march' : 'jihad.won.hold', String(JIHAD_PAY)).color('green'))
  })
  const j = jihadGet(s)
  if (!j) return
  const st = warGet(s), h = getFaction(p)
  if (march) {
    j.won++
    if (j.marched != st.day) { j.marched = st.day; warAim(st, j.h, 4) }
  } else {
    j.held++
    if (j.stood != st.day) { j.stood = st.day; warAim(st, j.h, -4); warAim(st, h, 4) }
  }
  warPut(s, st)
  jihadPut(s, j)
}

function jihadTruce(s, p) {
  const key = dvKeyOfDim(p.level.dimension), port = key ? dvStored(s, key) : null
  return !!port && Math.hypot(p.x - port.x, p.z - port.z) < JIHAD_PORT
}

// Never directly inside a command (actSiege)
function jihadFight(s, p) {
  const j = jihadGet(s), h = getFaction(p), dim = String(p.level.dimension), garrison = JIHAD_WORLDS[dim]
  if (!j || !h) return
  if (!garrison) { p.tell(TR('jihad.where').color('gray')); return }
  // the war party of the Enfeil story fights on the same world: one war at a time
  if (typeof enfRun != 'undefined' && enfRun && enfRun.members[dvId(p)]) { p.tell(TR('act.busy').color('gray')); return }
  if (jihadTruce(s, p)) { p.tell(TR('jihad.truce', String(JIHAD_PORT)).color('gray')); return }
  const march = JIHAD_SIDE.indexOf(h) >= 0, x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z)
  if (actSiege(s, p, march ? 'jihad_' + garrison : 'jihad_hold', x, y, z, (sv, q) => jihadWon(sv, q, march))) {
    p.persistentData.putInt('jihad_day', warGet(s).day)
    p.persistentData.putString('jihad_fight', ACT_SESSION)
    soundAt(p.level, p.x, p.y, p.z, 'minecraft:event.raid.horn', 'hostile', 4, 0.6)
  }
}

// A siege only lives in memory: the one a restart cut short is given back, the day was not fought
function jihadCut(s, p) {
  const d = p.persistentData, session = String(d.getString('jihad_fight'))
  if (!session || actSieges[String(p.uuid)]) return
  d.putString('jihad_fight', '')
  if (session == ACT_SESSION || d.getInt('jihad_day') != warGet(s).day || !jihadGet(s)) return
  d.putInt('jihad_day', -1)
  d.putInt('jihad_offer', -1)
  p.tell(TR('jihad.cut').color('yellow'))
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 100 != 61 || s.players.size() == 0) return
  s.players.forEach(p => jihadCut(s, p))
  const j = jihadGet(s)
  if (!j) return
  const day = warGet(s).day
  if (day >= j.until) { jihadEnd(s); return }
  s.players.forEach(p => {
    let h = getFaction(p), dim = String(p.level.dimension), d = p.persistentData
    if (!h || !JIHAD_WORLDS[dim] || !p.isAlive() || p.isSpectator() || p.isCreative() || d.getInt('jihad_day') == day) { d.putInt('jihad_wait', 0); return }
    if (actSieges[String(p.uuid)] || actSiegeOf(p.level, p.x, p.z) || !p.onGround() || jihadTruce(s, p)) return
    // the legion in the theatre of the campaign has its own war (dune_crusade.js)
    if (typeof cruHolds == 'function' && cruHolds(s, p)) return
    let wait = d.getInt('jihad_wait') + 1
    d.putInt('jihad_wait', wait)
    if (wait < JIHAD_WAIT) return
    if (JIHAD_SIDE.indexOf(h) < 0) {
      d.putInt('jihad_wait', 0)
      p.tell(TR('jihad.hunted').color('red'))
      jihadFight(s, p)
    } else if (d.getInt('jihad_offer') != day) {
      d.putInt('jihad_offer', day)
      dvTellraw(s, p, [Object.assign(TO('jihad.offer'), { color: 'yellow' }), ' ', dvButton('jihad.button', 'gold', '/dune_jihad march')])
    }
  })
})

// /dune_jihad: what is going on; march: raise the banner here. Operators: start <house>, commando, end, reset
ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const op = s => s.hasPermission(2)
  const later = fn => c => {
    const s = c.source.server, p = c.source.player
    if (!p) return 0
    s.scheduleInTicks(1, () => fn(s, p))
    return 1
  }
  const start = h => C.literal(h).executes(later((s, p) => jihadStart(s, warGet(s).day, h)))
  e.register(C.literal('dune_jihad').executes(later((s, p) => {
    const j = jihadGet(s)
    if (!j) { p.tell(TR('jihad.none').color('gray')); return }
    p.tell(TR('jihad.status', warHouse(j.h), String(Math.max(0, j.until - warGet(s).day)), String(j.won), String(j.held)).color('gold'))
  }))
    .then(C.literal('march').executes(later((s, p) => {
      const h = getFaction(p)
      if (!jihadGet(s)) p.tell(TR('jihad.none').color('gray'))
      else if (JIHAD_SIDE.indexOf(h) < 0) p.tell(TR('jihad.not_yours').color('red'))
      else if (p.persistentData.getInt('jihad_day') == warGet(s).day) p.tell(TR('jihad.tomorrow').color('gray'))
      else jihadFight(s, p)
    })))
    .then(C.literal('start').requires(op).then(start('fremen')).then(start('atreides')))
    .then(C.literal('commando').requires(op).executes(later((s, p) => jihadFight(s, p))))
    .then(C.literal('end').requires(op).executes(later((s, p) => jihadEnd(s))))
    .then(C.literal('reset').requires(op).executes(later((s, p) => {
      jihadPut(s, null)
      s.players.forEach(q => {
        q.persistentData.putInt('jihad_day', 0)
        q.persistentData.putInt('jihad_offer', 0)
        let g = actSieges[String(q.uuid)]
        if (g && g.key.indexOf('jihad_') == 0) actSiegeEnd(s, String(q.uuid), 'away')
      })
      p.tell(TR('jihad.reset').color('gray'))
    }))))
})
