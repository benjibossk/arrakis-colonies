// The bridge of the Royal Road over the Idaho River (tools/place_rbr.py, rules: dune_rbr_engine.js): where the cart of
// Leto II goes down. Closed until /dune_rbr on: the gorge and its bridge stand, dry, and the mission e4_bridge stays on
// the bridge of Onn. Open, the river runs in the fourth age only, and when the escort of the cart is beaten the middle
// of the bridge falls with the cart. State: persistentData 'rbr_state' of the server, one bridge per world; 'falling' is
// written before the first block, so a restart in the middle ends the fall. /dune_rbr reset puts the span back.

const rbrMem = { t: 0, falling: false }
const rbrOpen = s => s.persistentData.getInt('rbr_open') == 1
const rbrRead = s => rbrState(String(s.persistentData.getString('rbr_state') || ''))
const rbrWrite = (s, st) => s.persistentData.putString('rbr_state', JSON.stringify(st))
const rbrLevel = s => s.getLevel(OPS_ARRAKIS)

// the bridge around this point, {box, rot} like stpStart, or null
function rbrAt(level, x, y, z) {
  try {
    let found = level.structureManager()['getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)'](new ArkPos(x, y, z), ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse(RBR_STRUCTURE)))
    if (!found || found.isValid() != true) return null
    let piece = found.getPieces().get(0), b = piece.getBoundingBox(), turn = String(piece.getRotation()).toLowerCase()
    return { box: [Number(b.minX()), Number(b.minY()), Number(b.minZ()), Number(b.maxX()), Number(b.maxY()), Number(b.maxZ())],
      rot: turn.indexOf('counter') >= 0 ? 3 : turn.indexOf('180') >= 0 ? 2 : turn.indexOf('90') >= 0 ? 1 : 0 }
  } catch (err) { console.error('[dune] the bridge of the Royal Road was not read: ' + err); return null }
}
const RBR_BLAST = 5   // blocks a TNT or a creeper reaches
const rbrInside = (level, x, y, z) => String(level.dimension) == OPS_ARRAKIS && !!rbrAt(level, x, y, z)

// a point of the template in the world, [x, y, z]
function rbrWorld(site, lx, ly, lz) {
  let w = stpAt(site, lx, lz)
  return [w[0], site.box[1] + ly, w[1]]
}

// every chunk of the bridge is loaded: fill, setblock and place say nothing on one that is not
function rbrLoaded(s, site) {
  let level = rbrLevel(s), b = site.box
  for (let cx = b[0] >> 4; cx <= b[3] >> 4; cx++) {
    for (let cz = b[2] >> 4; cz <= b[5] >> 4; cz++) if (!level.hasChunk(cx, cz)) return false
  }
  return true
}

const rbrRun = (s, cmd) => s.runCommandSilent(`execute in ${OPS_ARRAKIS} run ${cmd}`)
function rbrBox(s, a, b, with_) {
  rbrRun(s, `fill ${Math.min(a[0], b[0])} ${a[1]} ${Math.min(a[2], b[2])} ${Math.max(a[0], b[0])} ${b[1]} ${Math.max(a[2], b[2])} ${with_}`)
}
function rbrPatch(s, site, name) {
  let at = rbrWorld(site, RBR_PATCH[0], RBR_PATCH[1], RBR_PATCH[2])
  rbrRun(s, `place template dune:${name} ${at[0]} ${at[1]} ${at[2]} ${RBR_TURNS[site.rot]}`)
}
function rbrNear(s, site) {
  let c = rbrWorld(site, RBR_CART[0], RBR_DECK, RBR_CART[1])
  let near = []
  s.players.forEach(p => { if (String(p.level.dimension) == OPS_ARRAKIS && Math.hypot(p.x - c[0], p.z - c[2]) < 128) near.push(p) })
  return near
}

// called by opsPlaces (dune_ops.js) before wplPlace; false: the place is found as before, on the bridge of Onn
function rbrPlace(s, places, name, from, run, dim) {
  if (name != 'e4_bridge' || run.id != 'e4_bridge' || !rbrOpen(s)) return false
  let st = rbrRead(s), site = st.site
  if (!site) {
    let found = opsFind(s, 'rbr_bridge', from.x, from.z, dim)
    if (!found) return false
    site = stpStart(s, 'rbr_bridge', found)
    if (!site) return false
  }
  let end = stpAt(site, RBR_END[0], RBR_END[1])
  if (Math.hypot(end[0] - from.x, end[1] - from.z) > RBR_FAR) return false
  let cart = stpAt(site, RBR_CART[0], RBR_CART[1])
  // fallen: the point stays on the rim and no cart is shown, a replay included
  places[name] = { dim: OPS_ARRAKIS, x: end[0], z: end[1], cart: [cart[0] - 1, cart[1] - 2], turned: site.rot * 90, reach: 48,
    rbr: true, fallen: st.phase != 'intact', spots: RBR_CACHES.map(c => rbrWorld(site, c[0], c[1], c[2])) }
  if (!st.site) { st.site = site; rbrWrite(s, st) }
  return true
}

// called by opsAdvance (dune_ops.js), before the run is saved
function rbrAfter(s, run, before) {
  if (run.id != 'e4_bridge' || before != 'escort') return
  let at = run.places.e4_bridge, st = rbrRead(s)
  if (!at || !at.rbr || at.fallen || !rbrOpen(s) || !st.site || st.phase != 'intact') return
  at.fallen = true
  st.phase = 'falling'
  rbrWrite(s, st)                                    // before the first block
  rbrMem.t = 1
  rbrMem.falling = true
  let c = rbrWorld(st.site, RBR_CART[0], RBR_DECK, RBR_CART[1])
  rbrRun(s, `tag @e[type=${OPS_CART_ID},x=${c[0]},y=${c[1]},z=${c[2]},distance=..6,limit=1,sort=nearest] add rbr_fall`)
  rbrNear(s, st.site).forEach(p => p.tell(TR('rbr.fall').color('red')))
}

// called by opsCartSecond (dune_ops_cart.js): the cart on its way down is left alone, and only while it falls
function rbrFalls(s, en) {
  return en.getTags().contains('rbr_fall') && rbrRead(s).phase == 'falling'
}

function rbrSetAside(s, site, p) {
  let to = rbrAside(site, Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))
  if (!to) return
  let w = rbrWorld(site, to[0], RBR_DECK, to[1])
  p.fallDistance = 0
  p.teleportTo(w[0] + 0.5, w[1], w[2] + 0.5)
  s.runCommandSilent(`effect give ${p.username} minecraft:slow_falling 5 0 true`)
}
const rbrClear = (s, site) => rbrNear(s, site).forEach(p => rbrSetAside(s, site, p))

// who left the game on the span and comes back after its fall stands on the rim, not in the air
PlayerEvents.loggedIn(e => {
  let p = e.player, s = p.server, st = rbrRead(s)
  if (st.phase != 'broken' || !st.site || String(p.level.dimension) != OPS_ARRAKIS) return
  if (Math.floor(p.y) - st.site.box[1] >= RBR_SPAN.y[0]) rbrSetAside(s, st.site, p)
})

// the far end of the fall: the broken span and the rubble are put as the template has them
function rbrEnd(s, st) {
  rbrClear(s, st.site)
  rbrPatch(s, st.site, 'rbr_span_broken')
  st.phase = 'broken'
  rbrWrite(s, st)
  rbrMem.t = 0
  rbrMem.falling = false
  let w = rbrWorld(st.site, RBR_CART[0], 6, RBR_CART[1])
  rbrRun(s, `particle minecraft:splash ${w[0]} ${w[1]} ${w[2]} 3 1 3 0.2 400 force`)
  soundAt(rbrLevel(s), w[0], w[1], w[2], 'minecraft:entity.generic.splash', 'master', 4, 0.5)
  // the sandtrout: what Leto was made of goes back to the water (the ledges at its edge)
  if (st.wet) [[18, 28], [30, 42], [17, 42]].forEach(l => {
    let t = rbrWorld(st.site, l[0], 6, l[1])
    rbrRun(s, `summon dune_creatures:sandtrout ${t[0]} ${t[1]} ${t[2]}`)
  })
  rbrNear(s, st.site).forEach(p => p.tell(TR('rbr.gone').color('gold')))
}

function rbrFallTick(s) {
  let st = rbrRead(s)
  if (st.phase != 'falling' || !st.site) { rbrMem.t = 0; rbrMem.falling = false; return }
  if (!rbrLoaded(s, st.site)) return
  let level = rbrLevel(s), t = rbrMem.t++
  rbrClear(s, st.site)
  rbrDue(t).forEach(a => {
    if (a.k == 'laser') {
      // a lasgun from the far rim on the middle of the arch: light and noise, it hurts nobody
      let from = rbrWorld(st.site, 3, RBR_DECK + 1, 12), to = rbrWorld(st.site, RBR_CART[0], 21, RBR_CART[1])
      for (let i = 0; i <= 40; i++) {
        let k = i / 40
        rbrRun(s, `particle minecraft:dust{color:[1.0,0.15,0.1],scale:2.0} ${from[0] + 0.5 + (to[0] - from[0]) * k} ${from[1] + (to[1] - from[1]) * k} ${from[2] + 0.5 + (to[2] - from[2]) * k} 0 0 0 0 1 force`)
      }
      soundAt(level, from[0], from[1], from[2], 'minecraft:block.beacon.activate', 'master', 4, 2)
      soundAt(level, to[0], to[1], to[2], 'minecraft:entity.firework_rocket.blast', 'master', 4, 0.6)
    } else if (a.k == 'slice') {
      let from = rbrWorld(st.site, RBR_SPAN.x[0], RBR_SPAN.y[0], a.z), to = rbrWorld(st.site, RBR_SPAN.x[1], RBR_SPAN.y[1], a.z)
      rbrBox(s, from, to, 'minecraft:air')
      let mid = rbrWorld(st.site, RBR_CART[0], 22, a.z)
      rbrRun(s, `particle minecraft:block{block_state:"create:cut_ochrum_bricks"} ${mid[0]} ${mid[1]} ${mid[2]} 2 2 2 0.1 60 force`)
      soundAt(level, mid[0], mid[1], mid[2], 'minecraft:block.stone.break', 'master', 4, 0.5)
    } else if (a.k == 'cart') {
      let w = rbrWorld(st.site, RBR_CART[0], 0, RBR_CART[1])
      rbrRun(s, `tp @e[type=${OPS_CART_ID},tag=rbr_fall] ${w[0] + 0.5} ${st.site.box[1] + a.y} ${w[2] + 0.5}`)
    } else rbrEnd(s, st)
  })
}

// every two seconds: the bridge a player walks into is noted, the river follows the age, and what a restart or a
// reset left to do is done
function rbrWatch(s) {
  let st = rbrRead(s), open = rbrOpen(s)
  if (!open && !st.wet && !st.mend && st.phase != 'falling') return
  if (!st.site) {
    s.players.forEach(p => {
      if (st.site || String(p.level.dimension) != OPS_ARRAKIS) return
      st.site = rbrAt(p.level, Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))
      if (st.site) rbrWrite(s, st)
    })
    if (!st.site) return
  }
  if (!rbrLoaded(s, st.site)) return
  // a fall a restart cut short is ended at once
  if (st.phase == 'falling' && !rbrMem.falling) { rbrEnd(s, st); return }
  if (st.phase == 'falling') return
  if (st.mend) {
    rbrPatch(s, st.site, 'rbr_span')
    st.mend = false
    st.wet = false                                 // the patch took the water out of its cells
    rbrWrite(s, st)
  }
  let way = rbrWater(open, eraLoad(s).era, st.wet)
  if (way == '') return
  let a = rbrWorld(st.site, RBR_WATER[0][0], RBR_WATER[0][1], RBR_WATER[0][2])
  let b = rbrWorld(st.site, RBR_WATER[1][0], RBR_WATER[1][1], RBR_WATER[1][2])
  rbrBox(s, a, b, way == 'fill' ? 'minecraft:water replace minecraft:air' : 'minecraft:air replace minecraft:water')
  st.wet = way == 'fill'
  rbrWrite(s, st)
}

ServerEvents.tick(e => {
  const s = e.server
  if (rbrMem.falling) rbrFallTick(s)
  if (s.tickCount % 40 == 17) rbrWatch(s)
})

// the gorge and its bridge stay as they were built; what a player puts there stays his to take back
BlockEvents.broken(e => {
  if (!e.player || e.player.creative || RBR_STONE.indexOf(String(e.block.id)) < 0) return
  if (rbrInside(e.player.level, e.block.x, e.block.y, e.block.z)) e.cancel()
})
LevelEvents.beforeExplosion(e => {
  if (!e.level.getServer() || String(e.level.dimension) != OPS_ARRAKIS) return
  // a charge set just outside still ate the edge of the gorge
  const x = Math.floor(e.x), y = Math.floor(e.y), z = Math.floor(e.z), r = RBR_BLAST
  const near = [[0, 0, 0], [r, 0, 0], [-r, 0, 0], [0, 0, r], [0, 0, -r], [r, 0, r], [r, 0, -r], [-r, 0, r], [-r, 0, -r], [0, r, 0], [0, -r, 0]]
  if (near.some(o => rbrInside(e.level, x + o[0], y + o[1], z + o[2]))) e.cancel()
})
// the river is not carried off, neither in a flask nor through a pipe
BlockEvents.placed(e => {
  let p = e.player
  if (!p || p.creative || RBR_DRAINS.indexOf(String(e.block.id)) < 0 || !rbrInside(e.level, e.block.x, e.block.y, e.block.z)) return
  p.tell(TR('rbr.water').color('yellow'))
  if (p.inventoryMenu) p.server.scheduleInTicks(1, () => p.inventoryMenu.sendAllDataToRemote())   // the client thinks it used one
  e.cancel()
})
ItemEvents.rightClicked(e => {
  let p = e.player
  if (!p || p.creative || RBR_FILLS.indexOf(String(e.item.id)) < 0 || !rbrRead(p.server).wet) return
  if (!rbrInside(p.level, Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) return
  p.tell(TR('rbr.water').color('yellow'))
  if (p.inventoryMenu) p.server.scheduleInTicks(1, () => p.inventoryMenu.sendAllDataToRemote())   // the client thinks it used one
  e.cancel()
})

ServerEvents.commandRegistry(e => {
  const { commands: Commands } = e
  const set = (ctx, open) => {
    ctx.source.server.persistentData.putInt('rbr_open', open ? 1 : 0)
    ctx.source.sendSystemMessage(TR(open ? 'rbr.open' : 'rbr.closed').color(open ? 'green' : 'gray'))
    return 1
  }
  const reset = ctx => {
    let s = ctx.source.server, st = rbrRead(s), data = opsLoad(s)
    rbrMem.t = 0
    rbrMem.falling = false
    if (st.phase != 'intact') st.mend = true       // the span is put back as soon as the place is loaded
    st.phase = 'intact'
    rbrWrite(s, st)
    let at = data.run && data.run.places && data.run.places.e4_bridge
    if (at && at.rbr) { at.fallen = false; opsSave(s, data) }
    ctx.source.sendSystemMessage(TR('rbr.reset').color('green'))
    return 1
  }
  e.register(Commands.literal('dune_rbr').requires(src => src.hasPermission(2))
    .then(Commands.literal('on').executes(ctx => set(ctx, true)))
    .then(Commands.literal('off').executes(ctx => set(ctx, false)))
    .then(Commands.literal('reset').executes(ctx => reset(ctx))))
})
