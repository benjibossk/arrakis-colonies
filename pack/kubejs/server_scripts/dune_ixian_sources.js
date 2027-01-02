// Ixian machines: parts found in wrecks and owed by prisoners, the workers who saw too much, and the path of the
// storm (docs/MORE_CONTENT.md, addition 3). Rules in dune_ixian_engine.js, the machines in dune_ixian.js.

const IXN_DEBT_LOOKS = { tech: 'contrebande/smelter', runner: 'contrebande/knight', clerk: 'corrino/miner' }
const IXN_WORKER_LOOKS = { porter: 'atreides/cook', elder: 'fremen/healer', mechanic: 'contrebande/smelter', informer: 'corrino/forester' }

// one of our people in relief beside the player, gone by itself with the dealers
function ixnPerson(s, st, p, slot, look, name) {
  let key = ixnId(p) + ':' + slot, d = ixnMem.dealers[key]
  if (d && ixnMem.clock < d.until && d.at[0] == ixnDim(p) && ixnAway(p, d.at) <= 16) return false
  if (d) delete ixnMem.dealers[key]
  let n = ++st.num
  ixnSave(s, st)
  if (d) ixnSweep(s)
  let spot = ixnRoom(s, ixnDim(p), [p.x, p.y, p.z], 2, Math.PI) || [Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)], x = spot[0], y = spot[1], z = spot[2]
  ixnMem.dealers[key] = { n: n, at: [ixnDim(p), x, y, z], until: ixnMem.clock + IXN_STAY }
  opsCmd(s, ixnDim(p), `summon villager ${x + 0.5} ${y} ${z + 0.5} {NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,Offers:{Recipes:[]},CustomNameVisible:1b,CustomName:'{"translate":"dune.${name}","insertion":"dune:${look}"}',Tags:["ixn_npc","ixn_d_${n}","${IXN_SESSION}"]}`)
  return true
}
function ixnGive(s, p, o, k) {
  o.parts[k] = 1
  o.mount = k
  p.tell(TR('ixn.mount', ixnName(k)).color('yellow'))
}

// ---------- the search: a wreck of the storms, or the place a debtor told ----------
// the uncovered wreck under the player's feet, or null
function ixnWreckAt(s, p) {
  if (ixnDim(p) != 'dune:arrakis' || typeof deepSites != 'function') return null
  return deepSites(s).filter(w => {
    if (w.s != 'live') return false
    let b = deepBox(w)
    return p.x >= w.x && p.x < w.x + b.w && p.z >= w.z && p.z < w.z + b.l
  })[0] || null
}
function ixnSearchCmd(s, p) {
  let st = ixnLoad(s), o = ixnMine(st, p), at, reach, done
  if (!st.open) return ixnNo(p, 'closed')
  let lead = o.lead
  if (lead && ixnDim(p) == lead.dim && Math.hypot(p.x - lead.at[0], p.z - lead.at[1]) <= 64) {
    at = lead.at; reach = IXN_TRACE_DEBT
    done = () => { ixnGive(s, p, o, ixnGiftPart(o, lead.k)); o.lead = null; if (lead.trap) ixnThieves(s, st, p, at) }
  } else {
    let w = ixnWreckAt(s, p)
    if (!w) return ixnNo(p, lead ? 'far' : 'wreck')
    let key = w.x + ',' + w.z, b = deepBox(w)
    o.searched = o.searched || {}
    if (o.searched[key]) return ixnNo(p, 'searched')
    if (!ixnGiftPart(o, '')) return ixnNo(p, 'have')
    at = ixnCache(ixnSeed(st), w.x, w.z, b.w, b.l); reach = IXN_TRACE_WRECK
    done = () => { o.searched[key] = 1; ixnGive(s, p, o, ixnGiftPart(o, '')); eraDeed(s, 'inspection') }
  }
  let r = ixnTrace(p.x, p.z, at, reach)
  if (r == 'found') { p.tell(TR('ixn.search.found').color('green')); done(); ixnSave(s, st) }
  else { ixnSave(s, st); p.tell(TR('ixn.search.' + r).color('gray')) }
  return true
}
// the men a half-paid debtor sends to the spot
function ixnThieves(s, st, p, at) {
  let n = ++st.num
  ixnMen(s, ixnDim(p), [at[0], p.y, at[1]], 7, n)
  ixnMem.runs[ixnId(p) + ':trap'] = { kind: 'trap', n: n, dim: ixnDim(p), until: ixnMem.clock + IXN_THEFT }
  p.tell(TR('ixn.debt.trap').color('red'))
}

// ---------- the prisoners and their debts ----------
function ixnDebtNext(o) { return IXN_DEBTORS.filter(d => !(o.debts || {})[d])[0] || '' }
function ixnDebtCmd(s, p) {
  let st = ixnLoad(s), o = ixnMine(st, p)
  if (!st.open) return ixnNo(p, 'closed')
  if (o.lead) { p.tell(TR('ixn.debt.lead', String(o.lead.at[0]), String(o.lead.at[1])).color('yellow')); return true }
  let d = ixnDebtNext(o)
  if (!d) return ixnNo(p, 'debts')
  ixnPerson(s, st, p, 'debt', IXN_DEBT_LOOKS[d], 'ixn.debt.' + d + '.name')
  p.tell(TR('ixn.debt.' + d + '.story').color('yellow'))
  p.tell(TR('ixn.debt.' + d + '.terms').color('gray'))
  dvPick(s, p, (d == 'clerk' ? ['take'] : ['pay', 'half']).map(a => ['csl.do.ixn_d_' + a, '/dune_ixian debt ' + a]))
  return true
}
const IXN_DEBT_PRICE = { tech: { 'dune:literjon': [4, 2] }, runner: { 'dune:solari': [60, 30] }, clerk: {} }
// how: 'pay', 'half' or, for the clerk, 'take'
function ixnSettle(s, p, how) {
  let st = ixnLoad(s), o = ixnMine(st, p), key = ixnId(p) + ':debt', d = ixnDebtNext(o), here = ixnMem.dealers[key]
  if (!st.open) return ixnNo(p, 'closed')
  if (o.lead || !d) return ixnNo(p, 'debts')
  if (!here || ixnMem.clock >= here.until || ixnAway(p, here.at) > 8) return ixnNo(p, 'debtor')
  if ((how == 'take') != (d == 'clerk')) return ixnNo(p, 'terms')
  let price = IXN_DEBT_PRICE[d], col = how == 'half' ? 1 : 0
  if (Object.keys(price).some(id => dvCount(p, id) < price[id][col])) return ixnNo(p, 'price')
  Object.keys(price).forEach(id => { ledTakes(p, id, price[id][col], 'ixian_sources'); s.runCommandSilent(`clear ${p.username} ${id} ${price[id][col]}`) })
  let at = ixnFar(ixnSeed(st), ixnId(p) + d, p.x, p.z)
  o.debts = o.debts || {}
  o.debts[d] = how
  o.lead = { at: at, dim: ixnDim(p), k: IXN_DEBT_PART[d], trap: d == 'runner' && how == 'half' }
  if (d == 'clerk') { o.heat += IXN_TALK; p.tell(TR('ixn.debt.clerk.taken').color('red')) }
  delete ixnMem.dealers[key]
  ixnSave(s, st)
  ixnSweep(s)
  // a technician who got half his water only remembers the place roughly
  let rough = d == 'tech' && how == 'half'
  p.tell(TR(rough ? 'ixn.debt.rough' : 'ixn.debt.lead', String(rough ? Math.round(at[0] / 50) * 50 : at[0]), String(rough ? Math.round(at[1] / 50) * 50 : at[1])).color('yellow'))
  return true
}

// ---------- the workers who saw too much ----------
const ixnColony = (s, p) => typeof companyBarracks == 'function' && companyBarracks(s, p).length > 0
function ixnCaseTell(s, p, o) {
  p.tell(TR('ixn.worker.' + o.worker.id + '.says', ixnName(o.worker.k)).color('yellow'))
  p.tell(TR('ixn.worker.answers').color('gray'))
  if (s) dvPick(s, p, IXN_ANSWERS.map(a => ['csl.do.ixn_a_' + a, '/dune_ixian worker ' + a]))
}
// once a second, for an owner who is here
function ixnCaseTick(s, st, p, o, day) {
  if (o.worker) {
    let w = o.worker
    if (w.quiet) {
      if (!ixnAllCut(o)) { p.tell(TR('ixn.worker.broke').color('red')); ixnCaseEnd(o, false, day) }
      else if (day > w.quiet) { p.tell(TR('ixn.worker.good').color('green')); ixnCaseEnd(o, true, day); eraDeed(s, 'inspection') }
    } else if (day >= w.day + IXN_CASE_AGE) { p.tell(TR('ixn.worker.talked').color('red')); ixnCaseEnd(o, false, day) }
    return
  }
  if (o.caseDay === day || ixnMem.clock % 200 != 0) return
  let id = ixnCaseDue(o, day)
  if (!id || !ixnColony(s, p)) return
  ixnCaseOpen(o, id, day)
  p.tell(TR('ixn.worker.come').color('gold'))
  ixnCaseTell(null, p, o) // news: the answers wait on the card
}
function ixnWorkerCmd(s, p) {
  let st = ixnLoad(s), o = ixnMine(st, p)
  if (!st.open) return ixnNo(p, 'closed')
  if (!o.worker) return ixnNo(p, 'worker')
  ixnPerson(s, st, p, 'worker', IXN_WORKER_LOOKS[o.worker.id], 'ixn.worker.' + o.worker.id + '.name')
  ixnCaseTell(s, p, o)
  return true
}
function ixnAnswer(s, p, how) {
  let st = ixnLoad(s), o = ixnMine(st, p), day = ixnDayNow(s)
  if (!st.open) return ixnNo(p, 'closed')
  if (!o.worker || o.worker.quiet) return ixnNo(p, 'worker')
  let w = o.worker, here = ixnMem.dealers[ixnId(p) + ':worker']
  // what the answer asks for is checked first: a thing not yet done is not an answer
  if (how == 'pay' && (dvCount(p, 'dune:solari') < 20 || dvCount(p, 'dune:literjon') < 2)) return ixnNo(p, 'price')
  if (how == 'move' && !ixnMoved(o, day)) return ixnNo(p, 'move')
  if (how == 'quiet' && !ixnAllCut(o)) return ixnNo(p, 'quiet')
  if (how == 'show') {
    let near = Object.keys(o.machines).some(k => ixnWorks(o.machines[k], day) && ixnAway(p, o.machines[k].at) <= 6)
    if (!near || !here || ixnAway(p, here.at) > 8 || dvCount(p, 'create:shaft') < 1) return ixnNo(p, 'show')
  }
  if (IXN_RIGHT[w.id] != how) {
    p.tell(TR('ixn.worker.wrong').color('red'))
    ixnCaseEnd(o, false, day)
  } else if (how == 'quiet') {
    w.quiet = day
    p.tell(TR('ixn.worker.wait').color('gray'))
  } else {
    if (how == 'pay') { ledTakes(p, 'dune:solari', 20, 'ixian_sources'); s.runCommandSilent(`clear ${p.username} dune:solari 20`); s.runCommandSilent(`clear ${p.username} dune:literjon 2`) }
    if (how == 'show') s.runCommandSilent(`clear ${p.username} create:shaft 1`)
    p.tell(TR('ixn.worker.good').color('green'))
    ixnCaseEnd(o, true, day)
    eraDeed(s, 'inspection')
  }
  ixnSave(s, st)
  return true
}

// ---------- the storm ----------
// who stands behind something on the side the sand comes from is spared. Called by dune_storms.js.
function ixnStormShelter(server, p) {
  let st = ixnLoad(server)
  if (!st.open || !st.side) return false
  let lvl = p.level
  return ixnLee((x, y, z) => String(lvl.getBlock(x, y, z).id), p.x, p.y, p.z, st.side)
}
