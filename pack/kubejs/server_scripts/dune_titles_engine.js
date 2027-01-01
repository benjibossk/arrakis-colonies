// priority: 1
// Titles: a name earned by something the game already records, borne one at a time, with no bonus at all.
// Rules without a single game call, tested by tools/test_errands.js. The game: dune_titles.js. Texts: dune.ttl.
const ttlRow = (id, deed, n) => ({ id: id, deed: deed, n: n })
const ttlStory = (id, flag) => ({ id: id, flag: flag })
const TTL = [
  ttlRow('helper', 'errand', 5), ttlRow('friend', 'errand', 25),
  ttlRow('proven', 'mission', 1), ttlRow('veteran', 'mission', 3),
  ttlRow('duellist', 'duel', 1), ttlRow('blademaster', 'duel', 8),
  ttlRow('rider', 'worm', 1), ttlRow('sandrider', 'worm', 8),
  ttlStory('sworn', 'war_first'), ttlRow('walls', 'siege', 1),
  ttlStory('victor', 'war_aim'), ttlStory('hand', 'last'),
  // the ladder of power (dune_ladder.js sets these flags)
  ttlStory('chief', 'lad_chief'), ttlStory('region', 'lad_region'), ttlStory('heir', 'lad_heir'), ttlStory('ruler', 'lad_head')
]
const ttlFind = id => TTL.filter(t => t.id == id)[0] || null
function ttlRead(raw) {
  let st = null
  try { st = JSON.parse(String(raw || '') || 'null') } catch (err) { st = null }
  if (!st || typeof st != 'object') st = {}
  return { n: st.n || {}, day: st.day || {}, bear: st.bear || '', known: st.known || [] }
}
// one more of a deed. A worm mounted again and again counts once a game day
function ttlCount(st, deed, day) {
  if (deed == 'worm') {
    if (st.day.worm == day) return false
    st.day.worm = day
  }
  st.n[deed] = (st.n[deed] || 0) + 1
  return true
}
// done: requests done. flag: story flag name => true
const ttlEarned = (st, done, flag) => TTL.filter(t => t.flag ? flag(t.flag) : (t.deed == 'errand' ? done : st.n[t.deed] || 0) >= t.n).map(t => t.id)
// what is earned and was not told yet
function ttlNews(st, earned) {
  const news = earned.filter(id => st.known.indexOf(id) < 0)
  news.forEach(id => st.known.push(id))
  return news
}
// bear a title, or none (''). Only an earned one
function ttlBear(st, id, earned) {
  if (id && earned.indexOf(id) < 0) return false
  st.bear = id
  return true
}
