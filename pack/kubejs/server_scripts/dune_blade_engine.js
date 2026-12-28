// priority: 1
// The ladder of blades (docs/MORE_CONTENT.md, addition 10): the rules, without a single game call (tools/test_blade.js).
// Game side: dune_blade.js. Times are server ticks.
// A style is how a man fights: what he shows, what lets a blow in, and the move he announces. A guard is the answer
// to that move, learned once and kept. Nothing here knows Minecraft.

// guard: the answer to the style's move
const BLADE_STYLES = { high: { guard: 'roof' }, low: { guard: 'heel' }, shield: { guard: 'slow' }, two: { guard: 'cut' },
  taunt: { guard: 'still' }, patient: { guard: 'measure' } }

// f: { crouch: ticks since the sneak key went down, -1 if it is up; air; struck: ticks since one's own last blow;
//      still: ticks since one last moved or struck; back: blocks gained from the foe in half a second }
const BLADE_GUARDS = {
  roof: f => f.crouch >= 0 && f.crouch <= 14,     // duck at the last moment
  heel: f => !!f.air,                             // jump
  slow: f => f.crouch >= 20,                      // stay low, and let it come
  cut: f => f.struck >= 0 && f.struck <= 14,      // strike into his blow
  still: f => f.still >= 20,                      // neither move nor strike
  measure: f => f.back >= 0.7                     // step back
}

const BLADE = {
  blow: 6,          // what one blow that gets in takes away, whatever the weapon
  gap: 10,          // a blow sooner after the last one does nothing
  first: 60, every: 90, crowd: 75,   // the announced moves: the first one, then one every so often (crowd: four players or more)
  wind: 30, taunt: 40,               // from the sign to the blow
  open: 50,                          // after a move answered, every blow gets in
  reach: 5,
  slow: 30, pair: 24,                // shield: the blade must have rested; two blades: the second blow comes at once
  hurt: 6, riposte: 3,
  points: 3,                         // first blood: blows to win
  court: 1200, tired: 3600,          // before the court: not sooner than this, not later than that
  pay: [40, 60, 80], cup: 150, account: 16, wrong: 3
}

// The six masters: where they live, and what they look like (a person who exists already)
const BLADE_MASTERS = {
  vey: { world: 'caladan', tag: 'caladan_keep', look: 'atreides/knight', blade: 'dune:lame_atreides', color: 'green' },
  brask: { world: 'giedi', tag: 'giedi_arena', look: 'harkonnen/noble', blade: 'dune:lame_harkonnen', color: 'red' },
  harun: { world: 'arrakis', tag: 'sietch', look: 'fremen/knight', blade: 'dune:lame_crys', color: 'gold' },
  morrow: { world: 'wallach', tag: 'wallach_places', look: 'benegesserit/noble', blade: 'dune:lame_kindjal', color: 'dark_purple' },
  fere: { world: 'kaitain', tag: 'kaitain_theatre', look: 'atreides/noble', blade: 'dune:lame_rapiere', color: 'yellow' },
  varrok: { world: 'salusa', tag: 'salusa_parade', look: 'corrino/guardsardaukar', blade: 'dune:lame_sardaukar', color: 'dark_red' }
}

// The ladder, in order. a: style above half health; b: below. teach: the guard the win gives (it also works during that
// bout). strict: no weakness of the style lets a blow in, only a move answered with its guard does.
const BLADE_RUNGS = [
  { m: 'vey', a: 'high', b: 'low', teach: 'roof' }, { m: 'brask', a: 'low', b: 'high', teach: 'heel' },
  { m: 'vey', a: 'high', b: 'low', strict: true }, { m: 'brask', a: 'low', b: 'high', strict: true },
  { m: 'harun', a: 'two', b: 'high', teach: 'cut' }, { m: 'morrow', a: 'taunt', b: 'low', teach: 'still' },
  { m: 'harun', a: 'two', b: 'taunt', strict: true }, { m: 'morrow', a: 'taunt', b: 'high', strict: true },
  { m: 'fere', a: 'shield', b: 'two', teach: 'slow' }, { m: 'varrok', a: 'patient', b: 'taunt', teach: 'measure' },
  { m: 'fere', a: 'shield', b: 'patient', strict: true }, { m: 'varrok', a: 'patient', b: 'low', strict: true }
]

// The three tournaments, after a row. blood: first to three blows; drug: find the drugged blade before the bout;
// court: neither too fast nor too slow
const BLADE_CUPS = [
  { after: 4, rule: 'blood', world: 'caladan', tag: 'caladan_places', m: 'vey', a: 'high', b: 'low', hp: 600 },
  { after: 8, rule: 'drug', world: 'giedi', tag: 'giedi_arena', m: 'brask', a: 'two', b: 'taunt', hp: 90 },
  { after: 12, rule: 'court', world: 'kaitain', tag: 'kaitain_theatre', m: 'fere', a: 'shield', b: 'patient', hp: 90 }
]

// ---------- the book of one player ----------
const bladeBook = o => Object.assign({ found: {}, won: {}, guards: {}, cups: {}, rank: false }, o || {})
const bladeRow = n => Math.floor((n - 1) / 4)
const bladeHp = (n, players) => {
  const r = BLADE_RUNGS[n - 1]
  return Math.round((r.strict ? 72 + 6 * bladeRow(n) : 42 + 6 * bladeRow(n)) * (1 + 0.08 * (Math.max(1, Math.min(8, players)) - 1)))
}

// Why this rung cannot be fought, or null: 'order' (the one before), 'unfound' (his master)
function bladeWhy(book, n) {
  if (n > 1 && !book.won[n - 1]) return 'order'
  if (!book.found[BLADE_RUNGS[n - 1].m]) return 'unfound'
  return null
}
const bladeNext = book => {
  for (let n = 1; n <= BLADE_RUNGS.length; n++) if (!book.won[n]) return n
  return 0
}
function bladeCupWhy(book, i) {
  if (!book.won[BLADE_CUPS[i].after]) return 'order'
  if (i && !book.cups[i - 1]) return 'order'
  return null
}
const bladeRanked = book => BLADE_RUNGS.every((r, i) => book.won[i + 1]) && BLADE_CUPS.every((c, i) => book.cups[i])

// A rung won: returns { first, pay, guard } and writes it
function bladeWin(book, n) {
  const r = BLADE_RUNGS[n - 1], first = !book.won[n]
  book.won[n] = 1
  const guard = r.teach && !book.guards[r.teach] ? r.teach : null
  if (guard) book.guards[guard] = 1
  return { first: first, pay: first ? BLADE.pay[bladeRow(n)] : 0, guard: guard }
}
function bladeCupWin(book, i) {
  const first = !book.cups[i]
  book.cups[i] = 1
  return { first: first, pay: first ? BLADE.cup : 0 }
}
// A return bout mixes two other styles; turn: how many return bouts were fought on this rung
function bladeOther(n, turn) {
  const r = BLADE_RUNGS[n - 1], keys = Object.keys(BLADE_STYLES), rest = keys.filter(k => k != r.a && k != r.b)
  const a = rest[turn % rest.length], b = rest[(turn + 1 + (turn / rest.length | 0)) % rest.length]
  return { a: a, b: a == b ? rest[(turn + 2) % rest.length] : b }
}

// The account bought about an opponent: two styles, one of them wrong one time in three (always the same for one player)
function bladeHash(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.codePointAt(i); h = Math.imul(h, 16777619) >>> 0 }
  return h
}
function bladeAccount(id, n) {
  const r = BLADE_RUNGS[n - 1], h = bladeHash(id + ':' + n), said = [r.a, r.b]
  if (h % BLADE.wrong == 0) {
    let rest = Object.keys(BLADE_STYLES).filter(k => k != r.a && k != r.b)
    said[(h >>> 4) & 1] = rest[(h >>> 8) % rest.length]
  }
  return said
}

// The drugged blade: three handlers, each says which blade is, or is not, drugged; exactly one of them tells the
// truth. Only the sets of words with one single answer are kept, no two of them the same, one at least a denial.
const bladeSaidTrue = (say, drugged) => say.not ? say.blade != drugged : say.blade == drugged
const bladeAnswers = says => [0, 1, 2].filter(x => says.filter(y => bladeSaidTrue(y, x)).length == 1)
const BLADE_PUZZLES = (function () {
  const words = [], out = []
  for (let b = 0; b < 3; b++) { words.push({ blade: b, not: false }); words.push({ blade: b, not: true }) }
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) for (let k = 0; k < 6; k++) {
    let says = [words[i], words[j], words[k]]
    if (i != j && j != k && i != k && says.some(w => w.not) && says.some(w => !w.not) && bladeAnswers(says).length == 1) out.push(says)
  }
  return out
})()
function bladeDrug(seed) {
  const says = BLADE_PUZZLES[bladeHash('drug:' + seed) % BLADE_PUZZLES.length]
  return { drugged: bladeAnswers(says)[0], says: says }
}

// ---------- one fight ----------
// o: { n, a, b, hp, teach, strict, rule, players, guards }
function bladeFight(o, now) {
  return { a: o.a, b: o.b, hp: o.hp, teach: o.teach || null, strict: !!o.strict, rule: o.rule || null, guards: o.guards || {},
    every: (o.players || 1) >= 4 ? BLADE.crowd : BLADE.every, start: now, next: now + BLADE.first, move: null, open: 0,
    swung: -999, caught: -999, blow: -999, missed: null, points: [0, 0], style: o.a, out: null }
}
const bladeStyleAt = (f, hp) => hp > f.hp / 2 ? f.a : f.b
// does this answer turn the move? Only a guard learned, or the one this bout teaches
function bladeKnows(f, style) { return !!f.guards[BLADE_STYLES[style].guard] || f.teach == BLADE_STYLES[style].guard }

// One blow of the fighter: 'soon' (nothing), 'pass', 'parry' or 'riposte'
function bladeBlow(f, now, facts) {
  if (now - f.blow < BLADE.gap) return 'soon'
  f.blow = now
  const style = f.style, rested = now - f.swung >= BLADE.slow, paired = now - f.caught <= BLADE.pair
  f.swung = now
  if (f.move && f.move.style == 'taunt') { f.move.struck = true; if (now > f.open) return bladeLost(f, style, 'riposte') }
  if (now <= f.open) return 'pass'
  if (!f.strict) {
    if (style == 'high' && facts.crouch >= 0) return 'pass'
    if (style == 'low' && facts.air) return 'pass'
    if (style == 'shield' && rested) return 'pass'
    // the second of two blows struck at once, the first after a rest: hammering does not do it
    if (style == 'two') {
      if (paired) { f.caught = -999; return 'pass' }
      if (rested) f.caught = now
    }
  }
  return bladeLost(f, style, style == 'patient' || style == 'taunt' ? 'riposte' : 'parry')
}
function bladeLost(f, style, how) {
  f.missed = style
  if (how == 'riposte' && f.rule == 'blood') f.points[1]++
  return how
}
// A blow that got in, in a fight to first blood
function bladePoint(f) {
  f.points[0]++
  f.open = 0
  f.move = null
}

// What happens now. hp: the foe's health; facts as above, with dist: blocks to the foe. Returns [{ do, style }]
function bladeTurn(f, now, hp, facts) {
  const out = []
  if (f.out) return out
  if (f.rule == 'court' && now - f.start >= BLADE.tired) { f.out = 'slow'; return [{ do: 'slow' }] }
  if (f.rule == 'blood' && (f.points[0] >= BLADE.points || f.points[1] >= BLADE.points)) {
    f.out = f.points[0] >= BLADE.points ? 'won' : 'lost'
    return [{ do: f.out }]
  }
  const style = bladeStyleAt(f, hp)
  if (style != f.style) {
    f.style = style
    f.move = null
    f.next = Math.min(f.next, now + 40)
    out.push({ do: 'shift', style: style })
  }
  if (f.move && now >= f.move.at) {
    let m = f.move
    f.move = null
    let near = facts.dist <= BLADE.reach, turned = near && bladeKnows(f, m.style) && BLADE_GUARDS[BLADE_STYLES[m.style].guard](facts) && !(m.style == 'taunt' && m.struck)
    // the natural weakness of the two styles which wait: a taunt nobody took, a lunge at somebody who is gone
    let overdone = !f.strict && ((m.style == 'taunt' && !m.struck) || (m.style == 'patient' && !near))
    if (turned) { f.open = now + BLADE.open; out.push({ do: 'turned', style: m.style }) }
    else if (overdone) { f.open = now + BLADE.open; out.push({ do: 'open', style: m.style }) }
    else if (!near) out.push({ do: 'miss', style: m.style })
    else {
      f.missed = m.style
      if (f.rule == 'blood') f.points[1]++
      out.push({ do: 'land', style: m.style })
    }
  } else if (!f.move && now >= f.next && now > f.open) {
    f.move = { style: style, at: now + (style == 'taunt' ? BLADE.taunt : BLADE.wind), struck: false }
    f.next = now + f.every
    out.push({ do: 'move', style: style })
  }
  return out
}
// The blow that would end it: before the court, too soon is an offence
function bladeTooFast(f, now) { return f.rule == 'court' && now - f.start < BLADE.court }
