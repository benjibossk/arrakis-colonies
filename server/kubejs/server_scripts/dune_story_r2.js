// Six free missions of eras 4 to 6 (chapters r4 to r6, docs/LIVING_STORY.md 6.13), made like those of dune_story_r1.js
Object.assign(OPS, {
  // The Sareer is the last desert, and somebody moves its edge stakes every night
  r4_sareer: {
    era: 4, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    turns: {
      edge: [{ when: 'survey.clean', at: 'movers', step: opsStep('movers', 'clear', 'e4_sareer', ['fighter'], 2, { troops: E4_REBELS, guards: 3 }) }],
      storm: [{ when: 'gale.clean', at: 'stores', step: opsStep('stores', 'carry', 'n4_leak', ['colony', 'fighter', 'explorer'], 3, { from: 'e4_sareer', loads: 1, ambush: 3, troops: E4_REBELS }) }]
    },
    ways: {
      edge: [
        opsStep('edge', 'survey', 'e4_sareer', ['explorer', 'builder'], 5, { ambush: 3, troops: E4_REBELS }),
        opsStep('movers', 'clear', 'e4_sareer', ['fighter'], 3, { troops: E4_REBELS, guards: 6 }),
        opsStep('leak', 'sound', 'n4_leak', ['explorer', 'builder'], 5, { spread: 60, ambush: 3, troops: E4_REBELS }),
        opsStep('bank', 'build', 'n4_leak', ['builder', 'colony'], 3, { block: '_wall', count: 14 })
      ],
      storm: [
        opsStep('stakes', 'gale', 'e4_sareer', ['explorer', 'fighter'], 6, { ambush: 3, troops: E4_REBELS }),
        opsStep('stores', 'carry', 'n4_leak', ['colony', 'fighter', 'explorer'], 5, { from: 'e4_sareer', loads: 2, ambush: 3, troops: E4_REBELS }),
        opsStep('museum_men', 'give', 'n4_leak', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_BREAD, 16]] }),
        opsStep('huts', 'build', 'n4_leak', ['builder'], 3, { block: '_slab', count: 14 })
      ]
    }
  },
  // Once in ten years the captains of the Fish Speakers gather at Onn. The road there must be open, whatever waits on it
  r4_siaynoq: {
    era: 4, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      road: [{ when: 'press.clean', at: 'captains', step: opsStep('captains', 'escort', 'e4_ford', ['explorer', 'fighter', 'colony'], 3, { from: 'e4_onn', people: 'atreides_trooper@fishspeaker', radius: 20, wounded: 2, friends: 1, ambush: 2, troops: E4_REBELS }) }],
      camp: [{ when: 'dome.quick', at: 'second', step: opsStep('second', 'lure', 'n4_halt', ['fighter'], 3, { troops: ['smuggler_trooper'], guards: 3 }) }]
    },
    ways: {
      road: [
        opsStep('road', 'press', 'e4_ford', ['fighter', 'explorer'], 6, { troops: E4_REBELS, guards: 4, friends: 'atreides_trooper@fishspeaker' }),
        opsStep('gate', 'build', 'e4_ford', ['builder'], 3, { block: '_stairs', count: 14 }),
        opsStep('captains', 'escort', 'e4_ford', ['explorer', 'fighter', 'colony'], 5, { from: 'e4_onn', people: 'atreides_trooper@fishspeaker', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: E4_REBELS }),
        opsStep('bread', 'give', 'e4_ford', ['colony'], 4, { items: [[OPS_BREAD, 24]] })
      ],
      camp: [
        opsStep('camp', 'dome', 'n4_halt', ['fighter', 'builder'], 5, { troops: E4_REBELS, guards: 5 }),
        opsStep('second', 'lure', 'n4_halt', ['fighter'], 5, { troops: ['smuggler_trooper'], guards: 6 }),
        opsStep('plans', 'search', 'n4_halt', ['explorer'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('duped', 'calm', 'n4_halt', ['colony'], 3, { item: OPS_WATER, troops: ['smuggler_trooper'], guards: 6 })
      ]
    }
  },
  // A globe that no eye and no prophet can see is buried on Gammu. The ground above it still remembers the digging
  r5_globe: {
    era: 5, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      shape: [{ when: 'survey.clean', at: 'door', step: opsStep('door', 'search', 'e5_field', ['explorer'], 2, { caches: 5, need: 2, spread: 20 }) }],
      snow: [{ when: 'gale.clean', at: 'patrol', step: opsStep('patrol', 'clear', 'e5_field', ['fighter'], 2, { troops: E5_MATRES, guards: 3 }) }]
    },
    ways: {
      shape: [
        opsStep('shape', 'survey', 'e5_field', ['explorer', 'builder'], 5, { ambush: 3, troops: E5_MATRES }),
        opsStep('door', 'search', 'e5_field', ['explorer'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('supplies', 'carry', 'e5_field', ['colony', 'fighter'], 5, { from: 'e5_keep', loads: 2, ambush: 3, troops: E5_MATRES }),
        opsStep('hide', 'build', 'e5_field', ['builder'], 3, { block: '_slab', count: 14 })
      ],
      snow: [
        opsStep('masks', 'gale', 'e5_field', ['explorer', 'fighter'], 6, { ambush: 3, troops: E5_MATRES }),
        opsStep('patrol', 'clear', 'e5_field', ['fighter'], 3, { troops: E5_MATRES, guards: 6 }),
        opsStep('hiders', 'give', 'e5_field', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WOOL, 12]] }),
        opsStep('decoy', 'use', 'e5_field', ['explorer', 'builder'], 4, { caches: 3, item: OPS_COPPER, label: true, sneak: true, spread: 24 })
      ]
    }
  },
  // Burzmali learned his trade from Miles Teg. His men have to reach the Keep before the Matres close the road
  r5_burzmali: {
    era: 5, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      road: [{ when: 'press.clean', at: 'hunters', step: opsStep('hunters', 'ambush', 'e5_field', ['fighter', 'explorer'], 3, { troops: E5_MATRES, guards: 3, friends: 'atreides_trooper@tegveteran' }) }],
      house: [{ when: 'dome.quick', at: 'guards', step: opsStep('guards', 'clear', 'e5_keep', ['fighter'], 2, { troops: E5_MATRES, guards: 3 }) }]
    },
    ways: {
      road: [
        opsStep('road', 'press', 'e5_field', ['fighter', 'explorer'], 6, { troops: E6_HUNTERS, guards: 4, friends: 'atreides_trooper@tegveteran' }),
        opsStep('hunters', 'ambush', 'e5_field', ['fighter', 'explorer'], 5, { troops: E5_MATRES, guards: 6, friends: 'atreides_trooper@tegveteran' }),
        opsStep('wounded', 'give', 'e5_field', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_WOOL, 12]] }),
        opsStep('barricade', 'build', 'e5_field', ['builder'], 3, { block: '_wall', count: 14 })
      ],
      house: [
        opsStep('matre', 'dome', 'e5_keep', ['fighter', 'builder'], 5, { troops: E5_MATRES, guards: 5 }),
        opsStep('guards', 'clear', 'e5_keep', ['fighter'], 3, { troops: E5_MATRES, guards: 6 }),
        opsStep('captives', 'escort', 'e5_keep', ['explorer', 'fighter', 'colony'], 5, { from: 'e5_field', people: 'atreides_trooper@tegveteran', radius: 24, wounded: 4, friends: 1, ambush: 3, troops: E5_MATRES }),
        opsStep('townsfolk', 'calm', 'e5_keep', ['colony'], 3, { item: OPS_BREAD, troops: ['atreides_trooper'], guards: 6 })
      ]
    }
  },
  // The Desert Watch counts every step of the young desert of Chapterhouse. Wallach IX stands in for it
  r6_watch: {
    era: 6, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      station: [{ when: 'gale.clean', at: 'looters', step: opsStep('looters', 'clear', 'e6_edge', ['fighter'], 2, { troops: M3_THIEVES, guards: 3 }) }],
      dunes: [{ when: 'survey.clean', at: 'new_post', step: opsStep('new_post', 'build', 'e6_edge', ['builder'], 2, { block: '_wall', count: 8 }) }]
    },
    ways: {
      station: [
        opsStep('instruments', 'gale', 'e6_edge', ['explorer', 'builder'], 6, { ambush: 3, troops: M3_THIEVES }),
        opsStep('looters', 'clear', 'e6_edge', ['fighter'], 3, { troops: M3_THIEVES, guards: 6 }),
        opsStep('watchers', 'give', 'e6_edge', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_BREAD, 16]] }),
        opsStep('report', 'relay', 'e6_grove', ['builder', 'explorer'], 6, { from: 'e6_edge', ambush: 3, troops: M3_THIEVES })
      ],
      dunes: [
        opsStep('dunes', 'survey', 'e6_edge', ['explorer', 'builder'], 5, { ambush: 3, troops: M3_THIEVES }),
        opsStep('new_post', 'build', 'e6_edge', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('orchard', 'course', 'e6_grove', ['explorer', 'fighter'], 6, { ambush: 3, troops: M3_THIEVES }),
        opsStep('growers', 'calm', 'e6_grove', ['colony'], 3, { item: OPS_WATER, troops: ['atreides_trooper'], guards: 6 })
      ]
    }
  },
  // Niushe was fought over by both orders. Now that they are one, those who refuse it hold the hills. Kaitain stands in for it
  r6_niushe: {
    era: 6, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      hills: [{ when: 'press.clean', at: 'last_word', step: opsStep('last_word', 'bout', 'e6_flat', ['fighter'], 3, { troops: ['harkonnen_trooper@matretrooper'] }) }],
      council: [{ when: 'dome.quick', at: 'hostages', step: opsStep('hostages', 'escort', 'e6_flat', ['explorer', 'fighter', 'colony'], 3, { from: 'e6_citadel', people: 'atreides_trooper', radius: 24, wounded: 2, friends: 1, ambush: 2, troops: E6_HUNTERS }) }]
    },
    ways: {
      hills: [
        opsStep('hills', 'press', 'e6_flat', ['fighter', 'explorer'], 6, { troops: E6_HUNTERS, guards: 4, friends: 'atreides_trooper' }),
        opsStep('last_word', 'bout', 'e6_flat', ['fighter'], 5, { troops: ['harkonnen_overseer@matre'] }),
        opsStep('both_sides', 'give', 'e6_flat', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 16]] }),
        opsStep('graves', 'build', 'e6_flat', ['builder'], 3, { block: '_wall', count: 14 })
      ],
      council: [
        opsStep('rebels', 'dome', 'e6_flat', ['fighter', 'explorer'], 5, { troops: E6_HUNTERS, guards: 5 }),
        opsStep('hostages', 'escort', 'e6_flat', ['explorer', 'fighter', 'colony'], 5, { from: 'e6_citadel', people: 'atreides_trooper', radius: 24, wounded: 4, friends: 1, ambush: 3, troops: E6_HUNTERS }),
        opsStep('peace', 'terms', 'e6_flat', ['colony'], 5, { people: 'atreides_trooper' }),
        opsStep('hall', 'build', 'e6_flat', ['builder'], 3, { block: '_stairs', count: 14 })
      ]
    }
  }
})
CHAPTERS.push({
  id: 'r4', era: 4, free: true, parts: ['r4_sareer', 'r4_siaynoq'],
  voices: {
    r4_sareer: { edge: 'e4_nayla', stakes: 'e4_nayla' },
    r4_siaynoq: { road: 'e4_nayla', camp: 'e4_nayla' }
  }
}, {
  id: 'r5', era: 5, free: true, parts: ['r5_globe', 'r5_burzmali'],
  voices: {
    r5_globe: { shape: 'e5_lucilla', masks: 'e5_lucilla' },
    r5_burzmali: { road: 'e5_lucilla', matre: 'e5_lucilla' }
  }
}, {
  id: 'r6', era: 6, free: true, parts: ['r6_watch', 'r6_niushe'],
  voices: {
    r6_watch: { instruments: 'e6_bellonda', dunes: 'e6_bellonda' },
    r6_niushe: { hills: 'e6_bellonda', rebels: 'e6_bellonda' }
  }
})
