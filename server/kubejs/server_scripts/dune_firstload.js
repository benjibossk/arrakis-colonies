// A new world in solo: KubeJS loads these scripts twice before the server starts, once for the
// "create world" screen, which also builds the commands, and once more when the world is created.
// The events then belong to the second load and the commands to the first: a command writes in the
// memory of scripts that no longer tick (/dune_fall test c built nothing). One /reload gives both
// the same scripts again. A server and a world already made load once and never come here.

const firstLoad = { commands: false, asked: false }

ServerEvents.commandRegistry(e => { firstLoad.commands = true })

ServerEvents.tick(e => {
  if (firstLoad.asked) return
  firstLoad.asked = true
  const s = e.server
  if (firstLoad.commands || s.tickCount > 200) return
  console.info('The commands belong to an earlier load of the scripts: reloading once')
  s.scheduleInTicks(1, () => s.runCommandSilent('reload'))
})
