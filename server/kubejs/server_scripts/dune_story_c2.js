// Chapter C2, "The years of the desert" (docs/BOOKS_COVERAGE.md, 9): the Fremen war before the last battle.
// Only data, like dune_story_c1.js. The places are in OPS_PLACES (dune_ops_engine.js).

Object.assign(OPS, {
  // the raids bring reprisals: shelter the sietch where it is, or walk the families to the deep south
  c2_south: {
    era: 1, house: 'fremen', solari: 180, rep: 6, hunt: true,
    win: { aim: { fremen: 4 }, pool: { fremen: 3 } },
    lose: { aim: { harkonnen: 2 }, pool: {} },
    ways: {
      shelter: [
        opsStep('sietch', 'go', 'sietch', ['explorer'], 10),
        opsStep('forge', 'build', 'sietch', ['builder'], 15, { block: 'furnace', count: 6 }),
        opsStep('goods', 'give', 'sietch', ['colony'], 20, { items: [[OPS_WOOL, 24], [OPS_COPPER, 24], [OPS_WATER, 12]] }),
        opsStep('stand', 'hold', 'sietch', ['fighter'], 25, { sec: 420, waves: 3, guards: 4, troops: ['harkonnen_trooper', 'harkonnen_rifleman'] })
      ],
      march: [
        opsStep('food', 'give', 'post', ['colony'], 15, { items: [[OPS_BREAD, 24], [OPS_WATER, 16]] }),
        opsStep('sietch', 'go', 'sietch', ['explorer'], 10),
        opsStep('column', 'escort', 'south', ['explorer', 'fighter'], 25, { from: 'sietch', people: 'fremen_warrior', radius: 20, wounded: 5, ambush: 5, troops: ['harkonnen_trooper', 'harkonnen_rifleman'] }),
        opsStep('camp', 'build', 'south', ['builder'], 10, { block: '_bed', count: 6 }),
        opsStep('trail', 'clear', 'south', ['fighter'], 10, { troops: ['harkonnen_trooper'], guards: 5 })
      ]
    }
  },
  // stop the spice: mine the crawler without a noise and be gone, or take its load out on foot
  c2_spice: {
    era: 1, house: 'fremen', solari: 190, rep: 6, hunt: true,
    win: { aim: { harkonnen: -4 }, pool: { harkonnen: -3 } },
    lose: { aim: { harkonnen: 2 }, pool: {} },
    ways: {
      raid: [
        opsStep('kit', 'give', 'post', ['colony'], 15, { items: [[OPS_IRON, 12], [OPS_WATER, 12]] }),
        opsStep('crawler', 'go', 'crawler', ['explorer'], 15),
        opsStep('engines', 'use', 'crawler', ['builder'], 10, { caches: 3, item: OPS_CHARGE, label: true, spread: 14, sneak: true }),
        opsStep('crew', 'clear', 'crawler', ['fighter'], 15, { troops: ['harkonnen_trooper', 'harkonnen_rifleman'], guards: 7 }),
        opsStep('away', 'go', 'rocks', ['explorer'], 10, { limit: 8 })
      ],
      convoy: [
        opsStep('tracks', 'search', 'crawler', ['explorer'], 15, { caches: 6, need: 3, spread: 32 }),
        opsStep('crew', 'clear', 'crawler', ['fighter'], 10, { troops: ['harkonnen_trooper'], guards: 5 }),
        opsStep('loads', 'carry', 'rocks', ['colony', 'fighter'], 25, { from: 'crawler', loads: 4, ambush: 4, troops: ['harkonnen_trooper', 'harkonnen_rifleman'] }),
        opsStep('hide', 'build', 'rocks', ['builder'], 10, { block: 'chest', count: 4 })
      ]
    }
  },
  // Rabban, whom the Baron no longer answers: storm his fort with the smugglers, or hear his envoys out
  c2_rabban: {
    era: 1, house: 'fremen', solari: 220, rep: 8, hunt: true,
    win: { aim: { fremen: 4, harkonnen: -4 }, pool: { harkonnen: -3 } },
    lose: { aim: { harkonnen: 3 }, pool: {} },
    ways: {
      storm: [
        opsStep('band', 'go', 'band', ['explorer'], 15),
        opsStep('men', 'calm', 'band', ['colony'], 10, { item: OPS_WATER, troops: ['smuggler_trooper'], guards: 5 }),
        opsStep('arms', 'give', 'band', ['colony'], 15, { items: [[OPS_IRON, 16], [OPS_WOOL, 8]] }),
        opsStep('ladders', 'build', 'fort', ['builder'], 10, { block: 'ladder', count: 8 }),
        opsStep('fort', 'clear', 'fort', ['fighter'], 20, { troops: ['harkonnen_overseer', 'harkonnen_trooper', 'harkonnen_rifleman'], guards: 9 })
      ],
      truce: [
        opsStep('cave', 'go', 'cave', ['explorer'], 10),
        opsStep('price', 'give', 'cave', ['colony'], 15, { items: [[OPS_SOLARI, 40], [OPS_WATER, 12]] }),
        opsStep('talk', 'hold', 'cave', ['fighter'], 20, { sec: 300, waves: 2, guards: 5, troops: ['harkonnen_trooper', 'harkonnen_rifleman'] }),
        opsStep('fires', 'build', 'cave', ['builder'], 10, { block: 'campfire', count: 4 }),
        opsStep('gate', 'clear', 'fort', ['fighter'], 15, { troops: ['harkonnen_overseer', 'harkonnen_trooper'], guards: 5 })
      ]
    }
  }
})

CHAPTERS.push({
  id: 'c2', era: 1, after: 'c1', parts: ['c2_south', 'c2_spice', 'c2_rabban'],
  voices: {
    c2_south: { sietch: 'chani', forge: 'stilgar', stand: 'otheym', column: 'jessica', camp: 'chani' },
    c2_spice: { crawler: 'otheym', engines: 'korba', away: 'stilgar', tracks: 'chani', loads: 'korba' },
    c2_rabban: { band: 'gurney', men: 'staban', fort: 'gurney', price: 'rabban', talk: 'stilgar', gate: 'chani' }
  }
})
