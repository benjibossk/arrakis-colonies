// Solaris held out to a builder are an offer of pay (server_scripts/dune_wages.js): his window stays closed.
ItemEvents.entityInteracted('dune:solari', e => {
  if (String(e.target.type) != 'minecolonies:citizen') return
  const view = e.target.getCitizenDataView()
  if (view && /builder/i.test(String(view.getJob()))) e.cancel()
})
