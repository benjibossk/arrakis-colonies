// priority: 1
// Non-lethal hand weapons and lingering poisons: the settings and the rules only. Nothing here touches the world.
// Kinds: needle (stunner), baton, grenade, whip (inkvine), snare (shigawire snare or garrote).

// ---------- settings ----------
const HNA = {
  maxDaze: 60,        // ticks: never more than three seconds without control
  immune: 400,        // ticks after a daze, whatever the weapon
  resist: 20,         // ticks of light slowness on a champion, a warden or a boss, never a daze
  daze: { needle: 40, baton: 30, grenade: 30, whip: 0, snare: 60 },
  cooldown: { needle: 120, baton: 200, grenade: 300, whip: 24, snare: 400 },
  blow: { needle: 0, baton: 2, grenade: 0, whip: 4, snare: 6 },   // never takes the last point of health
  yieldAt: 0.35,      // a dazed captain yields below this share of health (0.25 otherwise, dune_officers.js)
  snares: 3,          // snares set at once by one player
  snareLife: 6000,    // ticks
  onset: 600,         // ticks before chaumas works; the signs show at once
  day: 24000,
  residualLife: 72000 // ticks of game time: the residual poison then wears off by itself
}
const HNA_RESIST = ['dune_champion', 'dune_boss', 'dune_battle_boss']
// people a mission or a trade needs as they are
const HNA_KEEP = ['dune_act', 'dune_post', 'dune_prisoner', 'bene_gesserit']

// ---------- who may be struck ----------
// t: { player, self, living, noAI, invulnerable, villager, merchant, ally, has(tag) }
// opts: { on, pvp, serverPvp, duel }
// Returns 'ok', 'resist', or why not: 'closed', 'duel', 'pvp', 'kept'.
function hnaTarget(t, opts) {
  if (!opts.on) return 'closed'
  if (opts.duel) return 'duel'
  if (!t.living || t.self) return 'kept'
  if (t.player) return opts.pvp && opts.serverPvp ? (t.ally ? 'kept' : 'ok') : 'pvp'
  // a creature that already had no AI is never touched: giving it one back would wake a statue or a mission figure
  if (t.noAI || t.invulnerable || t.villager || t.merchant || t.ally) return 'kept'
  if (HNA_KEEP.some(tag => t.has(tag) == true)) return 'kept'
  if (HNA_RESIST.some(tag => t.has(tag) == true)) return 'resist'
  return 'ok'
}

// ---------- the daze ----------
// book: { uuid: { until, free, ai } } ; free = game time when the next daze may start ; ai = this lot took the AI away
function hnaDaze(book, id, kind, now) {
  const ticks = Math.min(HNA.maxDaze, HNA.daze[kind] || 0), was = book[id]
  if (!ticks || (was && now < was.free)) return 0
  book[id] = { until: now + ticks, free: now + ticks + HNA.immune, ai: false }
  return ticks
}
const hnaDazed = (book, id, now) => !!book[id] && now < book[id].until
// ids whose AI must be given back now; all = true when the lot is closed or the server stops
function hnaWake(book, now, all) {
  const out = []
  Object.keys(book).forEach(id => {
    let e = book[id]
    if (e.ai && (all || now >= e.until)) { out.push(id); e.ai = false }
    if (all || (!e.ai && now >= e.free)) delete book[id]
  })
  return out
}
// damage of a non-lethal weapon on someone with this health
const hnaBlow = (kind, health) => Math.max(0, Math.min(HNA.blow[kind] || 0, health - 1))
const hnaYields = (health, maxHealth, dazed) => health <= maxHealth * (dazed ? HNA.yieldAt : 0.25)

// ---------- residual poison (on a player: only with player against player open) ----------
// r: { left, paid } in ticks of play ; null = clean
const hnaResidual = () => ({ left: HNA.residualLife, paid: 0 })
// One step of play time. A counter-dose holds it off; it wears off by itself; closing the lot removes it.
function hnaResidualStep(r, ticks, on) {
  if (!r || !on) return null
  let next = { left: r.left - ticks, paid: Math.max(0, r.paid - ticks) }
  return next.left > 0 ? next : null
}
const hnaActive = r => !!r && r.paid <= 0
const hnaCounterDose = r => r ? { left: r.left, paid: HNA.day } : null

// ---------- goods ----------
HNA.price = {
  stunner: 90, stunner_needle: 3, stun_baton: 60, stun_grenade: 30, inkvine_whip: 70, shigawire_snare: 40,
  chaumas: 30, counter_dose: 20, full_antidote: 60, cibus_hood: 50
}
HNA.needle = { speed: 0.6, range: 16 }
HNA.grenade = { speed: 0.7, fuse: 20, radius: 3, most: 4 }
HNA.whipReach = 4.5   // blocks: one and a half beyond an empty hand

// the nearest first, four at most
const hnaBurst = list => list.filter(t => t.d <= HNA.grenade.radius).sort((a, b) => a.d - b.d).slice(0, HNA.grenade.most)
// a new snare; the oldest of the same player gives way beyond the limit
function hnaSnareAdd(list, snare) {
  const mine = list.filter(s => s.owner == snare.owner)
  const gone = mine.length >= HNA.snares ? mine[0] : null
  return list.filter(s => s !== gone).concat([snare])
}
// whether a creature woken from a daze gets its AI back: a captain who has yielded keeps still (dune_officers.js)
const hnaGiveBack = has => has('dune_prisoner') != true
