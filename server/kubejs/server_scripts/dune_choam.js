// CHOAM shares and Landsraad votes, at the counter of any CHOAM factor (sneak + right-click).
// Shares pay a daily dividend that follows the spice fields held by the holder's House in the war.
// The ballot is open all day; at dawn the leading motion passes, one measure at a time:
// an embargo (dearer caravans and half dividends for that House) or a sanction (its war effort set back, once).
const CHOAM = { price: 100, resale: 70, max: 10, fee: 10, days: 3, dearer: 1.25, sanction: 8,
  types: ['embargo', 'sanction'], houses: ['atreides', 'harkonnen', 'corrino', 'fremen', 'smugglers'] }

// The buggy in the colours of CHOAM, sold to whoever holds every share. Made by hand a buggy costs about 80 solari of parts
// (five plasteel sheets at 20 for three, a precision mechanism at 43 in a contract, chest and iron): twice that here,
// since it skips the workshop. The number is the CHOAM look (Houses.java of dune_vehicles); without the mark of the
// recipe the buggy never takes the House of its owner.
const CHOAM_BUGGY = { item: 'dune_vehicles:buggy[minecraft:custom_model_data=6]', price: 160 }

const choamDay = s => Math.floor(Number(s.overworld().time) / 24000) + 1
const choamRead = s => JSON.parse(String(s.persistentData.getString('dune_choam') || '') || '{"day":0,"votes":{}}')
const choamWrite = (s, st) => s.persistentData.putString('dune_choam', JSON.stringify(st))

// State of the day: closes yesterday's ballot and lifts the measure that has run its time.
function choamState(s) {
  const st = choamRead(s), day = choamDay(s)
  if (st.day == day) return st
  if (st.law && st.law.until <= day) {
    s.players.forEach(p => p.tell(TR('choam.lifted', warHouse(st.law.house)).color('gray')))
    st.last = st.law.house
    delete st.law
  }
  const count = {}
  Object.keys(st.votes).forEach(u => { count[st.votes[u]] = (count[st.votes[u]] || 0) + 1 })
  const top = Math.max.apply(null, [0].concat(Object.keys(count).map(m => count[m])))
  const win = Object.keys(count).filter(m => count[m] == top)
  st.day = day
  st.votes = {}
  if (!st.law && win.length == 1) {
    let type = win[0].split(':')[0], house = win[0].split(':')[1]
    st.law = { type: type, house: house, until: day + CHOAM.days }
    choamWrite(s, st)
    if (type == 'sanction') {
      let war = warGet(s)
      war.pool[house] = Math.max(0, war.pool[house] - CHOAM.sanction)
      warAim(war, house, -CHOAM.sanction)
      warPut(s, war)
    }
    s.players.forEach(p => p.tell(TR('choam.passed_' + type, warHouse(house), String(CHOAM.days)).color('gold')))
  } else if (win.length > 1) s.players.forEach(p => p.tell(TR('choam.tie').color('gray')))
  choamWrite(s, st)
  return st
}

// used by housePrice (dune_houses.js)
function choamEmbargoed(s, house) {
  const law = choamRead(s).law
  return !!law && law.type == 'embargo' && law.house == house
}

// spice points of the lands held by a House
function choamSpice(s, house) {
  if (CHOAM.houses.indexOf(house) < 0) return 0
  return warLandsOf(warGet(s), house).reduce((sum, l) => sum + WAR_LANDS[l].spice, 0)
}
function choamDividend(s, p) {
  const f = getFaction(p)
  const gain = p.persistentData.getInt('choam_shares') * choamSpice(s, f) / 2
  const paid = Math.floor(choamEmbargoed(s, f) ? gain / 2 : gain)
  return paid - (typeof quotaTakes == 'function' ? quotaTakes(s, paid) : 0) // dune_quota.js
}

ServerEvents.tick(event => {
  const s = event.server
  if (s.tickCount % 200 != 40) return
  choamState(s)
  const day = choamDay(s)
  s.players.forEach(p => {
    const data = p.persistentData
    if (data.getInt('choam_shares') < 1 || data.getInt('choam_paid') == day) return
    data.putInt('choam_paid', day)
    const gain = choamDividend(s, p)
    if (gain < 1) return
    p.give(Item.of('dune:solari', gain))
    ledNote(p, 'choam', gain)
    p.tell(TR('choam.dividend', String(gain)).color('green'))
  })
})

function choamSays(p, text) {
  p.tell(Text.translate('entity.dune.npc_choam_factor').color('gold').append(Text.of(': ').color('gold')).append(text.color('gray')))
}

function choamMenu(s, p) {
  const st = choamState(s), f = getFaction(p)
  const line = (key, color, a, b) => dvTellraw(s, p, [Object.assign(b === undefined ? TO(key, a) : TO(key, a, b), { color: color })])
  line('choam.title', 'gold', String(p.persistentData.getInt('choam_shares')), String(CHOAM.max))
  line('choam.yield', 'gray', String(choamSpice(s, f)), String(choamDividend(s, p)))
  warMarketLines(warGet(s)).forEach(x => p.tell(x)) // dune_war.js
  dvTellraw(s, p, [warBoardButton()])
  dvTellraw(s, p, [dvButton('choam.buy', 'green', '/dune_choam buy', String(CHOAM.price)), ' ', dvButton('choam.sell', 'yellow', '/dune_choam sell', String(CHOAM.resale))]
    .concat(choamCanVote(st, p) ? [' ', dvButton('choam.vote', 'aqua', '/dune_choam ballot')] : []))
  dvTellraw(s, p, [dvButton('choam.buggy', 'gold', '/dune_choam buggy', String(CHOAM_BUGGY.price), String(CHOAM.max))])
  if (typeof tenderCounter == 'function') tenderCounter(s, p) // dune_tender.js
  if (typeof cmsCounter == 'function') cmsCounter(s, p) // dune_commission.js
  if (typeof flyCounter == 'function') flyCounter(s, p) // dune_trials.js
  if (typeof crsCounter == 'function') crsCounter(s, p) // dune_crossing.js
  if (typeof hntCounter == 'function') hntCounter(s, p) // dune_hunt.js
  if (typeof frtCounter == 'function') frtCounter(s, p) // dune_fort.js
  if (typeof psgCounter == 'function') psgCounter(s, p) // dune_presage.js
  if (typeof arbCounter == 'function') arbCounter(s, p) // dune_arbiter.js
  if (typeof dstCounter == 'function') dstCounter(s, p) // dune_distrans.js
  if (typeof chrCounter == 'function') chrCounter(s, p) // dune_charter.js
  if (typeof surCounter == 'function') surCounter(s, p) // dune_surplus.js
  if (st.law) { line('choam.law_' + st.law.type, 'red', warHouseO(st.law.house), String(st.law.until)); return }
  if (f == '') { line('choam.no_house', 'gray', ''); return }
  if (st.votes[String(p.uuid)]) { line('choam.voted', 'gray', ''); return }
}

function choamCanVote(st, p) { return !st.law && getFaction(p) != '' && !st.votes[String(p.uuid)] }

// The ballot has a window of its own: in the counter it hid the other buttons
function choamBallot(s, p) {
  const st = choamState(s), f = getFaction(p)
  if (!choamCanVote(st, p)) { choamSays(p, TR('choam.closed')); return }
  dvTellraw(s, p, [Object.assign(TO('choam.ballot', String(CHOAM.fee)), { color: 'aqua' })])
  CHOAM.types.forEach(type => {
    // each button says what it votes: dune-ui makes one window of the menu, a heading in front of a row is lost there
    let row = []
    CHOAM.houses.filter(h => h != f && h != st.last).forEach(h => {
      if (row.length) row.push(' ')
      row.push(Object.assign(TO('choam.pick', { translate: '%s %s', with: [TO('choam.row_' + type), TO('house.' + h)] }), { color: WAR_TONES[h], clickEvent: { action: 'run_command', value: `/dune_choam vote ${type} ${h}` } }))
    })
    dvTellraw(s, p, row)
  })
}

function choamBuy(s, p) {
  const data = p.persistentData, n = data.getInt('choam_shares')
  if (n >= CHOAM.max) { choamSays(p, TR('choam.full')); return }
  if (dvCount(p, 'dune:solari') < CHOAM.price) { choamSays(p, TR('choam.poor', String(CHOAM.price))); return }
  dvTake(p, 'dune:solari', CHOAM.price, 'choam')
  if (n == 0) data.putInt('choam_paid', choamDay(s))   // first dividend at the next dawn
  data.putInt('choam_shares', n + 1)
  choamSays(p, TR('choam.bought', String(n + 1)))
}

function choamSell(s, p) {
  const data = p.persistentData, n = data.getInt('choam_shares')
  if (n < 1) { choamSays(p, TR('choam.none')); return }
  data.putInt('choam_shares', n - 1)
  p.give(Item.of('dune:solari', CHOAM.resale))
  ledNote(p, 'choam', CHOAM.resale)
  choamSays(p, TR('choam.sold', String(n - 1)))
}

function choamBuggy(s, p) {
  if (p.persistentData.getInt('choam_shares') < CHOAM.max) { choamSays(p, TR('choam.buggy_shares', String(CHOAM.max))); return }
  if (dvCount(p, 'dune:solari') < CHOAM_BUGGY.price) { choamSays(p, TR('choam.poor', String(CHOAM_BUGGY.price))); return }
  if (p.inventory.getFreeSlot() < 0) { choamSays(p, TR('choam.buggy_room')); return }   // asked before the money is taken
  dvTake(p, 'dune:solari', CHOAM_BUGGY.price, 'choam')
  dvGive(s, p, CHOAM_BUGGY.item, 1, 'choam')
  choamSays(p, TR('choam.buggy_sold'))
}

function choamVote(s, p, type, house) {
  const st = choamState(s), f = getFaction(p), id = String(p.uuid)
  if (CHOAM.types.indexOf(type) < 0 || CHOAM.houses.indexOf(house) < 0) return
  if (f == '') { choamSays(p, TR('choam.no_house')); return }
  if (st.law || st.votes[id] || house == f || house == st.last) { choamSays(p, TR('choam.closed')); return }
  // a crate of Caladan given at the banquet pays the fee once (dune_freight.js)
  const free = p.persistentData.getInt('cld_vote') > 0
  if (!free && dvCount(p, 'dune:solari') < CHOAM.fee) { choamSays(p, TR('choam.poor', String(CHOAM.fee))); return }
  if (free) p.persistentData.putInt('cld_vote', 0)
  else dvTake(p, 'dune:solari', CHOAM.fee, 'choam')
  st.votes[id] = type + ':' + house
  choamWrite(s, st)
  choamSays(p, TR('choam.cast_' + type, warHouse(house)))
}

// Sneak opens the counter; a plain right-click keeps the factor's trading screen (and dune_livery.js takes the disc).
ItemEvents.entityInteracted(e => {
  const p = e.player
  if (!p || !e.server || String(e.target.type) !== 'easy_npc:humanoid' || !e.target.tags.contains('dune_npc_choam_factor')) return
  if (String(e.hand) !== 'MAIN_HAND' || String(p.mainHandItem.id) === 'dune:imperial_disc') return
  if (p.isCrouching()) { e.server.scheduleInTicks(1, () => choamMenu(e.server, p)); e.cancel() }
  const day = choamDay(e.server)
  if (p.persistentData.getInt('choam_told') == day) return
  p.persistentData.putInt('choam_told', day)
  p.tell(TR('choam.hint').color('gray'))
})

ServerEvents.commandRegistry(e => {
  const C = e.commands, A = e.arguments
  const act = fn => c => {
    const p = c.source.player, s = c.source.server
    s.scheduleInTicks(1, () => { if (p.isCreative() || smugNear(p, 'choam_factor')) fn(s, p, c); else p.tell(TR('choam.far').color('red')) })
    return 1
  }
  const cmd = C.literal('dune_choam')
  cmd.then(C.literal('buy').executes(act((s, p) => choamBuy(s, p))))
  cmd.then(C.literal('sell').executes(act((s, p) => choamSell(s, p))))
  cmd.then(C.literal('buggy').executes(act((s, p) => choamBuggy(s, p))))
  cmd.then(C.literal('ballot').executes(act((s, p) => choamBallot(s, p))))
  cmd.then(C.literal('vote').then(C.argument('type', A.STRING.create(e)).then(C.argument('house', A.STRING.create(e))
    .executes(act((s, p, c) => choamVote(s, p, String(A.STRING.getResult(c, 'type')), String(A.STRING.getResult(c, 'house'))))))))
  e.register(cmd)
})
