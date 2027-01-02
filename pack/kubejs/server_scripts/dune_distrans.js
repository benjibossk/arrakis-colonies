// Messages of the bats in the game: the bat and its round, the hums, the sheet, the bench, the reading, the false answer.
// Rules in dune_distrans_engine.js. Saved in persistentData 'dune_distrans' { runs, done, owed, eyes, history, num }.
// No block is put or taken, nothing is given or taken from a pack but the pay. The bat (dune-creatures) is never saved with its
// chunk and goes by itself when nobody leads it. With no message on the way, the second ends at once.

const DST_BAT = 'dune_creatures:cielago_messenger'
const DST_FAR = 64                  // blocks beyond which a player no longer counts, nor keeps the bat there
const DST_LISTEN = 12               // blocks from which its hums are heard
const DST_AWAY = 7 * 86400000       // a message nobody has come back to for a week is given up
const DST_IDLE = 600000             // the same once it is read: only the false answer is left
const DST_BUSY = 6                  // messages with somebody on them, for the whole server
const DST_PITCH = [0.6, 1, 1.7]     // low, middle, high
const DST_SIGNS = ['_', '\u2584', '\u2588', '_ _', '\u2584 \u2584', '\u2588 \u2588']
const DST_SLOT = 16                 // ticks from one hum to the next
// st: what is saved, read once. bats: the bat of each message. sits: seconds sat. rings: tick at which the hums end
const dstMem = { st: null, bats: {}, sits: {}, rings: {}, told: {}, failed: {}, saved: 0 }

function dstLoad(s) {
  if (dstMem.st) return dstMem.st
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_distrans')) || 'null') } catch (err) { console.error('[dune] the messages of the bats could not be read: ' + err) }
  dstMem.st = Object.assign({ runs: [], done: {}, owed: {}, eyes: {}, history: [], num: 0 }, st || {})
  return dstMem.st
}
function dstSave(s) { if (dstMem.st) s.persistentData.putString('dune_distrans', JSON.stringify(dstMem.st)) }
const dstId = p => String(p.uuid)
const dstRunOf = (st, p) => st.runs.find(run => run.m.indexOf(dstId(p)) >= 0) || null
const dstMembers = (s, run) => joueurs(s).filter(q => run.m.indexOf(dstId(q)) >= 0)
const dstGap = (run, q) => String(q.level.dimension) == run.dim ? Math.hypot(q.x - run.at[0], q.z - run.at[2]) : 1e9
const dstHere = (s, run) => dstMembers(s, run).filter(q => q.isAlive() && !q.isSpectator() && dstGap(run, q) <= DST_FAR)
const dstSay = (s, run, text) => dstMembers(s, run).forEach(q => q.tell(text))
const dstName = id => TR('dst.m', TR('dst.hand.' + DST_MESSAGES[id].hand), id.slice(-1))
const dstRow = hums => hums.length ? hums.map(h => DST_SIGNS[h]).join(' \u00b7 ') : '-'
const dstFieldsOf = run => DST.fields.slice(0, run.msg.words.length)
const dstWord = (i, v) => 'dst.w.' + DST.fields[i] + '.' + v
const dstNo = (p, k, a) => p.tell((a === undefined ? TR('dst.no.' + k) : TR('dst.no.' + k, a)).color('red'))

// ---------- the bat ----------
// Its round: places around a point some blocks ahead, dry, loaded, about as high as the player. null: no room here.
// Dunes leave little level ground: when the wide round finds none, a tighter one is tried, closer in, under the same rule
const DST_ROUNDS = [[14, 9], [14, 6], [8, 4]]   // [how far its middle, how wide]
function dstRound(s, p, dim) {
  let turn = Math.random() * Math.PI * 2, best = null
  for (let t = 0; t < 8 * DST_ROUNDS.length && !best; t++) {
    let size = DST_ROUNDS[Math.floor(t / 8)]
    let a = turn + (t % 8) * Math.PI / 4, cx = p.x + Math.cos(a) * size[0], cz = p.z + Math.sin(a) * size[0], spots = []
    for (let i = 0; i < DST.spots; i++) {
      let b = turn + i * Math.PI * 2 / DST.spots, x = Math.floor(cx + Math.cos(b) * size[1]), z = Math.floor(cz + Math.sin(b) * size[1])
      if (!opsLoaded(s, { dim: dim, x: x, z: z })) continue
      let y = opsHigh(s, { dim: dim }, x, z)
      if (Math.abs(y - p.y) > 6 || /water|lava/.test(opsBlockId(s, dim, x, y - 1, z))) continue
      spots.push([x + 0.5, y, z + 0.5])
    }
    if (spots.length >= 3) best = spots
  }
  return best
}
function dstGone(run) {
  let bat = dstMem.bats[run.num]
  delete dstMem.bats[run.num]
  delete dstMem.sits[run.num]
  delete dstMem.rings[run.num]
  if (bat) try { bat.discard() } catch (err) { /* gone with its chunk */ }
}
// the bat of this message, summoned when it is not there. null: its place is not loaded
function dstBat(s, run) {
  let bat = dstMem.bats[run.num]
  if (bat && bat.isAlive()) return bat
  if (!opsLoaded(s, { dim: run.dim, x: run.at[0], z: run.at[2] })) return null
  let tag = 'dstr' + run.num
  // one that a reload of the scripts has left behind
  opsSoldiers(s, run.dim, tag).forEach(en => en.discard())
  opsCmd(s, run.dim, `summon ${DST_BAT} ${run.at[0]} ${run.at[1]} ${run.at[2]} {Invulnerable:1b,PersistenceRequired:1b,Silent:1b,Tags:["dst","${tag}"]}`)
  bat = opsSoldiers(s, run.dim, tag)[0] || null
  dstMem.bats[run.num] = bat
  dstMem.sits[run.num] = 0
  return bat
}
const dstSits = (run, bat) => Math.hypot(bat.x - run.at[0], bat.z - run.at[2]) < 1.2 && Math.abs(bat.y - run.at[1]) < 1.2
function dstNext(run) {
  run.spot = (run.spot + 1) % run.spots.length
  run.at = run.spots[run.spot]
  dstMem.sits[run.num] = 0
}
// one second of its round
function dstFly(s, run, bat, here) {
  if (dstSits(run, bat)) {
    dstMem.sits[run.num] = (dstMem.sits[run.num] || 0) + 1
    let loud = joueurs(s).find(q => q.isAlive() && !q.isSpectator() && !q.isCrouching() && dstGap(run, q) < DST.shy)
    if (loud) {
      dstNext(run)
      if (run.sec - (dstMem.told[run.num] || -99) >= 15) { dstMem.told[run.num] = run.sec; loud.tell(TR('dst.startled').color('gray')) }
    } else if (dstMem.sits[run.num] >= DST.stay) dstNext(run)
  }
  bat.messengerFly(run.at[0], run.at[1], run.at[2])
  let sits = dstSits(run, bat)
  here.forEach(q => q.setStatusMessage(TR(sits ? 'dst.hud.sits' : 'dst.hud.flies', opsWhere(q, { dim: run.dim, x: run.at[0], z: run.at[2] }, 'crs.where')).color(sits ? 'green' : 'yellow')))
}
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || String(e.target.type) != DST_BAT) return
  let st = dstLoad(s), tags = e.target.getTags(), run = st.runs.find(r => tags.contains('dstr' + r.num) == true)
  if (!run) return
  if (run.m.indexOf(dstId(p)) < 0) { dstNo(p, 'yours'); return }
  if (run.phase != 'catch') { s.scheduleInTicks(1, () => dstShow(s, p)); return }
  if (!p.isCrouching() || !dstSits(run, e.target) || p.distanceToEntity(e.target) > DST.reach) { dstNo(p, 'catch'); return }
  run.phase = 'read'
  dstSave(s)
  dstSay(s, run, TR('dst.caught', String(p.username)).color('green'))
  s.scheduleInTicks(1, () => { dstCard(s, p, run); dstHear(s, p) })
})

// ---------- the hums ----------
// hums said one after the other where the bat sits. Those who asked for it see each sign as it is said
function dstRing(s, run, hums) {
  let now = Number(s.tickCount), num = run.num, dim = run.dim, at = run.at, last = 8 + hums.length * DST_SLOT
  if ((dstMem.rings[num] || 0) > now && dstMem.rings[num] - now < 400) return false
  dstMem.rings[num] = now + last
  hums.forEach((h, i) => {
    const say = () => {
      let level = s.getLevel(dim)
      if (level && dstMem.rings[num]) soundAt(level, at[0], at[1] + 0.3, at[2], 'minecraft:block.note_block.didgeridoo', 'neutral', 1, DST_PITCH[h % 3])
    }
    s.scheduleInTicks(8 + i * DST_SLOT, () => {
      say()
      if (!dstMem.rings[num]) return
      opsCmd(s, dim, `particle minecraft:note ${at[0]} ${at[1] + 0.7} ${at[2]} 0 0 0 0 1`)
      let eyes = dstLoad(s).eyes
      dstMembers(s, run).forEach(q => { if (eyes[dstId(q)] && dstGap(run, q) <= DST_LISTEN) q.setStatusMessage(TR('dst.hud.hum', String(i + 1), DST_SIGNS[h]).color('gold')) })
    })
    if (h > 2) s.scheduleInTicks(13 + i * DST_SLOT, say)
  })
  return true
}
// the message of this player, when it is caught and they are beside it
function dstOwn(s, p, phases) {
  let run = dstRunOf(dstLoad(s), p)
  if (!run) { dstNo(p, 'message'); return null }
  if (phases.indexOf(run.phase) < 0) { dstNo(p, run.phase == 'catch' ? 'caught' : 'now'); return null }
  return run
}
function dstHear(s, p, ladder) {
  let run = dstOwn(s, p, ['read', 'reply'])
  if (!run) return
  if (!p.isAlive() || dstGap(run, p) > DST_LISTEN) { p.tell(TR('dst.no.near', opsWhere(p, { dim: run.dim, x: run.at[0], z: run.at[2] }, 'crs.where')).color('red')); return }
  if (!dstRing(s, run, ladder ? [0, 1, 2, 3, 4, 5] : run.msg.heard)) { dstNo(p, 'ring'); return }
  p.tell(TR(ladder ? 'dst.ladder' : 'dst.listen', ladder ? dstRow([0, 1, 2, 3, 4, 5]) : String(run.msg.heard.length)).color('gray'))
  if (!ladder && run.phase == 'read' && run.sheet.length < run.msg.heard.length) dstSheet(s, p, run)
}
function dstEyes(s, p) {
  let st = dstLoad(s), id = dstId(p)
  if (st.eyes[id]) delete st.eyes[id]
  else st.eyes[id] = 1
  dstSave(s)
  p.tell(TR(st.eyes[id] ? 'dst.eyes.on' : 'dst.eyes.off').color('gray'))
}

// ---------- what is shown ----------
const dstButtons = (s, p, list) => dvTellraw(s, p, list.reduce((out, b, i) => out.concat(i ? ['  '] : []).concat([b]), []))
const dstButton = (key, color, cmd) => dvButton('dst.button.' + key, color, '/dune_distrans ' + cmd)
// one button for each hum: its sign and its name
const dstHumButtons = cmd => DST_SIGNS.map((sign, h) => dvButton('dst.button.hum', 'aqua', '/dune_distrans ' + cmd + ' ' + (h + 1), sign, TO('dst.hum.' + h)))
const dstHabit = (h, v) => h == 'mirror' || h == 'beat' || h == 'back' ? TO(v ? 'dst.yes' : 'dst.no_') : h == 'empty' ? String(v) : v ? '+' + v : TO('dst.no_')

function dstSheet(s, p, run) {
  p.tell(TR('dst.sheet', dstRow(run.sheet), String(run.sheet.length), String(run.msg.heard.length)).color('white'))
  let list = run.sheet.length < run.msg.heard.length ? dstHumButtons('hum') : []
  list.push(dstButton('hear', 'gold', 'hear'), dstButton('ladder', 'gold', 'ladder'))
  if (run.sheet.length) list.push(dstButton('erase', 'red', 'erase'))
  if (run.sheet.length == run.msg.heard.length) list.push(dstButton('bench', 'green', 'bench'))
  list.push(dstButton('card', 'gray', 'show'))
  dstButtons(s, p, list)
}
function dstFact(f) {
  let field = i => TR('dst.f.' + DST.fields[i])
  if (f[0] == 'either') return TR('dst.fact.either', TR('dst.h.' + f[1]), TR('dst.h.' + f[2]))
  if (f[0] == 'uses' || f[0] == 'shuns') return TR('dst.fact.' + f[0], TR('dst.h.' + f[1]))
  if (f[0] == 'never') return TR('dst.fact.never', field(f[1]), TR(dstWord(f[1], f[2])))
  if (f[0] == 'tone') return TR('dst.fact.tone', field(f[1]), TR('dst.hum.' + f[2]))
  if (f[0] == 'alike' || f[0] == 'apart') return TR('dst.fact.' + f[0], field(f[1]), field(f[2]))
  return TR('dst.fact.' + f[0], field(f[1]))
}
function dstBench(s, p, run) {
  let m = run.msg, habits = DST_MESSAGES[run.id].habits
  p.tell(TR('dst.bench', dstRow(run.sheet)).color('white'))
  if (run.sheet.length != m.heard.length) { p.tell(TR('dst.bench.short', String(m.heard.length)).color('gray')); dstButtons(s, p, [dstButton('sheet', 'aqua', 'sheet')]); return }
  let clear = dstDecode(run.sheet, run.dials)
  p.tell(TR('dst.bench.clear', dstRow(clear.slice(0, m.words.length))).color('gold'))
  p.tell(TR('dst.bench.seal', dstRow(clear.slice(m.words.length)), dstRow(m.seal)).color('gold'))
  m.facts.forEach(f => p.tell(dstFact(f).color('yellow')))
  dstButtons(s, p, habits.map(h => dvButton('dst.button.turn', 'aqua', '/dune_distrans turn ' + h, TO('dst.h.' + h), dstHabit(h, run.dials[h])))
    .concat([dstButton('book', 'green', 'book'), dstButton('sheet', 'gray', 'sheet'), dstButton('card', 'gray', 'show')]))
}
// the book, one word of the message at a time
function dstBook(s, p, run, at) {
  let fields = dstFieldsOf(run), said = run.said
  p.tell(TR('dst.book').color('gold'))
  fields.forEach((f, i) => p.tell(TR('dst.book.line', TR('dst.f.' + f), said[i] === null ? '-' : TR(dstWord(i, said[i]))).color('white')))
  if (run.sheet.length == run.msg.heard.length) p.tell(TR('dst.bench.clear', dstRow(dstDecode(run.sheet, run.dials).slice(0, fields.length))).color('gold'))
  if (at < 0) {
    dstButtons(s, p, fields.map((f, i) => dvButton('dst.button.word', 'aqua', '/dune_distrans book ' + f, TO('dst.f.' + f)))
      .concat(said.indexOf(null) < 0 ? [dstButton('read', 'green', 'read')] : []).concat([dstButton('bench', 'gray', 'bench')]))
    return
  }
  p.tell(TR('dst.book.ask', TR('dst.f.' + fields[at])).color('yellow'))
  dstButtons(s, p, DST_SIGNS.map((sign, v) => dvButton('dst.button.say', 'aqua', '/dune_distrans say ' + fields[at] + ' ' + (v + 1), sign, TO(dstWord(at, v))))
    .concat([dstButton('book_back', 'gray', 'book')]))
}
const dstPhrase = words => TR.apply(null, ['dst.said.' + words.length].concat(words.map((v, i) => TR(dstWord(i, v)))))
function dstReply(s, p, run) {
  let m = run.msg
  p.tell(TR('dst.lie', dstPhrase(m.lie)).color('gold'))
  p.tell(TR('dst.lie.clear', dstRow(m.lie), dstRow(m.seal)).color('white'))
  p.tell(TR('dst.lie.order').color('gray'))
  DST_MESSAGES[run.id].habits.forEach(h => { if (m.key[h]) p.tell(TR('dst.lie.habit', TR('dst.h.' + h), h == 'mirror' || h == 'beat' || h == 'back' ? TR('dst.yes') : h == 'empty' ? String(m.key[h]) : '+' + m.key[h]).color('yellow')) })
  p.tell(TR('dst.lie.sheet', dstRow(run.reply), String(run.reply.length), String(m.heard.length)).color('white'))
  let list = run.reply.length < m.heard.length ? dstHumButtons('reply') : [dstButton('send', 'green', 'send')]
  if (run.reply.length) list.push(dstButton('undo', 'red', 'undo'))
  list.push(dstButton('release', 'gray', 'release'))
  dstButtons(s, p, list)
}
function dstCard(s, p, run) {
  p.tell(TR('dst.title', dstName(run.id)).color('gold'))
  p.tell(TR('dst.about.' + DST_MESSAGES[run.id].hand).color('gray'))
  if (run.phase == 'reply') { dstReply(s, p, run); return }
  p.tell(TR('dst.where', opsWhere(p, { dim: run.dim, x: run.at[0], z: run.at[2] }, 'crs.where')).color('gray'))
  if (run.phase == 'catch') {
    p.tell(TR('dst.rule.catch', String(DST.stay), String(DST.shy)).color('white'))
    dstButtons(s, p, [dstButton('drop', 'red', 'drop')])
    return
  }
  p.tell(TR('dst.rule.read', String(run.msg.heard.length), String(DST.tries - run.misses)).color('white'))
  dstButtons(s, p, [dstButton('hear', 'gold', 'hear'), dstButton('ladder', 'gold', 'ladder'), dstButton('sheet', 'aqua', 'sheet'), dstButton('bench', 'aqua', 'bench'), dstButton('book', 'aqua', 'book'),
    dstButton('eyes', 'gray', 'eyes'), dstButton('drop', 'red', 'drop')])
}
// the counter of the CHOAM factor (dune_choam.js)
function dstCounter(s, p) { dstButtons(s, p, [dstButton('list', 'gold', 'show')]) }
function dstShow(s, p) {
  let st = dstLoad(s), run = dstRunOf(st, p)
  if (run) { dstCard(s, p, run); return }
  let done = st.done[dstId(p)] || {}, ids = Object.keys(DST_MESSAGES), open = ids.filter(id => dstOpen(done, id))
  p.tell(TR('dst.list', String(ids.filter(id => done[id]).length), String(ids.length)).color('gold'))
  p.tell(TR('dst.intro').color('gray'))
  dstButtons(s, p, open.map(id => dvButton(done[id] ? 'dst.button.again' : 'dst.button.go', done[id] ? 'gray' : 'green', '/dune_distrans go ' + id, TO('dst.hand.' + DST_MESSAGES[id].hand), id.slice(-1), String(dstPay(id, 0)))))
}

// ---------- a message ----------
function dstGroup(s, p, st) {
  let ids = planTeam(p), dim = String(p.level.dimension)
  return joueurs(s).filter(q => dstId(q) == dstId(p) || (ids.indexOf(dstId(q)) >= 0 && q.isAlive() && !q.isSpectator() && String(q.level.dimension) == dim && Math.hypot(q.x - p.x, q.z - p.z) < 24 && !dstRunOf(st, q)))
}
// forced: for the tests, any message at any hour in any world
function dstGo(s, p, id, forced) {
  let st = dstLoad(s), dim = String(p.level.dimension), now = Date.now()
  if (dstRunOf(st, p)) { dstShow(s, p); return }
  if (!forced) {
    if (!dstOpen(st.done[dstId(p)] || {}, id)) { dstNo(p, 'open'); return }
    if (dim != OPS_ARRAKIS || !p.level.canSeeSky(p.block.pos)) { dstNo(p, 'sky'); return }
    let hour = Number(s.overworld().dayTime()) % 24000
    if (hour < 13000 || hour > 23000) { dstNo(p, 'night'); return }
    if (st.runs.filter(r => now - r.seen < 180000).length >= DST_BUSY) { dstNo(p, 'busy'); return }
  }
  let spots = dstRound(s, p, dim), msg = spots ? dstDraw(id, Math.random) : null
  if (!msg) { dstNo(p, 'place'); return }
  let run = { num: ++st.num, id: id, dim: dim, m: dstGroup(s, p, st).map(dstId), phase: 'catch', spots: spots, spot: 0, at: spots[0], msg: msg, seen: now, sec: 0,
    sheet: [], dials: Object.assign(dstPlain(), DST_MESSAGES[id].habits.indexOf('empty') >= 0 ? { empty: 1 } : {}), said: msg.words.map(() => null), misses: 0, reply: [], sends: 0, paid: [] }
  st.runs.push(run)
  dstSave(s)
  dstMembers(s, run).forEach(q => dstCard(s, q, run))
}
function dstStop(s, st, run, won) {
  dstGone(run)
  st.runs = st.runs.filter(r => r !== run)
  st.history.unshift({ id: run.id, n: run.m.length, sec: run.sec, won: !!won, misses: run.misses })
  st.history = st.history.slice(0, 6)
  console.info('[mission] distrans/' + run.id + ' ' + (won ? 'read' : 'lost') + ' sec=' + run.sec + ' plan=' + dstMinutes(run.id) + ' misses=' + run.misses + ' sends=' + run.sends + ' players=' + run.m.length)
}
function dstHum(s, p, h) {
  let run = dstOwn(s, p, ['read'])
  if (!run) return
  if (run.sheet.length < run.msg.heard.length) { run.sheet.push(h); dstSave(s) }
  dstSheet(s, p, run)
}
function dstErase(s, p) {
  let run = dstOwn(s, p, ['read'])
  if (!run) return
  run.sheet.pop()
  dstSave(s)
  dstSheet(s, p, run)
}
function dstTurn(s, p, h) {
  let run = dstOwn(s, p, ['read'])
  if (!run) return
  if (DST_MESSAGES[run.id].habits.indexOf(h) >= 0) {
    let all = DST_HABITS[h]
    run.dials[h] = all[(all.indexOf(run.dials[h]) + 1) % all.length]
    dstSave(s)
  }
  dstBench(s, p, run)
}
function dstTell(s, p, i, v) {
  let run = dstOwn(s, p, ['read'])
  if (!run) return
  if (i < run.said.length) { run.said[i] = v; dstSave(s) }
  dstBook(s, p, run, run.said.indexOf(null))
}
function dstRead(s, p) {
  let run = dstOwn(s, p, ['read']), st = dstLoad(s)
  if (!run) return
  if (dstGap(run, p) > DST_FAR) { dstNo(p, 'far'); return }
  if (run.said.indexOf(null) >= 0) { dstNo(p, 'words'); return }
  if (!dstRight(run.msg, run.said)) {
    run.misses++
    let heard = dstSame(run.sheet, run.msg.heard)
    dstSay(s, run, TR('dst.wrong', String(DST.tries - run.misses)).color('red'))
    if (run.misses >= DST.tries) {
      dstSay(s, run, TR('dst.lost').color('gray'))
      dstStop(s, st, run, false)
    } else {
      dstSay(s, run, TR(heard ? 'dst.wrong.key' : 'dst.wrong.sheet').color('yellow'))
      if (heard) dstBench(s, p, run)
      else dstSheet(s, p, run)
    }
    dstSave(s)
    return
  }
  dstEarn(s, st, run)
  run.phase = 'reply'
  // saved as owed before anything is given: a stop in between pays once
  dstSave(s)
  dstSay(s, run, TR('dst.right', dstPhrase(run.msg.words)).color('green'))
  dstSettle(s, st)
  dstReply(s, p, run)
}
// owed to those who are there and have never been paid for this message
function dstEarn(s, st, run) {
  dstMembers(s, run).filter(q => dstGap(run, q) <= DST_FAR).forEach(q => {
    let id = dstId(q), done = st.done[id] || (st.done[id] = {})
    if (done[run.id]) { q.tell(TR('dst.no_pay').color('gray')); return }
    done[run.id] = 1
    st.owed[id] = (st.owed[id] || 0) + dstPay(run.id, run.misses)
    run.paid.push(id)
  })
}
function dstSettle(s, st) {
  let pay = []
  joueurs(s).forEach(q => {
    let n = st.owed[dstId(q)]
    if (!n || !q.isAlive()) return
    delete st.owed[dstId(q)]
    pay.push([q, n])
  })
  if (!pay.length) return
  dstSave(s)
  pay.forEach(x => {
    routesPay(x[0], x[1], 'distrans')   // dune_plans.js
    x[0].tell(TR('dst.paid', String(x[1])).color('gold'))
  })
}
function dstCompose(s, p, h) {
  let run = dstOwn(s, p, ['reply'])
  if (!run) return
  if (h < 0) run.reply.pop()
  else if (run.reply.length < run.msg.heard.length) run.reply.push(h)
  dstSave(s)
  dstReply(s, p, run)
}
function dstSend(s, p) {
  let run = dstOwn(s, p, ['reply']), st = dstLoad(s)
  if (!run) return
  if (dstGap(run, p) > DST_FAR) { dstNo(p, 'far'); return }
  if (run.reply.length != run.msg.heard.length) { dstNo(p, 'hums', String(run.msg.heard.length)); return }
  run.sends++
  if (dstFools(run.msg, run.reply)) {
    dstMembers(s, run).forEach(q => { if (run.paid.indexOf(dstId(q)) >= 0) st.owed[dstId(q)] = (st.owed[dstId(q)] || 0) + dstBonus(run.id) })
    dstStop(s, st, run, true)
    dstSave(s)
    dstSay(s, run, TR('dst.fooled').color('green'))
    dstSettle(s, st)
    return
  }
  let good = dstEncode(run.msg.lie.concat(run.msg.seal), run.msg.key, run.msg.key.empty ? run.reply[run.msg.key.empty - 1] : 0), right = good.filter((h, i) => h == run.reply[i]).length
  dstSay(s, run, TR('dst.unfooled', String(right), String(good.length)).color('red'))
  if (run.sends >= DST.sends) {
    dstSay(s, run, TR('dst.flown').color('gray'))
    dstStop(s, st, run, true)
  }
  dstSave(s)
  if (run.sends < DST.sends) dstReply(s, p, run)
}
function dstRelease(s, p) {
  let run = dstOwn(s, p, ['reply']), st = dstLoad(s)
  if (!run) return
  dstSay(s, run, TR('dst.released').color('gray'))
  dstStop(s, st, run, true)
  dstSave(s)
}
function dstDrop(s, p, sure) {
  let st = dstLoad(s), run = dstRunOf(st, p)
  if (!run) { dstNo(p, 'message'); return }
  if (!sure) {
    p.tell(TR('dst.drop_sure').color('yellow'))
    dstButtons(s, p, [dstButton('drop', 'red', 'drop sure'), dstButton('card', 'gray', 'show')])
    return
  }
  run.m = run.m.filter(id => id != dstId(p))
  if (!run.m.length) dstStop(s, st, run, run.phase == 'reply')
  dstSave(s)
  p.tell(TR('dst.dropped').color('gray'))
}

// ---------- the second ----------
function dstRunSecond(s, st, run, now) {
  let here = dstHere(s, run)
  if (!here.length) {
    dstGone(run)
    if (now - run.seen < (run.phase == 'reply' ? DST_IDLE : DST_AWAY)) return
    dstStop(s, st, run, run.phase == 'reply')
    dstSave(s)
    return
  }
  run.seen = now
  run.sec++
  let bat = dstBat(s, run)
  if (!bat) return
  if (run.phase == 'catch') dstFly(s, run, bat, here)
  else bat.messengerFly(run.at[0], run.at[1], run.at[2])
}
ServerEvents.tick(e => {
  const s = e.server, tick = Number(s.tickCount)
  if (tick % 20 == 19) {
    let st = dstLoad(s)
    if (!st.runs.length) return
    let now = Date.now()
    // an error in one message does not stop the others
    st.runs.slice().forEach(run => {
      try { dstRunSecond(s, st, run, now) } catch (err) {
        if (!dstMem.failed[run.num]) console.error('[dune] distrans ' + run.id + ' ' + run.num + ': ' + err)
        dstMem.failed[run.num] = 1
      }
    })
    // the seconds and the last visit: written once a minute
    if (now - dstMem.saved > 60000) { dstMem.saved = now; dstSave(s) }
  } else if (tick % 400 == 309) {
    let st = dstLoad(s)
    if (Object.keys(st.owed).length) dstSettle(s, st)
  }
})
// for /dune_op times (dune_ops.js)
function dstTimes(s, p) {
  let st = dstLoad(s)
  const tell = (h, n, state) => {
    p.tell(TR('tender.time.head', dstName(h.id), String(n), TR('op.state.' + state)).color('gold'))
    p.tell(TR('tender.time.total', opsTime(h.sec), String(dstMinutes(h.id))).color('white'))
  }
  st.runs.forEach(run => tell(run, run.m.length, 'run'))
  st.history.slice(0, 3).forEach(h => tell(h, h.n, h.won ? 'won' : 'lost'))
  return st.runs.length + st.history.length > 0
}

// ---------- the command ----------
// for the operators: the bat is caught, then the sheet and the dials are set, then the words, then the false answer
function dstSkip(s, p) {
  let run = dstRunOf(dstLoad(s), p)
  if (!run) { dstNo(p, 'message'); return }
  let m = run.msg
  if (run.phase == 'catch') run.phase = 'read'
  else if (run.phase == 'reply') run.reply = dstEncode(m.lie.concat(m.seal), m.key, 0)
  else if (!dstSame(run.sheet, m.heard)) { run.sheet = m.heard.slice(); run.dials = Object.assign({}, m.key) }
  else run.said = m.words.slice()
  dstSave(s)
  dstCard(s, p, run)
}
function dstAnswer(s, p) {
  let run = dstRunOf(dstLoad(s), p)
  if (!run) { dstNo(p, 'message'); return }
  let m = run.msg
  p.tell(TR('dst.answer', dstRow(m.heard), dstRow(m.words)).color('light_purple'))
  p.tell(dstPhrase(m.words).color('light_purple'))
  p.tell(TR('dst.answer.lie', dstRow(dstEncode(m.lie.concat(m.seal), m.key, 0))).color('light_purple'))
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
  const shown = page => later((s, p) => { let run = dstOwn(s, p, ['read']); if (run) page(s, p, run) })
  let go = C.literal('go'), test = C.literal('test').requires(op), turn = C.literal('turn'), hum = C.literal('hum'), reply = C.literal('reply'), say = C.literal('say')
  let book = C.literal('book').executes(shown((s, p, run) => dstBook(s, p, run, -1)))
  Object.keys(DST_MESSAGES).forEach(id => {
    go = go.then(C.literal(id).executes(later((s, p) => dstGo(s, p, id, false))))
    test = test.then(C.literal(id).executes(later((s, p) => dstGo(s, p, id, true))))
  })
  Object.keys(DST_HABITS).forEach(h => { turn = turn.then(C.literal(h).executes(later((s, p) => dstTurn(s, p, h)))) })
  DST_SIGNS.forEach((sign, h) => {
    hum = hum.then(C.literal(String(h + 1)).executes(later((s, p) => dstHum(s, p, h))))
    reply = reply.then(C.literal(String(h + 1)).executes(later((s, p) => dstCompose(s, p, h))))
  })
  DST.fields.forEach((f, i) => {
    let word = C.literal(f)
    DST_SIGNS.forEach((sign, v) => { word = word.then(C.literal(String(v + 1)).executes(later((s, p) => dstTell(s, p, i, v)))) })
    say = say.then(word)
    book = book.then(C.literal(f).executes(shown((s, p, run) => dstBook(s, p, run, i < run.said.length ? i : -1))))
  })
  e.register(C.literal('dune_distrans').executes(later(dstShow))
    .then(C.literal('show').executes(later(dstShow)))
    .then(go).then(test).then(turn).then(hum).then(reply).then(say).then(book)
    .then(C.literal('hear').executes(later((s, p) => dstHear(s, p, false))))
    .then(C.literal('ladder').executes(later((s, p) => dstHear(s, p, true))))
    .then(C.literal('eyes').executes(later(dstEyes)))
    .then(C.literal('sheet').executes(shown(dstSheet)))
    .then(C.literal('bench').executes(shown(dstBench)))
    .then(C.literal('erase').executes(later(dstErase)))
    .then(C.literal('read').executes(later(dstRead)))
    .then(C.literal('undo').executes(later((s, p) => dstCompose(s, p, -1))))
    .then(C.literal('send').executes(later(dstSend)))
    .then(C.literal('release').executes(later(dstRelease)))
    .then(C.literal('drop').executes(later((s, p) => dstDrop(s, p, false))).then(C.literal('sure').executes(later((s, p) => dstDrop(s, p, true)))))
    .then(C.literal('skip').requires(op).executes(later(dstSkip)))
    .then(C.literal('answer').requires(op).executes(later(dstAnswer)))
    // for the tests: every message stops and all may be paid again
    .then(C.literal('reset').requires(op).executes(later((s, p) => {
      let st = dstLoad(s)
      st.runs.slice().forEach(run => dstGone(run))
      st.runs = []
      st.done = {}
      st.history = []
      dstSave(s)
      p.tell(TR('dst.reset').color('gray'))
    }))))
})
