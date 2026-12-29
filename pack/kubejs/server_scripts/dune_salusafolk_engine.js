// priority: 1
// The people of the shigawire workshop on Salusa Secundus: the rules, without a game call (tools/test_salusafolk.js runs
// this file alone). The place, its people and their clothes are our invention; the wire and its vine are of the books.
const SLH = {
  rumours: ['prison', 'gate', 'tiger'], rumour: 10,
  vine: { id: 'dune:ind_vine_cut', n: 8, pay: 12, day: 2 },   // she buys twice a day from each player, under what the vine costs by order
  thread: { id: 'dune:ind_thread', n: 8, smuggler: 16, none: 24, guard: 32 },
  letter: { guard: 40, rep: 3 },
  garden: { water: 4, plants: 4, pay: 30, era: 2 }
}
const SLH_JOBS = ['convict', 'spinner', 'gardener', 'guard']

// one player: r rumours heard, l the letter ('' held smuggler guard), g the garden helped, d and v the day and the lots of vine sold, t the next tale, k told of the place
const slhNew = () => ({ r: 0, l: '', g: 0, d: -1, v: 0, t: 0, k: 0 })
const slhHere = (job, open, era) => open && (job != 'gardener' || era >= SLH.garden.era)
const slhPrice = b => SLH.thread[b.l] || SLH.thread.none
const slhLots = (b, day) => SLH.vine.day - (b.d == day ? b.v : 0)
function slhSold(b, day) {
  b.v = b.d == day ? b.v + 1 : 1
  b.d = day
}
// what the convict still offers: for whoever sold him, he is gone and the next one keeps quiet
function slhOffers(b) {
  if (b.l == 'guard') return []
  let out = b.r < SLH.rumours.length ? ['rumour'] : []
  return b.r > 0 && !b.l ? out.concat(['letter']) : out
}
// the letter goes one way only, once
function slhGive(b, to) {
  if (b.l != 'held') return false
  b.l = to
  return true
}
