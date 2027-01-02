// The champions of the Houses in the game: call, fight, rewards. Rules in dune_champions_engine.js.
// One fight at a time on the server, one or two people summoned; nothing runs while nobody fights.
// A restart forgets the fight and spends nothing: the champion left behind is removed by the sweep of dune_duel.js.
const CHAMP_SESSION = 'champ_s' + Math.floor(Math.random() * 1e9)
const CHAMP_BAR = 'dune:champion'
const champMem = { run: null, call: null, line: { ids: [], until: 0 } }   // line: dune_champions_engine.js, call: { k, dim, x, y, z, ids, t }, run: { f, dim, x, y, z, ents, dead, teams }

function champLoad(s) {
  try { return champBook(JSON.parse(String(s.persistentData.getString('dune_champions')) || '{}')) } catch (err) {
    console.error('[dune] the book of the champions could not be read: ' + err)
    return champBook({})
  }
}
const champSave = (s, st) => { s.persistentData.putString('dune_champions', JSON.stringify(st)) }
const champIs = en => en.getTags().contains('dune_champion')
const champStray = en => champIs(en) && !(champMem.run && champMem.run.ents.some(o => String(o.uuid) == String(en.uuid)))
const champName = k => TR('champ.name.' + k)
const champIn = (s, r, cmd) => s.runCommandSilent(`execute in ${r.dim} run ${cmd}`)
const champDust = (s, r, at, color, wide, n) => champIn(s, r, `particle minecraft:dust{color:[${color}],scale:2.0} ${at.x} ${at.y + 0.2} ${at.z} ${wide} 0.05 ${wide} 0 ${n} force`)
function champPlayers(s, ids) { return joueurs(s).filter(q => ids.indexOf(String(q.uuid)) >= 0) }
function champSay(s, r, make) { champPlayers(s, r.f ? r.f.ids : r.ids).forEach(make) }

// Why this player cannot fight here now, or null
// The soldiers of a front, of a raid or of a patrol aim at who carries this tag: they would strike into the duel
const champAtWar = p => p.getTags().contains('dune_front_fighter') == true
function champNo(s, p, k) {
  if (dvKeyOfDim(p.level.dimension) != CHAMPIONS[k].world) return 'world'
  if (!p.isAlive() || p.isSpectator() || p.isPassenger() || duelOf(p) || boutOf(p)) return 'now'
  if (String(p.level.dimension) == 'dune:arrakis' && immInBase(p)) return 'base'
  if (MusicColonies.getInstance().getColonyByPosFromWorld(p.level, p.blockPosition()) != null) return 'base'
  if (champWait(champLoad(s), String(p.uuid), k, routesDay(s))) return 'wait'
  if (!duelSpot(p.level, p.x, p.y, p.z, 6, 3)) return 'room'
  if (battleMem.run || battleMem.muster || champAtWar(p)) return 'busy'   // dune_battle.js
  const id = String(p.uuid)
  if (champMem.run || champMem.call) {
    if ((champMem.run ? champMem.run.f.ids : champMem.call.ids).indexOf(id) < 0) champAsk(champMem.line, id)
    return 'busy'
  }
  if (champTurnOf(champMem.line, id, champOnline(s), s.tickCount)) return null
  champAsk(champMem.line, id)
  return 'turn'
}
const champOnline = s => joueurs(s).map(q => String(q.uuid))
// The fight is over: the first who was refused meanwhile is told that it is his turn
function champNext(s) {
  const id = champFree(champMem.line, champOnline(s), s.tickCount)
  if (id) champPlayers(s, [id]).forEach(q => q.tell(TR('champ.free').color('gold')))
}

function champChallenge(s, p, k) {
  if (!routesOpen(p)) return   // dune_plans.js
  const why = champNo(s, p, k)
  if (why) { p.tell(TR('champ.no.' + why, dvName(CHAMPIONS[k].world), String(champWait(champLoad(s), String(p.uuid), k, routesDay(s)))).color('red')); return }
  champTook(champMem.line, String(p.uuid))
  const near = joueurs(s).filter(q => String(q.uuid) != String(p.uuid) && String(q.level.dimension) == String(p.level.dimension) && Math.hypot(q.x - p.x, q.z - p.z) <= CHAMP.gather)
  const call = champMem.call = { k: k, dim: String(p.level.dimension), x: p.x, y: p.y, z: p.z, ids: [String(p.uuid)] }
  const wait = near.length ? CHAMP.muster : CHAMP.alone
  near.concat([p]).forEach(q => {
    q.tell(TR('champ.comes', champName(k), String(wait / 20)).color('gold'))
    q.tell(TR('champ.rule.' + CHAMPIONS[k].rule).color('yellow'))
  })
  near.forEach(q => dvTellraw(s, q, [dvButton('champ.button.join', 'green', '/dune_champion join')]))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:event.raid.horn', 'hostile', 2, 1)
  s.scheduleInTicks(wait, () => { if (champMem.call === call) champStart(s, call) })
}

function champJoin(s, p) {
  const c = champMem.call
  if (!c || String(p.level.dimension) != c.dim || Math.hypot(p.x - c.x, p.z - c.z) > CHAMP.gather) { p.tell(TR('champ.no.call').color('red')); return }
  if (c.ids.indexOf(String(p.uuid)) >= 0) return
  c.ids.push(String(p.uuid))
  champSay(s, c, q => q.tell(TR('champ.joined', p.username, String(c.ids.length)).color('green')))
}

const champHere = (r, q) => q.isAlive() && !q.isSpectator() && String(q.level.dimension) == r.dim && Math.hypot(q.x - r.x, q.z - r.z) <= CHAMP.far

function champSummon(s, r, k, hp, max, hit, at) {
  const c = CHAMPIONS[k], mark = 'champ_' + Math.floor(Math.random() * 1e9)
  champIn(s, r, `summon ${DUEL_TYPE} ${at.x} ${at.y} ${at.z} ` +
    `{CustomName:'{"translate":"dune.champ.name.${k}","color":"${c.color}","bold":true,"insertion":"dune:${c.look}"}',CustomNameVisible:1b,` +
    `Tags:["dune_champion","${CHAMP_SESSION}","${mark}"${c.rule == 'shield' ? ',"dune_shield"' : ''}],PersistenceRequired:1b,DeathLootTable:"minecraft:empty",` +
    `HandItems:[{id:"${c.blade}",count:1},{}],HandDropChances:[0f,0f],Health:${hp}f,` +
    `attributes:[${attribut('minecraft:generic.max_health', max)},${attribut('minecraft:generic.armor', 6)},` +
    `${attribut('minecraft:generic.knockback_resistance', 0.6)},${attribut('minecolonies:mc_mob_damage', hit)}]}`)
  const foe = s.getLevel(r.dim).getEntities().find(en => en.getTags().contains(mark) == true)
  if (!foe) console.error(`[dune] the champion ${k} did not appear at ${at.x} ${at.y} ${at.z}`)
  return foe || null
}

function champStart(s, c) {
  champMem.call = null
  const ready = champPlayers(s, c.ids).filter(q => champHere(c, q) && !duelOf(q) && !boutOf(q) && !champAtWar(q))
  if (!ready.length || battleMem.run) { champSay(s, c, q => q.tell(TR('champ.off').color('gray'))); champNext(s); return }
  const k = c.k, f = champNew(k, ready.map(q => String(q.uuid)), s.tickCount), run = { f: f, dim: c.dim, x: c.x, y: c.y, z: c.z, ents: [], dead: {}, teams: {}, spots: [] }
  ready.forEach(q => { run.teams[String(q.uuid)] = planTeam(q) })   // dune_plans.js
  for (let i = 0; i < f.foes.length; i++) {
    let turn = i * Math.PI, at = duelSpot(s.getLevel(c.dim), c.x + Math.cos(turn) * 3, c.y, c.z + Math.sin(turn) * 3, 5, 1)
    let foe = at && champSummon(s, run, k, f.foes[i].hp, f.foes[i].max, f.hit, at)
    if (!foe) {
      run.ents.forEach(en => en.discard())
      ready.forEach(q => q.tell(TR('champ.no.room').color('red')))
      champNext(s)
      return
    }
    run.ents.push(foe)
    run.spots.push(at)
  }
  champMem.run = run
  s.runCommandSilent(`bossbar add ${CHAMP_BAR} ${TJ('champ.name.' + k, CHAMPIONS[k].color)}`)
  s.runCommandSilent(`bossbar set ${CHAMP_BAR} max ${f.foes.reduce((n, o) => n + o.max, 0)}`)
  s.runCommandSilent(`bossbar set ${CHAMP_BAR} color red`)
  champBars(s, run)
  ready.forEach(q => { q.setStatusMessage(TR('champ.rule.' + CHAMPIONS[k].rule).color('yellow')); musicTell(q) })
}
function champBars(s, run) {
  s.runCommandSilent(`bossbar set ${CHAMP_BAR} value ${run.f.foes.reduce((n, o) => n + (o.down ? 0 : Math.ceil(o.hp)), 0)}`)
  const names = champPlayers(s, run.f.ids).map(q => String(q.username)).join(' ')
  if (names == run.shown) return
  run.shown = names
  s.runCommandSilent('tag @a remove champ_bar')   // "bossbar set players" takes one selector: a tag names the group
  if (names) names.split(' ').forEach(n => s.runCommandSilent(`tag ${n} add champ_bar`))
  s.runCommandSilent(`bossbar set ${CHAMP_BAR} players @a[tag=champ_bar]`)
}
function champEnd(s, why) {
  const run = champMem.run
  champMem.run = null
  run.ents.forEach(en => { if (en.isAlive()) en.discard() })
  s.runCommandSilent(`bossbar remove ${CHAMP_BAR}`)
  if (why == 'won') {
    let st = champLoad(s)
    champReward(st, run.f, routesDay(s), id => run.teams[id])
    champSave(s, st)
    joueurs(s).forEach(q => q.tell(TR('champ.won', champName(run.f.k)).color('gold')))
  }
  champSay(s, run, q => {
    if (why == 'won') { musicMoment(q, 'victory'); champPay(s, q); if (typeof hlmWin == 'function') hlmWin(q, 'champ', run.f.k, 'dune.champ.name.' + run.f.k) } else q.tell(TR('champ.lost.' + why, champName(run.f.k)).color('gray'))
    musicTell(q)
  })
  champNext(s)
}
// What is owed to a living, connected player. The book is closed before the items are given: never twice.
function champPay(s, p) {
  if (!p.isAlive()) return
  const st = champLoad(s), owed = champPaid(st, String(p.uuid))
  if (!owed.length) return
  champSave(s, st)
  owed.forEach(o => {
    let plan = !!o.plan && planGift(s, p, Object.keys(PLANS)), sum = CHAMP.solari + (o.plan && !plan ? CHAMP.plain : 0)
    routesPay(p, sum, 'champions')
    if (o.trophy) p.give('dune:trophy_' + o.k)
    if (o.trophy && typeof thrOn == 'function' && thrOn(s)) p.tell(TR('thr.hint').color('aqua'))   // dune_trophyhall.js
    p.tell(TR('champ.paid', String(sum), champName(o.k)).color('green'))
  })
}
// Harm of a rule, not of the blade: it goes through armour, never through another player
const champHarm = (s, id, n) => champPlayers(s, [id]).forEach(q => {
  q.addTag('dune_foe_harm')   // a Dune blow without an attacker (Durete.java)
  s.runCommandSilent(`damage ${q.username} ${n} minecraft:magic`)
  q.removeTag('dune_foe_harm')
})

const champActs = {
  down: (s, r, o) => { if (r.f.foes.length > 1) champSay(s, r, q => q.tell(TR('champ.down', String(CHAMP.pair.rise / 20)).color('yellow'))) },
  rise: (s, r, o) => {
    let foe = champSummon(s, r, r.f.k, o.hp, r.f.foes[o.i].max, r.f.hit, r.spots[o.i])
    if (!foe) { champEnd(s, 'void'); return }
    r.ents[o.i] = foe
    champSay(s, r, q => q.tell(TR('champ.rise').color('red')))
  },
  mark: (s, r, o) => champSay(s, r, q => {
    q.setStatusMessage(TR('champ.worm').color('gold'))
    soundAt(q.level, o.at.x, o.at.y, o.at.z, 'minecraft:entity.warden.dig', 'hostile', 2, 0.6)
  }),
  strike: (s, r, o) => {
    champIn(s, r, `particle minecraft:explosion_emitter ${o.at.x} ${o.at.y + 1} ${o.at.z} 1 0 1 0 2 force`)
    soundAt(s.getLevel(r.dim), o.at.x, o.at.y, o.at.z, 'minecraft:entity.generic.explode', 'hostile', 2, 0.6)
    o.hits.forEach(id => champHarm(s, id, CHAMP.worm.hurt))
    if (o.foe) {
      let en = r.ents[0]
      en.setHealth(Math.max(1, en.getHealth() - o.lose))
      champSay(s, r, q => q.setStatusMessage(TR('champ.stunned').color('green')))
    }
  },
  kneel: (s, r) => champSay(s, r, q => {
    q.tell(TR('champ.kneel').color('dark_purple'))
    soundAt(q.level, q.x, q.y, q.z, 'minecraft:entity.evoker.prepare_attack', 'hostile', 1, 0.6)
  }),
  voice: (s, r, o) => o.hits.forEach(id => {
    champPlayers(s, [id]).forEach(q => {
      q.potionEffects.add('minecraft:slowness', CHAMP.voice.slow, 3)
      q.potionEffects.add('minecraft:weakness', CHAMP.voice.slow, 1)
    })
    champHarm(s, id, CHAMP.voice.hurt)
  }),
  mine: (s, r) => champSay(s, r, q => q.setStatusMessage(TR('champ.mine').color('red'))),
  blast: (s, r, o) => {
    champIn(s, r, `particle minecraft:explosion ${o.at.x} ${o.at.y + 0.5} ${o.at.z} 0.5 0.2 0.5 0 6 force`)
    soundAt(s.getLevel(r.dim), o.at.x, o.at.y, o.at.z, 'minecraft:entity.generic.explode', 'hostile', 1, 1.4)
    o.hits.forEach(id => champHarm(s, id, CHAMP.mines.hurt))
  }
}

ServerEvents.tick(e => {
  const r = champMem.run
  if (!r || e.server.tickCount % 5) return
  const s = e.server, f = r.f, now = s.tickCount
  if (battleMem.run) return champEnd(s, 'void')
  // a champion gone without being killed: his chunk was unloaded, the fight is void
  if (r.ents.some((en, i) => !f.foes[i].down && !en.isAlive() && en.getHealth() > 0)) return champEnd(s, 'void')
  const mine = champPlayers(s, f.ids)
  mine.forEach(q => { if (!q.isAlive()) r.dead[String(q.uuid)] = true })
  const here = mine.filter(q => !r.dead[String(q.uuid)] && champHere(r, q))
  const foes = r.ents.map(en => ({ x: en.x, y: en.y, z: en.z, hp: en.isAlive() ? en.getHealth() : 0 }))
  const acts = champTurn(f, now, here.map(q => ({ id: String(q.uuid), x: q.x, y: q.y, z: q.z, crouch: q.isCrouching() == true })), foes, Math.random())
  for (let i = 0; i < acts.length; i++) {
    if (acts[i].do == 'won' || acts[i].do == 'lost') return champEnd(s, acts[i].do == 'won' ? 'won' : acts[i].why)
    champActs[acts[i].do](s, r, acts[i])
    if (champMem.run !== r) return
  }
  champBars(s, r)
  if (now % 10) return
  r.ents.forEach((en, i) => {
    if (!en.isAlive()) return
    if (Math.hypot(en.x - r.x, en.z - r.z) > CHAMP.leash) en.teleportTo(r.spots[i].x, r.spots[i].y, r.spots[i].z)
    let prey = null
    let far = q => Math.hypot(q.x - en.x, q.z - en.z)
    here.forEach(q => { if (!prey || far(q) < far(prey)) prey = q })
    foeAim(en, prey)   // dune_duel.js
  })
  if (f.mark) for (let a = 0; a < 12; a++) {
    champDust(s, r, { x: f.mark.x + Math.cos(a * Math.PI / 6) * CHAMP.worm.radius, y: f.mark.y, z: f.mark.z + Math.sin(a * Math.PI / 6) * CHAMP.worm.radius }, '1.0,0.5,0.0', 0.3, 4)
  }
  f.mines.forEach(m => champDust(s, r, m, now >= m.t ? '1.0,0.1,0.1' : '1.0,0.9,0.2', 0.25, 6))
})

EntityEvents.beforeHurt(e => {
  const v = e.entity, foe = e.source.actual, r = champMem.run
  if (!r) return
  if (champIs(v)) {   // only the fighters hurt a champion: no lava, no fall, no friend from outside
    let id = foe && foe.isPlayer() ? String(foe.uuid) : ''
    if (r.f.ids.indexOf(id) < 0 || r.dead[id]) return e.cancel()
    r.f.blows[id] = true
    let share = champTakes(r.f, e.server.tickCount)
    if (share < 1) e.damage = e.damage * share
    return
  }
  if (!foe || !champIs(foe)) return
  if (!v.isPlayer() || r.f.ids.indexOf(String(v.uuid)) < 0) return e.cancel()
  if (CHAMPIONS[r.f.k].rule == 'poison' && !v.persistentData.getBoolean('dune_agony') && v.persistentData.getDouble('poison_immune') <= poisonNow(v.server)) {   // dune_poison.js
    v.potionEffects.add('minecraft:poison', CHAMP.poison, 1)
  }
})

PlayerEvents.loggedIn(e => {
  const p = e.player, id = String(p.uuid)
  if (!champMem.run) e.server.runCommandSilent(`bossbar remove ${CHAMP_BAR}`)
  e.server.scheduleInTicks(40, () => champPlayers(e.server, [id]).forEach(q => champPay(e.server, q)))
})
PlayerEvents.respawned(e => {
  const s = e.server, id = String(e.player.uuid)
  s.scheduleInTicks(20, () => champPlayers(s, [id]).forEach(q => champPay(s, q)))
})

function champShow(s, p) {
  const st = champLoad(s), id = String(p.uuid)
  p.tell(TR('champ.title').color('gold'))
  Object.keys(CHAMPIONS).forEach(k => {
    let c = CHAMPIONS[k], wait = champWait(st, id, k, routesDay(s)), row = [Object.assign(TO('champ.name.' + k), { color: c.color }), { text: ' (', color: 'gray' },
      Object.assign(TO('voyage.dest.' + c.world), { color: 'gray' }), { text: ')  ', color: 'gray' }]
    if (wait) row.push(Object.assign(TO('champ.wait', String(wait)), { color: 'gray' }))
    else row.push(dvButton('champ.button.call', 'gold', '/dune_champion ' + k))
    dvTellraw(s, p, row)
    dvTellraw(s, p, [Object.assign(TO('champ.rule.' + c.rule), { color: 'dark_aqua' })])
  })
}

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = run => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => run(p.server, p))
    return 1
  }
  let root = C.literal('dune_champion').executes(later(champShow)).then(C.literal('join').executes(later(champJoin)))
  Object.keys(CHAMPIONS).forEach(k => { root = root.then(C.literal(k).executes(later((s, p) => champChallenge(s, p, k)))) })
  // the test: forgets the days, the trophies stay
  root = root.then(C.literal('again').requires(src => src.hasPermission(2)).executes(later((s, p) => {
    let st = champLoad(s)
    delete st.d[String(p.uuid)]
    champSave(s, st)
    champShow(s, p)
  })))
  e.register(root)
})
