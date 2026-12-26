// Commissions in the game: the card, the plot, the measure, the trial, the second look.
// Rules in dune_commission_engine.js. Saved in persistentData 'dune_commission' { teams, taken, owed, stray, back, history, num, got }.
// got: { player: { commission: 1 } }, what each has been paid for, whatever the team was. team.f: the FTB team of a record.
// The inspector only reads: no block of the player is ever changed. The figures of a trial are a view of it, never the truth.
// Nothing runs while no commission is open: one look a second; a plot is read a slice a tick, then one rule a tick.

const CmsAxis = Java.loadClass('net.minecraft.core.Direction$Axis')
const CmsLayer = Java.loadClass('net.minecraft.world.level.LightLayer')
const CMS_SESSION = 'cms' + Math.floor(Math.random() * 1e9)
const CMS_PER_TICK = 1000
const CMS_HELD = 400 // stores of a plot searched for the goods of a trial: the saved text has a limit
// sealed: the plots on trial. jobs: the walks under way and shows: the figures on the move, both lost by a restart
const cmsMem = { sealed: null, jobs: {}, shows: {}, last: 0 }

function cmsLoad(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_commission')) || 'null') } catch (err) { console.error('[dune] the commissions could not be read: ' + err) }
  st = Object.assign({ teams: [], taken: [], owed: [], stray: [], back: [], history: [], num: 0 }, st || {})
  if (!st.got) { // saved before it was kept by player
    st.got = {}
    st.teams.forEach(team => team.m.forEach(id => { st.got[id] = Object.assign(st.got[id] || {}, team.done) }))
  }
  return st
}
function cmsSave(s, st) {
  s.persistentData.putString('dune_commission', JSON.stringify(st))
  cmsMem.sealed = st.teams.filter(x => !!x.run).map(x => x.run.box)
}
// Those of a record who are still in its FTB team. When nobody is, the record goes with the greater part of them
function cmsStay(team) {
  let now = team.m.map(id => planParty(id)), count = {}   // dune_plans.js
  now.forEach(f => { if (f) count[f] = (count[f] || 0) + 1 })
  if (!Object.keys(count).length) return team.m
  if (!team.f || !count[team.f]) team.f = now.filter(f => !!f).reduce((best, f) => count[f] > count[best] ? f : best)
  return team.m.filter((id, i) => !now[i] || now[i] == team.f)
}
// Who gets the other half: those who did the work and have not left since; all of them when the team is no more
function cmsOwedTo(o) {
  let left = o.f ? o.m.filter(id => { let f = planParty(id); return !f || f == o.f }) : o.m
  return left.length ? left : o.m
}
function cmsTeam(st, p) {
  st.teams.forEach(x => { x.m = cmsStay(x) })
  let ids = planTeam(p)   // dune_plans.js
  let team = st.teams.find(x => x.m.indexOf(ids[0]) >= 0) || st.teams.find(x => x.m.some(id => ids.indexOf(id) >= 0))
  if (!team) {
    team = { m: [], done: Object.assign({}, st.got[ids[0]] || {}), t: null, run: null }
    st.teams.push(team)
  }
  ids.forEach(id => { if (!st.teams.some(x => x.m.indexOf(id) >= 0)) team.m.push(id) })
  return team
}
const cmsHere = (s, m) => joueurs(s).filter(q => m.indexOf(String(q.uuid)) >= 0)
const cmsEra = s => typeof eraLoad == 'function' ? eraLoad(s).era : 1   // dune_eras.js
const cmsVoice = text => TR('cms.inspector').color('gold').append(Text.of(': ').color('gold')).append(text.color('gray'))
const cmsSay = (s, team, key, a, b) => cmsHere(s, team.m).forEach(q => q.tell(cmsVoice(TR(key, a, b))))
const cmsWhere = c => Math.floor(c.x) + ' ' + Math.floor(c.y) + ' ' + Math.floor(c.z)
const cmsBox = t => cmsPlot(t.id, t.a, t.b).box

// ---------- reading a block ----------
function cmsLook(level, box, x, y, z, job) {
  let block = level.getBlock(x, y, z), id = String(block.id), pos = new FrontPos(x, y, z), B = CMS_B
  let sky = level.canSeeSky(pos) ? B.sky : 0
  if (cmsNothing(id)) return { id: id, bits: sky, light: 0 }
  let state = block.blockState, text = String(state), bits = sky, shape = state.getCollisionShape(level, pos)
  let top = shape.isEmpty() ? 0 : Number(shape.max(CmsAxis.Y))
  let fluid = state.getFluidState()
  if (id == 'minecraft:water_cauldron' || (fluid.isSource() && (id == 'minecraft:water' || text.indexOf('waterlogged=true') >= 0))) bits |= B.water
  if (state.getLightEmission() > 0) bits |= B.lamp
  if (id == 'minecraft:target') bits |= B.target
  if (/sand$/.test(id)) bits |= B.sand
  if (CMS_KINDS.ladder.test(id)) bits |= B.climb
  else if (/_door$/.test(id)) bits |= B.door
  else if (/_trapdoor$|_fence_gate$/.test(id)) {
    if (text.indexOf('open=true') < 0) bits |= /_trapdoor$/.test(id) ? B.solid | B.full | B.see | B.floor : B.solid
  } else if (/_stairs$/.test(id)) bits |= text.indexOf('half=top') >= 0 ? B.solid | B.floor : B.solid | B.half | B.seat
  else if (/_bed$/.test(id)) bits |= B.solid | B.half | B.bed | (text.indexOf('part=head') >= 0 ? B.head : 0)
  else if (state.isCollisionShapeFullBlock(level, pos) || /(farmland|dirt_path|:mud|soul_sand)$/.test(id)) bits |= B.solid | B.full | B.floor | (CMS_KINDS.glass.test(id) ? 0 : B.see)
  else if (top > 0.3) bits |= B.solid | (top < 0.8 ? B.half : top < 1.01 ? B.floor : 0)
  if (block.hasTag('minecraft:crops') || block.hasTag('minecraft:saplings') || block.hasTag('minecraft:flowers') || /(cactus|sugar_cane|bamboo|sweet_berry_bush)$/.test(id)) bits |= B.plant
  if (block.entity && tenderInside(box, box.dim, x, y, z)) {
    let turn = tenderKinetic(block.entity, box)   // dune_tender.js
    if (turn) job.g.turning.push(Object.assign({ x: x, y: y, z: z }, turn))
    let items = tenderItems(block)
    if (items) {
      bits |= B.store
      if (job.held.length < CMS_HELD) job.held.push([x, y, z])
      let names = Object.keys(items), goods = CMS_CARDS[job.id].goods || {}, i = job.g.bits.length
      if (names.length) job.g.goods.full[i] = true
      if (names.some(n => !!goods[n]) && job.g.goods.dirty < 0) job.g.goods.dirty = i
    }
  }
  return { id: id, bits: bits, light: Number(level.getBrightness(CmsLayer.BLOCK, pos)) }
}
// The land around a lookout: 24 bearings, is the ground seen there?
function cmsView(s, box, at, far, who) {
  let level = s.getLevel(box.dim), out = { seen: 0, missed: [] }
  for (let k = 0; k < 24; k++) {
    let x = Math.floor(at.x + far * Math.cos(k * Math.PI / 12)), z = Math.floor(at.z + far * Math.sin(k * Math.PI / 12))
    let there = level.isLoaded(new FrontPos(x, 64, z)), y = there ? frontHigh(level, x, z) + 1.5 : at.y
    if (there && enfClear(level, [at.x + 0.5, at.y + 1.6, at.z + 0.5], [x + 0.5, y, z + 0.5], who)) out.seen++   // dune_enfeil.js
    else out.missed.push({ x: x, y: Math.floor(y), z: z })
  }
  return out
}

// ---------- the walk through the plot ----------
// kind: 'base' when the plot is marked out, 'measure' whenever the player asks, 'trial' before the live part, 'again' after it
function cmsJob(s, t, kind) {
  let g = cmsGrid(cmsBox(t))
  g.y0 = Math.max(t.a.y, t.b.y)
  g.goods = { full: {}, dirty: -1 }
  cmsMem.jobs[t.num] = { kind: kind, id: t.id, i: 0, g: g, base: t.base ? cmsUnpack(t.base, g.n) : null, flags: [], n: 0, res: [], held: [] }
  let num = t.num
  s.scheduleInTicks(1, () => cmsJobStep(s, num))
}
function cmsJobStep(s, num) {
  let job = cmsMem.jobs[num]
  if (!job) return
  let st = cmsLoad(s), team = st.teams.find(x => x.t && x.t.num == num)
  if (!team || !team.t.b) { delete cmsMem.jobs[num]; return }
  let t = team.t, box = cmsBox(t), g = job.g
  if (!tenderLoaded(s, box)) {
    delete cmsMem.jobs[num]
    if (!team.run) cmsSay(s, team, 'cms.no.far')
    return
  }
  try {
    if (job.i < g.n) {
      let level = s.getLevel(box.dim), end = Math.min(g.n, job.i + CMS_PER_TICK)
      for (; job.i < end; job.i++) {
        let look = cmsLook(level, box, g.ox + cmsX(g, job.i), g.oy + cmsY(g, job.i), g.oz + cmsZ(g, job.i), job)
        cmsPut(g, look, job.base)
        if (job.kind == 'base') job.flags.push(!cmsNothing(look.id))
      }
      s.scheduleInTicks(1, () => cmsJobStep(s, num))
      return
    }
    if (job.kind == 'base') { delete cmsMem.jobs[num]; cmsBase(s, st, team, job); return }
    let card = CMS_CARDS[t.id]
    if (job.n == 0) {
      let loose = Object.keys(tenderLoose(s, box)).some(id => !!(card.goods || {})[id])
      if (loose && g.goods.dirty < 0) g.goods.dirty = cmsIdx(g, t.marks.in)
      if (card.view) g.view = cmsView(s, box, t.marks.lookout, card.view, cmsHere(s, team.m)[0] || joueurs(s)[0])
    }
    job.res.push(cmsRule(t.id, job.n, g, t.marks))
    job.n++
  } catch (err) {
    console.warn('[mission] commission/' + t.id + ': the walk stopped: ' + err)
    delete cmsMem.jobs[num]
    if (!team.run) cmsSay(s, team, 'cms.no.far')
    return
  }
  if (job.n < CMS_CARDS[t.id].rules.length) { s.scheduleInTicks(1, () => cmsJobStep(s, num)); return }
  delete cmsMem.jobs[num]
  cmsJudged(s, st, team, job)
}
function cmsBase(s, st, team, job) {
  let t = team.t
  if (job.g.worked > CMS.bare) {
    t.a = null
    t.b = null
    cmsSave(s, st)
    cmsSay(s, team, 'cms.no.built', String(job.g.worked), String(CMS.bare))
    return
  }
  t.base = cmsPack(job.flags)
  cmsStage(t, 'build')
  cmsSave(s, st)
  cmsSay(s, team, 'cms.plot_ready')
  cmsHere(s, team.m).forEach(q => cmsShow(s, q))
}
function cmsJudged(s, st, team, job) {
  let bad = job.res.filter(r => !r.ok), t = team.t
  if (job.kind == 'measure') {
    cmsHere(s, team.m).forEach(q => job.res.forEach(r => q.tell(cmsResult(r))))
    cmsPoint(s, cmsBox(t).dim, bad.map(r => r.at).filter(a => !!a), 6)
    if (bad.length) { cmsSay(s, team, 'cms.not_ready', String(bad.length)); return }
    cmsSay(s, team, 'cms.ready')
    cmsHere(s, team.m).forEach(q => dvTellraw(s, q, [dvButton('cms.button.trial', 'green', '/dune_commission trial')]))
    return
  }
  if (!team.run) return
  team.m = cmsStay(team)
  // the money goes to those who are there: with nobody, it would be lost
  if (!cmsHere(s, team.m).length) { cmsAbort(s, st, team, 'left'); return }
  if (bad.length) { cmsRefuse(s, st, team, bad); return }
  if (job.kind == 'again') { cmsAccepted(s, st, team, cmsProof(job.g)); return }
  cmsLive(s, st, team, job)
}

// ---------- what the player reads ----------
const cmsArg = a => a && a.x !== undefined ? cmsWhere(a) : String(a)
function cmsRuleText(k, need) { return TR.apply(null, ['cms.r.' + k].concat(need.map(String))) }
function cmsResult(r) {
  let line = Text.of(r.ok ? '+ ' : '- ').color(r.ok ? 'green' : 'red').append(cmsRuleText(r.k, r.need).color(r.ok ? 'gray' : 'white'))
  if (r.got !== null) line = line.append(Text.of(' ')).append(TR('cms.got', String(r.got)).color(r.ok ? 'green' : 'yellow'))
  if (r.why) line = line.append(Text.of(' ')).append(TR.apply(null, ['cms.w.' + r.why].concat(r.args.map(cmsArg))).color('red'))
  if (r.at) line = line.append(Text.of(' ')).append(TR('cms.where', cmsWhere(r.at)).color('aqua'))
  return line
}
// a light over the faults, for some seconds
function cmsPoint(s, dim, list, times) {
  list.forEach(a => s.runCommandSilent(`execute in ${dim} run particle minecraft:end_rod ${a.x + 0.5} ${a.y + 0.7} ${a.z + 0.5} 0.15 0.3 0.15 0.01 12 force`))
  if (times > 1 && list.length) s.scheduleInTicks(20, () => cmsPoint(s, dim, list, times - 1))
}

// ---------- the trial ----------
function cmsStop(s, st, team) {
  let run = team.run, num = team.t.num, card = CMS_CARDS[team.t.id]
  delete cmsMem.jobs[num]
  delete cmsMem.shows[num]
  if (card.goods) cmsUnload(s, st, team)
  if (run.cast) st.stray.push(cmsShort(run.box))
  if (run.phase != 'scan') tenderInspectorOut(s, run.box)   // dune_tender.js
  team.run = null
  cmsStray(s, st)
}
// the figures of a trial go with it; those left in a plot that was not loaded go when it is again.
// They never leave the grid of their plot: those of a neighbour are not touched
function cmsStray(s, st) {
  st.stray = st.stray.filter(b => {
    let box = { dim: b[0], x1: b[1], y1: b[2], z1: b[3], x2: b[4], y2: b[5], z2: b[6] }
    if (!tenderLoaded(s, box) || st.teams.some(x => x.run && x.run.cast && cmsMeet(cmsShort(x.run.box), b))) return true
    let gone = []
    s.getLevel(box.dim).getEntities().forEach(en => { if (en.tags.contains('cms_figure') && en.x > box.x1 - 3 && en.x < box.x2 + 4 && en.z > box.z1 - 3 && en.z < box.z2 + 4) gone.push(en) })
    gone.forEach(en => en.discard())
    return false
  })
}
// Refused: every rule that fails, its measure and its place. Nothing is paid, nothing is lost, the plot stays the player's.
function cmsRefuse(s, st, team, bad) {
  let t = team.t, dim = team.run.box.dim
  t.tries++
  cmsStop(s, st, team)
  cmsSave(s, st)
  cmsSay(s, team, 'cms.refused')
  cmsHere(s, team.m).forEach(q => bad.forEach(r => q.tell(cmsResult(r))))
  cmsPoint(s, dim, bad.map(r => r.at).filter(a => !!a), 6)
  console.info(`[mission] commission/${t.id} refused=${bad.map(r => r.k).join('+')} tries=${t.tries}`)
}
// Interrupted: nothing is counted against the team
function cmsAbort(s, st, team, why) {
  cmsStop(s, st, team)
  cmsSave(s, st)
  cmsSay(s, team, 'cms.abort.' + why)
}
function cmsHistory(st, t, won) {
  st.history = [{ n: t.n, won: won, id: t.id, tries: t.tries, log: t.log }].concat(st.history).slice(0, CMS.history)
  t.log.forEach(line => console.info(`[mission] commission/${t.id} ${line.step} players=${t.n} seconds=${line.sec} plan=${line.min}min`))
}
function cmsPaid(s, m, sum, key, id) {
  let here = cmsHere(s, m), share = Math.floor(sum / Math.max(1, here.length))
  here.forEach(q => {
    routesPay(q, share)   // dune_plans.js
    q.tell(cmsVoice(TR(key, TR('cms.n.' + id))))
    q.tell(TR('cms.paid', String(share)).color('green'))
    soundAt(q.level, q.x, q.y, q.z, 'minecraft:ui.toast.challenge_complete', 'player', 1, 1)
  })
}
function cmsAccepted(s, st, team, proof) {
  let t = team.t, box = team.run.box, half = Math.floor(cmsPay(t.id) / 2)
  cmsStop(s, st, team)
  cmsStage(t, 'done')
  cmsHistory(st, t, true)
  team.done[t.id] = 1
  st.taken.push(cmsShort(box))
  // each player is paid once for a commission, in whatever team
  let fresh = team.m.filter(id => !(st.got[id] || {})[t.id]), others = team.m.filter(id => fresh.indexOf(id) < 0)
  team.m.forEach(id => { st.got[id] = st.got[id] || {}; st.got[id][t.id] = 1 })
  // with none of those to pay in the game, all of it waits for the second look
  let now = cmsHere(s, fresh).length ? half : 0
  if (fresh.length) st.owed.push({ id: t.id, m: fresh, f: team.f, dim: box.dim, cells: proof, pay: cmsPay(t.id) - now, due: Number(s.overworld().time) + CMS.day, looks: 0 })
  team.t = null
  cmsSave(s, st)
  cmsPaid(s, fresh, now, 'cms.won', t.id)
  cmsPaid(s, others, 0, 'cms.won', t.id)
}
// The second look, a day later: the work still stands, the other half is paid
function cmsSecondLook(s, st) {
  let now = Number(s.overworld().time), changed = false
  st.owed = st.owed.filter(o => {
    let level = s.getLevel(o.dim)
    if (now < o.due) return true
    let to = cmsOwedTo(o)
    if (!cmsHere(s, to).length || !o.cells.every(c => level.isLoaded(new FrontPos(c[0], c[1], c[2])))) return true
    changed = true
    let gone = o.cells.filter(c => cmsNothing(String(level.getBlock(c[0], c[1], c[2]).id)))
    if (cmsHeld(o.cells.length - gone.length, o.cells.length)) { cmsPaid(s, to, o.pay, 'cms.second_paid', o.id); return false }
    o.looks++
    o.due = now + CMS.day
    let lost = o.looks >= CMS.looks, at = { x: gone[0][0], y: gone[0][1], z: gone[0][2] }
    cmsHere(s, to).forEach(q => q.tell(cmsVoice(TR(lost ? 'cms.second_lost' : 'cms.second_gone', TR('cms.n.' + o.id), cmsWhere(at)))))
    return !lost
  })
  return changed
}

// ---------- the live part ----------
function cmsLive(s, st, team, job) {
  let run = team.run, t = team.t, card = CMS_CARDS[t.id]
  run.phase = 'live'
  run.t = 0
  if (!card.live) { cmsSave(s, st); cmsAgain(s, st, team); return }
  // he waits on the ground beside the plot, not at the foot of what was dug
  tenderInspectorIn(s, Object.assign({}, run.box, { y1: Math.max(t.a.y, t.b.y) - 1 }))
  if (card.goods) {
    run.held = Object.keys(card.marks).map(k => t.marks[k]).map(c => [c.x, c.y, c.z]).concat(job.held)
    if (!cmsFill(s, team)) { cmsAbort(s, st, team, 'small'); return }
  } else {
    let show = { t: 0, ents: null, raid: null, tracks: [], g: job.g }
    if (card.live == 'raid') {
      show.raid = cmsRaidStart(job.g, cmsIdx(job.g, t.marks.heart))
      show.tracks = show.raid.men.map(q => q.way.map(i => cmsSpot(job.g, i)))
    } else job.res.forEach(r => { if (r.tracks) show.tracks = r.tracks })
    cmsMem.shows[t.num] = show
    run.cast = true
    cmsCast(s, t.num, run.box, show, card.live == 'raid')
  }
  cmsSave(s, st)
  cmsSay(s, team, 'cms.trial.' + card.live)
}
function cmsAgain(s, st, team) {
  team.run.phase = 'again'
  cmsSave(s, st)
  cmsJob(s, team.t, 'again')
}
// The figures: people of the city, or raiders. They have no mind and touch nothing, they are carried along the measured way
function cmsCast(s, num, box, show, raid) {
  show.tracks.forEach((track, k) => {
    let tags = `Tags:["cms_figure","${CMS_SESSION}","cms${num}_${k}"]`, at = track[0]
    s.runCommandSilent(`execute in ${box.dim} run summon ` + (raid ? `dune_creatures:brigand ${at.x} ${at.y} ${at.z} {NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,${tags}}`
      : `minecraft:villager ${at.x} ${at.y} ${at.z} {NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,Offers:{Recipes:[]},CustomName:'{"translate":"dune.sf_civilian","insertion":"dune:fremen/citizen"}',${tags}}`))
  })
}
function cmsFigures(s, num, box, show) {
  let list = show.tracks.map(() => null)
  s.getLevel(box.dim).getEntities().forEach(en => {
    if (!en.tags.contains(CMS_SESSION)) return
    for (let k = 0; k < list.length; k++) if (en.tags.contains('cms' + num + '_' + k)) list[k] = en
  })
  return list
}
// where the figure is at this moment, between two of its steps
function cmsPlace(show, k, quarter, part) {
  let track = show.tracks[k], a = quarter, dead = false
  if (show.raid) {
    let q = show.raid.men[k]
    dead = q.life <= 0
    a = Math.max(0, show.raid.t - q.wait - 1)
  }
  let from = track[Math.min(track.length - 1, a)], to = track[Math.min(track.length - 1, a + 1)]
  return { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part, z: from.z + (to.z - from.z) * part, dx: to.x - from.x, dz: to.z - from.z, gone: dead || (!show.raid && a >= track.length - 1) }
}
// every other tick: a quarter of a second is five ticks
function cmsShowTick(s, num) {
  let show = cmsMem.shows[num], st = null
  show.t += 2
  let quarter = Math.floor(show.t / 5)
  if (show.raid) while (!show.raid.over && show.raid.t < quarter) {
    cmsRaidStep(show.g, show.raid)
    if (show.raid.shots.length) {
      st = st || cmsLoad(s)
      let team = st.teams.find(x => x.t && x.t.num == num && x.run)
      if (team) show.raid.shots.forEach(p => cmsShot(s, team.run.box.dim, cmsAtOf(show.g, p[0]), cmsAtOf(show.g, p[1])))
    }
  }
  let over = show.raid ? show.raid.over : quarter >= show.tracks.reduce((m, x) => Math.max(m, x.length), 0)
  if (!show.ents || over) {
    st = st || cmsLoad(s)
    let team = st.teams.find(x => x.t && x.t.num == num && x.run)
    if (!team || team.run.phase != 'live') { delete cmsMem.shows[num]; return }
    if (over) {
      delete cmsMem.shows[num]
      let res = show.raid ? cmsRaidVerdict(show.g, show.raid) : null
      if (res && !res.ok) {
        let rule = CMS_LIVE.raid
        cmsRefuse(s, st, team, [{ k: rule[0], need: rule.slice(1), ok: false, got: null, at: cmsAtOf(show.g, res.at), why: res.why, args: res.args }])
      } else cmsAgain(s, st, team)
      return
    }
    show.ents = cmsFigures(s, num, team.run.box, show)
  }
  show.ents.forEach((en, k) => {
    if (!en) return
    let at = cmsPlace(show, k, quarter, show.t % 5 / 5)
    if (at.gone) { en.discard(); show.ents[k] = null; return }
    en.setPositionAndRotation(at.x, at.y, at.z, at.dx || at.dz ? Math.atan2(-at.dx, at.dz) * 180 / Math.PI : 0, 0)
  })
}
function cmsShot(s, dim, a, b) {
  let level = s.getLevel(dim)
  for (let k = 1; k <= 5; k++) level.spawnParticles('minecraft:crit', true, a.x + 0.5 + (b.x - a.x) * k / 5, a.y + 0.5 + (b.y + 0.5 - a.y) * k / 5, a.z + 0.5 + (b.z - a.z) * k / 5, 0, 0, 0, 1, 0)
  soundAt(level, a.x, a.y, a.z, 'minecraft:item.crossbow.shoot', 'block', 0.6, 1)
}

// ---------- the goods of a trial: brought by the inspector, taken back at the end ----------
const cmsStoreAt = (s, team, mark) => {
  let c = team.t.marks[mark], block = s.getLevel(team.run.box.dim).getBlock(c.x, c.y, c.z)
  return block.entity ? block.getInventory() : null
}
function cmsFill(s, team) {
  team.run.loaded = true
  let card = CMS_CARDS[team.t.id], inv = cmsStoreAt(s, team, 'in'), kinds = Object.keys(card.goods), left = kinds.map(k => card.goods[k]), slot = 0
  if (!inv) return false
  while (left.some(n => n > 0)) {
    for (let k = 0; k < kinds.length; k++) {
      let n = Math.min(card.pile, left[k])
      if (n <= 0) continue
      if (slot >= inv.getSlots() || !inv.insertItem(slot, Item.of(kinds[k], n), false).isEmpty()) return false
      left[k] -= n
      slot++
    }
  }
  return true
}
function cmsUnload(s, st, team) {
  let run = team.run
  if (!run.loaded) return
  run.loaded = false
  st.back.push({ box: run.box, held: run.held || [], goods: Object.assign({}, CMS_CARDS[team.t.id].goods) })
  cmsTakeBack(s, st)
}
// The plot was read clean before the goods came and sealed since: what is found there, on a belt or on the ground as well as in
// the marked stores, is the inspector's, and never more than was brought. A plot that is out waits to be loaded again; what lies
// on its ground comes some seconds after its blocks, so it is looked at again until all is found, CMS_LATE times at most
const CMS_LATE = 10
function cmsTakeBack(s, st) {
  st.back = st.back.filter(b => {
    if (!tenderLoaded(s, b.box)) { b.late = CMS_LATE; return true }
    let level = s.getLevel(b.box.dim), left = b.goods, loose = []
    b.held.forEach(c => {
      let block = level.getBlock(c[0], c[1], c[2]), inv = block.entity ? block.getInventory() : null
      for (let i = 0; inv && i < inv.getSlots(); i++) {
        let stack = inv.getStackInSlot(i), id = String(stack.id), n = Math.min(stack.getCount(), left[id] || 0)
        if (stack.isEmpty() || n <= 0) continue
        left[id] -= inv.extractItem(i, n, false).getCount()
      }
    })
    level.getEntities().forEach(en => {
      if (String(en.type) == 'minecraft:item' && tenderInside(b.box, b.box.dim, Math.floor(en.x), Math.floor(en.y), Math.floor(en.z))) loose.push(en)
    })
    loose.forEach(en => {
      let id = String(en.item.id), n = en.item.getCount()
      if (!left[id] || n > left[id]) return
      left[id] -= n
      en.discard()
    })
    // the stores are read once: what is put in them from now on is a player's
    b.held = []
    b.late = (b.late || 0) - 1
    return b.late > 0 && Object.keys(b.goods).some(id => b.goods[id] > 0)
  })
}
function cmsLoadSecond(s, st, team) {
  let run = team.run, t = team.t, card = CMS_CARDS[t.id], held = {}, dim = run.box.dim
  Object.keys(card.marks).forEach(mark => { let c = t.marks[mark]; held[mark] = tenderItems(s.getLevel(dim).getBlock(c.x, c.y, c.z)) || {} })
  let res = cmsLoadVerdict(t.id, held, run.t >= card.seconds)
  if (!res.over) return
  if (res.ok) { cmsUnload(s, st, team); cmsAgain(s, st, team); return }
  let rule = CMS_LIVE[card.live]
  cmsRefuse(s, st, team, [{ k: rule[0], need: rule.slice(1), ok: false, got: null, at: t.marks[res.mark || (card.live == 'lift' ? 'out' : 'in')], why: res.why, args: res.args }])
}

// ---------- once a second ----------
function cmsRunSecond(s, st, team) {
  let run = team.run, t = team.t, box = run.box
  if (run.session != CMS_SESSION) { cmsAbort(s, st, team, 'restart'); return }
  if (!cmsHere(s, team.m).length) { cmsAbort(s, st, team, 'left'); return }
  if (!tenderLoaded(s, box)) { cmsAbort(s, st, team, 'unloaded'); return }
  // the walk or the figures stopped on their way (a chunk out, an error): a trial never stays open
  if (run.phase != 'live' && !cmsMem.jobs[t.num]) { cmsAbort(s, st, team, 'unloaded'); return }
  if (run.phase == 'live' && run.cast && !cmsMem.shows[t.num]) { cmsAbort(s, st, team, 'unloaded'); return }
  if (CMS_CARDS[t.id].empty) {
    let inside = joueurs(s).find(q => !q.isSpectator() && tenderInside(box, String(q.level.dimension), Math.floor(q.x), Math.floor(q.y), Math.floor(q.z)))
    if (inside) { cmsAbort(s, st, team, 'hands'); return }
  }
  run.t++
  if (run.phase == 'live' && CMS_CARDS[t.id].goods) cmsLoadSecond(s, st, team)
}
function cmsSecond(s) {
  let st = cmsLoad(s), now = Date.now()
  let dt = cmsMem.last ? Math.min(5, (now - cmsMem.last) / 1000) : 0
  cmsMem.last = now
  let open = st.teams.filter(x => !!x.t)
  if (!open.length && !st.stray.length && !st.back.length) { cmsMem.sealed = []; return }
  open.forEach(team => {
    let names = cmsHere(s, team.m).map(q => String(q.username)), t = team.t
    if (names.length) t.sec += dt
    names.forEach(name => { t.players[name] = (t.players[name] || 0) + dt })
    if (team.run) cmsRunSecond(s, st, team)
  })
  cmsStray(s, st)
  if (st.back.length) cmsTakeBack(s, st)
  cmsSave(s, st)
}
ServerEvents.tick(e => {
  const now = e.server.getTickCount()
  if (now % 20 == 17) cmsSecond(e.server)
  if (now % 2 == 0) Object.keys(cmsMem.shows).forEach(num => cmsShowTick(e.server, Number(num)))
  if (now % 400 == 7) {
    let st = cmsLoad(e.server)
    if (st.owed.length && cmsSecondLook(e.server, st)) cmsSave(e.server, st)
  }
})

// A plot on trial is sealed: nothing is opened, turned, placed or broken in it
function cmsSealed(e) {
  if (!e.server) return
  if (cmsMem.sealed === null) cmsMem.sealed = cmsLoad(e.server).teams.filter(x => !!x.run).map(x => x.run.box)
  let b = e.block
  if (!cmsMem.sealed.some(box => tenderInside(box, String(b.level.dimension), b.x, b.y, b.z))) return
  if (e.player) e.player.tell(TR('cms.sealed').color('red'))
  e.cancel()
}
BlockEvents.rightClicked(cmsSealed)
BlockEvents.placed(cmsSealed)
BlockEvents.broken(cmsSealed)

// ---------- the card and the desk ----------
function cmsCard(s, p, id) {
  let card = CMS_CARDS[id], half = Math.floor(cmsPay(id) / 2)
  p.tell(TR('cms.n.' + id).color('gold').append(Text.of(' - ').color('gray')).append(TR('cms.client.' + card.client).color('yellow')))
  p.tell(TR('cms.d.' + id).color('white'))
  p.tell(TR('cms.plot', String(card.side), String(card.narrow || card.side), String(card.high)).color('gray'))
  p.tell(TR('cms.rules').color('gold'))
  card.rules.forEach(r => p.tell(Text.of('- ').color('gray').append(cmsRuleText(r[0], r.slice(1)).color('gray'))))
  let live = card.live ? CMS_LIVE[card.live] : null
  if (live) p.tell(Text.of('- ').color('aqua').append(cmsRuleText(live[0], live.slice(1)).color('aqua')))
  p.tell(TR('cms.pay', String(half), String(cmsPay(id) - half)).color('green'))
}
function cmsList(s, p, team) {
  let open = cmsOpen(cmsEra(s), team.done)
  p.tell(TR('cms.title', String(Object.keys(team.done).length), String(Object.keys(CMS_CARDS).length)).color('gold'))
  if (!open.length) { p.tell(TR('cms.none_left').color('gray')); return }
  open.forEach(id => dvTellraw(s, p, [dvButton('cms.n.' + id, 'aqua', '/dune_commission read ' + id)]))
}
function cmsShow(s, p) {
  let st = cmsLoad(s), team = cmsTeam(st, p), t = team.t
  cmsSave(s, st)
  if (!t) { cmsList(s, p, team); return }
  cmsCard(s, p, t.id)
  if (team.run) { dvTellraw(s, p, [dvButton('cms.button.stop', 'red', '/dune_commission stop')]); return }
  let row = t.base ? [] : [dvButton('cms.button.corner', 'aqua', '/dune_commission corner')]
  if (t.base) {
    Object.keys(CMS_CARDS[t.id].marks).forEach(k => {
      row.push(' ', dvButton('cms.button.' + CMS_CARDS[t.id].marks[k], t.marks[k] ? 'gray' : 'aqua', '/dune_commission mark ' + k, TO('cms.mark.' + k)))
    })
    row.push(' ', dvButton('cms.button.measure', 'yellow', '/dune_commission measure'), ' ', dvButton('cms.button.trial', 'green', '/dune_commission trial'))
  }
  row.push(' ', dvButton('cms.button.drop', 'red', '/dune_commission drop'))
  dvTellraw(s, p, row)
}
// the counter of the CHOAM factor (dune_choam.js)
function cmsCounter(s, p) { dvTellraw(s, p, [dvButton('cms.button.list', 'gold', '/dune_commission')]) }

function cmsRead(s, p, id) {
  let st = cmsLoad(s), team = cmsTeam(st, p)
  if (team.t || cmsOpen(cmsEra(s), team.done).indexOf(id) < 0) { cmsShow(s, p); return }
  cmsCard(s, p, id)
  dvTellraw(s, p, [dvButton('cms.button.take', 'green', '/dune_commission take ' + id), ' ', dvButton('cms.button.list', 'gray', '/dune_commission')])
}
function cmsTake(s, p, id, forced) {
  let st = cmsLoad(s), team = cmsTeam(st, p)
  if (forced && team.run) cmsStop(s, st, team)
  if (!forced && (team.t || cmsOpen(cmsEra(s), team.done).indexOf(id) < 0)) { cmsShow(s, p); return }
  team.t = cmsStart(id, Math.max(1, cmsHere(s, team.m).length))
  team.t.num = ++st.num
  cmsSave(s, st)
  cmsSay(s, team, 'cms.taken')
  cmsShow(s, p)
}
// the open commission of the player, when nothing is under way in its plot
function cmsMine(s, p) {
  let st = cmsLoad(s), team = cmsTeam(st, p)
  if (!team.t) { p.tell(TR('cms.none').color('red')); return null }
  if (team.run || cmsMem.jobs[team.t.num]) { p.tell(TR('cms.busy').color('red')); return null }
  return { st: st, team: team, t: team.t }
}
const cmsFeetOf = p => ({ dim: String(p.level.dimension), x: Math.floor(p.x), y: Math.floor(p.y + 0.01), z: Math.floor(p.z) })
function cmsCorner(s, p) {
  let m = cmsMine(s, p)
  if (!m) return
  let t = m.t, here = cmsFeetOf(p)
  // what stood there at the start is what the work is told from: it is not read again over a building
  if (t.base) { p.tell(TR('cms.no.fixed').color('red')); return }
  if (!t.a || t.b) {
    t.a = here
    t.b = null
    t.base = null
    t.marks = {}
    cmsSave(s, m.st)
    p.tell(TR('cms.corner_a', cmsWhere(here)).color('aqua'))
    return
  }
  let plot = cmsPlot(t.id, t.a, here), why = plot.why, args = plot.args || []
  if (plot.box) {
    let mine = cmsShort(plot.box)
    if (m.st.taken.some(b => cmsMeet(mine, b)) || m.st.teams.some(x => x !== m.team && x.t && x.t.b && cmsMeet(mine, cmsShort(cmsBox(x.t))))) why = 'taken'
    else if (!tenderLoaded(s, plot.box)) why = 'far'
  }
  if (why) { p.tell(TR.apply(null, ['cms.no.' + why].concat(args.map(String))).color('red')); return }
  t.b = here
  cmsSave(s, m.st)
  p.tell(TR('cms.corner_b', cmsWhere(here)).color('green'))
  cmsJob(s, t, 'base')
}
function cmsMark(s, p, name) {
  let m = cmsMine(s, p)
  if (!m) return
  let t = m.t, kind = CMS_CARDS[t.id].marks[name]
  if (!kind) return
  if (!t.base) { p.tell(TR('cms.no.plot').color('red')); return }
  let at = cmsFeetOf(p), box = cmsBox(t)
  if (kind == 'store') {
    let hit = p.rayTrace(6), block = hit ? hit.block : null
    if (!block || !tenderItems(block) || String(block.blockState).match(/type=(left|right)/)) { p.tell(TR('cms.no.store').color('red')); return }
    at = { dim: at.dim, x: block.x, y: block.y, z: block.z }
  }
  if (!tenderInside(box, at.dim, at.x, at.y, at.z)) { p.tell(TR('cms.no.outside').color('red')); return }
  t.marks[name] = { x: at.x, y: at.y, z: at.z }
  cmsSave(s, m.st)
  p.tell(TR('cms.marked', TR('cms.mark.' + name), cmsWhere(at)).color('green'))
}
// what is missing before the plot can be read; tells the player, and gives null
function cmsAsked(s, p) {
  let m = cmsMine(s, p)
  if (!m) return null
  let t = m.t, lost = Object.keys(CMS_CARDS[t.id].marks).find(k => !t.marks[k])
  if (!t.base) { p.tell(TR('cms.no.plot').color('red')); return null }
  if (lost) { p.tell(TR('cms.no.mark', TR('cms.mark.' + lost)).color('red')); return null }
  if (String(p.level.dimension) != cmsBox(t).dim || !tenderLoaded(s, cmsBox(t))) { p.tell(TR('cms.no.far').color('red')); return null }
  return m
}
function cmsMeasure(s, p) {
  let m = cmsAsked(s, p)
  if (!m) return
  m.t.looks++
  cmsSave(s, m.st)
  cmsSay(s, m.team, 'cms.measuring')
  cmsJob(s, m.t, 'measure')
}
function cmsTrial(s, p) {
  let m = cmsAsked(s, p)
  if (!m) return
  cmsStage(m.t, 'proof')
  m.team.run = { num: m.t.num, session: CMS_SESSION, phase: 'scan', box: cmsBox(m.t), t: 0, cast: false }
  cmsSave(s, m.st)
  cmsSay(s, m.team, CMS_CARDS[m.t.id].empty ? 'cms.trying_out' : 'cms.trying')
  cmsJob(s, m.t, 'trial')
}
function cmsStopCmd(s, p) {
  let st = cmsLoad(s), team = cmsTeam(st, p)
  if (team.run) cmsAbort(s, st, team, 'stopped')
}
function cmsDrop(s, p, sure) {
  let m = cmsMine(s, p)
  if (!m) return
  if (m.t.base && !sure) {
    p.tell(TR('cms.drop_sure').color('yellow'))
    dvTellraw(s, p, [dvButton('cms.button.drop', 'red', '/dune_commission drop sure')])
    return
  }
  cmsStage(m.t, 'done')
  cmsHistory(m.st, m.t, false)
  m.team.t = null
  cmsSave(s, m.st)
  p.tell(TR('cms.dropped').color('gray'))
}

// ---------- times, for the operators (called by /dune_mission times, dune_ops.js) ----------
function cmsTimes(s, p) {
  let st = cmsLoad(s), open = st.teams.filter(x => !!x.t)
  const tell = (id, n, log, state) => {
    p.tell(TR('tender.time.head', TR('cms.n.' + id), String(n), TR('op.state.' + state)).color('gold'))
    log.forEach(line => {
      let who = Object.keys(line.players).map(name => name + ' ' + opsTime(line.players[name])).join(', ')
      p.tell(TR('tender.time.line', TR('tender.step.' + line.step), opsTime(line.sec), String(line.min), who).color('gray'))
    })
    p.tell(TR('tender.time.total', opsTime(log.reduce((sum, x) => sum + x.sec, 0)), String(log.reduce((sum, x) => sum + x.min, 0))).color('white'))
  }
  open.forEach(team => {
    let t = team.t
    tell(t.id, t.n, t.log.concat([{ step: t.stage, sec: Math.round(t.sec), min: CMS_CARDS[t.id].min[CMS_STEPS.indexOf(t.stage)], players: t.players }]), 'run')
  })
  st.history.slice(0, 3).forEach(h => tell(h.id, h.n, h.log, h.won ? 'won' : 'lost'))
  return open.length > 0 || st.history.length > 0
}

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  let read = C.literal('read'), take = C.literal('take'), mark = C.literal('mark'), test = C.literal('test').requires(op), names = {}
  Object.keys(CMS_CARDS).forEach(id => {
    read = read.then(C.literal(id).executes(later((s, p) => cmsRead(s, p, id))))
    take = take.then(C.literal(id).executes(later((s, p) => cmsTake(s, p, id, false))))
    // for the tests: any commission, taken at once
    test = test.then(C.literal(id).executes(later((s, p) => cmsTake(s, p, id, true))))
    Object.keys(CMS_CARDS[id].marks).forEach(k => { names[k] = true })
  })
  Object.keys(names).forEach(k => { mark = mark.then(C.literal(k).executes(later((s, p) => cmsMark(s, p, k)))) })
  e.register(C.literal('dune_commission').executes(later((s, p) => cmsShow(s, p)))
    .then(read).then(take).then(mark).then(test)
    .then(C.literal('corner').executes(later(cmsCorner)))
    .then(C.literal('measure').executes(later(cmsMeasure)))
    .then(C.literal('trial').executes(later(cmsTrial)))
    .then(C.literal('stop').executes(later(cmsStopCmd)))
    .then(C.literal('drop').executes(later((s, p) => cmsDrop(s, p, false))).then(C.literal('sure').executes(later((s, p) => cmsDrop(s, p, true)))))
    // for the tests: the second look comes at once; or everything is forgotten
    .then(C.literal('look').requires(op).executes(later((s, p) => {
      let st = cmsLoad(s)
      st.owed.forEach(o => { o.due = 0 })
      cmsSecondLook(s, st)
      cmsSave(s, st)
      p.tell(TR('cms.looked', String(st.owed.length)).color('gray'))
    })))
    .then(C.literal('reset').requires(op).executes(later((s, p) => {
      let st = cmsLoad(s)
      st.teams.forEach(team => { if (team.run) cmsStop(s, st, team) })
      cmsMem.jobs = {}
      cmsMem.shows = {}
      cmsSave(s, { teams: [], taken: [], owed: [], stray: st.stray, back: st.back, history: [], num: st.num })
      p.tell(TR('cms.reset').color('gray'))
    }))))
})
