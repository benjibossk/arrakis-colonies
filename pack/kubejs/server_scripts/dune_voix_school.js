// The Voice is hard to learn: a Reverend Mother teaches it, one order at a time, and each order has its trial.
// It is not sold and not in the common tree. Who had it from the tree (or from the old school) keeps the five orders.
// The sisters use it too: announced, short, never deadly, held off by sneaking. That half is the lot "voice" (dune_lots_engine.js).
const VOIX_LEARN = {
  schools: true,        // true: House Bene Gesserit, or anybody of the Bene Gesserit school. false: the House only
  rest: 72000,          // ticks between two orders learned (3 game days)
  again: 24000,         // ticks after a failed trial (1 game day)
  // level of the common tree asked, calls to answer in a row, ticks to answer each call
  orders: [
    { id: 'back', level: 6, need: 3, window: 30 }, { id: 'drop', level: 9, need: 4, window: 26 }, { id: 'come', level: 12, need: 5, window: 22 },
    { id: 'stop', level: 15, need: 6, window: 18 }, { id: 'sleep', level: 18, need: 7, window: 15 }]
}
const VOIX_ALL = VOIX_LEARN.orders.map(o => o.id)
const voixTrials = {}   // uuid -> the trial under way

// ---------- what a player knows ----------
function voixKnown(p) {
  const raw = String(p.persistentData.getString('dune_voix_known') || '')
  if (raw) return raw.split(',')
  return p.tags.contains('dune_voix') ? VOIX_ALL : []
}
function voixKnows(p, id) { return voixKnown(p).indexOf(id) >= 0 }
function voixKeep(p, list) {
  p.persistentData.putString('dune_voix_known', list.join(','))
  if (!p.tags.contains('dune_voix')) p.addTag('dune_voix')   // read by the voice mod (VoixPlugin.java)
}
// The skill "The Voice" left the common tree: whoever had bought it keeps the whole Voice, also if the mod took the tag away
function voixBought(s, p) {
  const all = CommonSaved.getOrCreate(s).getPlayerData(p).writeNbt(new CommonNbt()).getCompound('categories')
  const got = all.getCompound('dune:common').getList('unlocked_skills', 8)
  for (let i = 0; i < got.size(); i++) if (String(got.getString(i)) == 'fight_voice') return true
  return false
}
function voixLogin(s, p) {
  const d = p.persistentData
  let known = voixKnown(p)
  if (!d.getBoolean('dune_voix_moved')) {
    if (!known.length && voixBought(s, p)) known = VOIX_ALL
    d.putBoolean('dune_voix_moved', true)
    if (known.length) p.tell(TR('voice.kept').color('light_purple'))
  }
  if (known.length) voixKeep(p, known)
}
PlayerEvents.loggedIn(e => voixLogin(e.server, e.player))

// ---------- the lesson ----------
// The next order and what stands in the way: 'done', 'level', 'rest' or ''
function voixNext(known, level, now, next) {
  const o = VOIX_LEARN.orders.filter(x => known.indexOf(x.id) < 0)[0] || null
  return { o: o, why: !o ? 'done' : level < o.level ? 'level' : now < next ? 'rest' : '' }
}
// One look at the pupil: '', 'call', 'good', 'won', 'early' or 'late'. low: sneaking. rand: 0 to 1
function voixStep(t, now, low, rand) {
  if (!t.until) {
    if (low && now >= t.calm) return 'early'
    if (now < t.next) return ''
    t.until = now + t.window
    return 'call'
  }
  if (now > t.until) return 'late'
  if (!low) return ''
  t.done++
  t.until = 0
  if (t.done >= t.need) return 'won'
  t.calm = now + 20
  t.next = now + 40 + Math.floor(rand * 80)
  return 'good'
}
const voixPupil = p => getFaction(p) == 'bene_gesserit' || (VOIX_LEARN.schools && schoolOf(p) == 'bene_gesserit')
function voixLevel(p) {
  const c = commonTree()
  return c == null ? 0 : c.getExperience().get().getLevel(p)
}
const voixLook = (s, p) => voixNext(voixKnown(p), voixLevel(p), campNow(s), p.persistentData.getDouble('dune_voix_next'))

// Said by the Reverend Mother with the offer of her school (schoolOffer, dune_schools.js)
function voixOffer(s, p) {
  const at = voixLook(s, p), o = at.o
  if (at.why == 'done') return p.tell(TR('voice.teach.done').color('light_purple'))
  if (!voixPupil(p)) return p.tell(TR('voice.teach.who').color('gray'))
  const name = TR('voice.' + o.id)
  if (at.why == 'level') return p.tell(TR('voice.teach.level', name, String(o.level), String(voixLevel(p))).color('gray'))
  if (at.why == 'rest') return p.tell(TR('voice.teach.rest', String(Math.ceil((p.persistentData.getDouble('dune_voix_next') - campNow(s)) / 24000))).color('gray'))
  p.tell(TR('voice.teach.offer', name, String(o.need)).color('light_purple'))
  dvTellraw(s, p, [dvButton('voice.button.learn', 'light_purple', '/dune_voix_learn')])
}
function voixBegin(s, p) {
  if (voixTrials[String(p.uuid)]) return
  if (!smugNear(p, 'reverend_mother')) return p.tell(TR('voice.teach.far').color('red'))
  const at = voixLook(s, p)
  if (at.why || !voixPupil(p)) return voixOffer(s, p)
  const now = s.getTickCount()
  voixTrials[String(p.uuid)] = { name: String(p.username), id: at.o.id, need: at.o.need, window: at.o.window, done: 0, until: 0, calm: now + 60, next: now + 100 + Math.floor(Math.random() * 60) }
  p.tell(TR('voice.teach.start').color('gold'))
}
function voixTrial(s, key, t, now) {
  const p = playerNamed(s, t.name)
  if (!p || !p.isAlive() || (now % 20 == 0 && !smugNear(p, 'reverend_mother'))) {
    delete voixTrials[key]
    if (p) p.tell(TR('voice.teach.void').color('gray'))
    return
  }
  const r = voixStep(t, now, p.isCrouching() == true, Math.random())
  if (r == '') return
  if (r == 'call') {
    p.setStatusMessage(TR('voice.teach.call', TR('voice.' + t.id)).color('light_purple'))
    soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.evoker.prepare_attack', 'players', 1, 0.6)
  } else if (r == 'good') p.setStatusMessage(TR('voice.teach.good', String(t.done), String(t.need)).color('green'))
  else {
    delete voixTrials[key]
    p.persistentData.putDouble('dune_voix_next', campNow(s) + (r == 'won' ? VOIX_LEARN.rest : VOIX_LEARN.again))
    if (r != 'won') return p.tell(TR('voice.teach.' + r).color('red'))
    voixKeep(p, voixKnown(p).concat([t.id]))
    p.tell(TR('voice.teach.won', TR('voice.' + t.id)).color('light_purple'))
    soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.player.levelup', 'players', 0.8, 0.7)
  }
}
ServerEvents.tick(e => {
  const keys = Object.keys(voixTrials)
  if (keys.length) keys.forEach(k => voixTrial(e.server, k, voixTrials[k], e.server.getTickCount()))
})

// ---------- the sisters use it ----------
const NVOIX = {
  wait: 40,             // ticks between the announce and the order
  reach: 12,            // blocks: out of reach or out of sight, the order is lost
  rest: 600,            // ticks before the same sister speaks again
  quiet: 900,           // ticks before any sister speaks to the same player
  push: 0.9, slow: 60,  // strength of the push, ticks of slowness of the Reverend Mother
  life: 0.4, left: 6    // part of the whole life a Reverend Mother takes, and the life she always leaves (6 = 3 hearts)
}
// rank -> the order that protects the player who has learned it
const NVOIX_RANKS = { acolyte: 'back', sister: 'drop', mother: 'sleep' }
const nvoixRests = {}   // uuid of a sister or of a player -> tick of the next one
const voixOpen = s => s.persistentData.getBoolean('dune_voice_on') == true

// Rank by the mark of the person, or by the dress under the name ("dune:benegesserit/<job>")
function voixRank(en) {
  const has = t => en.getTags().contains(t) == true
  if (has('dune_champion')) return ''   // the champion has a Voice of her own (dune_champions_engine.js)
  if (has('dune_npc_reverend_mother')) return 'mother'
  if (has('dune_npc_sister_a') || has('dune_npc_sister_b')) return 'sister'
  if (has('bene_gesserit')) return has('dune_capitaine') ? 'mother' : 'sister'
  const name = en.getCustomName(), dress = name == null ? '' : String(name.getStyle().getInsertion())
  if (dress.indexOf('dune:benegesserit/') != 0) return ''
  return dress == 'dune:benegesserit/noble' ? 'sister' : 'acolyte'
}
function voixCall(s, en, p) {
  const now = s.getTickCount(), a = String(en.uuid), b = String(p.uuid)
  if ((nvoixRests[a] || 0) > now || (nvoixRests[b] || 0) > now || p.isCreative() || p.isSpectator()) return false
  const rank = voixRank(en)
  if (!rank || (typeof duelOf == 'function' && duelOf(p)) || (typeof boutOf == 'function' && boutOf(p))) return false
  Object.keys(nvoixRests).forEach(k => { if (nvoixRests[k] <= now) delete nvoixRests[k] })
  nvoixRests[a] = now + NVOIX.rest
  nvoixRests[b] = now + NVOIX.quiet
  p.tell(TR('voice.npc', en.displayName).color('dark_purple'))
  p.setStatusMessage(TR('voice.npc_now').color('light_purple'))
  soundAt(p.level, en.x, en.y, en.z, 'minecraft:entity.evoker.prepare_attack', 'hostile', 1.5, 0.6)
  s.scheduleInTicks(NVOIX.wait, () => voixStrike(s, en, String(p.username), rank))
  return true
}
function voixStrike(s, en, name, rank) {
  const p = playerNamed(s, name)
  if (!p || !p.isAlive() || p.isCreative() || p.isSpectator()) return 'gone'
  if (!en.isAlive() || String(en.level.dimension) != String(p.level.dimension) || en.distanceToSqr(p) > NVOIX.reach * NVOIX.reach || !en.hasLineOfSight(p)) {
    p.tell(TR('voice.npc_lost').color('gray'))
    return 'lost'
  }
  if (p.isCrouching()) { p.tell(TR('voice.npc_held').color('green')); return 'held' }
  if (voixKnows(p, NVOIX_RANKS[rank])) { p.tell(TR('voice.npc_known').color('gold')); return 'known' }
  p.level.spawnParticles('minecraft:enchant', true, p.x, p.y + 1, p.z, 0.4, 0.8, 0.4, 40, 0.5)
  const arm = p.mainHandItem
  if (rank == 'sister' && arm && !arm.isEmpty()) {
    // on the ground before the player, for anybody to take; it can be picked up after two seconds
    let left = p.drop(arm.copy(), false)
    if (left) {
      p.mainHandItem = 'minecraft:air'
      left.setPickUpDelay(40)
      p.tell(TR('voice.npc_drop').color('dark_purple'))
      return 'drop'
    }
  }
  if (rank == 'mother') {
    // the life is written, not struck: no armour, no difficulty and no other script can make it deadly
    let life = p.getHealth(), next = Math.min(life, Math.max(NVOIX.left, life - p.getMaxHealth() * NVOIX.life))
    p.setHealth(next)
    p.potionEffects.add('minecraft:slowness', NVOIX.slow, 2, false, false)
    soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.player.hurt', 'players', 1, 0.7)
    p.tell(TR('voice.npc_turn').color('dark_purple'))
    return 'turn'
  }
  p.potionEffects.add('minecraft:slow_falling', 100, 0, false, false)   // pushed from a wall, the player lands alive
  pousse(p, en, -NVOIX.push)
  p.tell(TR('voice.npc_back').color('dark_purple'))
  return 'back'
}
// A sister speaks when blows are exchanged with a player, whoever struck first
EntityEvents.beforeHurt(e => {
  const v = e.entity, a = e.source.actual
  if (!a || a == v || v.isPlayer() == a.isPlayer() || !v.living || !a.living) return
  const s = v.server
  if (!s || !voixOpen(s)) return
  if (v.isPlayer()) voixCall(s, a, v)
  else voixCall(s, v, a)
})

ServerEvents.commandRegistry(e => {
  const C = e.commands
  // behind the button of the Reverend Mother
  e.register(C.literal('dune_voix_learn').executes(c => {
    const p = c.source.player, s = c.source.server
    if (p) s.scheduleInTicks(1, () => voixBegin(s, p))
    return 1
  }))
  const op = C.literal('dune_voice').requires(x => x.hasPermission(2))
  const flag = on => c => {
    const s = c.source.server
    s.persistentData.putBoolean('dune_voice_on', on)
    if (typeof lotsSay == 'function') lotsSay(s, 'voice')   // dune_lots.js: somebody chose
    c.source.sendSystemMessage(Text.of('the Voice of the sisters: ' + (on ? 'open' : 'closed')))
    return 1
  }
  op.then(C.literal('open').executes(flag(true)))
  op.then(C.literal('close').executes(flag(false)))
  op.then(C.literal('status').executes(c => {
    const s = c.source.server
    c.source.sendSystemMessage(Text.of('the Voice of the sisters: ' + (voixOpen(s) ? 'open' : 'closed')))
    joueurs(s).forEach(p => c.source.sendSystemMessage(Text.of(p.username + ': ' + (voixKnown(p).join(', ') || 'no order known'))))
    return 1
  }))
  e.register(op)
})
