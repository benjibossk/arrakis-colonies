// The counsellor of the House: one person to ask « what do I do now ». They stand beside the town hall of every colony,
// where a House lands on Arrakis and at the spaceport of Arrakis, and are put back when missing. Each player gets their own answer:
// one next step, where it is, then the subjects by theme. The same card opens with the Arrakis Guide (sneak + right-click).
// The commands below are run by the buttons only: nobody types them. tools/test_counsel.js
const CSL_TAG = 'dune_csl'
const CSL_NEAR = 40        // a place is served when a player is this close
const CSL_LOOK = {         // preset, outfit in relief
  fremen: ['fremen_naib', 'dune:pnj/fremennaib'],
  bene_gesserit: ['sister_a', 'dune:pnj/sistera'],
  smugglers: ['smuggler_contact', 'dune:pnj/smugglercontact'],
  other: ['mentat_master', 'dune:pnj/mentatmaster']
}
const CSL_WHO = 'entity.dune.npc_counsellor'   // under this name the window (dune_ui) shows who speaks
const cslMem = { folk: {}, wait: {}, tries: {}, err: '' }

// ---------- the subjects ----------
// [command, text of the button, colour, shown when]. A system still closed is not offered.
const CSL_PAGES = {
  war: [
    ['dune_war', 'csl.go.war', 'red'],
    ['dune_front', 'csl.go.front', 'red', s => frontLive(warGet(s))],
    ['dune_battle', 'csl.go.battle', 'red', () => !!battleMem.run],
    ['dune_intrigue', 'itg.title', 'light_purple', s => itgOn(s) && frontLive(warGet(s))],
    ['dune_leaders', 'lead.title', 'gold'],
    ['dune_lands', 'lnd.title', 'gold', s => landsLive(s)],
    ['dune_campaign', 'csl.go.campaign', 'gold', s => cmpOpen(s)],
    ['dune_crusade', 'csl.go.crusade', 'gold', s => cruOpen(s)],
    ['dune_jihad', 'csl.go.jihad', 'gold', s => !!jihadGet(s)],
    ['dune_siege', 'sge.title', 'gold', s => sgeOpen(s)],
    ['dune_guerrilla', 'gue.title', 'gold', s => ambOpenNow(s)],
    ['dune_town', 'cw_title', 'gold', s => frontLive(warGet(s))]
  ],
  troops: [
    ['dune_company', 'csl.go.company', 'gold'],
    ['dune_vet', 'csl.go.vet', 'gold'],
    ['dune_convoy', 'csl.go.convoy', 'gold'],
    ['dune_outpost', 'csl.go.outpost', 'gold'],
    ['dune_fieldorders', 'lor.title', 'gold', (s, p) => landsLive(s) || !!landsMine(s, p)],
    ['dune_tactics', 'pord.title', 'gold', s => pordOpen(s)],
    ['dune_supply', 'sup.title', 'gold', s => supOn(s)],
    ['dune_appuis', 'csl.go.appuis', 'gold', s => apuOn(s)],
    ['dune_banner', 'bnr.title', 'gold', s => bnrOn(s)],
    ['dune_banners', 'lvb.chief', 'gold', s => lvbOn(s)],
    ['dune_rally', 'rly.title', 'gold', s => rlyOn(s)],
    ['dune_wargoods', 'wg_title', 'gold']
  ],
  town: [
    ['dune_council', 'csl.go.council', 'gold'],
    ['dune_quarters', 'csl.go.quarters', 'gold'],
    ['dune_teller', 'tlr.title', 'light_purple', s => tlrOn(s)],
    ['dune_commission', 'csl.go.commission', 'gold'],
    ['dune_tender', 'csl.go.tender', 'gold'],
    ['dune_industry', 'csl.go.industry', 'gold', s => indLoad(s).open],
    ['dune_works', 'csl.go.works', 'gold', s => clLoad(s).open],
    ['dune_rockline', 'rl.title', 'gold', s => rlLoadAll(s).open],
    ['dune_green', 'csl.go.green', 'green'],
    ['dune_belt', 'csl.go.belt', 'green', s => bltLoad(s).open],
    ['dune_sietchfarm', 'sf.title', 'green', s => sfLoad(s).open],
    ['dune_houseshield', 'hsh.card.title', 'aqua'],
    ['dune_network', 'csl.go.network', 'aqua', s => netLoad(s).open],
    ['dune_freight', 'cld.card', 'aqua', s => cldLoadState(s).open],
    ['dune_giedi', 'gdi.title', 'aqua', s => gdiLoad(s).open || gdiLoad(s).active],
    ['dune_museum', 'csl.go.museum', 'aqua'],
    ['dune_trophies', 'csl.go.trophies', 'aqua', s => thrOn(s)],
    ['dune_suk hire', 'csl.go.suk_hire', 'aqua', (s, p) => !wkpJson(s, 'wkp_suk')[String(p.uuid)] && wkpSukTrained(s, p)],
    ['dune_suk dismiss', 'csl.go.suk_dismiss', 'gray', (s, p) => !!wkpJson(s, 'wkp_suk')[String(p.uuid)]],
    ['dune_difficulty', 'csl.go.difficulty', 'gray']
  ],
  missions: [
    ['dune_mission', 'csl.go.mission', 'gold'],
    ['dune_era', 'csl.go.era', 'gold'],
    ['dune_orders', 'csl.go.orders', 'gold', (s, p) => CITY_NAMES.some(n => cityOrder(p, DUNE_CITIES[n]))],
    ['dune_raid', 'raid.title', 'gold'],
    ['dune_fort', 'csl.go.fort', 'gold'],
    ['dune_case', 'case.title', 'gold', s => cseLoad(s).open],
    ['dune_arbiter', 'csl.go.arbiter', 'gold'],
    ['dune_landsraad', 'csl.go.landsraad', 'gold', s => lctOpen(s)],
    ['dune_salusa', 'salusa.title', 'gold', (s, p) => slsLoad(s).open || !!slsRunOf(slsLoad(s), p)],
    ['dune_fall', 'fall.title', 'red', s => fallLoad(s).on || !!fallLoad(s).run],
    ['dune_rakis', 'rks.title', 'red', s => { const x = fallLoad(s); return x.ron && rakisMay(s) || !!(x.run && x.run.ch == 'r') }],
    ['dune_quota', 'csl.go.quota', 'gold', s => quotaIn(eraLoad(s).era)],
    ['dune_exodus', 'e5_ex.title', 'gold', s => exodusIn(eraLoad(s).era)],
    ['dune_dry', 'e6_dry.title', 'gold', s => dryIn(eraLoad(s).era)],
    ['dune_junction', 'e6_jn.title', 'red', s => dryIn(eraLoad(s).era)],
    ['dune_dfive', 'd5x.title', 'gold', s => d5xRead(s).open],
    ['dune_evening', 'csl.go.evening', 'gold', s => d5xRead(s).evenings],
    ['dune_betrayal', 'csl.go.betrayal', 'dark_red', s => btrOn(s)]
  ],
  roads: [
    ['dune_hunt', 'csl.go.hunt', 'gold'],
    ['dune_crossing', 'csl.go.crossing', 'gold'],
    ['dune_presage', 'csl.go.presage', 'gold'],
    ['dune_dig', 'csl.go.dig', 'gold'],
    ['dune_dig_world', 'csl.go.dig_world', 'gold'],
    ['dune_wrecks', 'csl.go.wrecks', 'gold'],
    ['dune_harvest', 'csl.go.harvest', 'gold', s => { const x = harvSite(s); return !!x && x.phase == 'work' }],
    ['dune_buriedrig', 'brg.title', 'gold', s => brgLoad(s).open],
    ['dune_spicerun', 'csl.go.spicerun', 'gold', s => sprOpen(s)],
    ['dune_trail', 'trl.title', 'gold', s => trlLoad(s).on],
    ['dune_lostsietch', 'csl.go.lostsietch', 'gold', s => lsiLoad(s).open],
    ['dune_sea', 'csl.go.sea', 'aqua', s => seaLoad(s).open],
    ['dune_line', 'lne.title', 'gold', s => lneOpen(s)],
    ['dune_trials', 'csl.go.trials', 'aqua'],
    ['dune_distrans', 'csl.go.distrans', 'aqua']
  ],
  self: [
    ['dune_ladder', 'csl.go.ladder', 'gold'],
    ['dune_tribute card', 'tbt.go.card', 'gold', s => typeof tbtOn == 'function' && tbtOn(s)],
    ['dune_great', 'gb.title', 'gold', s => gbOn(s)],
    ['dune_towns', 'spc.title', 'gold', s => gbOn(s)],
    ['dune_rank', 'csl.go.rank', 'gold', s => rnkOn(s)],
    ['dune_title menu', 'ttl.ask', 'gold', (s, p) => ttlAsk(s, p)],
    ['dune_signet', 'csl.go.signet', 'gold', s => sgnOn(s)],
    ['dune_school', 'csl.go.school', 'gold'],
    ['dune_blade', 'blade.title', 'gold', s => bladeLoad(s).open],
    ['dune_legend', 'mpr.title', 'gold', (s, p) => mprLoad(s).open && getFaction(p) == 'bene_gesserit'],
    ['dune_ixian', 'ixn.card.title', 'gold', s => ixnLoad(s).open],
    ['dune_suit', 'csl.go.suit', 'aqua'],
    ['dune_stones', 'csl.go.stones', 'gold'],
    ['bug', 'csl.go.bug', 'gray']
  ]
}
const CSL_COLOR = { purse: 'yellow', war: 'red', troops: 'gold', town: 'green', missions: 'aqua', roads: 'gold', self: 'light_purple' }

function cslTry(what, fallback, fn) {
  try { return fn() } catch (err) {
    if (cslMem.err != what + err) console.error(`[dune] counsellor, ${what}: ${err}`)
    cslMem.err = what + err
    return fallback
  }
}
const cslOpen = (s, p, row) => !row[3] || !!cslTry(row[0], false, () => row[3](s, p))
const cslHello = (p, key) => p.tell(Text.translate(CSL_WHO).color('gold').append(Text.of(': ').color('gold')).append(TR(key).color('gray')))
const cslButton = (s, p) => dvTellraw(s, p, [dvButton('csl.ask', 'gold', '/dune_counsel')])

// ---------- the next step ----------
// the first building of chapter c025 that is still missing, in the order of dune_first_colony.js
function cslColonyStep(facts) {
  const best = {}
  facts.buildings.forEach(b => { best[b.type] = Math.max(best[b.type] || 0, b.level) })
  const next = FIRST_COLONY.filter(q => best[q.hut] === undefined || best[q.hut] < q.level)[0]
  return next ? next.hut + '_' + next.level : ''
}
const cslHall = facts => {
  const h = facts.buildings.filter(b => b.type == 'townhall')[0]
  return h ? { dim: facts.dim, x: h.x, y: h.y, z: h.z } : null
}
// The right to found still to earn (dune_found.js): who keeps it, then the stage the team is at
function cslFound(s, p) {
  if (typeof fndDue != 'function' || !fndDue(p)) return null
  const st = fndState(s, fndKey(p)), stage = fndStage(st), port = dvStored(s, 'caladan')
  if (st.f) {
    let home = fnhHome(s, st), who = fndWho(st.f)   // dune_found_houses.js
    let at = home ? Object.assign({ dim: FND_POSTS[st.f].dim }, home) : null
    if (stage == 'trust') return { key: 'found_g_trust', args: [String(st.t), String(FND.trust), who], at: at }
    if (stage == 'offer') return { key: 'found_g_offer', args: [who], at: at }
    if (stage == 'work') return { key: 'found_g_work', args: [who], at: at }
    return stage == 'buy' ? { key: 'found_g_buy', args: [String(FND.price), who], at: at } : null
  }
  const on = at => at ? { dim: FND_WORLD, x: at.x, y: at.y || 64, z: at.z } : null
  if (stage == 'trust') return { key: 'found_trust', args: [String(st.t), String(FND.trust)], at: on(port) }
  if (stage == 'offer') return { key: 'found_offer', at: on(port) }
  if (stage == 'tasks') return { key: 'found_tasks', args: [st.b, FND.bread, st.c, FND.fish, st.k.length, FND.clues, Math.min(st.h, FND.hold), FND.hold].map(String), at: on(st.keep) }
  if (stage == 'cache') return { key: 'found_cache', at: on(st.cache) }
  return stage == 'buy' ? { key: 'found_buy', args: [String(FND.price)], at: on(port) } : null
}
// { key, args, at: a place, go: [text, colour, command] }: a single answer, the first that holds
function cslStep(s, p) {
  const f = getFaction(p)
  if (!f) return { key: 'oath', go: ['oath.open', 'aqua', '/ftbquests open_book'] }
  if (homePlanet(p) !== '') return cslFound(s, p) || { key: 'home' }
  if (battleMem.run) return { key: 'battle', go: ['csl.go.battle', 'red', '/dune_battle'] }
  // late with the tribute, or a raid of the throne told: it comes before the rest (dune_tribute.js)
  if (typeof tbtPressing == 'function' && tbtPressing(s, p)) return { key: 'tribute', go: ['tbt.go.card', 'gold', '/dune_tribute card'] }
  const ops = opsLoad(s)
  if (opsLive(ops)) return { key: 'mission_run', args: [opsName(ops.run)], go: ['csl.go.mission', 'gold', '/dune_mission'] }
  if (!dvQuestDone(p, DV_ACT_ONE)) return { key: 'suit', go: ['oath.open', 'aqua', '/ftbquests open_book'] }
  const all = councilAll().filter(c => councilRank(c, p)), c = councilMine(p) || all[0]
  if (!c) return cslFound(s, p) || { key: 'townhall_0', go: ['oath.open', 'aqua', '/ftbquests open_book'] }
  const facts = councilFacts(c), hut = cslColonyStep(facts), hall = cslHall(facts)
  if (hut) return { key: hut, at: hall }
  if (!dvTravelOpen(p)) return { key: 'spice', go: ['oath.open', 'aqua', '/ftbquests open_book'] }
  const col = councilData(s).colonies[councilKey(c)] || councilFresh()
  if (col.cur || !councilNext(col, facts, councilCycle(s), councilAge(s)).why) return { key: 'council', at: hall, go: ['csl.go.council', 'gold', '/dune_council'] }
  const st = warGet(s)
  if (st.orders[f] && warToday(p, st) == '') return { key: 'order', go: ['csl.go.war', 'red', '/dune_war'] }
  if (frontLive(st)) return { key: 'front', go: ['csl.go.front', 'red', '/dune_front'] }
  const path = pathMissing(s, p)   // dune_paths.js: the acts of the House, then its ending
  if (path.lines.length) return { say: path.end ? 'path.ask_end' : 'path.ask', lines: path.lines, go: ['csl.go.mission', 'gold', '/dune_mission'] }
  return { key: 'mission', go: ['csl.go.mission', 'gold', '/dune_mission'] }
}
function cslCard(s, p) {
  cslHello(p, 'csl.hello')
  const step = cslTry('step', null, () => cslStep(s, p))
  if (step) {
    p.tell(TR.apply(null, [step.say || 'csl.step.' + step.key].concat(step.args || [])).color('white'))
    if (step.lines) pathList(p, step.lines)
    if (step.at) p.tell(opsWhere(p, step.at))
    if (step.go) dvTellraw(s, p, [dvButton(step.go[0], step.go[1], step.go[2])])
  }
  cslThemes(s, p, '')
}
function cslThemes(s, p, not) {
  const row = []
  Object.keys(CSL_COLOR).filter(k => k != not && getFaction(p)).forEach(k => {
    if (row.length) row.push('  ')
    row.push(dvButton('csl.page.' + k, CSL_COLOR[k], '/dune_counsel ' + k))
  })
  if (row.length) dvTellraw(s, p, row)
}
function cslPage(s, p, page) {
  if (page == 'purse') { cslPurse(s, p); return }
  cslHello(p, 'csl.say.' + page)
  if (page == 'self') cslTry('offers', null, () => defectOffers(s, p))   // dune_defection.js: another House would take you
  const row = []
  CSL_PAGES[page].filter(r => cslOpen(s, p, r)).forEach(r => {
    if (row.length) row.push('  ')
    row.push(dvButton(r[1], r[2], '/' + r[0]))
  })
  dvTellraw(s, p, row)
  dvTellraw(s, p, [dvButton('csl.back', 'gray', '/dune_counsel')])
}
// All that a player owns or is worth, on one page
function cslPurse(s, p) {
  cslHello(p, 'csl.say.purse')
  p.tell(TR('csl.purse', String(dvCount(p, 'dune:solari')), String(dvCount(p, 'dunemm:spice')), String(p.persistentData.getInt('choam_shares'))).color('yellow'))
  // said with keys of the counsellor and never in red: dune_ui leaves the "rep" lines and the red ones out of the window
  Object.keys(REP).forEach(f => {   // dune_factions.js
    p.tell(TR('csl.rep', TR('faction.' + f), String(getRep(p, f)), TR(rankKey(getRep(p, f), f))).color('white'))
  })
  landsraadInfo(p)
  dvTellraw(s, p, [dvButton('csl.back', 'gray', '/dune_counsel')])
}

ServerEvents.commandRegistry(e => {
  const C = e.commands
  const run = fn => c => { const p = c.source.player; if (!p) return 0; fn(p.server, p); return 1 }
  const cmd = C.literal('dune_counsel').executes(run((s, p) => cslCard(s, p)))
  Object.keys(CSL_COLOR).forEach(k => cmd.then(C.literal(k).executes(run((s, p) => cslPage(s, p, k)))))
  e.register(cmd)
})

// ---------- the person ----------
// Every place that deserves one: { id, dim, x, y, z, house }
function cslPlaces(s) {
  const out = [], near = (dim, x, z, r) => joueurs(s).some(p => String(p.level.dimension) == dim && Math.hypot(p.x - x, p.z - z) < r)
  const add = (id, dim, x, y, z, house) => { if (near(dim, x, z, CSL_NEAR)) out.push({ id: id, dim: dim, x: x, y: y, z: z, house: house }) }
  councilAll().forEach(c => {
    const mid = c.getCenter(), dim = String(c.getDimension().location())
    if (!near(dim, mid.getX(), mid.getZ(), 250)) return
    const hall = cslHall(councilFacts(c))
    if (hall) add('c' + c.getID() + dim.replace(/[^a-z0-9]/g, '_'), dim, hall.x, hall.y, hall.z, cslHouse(s, c))
  })
  const sites = landAll(s), port = dvStored(s, 'arrakis'), o = duneOrigin(s)
  Object.keys(sites).forEach(f => add('land_' + f, LAND_DIM, sites[f].x, sites[f].y, sites[f].z, f))
  if (near(LAND_DIM, o.x, o.z, CSL_NEAR)) add('land_atreides', LAND_DIM, o.x + 5, frontHigh(s.getLevel(LAND_DIM), o.x + 5, o.z + 12), o.z + 12, 'atreides')
  if (port) add('port', LAND_DIM, port.x, port.y + 1, port.z, '')
  return out
}
// the House of the colony: the one its owner swore to, when they are here; else of a manager who is
function cslHouse(s, c) {
  const all = joueurs(s).filter(p => councilRank(c, p)), owner = String(c.getPermissions().getOwner())
  const who = all.filter(p => String(p.uuid) == owner)[0] || all[0]
  return who ? getFaction(who) : ''
}
// Free ground beside the place, the nearest first: feet and head in the air, something solid under
function cslSpot(level, at) {
  let best = null, score = 1e9
  for (let dx = -5; dx <= 5; dx++) for (let dz = -5; dz <= 5; dz++) for (let dy = -2; dy <= 2; dy++) {
    let d = Math.abs(Math.hypot(dx, dz) - 2) + Math.abs(dy) * 2
    if ((dx == 0 && dz == 0) || d >= score || !dvSafe(level, at.x + dx, at.y + dy, at.z + dz)) continue
    score = d
    best = { x: at.x + dx, y: at.y + dy, z: at.z + dz }
  }
  return best
}
function cslSummon(s, level, at) {
  const spot = cslSpot(level, at)
  if (!spot) return
  const look = at.look || CSL_LOOK[at.house] || CSL_LOOK.other, tag = at.tag || CSL_TAG, pos = `${spot.x + 0.5} ${spot.y} ${spot.z + 0.5}`
  const run = c => s.runCommandSilent(`execute in ${at.dim} positioned ${pos} run ${c}`)
  const mine = `type=easy_npc:humanoid,tag=${tag},tag=csl_${at.id},distance=..2,limit=1`
  run(`easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${look[0]}.npc.snbt ${pos}`)
  run(`tag @e[type=easy_npc:humanoid,tag=dune_npc_${look[0]},tag=!${tag},distance=..1,limit=1,sort=nearest] add ${tag}`)
  run(`tag @e[type=easy_npc:humanoid,tag=${tag},distance=..1,limit=1,sort=nearest] add csl_${at.id}`)
  run(`tag @e[${mine}] remove dune_npc_${look[0]}`)
  run(`data merge entity @e[${mine}] {CustomName:'${JSON.stringify({ translate: at.who || CSL_WHO, insertion: look[1] })}'}`)
}
const cslStands = (en, at) => en.isAlive() && !en.isRemoved() && Math.hypot(en.x - at.x, en.z - at.z) < 9 && Math.abs(en.y - at.y) < 5 &&
  !en.level.getBlock(Math.floor(en.x), Math.floor(en.y + 0.1), Math.floor(en.z)).blockState.blocksMotion()
// One at each place, never two; walled in by a new building or gone: put back
function cslPeople(s) {
  // the storyteller is kept the same way (dune_teller.js)
  cslPlaces(s).concat(typeof tlrPlaces == 'function' ? tlrPlaces(s) : []).forEach(at => {
    const level = s.getLevel(at.dim)
    if (!level || !level.isLoaded(new FrontPos(at.x, at.y, at.z))) return
    let one = cslMem.folk[at.id]
    if (one && cslStands(one, at)) return
    if (cslMem.wait[at.id] > s.tickCount) return
    const here = []
    // the world is read only when the one we knew is gone
    level.getEntities().forEach(en => { if (en.tags.contains('csl_' + at.id)) here.push(en) })
    one = here.filter(en => cslStands(en, at))[0] || null
    here.forEach(en => { if (en !== one) en.discard() })
    cslMem.folk[at.id] = one
    if (one) return
    cslSummon(s, level, at)
    cslMem.tries[at.id] = (cslMem.tries[at.id] || 0) + 1
    // no free ground, or a place that keeps losing them: once a minute, not at every round
    if (cslMem.tries[at.id] % 3 == 0) cslMem.wait[at.id] = s.tickCount + 1200
  })
}
ServerEvents.tick(e => {
  if (e.server.tickCount % 100 == 37) cslTry('people', null, () => cslPeople(e.server))
})
// Read back from a chunk: put back fresh at the next round. A new one gets its tag after it has appeared
EntityEvents.spawned('easy_npc:humanoid', e => { if (e.entity.getTags().contains(CSL_TAG) || e.entity.getTags().contains('dune_tlr')) e.cancel() })
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || String(e.target.type) != 'easy_npc:humanoid' || !e.target.tags.contains(CSL_TAG)) return
  const name = String(p.username)
  s.scheduleInTicks(1, () => { let q = playerNamed(s, name); if (q) cslCard(s, q) })
  e.cancel()
})
