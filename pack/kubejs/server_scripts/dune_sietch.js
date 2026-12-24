// The people of the sietch: naib, worm master and water seller.
// The worm master gives the trial of the sandrider: one long ride on Shai-Hulud, without letting go.
// State of the trial, kept on the player (dune_trial): 0 none, 1 accepted, 2 ridden, 3 rewarded.
const TRIAL_BLOCKS = 300
const TRIAL_REP = 10
const TRIAL_QUEST_TASK = '3AC52B1D6173F90E'   // chapter cf_fremen, "Ride Shai-Hulud"

// ---------- placement ----------
// Called when a player comes near markers left by a sietch: the naib stands at the chief's marker, the worm
// master and the water seller take the first two guard markers, villagers take the others. The sietch is
// generated in any orientation, so only the markers tell where to stand. While the chief's marker is still out
// of reach, nothing is placed: the guards alone would use up the places. Returns true once people are placed.
function sietchStaff(server, p) {
  const dim = String(p.level.dimension)
  let chief = null, guards = []
  p.level.getEntities().forEach(en => {
    if (String(en.type) !== 'minecraft:marker') return
    if (en.tags.contains('fremen_chef')) { if (en.distanceToEntity(p) < 48) chief = en }
    else if (en.tags.contains('fremen_g')) guards.push(en)
  })
  if (!chief) return false
  guards = guards.filter(m => m.distanceToEntity(chief) < 64).sort((a, b) => a.distanceToEntity(chief) - b.distanceToEntity(chief))
  const put = (name, m) => {
    server.runCommandSilent(`execute in ${dim} run easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${name}.npc.snbt ${m.x} ${m.y} ${m.z}`)
    if (!p.level.getEntities().find(en => en.tags.contains(`dune_npc_${name}`) && en.distanceToEntity(m) < 3))
      console.error(`[dune] ${name} of the sietch could not be placed`)
  }
  put('fremen_naib', chief)
  guards.forEach((m, i) => {
    if (i < 2) put(i ? 'water_seller' : 'worm_master', m)
    else server.runCommandSilent(`execute in ${dim} positioned ${m.x} ${m.y} ${m.z} run ${FREM('{"translate":"dune.faction.fremen","color":"gold"}', 'leatherworker')}`)
    m.discard()
  })
  chief.discard()
  return true
}

// ---------- the ride ----------
// Called by dune_survival.js every 2 ticks for each rider.
function trialRide(p, st) {
  if (st.lastX !== undefined) {
    let d = Math.sqrt((p.x - st.lastX) * (p.x - st.lastX) + (p.z - st.lastZ) * (p.z - st.lastZ))
    if (d < 10) st.dist = (st.dist || 0) + d   // more than that in 2 ticks is a teleport
  }
  st.lastX = p.x
  st.lastZ = p.z
  const waiting = p.persistentData.getInt('dune_trial') === 1
  if (!st.passed && st.dist >= TRIAL_BLOCKS) {
    st.passed = true
    p.server.runCommandSilent(`ftbquests change_progress ${p.username} complete ${TRIAL_QUEST_TASK}`)
    if (waiting) {
      p.persistentData.putInt('dune_trial', 2)
      p.tell(TR('sietch.passed').color('gold'))
      musicMoment(p, 'victory')
      p.server.runCommandSilent(`execute as ${p.username} at @s run playsound minecraft:ui.toast.challenge_complete player @s ~ ~ ~ 0.8 1`)
    }
  } else if (waiting && st.t % 10 == 0) {
    p.setStatusMessage(TR('sietch.progress', String(Math.floor(st.dist || 0)), String(TRIAL_BLOCKS)).color('gold'))
  }
}
function trialRideEnd(p, st) {
  if (st.passed || p.persistentData.getInt('dune_trial') !== 1) return
  p.tell(TR('sietch.failed', String(Math.floor(st.dist || 0)), String(TRIAL_BLOCKS)).color('gray'))
}

// ---------- talk ----------
function sietchSays(p, who, text) {
  p.tell(Text.translate('entity.dune.npc_' + who).color('gold').append(Text.of(': ').color('gold')).append(text.color('gray')))
  npcVoice(p, who, text)
}
function naibTalk(p) {
  const key = p.persistentData.getInt('dune_trial') === 3 ? 'naib_rider' : getRep(p, 'fremen') >= TRIAL_REP ? 'naib_known' : 'naib_stranger'
  sietchSays(p, 'fremen_naib', TR('sietch.' + key))
}
function masterTalk(server, p) {
  const state = p.persistentData.getInt('dune_trial'), rep = getRep(p, 'fremen')
  if (state === 3) { sietchSays(p, 'worm_master', TR('sietch.master_done')); return }
  if (state === 2) {
    p.persistentData.putInt('dune_trial', 3)   // first, so that two quick clicks give one reward
    p.give(Item.of('dunemm:crysknife'))
    sietchSays(p, 'worm_master', TR('sietch.master_reward'))
    server.runCommandSilent(`title ${p.username} title ${TJ('sietch.title', 'gold')}`)
    addRep(p, 10, 'trial', 'fremen')
    return
  }
  if (state === 1) { sietchSays(p, 'worm_master', TR('sietch.master_wait', String(TRIAL_BLOCKS))); return }
  if (rep < TRIAL_REP) { sietchSays(p, 'worm_master', TR('sietch.master_refuse', String(TRIAL_REP), String(rep))); return }
  sietchSays(p, 'worm_master', TR('sietch.master_offer', String(TRIAL_BLOCKS)))
  dvTellraw(server, p, [dvButton('sietch.master_button', 'gold', '/dune_trial')])
}
function acceptTrial(server, p) {
  const master = p.level.getEntities().find(en => en.tags.contains('dune_npc_worm_master') && en.distanceToSqr(p) < 64)
  if (!master) { p.tell(TR('sietch.too_far').color('gray')); return }
  if (p.persistentData.getInt('dune_trial') !== 0 || getRep(p, 'fremen') < TRIAL_REP) { masterTalk(server, p); return }
  p.persistentData.putInt('dune_trial', 1)
  p.give(Item.of('dune:maker_hook'))
  p.give(Item.of('sandworm_mod:thumper'))
  sietchSays(p, 'worm_master', TR('sietch.master_accept'))
}

ItemEvents.entityInteracted(e => {
  const p = e.player
  if (!p || !e.server || String(e.target.type) !== 'easy_npc:humanoid' || String(e.hand) !== 'MAIN_HAND') return
  if (e.target.tags.contains('dune_npc_fremen_naib')) naibTalk(p)
  else if (e.target.tags.contains('dune_npc_worm_master')) masterTalk(e.server, p)
})

// /dune_trial: accept the trial, next to the worm master. Operators: /dune_trial reset <player>
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  e.register(C.literal('dune_trial')
    .executes(c => {
      const p = c.source.player
      if (!p) return 0
      p.server.scheduleInTicks(1, () => acceptTrial(p.server, p))
      return 1
    })
    .then(C.literal('reset').requires(s => s.hasPermission(2)).then(C.argument('player', A.PLAYER.create(e)).executes(c => {
      A.PLAYER.getResult(c, 'player').persistentData.putInt('dune_trial', 0)
      return 1
    }))))
})
