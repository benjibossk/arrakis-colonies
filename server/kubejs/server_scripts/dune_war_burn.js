// The war order 'burn': the Baron keeps a spice store on Giedi Prime that officially does not exist.
// It is put up when a player holding the order comes to the planet, and burns with a flint and steel.
// Its soldiers are tagged 'dune_store': nobody can complain about them either (see dune_factions.js).
const BURN_DIM = 'dune:giedi_prime'
const BURN_PAD = 80   // blocks kept between the store and the Guild spaceport at 0 0

function burnSite(s) {
  const raw = String(s.persistentData.getString('dune_store') || '')
  return raw == '' ? null : JSON.parse(raw)
}

// A store on record whose barrels are all gone (never put up, or dug out by hand) no longer counts
function burnGone(s, site) {
  const bare = [-2, -1, 0, 1, 2].map(i => `unless block ${site.x + i} ${site.y} ${site.z + 2} barrel`).join(' ')
  return !!resultat(s, `execute in ${BURN_DIM} if loaded ${site.x} ${site.y} ${site.z + 2} ${bare}`)
}

function burnBuild(p) {
  // the place is chosen first, and built once its chunks are there: /fill does nothing on a chunk still loading
  const s = p.server, load = c => s.runCommandSilent(`execute in ${BURN_DIM} run forceload ${c}`)
  const chosen = String(s.persistentData.getString('dune_store_spot'))
  if (!chosen) {
    let spot = campPlat(p)
    if (Math.hypot(spot[0], spot[1]) < BURN_PAD) return null   // another try in a few seconds
    s.persistentData.putString('dune_store_spot', spot[0] + ' ' + spot[1])
    load(`add ${spot[0] - 4} ${spot[1] - 6} ${spot[0] + 4} ${spot[1] + 4}`)
    return null
  }
  const x = Number(chosen.split(' ')[0]), z = Number(chosen.split(' ')[1])
  if ([[-4, -6], [4, -6], [-4, 4], [4, 4]].some(c => !resultat(s, `execute in ${BURN_DIM} if loaded ${x + c[0]} 64 ${z + c[1]}`))) return null
  const y = Number(p.level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z))
  const run = c => s.runCommandSilent(`execute in ${BURN_DIM} run ${c}`)
  const box = (a, b, c, d, e, f, what) => run(`fill ${x + a} ${y + b} ${z + c} ${x + d} ${y + e} ${z + f} ${what}`)
  box(-4, 0, -4, 4, 5, 4, 'air')
  box(-3, -5, -3, 3, -2, 3, 'blackstone replace #minecraft:air')
  box(-3, -1, -3, 3, 3, 3, 'polished_blackstone_bricks hollow')
  box(0, 0, -3, 0, 1, -3, 'air')                     // north door
  box(-2, 0, 2, 2, 0, 2, 'barrel')
  box(-2, 1, 2, 2, 1, 2, 'orange_wool')              // the sacks
  run(`setblock ${x} ${y + 2} ${z} soul_lantern[hanging=true]`)
  ;[[-2, -1], [2, -1], [-2, -5], [2, -5]].forEach(g => run(`summon dune_creatures:harkonnen_trooper ${x + g[0]} ${y} ${z + g[1]} ` +
    `{Tags:["dune_store"],PersistenceRequired:1b,HandItems:[{id:"dune:lame_harkonnen",count:1},{}],HandDropChances:[0f,0f]}`))
  const site = { x: x, y: y, z: z }
  s.persistentData.putString('dune_store', JSON.stringify(site))
  s.persistentData.putString('dune_store_spot', '')
  load(`remove ${x - 4} ${z - 6} ${x + 4} ${z + 4}`)
  console.info(`[dune_war] hidden store at ${x} ${y} ${z}`)
  return site
}

// What the order of the day says under its title
function burnHint(p) {
  const site = burnSite(p.server)
  if (!site || String(p.level.dimension) != BURN_DIM) return Object.assign(TO('war.burn.travel'), { color: 'gray' })
  return Object.assign(TO('war.burn.found', String(site.x), String(site.z), TO(directionKey(site.x - p.x, site.z - p.z))), { color: 'gray' })
}

const burnPending = p => {
  const h = getFaction(p)
  if (!h) return false
  const st = warGet(p.server), o = st.orders[h]
  return !!o && o.kind == 'burn' && warToday(p, st) == ''
}

// The store is put up, or pointed at, for a player who has just arrived
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 100 != 0) return
  joueurs(s).forEach(p => {
    if (String(p.level.dimension) != BURN_DIM) { p.persistentData.putInt('store_told', 0); return }
    if (p.isSpectator() || !burnPending(p)) return
    let site = burnSite(s)
    if (site && burnGone(s, site)) {
      s.persistentData.putString('dune_store', '')
      p.persistentData.putInt('store_told', 0)
      site = null
    }
    if (!site) site = burnBuild(p)
    if (!site || p.persistentData.getInt('store_told') == 1) return
    p.persistentData.putInt('store_told', 1)
    dvTellraw(s, p, [burnHint(p)])
  })
})

BlockEvents.rightClicked(e => {
  const p = e.player
  if (!p || String(p.level.dimension) != BURN_DIM || String(e.item.id) != 'minecraft:flint_and_steel') return
  const s = p.server, site = burnSite(s), b = e.block
  if (!site || Math.abs(b.x - site.x) > 3 || Math.abs(b.z - site.z) > 3 || b.y < site.y - 1 || b.y > site.y + 3 || !burnPending(p)) return
  s.persistentData.putString('dune_store', '')
  const x = site.x, y = site.y, z = site.z, run = c => s.runCommandSilent(`execute in ${BURN_DIM} run ${c}`)
  run(`fill ${x - 2} ${y + 1} ${z + 2} ${x + 2} ${y + 1} ${z + 2} air replace orange_wool`)
  run(`fill ${x - 2} ${y} ${z + 2} ${x + 2} ${y} ${z + 2} fire replace barrel`)
  run(`particle campfire_signal_smoke ${x} ${y + 4} ${z} 1.5 1 1.5 0.02 120 force`)
  run(`particle large_smoke ${x} ${y + 1} ${z + 1} 1.5 0.8 0.8 0.02 80 force`)
  run(`playsound item.firecharge.use block @a[distance=..48] ${x} ${y} ${z} 2 0.6`)
  const st = warGet(s)
  p.tell(TR('war.burn.done').color('gold'))
  warDone(s, p, st, getFaction(p))
  e.cancel()   // last: it leaves the handler
})
