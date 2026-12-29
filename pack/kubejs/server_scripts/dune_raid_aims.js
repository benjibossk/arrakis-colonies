// The aims of the quiet raids in the game: the talk of the guards, the locked chest, the key and the hatches, the man
// led out, the store that burns. The rules are in dune_raid_more.js, the fort and its guards in dune_raid.js.

const DRD_NEW = {   // the texts of this file; the others are the older ones of raid.*
  step: ['words', 'chest', 'key', 'cell', 'seize', 'fire'], how: ['words', 'chest', 'key', 'cell', 'seize', 'fire'],
  lost: ['emptied', 'moved', 'shut', 'doused', 'killed']
}
// the gun's texts are rs6.* (dune_raid_plan.js)
const DRD_SIX = { step: ['charge'], how: ['charge'], lost: ['spiked'] }
const drdText = (what, id) => ((DRD_SIX[what] || []).indexOf(id) >= 0 ? 'rs6.' : (DRD_NEW[what] || []).indexOf(id) >= 0 ? 'tr_raid.' : 'raid.') + what + '.' + id
const drdAimName = id => (id == 'gun' ? 'rs6.aim.' : 'tr_raid.aim.') + id
// What an aim says when it is won, lost or in hand: the older texts speak of the orders
const drdAimText = (run, what, old) => run.id == 'orders' ? 'raid.' + old : (run.id == 'gun' ? 'rs6.' : 'tr_raid.') + what + '.' + run.id
const drdNoteText = (run, fiche) => fiche.note ? 'tr_raid.note.' + fiche.note
  : run.id != 'orders' && (fiche.id == 'back' || fiche.id == 'officer') || fiche.id == 'court' || fiche.id == 'feeder' || fiche.id == 'listener'
    ? 'tr_raid.note.' + fiche.id : 'raid.note.' + fiche.id
const drdSpot = (site, c) => ({ x: site.x + c[0], y: site.y + c[1], z: site.z + c[2] })
const drdSame = (b, at) => b.x == at.x && b.y == at.y && b.z == at.z
const drdPut = (s, at, block) => drdCmd(s, `setblock ${at.x} ${at.y} ${at.z} ${block}`)
const drdTellNear = (s, data, key, color, a, b) => drdRaiders(s).filter(p => drdDist(p, data.site) <= 96)
  .forEach(p => p.tell((b != null ? TR(key, a, b) : a != null ? TR(key, a) : TR(key)).color(color)))

// ---------- the fort made ready ----------
const DRD_PILE = { b: ['minecraft:barrel', 'minecraft:barrel'], t: ['minecraft:white_wool', 'minecraft:white_carpet'], x: ['minecraft:basalt', 'minecraft:air'] }
function drdPrepare(s, data) {
  const run = data.run, site = data.site, place = drdPlaceOf(run)
  // the chests of the fort are not filled again before every raid
  place.chests.forEach(c => { const at = drdSpot(site, c); emptyChest(s.getLevel('dune:arrakis'), at.x, at.y, at.z) })   // dune_dig_fields.js
  if (run.sealed) place.seal[run.sealed].forEach(c => drdPut(s, drdSpot(site, c), 'minecraft:iron_bars[east=true,west=true]'))
  if (run.id == 'free') place.cells.forEach(c => drdPut(s, drdSpot(site, c.at), 'minecraft:iron_trapdoor'))
  if (run.id == 'store') place.piles.forEach((c, i) => drdPile(s, data, i))
  if (run.id == 'gun') drdGunBuild(s, data)   // dune_raid_six.js
}
function drdPile(s, data, i) {
  const at = drdSpot(data.site, drdPlaceOf(data.run).piles[i]), look = DRD_PILE[data.run.store.piles[i]] || ['minecraft:air', 'minecraft:air']
  look.forEach((block, k) => drdPut(s, { x: at.x, y: at.y + k, z: at.z }, block))
}
// What the raid needs cannot be broken: the vault, the hatches, the piles
function drdKept(data, b) {
  const run = data.run, site = data.site, place = drdPlaceOf(run)
  if (place.caches.some(c => drdSame(b, drdSpot(site, c.at)))) return true
  if (run.id == 'steal') return drdSame(b, drdSpot(site, place.vault))
  if (run.id == 'free') return place.cells.some(c => drdSame(b, drdSpot(site, c.at)))
  if (run.id == 'gun') return place.gun.parts.concat(place.gun.body).some(c => drdSame(b, drdSpot(site, c)))
  return run.id == 'store' && drdPileAt(data, b) >= 0
}
function drdPileAt(data, b) {
  let hit = -1
  drdPlaceOf(data.run).piles.forEach((c, i) => {
    const at = drdSpot(data.site, c)
    if (data.run.store.piles[i] && b.x == at.x && b.z == at.z && (b.y == at.y || b.y == at.y + 1)) hit = i
  })
  return hit
}

// ---------- won, lost ----------
function drdGot(s, data, p) {
  const run = data.run
  run.copied = true
  run.holder = String(p.username)
  run.wait = false
  drdPart(run, run.holder)
  p.tell(TR(drdAimText(run, 'got', 'copied')).color('green'))
}
function drdDropped(s, data) {
  const run = data.run
  drdMem.away = 0
  run.taken = false
  drdLost(run)
  drdSoldiers(s, 'drg_escort').forEach(en => en.discard())
  drdTellNear(s, data, drdAimText(run, 'gone', 'copy_lost'), 'red')
}
// A place of the fort disturbed: they come and look
function drdDisturb(s, data, at) {
  if (drdSearch(data.run, { x: at.x, y: at.y, z: at.z })) drdTellNear(s, data, 'tr_raid.noise', 'yellow')
}

// ---------- the hand on a block: true when the click was for the raid ----------
function drdTouch(s, data, p, b) {
  const run = data.run, site = data.site, place = drdPlaceOf(run)
  if (run.state != 'run' || !run.built) return false
  if (run.id == 'steal' && drdSame(b, drdSpot(site, place.vault))) { drdLock(s, data, p); return true }
  if (run.id == 'free') {
    let cell = -1
    place.cells.forEach((c, i) => { if (drdSame(b, drdSpot(site, c.at))) cell = i })
    if (cell < 0) return false
    drdPart(run, p.username)
    if (drdDecoyHatch(s, data, p, b, cell)) return true   // dune_raid_six.js
    let out = drdHatch(run, cell)
    soundAt(b.level, b.x, b.y, b.z, out == 'ok' ? 'minecraft:block.iron_trapdoor.open' : 'minecraft:block.iron_trapdoor.close', 'block', 1, 0.8)
    if (out == 'ok') {
      drdPut(s, drdSpot(site, place.cells[cell].at), 'minecraft:iron_trapdoor[open=true]')
      run.at = drdSpot(site, place.cells[cell].front)
      drdGot(s, data, p)
      if (run.decoy != null) run.wait = true   // he waits to be taken, like the other one
    } else p.tell(TR('tr_raid.hatch.' + out).color(out == 'empty' ? 'red' : 'yellow'))
    if (out == 'empty' || out == 'ok' && run.habit == 'wary') drdDisturb(s, data, b)
    drdSave(s)
    return true
  }
  if (run.id == 'store') {
    let i = drdPileAt(data, b)
    if (i < 0) return false
    drdTorch(s, data, p, i)
    return true
  }
  return false
}

// ---------- steal ----------
function drdLock(s, data, p) {
  const run = data.run
  if (run.copied) { p.tell(TR('tr_raid.lock.done').color('gray')); return }
  if (!p.isCrouching()) { p.tell(TR('raid.cache.sneak').color('yellow')); return }
  drdPart(run, p.username)
  const known = drdHeard(run), words = drdWords(run)
  p.tell(TR('tr_raid.lock.ask', String((run.said || []).length + 1)).color('gold'))
  known.forEach(k => p.tell(TR('tr_raid.lock.known', String(k + 1), TR('tr_raid.word.' + DRD_WORDS[words[k]])).color('aqua')))
  dvTellraw(s, p, DRD_WORDS.map((w, i) => dvButton('tr_raid.word.' + w, 'yellow', '/dune_raid say ' + i)))
}
function drdSayCmd(s, p, word) {
  const data = drdLoad(s)
  if (!drdLive(data) || data.run.id != 'steal' || !data.run.built) { p.tell(TR('raid.none').color('gray')); return }
  const run = data.run, at = drdSpot(data.site, drdPlaceOf(run).vault)
  if (String(p.level.dimension) != DRD_DIM || Math.hypot(p.x - at.x - 0.5, p.y - at.y, p.z - at.z - 0.5) > 5) { p.tell(TR('tr_raid.lock.far').color('yellow')); return }
  if (run.copied) { p.tell(TR('tr_raid.lock.done').color('gray')); return }
  const out = drdSay(run, word)
  if (!out) {
    p.tell(TR('tr_raid.lock.said', String((run.said || []).length), TR('tr_raid.word.' + DRD_WORDS[word])).color('gray'))
  } else if (out.ok) {
    soundAt(s.getLevel(DRD_DIM), at.x, at.y, at.z, 'minecraft:block.chest.open', 'block', 1, 0.8)
    drdGot(s, data, p)
  } else {
    p.tell(TR('tr_raid.lock.wrong', String(out.right)).color('red'))
    drdDisturb(s, data, at)
  }
  drdSave(s)
}
// Crouched near a man who talks and suspects nothing
function drdEars(s, data, raiders) {
  const run = data.run, talk = drdPlaceOf(run).talk
  if (run.id != 'steal' || run.copied || run.alert != 'calm') return
  drdSoldiers(s, drdTag(data)).forEach(en => {
    const id = drdIdOf(en), k = talk.indexOf(id), g = drdMem.eyes[String(en.uuid)]
    if (k < 0 || g && (g.doubt || g.full)) return
    const ear = raiders.filter(p => p.isCrouching() && Math.hypot(p.x - en.x, p.y - en.y, p.z - en.z) <= DRD_HEAR.range)
    if (!ear.length) return
    ear.forEach(p => drdPart(run, p.username))
    if (drdListen(run, id) < 0) return
    drdTellNear(s, data, 'tr_raid.heard', 'aqua', String(k + 1), TR('tr_raid.word.' + DRD_WORDS[drdWords(run)[k]]))
  })
}

// ---------- the hand on a man: the key, the capture, the companion ----------
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server, en = e.target
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || !en.getTags().contains('drd')) return
  const data = drdLoad(s)
  if (!drdLive(data) || !en.getTags().contains(drdTag(data))) return
  const run = data.run, id = drdIdOf(en), name = String(p.username)
  if (id == 'escort') {
    if (run.holder == name) run.wait = !run.wait
    else { run.holder = name; run.wait = false }
    drdMem.away = 0
    drdPart(run, name)
    p.tell(TR(run.wait ? 'tr_raid.escort.waits' : 'tr_raid.escort.follows').color('aqua'))
    drdSave(s)
    e.cancel()
    return
  }
  const wantsKey = run.id == 'free' && id == drdPlaceOf(run).key && !run.key, wantsMan = run.id == 'capture' && id == 'officer' && !run.copied
  if (!wantsKey && !wantsMan) return
  if (!p.isCrouching()) { p.tell(TR('tr_raid.crouch').color('yellow')); return }
  if (wantsMan && String(p.mainHandItem.id) != 'minecraft:lead') { p.tell(TR('tr_raid.need_lead').color('yellow')); return }
  const g = drdMem.eyes[String(en.uuid)] || (drdMem.eyes[String(en.uuid)] = drdEye())
  drdPart(run, name)
  if (!drdSilent(run, g, { x: en.x, z: en.z, yaw: Number(en.getYHeadRot()) }, { x: p.x, z: p.z, crouch: true })) {
    p.tell(TR('tr_raid.felt').color('red'))
    drdShout(s, data, en, { x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) })
  } else if (wantsKey) drdKeyFound(s, data)
  else {
    run.taken = true
    run.at = { x: Math.floor(en.x), y: Math.floor(en.y), z: Math.floor(en.z) }
    en.discard()
    drdGot(s, data, p)
  }
  drdSave(s)
  e.cancel()
})
function drdKeyFound(s, data) {
  data.run.key = true
  drdTellNear(s, data, 'tr_raid.key', 'green')
}
// A dead guard. True when the raid ends with him
function drdFallen(s, data, id, byPlayer) {
  const run = data.run
  if (run.id == 'free' && id == drdPlaceOf(run).key && !run.key) drdKeyFound(s, data)
  if (run.id != 'capture' || id != 'officer' || run.copied || !byPlayer) return false
  drdLose(run, 'killed')
  return true
}

// The man led out: he walks behind the one who leads him, and is easier to see than a crouched raider.
// He cannot be hurt; he is put back beside his leader when a wall or a ladder parts them, and after a restart.
function drdEscort(s, data, raiders) {
  const run = data.run, kind = DRD_RAIDS[run.id].escort
  if (!kind || !run.copied) return
  const leader = raiders.filter(p => String(p.username) == run.holder)[0]
  const en = drdSoldiers(s, drdTag(data)).filter(x => drdIdOf(x) == 'escort')[0]
  if (!en) {
    let at = leader && !run.wait ? { x: Math.floor(leader.x), y: Math.floor(leader.y), z: Math.floor(leader.z) } : run.at
    if (!at || !drdLoaded(s, at.x, at.z)) return
    drdSummon(s, data, 'escort', kind == 'officer' ? 'harkonnen_overseer' : drdCaptive(run).troop, at, kind == 'officer' ? DRD_NAMES[data.com.name] : null)
    s.scheduleInTicks(1, () => drdSoldiers(s, 'drg_escort').forEach(x => {
      if (x.getTags().contains('drd_new')) { x.removeTag('drd_new'); x.setInvulnerable(true) }
    }))
    return
  }
  en.setTarget(null)
  run.at = { x: Math.floor(en.x), y: Math.floor(en.y), z: Math.floor(en.z) }
  if (!leader || run.wait) {
    if (String(en.frontOrderName()) != 'hold') en.frontOrder('hold', run.at.x, run.at.y, run.at.z, '')
    return
  }
  if (Math.hypot(en.x - leader.x, en.z - leader.z) > 10 || Math.abs(en.y - leader.y) > 2) en.teleportTo(leader.x, leader.y, leader.z)
  if (String(en.frontOrderName()) != 'follow') en.frontOrder('follow', leader.x, leader.y, leader.z, String(leader.uuid))
}

// ---------- store ----------
function drdTorch(s, data, p, i) {
  const run = data.run, at = drdSpot(data.site, drdPlaceOf(run).piles[i]), lvl = s.getLevel(DRD_DIM), item = String(p.mainHandItem.id)
  drdPart(run, p.username)
  if (run.store.piles[i] == 't' && item != 'minecraft:flint_and_steel') {
    if (!drdWake(run, i)) return
    drdPile(s, data, i)
    p.tell(TR('tr_raid.woken').color('green'))
    drdDisturb(s, data, at)
    drdSave(s)
    return
  }
  if (item != 'minecraft:flint_and_steel') { p.tell(TR('tr_raid.need_flint').color('yellow')); return }
  const out = drdLight(run, i)
  if (out == 'none' || out == 'burning') return
  soundAt(lvl, at.x, at.y, at.z, 'minecraft:item.flintandsteel.use', 'block', 1, 1)
  if (out == 'seen') {
    p.tell(TR('tr_raid.third_light').color('red'))
    if (drdAlarm(run, at)) {
      drdTellNear(s, data, 'raid.alarm', 'red')
      drdSoldiers(s, drdTag(data)).forEach(g => drdPace(s, g, false))
    }
  } else p.tell(TR('tr_raid.lit').color('gold'))
  drdSave(s)
}
function drdBurning(s, data) {
  const run = data.run
  if (run.id != 'store') return
  const place = drdPlaceOf(run), wind = DRD_WINDS[run.store.wind], smoke = drdSpot(data.site, place.smoke)
  // the smoke over the gate leans with the wind
  for (let k = 0; k < 4; k++) drdCmd(s, `particle minecraft:campfire_cosy_smoke ${smoke.x + 0.5 + wind[0] * k} ${smoke.y + k * 0.4} ${smoke.z + 0.5 + wind[1] * k} ${wind[0]} 0.2 ${wind[1]} 0.08 0 force`)
  Object.keys(run.store.burn).forEach(i => {
    const at = drdSpot(data.site, place.piles[Number(i)])
    drdCmd(s, `particle minecraft:flame ${at.x + 0.5} ${at.y + 1.6} ${at.z + 0.5} 0.4 0.6 0.4 0.02 30 force`)
  })
  const tents = !!run.tents, had = !!run.copied
  drdFire(run).forEach(i => {
    const at = drdSpot(data.site, place.piles[i])
    drdPile(s, data, i)
    soundAt(s.getLevel(DRD_DIM), at.x, at.y, at.z, 'minecraft:entity.generic.burn', 'block', 2, 0.6)
    drdDisturb(s, data, at)
  })
  if (run.tents && !tents) drdTellNear(s, data, 'tr_raid.tent_burnt', 'red')
  if (run.copied && !had) drdTellNear(s, data, 'tr_raid.got.store', 'green')
}

// ---------- every second, after the guards ----------
// Returns 'out' when the last step is done
function drdAimSecond(s, data, raiders, near) {
  const run = data.run, site = data.site, step = drdNow(run).id
  drdEars(s, data, near)
  drdBurning(s, data)
  drdEscort(s, data, raiders)
  if (run.known) drdSoldiers(s, drdTag(data)).forEach(en => en.setGlowing(step == 'approach' || step == 'scout'))
  if (step != 'exit') return ''
  const need = drdOutNeed(run)
  if (!DRD_RAIDS[run.id].load) {
    // nothing to carry: out when nobody is left inside, or a minute after the first
    let mine = raiders.filter(p => run.part && run.part[String(p.username)]), out = mine.filter(p => drdDist(p, site) >= need)
    if (!out.length || drdMem.seen) return ''
    drdMem.away++
    return out.length == mine.length || drdMem.away >= 60 ? 'out' : ''
  }
  const holder = raiders.filter(p => String(p.username) == run.holder)[0]
  if (holder && DRD_RAIDS[run.id].heavy && drdDist(holder, site) <= 96) s.runCommandSilent(`effect give ${holder.username} minecraft:slowness 3 1 true`)
  if (holder && drdDist(holder, site) >= need && !drdMem.seen && !(DRD_RAIDS[run.id].escort && run.wait)) return 'out'
  // the bearer has left the planet or the game: a minute later the others may win it again
  drdMem.away = holder ? 0 : drdMem.away + 1
  if (drdMem.away >= 60) drdDropped(s, data)
  return ''
}

// ---------- the start and the prize ----------
function drdPlan(data) {
  const com = data.com, boon = data.boon || {}
  data.boon = null
  return { place: drdPlaceId(com), habit: drdHabit(com), sealed: drdSealed(com), known: !!boon.known, short: !!boon.short }
}
// What this aim leaves behind it, besides the pay. The raid is closed already: data.run is empty
function drdPrize(s, data, run, names) {
  const prize = DRD_RAIDS[run.id].prize
  const here = names.map(name => playerNamed(s, name)).filter(p => !!p)
  if (prize == 'nogun') drdGunPrize(s, data, here)   // dune_raid_six.js
  if (prize == 'known' || prize == 'short') {
    data.boon = {}
    data.boon[prize] = true
    drdSave(s)
    here.forEach(p => p.tell(TR('tr_raid.prize.' + prize).color('aqua')))
  }
  if (prize == 'friend') {
    let reps = {}
    reps[drdCaptive(run).house] = 5
    here.forEach(p => addReps(p, reps, 'tr_raid'))
  }
  if (prize == 'plan' && here.length) planGift(s, here[0], null)   // dune_plans.js, for the whole team
}
