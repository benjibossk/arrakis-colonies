// The Royal Cart of the story (dune_story_c6.js, steps with scene 'e4_cart'): one entity of dune_vehicles, always
// empty, never ridden, no damage. The mission says where it belongs; this file keeps exactly one there and takes
// it away everywhere else: after a failure, an abandon, the end, a restart or a second copy.

const OPS_CART_ID = 'dune_vehicles:royal_cart', OPS_CART_TAG = 'dwc_royal'
const opsCartMem = { clock: 0, miss: 0 }

// The place of the cart now: that of the last step up to the present one that shows it, or null
function opsCartWanted(data) {
  if (!opsLive(data)) return null
  const run = data.run, steps = opsSteps(run)
  for (let i = Math.min(run.step, steps.length - 1); i >= 0; i--) {
    if (steps[i].scene == 'e4_cart' && run.places[steps[i].place] && !run.places[steps[i].place].fallen) return run.places[steps[i].place]
  }
  return null
}
// Middle of the 3 x 5 ground the scene reserves (at.cart: corner given by the place), on its highest block
function opsCartSpot(at) {
  return { x: (at.cart ? at.cart[0] : at.x - 6) + 1.5, z: (at.cart ? at.cart[1] : at.z - 2) + 2.5 }
}
function opsCartGround(s, at) {
  const x = at.cart ? at.cart[0] : at.x - 6, z = at.cart ? at.cart[1] : at.z - 2
  let y = -999
  for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j += 2) y = Math.max(y, opsHigh(s, at, x + i, z + j))
  return y
}

// Called every second by opsSecond (dune_ops.js), also with no mission running: that is when the cart goes away
function opsCartSecond(s, data) {
  if (!Platform.isLoaded('dune_vehicles')) return
  const at = opsCartWanted(data)
  if (++opsCartMem.clock % (at ? 2 : 10) != 0) return
  const spot = at ? opsCartSpot(at) : null, tag = at ? opsRunTag(data.run) : ''
  let kept = false
  opsDims(data).forEach(dim => {
    s.getLevel(dim).getEntities().forEach(en => {
      if (String(en.type) != OPS_CART_ID || !en.isAlive()) return
      if (typeof rbrFalls == 'function' && rbrFalls(s, en)) return // dune_rbr.js: on its way down
      const here = !kept && at && dim == at.dim && Math.abs(en.x - spot.x) < 1.5 && Math.abs(en.z - spot.z) < 1.5 && en.getTags().contains(tag)
      if (here) kept = true
      else en.discard()
    })
  })
  // Summon only where entities live, and after two empty looks: a saved cart is read after its chunk
  if (kept || !at || !s.getLevel(at.dim).isPositionEntityTicking(new FrontPos(Math.floor(spot.x), 64, Math.floor(spot.z)))) {
    opsCartMem.miss = 0
    return
  }
  if (++opsCartMem.miss < 2) return
  opsCartMem.miss = 0
  const y = opsCartGround(s, at)
  // a mission begun before the cart was an entity still has its litter of blocks: leave that one alone
  if (opsBlockId(s, at.dim, Math.floor(spot.x), y - 1, Math.floor(spot.z)) == 'minecraft:gray_stained_glass') return
  opsCmd(s, at.dim, `summon ${OPS_CART_ID} ${spot.x} ${y} ${spot.z} {Rotation:[${at.turned || 0}f,0f],Tags:["${OPS_CART_TAG}","${tag}"]}`)
}
