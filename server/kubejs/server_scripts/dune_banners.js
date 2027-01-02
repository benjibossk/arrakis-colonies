// The call of the banners, in the game (rules: dune_banners_engine.js). Open; an operator closes it with
// /dune_banners off. A war chief of the depot's House stands at the camp of the great battle with a signal fire.
// Whoever has it lit gathers a host: colonies answer at the chief, villages at their own chief (dune_villages.js).
// No soldier is ever spawned here: a company only adds figures to the reserve of the battle (dune_battle_engine.js),
// so the field and front caps of dune_battle.js stay as they are. Buttons run commands, and each command checks
// that the player stands before the right NPC.

const LVB_LOOK = { atreides: 'pnj/atreidesofficer', harkonnen: 'pnj/harkonnenofficer', corrino: 'pnj/sardaukarbashar', fremen: 'pnj/fremennaib', smugglers: 'pnj/smugglerboss' }
// the cloth of each House (data/dune/banner_pattern)
const LVB_FLAG = { atreides: 'atreides', harkonnen: 'harkonnen', corrino: 'corrino', fremen: 'fremen', smugglers: 'contrebande' }
const LVB_SEE = 64, LVB_REACH = 8, LVB_FLAGS = 10, LVB_BREAD = 32

const lvbOn = s => s.persistentData.getBoolean('dune_banners_on')
const lvbHost = s => frontJson(s, 'dune_banners', null)
const lvbKeep = (s, h) => frontKeep(s, 'dune_banners', h)
const lvbScene = s => frontJson(s, 'dune_banners_post', { n: 0, post: null, trash: [] })
const lvbMine = (h, p) => planTeam(p).some(id => h.team.indexOf(id) >= 0)
const lvbOnline = (s, h) => h.team.some(id => !!frontOnline(s, id))
const lvbTeamTell = (s, h, text) => h.team.forEach(id => { let q = frontOnline(s, id); if (q) q.tell(text) })
const lvbNear = (s, p) => {
  const post = lvbScene(s).post
  return post && frontFar(p, post.x, post.z) <= LVB_REACH && Math.abs(p.y - post.y) <= 6 && getFaction(p) == post.house ? post : null
}

// ---------- the chief, the signal fire and the banners at the camp ----------
function lvbChief(s, scene, post) {
  if (apuAround(s, post, 4, ['lvb_g' + scene.n]).length) return
  const site = battleSite(s), yaw = Math.round(Math.atan2(post.x - site.x, site.z - post.z) * 180 / Math.PI)
  frontRun(s, `summon minecraft:villager ${post.x + 0.5} ${post.y} ${post.z + 0.5} {UUID:[I;1095783758,${scene.n},${post.x},${post.z}],NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,Offers:{Recipes:[]},` +
    `Rotation:[${yaw}f,0f],CustomNameVisible:1b,CustomName:'{"translate":"dune.lvb.chief","insertion":"dune:${LVB_LOOK[post.house]}"}',Tags:["lvb_chief","lvb_g${scene.n}"]}`)
}
const lvbSet = (s, at, from, to) => frontRun(s, `execute if block ${at.x} ${at.y} ${at.z} ${from} run setblock ${at.x} ${at.y} ${at.z} ${to}`)
// What a former post has left behind goes away when its ground is loaded again
function lvbSweep(s, scene) {
  scene.trash = scene.trash.filter(t => {
    if (!apuLoaded(s, t.x, t.z)) return true
    if (t.b == 'chief') apuAround(s, t, 4, ['lvb_g' + t.n]).forEach(en => en.discard())
    else lvbSet(s, t, t.b, 'minecraft:air')
    return false
  })
}
const lvbY = (s, site, at) => lvbFloor(site.y, battleY(s, at), y => frontLevel(s).getBlock(at.x, y, at.z).blockState.blocksMotion() == true)
function lvbStage(s) {
  const scene = lvbScene(s), was = JSON.stringify(scene)
  const site = battleSite(s), d = battleDepot(s)
  // a camp nobody has armed yet has no House: the chief is then of the first sworn player who comes near
  const near = site ? joueurs(s).filter(p => LVB_LOOK[getFaction(p)] && frontFar(p, site.x, site.z) <= LVB_SEE) : []
  const house = d.house || (scene.post ? scene.post.house : near.length ? getFaction(near[0]) : '')
  const wanted = lvbOn(s) && site && !site.idle && site.y !== null && LVB_LOOK[house] ? house : ''
  let post = scene.post
  if (post && (post.house != wanted || post.sx != site.x || post.sz != site.z)) {
    scene.trash.push({ b: 'chief', n: scene.n, x: post.x, y: post.y, z: post.z }, { b: 'minecraft:campfire', x: post.fire.x, y: post.fire.y, z: post.fire.z })
    post.flags.forEach(f => scene.trash.push(f))
    scene.post = post = null
  }
  lvbSweep(s, scene)
  if (wanted && near.some(p => getFaction(p) == wanted)) {
    if (!post) {
      let at = battleAt(site, -4, -5), fire = battleAt(site, -6, -5)
      if (apuLoaded(s, at.x, at.z) && apuLoaded(s, fire.x, fire.z)) {
        fire.y = lvbY(s, site, fire)
        scene.n++
        scene.post = post = { house: wanted, sx: site.x, sz: site.z, x: at.x, y: lvbY(s, site, at), z: at.z, fire: fire, flags: [] }
        frontRun(s, `setblock ${fire.x} ${fire.y} ${fire.z} minecraft:campfire[lit=false] keep`)
      }
    }
    if (post && apuLoaded(s, post.x, post.z)) {
      lvbChief(s, scene, post)
      lvbBanners(s, post, site)
    }
  }
  if (JSON.stringify(scene) != was) frontKeep(s, 'dune_banners_post', scene)
}
// the fire burns while the House has a host, and one banner stands for each company at the camp
function lvbBanners(s, post, site) {
  const h = lvbHost(s), mine = h && h.house == post.house
  const n = mine ? Math.min(LVB_FLAGS, lvbHere(h).length) : 0, block = 'minecraft:white_banner'
  if (mine) lvbSet(s, post.fire, 'minecraft:campfire[lit=false]', 'minecraft:campfire[lit=true,signal_fire=true]')
  else lvbSet(s, post.fire, 'minecraft:campfire[lit=true]', 'minecraft:campfire[lit=false]')
  while (post.flags.length > n) {
    let f = post.flags.pop()
    lvbSet(s, f, f.b, 'minecraft:air')
  }
  while (post.flags.length < n) {
    let at = battleAt(site, -8, 2 * post.flags.length - 8)
    if (!apuLoaded(s, at.x, at.z)) return
    at.y = lvbY(s, site, at)
    at.b = block
    frontRun(s, `setblock ${at.x} ${at.y} ${at.z} ${block}{patterns:[{pattern:"dune:maison_${LVB_FLAG[post.house]}_toile",color:"white"}]} keep`)
    post.flags.push(at)
  }
}

// ---------- the host ----------
function lvbEnd(s, h, key) {
  const rest = frontJson(s, 'dune_banners_rest', {})
  lvbFought(h).forEach(k => { rest[k] = companyDay(s) })
  frontKeep(s, 'dune_banners_rest', rest)
  lvbKeep(s, null)
  lvbTeamTell(s, h, TR(key).color('gray'))
}
function lvbArrivals(s, h, list) {
  list.forEach(c => lvbTeamTell(s, h, TR('lvb.arrived', c.name, c.size).color('green')))
  if (list.length) joueurs(s).forEach(q => { if (lvbMine(h, q)) s.runCommandSilent(`execute as ${q.username} at @s run playsound minecraft:event.raid.horn neutral @s ~ ~ ~ 0.6 1`) })
}
function lvbSecond(s) {
  const h = lvbHost(s)
  if (!h) return
  const run = battleMem.run, online = lvbOnline(s, h)
  // the battle they were fed to is over (a battle not yet read again after a restart is still saved)
  if (!run && h.fight && String(s.persistentData.getString('dune_battle_run')) == '') return lvbEnd(s, h, 'lvb.disband')
  if (online) lvbArrivals(s, h, lvbClock(h, 1))
  if (run && run.b.house == h.house) {
    let b = run.b
    if (!h.fight) { h.fight = true; h.seen = b.t }
    let dt = Math.max(0, b.t - h.seen)
    h.seen = b.t
    if (online) {
      let e = lvbEat(h, b, dt), n = lvbFeed(h, b)
      if (e.hungry) lvbTeamTell(s, h, TR('lvb.hungry').color('red'))
      if (e.left) lvbTeamTell(s, h, TR('lvb.left', e.left.name).color('red'))
      if (n || e.left) battleSaveRun(s)
    }
  }
  lvbKeep(s, h)
}

// ---------- the war chief ----------
function lvbCard(s, p) {
  if (!lvbOn(s)) return p.tell(TR('lvb.closed').color('gray'))
  if (!lvbNear(s, p)) {
    let post = lvbScene(s).post
    return p.tell(TR(post && getFaction(p) != post.house && frontFar(p, post.x, post.z) <= LVB_REACH ? 'lvb.another' : 'lvb.far').color('gray'))
  }
  const h = lvbHost(s)
  if (!h || h.house != getFaction(p)) {
    p.tell(TR('lvb.hello').color('gold'))
    p.tell(TR('lvb.how').color('gray'))
    return dvTellraw(s, p, [dvButton('lvb.light', 'gold', '/dune_banners light')])
  }
  if (!lvbMine(h, p)) return p.tell(TR('lvb.another').color('gray'))
  p.tell(TR('lvb.host', lvbSoldiers(h), h.companies.length).color('gold'))
  h.companies.forEach(c => p.tell(c.here ? TR('lvb.line_here', c.name, c.left, c.size).color('white') : TR('lvb.line_way', c.name, c.size, Math.max(1, c.eta - h.clock)).color('gray')))
  if (!h.companies.length) p.tell(TR('lvb.none').color('gray'))
  p.tell(TR('lvb.food', Math.ceil(h.food), Math.round(h.coh)).color(h.food > 0 ? 'white' : 'red'))
  p.tell(TR('lvb.rule').color('gray'))
  const buttons = [dvButton('lvb.b_colony', 'green', '/dune_banners colony'), ' ', dvButton('lvb.b_food', 'yellow', '/dune_banners food')]
  if (!battleBusy()) buttons.push(' ', dvButton('lvb.b_leave', 'red', '/dune_banners leave'))
  dvTellraw(s, p, buttons)
}
function lvbLight(s, p) {
  if (!lvbOn(s) || !lvbNear(s, p)) return lvbCard(s, p)
  if (battleBusy()) return p.tell(TR('lvb.busy').color('red'))
  const old = lvbHost(s), house = getFaction(p)
  if (old && (old.house == house || lvbOnline(s, old))) return old.house == house ? lvbCard(s, p) : p.tell(TR('lvb.another').color('red'))
  // the camp takes this House, as at a levy (dune_battle.js)
  if (!battleChoose(s, p)) return
  if (old) lvbEnd(s, old, 'lvb.sent_home')
  lvbKeep(s, lvbNew(house, planTeam(p)))
  s.tell(TR('lvb.lit', TR('house.' + house)).color('gold'))
  lvbStage(s)
  lvbCard(s, p)
}
// The host of this player at the chief, or null with the reason told
function lvbAtChief(s, p) {
  const h = lvbOn(s) && lvbNear(s, p) ? lvbHost(s) : null
  if (h && h.house == getFaction(p) && lvbMine(h, p)) return h
  lvbCard(s, p)
  return null
}
// Each colony of the player with a barracks sends one company, paid as a levy is (dune_company.js)
function lvbColonies(s, p) {
  const h = lvbAtChief(s, p)
  if (!h) return
  const d = companyGet(s), day = companyDay(s), names = {}
  cwTowns(s, c => cwRuns(c, p)).forEach(t => { names[t.key] = String(t.c.getName()) })
  const all = companyBarracks(s, p).filter(c => c.level > 0)
  if (!all.length) return p.tell(TR('lvb.no_barracks').color('red'))
  let sent = 0, short = false
  all.forEach(c => {
    if (lvbHas(h, c.id) || !companyLeft(d, c.id, c.level, day)) return
    if (Object.keys(COMPANY_FOOD).some(k => dvCount(p, FRONT_NEEDS[k].item) < COMPANY_FOOD[k])) { short = true; return }
    companyRaise(d, c.id, c.level, day)
    Object.keys(COMPANY_FOOD).forEach(k => dvTake(p, FRONT_NEEDS[k].item, COMPANY_FOOD[k], 'banners'))
    let call = lvbCall(h, c.id, names[c.id] || c.id, lvbColonySize(c.level), LVB_COLONY_RATIONS)
    sent++
    lvbTeamTell(s, h, TR('lvb.called', call.name, call.size).color('green'))
  })
  companyPut(s, d)
  lvbKeep(s, h)
  if (short) p.tell(TR('lvb.no_food', COMPANY_FOOD.bread, COMPANY_FOOD.water).color('red'))
  else if (!sent) p.tell(TR('lvb.no_more').color('gray'))
}
function lvbGive(s, p, stack) {
  const h = lvbAtChief(s, p)
  if (!h) return
  const n = stack ? stack.count : Math.min(LVB_BREAD, dvCount(p, 'minecraft:bread'))
  if (n <= 0) return p.tell(TR('lvb.no_bread').color('red'))
  if (stack) stack.shrink(n)
  else dvTake(p, 'minecraft:bread', n)
  h.food += n
  lvbKeep(s, h)
  p.tell(TR('lvb.gave', n, Math.ceil(h.food)).color('green'))
}
function lvbDismiss(s, p) {
  const h = lvbAtChief(s, p)
  if (!h) return
  if (battleBusy()) return p.tell(TR('lvb.busy').color('red'))
  lvbEnd(s, h, 'lvb.sent_home')
  lvbStage(s)
}

// ---------- the chiefs of the villages ----------
// One button on the card of the village (dune_villages.js), for the team that has lit the fires
function lvbVillage(s, p, here) {
  const h = lvbOn(s) ? lvbHost(s) : null
  if (h && lvbMine(h, p) && !lvbHas(h, 'v:' + here.v.k)) dvTellraw(s, p, [dvButton('lvb.b_village', 'gold', '/dune_banners village')])
}
function lvbAsk(s, p) {
  if (!lvbOn(s)) return p.tell(TR('lvb.closed').color('gray'))
  const here = vilHere(p)
  if (!here) return
  const v = here.v, h = lvbHost(s)
  vilSave(s, here.st)
  if (!h || !lvbMine(h, p)) return p.tell(TR('lvb.v_no_fire').color('gray'))
  if (lvbHas(h, 'v:' + v.k)) return p.tell(TR('lvb.v_already').color('gray'))
  const team = planTeam(p), base = vilGuest(p, v) && vilAwake(v, vilEra(s)) ? lvbVillageSize(!!v.chief && team.indexOf(v.chief) >= 0, vilTeam(v, team)) : 0
  const size = rlyCompany(s, v.k, base, team)   // the role of the village (dune_rally.js)
  if (!size) return p.tell(TR('lvb.v_trust').color('yellow'))
  const rest = frontJson(s, 'dune_banners_rest', {}), today = companyDay(s) + rlySooner(s, v.k)
  if (!lvbRested(rest, v.k, today)) return p.tell(TR('lvb.v_rest', lvbRestLeft(rest, v.k, today)).color('yellow'))
  const call = lvbCall(h, 'v:' + v.k, vilSietch(v), size, LVB_VILLAGE_RATIONS)
  lvbKeep(s, h)
  lvbTeamTell(s, h, TR('lvb.called', call.name, call.size).color('green'))
}

// ---------- events ----------
ServerEvents.tick(e => {
  const s = e.server, t = s.tickCount % 100
  if (s.players.size() == 0) return
  if (t % 20 == 11 && lvbOn(s)) lvbSecond(s)
  // closed, the lot only takes away what it had placed
  if (t == 51 && (lvbOn(s) || String(s.persistentData.getString('dune_banners_post')) != '')) lvbStage(s)
})
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || e.target.getTags().contains('lvb_chief') != true) return
  if (String(e.hand) == 'MAIN_HAND') {
    let scene = lvbScene(s)
    if (!scene.post || e.target.getTags().contains('lvb_g' + scene.n) != true) e.target.discard()
    else if (String(e.item.id) == 'minecraft:bread' && lvbHost(s)) lvbGive(s, p, e.item)
    else lvbCard(s, p)
  }
  e.cancel()
})

// ---------- commands: the buttons, and the tools of the operators ----------
function lvbSwitch(s, p, on) {
  s.persistentData.putBoolean('dune_banners_on', on)
  lvbStage(s)
  p.tell(TR(on ? 'lvb.on' : 'lvb.off').color('gray'))
}
// operator tests: every company on the road arrives, or the common store and the cohesion are emptied
function lvbTest(s, p, what) {
  const h = lvbHost(s)
  if (!h) return p.tell(TR('lvb.v_no_fire').color('gray'))
  if (what == 'arrive') lvbArrivals(s, h, lvbClock(h, h.companies.reduce((n, c) => Math.max(n, c.eta - h.clock), 0)))
  else { h.food = 0; h.coh = 0; h.part = 0 }
  lvbKeep(s, h)
}
ServerEvents.commandRegistry(e => {
  const C = e.commands
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  e.register(C.literal('dune_banners').executes(later(lvbCard))
    .then(C.literal('light').executes(later(lvbLight)))
    .then(C.literal('colony').executes(later(lvbColonies)))
    .then(C.literal('food').executes(later((s, p) => lvbGive(s, p, null))))
    .then(C.literal('leave').executes(later(lvbDismiss)))
    .then(C.literal('village').executes(later(lvbAsk)))
    .then(C.literal('on').requires(op).executes(later((s, p) => lvbSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => lvbSwitch(s, p, false))))
    .then(C.literal('arrive').requires(op).executes(later((s, p) => lvbTest(s, p, 'arrive'))))
    .then(C.literal('hungry').requires(op).executes(later((s, p) => lvbTest(s, p, 'hungry')))))
})
