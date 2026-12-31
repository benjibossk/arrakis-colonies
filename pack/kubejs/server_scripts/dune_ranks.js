// House ranks in game (rules: dune_ranks_engine.js). Opened by the lots (dune_lots_engine.js), or /dune_ranks on|off (operators).
// /dune_rank shows the card; guard, report and order are the offices, each once per day of the world.
const RNK_TROOP = { atreides: 'atreides_trooper', harkonnen: 'harkonnen_trooper', corrino: 'corrino_trooper',
  fremen: 'fremen_warrior', smugglers: 'smuggler_trooper' }

const rnkOn = s => String(s.persistentData.getString('rnk_on')) == '1'
const rnkRead = p => rnkOf(rnkState(p.persistentData.getString('rnk')), getFaction(p))
const rnkKeep = (p, st) => p.persistentData.putString('rnk', JSON.stringify(st))
const rnkDay = s => Math.floor(Number(s.overworld().time) / 24000)
const rnkEra = s => (typeof eraLoad == 'function' ? eraLoad(s).era : 1) // dune_eras.js
const rnkRep = (p, h) => (RNK[h] ? getRep(p, h) : 0)
const rnkName = (s, st) => TR('rnk.title.' + rnkTitle(st.h, st.lv, rnkEra(s)))

// raises the rank when the standing and the deeds allow it
function rnkPromote(p, st) {
  const lv = rnkLevel(st.h, rnkRep(p, st.h), st.deeds, st.lv)
  if (lv <= st.lv) return false
  st.lv = lv
  p.tell(TR('rnk.promoted', rnkName(p.server, st), TR('faction.' + st.h)).color('gold'))
  musicMoment(p, 'victory')
  return true
}
// called when an enemy camp falls (dune_camps.js), and when a battle or a siege is won: those are fought for a
// House, and only its own men are credited
function rnkDeed(p, house) {
  const st = rnkRead(p)
  if (!RNK[st.h] || (house && house != st.h)) return
  st.deeds++
  if (rnkOn(p.server)) rnkPromote(p, st)
  rnkKeep(p, st)
}

// ---------- the guard ----------
const rnkGuardTag = p => 'dg_' + String(p.uuid)
// the guards standing, by officer's tag: refreshed by the sweep, so that a blow never searches the worlds
const rnkStanding = {}
function rnkGuards(s, match) {
  const out = []
  s.getAllLevels().forEach(level => level.getEntities().forEach(en => {
    if (en.getTags().contains('dune_guard') && en.isAlive() && (!match || en.getTags().contains(match))) out.push(en)
  }))
  return out
}
function rnkSummon(s, p, st) {
  const dim = String(p.level.dimension), tag = rnkGuardTag(p)
  rnkGuards(s, tag).forEach(en => en.discard())
  for (let i = 0; i < rnkMen(st.lv); i++) {
    s.runCommandSilent(`execute in ${dim} run summon dune_creatures:${RNK_TROOP[st.h]} ${p.x + (i % 2 ? 1.5 : -1.5)} ${p.y} ${p.z + (i < 2 ? 1.5 : -1.5)} ` +
      `{Tags:["dune_guard","${tag}"],DuneSide:"ours",DuneGroup:"0",DuneOrder:"hold",PersistenceRequired:1b,DeathLootTable:"minecraft:empty",` +
      `HandDropChances:[0f,0f],ArmorDropChances:[0f,0f,0f,0f]}`)
  }
  const men = rnkGuards(s, tag), until = Number(s.overworld().time) + RNK_GUARD.minutes * 1200
  men.forEach(en => {
    en.persistentData.putString('rnk_until', String(until))
    en.frontOrder('follow', p.x, p.y, p.z, String(p.uuid))
  })
  if (men.length) {
    s.persistentData.putString('rnk_guarded', '1')
    rnkStanding[tag] = men
  }
  return men.length
}
// guards leave when their time is up, when their officer is gone, or when the ranks are closed
function rnkSweep(s) {
  const now = Number(s.overworld().time), owners = {}
  joueurs(s).forEach(p => { owners[rnkGuardTag(p)] = p })
  const mine = {}
  rnkGuards(s, null).forEach(en => {
    let tag = ''
    en.getTags().forEach(t => { if (String(t).indexOf('dg_') == 0) tag = String(t) })
    const p = owners[tag]
    if (!rnkOn(s) || !p || now >= Number(en.persistentData.getString('rnk_until') || 0) ||
        String(p.level.dimension) != String(en.level.dimension)) return en.discard()
    if (!mine[tag]) mine[tag] = []
    mine[tag].push(en)
  })
  Object.keys(rnkStanding).forEach(tag => { delete rnkStanding[tag] })
  Object.keys(mine).forEach(tag => { rnkStanding[tag] = mine[tag] })
  // nobody left: the search stops until the next guard (one asleep in an unloaded chunk is turned away below)
  if (!Object.keys(mine).length) s.persistentData.putString('rnk_guarded', '')
  Object.keys(mine).forEach(tag => followHelp(s, owners[tag], mine[tag], [])) // dune_follow.js
}
let rnkClock = 0
ServerEvents.tick(e => {
  if (++rnkClock % 20 != 0 || String(e.server.persistentData.getString('rnk_guarded')) != '1') return
  rnkSweep(e.server)
})
// a guard that comes back with its chunk after the search has stopped has no officer any more
EntityEvents.spawned(e => {
  const en = e.entity
  if (!en.getTags().contains('dune_guard')) return
  if (String(en.persistentData.getString('rnk_until')) != '' && String(e.level.server.persistentData.getString('rnk_guarded')) != '1') e.cancel()
})
// the guard takes up its officer's quarrel
EntityEvents.beforeHurt(e => {
  const a = e.source.actual, v = e.entity
  if (!a || !a.isLiving() || !v.isLiving() || !v.server) return
  const officer = a.isPlayer() ? a : v.isPlayer() ? v : null
  const foe = officer === a ? v : a
  if (!officer || foe.isPlayer() || foe.getTags().contains('dune_guard')) return
  const men = rnkStanding[rnkGuardTag(officer)]
  if (men) men.forEach(en => { if (en.isAlive() && en.canAttack(foe)) en.setTarget(foe) })
})

// ---------- report and war order ----------
function rnkReport(s, p, st) {
  const dim = String(p.level.dimension), enemies = DUNE_SIDES[st.h].enemies
  const done = campsFinis(s)
  const near = rnkNearest(getCamps(s).filter(c => c.dim == dim && done.indexOf(c.id) < 0), p.x, p.z, enemies)
  let weakened = 0
  p.level.getEntities().forEach(en => {
    if (!en.getTags().contains('dune_capitaine') || en.getTags().contains('bene_gesserit') || !en.isAlive()) return
    if (enemies.indexOf(duneCampOf(en)) < 0 || Math.hypot(en.x - p.x, en.z - p.z) > 300) return
    en.potionEffects.add('minecraft:weakness', 12000, 1)
    en.potionEffects.add('minecraft:glowing', 2400, 0)
    weakened++
  })
  if (!near.length && !weakened) return false
  p.tell(TR('rnk.report.head').color('gold'))
  near.forEach(c => p.tell(TR('rnk.report.camp', TR('faction.' + c.f), String(c.dist), TR('rnk.wind.' + c.wind)).color('gray')))
  if (weakened) p.tell(TR('rnk.report.poison', String(weakened)).color('dark_green'))
  return true
}
// by: who gave the order, when another hand carries it (dune_signet.js)
function rnkOrder(s, p, st, by) {
  const war = warGet(s), aim = war.aim[st.h]
  if (aim === undefined || rnkRaise(aim) == aim) return false
  war.aim[st.h] = rnkRaise(aim)
  warPut(s, war)
  s.tell(TR('rnk.ordered', by || p.username, rnkName(s, st), TR('faction.' + st.h)).color('gold'))
  return true
}

// ---------- the card and the commands ----------
function rnkCard(s, p) {
  if (!rnkOn(s)) return p.tell(TR('rnk.off').color('gray'))
  const st = rnkRead(p)
  if (!RNK[st.h]) return p.tell(TR('rnk.house').color('gray'))
  if (rnkPromote(p, st)) rnkKeep(p, st)
  p.tell(TR('rnk.card', TR('faction.' + st.h), rnkName(s, st)).color('gold'))
  p.tell(TR('rnk.deeds', String(st.deeds), String(rnkRep(p, st.h))).color('gray'))
  const next = rnkNext(st.h, st.lv)
  if (next) p.tell(TR('rnk.next', TR('rnk.title.' + rnkTitle(st.h, st.lv + 1, rnkEra(s))), String(next.rep), String(next.deeds)).color('gray'))
  if (st.lv < 1) return
  const buttons = RNK_OFFICES.filter((o, i) => st.lv > i).map(o => dvButton('rnk.button.' + o, 'aqua', '/dune_rank ' + o))
  const spaced = []
  buttons.forEach(b => { spaced.push(b); spaced.push(' ') })
  dvTellraw(s, p, spaced)
}
function rnkOffice(s, p, office) {
  const st = rnkRead(p)
  if (rnkOn(s) && RNK[st.h]) rnkPromote(p, st)
  const day = rnkDay(s), no = rnkRefuse(rnkOn(s), st, rnkRep(p, st.h), office, day)
  if (no) { rnkKeep(p, st); return p.tell(TR('rnk.no.' + no).color('red')) }
  const done = office == 'guard' ? rnkSummon(s, p, st) : office == 'report' ? rnkReport(s, p, st) : rnkOrder(s, p, st)
  // an office that could do nothing is not spent
  if (done) rnkSpend(st, office, day)
  rnkKeep(p, st)
  if (!done) return p.tell(TR('rnk.nothing.' + office).color('gray'))
  if (office == 'guard') p.tell(TR('rnk.guard', String(done), String(RNK_GUARD.minutes)).color('green'))
  if (office == 'guard') dvPick(s, p, [['csl.do.dismiss', '/dune_rank dismiss']], 'gray')
}
const rnkDismiss = (s, p) => {
  rnkGuards(s, rnkGuardTag(p)).forEach(en => en.discard())
  p.tell(TR('rnk.dismissed').color('gray'))
}

ServerEvents.commandRegistry(e => {
  const C = e.commands
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  let root = C.literal('dune_rank').executes(later(rnkCard)).then(C.literal('dismiss').executes(later(rnkDismiss)))
  RNK_OFFICES.forEach(o => { root = root.then(C.literal(o).executes(later((s, p) => rnkOffice(s, p, o)))) })
  e.register(root)
  const gate = value => c => {
    const s = c.source.server
    s.persistentData.putString('rnk_on', value)
    s.tell(TR(value == '1' ? 'rnk.opened' : 'rnk.closed').color('gold'))
    return 1
  }
  e.register(C.literal('dune_ranks').requires(src => src.hasPermission(2))
    .then(C.literal('on').executes(gate('1'))).then(C.literal('off').executes(gate('0'))))
})
