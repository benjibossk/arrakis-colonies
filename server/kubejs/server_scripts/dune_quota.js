// The spice quota of the God Emperor in the game (rules: dune_quota_engine.js, docs/LIVING_STORY.md 6.6).
// State of the group: persistentData 'dune_quota', kept across a restart. Command: /dune_quota.
const QUOTA_SPICE = 'dunemm:spice'
const QUOTA_TONES = ['green', 'gold', 'red'], QUOTA_NAMES = ['calm', 'watched', 'hunted']

const quotaLoad = s => quotaState(String(s.persistentData.getString('dune_quota') || ''))
const quotaSave = (s, q) => s.persistentData.putString('dune_quota', JSON.stringify(q))
const quotaEra = s => eraLoad(s).era
const quotaTakes = (s, profit) => quotaIn(quotaEra(s)) ? quotaLevy(quotaLoad(s), QUOTA_ERA, profit) : 0

// dune_ops.js, a mission starts: a count without an answer is a refusal, then the run keeps what it will meet
function quotaStart(s, run) {
  const era = quotaEra(s)
  if (!quotaIn(era) || OPS[run.id].era != QUOTA_ERA) return
  const q = quotaLoad(s)
  if (q.counts) {
    quotaSettle(q, 'refuse', run.n)
    s.tell(TR('e4_quota.unanswered').color('red'))
    quotaSave(s, q)
  }
  run.flags = quotaFlags(q, era)
  const seen = []
  quotaTurns(run.id, run.way, run.flags).forEach(t => { if (seen.indexOf(t.when) < 0) seen.push(t.when) })
  seen.forEach(flag => s.tell(TR('e4_flag.' + flag.replace('.', '_')).color('aqua')))
}
// dune_ops.js, a mission is won for the first time
function quotaCount(s, run) {
  const q = quotaLoad(s)
  if (!quotaWon(q, quotaEra(s), run.id, run.way, run.flags)) return
  quotaSave(s, q)
  dvQuietly(() => s.players.forEach(p => quotaCard(s, p))) // dune_voyages.js
}

function quotaButton(how, color) {
  return Object.assign(TO('e4_quota.do.' + how), { color: color, clickEvent: { action: 'run_command', value: '/dune_quota ' + how } })
}
function quotaCard(s, p) {
  const q = quotaLoad(s), band = quotaBand(q), here = quotaIn(quotaEra(s))
  if (here) {
    p.tell(TR('e4_quota.watch', TR('e4_quota.band.' + QUOTA_NAMES[band]).color(QUOTA_TONES[band]), String(q.watch), String(QUOTA.most)).color('white'))
    if (band) p.tell(TR('e4_quota.levy_now', String(Math.round(QUOTA.levy[band] * 100))).color('gray'))
  } else p.tell(TR('e4_quota.none').color('gray'))
  if (q.hoard) dvTellraw(s, p, [Object.assign(TO('e4_quota.reserve', String(q.hoard)), { color: 'gold' }), ' ', quotaButton('take', 'yellow')])
  if (!here || !q.counts) return
  const n = frontPlayerCount(s), pay = quotaAnswer(q, 'pay', n), hide = quotaAnswer(q, 'hide', n)
  p.tell(TR('e4_quota.asked', String(pay.spice)).color('gold'))
  p.tell(TR('e4_quota.about.pay', String(pay.solari)).color('gray'))
  p.tell(TR('e4_quota.about.hide', String(hide.kept)).color('gray'))
  p.tell(TR('e4_quota.about.refuse').color('gray'))
  dvTellraw(s, p, [quotaButton('pay', 'green'), ' ', quotaButton('hide', 'gold'), ' ', quotaButton('refuse', 'red')])
}
// One player answers for the group, with the spice that player carries
function quotaDo(s, p, how) {
  const q = quotaLoad(s)
  if (!quotaIn(quotaEra(s)) || !q.counts) { p.tell(TR('e4_quota.no_count').color('gray')); return }
  const n = frontPlayerCount(s), ask = quotaAnswer(q, how, n)
  if (dvCount(p, QUOTA_SPICE) < ask.spice) { p.tell(TR('e4_quota.short', String(ask.spice)).color('red')); return }
  if (ask.spice) dvTake(p, QUOTA_SPICE, ask.spice, 'quota')
  const out = quotaSettle(q, how, n)
  quotaSave(s, q)
  if (out.solari) { p.give(Item.of('dune:solari', out.solari)); ledNote(p, 'quota', out.solari) }
  s.tell(TR('e4_quota.done.' + how, p.username).color('gold'))
  if (out.found) s.tell(TR('e4_quota.found', String(out.found)).color('red'))
}
// What a mission under way counts on: it stays in the reserve until the mission ends
function quotaHeld(s) {
  const run = opsLoad(s).run
  return run && quotaTurns(run.id, run.way, run.flags || []).some(t => t.when == 'reserve') ? QUOTA.spend : 0
}
// The reserve is open to the group in every era
function quotaTake(s, p) {
  const q = quotaLoad(s), held = quotaHeld(s), n = Math.min(64, Math.max(0, q.hoard - held))
  if (!n && q.hoard && held) { p.tell(TR('e4_flag.reserve').color('gray')); return }
  if (!n) { p.tell(TR('e4_quota.empty').color('gray')); return }
  q.hoard -= n
  quotaSave(s, q)
  p.give(Item.of(QUOTA_SPICE, n))
  s.tell(TR('e4_quota.taken', p.username, String(n), String(q.hoard)).color('yellow'))
}

ServerEvents.commandRegistry(e => {
  const C = e.commands
  // a command that writes to the chat from a command waits one tick
  const later = act => ctx => {
    const p = ctx.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => act(p.server, p))
    return 1
  }
  const root = C.literal('dune_quota').executes(later((s, p) => quotaCard(s, p)))
  ;['pay', 'hide', 'refuse'].forEach(how => root.then(C.literal(how).executes(later((s, p) => quotaDo(s, p, how)))))
  root.then(C.literal('take').executes(later((s, p) => quotaTake(s, p))))
  // for a test: /dune_quota test watched | hunted | reserve | count
  const test = C.literal('test').requires(src => src.hasPermission(2))
  const set = { watched: q => { q.watch = QUOTA.watched }, hunted: q => { q.watch = QUOTA.hunted }, reserve: q => { q.hoard = QUOTA.spend }, count: q => { q.counts = 1 } }
  Object.keys(set).forEach(name => test.then(C.literal(name).executes(later((s, p) => { const q = quotaLoad(s); set[name](q); quotaSave(s, q); quotaCard(s, p) }))))
  e.register(root.then(test))
})
