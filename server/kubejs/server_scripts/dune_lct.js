// Contest of the Landsraad: the game side. Rules in dune_lct_engine.js, measures in dune_commission_engine.js.
// Closed until an operator says /dune_landsraad on. A plot is only read, never changed: nothing is built, broken or given
// back. One plot is read at a time on the whole server, a slice a tick; a restart or a lost player only loses that reading.

const lctMem = { job: null }

function lctLoad(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_lct')) || 'null') } catch (err) { console.error('[dune] the contest could not be read: ' + err) }
  return Object.assign({ num: 0, briefs: {}, players: {}, owed: {}, taken: [] }, st || {})
}
const lctSave = (s, st) => s.persistentData.putString('dune_lct', JSON.stringify(st))
const lctOpen = s => s.persistentData.getBoolean('dune_lct_open')
function lctMe(st, p) {
  const id = String(p.uuid)
  if (!st.players[id]) st.players[id] = { cur: null, prev: null, done: {} }
  return st.players[id]
}
const lctOnline = (s, id) => joueurs(s).find(q => String(q.uuid) == id)
const lctBox = cur => cur.a && cur.b ? lctPlot(cur.a, cur.b).box : null
// how many may still answer a brief: those who hold it count like those who handed it in
const lctHolders = (st, n) => Object.keys(st.players).filter(id => st.players[id].cur && st.players[id].cur.n == n).length
const lctAnswered = (brief, id) => brief.entries.some(x => x.id == id)

// ---------- what the player reads ----------
const lctRuleText = (k, need) => k == 'rise' ? TR('lct.r.rise', need[0]) : cmsRuleText(k, need)
const lctButtons = (s, p, list) => dvTellraw(s, p, list.map(b => dvButton('lct.button.' + b[0], b[1], '/dune_landsraad ' + b[2], b[3] === undefined ? '' : String(b[3]))))
const lctNo = (p, key, a, b, c, d) => p.tell(TR('lct.no.' + key, a, b, c, d).color('red'))

function lctShow(s, p) {
  let st = lctLoad(s), me = lctMe(st, p), cur = me.cur
  if (!cur) {
    p.tell(TR('lct.intro').color('gold'))
    let open = Object.keys(st.briefs).map(k => st.briefs[k]).filter(b => !b.test && b.entries.length == 1 && lctHolders(st, b.n) == 0 && !lctAnswered(b, String(p.uuid)))
    open.slice(-3).forEach(b => {
      p.tell(TR('lct.rival', b.n, TR('lct.fn.' + b.fn), b.entries[0].name).color('aqua'))
      lctButtons(s, p, [['join', 'aqua', 'join ' + b.n, b.n]])
    })
    lctButtons(s, p, [['draw', 'gold', 'draw']])
    return
  }
  let brief = st.briefs[cur.n], f = LCT_FNS[brief.fn]
  p.tell(TR('lct.brief', brief.n, TR('lct.fn.' + brief.fn)).color('gold'))
  p.tell(TR('lct.terrain.' + brief.terrain).color('yellow'))
  lctRules(brief).forEach(rule => p.tell(TR('lct.need', lctRuleText(rule[0], rule.slice(1))).color('white')))
  p.tell(TR('lct.merit.' + brief.fn).color('gray'))
  if (brief.entries.length) p.tell(TR('lct.rival', brief.n, TR('lct.fn.' + brief.fn), brief.entries[0].name).color('aqua'))
  if (!cur.base) {
    p.tell(TR(cur.a && !cur.b ? 'lct.step.corner_b' : 'lct.step.corner_a', LCT.side, LCT.least).color('green'))
    lctButtons(s, p, [['corner', 'green', 'corner'], ['drop', 'red', 'drop']])
    return
  }
  if (f.mark && !cur.marks[f.mark]) p.tell(TR('lct.step.mark', TR('lct.mark.' + f.mark)).color('green'))
  else p.tell(TR('lct.step.build').color('green'))
  lctButtons(s, p, (f.mark ? [['mark', 'green', 'mark']] : []).concat([['measure', 'gold', 'measure'], ['submit', 'aqua', 'submit'], ['drop', 'red', 'drop']]))
}

// ---------- the briefs ----------
function lctPrune(st) {
  let keys = Object.keys(st.briefs).map(Number).sort((a, b) => a - b), over = keys.length - LCT.keep
  for (let k = 0; k < keys.length && over > 0; k++) if (!lctHolders(st, keys[k])) { delete st.briefs[keys[k]]; over-- }
}
// forced: { fn, pair } from the test command: any ground will do
function lctNew(s, p, forced) {
  let st = lctLoad(s), me = lctMe(st, p)
  if (me.cur) return lctNo(p, 'holding')
  let d = forced ? { fn: forced.fn, pair: forced.pair, terrain: 'any' } : lctDraw(Math.random, me.prev)
  st.num++
  st.briefs[st.num] = { n: st.num, fn: d.fn, pair: d.pair, terrain: d.terrain, test: !!forced, entries: [] }
  me.cur = { n: st.num, a: null, b: null, base: null, marks: {}, test: !!forced }
  lctPrune(st)
  lctSave(s, st)
  lctShow(s, p)
}
// an operator may hand out a test brief to a second player too: join takes any brief by its number
function lctJoin(s, p, n) {
  let st = lctLoad(s), me = lctMe(st, p), brief = st.briefs[n]
  if (me.cur) return lctNo(p, 'holding')
  if (!brief) return lctNo(p, 'brief')
  if (lctAnswered(brief, String(p.uuid))) return lctNo(p, 'answered')
  if (brief.entries.length + lctHolders(st, n) >= 2) return lctNo(p, 'full')
  me.cur = { n: brief.n, a: null, b: null, base: null, marks: {}, test: !!brief.test }
  lctSave(s, st)
  lctShow(s, p)
}
function lctDrop(s, p, sure) {
  let st = lctLoad(s), me = lctMe(st, p)
  if (!me.cur) return lctNo(p, 'none')
  if (me.cur.base && !sure) {
    p.tell(TR('lct.drop_sure').color('yellow'))
    lctButtons(s, p, [['drop', 'red', 'drop sure']])
    return
  }
  me.cur = null
  lctSave(s, st)
  p.tell(TR('lct.dropped').color('gray'))
}

// ---------- the ground that may be used ----------
// null, or why not: another's colony or claim anywhere over the plot, a plot of this contest or of a commission.
// When a claim cannot be read, it is taken for another's.
function lctForbidden(s, st, p, box) {
  const level = s.getLevel(box.dim)
  for (let cx = box.x1 >> 4; cx <= box.x2 >> 4; cx++) for (let cz = box.z1 >> 4; cz <= box.z2 >> 4; cz++) {
    let pos = new FrontPos(Math.max(box.x1, cx * 16), 64, Math.max(box.z1, cz * 16))
    try {
      let colony = ImmColonies.getInstance().getColonyByPosFromWorld(level, pos)
      if (colony != null && !colony.getPermissions().getRank(p.uuid).isColonyManager()) return 'colony'
      let claims = ImmClaims.api()
      let chunk = claims.isManagerLoaded() ? claims.getManager().getChunk(new ImmChunkPos(level, pos)) : null
      if (chunk != null && !chunk.getTeamData().getTeam().getRankForPlayer(p.uuid).isMemberOrBetter()) return 'claim'
    } catch (err) {
      console.warn('[dune] contest: the owner of the ground was not read: ' + err)
      return 'claim'
    }
  }
  const mine = cmsShort(box), id = String(p.uuid)
  if (st.taken.some(b => cmsMeet(mine, b))) return 'taken'
  if (Object.keys(st.players).some(k => { let c = st.players[k].cur, other = k != id && c ? lctBox(c) : null; return !!other && cmsMeet(mine, cmsShort(other)) })) return 'taken'
  try {
    let cm = cmsLoad(s)   // dune_commission.js
    if (cm.taken.some(b => cmsMeet(mine, b)) || cm.teams.some(x => !!(x.t && x.t.b) && cmsMeet(mine, cmsShort(cmsBox(x.t))))) return 'taken'
  } catch (err) { console.warn('[dune] contest: the plots of the commissions were not read: ' + err) }
  return null
}

// ---------- the plot ----------
function lctCorner(s, p) {
  let st = lctLoad(s), cur = lctMe(st, p).cur
  if (!cur) return lctNo(p, 'none')
  // what stood there at the start is what the work is told from: it is not read again over a building
  if (cur.base) return lctNo(p, 'fixed')
  let here = cmsFeetOf(p)
  if (!cur.a || cur.b) {
    cur.a = here
    cur.b = null
    cur.marks = {}
    lctSave(s, st)
    p.tell(TR('lct.corner_a', cmsWhere(here)).color('aqua'))
    return
  }
  let plot = lctPlot(cur.a, here)
  let why = plot.why || lctForbidden(s, st, p, plot.box) || (tenderLoaded(s, plot.box) ? null : 'far')
  if (why) {
    // the first corner goes with it: kept, a corner in the wrong place would refuse every second one
    cur.a = null
    lctSave(s, st)
    p.tell(TR.apply(null, ['lct.no.' + why].concat((plot.args || []).map(String))).color('red'))
    p.tell(TR('lct.step.corner_a', LCT.side, LCT.least).color('aqua'))
    return
  }
  if (lctBusy(s)) return lctNo(p, 'busy')
  cur.b = here
  lctSave(s, st)
  p.tell(TR('lct.corner_b', cmsWhere(here)).color('green'))
  lctStart(s, p, cur, 'base')
}
function lctMark(s, p) {
  let st = lctLoad(s), cur = lctMe(st, p).cur
  if (!cur) return lctNo(p, 'none')
  let brief = st.briefs[cur.n], name = LCT_FNS[brief.fn].mark
  if (!name) return lctNo(p, 'no_mark')
  if (!cur.base) return lctNo(p, 'plot')
  const at = cmsFeetOf(p), box = lctBox(cur)
  if (!tenderInside(box, at.dim, at.x, at.y, at.z)) return lctNo(p, 'outside')
  cur.marks[name] = { x: at.x, y: at.y, z: at.z }
  lctSave(s, st)
  p.tell(TR('lct.marked', TR('lct.mark.' + name), cmsWhere(at)).color('green'))
}

// ---------- reading ----------
const lctBusy = s => !!lctMem.job && s.tickCount - lctMem.job.at < 1200
// kind: 'base' when the plot is marked out, 'measure' for the report, 'submit' to hand the work in
function lctStart(s, p, cur, kind) {
  let box = lctBox(cur), g = cmsGrid(box)
  g.y0 = Math.max(cur.a.y, cur.b.y)
  g.goods = { full: {}, dirty: -1 }
  let job = { id: 'dormitory', uuid: String(p.uuid), n: cur.n, kind: kind, key: JSON.stringify([cur.a, cur.b]), box: box, g: g, i: 0,
    base: cur.base ? cmsUnpack(cur.base, g.n) : null, flags: [], tops: {}, held: [], rule: 0, res: [], at: s.tickCount }
  lctMem.job = job
  s.scheduleInTicks(1, () => lctStep(s, job))
}
function lctStep(s, job) {
  if (lctMem.job !== job) return
  let st = lctLoad(s), me = st.players[job.uuid], cur = me ? me.cur : null, p = lctOnline(s, job.uuid)
  // dropped, reset or marked out again meanwhile: this reading is worth nothing
  if (!cur || cur.n != job.n || JSON.stringify([cur.a, cur.b]) != job.key) { lctMem.job = null; return }
  const give = key => {
    lctMem.job = null
    if (job.kind == 'base') { cur.b = null; lctSave(s, st) }
    if (p) lctNo(p, key)
  }
  if (!tenderLoaded(s, job.box)) return give('far')
  let g = job.g
  try {
    if (job.i < g.n) {
      let level = s.getLevel(job.box.dim), end = Math.min(g.n, job.i + CMS_PER_TICK)
      for (; job.i < end; job.i++) {
        let x = cmsX(g, job.i), z = cmsZ(g, job.i), y = g.oy + cmsY(g, job.i)
        let look = cmsLook(level, job.box, g.ox + x, y, g.oz + z, job)
        cmsPut(g, look, job.base)
        if (job.kind != 'base') continue
        job.flags.push(!cmsNothing(look.id))
        // read from the bottom up: the last solid block of a column is its ground
        if (!cmsRing(g, job.i) && (look.bits & CMS_B.solid) != 0) job.tops[x + ',' + z] = { sand: (look.bits & CMS_B.sand) != 0, y: y }
      }
      s.scheduleInTicks(1, () => lctStep(s, job))
      return
    }
    if (job.kind == 'base') return lctBase(s, st, job, cur, p)
    // nobody to tell and nobody to pay: the work is not handed in behind the player's back
    if (!p) { lctMem.job = null; return }
    let brief = st.briefs[job.n]
    if (job.rule < lctRules(brief).length) {
      job.res.push(lctRule(brief, job.rule, g, cur.marks))
      job.rule++
      s.scheduleInTicks(1, () => lctStep(s, job))
      return
    }
    lctMem.job = null
    lctJudged(s, st, job, p)
  } catch (err) {
    console.warn('[dune] contest: the reading stopped: ' + err)
    give('failed')
  }
}
function lctBase(s, st, job, cur, p) {
  lctMem.job = null
  const brief = st.briefs[job.n], again = (key, a, b) => {
    cur.a = null
    cur.b = null
    lctSave(s, st)
    if (p) lctNo(p, key, a, b)
  }
  if (job.g.worked > CMS.bare) return again('built', String(job.g.worked), String(CMS.bare))
  let ground = lctTerrain(brief.terrain, lctGround(Object.keys(job.tops).map(k => job.tops[k])))
  if (!ground.ok) return again('ground_' + brief.terrain, String(ground.got))
  cur.base = cmsPack(job.flags)
  lctSave(s, st)
  if (!p) return
  p.tell(TR('lct.plot_ready').color('green'))
  lctShow(s, p)
}
function lctResult(r) {
  let line = TR(r.ok ? 'lct.ok' : 'lct.miss', lctRuleText(r.k, r.need)).color(r.ok ? 'green' : 'red')
  if (r.got !== null) line = line.append(Text.of(' ')).append(TR('cms.got', String(r.got)).color(r.ok ? 'gray' : 'yellow'))
  if (r.why) line = line.append(Text.of(' ')).append(TR.apply(null, ['cms.w.' + r.why].concat(r.args.map(cmsArg))).color('red'))
  if (r.at) line = line.append(Text.of(' ')).append(TR('cms.where', cmsWhere(r.at)).color('aqua'))
  return line
}
function lctJudged(s, st, job, p) {
  const bad = job.res.filter(r => !r.ok)
  job.res.forEach(r => p.tell(lctResult(r)))
  cmsPoint(s, job.box.dim, bad.map(r => r.at).filter(a => !!a), 6)
  if (bad.length) { p.tell(TR('lct.not_ready', String(bad.length)).color('yellow')); return }
  if (job.kind == 'measure') {
    p.tell(TR('lct.ready').color('green'))
    lctButtons(s, p, [['submit', 'aqua', 'submit']])
    return
  }
  lctAccept(s, st, job, p)
}
function lctAccept(s, st, job, p) {
  const me = st.players[job.uuid], cur = me.cur, brief = st.briefs[job.n], g = job.g
  let why = lctForbidden(s, st, p, job.box)
  if (why) return lctNo(p, why)
  if (lctAnswered(brief, job.uuid) || brief.entries.length >= 2) return lctNo(p, 'full')
  const done = me.done[brief.fn] || 0, sum = lctPay(done)
  const entry = { id: job.uuid, name: String(p.username), merit: lctMerit(brief, g, cur.marks), laid: g.laid, paid: sum }
  brief.entries.push(entry)
  me.prev = { fn: brief.fn, pair: brief.pair, sheet: lctSheet(g) }
  me.done[brief.fn] = done + 1
  me.cur = null
  st.taken = st.taken.concat([cmsShort(job.box)]).slice(-LCT.taken)
  const settled = lctSettle(brief)
  if (settled) Object.keys(settled.owed).forEach(id => { st.owed[id] = (st.owed[id] || 0) + settled.owed[id] })
  // written down before anything is given: a stop in between cannot pay twice
  lctSave(s, st)
  p.tell(TR('lct.accepted', brief.n, String(entry.merit), String(entry.laid)).color('green'))
  if (sum) {   // nothing is said of a pay of nothing
    p.tell(TR('lct.paid', String(sum)).color('gold'))
    routesPay(p, sum, 'lct')
  }
  if (!settled) { p.tell(TR('lct.waiting', brief.n).color('gray')); return }
  brief.entries.forEach(x => {
    let q = lctOnline(s, x.id), other = brief.entries.find(y => y !== x)
    if (q) q.tell(TR(!settled.winner ? 'lct.equal' : settled.winner === x ? 'lct.won' : 'lct.lost', brief.n, other.name, String(x.merit), String(other.merit)).color('gold'))
  })
  joueurs(s).forEach(q => lctPayOwed(s, q))
}
// the bonus of a contest decided while the player was away waits here
function lctPayOwed(s, p) {
  let st = lctLoad(s), id = String(p.uuid), sum = st.owed[id]
  if (!sum) return
  delete st.owed[id]
  lctSave(s, st)
  p.tell(TR('lct.bonus', String(sum)).color('gold'))
  routesPay(p, sum, 'lct')
}
PlayerEvents.loggedIn(e => lctPayOwed(e.server, e.player))

function lctInspect(s, p, kind) {
  let st = lctLoad(s), cur = lctMe(st, p).cur
  if (!cur) return lctNo(p, 'none')
  let brief = st.briefs[cur.n], mark = LCT_FNS[brief.fn].mark
  if (!cur.base) return lctNo(p, 'plot')
  if (mark && !cur.marks[mark]) return lctNo(p, 'mark', TR('lct.mark.' + mark))
  let box = lctBox(cur)
  if (String(p.level.dimension) != box.dim || !tenderLoaded(s, box)) return lctNo(p, 'far')
  if (lctBusy(s)) return lctNo(p, 'busy')
  p.tell(TR('lct.reading').color('gray'))
  lctStart(s, p, cur, kind)
}

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  // closed: nothing is done, save by somebody who is on a test brief
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => {
      let s = p.server, cur = lctMe(lctLoad(s), p).cur
      if (!lctOpen(s) && !(cur && cur.test)) { lctNo(p, 'closed'); return }
      fn(s, p)
    })
    return 1
  }
  const op = x => x.hasPermission(2)
  const flag = on => c => {
    let s = c.source.server
    s.persistentData.putBoolean('dune_lct_open', on)
    let p = c.source.player
    if (p) p.tell(TR(on ? 'lct.opened' : 'lct.shut').color('gold'))
    return 1
  }
  let test = C.literal('test').requires(op)
  Object.keys(LCT_FNS).forEach(fn => {
    let one = C.literal(fn)
    LCT_FNS[fn].pairs.forEach(pair => {
      one = one.then(C.literal(pair).executes(c => {
        let p = c.source.player
        if (!p) return 0
        p.server.scheduleInTicks(1, () => lctNew(p.server, p, { fn: fn, pair: pair }))
        return 1
      }))
    })
    test = test.then(one)
  })
  e.register(C.literal('dune_landsraad').executes(later(lctShow))
    .then(C.literal('draw').executes(later((s, p) => lctNew(s, p, null))))
    .then(C.literal('join').then(C.argument('n', A.INTEGER.create(e)).executes(c => {
      let n = Number(A.INTEGER.getResult(c, 'n'))
      return later((s, p) => lctJoin(s, p, n))(c)
    })))
    .then(C.literal('corner').executes(later(lctCorner)))
    .then(C.literal('mark').executes(later(lctMark)))
    .then(C.literal('measure').executes(later((s, p) => lctInspect(s, p, 'measure'))))
    .then(C.literal('submit').executes(later((s, p) => lctInspect(s, p, 'submit'))))
    .then(C.literal('drop').executes(later((s, p) => lctDrop(s, p, false))).then(C.literal('sure').executes(later((s, p) => lctDrop(s, p, true)))))
    .then(C.literal('on').requires(op).executes(flag(true)))
    .then(C.literal('off').requires(op).executes(flag(false)))
    .then(test)
    .then(C.literal('reset').requires(op).executes(c => {
      let s = c.source.server, p = c.source.player
      lctMem.job = null
      lctSave(s, { num: lctLoad(s).num, briefs: {}, players: {}, owed: {}, taken: [] })
      if (p) p.tell(TR('lct.reset').color('gray'))
      return 1
    })))
})
