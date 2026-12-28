// priority: 1
// The Jihad as a campaign, rules only: no game call here, so tools/test_crusade.js plays it without Minecraft.
// Four campaigns at most. Each one: share the few berths of the Guild ship, read a world, fight or negotiate, then
// subdue it, spare it or leave a garrison. What is done stays: a crushed world rises, a spared one may betray.
// The dice are those of the desert campaign (cmpRnd, dune_campaign_engine.js). In game: dune_crusade.js.

const CRU_SIDE = ['fremen', 'atreides']
const CRU_WORLDS = { giedi: 'harkonnen', kaitain: 'corrino', salusa: 'corrino', wallach: 'corrino' }
const CRU_TEMPERS = ['proud', 'weary', 'hungry', 'devout']
const CRU_KINDS = ['troops', 'supplies', 'envoys', 'healers']
const CRU_CAMPAIGNS = 4, CRU_BERTH_MAX = 6, CRU_POOL = 10, CRU_POOL_MAX = 14, CRU_BACK = 2
const CRU_PAY = { subdue: 160, spare: 60, garrison: 100 }
const CRU_STATE = { subdue: 'subdued', spare: 'spared', garrison: 'held' }
const CRU_TALK = 60              // seconds of truce at the meeting
const CRU_SPOT = 40              // blocks from the landing to each thing to read
const CRU_SPOTS = ['temper', 'walls', 'arsenal']

function cruShuffle(c, list) {
  let out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    let j = Math.floor(cmpRnd(c) * (i + 1)), t = out[i]
    out[i] = out[j]; out[j] = t
  }
  return out
}
// memory: worlds an earlier crusade of this server already paid for { key: 1 }. linked: a desert campaign won
function cruNew(house, seed, linked, memory) {
  let c = { v: 1, house: house, seed: seed, state: 'berth', done: 0, pool: CRU_POOL + (linked ? 2 : 0), linked: !!linked,
    load: { troops: 0, supplies: 0, envoys: 0, healers: 0 }, world: '', at: null, read: {}, talk: 0, refused: false,
    crushed: 0, worlds: {}, paid: {}, dead: 0, theirs: 0, blinded: 0, log: [] }
  Object.keys(memory || {}).forEach(k => { c.paid[k] = 1 })
  let tempers = cruShuffle(c, CRU_TEMPERS), walls = cruShuffle(c, ['strong', 'strong', 'thin', 'thin'])
  Object.keys(CRU_WORLDS).forEach((k, i) => {
    c.worlds[k] = { state: 'free', temper: tempers[i], walls: walls[i], burner: tempers[i] == 'proud', risen: false }
  })
  return c
}
const cruBerths = (c, n) => 6 + (n >= 3 ? 2 : n == 2 ? 1 : 0) + (c.linked ? 1 : 0)
const cruLoaded = c => CRU_KINDS.reduce((a, k) => a + c.load[k], 0)
// One more unit aboard; '' or why not
function cruBerth(c, kind, n) {
  if (c.state != 'berth') return 'now'
  if (CRU_KINDS.indexOf(kind) < 0) return 'kind'
  if (cruLoaded(c) >= cruBerths(c, n)) return 'full'
  if (c.load[kind] >= CRU_BERTH_MAX) return 'max'
  if (kind == 'troops' && c.load.troops >= c.pool) return 'pool'
  c.load[kind]++
  return ''
}
function cruClear(c) {
  if (c.state != 'berth') return 'now'
  CRU_KINDS.forEach(k => { c.load[k] = 0 })
  return ''
}
// Worlds that can still be a campaign: never taken, or risen again
const cruOpenWorlds = c => Object.keys(c.worlds).filter(k => c.worlds[k].state == 'free' || c.worlds[k].state == 'revolt')

function cruSail(c, world) {
  if (c.state != 'berth') return 'now'
  if (!c.worlds[world] || cruOpenWorlds(c).indexOf(world) < 0) return 'world'
  if (c.load.troops < 1) return 'notroops'
  c.world = world
  c.state = 'sailing'
  return ''
}
function cruLand(c, x, y, z) {
  if (c.state != 'sailing') return 'now'
  c.at = { x: Math.floor(x), y: Math.floor(y), z: Math.floor(z), turn: Math.floor(cmpRnd(c) * 360) }
  c.read = {}
  c.talk = 0
  c.refused = false
  c.state = 'read'
  return ''
}
// Where each thing is read: three places around the landing, a third of a turn apart
function cruSpot(c, i) {
  let a = (c.at.turn + i * 120) * Math.PI / 180
  return { x: Math.floor(c.at.x + Math.cos(a) * CRU_SPOT), z: Math.floor(c.at.z + Math.sin(a) * CRU_SPOT) }
}
function cruRead(c, what) {
  if (c.state != 'read' || CRU_SPOTS.indexOf(what) < 0 || c.read[what]) return null
  c.read[what] = 1
  let w = c.worlds[c.world]
  return what == 'temper' ? w.temper : what == 'walls' ? w.walls : w.burner ? 'burner' : 'arms'
}
// What the world asks to yield: '' when it yields, else the reason. A risen world no longer talks
function cruTerms(c) {
  let w = c.worlds[c.world], l = c.load
  if (w.state == 'revolt') return 'risen'
  if (l.envoys < 1) return 'noenvoy'
  if (w.temper == 'weary') return l.troops >= 2 ? '' : 'show'
  if (w.temper == 'hungry') return l.supplies >= 2 ? '' : 'bread'
  if (w.temper == 'devout') return c.crushed == 0 ? '' : 'blood'
  let spared = Object.keys(c.worlds).some(k => c.worlds[k].state == 'spared')
  return l.envoys >= 2 && spared && c.crushed == 0 ? '' : 'pride'
}
function cruNegotiate(c) {
  if (c.state != 'read') return 'now'
  if (c.worlds[c.world].state == 'revolt') return 'risen'
  if (c.load.envoys < 1) return 'noenvoy'
  c.talk = 0
  c.state = 'talk'
  return ''
}
// One second at the meeting; inside: an envoy of ours stands there. Gives '' while it goes on
function cruTalk(c, inside) {
  if (c.state != 'talk') return ''
  if (!inside) { c.talk = 0; return '' }
  if (++c.talk < CRU_TALK) return ''
  let why = cruTerms(c)
  if (!why) { c.state = 'choose'; c.accord = true; return 'yield' }
  // refused: the envoys are lost and the garrison is warned
  c.load.envoys = 0
  c.refused = true
  c.state = 'read'
  return why
}
// The garrison to break: { waves: [[[preset, men]]], burner: true when the stone burner goes off }
function cruFightPlan(c, n) {
  let w = c.worlds[c.world], risen = w.state == 'revolt', strong = w.walls == 'strong'
  let waves = 3 + (strong ? 1 : 0) + (risen ? 1 : 0) + (c.refused ? 1 : 0)
  let men = 2 + (strong ? 1 : 0) + Math.min(2, Math.max(0, n - 1)) + (c.load.supplies < 1 ? 1 : 0) - Math.floor(c.load.troops / 2)
  men = Math.max(1, men)
  let out = []
  for (let i = 0; i < waves; i++) out.push([[CRU_WORLDS[c.world], men]])
  return { waves: out, men: men * waves, burner: w.burner && !c.read.arsenal }
}
function cruFight(c, by) {
  if (c.state != 'read') return 'now'
  c.by = by
  c.state = 'fight'
  c.accord = false
  return ''
}
// The stone burner: the legions that came together are blinded, half of them for good
function cruBurn(c) {
  let gone = Math.ceil(c.load.troops / 2)
  c.load.troops -= gone
  c.pool -= gone
  c.blinded += gone
  c.worlds[c.world].burner = false       // spent
  return gone
}
// won or not; gives the men of ours who died
function cruFought(c, won, plan) {
  if (c.state != 'fight') return -1
  let fallen = won ? Math.floor(c.load.troops / 3) : c.load.troops
  fallen = Math.max(0, fallen - c.load.healers)
  c.load.troops -= fallen
  c.pool -= fallen
  c.dead += fallen
  if (won) {
    c.theirs += plan.men
    c.state = 'choose'
  } else cruClose(c, 'lost')
  return fallen
}
const cruGarrisonCost = n => n < 2 ? 1 : 2
const cruChoices = (c, n) => c.state != 'choose' ? [] : ['subdue', 'spare', 'garrison'].filter(k =>
  (k != 'subdue' || !c.accord) && (k != 'garrison' || c.load.troops >= cruGarrisonCost(n)))
// Gives { pay, events: [[kind, world]] }, or null. A world is paid once, whatever happens to it later
function cruChoose(c, how, n) {
  if (cruChoices(c, n).indexOf(how) < 0) return null
  let key = c.world, w = c.worlds[key], pay = c.paid[key] ? 0 : CRU_PAY[how]
  c.paid[key] = 1
  if (how == 'garrison') {
    let left = cruGarrisonCost(n)
    c.load.troops -= left
    c.pool -= left
  }
  w.state = CRU_STATE[how]
  if (how == 'subdue') c.crushed++
  let events = []
  Object.keys(c.worlds).forEach(k => {
    let o = c.worlds[k]
    if (k == key || o.risen) return
    // a world crushed and left without a garrison rises once; a proud world spared turns when another is crushed
    if (o.state == 'subdued') events.push(['revolt', k])
    else if (o.state == 'spared' && o.temper == 'proud' && how == 'subdue') events.push(['betray', k])
    else return
    o.state = 'revolt'
    o.risen = true
  })
  cruClose(c, how)
  return { pay: pay, events: events }
}
function cruClose(c, how) {
  c.log = c.log.concat([{ world: c.world, how: how }])
  c.done++
  c.pool = Math.min(CRU_POOL_MAX, c.pool + CRU_BACK)
  CRU_KINDS.forEach(k => { c.load[k] = 0 })
  c.world = ''
  c.at = null
  c.accord = false
  c.state = c.done >= CRU_CAMPAIGNS || !cruOpenWorlds(c).length || c.pool < 2 ? 'over' : 'berth'
}
function cruWithdraw(c) {
  if (['sailing', 'read', 'talk', 'fight', 'choose'].indexOf(c.state) < 0) return 'now'
  let half = Math.floor(c.load.troops / 2)
  if (c.state == 'sailing') half = 0
  c.pool -= half
  c.dead += half
  cruClose(c, 'left')
  return ''
}
// The price, told at the end: never a score
function cruReport(c) {
  let by = s => Object.keys(c.worlds).filter(k => c.worlds[k].state == s).length
  return { dead: c.dead, theirs: c.theirs, blinded: c.blinded, subdued: by('subdued'), held: by('held'), spared: by('spared'),
    revolt: by('revolt'), end: by('revolt') || by('subdued') ? 'burning' : 'quiet' }
}
