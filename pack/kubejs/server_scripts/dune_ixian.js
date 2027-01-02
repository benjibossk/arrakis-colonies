// Ixian machines under inspection, in the game. Rules in dune_ixian_engine.js, test in tools/test_ixian.js.
// Saved in persistentData 'dune_ixian' { open, seed, num, owners: { uuid: ... } }. Open since the lot was opened: dune_lots_engine.js says when.
// The player puts the casing down himself (the protections of the game apply): the script places no block and
// destroys none. A casing which is broken gives its machine back as parts.

const IXN_SESSION = 'ixn' + Math.floor(Math.random() * 1e9)
const IXN_CASING = 'create:brass_casing'
const IXN_STAY = 6000                  // ticks the dealer waits
const IXN_SITE = 64                    // the inspector comes when the owner is this close to a machine
const IXN_THEFT = 1800                 // ticks to stop the thieves
const IXN_DEALER = 'contrebande/courier'
const IXN_LOOKS = { judges: 'corrino/noble', priests: 'fremen/healer', guards: 'atreides/knight' }
// runs and dealers live in memory: after a restart a search starts again and the dealer is gone
const ixnMem = { clock: 0, runs: {}, dealers: {} }

function ixnLoad(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_ixian')) || 'null') } catch (err) { console.error('[dune] the machines could not be read: ' + err) }
  return Object.assign({ open: false, seed: 0, num: 0, owners: {} }, st || {})
}
function ixnSave(s, st) { s.persistentData.putString('dune_ixian', JSON.stringify(st)) }
const ixnId = p => String(p.uuid)
function ixnMine(st, p) { return st.owners[ixnId(p)] = ixnOwner(st.owners[ixnId(p)]) }
function ixnSeed(st) { if (!st.seed) st.seed = 1 + Math.floor(Math.random() * 1e9); return st.seed }
const ixnEra = s => eraLoad(s).era
const ixnDayNow = s => warGet(s).day
const ixnName = k => TR('ixn.machine.' + k)
const ixnDim = p => String(p.level.dimension)
const ixnAway = (p, at) => ixnDim(p) == at[0] ? Math.hypot(p.x - at[1], p.y - at[2], p.z - at[3]) : 1e9
const ixnBlock = (s, dim, x, y, z) => String(s.getLevel(dim).getBlock(x, y, z).id)
const ixnLoadedAt = (s, at) => opsLoaded(s, { dim: at[0], x: at[1], z: at[3] })
function ixnNo(p, why) { p.tell(TR('ixn.no.' + why).color('red')); return false }

// the machine put down at this block, whoever owns it: [uuid, kind] or null
function ixnAt(st, dim, x, y, z) {
  for (let u in st.owners) {
    let list = st.owners[u].machines
    for (let k in list) {
      let at = list[k].at
      if (at[0] == dim && at[1] == x && at[2] == y && at[3] == z) return [u, k]
    }
  }
  return null
}
// the working machine of one kind of a player, or null
function ixnOf(s, st, p, k) {
  let o = st.owners[ixnId(p)]
  return o && ixnWorks(o.machines[k], ixnDayNow(s)) ? o.machines[k] : null
}
// the casing is gone: its machine is parts again, in the owner's crate
function ixnDismantle(st, u, k) {
  let o = st.owners[u]
  delete o.machines[k]
  o.parts[k] = 1
  o.mount = k
}

// ---------- the cards ----------
function ixnCard(s, p) {
  let st = ixnLoad(s)
  if (!st.open) { ixnNo(p, 'closed'); return }
  let o = ixnOwner(st.owners[ixnId(p)]), day = ixnDayNow(s)
  p.tell(TR('ixn.card.title').color('gold'))
  p.tell(TR('ixn.card.how').color('gray'))
  p.tell(TR('ixn.card.heat', o.heat, IXN_ANNOUNCE).color('yellow'))
  if (ixnKnown(o)) p.tell(TR(o.honest >= IXN_DEAL ? 'ixn.card.honest' : 'ixn.card.clever').color('aqua'))
  IXN_MACHINES.forEach(k => {
    let m = o.machines[k]
    let line = ixnState(o, k, day)
    let text = TR('ixn.card.line', ixnName(k), TR('ixn.does.' + k), IXN_VALUE[k], TR('ixn.state.' + line))
    p.tell(text.color(m ? 'white' : 'gray'))
  })
  p.tell(TR('ixn.card.sources').color('gray'))
  if (o.lead) p.tell(TR('ixn.debt.lead', String(o.lead.at[0]), String(o.lead.at[1])).color('yellow'))
  if (o.worker) p.tell(TR('ixn.worker.come').color('gold'))
  if (o.due) ixnChoices(s, p, o)
  let go = [['csl.do.ixn_dealer', '/dune_ixian dealer'], ['csl.do.ixn_search', '/dune_ixian search']]
  if (!o.lead) go.push(['csl.do.ixn_debt', '/dune_ixian debt'])
  if (o.worker) go.push(['csl.do.ixn_worker', '/dune_ixian worker'])
  dvPick(s, p, go)
  dvPick(s, p, IXN_MACHINES.filter(k => o.parts[k] && o.mount != k).map(k => [TO('csl.do.ixn_mount', TO('ixn.machine.' + k)), '/dune_ixian mount ' + k]), 'green')
  dvPick(s, p, IXN_MACHINES.filter(k => o.machines[k] && o.machines[k].done && !o.machines[k].declared).map(k => [TO('csl.do.ixn_declare', TO('ixn.machine.' + k)), '/dune_ixian declare ' + k]), 'yellow')
}
function ixnState(o, k, day) {
  let m = o.machines[k]
  if (!m) return o.parts[k] ? 'parts' : 'none'
  if (!m.done) return 'open'
  if (ixnSealed(m, day)) return 'sealed'
  if (m.cut) return 'cut'
  return m.declared ? 'declared' : 'running'
}
function ixnChoices(s, p, o) {
  let who = ixnWho(ixnEra(s))
  p.tell(TR('ixn.announce.' + who).color('red'))
  if (who == 'thieves') { p.tell(TR('ixn.choice.thieves').color('gray')); return }
  p.tell(TR('ixn.choice.declare').color('gray'))
  p.tell(TR('ixn.choice.hide').color('gray'))
  p.tell(TR('ixn.choice.pay', ixnBribe(o)).color('gray'))
  p.tell(TR('ixn.choice.accuse').color('gray'))
  dvPick(s, p, [['csl.do.ixn_bribe', '/dune_ixian pay'], ['csl.do.ixn_accuse', '/dune_ixian accuse']], 'red')
}

// A free place to stand about `r` blocks from a point, inside walls or out: [x, y, z], or null.
// `turn`: the side to try first, in radians.
function ixnRoom(s, dim, at, r, turn) {
  let rings = []
  for (let i = r; i >= 1; i--) rings.push(i)
  for (let i = r + 1; i <= 8; i++) rings.push(i)
  for (let n = 0; n < rings.length; n++) for (let a = 0; a < 12; a++) {
    let way = turn + a * Math.PI / 6
    let x = Math.floor(at[0]) + Math.round(rings[n] * Math.cos(way)), z = Math.floor(at[2]) + Math.round(rings[n] * Math.sin(way))
    if (!ixnLoadedAt(s, [dim, x, 0, z])) continue
    let y = ixnFloor(s, dim, [x, Math.floor(at[1]), z])
    if (y !== null) return [x, y, z]
  }
  return null
}
// Two armed men on two sides of a point. A man put inside a wall would die there, and the raid with him:
// with no room at that height they come from the open ground above.
function ixnMen(s, dim, at, r, n) {
  [0, Math.PI].forEach(turn => {
    let q = ixnRoom(s, dim, at, r, turn)
    if (!q) {
      let x = Math.floor(at[0]) + Math.round(r * Math.cos(turn)), z = Math.floor(at[2])
      if (!ixnLoadedAt(s, [dim, x, 0, z])) { x = Math.floor(at[0]) }
      q = [x, Number(s.getLevel(dim).getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z)), z]
    }
    opsCmd(s, dim, `summon ${DUEL_TYPE} ${q[0] + 0.5} ${q[1]} ${q[2] + 0.5} ` +
      `{CustomName:'{"translate":"dune.ixn.thief","color":"red","insertion":"dune:contrebande/knight"}',CustomNameVisible:1b,PersistenceRequired:1b,DeathLootTable:"minecraft:empty",` +
      `HandItems:[{id:"dune:lame_contrebande",count:1},{}],HandDropChances:[0f,0f],Tags:["ixn_thief","ixn_t_${n}","${IXN_SESSION}"]}`)
  })
}

// ---------- the dealer ----------
function ixnDealer(s, p) {
  let st = ixnLoad(s), u = ixnId(p)
  if (!st.open) return ixnNo(p, 'closed')
  let d = ixnMem.dealers[u]
  if (d && ixnMem.clock < d.until) return ixnNo(p, 'dealer_here')
  let n = ++st.num
  ixnSave(s, st)
  let spot = ixnRoom(s, ixnDim(p), [p.x, p.y, p.z], 2, 0) || [Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)], x = spot[0], y = spot[1], z = spot[2]
  ixnMem.dealers[u] = { n: n, at: [ixnDim(p), x, y, z], until: ixnMem.clock + IXN_STAY }
  opsCmd(s, ixnDim(p), `summon villager ${x + 0.5} ${y} ${z + 0.5} {NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,Offers:{Recipes:[]},CustomNameVisible:1b,CustomName:'{"translate":"dune.ixn.dealer","insertion":"dune:${IXN_DEALER}"}',Tags:["ixn_npc","ixn_d_${n}","${IXN_SESSION}"]}`)
  let o = ixnMine(st, p)
  p.tell(TR(ixnKnown(o) ? 'ixn.dealer.known' : 'ixn.dealer.hello').color('yellow'))
  IXN_MACHINES.forEach(k => {
    let c = ixnCost(k, ixnKnown(o))
    p.tell(TR('ixn.dealer.line', ixnName(k), c['dune:solari'], c['dunemm:plasteel_ingot'], c['dune:cargo_shigawire']).color('gray'))
  })
  let free = IXN_MACHINES.filter(k => !o.machines[k] && !o.parts[k])
  dvPick(s, p, free.map(k => ['ixn.machine.' + k, '/dune_ixian buy ' + k]), 'green')
  if (IXN_OWN_PLATES.concat([IXN_OWN_REEL]).some(id => dvCount(p, id) > 0)) {
    p.tell(TR('lse.ixn.own').color('aqua'))
    dvPick(s, p, free.map(k => [TO('csl.do.ixn_own', TO('ixn.machine.' + k)), '/dune_ixian buy ' + k + ' own']))
  }
  return true
}
function ixnBuy(s, p, k, own) {
  let st = ixnLoad(s), d = ixnMem.dealers[ixnId(p)]
  if (!st.open) return ixnNo(p, 'closed')
  if (!d || ixnMem.clock >= d.until || ixnAway(p, d.at) > 8) return ixnNo(p, 'dealer')
  let o = ixnMine(st, p)
  if (o.machines[k] || o.parts[k]) return ixnNo(p, 'have')
  let c = own ? ixnOwnCost(k, ixnKnown(o), id => dvCount(p, id)) : ixnCost(k, ixnKnown(o))
  if (!c) { p.tell(TR('lse.ixn.none').color('red')); return false }
  if (Object.keys(c).some(id => dvCount(p, id) < c[id])) return ixnNo(p, 'price')
  Object.keys(c).forEach(id => { ledTakes(p, id, c[id], 'ixian'); s.runCommandSilent(`clear ${p.username} ${id} ${c[id]}`) })
  o.parts[k] = 1
  o.mount = k
  ixnSave(s, st)
  p.tell(TR('ixn.bought', ixnName(k)).color('green'))
  return true
}
function ixnMount(s, p, k) {
  let st = ixnLoad(s), o = ixnMine(st, p)
  if (!o.parts[k]) return ixnNo(p, 'parts')
  o.mount = k
  ixnSave(s, st)
  p.tell(TR('ixn.mount', ixnName(k)).color('yellow'))
  return true
}

// ---------- the casing ----------
const ixnInput = item => IXN_INPUTS.filter(i => IXN_FEED[i] == item)[0] || null
// a hand on a brass casing. True when the click is ours.
function ixnHand(s, p, dim, x, y, z) {
  let st = ixnLoad(s)
  if (!st.open) return false
  let hit = ixnAt(st, dim, x, y, z), item = String(p.mainHandItem.id), given = ixnInput(item), u = ixnId(p)
  if (hit && hit[0] != u) { if (!given) return false; ixnNo(p, 'theirs'); return true }
  if (!hit) {
    let o = ixnOwner(st.owners[u]), k = o.mount
    if (!given || !k || !o.parts[k]) return false
    st.owners[u] = o
    delete o.parts[k]
    o.mount = ''
    o.machines[k] = { at: [dim, x, y, z], step: 0, done: false }
    ixnSave(s, st)
    hit = [u, k]
    p.tell(TR('ixn.set', ixnName(k)).color('yellow'))
  }
  let k = hit[1], o = ixnMine(st, p), m = o.machines[k], day = ixnDayNow(s)
  if (!m.done) {
    let order = ixnOrder(ixnSeed(st), u + '/' + k)
    if (!given) { p.tell(TR('ixn.plate', ixnName(k), TR('ixn.input.' + ixnPlate(ixnSeed(st), u + '/' + k))).color('aqua')); ixnSave(s, st); return true }
    let r = ixnFeed(m, order, given)
    if (r == 'wrong') {
      if (dvCount(p, 'minecraft:redstone') > 0) s.runCommandSilent(`clear ${p.username} minecraft:redstone 1`)
      p.tell(TR('ixn.sym.' + given).color('red'))
    } else if (r == 'next') p.tell(TR('ixn.took.' + given).color('gray'))
    else {
      // all three are in: they are used up now, and only now
      if (order.some(i => dvCount(p, IXN_FEED[i]) < 1)) { m.step = order.length - 1; m.done = false; ixnSave(s, st); return ixnNo(p, 'feed') || true }
      order.forEach(i => s.runCommandSilent(`clear ${p.username} ${IXN_FEED[i]} 1`))
      p.tell(TR('ixn.done', ixnName(k)).color('green'))
    }
    ixnSave(s, st)
    return true
  }
  if (ixnSealed(m, day)) { p.tell(TR('ixn.sealed', String(m.seal - day)).color('red')); return true }
  if (p.isCrouching()) {
    m.cut = !m.cut
    ixnSave(s, st)
    p.tell(TR(m.cut ? 'ixn.cut' : 'ixn.wake', ixnName(k)).color(m.cut ? 'gray' : 'green'))
    return true
  }
  if (!ixnWorks(m, day)) { p.tell(TR('ixn.cut', ixnName(k)).color('gray')); return true }
  if (k == 'loading') ixnCarts(s, p, m)
  else if (k == 'press') ixnCopy(s, st, p, o, m)
  else p.tell(TR('ixn.does.' + k).color('gray'))
  return true
}

// ---------- what the machines do ----------
// the loading hand: goods go from the owner's pockets to the cart, without walking to it
function ixnCarts(s, p, m) {
  let c = convoyOwn(s, p)
  if (!c || c.state != 'load') return ixnNo(p, 'convoy')
  let place = convoyPlace(s, c), n = 0, left = ixnCarry(m)
  if (place) Object.keys(FRONT_NEEDS).forEach(k => {
    let take = convoyLoad(c, place.room, frontId(p), k, Math.min(left, dvCount(p, FRONT_NEEDS[k].item)))
    if (take) { dvTake(p, FRONT_NEEDS[k].item, take, 'ixian'); n += take; left -= take }
  })
  if (n) convoyPut(s, c)
  p.tell(TR(n ? 'convoy.loaded' : 'convoy.no_goods', n).color(n ? 'green' : 'red'))
  return true
}
function ixnCopy(s, st, p, o, m) {
  let era = ixnEra(s)
  if (o.press && era - o.press < ixnPressAges(m)) return ixnNo(p, 'press')
  if (!planGift(s, p, null)) return ixnNo(p, 'plans')
  o.press = era
  ixnSave(s, st)
  p.tell(TR('ixn.pressed').color('green'))
  return true
}
// the counting eye: the chests and barrels against it
function ixnCount(s, p, m) {
  let dim = m.at[0]
  ;[[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(d => {
    let x = m.at[1] + d[0], y = m.at[2] + d[1], z = m.at[3] + d[2]
    if (!/(chest|barrel|shulker_box|hopper)$/.test(ixnBlock(s, dim, x, y, z))) return
    let n = resultat(s, `execute in ${dim} if items block ${x} ${y} ${z} container.* *`)
    if (n < 16) p.tell(TR('ixn.low', String(n)).color('gold'))
  })
}
// the watching eye: strangers light up
function ixnWatch(s, p, m) {
  let dim = m.at[0], r = ixnEyeReach(m), here = `${m.at[1]} ${m.at[2]} ${m.at[3]}`
  opsCmd(s, dim, `execute positioned ${here} run effect give @e[type=${DUEL_TYPE},distance=..${r}] minecraft:glowing 3 0 true`)
  joueurs(s).forEach(q => {
    if (ixnId(q) == ixnId(p) || getFaction(q) && getFaction(q) == getFaction(p)) return
    if (ixnAway(q, m.at) <= r) s.runCommandSilent(`effect give ${q.username} minecraft:glowing 3 0 true`)
  })
}
// the weather mind: its owners hear of a storm before the others. Called by dune_storms.js.
function ixnStormLead(server, great) {
  let st = ixnLoad(server), lead = 0
  if (!st.open) return 0
  st.storms = (st.storms || 0) + 1
  st.side = ixnStormSide(ixnSeed(st), st.storms)
  ixnSave(server, st)
  joueurs(server).forEach(p => {
    let m = ixnOf(server, st, p, 'weather')
    if (!m) return
    lead = Math.max(lead, ixnLead(m))
    p.tell(TR(great ? 'ixn.storm_great' : 'ixn.storm', String(Math.round(ixnLead(m) / 1200))).color('light_purple'))
    let two = ixnVague(st.side, st.seed)
    p.tell((m.declared ? TR('ixn.path.two', TR('ixn.side.' + two[0]), TR('ixn.side.' + two[1])) : TR('ixn.path.one', TR('ixn.side.' + st.side))).color('light_purple'))
  })
  return lead
}
// the harvest mind: the next patrol comes sooner. Called by dune_harvest.js with the rest it was going to take.
function ixnHarvestRest(server, delay) {
  let st = ixnLoad(server), share = 1
  if (!st.open) return delay
  joueurs(server).forEach(p => { let m = ixnOf(server, st, p, 'harvest'); if (m) share = Math.min(share, ixnRest(m)) })
  return delay * share
}
// and its owners hear of the worm wherever they are
function ixnWorm(server, text) {
  let st = ixnLoad(server)
  if (!st.open) return
  joueurs(server).forEach(p => { if (ixnOf(server, st, p, 'harvest')) p.tell(text) })
}

// ---------- the choices ----------
function ixnDeclareCmd(s, p, k) {
  let st = ixnLoad(s), o = ixnMine(st, p), due = o.due, fine = ixnFine(k)
  if (!st.open) return ixnNo(p, 'closed')
  if (ixnMem.runs[ixnId(p)]) return ixnNo(p, 'busy')
  if (!o.machines[k] || !o.machines[k].done) return ixnNo(p, 'none')
  if (o.machines[k].declared) return ixnNo(p, 'twice')
  if (dvCount(p, 'dune:solari') < fine) return ixnNo(p, 'price')
  ixnDeclare(o, k)
  ledTakes(p, 'dune:solari', fine, 'ixian')
  s.runCommandSilent(`clear ${p.username} dune:solari ${fine}`)
  if (due && !o.due) eraDeed(s, 'inspection')
  ixnSave(s, st)
  p.tell(TR('ixn.declared', ixnName(k), String(fine)).color('green'))
  return true
}
function ixnPayCmd(s, p) {
  let st = ixnLoad(s), o = ixnMine(st, p), price = ixnBribe(o)
  if (!st.open) return ixnNo(p, 'closed')
  if (ixnMem.runs[ixnId(p)]) return ixnNo(p, 'busy')
  if (!o.due) return ixnNo(p, 'no_inspection')
  if (dvCount(p, 'dune:solari') < price) return ixnNo(p, 'price')
  let why = ixnPay(o, ixnEra(s))
  if (why) return ixnNo(p, why)
  ledTakes(p, 'dune:solari', price, 'ixian')
  s.runCommandSilent(`clear ${p.username} dune:solari ${price}`)
  ixnSave(s, st)
  p.tell(TR('ixn.paid', String(price)).color('green'))
  return true
}
// a proof from the cases of the War of Assassins turns the inspector to the rival, once per campaign
function ixnAccuseCmd(s, p) {
  let st = ixnLoad(s), o = ixnMine(st, p)
  if (!st.open) return ixnNo(p, 'closed')
  if (ixnMem.runs[ixnId(p)]) return ixnNo(p, 'busy')
  if (!o.due) return ixnNo(p, 'no_inspection')
  if (ixnWho(ixnEra(s)) == 'thieves') return ixnNo(p, 'thieves')
  let camp = typeof cseLoad == 'function' ? cseLoad(s).camps[ixnId(p)] : null
  if (!camp || !(camp.motive || camp.move) || o.accused === camp.n) return ixnNo(p, 'proof')
  o.accused = camp.n
  ixnOver(o)
  ixnSave(s, st)
  p.tell(TR('ixn.accused').color('green'))
  return true
}

// ---------- the search ----------
const ixnTag = run => (run.kind == 'walk' ? 'ixn_i_' : 'ixn_t_') + run.n
const ixnEntities = (s, dim, tag) => { const l = []; s.getLevel(dim).getEntities().forEach(en => { if (en.getTags().contains(tag)) l.push(en) }); return l }
function ixnEndRun(s, u) {
  let run = ixnMem.runs[u]
  if (!run) return
  delete ixnMem.runs[u]
  ixnEntities(s, run.dim, ixnTag(run)).forEach(en => en.discard())
}
function ixnPassed(s, p, o) {
  if (Object.keys(o.machines).some(k => o.machines[k].cut)) o.clever++
  ixnOver(o)
  eraDeed(s, 'inspection')
  // in the time of the thieves nobody inspects
  p.tell(TR(ixnWho(ixnEra(s)) == 'thieves' ? 'ixn.safe' : 'ixn.passed').color('green'))
}
function ixnCaught(s, p, o, kinds, at) {
  let day = ixnDayNow(s), loss = 0
  kinds.forEach(k => { ixnFound(o, k, day, at || o.machines[k].at.slice(1)); loss += IXN_VALUE[k]; p.tell(TR(ixnWho(ixnEra(s)) == 'thieves' ? 'ixn.raided' : 'ixn.found', ixnName(k), String(IXN_SEAL)).color('red')) })
  ixnOver(o)
  addRep(p, -3 * loss, 'inspection', getFaction(p) || 'fremen')
}
// the war day has come: the machines near the owner are the site
function ixnBegin(s, st, p, o) {
  let u = ixnId(p), dim = ixnDim(p), day = ixnDayNow(s), who = ixnWho(ixnEra(s))
  let near = ixnRounds(o).filter(k => o.machines[k].at[0] == dim)
  if (!near.some(k => ixnAway(p, o.machines[k].at) <= IXN_SITE)) return
  near = near.filter(k => ixnLoadedAt(s, o.machines[k].at) && !o.machines[k].declared && !ixnSealed(o.machines[k], day))
  if (who == 'thieves') near = near.filter(k => !o.machines[k].cut)
  if (!near.length) { ixnPassed(s, p, o); return }
  let n = ++st.num
  if (who == 'thieves') {
    let k = near[0], at = o.machines[k].at
    ixnMem.runs[u] = { kind: 'theft', n: n, dim: dim, k: k, until: ixnMem.clock + IXN_THEFT }
    ixnMen(s, dim, at.slice(1), 6, n)
    p.tell(TR('ixn.thieves', ixnName(k)).color('red'))
    return
  }
  let points = []
  near.forEach(k => { points = points.concat(ixnWalk(o.machines[k].at.slice(1), points.length ? points[points.length - 1] : o.last)) })
  ixnMem.runs[u] = { kind: 'walk', n: n, dim: dim, who: who, kinds: near, points: points, i: 0 }
  // he appears at the first point of his walk where he can stand, or beside the owner
  let q = null
  points.forEach(b => { if (!q) { let y = ixnFloor(s, dim, b); if (y !== null) q = [b[0], y, b[2]] } })
  q = q || ixnRoom(s, dim, [p.x, p.y, p.z], 3, 0) || [Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)]
  opsCmd(s, dim, `summon villager ${q[0] + 0.5} ${q[1]} ${q[2] + 0.5} {NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,Offers:{Recipes:[]},CustomNameVisible:1b,CustomName:'{"translate":"dune.ixn.who.${who}","insertion":"dune:${IXN_LOOKS[who]}"}',Tags:["ixn_npc","ixn_i_${n}","${IXN_SESSION}"]}`)
  p.tell(TR('ixn.here', TR('ixn.who.' + who)).color('red'))
}
const IXN_ROOM = /(_air|:air|torch|carpet)$/
function ixnFloor(s, dim, q) {
  let clear = y => IXN_ROOM.test(ixnBlock(s, dim, q[0], y, q[2]))   // a glass floor is a floor
  let ys = [0, 1, -1, 2, -2]
  for (let i = 0; i < ys.length; i++) {
    let y = q[1] + ys[i]
    if (clear(y) && clear(y + 1) && !clear(y - 1)) return y
  }
  return null
}
// one step of a run, once a second
function ixnStep(s, st, p, o) {
  let u = ixnId(p), run = ixnMem.runs[u]
  if (run.kind == 'theft') {
    let left = ixnEntities(s, run.dim, ixnTag(run)).filter(en => en.isAlive()).length
    let at = o.machines[run.k] ? o.machines[run.k].at : null
    if (!at) { ixnPassed(s, p, o); ixnEndRun(s, u) }
    else if (!left && ixnAway(p, at) <= IXN_SITE && ixnLoadedAt(s, at)) { ixnPassed(s, p, o); ixnEndRun(s, u) }
    else if (ixnMem.clock >= run.until) { ixnCaught(s, p, o, [run.k]); ixnEndRun(s, u) }
    return
  }
  if (run.i >= run.points.length) { ixnPassed(s, p, o); ixnEndRun(s, u); return }
  let q = run.points[run.i++]
  // he stands on the floor there, a step up or down if need be: he does not walk into a wall
  let y = ixnFloor(s, run.dim, q)
  // no room there: he stays where he is, but the rock does not silence a machine which runs
  let blocked = y === null
  if (!blocked) q = [q[0], y, q[2]]
  if (!blocked) opsCmd(s, run.dim, `tp @e[tag=${ixnTag(run)},limit=1] ${q[0] + 0.5} ${q[1]} ${q[2] + 0.5}`)
  if (!blocked) opsCmd(s, run.dim, `particle minecraft:end_rod ${q[0] + 0.5} ${q[1] + 1.6} ${q[2] + 0.5} 0.1 0.1 0.1 0 3 force ${p.username}`)
  let eye = [q[0] + 0.5, q[1] + 1.6, q[2] + 0.5], get = (x, y, z) => ixnBlock(s, run.dim, x, y, z)
  let era = ixnEra(s), day = ixnDayNow(s)
  let found = run.kinds.filter(k => !(blocked && o.machines[k] && o.machines[k].cut) && ixnSearch(o, k, get, eye, era, day))
  if (!found.length) return
  ixnCaught(s, p, o, found, q)
  ixnEndRun(s, u)
}

// every second: the machines of the owners who are there, and their inspections
function ixnSecond(s) {
  let st = ixnLoad(s), changed = false
  if (!st.open) return
  let online = {}
  joueurs(s).forEach(p => {
    let u = ixnId(p), o = st.owners[u]
    if (!o) return
    online[u] = true
    let before = JSON.stringify(o), day = ixnDayNow(s)
    o = ixnMine(st, p)
    ixnCaseTick(s, st, p, o, day)
    // a casing which is no longer there: the parts come back
    if (ixnMem.clock % 200 == 0) Object.keys(o.machines).forEach(k => {
      let at = o.machines[k].at
      if (ixnLoadedAt(s, at) && ixnBlock(s, at[0], at[1], at[2], at[3]) != IXN_CASING) { ixnDismantle(st, u, k); p.tell(TR('ixn.gone', ixnName(k)).color('red')) }
    })
    let eye = ixnOf(s, st, p, 'counting')
    if (eye && ixnMem.clock % ixnCountEvery(eye) == 0 && ixnLoadedAt(s, eye.at)) ixnCount(s, p, eye)
    let watch = ixnOf(s, st, p, 'watching')
    if (watch && ixnMem.clock % 40 == 0 && ixnLoadedAt(s, watch.at)) ixnWatch(s, p, watch)
    if (ixnMem.runs[u]) ixnStep(s, st, p, o)
    else {
      let what = ixnDay(o, day)
      if (what == 'announce') { ixnChoices(s, p, o); p.tell(TR('ixn.tomorrow').color('red')) }
      else if (what == 'search') { ixnBegin(s, st, p, o); changed = true }
    }
    if (JSON.stringify(o) != before) changed = true
  })
  // nobody is inspected while away: his run stops, and starts again when he is back
  Object.keys(ixnMem.runs).forEach(u => {
    let run = ixnMem.runs[u]
    if (run.kind == 'trap') { if (ixnMem.clock >= run.until) ixnEndRun(s, u) }
    else if (!online[u]) ixnEndRun(s, u)
  })
  if (changed) ixnSave(s, st)
}

// ours and no longer wanted: of an earlier run of the server, or a dealer who has waited long enough
function ixnSweep(s) {
  let live = {}
  Object.keys(ixnMem.dealers).forEach(u => { if (ixnMem.clock < ixnMem.dealers[u].until) live['ixn_d_' + ixnMem.dealers[u].n] = true; else delete ixnMem.dealers[u] })
  Object.keys(ixnMem.runs).forEach(u => { live[ixnTag(ixnMem.runs[u])] = true })
  s.getAllLevels().forEach(level => {   // a machine can stand on any world
    let gone = []
    level.getEntities().forEach(en => {
      let tags = en.getTags()
      if (!tags.contains('ixn_npc') && !tags.contains('ixn_thief')) return
      let keep = false
      tags.forEach(t => { if (live[String(t)]) keep = true })
      if (!keep || !tags.contains(IXN_SESSION)) gone.push(en)
    })
    gone.forEach(en => en.discard())
  })
}

ServerEvents.tick(e => {
  let s = e.server
  if (s.tickCount % 20 != 17) return
  ixnMem.clock += 20
  ixnSecond(s)
  if (ixnMem.clock % 200 == 0) ixnSweep(s)
})

// ---------- the operator ----------
function ixnSwitch(s, p, open) {
  let st = ixnLoad(s)
  st.open = open
  if (!open) { Object.keys(ixnMem.runs).forEach(u => ixnEndRun(s, u)); ixnMem.dealers = {} }
  ixnSave(s, st)
  if (!open) ixnSweep(s)
  p.tell(TR(open ? 'ixn.on' : 'ixn.off').color('yellow'))
}
// for a try: the parts and the inputs of one machine, or an inspection tomorrow
function ixnTest(s, p, k) {
  let st = ixnLoad(s), o = ixnMine(st, p)
  if (!st.open) return ixnNo(p, 'closed')
  if (k == 'worker') { let id = ixnCaseDue(o, ixnDayNow(s) + 2); if (!id) return ixnNo(p, 'worker'); ixnCaseOpen(o, id, ixnDayNow(s)); ixnSave(s, st); ixnCaseTell(p, o); return true }
  if (k == 'inspect') { o.heat = IXN_ANNOUNCE; o.due = ixnDayNow(s); ixnSave(s, st); p.tell(TR('ixn.tomorrow').color('red')); return true }
  if (!o.machines[k]) { o.parts[k] = 1; o.mount = k }
  ixnSave(s, st)
  dvGive(s, p, IXN_CASING, 1, 'ixian')
  IXN_INPUTS.forEach(i => dvGive(s, p, IXN_FEED[i], 4, 'ixian'))
  p.tell(TR('ixn.mount', ixnName(k)).color('yellow'))
  return true
}
function ixnReset(s, p) {
  Object.keys(ixnMem.runs).forEach(u => ixnEndRun(s, u))
  ixnMem.dealers = {}
  let st = ixnLoad(s)
  ixnSave(s, { open: st.open, seed: 0, num: st.num, owners: {} })
  ixnSweep(s)
  p.tell(TR('ixn.reset').color('yellow'))
}

BlockEvents.rightClicked(e => {
  if (String(e.hand) != 'MAIN_HAND' || String(e.block.id) != IXN_CASING) return
  if (ixnHand(e.player.server, e.player, ixnDim(e.player), e.block.x, e.block.y, e.block.z)) e.cancel()
})
// whoever breaks it, the machine is its owner's: the parts go back to their crate, and the casing drops as usual
BlockEvents.broken(e => {
  if (String(e.block.id) != IXN_CASING) return
  let s = e.player.server, st = ixnLoad(s), hit = ixnAt(st, ixnDim(e.player), e.block.x, e.block.y, e.block.z)
  if (!hit) return
  ixnDismantle(st, hit[0], hit[1])
  ixnSave(s, st)
  e.player.tell(TR('ixn.gone', ixnName(hit[1])).color('gray'))
})

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  // /dune_ixian buy <machine> [own]: "own" pays part of the price with goods of one's own line
  let buy = C.literal('buy')
  IXN_MACHINES.forEach(k => {
    buy = buy.then(C.literal(k).executes(later((s, p) => ixnBuy(s, p, k)))
      .then(C.literal('own').executes(later((s, p) => ixnBuy(s, p, k, true)))))
  })
  const each = (word, fn, list) => {
    let node = C.literal(word)
    ;(list || IXN_MACHINES).forEach(k => { node = node.then(C.literal(k).executes(later((s, p) => fn(s, p, k)))) })
    return node
  }
  e.register(C.literal('dune_ixian').executes(later(ixnCard))
    .then(C.literal('dealer').executes(later(ixnDealer)))
    .then(buy)
    .then(each('mount', ixnMount))
    .then(each('declare', ixnDeclareCmd))
    .then(C.literal('pay').executes(later(ixnPayCmd)))
    .then(C.literal('search').executes(later(ixnSearchCmd)))
    .then(C.literal('debt').executes(later(ixnDebtCmd)).then(C.literal('pay').executes(later((s, p) => ixnSettle(s, p, 'pay')))).then(C.literal('half').executes(later((s, p) => ixnSettle(s, p, 'half')))).then(C.literal('take').executes(later((s, p) => ixnSettle(s, p, 'take')))))
    .then(each('worker', ixnAnswer, IXN_ANSWERS).executes(later(ixnWorkerCmd)))
    .then(C.literal('accuse').executes(later(ixnAccuseCmd)))
    .then(C.literal('on').requires(op).executes(later((s, p) => ixnSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => ixnSwitch(s, p, false))))
    .then(C.literal('reset').requires(op).executes(later(ixnReset)))
    .then(each('test', ixnTest, IXN_MACHINES.concat(['inspect', 'worker'])).requires(op)))
})
