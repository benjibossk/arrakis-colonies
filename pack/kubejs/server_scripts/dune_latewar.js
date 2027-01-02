// The late war, in game (rules: dune_latewar_engine.js). /dune_stones at the port of Wallach IX or of Kaitain.
// Nothing here gives or takes a block, and nothing is saved but the purses: the soldiers and the settlers are a view,
// called while a player is near and never loaded back from disk, so none can be doubled.

const ltwMem = { summoning: false, tanked: false, step: {}, told: {}, live: {} }

function ltwTankedNow(s) {
  const era = eraLoad(s).era
  return ltwTankEra(era) && ltwTanked(era, exodusRead(s).saved, opsLoad(s).done)
}
// The price of spice at the caravans. Without a server: the last one seen (the market lines have only the war)
const ltwPrice = (state, server) => ltwSpice(WAR_PRICES[state], server ? ltwTankedNow(server) : ltwMem.tanked)
function ltwSplitNow(s) {
  const st = eraLoad(s)
  return ltwSplit(st.era, st.era == 6 ? eraSince(st, eraFacts(opsLoad(s).done, st.tally), 'orders_split') : 0)
}

// ---------- soostones ----------
const ltwDay = s => Math.floor(Number(s.overworld().time) / 24000)
const ltwRead = s => ltwBook(String(s.persistentData.getString('dune_ltw') || ''), eraLoad(s).cycle)
const ltwWrite = (s, b) => s.persistentData.putString('dune_ltw', JSON.stringify(b))
const ltwShort = item => item.split(':')[1]
const ltwName = item => TR('ltw.item.' + ltwShort(item))
const ltwLabel = item => TO('ltw.item.' + ltwShort(item)) // inside a button

// the state whose port the player stands at, or null with the reason told
function ltwCounter(s, p) {
  if (!ltwSplitNow(s)) { p.tell(TR('ltw.stones.closed').color('gray')); return null }
  const planet = dvAtTerminal(s, p, 6), state = planet ? ltwStateOf(planet) : null
  if (!state) p.tell(TR('ltw.stones.port').color('gray'))
  return state
}
function ltwBoard(s, p) {
  const state = ltwCounter(s, p)
  if (!state) return
  const b = ltwRead(s), id = String(p.uuid), deals = LTW_STATES[state]
  p.tell(TR('ltw.stones.title', String(ltwPurse(b, id)), String(ltwEarned(b, id, ltwDay(s))), String(LTW_DAY)).color('gold'))
  p.tell(TR('ltw.stones.' + state).color('gray'))
  Object.keys(deals.pays).forEach(item => dvTellraw(s, p, [dvButton('ltw.stones.pay', 'green', '/dune_stones sell ' + ltwShort(item),
    String(deals.pays[item][0]), ltwLabel(item), String(deals.pays[item][1]))]))
  Object.keys(deals.asks).forEach(item => dvTellraw(s, p, [dvButton('ltw.stones.ask', 'aqua', '/dune_stones buy ' + ltwShort(item),
    String(deals.asks[item][0]), ltwLabel(item), String(deals.asks[item][1]))]))
}
function ltwHandIn(s, p, item) {
  const state = ltwCounter(s, p)
  if (!state) return
  const deal = LTW_STATES[state].pays[item]
  if (!deal) return
  const b = ltwRead(s), id = String(p.uuid), day = ltwDay(s), held = Math.floor(dvCount(p, item) / deal[0])
  if (!held) { p.tell(TR('ltw.stones.none', String(deal[0]), ltwName(item)).color('gray')); return }
  const lots = ltwSell(b, id, state, item, 1, day)
  if (!lots) { p.tell(TR('ltw.stones.full').color('yellow')); return }
  dvTake(p, item, lots * deal[0], 'latewar')
  ltwWrite(s, b)
  p.tell(TR('ltw.stones.sold', String(lots * deal[1]), String(ltwPurse(b, id))).color('green'))
}
function ltwTake(s, p, item) {
  const state = ltwCounter(s, p)
  if (!state) return
  const deal = LTW_STATES[state].asks[item]
  if (!deal) return
  const b = ltwRead(s), id = String(p.uuid)
  if (!ltwBuy(b, id, state, item)) { p.tell(TR('ltw.stones.poor', String(deal[1]), String(ltwPurse(b, id))).color('yellow')); return }
  ltwWrite(s, b)
  p.give(Item.of(item, deal[0]))
  ledItem(p, item, deal[0], 'latewar')
  p.tell(TR('ltw.stones.bought', String(deal[0]), ltwName(item), String(ltwPurse(b, id))).color('green'))
}

ServerEvents.commandRegistry(e => {
  const C = e.commands
  // a command that writes to the chat from a command waits one tick
  const later = act => ctx => {
    const p = ctx.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => act(p.server, p))
    return 1
  }
  const sell = C.literal('sell'), buy = C.literal('buy'), sold = {}, bought = {}
  Object.keys(LTW_STATES).forEach(k => {
    Object.keys(LTW_STATES[k].pays).forEach(item => { sold[item] = true })
    Object.keys(LTW_STATES[k].asks).forEach(item => { bought[item] = true })
  })
  Object.keys(sold).forEach(item => { sell.then(C.literal(ltwShort(item)).executes(later((s, p) => ltwHandIn(s, p, item)))) })
  Object.keys(bought).forEach(item => { buy.then(C.literal(ltwShort(item)).executes(later((s, p) => ltwTake(s, p, item)))) })
  e.register(C.literal('dune_stones').executes(later((s, p) => ltwBoard(s, p))).then(sell).then(buy))
})

// ---------- patrols and settlers ----------
// One group of ours in a dimension: exactly as many as ltwCount says, walking the ring round `middle`
function ltwGroup(s, dim, key, middle, troops, ring, on, second) {
  if (!joueurs(s).some(p => String(p.level.dimension) == dim)) return // nothing of this dimension is loaded for us
  const level = s.getLevel(dim), tag = 'ltw_' + key
  const near = on && middle ? joueurs(s).filter(p => p.isAlive() && String(p.level.dimension) == dim &&
    Math.hypot(p.x - middle.x, p.z - middle.z) <= LTW_NEAR).length : 0
  const want = ltwCount(near), have = []
  // Nobody to call and nobody of ours standing: do not read every entity of the planet each second.
  // After a restart nobody stands: the ones on disk are refused below
  if (!want && !ltwMem.live[key]) return
  level.getEntities().forEach(en => {
    if (!en.getTags().contains(tag) || !en.isAlive()) return
    if (have.length < want) have.push(en); else en.discard()
  })
  ltwMem.live[key] = want > 0
  const walk = Math.floor(second / LTW_WALK), moved = ltwMem.step[key] != walk
  ltwMem.step[key] = walk
  for (let i = 0; i < want; i++) {
    let to = ltwPost(middle, i, want, second, ring)
    if (!opsLoaded(s, { dim: dim, x: to.x, z: to.z })) continue
    let y = opsHigh(s, { dim: dim }, to.x, to.z)
    if (i < have.length) {
      if (moved) opsCmd(s, dim, `data merge entity ${have[i].uuid} {DunePost:[I;${to.x},${y},${to.z}]}`)
      continue
    }
    let who = troops[i % troops.length]
    ltwMem.summoning = true
    try {
      opsCmd(s, dim, `summon dune_creatures:${who.kind} ${to.x + 0.5} ${y} ${to.z + 0.5} {Tags:["ltw","${tag}"],DuneSide:"ours",DuneOrder:"hold",` +
        `DunePost:[I;${to.x},${y},${to.z}],PersistenceRequired:1b,Invulnerable:1b,HandDropChances:[0.0f,0.0f],ArmorDropChances:[0.0f,0.0f,0.0f,0.0f],` +
        `CustomName:'{"translate":"dune.ltw.name.${key}","insertion":"dune:errants/${who.job}"}'}`)
    } finally { ltwMem.summoning = false }
  }
}
// Never back from disk: one saved with its chunk is refused, and called again if somebody is there
Array.from(['atreides_trooper', 'harkonnen_trooper', 'harkonnen_overseer', 'smuggler_trooper']).forEach(kind => {
  EntityEvents.spawned('dune_creatures:' + kind, e => {
    if (!ltwMem.summoning && e.entity.getTags().contains('ltw')) e.cancel()
  })
})

function ltwSecond(s) {
  const second = Math.floor(s.tickCount / 20), era = eraLoad(s).era
  ltwMem.tanked = ltwTankedNow(s)
  if (!joueurs(s).length || (era != 6 && !Object.keys(ltwMem.live).some(k => ltwMem.live[k]))) return
  const split = ltwSplitNow(s), saved = era == 6 ? exodusRead(s).saved : null
  Object.keys(LTW_STATES).forEach(key => {
    const planet = LTW_STATES[key].planet, port = dvStored(s, planet), dim = DV_PLANETS[planet].dim
    ltwGroup(s, dim, key, port, LTW_PATROLS[key], LTW_RING, split, second)
    if (split && port) joueurs(s).forEach(p => {
      if (ltwMem.told[String(p.uuid)] || String(p.level.dimension) != dim || Math.hypot(p.x - port.x, p.z - port.z) > LTW_NEAR) return
      ltwMem.told[String(p.uuid)] = true
      dvTellraw(s, p, [TO('ltw.stones.hint'), ' ', dvButton('ltw.stones.open', 'gold', '/dune_stones')])
    })
  })
  const site = saved && saved.indexOf('families') >= 0 ? dryRead(s).site : null
  ltwGroup(s, DRY_DIM, 'settler', site, LTW_SETTLERS, 14, !!site, second)
}

ServerEvents.tick(e => {
  if (e.server.tickCount % 20 == 13) ltwSecond(e.server)
})
