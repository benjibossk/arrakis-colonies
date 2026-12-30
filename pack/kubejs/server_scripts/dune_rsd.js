// The Residency's gardener and the buried room of Dar-es-Balat (tools/place_rsd.py, tools/gen_rsd.py).
// dune_camps.js calls rsdStaff before it sweeps the other dune_spawn markers of the city away.

const RSD_GARDENER = `summon minecraft:villager ~ ~ ~ {CustomName:'{"translate":"dune.rsd.gardener","color":"green","insertion":"dune:atreides/florist"}',` +
  `Tags:["atreides","rsd_gardener"],PersistenceRequired:1b,Invulnerable:1b,NoAI:1b,VillagerData:{profession:"minecraft:nitwit",type:"minecraft:desert",level:5},Offers:{Recipes:[]}}`

function rsdStaff(s, at) { s.runCommandSilent(`${at}rsd_gardener] at @s run ${RSD_GARDENER}`) }

ItemEvents.entityInteracted(e => {
  if (!e.target || !e.player || String(e.hand) != 'MAIN_HAND' || e.target.tags.contains('rsd_gardener') != true) return
  e.player.tell(TR('rsd.gardener').color('green').append(Text.of(': ').color('green')).append(TR(rsdNoteThere(e.server) ? 'rsd.gardener.note' : 'rsd.gardener.say').color('gray')))
})

// The note of Margot Fenring (wiki, page Margot Fenring): before the Atreides came she left Jessica a coded message in
// this conservatory. The words on the paper are harmless; the warning is in dots that only a Sister's fingers read.
// First era only. Made up: that it lies under any of the great leaves, and that others than Jessica may find it.
const rsdNoteThere = s => eraLoad(s).era == 1
BlockEvents.rightClicked('minecraft:big_dripleaf', e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || !rsdNoteThere(s)) return
  if (!resultat(s, `execute at ${p.username} if entity @e[tag=rsd_gardener,distance=..8]`)) return
  p.tell(TR('rsd.note').color('gold'))
  p.tell(TR(getFaction(p) == 'bene_gesserit' ? 'rsd.note.dots' : 'rsd.note.blind').color('light_purple'))
})

// p5_balat, the chamber: when the place of the mission is Dar-es-Balat itself (tools/gen_rsd.py), what is listened for
// lies under it, and only a rod planted down there, within RSD_NEAR blocks and RSD_DEEP under the sand, finds it.
// In a world without the structure the mission draws its own point, as before.
const RSD_NEAR = 5, RSD_DEEP = 8

function rsdBury(s, run, at) {
  if (opsNow(run).place != 'p5_balat') return null
  const found = opsFind(s, 'rsd_dar_es_balat', at.x, at.z, at.dim)
  if (!found || Math.hypot(found.x - at.x, found.z - at.z) > RSD_NEAR) return null
  s.tell(TR('rsd.below').color('aqua'))
  return m7New(run, { hid: [at.x, at.z], left: M7_RODS, last: -1, found: false, owed: false, deep: true })
}
// what m7Rod gives, or 'under' (right over it, but too high: the rod is not counted)
function rsdRod(s, run, st, b) {
  if (!st.deep || st.found || Math.hypot(b.x - st.hid[0], b.z - st.hid[1]) > RSD_NEAR) return m7Rod(run, b.x, b.z)
  if (b.y > opsHigh(s, st, st.hid[0], st.hid[1]) - RSD_DEEP) return 'under'
  st.found = true
  return 'found'
}
