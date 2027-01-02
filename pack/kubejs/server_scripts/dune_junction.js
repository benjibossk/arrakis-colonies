// The battle of Junction in the game, sixth era (rules: dune_junction_engine.js). Command: /dune_junction.
// The field is on Kaitain, which stands in for the world of the Guild; the group is told so. It is chosen by a player who
// stands in its middle, never on a claim or a colony, and no block is placed or broken there: lines, guns and ships are lights.
// State: persistentData 'dune_junction', saved at each step of the figures. A soldier that is not of this run never comes back.
const JN_DIM = 'dune:kaitain', JN_SESSION = 'djs' + Math.floor(Math.random() * 1e9)
const JN_FOES = ['harkonnen_overseer@matre', 'harkonnen_trooper@matretrooper', 'harkonnen_rifleman@matretrooper'], JN_MEN = ['atreides_trooper', 'brigand_rifleman', 'atreides_trooper']
const jnMem = { summoning: false, kills: [0, 0, 0], bossDead: false, posts: {}, stand: {}, gov: null, clock: 0, live: false }

const junctionRead = s => jnState(String(s.persistentData.getString('dune_junction') || ''))
const jnWrite = (s, x) => s.persistentData.putString('dune_junction', JSON.stringify(x))
const jnBusy = () => jnMem.live // dune_eras.js: the council waits for the end of the battle
const jnLevel = s => s.getLevel(JN_DIM)
const jnRun = (s, cmd) => s.runCommandSilent(`execute in ${JN_DIM} run ${cmd}`)
const jnFar = (p, at) => String(p.level.dimension) == JN_DIM ? Math.hypot(p.x - at.x, p.z - at.z) : 1e9
const jnAt = (site, u, v) => ({ x: Math.round(site.x + site.dx * u - site.dz * v), z: Math.round(site.z + site.dz * u + site.dx * v) })
const jnLoaded = (s, at) => jnLevel(s).hasChunk(at.x >> 4, at.z >> 4) == true
const jnY = (s, at) => jnLevel(s).getHeight(HM.MOTION_BLOCKING_NO_LEAVES, at.x, at.z)
const jnFront = (site, b, i, shift) => jnAt(site, JN_LINE[b.sectors[i].line + 2] + shift, JN_SIDE[i])
const jnNear = (players, at) => players.reduce((d, p) => Math.min(d, jnFar(p, at)), 1e9)
const jnHere = (s, x) => joueurs(s).filter(p => p.isAlive() && !p.isSpectator() && jnFar(p, x.site) <= JN.join)
const JN_GOODS = () => Object.keys(FRONT_NEEDS).filter(k => FRONT_NEEDS[k].base).reduce((all, k) => { all[k] = FRONT_NEEDS[k].item; return all }, { fuel: 'dunemm:spice_fuel' })

// dune_eras.js, a new cycle
function jnReset(s) {
  const x = junctionRead(s)
  if (x.run) jnSweep(s, x)
  jnWrite(s, jnRenew(x))
}

// ---------- the card ----------
function jnCard(s, p) {
  if (!dryIn(dryEra(s))) { p.tell(TR('e6_dry.none').color('gray')); return }
  const x = junctionRead(s)
  p.tell(TR('e6_jn.title').color('gold'))
  if (!dryRead(s).ways.e6_gammu) { p.tell(TR('e6_jn.locked').color('gray')); return }
  p.tell(TR('e6_jn.about').color('gray'))
  p.tell(TR(x.paid[frontId(p)] ? 'e6_jn.pay_had' : 'e6_jn.pay_how').color('gray'))
  if (x.last) p.tell(TR('e6_jn.last.' + x.last, String(x.saved)).color('dark_aqua'))
  if (x.run) { jnOrders(s, p, x); return }
  const d = battleDiffN(s), need = battleNeeds(d.n, d.diff)
  jnGoods(s, p, x.stock, need)
  p.tell(TR('battle.army', String(battleScale(d.n).given + x.raised), String(battleScale(d.n).army), String(x.raised), String(battleScale(d.n).raise)).color('white'))
  if (x.site) p.tell(TR('e6_jn.at', String(x.site.x), String(x.site.z)).color('gray'))
  dvTellraw(s, p, [dvButton('e6_jn.do.site', 'aqua', '/dune_junction site'), ' ', dvButton('e6_jn.do.supply', 'green', '/dune_junction supply'), ' ', dvButton('e6_jn.do.start', 'gold', '/dune_junction start')])
}
function jnGoods(s, p, stock, need) {
  const goods = JN_GOODS()
  Object.keys(goods).filter(k => need[k] > 0).forEach(k => dvTellraw(s, p, ['  ', Object.assign(exodusItem(goods[k]), { color: 'gray' }), ` ${stock[k] || 0}/${need[k]}`]))
}
function jnOrders(s, p, x) {
  const b = x.run.b, trap = !!x.run.trap
  p.tell(TR('battle.clock', TR(trap ? 'e6_jn.phase.trap' : 'battle.phase.' + b.phase), String(Math.floor(b.t / 60)), String(battleHeld(b)), String(b.guns), String(b.foeGuns)).color('gold'))
  for (let i = 0; i < 3; i++) p.tell(TR('battle.line', TR('battle.sector.' + BATTLE_SECTORS[i]), String(battleOurs(b, i)), String(Math.round(b.sectors[i].foe)), TR('battle.forecast.' + battleForecast(b, i))).color('white'))
  b.companies.filter(c => c.n > 0).forEach(c => {
    const line = [dvButton('battle.sector.' + BATTLE_SECTORS[c.sector], 'yellow', '/dune_junction'), ` ${c.id} (${c.n}) `]
    if (trap) { if (c.sector < BATTLE_RESERVE) line.push(dvButton('e6_jn.do.lift', 'red', '/dune_junction lift ' + c.id)) }
    else {
      line.push(dvButton('front.order.attack', c.order == 'attack' ? 'green' : 'gray', `/dune_junction order ${c.id} attack ${c.sector}`), ' ',
        dvButton('front.order.hold', c.order == 'hold' ? 'green' : 'gray', `/dune_junction order ${c.id} hold ${c.sector}`), ' ')
      for (let i = 0; i < 4; i++) if (i != c.sector) line.push(dvButton('battle.sector.' + BATTLE_SECTORS[i], 'aqua', `/dune_junction order ${c.id} ${c.order == 'follow' ? 'hold' : c.order} ${i}`), ' ')
    }
    dvTellraw(s, p, line)
  })
}

// ---------- before the battle ----------
function jnSite(s, p) {
  const x = junctionRead(s), lvl = p.level
  if (!dryIn(dryEra(s)) || x.run || !dryRead(s).ways.e6_gammu) { jnCard(s, p); return }
  if (String(lvl.dimension) != JN_DIM) { p.tell(TR('e6_jn.on_junction').color('red')); return }
  // the way the player looks is the way the army goes
  const yaw = yawOf(p) * Math.PI / 180, fx = -Math.sin(yaw), fz = Math.cos(yaw), along = Math.abs(fx) > Math.abs(fz)
  const site = { x: Math.floor(p.x), z: Math.floor(p.z), dx: along ? (fx > 0 ? 1 : -1) : 0, dz: along ? 0 : (fz > 0 ? 1 : -1) }
  const port = dvStored(s, 'kaitain') || { x: 0, z: 0 }, samples = []
  for (let u = -JN.span; u <= JN.span; u += 8) for (let v = -48; v <= 48; v += 8) {
    let at = jnAt(site, u, v)
    if (!jnLoaded(s, at)) { p.tell(TR('e6_dry.refused.far').color('red')); return }
    let y = jnY(s, at)
    samples.push({ y: y, water: String(lvl.getBlock(at.x, y - 1, at.z).id) == 'minecraft:water', home: !greenFree(lvl, at.x, at.z) })
  }
  const no = jnRefuses(samples, Math.hypot(site.x - port.x, site.z - port.z))
  if (no) { p.tell(TR(no == 'steep' ? 'e6_jn.steep' : 'e6_dry.refused.' + no).color('red')); return }
  x.site = site
  jnWrite(s, x)
  s.tell(TR('e6_jn.chosen', p.username, String(site.x), String(site.z)).color('gold'))
}
// goods and muster orders from the bag of the player, no more than is needed
function jnSupply(s, p) {
  const x = junctionRead(s), run = x.run, d = battleDiffN(s)
  if (!dryIn(dryEra(s)) || (run && run.trap) || !dryRead(s).ways.e6_gammu) { jnCard(s, p); return }
  const n = run ? run.b.n : d.n, need = battleNeeds(n, run ? run.b.diff : d.diff), goods = JN_GOODS(), stock = run ? run.b.stock : x.stock
  let any = false
  Object.keys(goods).forEach(k => {
    if (!(need[k] > 0)) return
    const take = jnTakes(stock, need, k, dvCount(p, goods[k]))
    if (!take) return
    dvTake(p, goods[k], take, 'junction')
    stock[k] = (stock[k] || 0) + take
    any = true
  })
  const most = battleScale(n).raise, raised = run ? run.b.raised : x.raised
  const orders = Math.min(dvCount(p, 'dune:muster_mercenary'), Math.floor(Math.max(0, most - raised) / 3))
  if (orders > 0) {
    dvTake(p, 'dune:muster_mercenary', orders)
    if (run) for (let i = 0; i < orders; i++) battleRaise(run.b, 3)
    else x.raised += orders * 3
    any = true
    s.tell(TR('battle.enlisted', String(raised + orders * 3), String(most)).color('green'))
  }
  if (!any) { p.tell(TR('e6_jn.nothing').color('gray')); return }
  if (run) run.did[frontId(p)] = 1
  else if (x.gave.indexOf(frontId(p)) < 0) x.gave.push(frontId(p))
  jnWrite(s, x)
  p.tell(TR('battle.taken').color('green'))
}
function jnStart(s, p) {
  const x = junctionRead(s)
  if (!dryIn(dryEra(s)) || x.run || !dryRead(s).ways.e6_gammu) { jnCard(s, p); return }
  if (!x.site || jnFar(p, x.site) > JN.join) { p.tell(TR('e6_jn.come').color('red')); return }
  // one battle at a time for the server
  if (battleBusy() || frontMem.muster || (warGet(s).front && warGet(s).front.state == 'battle') || opsLive(opsLoad(s)) || (typeof fallBusy == 'function' && fallBusy())) { p.tell(TR('battle.busy').color('red')); return }
  const here = jnHere(s, x), d = battleDiffN(s)
  jnBegin(x, d.n, here.length, d.diff, dryRead(s).ways, 1 + Math.floor(Math.random() * 1e9)).ids = here.map(q => frontId(q))
  jnWake(s)
  jnWrite(s, x)
  s.tell(TR('e6_jn.begins').color('gold'))
  s.tell(TR('battle.phase.guns').color('gold'))
  here.forEach(q => { if (!x.paid[frontId(q)]) q.tell(TR('e6_jn.pay_how').color('gray')); jnOrders(s, q, x) })
}
function jnWake(s) {
  jnMem.live = true
  jnMem.kills = [0, 0, 0]
  jnMem.did = {}
  jnMem.bossDead = false
  jnMem.posts = {}
  jnMem.stand = {}
  jnMem.gov = battleGovernNew(battleCap(s.persistentData.getInt('dune_front_soldiers')))
}
// a command from the chat: only those who are on the field
function jnCommand(s, p, id, order, sector) {
  const x = junctionRead(s), run = x.run
  if (!run || run.trap || jnFar(p, x.site) > JN.join) { p.tell(TR('battle.none').color('gray')); return }
  const no = battleOrder(run.b, id, order, sector, frontId(p))
  if (no) { p.tell(TR(no == 'powder' ? 'battle.no_powder' : 'front.order.not_yours').color('red')); return }
  jnMem.posts = {}
  jnWrite(s, x)
  s.runCommandSilent(`title ${p.username} actionbar ${TJ('front.order.done', 'aqua', String(id), TO('front.order.' + order))}`)
}
function jnSave(s, p, id) {
  const x = junctionRead(s), run = x.run
  if (!run || !run.trap || jnFar(p, x.site) > JN.join) { p.tell(TR('battle.none').color('gray')); return }
  const no = jnLift(run, id)
  if (no) { p.tell(TR('e6_jn.lift.' + no).color('red')); return }
  jnWrite(s, x)
  s.tell(TR('e6_jn.lifted', p.username, String(id)).color('green'))
}

// ---------- the soldiers ----------
// en: soldiers of this run. others: those of the missions there, who count in the same limit
function jnScan(s) {
  const out = { all: [], others: 0 }
  jnLevel(s).getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.isEmpty() || !en.isAlive()) return
    if (tags.contains('djn') == true) {
      if (tags.contains(JN_SESSION) != true) { en.discard(); return }
      out.all.push({ en: en, ours: tags.contains('djn_ours') == true, boss: tags.contains('djn_boss') == true, sec: battleTagged(en, 'jsec') })
    } else if (OPS_SHARE.some(t => tags.contains(t) == true)) out.others++
  })
  return out
}
function jnSweep(s, x) {
  jnScan(s).all.forEach(r => r.en.discard())
  joueurs(s).filter(p => x.run && x.run.ids.indexOf(frontId(p)) >= 0).forEach(p => p.removeTag('dune_front_fighter'))
  jnMem.live = false
}
// soldiers of this battle come in by our own summons only: one that comes back with its ground was left behind
Array.from(['atreides_trooper', 'brigand_rifleman', 'harkonnen_overseer', 'harkonnen_trooper', 'harkonnen_rifleman']).forEach(type => {
  EntityEvents.spawned('dune_creatures:' + type, e => { if (!jnMem.summoning && e.entity.getTags().contains('djn') == true) e.cancel() })
})
// troop "<entity>@<job>": in the dress of its order, as opsSummon does; a name given in extra carries its own dress
function jnSummon(s, troop, side, sector, at, to, order, extra, tags) {
  const kind = troop.split('@'), look = kind[1] ? `,CustomName:'{"translate":"dune.errant.${kind[1]}","insertion":"dune:errants/${kind[1]}"}'` : ''
  const x = at.x + Math.floor(Math.random() * 7) - 3, z = at.z + Math.floor(Math.random() * 7) - 3
  if (!jnLoaded(s, { x: x, z: z }) || !jnLoaded(s, to)) return false
  jnMem.summoning = true
  try {
    jnRun(s, `summon dune_creatures:${kind[0]} ${x + 0.5} ${jnY(s, { x: x, z: z })} ${z + 0.5} {Tags:["djn","djn_${side}","${JN_SESSION}","jsec${sector}"${tags || ''}],` +
      `DuneSide:"${side}",DuneGroup:"j${sector}",DuneOrder:"${order}",DunePost:[I;${to.x},${jnY(s, to)},${to.z}],PersistenceRequired:1b,` +
      `HandDropChances:[0.0f,0.0f],DeathLootTable:"minecraft:empty"${look}${extra || ''}}`)
  } finally { jnMem.summoning = false }
  return true
}
function jnOrderOf(b, i, side) {
  if (side == 'theirs') return 'attack'
  const men = b.companies.filter(c => c.sector == i && c.n > 0), go = men.reduce((n, c) => n + (c.order == 'attack' ? c.n : 0), 0)
  return go * 2 >= battleOurs(b, i) ? 'attack' : 'hold'
}
const jnGoal = (site, b, i, side, order) => jnFront(site, b, i, side == 'theirs' ? -6 : order == 'attack' ? 12 : -8)
function jnShow(s, x, scan, limit) {
  const b = x.run.b, players = joueurs(s), all = scan.all.filter(r => !r.boss)
  const want = battleSplit(b, [0, 1, 2].map(i => jnNear(players, jnFront(x.site, b, i, 0)) <= JN.reach), limit)
  let budget = 6
  for (let i = 0; i < 3; i++) Array.from(['ours', 'theirs']).forEach(side => {
    let order = jnOrderOf(b, i, side), to = jnGoal(x.site, b, i, side, order), key = side + i, post = order + b.sectors[i].line
    let have = all.filter(r => r.sec == i && r.ours == (side == 'ours')), need = side == 'ours' ? want[i].ours : want[i].foe
    if (x.run.trap && side == 'theirs') need = 0
    if (jnMem.posts[key] != post && jnLoaded(s, to)) {
      jnMem.posts[key] = post
      have.forEach(r => r.en.frontOrder(order, to.x, jnY(s, to), to.z, ''))
    }
    if (have.length > need) have.sort((r, q) => jnNear(players, { x: q.en.x, z: q.en.z }) - jnNear(players, { x: r.en.x, z: r.en.z })).slice(0, have.length - need).forEach(r => r.en.discard())
    // they come from behind, never close to a player
    for (let back = 24; back <= 64 && have.length < need; back += 20) {
      let at = jnFront(x.site, b, i, side == 'ours' ? -back : back)
      if (jnNear(players, at) < BATTLE_UNSEEN_NEAR) continue
      let kinds = side == 'ours' ? JN_MEN : JN_FOES
      for (let k = have.length; k < need && budget > 0; k++, budget--) if (!jnSummon(s, kinds[k % kinds.length], side, i, at, to, order)) break
      break
    }
  })
}
// the Great Honored Matre's captain: a real fighter while someone is near, figures otherwise
function jnBoss(s, x, scan) {
  const run = x.run, b = run.b, at = jnAt(x.site, JN_THEIRS + 8, 0), mobs = scan.all.filter(r => r.boss)
  if (!b.boss) return
  const size = Math.min(1024, b.hpMax), ratio = size / b.hpMax
  mobs.slice(1).forEach(r => r.en.discard())
  if (mobs.length) {
    let mob = mobs[0].en, hp = mob.getHealth()
    if (run.bossHp !== null && hp < run.bossHp - 0.5) battleHurt(b, (run.bossHp - hp) / ratio)
    if (b.hp <= 0) { mob.discard(); return }
    run.bossHp = Math.max(1, b.hp * ratio)
    mob.setHealth(run.bossHp)
    return
  }
  if (run.boss && jnMem.bossDead) b.hp = 0
  run.boss = false
  jnMem.bossDead = false
  if (b.hp <= 0 || jnNear(joueurs(s), at) > JN.reach) return
  run.bossHp = Math.max(1, b.hp * ratio)
  const name = TO('e6_jn.captain')
  name.color = 'red'
  name.insertion = 'dune:errants/matre'
  run.boss = jnSummon(s, 'harkonnen_overseer', 'theirs', 1, at, at, 'hold', `,Health:${run.bossHp}f,CustomName:'${JSON.stringify(name)}',` +
    `attributes:[{id:"minecraft:generic.max_health",base:${size}d},{id:"minecraft:generic.scale",base:1.2d},{id:"minecraft:generic.movement_speed",base:0.4d}]`, ',"djn_boss"')
}
EntityEvents.death(e => {
  const en = e.entity
  if (!jnMem.live || en.getTags().contains('djn_theirs') != true) return
  if (e.source && e.source.player) jnMem.did[frontId(e.source.player)] = 1
  if (en.getTags().contains('djn_boss') == true) { jnMem.bossDead = true; return }
  const i = battleTagged(en, 'jsec')
  if (e.source && e.source.player && i >= 0 && i < 3) jnMem.kills[i]++
})

// ---------- the deeds of the players: a gun, a charge ----------
const jnLight = (s, at, color, high) => { if (jnLoaded(s, at)) jnRun(s, `particle minecraft:dust{color:[${color}],scale:3.0} ${at.x} ${jnY(s, at) + high} ${at.z} 0.6 ${high} 0.6 0 24 force`) }
// seconds a player has stood there; 0 as soon as nobody does
function jnStands(s, key, at, need) {
  const who = joueurs(s).filter(p => p.isAlive() && !p.isSpectator() && jnFar(p, at) <= 3)[0]
  if (!who) { delete jnMem.stand[key]; return null }
  jnMem.stand[key] = (jnMem.stand[key] || 0) + 1
  s.runCommandSilent(`title ${who.username} actionbar ${TJ('e6_jn.stand', 'yellow', String(jnMem.stand[key]), String(need))}`)
  if (jnMem.stand[key] < need) return null
  delete jnMem.stand[key]
  return who
}
function jnDeeds(s, x) {
  const run = x.run, b = run.b
  if (b.foeGuns > 0) {
    let k = b.foeGuns - 1, at = jnAt(x.site, JN_THEIRS, JN_SIDE[k % 3] + (k >= 3 ? 18 : 0))
    jnLight(s, at, '1.0,0.2,0.1', 3)
    let by = jnStands(s, 'gun' + k, at, JN.gun)
    if (by && battleSilence(b)) { run.did[frontId(by)] = 1; s.tell(TR('battle.gun.silenced').color('green')) }
  }
  if (!b.charges.length || b.charges[0] - b.t > BATTLE_ALERT || b.guns <= 0) return
  const when = b.charges[0], at = jnAt(x.site, JN_OURS, JN_SIDE[(b.guns - 1) % 3])
  if (run.told != when) { run.told = when; s.tell(TR('e6_jn.charge', String(at.x), String(at.z), String(Math.max(1, when - b.t))).color('red')) }
  jnLight(s, at, '1.0,0.8,0.1', 2)
  const who = jnStands(s, 'charge' + when, at, JN.defuse)
  if (who && battleDefuse(b, when)) { run.did[frontId(who)] = 1; s.tell(TR('battle.defused', who.username).color('green')) }
}

// ---------- the course of the battle ----------
function jnTell(s, x, events) {
  events.forEach(ev => {
    if (ev[0] == 'phase') s.tell(TR('battle.phase.' + ev[1]).color('gold'))
    else if (ev[0] == 'warn') s.tell(TR('battle.warn').color('red'))
    else if (ev[0] == 'wave') ev[1].forEach(k => s.tell(TR('battle.short.' + k).color('red')))
    else if (ev[0] == 'line') s.tell(TR(ev[2] > 0 ? 'battle.line.taken' : 'battle.line.lost', TR('battle.sector.' + BATTLE_SECTORS[ev[1]])).color(ev[2] > 0 ? 'green' : 'red'))
    else if (ev[0] == 'blown') s.tell(TR('battle.gun.lost').color('red'))
    else if (ev[0] == 'boss') s.tell(TR('battle.boss').color('gold'))
    else if (ev[0] == 'gun') {
      let at = jnFront(x.site, x.run.b, ev[2], ev[1] == 'theirs' ? -10 : 14)
      if (jnLoaded(s, at)) jnRun(s, `particle minecraft:explosion_emitter ${at.x} ${jnY(s, at) + 1} ${at.z}`)
    }
  })
}
// the victory was the trap: the Weapon fires on the ground the army has just taken
function jnWeapon(s, x) {
  jnTrapStep(x.run).forEach(ev => {
    const i = ev[1], at = ev[0] == 'end' ? null : jnFront(x.site, x.run.b, i, 0)
    if (ev[0] == 'aim') s.tell(TR('e6_jn.aim', TR('battle.sector.' + BATTLE_SECTORS[i]), String(JN.aim)).color('red'))
    else if (ev[0] == 'shot') {
      s.tell(TR('e6_jn.shot', TR('battle.sector.' + BATTLE_SECTORS[i]), String(ev[2])).color('red'))
      if (jnLoaded(s, at)) {
        jnRun(s, `particle minecraft:flash ${at.x} ${jnY(s, at) + 2} ${at.z} 8 2 8 0 20 force`)
        jnRun(s, `execute as @a[x=${at.x},y=${jnY(s, at)},z=${at.z},distance=..${JN.burst + 4}] run damage @s ${JN.burst} minecraft:magic`)
      }
    } else jnOver(s, x, ev[1])
  })
  if (!x.run) return
  if (x.run.trap.t % JN.shot >= JN.shot - JN.aim) jnLight(s, jnFront(x.site, x.run.b, x.run.trap.at, 0), '0.8,0.2,1.0', 8)
}
function jnOver(s, x, share) {
  const run = x.run, b = run.b
  jnSweep(s, x)
  const pay = jnClose(x, share), here = joueurs(s), due = []
  if (pay) here.forEach(p => {
    const id = frontId(p)
    if (x.paid[id] || !jnEarned(run, id)) { if (run.ids.indexOf(id) >= 0) p.tell(TR(x.paid[id] ? 'e6_jn.pay_had' : 'e6_jn.pay_none').color('gray')); return }
    x.paid[id] = 1
    due.push(p)
  })
  jnWrite(s, x)
  s.tell(TR('e6_jn.end.' + x.last, String(Math.round(share * 100))).color(x.last == 'lost' ? 'red' : 'gold'))
  s.tell(TR('battle.toll', String(b.lost), String(b.killed)).color('gray'))
  if (!pay) return
  due.forEach(p => frontGive(s, p, pay, 'junction'))
  eraDeed(s, 'battle_junction')
}
function jnSecond(s) {
  const x = junctionRead(s), run = x.run
  jnMem.clock++
  if (!run) { jnMem.live = false; return }
  if (!jnMem.live) { jnWake(s); s.tell(TR('battle.resumed').color('gold')) } // after a restart
  const b = run.b, here = jnHere(s, x)
  here.forEach(p => { if (run.ids.indexOf(frontId(p)) < 0) run.ids.push(frontId(p)); run.here[frontId(p)] = (run.here[frontId(p)] || 0) + 1; p.addTag('dune_front_fighter') })
  Object.keys(jnMem.did).forEach(id => { run.did[id] = 1 })
  jnMem.did = {}
  run.alone = here.length ? 0 : run.alone + 1
  const cap = battleCap(s.persistentData.getInt('dune_front_soldiers')), scan = jnScan(s)
  const g = battleGovern(jnMem.gov, battleTickTime(s), cap)
  // nobody there, or the server cannot follow: the rest is fought in figures
  if (g.abort || run.alone >= JN.alone) {
    if (g.abort) { run.lasted = jnLasted(run); s.tell(TR('battle.slow').color('red')) } // the players did not choose that end
    let won = run.trap ? true : battleFinish(b) == 'won'
    if (won && !run.trap) jnTrap(run)
    let share = 0
    while (won && !share) jnTrapStep(run).forEach(ev => { if (ev[0] == 'end') share = Math.max(0.01, ev[1]) })
    jnOver(s, x, share)
    return
  }
  jnMem.kills.forEach((n, i) => { for (let k = 0; k < n; k++) battleKill(b, i) })
  jnMem.kills = [0, 0, 0]
  if (run.trap) jnWeapon(s, x)
  else {
    if (jnMem.clock % BATTLE_STEP == 0) {
      for (let i = 0; i < 3; i++) b.sectors[i].players = here.filter(p => jnFar(p, jnFront(x.site, b, i, 0)) <= 32).length
      jnTell(s, x, battleStep(b))
    }
    if (b.result == 'lost') { jnOver(s, x, 0); return }
    if (b.result == 'won') {
      jnTrap(run)
      scan.all.filter(r => r.boss).forEach(r => r.en.discard()) // the captain too may fall to the army, in figures
      s.tell(TR('e6_jn.trap').color('red'))
      here.forEach(p => jnOrders(s, p, x))
    } else {
      jnDeeds(s, x)
      jnBoss(s, x, scan)
    }
  }
  if (!x.run) return
  // the soldiers of a battle on Arrakis are counted too: the limit is that of the server
  const used = scan.others + (battleMem.run ? battleMem.total || 0 : 0) + (b.boss && b.hp > 0 ? 1 : 0)
  jnShow(s, x, scan, Math.max(0, Math.min(g.limit, cap) - used))
  if (jnMem.clock % 2 == 0) for (let i = 0; i < 3; i++) jnLight(s, jnFront(x.site, b, i, 0), b.sectors[i].line > 0 ? '0.2,0.9,0.3' : '0.95,0.8,0.2', 4)
  jnWrite(s, x)
}
ServerEvents.tick(e => {
  if (e.server.tickCount % 20 != 16 || e.server.players.size() == 0) return // an empty server waits
  if (String(e.server.persistentData.getString('dune_junction') || '')) jnSecond(e.server)
})

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = act => ctx => {
    const p = ctx.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => act(p.server, p))
    return 1
  }
  const root = C.literal('dune_junction').executes(later((s, p) => jnCard(s, p)))
  const plain = { site: jnSite, supply: jnSupply, start: jnStart }
  Object.keys(plain).forEach(k => root.then(C.literal(k).executes(later(plain[k]))))
  const byCompany = fn => ctx => {
    const p = ctx.source.player, id = A.INTEGER.getResult(ctx, 'company')
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p, id))
    return 1
  }
  const company = C.argument('company', A.INTEGER.create(e))
  Array.from(['attack', 'hold']).forEach(o => {
    const way = C.literal(o)
    Array.from([0, 1, 2, 3]).forEach(i => way.then(C.literal(String(i)).executes(byCompany((s, p, id) => jnCommand(s, p, id, o, i)))))
    company.then(way)
  })
  const order = C.literal('order').then(company)
  const lift = C.literal('lift').then(C.argument('company', A.INTEGER.create(e)).executes(byCompany((s, p, id) => jnSave(s, p, id))))
  root.then(order).then(lift)
  // for a test: the battle is full of goods and men, goes on by five minutes, or is won at once
  const test = C.literal('test').requires(src => src.hasPermission(2))
  test.then(C.literal('fill').executes(later((s, p) => {
    const x = junctionRead(s), d = battleDiffN(s)
    x.stock = battleNeeds(d.n, d.diff)
    x.raised = battleScale(d.n).raise
    jnWrite(s, x)
  }))).then(C.literal('skip').executes(later((s, p) => {
    const x = junctionRead(s)
    if (x.run && !x.run.trap) for (let i = 0; i < 30; i++) battleStep(x.run.b)
    jnWrite(s, x)
  }))).then(C.literal('win').executes(later((s, p) => { const x = junctionRead(s); if (x.run && !x.run.trap) { x.run.b.result = 'won'; jnWrite(s, x) } })))
  .then(C.literal('stop').executes(later((s, p) => { const x = junctionRead(s); if (x.run) { x.run.b.result = 'lost'; jnOver(s, x, 0) } })))
  e.register(root.then(test))
})
