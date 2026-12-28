// The goods of Caladan and their crates (server_scripts/dune_freight.js). Textures and texts: tools/freight_assets.py
StartupEvents.registry('item', e => {
  const item = (id, name, tip) => {
    const b = e.create('dune:cld_' + id).displayName(name)
    if (tip) b.tooltip(Text.translate('dune.cld.tip.' + tip).gray())
    return b
  }
  item('paddy', 'Pundi Paddy', 'paddy')
  item('rice', 'Pundi Rice', 'good')
  item('paradan', 'Paradan Melon', 'paradan')
  item('dried', 'Dried Paradan', 'good')
  item('catch', 'Caladan Catch', 'catch')
  item('fillet', 'Fish Fillet', 'fillet')
  item('fish', 'Iced Fish', 'good')
  const blends = [['sun', 'South Slope'], ['dawn', 'East Slope'], ['dusk', 'Shade Slope']]
  blends.forEach(b => {
    item('grapes_' + b[0], `Grapes of the ${b[1]}`, 'grapes')
    item('must_' + b[0], `Must of the ${b[1]}`, 'must')
    item('wine_' + b[0], `Caladan Wine, ${b[1]}`, 'good')
  })
  const crates = [['rice', 'Rice'], ['sun', 'South Wine'], ['dawn', 'East Wine'], ['dusk', 'Shade Wine'], ['fruit', 'Fruit'], ['fish', 'Fish']]
  crates.forEach(c => { item('crate_' + c[0], `Crate of ${c[1]}`, 'crate').maxStackSize(16) })
})
