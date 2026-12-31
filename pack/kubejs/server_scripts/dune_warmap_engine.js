// The war table, rules only (tools/test_warmap.js): what the map shows a player, taken from the war as it is.
// Nothing here changes the war, and nothing secret goes out: no seed, no orders of others, no plans of the leaders,
// no sisters. In game: dune_warmap.js; the screen: mods-src/dune-ui (WarMapScreen, WarMapView).

// The officer or chief of each side who keeps the table
const WARMAP_CHIEFS = { atreides: 'atreides_officer', harkonnen: 'harkonnen_officer', corrino: 'sardaukar_bashar',
  fremen: 'fremen_naib', bene_gesserit: 'reverend_mother', smugglers: 'smuggler_boss' }

// What the player saw last: { day, own: { land: house } }
function warmapSeen(st) {
  const own = {}
  Object.keys(WAR_LANDS).forEach(l => { own[l] = st.own[l] })
  return { day: st.day, own: own }
}
// '' when unchanged or never seen; 'gain' or 'loss' for the player's House, else 'other'
function warmapChange(st, seen, mine, l) {
  // a day older than the one seen: another war, nothing to compare
  if (!seen || !seen.own || seen.day > st.day || !seen.own[l] || seen.own[l] == st.own[l]) return ''
  return st.own[l] == mine ? 'gain' : seen.own[l] == mine ? 'loss' : 'other'
}
// The day of the last conquest; 0: since the war began; -1: not known
function warmapSince(st, l) {
  if (st.taken && st.taken[l] !== undefined) return st.taken[l]
  return st.own[l] == WAR_LANDS[l].start ? 0 : -1
}
// The operation everybody was told about, or null
function warmapFront(st) {
  const f = st.front
  if (!f || f.state != 'open' && f.state != 'battle' || !WAR_LANDS[f.land]) return null
  return { land: f.land, house: f.house, foe: f.foe, left: Math.max(0, f.until - st.day), battle: f.state == 'battle' }
}
// ops: the player's side's own operation on the lands { mine: land, open: [lands where one can begin] }
// order: the foe of a strike still to do, ''
function warmapData(st, mine, seen, market, ops, order, here) {
  const front = warmapFront(st)
  const lands = Object.keys(WAR_LANDS).map(l => {
    const owner = st.own[l], news = st.news.filter(n => (n[0] == 'taken' || n[0] == 'held') && n[2] == l)[0]
    const acts = []
    if (front && front.land == l) acts.push('front')
    if (ops.mine == l) acts.push('lands_mine')
    else if (ops.open.indexOf(l) >= 0) acts.push('lands_open')
    if (order && owner == order) acts.push('order')
    const was = warmapChange(st, seen, mine, l)
    return { id: l, owner: owner, spice: WAR_LANDS[l].spice, men: Math.round(st.men[l]), since: warmapSince(st, l),
      // news: taken: from whom; held: who was thrown back
      news: news ? news[0] : '', by: news ? news[0] == 'taken' ? news[3] : news[1] : '',
      change: was, was: was ? seen.own[l] : '', acts: acts }
  })
  return { day: st.day, mine: mine || '', seen: seen && seen.day <= st.day ? seen.day : -1, lands: lands, front: front,
    market: { state: market.state, house: market.house, share: market.share, total: market.total }, here: here || '' }
}
