// The two items of the small forgotten things (rules in server_scripts/dune_wikipeople_*.js)
StartupEvents.registry('item', e => {
  e.create('dune:seeker_captured').displayName('Captured Hunter-Seeker').maxStackSize(16)
})
