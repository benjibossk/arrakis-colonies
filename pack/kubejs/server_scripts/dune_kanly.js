// Kanly, the war of assassins between the three Great Houses. A sworn player declares it at an officer of their own House
// (sneak + right-click, empty hand). For three days the soldiers of both Houses are lawful targets for both: a captain
// counts three, a soldier one, and the blood price is paid once per player. Anyone else is not: striking a civilian
// during a kanly costs a fine, the Imperium's goodwill and the right to the blood price.
const KANLY = { fee: 40, days: 3, goal: 5, captain: 3, price: 80, rep: 4, aim: 3, fine: 40,
  officers: { atreides: 'atreides_officer', harkonnen: 'harkonnen_officer', corrino: 'sardaukar_bashar' },
  civilians: ['minecolonies:citizen', 'minecolonies:visitor', 'minecraft:villager', 'minecraft:wandering_trader'],
  peoples: ['atreides', 'harkonnen', 'corrino', 'fremen', 'smugglers', 'bene_gesserit'] }

const kanlyDay = s => Math.floor(Number(s.overworld().time) / 24000) + 1
const kanlyRead = s => JSON.parse(String(s.persistentData.getString('dune_kanly') || '') || '[]')
const kanlyWrite = (s, list) => s.persistentData.putString('dune_kanly', JSON.stringify(list))
// the running kanly in which a House is engaged, on either side
const kanlyOf = (s, house) => kanlyRead(s).find(k => k.until > kanlyDay(s) && (k.from == house || k.to == house))
const kanlyId = k => k.from + ':' + k.until

// Keeps the player's tally for this kanly only
function kanlyData(p, k) {
  const d = p.persistentData
  if (String(d.getString('kanly_id')) != kanlyId(k)) {
    d.putString('kanly_id', kanlyId(k))
    d.putInt('kanly_score', 0)
    d.putBoolean('kanly_paid', false)
  }
  return d
}

ServerEvents.tick(event => {
  const s = event.server
  if (s.tickCount % 200 != 80) return
  const list = kanlyRead(s), day = kanlyDay(s)
  const left = list.filter(k => k.until > day)
  if (left.length == list.length) return
  kanlyWrite(s, left)
  list.filter(k => k.until <= day).forEach(k => s.players.forEach(p => p.tell(TR('kanly.over', warHouse(k.from), warHouse(k.to)).color('gray'))))
})

// House whose soldier this is; '' when it is nobody's soldier
function kanlyHouse(ent) {
  if (ent.isPlayer()) return getFaction(ent)
  const id = String(ent.type)
  if (HARKONNEN.includes(id) && pillardMaison(ent)) return pillardMaison(ent)
  if (ent.tags.contains('dune_camp')) return duneCampOf(ent)
  if (ent.tags.contains('atreides_g')) return 'atreides'
  if (ent.tags.contains('carthag_g')) return 'harkonnen'
  if (ent.tags.contains('dune_store')) return ''
  if (HARKONNEN.includes(id)) return 'harkonnen'
  return SARDAUKAR.includes(id) ? 'corrino' : ''
}
function kanlyCivilian(ent) {
  if (ent.isPlayer()) return false
  const id = String(ent.type)
  if (FREMEN_PATROL.includes(id) || BRIGANDS.includes(id)) return false
  return KANLY.civilians.indexOf(id) >= 0 || KANLY.peoples.some(f => ent.tags.contains(f))
}

function kanlyFoul(p, k) {
  const d = kanlyData(p, k)
  d.putInt('kanly_score', 0)
  d.putBoolean('kanly_paid', true)
  const fine = Math.min(KANLY.fine, dvCount(p, 'dune:solari'))
  if (fine > 0) dvTake(p, 'dune:solari', fine, 'kanly')
  addRep(p, -10, 'kanly_foul', 'corrino')
  p.tell(TR('kanly.foul', String(fine)).color('red'))
}

function kanlyStrike(p, k, enemy, points) {
  const d = kanlyData(p, k)
  if (d.getBoolean('kanly_paid')) return
  const n = Math.min(KANLY.goal, d.getInt('kanly_score') + points)
  d.putInt('kanly_score', n)
  if (n < KANLY.goal) { p.tell(TR('kanly.score', String(n), String(KANLY.goal)).color('gold')); return }
  d.putBoolean('kanly_paid', true)
  const war = warGet(p.server)
  warAim(war, enemy, -KANLY.aim)
  leadNote(war, 'kanly', enemy, getFaction(p))
  warPut(p.server, war)
  p.give(Item.of('dune:solari', KANLY.price))
  ledNote(p, 'kanly', KANLY.price)
  addRep(p, KANLY.rep, 'kanly', getFaction(p))
  p.server.players.forEach(x => x.tell(TR('kanly.blood', String(p.username), warHouse(enemy)).color('gold')))
  p.tell(TR('kanly.price', String(KANLY.price)).color('green'))
}

EntityEvents.death(e => {
  const p = e.source.player, ent = e.entity
  if (!p || !e.server || ent == p) return
  const mine = getFaction(p)
  if (!KANLY.officers[mine]) return
  const k = kanlyOf(e.server, mine)
  if (!k) return
  const enemy = k.from == mine ? k.to : k.from, house = kanlyHouse(ent)
  if (house == enemy) kanlyStrike(p, k, enemy, ent.isPlayer() || ent.tags.contains('dune_capitaine') ? KANLY.captain : 1)
  else if (house == '' && kanlyCivilian(ent)) kanlyFoul(p, k)
})

function kanlyMenu(s, p) {
  const mine = getFaction(p), k = kanlyOf(s, mine)
  const line = o => dvTellraw(s, p, [o])
  if (k) {
    let d = kanlyData(p, k)
    let enemy = k.from == mine ? k.to : k.from
    line(Object.assign(TO('kanly.running', warHouseO(enemy), String(k.until)), { color: 'gold' }))
    line(Object.assign(d.getBoolean('kanly_paid') ? TO('kanly.done') : TO('kanly.score', String(d.getInt('kanly_score')), String(KANLY.goal)), { color: 'gray' }))
    line(Object.assign(TO('kanly.rules'), { color: 'gray' }))
    return
  }
  line(Object.assign(TO('kanly.offer', String(KANLY.fee), String(KANLY.days)), { color: 'gray' }))
  let row = []
  Object.keys(KANLY.officers).filter(h => h != mine && !kanlyOf(s, h)).forEach(h => {
    row.push(Object.assign(TO('kanly.declare', TO('house.' + h)), { color: WAR_TONES[h], clickEvent: { action: 'run_command', value: `/dune_kanly declare ${h}` } }), ' ')
  })
  if (row.length == 0) line(Object.assign(TO('kanly.busy'), { color: 'red' }))
  else dvTellraw(s, p, row)
}

function kanlyDeclare(s, p, house) {
  const mine = getFaction(p)
  if (!KANLY.officers[mine] || !KANLY.officers[house] || house == mine) return
  if (!p.isCreative() && !smugNear(p, KANLY.officers[mine])) { p.tell(TR('kanly.far').color('red')); return }
  if (kanlyOf(s, mine) || kanlyOf(s, house)) { p.tell(TR('kanly.busy').color('red')); return }
  if (dvCount(p, 'dune:solari') < KANLY.fee) { p.tell(TR('kanly.poor', String(KANLY.fee)).color('red')); return }
  dvTake(p, 'dune:solari', KANLY.fee, 'kanly')
  const list = kanlyRead(s).filter(k => k.until > kanlyDay(s))
  list.push({ from: mine, to: house, until: kanlyDay(s) + KANLY.days })
  kanlyWrite(s, list)
  s.players.forEach(x => x.tell(TR('kanly.declared', warHouse(mine), warHouse(house), String(KANLY.days)).color('gold')))
}

ItemEvents.entityInteracted(e => {
  const p = e.player
  if (!p || !e.server || String(e.target.type) !== 'easy_npc:humanoid' || String(e.hand) !== 'MAIN_HAND') return
  const officer = KANLY.officers[getFaction(p)]
  if (!officer || !e.target.tags.contains('dune_npc_' + officer) || !p.mainHandItem.isEmpty()) return
  if (p.isCrouching()) { e.server.scheduleInTicks(1, () => kanlyMenu(e.server, p)); return e.cancel() }
  const day = kanlyDay(e.server)
  if (p.persistentData.getInt('kanly_told') == day) return
  p.persistentData.putInt('kanly_told', day)
  p.tell(TR('kanly.hint').color('gray'))
})

ServerEvents.commandRegistry(e => {
  const C = e.commands, A = e.arguments
  const cmd = C.literal('dune_kanly')
  cmd.then(C.literal('declare').then(C.argument('house', A.STRING.create(e)).executes(c => {
    const p = c.source.player, s = c.source.server
    if (!p) return 0
    let house = String(A.STRING.getResult(c, 'house'))
    s.scheduleInTicks(1, () => kanlyDeclare(s, p, house))
    return 1
  })))
  e.register(cmd)
})
