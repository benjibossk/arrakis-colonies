// The people of the black domes of Giedi Prime (tools/place_giedi_domes_inside.py leaves markers tagged gdm_*).
// Their guards are camp markers (harkonnen_g, harkonnen_chef: dune_camps.js). The workers have no "dune_spawn" tag:
// the camp sweep would kill their markers. A marker dies only once its villager stands there: no one twice.
// Ration prices follow the Caladan fisher (dune_camps.js). Level 5, so that no vanilla trade is ever added.
// NoAI, like the pack's other standing people: a worker stays at his post. It never restocks by itself, so the
// stalls are refilled here, at most every ten minutes, for those with a player near.
const DOME_OFFERS = list => ',Offers:{Recipes:[' + list.map(o => `{buy:{id:"dune:solari",count:${o[2]}},sell:{id:"${o[0]}",count:${o[1]}},maxUses:${o[3]},rewardExp:0b}`).join(',') + ']}'
// marker tag, job (its outfit), vanilla profession, offers [item, count, solari, uses]
const DOME_PEOPLE = [
  ['gdm_cook', 'cook', 'butcher', [['minecraft:bread', 6, 3, 16], ['minecraft:dried_kelp', 12, 2, 16], ['minecraft:baked_potato', 8, 3, 16]]],
  ['gdm_builder', 'builder', 'mason', [['minecraft:bread', 6, 3, 8], ['dune:literjon', 1, 5, 4]]],
  ['gdm_smelter', 'smelter', 'nitwit', []],
  ['gdm_concretemixer', 'concretemixer', 'nitwit', []],
]
const domeSummon = w => `summon minecraft:villager ~ ~ ~ {CustomName:'{"translate":"dune.gdm.${w[1]}","insertion":"dune:harkonnen/${w[1]}"}',` +
  `Tags:["gdm","harkonnen","${w[0]}"],PersistenceRequired:1b,NoAI:1b,VillagerData:{profession:"minecraft:${w[2]}",type:"minecraft:taiga",level:5}` +
  (w[3].length ? DOME_OFFERS(w[3]) : '') + '}'

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 40 != 30) return
  s.players.forEach(p => {
    const near = `execute at ${p.username} as @e[type=marker,distance=..48,tag=`
    if (s.tickCount % 12000 == 30) s.runCommandSilent(`execute at ${p.username} as @e[type=minecraft:villager,tag=gdm,distance=..48] run data modify entity @s Offers.Recipes[].uses set value 0`)
    DOME_PEOPLE.forEach(w => {
      if (!resultat(s, `${near}${w[0]},limit=1] if entity @s`)) return
      const here = `entity @e[type=minecraft:villager,tag=${w[0]},distance=..2]`
      s.runCommandSilent(`${near}${w[0]}] at @s unless ${here} run ${domeSummon(w)}`)
      s.runCommandSilent(`${near}${w[0]}] at @s if ${here} run kill @s`)
    })
  })
})
