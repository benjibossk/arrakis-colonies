// priority: 1
// The desert campaign, rules only: no game call here, so tools/test_campaign.js plays whole campaigns without Minecraft.
// A campaign is a run of five to nine turns against one general (dune_campaign_general.js). Each turn is one order,
// fought with a system that already exists (front, Lands, raid, strongpoint, convoy); its result comes back here.
// It never writes st.own nor st.men: the map only changes through frontClose and landsSettle. In game: dune_campaign.js.

const CMP_LAST = 9            // the turn after which the war is over, one way or the other
const CMP_SOON = 5            // no victory before this turn
const CMP_MEN = 30, CMP_GROUND = 5, CMP_LOG = 12
const CMP_SUPPLY = 16         // supplies of the general with one player, one more for each other, up to eight
// Stocks are the goods of a front depot (FRONT_NEEDS): at the start, at most, and brought by each turn
const CMP_STOCK = { bread: [64, 160, 16], water: [16, 40, 4], powder: [16, 40, 4], sheet: [48, 144, 8] }
const CMP_RECRUITS = 2
const CMP_FRONT = ['attack', 'sabotage', 'ambush', 'hold', 'harvest', 'evacuate']
const CMP_OPS = CMP_FRONT.concat(['lands', 'raid', 'siege', 'convoy', 'rest', 'truce'])
// What a won operation takes from the general
const CMP_HURT = { attack: 3, sabotage: 3, ambush: 3, hold: 1, harvest: 0, evacuate: 0, lands: 4, raid: 4, siege: 3, convoy: 1 }
const CMP_ANSWERED = 3        // more, when the hold answers his strike
const CMP_PAY = { capital: 240, starved: 200, truce: 120 }
// The roads between the eight lands: from, to, length
const CMP_ROADS = [['arrakeen', 'imperial_basin', 1], ['arrakeen', 'carthag', 2], ['carthag', 'imperial_basin', 1],
  ['imperial_basin', 'funeral_plain', 2], ['funeral_plain', 'habbanya', 2], ['habbanya', 'southern_ergs', 2],
  ['southern_ergs', 'sietch_tabr', 1], ['sietch_tabr', 'funeral_plain', 2], ['polar_cap', 'arrakeen', 3],
  ['polar_cap', 'carthag', 3], ['imperial_basin', 'sietch_tabr', 3]]

// The dice of a campaign are kept in it: the same seed gives the same war
function cmpRnd(c) {
  c.seed = (c.seed * 48271) % 2147483647 || 1
  return c.seed / 2147483647
}

// The House that holds most lands among those this one can fight
function cmpFoe(st, house) {
  return warFoes(st, house).filter(h => h != 'bene_gesserit' && warLandsOf(st, h).length > 0)
    .sort((a, b) => warLandsOf(st, b).length - warLandsOf(st, a).length)[0] || ''
}

// n: players of the server. memory: what each general saw in earlier wars. '' when this House has nobody to fight
function cmpNew(st, house, seed, n, memory) {
  let foe = house == 'bene_gesserit' ? '' : cmpFoe(st, house)
  if (!foe) return null
  let c = { v: 1, house: house, foe: foe, seed: seed % 2147483647 || 1, turn: 1, state: 'plan', end: '', n: Math.max(1, n || 1),
    order: null, intel: {}, report: [], log: [], depots: {}, secured: {}, ground: CMP_GROUND, wins: 0, losses: 0, score: 0,
    force: { ready: CMP_MEN, hurt: 0 }, stock: {}, pick: { squads: 2, route: 'short' }, acted: {}, paid: {} }
  Object.keys(CMP_STOCK).forEach(k => { c.stock[k] = CMP_STOCK[k][0] })
  c.roads = CMP_ROADS.map(r => ({ a: r[0], b: r[1], len: r[2], risk: Math.round((0.03 + cmpRnd(c) * 0.04 * r[2]) * 100) / 100, cut: 0 }))
  let keys = Object.keys(CMP_GENERALS), name = keys[Math.floor(cmpRnd(c) * keys.length) % keys.length]
  c.gen = cmpGeneralNew(name, CMP_SUPPLY + Math.min(7, c.n - 1), (memory || {})[name])
  c.gen.next = cmpAnswer(c, st, c.n, () => cmpRnd(c))
  c.gen.last = c.gen.next.kind
  if (c.gen.next.kind == 'guard') c.gen.guard = c.gen.next.method
  return c
}

// Where our columns start: the first land of the House that it still holds, else its richest, else its home seat
function cmpBase(c, st) {
  let mine = warLandsOf(st, c.house)
  let home = mine.filter(l => WAR_LANDS[l].start == c.house)[0]
  if (home) return home
  if (mine.length) return mine.slice().sort((a, b) => WAR_LANDS[b].spice - WAR_LANDS[a].spice)[0]
  return Object.keys(WAR_LANDS).filter(l => WAR_LANDS[l].start == c.house)[0] || 'arrakeen'
}
// The land whose fall ends the war: the old seat of the foe if he holds it, else his richest
function cmpSeat(c, st) {
  let his = warLandsOf(st, c.foe)
  return his.filter(l => WAR_LANDS[l].start == c.foe).sort((a, b) => WAR_LANDS[b].wall - WAR_LANDS[a].wall)[0] ||
    his.slice().sort((a, b) => WAR_LANDS[b].spice - WAR_LANDS[a].spice)[0] || ''
}

// The road of a column: route 'short' counts the length, 'safe' the risk. { share, len, path }; share 0.2 without a road.
// A depot on the way halves the risk after it, a secured road halves its own, a foe's land adds some.
function cmpSupply(c, st, land, route) {
  let from = cmpBase(c, st)
  let best = {}, done = {}
  best[from] = { cost: 0, len: 0, path: [from], share: 1, depot: !!c.depots[from] }
  for (let step = 0; step < 8; step++) {
    let at = '', low = 1e9
    Object.keys(best).forEach(l => { if (!done[l] && best[l].cost < low) { low = best[l].cost; at = l } })
    if (!at || at == land) break
    done[at] = true
    c.roads.forEach((r, i) => {
      let to = r.a == at ? r.b : r.b == at ? r.a : ''
      if (!to || done[to] || r.cut > 0) return
      let here = best[at], risk = r.risk
      if (c.secured[i] > 0) risk /= 2
      if (st.own[to] == c.foe && to != land) risk += 0.1
      if (here.depot) risk /= 2
      let cost = here.cost + (route == 'safe' ? risk + r.len * 0.001 : r.len + risk * 0.001)
      if (!best[to] || cost < best[to].cost) best[to] = { cost: cost, len: here.len + r.len, path: here.path.concat([to]), share: here.share * (1 - risk), depot: here.depot || !!c.depots[to] }
    })
  }
  let got = best[land]
  if (!got) return { share: 0.2, len: 6, path: [] }
  // a depot on the land itself keeps its own reserve
  let share = c.depots[land] ? Math.min(1, got.share + 0.15) : got.share
  return { share: Math.round(share * 100) / 100, len: got.len, path: got.path }
}

// Every order with its land, and why it is refused ('' when it is not). shut: what the game says is closed:
// { front: reason, lands: { land: reason }, raid: reason, siege: reason, convoy: reason, busy: reason }
function cmpChoices(c, st, shut) {
  let out = [], s = shut || {}
  let add = (op, land, why) => out.push({ op: op, land: land, no: c.state != 'plan' ? 'order' : why || '' })
  Object.keys(WAR_LANDS).forEach(l => {
    if (st.own[l] != c.foe) return
    let fresh = warFresh(st, l) ? 'fresh' : ''
    add('attack', l, s.front || s.busy || fresh || (frontFair(st, c.house, l) ? '' : 'unfair'))
    let friend = ((st.leadFriends || {})[c.house] || []).indexOf(c.foe) >= 0 ? 'unfair' : ''
    add('sabotage', l, s.front || s.busy || fresh || friend)
    add('ambush', l, s.front || s.busy || fresh || friend)
    add('lands', l, s.busy || (s.lands ? s.lands[l] : 'closed'))
  })
  let own = sixScores(st, c.house, ''), mine = warLandsOf(st, c.house)
  // the war asks two lands for a hold; a campaign may defend the only one
  if (!own.hold && mine.length) own.hold = { land: mine[0], foe: c.foe }
  SIX_OWN.forEach(a => {
    if (!own[a]) return
    // a hold answers the strike he announced, when it falls on one of ours
    let next = c.gen.next, land = a == 'hold' && next && next.kind == 'strike' && st.own[next.land] == c.house && cmpKnows(c, next.land, 'intent') ? next.land : own[a].land
    add(a, land, s.front || s.busy)
  })
  add('raid', '', s.raid || s.busy)
  add('siege', '', s.siege || s.busy)
  Object.keys(WAR_LANDS).filter(l => st.own[l] == c.house).forEach(l => add('convoy', l, s.convoy || (c.depots[l] >= 2 ? 'full' : '')))
  add('rest', '', '')
  add('truce', '', c.turn >= CMP_SOON && c.gen.supply * 2 <= c.gen.supply0 && c.wins >= 2 ? '' : 'early')
  return out
}

// What the column takes from the stocks: up to what a depot asks, scaled by the squads; a longer road eats more
function cmpLoad(c, n, squads, len) {
  let need = frontNeed(n, 'standard'), load = {}
  Object.keys(CMP_STOCK).forEach(k => {
    let want = Math.ceil((need[k] || 0) / 2 * squads / 2)
    let eaten = k == 'bread' || k == 'water' ? len * (k == 'bread' ? 2 : 1) : 0
    load[k] = Math.max(0, Math.min(c.stock[k] - eaten, want))
    c.stock[k] = Math.max(0, c.stock[k] - eaten - load[k])
  })
  return load
}

// order: { op, land }. Takes men and stocks and passes to 'act'. '' or the reason of the refusal
function cmpOrder(c, st, order, shut, by, n) {
  let found = cmpChoices(c, st, shut).filter(q => q.op == order.op && q.land == (order.land || ''))[0]
  if (!found) return 'unknown'
  if (found.no) return found.no
  c.n = Math.max(1, n || c.n)
  let o = { op: order.op, land: order.land || '', by: by, turn: c.turn, route: c.pick.route, men: 0, load: {}, share: 1, ref: '', strike: false, seat: cmpSeat(c, st) }
  let fights = o.op != 'rest' && o.op != 'truce' && o.op != 'convoy'
  if (fights) {
    let squads = Math.max(0, Math.min(c.pick.squads, Math.floor(c.force.ready / FRONT_SQUAD)))
    if (!squads) return 'men'
    o.men = squads * FRONT_SQUAD
    c.force.ready -= o.men
    let held = Object.assign({}, c.stock)
    if (o.land) {
      let way = cmpSupply(c, st, o.land, o.route)
      o.share = way.share
      o.load = cmpLoad(c, c.n, squads, way.len)
    } else o.load = cmpLoad(c, c.n, squads, 0)
    // what left the stocks, the rations of the road with the load
    o.took = {}
    Object.keys(CMP_STOCK).forEach(k => { o.took[k] = held[k] - c.stock[k] })
  }
  c.order = o
  c.state = 'act'
  return ''
}
// What of the load reaches the front
function cmpArrives(o) {
  let out = {}
  Object.keys(o.load).forEach(k => { out[k] = Math.floor(o.load[k] * o.share) })
  return out
}
function cmpStore(c, key, n) {
  let take = Math.max(0, Math.min(n, CMP_STOCK[key][1] - c.stock[key]))
  c.stock[key] += take
  return take
}
// The roads touching a land are watched for three turns: 16 iron sheets
const CMP_SECURE = 16, CMP_SECURE_TURNS = 3
function cmpSecure(c, land) {
  if (c.stock.sheet < CMP_SECURE) return 'stock'
  let done = false
  c.roads.forEach((r, i) => {
    if (r.a != land && r.b != land) return
    c.secured[i] = CMP_SECURE_TURNS
    r.cut = 0
    done = true
  })
  if (!done) return 'unknown'
  c.stock.sheet -= CMP_SECURE
  return ''
}

// The operation was called off by something else (a front switched off, a forced one): the men and the goods come
// back and the turn is not spent. left: what was not used, null for the whole load
function cmpRefund(c, left) {
  let o = c.order
  if (!o) return false
  c.force.ready += o.men
  let back = left || o.took || o.load
  Object.keys(back).forEach(k => { if (CMP_STOCK[k]) cmpStore(c, k, back[k]) })
  c.order = null
  c.state = 'plan'
  return true
}

// ---------- what the player knows ----------
const CMP_WHAT = ['force', 'road', 'intent']
const cmpKnows = (c, land, what) => !!c.intel[land + ' ' + what] && c.intel[land + ' ' + what].turn == c.turn
// spotted: the report looks the same, and is false
function cmpScout(c, st, land, what, spotted) {
  let next = c.gen.next, v
  if (what == 'force') {
    v = Math.max(0, Math.round(st.men[land] || 0))
    if (spotted) v = cmpRnd(c) < 0.5 ? Math.round(v * 0.4) : Math.round(v * 2 + 6)
  } else if (what == 'road') {
    let road = next && next.road >= 0 ? next.road : -1
    if (spotted) road = road >= 0 && cmpRnd(c) < 0.4 ? -1 : (Math.floor(cmpRnd(c) * c.roads.length) % c.roads.length + (road >= 0 ? 1 : 0)) % c.roads.length
    v = road
  } else {
    v = { kind: next.kind, land: next.kind == 'strike' ? next.land : '', method: next.method }
    if (spotted) {
      let kinds = ['strike', 'cut', 'guard', 'gather'].filter(k => k != next.kind), mine = warLandsOf(st, c.house)
      let kind = kinds[Math.floor(cmpRnd(c) * kinds.length) % kinds.length]
      v = { kind: kind, land: kind == 'strike' && mine.length ? mine[Math.floor(cmpRnd(c) * mine.length) % mine.length] : '', method: kind == 'guard' ? CMP_METHODS[Math.floor(cmpRnd(c) * 4) % 4] : '' }
    }
  }
  let note = { land: land, what: what, value: v, turn: c.turn }
  c.intel[land + ' ' + what] = note
  return note
}

// ---------- the end of a turn ----------
// result: { how: won | lost | gaveup, alive: men of ours still standing (null: not counted), withdrawn, seen, left: goods not used }
// Gives the lines of the report: [key, figures...]; names of lands are passed as '@land'
function cmpSettle(c, st, result, n) {
  if (c.state != 'act' || !c.order) return null
  let o = c.order, gen = c.gen, won = result.how == 'won', report = [], next = gen.next
  c.n = Math.max(1, n || c.n)
  c.order = null
  c.state = 'plan'
  let fought = o.men > 0 || o.op == 'convoy'
  // our men
  if (o.men > 0) {
    let fallen
    if (result.how == 'gaveup' && !result.fought) fallen = 0
    else if (result.withdrawn) fallen = 0
    else if (typeof result.alive == 'number') fallen = Math.max(0, o.men - result.alive)
    else fallen = won ? Math.floor(o.men / 6) : Math.ceil(o.men / 2)
    let guarded = gen.guard && CMP_METHOD[o.op] == gen.guard
    if (guarded && result.how != 'gaveup') fallen += Math.ceil(fallen / 2) + 1
    if (o.share < 0.6 && result.how != 'gaveup') { fallen += 1; report.push(['hunger']) }
    fallen = Math.min(o.men, fallen)
    let hurt = Math.ceil(fallen / 2)
    c.force.ready += o.men - fallen
    c.force.hurt += hurt
    report.push(['men', o.men - fallen, hurt, fallen - hurt])
  }
  Object.keys(result.left || {}).forEach(k => { if (CMP_STOCK[k]) cmpStore(c, k, result.left[k]) })
  // what it does to him
  if (won) {
    let hit = CMP_HURT[o.op] || 0, guarded = gen.guard && CMP_METHOD[o.op] == gen.guard
    if (guarded) { hit = Math.floor(hit / 2); report.push(['guarded']) }
    if (o.op == 'hold' && next && next.kind == 'strike' && next.land == o.land) { hit += CMP_ANSWERED; o.strike = true; report.push(['answered', '@' + o.land]) }
    gen.supply = Math.max(0, gen.supply - hit)
    if (hit) report.push(['supply', hit, gen.supply])
    if (o.op == 'harvest') { cmpStore(c, 'bread', 24); cmpStore(c, 'water', 8); report.push(['harvest']) }
    if (o.op == 'evacuate') { c.force.ready += 3; report.push(['evacuated']) }
    if (o.op == 'convoy') { c.depots[o.land] = Math.min(2, (c.depots[o.land] || 0) + 1); report.push(['depot', '@' + o.land]) }
    if (fought) { c.wins++; c.score++ }
  } else if (result.how == 'lost') {
    c.losses++
    c.score--
  }
  let seat = won && (o.op == 'attack' || o.op == 'lands') && o.land == o.seat
  // what he saw of it
  cmpLearn(gen, o.op, o.land, o.op == 'convoy' ? !won : !!result.seen && result.how != 'gaveup')
  // his own move
  if (next) {
    if (next.kind == 'strike') {
      if (!o.strike) {
        c.ground--
        Object.keys(CMP_STOCK).forEach(k => { c.stock[k] = Math.floor(c.stock[k] * 0.75) })
        delete c.depots[next.land]
        report.push(['struck', '@' + next.land, c.ground])
      }
    } else if (next.kind == 'cut' && next.road >= 0) {
      let r = c.roads[next.road]
      if (c.secured[next.road] > 0) report.push(['held_road', '@' + r.a, '@' + r.b])
      else { r.cut = 3; report.push(['cut', '@' + r.a, '@' + r.b]) }
    } else if (next.kind == 'gather') {
      let more = Math.min(2 + (c.n >= 4 ? 1 : 0), gen.supply0 - gen.supply)
      if (more > 0 && gen.supply > 0) { gen.supply += more; report.push(['gathered', more, gen.supply]) }
    }
  }
  gen.guard = ''
  // time passes
  c.roads.forEach(r => { if (r.cut > 0) r.cut-- })
  Object.keys(c.secured).forEach(i => { if (c.secured[i] > 0) c.secured[i]-- })
  let heal = o.op == 'rest' ? Math.min(c.force.hurt, 9) : Math.floor(c.force.hurt / 3)
  c.force.hurt -= heal
  c.force.ready = Math.min(CMP_MEN, c.force.ready + heal + CMP_RECRUITS + (o.op == 'rest' ? 3 : 0))
  Object.keys(CMP_STOCK).forEach(k => { cmpStore(c, k, CMP_STOCK[k][2] * (o.op == 'rest' ? 2 : 1)) })
  if (o.op == 'rest') report.push(['rested', heal])
  c.log = c.log.concat([{ turn: c.turn, op: o.op, land: o.land, how: result.how }]).slice(-CMP_LOG)
  c.turn++
  c.report = report
  c.end = cmpOver(c, st, o, seat)
  if (c.end) c.state = 'over'
  else {
    gen.next = cmpAnswer(c, st, c.n, () => cmpRnd(c))
    gen.last = gen.next.kind
    // the posture he takes now is the one the player meets this turn
    if (gen.next.kind == 'guard') gen.guard = gen.next.method
  }
  return report
}
// capital | starved | truce | defeat | ''
function cmpOver(c, st, o, seat) {
  if (c.ground <= 0 || c.force.ready + c.force.hurt < FRONT_SQUAD) return 'defeat'
  if (!warLandsOf(st, c.foe).length && c.wins >= 2) return 'capital'
  if (c.turn > CMP_SOON) {
    // his seat falls only to a camp that wins more than it loses and has already worn him down
    if (seat && c.wins >= 3 && c.score > 0 && c.gen.supply * 2 <= c.gen.supply0) return 'capital'
    if (c.gen.supply <= 0) return 'starved'
    if (o && o.op == 'truce') return 'truce'
  }
  if (c.turn > CMP_LAST) return c.score >= 0 && c.wins >= 2 ? 'truce' : 'defeat'
  return ''
}
// Solari owed at the end to each who took part in a fought operation: { id: n }, each once
function cmpPay(c) {
  let out = {}
  if (c.state != 'over' || !CMP_PAY[c.end]) return out
  Object.keys(c.acted).forEach(id => {
    if (c.paid[id]) return
    c.paid[id] = 1
    out[id] = c.acted[id] >= 2 ? CMP_PAY[c.end] : Math.floor(CMP_PAY[c.end] / 2)
  })
  return out
}
// who: ids of those who took part in the operation just settled
function cmpActed(c, who) {
  let once = {}
  who.forEach(id => { if (id && !once[id]) { once[id] = 1; c.acted[id] = (c.acted[id] || 0) + 1 } })
}
