// Edric, ambassador of the Guild at the court of Muad'Dib (wiki, page Edric), is the one who hangs in the upper hall of the
// house of the Guild on Arrakis during the second era. He joined the plot because oracles hardly see one another: whoever
// stands near his tank is out of Paul's sight. Stilgar executed him at the end of that era; then another Navigator hangs there.
// The creature is the one of dune_tank_creature.js; this only gives it his name, his words, and takes them back.
// Made up, plausible: that he receives in this house, and what he says.
const EDRIC = { era: 2, name: 24, near: 12 }   // blocks from the middle of his tank

function edricLook(s, p, now) {
  const at = r => `execute at ${p.username} as @e[type=marker,tag=nav_upper,distance=..${r},limit=1] at @s`
  const d = p.persistentData, alive = now.era == EDRIC.era
  if (!resultat(s, `${at(EDRIC.name)} if entity @s`)) { d.edricNear = 0; return }
  if (!alive) s.runCommandSilent(`${at(EDRIC.name)} run kill @e[type=text_display,tag=edric_name,distance=..8]`)
  else if (!resultat(s, `${at(EDRIC.name)} if entity @e[type=text_display,tag=edric_name,distance=..8]`)) {
    s.runCommandSilent(`${at(EDRIC.name)} run summon text_display ^ ^0.6 ^3.2 ` +
      `{Tags:["edric_name"],billboard:"center",see_through:1b,view_range:0.3f,text:'${TJ('era.who.edric', 'gold')}'}`)
  }
  if (!resultat(s, `${at(EDRIC.near)} if entity @s`)) { d.edricNear = 0; return }
  const said = text => dvTellraw(s, p, [Object.assign(TO('era.who.edric'), { color: 'gold' }), ': ', Object.assign(TO(text), { color: 'white' })])
  if (alive) {
    if (Number(d.edricMet || 0) != now.cycle) { d.edricMet = now.cycle; said('edric.first'); said('edric.shade') }
    if (!Number(d.edricNear || 0)) p.setStatusMessage(TR('edric.hidden').color('gold'))
    d.edricNear = 1
    return
  }
  d.edricNear = 0
  if (now.era > EDRIC.era && Number(d.edricMet || 0) == now.cycle) {   // told once to those who knew him
    d.edricMet = 0
    p.tell(TR('edric.gone').color('gray'))
  }
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 60 != 43 || s.players.size() == 0) return
  const now = eraLoad(s)
  s.players.forEach(p => { if (String(p.level.dimension) == 'dune:arrakis') edricLook(s, p, now) })
})
