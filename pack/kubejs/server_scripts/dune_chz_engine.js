// Chusuk and Ecaz: the rules alone, without the game (tools/test_chz.js reads this file first).
// The three strings, the airs, the hufuf vine, the krimskell snare and the growth of Ecaz fogwood.
const CHZ_ORDERS = [
  { wood: 'spruce', notes: [6, 11, 15], pay: 20, air: 'march' },
  { wood: 'birch', notes: [8, 13, 17], pay: 24, air: 'vigil' },
  { wood: 'dark_oak', notes: [4, 9, 13], pay: 28, air: 'work' },
  { wood: 'cherry', notes: [10, 15, 19], pay: 32, air: '' }
]
const CHZ_AIRS = ['march', 'vigil', 'work']
// [effect, ticks alone, ticks as a duet]: short, and once a day for each listener
const CHZ_EFFECTS = {
  march: ['minecraft:resistance', 600, 600],
  vigil: ['minecraft:regeneration', 400, 600],
  work: ['minecraft:haste', 900, 900]
}
const CHZ_PLANKS = 6, CHZ_AGAIN = 12, CHZ_DAY = 24000

// ---------- tuning: every string starts one to four steps off, and the luthier says which way ----------
function chzStrings(notes, random) {
  return notes.map(n => n + (random() < 0.5 ? -1 : 1) * (1 + Math.floor(random() * 4)))
}
const chzTurn = (pos, note, d) => Math.max(note - 6, Math.min(note + 6, pos + d))
const chzHint = (pos, note) => pos > note ? 'high' : pos < note ? 'low' : 'right'
const chzTuned = (strings, notes) => notes.every((n, i) => strings[i] === n)
const chzOrderOf = done => CHZ_ORDERS[done % CHZ_ORDERS.length]
const chzWage = done => done < CHZ_ORDERS.length ? chzOrderOf(done).pay : CHZ_AGAIN
const chzKnows = done => CHZ_AIRS.slice(0, Math.max(0, Math.min(done, CHZ_AIRS.length)))

// ---------- hufuf vine: planted, climbing, ripe ----------
const CHZ_VINE_GROWS = 8000, CHZ_VINE_RIPE = 16000, CHZ_VINES_EACH = 16, CHZ_RECORDS = 300
const CHZ_VINE_BLOCKS = ['dune:chz_vine', 'dune:chz_vine_grow', 'dune:chz_vine_ripe']
const chzVineStage = (since, now) => now - since >= CHZ_VINE_RIPE ? 2 : now - since >= CHZ_VINE_GROWS ? 1 : 0

// ---------- krimskell snare: our own game rule. It bites harder while the prey pulls, and gives way when it holds still
const CHZ_SNARE = { time: 200, step: 10, pull: 0.35, max: 4, slow: 12, rest: 400 }
const chzSnareAmp = (amp, moved) => moved > CHZ_SNARE.pull ? Math.min(CHZ_SNARE.max, amp + 1) : Math.max(0, amp - 1)
const CHZ_BOSSES = ['minecraft:ender_dragon', 'minecraft:wither', 'minecraft:warden', 'minecraft:elder_guardian']
const chzBoss = (type, health) => CHZ_BOSSES.indexOf(type) >= 0 || type.indexOf('cataclysm:') == 0 || type.indexOf('dune_worms:') == 0 || health >= 60

// ---------- Ecaz fogwood: it takes the shape of what its keeper does nearby ----------
const CHZ_KINDS = ['spiral', 'blade', 'sheaf', 'arch']
// act -> [shape, weight]: music is rare, a block placed is common
const CHZ_ACTS = { music: ['spiral', 12], fight: ['blade', 3], crop: ['sheaf', 1], build: ['arch', 1] }
const CHZ_FOG_CAP = 48, CHZ_BOXES_EACH = 4, CHZ_NEAR = 8
function chzFogAct(box, act) {
  const kind = CHZ_ACTS[act][0], weight = CHZ_ACTS[act][1]
  if (box.done) return
  box.pts = box.pts || {}
  box.pts[kind] = Math.min(CHZ_FOG_CAP, (box.pts[kind] || 0) + weight)
}
// the shape that leads; '' while nothing has happened near the box
function chzFogLead(box) {
  let best = '', n = 0
  CHZ_KINDS.forEach(k => { const v = (box.pts || {})[k] || 0; if (v > n) { best = k; n = v } })
  return best
}
// 0 planted, 1 young (one day), 2 grown (two days and a shape): a grown one never changes again
function chzFogStage(box, now) {
  if (box.done) return 2
  if (now - box.since < CHZ_DAY) return 0
  return now - box.since >= 2 * CHZ_DAY && chzFogLead(box) ? 2 : 1
}
const CHZ_FACTIONS = ['atreides', 'harkonnen', 'corrino']
