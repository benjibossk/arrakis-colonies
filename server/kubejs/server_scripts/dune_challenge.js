// Ritual duels for a stake, on top of dune_duel.js (ring, champions) with solari held until the end.
// - against the champion of a House or of the sietch: sneak and right-click the officer with a blade, one bout a game day;
// - between two players: sneak and right-click the other one with a blade, then Accept or Refuse in chat. It ends when a
//   fighter is down to three hearts. Leaving, dying or disconnecting forfeits; after a restart both stakes come back.
// The held stake is persistentData duel_hold: whatever happens to the script, it is paid or returned exactly once.
const BOUT = { stakes: [0, 10, 30], champ: 15, reach: 16, invite: 1200, yield: 6, out: 5, limit: 6000, grace: 60 }
const BOUT_CHAMPIONS = { fremen_naib: 'fremen', atreides_officer: 'atreides', harkonnen_officer: 'harkonnen', sardaukar_bashar: 'corrino' }
const bouts = {}     // uuid of the challenger -> { a, b, names: {uuid: name}, stake, dim, x, y, z, since, gone }
const invites = {}   // uuid of the challenged -> { from: uuid, name, stake, until }

const boutBlade = stack => /:lame_|_sword$/.test(String(stack.id))
const boutOf = p => {
  const id = String(p.uuid), key = Object.keys(bouts).find(k => bouts[k].a == id || bouts[k].b == id)
  return key ? bouts[key] : null
}
const boutPlayer = (s, id) => s.players.find(q => String(q.uuid) == id)
const boutLater = fn => c => { const p = c.source.player, s = c.source.server; s.scheduleInTicks(1, () => fn(s, p, c)); return 1 }
// Friends cannot hurt each other on a server with PvP off: it opens for the length of a duel, for the duellists only.
// The flag is saved, so that a restart or a reload in the middle of a duel closes it again.
function boutPvp(s) {
  const forced = s.persistentData.getBoolean('duel_pvp'), any = Object.keys(bouts).length > 0 || typeof gbDuel == 'function' && gbDuel()   // dune_greatbattle.js
  if (any && !forced && !s.isPvpAllowed()) { s.persistentData.putBoolean('duel_pvp', true); s.setPvpAllowed(true) }
  if (!any && forced) { s.persistentData.remove('duel_pvp'); s.setPvpAllowed(false) }
}
function boutDay(s) { return Math.floor(Number(s.overworld().time) / 24000) + 1 }

// hands the held stake back (times 1) or pays a winner (times 2); the hold is cleared first, so it happens once
function boutPay(p, times) {
  const n = p.persistentData.getInt('duel_hold')
  if (n <= 0) return 0
  p.persistentData.putInt('duel_hold', 0)
  p.give(Item.of('dune:solari', n * times))
  ledNote(p, 'xfer.challenge', n * times)
  return n * times
}
function boutHold(p, n) {
  if (n <= 0) return
  p.persistentData.putInt('duel_hold', n)
  dvTake(p, 'dune:solari', n, 'xfer.challenge')
}

// ---------- champions ----------
function boutChampion(s, p, who) {
  const house = BOUT_CHAMPIONS[who]
  if (!house) return
  const no = (key, a) => p.tell(TR(key, a).color('red'))
  if (!smugNear(p, who)) return no('bout.far')
  if (duelOf(p) || boutOf(p) || p.persistentData.getInt('duel_hold') > 0) return no('bout.busy')
  if (p.persistentData.getInt('champ_day') == boutDay(s)) return no('bout.done')
  if (dvCount(p, 'dune:solari') < BOUT.champ) return no('bout.poor', String(BOUT.champ))
  boutHold(p, BOUT.champ)
  const ok = duelStart(s, p, 'champ_' + house, (sv, q) => {
    q.persistentData.putInt('champ_day', boutDay(sv))
    const got = boutPay(q, 2)
    q.tell(TR('bout.champ_won', String(got)).color('gold'))
    addRep(q, 1, 'duel', house)
  })
  if (!ok) { boutPay(p, 1); return }
  p.persistentData.putInt('champ_day', boutDay(s))
  // lost by death or by leaving the field; an interrupted bout leaves the hold, returned at the next login
  duels[String(p.uuid)].end = (q, why) => { if (why == 'dead' || why == 'left') q.persistentData.putInt('duel_hold', 0) }
}

function boutOffer(p, who) {
  p.tell(TR('bout.champ_ask', String(BOUT.champ)).color('gold'))
  dvTellraw(p.server, p, [dvButton('bout.button_champ', 'gold', '/dune_duel champion ' + who, String(BOUT.champ))])
}

// ---------- between two players ----------
function boutChallenge(s, p, name, stake) {
  const q = playerNamed(s, name)
  const no = key => p.tell(TR(key).color('red'))
  if (!q || String(q.uuid) == String(p.uuid) || BOUT.stakes.indexOf(stake) < 0) return no('bout.nobody')
  if (boutApart(p, q)) return no('bout.apart')
  if (duelOf(p) || boutOf(p) || duelOf(q) || boutOf(q)) return no('bout.busy')
  if (dvCount(p, 'dune:solari') < stake) return p.tell(TR('bout.poor', String(stake)).color('red'))
  invites[String(q.uuid)] = { from: String(p.uuid), stake: stake, until: s.tickCount + BOUT.invite }
  p.tell(TR('bout.sent', String(q.username)).color('gray'))
  q.tell(TR('bout.invited', String(p.username), String(stake)).color('gold'))
  dvTellraw(s, q, [dvButton('bout.button_accept', 'green', '/dune_duel accept'), dvButton('bout.button_refuse', 'red', '/dune_duel refuse')])
}
function boutApart(p, q) {
  const dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z
  return String(p.level.dimension) != String(q.level.dimension) || dx * dx + dy * dy + dz * dz > BOUT.reach * BOUT.reach
}
function boutAnswer(s, q, yes) {
  const id = String(q.uuid), inv = invites[id]
  delete invites[id]
  if (!inv || s.tickCount > inv.until) return q.tell(TR('bout.expired').color('gray'))
  const p = boutPlayer(s, inv.from)
  if (!p) return q.tell(TR('bout.expired').color('gray'))
  if (!yes) return p.tell(TR('bout.refused', String(q.username)).color('gray'))
  const both = key => { p.tell(TR(key).color('red')); q.tell(TR(key).color('red')) }
  if (boutApart(p, q) || !p.isAlive() || !q.isAlive() || p.isPassenger() || q.isPassenger()) return both('bout.apart')
  if (duelOf(p) || boutOf(p) || duelOf(q) || boutOf(q)) return both('bout.busy')
  if (p.getHealth() <= BOUT.yield || q.getHealth() <= BOUT.yield) return both('bout.hurt')
  if (BOUCLIER.isOn(p) || BOUCLIER.isOn(q)) return both('duel.shield_off')
  if ([p, q].some(x => x.persistentData.getInt('duel_hold') > 0 || dvCount(x, 'dune:solari') < inv.stake)) return both('bout.short')
  const names = {}
  names[inv.from] = String(p.username)
  names[id] = String(q.username)
  bouts[inv.from] = { a: inv.from, b: id, names: names, stake: inv.stake, dim: String(p.level.dimension),
    x: (p.x + q.x) / 2, y: p.y, z: (p.z + q.z) / 2, since: s.tickCount, gone: '' }
  ;[p, q].forEach(x => {
    boutHold(x, inv.stake)
    x.tell(TR('bout.start', String(inv.stake * 2)).color('gold'))
    soundAt(x.level, x.x, x.y, x.z, 'minecraft:item.trident.return', 'hostile', 1, 0.6)
  })
}

// winner '' is a draw: each gets the stake back
function boutEnd(s, b, winner) {
  if (bouts[b.a] !== b) return
  delete bouts[b.a]
  ;[b.a, b.b].forEach(id => {
    let p = boutPlayer(s, id)
    if (winner == '') {
      if (p) { boutPay(p, 1); p.tell(TR('bout.draw').color('gray')) }
      return
    }
    if (id == winner) {
      if (p) p.tell(TR('bout.won', String(boutPay(p, 2))).color('gold'))
      return
    }
    if (p) {
      p.persistentData.putInt('duel_hold', 0)
      p.potionEffects.add('minecraft:resistance', 100, 4, false, false)
      p.tell(TR('duel.lost').color('red'))
    } else if (b.stake > 0) s.persistentData.putBoolean('duel_lost_' + id, true)   // forfeited while away
  })
}

ServerEvents.tick(e => {
  const s = e.server, t = s.tickCount
  if (t % 5 != 3) return
  boutPvp(s)
  Object.keys(bouts).forEach(k => {
    let b = bouts[k]
    if (b.gone) return
    let p = boutPlayer(s, b.a), q = boutPlayer(s, b.b)
    if (!p || !q) return
    let lost = [p, q].filter(x => !x.isAlive() || x.getHealth() <= BOUT.yield || String(x.level.dimension) != b.dim ||
      Math.sqrt((x.x - b.x) * (x.x - b.x) + (x.z - b.z) * (x.z - b.z)) > DUEL_RING + BOUT.out)
    if (lost.length == 2) return boutEnd(s, b, '')
    if (lost.length == 1) return boutEnd(s, b, String(lost[0].uuid) == b.a ? b.b : b.a)
    if (t - b.since > BOUT.limit) return boutEnd(s, b, '')
    ;[p, q].forEach(x => {
      if (Math.sqrt((x.x - b.x) * (x.x - b.x) + (x.z - b.z) * (x.z - b.z)) > DUEL_RING) x.setStatusMessage(TR('duel.ring').color('red'))
    })
    if (t % 20 == 3) duelRing(s, b)
  })
})

// A duellist strikes and is struck only by the other one, with a blade, both without shields
EntityEvents.beforeHurt(e => {
  const v = e.entity, foe = e.source.actual
  if (!foe) return
  const mine = v.isPlayer() ? boutOf(v) : null, his = foe.isPlayer() ? boutOf(foe) : null
  if (!mine && !his) {
    if (v.isPlayer() && foe.isPlayer() && v != foe && v.server.persistentData.getBoolean('duel_pvp') && !(typeof gbMayDuel == 'function' && gbMayDuel(foe, v))) e.cancel()
    return
  }
  if (mine !== his || shieldIsShot(e.source)) return e.cancel()
  if (BOUCLIER.isOn(foe) || BOUCLIER.isOn(v)) { foe.setStatusMessage(TR('duel.shield_off').color('red')); e.cancel() }
})

PlayerEvents.loggedOut(e => {
  const s = e.server, id = String(e.player.uuid), b = boutOf(e.player)
  delete invites[id]
  if (!b || b.gone) return
  b.gone = id
  // a server that stops never runs this: both holds then come back at the next login
  s.scheduleInTicks(BOUT.grace, () => {
    const other = b.a == id ? b.b : b.a
    boutEnd(s, b, boutPlayer(s, other) ? other : '')
  })
})

PlayerEvents.loggedIn(e => {
  const p = e.player, s = e.server, id = String(p.uuid)
  if (boutOf(p) || duelOf(p)) return
  if (s.persistentData.getBoolean('duel_lost_' + id)) {
    s.persistentData.remove('duel_lost_' + id)
    p.persistentData.putInt('duel_hold', 0)
  }
  const back = boutPay(p, 1)
  if (back > 0) p.tell(TR('bout.returned', String(back)).color('gold'))
})

// The champions are the officers of the Houses and the naib: sneaking with a blade challenges them, a plain visit only says so
ItemEvents.entityInteracted(e => {
  const p = e.player, t = e.target
  if (!p || !e.server || String(e.hand) !== 'MAIN_HAND' || !boutBlade(p.mainHandItem)) return
  if (t.isPlayer()) {
    if (!p.isCrouching() || boutOf(p) || duelOf(p)) return
    p.tell(TR('bout.pick', String(t.username)).color('gold'))
    dvTellraw(e.server, p, BOUT.stakes.map(n => dvButton('bout.button_stake', 'gold', `/dune_duel challenge ${t.username} ${n}`, String(n))))
    return
  }
  if (String(t.type) !== 'easy_npc:humanoid') return
  const who = Object.keys(BOUT_CHAMPIONS).find(w => t.tags.contains('dune_npc_' + w))
  if (!who) return
  if (p.isCrouching()) { boutOffer(p, who); return e.cancel() }
  const day = boutDay(e.server)
  if (p.persistentData.getInt('champ_told') == day || p.persistentData.getInt('champ_day') == day) return
  p.persistentData.putInt('champ_told', day)
  p.tell(TR('bout.hint').color('gray'))
})

ServerEvents.commandRegistry(e => {
  const C = e.commands, A = e.arguments
  const cmd = C.literal('dune_duel')
  cmd.then(C.literal('champion').then(C.argument('who', A.STRING.create(e))
    .executes(boutLater((s, p, c) => boutChampion(s, p, String(A.STRING.getResult(c, 'who')))))))
  cmd.then(C.literal('challenge').then(C.argument('name', A.STRING.create(e)).then(C.argument('stake', A.INTEGER.create(e))
    .executes(boutLater((s, p, c) => boutChallenge(s, p, String(A.STRING.getResult(c, 'name')), A.INTEGER.getResult(c, 'stake')))))))
  cmd.then(C.literal('accept').executes(boutLater((s, p) => boutAnswer(s, p, true))))
  cmd.then(C.literal('refuse').executes(boutLater((s, p) => boutAnswer(s, p, false))))
  e.register(cmd)
})
