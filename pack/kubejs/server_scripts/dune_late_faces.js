// Four people of our own in the late missions (drawn by tools/late_faces_dune.py). A step with `face: '<soldier>@<job>'` has that
// person standing at its place: unarmed, out of any fight, with three short lines for each player who comes near.
// They change no rule. They carry the tags of the mission, so opsSweep removes them when it ends, is lost or after a restart.
const LFC_NEAR = 24, LFC_LINES = 3, LFC_EVERY = 5
const lfcMem = { key: '', at: 0, clock: 0, heard: {} }

const lfcJob = step => step && step.face ? String(step.face).split('@')[1] : ''
const lfcKey = (run, step) => lfcJob(step) ? run.num + '/' + run.step + '/' + lfcJob(step) : ''
// The next line for a player who has heard `n` of them, the last one at second `last`: 1 to LFC_LINES, or 0 for none yet
function lfcLine(n, last, now) {
  if (n >= LFC_LINES) return 0
  return n > 0 && now - last < LFC_EVERY ? 0 : n + 1
}

function lfcGone(s) {
  opsDims(opsLoad(s)).forEach(dim => {
    opsSoldiers(s, dim, 'lfc_face').forEach(en => en.discard())
  })
}

// Nobody near any more: the person goes, and comes back with the players; what was heard is not said again
function lfcLeave(s) {
  if (!lfcMem.at) return
  lfcMem.at = 0
  lfcGone(s)
}

function lfcSecond(s, run, players) {
  lfcMem.clock++
  let step = opsNow(run), key = lfcKey(run, step)
  if (key != lfcMem.key) {
    lfcMem.key = key
    lfcMem.at = 0
    lfcMem.heard = {}
    lfcGone(s)
  }
  if (!key) return
  let at = run.places[step.place]
  if (!at || !players.some(p => opsFar(p, at) <= OPS_WAKE)) {
    lfcLeave(s)
    return
  }
  if (!opsLoaded(s, at)) return
  lfcMem.at++
  // one left behind in a chunk that was asleep serves again
  if (lfcMem.at == 1 && !opsSoldiers(s, at.dim, 'lfc_face').length) opsSummon(s, run, step.face, 'ours', at, 'hold', ['lfc_face'])
  // two seconds to reach the ground, then still and harmless
  if (lfcMem.at == 3) opsCmd(s, at.dim, 'execute as @e[tag=lfc_face] run data merge entity @s {NoAI:1b,Invulnerable:1b,Silent:1b,HandItems:[{},{}]}')
  if (lfcMem.at < 4) return
  let all = opsSoldiers(s, at.dim, 'lfc_face'), who = all[0]
  all.slice(1).forEach(en => en.discard())
  if (!who) {
    // gone without the mission ending: back once somebody is there
    lfcMem.at = 0
    return
  }
  let job = lfcJob(step), spot = { dim: at.dim, x: who.x, z: who.z }
  players.forEach(p => {
    if (opsFar(p, spot) > LFC_NEAR) return
    let id = String(p.uuid), heard = lfcMem.heard[id] || [0, 0], n = lfcLine(heard[0], heard[1], lfcMem.clock)
    if (!n) return
    lfcMem.heard[id] = [n, lfcMem.clock]
    p.tell(TR('lfc.say', TR('errant.' + job), TR('lfc.' + job + '.' + n)))
  })
  if (lfcMem.at % 2 == 0) opsCmd(s, at.dim, 'execute as @e[tag=lfc_face] at @s if entity @p[distance=..12] run tp @s ~ ~ ~ facing entity @p')
}

PlayerEvents.loggedOut(e => {
  let data = opsLoad(e.server)
  if (lfcMem.at && opsLive(data)) lfcLeave(e.server)
})
