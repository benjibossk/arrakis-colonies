// The company of named soldiers: rules only, no game call (tested by tools/test_veteran.js).
// docs/LIVING_STORY.md, section 3.3. A soldier earns a name by what he really did in a battle at the front.
// He then has one trait, which changes an ORDER and never a number, one story in two halves at most, and one ending.
// The state: { next, by: { player: { name, men: [man] } } }. A man is only a figure here: a body in the world is a view of him.
// man: { id, key, trait, house, troop, foe, deed, n, scar, hurt (war day), go, sq: { op, q, at } or null, walk: bool, home: { x, y, z } or null,
//   story, step (0 not asked, 1 chosen, 2 over), pick, meet: { x, z, set } or null, left (enemies still standing), kin, result, end, side, at (colony), gave,
//   hp (health outside, 0 to 1), rest (war day he came home), fell (was down in this outing), down: { t, up, x, y, z } or null }
// by[player].news: what happened while the player was away, told once: [{ k: 'home' or 'fell', m: key of the man }]

const VET_MAX = 12        // men with a name for one player, the dead included
const VET_WITH = 2        // men who follow one player at the same time
const VET_HURT = 3        // war days of rest
const VET_HEAL = 3        // war days at home from the last breath to full health
const VET_DOWN = 30       // seconds on the ground before he dies
const VET_LIFT = 4        // seconds his player stays beside him to raise him
const VET_UP = 0.5        // health of a man who was raised
// One row for each man: twelve at most. More men are more rows here and a name in the language files
const VET_MEN = [
  { key: 'odrec', trait: 'steady' },
  { key: 'halvar', trait: 'stubborn' },
  { key: 'teyo', trait: 'scout' }
]
// First half in town: two ways to help. Second half outside: what stands at the meeting. Each story is told once for a player.
// cost: solari paid in town; foes: enemies at the meeting; who: brigands, or soldiers of the House he fought;
// kin: a relative who fights beside him and can die; gift: muster orders if the relative lives
const VET_STORIES = {
  debt: { picks: { pay: { cost: 200, foes: 0, kin: false, gift: 0 }, fight: { cost: 0, foes: 3, who: 'brigand', kin: false, gift: 0 } } },
  brother: { picks: { fetch: { cost: 0, foes: 2, who: 'enemy', kin: true, gift: 1 }, leave: { cost: 0, foes: 0, kin: false, gift: 0 } } }
}
const VET_ENDS = ['officer', 'teacher', 'civilian']
// What he sends to the front once he is a civilian, for each new operation of his House
const VET_GIFT = { bread: 8, water: 4 }

// ---------- what a soldier did in a battle ----------
const VET_DEEDS = [['steady', 'alone', 20], ['stubborn', 'low', 8], ['scout', 'first', 2]] // rarest first: [trait, figure, least]
const VET_TOUCH = 24      // blocks: a squad has met the enemy
const VET_CALM = 5        // seconds without an enemy before the next meeting counts
const vetLog = () => ({ men: {}, calm: {} })
const vetGap = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z))
// Once a second. mine: [{ id, q, troop, x, z, hp (0 to 1) }]; foes: [{ x, z }]; mark: where the great gun strikes, or null
function vetWatch(log, mine, foes, mark) {
  const squads = {}
  mine.forEach(m => {
    let was = log.men[m.id], near = 1e9
    foes.forEach(f => { near = Math.min(near, vetGap(m, f)) })
    if (!was) was = log.men[m.id] = { id: m.id, q: m.q, troop: m.troop, alone: 0, low: 0, first: 0, hp: m.hp, min: m.hp, cut: 0, by: '' }
    let cut = was.hp - m.hp
    // the worst blow leaves the mark; thirst also takes health, but far from any enemy
    if (cut > was.cut && (near <= VET_TOUCH || (mark && vetGap(m, mark) <= 5))) {
      was.cut = cut
      was.by = mark && vetGap(m, mark) <= 5 ? 'blast' : near <= 4 ? 'blade' : 'shot'
    }
    was.hp = m.hp
    if (was.by) was.min = Math.min(was.min, m.hp)
    if (was.by && m.hp <= 0.35 && near <= 8) was.low++
    let sq = squads[m.q] = squads[m.q] || { n: 0, one: null, near: 1e9 }
    sq.n++
    if (near < sq.near || !sq.one) { sq.near = near; sq.one = was }
  })
  Object.keys(squads).forEach(id => {
    let sq = squads[id], all = Object.keys(log.men).filter(k => String(log.men[k].q) == id).length
    if (sq.n == 1 && all > 1 && sq.near <= 16) sq.one.alone++
    if (sq.near <= VET_TOUCH) {
      if ((log.calm[id] === undefined ? VET_CALM : log.calm[id]) >= VET_CALM) sq.one.first++
      log.calm[id] = 0
    } else log.calm[id] = (log.calm[id] === undefined ? VET_CALM : log.calm[id]) + 1
  })
}
const vetScar = r => r.by && r.min <= 0.5 ? r.by : ''
const vetBad = r => !!r.by && r.min <= 0.35
// All that a soldier did, the rarest first: [{ trait, n }]
const vetDid = r => VET_DEEDS.filter(d => r[d[1]] >= d[2]).map(d => ({ trait: d[0], n: r[d[1]] }))

// ---------- the men ----------
const vetNew = () => ({ next: 1, by: {} })
const vetOf = (d, who) => d.by[who] ? d.by[who].men : []
function vetEach(d, fn) { Object.keys(d.by).forEach(who => d.by[who].men.forEach(m => fn(m, who))) }
function vetFind(d, id) {
  let out = null
  vetEach(d, (m, who) => { if (m.id == id) out = { m: m, who: who } })
  return out
}
// A row serves once for a player: a dead man is not replaced by another with the same name
const vetRow = (d, who, trait) => vetOf(d, who).length >= VET_MAX ? null
  : VET_MEN.filter(r => r.trait == trait && !vetOf(d, who).some(m => m.key == r.key))[0] || null
const vetFit = (m, day) => !m.end && m.hurt <= day
// Where he is: end, front, walk or town. Only one of them, so he never has two bodies
const vetWhere = m => m.end == 'fallen' ? 'wall' : m.end ? 'town' : m.sq ? 'front' : m.walk ? 'walk' : 'town'

// The next soldier with a name after a battle, or null. alive: ids of those still standing; one at most for a player and a battle.
function vetBest(d, who, log, alive) {
  let best = null
  Object.keys(log.men).filter(id => alive.indexOf(id) >= 0).forEach(id => {
    vetDid(log.men[id]).forEach(x => {
      let rank = VET_DEEDS.map(v => v[0]).indexOf(x.trait)
      if (!vetRow(d, who, x.trait)) return
      if (!best || rank < best.rank || (rank == best.rank && x.n > best.n)) best = { rank: rank, trait: x.trait, n: x.n, r: log.men[id] }
    })
  })
  return best
}
function vetName(d, who, name, best, from, day) {
  const row = vetRow(d, who, best.trait)
  if (!row) return null
  const m = { id: d.next++, key: row.key, trait: row.trait, house: from.house, troop: best.r.troop, foe: from.foe, deed: best.trait, n: best.n,
    scar: vetScar(best.r), hurt: vetBad(best.r) ? day + VET_HURT : 0, go: false, sq: null, walk: false, home: null,
    story: '', step: 0, pick: '', meet: null, left: 0, kin: '', result: '', end: '', side: '', at: '', gave: 0 }
  d.by[who] = d.by[who] || { name: name, men: [] }
  d.by[who].name = name
  d.by[who].men.push(m)
  vetDeal(d, who)
  return m
}
// Each living man takes the first story nobody has; the story of a man who fell before he told it goes to another
function vetDeal(d, who) {
  const men = vetOf(d, who)
  men.forEach(m => {
    if (m.end || m.story) return
    m.story = Object.keys(VET_STORIES).filter(k => !men.some(o => o.story == k))[0] || ''
  })
}
function vetFall(d, id) {
  const f = vetFind(d, id)
  if (!f || f.m.end) return null
  const m = f.m
  m.end = 'fallen'
  m.go = m.walk = false
  m.sq = m.meet = m.down = null
  if (m.step == 0) m.story = ''
  vetDeal(d, f.who)
  return m
}
// To the front: he waits for a squad with soldiers like him
function vetGo(m, day, on) {
  if (!vetFit(m, day) || m.sq || m.walk) return false
  m.go = on
  return true
}
// The man who takes a place in this squad, or null. One named man for a squad.
function vetTakes(d, sq, at, op) {
  let back = null
  // the squad may have passed to another player since: he keeps his place in it
  vetEach(d, m => { if (!m.end && m.sq && m.sq.at == at && m.sq.op == op && m.sq.q == sq.id) back = m })
  if (back) return sq.men.indexOf(back.troop) >= 0 ? back : null
  return vetOf(d, sq.owner).filter(m => !m.end && m.go && !m.sq && !m.walk && sq.men.indexOf(m.troop) >= 0)[0] || null
}

// ---------- outside ----------
function vetWalk(d, who, m, day) {
  if (m.walk) return ''
  if (m.end) return 'none'
  if (m.sq) return 'busy'
  if (m.hurt > day) return 'hurt'
  if (vetOf(d, who).filter(o => o.walk).length >= VET_WITH) return 'two'
  m.hp = vetHp(m, day)
  m.walk = true
  m.go = false
  m.fell = false
  m.down = null
  return ''
}
// His health is his own from one outing to the next: only days at home give it back. Never above what a soldier like him has
const vetHp = (m, day) => m.hp === undefined ? 1 : m.walk ? m.hp : Math.min(1, m.hp + Math.max(0, day - (m.rest || 0)) / VET_HEAL)
function vetRest(m, day) {
  m.walk = false
  m.rest = day
}
// A mortal blow outside. True: he is down and can be raised, once for each outing. at: where he lies
function vetDrop(m, at) {
  if (m.end || !m.walk || m.fell) return false
  m.fell = true
  m.hp = 0
  m.down = { t: VET_DOWN, up: 0, x: at.x, y: at.y, z: at.z }
  return true
}
// One second on the ground; near: his player is beside him, and the time stands still. 'up', 'dead' or ''
function vetLie(m, near, day) {
  const w = m.down
  if (near) {
    w.up++
    if (w.up < VET_LIFT) return ''
    m.down = null
    m.hp = VET_UP
    m.hurt = day + VET_HURT
    return 'up'
  }
  w.up = 0
  w.t--
  return w.t <= 0 ? 'dead' : ''
}
// What his player must learn at the next login, each thing once
function vetNote(d, who, k, m) {
  const q = d.by[who], news = q.news = q.news || []
  if (!news.some(x => x.k == k && x.m == m.key)) news.push({ k: k, m: m.key })
}
function vetNews(d, who) {
  const news = d.by[who] && d.by[who].news || []
  if (news.length) d.by[who].news = []
  return news
}

// ---------- the ground of a meeting ----------
const VET_FLAT = 14       // a place at or under this mark is good: the search ends
// The lower the better. near: blocks between the highest and the lowest ground within 8 blocks, wide: within 24;
// level: from the ground to the feet of the player; wet, rock: what is under the feet; close: he would see them appear
const vetGrade = g => g.near * 2 + g.wide * 0.5 + Math.abs(g.level) * 0.5 + (g.rock ? 4 : 0) + (g.close ? 12 : 0) + (g.wet ? 200 : 0)
// Places for n enemies among the free ones [{ x, y, z }]: on the level of the player first, then near the centre c, two blocks apart
function vetStands(free, c, level, n) {
  const mark = q => Math.abs(q.y - level) * 2 + Math.abs(q.y - c.y) + vetGap(q, c) * 0.25, out = []
  free.slice().sort((a, b) => mark(a) - mark(b)).forEach(q => { if (out.length < n && !out.some(o => vetGap(o, q) < 2)) out.push(q) })
  return out
}

// ---------- his story ----------
const vetAsks = m => !m.end && !!m.story && m.step == 0
function vetPick(m, pick, meet) {
  const st = vetAsks(m) ? VET_STORIES[m.story].picks[pick] : null
  if (!st) return null
  m.step = 1
  m.pick = pick
  m.meet = meet
  m.left = st.foes
  m.kin = st.kin ? 'alive' : ''
  return st
}
const vetTask = m => !m.end && m.step == 1 ? VET_STORIES[m.story].picks[m.pick] : null
// The meeting is over: what became of it, and the muster orders his relative brings
function vetDone(m) {
  const st = vetTask(m)
  if (!st || m.left > 0) return null
  m.step = 2
  m.meet = null
  m.result = m.kin == 'dead' ? 'lost' : m.pick
  return { result: m.result, gift: m.kin == 'dead' ? 0 : st.gift }
}

// ---------- his ending ----------
// Open once his story is over; at once for a man without a story. A wound does not close it, and one ending never needs anything
const vetMay = m => !m.end && !m.sq && !m.walk && (m.story ? m.step == 2 : true)
// facts: { house: a House with soldiers or '', at: colony with a barracks or '' }. '' or the reason why not
function vetEndNo(d, who, m, end, facts) {
  if (VET_ENDS.indexOf(end) < 0 || !vetMay(m)) return 'none'
  if (end == 'officer' && !facts.house) return 'house'
  if (end == 'officer' && vetOf(d, who).some(o => o.end == 'officer')) return 'officer'
  if (end == 'teacher' && !facts.at) return 'barracks'
  if (end == 'teacher') {
    let taken = false
    vetEach(d, o => { if (o.end == 'teacher' && o.at == facts.at) taken = true })
    if (taken) return 'teacher'
  }
  return ''
}
function vetEnd(d, who, m, end, facts) {
  if (vetEndNo(d, who, m, end, facts)) return false
  m.end = end
  m.go = false
  m.side = facts.house
  m.at = end == 'teacher' ? facts.at : ''
  return true
}
// Bread and water of the civilians for a new operation: { bread, water, from: [man] }, once for each man and operation
function vetGifts(d, f) {
  const out = { bread: 0, water: 0, from: [] }
  vetEach(d, m => {
    if (m.end != 'civilian' || m.gave == f.id || (m.side && m.side != f.house)) return
    m.gave = f.id
    out.from.push(m)
    Object.keys(VET_GIFT).forEach(k => { out[k] += VET_GIFT[k] })
  })
  return out
}

// ---------- a body ----------
// The same four numbers each time for a man: the game refuses a second entity with them. The last one also sets
// which of the four outfits of his House he wears (PnjRenderer.java reads it from the UUID).
function vetBody(m, view) {
  const a = 0x5645542D, b = m.id | 0, c = (view ? 0x4000 : 0x4001) << 16 >> 0, row = VET_MEN.map(r => r.key).indexOf(m.key)
  return [a, b, c, a ^ b ^ c ^ ((row & 3) << 3)]
}
