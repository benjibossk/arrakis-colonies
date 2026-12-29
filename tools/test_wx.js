// The missions "wx_" (dune_story_s*.js, dune_written_pages.js) on the false world of test_story.js: node tools/test_wx.js
// Every way is won by playing it, alone then with a second player beside; every way can be lost and then started again;
// cut in any step, nothing stays. Only the harness of test_story.js is taken from it, not its run over all missions.
const assert = require('assert'), fs = require('fs'), path = require('path')

const whole = fs.readFileSync(path.join(__dirname, 'test_story.js'), 'utf8').replace(/\r/g, '')
const cut = (text, mark) => { const i = text.indexOf(mark); assert(i >= 0, 'test_story.js changed: ' + mark); return i }
const every = 'Object.keys(X.OPS).forEach(id => Object.keys(X.OPS[id].ways).forEach(way => ways.push([id, way])))'
let body = whole.slice(0, cut(whole, '// ---------- the four kinds of dune_story_p0'))
const exported = 'OPS, OPS_PLACES, CHAPTERS,'
cut(body, exported)
body = body.replace(exported, 'opsEstimate, ' + exported)
cut(body, every)
body = body.replace(every, "Object.keys(X.OPS).filter(id => id.indexOf('wx_') == 0).forEach(id => Object.keys(X.OPS[id].ways).forEach(way => ways.push([id, way])))")

// in an ambush the second player lies down with the first: left standing, the column sees them
const lying = '  p.sneak = true\n}'
cut(body, lying)
body = body.replace(lying, '  p.sneak = true\n  g.w.players.forEach(o => { if (o !== p && o.x < 5000) { o.x = p.x + 1; o.z = p.z; o.y = p.y; o.sneak = true } })\n}')

// wx_bronso ends on a choice at a barrel (dune_written_pages.js): the written files are loaded too, and the choice is
// made as a player makes it, through wrCmd (/dune_wr)
const loads = "['dune_facing.js', 'dune_eras_engine.js', 'dune_ops_engine.js'].concat(stories, "
cut(body, loads)
body = body.replace(loads, loads + "['dune_written_engine.js', 'dune_written_pages.js', 'dune_written_acts.js'], ")
body = body.replace(exported, 'wrCmd, WR, ' + exported)
const playing = 'function play(g, p, run, until) {\n  const { X, w } = g, step = X.opsNow(run), at = run.places[step.place]'
cut(body, playing)
body = body.replace(playing, playing + "\n  if (step.kind == 'wr_pages') {\n    g.w.players.forEach(o => { o.dim = at.dim; o.x = at.x; o.z = at.z })\n    g.second(2)\n    if (until) return\n    const m = g.run().wr.marks[0]\n    p.x = m[0] + 1; p.z = m[2]\n    X.wrCmd(g.s, p, 0, 'choose', way == 'bribe' ? 'wx_publish' : 'wx_lock'); g.flush()\n    return\n  }").replace("way == 'bribe'", "run.way == 'bribe'")

const own = `
assert.strictEqual(ways.length, WANT * 2, 'missions of this set: ' + ways.length / 2)
const ROLES = ['builder', 'explorer', 'fighter', 'colony']
ways.forEach(([id, way]) => {
  const steps = X.OPS[id].ways[way], name = id + '/' + way
  ROLES.forEach(r => assert(steps.some(s => s.roles.indexOf(r) >= 0), name + ': nothing for the ' + r))
  // something in every way can be lost
  assert(steps.some(s => s.limit || ['hold', 'calm', 'guard', 'judge', 'tail', 'lure', 'terms', 'posts', 'spy', 'cross', 'bout', 'course', 'chase', 'ambush', 'press', 'gale', 'survey', 'escort'].indexOf(s.kind) >= 0), name + ': nothing to lose')
  // texts in the eleven languages, and every speaker has his line
  const chapter = X.CHAPTERS.filter(c => c.parts.indexOf(id) >= 0)[0]
  assert(chapter && chapter.free, name + ': no free chapter')
  assert(steps.some(s => chapter.voices[id][s.id]), name + ': nobody speaks')
  const keys = ['op.' + id + '.name', 'op.' + id + '.about', 'op.' + id + '.won', 'op.' + id + '.way.' + way].concat(steps.map(s => 'op.' + id + '.step.' + s.id))
  Object.keys(chapter.voices[id]).forEach(step => keys.push('era.who.' + chapter.voices[id][step], 'era.line.' + id + '.' + step))
  Object.keys(chapter.voices[id]).forEach(step => assert(Object.keys(X.OPS[id].ways).some(w => X.OPS[id].ways[w].some(s => s.id == step)), id + ': voice of an unknown step ' + step))
  if (steps.some(s => s.kind == 'terms')) keys.push('m7.side.' + id + '.a', 'm7.side.' + id + '.b')
  if (steps.some(s => s.kind == 'bout')) keys.push('m8.champion.' + id)
  Object.keys(X.OPS[id].choices || {}).forEach(f => keys.push('wr.choice.' + f, 'wr.chosen.' + f, 'wr.after.' + f))
  if (X.OPS[id].choices) keys.push('wr.rule.wr_pages', 'wr.station.wr_pages.0', 'wr.pages.lines')
  if (X.OPS[id].choices) assert.strictEqual(X.WR.wr_pages.view(X.WR.wr_pages.init(), 0).buttons.map(b => b[3]).join(), Object.keys(X.OPS[id].choices).join(), id + ': buttons and choices of the war differ')
  const dir = path.join(kube, 'assets', 'dune', 'lang')
  fs.readdirSync(dir).forEach(file => {
    const table = read(path.join(dir, file))
    keys.forEach(k => assert(table['dune.' + k], file + ' has no dune.' + k))
  })
  // the dead of the other side are never people who take no order
  assert(X.opsEstimate(id, way) >= 14 && X.opsEstimate(id, way) <= 26, name + ': ' + X.opsEstimate(id, way) + ' min')
})
// with a second player at the side of the first
ways.forEach(([id, way]) => {
  const [g, p] = begin(id, way, false), bo = g.w.players[1]
  let turns = 0
  while (g.run() && turns++ < 12) {
    const at = g.run().step
    bo.dim = p.dim; bo.x = p.x + 1; bo.z = p.z + 1
    // a second player standing in the open is seen by the man one follows: in that step they wait behind
    if (g.X.opsNow(g.run()).kind == 'tail') bo.x = 9000
    play(g, p, g.run())
    assert(!g.run() || g.run().step == at + 1, id + '/' + way + ' with two, stuck at step ' + at)
  }
  assert(JSON.parse(g.w.saved.dune_ops_history)[0].won, id + '/' + way + ' with two: not won')
  clean(g, id + '/' + way + ' two won')
})
// lost, then taken up again from the start, and won
ways.forEach(([id, way]) => {
  const [g, p] = begin(id, way, false)
  g.X.opsOperator(g.s, p, 'fail')
  assert(!JSON.parse(g.w.saved.dune_ops_history)[0].won, id + '/' + way + ': not lost')
  clean(g, id + '/' + way + ' lost')
  goTo(p, { dim: 'dune:arrakis', x: 0, z: 0 })
  g.X.opsStartCmd(g.s, p, id, way)
  assert(g.run(), id + '/' + way + ': cannot be taken up again')
  let turns = 0
  while (g.run() && turns++ < 12) play(g, p, g.run())
  assert(JSON.parse(g.w.saved.dune_ops_history)[0].won, id + '/' + way + ': not won the second time')
})
console.log('test_wx: ' + ways.length / 2 + ' missions, every way won alone and by two, lost and retried')
ways.forEach(([id, way]) => console.log('  ' + id + '/' + way + ': ' + X.opsEstimate(id, way) + ' min'))
`
const want = Number(process.env.WX_WANT || 12)
new Function('require', '__dirname', 'WANT', body + own)(require, __dirname, want)
