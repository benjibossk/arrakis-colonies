// Jubba: the Fremen cloak worn over the stillsuit, in its own Curios slot (mods-src/dune-pillards, Manteau.java).
// The hood goes up and down with a key. Raised, it softens the sandstorm (stormBlow in dune_storms.js):
// half the blindness and one point less from the sand. It does not replace the mask of the stillsuit.
// Heat and cold: data/dune/legendarysurvivaloverhaul/temperature/items/jubba*.json.
let jubCloak = null
try { jubCloak = Java.loadClass('fr.dune.pillards.Manteau') } catch (err) { console.warn('[dune] dune_pillards jar older than the pack: no jubba. ' + err) }

function jubHood(p) {
  return jubCloak !== null && jubCloak.hoodUp(p)
}
