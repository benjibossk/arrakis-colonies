// The crafts players build with Create Aeronautics, and the worm: the same noises as the ships and the ornithopter of
// dune_noise.js, with the same delays. The dune_worms mod looks at them once per second (Crafts.java); it also raises the
// worm sign of everybody aboard while the craft rolls. The ships of the pack are not in its list: dune_ships hears them.

const CRAFT_UP = 3, CRAFT_UP_S = 3      // in the air: this many blocks up, for this many seconds. A car jumps off a dune

let craftEars = null
try { craftEars = Java.loadClass('fr.dune.worms.craft.Crafts') } catch (err) { console.warn('[dune] dune_worms jar older than the pack: the worm does not hear the crafts built by players') }
let craftMem = {}    // craft id -> { up: in the air, high: seconds up, who: uuid of the player who is heard }

function noiseAboard(p) { return craftEars != null && craftEars.aboard(p) == true }

// Once per second. heard: players whose engines have been counted
function noiseCrafts(heard) {
  if (craftEars == null) return
  let next = {}
  craftEars.list().forEach(c => {
    let id = String(c.id()), was = craftMem[id], level = c.level(), high = c.height(), who = null
    // the same player as long as they are aboard: the count of the engine is theirs
    c.aboard().forEach(p => { if (noisePrey(p) && (who == null || (was && was.who == String(p.uuid)))) who = p })
    let now = { up: was ? was.up : high > CRAFT_UP, high: high > CRAFT_UP ? (was ? was.high : 0) + 1 : 0, who: who == null ? null : String(who.uuid) }
    next[id] = now
    if (now.up && !c.flying()) now.up = false
    else if (!now.up && now.high >= CRAFT_UP_S) now.up = true
    if (!c.sand()) return
    if (was && was.up != now.up) noiseCall(who != null ? who : noiseNearest(level, c.x(), c.z(), NOISE_NEAR), now.up ? 'takeoff' : 'land')
    if (c.rolling()) { c.aboard().forEach(p => wormHear(p)); return }
    if (who == null || !c.engine() || high > NOISE_LOW || heard[now.who]) return
    heard[now.who] = true
    noiseEngine(who)
  })
  craftMem = next
}
