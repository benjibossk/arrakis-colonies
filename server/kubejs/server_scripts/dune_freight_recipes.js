// The mill, the press, the drying house and the cold room of Caladan (rules: dune_freight_engine.js).
ServerEvents.recipes(e => {
  cldRecipes().forEach((r, n) => e.custom(r).id(`dune:freight/${n}`))
  cldCrafts().forEach((c, n) => e.shapeless(c.out, c.in).id(`dune:freight/hand_${n}`))
})
