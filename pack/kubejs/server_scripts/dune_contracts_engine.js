// Trade contracts, rules only (game side: dune_contracts.js, test: tools/test_contracts.js).
// A contract is a client, goods or copies of a plan, one rule that changes how it is played, and a reward.
// The record of a player: { job, day, done: [ids of today], paid, debt, frag, owed: { item: count }, total }.
// The goods are taken at loading and written in the record: nothing to lose or to copy in the bag.

// cap: solari the contracts pay a player in one day. debt: that money, taken back out of the next profits of the
// trade counter (ctDock), so that trade and contracts together never pay more than the counter alone did.
// debtDays: a price of the counter is whole again after five days, so no older money is asked back.
const CT = { cap: 148, debtDays: 5, board: 4, cracks: 3, fragDays: 3, rep: 4, rivalRep: 4, colourRep: 3, bribe: 0.3, broker: 'arrakis_port', fee: { 'minecraft:paper': 8, 'minecraft:ink_sac': 1 } }
const CT_RULES = ['fragile', 'customs', 'blood', 'deadline', 'colours', 'handmade', 'rivals', 'split', 'launder']
// the House that remembers the deal, null for the Guild and the CHOAM
const CT_CLIENTS = { atreides: 'atreides', harkonnen: 'harkonnen', corrino: 'corrino', fremen: 'fremen',
  smugglers: 'smugglers', bene_gesserit: 'bene_gesserit', guild: null, choam: null }
// Where a client waits: the terminal of a spaceport (port), or a kind of place (tag of data/dune/tags/worldgen/structure)
const CT_TO = {
  arrakis_port: { world: 'arrakis', port: true }, kaitain_port: { world: 'kaitain', port: true },
  giedi_port: { world: 'giedi', port: true }, salusa_port: { world: 'salusa', port: true },
  sietch: { world: 'arrakis', tag: 'sietch' }, station: { world: 'arrakis', tag: 'ecological_station' },
  caladan_town: { world: 'caladan', tag: 'caladan_places' }, giedi_town: { world: 'giedi', tag: 'giedi_places' },
  salusa_town: { world: 'salusa', tag: 'salusa_places' }, kaitain_town: { world: 'kaitain', tag: 'kaitain_places' },
  wallach_town: { world: 'wallach', tag: 'wallach_places' }
}
// pay: solari. frag: a plan fragment, pay only when the team knows every plan. rep: standing with the client.
// lots: one for most, three for 'split'. buyers: the two who want the same goods in 'rivals'.
const ctOne = (id, rule, client, to, goods, reward) => Object.assign({ id: id, rule: rule, client: client, lots: [{ to: to, goods: goods }] }, reward)
const CT_JOBS = [
  ctOne('globes', 'fragile', 'smugglers', 'salusa_town', [['dune:glowglobe', 6]], { pay: 96 }),
  ctOne('honey', 'fragile', 'bene_gesserit', 'wallach_town', [['minecraft:honey_bottle', 8]], { rep: true }),
  ctOne('snoopers', 'fragile', 'guild', 'kaitain_port', [['dune:snooper', 2]], { frag: true, pay: 90 }),

  ctOne('spice', 'customs', 'smugglers', 'giedi_town', [['dunemm:spice', 32]], { pay: 78 }),
  ctOne('sapho', 'customs', 'choam', 'salusa_town', [['dune:sapho', 8]], { pay: 100 }),
  ctOne('teeth', 'customs', 'smugglers', 'caladan_town', [['dunemm:wormteeth', 2]], { pay: 136 }),

  ctOne('water', 'blood', 'fremen', 'sietch', [['dune:literjon', 6]], { rep: true }),
  ctOne('antidote', 'blood', 'bene_gesserit', 'salusa_town', [['dune:antidote', 4]], { pay: 80 }),
  ctOne('gears', 'blood', 'guild', 'caladan_town', [['create:precision_mechanism', 3]], { frag: true, pay: 120 }),

  ctOne('traps', 'deadline', 'choam', 'station', [['dune:windtrap', 4]], { pay: 130 }),
  ctOne('blocks', 'deadline', 'guild', 'kaitain_port', [['dunemm:spice_block', 6]], { pay: 130 }),
  ctOne('loader', 'deadline', 'atreides', 'caladan_town', [['dune:schematic_quickfiring', 1]], { pay: 110 }),

  ctOne('sheets', 'colours', 'harkonnen', 'giedi_town', [['dune:plasteel_sheet', 16]], { frag: true, pay: 64 }),
  ctOne('tents', 'colours', 'atreides', 'caladan_town', [['dune:stilltent', 2]], { pay: 90 }),
  ctOne('manta', 'colours', 'corrino', 'kaitain_town', [['dune:schematic_manta', 1]], { pay: 120 }),
  ctOne('rings', 'colours', 'fremen', 'sietch', [['dune:water_ring', 6]], { pay: 70 }),

  ctOne('juice', 'handmade', 'bene_gesserit', 'wallach_town', [['dune:sapho', 3]], { rep: true }),
  ctOne('stilltent', 'handmade', 'fremen', 'sietch', [['dune:stilltent', 2]], { frag: true, pay: 90 }),
  ctOne('standard', 'handmade', 'atreides', 'caladan_town', [['dune:etendard_atreides', 1]], { pay: 90 }),

  { id: 'wind', rule: 'rivals', goods: [['dune:windtrap', 4]], buyers: [{ client: 'fremen', to: 'sietch', rep: true }, { client: 'harkonnen', to: 'giedi_town', pay: 140 }] },
  { id: 'movement', rule: 'rivals', goods: [['create:precision_mechanism', 3]], buyers: [{ client: 'atreides', to: 'caladan_town', rep: true }, { client: 'harkonnen', to: 'giedi_town', pay: 130 }] },
  { id: 'court', rule: 'rivals', goods: [['dune:snooper', 4]], buyers: [{ client: 'corrino', to: 'kaitain_town', pay: 140 }, { client: 'bene_gesserit', to: 'wallach_town', frag: true, pay: 80 }] },

  { id: 'market', rule: 'split', client: 'choam', pay: 140, lots: [{ to: 'caladan_town', goods: [['dune:glowglobe', 3]] },
    { to: 'giedi_town', goods: [['dune:windtrap', 2]] }, { to: 'wallach_town', goods: [['minecraft:honey_bottle', 4]] }] },
  { id: 'remedies', rule: 'split', client: 'guild', frag: true, pay: 110, lots: [{ to: 'kaitain_port', goods: [['dune:antidote', 2]] },
    { to: 'salusa_port', goods: [['dune:sapho', 3]] }, { to: 'sietch', goods: [['dune:literjon', 4]] }] },
  { id: 'free', rule: 'split', client: 'smugglers', pay: 100, lots: [{ to: 'salusa_town', goods: [['dune:sapho', 4]] },
    { to: 'station', goods: [['dune:water_ring', 4]] }, { to: 'giedi_port', goods: [['dune:glowglobe', 2]] }] },

  ctOne('ivory', 'launder', 'smugglers', 'kaitain_town', [['dunemm:wormteeth', 2]], { pay: 140 }),
  ctOne('cakes', 'launder', 'choam', 'salusa_town', [['dunemm:spice_block', 6]], { pay: 130 }),
  ctOne('interface', 'launder', 'corrino', 'kaitain_town', [['dune:schematic_interface', 1]], { pay: 120 })
]
const ctJob = id => CT_JOBS.filter(j => j.id == id)[0] || null
const ctLots = j => j.rule == 'rivals' ? j.buyers.map(b => ({ to: b.to, goods: j.goods })) : j.lots
// What has to be loaded: every lot together, one load only for two rivals
function ctGoods(j) {
  const sum = {}
  ;(j.rule == 'rivals' ? [{ goods: j.goods }] : j.lots).forEach(l => l.goods.forEach(g => { sum[g[0]] = (sum[g[0]] || 0) + g[1] }))
  return sum
}
const ctMoney = j => j.rule == 'rivals' ? Math.max.apply(null, j.buyers.map(b => b.pay || 0)) : j.pay || 0
// A load is made on a world where nobody waits for it: the Guild carries it, the rule comes with it
const ctLoadWorld = (j, world) => !ctLots(j).some(l => CT_TO[l.to].world == world)

const ctNew = () => ({ job: null, day: -1, done: [], paid: 0, debt: 0, frag: -1000, owed: {}, total: 0 })
function ctRepair(o) {
  const n = ctNew()
  if (!o || typeof o != 'object') return n
  Object.keys(n).forEach(k => { if (o[k] !== undefined && o[k] !== null) n[k] = o[k] })
  if (n.job && !ctJob(n.job.id)) {   // a job taken out of the list by an update: the load goes back
    ctReturn(n, n.job.load || {}, 1)
    n.job = null
  }
  return n
}
function ctDay(o, day) { if (o.day != day) { o.day = day; o.done = []; o.paid = 0 } }
function ctReturn(o, load, share) {
  Object.keys(load).forEach(id => {
    let n = Math.floor(load[id] * share)
    if (n > 0) o.owed[id] = (o.owed[id] || 0) + n
  })
}

// ctx of the board: { foes: Houses at war with the player's, plans: plans his team knows, missing: plans it still lacks }
function ctEligible(o, j, day, ctx) {
  ctDay(o, day)
  if (o.done.indexOf(j.id) >= 0) return false
  if (j.rule == 'colours' && ctx.foes.indexOf(CT_CLIENTS[j.client]) < 0) return false
  if (Object.keys(ctGoods(j)).some(id => id.indexOf('dune:schematic_') == 0 && ctx.plans.indexOf(id.slice(15)) < 0)) return false
  return !(j.frag && ctx.missing && day - o.frag < CT.fragDays && day >= o.frag)
}
function ctHash(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = ((h ^ text.codePointAt(i)) * 16777619) >>> 0
  h = ((h ^ (h >>> 15)) * 2246822507) >>> 0
  return (h ^ (h >>> 13)) >>> 0
}
// The offers of the day: the same all day for a player, no two with the same rule
function ctBoard(o, uuid, day, ctx) {
  const list = CT_JOBS.filter(j => ctEligible(o, j, day, ctx) === true)
  list.sort((a, b) => ctHash(uuid + ':' + day + ':' + a.id) - ctHash(uuid + ':' + day + ':' + b.id))
  const out = [], rules = []
  list.forEach(j => { if (out.length < CT.board && rules.indexOf(j.rule) < 0) { out.push(j.id); rules.push(j.rule) } })
  return out
}

// Why it cannot be taken: 'busy', 'offer', 'cap' or null. crafted: the player's count of each good ever crafted.
function ctAcceptNo(o, id, day, board) {
  ctDay(o, day)
  if (o.job) return 'busy'
  if (board.indexOf(id) < 0) return 'offer'
  return o.paid + ctMoney(ctJob(id)) > CT.cap ? 'cap' : null
}
function ctAccept(o, id, day, crafted) {
  ctDay(o, day)
  o.job = { id: id, stage: 'taken', load: {}, lots: [], cracks: 0, hit: 0, due: 0, washed: false, base: crafted || {} }
  o.done.push(id)
}
// ctx: { world: of the spaceport where he stands or null, have: {item: count}, crafted: {item: count}, armed, warDay }
function ctLoadNo(o, ctx) {
  if (!o.job) return 'none'
  if (o.job.stage != 'taken') return 'loaded'
  const j = ctJob(o.job.id), goods = ctGoods(j), ids = Object.keys(goods)
  if (!ctx.world) return 'port'
  if (!ctLoadWorld(j, ctx.world)) return 'near'
  if (ids.some(id => (ctx.have[id] || 0) < goods[id])) return 'goods'
  if (j.rule == 'handmade' && ids.some(id => (ctx.crafted[id] || 0) - (o.job.base[id] || 0) < goods[id])) return 'handmade'
  return j.rule == 'customs' && ctx.armed ? 'armed' : null
}
// Returns the goods to take from the player
function ctLoad(o, ctx) {
  const j = ctJob(o.job.id)
  o.job.stage = 'loaded'
  o.job.load = ctGoods(j)
  o.job.lots = ctLots(j).map((l, i) => i)
  o.job.due = j.rule == 'deadline' ? ctx.warDay + 1 : 0
  return o.job.load
}

// The contract ends badly: half of the load comes back
function ctFail(o, why) {
  ctReturn(o, o.job.load, 0.5)
  o.job = null
  return why
}
const ctLoaded = (o, rule) => !!o.job && o.job.stage == 'loaded' && (!rule || ctJob(o.job.id).rule == rule)
// A blow or a fall: null when nothing happens to the load, 'crack' or 'broken'
function ctHurt(o, tick) {
  if (!ctLoaded(o, 'fragile') || (tick >= o.job.hit && tick - o.job.hit < 40)) return null
  o.job.hit = tick
  return ++o.job.cracks >= CT.cracks ? ctFail(o, 'broken') : 'crack'
}
const ctKill = o => ctLoaded(o, 'blood') ? ctFail(o, 'blood') : null
const ctDeath = o => ctLoaded(o) ? ctFail(o, 'dead') : null
function ctLate(o, warDay) {
  if (!ctLoaded(o, 'deadline')) return null
  o.job.due = Math.min(o.job.due, warDay + 1) // a new cycle counts the days of the war from 0 again
  return warDay > o.job.due ? ctFail(o, 'late') : null
}
// Given up: everything still on board comes back, the offer is gone for the day
function ctAbandon(o) {
  if (!o.job) return false
  ctReturn(o, o.job.load, 1)
  o.job = null
  return true
}

// ctx: { here: keys of CT_TO where he stands, have: {item: count} }
function ctLaunderNo(o, ctx) {
  if (!ctLoaded(o, 'launder')) return 'none'
  if (o.job.washed) return 'washed'
  if (ctx.here.indexOf(CT.broker) < 0) return 'broker'
  return Object.keys(CT.fee).some(id => (ctx.have[id] || 0) < CT.fee[id]) ? 'fee' : null
}
function ctLaunder(o) { o.job.washed = true; return CT.fee }

// The lot that can be handed over here, or -1
function ctLotHere(o, here) {
  const lots = ctLots(ctJob(o.job.id))
  const found = o.job.lots.filter(i => here.indexOf(lots[i].to) >= 0)
  return found.length ? found[0] : -1
}
// ctx: { here, warDay, armed, colours, bribe }
function ctDeliverNo(o, ctx) {
  if (!o.job) return 'none'
  if (o.job.stage != 'loaded') return 'load'
  const rule = ctJob(o.job.id).rule
  if (rule == 'deadline' && ctx.warDay > o.job.due) return 'late'
  if (ctLotHere(o, ctx.here) < 0) return 'place'
  if (rule == 'customs' && ctx.armed && !ctx.bribe) return 'armed'
  if (rule == 'colours' && ctx.colours) return 'colours'
  return rule == 'launder' && !o.job.washed ? 'dirty' : null
}
// Returns { done, pay, frag, rep: { House: points } }. missing: the team still lacks a plan. house: the player's.
function ctDeliver(o, ctx, day, missing, house) {
  ctDay(o, day)
  const j = ctJob(o.job.id), i = ctLotHere(o, ctx.here), lot = ctLots(j)[i]
  const out = { done: false, pay: 0, frag: false, rep: {} }
  if (j.rule == 'split') {
    lot.goods.forEach(g => { o.job.load[g[0]] -= g[1] })
    o.job.lots = o.job.lots.filter(n => n != i)
    if (o.job.lots.length) return out
  }
  const deal = j.rule == 'rivals' ? j.buyers[i] : j, client = CT_CLIENTS[deal.client]
  out.done = true
  out.frag = !!deal.frag && missing
  if (!out.frag && deal.pay) {
    let pay = deal.pay
    if (j.rule == 'customs' && ctx.armed) pay -= Math.round(pay * CT.bribe)
    out.pay = Math.max(0, Math.min(pay, CT.cap - o.paid))
    o.paid += out.pay
    o.debt = Math.min(o.debt + out.pay, CT.cap * CT.debtDays)
  }
  if (out.frag) o.frag = day
  if (deal.rep && client) out.rep[client] = CT.rep
  if (j.rule == 'rivals') {
    let other = CT_CLIENTS[j.buyers[1 - i].client]
    if (other) out.rep[other] = -CT.rivalRep
  }
  if (j.rule == 'colours' && house && house != client) out.rep[house] = (out.rep[house] || 0) - CT.colourRep
  o.total++
  o.job = null
  return out
}
// Called by the trade counter on a sale: how much of the profit the CHOAM keeps against contract money
function ctDock(o, profit) {
  const n = Math.max(0, Math.min(o.debt, Math.floor(profit)))
  o.debt -= n
  return n
}
