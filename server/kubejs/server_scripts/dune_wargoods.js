// War goods in the game: recipes, card, effects in the battle. Data and rules: dune_wargoods_engine.js.
// Called by dune_front.js: wgLine (card of the front), wgWave (a wave begins), wgSecond (each second of the battle).
// dune_sixfronts.js calls the last two in the five other aims; bat.six is then the battle under way.

ServerEvents.recipes(e => {
  Object.keys(WG_LINES).forEach(id => WG_LINES[id].filter(x => x.ours).forEach(x => e.custom(x.r).id('dune:war_goods/' + x.ours)))
})

// ---------- names and card ----------
// the names of the mods, already in every language
const WG_STEP_NAMES = {
  press: 'create.recipe.pressing', roll: 'block.createaddition.rolling_mill', mix: 'create.recipe.mixing', compact: 'create.recipe.packing',
  deploy: 'create.recipe.deploying', saw: 'create.recipe.sawing', spout: 'create.recipe.spout_filling', wash: 'create.recipe.fan_washing', crush: 'create.recipe.crushing',
  mill: 'create.recipe.milling', bake: 'create.recipe.fan_smoking', crafters: 'create.recipe.mechanical_crafting', coil: 'block.createaddition.tesla_coil',
  polish: 'create.recipe.sandpaper_polishing', series: 'create.recipe.sequenced_assembly', heat: 'block.create.blaze_burner', fluid: 'block.create.fluid_pipe' }
const wgStepName = k => k == 'sort' ? TR('wg_sort') : Text.translate(WG_STEP_NAMES[k])
const wgItemName = item => Text.translate((item == 'createaddition:barbed_wire' ? 'block.' : 'item.') + item.replace(':', '.'))
const wgName = key => wgItemName(FRONT_NEEDS[key].item)
const wgLine = (p, f) => {
  const ids = wgAsked(f)
  if (!ids.length) return
  p.tell(TR('wg_line', frontList(ids.map(id => wgName(WG + id).append(Text.of(' ' + f.have[WG + id] + '/' + f.need[WG + id]))))).color('light_purple'))
  dvTellraw(p.server, p, [dvButton('wg_button.card', 'light_purple', '/dune_wargoods')])
}
function wgCard(s, p, all) {
  const st = warGet(s), f = st.front, live = frontLive(st)
  if (!all && !live) p.tell(TR('front.none').color('gray'))
  const ids = all || !live ? Object.keys(WAR_GOODS) : wgAsked(f)
  p.tell(TR(all || !live ? 'wg_all' : 'wg_title').color('gold'))
  ids.forEach(id => {
    let line = wgName(WG + id).color('light_purple')
    if (live && f.need[WG + id]) line.append(Text.of(' ' + f.have[WG + id] + '/' + f.need[WG + id]))
    p.tell(line.append(Text.of(': ').color('gray')).append(TR(live && wgUseful(f, id) ? wgText(f, id) : 'wg_fx.' + id).color('white')))
    p.tell(Text.of('  ').append(frontList(wgSteps(id).map(wgStepName))).color('dark_aqua'))
  })
  p.tell(TR('wg_bonus').color('gray'))
  p.tell(TR('wg_other').color('gray'))
  if (!all && live) dvTellraw(s, p, [dvButton('wg_button.all', 'aqua', '/dune_wargoods all')])
}

// ---------- the battle ----------
// Damage waits one tick: the deaths must be written after the state of this second
const wgLater = (s, cmds) => { s.scheduleInTicks(1, () => cmds.forEach(c => frontRun(s, c))) }
const wgPosts = (s, f) => {
  const site = frontSite(s), run = frontMem.bat ? frontMem.bat.six : null
  let spots = []
  if (run) spots = wgSpots(run)
  else for (let i = 0; i < f.posts; i++) spots.push(frontPostAt(site, f, i))
  return spots.map(at => { let x = Math.floor(at.x), z = Math.floor(at.z); return { x: x, y: frontHigh(frontLevel(s), x, z), z: z } })
}
// What stands for the posts in the other aims: those who leave and the depot they wait at, the road, the camp
const WG_ROAD = [28, 56, 84] // blocks from the start of the road
function wgSpots(run) {
  const plan = run.plan, x = run.x
  if (x.aim == 'evacuate') return [plan.wait].concat(x.cols.filter(c => c.state == 'walk').map(c => sixWalkAt(plan, c.d)))
  if (x.aim == 'ambush') return WG_ROAD.map(d => sixRoadAt(plan, d))
  return x.aim == 'sabotage' ? [plan.camp] : plan.posts
}
// The middle of the fight, and where the enemy comes from
const wgMiddle = (s, run) => run ? sixCentre(run.plan, run.site, run.x.aim) : frontSite(s)
const wgFrom = (s, run) => run ? run.x.lanes ? run.plan.from[run.x.lanes[Math.max(0, run.x.k - 1)]] : run.plan.camp : frontCampAt(frontSite(s))
// Where the soldiers brought back stand up: at the depot. The harvester is far from it: beside the machine, on the side
// of the depot, out of the way of the assaults
function wgBack(site, run, q) {
  if (!run || run.x.aim != 'harvest') return frontWaitAt(site, q)
  const c = run.plan.rig
  return { x: c.x + (site.x < c.x ? -24 : 24), z: c.z + (site.z < c.z ? -38 : 38) }
}
const wgNear = (at, r) => `x=${at.x},y=${at.y},z=${at.z},distance=..${r}`

// bat.wave: the wave that begins, 1 to 3; the only one of a sabotage and of an ambush
function wgWave(s, st, mine) {
  const f = st.front, bat = frontMem.bat, site = frontSite(s)
  const used = wgAsked(f).filter(id => f.have[WG + id] > 0)
  if (bat.wave == 1 && used.length) {
    s.tell(TR('wg_used').color('light_purple'))
    used.forEach(id => s.tell(Text.of('  ').append(wgName(WG + id)).append(Text.of(': ')).append(TR(wgText(f, id))).color('gray')))
  }
  const strong = Math.round(wgFx(f, 'belt', 'strength')), cover = Math.round(wgFx(f, 'sandbag', 'cover'))
  if (strong) frontRun(s, `effect give @e[tag=dune_front_ours] minecraft:strength ${strong} 0 true`)
  if (cover) frontRun(s, `effect give @e[tag=dune_front_ours] minecraft:resistance ${cover} 0 true`)
  if (bat.wave > 1) wgFallen(f).slice(0, wgRevive(f)).forEach(x => {
    x.q.men.push(x.troop)
    if (typeof cwRevived == 'function') cwRevived(s, f, x.q) // dune_colonywar.js
    frontSummon(s, f.id, x.troop, 'ours', x.q.id, wgBack(site, bat.six, x.q), frontPostAt(site, f, x.q.post), 'hold', '', `,"dfq${x.q.id}"`)
  })
  if (bat.gun && wgCounter(f) && bat.wave >= wgCounter(f)) {
    let c = frontCampAt(site), y = frontHigh(frontLevel(s), c.x, c.z)
    bat.gun = false
    frontRun(s, `particle minecraft:explosion_emitter ${c.x} ${y + 1} ${c.z} 0.5 0.5 0.5 0 4 force`)
    soundAt(frontLevel(s), c.x, y, c.z, 'minecraft:entity.generic.explode', 'block', 4, 0.6)
    frontDropGun(s)
    s.tell(TR('front.gun').color('green'))
  }
}

function wgSecond(s, st, mine, foes) {
  const f = st.front, bat = frontMem.bat
  if (!wgAsked(f).some(id => f.have[WG + id] > 0)) return
  const run = bat.six, t = bat.since, on = id => wgShare(f, id) > 0, later = []
  if (on('wire')) wgPosts(s, f).forEach(at => frontRun(s, `effect give @e[tag=dune_front_theirs,${wgNear(at, wgFx(f, 'wire', 'slow').toFixed(1))}] minecraft:slowness 2 1 true`))
  if (on('caltrop')) {
    let who = at => `@e[tag=dune_front_theirs,tag=!wg_pricked,${wgNear(at, WAR_GOODS.caltrop.fx.radius)}]`
    // hurt first, marked after: each foe once
    wgPosts(s, f).forEach(at => later.push(`execute as ${who(at)} run damage @s ${wgFx(f, 'caltrop', 'spike').toFixed(1)} minecraft:cactus`, `tag ${who(at)} add wg_pricked`))
  }
  // regeneration heals every 50 ticks: given again each second it would never stop healing
  if (on('filter') && t % 5 == 0) wgPosts(s, f).forEach(at => frontRun(s, `effect give @a[tag=dune_front_fighter,${wgNear(at, wgFx(f, 'filter', 'breath').toFixed(1))}] minecraft:regeneration 6 0 true`))
  const quiet = !!run && (run.x.aim == 'sabotage' ? run.x.alarm < 0 : run.x.aim == 'ambush' && !run.x.spotted && !run.x.carts.some(c => c.state == 'halt' || c.state == 'taken'))
  // a sabotage: the flares show the sentries, as many as the share of the delivery, until the alarm
  if (on('flare') && run && run.x.aim == 'sabotage') {
    if (quiet) foes.slice(0, Math.max(1, Math.round(foes.length * wgShare(f, 'flare')))).forEach(en => frontRun(s, `effect give ${en.uuid} minecraft:glowing 2 0 true`))
  } else if (on('flare') && t <= wgFx(f, 'flare', 'light')) frontRun(s, 'effect give @e[tag=dune_front_theirs] minecraft:glowing 2 0 true')
  // hidden players: the smoke only covers their approach (sixHaze in dune_sixfronts.js)
  if (on('smoke') && bat.wave > 0) {
    let hides = !!run && !run.x.lanes, blind = hides ? quiet : t <= wgFx(f, 'smoke', 'blind'), c = wgFrom(s, run), x = Math.floor(c.x), z = Math.floor(c.z)
    if (!hides) foes.forEach(en => en.frontNoShot(blind || typeof apuBlinds == 'function' && apuBlinds(en) || typeof itgBlinds == 'function' && itgBlinds(s))) // dune_appuis.js, dune_intrigue.js
    if (blind && t % 3 == 0) frontRun(s, `particle minecraft:campfire_signal_smoke ${x} ${frontHigh(frontLevel(s), x, z) + 1} ${z} 6 1 6 0.01 30 force`)
  }
  if (on('fuel') && t == WAR_GOODS.fuel.fx.at && foes.length) {
    let site = wgMiddle(s, run), n = Math.max(1, Math.round(wgFx(f, 'fuel', 'foes')))
    soundAt(frontLevel(s), site.x, frontSite(s).y + 20, site.z, 'minecraft:item.elytra.flying', 'neutral', 4, 1.4)
    foes.slice().sort((a, b) => Math.hypot(a.x - site.x, a.z - site.z) - Math.hypot(b.x - site.x, b.z - site.z)).slice(0, n).forEach(en => {
      later.push(`particle minecraft:flame ${en.x} ${en.y + 1} ${en.z} 0.4 1 0.4 0.05 40 force`, `damage ${en.uuid} ${WAR_GOODS.fuel.fx.strafe} minecraft:in_fire`)
    })
  }
  if (on('mortar') && t > 0 && t % WAR_GOODS.mortar.fx.every == 0 && foes.length) {
    let fx = WAR_GOODS.mortar.fx, hit = foes[wgCluster(foes.map(en => ({ x: en.x, z: en.z })), fx.radius)]
    let at = { x: hit.x.toFixed(1), y: hit.y.toFixed(1), z: hit.z.toFixed(1) }
    soundAt(frontLevel(s), hit.x, hit.y, hit.z, 'minecraft:entity.generic.explode', 'neutral', 3, 1.2)
    later.push(`particle minecraft:explosion_emitter ${at.x} ${at.y} ${at.z} 1 0 1 0 2 force`,
      `execute as @e[tag=dune_front_theirs,${wgNear(at, fx.radius)}] run damage @s ${wgFx(f, 'mortar', 'shell').toFixed(1)} minecraft:explosion`)
  }
  // the captain is the strongest of the foes on the field
  if (on('lens') && bat.captain && !bat.wgChief && foes.length) {
    let chief = foes.reduce((a, b) => b.getMaxHealth() > a.getMaxHealth() ? b : a)
    bat.wgChief = true
    chief.setHealth(chief.getMaxHealth() * (1 - wgFx(f, 'lens', 'chief')))
  }
  // the shell of this second is stopped, the gun loads again
  if (on('cell') && bat.gun && bat.mark && bat.gunT == FRONT_GUN - 1 && (bat.wgShield || 0) < Math.round(wgFx(f, 'cell', 'shield'))) {
    bat.wgShield = (bat.wgShield || 0) + 1
    frontRun(s, `particle minecraft:electric_spark ${bat.mark.x} ${bat.mark.y + 3} ${bat.mark.z} 2 1 2 0.2 80 force`)
    soundAt(frontLevel(s), bat.mark.x, bat.mark.y, bat.mark.z, 'minecraft:item.shield.block', 'neutral', 3, 0.7)
    bat.gunT = 0
    bat.mark = 0
  }
  if (later.length) wgLater(s, later)
}

// ---------- tools of the operators ----------
function wgTest(s, p, ids, part) {
  const st = warGet(s), f = st.front
  if (!frontLive(st)) { p.tell(TR('front.none').color('gray')); return }
  if (ids && !wgUseful(f, ids[0])) { p.tell(TR('wg_no_use').color('red')); return }
  if (ids) {
    wgAsked(f).forEach(id => wgDrop(f, id))
    ids.forEach(id => wgAsk(f, id, wgSize(f)))
  } else wgAsked(f).forEach(id => { f.have[WG + id] = Math.round(f.need[WG + id] * part / 100) })
  warPut(s, st)
  wgCard(s, p, false)
}
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  let ask = C.literal('ask').requires(op)
  Object.keys(WAR_GOODS).forEach(id => { ask.then(C.literal(id).executes(later((s, p) => wgTest(s, p, [id], 0)))) })
  e.register(C.literal('dune_wargoods').executes(later((s, p) => wgCard(s, p, false)))
    .then(C.literal('all').executes(later((s, p) => wgCard(s, p, true))))
    .then(ask)
    .then(C.literal('fill').requires(op).then(C.argument('part', A.INTEGER.create(e)).executes(c => {
      const p = c.source.player, part = Math.max(0, Math.min(100, A.INTEGER.getResult(c, 'part')))
      if (!p) return 0
      p.server.scheduleInTicks(1, () => wgTest(p.server, p, null, part))
      return 1
    }))))
})
