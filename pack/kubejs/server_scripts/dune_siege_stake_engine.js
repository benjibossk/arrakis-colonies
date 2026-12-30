// priority: 1
// The assault a player calls upon himself: what each stake of spice brings, and what is left of it afterwards.
// Pure rules, no game here. The game side is dune_siege_stake.js, the assault itself dune_siege*.js.
// men: share of the ordinary army. how: the doctrine. pay: solari for an enemy who falls. half: spice of one of the two piles
const PRV = {
  sizes: {
    small: { spice: 8, men: 0.4, pay: 4, how: 'blockade' },
    mid: { spice: 24, men: 0.7, pay: 6, how: 'blockade+sappers' },
    big: { spice: 64, men: 1, pay: 9, how: 'blockade+air' }
  },
  least: 4,          // enemies, whatever the stake
  calm: 600000,      // milliseconds between two assaults on one plot
  full: 3,           // wins of a day paid in full, the next ones by half
  fine: ['dune:holtzman_shield', 'dune:lame_kindjal'], // the big stake kept whole, once a day, in turn
  day: 86400000
}
function prvMen(size, n) { return Math.min(n, Math.max(PRV.least, Math.round(n * PRV.sizes[size].men))) }
// mine: what is written of the holder, { day, n, fine, turn }. A new day starts the count again, the turn goes on
function prvDay(mine, now) {
  let day = Math.floor(now / PRV.day), m = mine || {}
  return m.day == day ? { day: day, n: m.n || 0, fine: !!m.fine, turn: m.turn || 0 } : { day: day, n: 0, fine: false, turn: m.turn || 0 }
}
// bait: { size, n }, gone: piles stolen (0 to 2), end: 'held', 'time' or 'taken', dead: enemies fallen,
// here: { id: seconds }, t: seconds of the assault, mine: from prvDay, changed when something was won.
// { back: spice for the holder, shares: [[id, solari]], fine: item or '' }
function prvSettle(bait, gone, end, dead, here, t, mine) {
  let kept = end == 'taken' ? 0 : 2 - gone, out = { kept: kept, back: Math.floor(bait.n * kept / 2), shares: [], fine: '' }
  // whoever stood there for half of it, not who came for the pay
  let who = Object.keys(here).filter(id => here[id] * 2 >= t).sort()
  if (!kept || !who.length) return out
  let pot = Math.floor(dead * PRV.sizes[bait.size].pay * kept / 2)
  if (mine.n >= PRV.full) pot = Math.floor(pot / 2)
  let each = Math.floor(pot / who.length)
  if (each > 0) out.shares = who.map(id => [id, each])
  if (bait.size == 'big' && end == 'held' && kept == 2 && !mine.fine) {
    out.fine = PRV.fine[mine.turn % PRV.fine.length]
    mine.fine = true
    mine.turn++
  }
  if (pot > 0) mine.n++
  return out
}
