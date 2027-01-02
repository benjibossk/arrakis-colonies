// The Missionaria Protectiva in the game: listening, the sign, the tale, the call, and what a place remembers.
// Rules in dune_missionaria_engine.js. Saved in persistentData 'dune_mpr' { open, places }
// and 'dune_mpr_men' { list, num }: the guides, which change every second.
// Closed until an operator opens it (/dune_legend on). No block is ever placed or broken: the sign is a point in the save,
// shown by a few sparks to those who know of it. Everything is kept by the server and by uuid: a death, a disconnection
// or a restart loses nothing.

const MPR_SPOTS = ['sietch', 'sietch_tabr', 'sietch_jacurutu', 'fremen_village']
const MPR_NEAR = 5        // blocks from the person one speaks to
const MPR_ALONE = 8       // nobody this close to the sign
const MPR_HAND = 4        // blocks from the sign to make the call
const MPR_SEE = 32        // blocks from which the sparks are seen, and a companion shares the call
const MPR_LOST = 32       // a guide left further behind catches up at once
const MPR_NPCS = ['dune_npc_fremen_naib', 'dune_npc_worm_master', 'dune_npc_water_seller']
const MPR_WATER = 'legendarysurvivaloverhaul:purified_water_bottle'
const mprMem = { failed: false, hint: {} }

function mprLoad(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_mpr')) || 'null') } catch (err) { console.error('[dune] the legends could not be read: ' + err) }
  return Object.assign({ open: false, places: [] }, st || {})
}
function mprSave(s, st) { s.persistentData.putString('dune_mpr', JSON.stringify(st)) }
function mprMen(s) {
  try { return JSON.parse(String(s.persistentData.getString('dune_mpr_men')) || 'null') || { list: [], num: 0 } } catch (err) { return { list: [], num: 0 } }
}
function mprMenSave(s, m) { s.persistentData.putString('dune_mpr_men', JSON.stringify(m)) }
const mprNow = s => Number(s.overworld().time)
const mprId = p => String(p.uuid)
const mprFace = en => String(en.uuid).slice(-8)   // short: 240 places must fit in one save
const mprNo = (p, why) => { p.tell(TR('mpr.no.' + why).color('red')) }
const mprName = tale => TR('mpr.tale.' + tale)
const mprWhere = (p, r) => opsWhere(p, { dim: OPS_ARRAKIS, x: r.x, z: r.z }, 'crs.where')   // dune_ops.js
const mprKind = r => TR(r.big ? 'mpr.sietch' : 'mpr.village')

// ---------- the place ----------
// Its identity: the kind of structure and the chunk its generation started from. The game saves that chunk with the
// structure and derives it from the seed, so it is the same after a restart and for every player.
// The point and the radius come from the bounds of the structure and are written down at the first word.
function mprPlaceAt(level, x, y, z) {
  if (String(level.dimension) != OPS_ARRAKIS) return null
  let at = new ArkPos(Math.floor(x), Math.floor(y), Math.floor(z))   // dune_arrakeen.js
  for (let i = 0; i < MPR_SPOTS.length; i++) {
    let found = level.structureManager()['getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)'](at, ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse('dune:' + MPR_SPOTS[i])))
    if (!found || found.isValid() != true) continue
    let c = found.getChunkPos(), b = found.getBoundingBox()
    let wide = Math.max(Number(b.maxX()) - Number(b.minX()), Number(b.maxZ()) - Number(b.minZ()))
    return { k: MPR_SPOTS[i] + ':' + Number(c.x) + ',' + Number(c.z), big: MPR_SPOTS[i] != 'fremen_village', r: Math.ceil(wide / 2) + 16,
      x: Math.floor((Number(b.minX()) + Number(b.maxX())) / 2), z: Math.floor((Number(b.minZ()) + Number(b.maxZ())) / 2) }
  }
  return null
}
function mprPlaceOf(p, folk) {
  try { return mprPlaceAt(p.level, p.x, p.y, p.z) || mprPlaceAt(p.level, folk.x, folk.y, folk.z) }
  catch (err) { console.error('[dune] the place of a legend was not read: ' + err); return null }
}
// the people of the desert: villagers, and the three who hold a sietch. Not the citizens of a colony
function mprIsFolk(en) {
  let type = String(en.type)
  if (type == 'minecraft:villager') return !en.isBaby()
  return type == 'easy_npc:humanoid' && MPR_NPCS.some(t => en.tags.contains(t) == true)
}
function mprFolk(p, far) {
  let out = []
  p.level.getEntitiesWithin(p.boundingBox.inflate(far)).forEach(en => {
    let d = Math.hypot(en.x - p.x, en.y - p.y, en.z - p.z)
    if (d <= far && en.isAlive() && mprIsFolk(en)) out.push([d, en])
  })
  return out.sort((a, b) => a[0] - b[0]).map(o => o[1])
}

// ---------- the card ----------
const mprButtons = (s, p, list) => dvTellraw(s, p, list.reduce((out, b, i) => out.concat(i ? ['  '] : []).concat([b]), []))
// false, and why, when this player has nothing to do with legends now
function mprMay(s, p, st) {
  if (!st.open) { mprNo(p, 'closed'); return false }
  if (getFaction(p) != 'bene_gesserit') { mprNo(p, 'house'); return false }
  if (!p.isAlive() || p.isSpectator()) return false
  return true
}
function mprCard(s, p, r) {
  let step = mprStep(r)
  p.tell(TR('mpr.at', mprKind(r), mprWhere(p, r)).color('light_purple'))
  if (r.tale) p.tell(TR('mpr.chosen', mprName(r.tale)).color('gray'))
  p.tell(TR('mpr.step.' + step, step == 'hear' ? String(MPR.hear - r.heard.length) : String(MPR.spice)).color('white'))
  if (step == 'hear') mprButtons(s, p, [dvButton('mpr.button.listen', 'green', '/dune_legend listen')])
  if (step == 'choose' || step == 'sign') MPR.tales.forEach(t => dvTellraw(s, p, ['- ', dvButton('mpr.tale.' + t, r.tale == t ? 'green' : 'aqua', '/dune_legend choose ' + t), ' ',
    Object.assign(TO('mpr.gives.' + t), { color: 'gray' })]))
  if (step == 'sign') mprButtons(s, p, [dvButton('mpr.button.sign', 'green', '/dune_legend sign')])
  if (step == 'tell') {
    p.tell(TR(r.big ? 'mpr.aloud_naib' : 'mpr.aloud').color('gray'))
    p.tell(TR('mpr.whisper').color('gray'))
    mprButtons(s, p, [dvButton('mpr.button.aloud', 'gold', '/dune_legend tell aloud'), dvButton('mpr.button.whisper', 'aqua', '/dune_legend tell whisper')])
  }
  mprButtons(s, p, [dvButton('mpr.button.drop', 'red', '/dune_legend drop')])
}
function mprShow(s, p) {
  let st = mprLoad(s)
  if (!mprMay(s, p, st)) return
  let team = planTeam(p), now = mprNow(s), run = mprSowing(st, team), far = r => Math.hypot(r.x - p.x, r.z - p.z)   // dune_plans.js
  p.tell(TR('mpr.title').color('gold'))
  if (run) mprCard(s, p, run)
  else {
    p.tell(TR('mpr.intro').color('gray'))
    mprButtons(s, p, [dvButton('mpr.button.listen', 'green', '/dune_legend listen')])
  }
  let list = st.places.filter(r => r.s != 's' && mprMine(r, team)).sort((a, b) => far(a) - far(b)).slice(0, 6)
  list.forEach(r => {
    let state = r.s == 'g' ? (mprRipe(r, now) ? 'ripe' : mprAge(r, now) < MPR.green ? 'green' : 'grows') : r.s == 'h' ? 'held' : 'betrayed'
    p.tell(TR('mpr.is.' + state, mprKind(r), mprWhere(p, r)).color(state == 'ripe' ? 'green' : state == 'betrayed' ? 'red' : 'gray'))
  })
  if (list.some(r => r.s == 'g')) mprButtons(s, p, [dvButton('mpr.button.call', 'gold', '/dune_legend call')])
  if (list.some(r => r.s == 'h')) mprButtons(s, p, [dvButton('mpr.button.cup', 'aqua', '/dune_legend cup')])
  // tales told aloud by others, ripe: any sister may use them
  st.places.filter(r => r.pub == 1 && mprRipe(r, now) && !mprMine(r, team)).sort((a, b) => far(a) - far(b)).slice(0, 3)
    .forEach(r => p.tell(TR('mpr.rumour', mprKind(r), mprWhere(p, r)).color('light_purple')))
}

// ---------- sowing ----------
function mprListen(s, p) {
  let st = mprLoad(s)
  if (!mprMay(s, p, st)) return
  let folk = mprFolk(p, MPR_NEAR)
  if (!folk.length) return mprNo(p, 'nobody')
  let place = mprPlaceOf(p, folk[0]), run = mprSowing(st, planTeam(p))
  // between two houses the ground belongs to no piece: the place already begun is known by its bounds
  if (!place && run && String(p.level.dimension) == OPS_ARRAKIS && mprInside(run, p.x, p.z)) place = run
  if (!place) return mprNo(p, 'place')
  // someone who has not spoken yet, if there is one
  let heard = run && run.k == place.k ? run.heard : [], who = folk.filter(en => heard.indexOf(mprFace(en)) < 0)[0] || folk[0]
  let out = mprHear(st, place, mprId(p), planTeam(p), mprFace(who), mprNow(s))
  if (out.no) {
    mprNo(p, out.no)
    if (out.no == 'busy' || out.no == 'enough') mprCard(s, p, run)
    return
  }
  mprSave(s, st)
  p.tell(TR('mpr.says', TR(out.clue)).color('yellow'))
  soundAt(p.level, who.x, who.y, who.z, 'minecraft:entity.villager.ambient', 'neutral', 0.6, 0.8)
  if (out.left) p.tell(TR('mpr.left', String(out.left)).color('gray'))
  else mprCard(s, p, out.run)
}
// the sowing of this player's team, with the player standing in its place
function mprOn(s, p, st) {
  if (!mprMay(s, p, st)) return null
  let run = mprSowing(st, planTeam(p))
  if (!run) { mprNo(p, 'none'); return null }
  if (String(p.level.dimension) != OPS_ARRAKIS || !mprInside(run, p.x, p.z)) {
    mprNo(p, 'away')
    p.tell(mprWhere(p, run))
    return null
  }
  return run
}
function mprPick(s, p, tale) {
  let st = mprLoad(s), run = mprOn(s, p, st)
  if (!run) return
  if (mprChoose(run, tale, mprNow(s))) mprSave(s, st)
  mprCard(s, p, run)
}
function mprHide(s, p) {
  let st = mprLoad(s), run = mprOn(s, p, st)
  if (!run) return
  if (mprStep(run) != 'sign') return mprCard(s, p, run)
  if (mprFolk(p, MPR_ALONE).length) return mprNo(p, 'seen')
  if (dvCount(p, 'dunemm:spice') < MPR.spice) return mprNo(p, 'spice')   // dune_voyages.js
  if (!mprSign(run, [Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)], mprNow(s))) return
  mprSave(s, st)
  dvTake(p, 'dunemm:spice', MPR.spice)
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.sand.place', 'player', 1, 0.7)
  p.tell(TR('mpr.signed', String(run.at[0]), String(run.at[1]), String(run.at[2])).color('green'))
  mprCard(s, p, run)
}
function mprSpeak(s, p, aloud) {
  let st = mprLoad(s), run = mprOn(s, p, st)
  if (!run) return
  if (mprStep(run) != 'tell') return mprCard(s, p, run)
  let folk = mprFolk(p, MPR_NEAR)
  if (!folk.length) return mprNo(p, 'nobody')
  // in a sietch only the naib speaks for all
  if (aloud && run.big && !folk.some(en => en.tags.contains('dune_npc_fremen_naib') == true)) return mprNo(p, 'naib')
  if (!mprTell(run, aloud, mprNow(s))) return
  mprSave(s, st)
  p.tell(TR(aloud ? 'mpr.told_aloud' : 'mpr.told_whisper').color('gold'))
  // the sisters are never told how well it was chosen: they were told what the people hope for
  p.tell(TR('mpr.wait').color('gray'))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.amethyst_block.chime', 'player', 1, 0.6)
}
function mprDrop(s, p, sure) {
  let st = mprLoad(s), run = mprSowing(st, planTeam(p))
  if (!run) return mprNo(p, 'none')
  if (!sure) {
    p.tell(TR('mpr.drop_sure').color('yellow'))
    mprButtons(s, p, [dvButton('mpr.button.drop', 'red', '/dune_legend drop sure')])
    return
  }
  st.places = st.places.filter(r => r !== run)
  mprSave(s, st)
  p.tell(TR('mpr.dropped').color('gray'))
}

// ---------- the call ----------
// why nothing can be called on from here: no sign at all, or the sign that is here and what closes it to this sister
function mprBarred(p, near) {
  if (!near.length) return mprNo(p, 'sign')
  let grown = near.filter(q => q.s == 'g')[0]
  p.tell(TR(!grown ? 'f30.sign_untold' : grown.pub == 1 ? 'f30.sign_unripe' : 'f30.sign_whisper').color('red'))
}
function mprSpeakUp(s, p) {
  let st = mprLoad(s)
  if (!mprMay(s, p, st)) return
  let team = planTeam(p), now = mprNow(s)
  if (String(p.level.dimension) != OPS_ARRAKIS) return mprNo(p, 'sign')
  // only a sowing with its sign drawn and a tale still growing have one: a place called on or betrayed has none left
  let near = st.places.filter(q => !!q.at && Math.hypot(q.at[0] + 0.5 - p.x, q.at[1] - p.y, q.at[2] + 0.5 - p.z) <= MPR_HAND)
  let r = near.filter(q => mprMayCall(q, team, now))[0]
  if (!r) return mprBarred(p, near)
  let tale = r.tale, level = mprCall(r, mprId(p), team, now)
  if (level < 0) return mprNo(p, 'green')
  // written before anything is given: a stop in between, or a second sister in the same moment, gives nothing twice
  mprSave(s, st)
  if (tale == 'guide') {
    let m = mprMen(s)
    m.list.push({ o: mprId(p), n: MPR.men[level], left: MPR.minutes[level] * 60, id: ++m.num })
    mprMenSave(s, m)
  }
  console.info('[mission] missionaria/' + tale + ' strength=' + level + ' place=' + r.k)
  joueurs(s).filter(q => String(q.level.dimension) == OPS_ARRAKIS && Math.hypot(q.x - p.x, q.z - p.z) <= MPR_SEE)
    .forEach(q => q.tell(TR('mpr.call.' + tale, String(p.username)).color('gold')))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.bell.resonate', 'player', 1, 0.7)
  p.tell(TR('mpr.strength.' + level).color(level > 1 ? 'green' : 'yellow'))
  addRep(p, MPR.reps[level], 'legend')
  if (tale == 'water') {
    hydrate(p, 20)   // dune_survival.js
    fieldGive(s, mprId(p), MPR_WATER, MPR.water[level], 'missionaria')   // dune_field.js
    p.tell(TR('mpr.got.water', String(MPR.water[level])).color('aqua'))
  } else if (tale == 'guide') p.tell(TR('mpr.got.guide', String(MPR.men[level]), String(MPR.minutes[level])).color('aqua'))
  else joueurs(s).filter(q => q.isAlive() && team.indexOf(mprId(q)) >= 0 && String(q.level.dimension) == OPS_ARRAKIS && Math.hypot(q.x - p.x, q.z - p.z) <= MPR_SEE).forEach(q => {
    q.persistentData.putInt('mpr_storm', Math.max(q.persistentData.getInt('mpr_storm'), MPR.storm[level] * 20))
    q.tell(TR('mpr.got.storm', String(Math.floor(MPR.storm[level] / 60)), String(MPR.storm[level] % 60)).color('aqua'))
  })
  p.tell(TR('mpr.holds').color('gray'))
}
function mprDrink(s, p) {
  let st = mprLoad(s)
  if (!mprMay(s, p, st)) return
  if (!mprFolk(p, MPR_NEAR).length) return mprNo(p, 'nobody')
  let team = planTeam(p), here = st.places.filter(r => r.s == 'h' && mprMine(r, team) && String(p.level.dimension) == OPS_ARRAKIS && mprInside(r, p.x, p.z))
  if (!here.length) return mprNo(p, 'stranger')
  if (!here.some(r => mprCup(r, team, mprNow(s)))) return mprNo(p, 'cup')
  mprSave(s, st)
  hydrate(p, 10)
  p.tell(TR('mpr.cup').color('aqua'))
}

// Called by dune_storms.js for each player out in a storm, every 10 ticks: true when the sand does them no harm
function mprStormSafe(server, p) {
  let left = p.persistentData.getInt('mpr_storm')
  if (left <= 0) return false
  p.persistentData.putInt('mpr_storm', Math.max(0, left - 10))
  if (left % 200 < 10) p.setStatusMessage(TR('mpr.storm_bar', String(Math.ceil(left / 20))).color('gold'))
  return true
}

// ---------- the guides ----------
// Shown and moved by the clock of dune_field.js, as the companions of the ambush are
function mprShown(s) { return mprMen(s).list.length > 0 }
function mprSecond(s, ix) {
  let m = mprMen(s), seen = false
  m.list.forEach(g => {
    let key = 'mpr-' + g.id, men = fieldGroup(ix, key), p = joueurs(s).filter(q => mprId(q) == g.o)[0]
    if (!p || !p.isAlive() || String(p.level.dimension) != OPS_ARRAKIS) { fieldDismiss(men); return }   // they wait for her
    g.left--
    if (g.left == 60) p.tell(TR('mpr.guide.soon').color('gray'))
    if (g.left <= 0 || g.n <= 0) {
      fieldDismiss(men)
      p.tell(TR(g.n > 0 ? 'mpr.guide.gone' : 'mpr.guide.dead').color('gray'))
      g.left = 0
      return
    }
    men.ours.splice(g.n).forEach(en => en.discard())   // men of an unloaded chunk who came back after others took their place
    for (let n = men.ours.length; n < g.n; n++) {
      if (!fieldSummon(s, ix, key, n % 2 ? 'fremen_rifleman' : 'fremen_warrior', 'ours', { x: p.x, z: p.z }, { x: p.x, z: p.z }, 'follow', fieldUuid(p), `,CustomName:'{"translate":"dune.gue.fedaykin"}'`)) break
    }
    men.ours.forEach((en, n) => {
      let far = Math.hypot(p.x - en.x, p.z - en.z)
      if (far <= MPR_LOST && String(en.frontOrderName()) == 'follow') return
      let x = Math.floor(p.x) + (n % 2 ? 2 : -2), z = Math.floor(p.z) + 2, y = frontHigh(frontLevel(s), x, z)
      if (far > MPR_LOST) en.teleportTo(x + 0.5, y, z + 0.5)
      en.frontOrder('follow', x, y, z, mprId(p))
    })
    seen = true
  })
  // groups whose time ended while nobody looked
  Object.keys(ix.groups).filter(k => k.indexOf('mpr-') == 0 && !m.list.some(g => 'mpr-' + g.id == k && g.left > 0)).forEach(k => fieldDismiss(ix.groups[k]))
  m.list = m.list.filter(g => g.left > 0)
  mprMenSave(s, m)
  return seen
}
Array.from(['dune_creatures:fremen_warrior', 'dune_creatures:fremen_rifleman']).forEach(type => EntityEvents.death(type, e => {
  let key = 0
  e.entity.getTags().forEach(t => { if (String(t).indexOf('dfg_mpr-') == 0) key = Number(String(t).substring(8)) })
  if (!key) return
  let m = mprMen(e.server)
  m.list.forEach(g => { if (g.id == key) g.n = Math.max(0, g.n - 1) })
  mprMenSave(e.server, m)
}))

// ---------- the betrayal ----------
Array.from(['minecraft:villager', 'easy_npc:humanoid']).forEach(type => EntityEvents.death(type, e => {
  let en = e.entity, p = e.source.player
  if (!p || !mprIsFolk(en) || String(en.level.dimension) != OPS_ARRAKIS) return
  let st = mprLoad(e.server)
  if (!st.places.length || !mprBetray(st, planTeam(p), en.x, en.z).length) return
  mprSave(e.server, st)
  p.tell(TR('mpr.betrayed').color('red'))
  addRep(p, MPR.rep, 'legend_lost')
}))

// ---------- the clock ----------
function mprTick(s) {
  let st = mprLoad(s)
  if (!st.open || !st.places.some(r => r.s == 's' || r.s == 'g')) return
  let now = mprNow(s), dirty = false, here = joueurs(s).filter(p => getFaction(p) == 'bene_gesserit')
  mprStale(st, now).forEach(r => {
    dirty = true
    here.filter(p => mprId(p) == r.o).forEach(p => p.tell(TR('mpr.stale').color('gray')))
  })
  here.forEach(p => {
    let team = null
    st.places.forEach(r => {
      if (r.s != 'g' && r.s != 's' || !r.at) return
      if (r.s == 'g' && !r.told && r.o == mprId(p) && mprRipe(r, now)) {
        r.told = 1
        dirty = true
        p.tell(TR('mpr.ripe', mprKind(r), mprWhere(p, r)).color('green'))
      }
      if (String(p.level.dimension) != OPS_ARRAKIS || Math.hypot(r.at[0] - p.x, r.at[2] - p.z) > MPR_SEE) return
      team = team || planTeam(p)
      if (mprMine(r, team) || mprMayCall(r, team, now))
        opsCmd(s, OPS_ARRAKIS, `particle minecraft:end_rod ${r.at[0] + 0.5} ${r.at[1] + 0.6} ${r.at[2] + 0.5} 0.2 0.4 0.2 0.01 6 force ${p.username}`)
    })
  })
  if (dirty) mprSave(s, st)
}
ServerEvents.tick(e => {
  if (e.server.getTickCount() % 40 != 23) return
  try { mprTick(e.server) } catch (err) {
    if (!mprMem.failed) console.error('[dune] legends: ' + err)
    mprMem.failed = true
  }
})

// The Reverend Mother speaks of it, now and then
ItemEvents.entityInteracted(e => {
  let p = e.player
  if (!p || !e.server || String(e.hand) != 'MAIN_HAND' || !e.target.tags.contains('dune_npc_reverend_mother') || getFaction(p) != 'bene_gesserit') return
  let id = mprId(p), tick = e.server.getTickCount()
  if (mprMem.hint[id] !== undefined && tick - mprMem.hint[id] < 1200 || !mprLoad(e.server).open) return
  mprMem.hint[id] = tick
  e.server.scheduleInTicks(20, () => {
    p.tell(TR('mpr.mother').color('light_purple'))
    dvTellraw(e.server, p, [dvButton('mpr.button.card', 'gold', '/dune_legend')])
  })
})

// ---------- operators ----------
function mprSwitch(s, p, open) {
  let st = mprLoad(s)
  st.open = open
  mprSave(s, st)
  p.tell(TR(open ? 'mpr.on' : 'mpr.off').color('gray'))
}
// every tale that grows is ripe now
function mprRipen(s, p) {
  let st = mprLoad(s), now = mprNow(s)
  st.places.filter(r => r.s == 'g').forEach(r => { r.t = now - r.need })
  mprSave(s, st)
  p.tell(TR('mpr.ripened').color('gray'))
}
function mprReset(s, p) {
  let st = mprLoad(s)
  mprSave(s, { open: st.open, places: [] })
  mprMenSave(s, { list: [], num: mprMen(s).num })
  p.tell(TR('mpr.reset').color('gray'))
}
ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  let choose = C.literal('choose')
  MPR.tales.forEach(t => { choose = choose.then(C.literal(t).executes(later((s, p) => mprPick(s, p, t)))) })
  e.register(C.literal('dune_legend').executes(later(mprShow))
    .then(C.literal('listen').executes(later(mprListen)))
    .then(choose)
    .then(C.literal('sign').executes(later(mprHide)))
    .then(C.literal('tell').then(C.literal('aloud').executes(later((s, p) => mprSpeak(s, p, true))))
      .then(C.literal('whisper').executes(later((s, p) => mprSpeak(s, p, false)))))
    .then(C.literal('call').executes(later(mprSpeakUp)))
    .then(C.literal('cup').executes(later(mprDrink)))
    .then(C.literal('drop').executes(later((s, p) => mprDrop(s, p, false))).then(C.literal('sure').executes(later((s, p) => mprDrop(s, p, true)))))
    .then(C.literal('on').requires(op).executes(later((s, p) => mprSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => mprSwitch(s, p, false))))
    .then(C.literal('ripen').requires(op).executes(later(mprRipen)))
    .then(C.literal('reset').requires(op).executes(later(mprReset))))
})
