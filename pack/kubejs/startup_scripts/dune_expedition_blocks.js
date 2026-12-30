// Things of the expeditions, drawn by tools/gen_props5_relief.py: the parcel crate of each House, the survey beacon,
// the seed box, and the breaching tool the raiders of a defence hold (server_scripts/dune_createlife.js).
// They are furniture: nothing is kept inside them.
StartupEvents.registry('block', e => {
  let prop = (id, name, sound, box) => e.create(id, 'cardinal').displayName(name).soundType(sound).notSolid().hardness(1.5).resistance(6)
    .box(box[0], box[1], box[2], box[3], box[4], box[5])
  let houses = { atreides: 'House Atreides', harkonnen: 'House Harkonnen', corrino: 'House Corrino', fremen: 'Fremen', bene_gesserit: 'Bene Gesserit',
    contrebande: 'Smugglers', guild: 'Spacing Guild', synoche: 'Enfeil' }
  Object.keys(houses).forEach(h => prop('dune:parcel_crate_' + h, 'Parcel Crate: ' + houses[h], 'wood', [1, 0, 3, 15, 11.6, 13]))
  prop('dune:survey_beacon', 'Survey Beacon', 'metal', [4, 0, 4, 12, 16, 12])
  prop('dune:seed_box', 'Fremen Seed Box', 'wool', [1.5, 0, 2.5, 14.5, 7.8, 13])
})
StartupEvents.registry('item', e => {
  e.create('dune:breaching_tool').displayName('Harkonnen Breaching Tool').maxStackSize(1)
})
