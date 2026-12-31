// The battle of Junction, sixth era, pure rules (tools/test_era6.js plays it). docs/LIVING_STORY.md 6.8. The fight is the
// great battle of dune_battle_engine.js, with its own ground, and an end of its own: whoever wins has walked into the
// trap. The Weapon of the Honored Matres then fires on the field, and the group saves what it can of its army.
// part: 1/part of the battle on the field earns the bonus. span: half of the field. trap: seconds the Weapon fires, one shot each `shot`, seen `aim` before. lift: a ship takes a company
const JN = { span: 72, steep: 14, port: 150, trap: 90, shot: 30, aim: 12, lift: 7, gun: 8, defuse: 5, burst: 14, pay: 32, part: 3, reach: 80, join: 110, alone: 180 }
// from the middle of the field, by line -2..2; left, centre, right; our guns, theirs, their command post
const JN_LINE = [-40, -20, 0, 20, 40], JN_SIDE = [-36, 0, 36], JN_OURS = -56, JN_THEIRS = 56

// gave: who brought goods for the next battle. paid: who has had the bonus of this cycle
const jnState = raw => Object.assign({ stock: {}, raised: 0, site: null, run: null, last: '', saved: 0, gave: [], paid: {} }, raw ? JSON.parse(raw) : {})
// samples: [{ y, home, water }] of the field. Nothing is built there, but nobody fights on someone's land
function jnRefuses(samples, port) {
  if (port < JN.port) return 'port'
  if (samples.some(c => c.home)) return 'home'
  if (samples.filter(c => c.water).length > samples.length / 10) return 'water'
  const ys = samples.map(c => c.y).sort((a, b) => a - b), cut = Math.floor(ys.length / 10) // a few holes and trees do not count
  return ys[ys.length - 1 - cut] - ys[cut] > JN.steep ? 'steep' : ''
}
// ways: how the missions before were won. The feint on Gammu calls a part of their army away, the quiet way blinds a gun
function jnBegin(x, n, fighters, diff, ways, seed) {
  const b = battleNew({ house: 'mercenary', foe: 'harkonnen', n: n, b: fighters, diff: diff, stock: x.stock, raised: x.raised, free: 0, seed: seed })
  if (ways.e6_gammu == 'feint') b.foeReserve = Math.floor(b.foeReserve * 0.75)
  if (ways.e6_gammu == 'quiet') battleSilence(b)
  x.stock = {}
  x.raised = 0
  // here: seconds of each player on the field. did: who has done something useful
  x.run = { b: b, ids: [], here: {}, did: {}, alone: 0, trap: null, told: 0, bossHp: null, boss: false }
  x.gave.forEach(id => { x.run.did[id] = 1 })
  x.gave = []
  return x.run
}
const jnLasted = run => run.b.t + (run.trap ? run.trap.t : 0)
// The bonus is for those who fought: a third of the battle on the field, or one useful deed
const jnEarned = (run, id) => !!run.did[id] || (run.here[id] || 0) * JN.part >= Math.max(1, run.lasted || jnLasted(run))
// A new cycle: what lies in the depot waits for the next battle, with the names of those who brought it
function jnRenew(x) {
  const next = jnState('')
  next.stock = x.run ? x.run.b.stock : x.stock
  next.raised = x.raised
  next.gave = x.gave
  return next
}
// takes what is still needed of one kind of goods: how many are accepted
const jnTakes = (stock, need, key, have) => Math.max(0, Math.min(have, need[key] - (stock[key] || 0)))

// ---------- the Weapon ----------
function jnTrap(run) { run.trap = { t: 0, next: 0, at: -1, army: battleArmy(run.b) } }
// one ship at a time comes down for a company. Returns '', 'wait' or 'none'
function jnLift(run, id) {
  const c = run.b.companies.filter(k => k.id == id && k.n > 0 && k.sector < BATTLE_RESERVE)[0]
  if (!c) return 'none'
  if (run.trap.t < run.trap.next) return 'wait'
  c.sector = BATTLE_RESERVE
  run.trap.next = run.trap.t + JN.lift
  return ''
}
// a second of it: ['aim', sector], ['shot', sector, lost], ['end', share saved]
function jnTrapStep(run) {
  const t = run.trap, b = run.b, out = []
  t.t++
  const left = t.t % JN.shot
  if (left == JN.shot - JN.aim) {
    let best = 0
    for (let i = 1; i < 3; i++) if (battleOurs(b, i) > battleOurs(b, best)) best = i
    t.at = best
    out.push(['aim', best])
  }
  if (left == 0) {
    let lost = 0
    b.companies.forEach(c => { if (c.sector == t.at) { lost += c.n; c.n = 0 } })
    b.lost += lost
    out.push(['shot', t.at, lost])
  }
  if (t.t >= JN.trap) out.push(['end', t.army > 0 ? battleArmy(b) / t.army : 0])
  return out
}
// The end. share: what the Weapon left of the army. Returns the solari of each fighter
function jnClose(x, share) {
  const run = x.run, won = run.b.result == 'won'
  x.stock = battleAfter(run.b).stock
  x.last = won ? (share >= 0.5 ? 'won' : 'cut') : 'lost'
  // the play log reads how it ended here (done, lost); the number makes each end a new one
  x.ends = (x.ends || 0) + 1
  const how = won ? 'done' : 'lost'
  if (!x[how]) x[how] = {}
  x[how][x.last == 'cut' ? 'battle|army_cut' : 'battle'] = x.ends
  if (won) x.saved = Math.max(x.saved, Math.round(share * 100))
  x.run = null
  return won ? Math.round(JN.pay * (0.5 + 0.5 * share)) : 0
}
