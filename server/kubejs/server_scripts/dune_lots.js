// The register of the lots in the game: opens each lot once, when the group is there (rules and table: dune_lots_engine.js).
// The switch of a lot stays where it always was, and its old command still works. What an operator closed stays closed,
// what is open stays open, also in a world of before the register.
//   /dune_lots                    op: every lot, by wave
//   /dune_lots open <lot|wave>    op: now, whatever the group has done
//   /dune_lots close <lot|wave>   op: until an operator says otherwise
//   /dune_lots auto <lot|wave>    op: give the choice back to the register
// This file is read before its engine: no rule may be used outside a function.
const LOTS_KEY = 'dune_lots'
const lotsMem = { warned: {} }
const lotsGet = s => lotsRead(s.persistentData.getString(LOTS_KEY))
const lotsPut = (s, st) => s.persistentData.putString(LOTS_KEY, JSON.stringify(st))

// The switches that do more than write their key: documents kept in memory, or something to put away when it closes.
// The second argument stands for the operator the switch answers to
const LOTS_SWITCH = {
  appuis: (s, q, on) => apuSwitch(s, q, on), belt: (s, q, on) => bltSwitch(s, q, on), blade: (s, q, on) => bladeSwitch(s, q, on), buriedrig: (s, q, on) => brgSwitch(s, q, on),
  case: (s, q, on) => cseSwitch(s, q, on), createlife: (s, q, on) => clSwitch(s, q, on), freight: (s, q, on) => cldSwitch(s, q, on),
  giedi: (s, q, on) => gdiSwitch(s, q, on), industry: (s, q, on) => indSwitch(s, q, on), ixian: (s, q, on) => ixnSwitch(s, q, on),
  lostsietch: (s, q, on) => lsiSwitch(s, q, on), missionaria: (s, q, on) => mprSwitch(s, q, on), network: (s, q, on) => netSwitch(s, q, on),
  rockline: (s, q, on) => rlSwitch(s, q, on), salusa: (s, q, on) => slsSwitch(s, q, on), salusafolk: (s, q, on) => slhSwitch(s, q, on),
  sea: (s, q, on) => seaSwitch(s, q, on), sietchfarm: (s, q, on) => sfSwitch(s, q, on), fall: (s, q, on) => fallSwitch(s, q, on),
  rakis: (s, q, on) => rakisSwitch(s, q, on), rally: (s, q, on) => rlySwitch(s, q, on), intrigue: (s, q, on) => itgSwitch(s, q, on), teller: (s, q, on) => tlrSwitch(s, q, on), trail: (s, q, on) => trlOps(s, q, on ? 'on' : 'off'), line: (s, q, on) => lneSwitch(s, q, on),
  supply: (s, q, on) => supSwitch(s, q, on), chz: (s, q, on) => chzGate(s, q, on), flm: (s, q, on) => flmSet(s, on),
  silo: (s, q, on) => siloSwitch(s, q, on),
  handarms: (s, q, on) => hnaSet(s, on), spicerun: (s, q, on) => { sprOp(s, on ? 'on' : 'off') },
  emperor: (s, q, on) => { s.persistentData.putInt('emp_open', on ? 1 : 0); s.persistentData.putInt('emp_used', 1) },
  dfive: (s, q, on) => { const x = d5xRead(s); x.open = on; d5xWrite(s, x) },
  evening: (s, q, on) => { const x = d5xRead(s); x.evenings = on; if (!on) x.evening = null; d5xWrite(s, x) }
}
// These tell the whole server when they open: the register has its own word, so only their way to close is used
const LOTS_CLOSE = {
  front: s => frontSwitch(s, false), ambush: s => ambSwitch(s, false), campaign: s => cmpSwitch(s, false),
  plan_orders: s => pordSwitch(s, false), trains: s => trnSwitch(s, 'off')
}
const LOTS_OPEN = { front: s => frontSwitch(s, true) }

// true open, false closed by somebody, null never touched
function lotsSaid(s, lot) {
  const d = s.persistentData
  if (lot.doc) {
    let raw = String(longLoad(d, lot.doc) || '')
    if (!raw) return null
    let v = JSON.parse(raw.replace(/:NaN\b/g, ':0'))[lot.f]
    return v === undefined || v === null ? null : v == true
  }
  if (lot.t == 'not') return !d.getBoolean(lot.key)
  if (!d.contains(lot.key)) return null
  if (lot.t == 'i') return Number(d.getInt(lot.key)) == 1
  if (lot.t == 's') return String(d.getString(lot.key)) == '1'
  return d.getBoolean(lot.key) == true
}
function lotsSet(s, lot, on) {
  const mute = { tell: () => {} }
  if (LOTS_SWITCH[lot.id]) { LOTS_SWITCH[lot.id](s, mute, on); return }
  if (!on && LOTS_CLOSE[lot.id]) { LOTS_CLOSE[lot.id](s); return }
  if (on && LOTS_OPEN[lot.id]) { LOTS_OPEN[lot.id](s); return }
  if (lot.t == 'i') s.persistentData.putInt(lot.key, on ? 1 : 0)
  else if (lot.t == 's') s.persistentData.putString(lot.key, on ? '1' : '0')
  else s.persistentData.putBoolean(lot.key, on)
}
// One lot that cannot be read or opened never holds the others back
function lotsTry(lot, fn, other) {
  try { return fn() } catch (err) {
    if (!lotsMem.warned[lot.id]) { lotsMem.warned[lot.id] = true; console.error('[dune] the lot ' + lot.id + ' could not be read or opened: ' + err) }
    return other
  }
}

// What the group has done: the best of those online. Each question is asked once a look, and only when a lot waits for it
function lotsFacts(s) {
  const all = joueurs(s), known = {}
  const best = fn => all.reduce((n, p) => Math.max(n, Number(fn(p)) || 0), 0)
  const ask = {
    oath: () => best(p => getFaction(p) ? 1 : 0),
    travel: () => best(p => dvTravelOpen(p) ? 1 : 0),
    colony: () => frontColonies(s).some(q => !q.post && q.owner) ? 1 : 0,
    mission: () => Object.keys(opsLoad(s).done).length,
    era: () => eraLoad(s).era
  }
  return name => {
    if (known[name] === undefined) known[name] = Number(ask[name]()) || 0
    return known[name]
  }
}
function lotsTick(s) {
  if (!joueurs(s).length) return
  const st = lotsGet(s), before = JSON.stringify(st), has = lotsFacts(s)
  lotsLook(st, lot => lotsMem.warned[lot.id] ? undefined : lotsTry(lot, () => lotsSaid(s, lot)), name => lotsTry({ id: 'fact ' + name }, () => has(name), 0)).forEach(lot => {
    // not opened: no word, and it is tried again at the next start
    if (!lotsTry(lot, () => { lotsSet(s, lot, true); return true }, false)) return
    st.did[lot.id] = 1
    console.info('[dune] the lot ' + lot.id + ' opens')
    if (lot.says) s.tell(TR('lots.news.' + lot.says).color('gold'))
  })
  if (JSON.stringify(st) != before) lotsPut(s, st)
}
// for the old commands whose document cannot tell a closed lot from one nobody touched (dune_d5x.js)
function lotsSay(s, id) {
  const st = lotsGet(s)
  lotsChose(st, id)
  lotsPut(s, st)
}
ServerEvents.tick(e => { if (e.server.getTickCount() % (LOTS_LOOK * 20) == 613) lotsTick(e.server) })

// ---------- the operator ----------
// plain English: the console and RCON cannot read a language key
function lotsList(s) {
  const st = lotsGet(s), out = []
  const waves = LOTS.map(l => l.wave).filter((w, i, all) => all.indexOf(w) == i)
  waves.forEach(w => {
    out.push(w ? 'Wave ' + w + ' (waits for its trial)' : 'Open by themselves, when the group is there')
    lotsPick(w).forEach(lot => {
      const now = lotsTry(lot, () => lotsSaid(s, lot), null)
      const when = Object.keys(lot.when || {}).map(k => k + ' ' + lot.when[k]).join(', ')
      const how = now === true ? 'open' : now === false && !lot.soft && !st.free[lot.id] || st.did[lot.id] ? 'closed by an operator' : lot.open ? 'waits: ' + when : 'closed'
      out.push('  ' + lot.id + ': ' + how + '  (/' + lot.cmd + ')')
    })
  })
  return out
}
function lotsOrder(s, what, how) {
  const list = lotsPick(what)
  if (!list.length) return ['No such lot or wave: ' + what]
  return list.map(lot => {
    const done = lotsTry(lot, () => {
      if (how == 'auto') {
        let st = lotsGet(s)
        if (lotsSaid(s, lot) !== true) lotsFree(st, lot.id)
        lotsPut(s, st)
        return true
      }
      if (lotsSaid(s, lot) !== (how == 'open')) lotsSet(s, lot, how == 'open')
      lotsSay(s, lot.id)
      return true
    }, false)
    return lot.id + ': ' + (done ? how == 'auto' ? 'the register decides again' : how == 'open' ? 'open' : 'closed' : 'FAILED, see the log')
  })
}
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  // the work runs a tick later: inside a command, the commands it sends are delayed
  const run = fn => c => {
    const s = c.source.server, src = c.source
    s.scheduleInTicks(1, () => fn(s, c).forEach(line => src.sendSystemMessage(Text.of(line))))
    return 1
  }
  const root = C.literal('dune_lots').requires(src => src.hasPermission(2)).executes(run(s => lotsList(s)))
  Array.from(['open', 'close', 'auto']).forEach(how => root.then(C.literal(how).then(C.argument('lot', A.WORD.create(e)).executes(c => {
    const what = String(A.WORD.getResult(c, 'lot'))
    return run(s => lotsOrder(s, what, how))(c)
  }))))
  e.register(root)
})
