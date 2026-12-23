// Story of each House: the custom tasks of the chapters cf_<house> (docs/GAMEPLAY_DESIGN.md, section 7).
// A step is won by an event of the game, counts for the whole team, and the first time in a world it brings
// the House a little closer to its aim in the war (dune_war.js).
// Task ids come from tools/build_quests.py; its --check fails when one of them is missing here.
const STORY_TASKS = {
  fremen: { harvester: '065D077BA1FCB99A', war_first: '10067BA814689F56', war_trusted: '18C279506C640AC5', war_aim: '3BE6C148E5A5C660' },
  atreides: { home: '00419F0646CF0D2A', harvester: '15AC31B2B936DF68', war_first: '58F24387EF50B2C3', war_trusted: '7DDA649DD3383C5B', war_aim: '53BA1C77D5F644B0' },
  harkonnen: { home: '0B5EE45A91B7567E', quota: '7EBD3B8A5A6983E2', war_first: '71C8F667288E02CB', war_trusted: '69CFF8B497166A8E', war_aim: '257483CAEA7A7207' },
  corrino: { audience: '7B522EBC22F494B8', inspect: '7898B18568D3D066', war_first: '50FA85B58B8E8776', war_trusted: '48A265A424B21107', war_aim: '2D3C2FCDE526E7F4' },
  smugglers: { run_giedi: '0198A762729F3D0F', run_kaitain: '6C070611AB8E2F27', cargo: '5DBEAE0D0E426CB7', war_first: '20FAEAFCE8578E7D', war_trusted: '52286DB3CA4BCF14', war_aim: '444135F17A796C63' },
  bene_gesserit: { truthsayer: '5E50BBFFE8C8F6DD', trance: '19095210F84D4FEF', webs: '57F2C9E5C1854853', war_first: '76D60D7A4214D10B', war_trusted: '49D639B32A36AD70', war_aim: '407227AA29C4F561' }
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

const storyWon = (p, key) => p.persistentData.getBoolean('story_' + getFaction(p) + '_' + key)
function storyStep(s, p, key) {
  const h = getFaction(p)
  if (!STORY_TASKS[h] || !STORY_TASKS[h][key]) return
  s.runCommandSilent(`ftbquests change_progress ${p.username} complete ${STORY_TASKS[h][key]}`)
  p.persistentData.putBoolean('story_' + h + '_' + key, true)
  const mark = 'dune_story_' + h + '_' + key
  if (key.indexOf('war_') == 0 || s.persistentData.getBoolean(mark)) return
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
  storyStep(s, p, 'war_first')
  if (n >= STORY_ORDERS) storyStep(s, p, 'war_trusted')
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
