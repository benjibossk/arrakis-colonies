// Posts and intrigue cards, the rules only (tools/test_intrigue.js). The game side is dune_intrigue.js.
// While an operation of the front is open, the friends share four posts: supply, scouts, sabotage, talks. Each asks for a
// small task before the battle and gives a card, kept secret and played in the battle. An officer holds the posts left
// empty, less well: his card is weak, and everybody may play it. The idea of a hand kept secret comes from the board game
// Dune: Imperium; the cards and their numbers are the pack's own.
const ITG = {
  supply: [['minecraft:bread', 16], ['legendarysurvivaloverhaul:purified_water_bottle', 4]],   // for the men, at the depot
  watch: 20,        // seconds on foot near the enemy camp
  near: 24,         // blocks from the middle of the camp
  plant: 8,         // seconds to lay the charge
  gift: 30,         // solari of the envoy who wants money
  apart: 20,        // seconds between two cards of the team
  crowd: 4          // one more place at each post for every four players
}
const ITG_POSTS = {
  supply: ['rest', 'courage'],
  scouts: ['seen', 'lost'],
  sabotage: ['powder', 'mines'],
  talks: ['bought', 'doubt']
}
// what a card does: strong when a player earned it, weak when it comes from the officer
const ITG_CARDS = {
  rest: { color: 'aqua', heal: [0.4, 1] },          // part of their health given back to our soldiers
  courage: { color: 'gold', last: [15, 30] },       // seconds our soldiers are harder to hurt
  seen: { color: 'yellow', last: [30, 60] },        // seconds the enemies are seen through everything, and hurt more
  lost: { color: 'gray', last: [10, 20] },          // seconds the enemies are slow
  powder: { color: 'dark_gray', last: [15, 30] },   // seconds the enemies cannot shoot
  mines: { color: 'red', men: [2, 5], hurt: 14 },   // enemies hurt by a mine
  bought: { color: 'green', men: [1, 3] },          // enemies who go home; never a captain
  doubt: { color: 'light_purple', last: [15, 30] }  // seconds the enemies hit less hard
}
// the envoys who come to talk, and the one word each of them listens to
const ITG_WORDS = ['gold', 'honour', 'threat']
const ITG_ENVOYS = ['gold', 'honour', 'threat', 'honour', 'gold', 'threat']

const itgNew = () => ({ open: false, op: '', seats: [], hands: {}, shared: [], last: -9999, snap: null })
function itgRead(raw) {
  const st = itgNew()
  let o = null
  try { o = JSON.parse(raw || 'null') } catch (x) { o = null }
  if (o) Object.keys(st).forEach(k => { if (o[k] !== undefined && o[k] !== null) st[k] = o[k] })
  return st
}
// another operation: the posts are free again and the old cards are worth nothing
function itgTurn(st, op) {
  if (st.op == op) return false
  const open = st.open
  Object.assign(st, itgNew(), { open: open, op: op })
  return true
}

// ---------- the posts ----------
const itgPlaces = n => Math.max(1, Math.ceil(n / ITG.crowd))       // at each post
const itgMost = n => (n <= 2 ? 2 : 1)                              // posts of one player
const itgSeat = (st, id, post) => st.seats.filter(q => q.id == id && q.post == post)[0] || null
// why a player cannot take a post, or ''
function itgRefuse(st, id, post, players) {
  if (!ITG_POSTS[post]) return 'bad'
  if (itgSeat(st, id, post)) return 'mine'
  if (st.seats.filter(q => q.id == id).length >= itgMost(players)) return 'most'
  return st.seats.filter(q => q.post == post).length >= itgPlaces(players) ? 'full' : ''
}
function itgSit(st, id, post, roll) {
  const q = { id: id, post: post, done: false, t: 0 }
  if (post == 'talks') q.envoy = Math.floor(roll * ITG_ENVOYS.length) % ITG_ENVOYS.length
  st.seats.push(q)
  return q
}
// a post whose task is done stays with the one who did it
function itgLeave(st, id, post) {
  const q = itgSeat(st, id, post)
  if (!q || q.done) return false
  st.seats.splice(st.seats.indexOf(q), 1)
  return true
}
// the task is done: a card of the post, strong or weak. Never the same twice in a hand while the other is missing
function itgEarn(st, q, strong, roll) {
  const hand = st.hands[q.id] || (st.hands[q.id] = []), two = ITG_POSTS[q.post]
  let k = two[roll < 0.5 ? 0 : 1]
  if (hand.some(c => c.k == k)) k = two[0] == k ? two[1] : two[0]
  const card = { k: k, w: strong ? 1 : 0 }
  q.done = true
  hand.push(card)
  return card
}

// ---------- the battle ----------
// It begins: the officer fills the posts nobody finished. Returns their names; twice for the same battle gives nothing
function itgBegin(st, rnd) {
  if (st.snap) return []
  const empty = Object.keys(ITG_POSTS).filter(post => !st.seats.some(q => q.post == post && q.done))
  st.shared = empty.map(post => ({ k: ITG_POSTS[post][rnd() < 0.5 ? 0 : 1], w: 0 }))
  st.last = -9999
  st.snap = { hands: JSON.parse(JSON.stringify(st.hands)) }
  return empty
}
// The battle starts again from its beginning: the cards come back, the officer chooses again
function itgRewind(st) {
  if (!st.snap) return false
  st.hands = st.snap.hands
  st.shared = []
  st.snap = null
  return true
}
const itgWait = (st, now) => Math.max(0, st.last + ITG.apart - now)
// Plays card k of a player, his own first, else one of the officer's. Returns the card, or why not: 'none', 'wait'
function itgPlay(st, id, k, now) {
  const from = [st.hands[id] || [], st.shared].filter(list => list.some(c => c.k == k))[0]
  if (!from) return 'none'
  if (itgWait(st, now) > 0) return 'wait'
  let best = 0
  from.forEach((c, i) => { if (c.k == k && (from[best].k != k || c.w > from[best].w)) best = i })
  st.last = now
  return from.splice(best, 1)[0]
}
const itgPower = (card, what) => ITG_CARDS[card.k][what][card.w]
// The undone post of somebody who left the game is free again
function itgAway(st, here) {
  const n = st.seats.length
  st.seats = st.seats.filter(q => q.done || here.indexOf(q.id) >= 0)
  return st.seats.length != n
}
