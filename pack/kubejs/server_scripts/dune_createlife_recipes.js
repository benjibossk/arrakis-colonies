// The five recipes of the works (dune_createlife_engine.js): they are open whatever /dune_works says.
ServerEvents.recipes(e => {
  clRecipes().forEach((r, i) => e.custom(r).id('dune:createlife/' + i))
})
