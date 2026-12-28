// priority: -1
// Field orders (design duree200, part 4): the pure rules. Between two operations of a Land a House may take one order out
// of three: an opening act, one of twelve complications with two ways out, and a consequence written on the war map.
// No game call here (tools/test_landorders.js). The order runs as the operation 'lor' of dune_ops_engine.js: one at a time.
// Loaded after the other scripts (priority -1): OPS, OPS_PLACES and the troops of the acts exist by then.

const LOR_TAKES = 3   // orders between two operations
const LOR_SOLARI = 100 // the fee of one player, before the size of the group (opsPay)
const LOR_REP = 5
const LOR_MINUTES = 12 // 5 for the opening, 1 at the complication, 6 for the way out

Object.assign(OPS_PLACES, {
  lor_start: { planet: 'arrakis', from: 'post', near: 60, far: 90 },
  lor_spot: { planet: 'arrakis', from: 'post', near: 150, far: 230 },
  lor_far: { planet: 'arrakis', from: 'lor_spot', near: 150, far: 220 }
})

// hidden: never in the list of missions; era 0: quota, Scattering and dry worlds leave it alone
OPS.lor = { hidden: true, era: 0, house: 'fremen', solari: LOR_SOLARI, rep: LOR_REP, hunt: false,
  win: { aim: {}, pool: {} }, lose: { aim: {}, pool: {} }, ways: { order: [] } }

// The numbers of each act, the same as in the stories. moves: the act goes from one place to another
const LOR_ACTS = {
  trail: { roles: ['explorer'], moves: true, more: { signs: 4, ambush: 3 } },
  tail: { roles: ['explorer'], moves: true, more: { people: 'fremen_warrior', ambush: 3 } },
  spy: { roles: ['explorer'], more: { ambush: 3 } },
  survey: { roles: ['explorer', 'builder'], more: { ambush: 3 } },
  sound: { roles: ['explorer', 'builder'], more: { spread: 50, ambush: 3 } },
  cross: { roles: ['explorer'], moves: true, more: { ambush: 3 } },
  relay: { roles: ['builder', 'explorer'], moves: true, more: { ambush: 3 } },
  gale: { roles: ['explorer', 'builder'], more: { ambush: 3 } },
  chase: { roles: ['explorer'], more: { runner: 'smuggler_trooper', ambush: 2 } },
  ambush: { roles: ['fighter', 'explorer'], more: { guards: 5, friends: 'fremen_warrior' } },
  lure: { roles: ['fighter'], more: { guards: 5 } },
  hold: { roles: ['fighter'], more: { sec: 240, waves: 2, guards: 4 } },
  posts: { roles: ['fighter', 'explorer'], more: { friends: 'fremen_warrior', guards: 6 } },
  bout: { roles: ['fighter'], more: {} },
  escort: { roles: ['fighter', 'explorer'], moves: true, more: { people: 'fremen_warrior', radius: 20, wounded: 3, ambush: 4 } },
  calm: { roles: ['colony'], more: { item: OPS_WATER, guards: 3 } },
  share: { roles: ['colony'], more: { people: 'fremen_rifleman' } },
  terms: { roles: ['colony'], more: { people: 'fremen_rifleman' } },
  judge: { roles: ['explorer', 'colony'], more: { spread: 28, ambush: 3 } },
  dome: { roles: ['fighter', 'builder'], more: { guards: 4 } },
  power: { roles: ['builder'], more: { block: 'create:mechanical_pump', gap: 24, sec: 60, ambush: 3 } }
}
// who stands against the order: the men of the enemy of the Land
const LOR_TROOPS = {
  atreides: ['atreides_trooper', 'atreides_rifleman'], harkonnen: ['harkonnen_trooper', 'harkonnen_rifleman'],
  corrino: ['corrino_trooper', 'sardaukar'], fremen: ['fremen_warrior', 'fremen_rifleman'],
  smugglers: ['smuggler_trooper', 'brigand'], bene_gesserit: ['brigand', 'brigand_rifleman']
}

// The twelve complications. open: the openings it may follow (every other pair is forbidden). a and b: the two ways out,
// the act, the part of the fee it costs (percent) and what it writes on the map [kind, how much].
const LOR_CARDS = {
  guide: { open: ['cross', 'survey', 'tail'], a: { act: 'escort', cost: 30, effect: ['troops', 2] }, b: { act: 'trail', cost: 15, effect: ['garrison', 1] } },
  prisoner: { open: ['ambush', 'spy', 'lure'], a: { act: 'terms', cost: 35, effect: ['garrison', 2] }, b: { act: 'judge', cost: 10, effect: ['claim', 3] } },
  rival: { open: ['trail', 'survey', 'relay'], a: { act: 'bout', cost: 15, effect: ['claim', 3] }, b: { act: 'share', cost: 45, effect: ['troops', 2] } },
  water: { open: ['cross', 'survey', 'posts'], a: { act: 'calm', cost: 20, effect: ['claim', 2] }, b: { act: 'power', cost: 10, effect: ['troops', 2] } },
  paper: { open: ['spy', 'relay', 'tail'], a: { act: 'judge', cost: 20, effect: ['claim', 4] }, b: { act: 'lure', cost: 30, effect: ['enemy', 3] } },
  storm: { open: ['trail', 'survey', 'relay'], a: { act: 'gale', cost: 10, effect: ['garrison', 2] }, b: { act: 'dome', cost: 40, effect: ['troops', 3] } },
  asylum: { open: ['spy', 'tail', 'lure'], a: { act: 'escort', cost: 50, effect: ['claim', 4] }, b: { act: 'hold', cost: 25, effect: ['enemy', 2] } },
  villagers: { open: ['trail', 'survey', 'sound'], a: { act: 'share', cost: 40, effect: ['troops', 3] }, b: { act: 'judge', cost: 15, effect: ['garrison', 1] } },
  signal: { open: ['sound', 'relay', 'lure'], a: { act: 'hold', cost: 15, effect: ['garrison', 2] }, b: { act: 'chase', cost: 25, effect: ['enemy', 2] } },
  goods: { open: ['ambush', 'tail', 'spy'], a: { act: 'hold', cost: 10, effect: ['claim', 2] }, b: { act: 'cross', cost: 55, effect: ['troops', 4] } },
  ally: { open: ['ambush', 'spy', 'posts'], a: { act: 'bout', cost: 20, effect: ['garrison', 2] }, b: { act: 'terms', cost: 40, effect: ['enemy', 3] } },
  withdrawn: { open: ['hold', 'survey', 'ambush'], a: { act: 'posts', cost: 80, effect: ['claim', 5] }, b: { act: 'cross', cost: 60, effect: ['troops', 1] } }
}

// every legal order: the land, the House and the number of guards are no variety and are not part of it
function lorAll() {
  const list = []
  Object.keys(LOR_CARDS).forEach(cid => LOR_CARDS[cid].open.forEach(open => list.push({ cid: cid, open: open })))
  return list
}

// step of an act. way: '' for the opening, 'a' or 'b' for a way out
function lorStep(id, kind, way, troops) {
  const act = LOR_ACTS[kind], more = Object.assign({}, act.more)
  more.troops = kind == 'calm' ? ['smuggler_trooper'] : kind == 'bout' ? [troops[0]] : troops
  let place = way ? 'lor_far' : 'lor_spot'
  if (act.moves) more.from = way ? 'lor_spot' : 'lor_start'
  // the column, the wounded and the one kept safe are brought home
  if (way && kind == 'escort') place = 'post'
  // what happens where the complication was found
  if (way && !act.moves && kind != 'chase') place = 'lor_spot'
  return opsStep(id, kind, place, act.roles, way ? 6 : 5, more)
}

// The steps of a running order (opsSteps delegates here). run.lor = { cid, open, foe, exit, all }
function lorSteps(run) {
  const o = run.lor, card = LOR_CARDS[o.cid], troops = LOR_TROOPS[o.foe] || LOR_TROOPS.bene_gesserit
  const list = [lorStep('open_' + o.open, o.open, '', troops), opsStep(o.cid, 'fork', 'lor_spot', ['colony', 'explorer'], 1, {})]
  const way = k => lorStep(o.cid + '_' + k, card[k].act, k, troops)
  // all: both ways out, so that every place is chosen when the order begins
  if (o.all) return list.concat([way('a'), way('b')])
  return list.concat([way(o.exit == 'b' ? 'b' : 'a')])
}

const lorFee = n => opsPay('lor', n)
const lorCost = (cid, way, n) => Math.round(lorFee(n) * LOR_CARDS[cid][way].cost / 100)

// ---------- the offer ----------
const lorNew = () => ({ offer: {}, used: {}, seen: {}, last: {}, help: [], wrote: {} })
const lorSeen = (d, house, era) => d.seen[house + '|' + era] || []
function lorSee(d, house, era, cid) {
  const list = lorSeen(d, house, era)
  if (list.indexOf(cid) < 0) d.seen[house + '|' + era] = list.concat([cid])
}
const lorUnseen = (d, house, era) => Object.keys(LOR_CARDS).filter(c => lorSeen(d, house, era).indexOf(c) < 0)

// '' or why no order can be taken: 'seen' | 'three'
function lorShut(d, house, era) {
  if (!lorUnseen(d, house, era).length) return 'seen'
  return (d.used[house] || 0) >= LOR_TAKES ? 'three' : ''
}

// Three orders for one Land, one for each plan of that Land: different complications, different openings where it can be.
// Kept until one is taken: asking again never draws again
function lorOffer(d, house, era, lands, rules, rnd) {
  const old = d.offer[house]
  if (old && old.era == era && rules[old.land]) return old
  const pick = list => list[Math.floor(rnd() * list.length) % list.length]
  const land = pick(lands), left = lorUnseen(d, house, era), openings = [], list = []
  rules[land].plans.forEach(plan => {
    if (!left.length) return
    let cid = left.splice(Math.floor(rnd() * left.length) % left.length, 1)[0]
    let fresh = LOR_CARDS[cid].open.filter(o => openings.indexOf(o) < 0)
    let open = pick(fresh.length ? fresh : LOR_CARDS[cid].open)
    openings.push(open)
    list.push({ cid: cid, open: open, plan: plan })
  })
  d.offer[house] = { era: era, land: land, list: list }
  return d.offer[house]
}

// One of the three is taken, the two others are lost
function lorPick(d, house, i) {
  const offer = d.offer[house]
  if (!offer || !offer.list[i]) return null
  delete d.offer[house]
  d.used[house] = (d.used[house] || 0) + 1
  return Object.assign({ land: offer.land, house: house }, offer.list[i])
}

// An operation of the House is under way: the count starts again, once for each operation
function lorOperation(d, house, op) {
  if (!op || op.state == 'plan' || d.last[house] === op.id) return false
  d.last[house] = op.id
  d.used[house] = 0
  return true
}

// What the next operation gets from an order: a third of the price of its plan, or a purse when the plan has no price
function lorHelpFor(price) {
  const out = []
  Object.keys(price || {}).forEach(k => out.push([k, k == 'order' ? 1 : Math.ceil(price[k] / 3)]))
  return out.length ? out : [['solari', 30]]
}

// ---------- the map ----------
// Writes a consequence on a war state (dune_war_engine.js); the key of the sentence that says it
function lorWrite(st, house, foe, land, effect) {
  const kind = effect[0], n = effect[1]
  if (kind == 'garrison') {
    if (st.own[land] == house) { st.men[land] += n; return 'held' }
    st.men[land] = Math.max(1, st.men[land] - n)
    return 'weaker'
  }
  if (kind == 'troops') { st.pool[house] = (st.pool[house] || 0) + n; return 'troops' }
  if (kind == 'claim') { warAim(st, house, n); return 'claim' }
  st.pool[foe] = Math.max(0, (st.pool[foe] || 0) - n)
  return 'enemy'
}
