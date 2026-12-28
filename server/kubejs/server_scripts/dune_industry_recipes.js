// The recipes of the three industries (data: dune_industry_engine.js). Always open: the raw goods come from the sites.
ServerEvents.recipes(e => {
  indRecipes().forEach((r, i) => e.custom(r).id('dune:industry/' + i))
  indCrafts().forEach((c, i) => e.shapeless(Item.of(c.out[0], c.out[1]), c.in).id('dune:industry/hand_' + i))
})
