// Story of each House: the custom tasks of the chapters cf_<house> (docs/GAMEPLAY_DESIGN.md, section 7).
// A step is won by an event of the game, counts for the whole team, and the first time in a world it brings
// the House a little closer to its aim in the war (dune_war.js).
// Task ids come from tools/build_quests.py; its --check fails when one of them is missing here.
const STORY_TASKS = {
  fremen: { harvester: '065D077BA1FCB99A', war_first: '10067BA814689F56', war_trusted: '18C279506C640AC5', war_aim: '3BE6C148E5A5C660',
    amtal: '4026D8CDC606367A', last: '14E998C2C7C4F3F2',
    // path of the House, dune_paths.js
    p1_town: '4A84C3064D94413D', p1_army: '2210B1CB76BA409A', p1_make: '50DF1E0B97C1234C', p2_town: '3567710B951CDDF0', p2_army: '41EE92BBA5D1BA3D', p2_make: '16A657E83DB90662', p3_town: '6BB9A4397F6B3C18', p3_army: '38D776E28E2C2BBB', p3_make: '03763D34AE6B9355' },
  atreides: { signal: '0595BD504B3562E1', home: '00419F0646CF0D2A', harvester: '15AC31B2B936DF68', war_first: '58F24387EF50B2C3', war_trusted: '7DDA649DD3383C5B', war_aim: '53BA1C77D5F644B0',
    betrayal: '313E24E77CE092A0', halleck: '1B0AE04D39B68525', last: '6892E031233F9C8E',
    // path of the House, dune_paths.js
    p1_town: '4E0165492B9479B4', p1_army: '5EEFC9EDB160471E', p1_make: '64B85A10F0142924', p2_town: '36BA024DE73031F1', p2_army: '36DF18A02DF891E0', p2_make: '477207055E37352C', p3_town: '16A191442B6ED5D4', p3_army: '03B593B5CCE4A135', p3_make: '581EB529874F86BC' },
  harkonnen: { bunker: '5AB4BBE2D951878E', home: '0B5EE45A91B7567E', quota: '7EBD3B8A5A6983E2', war_first: '71C8F667288E02CB', war_trusted: '69CFF8B497166A8E', war_aim: '257483CAEA7A7207',
    baron: '67576F60144E963D', last: '1A28C1E66CA56983',
    // path of the House, dune_paths.js
    p1_town: '43C4C6B12A7FE898', p1_army: '7C2C4B8CF4696B07', p1_make: '02C5A18C623168BC', p2_town: '727AB7A1FFA9DFF7', p2_army: '5A27D6C8A6A75541', p2_make: '19E7CD95E4517827', p3_town: '2ECF793547098CA2', p3_army: '62D8C5F555D617F9', p3_make: '37E3E7A298BE1A26' },
  corrino: { audience: '7B522EBC22F494B8', inspect: '7898B18568D3D066', war_first: '50FA85B58B8E8776', war_trusted: '48A265A424B21107', war_aim: '2D3C2FCDE526E7F4',
    fenring: '168A0BF8D86057E7', last: '4DEA36C96A7DA594',
    // path of the House, dune_paths.js
    p1_town: '70600D3880FCAF34', p1_army: '72DFE95FFD11B6D5', p1_make: '3293442B9FC422C8', p2_town: '2FE39CB071721BD9', p2_army: '7B6A7E5EBFD41368', p2_make: '1CC08E9D6CD4C9AB', p3_town: '6591D6592D248616', p3_army: '1A99F8D98C1EDA8F', p3_make: '0B18B844E35F98A7' },
  smugglers: { unseen: '3D6A6003F94F4B24', run_giedi: '0198A762729F3D0F', run_kaitain: '6C070611AB8E2F27', cargo: '5DBEAE0D0E426CB7', war_first: '20FAEAFCE8578E7D', war_trusted: '52286DB3CA4BCF14', war_aim: '444135F17A796C63',
    staban: '135CB4E0497BBBD8', last: '74A8D8C5E5097730',
    // path of the House, dune_paths.js
    p1_town: '0E2F2F6AC912B4F5', p1_army: '42CDF0B3556B1505', p1_make: '3BD7FE7161E35BFB', p2_town: '5C2314E45B2F2067', p2_army: '1A6ED3F196FCB192', p2_make: '23A9902DC96B3D2C', p3_town: '4A9C8079265CB455', p3_army: '651782A0BC946221', p3_make: '453BD4D48C502C95' },
  bene_gesserit: { signs: '6600CCA1F5B0CAF9', truthsayer: '5E50BBFFE8C8F6DD', trance: '19095210F84D4FEF', webs: '57F2C9E5C1854853', war_first: '76D60D7A4214D10B', war_trusted: '49D639B32A36AD70', war_aim: '407227AA29C4F561',
    mohiam: '4820D19430DB1FDA', last: '413E20204EF7D4A3',
    // path of the House, dune_paths.js
    p1_town: '0181688380850174', p1_army: '5029F82A4EAA9F00', p1_make: '23C2B3707F5E3F23', p2_town: '5806914A2D259AF5', p2_army: '01D1186BE5B5D48B', p2_make: '0F3745C07AD48455', p3_town: '38A7B530DCFEAFB8', p3_army: '1AAFCD890E4F637D', p3_make: '4E757DB600719214' }
}
// Going back to the planet of the House, once the prologue is over
const STORY_HOME = {
  atreides: ['dune:caladan', 'home'], harkonnen: ['dune:giedi_prime', 'home'],
  corrino: ['dune:kaitain', 'audience'], bene_gesserit: ['dune:kaitain', 'truthsayer']
}
const STORY_AIM = 3           // points for the House, once per step and per world
const STORY_ORDERS = 5        // orders carried out before the House trusts a player
const STORY_NEAR = 64         // blocks from a harvester
const STORY_INSPECT = 60, STORY_QUOTA = 360 // seconds beside it
const STORY_TRANCE = 300      // seconds awake on spice
const STORY_NIGHT = [13000, 23000]
const STORY_FIRE = 30, STORY_FIRE_NEAR = 96   // seconds beside the fire, blocks from the wreck
const STORY_BUNKER = 300, STORY_HOLD = 24     // seconds of one night, blocks from the landing site
const STORY_FAR = 100, STORY_CARGO = 16       // blocks from the harvester, spice taken from its hold
const STORY_SIGNS = { 'minecraft:lectern': 1, 'minecraft:cartography_table': 2, 'minecraft:brewing_stand': 4 }

const storyWon = (p, key) => p.persistentData.getBoolean('story_' + getFaction(p) + '_' + key)
function storyStep(s, p, key) {
  const h = getFaction(p)
  if (!STORY_TASKS[h] || !STORY_TASKS[h][key]) return
  s.runCommandSilent(`ftbquests change_progress ${p.username} complete ${STORY_TASKS[h][key]}`)
  if (typeof commonXp == 'function' && !p.persistentData.getBoolean('story_' + h + '_' + key)) commonXp(p, 'story') // dune_common_skills.js
  p.persistentData.putBoolean('story_' + h + '_' + key, true)
  if (typeof sgnStory == 'function') sgnStory(s, p, key) // dune_signet.js
  houseSkills(p)
  const mark = 'dune_story_' + h + '_' + key
  if (key.indexOf('war_') == 0 || key == 'last' || /^p\d_/.test(key) || s.persistentData.getBoolean(mark)) return
  s.persistentData.putBoolean(mark, true)
  const st = warGet(s)
  warAim(st, h, STORY_AIM)
  warPut(s, st)
  s.tell(TR('story.step', warHouse(h), STORY_AIM).color('gold'))
}

// ---------- war orders (called by dune_war.js) ----------
function storyOrder(s, p, h) {
  const d = p.persistentData, n = d.getInt('war_orders_' + h) + 1
  d.putInt('war_orders_' + h, n)
  if (typeof commonXp == 'function') commonXp(p, 'order')
  storyStep(s, p, 'war_first')
  if (n >= STORY_ORDERS) storyStep(s, p, 'war_trusted')
  houseSkills(p)
}

// ---------- harvesters (called by dune_harvest.js) ----------
// Every second of the harvest: how long each player has stayed beside the machine
function storyBeside(s, site) {
  if (!site.seen) site.seen = {}
  harvHeard(s, site, STORY_NEAR).forEach(p => {
    const id = String(p.username), n = (site.seen[id] || 0) + 1
    site.seen[id] = n
    if (n >= STORY_INSPECT && getFaction(p) == 'corrino' && !storyWon(p, 'inspect') && rancuneDe(s, site.id).indexOf(id) < 0) storyStep(s, p, 'inspect')
  })
}
function storyHarvest(s, site, phase) {
  harvHeard(s, site, STORY_NEAR).forEach(p => {
    const h = getFaction(p)
    if (phase == 'taken') {
      if (h == 'fremen' || (h == 'atreides' && site.f == 'harkonnen')) storyStep(s, p, 'harvester')
      if (h == 'smugglers' && site.f == 'harkonnen') storyStep(s, p, 'cargo')
    } else if (h == 'harkonnen' && site.f == 'harkonnen' && site.seen && site.seen[String(p.username)] >= STORY_QUOTA) storyStep(s, p, 'quota')
  })
}

// ---------- the Sisterhood: two enemy Houses trust her, and the spice trance ----------
function storyWebs(p) {
  const known = WAR_KEYS.filter(h => h != 'bene_gesserit' && getRep(p, h) >= 10)
  return known.some(a => known.some(b => DUNE_SIDES[a].enemies.indexOf(b) >= 0))
}
function storyTranceEnd(p) {
  if (p.persistentData.getInt('story_trance') <= 0) return
  p.persistentData.putInt('story_trance', 0)
  p.tell(TR('story.trance_lost').color('gray'))
}
ItemEvents.foodEaten('dunemm:spiced_ration', e => {
  const p = e.player, s = e.server
  if (getFaction(p) != 'bene_gesserit' || storyWon(p, 'trance') || p.persistentData.getInt('story_trance') > 0) return
  const hour = Number(s.overworld().dayTime()) % 24000
  if (String(p.level.dimension) != 'dune:arrakis' || hour < 13000 || hour > 17500) return
  p.persistentData.putInt('story_trance', STORY_TRANCE)
  s.runCommandSilent(`effect give ${p.username} minecraft:night_vision ${STORY_TRANCE} 0 true`)
  s.runCommandSilent(`effect give ${p.username} minecraft:nausea 12 0 true`)
  p.tell(TR('story.trance').color('light_purple'))
})
EntityEvents.death('minecraft:player', e => storyTranceEnd(e.entity))

// ---------- first steps at the landing sites ----------
const storyOnArrakis = p => String(p.level.dimension) == 'dune:arrakis'
const storyNight = p => { const t = Number(p.level.dayTime()) % 24000; return t >= STORY_NIGHT[0] && t < STORY_NIGHT[1] }

// Atreides: a campfire of their own near the wreck, under the open sky
BlockEvents.placed(['minecraft:campfire', 'minecraft:soul_campfire'], e => {
  const p = e.player
  if (p == null || getFaction(p) != 'atreides' || storyWon(p, 'signal') || !storyOnArrakis(p)) return
  const o = duneOrigin(e.server), b = e.block
  if (Math.hypot(b.x - o.x, b.z - o.z) > STORY_FIRE_NEAR) return
  p.persistentData.putIntArray('story_fire', [b.x, b.y, b.z])
  p.persistentData.putInt('story_fire_time', 0)
  p.tell(TR('story.signal').color('gold'))
})
function storySignal(s, p) {
  const d = p.persistentData, at = d.getIntArray('story_fire')
  if (at.length != 3 || !storyOnArrakis(p) || !storyNight(p)) return
  if (Math.hypot(p.x - at[0], p.z - at[2]) > 16 || Math.abs(p.y - at[1]) > 8) return
  const b = p.level.getBlock(at[0], at[1], at[2])
  if (String(b.id).indexOf('campfire') < 0 || String(b.properties.lit) != 'true' || !p.level.canSeeSky(b.pos.above())) return
  const n = d.getInt('story_fire_time') + 1
  d.putInt('story_fire_time', n)
  if (n >= STORY_FIRE) storyStep(s, p, 'signal')
}

// Harkonnen: five minutes of one night at the bunker, awake and alive
function storyBunker(s, p) {
  const d = p.persistentData, n = d.getInt('story_bunker')
  if (!storyNight(p) || !storyOnArrakis(p) || p.isSleeping() || !p.isAlive()) { if (n > 0) d.putInt('story_bunker', 0); return }
  const site = landAll(s).harkonnen, o = duneOrigin(s)
  if (Math.hypot(p.x - (site ? site.cx : o.x), p.z - (site ? site.cz : o.z)) > STORY_HOLD) return
  if (n == 0) p.tell(TR('story.bunker').color('gold'))
  d.putInt('story_bunker', n + 1)
  if (n + 1 >= STORY_BUNKER) storyStep(s, p, 'bunker')
}

// Bene Gesserit: the three signs of the station
BlockEvents.rightClicked(Object.keys(STORY_SIGNS), e => {
  const p = e.player
  if (String(e.hand) != 'MAIN_HAND' || getFaction(p) != 'bene_gesserit' || storyWon(p, 'signs') || !storyOnArrakis(p)) return
  const site = landAll(e.server).bene_gesserit, id = String(e.block.id), d = p.persistentData
  if (!site || Math.hypot(e.block.x - site.cx, e.block.z - site.cz) > STORY_HOLD) return
  const read = d.getInt('story_signs') | STORY_SIGNS[id]
  d.putInt('story_signs', read)
  p.tell(TR('story.sign_' + id.split(':')[1]).color('light_purple'))
  if (read == 7) storyStep(e.server, p, 'signs')
})

// Smugglers: spice taken from the hold of a working harvester, without striking its crew
const storySpice = p => Number(p.inventory.countItem('dunemm:spice'))
BlockEvents.rightClicked(e => {
  const p = e.player
  if (String(e.hand) != 'MAIN_HAND' || getFaction(p) != 'smugglers' || !storyOnArrakis(p) || storyWon(p, 'unseen')) return
  const site = harvSite(e.server)
  if (site == null || site.f != 'harkonnen' || site.phase !== 'work' || p.persistentData.getString('story_unseen') == String(site.id)) return
  if (`${e.block.x} ${e.block.y} ${e.block.z}` != harvAt(site, HARV_HOLD) || rancuneDe(e.server, site.id).indexOf(String(p.username)) >= 0) return
  p.persistentData.putString('story_unseen', String(site.id))
  p.persistentData.putInt('story_unseen_had', storySpice(p))
  p.tell(TR('story.unseen').color('aqua'))
})
function storyUnseen(s, p) {
  const d = p.persistentData, id = String(d.getString('story_unseen'))
  if (id == '') return
  const site = harvSite(s), same = site != null && String(site.id) == id
  if (same && rancuneDe(s, site.id).indexOf(String(p.username)) >= 0) {
    d.putString('story_unseen', '')
    p.tell(TR('story.unseen_lost').color('gray'))
    return
  }
  if (!same || !p.isAlive()) { d.putString('story_unseen', ''); return }
  if (storyOnArrakis(p) && harvDist(site, p).d >= STORY_FAR && storySpice(p) >= d.getInt('story_unseen_had') + STORY_CARGO) storyStep(s, p, 'unseen')
}

const STORY_WATCH = {
  atreides: ['signal', storySignal], harkonnen: ['bunker', storyBunker], smugglers: ['unseen', storyUnseen]
}
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 20 != 13) return
  s.players.forEach(p => {
    const h = getFaction(p), d = p.persistentData, left = d.getInt('story_trance')
    if (left > 0) {
      if (p.isSleeping() || h != 'bene_gesserit' || String(p.level.dimension) != 'dune:arrakis') storyTranceEnd(p)
      else {
        d.putInt('story_trance', left - 1)
        if (left == 1) storyStep(s, p, 'trance')
      }
    }
    const watch = STORY_WATCH[h]
    if (watch && !storyWon(p, watch[0])) watch[1](s, p)
    if (s.tickCount % 100 != 13) return
    const home = STORY_HOME[h]
    if (home && !storyWon(p, home[1]) && String(p.level.dimension) == home[0] && homePlanet(p) == '') storyStep(s, p, home[1])
    if (h == 'bene_gesserit' && !storyWon(p, 'webs') && storyWebs(p)) storyStep(s, p, 'webs')
  })
})

// ---------- events that come before their quest is open ----------
// FTB Quests keeps the progress of a custom task won too early, but never completes it: this does, once the
// quest can start. For every custom task of the book, so also the Warden, the contracts and the trial.
const StoryQuests = Java.loadClass('dev.ftb.mods.ftbquests.quest.ServerQuestFile')
const StoryCustom = Java.loadClass('dev.ftb.mods.ftbquests.quest.task.CustomTask')
const StoryTeam = Java.loadClass('dev.ftb.mods.ftbquests.quest.TeamData')
function storyLate(book, p) {
  const team = StoryTeam.get(p)
  book.getAllTasks().forEach(t => {
    if (!(t instanceof StoryCustom) || team.isCompleted(t) || team.getProgress(t) < t.getMaxProgress()) return
    if (team.canStartTasks(t.getQuest())) team.markTaskCompleted(t)
  })
}
let storyError = ''
ServerEvents.tick(e => {
  if (e.server.tickCount % 100 != 53 || StoryQuests.INSTANCE == null) return
  try { e.server.players.forEach(p => storyLate(StoryQuests.INSTANCE, p)) } catch (err) {
    if (String(err) != storyError) console.error('[dune] late quests: ' + err)
    storyError = String(err)
  }
})
