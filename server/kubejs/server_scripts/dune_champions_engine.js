// The champions of the Houses, rules only (game side: dune_champions.js, test: tools/test_champions.js).
// One fight = { k, ids, foes: [{ hp, max, down }], next, mark, mines, kneel, blows }. Times are server ticks.
// champTurn says what happens, the game does it: nothing here knows Minecraft.
const CHAMPIONS = {
  atreides: { world: 'caladan', rule: 'shield', look: 'atreides/knight', blade: 'dune:lame_atreides', color: 'green' },
  harkonnen: { world: 'giedi', rule: 'poison', look: 'harkonnen/noble', blade: 'dune:lame_harkonnen', color: 'red' },
  fremen: { world: 'arrakis', rule: 'worm', look: 'fremen/knight', blade: 'dune:lame_crys', color: 'gold' },
  bene_gesserit: { world: 'wallach', rule: 'voice', look: 'benegesserit/noble', blade: 'dune:lame_kindjal', color: 'dark_purple' },
  smugglers: { world: 'arrakis', rule: 'mines', look: 'contrebande/knight', blade: 'dune:lame_contrebande', color: 'yellow' },
  corrino: { world: 'salusa', rule: 'pair', look: 'corrino/guardsardaukar', blade: 'dune:lame_sardaukar', color: 'dark_red', count: 2 }
}
// fighters at least, health of one champion, health of each of a pair, his blow
const CHAMP_TABLE = [[1, 150, 90, 6], [2, 240, 145, 7], [4, 400, 240, 8], [8, 640, 385, 9]]
const CHAMP = {
  days: 5, solari: 120, plain: 60,          // a reward each five days; more solari when every plan is known
  gather: 96, muster: 400, alone: 100,      // blocks and ticks before the fight
  far: 48, leash: 32, away: 200, limit: 9600,
  turn: 1200,                               // ticks kept for who was refused first during the last fight
  poison: 160,
  worm: { every: 160, wait: 60, radius: 4, hurt: 8, share: 0.12, stun: 120, hard: 0.35 },
  voice: { every: 240, wait: 50, hurt: 5, slow: 100 },
  mines: { every: 120, arm: 40, max: 5, reach: 1.7, hurt: 7 },
  pair: { rise: 300, share: 0.5 }
}
const champRow = n => {
  let row = CHAMP_TABLE[0]
  CHAMP_TABLE.forEach(r => { if (n >= r[0]) row = r })
  return row
}
function champNew(k, ids, now) {
  const row = champRow(ids.length), twin = (CHAMPIONS[k].count || 1) > 1, foes = []
  for (let i = 0; i < (CHAMPIONS[k].count || 1); i++) foes.push({ hp: twin ? row[2] : row[1], max: twin ? row[2] : row[1], down: 0 })
  return { k: k, ids: ids.slice(), foes: foes, hit: row[3], start: now, next: now + 100, mark: null, kneel: 0, mines: [], blows: {}, gone: 0, stun: 0 }
}
const champNear = (p, at, r) => Math.hypot(p.x - at.x, p.z - at.z) <= r && Math.abs(p.y - at.y) <= 3

// people: living fighters close to the ring, [{ id, x, y, z, crouch }]; foes: [{ x, y, z, hp }] in the order of f.foes; pick: 0..1.
// Changes f and returns the list of what happens: { do, ... }
function champTurn(f, now, people, foes, pick) {
  const out = [], rule = CHAMPIONS[f.k].rule
  f.foes.forEach((foe, i) => {
    foe.hp = Math.max(0, foes[i].hp)
    if (foe.hp <= 0 && !foe.down) { foe.down = now; out.push({ do: 'down', i: i }) }
  })
  const up = f.foes.filter(o => !o.down).length
  if (!up) return [{ do: 'won' }]
  if (now - f.start > CHAMP.limit) return [{ do: 'lost', why: 'time' }]
  if (people.length) f.gone = 0
  else if (!f.gone) f.gone = now
  if (f.gone && now - f.gone >= CHAMP.away) return [{ do: 'lost', why: 'gone' }]

  if (rule == 'pair' && up < f.foes.length) f.foes.forEach((foe, i) => {
    if (foe.down && now - foe.down >= CHAMP.pair.rise) { foe.down = 0; foe.hp = Math.ceil(foe.max * CHAMP.pair.share); out.push({ do: 'rise', i: i, hp: foe.hp }) }
  })
  const prey = people[Math.min(people.length - 1, Math.floor(pick * people.length))]
  if (rule == 'worm') {
    if (f.mark && now >= f.mark.t) {
      let hits = people.filter(p => champNear(p, f.mark, CHAMP.worm.radius)).map(p => p.id), foe = champNear(foes[0], f.mark, CHAMP.worm.radius)
      out.push({ do: 'strike', at: f.mark, hits: hits, foe: foe, lose: foe ? Math.ceil(f.foes[0].max * CHAMP.worm.share) : 0 })
      if (foe) f.stun = now + CHAMP.worm.stun
      f.mark = null
    } else if (!f.mark && prey && now >= f.next) {
      f.mark = { x: prey.x, y: prey.y, z: prey.z, t: now + CHAMP.worm.wait }
      f.next = now + CHAMP.worm.every
      out.push({ do: 'mark', at: f.mark })
    }
  }
  if (rule == 'voice') {
    if (f.kneel && now >= f.kneel) {
      f.kneel = 0
      out.push({ do: 'voice', hits: people.filter(p => !p.crouch).map(p => p.id) })
    } else if (!f.kneel && prey && now >= f.next) {
      f.kneel = now + CHAMP.voice.wait
      f.next = now + CHAMP.voice.every
      out.push({ do: 'kneel' })
    }
  }
  if (rule == 'mines') {
    let left = []
    f.mines.forEach(m => {
      let hits = now >= m.t ? people.filter(p => champNear(p, m, CHAMP.mines.reach)).map(p => p.id) : []
      if (hits.length) out.push({ do: 'blast', at: m, hits: hits })
      else left.push(m)
    })
    f.mines = left
    if (prey && now >= f.next) {
      f.mines.push({ x: prey.x, y: prey.y, z: prey.z, t: now + CHAMP.mines.arm })
      if (f.mines.length > CHAMP.mines.max) f.mines.shift()   // the oldest one is dead
      f.next = now + CHAMP.mines.every
      out.push({ do: 'mine' })
    }
  }
  return out
}
// ---------- whose turn it is ----------
// line = { ids: [refused during a fight, oldest first], until }. One fight at a time must not belong to whoever calls fastest.
function champAsk(line, id) { if (line.ids.indexOf(id) < 0) line.ids.push(id) }
// The arena is free: the first of the line still connected has it for a minute. Returns his id, or null.
function champFree(line, online, now) {
  line.ids = line.ids.filter(id => online.indexOf(id) >= 0)
  line.until = line.ids.length ? now + CHAMP.turn : 0
  return line.ids.length ? line.ids[0] : null
}
// May this player call now? A turn not taken, or left by a disconnection, is lost.
function champTurnOf(line, id, online, now) {
  if (!line.until) return true
  if (line.ids[0] == id) return true
  if (now < line.until && online.indexOf(line.ids[0]) >= 0) return false
  line.ids.shift()
  line.until = 0
  return true
}
function champTook(line, id) {
  line.ids = line.ids.filter(o => o != id)
  line.until = 0
}
// Share of a blow the champion takes: the sandrider is hard to hurt until his own worm has struck him
const champTakes = (f, now) => CHAMPIONS[f.k].rule == 'worm' && now > f.stun ? CHAMP.worm.hard : 1

// ---------- rewards ----------
// { d: { uuid: { champion: day of the last reward } }, t: { uuid: [trophies held] }, o: { uuid: [{ k, trophy, plan }] } }
const champBook = o => ({ d: (o && o.d) || {}, t: (o && o.t) || {}, o: (o && o.o) || {} })
const champWait = (st, id, k, day) => {
  const last = (st.d[id] || {})[k]
  return last === undefined || day < last ? 0 : Math.max(0, last + CHAMP.days - day)
}
// Written once, at the victory: owed to everyone who struck, whoever still lives or is connected. One plan fragment for each team.
function champReward(st, f, day, teamOf) {
  const served = []
  f.ids.forEach(id => {
    if (!f.blows[id] || champWait(st, id, f.k, day)) return
    let team = teamOf(id), first = !team.some(o => served.indexOf(o) >= 0), had = st.t[id] || (st.t[id] = [])
    if (first) served.push(id)
    if (!st.d[id]) st.d[id] = {}
    st.d[id][f.k] = day
    if (!st.o[id]) st.o[id] = []
    st.o[id].push({ k: f.k, trophy: had.indexOf(f.k) < 0, plan: first })
    if (had.indexOf(f.k) < 0) had.push(f.k)
  })
  return Object.keys(st.o)
}
function champPaid(st, id) {
  const owed = st.o[id] || []
  delete st.o[id]
  return owed
}
