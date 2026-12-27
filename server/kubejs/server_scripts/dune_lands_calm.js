// The worm and the battles of the lands (docs/LIVING_STORY.md, 5.8): thumpers planted far away draw Shai-Hulud elsewhere, so
// that steps and blows on the battlefield do not call him. Only while a fight is open and a short announced while after it,
// only within the ground of the operation, only on foot. Machines and vehicles are heard as everywhere, and so is the road.
// Nothing is saved: after a restart, only a fight still open plants the thumpers again.
// This file is read before the engine is used: no rule may be used outside a function.
const LANDS_THUMP = 75          // seconds the thumpers still beat once the fight is over: longer than the wait between two columns
const LANDS_EDGE = 15           // seconds between two warnings to the same player who walks in and out
const LandsVec = Java.loadClass('net.minecraft.world.phys.Vec3')
const landsThumps = {}          // house -> { x, z, r, left (-1: the fight is on), in: { player id: 1 }, told: { player id: second } }

// One second of the thumpers of a House. fight: { x, z, r } of the open fight, or null. Returns the record, or null: they are silent
function landsThump(was, fight) {
  if (fight) return { x: fight.x, z: fight.z, r: fight.r, left: -1, in: was ? was.in : {}, told: was ? was.told : {} }
  if (!was) return null
  const left = was.left < 0 ? LANDS_THUMP : was.left - 1
  return left > 0 ? { x: was.x, z: was.z, r: was.r, left: left, in: was.in, told: was.told } : null
}
const landsCalmAt = (x, z) => Object.keys(landsThumps).some(h => Math.hypot(x - landsThumps[h].x, z - landsThumps[h].z) <= landsThumps[h].r)
// Read by the worm (dune_wormsign.js), the steps, the shield, the drum sand and the spice blows (dune_survival.js)
const landsCalm = p => !p.vehicle && String(p.level.dimension) == FRONT_DIM && landsCalmAt(p.x, p.z)
// Read by the storms (dune_storms.js): none breaks out over a battle, nor between two columns
const landsStormless = () => Object.keys(landsThumps).length > 0
// The operation is given up: the thumpers stop at once
function landsUncalm(s, house) {
  const at = landsThumps[house]
  if (!at) return
  delete landsThumps[house]
  fieldNear(s, at, at.r).forEach(p => p.tell(TR('lnd.calm.off').color('red')))
}

// Called every second by landsShown (dune_lands.js)
function landsCalmly(s) {
  const d = landsGet(s), houses = Object.keys(landsThumps)
  landsDrawnOff(s)
  Object.keys(d.ops).forEach(h => { if (houses.indexOf(h) < 0) houses.push(h) })
  houses.forEach(h => {
    const op = d.ops[h], was = landsThumps[h] || null, open = !!op && op.state == 'fight' && !!op.site
    if (!was && !open) return
    const now = landsThump(was, open ? { x: op.site.x, z: op.site.z, r: landsReach(op) } : null), at = now || was
    if (now) landsThumps[h] = now
    else delete landsThumps[h]
    const inside = {}
    fieldNear(s, at, at.r).forEach(p => {
      let id = frontId(p)
      inside[id] = 1
      if (!was) landsQuell(s, p)
      if (!was || (now && now.left < 0 && !at.in[id])) p.tell(TR('lnd.calm.on').color('green'))
      else if (!now) p.tell(TR('lnd.calm.off').color('red'))
      // between two columns the battle goes on: nothing to say
      else if ((was.left < 0 || !at.in[id]) && now.left > 0 && !(op && op.phase == 2)) p.tell(TR('lnd.calm.end', now.left).color('yellow'))
    })
    if (!now) return
    Object.keys(at.in).filter(id => !inside[id]).forEach(id => {
      let p = frontOnline(s, id)
      if (!p || !p.isAlive() || String(p.level.dimension) != FRONT_DIM || (at.told[id] !== undefined && landsMem.clock - at.told[id] < LANDS_EDGE)) return
      at.told[id] = landsMem.clock
      p.tell(TR('lnd.calm.out').color('red'))
    })
    now.in = inside
  })
}
// A worm called by steps before the battle turns away. One called by a machine (reach) keeps coming
function landsQuell(s, p) {
  if (typeof wormRuns != 'object') return
  const k = String(p.uuid), run = wormRuns[k]
  if (run && run.kind == 'walk' && !run.reach && !run.loud) wormLost(s, k, null, null)
  if (typeof wormUp == 'object' && wormUp[k]) landsLureOff(s, p, k)
}
// It is already out of the sand, after him: the far thumpers draw it like any thumper (WormChainEntity.lure). A worm maddened
// by a shield, or ridden, does not listen: the mod sees to it
const LANDS_DRAWN = 400, LANDS_GONE = 100, LANDS_DRAWN_FOR = 25 // blocks to the thumper; blocks from every player, or seconds, after which it is gone
const landsDrawn = []           // { en, n }: the worms on their way out
function landsLureOff(s, p, k) {
  frontLevel(s).getEntities().forEach(en => {
    if (String(en.type) != 'dune_worms:worm_chain' || !en.isAlive()) return
    let prey = en.aggroTargetEntity
    if (!prey || String(prey.uuid) != k) return
    let dx = en.x - p.x, dz = en.z - p.z, far = Math.hypot(dx, dz) || 1
    en.lure(new LandsVec(en.x + dx / far * LANDS_DRAWN, en.y, en.z + dz / far * LANDS_DRAWN))
    landsDrawn.push({ en: en, n: 0 })
  })
}
// One second of the worms on their way out: gone once far from everybody. One that a shield called back is left alone
function landsDrawnOff(s) {
  for (let i = landsDrawn.length - 1; i >= 0; i--) {
    let d = landsDrawn[i], alive = d.en.isAlive()
    if (alive && d.en.thumperTarget) {
      let near = fieldNear(s, d.en, LANDS_GONE).length > 0
      if (near && ++d.n < LANDS_DRAWN_FOR) continue
      d.en.discard()
    }
    landsDrawn.splice(i, 1)
  }
}
