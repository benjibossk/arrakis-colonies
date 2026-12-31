// priority: 1
// The blade that has a history (lot "heirloom"): a Dune melee weapon gets a name at an armsmaster (a krys at a Fremen
// naib), keeps its notable victories and its past bearers, and is bettered at three steps. Rules only, no game call
// (tools/test_hlm.js). The game: dune_hlm.js. Doc: docs/HEIRLOOM.md.
const HLM = {
  blades: {
    'dune:lame_atreides': 'house', 'dune:lame_synoche': 'house', 'dune:lame_harkonnen': 'house', 'dune:lame_sardaukar': 'house',
    'dune:lame_kindjal': 'house', 'dune:lame_rapiere': 'house', 'dune:lame_crys': 'krys', 'dunemm:crysknife': 'krys'
  },
  names: 12,              // names of our pool (hlm.name.1..12)
  offered: 4,             // names proposed a day
  past: 3,                // past bearers kept
  shown: 4,               // victories written on the blade
  fee: { house: ['dune:solari', 20], krys: ['dunemm:spice', 8] },
  // need: notable victories; dmg: total damage added to a blow
  steps: [
    { need: 3, dmg: 0.5, mats: [['minecraft:iron_ingot', 8], ['minecraft:leather', 4]], solari: 60, spice: 16 },
    { need: 7, dmg: 0.75, mats: [['minecraft:iron_ingot', 16], ['minecraft:diamond', 2]], solari: 120, spice: 32 },
    { need: 14, dmg: 1, mats: [['minecraft:diamond', 4], ['minecraft:netherite_scrap', 1]], solari: 250, spice: 64 }
  ]
}

function hlmRead(raw) {
  let d = null
  try { d = JSON.parse(String(raw || '') || 'null') } catch (err) { d = null }
  if (!d || typeof d != 'object') d = {}
  return { n: Number(d.n) || 0, own: String(d.own || ''), ids: d.ids || [], v: d.v || [], b: String(d.b || ''), p: d.p || [], t: Number(d.t) || 0 }
}
const hlmNamed = d => d.n > 0 || d.own != ''
// the one who holds it now; the others move to the past, three of them at most
function hlmBearer(d, name) {
  if (d.b == name) return d
  if (d.b) d.p = [d.b].concat(d.p.filter(x => x != d.b && x != name)).slice(0, HLM.past)
  else d.p = d.p.filter(x => x != name)
  d.b = name
  return d
}
// A victory is remembered once for each foe: the same one beaten again adds nothing. kind: duel, champ, chief, battle, siege
function hlmVictory(d, kind, what, label, bearer) {
  const id = kind + ':' + what
  if (d.ids.indexOf(id) >= 0) return false
  d.ids.push(id)
  d.v = [{ k: kind, w: String(label || '') }].concat(d.v).slice(0, HLM.shown)
  hlmBearer(d, bearer)
  return true
}
const hlmBonus = d => d.t > 0 ? HLM.steps[Math.min(d.t, HLM.steps.length) - 1].dmg : 0
// the price of the next step: [[item, count]], the Fremen take spice where an armsmaster takes solari
function hlmCost(d, kind) {
  const s = HLM.steps[d.t]
  if (!s) return []
  return s.mats.concat([kind == 'krys' ? ['dunemm:spice', s.spice] : ['dune:solari', s.solari]])
}
// why the next step is refused, or null. count: item id -> how many the player holds
function hlmStepRefuse(d, kind, count) {
  if (!hlmNamed(d)) return 'unnamed'
  if (d.t >= HLM.steps.length) return 'done'
  if (d.ids.length < HLM.steps[d.t].need) return 'young'
  if (hlmCost(d, kind).some(c => count(c[0]) < c[1])) return 'poor'
  return null
}
function hlmOffer(day) {
  const list = []
  let i
  for (i = 0; i < HLM.offered; i++) list.push((day * HLM.offered + i) % HLM.names + 1)
  return list
}
