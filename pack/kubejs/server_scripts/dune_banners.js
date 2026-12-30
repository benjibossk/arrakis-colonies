// The call of the banners, in the game (rules: dune_banners_engine.js). Closed until an operator types
// /dune_banners on. A war chief of the depot's House stands at the camp of the great battle with a signal fire.
// Whoever has it lit gathers a host: colonies answer at the chief, villages at their own chief (dune_villages.js).
// No soldier is ever spawned here: a company only adds figures to the reserve of the battle (dune_battle_engine.js),
// so the field and front caps of dune_battle.js stay as they are. Buttons run commands, and each command checks
// that the player stands before the right NPC.

const BNR_LOOK = { atreides: 'pnj/atreidesofficer', harkonnen: 'pnj/harkonnenofficer', corrino: 'pnj/sardaukarbashar', fremen: 'pnj/fremennaib', smugglers: 'pnj/smugglerboss' }
const BNR_FLAG = { atreides: 'green', harkonnen: 'red', corrino: 'yellow', fremen: 'orange', smugglers: 'cyan' }
const BNR_SEE = 64, BNR_REACH = 8, BNR_FLAGS = 10, BNR_BREAD = 32

const bnrOn = s => s.persistentData.getBoolean('dune_banners_on')
const bnrHost = s => frontJson(s, 'dune_banners', null)
const bnrKeep = (s, h) => frontKeep(s, 'dune_banners', h)
const bnrScene = s => frontJson(s, 'dune_banners_post', { n: 0, post: null, trash: [] })
const bnrMine = (h, p) => planTeam(p).some(id => h.team.indexOf(id) >= 0)
const bnrOnline = (s, h) => h.team.some(id => !!frontOnline(s, id))
const bnrTeamTell = (s, h, text) => h.team.forEach(id => { let q = frontOnline(s, id); if (q) q.tell(text) })
const bnrNear = (s, p) => {
  const post = bnrScene(s).post
  return post && frontFar(p, post.x, post.z) <= BNR_REACH && Math.abs(p.y - post.y) <= 6 && getFaction(p) == post.house ? post : null
}

// ---------- the chief, the signal fire and the banners at the camp ----------
function bnrChief(s, scene, post) {
  if (apuAround(s, post, 4, ['bnr_g' + scene.n]).length) return
  const site = battleSite(s), yaw = Math.round(Math.atan2(post.x - site.x, site.z - post.z) * 180 / Math.PI)
  frontRun(s, `summon minecraft:villager ${post.x + 0.5} ${post.y} ${post.z + 0.5} {UUID:[I;1095783758,${scene.n},${post.x},${post.z}],NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,Offers:{Recipes:[]},` +
    `Rotation:[${yaw}f,0f],CustomNameVisible:1b,CustomName:'{"translate":"dune.bnr.chief","insertion":"dune:${BNR_LOOK[post.house]}"}',Tags:["bnr_chief","bnr_g${scene.n}"]}`)
}
const bnrSet = (s, at, from, to) => frontRun(s, `execute if block ${at.x} ${at.y} ${at.z} ${from} run setblock ${at.x} ${at.y} ${at.z} ${to}`)
// What a former post has left behind goes away when its ground is loaded again
function bnrSweep(s, scene) {
  scene.trash = scene.trash.filter(t => {
    if (!apuLoaded(s, t.x, t.z)) return true
    if (t.b == 'chief') apuAround(s, t, 4, ['bnr_g' + t.n]).forEach(en => en.discard())
    else bnrSet(s, t, t.b, 'minecraft:air')
    return false
  })
}
function bnrStage(s) {
  const scene = bnrScene(s), was = JSON.stringify(scene)
  const site = battleSite(s), d = battleDepot(s)
  // a camp nobody has armed yet has no House: the chief is then of the first sworn player who comes near
  const near = site ? joueurs(s).filter(p => BNR_LOOK[getFaction(p)] && frontFar(p, site.x, site.z) <= BNR_SEE) : []
  const house = d.house || (scene.post ? scene.post.house : near.length ? getFaction(near[0]) : '')
  const wanted = bnrOn(s) && site && !site.idle && site.y !== null && BNR_LOOK[house] ? house : ''
  let post = scene.post
  if (post && (post.house != wanted || post.sx != site.x || post.sz != site.z)) {
    scene.trash.push({ b: 'chief', n: scene.n, x: post.x, y: post.y, z: post.z }, { b: 'minecraft:campfire', x: post.fire.x, y: post.fire.y, z: post.fire.z })
    post.flags.forEach(f => scene.trash.push(f))
    scene.post = post = null
  }
  bnrSweep(s, scene)
  if (wanted && near.some(p => getFaction(p) == wanted)) {
    if (!post) {
      let at = battleAt(site, -4, -5), fire = battleAt(site, -6, -5)
      if (apuLoaded(s, at.x, at.z) && apuLoaded(s, fire.x, fire.z)) {
        fire.y = battleY(s, fire)
        scene.n++
        scene.post = post = { house: wanted, sx: site.x, sz: site.z, x: at.x, y: battleY(s, at), z: at.z, fire: fire, flags: [] }
        frontRun(s, `setblock ${fire.x} ${fire.y} ${fire.z} minecraft:campfire[lit=false] keep`)
      }
    }
    if (post && apuLoaded(s, post.x, post.z)) {
      bnrChief(s, scene, post)
      bnrBanners(s, post, site)
    }
  }
  if (JSON.stringify(scene) != was) frontKeep(s, 'dune_banners_post', scene)
}
// the fire burns while the House has a host, and one banner stands for each company at the camp
function bnrBanners(s, post, site) {
  const h = bnrHost(s), mine = h && h.house == post.house
  const n = mine ? Math.min(BNR_FLAGS, bnrHere(h).length) : 0, block = 'minecraft:' + BNR_FLAG[post.house] + '_banner'
  if (mine) bnrSet(s, post.fire, 'minecraft:campfire[lit=false]', 'minecraft:campfire[lit=true,signal_fire=true]')
  else bnrSet(s, post.fire, 'minecraft:campfire[lit=true]', 'minecraft:campfire[lit=false]')
  while (post.flags.length > n) {
    let f = post.flags.pop()
    bnrSet(s, f, f.b, 'minecraft:air')
  }
  while (post.flags.length < n) {
    let at = battleAt(site, -8, 2 * post.flags.length - 8)
    if (!apuLoaded(s, at.x, at.z)) return
    at.y = battleY(s, at)
    at.b = block
    frontRun(s, `setblock ${at.x} ${at.y} ${at.z} ${block} keep`)
    post.flags.push(at)
  }
}

// ---------- the host ----------
function bnrEnd(s, h, key) {
  const rest = frontJson(s, 'dune_banners_rest', {})
  bnrFought(h).forEach(k => { rest[k] = companyDay(s) })
  frontKeep(s, 'dune_banners_rest', rest)
  bnrKeep(s, null)
  bnrTeamTell(s, h, TR(key).color('gray'))
}
function bnrArrivals(s, h, list) {
  list.forEach(c => bnrTeamTell(s, h, TR('bnr.arrived', c.name, c.size).color('green')))
  if (list.length) joueurs(s).forEach(q => { if (bnrMine(h, q)) s.runCommandSilent(`execute as ${q.username} at @s run playsound minecraft:event.raid.horn neutral @s ~ ~ ~ 0.6 1`) })
}
function bnrSecond(s) {
  const h = bnrHost(s)
  if (!h) return
  const run = battleMem.run, online = bnrOnline(s, h)
  // the battle they were fed to is over (a battle not yet read again after a restart is still saved)
  if (!run && h.fight && String(s.persistentData.getString('dune_battle_run')) == '') return bnrEnd(s, h, 'bnr.disband')
  if (online) bnrArrivals(s, h, bnrClock(h, 1))
  if (run && run.b.house == h.house) {
    let b = run.b
    if (!h.fight) { h.fight = true; h.seen = b.t }
    let dt = Math.max(0, b.t - h.seen)
    h.seen = b.t
    if (online) {
      let e = bnrEat(h, b, dt), n = bnrFeed(h, b)
      if (e.hungry) bnrTeamTell(s, h, TR('bnr.hungry').color('red'))
      if (e.left) bnrTeamTell(s, h, TR('bnr.left', e.left.name).color('red'))
      if (n || e.left) battleSaveRun(s)
    }
  }
  bnrKeep(s, h)
}

// ---------- the war chief ----------
function bnrCard(s, p) {
  if (!bnrOn(s)) return p.tell(TR('bnr.closed').color('gray'))
  if (!bnrNear(s, p)) {
    let post = bnrScene(s).post
    return p.tell(TR(post && getFaction(p) != post.house && frontFar(p, post.x, post.z) <= BNR_REACH ? 'bnr.another' : 'bnr.far').color('gray'))
  }
  const h = bnrHost(s)
  if (!h || h.house != getFaction(p)) {
    p.tell(TR('bnr.hello').color('gold'))
    p.tell(TR('bnr.how').color('gray'))
    return dvTellraw(s, p, [dvButton('bnr.light', 'gold', '/dune_banners light')])
  }
  if (!bnrMine(h, p)) return p.tell(TR('bnr.another').color('gray'))
  p.tell(TR('bnr.host', bnrSoldiers(h), h.companies.length).color('gold'))
  h.companies.forEach(c => p.tell(c.here ? TR('bnr.line_here', c.name, c.left, c.size).color('white') : TR('bnr.line_way', c.name, c.size, Math.max(1, c.eta - h.clock)).color('gray')))
  if (!h.companies.length) p.tell(TR('bnr.none').color('gray'))
  p.tell(TR('bnr.food', Math.ceil(h.food), Math.round(h.coh)).color(h.food > 0 ? 'white' : 'red'))
  p.tell(TR('bnr.rule').color('gray'))
  const buttons = [dvButton('bnr.b_colony', 'green', '/dune_banners colony'), ' ', dvButton('bnr.b_food', 'yellow', '/dune_banners food')]
  if (!battleBusy()) buttons.push(' ', dvButton('bnr.b_leave', 'red', '/dune_banners leave'))
  dvTellraw(s, p, buttons)
}
function bnrLight(s, p) {
  if (!bnrOn(s) || !bnrNear(s, p)) return bnrCard(s, p)
  if (battleBusy()) return p.tell(TR('bnr.busy').color('red'))
  const old = bnrHost(s), house = getFaction(p)
  if (old && (old.house == house || bnrOnline(s, old))) return old.house == house ? bnrCard(s, p) : p.tell(TR('bnr.another').color('red'))
  // the camp takes this House, as at a levy (dune_battle.js)
  if (!battleChoose(s, p)) return
  if (old) bnrEnd(s, old, 'bnr.sent_home')
  bnrKeep(s, bnrNew(house, planTeam(p)))
  s.tell(TR('bnr.lit', TR('house.' + house)).color('gold'))
  bnrStage(s)
  bnrCard(s, p)
}
// The host of this player at the chief, or null with the reason told
function bnrAtChief(s, p) {
  const h = bnrOn(s) && bnrNear(s, p) ? bnrHost(s) : null
  if (h && h.house == getFaction(p) && bnrMine(h, p)) return h
  bnrCard(s, p)
  return null
}
// Each colony of the player with a barracks sends one company, paid as a levy is (dune_company.js)
function bnrColonies(s, p) {
  const h = bnrAtChief(s, p)
  if (!h) return
  const d = companyGet(s), day = companyDay(s), names = {}
  cwTowns(s, c => cwRuns(c, p)).forEach(t => { names[t.key] = String(t.c.getName()) })
  const all = companyBarracks(s, p).filter(c => c.level > 0)
  if (!all.length) return p.tell(TR('bnr.no_barracks').color('red'))
  let sent = 0, short = false
  all.forEach(c => {
    if (bnrHas(h, c.id) || !companyLeft(d, c.id, c.level, day)) return
    if (Object.keys(COMPANY_FOOD).some(k => dvCount(p, FRONT_NEEDS[k].item) < COMPANY_FOOD[k])) { short = true; return }
    companyRaise(d, c.id, c.level, day)
    Object.keys(COMPANY_FOOD).forEach(k => dvTake(p, FRONT_NEEDS[k].item, COMPANY_FOOD[k]))
    let call = bnrCall(h, c.id, names[c.id] || c.id, bnrColonySize(c.level), BNR_COLONY_RATIONS)
    sent++
    bnrTeamTell(s, h, TR('bnr.called', call.name, call.size).color('green'))
  })
  companyPut(s, d)
  bnrKeep(s, h)
  if (short) p.tell(TR('bnr.no_food', COMPANY_FOOD.bread, COMPANY_FOOD.water).color('red'))
  else if (!sent) p.tell(TR('bnr.no_more').color('gray'))
}
function bnrGive(s, p, stack) {
  const h = bnrAtChief(s, p)
  if (!h) return
  const n = stack ? stack.count : Math.min(BNR_BREAD, dvCount(p, 'minecraft:bread'))
  if (n <= 0) return p.tell(TR('bnr.no_bread').color('red'))
  if (stack) stack.shrink(n)
  else dvTake(p, 'minecraft:bread', n)
  h.food += n
  bnrKeep(s, h)
  p.tell(TR('bnr.gave', n, Math.ceil(h.food)).color('green'))
}
function bnrDismiss(s, p) {
  const h = bnrAtChief(s, p)
  if (!h) return
  if (battleBusy()) return p.tell(TR('bnr.busy').color('red'))
  bnrEnd(s, h, 'bnr.sent_home')
  bnrStage(s)
}

// ---------- the chiefs of the villages ----------
// One button on the card of the village (dune_villages.js), for the team that has lit the fires
function bnrVillage(s, p, here) {
  const h = bnrOn(s) ? bnrHost(s) : null
  if (h && bnrMine(h, p) && !bnrHas(h, 'v:' + here.v.k)) dvTellraw(s, p, [dvButton('bnr.b_village', 'gold', '/dune_banners village')])
}
function bnrAsk(s, p) {
  if (!bnrOn(s)) return p.tell(TR('bnr.closed').color('gray'))
  const here = vilHere(p)
  if (!here) return
  const v = here.v, h = bnrHost(s)
  vilSave(s, here.st)
  if (!h || !bnrMine(h, p)) return p.tell(TR('bnr.v_no_fire').color('gray'))
  if (bnrHas(h, 'v:' + v.k)) return p.tell(TR('bnr.v_already').color('gray'))
  const team = planTeam(p), size = vilGuest(p, v) && vilAwake(v, vilEra(s)) ? bnrVillageSize(!!v.chief && team.indexOf(v.chief) >= 0, vilTeam(v, team)) : 0
  if (!size) return p.tell(TR('bnr.v_trust').color('yellow'))
  const rest = frontJson(s, 'dune_banners_rest', {})
  if (!bnrRested(rest, v.k, companyDay(s))) return p.tell(TR('bnr.v_rest', bnrRestLeft(rest, v.k, companyDay(s))).color('yellow'))
  const call = bnrCall(h, 'v:' + v.k, vilSietch(v), size, BNR_VILLAGE_RATIONS)
  bnrKeep(s, h)
  bnrTeamTell(s, h, TR('bnr.called', call.name, call.size).color('green'))
}

// ---------- events ----------
ServerEvents.tick(e => {
  const s = e.server, t = s.tickCount % 100
  if (s.players.size() == 0) return
  if (t % 20 == 11 && bnrOn(s)) bnrSecond(s)
  // closed, the lot only takes away what it had placed
  if (t == 51 && (bnrOn(s) || String(s.persistentData.getString('dune_banners_post')) != '')) bnrStage(s)
})
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || e.target.getTags().contains('bnr_chief') != true) return
  if (String(e.hand) == 'MAIN_HAND') {
    let scene = bnrScene(s)
    if (!scene.post || e.target.getTags().contains('bnr_g' + scene.n) != true) e.target.discard()
    else if (String(e.item.id) == 'minecraft:bread' && bnrHost(s)) bnrGive(s, p, e.item)
    else bnrCard(s, p)
  }
  e.cancel()
})

// ---------- commands: the buttons, and the tools of the operators ----------
function bnrSwitch(s, p, on) {
  s.persistentData.putBoolean('dune_banners_on', on)
  bnrStage(s)
  p.tell(TR(on ? 'bnr.on' : 'bnr.off').color('gray'))
}
// operator tests: every company on the road arrives, or the common store and the cohesion are emptied
function bnrTest(s, p, what) {
  const h = bnrHost(s)
  if (!h) return p.tell(TR('bnr.v_no_fire').color('gray'))
  if (what == 'arrive') bnrArrivals(s, h, bnrClock(h, h.companies.reduce((n, c) => Math.max(n, c.eta - h.clock), 0)))
  else { h.food = 0; h.coh = 0; h.part = 0 }
  bnrKeep(s, h)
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
  e.register(C.literal('dune_banners').executes(later(bnrCard))
    .then(C.literal('light').executes(later(bnrLight)))
    .then(C.literal('colony').executes(later(bnrColonies)))
    .then(C.literal('food').executes(later((s, p) => bnrGive(s, p, null))))
    .then(C.literal('leave').executes(later(bnrDismiss)))
    .then(C.literal('village').executes(later(bnrAsk)))
    .then(C.literal('on').requires(op).executes(later((s, p) => bnrSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => bnrSwitch(s, p, false))))
    .then(C.literal('arrive').requires(op).executes(later((s, p) => bnrTest(s, p, 'arrive'))))
    .then(C.literal('hungry').requires(op).executes(later((s, p) => bnrTest(s, p, 'hungry')))))
})
