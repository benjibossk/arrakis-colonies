// priority: 1
// The buried harvester, the rules: an old machine under the sand of the deep desert, and its engine behind a plug of
// fused sand that only a Create drill cuts. The game side is dune_buriedrig.js, the wreck tools/gen_buriedrig.py,
// the design docs/CREATE_LIFE.md. Nothing here touches the world. Times are in game ticks.
const BRG = {
  kind: 'buried_harvester', slot: 22,        // slot: number of the saved terrain, away from storms (0-7), harvest (20) and lease (21)
  w: 35, h: 13, l: 53,                       // the box of the template
  crust: [[23, 1, 38], [25, 3, 40]],         // the plug, 27 blocks
  engine: [22, 2, 39],
  sand: 'dune:fused_sand', stuck: 'dune:harvester_engine_stuck', free: 'dune:harvester_engine',
  need: 12,                                  // blocks to drill before the engine comes loose
  look: 5, watch: 96,                        // seconds between two looks, and only with a player that close
  sign: 2400, calm: 3600,                    // the worm comes 2 minutes after the drill is heard, then leaves 3 minutes of peace
  loud: 600, heal: 6,                        // a drill heard in the last 30 seconds: the passage fuses 6 blocks of sand again
  life: 144000, stay: 12000,                 // two hours for a wreck nobody opens, ten minutes once the engine is gone
  first: 6000, rest: 72000, retry: 6000,
  marks: 600, own: 8                         // blocks of players remembered; from 8 left behind the hulk is theirs
}

function brgState(old) {
  let st = old && typeof old == 'object' ? old : {}
  return { open: st.open === true, next: Number(st.next) || 0, site: st.site || null }
}
function brgStart(asked) {
  return { n: BRG.slot, s: 'seek', k: BRG.kind, t: 0, b: 0, near: 48, asked: asked === true }
}
function brgCells() {
  let out = [], a = BRG.crust[0], b = BRG.crust[1]
  for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) out.push([x, y, z])
  return out
}
function brgSettle(site, now) {
  site.phase = 'sealed'
  site.t0 = now
  site.left = brgCells().length
  site.lost = 0
}
// What is left of the plug at this look. Returns true when a drill has worked since the last one
function brgDrilled(site, left, now) {
  let cut = site.left - left
  site.left = left
  if (cut <= 0) return false
  site.lost += cut
  site.last = now
  return true
}
// The drill is heard: when the worm comes, or null when it is on its way already or resting
function brgHeard(site, now) {
  if (site.due != null || now < (site.calm || 0)) return null
  site.due = now + BRG.sign
  site.way = null
  return site.due
}
// The worm has passed: how many blocks of sand fuse again. Whoever stopped the drill in time loses nothing
function brgPassed(site, now) {
  let loud = site.last != null && now - site.last < BRG.loud
  site.due = null
  site.calm = now + BRG.calm
  return loud && site.phase == 'sealed' ? BRG.heal : 0
}
function brgLoose(site) { return site.phase == 'sealed' && site.lost >= BRG.need }
function brgOver(site, now) {
  if (site.phase == 'taken') return now - site.end >= BRG.stay
  return site.phase != null && now - site.t0 >= BRG.life
}
// ids: what stands today where players have placed blocks. One machine left there, or eight blocks, and the hulk is theirs
function brgTheirs(ids) {
  let blocks = ids.filter(id => id != 'minecraft:air' && id != BRG.sand)
  return blocks.length >= BRG.own || blocks.some(id => id.split(':')[0].startsWith('create'))
}
