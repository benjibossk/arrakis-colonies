// Named NPCs placed before the relief clothes existed: their saved name has no marker, so the client
// would keep the flat skin. The marker "dune:pnj/<job>" is added once, when the NPC is loaded.
// New NPCs get it from their preset (tools/pnj_skins_dune.py).
EntityEvents.spawned('easy_npc:humanoid', e => {
  const ent = e.entity
  let tag = null
  ent.tags.forEach(t => { if (String(t).startsWith('dune_npc_')) tag = String(t).substring(9) })
  if (!tag || !ent.customName || ent.customName.style.insertion) return
  const name = tag, id = String(ent.uuid), server = ent.server
  server.scheduleInTicks(1, () => {
    server.runCommandSilent(`data merge entity ${id} {CustomName:'{"translate":"entity.dune.npc_${name}","insertion":"dune:pnj/${name.replace(/_/g, '')}"}'}`)
  })
})
