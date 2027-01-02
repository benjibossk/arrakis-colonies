// The right to found a colony, the Houses other than the Atreides: what each asks between the trust and the title.
// Same start and same end for all (dune_found.js), one mission each, played in its own way:
//   Harkonnen: three shifts have stopped work, fed or broken, then the one who stirs them
//   Fremen: water drawn from wells and carried home before the sun takes it, then a stolen cistern
//   Corrino: an ordeal against time from banner to banner, then duels in a ring
//   Bene Gesserit: four sisters questioned, the one who lies named, then a meeting listened to
//   smugglers: crates taken behind the back of Sardaukar who turn, then the customs register
// Nothing is built for good: people, soldiers and a few blocks, set down when the team is near and taken away after.
// Places are drawn around the keeper of the right, so they follow the port or the camp wherever it is.
const FNH = {
  near: 48, calm: 3, gone: 3, draws: 4, share: 40,
  feed: 8,                                     // bread for a shift
  carry: 10, water: 18, cistern: 6, well: 12,  // measures of water
  margin: 14, grace: 10, duels: 3, ring: 11,   // the ordeal, in seconds and blocks
  listen: 20, ear: 24, close: 8,               // the meeting
  sight: 14, low: 6, cone: 42, turn: 24, lift: 3  // the crates: how far a guard sees, standing and sneaking, degrees
}
const FNH_TURN = Math.PI * 2

// ---------- what the missions share ----------
const fnhDim = st => FND_POSTS[st.f].dim
const fnhText = (st, key) => 'found.' + FND_POSTS[st.f].t + '.' + key
const fnhTag = (key, st, what) => 'fnd_' + FND_POSTS[st.f].t + '_' + key.substring(0, 8) + '_' + what
const fnhRun = (s, st, c) => s.runCommandSilent(`execute in ${fnhDim(st)} run ${c}`)
const fnhFar = (p, at) => Math.hypot(p.x - at.x, p.z - at.z)
const fnhNear = (team, st, at, r) => team.filter(p => String(p.level.dimension) == fnhDim(st) && p.isAlive() && fnhFar(p, at) <= r)
const fnhSay = (team, st, key, color) => fndTell(team, TR(fnhText(st, key)).color(color || 'yellow'))
// the keeper of the right, or the middle of his port
function fnhHome(s, st) {
  const camp = st.f == 'fremen' ? fnhCamp(s) : null, port = camp || dvStored(s, FND_POSTS[st.f].port)
  return port ? { x: Math.floor(port.x), y: Math.floor(port.y), z: Math.floor(port.z) } : null
}
// A place around another, from the noise of the world alone: never in a sea, never on open sand for the worm.
// from and wide: the slice of the circle, in turns, so that several places do not fall on one another
function fnhDraw(s, st, base, near, far, from, wide) {
  const level = s.getLevel(fnhDim(st))
  let at = null, last = null
  for (let i = 0; i < 40 && !at; i++) {
    let a = ((from || 0) + Math.random() * (wide || 1)) * FNH_TURN, d = near + Math.random() * (far - near)
    last = { x: Math.floor(base.x + Math.cos(a) * d), z: Math.floor(base.z + Math.sin(a) * d) }
    let biome = String(level.getUncachedNoiseBiome(last.x >> 2, 20, last.z >> 2).getRegisteredName())
    if (biome.indexOf('ocean') < 0 && biome != 'dune:erg') at = last
  }
  return at || last
}
const fnhHigh = (level, x, z) => Number(level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z))
const fnhBad = /water|lava|_leaves|cactus|magma/
// flat and free ground near the place, the nearest first: no building, no colony, no claim
function fnhFlat(level, at, reach) {
  const free = {}
  let best = null
  for (let dx = -reach; dx <= reach; dx += 2) {
    for (let dz = -reach; dz <= reach; dz += 2) {
      let d = Math.hypot(dx, dz), x = at.x + dx, z = at.z + dz
      if (best && d >= best.d || level.getChunkSource().getChunkNow(x >> 4, z >> 4) == null) continue
      let y = fnhHigh(level, x, z), flat = !fnhBad.test(String(level.getBlock(x, y - 1, z).id))
      for (let i = -2; i <= 2 && flat; i += 2) for (let j = -2; j <= 2 && flat; j += 2) if (Math.abs(fnhHigh(level, x + i, z + j) - y) > 1) flat = false
      if (!flat) continue
      let k = (x >> 4) + ',' + (z >> 4)
      if (free[k] === undefined) free[k] = landFree(level, x >> 4, z >> 4)   // dune_landing.js
      if (free[k]) best = { x: x, y: y, z: z, d: d }
    }
  }
  return best
}
// The height of a place is known once somebody is near. No good ground: a few other places close by, always said, then
// the ground as it is. True when the place stands.
function fnhSettle(s, st, at, team, name) {
  if (at.y !== undefined) return true
  const p = fnhNear(team, st, at, FNH.near)[0]
  if (!p || p.level.isPositionEntityTicking(new FrontPos(at.x, Math.floor(p.y), at.z)) != true) return false
  let g = fnhFlat(p.level, at, 14)
  at.n = (at.n || 0) + 1
  if (!g && at.n <= FNH.draws) {
    let next = fnhDraw(s, st, at, 24, 40)
    at.x = next.x
    at.z = next.z
    fndTell(team, TR('found.g.moved').color('gold'))
    fnhAt(team, name, at)
    return false
  }
  g = g || errSpot(p.level, { x: at.x, y: p.y, z: at.z }, 0, 16) || { x: at.x, y: fnhHigh(p.level, at.x, at.z), z: at.z }
  at.x = g.x
  at.y = g.y
  at.z = g.z
  return true
}
// where a place is, for everybody: name, distance, position
function fnhAt(list, name, at) {
  if (at) list.forEach(p => p.tell(TR('found.g.at', name, String(Math.round(fnhFar(p, at))), String(at.x), String(at.z)).color('aqua')))
}
// everybody of this chain who stands, by tag: read once a second
function fnhLook(s, key, st, team) {
  const mine = 'fnd_' + FND_POSTS[st.f].t + '_' + key.substring(0, 8) + '_', live = {}
  if (!team.some(p => String(p.level.dimension) == fnhDim(st))) return live
  s.getLevel(fnhDim(st)).getEntities().forEach(en => {
    if (!en.isAlive()) return
    en.getTags().forEach(t => { let tag = String(t); if (tag.indexOf(mine) == 0) (live[tag] = live[tag] || []).push(en) })
  })
  return live
}
// somebody of the mission who stands there: villager, unhurt, dressed like the House
function fnhPerson(name, look, x, y, z, yaw, tags, offers) {
  return `summon minecraft:villager ${x} ${y} ${z} {CustomName:'{"translate":"dune.${name}","insertion":"dune:${look}"}',` +
    `Tags:["dune_fnd",${tags.map(t => '"' + t + '"').join(',')}],PersistenceRequired:1b,NoAI:1b,Invulnerable:1b,Silent:1b,Rotation:[${yaw}f,0f],` +
    `VillagerData:{profession:"minecraft:${offers ? 'farmer' : 'nitwit'}",type:"minecraft:plains",level:5}` +
    (offers ? `,Offers:{Recipes:[${offers.map(o => `{buy:{id:"dune:solari",count:${o[2]}},sell:{id:"${o[0]}",count:${o[1]}},maxUses:9999,rewardExp:0b}`).join(',')}]}` : '') + '}'
}
// People of a place, [name, look, dx, dz, yaw]: set again when they are gone three looks in a row with somebody near
function fnhFolk(s, key, st, team, live, at, what, list) {
  const tag = fnhTag(key, st, what)
  if ((live[tag] || []).length >= list.length) { at.g = 0; return true }
  const p = fnhNear(team, st, at, FNH.near)[0]
  if (!p || p.level.isPositionEntityTicking(new FrontPos(at.x, at.y, at.z)) != true) return false
  at.g = (at.g || 0) + 1
  if (at.s && at.g < FNH.gone) return false
  fnhRun(s, st, `kill @e[type=minecraft:villager,tag=${tag}]`)
  list.forEach(o => {
    let x = at.x + o[2], z = at.z + o[3], y = fnhHigh(p.level, x, z)
    if (Math.abs(y - at.y) > 3) y = at.y
    fnhRun(s, st, fnhPerson(o[0], o[1], x + 0.5, y, z + 0.5, o[4], [tag]))
  })
  at.s = 1
  at.g = 0
  return true
}
const fnhDrop = (live, tag) => (live[tag] || []).forEach(en => en.discard())
// A soldier of the mission. No reputation is won or lost on him and he strikes whoever comes (dune_factions.js,
// dune_camps.js look at dune_fnd_foe). dress: [name, look, what he holds], for those who are not soldiers.
function fnhSoldier(s, st, tag, house, at, archer, chief, dress) {
  const pos = `${at.x + 0.5} ${at.y} ${at.z + 0.5}`, tags = `,"dune_fnd","dune_fnd_foe","${tag}"`
  let cmd = chief ? capitaine(house, pos, tags).replace('"dune_capitaine",', '').replace('"harkonnen_capitaine",', '') : garde(house, pos, tags, archer)
  if (dress) {
    cmd = cmd.replace(/CustomName:'[^']*'/, `CustomName:'{"translate":"dune.${dress[0]}","color":"red","insertion":"dune:${dress[1]}"}'`)
    if (!archer) cmd = cmd.replace(/HandItems:\[\{id:"[^"]*"/, `HandItems:[{id:"${dress[2]}"`)
  }
  opsCmd(s, fnhDim(st), cmd)   // dune_ops.js
}
// A fight at a place, kept in w. band: { tag, house, n, min, max, chief, dress, free: what is said when no ground takes them }
// 'won' once none of them stands for three seconds with somebody there; 'on' while it lasts; '' nobody near
function fnhFight(s, st, team, live, at, w, band) {
  const near = fnhNear(team, st, at, FNH.share)
  if (!near.length) return ''
  const p = near[0]
  if (!w.o) {
    let sent = 0, from = { x: at.x, y: at.y, z: at.z }
    for (let i = 0; i < band.n; i++) {
      let spot = errSpot(p.level, from, band.min || 4, band.max || 11)
      if (!spot) continue
      fnhSoldier(s, st, band.tag, band.house, spot, i % 3 == 2, false, band.dress)
      sent++
    }
    if (sent && band.chief) fnhSoldier(s, st, band.tag + '_c', band.house, errSpot(p.level, from, 2, 6) || from, false, true, band.chiefDress)
    if (!sent) { w.i = (w.i || 0) + 1; return w.i >= 10 ? 'won' : 'on' }   // no ground for anybody: never a dead end
    w.o = 1
    w.z = 0
    w.w = 0
    return 'on'
  }
  let foes = live[band.tag] || []
  const chief = live[band.tag + '_c'] || []
  // those who followed a chief run when he falls
  if (band.chief && !chief.length && foes.length && (w.z = (w.z || 0) + 1) >= 2) { foes.forEach(en => en.discard()); return 'won' }
  foes = foes.concat(chief)
  if (foes.length) { if (!band.chief || chief.length) w.z = 0 } else w.z = (w.z || 0) + 1
  fndLinger(s, w, foes, p, team, fnhDim(st))
  return w.z >= FNH.calm ? 'won' : 'on'
}
// the mission is over: the title may be bought
function fnhDone(s, st, team, key) {
  st.a = 1
  if (key) fnhSay(team, st, key, 'green')
  fndTell(team, TR('found.g.done', fndWho(st.f)).color('green'))
}
function fnhBar(s, p, key, color) {
  s.runCommandSilent(`title ${p.username} actionbar ${TJ.apply(null, [key, color].concat(Array.prototype.slice.call(arguments, 4)))}`)
}
// a column of light seen from afar, for a place without people
function fnhGlow(s, st, at, kind) {
  fnhRun(s, st, `particle minecraft:${kind || 'wax_off'} ${at.x + 0.5} ${at.y + 5} ${at.z + 0.5} 0.2 3 0.2 0 20 force`)
}
// something held: n seconds within reach of it, counted in box[name]
function fnhStay(box, name, here, n) {
  box[name] = here ? (box[name] || 0) + 1 : 0
  return box[name] >= n
}

// ---------- the people who ask, on the quay ----------
// Like the fishers of Caladan: four who never move, with what the port asks for to sell, [item, how many, solaris].
const FNH_SPOTS = [[-3, 10, -90], [4, 10, 90], [-3, 15, -90], [4, 15, 90]]
const FNH_ASKERS = {
  worker: { look: 'harkonnen/mechanist', sell: [['minecraft:iron_ingot', 4, 6], ['minecraft:coal', 12, 5], ['minecraft:bread', 6, 4]] },
  court: { look: 'corrino/noble', sell: [['minecraft:paper', 6, 4], ['minecraft:candle', 4, 4], ['minecraft:bread', 6, 4]] },
  sister: { look: 'benegesserit/citizen', sell: [['minecraft:book', 2, 5], ['minecraft:glass_bottle', 6, 4], ['minecraft:bread', 6, 4]] },
  port: { look: 'contrebande/citizen', sell: [['minecraft:white_wool', 6, 4], ['minecraft:bread', 6, 4]], spots: [[-2, 9, -90], [4, 9, 90], [4, 15, 90], [-2, 16, -90]] },
  fremen: { look: 'fremen/citizen', sell: [['minecraft:cactus', 8, 4], ['minecraft:bread', 6, 4]] }
}
const fnhAsker = (kind, name, x, y, z, yaw) => fnhPerson('found.ask.' + kind, FNH_ASKERS[kind].look, x, y, z, yaw, ['dune_ask_' + kind, 'dune_npc_' + name], FNH_ASKERS[kind].sell)
function fndHouseFolk(server, key, port) {
  Object.keys(FND_POSTS).forEach(f => {
    let post = FND_POSTS[f]
    if (f == 'atreides' || f == 'fremen' || post.port != key || !fndOpen(f)) return
    let staff = {}, flag = `dune_port_${key}_ask_${post.kind}`
    ;(FNH_ASKERS[post.kind].spots || FNH_SPOTS).forEach((o, i) => { staff[`ask_${post.kind}_${i + 1}`] = o })
    if (!dvStaffAwake(server.getLevel(post.dim), port, staff)) return
    let names = Object.keys(staff)
    if (server.persistentData.getBoolean(flag)) names = dvStaffGone(server, key, port, post.dim, names)
    names.forEach(name => {
      let o = staff[name]
      server.runCommandSilent(`execute in ${post.dim} run kill @e[type=minecraft:villager,tag=dune_npc_${name}]`)
      server.runCommandSilent(`execute in ${post.dim} run ${fnhAsker(post.kind, name, port.x + o[0] + 0.5, port.y + 1, port.z + o[1] + 0.5, o[2])}`)
    })
    server.persistentData.putBoolean(flag, true)
  })
}

// ---------- the card of the keeper and the buttons ----------
function fndHouseCard(s, p) {
  const key = fndKey(p), st = fndState(s, key), stage = fndStage(st)
  let buttons = []
  if (stage == 'trust') p.tell(TR(fnhText(st, 'card_trust'), String(st.t), String(FND.trust)).color('gold'))
  else if (stage == 'offer') {
    p.tell(TR(fnhText(st, 'card_offer')).color('gold'))
    buttons.push(dvButton(fnhText(st, 'btn_accept'), 'green', '/dune_found accept'))
  } else if (stage == 'work') buttons = FND_MISSIONS[st.f].card(s, p, key, st) || []
  else if (stage == 'buy') {
    p.tell(TR('found.g.buy', fndWho(st.f), String(FND.price)).color('gold'))
    buttons.push(dvButton('found.btn_buy', 'green', '/dune_found buy'))
  }
  if (buttons.length) dvTellraw(s, p, buttons)
}
function fndHouseAccept(s, p, key, st) {
  const team = fndTeam(s, key)
  st.m = 1
  st.n = 0
  st.x = null
  fnhBegin(s, key, st, p)
  fndSave(s, key, st)
  fnhSay(team, st, 'accepted', 'green')
  fndHouseCard(s, p)
}
function fnhBegin(s, key, st, p) {
  const home = fnhHome(s, st) || { x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) }
  st.x = FND_MISSIONS[st.f].start(s, st, home)
  st.x.home = home
}
// a button of somebody of the mission
function fndHouseDo(s, p, what) {
  const key = fndKey(p), st = fndState(s, key)
  if (fndStage(st) != 'work' || !st.x || !FND_MISSIONS[st.f].act) return
  FND_MISSIONS[st.f].act(s, p, key, st, what)
  fndSave(s, key, st)
}
// once a second and by team
function fndHouseSecond(s, key, st) {
  const team = fndTeam(s, key), mission = FND_MISSIONS[st.f]
  if (mission.idle) mission.idle(s, team)
  if (fndStage(st) != 'work' || !team.length) return
  const before = JSON.stringify(st)
  if (!st.x) fnhBegin(s, key, st, team[0])
  mission.second(s, key, st, team, fnhLook(s, key, st, team))
  if (JSON.stringify(st) != before) fndSave(s, key, st)
}
// a click on somebody of a mission
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server, en = e.target
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || !en.tags.contains('dune_fnd') || !fndDue(p) || fndHouse(p) == 'atreides') return
  const key = fndKey(p), st = fndState(s, key)
  if (fndStage(st) != 'work' || !st.x || !FND_MISSIONS[st.f].talk) return
  let what = ''
  const mine = fnhTag(key, st, '')
  en.getTags().forEach(t => { if (String(t).indexOf(mine) == 0) what = String(t).substring(mine.length) })
  if (!what) return
  FND_MISSIONS[st.f].talk(s, p, key, st, en, what)
  fndSave(s, key, st)
})

const FND_MISSIONS = {}

// ---------- House Harkonnen: the three shifts ----------
// Each shift that stopped work is fed (bread) or broken (a fight). Who was broken joins the one who stirs them.
const FNH_REBEL = ['found.har.rebel', 'harkonnen/mechanist', 'minecraft:iron_pickaxe']
FND_MISSIONS.harkonnen = {
  start: (s, st, home) => ({ s: [0, 1, 2].map(i => Object.assign(fnhDraw(s, st, home, 70, 120, i / 3, 0.25), { d: 0, w: {} })), b: 0, w: {} }),
  card: (s, p, key, st) => {
    const left = st.x.s.filter(a => a.d != 1)
    if (st.x.c) { p.tell(TR('found.har.card_chief').color('gold')); fnhAt([p], TR('found.har.chief_at'), st.x.c); return [] }
    p.tell(TR('found.har.card_shifts', String(3 - left.length), String(FNH.feed)).color('gold'))
    left.forEach(a => fnhAt([p], TR('found.har.shift_at'), a))
    return []
  },
  talk: (s, p, key, st, en, what) => {
    const i = Number(what.substring(1)), at = what[0] == 's' ? st.x.s[i] : null
    if (!at || at.d) return
    errSay(p, en, TR('found.har.ask_' + i).color('white'))
    dvTellraw(s, p, [dvButton('found.har.btn_feed', 'green', '/dune_found feed ' + i, String(FNH.feed)), '  ', dvButton('found.har.btn_break', 'red', '/dune_found break ' + i)])
  },
  act: (s, p, key, st, what) => {
    const m = /^(feed|break)([0-2])$/.exec(what), at = m ? st.x.s[Number(m[2])] : null, team = fndTeam(s, key)
    if (!at || at.d || at.y === undefined || !fnhNear([p], st, at, 10).length) return
    if (m[1] == 'break') {
      at.d = 2
      fnhSay(team, st, 'broken', 'red')
      return
    }
    if (dvCount(p, 'minecraft:bread') < FNH.feed) { p.tell(TR('found.har.no_bread', String(FNH.feed)).color('red')); return }
    s.runCommandSilent(`clear ${p.username} minecraft:bread ${FNH.feed}`)
    fnhShift(st, at, team, 'fed')
  },
  second: (s, key, st, team, live) => {
    const x = st.x, more = Math.max(0, fnhNear(team, st, x.c || x.home, 400).length - 1)
    x.s.forEach((at, i) => {
      let tag = fnhTag(key, st, 's' + i)
      if (at.d == 1) { if (!fnhNear(team, st, at, 20).length) fnhDrop(live, tag); return }   // back to work once nobody looks
      if (!fnhSettle(s, st, at, team, TR('found.har.shift_at'))) return
      if (!at.d) {
        fnhFolk(s, key, st, team, live, at, 's' + i, [['found.har.leader', 'harkonnen/mechanist', 0, 0, 180], ['found.har.hand', 'harkonnen/citizen', -2, 1, 210], ['found.har.hand', 'harkonnen/citizen', 2, 1, 150]])
        return
      }
      fnhDrop(live, tag)
      if (fnhFight(s, st, team, live, at, at.w, { tag: fnhTag(key, st, 'f' + i), house: 'harkonnen', n: 3 + more, dress: FNH_REBEL }) != 'won') return
      x.b++
      fnhShift(st, at, team, 'beaten')
    })
    if (!x.c) {
      if (x.s.some(a => a.d != 1)) return
      x.c = fnhDraw(s, st, x.home, 190, 240)
      fnhSay(team, st, x.b ? 'chief_angry' : 'chief', 'gold')
      fnhAt(team, TR('found.har.chief_at'), x.c)
      return
    }
    if (!fnhSettle(s, st, x.c, team, TR('found.har.chief_at'))) return
    const was = x.w.o, now = fnhFight(s, st, team, live, x.c, x.w, { tag: fnhTag(key, st, 'c'), house: 'harkonnen', n: 3 + x.b + 2 * more, dress: FNH_REBEL,
      chief: true, chiefDress: ['found.har.chief_name', 'harkonnen/mechanist', 'minecraft:iron_axe'] })
    if (!was && x.w.o) fnhSay(team, st, 'chief_fight', 'red')
    if (now == 'won') { fnhDrop(live, fnhTag(key, st, 'c')); fnhDone(s, st, team, 'chief_down') }
    else if (!now) fnhGlow(s, st, x.c, 'campfire_signal_smoke')
  }
}
function fnhShift(st, at, team, said) {
  at.d = 1
  st.n = st.x.s.filter(a => a.d == 1).length
  fnhSay(team, st, said, 'green')
  fndTell(team, TR('found.har.count', String(st.n), '3').color('yellow'))
}

