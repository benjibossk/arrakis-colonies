// Titles, on the game side (rules: dune_titles_engine.js; texts: dune.ttl). A lot of its own, which needs the small requests.
// Chosen at the Guild agent or at the counsellor of the colony, never by a typed command: the buttons only work there.
// The others read it next to the name: one vanilla scoreboard team for each title, with a suffix.
const TTL_DATA = 'dune_deeds', TTL_REACH = 8
const TTL_KEY = 'dune_titles_on'
const ttlOpen = s => errOpen(s) && s.persistentData.getBoolean(TTL_KEY)
const ttlMem = { greeted: {}, told: {} }
const ttlGet = p => ttlRead(p.persistentData.getString(TTL_DATA))
const ttlPut = (p, st) => p.persistentData.putString(TTL_DATA, JSON.stringify(st))
const ttlFlag = p => flag => {
  const h = getFaction(p)
  return !!h && p.persistentData.getBoolean('story_' + h + '_' + flag) == true
}
const ttlMine = (p, st) => ttlEarned(st, errGet(p).done, ttlFlag(p))   // dune_errands.js

// an exploit seen by the game: kept whether the lot is open or not, told only when it is
function ttlDeed(p, deed) {
  const st = ttlGet(p)
  if (!ttlCount(st, deed, errDayOf(p.server.overworld().time))) return
  ttlPut(p, st)
  ttlLook(p)
}
function ttlLook(p) {
  if (!ttlOpen(p.server)) return
  const st = ttlGet(p), news = ttlNews(st, ttlMine(p, st))
  if (news.length == 0) return
  ttlPut(p, st)
  news.forEach(id => p.tell(TR('ttl.earned', TR('ttl.' + id)).color('gold')))
}
// somebody who bears a title is greeted by it, now and then
function ttlGreet(p, en, always) {
  const st = ttlGet(p)
  if (!st.bear || !ttlOpen(p.server)) return
  const id = String(p.uuid), now = p.server.tickCount
  if (!always && (Math.random() > 0.3 || now - (ttlMem.greeted[id] || -9999) < 1200)) return
  ttlMem.greeted[id] = now
  p.tell(errName(en).append(Text.of(': ')).append(TR('ttl.greet.' + (1 + Math.floor(Math.random() * 3)), TR('ttl.' + st.bear)).color('white')))
}

// ---------- what the others read ----------
function ttlShow(s, p) {
  const st = ttlGet(p), now = s.getScoreboard().getPlayersTeam(p.username)
  const mine = now != null && String(now.getName()).indexOf('dune_t_') == 0
  if (now != null && !mine) {       // a team of somebody else's making is not undone for a title
    if (st.bear && !ttlMem.told[String(p.uuid)]) { ttlMem.told[String(p.uuid)] = 1; p.tell(TR('ttl.other_team').color('gray')) }
    return
  }
  if (!st.bear || !ttlOpen(s)) {
    if (mine) s.runCommandSilent(`team leave ${p.username}`)
    return
  }
  const team = 'dune_t_' + st.bear
  if (s.getScoreboard().getPlayerTeam(team) == null) {
    s.runCommandSilent(`team add ${team}`)
    s.runCommandSilent(`team modify ${team} seeFriendlyInvisibles false`)
    s.runCommandSilent(`team modify ${team} suffix ${JSON.stringify({ translate: 'dune.ttl.suffix', with: [{ translate: 'dune.ttl.' + st.bear }], color: 'gold' })}`)
  }
  s.runCommandSilent(`team join ${team} ${p.username}`)
}

// ---------- choosing ----------
// the name of the person who changes titles, '' for anybody else
const ttlWho = en => en.tags.contains('dune_csl') ? 'entity.dune.npc_counsellor'
  : String(en.type) == 'easy_npc:humanoid' && en.tags.contains('dune_npc_guild_agent') ? 'entity.dune.npc_guild_agent' : ''
const ttlNear = p => {
  let who = ''
  errAround(p.level, p.x, p.y, p.z, TTL_REACH).forEach(en => { who = who || ttlWho(en) })
  return who
}
// the line of the counsellor, page "yourself" (dune_counsel.js): their click never comes down to the listener below
const ttlAsk = (s, p) => ttlOpen(s) && ttlMine(p, ttlGet(p)).length > 0 && ttlNear(p) != ''
const ttlButton = (label, color, cmd) => ({ translate: label, color: color, clickEvent: { action: 'run_command', value: cmd } })
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || p.isCrouching() || !ttlOpen(s) || ttlWho(e.target) != 'entity.dune.npc_guild_agent') return
  if (ttlMine(p, ttlGet(p)).length == 0) return
  // after their own words, in the same window
  s.scheduleInTicks(1, () => errButtons(s, p, [ttlButton('dune.ttl.ask', 'gold', '/dune_title menu')]))
})
function ttlMenu(s, p) {
  const who = ttlNear(p)
  if (!ttlOpen(s) || !who) return
  const st = ttlGet(p), earned = ttlMine(p, st)
  if (earned.length == 0) return
  p.tell(Text.translate(who).color('gold').append(Text.of(': ')).append(TR('ttl.menu').color('white')))
  const list = earned.map(id => ttlButton('dune.ttl.' + id, id == st.bear ? 'green' : 'yellow', '/dune_title pick ' + id))
  if (st.bear) list.push(ttlButton('dune.ttl.none', 'gray', '/dune_title none'))
  errButtons(s, p, list)
}
function ttlPick(s, p, id) {
  if (!ttlOpen(s) || !ttlNear(p)) return
  const st = ttlGet(p)
  if (!ttlBear(st, id, ttlMine(p, st))) return
  ttlPut(p, st)
  ttlShow(s, p)
  p.tell(id ? TR('ttl.set', TR('ttl.' + id)).color('green') : TR('ttl.cleared').color('gray'))
}
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 200 != 113 || !ttlOpen(s)) return
  s.players.forEach(p => ttlLook(p))
})
PlayerEvents.loggedIn(e => ttlShow(e.server, e.player))
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const cmd = C.literal('dune_title')
  cmd.then(C.literal('menu').executes(later(ttlMenu)))
  cmd.then(C.literal('none').executes(later((s, p) => ttlPick(s, p, ''))))
  cmd.then(C.literal('pick').then(C.argument('id', A.WORD.create(e)).executes(c => {
    const id = String(A.WORD.getResult(c, 'id'))
    return later((s, p) => ttlPick(s, p, id))(c)
  })))
  e.register(cmd)
  const op = C.literal('dune_titles').requires(x => x.hasPermission(2))
  const flag = on => c => { ttlSwitch(c.source.server, on); c.source.sendSystemMessage(Text.of('titles: ' + (on ? 'open' : 'closed'))); return 1 }
  op.then(C.literal('open').executes(flag(true)))
  op.then(C.literal('close').executes(flag(false)))
  op.then(C.literal('status').executes(c => {
    c.source.sendSystemMessage(Text.of('titles: ' + (ttlOpen(c.source.server) ? 'open' : 'closed')))
    return 1
  }))
  e.register(op)
})
function ttlSwitch(s, on) {
  s.persistentData.putBoolean(TTL_KEY, on)
  s.players.forEach(p => ttlShow(s, p))
  if (typeof lotsSay == 'function') lotsSay(s, 'titles')   // dune_lots.js: somebody chose
}
