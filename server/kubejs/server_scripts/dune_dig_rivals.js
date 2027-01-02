// Rivals at a dig: once for each open file (Arrakis or another world), after some minutes of work, a band comes for
// the finds. Three answers: fight them, hand them a false find (a brick and clay, aged with a brush), or share with
// solari. No answer: they help themselves, and a sale then pays half. Nothing blocks the file.
// Their men are only a view: the count saved is the truth (as in dune_field.js), so a restart or an unloaded chunk
// never doubles them. Tested by tools/test_dig_worlds.js.

const DGR_KEY = 'dune_dig_rivals'
const DGR_SESSION = 'dgr_' + Math.floor(Math.random() * 1e9)
const DGR_WORK = 2400          // ticks of work on the file before they come
const DGR_PARLEY = 1800        // ticks to answer
const DGR_FAR = 2400           // ticks with nobody near before they leave with their share
const DGR_DIST = 20            // where they stand from the site: a soldier sees 28 blocks
const DGR_SIGHT = 28
const DGR_KEEP = 40            // files remembered
const dgrScale = n => Math.round(2 * digScale(n))
let dgrData = null, dgrServer = null
function dgrLoad(s) {
  if (dgrData == null || dgrServer !== s) {
    try { dgrData = JSON.parse(String(longLoad(s.persistentData, DGR_KEY)) || '{}') } catch (err) { dgrData = {} }
    dgrServer = s
    if (!dgrData.work) dgrData.work = {}
    if (!dgrData.seen) dgrData.seen = {}
    if (!dgrData.cut) dgrData.cut = {}
  }
  return dgrData
}
// only the latest files are remembered: the keys of old ones are never asked again
function dgrSave(s) {
  ;['work', 'seen', 'cut'].forEach(part => {
    const keys = Object.keys(dgrData[part])
    keys.slice(0, Math.max(0, keys.length - DGR_KEEP)).forEach(k => { delete dgrData[part][k] })
  })
  longSave(s.persistentData, DGR_KEY, JSON.stringify(dgrData))
}

// the open files that have a site: key, where, who. work: the team is digging, the time counts
function dgrFiles(s) {
  const out = [], dig = digLoad(s), run = dig.run
  if (digLive(dig) && dig.site && (dig.site.base !== undefined || run.phase == 'dig'))
    out.push({ key: 'a:' + run.site + ':' + dig.site.x + ':' + dig.site.z, dim: 'dune:arrakis', x: dig.site.x, z: dig.site.z, who: run.who, n: run.n,
      work: run.phase == 'dig' || run.phase == 'field' })
  const far = typeof dgwLoad == 'function' ? dgwLoad(s) : null
  if (far && dgwLive(far) && far.run.site)
    out.push({ key: 'w:' + far.run.n, dim: DGW_WORLDS[far.run.planet].dim, x: far.run.site.x, z: far.run.site.z, who: far.run.who, n: far.run.players,
      work: far.run.phase == 'puzzle' })
  return out
}
const dgrNear = (s, f, far) => s.players.filter(p => String(p.level.dimension) === f.dim && Math.hypot(p.x - f.x, p.z - f.z) <= far)
function dgrTell(s, f, text) { s.players.forEach(p => { if (f.who.indexOf(String(p.username)) >= 0) p.tell(text) }) }
const dgrFile = s => { const cur = dgrLoad(s).cur; return cur ? dgrFiles(s).filter(f => f.key == cur.key)[0] : null }

function dgrArrive(s, f) {
  const data = dgrLoad(s)
  data.seen[f.key] = 1
  if (s.getWorldData().getDifficulty().getId() == 0) { dgrSave(s); return }
  const count = dgrScale(f.n)
  data.cur = { key: f.key, left: count, total: count, mode: 'parley', t: 0, away: 0, stay: 0, dim: f.dim }
  dgrSave(s)
  dgrTell(s, f, TR('dgw.rival.come', count).color('red'))
  dgrAsk(s, f)
}
function dgrAsk(s, f) {
  dgrNear(s, f, 64).forEach(p => {
    ;[['fight', 'red'], ['decoy', 'aqua'], ['share', 'yellow']].forEach(c => dvTellraw(s, p, [dvButton('dgw.rival.' + c[0], c[1], '/dune_dig_rivals ' + c[0])]))
  })
  dgrTell(s, f, TR('dgw.rival.how', dgrShare(f.n)).color('gray'))
}
const dgrShare = n => Math.round(30 * digScale(n))
// the band is over: how is told to the team, its men leave at the next look
function dgrEnd(s, f, how, taken) {
  const data = dgrLoad(s), cur = data.cur
  if (!cur) return
  if (taken) data.cut[cur.key] = 1
  data.last = how
  delete data.cur
  dgrSave(s)
  if (f) dgrTell(s, f, TR('dgw.rival.end.' + how).color(taken ? 'red' : 'green'))
  dgrSweep(s)
}
function dgrAnswer(s, p, what) {
  const data = dgrLoad(s), cur = data.cur, f = dgrFile(s)
  if (!cur || !f) { p.tell(TR('dgw.rival.none').color('gray')); return }
  if (String(p.level.dimension) !== f.dim || Math.hypot(p.x - f.x, p.z - f.z) > 64) { p.tell(TR('dgw.rival.far').color('gray')); return }
  if (cur.mode != 'parley') { p.tell(TR('dgw.rival.too_late').color('gray')); return }
  if (what == 'fight') {
    cur.mode = 'fight'
    dgrSave(s)
    dgrTell(s, f, TR('dgw.rival.fighting').color('red'))
    return
  }
  if (what == 'decoy') {
    // the band before swallowed a false find: word went round
    if (data.last == 'decoy') { p.tell(TR('dgw.rival.known').color('gray')); return }
    if (dvCount(p, 'minecraft:brick') < 1 || dvCount(p, 'minecraft:clay_ball') < 1 || dvCount(p, 'minecraft:brush') < 1) { p.tell(TR('dgw.rival.need_decoy').color('gray')); return }
    dvTake(p, 'minecraft:brick', 1)
    dvTake(p, 'minecraft:clay_ball', 1)
    dgrEnd(s, f, 'decoy', false)
    return
  }
  const price = dgrShare(f.n)
  if (dvCount(p, 'dune:solari') < price) { p.tell(TR('dgw.rival.need_solari', price).color('gray')); return }
  dvTake(p, 'dune:solari', price, 'dig_rivals')
  addRep(p, 2, 'dig_share', 'smugglers')
  dgrEnd(s, f, 'share', false)
}
// half of a sale when they helped themselves, or when they are still waiting at the moment of the sale
function dgrCut(s, key, choice, reward) {
  const data = dgrLoad(s), waiting = !!data.cur && data.cur.key == key
  if (waiting) dgrEnd(s, dgrFile(s), 'took', true)
  if (!data.cut[key] || choice != 'sell' || !reward) return reward
  delete data.cut[key]
  dgrSave(s)
  return { rep: reward.rep, solari: Math.floor((reward.solari || 0) / 2), plan: reward.plan, lead: reward.lead, fake: reward.fake }
}

// ---------- their men ----------
// the place of the man number i, on the ground as it is there
function dgrPlace(s, f, i) {
  const a = i * Math.PI * 2 / 10, x = Math.floor(f.x + Math.cos(a) * DGR_DIST), z = Math.floor(f.z + Math.sin(a) * DGR_DIST)
  return { x: x + 0.5, y: Number(s.getLevel(f.dim).getHeight($Hauteur.MOTION_BLOCKING_NO_LEAVES, x, z)), z: z + 0.5 }
}
function dgrBody(s, f, i, mode) {
  const at = dgrPlace(s, f, i), x = at.x, y = at.y, z = at.z
  s.runCommandSilent(`execute in ${f.dim} run summon minecolonies:camppirate ${x} ${y} ${z} {CustomName:'{"translate":"dune.dgw.rival.name","insertion":"dune:contrebande/knight"}',CustomNameVisible:1b,Tags:["dgr_rival","${DGR_SESSION}"],NoAI:${mode == 'fight' ? 0 : 1}b,PersistenceRequired:1b,DeathLootTable:"minecraft:empty",HandItems:[{id:"dune:lame_contrebande",count:1},{}],HandDropChances:[0f,0f],Health:20f,attributes:[{id:"minecraft:generic.max_health",base:20d},{id:"minecolonies:mc_mob_damage",base:3d}]}`)
}
function dgrMen(s, dim) {
  const lvl = s.getLevel(dim), out = []
  if (lvl) lvl.getEntities().forEach(en => { if (en.getTags().contains('dgr_rival') && en.isAlive()) out.push(en) })
  return out
}
// men of no band (another run of the server, a band that is over) leave as soon as they are seen
function dgrSweep(s) {
  const data = dgrLoad(s), dims = []
  s.players.forEach(p => { const d = String(p.level.dimension); if (dims.indexOf(d) < 0) dims.push(d) })
  dims.forEach(dim => dgrMen(s, dim).forEach(en => {
    if (!data.cur || data.cur.dim !== dim || !en.getTags().contains(DGR_SESSION)) en.discard()
  }))
}
function dgrWatch(s, f) {
  const data = dgrLoad(s), cur = data.cur, near = dgrNear(s, f, 64)
  if (!near.length) {
    cur.away += 20
    cur.stay = 0
    if (cur.away >= DGR_FAR) dgrEnd(s, f, 'took', true)
    else dgrSave(s)
    return
  }
  cur.away = 0
  // entities load a little after their chunk: nobody is called again before the team has been near for a while
  cur.stay = dgrNear(s, f, 40).length ? cur.stay + 20 : 0
  let men = dgrMen(s, f.dim).filter(en => en.getTags().contains(DGR_SESSION) === true)
  men.slice(cur.left).forEach(en => en.discard())
  men = men.slice(0, cur.left)
  if (cur.stay >= 40) for (let i = men.length; i < cur.left; i++) dgrBody(s, f, i, cur.mode)
  men.forEach((en, i) => {
    if (cur.mode == 'fight') en.setNoAi(false)
    // struck while they talk: the talk is over
    else if (en.getHealth() < en.getMaxHealth()) {
      cur.mode = 'fight'
      dgrTell(s, f, TR('dgw.rival.fighting').color('red'))
    }
    if (Math.hypot(en.x - f.x, en.z - f.z) > DGR_SIGHT) {
      let at = dgrPlace(s, f, i)
      en.teleportTo(at.x, at.y, at.z)
    }
  })
  if (cur.mode == 'parley') {
    cur.t += 20
    if (cur.t >= DGR_PARLEY) { dgrEnd(s, f, 'took', true); return }
  }
  dgrSave(s)
}
function dgrTick(s) {
  if (s.tickCount % 20 != 11) return
  const data = dgrLoad(s), files = dgrFiles(s)
  if (data.cur) {
    let f = files.filter(q => q.key == data.cur.key)[0]
    if (f) dgrWatch(s, f)
    else dgrEnd(s, null, 'gone', false)
  } else {
    let due = files.filter(f => f.work && !data.seen[f.key] && dgrNear(s, f, 64).length > 0)
    due.forEach(f => { data.work[f.key] = (data.work[f.key] || 0) + 20 })
    let first = due.filter(f => data.work[f.key] >= DGR_WORK)[0]
    if (first) { delete data.work[first.key]; dgrArrive(s, first) }
    else if (due.length) dgrSave(s)
  }
  if (s.tickCount % 100 == 31) dgrSweep(s)
}
function dgrDeath(s, en) {
  const data = dgrLoad(s), cur = data.cur
  if (!cur || !en.getTags().contains('dgr_rival') || !en.getTags().contains(DGR_SESSION)) return
  cur.left--
  if (cur.mode != 'fight') cur.mode = 'fight'
  if (cur.left > 0) { dgrSave(s); return }
  const f = dgrFile(s)
  dgrEnd(s, f, 'beaten', false)
  if (f) {
    digOwe(s, f.who, { rep: {}, solari: dgrShare(f.n) }, 'dig_share')
    digHand(s, f.who)
  }
}

ServerEvents.tick(e => dgrTick(e.server))
EntityEvents.death(e => dgrDeath(e.server, e.entity))
ServerEvents.commandRegistry(e => {
  let C = e.commands
  let later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  let op = x => x.hasPermission(2)
  let come = later((s, p) => {
    const data = dgrLoad(s), f = dgrFiles(s)[0]
    if (!f || data.cur) { p.tell('No open file with a site, or a band is already there.'); return }
    dgrArrive(s, f)
  })
  e.register(C.literal('dune_dig_rivals')
    .then(C.literal('fight').executes(later((s, p) => dgrAnswer(s, p, 'fight'))))
    .then(C.literal('decoy').executes(later((s, p) => dgrAnswer(s, p, 'decoy'))))
    .then(C.literal('share').executes(later((s, p) => dgrAnswer(s, p, 'share'))))
    .then(C.literal('come').requires(op).executes(come)))
})
