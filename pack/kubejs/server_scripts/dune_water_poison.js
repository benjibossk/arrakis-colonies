// The Water of Life before a Reverend Mother changes it: a poison. Who was not prepared by the rite dies of it,
// who passed the agony can draw more from a young maker (dune_agony.js), sell it, or give the sietch a new feast.
const wpPressed = {}   // tick of the last use seen, by player
const WP = { sure: 200, hold: 15, sale: { smugglers: 48, bene_gesserit: 56 }, uses: 2 }

const wpDay = s => Math.floor(Number(s.overworld().dayTime()) / 24000)
// one young maker a day for who has lived through the agony
const wpMayDraw = p => agonyDone(p) && p.persistentData.getInt('dune_wp_day') !== wpDay(p.server) + 1
const wpDrawn = p => p.persistentData.putInt('dune_wp_day', wpDay(p.server) + 1)

// Without the rite: the first use warns, a second one within ten seconds is death
function wpDrinkRaw(p, item) {
  const now = Number(p.level.time), last = Number(p.persistentData.getLong('dune_wp_warn'))
  // A held button comes back every four ticks: only a use after the button was let go is a new one.
  // No cooldown here: it hides those uses, and the first one after it looked like a second press.
  const id = String(p.uuid), before = wpPressed[id]
  wpPressed[id] = now
  if (before !== undefined && now >= before && now - before < WP.hold) return
  if (!(last > 0 && now >= last && now - last <= WP.sure)) {
    p.persistentData.putLong('dune_wp_warn', now)
    p.tell(TR('wkr.warn').color('red'))
    return
  }
  p.persistentData.remove('dune_wp_warn')
  item.shrink(1)
  p.tell(TR('wkr.dead').color('dark_red'))
  p.server.runCommandSilent(`damage ${p.username} 1000 minecraft:magic`)
}

// Called by offers() of dune_factions.js: who buys it, and pays in solari
function wpOffers(f, list) {
  if (!WP.sale[f]) return
  list.push(`{buy:{id:"dune:water_of_life",count:1},sell:{id:"dune:solari",count:${WP.sale[f]}},maxUses:${WP.uses},rewardExp:0b}`)
}
