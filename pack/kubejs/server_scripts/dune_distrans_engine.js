// Messages of the bats: the rules, without the game (tools/test_distrans.js runs them in Node).
// A bat of the Fremen that bears a distrans is canon. The hums, the book of signs, the habits and the four hands are ours.
// A hum is a number 0 to 5: low, middle, high (0, 1, 2), and the same three said twice (3, 4, 5).
// A message in clear is one hum for each word (what, where, when, how many), then the two hums of the seal.
// A hand changes it by habits, always in this order: low and high swapped, single and double swapped, every hum raised,
// each hum raised a little more than the one before, the whole said backwards, one empty hum slipped in.

const DST = {
  rate: 4,          // solari for a minute of the plan
  tries: 3,         // readings handed in before the bat is let go
  loss: 0.15,       // share of the pay lost by a wrong reading
  sends: 2,         // false answers the bat may be given
  fields: ['what', 'where', 'when', 'many'],
  seal: 2,
  stay: 9,          // seconds the bat sits at a place of its round
  shy: 9,           // blocks at which it hears somebody who does not crouch
  reach: 3.5,       // blocks from which it is taken
  spots: 5
}
// the values each habit may take
const DST_HABITS = { mirror: [0, 1], beat: [0, 1], lift: [0, 1, 2], step: [0, 1, 2], back: [0, 1], empty: [1, 2, 3, 4] }
const DST_HANDS = ['seller', 'pilot', 'scout', 'quiet']
// words: hums of the message before the seal. clues: the fewest and the most facts of the file beside the seal
const DST_MESSAGES = {
  seller1: { hand: 'seller', words: 3, habits: ['lift'], clues: [0, 0] },
  seller2: { hand: 'seller', words: 3, habits: ['lift', 'beat'], clues: [0, 0] },
  seller3: { hand: 'seller', words: 3, habits: ['mirror', 'lift'], clues: [1, 2] },
  seller4: { hand: 'seller', words: 4, habits: ['mirror', 'beat', 'lift'], clues: [1, 2] },
  pilot1: { hand: 'pilot', words: 3, habits: ['mirror', 'back'], clues: [0, 1] },
  pilot2: { hand: 'pilot', words: 3, habits: ['lift', 'back'], clues: [1, 2] },
  pilot3: { hand: 'pilot', words: 4, habits: ['mirror', 'lift', 'back'], clues: [1, 2] },
  pilot4: { hand: 'pilot', words: 4, habits: ['mirror', 'beat', 'lift', 'back'], clues: [1, 2] },
  scout1: { hand: 'scout', words: 3, habits: ['step'], clues: [0, 0] },
  scout2: { hand: 'scout', words: 3, habits: ['lift', 'step'], clues: [0, 1] },
  scout3: { hand: 'scout', words: 4, habits: ['mirror', 'step'], clues: [0, 1] },
  scout4: { hand: 'scout', words: 4, habits: ['mirror', 'lift', 'step'], clues: [1, 2] },
  quiet1: { hand: 'quiet', words: 3, habits: ['lift', 'empty'], clues: [1, 2] },
  quiet2: { hand: 'quiet', words: 3, habits: ['beat', 'back', 'empty'], clues: [1, 3] },
  quiet3: { hand: 'quiet', words: 4, habits: ['mirror', 'lift', 'back', 'empty'], clues: [2, 3] },
  quiet4: { hand: 'quiet', words: 4, habits: ['mirror', 'beat', 'lift', 'step', 'empty'], clues: [2, 4] }
}

const dstHums = id => DST_MESSAGES[id].words + DST.seal + (DST_MESSAGES[id].habits.indexOf('empty') >= 0 ? 1 : 0)
// minutes of the plan, from what there is to do: the bat, the hums heard and written, the habits tried, the facts read
const dstMinutes = id => Math.round(2 + dstHums(id) * 0.4 + DST_MESSAGES[id].habits.length + DST_MESSAGES[id].clues[0] * 0.5)
const dstReplyMinutes = id => Math.round(1 + dstHums(id) * 0.3)

// ---------- the hums ----------
const dstPlain = () => ({ mirror: 0, beat: 0, lift: 0, step: 0, back: 0, empty: 0 })
function dstEncode(clear, key, filler) {
  let out = clear.map((h, i) => {
    let tone = h % 3, twice = h > 2 ? 1 : 0
    if (key.mirror) tone = 2 - tone
    if (key.beat) twice = 1 - twice
    return (tone + key.lift + key.step * i) % 3 + 3 * twice
  })
  if (key.back) out.reverse()
  if (key.empty) out.splice(key.empty - 1, 0, filler || 0)
  return out
}
function dstDecode(heard, key) {
  let out = heard.slice()
  if (key.empty) out.splice(key.empty - 1, 1)
  if (key.back) out.reverse()
  return out.map((h, i) => {
    let tone = (h % 3 + 12 - key.lift - key.step * i % 3) % 3, twice = h > 2 ? 1 : 0
    if (key.mirror) tone = 2 - tone
    if (key.beat) twice = 1 - twice
    return tone + 3 * twice
  })
}
function dstKeys(habits) {
  let keys = [dstPlain()]
  habits.forEach(h => {
    let more = []
    keys.forEach(k => DST_HABITS[h].forEach(v => { let one = Object.assign({}, k); one[h] = v; more.push(one) }))
    keys = more
  })
  return keys
}

// ---------- what is known of the hand ----------
// a fact is [kind, a, b]; it speaks of the habits of the hand or of the words in clear
const DST_FACTS = {
  either: (f, key) => !!key[f[1]] != !!key[f[2]],
  uses: (f, key) => !!key[f[1]],
  shuns: (f, key) => !key[f[1]],
  never: (f, key, words) => words[f[1]] != f[2],
  tone: (f, key, words) => words[f[1]] % 3 == f[2],
  twice: (f, key, words) => words[f[1]] > 2,
  once: (f, key, words) => words[f[1]] < 3,
  alike: (f, key, words) => words[f[1]] == words[f[2]],
  apart: (f, key, words) => words[f[1]] != words[f[2]]
}
function dstPool(row, key, words) {
  let all = [], swaps = ['mirror', 'beat', 'back'].filter(h => row.habits.indexOf(h) >= 0)
  swaps.forEach((a, i) => { swaps.slice(i + 1).forEach(b => { all.push(['either', a, b]) }) })
  row.habits.filter(h => h != 'empty').forEach(h => { all.push(['uses', h], ['shuns', h]) })
  words.forEach((w, i) => {
    for (let v = 0; v < 6; v++) all.push(['never', i, v])
    for (let t = 0; t < 3; t++) all.push(['tone', i, t])
    all.push(['twice', i], ['once', i])
    for (let j = i + 1; j < words.length; j++) all.push(['alike', i, j], ['apart', i, j])
  })
  return all.filter(f => DST_FACTS[f[0]](f, key, words))
}
const dstSame = (a, b) => a.length == b.length && a.every((x, i) => x == b[i])
// every way the hums can be read that agrees with the seal and the file: [{ key, words }]
function dstReadings(id, heard, seal, facts) {
  let row = DST_MESSAGES[id]
  return dstKeys(row.habits).map(key => {
    let clear = dstDecode(heard, key)
    return { key: key, words: clear.slice(0, row.words), seal: clear.slice(row.words) }
  }).filter(r => dstSame(r.seal, seal) && facts.every(f => DST_FACTS[f[0]](f, r.key, r.words)))
}

// ---------- a message is drawn ----------
const dstPick = (rnd, list) => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))]
function dstShuffle(rnd, list) {
  let out = list.slice()
  for (let i = out.length - 1; i > 0; i--) { let j = Math.min(i, Math.floor(rnd() * (i + 1))), x = out[i]; out[i] = out[j]; out[j] = x }
  return out
}
function dstTry(id, rnd) {
  let row = DST_MESSAGES[id], words = [], key = dstPick(rnd, dstKeys(row.habits)), hum = () => dstPick(rnd, [0, 1, 2, 3, 4, 5])
  for (let i = 0; i < row.words; i++) words.push(hum())
  // a habit is there to be found: half of them at least are used
  if (row.habits.filter(h => key[h]).length * 2 < row.habits.length) return null
  let seal = [hum(), hum()]
  if (seal[0] == seal[1]) return null
  // nor is a message ever said in clear, whatever its habits
  let clear = words.concat(seal), heard = dstEncode(clear, key, hum())
  if (dstSame(dstDecode(heard, Object.assign(dstPlain(), { empty: key.empty })), clear)) return null
  let left = dstReadings(id, heard, seal, []), facts = [], told = 0
  // the file says what is needed to leave one hand only, and nothing more
  dstShuffle(rnd, dstPool(row, key, words)).forEach(f => {
    let plain = f[0] == 'uses' || f[0] == 'shuns' ? 1 : 0
    if (left.length < 2 || told + plain > 1) return
    let less = left.filter(r => DST_FACTS[f[0]](f, r.key, r.words))
    if (less.length == left.length) return
    left = less
    facts.push(f)
    told += plain
  })
  facts.slice().forEach(f => {
    let rest = facts.filter(x => x !== f)
    if (dstReadings(id, heard, seal, rest).length == 1) facts = rest
  })
  if (left.length != 1 || facts.length < row.clues[0] || facts.length > row.clues[1]) return null
  return { id: id, words: words, seal: seal, key: key, heard: heard, facts: facts, lie: dstLie(words, rnd) }
}
// what the sender should be made to believe: every word but one is another
function dstLie(words, rnd) {
  let keep = Math.min(words.length - 1, Math.floor(rnd() * words.length))
  return words.map((w, i) => i == keep ? w : (w + 1 + Math.min(4, Math.floor(rnd() * 5))) % 6)
}
function dstDraw(id, rnd) {
  for (let i = 0; i < 600; i++) { let m = dstTry(id, rnd); if (m) return m }
  return null
}
const dstRight = (m, said) => dstSame(m.words, said)
// the empty hum of a false answer may be any
const dstFools = (m, hums) => hums.length == m.heard.length && dstSame(dstDecode(hums, m.key), m.lie.concat(m.seal))

// ---------- the order and the pay ----------
// a hand is opened by two messages of the one before
function dstOpen(done, id) {
  let hand = DST_MESSAGES[id].hand, k = DST_HANDS.indexOf(hand), n = Number(id.slice(-1))
  if (n > 1) return !!done[hand + (n - 1)]
  return k == 0 || !!done[DST_HANDS[k - 1] + '2']
}
const dstPay = (id, misses) => Math.round(dstMinutes(id) * DST.rate * Math.max(0.4, 1 - DST.loss * misses))
const dstBonus = id => dstReplyMinutes(id) * DST.rate
