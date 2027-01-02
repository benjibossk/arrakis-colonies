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
// The height of a place is known once somebody is near. No good ground: another place close by, said once, or
// the ground as it is. True when the place stands.
function fnhSettle(s, st, at, team, name) {
  if (at.y !== undefined) return true
  const p = fnhNear(team, st, at, FNH.near)[0]
  if (!p || p.level.isPositionEntityTicking(new FrontPos(at.x, Math.floor(p.y), at.z)) != true) return false
  let g = fnhFlat(p.level, at, 14)
  if (!g && !at.n) {
    at.n = 1   // once: the place never wanders, and the player hears of it once
    for (let i = 0; i < FNH.draws && !g; i++) g = fnhFlat(p.level, fnhDraw(s, st, at, 24, 40), 14)
    if (g) {
      at.x = g.x
      at.z = g.z
      fndTell(team, TR('found.g.moved').color('gold'))
      fnhAt(team, name, at)
      return false
    }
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

// ---------- the Fremen: water ----------
// The camp of the water-master: near the landing site of the Fremen, at the port of Arrakis if there is none.
function fnhCampRead(s) { try { return JSON.parse(String(s.persistentData.getString('dune_found_camp')) || 'null') } catch (err) { return null } }
function fnhCamp(s) { const c = fnhCampRead(s); return c && c.at ? c.at : landAll(s).fremen || null }
const FNH_MASTER = 'dune_npc_fnd_water'
const fnhCampLook = { n: 0, gone: 0 }
// each second with a Fremen who is still asked: set once, then set again when somebody is missing
function fnhCampFolk(s, team) {
  if (++fnhCampLook.n % 5) return
  const level = s.getLevel('dune:arrakis'), site = landAll(s).fremen
  let camp = fnhCampRead(s)
  if (!site) landReady(s, 'fremen')   // dune_landing.js
  const from = camp ? camp.at : site || dvStored(s, 'arrakis')
  const p = from ? team.filter(q => String(q.level.dimension) == 'dune:arrakis' && fnhFar(q, from) <= FNH.near)[0] : null
  if (!p || level.isPositionEntityTicking(new FrontPos(from.x, from.y, from.z)) != true) return
  if (!camp) {
    camp = { at: { x: from.x, y: from.y, z: from.z }, p: [] }
    for (let i = 0; i < 60 && camp.p.length < 5; i++) {
      let g = errSpot(level, from, site ? 3 : 8, 12)
      if (g && Math.abs(g.y - from.y) <= (i < 40 ? 1 : 4) && camp.p.every(o => Math.hypot(o[0] - g.x, o[2] - g.z) >= 3)) camp.p.push([g.x, g.y, g.z])
    }
    if (camp.p.length < 5) return
    camp.at = { x: camp.p[0][0], y: camp.p[0][1], z: camp.p[0][2] }
    s.persistentData.putString('dune_found_camp', JSON.stringify(camp))
    fnhCampLook.gone = FNH.gone
  }
  let here = 0
  level.getEntities().forEach(en => { if (en.isAlive() && (en.tags.contains(FNH_MASTER) || en.tags.contains('dune_npc_fnd_asker'))) here++ })
  fnhCampLook.gone = here >= 5 ? 0 : fnhCampLook.gone + 1
  if (fnhCampLook.gone < FNH.gone) return
  fnhCampLook.gone = 0
  const run = c => s.runCommandSilent('execute in dune:arrakis run ' + c)
  run(`kill @e[type=minecraft:villager,tag=${FNH_MASTER}]`)
  run('kill @e[type=minecraft:villager,tag=dune_npc_fnd_asker]')
  camp.p.forEach((o, i) => {
    let yaw = Math.round(Math.atan2(camp.at.x - o[0], o[2] - camp.at.z) * 180 / Math.PI) + 180
    run(i ? fnhAsker('fremen', 'fnd_asker', o[0] + 0.5, o[1], o[2] + 0.5, yaw % 360) : fnhPerson('found.fre.master', 'fremen/noble', o[0] + 0.5, o[1], o[2] + 0.5, 180, [FNH_MASTER]))
  })
}
const fnhWater = p => p.persistentData.getInt('dune_found_water')
const fnhSetWater = (p, n) => p.persistentData.putInt('dune_found_water', Math.max(0, Math.min(FNH.carry, n)))
const fnhNight = s => Number(s.overworld().dayTime()) % 24000 >= 13000
FND_MISSIONS.fremen = {
  idle: fnhCampFolk,
  start: (s, st, home) => ({ w: [0, 1, 2].map(i => Object.assign(fnhDraw(s, st, home, 80, 140, i / 3, 0.25), { h: FNH.well, w: {} })), d: 0, k: 0, c2: 0, cw: {} }),
  // the water carried is poured when the card is asked for: nothing to press
  card: (s, p, key, st) => {
    const x = st.x, team = fndTeam(s, key)
    let n = fnhWater(p)
    if (x.c && !x.cw.won) n = 0   // the stolen water first
    if (n > 0) {
      fnhSetWater(p, 0)
      if (x.c) x.c2 = Math.min(FNH.cistern, x.c2 + n)
      else x.d = Math.min(FNH.water, x.d + n)
      fndTell(team, TR('found.fre.poured', p.username, String(n)).color('yellow'))
      if (x.c && x.c2 >= FNH.cistern) { fnhUnmark(s, st, x.c); fnhDone(s, st, team, 'home'); fndSave(s, key, st); return [] }
      if (!x.c && x.d >= FNH.water) {
        st.n = 1
        x.w.forEach(a => fnhUnmark(s, st, a))
        x.c = fnhDraw(s, st, x.home, 190, 240)
        fnhSay(team, st, 'stolen', 'gold')
      }
      fndSave(s, key, st)
    }
    if (x.c) {
      p.tell(TR('found.fre.card_cistern', String(x.c2), String(FNH.cistern)).color('gold'))
      fnhAt([p], TR('found.fre.cistern_at'), x.c)
      return []
    }
    p.tell(TR('found.fre.card_water', String(x.d), String(FNH.water)).color('gold'))
    x.w.forEach(a => fnhAt([p], TR('found.fre.well_at'), a))
    return []
  },
  second: (s, key, st, team, live) => {
    const x = st.x, more = Math.max(0, team.length - 1)
    x.k++
    // the sun drinks what is carried
    if (x.k % (fnhNight(s) ? 24 : 12) == 0) team.forEach(p => { if (fnhWater(p) > 0) { fnhSetWater(p, fnhWater(p) - 1); fnhBar(s, p, 'found.fre.dried', 'gold', String(fnhWater(p)), String(FNH.carry)) } })
    team.forEach(p => { if (!p.isAlive()) fnhSetWater(p, 0) })
    const spring = (at, all) => {
      fnhNear(team, st, at, 3).forEach(p => {
        if (fnhWater(p) >= FNH.carry) { fnhBar(s, p, 'found.fre.full', 'green', String(FNH.carry)); return }
        if (!p.isCrouching()) { fnhBar(s, p, 'found.fre.kneel', 'aqua'); return }
        if (!all && at.h <= 0) { fnhBar(s, p, 'found.fre.dry', 'gold'); return }
        if (!all) at.h--
        fnhSetWater(p, fnhWater(p) + 1)
        fnhBar(s, p, 'found.fre.drawn', 'aqua', String(fnhWater(p)), String(FNH.carry))
      })
    }
    if (!x.c) {
      x.w.forEach((at, i) => {
        if (x.k % 10 == 0) at.h = Math.min(FNH.well, at.h + 1)
        if (!fnhNear(team, st, at, FNH.near).length || !fnhSettle(s, st, at, team, TR('found.fre.well_at'))) return
        fnhMark(s, st, at, 'water_cauldron[level=3]')
        fnhGlow(s, st, at, 'dripping_water')
        spring(at, false)
        // whoever draws water is seen: one patrol a well
        if (at.w.won || at.h >= FNH.well && !at.w.o) return
        let was = at.w.o, now = fnhFight(s, st, team, live, at, at.w, { tag: fnhTag(key, st, 'p' + i), house: 'harkonnen', n: 2 + more, min: 9, max: 18 })
        if (!was && at.w.o) fnhSay(team, st, 'patrol', 'red')
        if (now == 'won') at.w.won = 1
      })
      return
    }
    if (!fnhNear(team, st, x.c, FNH.near).length || !fnhSettle(s, st, x.c, team, TR('found.fre.cistern_at'))) return
    fnhMark(s, st, x.c, 'water_cauldron[level=3]')
    fnhGlow(s, st, x.c, 'dripping_water')
    if (x.cw.won) { spring(x.c, true); return }
    const was = x.cw.o
    if (fnhFight(s, st, team, live, x.c, x.cw, { tag: fnhTag(key, st, 'c'), house: 'harkonnen', n: fndGuards(team.length) }) == 'won') { x.cw.won = 1; fnhSay(team, st, 'freed', 'green') }
    else if (!was && x.cw.o) fnhSay(team, st, 'guards', 'red')
  }
}
// the block that shows a place: set when it is missing, taken away at the end
function fnhMark(s, st, at, block) {
  if (!at.m) { fnhRun(s, st, `setblock ${at.x} ${at.y} ${at.z} ${block} replace`); at.m = 1 }
}
function fnhUnmark(s, st, at) {
  if (at.m) fnhRun(s, st, `setblock ${at.x} ${at.y} ${at.z} air`)
  at.m = 0
}

// ---------- House Corrino: the ordeal ----------
// Five banners in order, each leg against time; then three duels and a captain in the ring. Time is counted while
// somebody of the team plays, so leaving the game loses nothing but the leg.
const fnhLeg = (a, b, late) => Math.round(Math.hypot(a.x - b.x, a.z - b.z) / 4) + FNH.margin + FNH.grace * late
const FNH_FLAG = 'white_banner[rotation=8]{patterns:[{pattern:"dune:maison_corrino_toile",color:"white"}]}'
FND_MISSIONS.corrino = {
  start: (s, st, home) => {
    const turn = Math.random()
    return { p: [0, 1, 2, 3, 4].map(i => fnhDraw(s, st, home, 75, 100, turn + i * 0.14, 0.04)), i: 0, t: 0, l: 0, v: 0, d: 0, e: 0, w: {} }
  },
  card: (s, p, key, st) => {
    const x = st.x
    if (x.r) { p.tell(TR('found.cor.card_ring', String(x.d), String(FNH.duels + 1)).color('gold')); fnhAt([p], TR('found.cor.ring_at'), x.r); return [] }
    p.tell(TR('found.cor.card_run').color('gold'))
    fnhAt([p], TR('found.cor.post_at', String(x.i + 1), '5'), x.p[x.i])
    return []
  },
  second: (s, key, st, team, live) => {
    const x = st.x
    if (!x.r) {
      let at = x.p[x.i]
      if (x.i) {
        x.t--
        team.forEach(p => fnhBar(s, p, 'found.cor.clock', x.t > 10 ? 'gold' : 'red', String(x.i + 1), '5', String(Math.max(0, x.t)), String(Math.round(fnhFar(p, at)))))
        if (x.t <= 0) {
          x.i = 0
          x.l = Math.min(6, x.l + 1)
          fnhSay(team, st, 'late', 'red')
          fnhAt(team, TR('found.cor.post_at', '1', '5'), x.p[0])
          return
        }
      }
      if (!fnhNear(team, st, at, FNH.near).length) return
      if (!fnhSettle(s, st, at, team, TR('found.cor.post_at', String(x.i + 1), '5'))) return
      if (!at.m) fnhRun(s, st, `setblock ${at.x} ${at.y + 1} ${at.z} ${FNH_FLAG}`)
      fnhMark(s, st, at, 'polished_deepslate_wall')
      fnhGlow(s, st, at)
      if (!fnhNear(team, st, at, 4).length) return
      if (x.i < 4) {
        x.t = fnhLeg(at, x.p[x.i + 1], x.l)
        x.i++
        fndTell(team, TR('found.cor.next', String(x.t)).color('yellow'))
        fnhAt(team, TR('found.cor.post_at', String(x.i + 1), '5'), x.p[x.i])
        return
      }
      x.p.forEach(a => { if (a.m) fnhRun(s, st, `setblock ${a.x} ${a.y + 1} ${a.z} air`); fnhUnmark(s, st, a) })
      st.n = 1
      x.r = fnhDraw(s, st, x.home, 55, 80, Math.random(), 0.2)
      fnhSay(team, st, 'run_done', 'green')
      fnhAt(team, TR('found.cor.ring_at'), x.r)
      return
    }
    if (!fnhNear(team, st, x.r, FNH.near).length || !fnhSettle(s, st, x.r, team, TR('found.cor.ring_at'))) return
    fnhMark(s, st, x.r, 'polished_deepslate_wall')
    for (let i = 0; i < 12; i++) {
      let a = i / 12 * FNH_TURN, px = x.r.x + 0.5 + Math.cos(a) * FNH.ring, pz = x.r.z + 0.5 + Math.sin(a) * FNH.ring
      fnhRun(s, st, `particle minecraft:flame ${px.toFixed(1)} ${fnhHigh(s.getLevel(fnhDim(st)), Math.floor(px), Math.floor(pz)) + 0.4} ${pz.toFixed(1)} 0.1 0.3 0.1 0 4 force`)
    }
    const inside = fnhNear(team, st, x.r, FNH.ring), last = x.d >= FNH.duels, tag = fnhTag(key, st, 'd')
    if (!inside.length) {
      // the ring is left: the duel counts for nothing and starts again
      if (x.w.o && ++x.v > 5) {
        fnhDrop(live, tag)
        fnhDrop(live, tag + '_c')
        x.w = {}
        x.e = 0
        fnhSay(team, st, 'void', 'red')
      }
      return
    }
    x.v = 0
    if (!x.w.o && ++x.e < 5) { inside.forEach(p => fnhBar(s, p, 'found.cor.ready', 'gold', String(5 - x.e))); return }
    const was = x.w.o
    const now = fnhFight(s, st, team, live, x.r, x.w, { tag: tag, house: 'corrino', n: last ? Math.max(1, inside.length - 1) : inside.length, min: 4, max: 8, chief: last })
    if (!was && x.w.o) fnhSay(inside, st, last ? 'captain' : 'duel', 'red')
    if (now != 'won') return
    x.w = {}
    x.e = 0
    x.d++
    if (x.d > FNH.duels) { fnhUnmark(s, st, x.r); fnhDone(s, st, team, 'proved') }
    else fndTell(team, TR('found.cor.won', String(x.d), String(FNH.duels + 1)).color('green'))
  }
}

// ---------- the Bene Gesserit: the one who lies ----------
// Three sisters say the truth. Two were together, one was alone elsewhere; the liar puts herself where the two were, and
// they do not know of her. q[i]: [room, the one she was with or -1].
function fnhWitness() {
  const mix = n => { let l = [], out = []; for (let i = 0; i < n; i++) l.push(i); while (l.length) out.push(l.splice(Math.floor(Math.random() * l.length), 1)[0]); return out }
  const who = mix(4), room = mix(4), q = []
  q[who[0]] = [room[0], who[1]]
  q[who[1]] = [room[0], who[0]]
  q[who[2]] = [room[1], -1]
  q[who[3]] = [room[0], Math.random() < 0.5 ? who[0] : -1]
  return { q: q, liar: who[3], h: [0, 0, 0, 0] }
}
const fnhSister = i => TR('found.ben.sis_' + i)
const fnhSaid = (x, i) => x.q[i][1] < 0 ? TR('found.ben.alone', fnhSister(i), TR('found.ben.room_' + x.q[i][0])) : TR('found.ben.with', fnhSister(i), TR('found.ben.room_' + x.q[i][0]), fnhSister(x.q[i][1]))
FND_MISSIONS.bene_gesserit = {
  start: (s, st, home) => Object.assign({ s: [0, 1, 2, 3].map(i => fnhDraw(s, st, home, 45, 80, i / 4, 0.18)), l: 0, e: 0, w: {} }, fnhWitness()),
  card: (s, p, key, st) => {
    const x = st.x, buttons = []
    if (x.c) {
      p.tell(TR('found.ben.card_meet').color('gold'))
      fnhAt([p], TR('found.ben.meet_at'), x.c)
      return []
    }
    p.tell(TR('found.ben.card_ask').color('gold'))
    x.h.forEach((heard, i) => { if (heard) p.tell(fnhSaid(x, i).color('white')); else fnhAt([p], fnhSister(i), x.s[i]) })
    if (x.h.every(h => !!h)) {
      p.tell(TR('found.ben.card_name').color('gold'))
      x.h.forEach((h, i) => { buttons.push('  '); buttons.push(dvButton('found.ben.btn_name', 'light_purple', '/dune_found name ' + i, TO('found.ben.sis_' + i))) })
    }
    return buttons
  },
  talk: (s, p, key, st, en, what) => {
    const x = st.x, i = Number(what.substring(1)), team = fndTeam(s, key)
    if (what[0] != 's' || x.c) return
    p.tell(fnhSaid(x, i).color('white'))
    if (x.h[i]) return
    x.h[i] = 1
    fndTell(team, TR('found.ben.heard', String(x.h.filter(h => !!h).length), '4').color('yellow'))
    if (x.h.every(h => !!h)) fnhSay(team, st, 'all_heard', 'green')
  },
  act: (s, p, key, st, what) => {
    const x = st.x, m = /^name([0-3])$/.exec(what), team = fndTeam(s, key)
    if (!m || x.c || !x.h.every(h => !!h)) return
    if (!fndAtOfficer(p)) { p.tell(TR('found.g.officer_far', fndWho(st.f)).color('red')); return }
    if (Number(m[1]) != x.liar) {
      Object.assign(x, fnhWitness())
      fnhSay(team, st, 'wrong', 'red')
      return
    }
    st.n = 1
    x.c = fnhDraw(s, st, x.home, 190, 240)
    fndTell(team, TR('found.ben.right', fnhSister(x.liar)).color('green'))
    fnhAt(team, TR('found.ben.meet_at'), x.c)
  },
  second: (s, key, st, team, live) => {
    const x = st.x
    if (!x.c) {
      x.s.forEach((at, i) => {
        if (fnhSettle(s, st, at, team, fnhSister(i))) fnhFolk(s, key, st, team, live, at, 's' + i, [['found.ben.sis_' + i, 'benegesserit/citizen', 0, 0, i * 90]])
      })
      return
    }
    x.s.forEach((at, i) => { if (!fnhNear(team, st, at, 20).length) fnhDrop(live, fnhTag(key, st, 's' + i)) })
    if (!fnhSettle(s, st, x.c, team, TR('found.ben.meet_at'))) return
    const tag = fnhTag(key, st, 'm'), band = fnhTag(key, st, 'c')
    if (!x.seen && x.l < FNH.listen) {
      if (!fnhFolk(s, key, st, team, live, x.c, 'm', [['found.ben.envoy', 'harkonnen/noble', 0, 0, 180], ['found.ben.envoy', 'harkonnen/knight', 2, 2, 135], ['found.ben.envoy', 'harkonnen/knight', -2, 2, 225]])) return
      let ears = fnhNear(team, st, x.c, FNH.ear)
      let loud = ears.filter(p => !p.isCrouching() || fnhFar(p, x.c) < FNH.close)
      x.e = loud.length ? x.e + 1 : 0
      if (x.e >= 2) { x.seen = 1; fnhSay(team, st, 'seen', 'red') }
      else if (loud.length) loud.forEach(p => fnhBar(s, p, 'found.ben.hush', 'red'))
      else if (ears.length) {
        x.l++
        ears.forEach(p => fnhBar(s, p, 'found.ben.listen', 'light_purple', String(x.l), String(FNH.listen)))
        if (x.l >= FNH.listen) fnhSay(team, st, 'learned', 'green')
      }
      return
    }
    // heard to the end, fewer of them are left to stop
    fnhDrop(live, tag)
    if (fnhFight(s, st, team, live, x.c, x.w, { tag: band, house: 'harkonnen', n: x.seen ? fndGuards(team.length) : 2 + team.length - 1 }) == 'won') fnhDone(s, st, team, 'silenced')
  }
}

// ---------- the smugglers: the seized cargo ----------
// Two guards a crate, back to back with nothing: both turn the same way, so there is always a side they do not see.
// The crate is taken by standing at it, and carried slowly; whoever falls or leaves loses it back to its place.
function fnhWatch(s, key, st, team, live, at, what) {
  const tag = fnhTag(key, st, what)
  if (!fnhFolk(s, key, st, team, live, at, what, [['found.smu.guard', 'corrino/knight', -2, 0, 0], ['found.smu.guard', 'corrino/knight', 2, 0, 0]])) return false
  const near = fnhNear(team, st, at, FNH.near)
  if (!near.length) return false
  at.a = ((at.a || 0) + FNH.turn) % 360
  fnhRun(s, st, `execute as @e[type=minecraft:villager,tag=${tag}] at @s run tp @s ~ ~ ~ ${at.a} 0`)
  const caught = near.filter(p => (live[tag] || []).some(en => fnhSees(en, at.a, p)))
  at.e = caught.length ? (at.e || 0) + 1 : 0
  caught.forEach(p => fnhBar(s, p, 'found.smu.glance', 'red'))
  return at.e >= 2
}
// yaw 0 looks to +z and turns towards -x
function fnhSees(en, yaw, p) {
  const dx = p.x - en.x, dz = p.z - en.z, far = Math.hypot(dx, dz)
  if (far > (p.isCrouching() ? FNH.low : FNH.sight)) return false
  const off = Math.abs(((Math.atan2(-dx, dz) * 180 / Math.PI - yaw) % 360 + 540) % 360 - 180)
  return off <= FNH.cone
}
const fnhHands = (x, p) => (x.r ? [x.r] : x.c).some(a => a.d == 2 && a.by == String(p.uuid))
FND_MISSIONS.smugglers = {
  start: (s, st, home) => ({ c: [0, 1, 2].map(i => Object.assign(fnhDraw(s, st, home, 80, 130, i / 3, 0.25), { d: 0, a: i * 120, w: {} })) }),
  card: (s, p, key, st) => {
    const x = st.x, done = x.c.filter(a => a.d == 3).length
    if (x.r) { p.tell(TR('found.smu.card_book').color('gold')); if (x.r.d != 2) fnhAt([p], TR('found.smu.book_at'), x.r); return [] }
    p.tell(TR('found.smu.card_crates', String(done), '3').color('gold'))
    x.c.forEach(a => { if (a.d < 2) fnhAt([p], TR('found.smu.crate_at'), a) })
    return []
  },
  second: (s, key, st, team, live) => {
    const x = st.x, places = x.r ? [x.r] : x.c, name = x.r ? 'found.smu.book_at' : 'found.smu.crate_at'
    places.forEach((at, i) => fnhCrate(s, key, st, team, live, at, (x.r ? 'r' : 'g') + i, name))
    if (!x.r && x.c.every(a => a.d == 3)) {
      st.n = 3
      x.r = Object.assign(fnhDraw(s, st, x.home, 190, 240), { d: 0, a: 0, w: {} })
      fnhSay(team, st, 'book', 'gold')
      fnhAt(team, TR('found.smu.book_at'), x.r)
    } else if (x.r && x.r.d == 3) fnhDone(s, st, team, 'burnt')
  }
}
// d: 0 guarded, 1 the guards are awake or down, 2 carried by at.by, 3 brought home
function fnhCrate(s, key, st, team, live, at, what, name) {
  const x = st.x, more = Math.max(0, team.length - 1), big = what[0] == 'r', tag = fnhTag(key, st, what)
  if (at.d == 3) return
  if (at.d == 2) {
    let q = team.filter(p => String(p.uuid) == at.by)[0]
    if (!q || !q.isAlive() || String(q.level.dimension) != fnhDim(st)) {
      at.d = at.w.won ? 1 : 0
      at.by = ''
      at.m = 0
      fndTell(team, TR('found.smu.lost').color('red'))
      fnhAt(team, TR(name), at)
      return
    }
    s.runCommandSilent(`effect give ${q.username} minecraft:slowness 3 ${big ? 0 : 1} true`)
    fnhBar(s, q, 'found.smu.carry', 'gold', String(Math.round(fnhFar(q, x.home))))
    // the boss of Arrakis stands 6 west and 12 south of the counter (DV_SMUGGLERS)
    if (!fnhNear([q], st, { x: x.home.x - 6, z: x.home.z + 12 }, 7).length) return
    at.d = 3
    at.by = ''
    if (!big) {
      st.n = x.c.filter(a => a.d == 3).length
      fndTell(team, TR('found.smu.brought', q.username, String(st.n), '3').color('green'))
    }
    return
  }
  if (!fnhSettle(s, st, at, team, TR(name))) return
  const near = fnhNear(team, st, at, FNH.near)
  if (!near.length) return
  fnhMark(s, st, at, big ? 'lectern' : 'barrel[facing=up]')
  fnhGlow(s, st, at)
  if (!at.d && fnhWatch(s, key, st, team, live, at, what)) { at.d = 1; fnhSay(team, st, 'awake', 'red') }
  if (at.d == 1 && !at.w.won) {
    fnhDrop(live, tag)
    if (fnhFight(s, st, team, live, at, at.w, { tag: tag + 'f', house: 'corrino', n: big ? fndGuards(team.length) : 2 + more, min: 2, max: 7 }) != 'won') return
    at.w.won = 1
    fnhSay(team, st, 'clear', 'green')
  }
  const taker = fnhNear(near, st, at, 2.5).filter(p => !fnhHands(x, p))[0]
  if (taker) fnhBar(s, taker, 'found.smu.lift', 'aqua')
  if (!fnhStay(at, 't', !!taker, FNH.lift)) return
  at.t = 0
  at.by = String(taker.uuid)
  fnhUnmark(s, st, at)
  fnhDrop(live, tag)
  at.s = 0
  at.d = 2
  fndTell(team, TR(big ? 'found.smu.book_taken' : 'found.smu.taken', taker.username).color('green'))
}
