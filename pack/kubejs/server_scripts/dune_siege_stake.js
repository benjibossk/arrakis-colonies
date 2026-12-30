// The assault a player calls upon himself, in the game (rules: dune_siege_stake_engine.js). On a rented plot the
// master-at-arms stands by the middle. Two piles of spice are set out before the enemy, the bell is rung, and the
// ordinary assault of the strongpoint comes to steal them. Only the stake, and the hired men who fall, can be lost.
// Closed until an operator types /dune_provoke on. Called by dune_siege.js, one line in each place.
const PrvBox = Java.loadClass('net.minecraft.world.phys.AABB')
let prvMem = { none: 0, missing: [0, 0] }
function prvOpen(s) { return s.persistentData.getBoolean('dune_provoke_on') == true }
function prvTell(s, st, make) { sgeClose(s, st, SGE_AROUND).forEach(p => p.tell(make())) }
function prvPiles(live) { return live && live.run.stores ? live.run.burnt.filter(x => x).length : 0 }

// ---------- the calls of dune_siege.js ----------
// an assault called off: what was stolen while somebody was there stays stolen, the rest of the stake is still set out
function prvOff(st, live) {
  if (!st.bait || !live || !live.stolen) return
  let left = Math.floor(st.bait.n * (2 - live.stolen) / 2)
  st.robbed = st.bait.n - left
  st.bait.n = left
  if (!left) prvFree(st)
}
// the stake is off the plot: the siege is again the one it was
function prvFree(st) {
  st.bait = null
  st.doctrine = st.was
}
// The end of the assault. The walls come back as they were and the plot stays with its holder
function prvOver(s, st, end, live) {
  let past = sgePast(s), mine = past[st.owner] || (past[st.owner] = {}), run = live.run
  mine.prv = prvDay(mine.prv, Date.now())
  let done = prvSettle(st.bait, prvPiles(live), end, run.dead, live.here, run.t, mine.prv)
  frontKeep(s, 'dune_siege_past', past)
  // the hired men who fell are gone, their numbers are free again
  let fell = st.posts.filter((q, i) => run.lost.indexOf(i) >= 0)
  st.posts = st.posts.filter((q, i) => run.lost.indexOf(i) < 0)
  fell.forEach(q => { if (typeof sghFired == 'function') sghFired(st, q) })
  prvFree(st)
  st.calm = Date.now() + PRV.calm
  // the next army comes from another side, with other secrets
  let sides = sgeSidesOf(sgeMem.ground.low), stores = st.stores
  if (sides.length) st.side = sides[Math.floor(Math.random() * sides.length)]
  st.num = Math.floor(Math.random() * 1e6)
  sgeSeal(st, sgeMem.ground.low)
  st.stores = stores
  st.known = false
  st.end = undefined
  st.phase = 'mend'
  return done
}
function prvPay(s, st, done) {
  if (done.back) fieldGive(s, st.owner, 'dunemm:spice', done.back)
  done.shares.forEach(q => fieldGive(s, q[0], 'dune:solari', q[1]))
  if (done.fine) fieldGive(s, st.owner, done.fine, 1)
  prvTell(s, st, () => (done.kept ? TR('prv.end.' + done.kept, String(done.back)) : TR('prv.end.0')).color(done.kept ? 'gold' : 'red'))
  done.shares.forEach(q => { let p = frontOnline(s, q[0]); if (p) p.tell(TR('prv.paid', String(q[1])).color('green')) })
  if (done.fine) { let p = frontOnline(s, st.owner); if (p) p.tell(TR('prv.fine').color('green')) }
}

// ---------- what stands on the plot ----------
function prvThings(s, x, z, r) {
  let out = []
  frontLevel(s).getEntitiesWithin(new PrvBox(x - r, -64, z - r, x + r, 320, z + r)).forEach(en => { if (en.getTags().contains('prv_thing')) out.push(en) })
  return out
}
// a free place beside the middle, on the bare ground
function prvSpot(st) {
  let low = sgeMem.ground.low, m = sgeMap(low, sgeWalls(st)), at = null
  Array.from([[2, 2], [-2, 2], [2, -2], [-2, -2], [3, 0], [0, 3], [-3, 0], [0, -3]]).forEach(d => {
    let x = SGE_HEART + d[0], z = SGE_HEART + d[1], y = low[sgeAt(x, z)]
    if (!at && sgeStand(m, sgeAt(x, z), y) && !st.stores.some(q => q[0] == x && q[2] == z)) at = [x, y, z]
  })
  return at
}
// every two seconds. A thing not seen twice in a row is missing: once is a chunk that is still coming in
function prvShow(s, st) {
  let mid = sgeMid(st)
  if (!sgeMem.ground || !sgeClose(s, st, SGE_AT_HAND).length || !sgeReady(s, st)) return
  let things = prvThings(s, mid.x, mid.z, 40), fight = !!sgeMem.live || !!sgeMem.arm, open = prvOpen(s) && !st.robot
  let mine = 'prv_n' + st.num + '_' + st.x + '_' + st.z, gone = sgeMem.live ? sgeMem.live.run.burnt : [false, false], seen = [0, 0], masters = 0
  things.forEach(en => {
    let tags = en.getTags(), good = false
    if (tags.contains(mine) && open) {
      if (tags.contains('prv_master')) good = !fight && st.phase == 'build' && ++masters == 1
      else [0, 1].forEach(i => {
        let q = st.stores[i]
        if (tags.contains('prv_pile' + i) && st.bait && !gone[i] && Math.floor(en.x) == st.x + q[0] && Math.floor(en.y) == q[1] && Math.floor(en.z) == st.z + q[2]) good = ++seen[i] == 1
      })
    }
    if (!good) en.discard()
  })
  if (!open || (st.phase != 'build' && st.phase != 'assault')) return
  if (st.bait) [0, 1].forEach(i => {
    if (seen[i] || gone[i]) { prvMem.missing[i] = 0; return }
    if (++prvMem.missing[i] < 2) return
    prvMem.missing[i] = 0
    let q = st.stores[i], house = PRV_CRATES.indexOf(st.house) >= 0 ? st.house : 'contrebande'
    frontRun(s, `summon minecraft:block_display ${st.x + q[0]} ${q[1]} ${st.z + q[2]} {Tags:["prv_thing","prv_pile${i}","${mine}"],block_state:{Name:"dune:parcel_crate_${house}"}}`)
  })
  if (masters || fight || st.phase != 'build') { prvMem.none = 0; return }
  if (++prvMem.none < 2) return
  prvMem.none = 0
  let at = prvSpot(st)
  if (!at) return
  let x = st.x + at[0] + 0.5, z = st.z + at[2] + 0.5
  frontRun(s, `summon minecraft:marker ${x} ${at[1]} ${z} {Tags:["prv_here"]}`)
  resWake(s, 'execute as @e[type=minecraft:marker,tag=prv_here', 'atreides_trooper', `"prv_thing","prv_master","${mine}"`,
    `{"translate":"dune.prv.master","insertion":"dune:pnj/${st.house == 'harkonnen' ? 'armsmasterhk' : 'armsmaster'}"}`, true)   // dune_residents.js
}
const PRV_CRATES = ['atreides', 'harkonnen', 'corrino', 'fremen', 'bene_gesserit']
// what a plot given back has left behind
function prvSweep(s) {
  let st = sgeLoad(s)
  joueurs(s).forEach(p => {
    if (String(p.level.dimension) != FRONT_DIM) return
    prvThings(s, p.x, p.z, 48).forEach(en => { if (!st || !sgeHolds(s, en.x, en.z, 0)) en.discard() })
  })
}

// ---------- the card of the master-at-arms ----------
function prvCard(s, p) {
  let st = sgeLoad(s)
  if (!prvOpen(s) || !sgeOpen(s)) return p.tell(TR('prv.closed').color('gray'))
  p.tell(TR('prv.title').color('gold'))
  p.tell(TR('prv.how').color('gray'))
  if (!sgeMine(st, p)) return p.tell(TR(st ? 'prv.whose' : 'prv.none').color('gray'))
  let parts = []
  const add = (key, color, cmd, n) => {
    if (parts.length) parts.push(' ')
    parts.push(n ? dvButton('prv.button.' + key, color, cmd, n) : dvButton('prv.button.' + key, color, cmd))
  }
  if (st.phase != 'build' || sgeMem.arm) return p.tell(TR('sge.phase.' + (sgeMem.arm ? 'assault' : st.phase)).color('yellow'))
  if (!st.bait) {
    Object.keys(PRV.sizes).forEach(k => {
      p.tell(TR('prv.size.' + k, String(PRV.sizes[k].spice), String(PRV.sizes[k].pay)).color('yellow'))
      add(k, k == 'small' ? 'green' : k == 'mid' ? 'gold' : 'red', '/dune_provoke ' + k, String(PRV.sizes[k].spice))
    })
  } else {
    p.tell(TR('prv.out', String(st.bait.n), sgeDir(st.side)).color('yellow'))
    add('ring', 'red', '/dune_provoke ring')
    add('back', 'gray', '/dune_provoke back')
    add('pile0', 'aqua', '/dune_provoke pile0')
    add('pile1', 'aqua', '/dune_provoke pile1')
  }
  add('works', 'white', '/dune_siege')
  dvTellraw(s, p, parts)
}
function prvDo(s, p, what) {
  let st = sgeLoad(s)
  if (!prvOpen(s) || !sgeOpen(s)) return p.tell(TR('prv.closed').color('gray'))
  if (!sgeMine(st, p)) return sgeNo(p, 'none')
  if (st.phase != 'build' || sgeMem.arm) return sgeNo(p, 'phase')
  if (!p.isAlive() || frontFar(p, sgeMid(st).x, sgeMid(st).z) > SGE_AT_HAND) return sgeNo(p, 'far')
  let size = PRV.sizes[what]
  if (size) {
    if (st.bait) return prvCard(s, p)
    if (dvCount(p, 'dunemm:spice') < size.spice) return p.tell(TR('prv.poor', String(size.spice)).color('red'))
    dvTake(p, 'dunemm:spice', size.spice)
    st.bait = { size: what, n: size.spice }
    st.was = st.doctrine
    st.doctrine = size.how
    sgePut(s)
    soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.wool.place', 'players', 1, 0.8)
    return prvCard(s, p)
  }
  if (!st.bait) return prvCard(s, p)
  if (what == 'back') {
    let n = st.bait.n
    prvFree(st)
    sgePut(s) // struck before it is given
    fieldGive(s, st.owner, 'dunemm:spice', n)
    return p.tell(TR('prv.back', String(n)).color('gray'))
  }
  if (what != 'ring') return sgeStore(s, p, what == 'pile0' ? 0 : 1)
  if (s.getWorldData().getDifficulty().getId() == 0) return p.tell(TR('prv.peace').color('red'))
  if (st.calm && Date.now() < st.calm) return p.tell(TR('prv.calm', String(Math.ceil((st.calm - Date.now()) / 60000))).color('yellow'))
  if (!sgeCall(s, p)) return
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.bell.use', 'players', 4, 0.8)
  prvTell(s, st, () => TR('prv.rung', String(p.username)).color('gold'))
}

// ---------- the clock ----------
ServerEvents.tick(e => {
  const s = e.server, t = s.tickCount
  if (t % 40 != 11) return
  let st = sgeLoad(s)
  if (st) prvShow(s, st)
  if (t % 240 == 11 && (prvOpen(s) || st)) prvSweep(s)
  if (st && st.robbed) {
    let owner = frontOnline(s, st.owner)
    if (!owner) return
    owner.tell(TR('prv.robbed', String(st.robbed)).color('red'))
    st.robbed = 0
    sgePut(s)
  }
})
ItemEvents.entityInteracted(e => {
  if (!e.target || !e.server || !e.target.getTags().contains('prv_master')) return
  let s = e.server, name = String(e.player.username)
  if (String(e.hand) == 'MAIN_HAND') s.scheduleInTicks(1, () => { let p = playerNamed(s, name); if (p) prvCard(s, p) })
  e.cancel()
})
// ---------- commands (the buttons) ----------
ServerEvents.commandRegistry(e => {
  const C = e.commands
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  let root = C.literal('dune_provoke').executes(later(prvCard))
  Array.from(['small', 'mid', 'big', 'ring', 'back', 'pile0', 'pile1']).forEach(what => { root = root.then(C.literal(what).executes(later((s, p) => prvDo(s, p, what)))) })
  Array.from(['on', 'off']).forEach(what => {
    root = root.then(C.literal(what).requires(x => x.hasPermission(2)).executes(c => {
      c.source.server.persistentData.putBoolean('dune_provoke_on', what == 'on')
      c.source.sendSystemMessage(TR('prv.' + what))
      return 1
    }))
  })
  e.register(root)
})
