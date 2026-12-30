// Seal rings and the sealed order (models: tools/signet_dune.py; use: server_scripts/dune_signet.js).
// The Fremen seal carries no House emblem; its name keeps clear of the water rings.
StartupEvents.registry('item', e => {
  e.create('dune:signet_atreides').displayName('Atreides Ducal Signet').maxStackSize(1)
  e.create('dune:signet_harkonnen').displayName('Harkonnen Seal Ring').maxStackSize(1)
  e.create('dune:signet_corrino').displayName('Corrino Seal Ring').maxStackSize(1)
  e.create('dune:signet_smugglers').displayName('Smuggler Seal Ring').maxStackSize(1)
  e.create('dune:signet_bene_gesserit').displayName('Bene Gesserit Seal Ring').maxStackSize(1)
  e.create('dune:signet_fremen').displayName('Sietch Seal').maxStackSize(1)
  e.create('dune:sealed_order').displayName('Sealed Order').maxStackSize(1).texture('minecraft:item/map')
})
