// priority: -1
// Sietch Tabr, a Fremen community (docs/LIVING_STORY.md, 5.8). Never taken by force: won by a debt of water, lost by an
// insult. What do we give up to have them? The script builds its own basin in the sand: no sietch of the world is touched.
// pour: your water into theirs, three cups, nobody walks away. hold: your men against those who come for the sietch.
// carry: bring their dead home from the sand. When the debt is full the naib asks what you want for your water: nothing
// is the only answer that does not insult. Striking one of theirs insults them too.
// Pure rules first, the game side below. op.debt: rings of water owed to you.
const TAB_NEED = 6, TAB_CUP = 75, TAB_STRAY = 15, TAB_FAR = 16, TAB_GONE = 90, TAB_AT = 6
const TAB_DEAD = 70, TAB_BODY = 15, TAB_PAUSE = 20, TAB_WAVES = [6, 9, 10]
// What a fact does to a second plan, so that each fact leaves one plan clearly the best
const TAB_DRY_WAVE = 1.3, TAB_ROAD = 8, TAB_AT_CUP = 10
const tabSpots = c => [c, townSpot(c, TAB_DEAD)]
// The enemies of the sietch: never the one who asks
const tabRaiders = op => op.house == 'harkonnen' || op.house == 'corrino' ? 'smugglers' : 'harkonnen'
// ---------- the basin ----------
// Nine stone tubs full of water in a small court (water that cannot run), and four stubs of rock around it
function tabBasin(op) {
  const c = op.site, cells = []
  lndbSquare(4).forEach(f => cells.push([f[0], 0, f[1], Math.max(Math.abs(f[0]), Math.abs(f[1])) == 3 ? 'minecraft:brown_terracotta' : 'minecraft:smooth_sandstone']))
  lndbSquare(1).forEach(f => cells.push([f[0], 1, f[1], 'minecraft:water_cauldron[level=3]']))
  Array.from([[-4, -4], [4, -4], [-4, 4], [4, 4]]).forEach(q => cells.push([q[0], 1, q[1], 'minecraft:lantern']))
  cells.push([0, 1, -4, outpostFlag(op.foe)])
  Array.from([[1, 0], [-1, 0], [0, 1], [0, -1]]).forEach(d => Array.from([-1, 0, 1]).forEach(i =>
    lndbSteps(cells, [d[0] * 4 + d[1] * i, d[1] * 4 + d[0] * i], d, 'minecraft:smooth_sandstone')))
  return lndbPiece('basin', c.x, c.z, lndbSquare(4), cells, { main: true })
}
function tabRock(c, i) {
  const sx = i % 2 ? 1 : -1, sz = i < 2 ? -1 : 1, cells = [], foot = [[0, 0], [-sx, 0], [-sx * 2, 0], [0, -sz], [0, -sz * 2]], high = [4, 3, 2, 3, 2]
  foot.forEach((q, k) => { for (let y = 0; y <= high[k]; y++) cells.push([q[0], y, q[1], y % 2 ? 'minecraft:brown_terracotta' : 'minecraft:terracotta']) })
  return lndbPiece('rock' + i, c.x + sx * 9, c.z + sz * 9, foot, cells)
}
const tabBuild = op => [tabBasin(op)].concat([0, 1, 2, 3].map(i => tabRock(op.site, i)))

function tabBegin(op) {
  op.debt = 0
  op.stage = op.plan == 'pour' ? 'basin' : op.plan == 'hold' ? 'wave' : 'out'
  op.wave = 0
  op.wait = op.plan == 'hold' ? TAB_PAUSE : 0
  op.pour = 0
  op.stray = 0
  op.asked = false
  op.more = false
  op.foes = op.plan == 'carry' ? tabRoad(op) : 0
}
// the horde is out on the sand: the way to the dead is not empty
const tabRoad = op => op.fact == 'horde' ? townSize(op, TAB_ROAD) : 0
const tabWave = op => townSize(op, TAB_WAVES[Math.min(2, op.wave)] * (op.fact == 'horde' ? 2 : op.fact == 'dry' ? TAB_DRY_WAVE : 1))
// One second. x: { basin: players at the basin, strayed: players who left it but not the place, dead: players at the dead }
function tabStep(op, x) {
  if (op.insult) return ['insult', 'lost']
  if (op.asked) return []
  if (op.t >= TOWN_LIMIT) return ['late', 'lost']
  const out = []
  if (op.stage == 'basin') {
    // the second cup of a dry season asks for more water first
    if (op.fact == 'dry' && op.debt >= 2 && !op.more) return []
    if (x.basin > 0) {
      op.stray = 0
      if (++op.pour >= TAB_CUP) { op.pour = 0; op.debt += 2; out.push('cup')
        // stalkers came in behind the first cup
        if (op.fact == 'stalkers' && op.debt == 2) { op.foes = townSize(op, TAB_AT_CUP); out.push('wave') }
      }
    } else if (op.pour > 0 && x.strayed > 0) {
      if (++op.stray == 1) out.push('come')
      if (op.stray >= TAB_STRAY) return ['insult', 'lost']
    }
  } else if (op.stage == 'wave') {
    if (op.wait > 0) {
      if (--op.wait == 0) { op.foes = tabWave(op); out.push('wave') }
    } else if (op.foes <= 0) {
      op.wave++
      op.debt += 2
      op.wait = TAB_PAUSE
      out.push('held')
    }
  } else if (op.stage == 'out') {
    if (x.dead > 0 && op.foes <= 0 && ++op.pour >= TAB_BODY) {
      op.pour = 0
      op.stage = 'home'
      op.foes = townSize(op, op.fact == 'stalkers' ? 22 : 6)
      op.again = op.fact == 'stalkers'
      out.push('raid')
    }
  } else if (op.foes <= 0) {
    if (op.again) { op.again = false; op.foes = townSize(op, 6); out.push('raid') }
    else if (x.basin > 0) {
      op.debt += 3
      op.stage = 'out'
      op.foes = tabRoad(op)
      out.push('home')
    }
  }
  if (op.debt >= TAB_NEED) {
    op.asked = true
    op.foes = 0
    out.push('ask')
  }
  return out
}
// The naib's question, once the debt is full. '' | none | insult | won
function tabAnswer(op, what) {
  if (!op.asked || op.insult) return 'none'
  if (what != 'nothing') { op.insult = true; return 'insult' }
  return 'won'
}

landsLand('sietch_tabr', {
  prefix: 'lnd.tab', plans: ['pour', 'hold', 'carry'], facts: ['dry', 'horde', 'stalkers'],
  price: { pour: { water: 32 }, hold: { order: 2 }, carry: { water: 8, order: 1 } },
  held: { pour: 11, hold: 16, carry: 12 },
  spots: c => tabSpots(c), build: op => tabBuild(op),
  kinds: op => FRONT_FOES[tabRaiders(op)],
  alive: op => 10,
  anchor: op => [op.stage == 'out' || op.stage == 'home' && op.again ? townSpot(op.site, TAB_DEAD) : op.site, op.state == 'fight' ? 'attack' : 'hold'],
  second: (s, op, near) => {
    if (!townDay(s, op, near)) return
    let dead = townSpot(op.site, TAB_DEAD), basin = near.filter(p => landsOff(p, op.site) <= TAB_AT).length
    let stage = op.stage
    townTell(s, op, near, 'lnd.tab', tabStep(op, { basin: basin, strayed: basin ? 0 : near.filter(p => landsOff(p, op.site) > TAB_FAR && landsOff(p, op.site) <= TAB_GONE).length, dead: near.filter(p => landsOff(p, dead) <= TAB_AT).length }), null, tabOffended)
    if (op.state != 'fight') return
    if (op.stage != stage) delete landsMem.post[op.house]
    if (op.stage == 'out') near.forEach(p => { if (landsOff(p, dead) < LANDS_SHOWN) landsMark(s, p, dead) })
    fieldBar(s, near, TJ('lnd.tab.bar', 'aqua', String(op.debt), String(TAB_NEED), String(op.foes)))
  },
  state: (p, op) => {
    if (!op.phase) return
    let dead = townSpot(op.site, TAB_DEAD)
    p.tell(TR('lnd.tab.state', op.debt, TAB_NEED).color('aqua'))
    if (op.stage == 'out') p.tell(TR('lnd.tab.dead', Math.floor(dead.x), Math.floor(dead.z)).color('yellow'))
    if (op.asked) p.tell(TR('lnd.tab.question').color('gold'))
  },
  buttons: (op, add) => {
    add('tab_go', 'gold', 'tab_go')
    if (op.fact == 'dry' && op.plan == 'pour' && op.phase && op.debt >= 2 && !op.more) add('tab_water', 'aqua', 'tab_water')
  },
  after: (op, add) => {
    if (op.state == 'fight' && op.fact == 'dry' && op.plan == 'pour' && op.debt >= 2 && !op.more) add('tab_water', 'aqua', 'tab_water')
    if (op.asked) Array.from(['nothing', 'men', 'spice']).forEach(w => add('tab_' + w, 'white', 'tab_' + w))
  },
  commands: {
    tab_go: (s, p) => townGo(s, p, 'sietch_tabr', 'lnd.tab', tabBegin),
    tab_water: (s, p) => {
      const op = landsMine(s, p)
      if (!op || op.land != 'sietch_tabr' || op.plan != 'pour' || !op.phase || op.fact != 'dry' || op.more || !(op.debt >= 2)) return landsNo(p, 'none')
      if (!landsTakes(s, p, { water: 32 })) return false
      op.more = true
      landsPut(s)
      p.tell(TR('lnd.tab.say.poured').color('aqua'))
      return true
    },
    tab_nothing: (s, p) => tabReply(s, p, 'nothing'),
    tab_men: (s, p) => tabReply(s, p, 'men'),
    tab_spice: (s, p) => tabReply(s, p, 'spice')
  }
})
function tabReply(s, p, what) {
  const op = landsMine(s, p)
  if (!op || op.land != 'sietch_tabr') return landsNo(p, 'none')
  if (frontFar(p, op.site.x, op.site.z) > TOWN_START) { p.tell(TR('lnd.no.start', Math.floor(op.site.x), Math.floor(op.site.z)).color('red')); return false }
  let said = tabAnswer(op, what)
  if (said == 'none') return landsNo(p, 'none')
  if (said == 'won') { p.tell(TR('lnd.tab.say.yes').color('green')); landsWon(s, op); return true }
  tabOffended(s, op)
  p.tell(TR('lnd.tab.say.insult').color('red'))
  landsLost(s, op)
  return true
}
// An insult is remembered
function tabOffended(s, op) {
  if (!op.insult && !(op.stray >= TAB_STRAY)) return
  Object.keys(op.hands).forEach(id => { let p = frontOnline(s, id); if (p) addRep(p, -10, 'front', 'fremen') })
}
// One of theirs struck by a player of the operation, near the basin
EntityEvents.beforeHurt(e => {
  const by = e.source.actual, v = e.entity, s = v.server
  if (!s || !by || !by.isPlayer() || String(v.type).indexOf('dune_creatures:fremen') != 0) return
  const op = landsMine(s, by)
  if (!op || op.land != 'sietch_tabr' || op.state != 'fight' || !op.phase || frontFar(by, op.site.x, op.site.z) > 60 || tabRaiders(op) == 'fremen') return
  op.insult = true
  landsPut(s)
})
