// The game side of the written missions: a ring of named barrels, one per station of the puzzle (dune_written_engine.js).
// A right click shows what that station knows and can do, as one message with its buttons; the buttons run /dune_wr.
// dune_story_m0.js calls wrDone; dune_ops_acts.js calls wrSecond and wrDetail, dune_ops.js wrClose.

const WR_RING = 5
const WR_HAND = 8 // blocks from a station to use its buttons

const wrState = run => run.wr && run.wr.step == run.step ? run.wr : null
// a text of the engine as a component (TR) or as a part of a tellraw (TO): never one inside the other
const wrText = (make, d) => make.apply(null, [d[0]].concat(d.slice(1).map(a => Array.isArray(a) ? wrText(make, a) : String(a))))
const wrTell = (p, d, color) => p.tell(wrText(TR, d).color(color || 'gray'))

// the barrels of a finished step go; one that a player has filled stays
function wrTake(s, run) {
  const w = run.wr
  if (w) w.marks.forEach((m, i) => {
    if (!m3Ours(run, w.dim, m) || !opsLoaded(s, { dim: w.dim, x: m[0], z: m[2] })) return
    if (opsBlockId(s, w.dim, m[0], m[1], m[2]) != 'minecraft:barrel' || opsFull(s, w.dim, m[0], m[1], m[2])) return
    opsCmd(s, w.dim, `setblock ${m[0]} ${m[1]} ${m[2]} minecraft:air`)
    opsUnmark(run, w.dim, m[0], m[1], m[2])
  })
  run.wr = null
}
const wrBarrel = (kind, i) => `[facing=up]{CustomName:'${TJ('wr.station.' + kind + '.' + i, 'gold')}'}`
function wrBegin(s, run, step, at) {
  const w = { step: run.step, dim: at.dim, marks: [], game: WR[step.kind].init(Math.random) }, n = WR[step.kind].count
  for (let i = 0; i < n; i++) {
    let a = Math.PI * 2 * i / n
    let spot = opsSpot(s, { dim: at.dim, x: Math.floor(at.x + Math.cos(a) * WR_RING), z: Math.floor(at.z + Math.sin(a) * WR_RING) }, 1, w.marks)
    opsClear(s, at.dim, spot)
    opsPut(s, run, at.dim, spot[0], spot[1], spot[2], 'minecraft:barrel', wrBarrel(step.kind, i))
    w.marks.push([spot[0], spot[1], spot[2]])
  }
  run.wr = w
}
// broken by a piston or covered by sand: it comes back, one block higher if something else took its place
function wrKeep(s, run, step) {
  const w = run.wr
  if (opsMem.clock % 5 != 0) return
  w.marks.forEach((m, i) => {
    if (!opsLoaded(s, { dim: w.dim, x: m[0], z: m[2] })) return
    let id = opsBlockId(s, w.dim, m[0], m[1], m[2])
    if (id == 'minecraft:barrel' && m3Ours(run, w.dim, m) && !opsFull(s, w.dim, m[0], m[1], m[2])) return
    if (id != 'minecraft:air' && id != 'minecraft:cave_air') {
      opsUnmark(run, w.dim, m[0], m[1], m[2])
      m[1]++
    }
    opsPut(s, run, w.dim, m[0], m[1], m[2], 'minecraft:barrel', wrBarrel(step.kind, i))
  })
}
function wrSecond(s, run, step, at, players) {
  if (run.wr && run.wr.step != run.step) wrTake(s, run)
  if (!wrIs(step) || !opsLoaded(s, at)) return true
  if (!wrState(run)) {
    let close = players.filter(p => opsFar(p, at) <= OPS_WAKE)
    if (!close.length) return true
    wrBegin(s, run, step, at)
    s.tell(TR('wr.rule.' + step.kind).color('gold'))
  } else wrKeep(s, run, step)
  return true
}
const wrDone = run => { const w = wrState(run); return !!(w && w.game.done) }
function wrDetail(p, run) {
  const step = opsNow(run)
  if (wrIs(step)) p.tell(TR('wr.rule.' + step.kind).color('gray'))
}
// the choice made at the puzzle moves the war once, with the first win
function wrClose(s, run, won, counts) {
  const choices = OPS[run.id].choices
  if (!won || !choices) return
  const flag = (run.flags || []).filter(f => !!choices[f])[0]
  if (!flag) return
  s.tell(TR('wr.after.' + flag).color('aqua'))
  if (!counts) return
  let st = warGet(s), aim = choices[flag].aim
  Object.keys(aim).forEach(h => { st.aim[h] = Math.max(0, Math.min(100, st.aim[h] + aim[h])) })
  warPut(s, st)
}

// ---------- the stations ----------
const wrStationAt = (run, b) => {
  const w = wrState(run)
  if (!w || String(b.level.dimension) != w.dim) return -1
  for (let i = 0; i < w.marks.length; i++) {
    let m = w.marks[i]
    if (b.x == m[0] && b.y == m[1] && b.z == m[2] && m3Ours(run, w.dim, m)) return i
  }
  return -1
}
function wrShow(s, run, p, i) {
  const step = opsNow(run), view = WR[step.kind].view(wrState(run).game, i)
  wrTell(p, ['wr.station.' + step.kind + '.' + i], 'gold')
  view.lines.forEach(line => wrTell(p, line, 'white'))
  if (!view.buttons.length) return
  const row = []
  view.buttons.forEach(b => row.push(dvButton.apply(null, [b[0], b[1], `/dune_wr ${i} ${b[2]} ${b[3]}`.trim()].concat(b.slice(4).map(a => Array.isArray(a) ? wrText(TO, a) : String(a)))), ' '))
  dvTellraw(s, p, row)
}
function wrCmd(s, p, i, verb, arg) {
  const data = opsLoad(s)
  if (!opsLive(data) || !wrIs(opsNow(data.run)) || !wrState(data.run)) { p.tell(TR('op.nothing').color('gray')); return }
  const run = data.run, step = opsNow(run), w = run.wr, m = w.marks[i]
  if (!m || String(p.level.dimension) != w.dim || Math.hypot(p.x - m[0], p.z - m[2]) > WR_HAND) { p.tell(TR('op.too_far').color('red')); return }
  const say = WR[step.kind].act(w.game, i, verb, arg), lost = w.game.lost, done = w.game.done
  // what was done changes the puzzle for all: said to all when it ends it, else to the one who did it
  say.forEach(d => { if (lost || done) joueurs(s).forEach(q => wrTell(q, d, lost ? 'red' : 'green')); else wrTell(p, d, 'yellow') })
  if (lost) { opsLose(s, data, true); return }
  if (done) {
    run.flags = (run.flags || []).concat([w.game.flag])
    opsAdvance(s, data, false)
    return
  }
  opsSave(s, data)
  wrShow(s, run, p, i)
}
BlockEvents.rightClicked(e => {
  const p = e.player
  if (!p || !e.server || String(e.hand) != 'MAIN_HAND' || String(e.block.id) != 'minecraft:barrel') return
  const data = opsLoad(e.server)
  if (!opsLive(data)) return
  const i = wrStationAt(data.run, e.block)
  if (i < 0) return
  wrShow(e.server, data.run, p, i)
  e.cancel()
})
BlockEvents.broken(e => {
  if (!e.server || String(e.block.id) != 'minecraft:barrel') return
  const data = opsLoad(e.server)
  if (opsLive(data) && wrStationAt(data.run, e.block) >= 0) e.cancel()
})
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const run = (ctx, arg) => {
    const p = ctx.source.getPlayer(), s = ctx.source.server
    if (!p) return 0
    const i = A.INTEGER.getResult(ctx, 'station'), verb = String(A.WORD.getResult(ctx, 'verb'))
    s.scheduleInTicks(1, () => wrCmd(s, p, i, verb, arg))
    return 1
  }
  e.register(C.literal('dune_wr')
    .then(C.argument('station', A.INTEGER.create(e))
      .then(C.argument('verb', A.WORD.create(e))
        .executes(ctx => run(ctx, ''))
        .then(C.argument('arg', A.WORD.create(e))
          .executes(ctx => run(ctx, String(A.WORD.getResult(ctx, 'arg'))))))))
})
