// The company of named soldiers in the game. Rules: dune_veteran_engine.js. docs/LIVING_STORY.md, section 3.3.
// The saved figure of a man is the truth; his body is only a view of it: a figure in town, a soldier of a squad at the front,
// or a soldier who walks with his player. Each body has a UUID of its own, always the same, so a man never stands twice.
// One entry for the battles, vetBattle(s, what, f, b): the front calls it, another system can (see there).

const VET_SESSION = 'vets' + Math.floor(Math.random() * 1e9)
const VET_TOWN = 48             // blocks from the centre of the town where he takes his place
const VET_EDGE = 90             // guards of a colony strike at soldiers: with a player he only stands beyond this
const VET_MEET = [165, 190]     // blocks from the centre of the town to a meeting
const VET_FAR = [420, 480]      // the same for a meeting that is a journey
const VET_SEEN = 28, VET_SIGN = 50 // blocks from the meeting: they come out; a scout sees them
const VET_NEAR = 112, VET_LAST = 64 // blocks from the meeting: its ground is looked for; the best one found is taken
const VET_CAMP = 64             // blocks from a camp or a fortress to a meeting: its guards would join in
const VET_JOIN = 12             // blocks from the brother: he keeps under cover until his rescuers are there
const VET_BESIDE = 3            // blocks from a man on the ground to raise him
const VET_LOST = 64, VET_WAIT = 15 // blocks and seconds after which a man without his player goes home
const VET_LOOK = { atreides: 'atreides', harkonnen: 'harkonnen', corrino: 'corrino', fremen: 'fremen', smugglers: 'contrebande' }
const VET_JOBS = { officer: 'noble', teacher: 'teacher', civilian: 'citizen' }
const VET_SHARE = ['dune_front', 'dune_battle', 'dune_field', 'dop', 'drd', 'dco'] // soldiers of the other systems, for the common limit
const VET_TROOPS = ['atreides_trooper', 'harkonnen_trooper', 'harkonnen_rifleman', 'corrino_trooper', 'fremen_warrior', 'fremen_rifleman',
  'smuggler_trooper', 'brigand', 'brigand_rifleman']
// In memory only. log: the battle under way; fell: men dead in it; stay: orders a man put off; lost, at, meet: the walks
// sway: what the trait of a man makes of his order just now; cmd: the last order of each squad; said: who has explained himself
const vetMem = { summoning: false, log: null, fell: [], dead: {}, seen: [], who: {}, wave: 0, quiet: 0, still: true, walks: false, stay: {}, lost: {}, at: {}, meet: {}, sway: {}, cmd: {}, said: {}, tagged: [], live: 0, clock: 0 }

const vetGet = s => frontJson(s, 'dune_vets', null) || vetNew()
const vetPut = (s, d) => frontKeep(s, 'dune_vets', d)
const vetTeach = (s, colony) => { const c = companyGet(s); c.teach = c.teach || {}; c.teach[colony] = 1; companyPut(s, c) }
const vetDay = s => warGet(s).day
const vetHouse = p => { const h = getFaction(p); return h && FRONT_SQUADS[h] ? String(h) : '' }
const vetTell = (s, who, text, color) => { const p = frontOnline(s, who); if (p) p.tell(text.color(color)) }
// Something he must know even if he is away: kept in the save, told at his next login
const vetWord = (s, d, who, k, m) => { if (frontOnline(s, who)) vetTell(s, who, TR(VET_WORDS[k][0], vetCalled(m)), VET_WORDS[k][2]); else vetNote(d, who, k, m) }
const VET_WORDS = { home: ['vet.home', 'vet.news.home', 'gray'], fell: ['vet.fell', 'vet.fell', 'red'] } // now, later, colour
const vetCalled = m => TR('vet.name.' + m.key)
const vetState = (m, day) => {
  if (m.end) return TR('vet.state.' + m.end)
  if (m.sq) return TR('vet.state.front')
  if (m.down) return TR('vet.state.down', m.down.t)
  if (m.walk) return TR('vet.state.walk')
  if (m.hurt > day) return TR('vet.state.hurt', m.hurt - day)
  if (m.go) return TR('vet.state.go')
  return m.home ? TR('vet.state.town', m.home.x, m.home.z) : TR('vet.state.away')
}

// ---------- bodies ----------
function vetNbt(m, view, name, job, tags) {
  name.insertion = `dune:${VET_LOOK[m.house] || 'contrebande'}/${job}`
  return `UUID:[I;${vetBody(m, view).join(',')}],CustomName:'${JSON.stringify(name)}',Tags:[${tags.map(t => '"' + t + '"').join(',')}]`
}
function vetRun(s, cmd) {
  vetMem.summoning = true
  try { frontRun(s, cmd) } finally { vetMem.summoning = false }
}
// One walk over the entities: his own, and how many soldiers stand on the planet
function vetScan(s) {
  const ix = { view: {}, walk: {}, kin: {}, foes: {}, npc: {}, near: [], wall: [], all: 0 }
  let mine = 0
  frontLevel(s).getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.isEmpty()) return
    if (tags.contains('vet_wall')) { if (tags.contains(VET_SESSION)) ix.wall.push(en); else en.discard(); return }
    if (!en.isAlive()) return
    if (followIsFoe(tags)) ix.near.push(en)
    if (!tags.contains('dune_vet')) { if (VET_SHARE.some(t => tags.contains(t) == true)) ix.all++; return }
    if (!tags.contains(VET_SESSION)) { en.discard(); return }
    let id = 0
    tags.forEach(t => { if (String(t).indexOf('vetm_') == 0) id = Number(String(t).substring(5)) })
    if (tags.contains('vet_view')) { ix.view[id] = en; return }
    if (tags.contains('vet_npc')) { ix.npc[id] = en; return }
    mine++
    if (tags.contains('vet_foe')) (ix.foes[id] = ix.foes[id] || []).push(en)
    else ix[tags.contains('vet_kin') ? 'kin' : 'walk'][id] = en
  })
  ix.all += mine
  vetMem.live = mine
  return ix
}
// Soldiers of this system, for the limits of the others
const vetLive = () => vetMem.live
const vetLoaded = (s, x, z) => frontLevel(s).isLoaded(new FrontPos(Math.floor(x), 64, Math.floor(z))) == true
function vetRoom(s, ix) {
  const set = s.persistentData.getInt('dune_front_soldiers')
  return (set > 0 ? set : 120) - ix.all
}
// at: { x, y, z }; p: whom he follows, or null
function vetSoldier(s, ix, troop, side, at, order, p, nbt) {
  if (!vetLoaded(s, at.x, at.z) || vetRoom(s, ix) <= 0) return false
  vetRun(s, `summon dune_creatures:${troop} ${at.x} ${at.y} ${at.z} {DuneSide:"${side}",DuneGroup:"0",DuneOrder:"${order}",` +
    `DunePost:[I;${Math.floor(p ? p.x : at.x)},${Math.floor(p ? p.y : at.y)},${Math.floor(p ? p.z : at.z)}]${order == 'follow' ? ',DuneLeader:' + fieldUuid(p) : ''},PersistenceRequired:1b,${nbt}}`)
  ix.all++
  vetMem.live++
  return true
}
// A body read back from a chunk is a copy of before: the clock makes the right one. At the front, one of this session stays
Array.from(['minecraft:villager'].concat(VET_TROOPS.map(t => 'dune_creatures:' + t))).forEach(type => {
  EntityEvents.spawned(type, e => {
    if (vetMem.summoning) return
    const tags = e.entity.getTags()
    if (tags.contains('dune_vet') || (tags.contains('vet_man') && !tags.contains(FRONT_SESSION))) e.cancel()
  })
})

// ---------- a battle ----------
// The entry for every battle. f: { id, house, foe, squads: [{ id, owner, men: [troop], post }] }.
//   'stand'  b: { q }                  the soldiers of a squad have just appeared: a named man takes the place of one of them
//   'second' b: { mine, foes, mark, wave }   once a second, both sides as entities
//   'order'  b: { q, p, order, men, to }     the player p gave this order to the squad
//   'fell'   b: { q, en }              a soldier of the squad died
//   'end'    b: { result, by }         by: ids of the players who fought. Before the soldiers are taken away
//   'forget' b: {}                     the battle begins again from its start: nothing of it happened
// Beside the front, b also has: tag (of a squad, before its number; the front: 'dfq'), at (name of the system; 'front'),
//   follows(q): id of the player followed or '', back(q): { x, z } of its post, free(q): it follows no more, body(man, old): puts him in the place of old
function vetBattle(s, what, f, b) {
  if (what == 'forget') { vetMem.log = null; vetMem.fell = []; vetMem.stay = {}; vetMem.sway = {}; vetMem.cmd = {}; vetMem.said = {}; return }
  b.tag = b.tag || 'dfq'
  b.at = b.at || 'front'
  if (what == 'second') vetFight(s, f, b)
  else if (what == 'stand') vetStand(s, f, b)
  else if (what == 'order') vetOrdered(s, f, b)
  else if (what == 'fell') vetFell(s, b)
  else if (what == 'end') vetAfter(s, f, b)
}
const vetIdOf = en => {
  let id = 0
  en.getTags().forEach(t => { if (String(t).indexOf('vetm_') == 0) id = Number(String(t).substring(5)) })
  return id
}
function vetFrontBody(s, f, q, m, old) {
  const nbt = vetNbt(m, false, TO('vet.name.' + m.key), 'knight', []).replace(/,Tags:\[\]$/, '')
  vetMem.summoning = true
  try { frontSummon(s, f.id, m.troop, 'ours', q.id, old, old, 'hold', ',' + nbt, `,"dfq${q.id}","vet_man","vetm_${m.id}"`) } finally { vetMem.summoning = false }
}
function vetStand(s, f, b) {
  const d = vetGet(s), q = b.q, m = vetTakes(d, q, b.at, f.id)
  if (!m) return
  const men = frontSoldiers(s, b.tag + q.id)
  if (men.some(en => vetIdOf(en) == m.id)) return
  const old = men.filter(en => String(en.type) == 'dune_creatures:' + m.troop && !vetIdOf(en))[0]
  if (!old) return
  // his figure in town goes first, then he takes the place: the squad never has one man more
  frontSoldiers(s, 'dune_vet').forEach(en => { if (vetIdOf(en) == m.id) en.discard() })
  if (b.body) b.body(m, old)
  else vetFrontBody(s, f, q, m, old)
  if (!frontSoldiers(s, 'vetm_' + m.id).length) return // his ground is not there: he waits for the next squad
  old.discard()
  const fresh = !m.sq
  m.sq = { op: f.id, q: q.id, at: b.at }
  m.go = false
  vetPut(s, d)
  if (fresh) vetTell(s, q.owner, TR('vet.joins', vetCalled(m), q.id), 'green')
}
// An order he puts off. Near an enemy the stubborn one neither follows nor gives ground; nobody but his player commands him
function vetOrdered(s, f, b) {
  const en = b.men.filter(x => vetIdOf(x) > 0)[0]
  // the order given now is the one a man goes back to when his trait lets him go
  if (b.q) vetMem.cmd[f.id + ':' + b.q.id] = { order: b.order, to: b.to, lead: b.order == 'follow' ? frontId(b.p) : '' }
  b.men.forEach(x => {
    let id = vetIdOf(x)
    if (!vetMem.sway[id]) return
    delete vetMem.sway[id]
    x.removeTag('vet_stay')
  })
  if (!en) return
  const hit = vetFind(vetGet(s), vetIdOf(en))
  if (!hit) return
  const id = hit.m.id
  delete vetMem.stay[id]
  en.removeTag('vet_stay')
  const other = hit.who != frontId(b.p)
  if (!other && (hit.m.trait != 'stubborn' || b.order == 'attack' || !vetPressed(en, b.foes || frontSoldiers(s, 'dune_front_theirs')))) return
  vetMem.stay[id] = { other: other, order: b.order, to: b.to, lead: b.order == 'follow' ? frontId(b.p) : '' }
  en.addTag('vet_stay')
  en.frontOrder('hold', en.x, en.y, en.z, '')
  b.p.tell((other ? TR('vet.no.other', vetCalled(hit.m), vetOwner(s, hit.who)) : TR('vet.say.stubborn', vetCalled(hit.m))).color('yellow'))
}
const vetPressed = (en, foes) => foes.some(x => followGap(x, en) <= 16)
function vetFight(s, f, b) {
  const log = vetMem.log = vetMem.log || vetLog(), mine = [], named = []
  b.mine.forEach(en => {
    let tags = en.getTags(), q = f.squads.filter(x => tags.contains(b.tag + x.id) == true)[0]
    if (!q) return
    let id = String(en.uuid), p = frontOnline(s, q.owner)
    mine.push({ id: id, q: q.id, troop: String(en.type).replace('dune_creatures:', ''), x: en.x, z: en.z, hp: en.getHealth() / Math.max(1, en.getMaxHealth()),
      lead: p && p.isAlive() && String(p.level.dimension) == FRONT_DIM ? { x: p.x, z: p.z } : null })
    if (tags.contains('vet_man')) { vetMem.who[id] = vetIdOf(en); named.push({ en: en, q: q, id: vetIdOf(en) }) }
  })
  vetWatch(log, mine, b.foes.map(x => ({ x: x.x, z: x.z, gun: vetGun(x) })), b.mark || null)
  vetMem.seen = mine.map(x => x.id)
  // a new wave, or enemies again after a quiet moment
  vetMem.quiet = b.foes.length ? 0 : vetMem.quiet + 1
  const wave = b.foes.length > 0 && (b.wave != vetMem.wave || vetMem.still)
  if (b.foes.length) { vetMem.wave = b.wave; vetMem.still = false }
  else if (vetMem.quiet >= VET_CALM) { vetMem.still = true; vetMem.said = {} }
  if (!named.length) return
  const d = vetGet(s)
  named.forEach(x => {
    let hit = vetFind(d, x.id)
    if (!hit) return
    let m = hit.m, en = x.en, stay = vetMem.stay[m.id]
    if (stay && !stay.other && !vetPressed(en, b.foes)) {
      delete vetMem.stay[m.id]
      en.removeTag('vet_stay')
      en.frontOrder(stay.order, stay.to.x, stay.to.y, stay.to.z, stay.lead)
    }
    if (m.trait == 'scout' && wave) {
      let first = b.foes.slice().sort((v, w) => followGap(v, en) - followGap(w, en))[0]
      vetTell(s, hit.who, TR('vet.say.scout', vetCalled(m), b.foes.length, direction(first.x - en.x, first.z - en.z)), 'aqua')
    }
    if (m.trait == 'steady') vetSteady(s, f, b, x, m, hit.who)
    else if (!vetMem.stay[m.id]) vetSway(s, f, b, x, m, hit.who)
  })
}
const vetGun = en => String(en.type).indexOf('rifleman') >= 0
const vetNearest = (en, list) => list.reduce((best, x) => { const gap = followGap(x, en); return !best || gap < best.gap ? { x: x.x, z: x.z, gap: gap } : best }, null)
// What vetWant reads for one man. order: the one he was given; p: his player, or null
function vetSee(en, order, foes, p, mates) {
  const hurt = mates.filter(o => String(o.uuid) != String(en.uuid) && o.getHealth() < o.getMaxHealth() * 0.5)
  return { order: order, at: { x: en.x, z: en.z }, hp: en.getHealth() / Math.max(1, en.getMaxHealth()), foe: vetNearest(en, foes), gun: vetNearest(en, foes.filter(vetGun)),
    lead: p ? { x: p.x, z: p.z, gap: followGap(p, en), foe: (vetNearest(p, foes) || { gap: 1e9 }).gap } : null, mate: vetNearest(en, hurt), on: false }
}
// He takes the order of his trait; true while he does. It is said once for an engagement
function vetObey(s, en, m, who, w, leader) {
  const sway = vetMem.sway[m.id]
  if (sway && sway.order == w.order && Math.hypot(sway.x - w.to.x, sway.z - w.to.z) <= (w.order == 'hold' && m.trait == 'cautious' ? 1e9 : 4) && String(en.frontOrderName()) == w.order) return true
  // a man who draws back keeps to the place he chose first
  const to = sway && sway.order == 'hold' && w.order == 'hold' && m.trait == 'cautious' ? sway : w.to
  const x = Math.floor(to.x), z = Math.floor(to.z), y = vetLoaded(s, x, z) ? frontHigh(frontLevel(s), x, z) : en.y
  vetMem.sway[m.id] = { order: w.order, x: to.x, z: to.z, from: sway ? sway.from : String(en.frontOrderName()) }
  en.frontOrder(w.order, to.x, y, to.z, w.order == 'follow' && leader ? String(leader.uuid) : '')
  if (!vetMem.said[m.id]) { vetMem.said[m.id] = true; vetTell(s, who, TR('vet.say.' + m.trait, vetCalled(m)), 'aqua') }
  return true
}
// At the front: the trait of a man against the order of his squad. When it lets go, he takes up the order again
function vetSway(s, f, b, x, m, who) {
  const en = x.en, key = f.id + ':' + x.q.id, lid = b.follows ? b.follows(x.q) : frontMem.follow[key]
  const owner = frontOnline(s, x.q.owner), sway = vetMem.sway[m.id]
  const p = owner && owner.isAlive() && String(owner.level.dimension) == FRONT_DIM ? owner : null
  const seen = vetSee(en, sway ? sway.from : String(en.frontOrderName()), b.foes, p, b.mine.filter(o => o.getTags().contains(b.tag + x.q.id)))
  seen.on = !!sway
  const want = vetWant(m.trait, seen)
  if (want) {
    if (vetObey(s, en, m, who, want, p)) en.addTag('vet_stay') // the follow of his squad does not take him back
    return
  }
  if (!sway) return
  delete vetMem.sway[m.id]
  en.removeTag('vet_stay')
  const lead = lid ? frontOnline(s, lid) : null
  if (lead) return en.frontOrder('follow', lead.x, lead.y, lead.z, String(lead.uuid))
  let cmd = vetMem.cmd[key]
  let at = cmd && cmd.order != 'follow' ? cmd.to : b.back ? b.back(x.q) : frontPostAt(frontSite(s), f, x.q.post)
  if (!at || !isFinite(at.x) || !isFinite(at.z)) at = { x: en.x, z: en.z }
  en.frontOrder(cmd && cmd.order != 'follow' ? cmd.order : 'hold', at.x, frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z)), at.z, '')
}
// The player he follows is dead or far: the squad does not stay where it was left, he takes it back to its post
function vetSteady(s, f, b, x, m, who) {
  const key = f.id + ':' + x.q.id, id = b.follows ? b.follows(x.q) : frontMem.follow[key]
  if (!id) return
  const p = frontOnline(s, id)
  if (p && p.isAlive() && String(p.level.dimension) == FRONT_DIM && followGap(p, x.en) <= 32) return
  const at = b.back ? b.back(x.q) : frontPostAt(frontSite(s), f, x.q.post)
  if (!at || !isFinite(at.x) || !isFinite(at.z)) return
  if (b.free) b.free(x.q)
  else frontMem.follow[key] = ''
  const y = frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z))
  b.mine.forEach(en => { if (en.getTags().contains(b.tag + x.q.id)) en.frontOrder('hold', at.x, y, at.z, '') })
  vetTell(s, who, TR('vet.say.steady', vetCalled(m)), 'aqua')
}
function vetFell(s, b) {
  const id = vetIdOf(b.en)
  if (vetMem.log) vetMem.dead[String(b.en.uuid)] = true
  if (!id) return
  // in a battle he is dead when it is over: one that begins again gives him back
  if (vetMem.log) vetMem.fell.push(id)
  else vetBury(s, id)
}
function vetBury(s, id) {
  const d = vetGet(s), hit = vetFind(d, id)
  if (!hit || !vetFall(d, id)) return
  vetWord(s, d, hit.who, 'fell', hit.m)
  vetPut(s, d)
}
function vetAfter(s, f, b) {
  const log = vetMem.log, day = vetDay(s), fell = vetMem.fell, dead = vetMem.dead
  const alive = vetMem.seen.filter(id => !dead[id]), rec = {}
  Object.keys(vetMem.who).forEach(id => { rec[vetMem.who[id]] = log ? log.men[id] : null })
  const known = alive.filter(id => vetMem.who[id])
  vetMem.log = null
  vetMem.fell = []
  vetMem.dead = {}
  vetMem.seen = []
  vetMem.who = {}
  vetMem.stay = {}
  vetMem.sway = {}
  vetMem.cmd = {}
  vetMem.said = {}
  vetMem.wave = vetMem.quiet = 0
  vetMem.still = true
  fell.forEach(id => vetBury(s, id))
  const d = vetGet(s)
  vetEach(d, (m, who) => {
    if (!m.sq || m.sq.at != b.at || m.sq.op != f.id) return
    m.sq = null
    let r = rec[m.id]
    if (!r) return
    let did = vetDid(r)[0], scar = m.scar ? '' : vetScar(r)
    vetTell(s, who, did ? TR('vet.report', vetCalled(m), TR('vet.deed.' + did.trait, did.n)) : TR('vet.back', vetCalled(m)), 'gold')
    if (scar) { m.scar = scar; vetTell(s, who, TR('vet.scar.' + scar), 'gray') }
    if (vetBad(r)) { m.hurt = day + VET_HURT; vetTell(s, who, TR('vet.hurt', vetCalled(m), VET_HURT), 'red') }
  })
  // a new name: only a battle that was fought to its end, one for each player who was there
  if (log && (b.result == 'won' || b.result == 'lost')) b.by.forEach(who => {
    let own = {}
    f.squads.filter(q => q.owner == who).forEach(q => { own[String(q.id)] = true })
    if (!frontOnline(s, who)) return
    let best = vetBest(d, who, log, alive.filter(id => known.indexOf(id) < 0 && own[String(log.men[id].q)]))
    if (!best) return
    let p = frontOnline(s, who)
    let house = Object.keys(FRONT_SQUADS).filter(h => FRONT_SQUADS[h].indexOf(best.r.troop) >= 0)[0] || f.house
    let m = vetName(d, who, String(p.username), best, { house: house, foe: f.foe }, day)
    if (!m) return
    p.tell(TR('vet.report', vetCalled(m), TR('vet.deed.' + m.deed, m.n)).color('gold'))
    p.tell(TR('vet.named', vetCalled(m)).color('green'))
    if (typeof duneQuestMark == 'function') duneQuestMark(s, p, 'veteran') // dune_quest_marks.js
    if (m.scar) p.tell(TR('vet.scar.' + m.scar).color('gray'))
    if (m.hurt > day) p.tell(TR('vet.hurt', vetCalled(m), VET_HURT).color('red'))
    dvTellraw(s, p, [dvButton('vet.button.card', 'green', '/dune_vet')])
  })
  vetPut(s, d)
}

// ---------- in town ----------
const vetOwner = (s, who) => { const q = vetGet(s).by[who]; return Text.of(q ? q.name : '') }
// The colony of the player nearest to him; without one, the first camp of everybody: no man is without a place
function vetTown(s, p) {
  const all = companyBarracks(s, p).sort((a, b) => frontFar(p, a.x, a.z) - frontFar(p, b.x, b.z))
  if (all.length) return all[0]
  const o = duneOrigin(s)
  return { x: o.x, z: o.z, level: 0, id: '' }
}
// A free place under the sky, on the floor of the player, a few steps from the centre. No block is changed
function vetSpot(s, p, town, taken) {
  const level = frontLevel(s)
  for (let r = 6; r <= 26; r += 4) for (let i = 0; i < 12; i++) {
    let a = (i + r) * Math.PI / 6, x = Math.floor(town.x + Math.cos(a) * r), z = Math.floor(town.z + Math.sin(a) * r)
    if (!vetLoaded(s, x, z) || taken.some(t => Math.hypot(t.x - x, t.z - z) < 3)) continue
    let y = frontHigh(level, x, z)
    if (Math.abs(y - p.y) <= 4 && dvSafe(level, x, y, z)) return { x: x, y: y, z: z }
  }
  return null
}
function vetTownSecond(s, d, ix) {
  let changed = false
  const here = {}, taken = []
  vetEach(d, m => { if (m.home) taken.push(m.home) })
  Object.keys(d.by).forEach(who => {
    let p = frontOnline(s, who)
    if (!p || String(p.level.dimension) != FRONT_DIM) return
    let men = d.by[who].men, town = null
    men.filter(m => vetWhere(m) == 'town').forEach(m => {
      town = town || vetTown(s, p)
      // the town has moved, or something was built in his place
      if (m.home && (Math.hypot(m.home.x - town.x, m.home.z - town.z) > 128 && frontFar(p, town.x, town.z) <= VET_TOWN ||
        frontFar(p, m.home.x, m.home.z) <= VET_LOST && vetLoaded(s, m.home.x, m.home.z) && !dvSafe(frontLevel(s), m.home.x, m.home.y, m.home.z))) { m.home = null; changed = true }
      if (!m.home && frontFar(p, town.x, town.z) <= VET_TOWN) {
        m.home = vetSpot(s, p, town, taken)
        if (m.home) { taken.push(m.home); changed = true }
      }
    })
  })
  vetEach(d, m => {
    if (vetWhere(m) != 'town' || !m.home) return
    let job = VET_JOBS[m.end] || 'knight', was = ix.view[m.id]
    if (was && was.getTags().contains('vetj_' + job) && Math.abs(was.x - m.home.x - 0.5) < 1 && Math.abs(was.z - m.home.z - 0.5) < 1) { here[m.id] = true; return }
    if (was) { was.discard(); delete ix.view[m.id] }
    if (!joueurs(s).some(p => frontFar(p, m.home.x, m.home.z) <= VET_LOST) || !vetLoaded(s, m.home.x, m.home.z)) return
    here[m.id] = true
    let name = TO('vet.name.' + m.key)
    name.insertion = `dune:${VET_LOOK[m.house] || 'contrebande'}/${job}`
    vetRun(s, `summon minecraft:villager ${m.home.x + 0.5} ${m.home.y} ${m.home.z + 0.5} {NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,Offers:{Recipes:[]},` +
      `UUID:[I;${vetBody(m, true).join(',')}],CustomName:'${JSON.stringify(name)}',CustomNameVisible:1b,Tags:["dune_vet","vet_view","vetj_${job}","vetm_${m.id}","${VET_SESSION}"]}`)
  })
  Object.keys(ix.view).forEach(id => { if (!here[id]) ix.view[id].discard() })
  return changed
}

// ---------- his card ----------
function vetCard(s, p) {
  const men = vetOf(vetGet(s), frontId(p)), day = vetDay(s)
  if (!men.length) { p.tell(TR('vet.none').color('gray')); return }
  if (typeof duneQuestMark == 'function') duneQuestMark(s, p, 'veteran') // men named before the quest existed
  men.forEach(m => p.tell(TR('vet.line', vetCalled(m).color('gold'), TR('vet.trait.' + m.trait), vetState(m, day)).color('gray')))
  const row = []
  men.forEach((m, i) => { if (m.end != 'fallen') row.push(dvButton('vet.button.talk', 'green', '/dune_vet talk ' + (i + 1), TO('vet.name.' + m.key)), ' ') })
  if (typeof trlFuneralRow == 'function') trlFuneralRow(s, p, row)   // dune_trail.js: the rites of the fallen
  dvTellraw(s, p, row.concat([dvButton('vet.button.wall', 'gray', '/dune_vet wall')]))
}
function vetWall(s, p) {
  const d = vetGet(s)
  let any = false
  vetEach(d, (m, who) => {
    if (!m.end) return
    if (!any) p.tell(TR('vet.wall').color('gold'))
    any = true
    p.tell(TR('vet.line', vetCalled(m).color('gold'), Text.of(d.by[who].name), TR('vet.state.' + m.end)).color('gray'))
  })
  if (!any) return p.tell(TR('vet.wall.none').color('gray'))
  dvTellraw(s, p, [dvButton('vet.button.here', 'gold', '/dune_vet here')])
}
// The names written where a player wants them: floating words, no block is changed. One wall for the world
function vetHere(s, p) {
  const d = vetGet(s)
  let any = false
  vetEach(d, m => { if (m.end) any = true })
  if (!any) return p.tell(TR('vet.wall.none').color('gray'))
  if (String(p.level.dimension) != FRONT_DIM) return p.tell(TR('vet.no.far').color('red'))
  d.wall = { x: Math.floor(p.x) + 0.5, y: Math.floor(p.y) + 1, z: Math.floor(p.z) + 0.5 }
  vetPut(s, d)
  p.tell(TR('vet.wall.here').color('green'))
}
// Inside quotes a command takes a backslash only before a quote or another backslash
const vetQuoted = lines => JSON.stringify([''].concat(lines)).replace(/\\/g, '\\\\').replace(/'/g, "\\'")
// Looked at every five seconds: written again when a name is added, never twice
function vetWallSecond(s, d, ix) {
  const w = d.wall
  if (!w || !joueurs(s).some(p => frontFar(p, w.x, w.z) <= VET_LOST) || !vetLoaded(s, w.x, w.z)) return
  const lines = [TO('vet.wall')], ids = []
  vetEach(d, (m, who) => {
    if (!m.end) return
    ids.push(m.id)
    lines.push('\n', TO('vet.line', TO('vet.name.' + m.key), d.by[who].name, TO('vet.state.' + m.end)))
  })
  const mark = 'vetw_' + Math.floor(w.x) + '_' + Math.floor(w.z) + '_' + ids.join('_')
  if (ix.wall.length == 1 && ix.wall[0].getTags().contains(mark)) return
  ix.wall.forEach(en => en.discard())
  if (!ids.length) return
  vetRun(s, `summon minecraft:text_display ${w.x} ${w.y} ${w.z} {billboard:"center",line_width:400,text:'${vetQuoted(lines)}',Tags:["vet_wall","${mark}","${VET_SESSION}"]}`)
}
// Twelve men and an ending for each: said once
function vetWhole(s, d) {
  let changed = false
  Object.keys(d.by).forEach(who => {
    let q = d.by[who]
    if (q.whole || q.men.length < VET_MAX || q.men.some(m => !m.end) || !frontOnline(s, who)) return
    q.whole = changed = true
    vetTell(s, who, TR('vet.company'), 'gold')
  })
  return changed
}
const vetFacts = (s, p) => {
  const yard = companyBarracks(s, p).filter(c => c.level > 0)[0]
  return { house: vetHouse(p), at: yard ? yard.id : '' }
}
function vetWay(p, m) {
  const far = frontFar(p, m.meet.x, m.meet.z)
  if (far < 1e6) p.tell(TR('vet.meet', vetCalled(m), Math.round(far), direction(m.meet.x - p.x, m.meet.z - p.z)).color('yellow'))
}
function vetTalk(s, p, i) {
  const d = vetGet(s), who = frontId(p), m = vetOf(d, who)[i - 1], day = vetDay(s)
  if (!m) { p.tell(TR('vet.no.none').color('red')); return }
  const cmd = x => '/dune_vet ' + x + ' ' + i
  p.tell(TR('vet.line', vetCalled(m).color('gold'), TR('vet.trait.' + m.trait), vetState(m, day)).color('white'))
  p.tell(TR('vet.deed.' + m.deed, m.n).color('gray'))
  if (m.scar) p.tell(TR('vet.scar.' + m.scar).color('gray'))
  p.tell(TR('vet.from.' + vetOrigin(m.key)).color('gray'))
  if (m.result) p.tell(TR('vet.done.' + m.story + '.' + m.result, vetCalled(m)).color('gray'))
  if (m.end) return
  p.tell(TR('vet.tell.' + m.trait).color('gray'))
  if (vetHp(m, day) < 1 && !m.down) p.tell(TR('vet.health', Math.ceil(vetHp(m, day) * 100)).color('gray'))
  if (vetAsks(m) && !m.sq) {
    p.tell(TR('vet.ask.' + m.story, vetCalled(m)).color('yellow'))
    Object.keys(VET_STORIES[m.story].picks).forEach(k => {
      let cost = VET_STORIES[m.story].picks[k].cost
      dvTellraw(s, p, [cost ? dvButton('vet.pick.' + k, 'green', cmd('pick ' + k), cost) : dvButton('vet.pick.' + k, 'green', cmd('pick ' + k)), ' ', Object.assign(TO('vet.tell.' + k), { color: 'gray' })])
    })
  }
  if (vetTask(m)) vetWay(p, m)
  if (vetMay(m)) {
    p.tell(TR('vet.end', vetCalled(m)).color('yellow'))
    let facts = vetFacts(s, p)
    VET_ENDS.forEach(k => {
      let no = vetEndNo(d, who, m, k, facts)
      dvTellraw(s, p, [dvButton('vet.end.' + k, no ? 'dark_gray' : 'green', cmd('end ' + k)), ' ', Object.assign(TO(no ? 'vet.no.' + no : 'vet.tell.' + k), { color: 'gray' })])
    })
  }
  const row = []
  if (m.walk) row.push(dvButton('vet.button.home', 'yellow', cmd('home')))
  else if (m.go || m.sq) row.push(dvButton('vet.button.keep', 'yellow', cmd('keep')))
  else if (vetFit(m, day)) row.push(dvButton('vet.button.come', 'aqua', cmd('come')), ' ', dvButton('vet.button.go', 'red', cmd('go')))
  if (!row.length) return
  dvTellraw(s, p, row)
  p.tell(TR('vet.risk').color('gray'))
}
// All that a player asks of a man goes through here: his own list only, so nobody commands the man of another
function vetAct(s, p, i, what, arg) {
  const d = vetGet(s), who = frontId(p), m = vetOf(d, who)[i - 1], day = vetDay(s)
  const no = (key, n) => { p.tell((n ? TR('vet.no.' + key, n) : TR('vet.no.' + key)).color('red')) }
  if (!m || m.end) return no('none')
  if (what == 'go') {
    if (!vetGo(m, day, true)) return no(m.hurt > day ? 'hurt' : 'busy')
    vetPut(s, d)
    p.tell(TR('vet.goes', vetCalled(m)).color('green'))
    let f = warGet(s).front
    // a squad that already waits at the front; in a battle nobody changes place
    if (f && f.state == 'open') f.squads.filter(q => q.owner == who && q.men.length && frontMem.spawned[f.id + ':' + q.id]).forEach(q => vetBattle(s, 'stand', f, { q: q }))
    return
  }
  if (what == 'keep') {
    if (m.sq && !vetLeave(s, m)) return no('busy')
    m.go = false
    m.sq = null
    vetPut(s, d)
    return p.tell(TR('vet.home', vetCalled(m)).color('gray'))
  }
  if (what == 'come') {
    if (String(p.level.dimension) != FRONT_DIM) return no('far')
    let why = vetWalk(d, who, m, day)
    if (why) return no(why)
    vetPut(s, d)
    return p.tell(TR('vet.comes', vetCalled(m)).color('green'))
  }
  if (what == 'home') {
    if (!m.walk) return
    if (m.down) return no('down') // nobody is carried home by a word
    vetHome(s, d, who, m)
    return vetPut(s, d)
  }
  if (what == 'pick') {
    if (String(p.level.dimension) != FRONT_DIM) return no('far')
    let st = vetAsks(m) && !m.sq ? VET_STORIES[m.story].picks[arg] : null
    if (!st) return no('none')
    let item = st.pay ? FRONT_NEEDS[st.pay].item : 'dune:solari'
    if (st.cost && dvCount(p, item) < st.cost) return no(st.pay || 'solari', st.cost)
    vetPick(m, arg, vetMeetAt(s, p, VET_STORIES[m.story].far))
    vetPut(s, d) // chosen before it is paid: never twice
    if (st.cost) dvTake(p, item, st.cost, 'veteran')
    return vetWay(p, m)
  }
  if (what == 'end') {
    let facts = vetFacts(s, p), why = vetEndNo(d, who, m, arg, facts)
    if (why) return no(why)
    vetEnd(d, who, m, arg, facts)
    vetPut(s, d)
    if (arg == 'officer') companyOfficer(s, p, facts.house)
    if (arg == 'teacher') vetTeach(s, facts.at)
    s.tell(TR('vet.ended', vetCalled(m), Text.of(String(p.username)), TR('vet.state.' + arg)).color('gold'))
  }
}
// Back from a squad that waits: an unnamed soldier takes his place again. Not during a battle
function vetLeave(s, m) {
  const f = warGet(s).front
  if (m.sq.at != 'front' || !f || f.id != m.sq.op) return m.sq.at == 'front'
  if (f.state != 'open' || frontMem.muster) return false
  const en = frontSoldiers(s, 'vetm_' + m.id)[0]
  if (!en) return true
  frontSummon(s, f.id, m.troop, 'ours', m.sq.q, en, en, 'hold', '', `,"dfq${m.sq.q}"`)
  en.discard()
  return true
}

// ---------- outside ----------
// Far from the colonies, whose guards would join in, and from the front
function vetMeetFree(s) {
  const all = frontColonies(s), site = frontSite(s)
  return at => !all.some(c => Math.hypot(c.x - at.x, c.z - at.z) < VET_EDGE + VET_SEEN) && !(site && Math.hypot(site.x - at.x, site.z - at.z) < 160)
}
// Inside the reach of a camp: the camps that are known, and every guard that stands in loaded ground (worldgen fortresses)
function vetCamped(s) {
  const all = frontSoldiers(s, 'dune_camp').map(g => ({ x: g.x, z: g.z }))
  if (typeof getCamps == 'function') getCamps(s).forEach(c => { if (c.dim == FRONT_DIM) all.push({ x: c.x, z: c.z }) })
  return at => all.some(c => Math.hypot(c.x - at.x, c.z - at.z) < VET_CAMP)
}
// The mark of a ground (vetGrade), or -1 while a part of it is not loaded: a height read there would be false
function vetGround(s, x, z, p) {
  const level = frontLevel(s)
  let low = 9999, high = -9999, wet = false
  for (let i = -24; i <= 24; i += 8) for (let j = -24; j <= 24; j += 8) {
    if (!vetLoaded(s, x + i, z + j)) return -1
    let y = frontHigh(level, x + i, z + j)
    low = Math.min(low, y)
    high = Math.max(high, y)
    if (Math.abs(i) <= 8 && Math.abs(j) <= 8 && /water|lava/.test(String(level.getBlock(x + i, y - 1, z + j).id))) wet = true
  }
  const y = frontHigh(level, x, z)
  return vetGrade({ near: campRelief(level, x, z), wide: high - low, level: y - p.y, wet: wet, rock: String(level.getBlock(x, y - 1, z).id).indexOf('sand') < 0,
    close: Math.hypot(x - p.x, z - p.z) < VET_SEEN + 4 })
}
function vetMeetAt(s, p, far) {
  const reach = far ? VET_FAR : VET_MEET
  const town = vetTown(s, p), from = Math.floor(Math.random() * 16), free = vetMeetFree(s), camped = vetCamped(s)
  let any = null, out = null, best = null, mark = VET_FLAT
  for (let i = 0; i < 16; i++) {
    let a = (from + i) * Math.PI / 8, r = reach[0] + Math.random() * (reach[1] - reach[0])
    let at = { x: Math.round(town.x + Math.cos(a) * r), z: Math.round(town.z + Math.sin(a) * r) }
    any = any || at
    if (!free(at) || camped(at)) continue
    out = out || at
    let g = vetGround(s, at.x, at.z, p)
    if (g >= 0 && g <= mark) { mark = g; best = at }
  }
  // most often nothing is loaded so far away: a direction now, its ground when he comes near (vetSettle)
  const at = best || out || any
  return { x: at.x, z: at.z, set: !!best }
}
// The best ground around the meeting, looked for once it is loaded: 24 places in eight directions, and the first one; 56 beside a camp.
// True: the place is fixed. A poor best is looked at again while the player is still far, then taken: no ground is perfect on Arrakis
function vetSettle(s, p, m, mm, far) {
  if (mm.on || far > VET_NEAR || vetMem.clock < (mm.look || 0)) return false
  mm.look = vetMem.clock + 5
  // the guards of a fortress are only seen once their ground is loaded: a place already fixed is left again
  const camped = vetCamped(s), bad = camped(m.meet)
  if (m.meet.set && !bad) return false
  const free = vetMeetFree(s), wide = bad ? 56 : 24
  let best = null, mark = 1e9
  for (let i = 0; i <= wide; i++) {
    let r = Math.ceil(i / 8) * 16, a = i * Math.PI / 4, at = { x: Math.round(m.meet.x + Math.cos(a) * r), z: Math.round(m.meet.z + Math.sin(a) * r) }
    if ((i && !free(at)) || camped(at)) continue
    let g = vetGround(s, at.x, at.z, p)
    if (g >= 0 && g < mark) { mark = g; best = at }
  }
  if (!best && far <= VET_SEEN && vetLoaded(s, m.meet.x, m.meet.z)) best = m.meet
  if (!best || (mark > VET_FLAT && far > VET_LAST)) return false
  if (m.meet.set && best.x == m.meet.x && best.z == m.meet.z) return false
  m.meet = { x: best.x, z: best.z, set: true }
  return true
}
// Where they stand: free ground under the sky around the meeting, the nearest to the level of the player first
function vetPlaces(s, p, m) {
  const level = frontLevel(s), free = []
  for (let i = -10; i <= 10; i += 2) for (let j = -10; j <= 10; j += 2) {
    let x = m.meet.x + i, z = m.meet.z + j
    if (!vetLoaded(s, x, z)) continue
    let y = frontHigh(level, x, z)
    if (dvSafe(level, x, y, z)) free.push({ x: x, y: y, z: z })
  }
  const c = { x: m.meet.x, y: frontHigh(level, m.meet.x, m.meet.z), z: m.meet.z }
  const out = vetStands(free, c, p.y, 5)
  return out.length ? out : [c]
}
// He goes home. His health is read a last time: it stays his
function vetHome(s, d, who, m) {
  delete vetMem.lost[m.id]
  delete vetMem.at[m.id]
  delete vetMem.meet[m.id]
  delete vetMem.sway[m.id]
  delete vetMem.said[m.id]
  frontSoldiers(s, 'vetm_' + m.id).forEach(en => {
    if (en.getTags().contains('vet_walk')) m.hp = vetShare(en)
    en.discard()
  })
  vetRest(m, vetDay(s))
  vetWord(s, d, who, 'home', m)
}
const vetShare = en => Math.round(en.getHealth() / Math.max(1, en.getMaxHealth()) * 1000) / 1000
// His body outside, with the health he has left
function vetOut(s, ix, m, at, order, p) {
  if (!vetSoldier(s, ix, m.troop, 'ours', at, order, p, vetNbt(m, false, TO('vet.name.' + m.key), 'knight', ['dune_vet', 'vet_man', 'vet_walk', 'vetm_' + m.id, VET_SESSION]))) return null
  const en = frontSoldiers(s, 'vetm_' + m.id).filter(x => x.getTags().contains('vet_walk') == true)[0]
  if (en) en.setHealth(Math.max(1, vetHp(m, 0) * en.getMaxHealth()))
  return en || null
}

// ---------- down ----------
// On the ground he neither moves nor can be struck, and the game lets no soldier aim at him; raised, he is a soldier again
function vetLay(en, down) {
  en.setNoAi(down)
  en.setInvulnerable(down)
  en.setGlowing(down)
  // only how he looks: the rules never wait for it
  try { en.setPose(down ? 'sleeping' : 'standing') } catch (err) { console.warn('named soldier, pose: ' + err) }
}
// The mortal blow outside. False: it kills him
function vetFloor(s, en, id) {
  const d = vetGet(s), hit = vetFind(d, id), level = frontLevel(s)
  let x = Math.floor(en.x), y = Math.floor(en.y), z = Math.floor(en.z)
  if (!hit) return false
  for (let i = 0; i < 6 && !dvSafe(level, x, y, z); i++) y--
  if (!dvSafe(level, x, y, z)) y = Math.floor(en.y)
  if (!vetDrop(hit.m, { x: x + 0.5, y: y, z: z + 0.5 })) return false
  vetPut(s, d)
  en.setHealth(1)
  vetLay(en, true)
  en.teleportTo(x + 0.5, y, z + 0.5)
  const p = frontOnline(s, hit.who)
  if (!p) return true
  if (p.isAlive()) frontSoldiers(s, 'vet_foe').forEach(f => { if (vetIdOf(f) == id || followGap(f, en) <= 32) f.frontOrder('attack', p.x, p.y, p.z, '') })
  vetTold(p, hit.m)
  return true
}
const vetTold = (p, m) => p.tell(TR('vet.down', vetCalled(m), VET_LIFT, m.down.t).color('red'))
// A second of a man on the ground. His player is connected: while he is not, the time stands still
function vetDownSecond(s, d, ix, who, p, m) {
  const here = String(p.level.dimension) == FRONT_DIM
  let en = ix.walk[m.id]
  if (!en) {
    // after a restart he lies where he fell
    en = vetOut(s, ix, m, m.down, 'hold', null)
    if (en) { ix.walk[m.id] = en; vetTold(p, m) }
  }
  if (en && !en.isInvulnerable()) vetLay(en, true)
  const beside = here && p.isAlive() && followGap(p, m.down) <= VET_BESIDE, end = vetLie(m, beside, vetDay(s))
  if (end == 'dead') {
    if (en) en.discard()
    delete ix.walk[m.id]
    vetFall(d, m.id)
    vetWord(s, d, who, 'fell', m)
  } else if (end == 'up') {
    if (en) { vetLay(en, false); en.setHealth(m.hp * en.getMaxHealth()) }
    p.tell(TR('vet.up', vetCalled(m), VET_HURT).color('green'))
  } else {
    let bar = beside ? TJ('vet.lift', 'green', TO('vet.name.' + m.key), String(m.down.up), String(VET_LIFT)) : TJ('vet.down.bar', 'red', TO('vet.name.' + m.key), String(m.down.t))
    s.runCommandSilent(`title ${p.username} actionbar ${bar}`)
  }
}
function vetFighter(p) {
  p.addTag('dune_front_fighter') // enemies only aim at players who carry it
  if (vetMem.tagged.indexOf(frontId(p)) < 0) vetMem.tagged.push(frontId(p))
}
function vetPeace(s) {
  if (!vetMem.tagged.length) return
  if (!frontMem.bat && !frontMem.muster && !fieldMem.tagged.length && !(typeof battleBusy == 'function' && battleBusy()))
    joueurs(s).filter(p => vetMem.tagged.indexOf(frontId(p)) >= 0).forEach(p => p.removeTag('dune_front_fighter'))
  vetMem.tagged = []
}
function vetWalkSecond(s, d, ix) {
  const towns = frontColonies(s)
  let changed = false
  Object.keys(d.by).forEach(who => {
    let men = d.by[who].men.filter(m => m.walk)
    if (!men.length) return
    let p = frontOnline(s, who)
    if (!p || String(p.level.dimension) != FRONT_DIM) {
      // one who lies on the ground does not go home: he waits for his player, or his time runs out
      men.forEach(m => {
        if (m.down && !p) return
        if (m.down) vetDownSecond(s, d, ix, who, p, m)
        else vetHome(s, d, who, m)
        changed = true
      })
      return
    }
    let inside = towns.some(c => frontFar(p, c.x, c.z) < VET_EDGE), follow = []
    men.forEach(m => {
      if (m.down) {
        vetDownSecond(s, d, ix, who, p, m)
        changed = true
        // his own enemies stay in the fight
        if (m.walk && p.isAlive() && vetTask(m)) vetMeeting(s, d, who, p, m, men, ix.walk[m.id], ix, follow)
        return
      }
      let en = ix.walk[m.id], foes = ix.near.filter(x => en && followGap(x, en) <= 24)
      if (en && m.hp != vetShare(en)) { m.hp = vetShare(en); changed = true }
      // his body may be in ground that is no longer loaded (his player woke far away): where it was last seen still counts
      if (en) vetMem.at[m.id] = { x: en.x, y: en.y, z: en.z }
      const was = en || vetMem.at[m.id]
      if (!p.isAlive() || (was && followGap(was, p) > VET_LOST)) {
        // the steady one ends the fight alone; the others go home without their player
        if (m.trait == 'steady' && foes.length) {
          if (String(en.frontOrderName()) != 'hold') { en.frontOrder('hold', en.x, en.y, en.z, ''); vetTell(s, who, TR('vet.say.alone', vetCalled(m)), 'aqua') }
          vetMem.lost[m.id] = 0
          return
        }
        vetMem.lost[m.id] = (vetMem.lost[m.id] || 0) + 1
        if (vetMem.lost[m.id] >= VET_WAIT) { vetHome(s, d, who, m); changed = true }
        return
      }
      vetMem.lost[m.id] = 0
      if (inside) {
        if (en) en.discard()
        if (vetMem.clock % 4 == 0 && !men.some(o => o.down)) s.runCommandSilent(`title ${p.username} actionbar ${TJ('vet.edge', 'aqua', TO('vet.name.' + m.key))}`)
        return
      }
      if (!en) {
        let at = followPlace(p, []) || { x: Math.floor(p.x) + 0.5, y: Math.floor(p.y), z: Math.floor(p.z) + 0.5 }
        if (!p.isPassenger()) vetOut(s, ix, m, at, 'follow', p)
      } else if (m.trait == 'stubborn' && vetPressed(en, ix.near)) {
        if (String(en.frontOrderName()) != 'hold') en.frontOrder('hold', en.x, en.y, en.z, '')
      } else if (!vetOutSway(s, p, who, m, en, ix)) follow.push(en)
      if (vetTask(m) && vetMeeting(s, d, who, p, m, men, en, ix, follow)) changed = true
    })
    // a scout holds them all back for a moment
    if (!men.some(m => vetMem.meet[m.id] && vetMem.meet[m.id].stop > 0)) followHelp(s, p, follow, ix.near)
  })
  return changed
}
// Outside he follows his player: true while his trait takes him elsewhere
function vetOutSway(s, p, who, m, en, ix) {
  const sway = vetMem.sway[m.id], seen = vetSee(en, 'follow', ix.near.filter(x => followGap(x, en) <= 40), p, [])
  seen.on = !!sway
  // the one who goes to the wounded: his player is the comrade here
  if (p.getHealth() < p.getMaxHealth() * 0.5) seen.mate = { x: p.x, z: p.z, gap: followGap(p, en) }
  const want = vetWant(m.trait, seen)
  if (want) return vetObey(s, en, m, who, want, p)
  if (sway) {
    delete vetMem.sway[m.id]
    delete vetMem.said[m.id]
    en.frontOrder('follow', p.x, p.y, p.z, String(p.uuid))
  }
  return false
}
// The second half of his story. mm: { on, stop: seconds a scout holds them back, told }
function vetMeeting(s, d, who, p, m, men, en, ix, follow) {
  const mm = vetMem.meet[m.id] = vetMem.meet[m.id] || { on: false, stop: 0, told: false }
  const settled = vetSettle(s, p, m, mm, frontFar(p, m.meet.x, m.meet.z))
  const far = frontFar(p, m.meet.x, m.meet.z), st = vetTask(m), foes = ix.foes[m.id] || []
  if (!mm.on) {
    if (!men.some(o => o.down)) s.runCommandSilent(`title ${p.username} actionbar ${TJ('vet.way', 'gold', TO('vet.name.' + m.key), String(Math.round(far)), TO(directionKey(m.meet.x - p.x, m.meet.z - p.z)))}`)
    let scout = men.filter(o => o.trait == 'scout' && !o.down && ix.walk[o.id])[0]
    if (mm.stop > 0) mm.stop--
    if (st.foes && scout && !mm.told && m.meet.set && far <= VET_SIGN) {
      mm.told = true
      mm.stop = 8
      men.forEach(o => { let b = ix.walk[o.id]; if (b && !o.down) b.frontOrder('hold', b.x, b.y, b.z, '') })
      p.tell(TR('vet.say.ambush', vetCalled(scout), m.left, direction(m.meet.x - p.x, m.meet.z - p.z)).color('aqua'))
    }
    if (far > VET_SEEN || !en || !m.meet.set) return settled
    mm.on = true
    mm.stop = 0
    if (st.foes && !mm.told) p.tell(TR('vet.say.trap', vetCalled(m)).color('red'))
  }
  // they stay on their ground; he will find them again
  if (far > 96) {
    foes.concat(ix.kin[m.id] ? [ix.kin[m.id]] : [], ix.npc[m.id] ? [ix.npc[m.id]] : []).forEach(x => x.discard())
    vetMem.meet[m.id] = { on: false, stop: 0, told: false }
    return settled
  }
  if (!vetLoaded(s, m.meet.x, m.meet.z)) return settled
  mm.places = mm.places || vetPlaces(s, p, m)
  const at = i => { const q = mm.places[i % mm.places.length]; return { x: q.x + 0.5, y: q.y, z: q.z + 0.5 } }
  const tags = kind => `Tags:["dune_vet","${kind}","vetm_${m.id}","${VET_SESSION}"]`, enemy = FRONT_SQUADS[m.foe] ? FRONT_SQUADS[m.foe][0] : 'brigand'
  if (!st.foes) {
    if (!ix.npc[m.id]) {
      // whom he came to see: only a figure, gone when it is over
      let name = TO('vet.who.' + m.story, TO('vet.name.' + m.key))
      let look = st.look == 'foe' ? VET_LOOK[m.foe] : st.look == 'own' ? VET_LOOK[m.house] : ''
      name.insertion = `dune:${look || 'contrebande'}/citizen`
      vetRun(s, `summon minecraft:villager ${at(1).x} ${at(1).y} ${at(1).z} {NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,Offers:{Recipes:[]},` +
        `CustomName:'${JSON.stringify(name)}',CustomNameVisible:1b,${tags('vet_npc')}}`)
    }
    if (far > 6 || !en || m.down || followGap(en, p) > 12) return settled
    vetFinish(s, who, m)
    return true
  }
  joueurs(s).filter(q => q.isAlive() && frontFar(q, m.meet.x, m.meet.z) <= 48).forEach(vetFighter)
  for (let i = foes.length; i < m.left; i++) vetSoldier(s, ix, st.who == 'enemy' ? enemy : i == 2 ? 'brigand_rifleman' : 'brigand', 'theirs', at(i), 'attack', p, tags('vet_foe'))
  if (vetMem.clock % 5 == 0) foes.forEach(x => x.frontOrder('attack', p.x, p.y, p.z, ''))
  if (m.kin == 'alive') {
    let kin = ix.kin[m.id]
    if (kin && !mm.met && followGap(kin, p) <= VET_JOIN) mm.met = true
    // on 'hold' alone he chases up to 12 blocks, and meets the enemies by himself
    if (kin) { kin.setInvulnerable(!mm.met); kin.setNoAi(!mm.met) }
    if (kin && mm.met) follow.push(kin)
    else if (!kin) vetSoldier(s, ix, st.mate ? m.troop : enemy, 'ours', at(4), 'hold', null, `CustomName:'${JSON.stringify(TO('vet.who.' + m.story, TO('vet.name.' + m.key)))}',Invulnerable:1b,${tags('vet_kin')}`)
  }
  return settled
}
function vetFinish(s, who, m) {
  const r = vetDone(m)
  if (!r) return
  const p = frontOnline(s, who), id = m.id
  delete vetMem.meet[id]
  vetTell(s, who, TR('vet.done.' + m.story + '.' + r.result, vetCalled(m)), r.result == 'lost' ? 'red' : 'green')
  if (r.gift) fieldGive(s, who, 'dune:muster_' + (p && vetHouse(p) || 'mercenary'), r.gift)
  vetTell(s, who, TR('vet.next', vetCalled(m)), 'gray')
  s.scheduleInTicks(100, () => ['vet_npc', 'vet_kin'].forEach(t => frontSoldiers(s, t).forEach(en => { if (vetIdOf(en) == id) en.discard() })))
}
// Enemies of a meeting nobody attends any more
function vetTidy(s, d, ix) {
  let left = false
  Object.keys(ix.foes).forEach(id => {
    let hit = vetFind(d, Number(id)), m = hit ? hit.m : null
    if (m && m.walk && vetTask(m)) { left = true; return }
    if (m && m.end == 'fallen' && ix.foes[id].some(x => joueurs(s).some(p => p.isAlive() && frontFar(p, x.x, x.z) <= 48))) {
      left = true
      joueurs(s).filter(p => p.isAlive() && ix.foes[id].some(x => frontFar(p, x.x, x.z) <= 48)).forEach(vetFighter)
      return
    }
    ix.foes[id].forEach(x => x.discard())
  })
  // a body read back after its man went home or fell
  Object.keys(ix.walk).forEach(id => { let hit = vetFind(d, Number(id)); if (!hit || !hit.m.walk) ix.walk[id].discard() })
  Object.keys(ix.npc).forEach(id => { let hit = vetFind(d, Number(id)); if (!hit || (vetTask(hit.m) && !hit.m.walk)) ix.npc[id].discard() })
  Object.keys(ix.kin).forEach(id => { let hit = vetFind(d, Number(id)); if (!hit || hit.m.end || (vetTask(hit.m) && !hit.m.walk)) ix.kin[id].discard() })
  if (!left) vetPeace(s)
}
EntityEvents.death(e => {
  const en = e.entity, tags = en.getTags()
  if (!tags.contains('dune_vet')) return
  const s = e.server, id = vetIdOf(en)
  if (tags.contains('vet_walk')) {
    if (vetFloor(s, en, id)) return e.cancel() // his health is above zero again: without that he would still vanish
    return vetBury(s, id)
  }
  const d = vetGet(s), hit = vetFind(d, id)
  if (!hit || !vetTask(hit.m)) return
  if (tags.contains('vet_kin')) hit.m.kin = 'dead'
  else if (tags.contains('vet_foe')) {
    hit.m.left = Math.max(0, hit.m.left - 1)
    if (!hit.m.left) vetFinish(s, hit.who, hit.m)
  }
  vetPut(s, d)
})
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || !e.target.getTags().contains('dune_vet')) return
  const name = String(p.username), id = vetIdOf(e.target)
  s.scheduleInTicks(1, () => {
    const q = playerNamed(s, name), hit = vetFind(vetGet(s), id)
    if (!q || !hit) return
    if (hit.who != frontId(q)) q.tell(TR('vet.no.other', vetCalled(hit.m), vetOwner(s, hit.who)).color('gray'))
    else vetTalk(s, q, vetOf(vetGet(s), hit.who).map(m => m.id).indexOf(id) + 1)
  })
  e.cancel()
})

// What happened while he was away, once. The lines stay in the save until he has them
PlayerEvents.loggedIn(e => {
  const s = e.server, name = String(e.player.username)
  s.scheduleInTicks(100, () => {
    const p = playerNamed(s, name)
    if (!p) return
    const d = vetGet(s), news = vetNews(d, frontId(p))
    if (!news.length) return
    vetPut(s, d)
    news.forEach(n => p.tell(TR(VET_WORDS[n.k][1], TR('vet.name.' + n.m)).color(VET_WORDS[n.k][2])))
  })
})

// ---------- the clock ----------
// Once a second only while a man is outside; every five seconds for the town
function vetSecond(s) {
  vetMem.clock++
  const five = vetMem.clock % 5 == 0
  if (!five && !vetMem.walks && !vetMem.live) return
  const d = vetGet(s)
  if (!d.by || (!d.wall && !Object.keys(d.by).length)) return
  vetMem.walks = false
  vetEach(d, m => { if (m.walk) vetMem.walks = true })
  let changed = false
  const ix = vetScan(s)
  if (vetMem.walks) changed = vetWalkSecond(s, d, ix)
  vetTidy(s, d, ix)
  if (five) {
    let st = warGet(s), f = frontLive(st) ? st.front : null
    // an operation that closed without a word gives its men back
    vetEach(d, m => {
      if (m.sq && m.sq.at == 'front' && !(f && f.id == m.sq.op && f.squads.some(q => q.id == m.sq.q))) { m.sq = null; changed = true }
    })
    if (vetTownSecond(s, d, ix)) changed = true
    vetWallSecond(s, d, ix)
    if (vetWhole(s, d)) changed = true
    if (f && f.state == 'open' && f.need && f.have && vetSend(s, d, st, f)) changed = true
  }
  if (changed) vetPut(s, d)
}
function vetSend(s, d, st, f) {
  const g = vetGifts(d, f)
  if (!g.from.length) return false
  Object.keys(VET_GIFT).forEach(k => { if (f.need[k]) f.have[k] = Math.max(f.have[k], Math.min(f.need[k], f.have[k] + g[k])) })
  warPut(s, st)
  g.from.forEach(m => { const hit = vetFind(d, m.id); vetTell(s, hit.who, TR('vet.gift', vetCalled(m)), 'green') })
  return true
}
ServerEvents.tick(e => { if (e.server.tickCount % 20 == 12) vetSecond(e.server) })

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e, op = src => src.hasPermission(2)
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const numbered = fn => C.argument('n', A.INTEGER.create(e)).executes(c => {
    const p = c.source.player, n = A.INTEGER.getResult(c, 'n')
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p, n))
    return 1
  })
  const root = C.literal('dune_vet').executes(later(vetCard)).then(C.literal('wall').executes(later(vetWall))).then(C.literal('here').executes(later(vetHere))).then(C.literal('talk').then(numbered(vetTalk)))
  Array.from(['go', 'keep', 'come', 'home']).forEach(k => root.then(C.literal(k).then(numbered((s, p, n) => vetAct(s, p, n, k)))))
  const pick = C.literal('pick'), end = C.literal('end'), test = C.literal('test').requires(op)
  Object.keys(VET_STORIES).forEach(t => Object.keys(VET_STORIES[t].picks).forEach(k => pick.then(C.literal(k).then(numbered((s, p, n) => vetAct(s, p, n, 'pick', k))))))
  VET_ENDS.forEach(k => end.then(C.literal(k).then(numbered((s, p, n) => vetAct(s, p, n, 'end', k)))))
  // tests: a man without a battle, all wounds healed, everything forgotten
  VET_DEEDS.forEach(x => test.then(C.literal(x[0]).executes(later((s, p) => {
    const d = vetGet(s), house = vetHouse(p) || 'mercenary'
    vetName(d, frontId(p), String(p.username), { trait: x[0], n: x[2], r: { troop: FRONT_SQUADS[house][0], by: 'blade', min: 0.5 } }, { house: house, foe: house == 'harkonnen' ? 'atreides' : 'harkonnen' }, vetDay(s))
    vetPut(s, d)
    vetCard(s, p)
  }))))
  test.then(C.literal('heal').executes(later((s, p) => { const d = vetGet(s); vetEach(d, m => { m.hurt = 0; if (!m.walk) m.hp = 1 }); vetPut(s, d); vetCard(s, p) })))
  test.then(C.literal('clear').executes(later((s, p) => {
    const d = vetGet(s)
    delete d.by[frontId(p)]
    vetPut(s, d)
    vetCard(s, p)
  })))
  e.register(root.then(pick).then(end).then(test))
})
