// Rules of the desert things of the books: the stillsuit filters, the paracompass and the baliset. No call to the
// game here (tools/test_wikidesert.js plays them under Node). The wiki gives the stillsuit, the paracompass, the
// baliset and the plants; every number and every rule below is our own.
const WKD = {
  // one cycle = one water return of dune_survival.js (20 s): filters last 20 minutes worn, 30 when a friend fits them
  filter: 60, friendFilter: 90,
  fitRep: 10, fitPrice: 15,
  cell: 320, edge: 40, refill: 10, reach: 4,
  hear: 12, duet: 8, song: 300, duetSong: 600
}

// Extra water of one cycle, over the 1 every full stillsuit gives: the fit of the Fremen on the even cycles, the
// filters on the odd ones. Never below the plain suit: a suit that is not looked after loses nothing.
function wkdBonus(fit, filter, n) {
  return (fit && n % 2 == 0 ? 1 : 0) + (filter > 0 && n % 2 == 1 ? 1 : 0)
}

// A stable number from 0 to 1 for a cell of the desert. Every product stays an exact integer (below 2^53).
function wkdHash(a, b, salt) {
  const m = 2147483647
  let h = ((a * 73856093 + b * 19349663 + salt * 83492791) % m + m) % m
  for (let i = 0; i < 3; i++) h = (h * (h % 65521 + 48271) + 12345) % m
  return h / m
}
// The hidden cache of a cell: nothing of it is written in the world
function wkdCache(cx, cz, salt) {
  const room = WKD.cell - 2 * WKD.edge
  return { key: cx + ',' + cz, x: cx * WKD.cell + WKD.edge + Math.floor(wkdHash(cx, cz, salt) * room),
    z: cz * WKD.cell + WKD.edge + Math.floor(wkdHash(cz, cx, salt + 1) * room) }
}
// The nearest cache still full around x, z. found: cell key -> game day it was emptied
function wkdNearest(x, z, salt, found, day) {
  const cx = Math.floor(x / WKD.cell), cz = Math.floor(z / WKD.cell)
  let best = null
  for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
    let c = wkdCache(cx + i, cz + k, salt)
    if (found[c.key] !== undefined && day - found[c.key] < WKD.refill) continue
    c.d = Math.hypot(c.x - x, c.z - z)
    if (!best || c.d < best.d) best = c
  }
  return best
}

// Three airs of our own, for two octaves of note blocks (0 to 24). [note, ticks before the next one]
const WKD_SCALE = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19, 20, 22, 24]   // a minor mode
const WKD_TUNES = {
  dunes: [[7, 8], [10, 8], [12, 12], [10, 4], [8, 8], [7, 8], [3, 12], [5, 4], [7, 8], [8, 8], [7, 8], [5, 8], [3, 8], [2, 8], [7, 16]],
  water: [[12, 6], [14, 6], [15, 12], [19, 6], [17, 6], [15, 12], [14, 6], [12, 6], [10, 12], [12, 6], [14, 6], [12, 18]],
  march: [[7, 5], [7, 5], [12, 10], [10, 5], [8, 5], [7, 10], [8, 5], [10, 5], [12, 10], [15, 5], [14, 5], [12, 20]]
}
const WKD_AIRS = Object.keys(WKD_TUNES)
// A note block sound plays from 0.5 to 2: 12 is the middle of the two octaves
const wkdPitch = n => Math.round(Math.pow(2, (n - 12) / 12) * 1000) / 1000
// The second voice sings a third below, inside the mode
function wkdUnder(n) {
  const i = WKD_SCALE.indexOf(n)
  return i >= 2 ? WKD_SCALE[i - 2] : n
}
// 0 to 7 as directionKey of dune_camps.js: the key 'dir.<n>'
const wkdDir = (dx, dz) => (Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) + 8) % 8
const wkdFar = d => d < 24 ? Math.round(d) : Math.round(d / 10) * 10
