// The rules of the last fight for Rakis, chapter r of the great battles (dune_fall_engine.js). No Minecraft here.
// The planet is lost whatever is done: what counts is the families, the worm and the ships that get away.
// Tested by tools/test_rakis_engine.js.

const RK_GROUP = 20, RK_UNHELPED = 12        // people of a sector's families; those who come by themselves
const RK_FAMILIES = [300, 420, 540]          // seconds: the families of the left, centre and right reach their pad
const RK_PADS = [960, 1040, 1120]            // the ship of each pad leaves
const RK_HAUL = [600, 960], RK_WORM_SHIP = 1200

const rakisNew = () => ({ haul: 0, hand: false, aboard: false, gathered: [0, 0, 0], ships: 0 })
const rakisEscorts = (b, i) => b.companies.filter(c => c.sector == i && c.n > 0 && c.order == 'escort').length
const rakisPhase = b => b.t < 240 ? 'posts' : b.t < 600 ? 'families' : b.t < 960 ? 'worm' : b.t < 1200 ? 'ships' : 'last'

// what the chapter does by itself, second by second
function rakisChapter(b, ev) {
  const r = b.rk
  RK_FAMILIES.forEach((at, i) => {
    if (b.t != at) return
    const helped = !b.sectors[i].lost && (b.sectors[i].player || rakisEscorts(b, i) > 0)
    r.gathered[i] = b.sectors[i].lost ? 0 : helped ? RK_GROUP : RK_UNHELPED
    b.civ.lost += RK_GROUP - r.gathered[i]
    ev.push({ k: 'rk_family', sector: i, n: r.gathered[i] })
  })
  if (b.t == RK_HAUL[0]) ev.push({ k: 'rk_worm' })
  if (b.t > RK_HAUL[0] && b.t <= RK_HAUL[1] && !r.aboard) {
    // everyone pulls: the centre that holds, players at its front and at the cradle, up to two escorting companies
    if (!b.sectors[1].lost) r.haul += 0.15 + (b.sectors[1].player ? 0.1 : 0)
    r.haul += (r.hand ? 0.25 : 0) + Math.min(2, rakisEscorts(b, 1)) * 0.05
    r.haul = Math.min(100, r.haul)
    if (r.haul >= 100) { r.aboard = true; ev.push({ k: 'rk_aboard' }) }
  }
  r.hand = false
  if (b.t == RK_HAUL[1] && !r.aboard) ev.push({ k: 'rk_other' })
  RK_PADS.forEach((at, i) => {
    if (b.t != at) return
    const n = r.gathered[i]
    if (b.sectors[i].lost) { b.civ.lost += n; ev.push({ k: 'rk_noship', sector: i }) }
    else { b.civ.safe += n; r.ships++; ev.push({ k: 'rk_ship', sector: i, n: n }) }
    r.gathered[i] = 0
  })
  if (b.t == RK_WORM_SHIP && r.aboard) { r.ships++; ev.push({ k: 'rk_wormship' }) }
}

// 0, 1 or 2: people above all, then the worm, then the ships
function rakisTier(b) {
  const score = b.civ.safe / b.civ.total * 0.5 + (b.rk.aboard ? 0.3 : 0) + b.rk.ships / 4 * 0.2
  return score >= 0.7 ? 2 : score >= 0.4 ? 1 : 0
}
