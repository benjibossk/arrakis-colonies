// priority: 1
// Small requests of ordinary inhabitants: something short to do between two missions. Rules without a single game
// call, tested by tools/test_errands.js. The game: dune_errands.js. Texts: dune.dmd.
// Nothing here counts real time and nothing expires: a request left alone waits, giving it up costs nothing.
const ERR = {
  max: 3,            // requests held at once
  solari: 40,        // the most requests pay in one game day (20 minutes, sleeping does not shorten it)
  rep: 2,            // the most reputation in one game day
  paid: 4,           // the most rewarded requests in one game day
  chance: 25,        // out of 100: an inhabitant has something to ask today
  lost: 3,           // looks in a row without the one needed before the request is closed
  gift: 3            // every third request done comes with something useful
}
// who asks: fremen (sietch and camps), village (peopled village), fisher (Caladan), worker (Giedi Prime),
// city (water seller of a town), port (smugglers' man), court (Kaitain), sister (Wallach IX)
const ERR_HOUSE = { fremen: 'fremen', village: 'fremen', fisher: 'atreides', worker: 'harkonnen', city: 'smugglers', port: 'smugglers', court: 'corrino', sister: 'bene_gesserit' }
const ERR_GIFT = { fremen: ['minecraft:torch', 16], village: ['minecraft:bread', 6], fisher: ['minecraft:cooked_cod', 4],
  worker: ['minecraft:iron_ingot', 3], city: ['minecraft:copper_ingot', 6], port: ['dunemm:plastic_fibers', 6], court: ['minecraft:candle', 4], sister: ['minecraft:book', 2] }
const errQFetch = (id, who, item, n, pay) => ({ id: id, fam: 'fetch', who: who, item: item, n: n, pay: pay, rep: 1 })
const errQFind = (id, who, icon, person, pay) => ({ id: id, fam: 'find', who: who, icon: icon, person: person, pay: pay, rep: 1 })
const errQEscort = (id, who, pay) => ({ id: id, fam: 'escort', who: who, pay: pay, rep: 2 })
const errQMsg = (id, who, pay) => ({ id: id, fam: 'message', who: who, pay: pay, rep: 1 })
const errQBounty = (id, who, band, n, pay) => ({ id: id, fam: 'bounty', who: who, band: band, n: n, pay: pay, rep: 2 })
// house: only for a player sworn to it
const errQSworn = (house, req) => Object.assign(req, { house: house })
const ERR_REQS = [
  errQFetch('water', ['fremen'], 'minecraft:water_bucket', 1, 10),
  errQFetch('cactus', ['fremen', 'village'], 'minecraft:cactus', 8, 8),
  errQFetch('bread', ['fisher'], 'minecraft:bread', 6, 8),
  errQFetch('line', ['fisher'], 'minecraft:string', 6, 9),
  errQFetch('iron', ['worker'], 'minecraft:iron_ingot', 4, 12),
  errQFetch('coal', ['worker'], 'minecraft:coal', 12, 10),
  errQFetch('sticks', ['village'], 'minecraft:stick', 16, 6),
  errQFetch('copper', ['city'], 'minecraft:copper_ingot', 8, 10),
  errQFetch('wool', ['port'], 'minecraft:white_wool', 6, 9),
  errQFind('filter', ['fremen'], 'minecraft:flower_pot', false, 12),
  errQFind('ring', ['village'], 'minecraft:gold_nugget', false, 12),
  errQFind('net', ['fisher'], 'minecraft:cobweb', false, 12),
  errQFind('wrench', ['worker'], 'minecraft:iron_pickaxe', false, 12),
  errQFind('child', ['fremen', 'village'], '', true, 14),
  errQFind('oldman', ['fisher', 'city'], '', true, 14),
  errQEscort('pilgrim', ['fremen'], 14),
  errQEscort('well', ['village'], 14),
  errQEscort('harbour', ['fisher'], 14),
  errQEscort('shift', ['worker'], 14),
  errQEscort('buyer', ['city', 'port'], 16),
  errQSworn('atreides', errQEscort('clerk', ['fisher'], 16)),
  errQMsg('naib', ['fremen'], 10),
  errQMsg('harvest', ['village'], 10),
  errQMsg('tide', ['fisher'], 10),
  errQMsg('quota', ['worker'], 10),
  errQMsg('price', ['city'], 10),
  errQMsg('ship', ['port'], 10),
  errQSworn('fremen', errQMsg('sign', ['fremen'], 12)),
  errQBounty('raiders', ['fremen'], 'harkonnen', 3, 18),
  errQBounty('thieves', ['village'], 'smugglers', 3, 18),
  errQBounty('wreckers', ['fisher'], 'smugglers', 3, 18),
  errQBounty('runaways', ['worker'], 'smugglers', 3, 16),
  errQBounty('knives', ['city'], 'corrino', 2, 18),
  errQBounty('toll', ['port'], 'corrino', 2, 18),
  errQSworn('harkonnen', errQBounty('strikers', ['worker'], 'atreides', 3, 18)),
  errQFetch('paper', ['court'], 'minecraft:paper', 6, 9),
  errQFetch('candle', ['court'], 'minecraft:candle', 4, 9),
  errQFind('seal', ['court'], 'minecraft:gold_nugget', false, 12),
  errQFind('page', ['court'], '', true, 14),
  errQEscort('guest', ['court'], 14),
  errQMsg('invite', ['court'], 10),
  errQFetch('book', ['sister'], 'minecraft:book', 2, 10),
  errQFetch('bottle', ['sister'], 'minecraft:glass_bottle', 6, 9),
  errQFind('psalter', ['sister'], 'minecraft:book', false, 12),
  errQFind('novice', ['sister'], '', true, 14),
  errQEscort('student', ['sister'], 14),
  errQMsg('whisper', ['sister'], 10)
]
const errFind = id => ERR_REQS.filter(r => r.id == id)[0] || null

// a fixed number for a text: the same inhabitant asks the same thing all day, with nothing to save
function errHash(text) {
  let h = 7
  const t = String(text)
  for (var i = 0; i < t.length; i++) h = (h * 131 + t.codePointAt(i)) % 2147483647
  h = (h * 48271) % 2147483647
  h = (h ^ (h >>> 13)) >>> 0
  return (h * 48271) % 2147483647
}
const errDayOf = time => Math.floor(Number(time) / 24000) + 1

function errRead(raw) {
  let st = null
  try { st = JSON.parse(String(raw || '') || 'null') } catch (err) { st = null }
  if (!st || typeof st != 'object') st = {}
  return { run: st.run || [], last: st.last || '', done: Number(st.done) || 0, seq: Number(st.seq) || 0,
    day: Number(st.day) || 0, solari: Number(st.solari) || 0, rep: Number(st.rep) || 0, paid: Number(st.paid) || 0, no: st.no || [] }
}
// a new game day: what was earned and what was refused is forgotten
function errRoll(st, day) {
  if (st.day == day) return st
  st.day = day; st.solari = 0; st.rep = 0; st.paid = 0; st.no = []
  return st
}

// may this player be asked this? foe: the House of the player is an enemy of who asks, friend: of the band
function errFits(req, kind, ctx) {
  if (req.who.indexOf(kind) < 0) return false
  if (req.house && req.house != ctx.house) return false
  if (ctx.foe(ERR_HOUSE[kind]) || req.band && ctx.friend(req.band)) return false
  if (req.fam == 'message' && !ctx.other) return false
  // on the way to the right to found: nobody is sent for a bucket of water before having a bucket
  if (ctx.must && req.id == 'water') return false
  return req.id != ctx.last && !ctx.held.some(id => id == req.id)
}
// what this inhabitant asks of this player today, or null. ctx: day, house, foe(f), friend(f), other (somebody to carry a word to),
// must: this one always has something (who is named by the keeper of the right, while the town's trust is still to earn, dune_found.js)
function errOffer(st, who, kind, ctx) {
  if (st.run.length >= ERR.max || !ctx.must && st.paid >= ERR.paid || st.no.indexOf(who) >= 0) return null
  if (st.run.some(r => r.giver == who)) return null
  const h = errHash(ctx.day + ':' + who)
  if (!ctx.must && h % 100 >= ERR.chance) return null
  ctx.last = st.last
  ctx.held = st.run.map(r => r.id)
  const fit = ERR_REQS.filter(r => errFits(r, kind, ctx))
  return fit.length ? fit[Math.floor(h / 100) % fit.length] : null
}
// the request is taken: null when there is no room
function errTake(st, req, data) {
  if (st.run.length >= ERR.max) return null
  st.seq++
  const run = Object.assign({ id: req.id, n: st.seq, lost: 0 }, data)
  st.run.push(run)
  st.last = req.id
  return run
}
const errRun = (st, n) => st.run.filter(r => r.n == Number(n))[0] || null
function errDrop(st, n) {
  const run = errRun(st, n)
  if (run) st.run.splice(st.run.indexOf(run), 1)
  return run
}
// the request is done: what is paid today. The work is counted even past the cap
function errDone(st, run, day) {
  const req = errFind(run.id)
  errRoll(st, day)
  errDrop(st, run.n)
  st.done++
  const out = { solari: 0, rep: 0, gift: false }
  if (!req || st.paid >= ERR.paid) return out
  st.paid++
  out.solari = Math.min(req.pay, ERR.solari - st.solari)
  out.rep = Math.min(req.rep, ERR.rep - st.rep)
  out.gift = st.done % ERR.gift == 0
  st.solari += out.solari
  st.rep += out.rep
  return out
}
// somebody or something needed was looked for where it should be: true when the request must be closed
function errMissed(run, found) {
  run.lost = found ? 0 : run.lost + 1
  return run.lost >= ERR.lost
}
// a band: spawned once somebody is near, over once none of it stands (two looks in a row)
function errBand(run, alive) {
  run.empty = alive > 0 ? 0 : (run.empty || 0) + 1
  return run.empty >= 2
}
// an escorted one: 'there' at the end, 'pull' left too far behind, 'follow' walking, 'wait' nobody to follow
function errEscort(dist, goal) {
  if (goal <= 6 && dist <= 16) return 'there'
  if (dist > 48) return 'wait'
  if (dist > 20) return 'pull'
  return dist > 3 ? 'follow' : 'stay'
}
