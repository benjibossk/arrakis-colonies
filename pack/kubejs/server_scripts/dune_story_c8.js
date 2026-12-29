// Chapter C8, "Chapterhouse", and five free missions, d10 (docs/BOOKS_COVERAGE.md, C8 and D10): the Sisterhood turns its green
// world into a desert to keep the last worms, and Murbella stands between two orders. Only data. The fifth operation settles
// whether the orders join, the last one where the worms live. What the group builds in its desert (dune_dry_engine.js), what
// it chose in the eras before and the battle of Junction (dune_junction.js) change the steps: `turns`, read with dryFlags.
// Stand-ins, said in the texts: Wallach IX for Chapterhouse, Kaitain for Junction, Caladan for the cold seas of Buzzell.
// The characters are those of era 5, in the same dress; the guards of the Atreides stand for the Sisters.

Object.assign(OPS_PLACES, {
  // Chapterhouse: Central is the school; the orchards around it; the edge of the new sand
  e6_grove: { planet: 'wallach', from: 'school', near: 120, far: 200 },
  e6_edge: { planet: 'wallach', from: 'e6_grove', near: 140, far: 220 },
  e6_hill: { planet: 'wallach', from: 'school', near: 160, far: 240 },
  // the landed no-ship; without it (an older world) a hill as before, where a ship of plain blocks is put down
  stp_ship: { planet: 'wallach', find: 'no_ship', from: 'school', near: 160, far: 240, within: 3000, stp: 'ship' },
  // Buzzell, a rock in a cold sea: the post and its strand on the rock (dune_storyplaces.js), far enough apart for a way
  // between them (reach 20 each). Without the rock, the old places.
  bz_keep: { planet: 'caladan', find: 'buzzell_rock', or: 'caladan_places', within: 2500, reach: 20, stp: 'rock' },
  bz_strand: { planet: 'caladan', from: 'bz_keep', near: 120, far: 200, reach: 20, stp: 'strand' },
  e6_keep: { planet: 'caladan', find: 'caladan_places' },
  e6_shore: { planet: 'caladan', from: 'e6_keep', near: 120, far: 200 },
  // Junction, the old world of the Guild: the citadel and its landing fields
  e6_citadel: { planet: 'kaitain', find: 'bks_junction', or: 'kaitain_places', within: 2500, stp: 'junction' },
  e6_flat: { planet: 'kaitain', from: 'e6_citadel', near: 90, far: 150 }
})

const E6_SISTERS = ['atreides_trooper'], E6_HUNTERS = ['harkonnen_overseer@matre', 'harkonnen_rifleman@matretrooper']

Object.assign(OPS, {
  // The orchards of Chapterhouse are dying, by order. Hasten the desert, or save what can be planted elsewhere
  e6_grove: {
    era: 6, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      sand: [
        opsStep('survey', 'search', 'e6_edge', ['explorer'], 4, { caches: 7, need: 3, spread: 36 }),
        opsStep('masts', 'build', 'e6_hill', ['builder'], 3, { block: 'iron_bars', count: 12 }),
        opsStep('growers', 'calm', 'e6_grove', ['colony'], 3, { item: OPS_WATER, troops: E6_SISTERS, guards: 6 }),
        opsStep('traps', 'use', 'e6_edge', ['builder', 'explorer'], 2, { caches: 4, item: OPS_COPPER, label: true, spread: 26 }),
        opsStep('scouts', 'clear', 'e6_hill', ['fighter'], 3, { troops: E5_FACES, guards: 8 })
      ],
      seeds: [
        opsStep('trees', 'search', 'e6_grove', ['explorer'], 3, { caches: 7, need: 3, spread: 32 }),
        opsStep('frames', 'build', 'school', ['builder'], 3, { block: '_fence', count: 14 }),
        opsStep('saplings', 'carry', 'school', ['colony', 'fighter'], 4, { from: 'e6_grove', loads: 4, ambush: 3, troops: E5_BANDITS }),
        opsStep('last_meal', 'give', 'e6_grove', ['colony'], 2, { items: [[OPS_BREAD, 20], [OPS_WATER, 12]] }),
        opsStep('axes', 'clear', 'e6_grove', ['fighter'], 3, { troops: E5_BANDITS, guards: 8 })
      ]
    },
    turns: {
      sand: [
        { when: 'mirrors', at: 'masts', step: opsStep('tower', 'use', 'e6_hill', ['builder'], 1, { caches: 3, item: OPS_WIRE, label: true, spread: 20 }) },
        { when: 'past.desert', at: 'survey', step: opsStep('memory', 'go', 'e6_edge', ['explorer'], 2, {}) },
        { when: 'frail', before: 'scouts', step: opsStep('storm', 'hold', 'e6_edge', ['fighter'], 3, { sec: 120, waves: 2, guards: 4, troops: E5_FACES }) }
      ],
      seeds: [
        { when: 'orchard', at: 'frames', step: opsStep('benches', 'build', 'school', ['builder'], 1, { block: 'lantern', count: 6 }) },
        { when: 'moving', at: 'last_meal', step: null },
        { when: 'canals', at: 'trees', step: opsStep('bank', 'go', 'e6_grove', ['explorer'], 2, {}) }
      ]
    }
  },
  // The soostones of Buzzell pay for ships and arms. Buy them from the exiles, or take a cargo of the Honored Matres
  e6_stones: {
    era: 6, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      buy: [
        opsStep('landing', 'go', 'bz_strand', ['explorer'], 2, {}),
        opsStep('stores', 'give', 'bz_keep', ['colony'], 3, { items: [[OPS_BREAD, 20], [OPS_WOOL, 12]], face: 'atreides_trooper@weigher' }),
        opsStep('stove', 'build', 'bz_keep', ['builder'], 2, { block: 'campfire', count: 4 }),
        opsStep('beds', 'search', 'bz_strand', ['explorer'], 4, { caches: 7, need: 3, spread: 36 }),
        opsStep('pirates', 'clear', 'bz_strand', ['fighter'], 3, { troops: E5_BANDITS, guards: 8 }),
        opsStep('sacks', 'carry', 'bz_keep', ['colony', 'fighter'], 3, { from: 'bz_strand', loads: 4, ambush: 3, troops: E5_BANDITS })
      ],
      seize: [
        opsStep('watch', 'search', 'bz_strand', ['explorer'], 4, { caches: 7, need: 3, spread: 36 }),
        opsStep('beacon', 'use', 'bz_strand', ['builder'], 2, { caches: 4, item: OPS_COPPER, label: true, sneak: true, spread: 26 }),
        opsStep('crew', 'clear', 'bz_strand', ['fighter'], 3, { troops: E5_MATRES, guards: 9 }),
        opsStep('divers', 'calm', 'bz_keep', ['colony'], 3, { item: OPS_BREAD, troops: E6_SISTERS, guards: 6 }),
        opsStep('cargo', 'carry', 'bz_keep', ['colony', 'fighter'], 3, { from: 'bz_strand', loads: 4, ambush: 4, troops: E5_MATRES })
      ]
    },
    turns: {
      buy: [
        { when: 'stones', at: 'beds', step: opsStep('ledger', 'go', 'bz_strand', ['explorer'], 1, {}) },
        { when: 'e6_exiles.free', at: 'stores', step: opsStep('friends', 'give', 'bz_keep', ['colony'], 1, { items: [[OPS_BREAD, 10]] }) },
        { when: 'past.matres', at: 'pirates', step: opsStep('patrol', 'clear', 'bz_strand', ['fighter'], 3, { troops: E5_MATRES, guards: 7 }) }
      ],
      seize: [
        { when: 'old.see', at: 'crew', step: opsStep('drilled', 'clear', 'bz_strand', ['fighter'], 2, { troops: E5_MATRES, guards: 6 }) },
        { when: 'e6_exiles.order', at: 'divers', step: opsStep('report', 'give', 'bz_keep', ['colony'], 1, { items: [[OPS_WATER, 12]] }) }
      ]
    }
  },
  // Gammu first, so that they look away from Junction: a great noise, or a quiet hand. It also changes the great battle
  e6_gammu: {
    era: 6, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -3 }, pool: {} },
    ways: {
      feint: [
        opsStep('banners', 'build', 'e5_field', ['builder'], 3, { block: '_banner', count: 4 }),
        opsStep('bread', 'give', 'e5_field', ['colony'], 2, { items: [[OPS_BREAD, 24], [OPS_WATER, 16]] }),
        opsStep('yards', 'use', 'e5_keep', ['builder', 'explorer'], 3, { caches: 4, item: OPS_CHARGE, label: true, spread: 26 }),
        opsStep('gate', 'clear', 'e5_keep', ['fighter'], 3, { troops: E5_MATRES, guards: 9 }),
        opsStep('noise', 'hold', 'e5_keep', ['fighter'], 5, { sec: 240, waves: 3, guards: 4, troops: E5_MATRES }),
        opsStep('leave', 'go', 'e5_field', ['explorer'], 2, {})
      ],
      quiet: [
        opsStep('bank', 'search', 'e5_keep', ['explorer'], 4, { caches: 7, need: 3, spread: 34 }),
        opsStep('hosts', 'give', 'e5_keep', ['colony'], 2, { items: [[OPS_BREAD, 16], [OPS_SOLARI, 30]] }),
        opsStep('lines', 'use', 'e5_keep', ['builder'], 3, { caches: 5, item: OPS_WIRE, label: true, sneak: true, spread: 28 }),
        opsStep('listeners', 'clear', 'e5_keep', ['fighter'], 3, { troops: E6_HUNTERS, guards: 8 }),
        opsStep('families', 'escort', 'e5_field', ['explorer', 'fighter', 'colony'], 4, { from: 'e5_keep', people: 'fremen_rifleman', radius: 18, wounded: 4, friends: 2, ambush: 3, troops: E5_MATRES })
      ]
    },
    turns: {
      feint: [
        { when: 'old.veterans', at: 'gate', step: opsStep('old_guard', 'clear', 'e5_keep', ['fighter'], 2, { troops: E5_MATRES, guards: 6 }) },
        { when: 'e6_memories.worst', at: 'yards', step: opsStep('one_yard', 'use', 'e5_keep', ['builder', 'explorer'], 2, { caches: 2, item: OPS_CHARGE, label: true, spread: 20 }) },
        { when: 'past.ghola', at: 'bread', step: opsStep('memory', 'calm', 'e5_field', ['colony'], 2, { item: OPS_BREAD, troops: E5_MEN, guards: 5 }) }
      ],
      quiet: [
        { when: 'memory', at: 'bank', step: opsStep('archive', 'go', 'e5_keep', ['explorer'], 2, {}) },
        { when: 'e6_stones.seize', before: 'families', step: opsStep('revenge', 'clear', 'e5_field', ['fighter'], 2, { troops: E5_MATRES, guards: 5 }) },
        { when: 'e6_stones.buy', at: 'hosts', step: opsStep('stone', 'give', 'e5_keep', ['colony'], 1, { items: [[OPS_BREAD, 10]] }) }
      ]
    }
  },
  // Junction. The fleet wins, and the victory is the trap: go down with the assault, or beside Odrade who goes to talk
  e6_junction: {
    era: 6, house: 'atreides', solari: 250, rep: 9, hunt: true,
    win: { aim: { atreides: 4 }, pool: {} },
    lose: { aim: { atreides: -3 }, pool: {} },
    ways: {
      assault: [
        opsStep('sky', 'search', 'e6_flat', ['explorer'], 4, { caches: 7, need: 3, spread: 36 }),
        opsStep('field', 'clear', 'e6_flat', ['fighter'], 3, { troops: E5_MATRES, guards: 9 }),
        opsStep('wall', 'build', 'e6_flat', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('trap', 'hold', 'e6_flat', ['fighter'], 6, { sec: 270, waves: 3, guards: 5, troops: E5_MATRES, scene: 'e5_ship' }),
        opsStep('wounded', 'escort', 'e6_flat', ['explorer', 'fighter', 'colony'], 4, { from: 'e6_citadel', people: 'atreides_trooper', radius: 18, wounded: 5, friends: 2, ambush: 4, troops: E5_MATRES }),
        opsStep('water', 'give', 'e6_flat', ['colony'], 1, { items: [[OPS_WATER, 20], [OPS_WOOL, 8]] })
      ],
      parley: [
        opsStep('gift', 'give', 'e6_citadel', ['colony'], 2, { items: [[OPS_SOLARI, 40], [OPS_WATER, 12]] }),
        opsStep('halls', 'search', 'e6_citadel', ['explorer'], 4, { caches: 7, need: 3, spread: 32 }),
        opsStep('servants', 'calm', 'e6_citadel', ['colony'], 2, { item: OPS_BREAD, troops: ['harkonnen_trooper@matretrooper'], guards: 6 }),
        opsStep('signal', 'use', 'e6_citadel', ['builder', 'explorer'], 3, { caches: 4, item: OPS_WIRE, label: true, sneak: true, spread: 26 }),
        opsStep('poison', 'clear', 'e6_citadel', ['fighter'], 3, { troops: E5_MATRES, guards: 9 }),
        opsStep('retreat', 'escort', 'e6_flat', ['explorer', 'fighter'], 5, { from: 'e6_citadel', people: 'atreides_trooper', radius: 18, wounded: 4, friends: 2, ambush: 4, troops: E5_MATRES })
      ]
    },
    turns: {
      assault: [
        { when: 'junction', at: 'trap', step: opsStep('short_trap', 'hold', 'e6_flat', ['fighter'], 3, { sec: 120, waves: 2, guards: 4, troops: E5_MATRES, scene: 'e5_ship' }) },
        { when: 'e6_gammu.feint', at: 'field', step: opsStep('empty_field', 'clear', 'e6_flat', ['fighter'], 2, { troops: E5_MATRES, guards: 6 }) },
        { when: 'e6_memories.best', at: 'sky', step: opsStep('child', 'go', 'e6_flat', ['explorer'], 2, {}) },
        { when: 'watch', at: 'water', step: null }
      ],
      parley: [
        { when: 'junction', before: 'retreat', step: opsStep('open_road', 'go', 'e6_flat', ['explorer'], 2, {}) },
        { when: 'e6_gammu.quiet', at: 'signal', step: opsStep('spare_line', 'use', 'e6_citadel', ['builder', 'explorer'], 2, { caches: 2, item: OPS_WIRE, label: true, sneak: true, spread: 20 }) },
        { when: 'e6_cage.free', at: 'halls', step: opsStep('scent', 'go', 'e6_citadel', ['explorer'], 2, {}) },
        { when: 'e6_cage.leave', at: 'servants', step: opsStep('keepers', 'calm', 'e6_citadel', ['colony'], 3, { item: OPS_BREAD, troops: ['harkonnen_trooper@matretrooper'], guards: 6 }) }
      ]
    }
  },
  // Murbella has killed for the place of Great Honored Matre and leads both orders. Stand with her, or keep the two apart
  e6_murbella: {
    era: 6, house: 'atreides', solari: 250, rep: 9, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -3 }, pool: {} },
    deeds: { join: 'orders_joined', split: 'orders_split' },
    ways: {
      join: [
        opsStep('robes', 'give', 'school', ['colony'], 2, { items: [[OPS_WOOL, 16], [OPS_BREAD, 16]] }),
        opsStep('hall', 'build', 'school', ['builder'], 3, { block: '_banner', count: 4 }),
        opsStep('quarrel', 'calm', 'school', ['colony'], 3, { item: OPS_WATER, troops: ['atreides_trooper', 'harkonnen_overseer@matre'], guards: 7 }),
        opsStep('knives', 'search', 'school', ['explorer'], 3, { caches: 6, need: 3, spread: 28 }),
        opsStep('rebels', 'clear', 'e6_hill', ['fighter'], 3, { troops: E5_MATRES, guards: 9 }),
        opsStep('mother', 'escort', 'school', ['explorer', 'fighter'], 4, { from: 'e6_hill', people: 'atreides_trooper', radius: 18, wounded: 3, friends: 2, ambush: 4, troops: E5_MATRES })
      ],
      split: [
        opsStep('council', 'go', 'e6_hill', ['explorer'], 2, {}),
        opsStep('border', 'build', 'e6_hill', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('share', 'give', 'e6_hill', ['colony'], 2, { items: [[OPS_BREAD, 24], [OPS_WATER, 16]] }),
        opsStep('archives', 'carry', 'e6_hill', ['colony', 'fighter'], 4, { from: 'school', loads: 4, ambush: 4, troops: E5_MATRES }),
        opsStep('line', 'hold', 'e6_hill', ['fighter'], 5, { sec: 240, waves: 3, guards: 4, troops: E5_MATRES })
      ]
    },
    turns: {
      join: [
        { when: 'past.matres', at: 'quarrel', step: opsStep('old_word', 'calm', 'school', ['colony'], 2, { item: OPS_WATER, troops: ['harkonnen_overseer@matre'], guards: 4 }) },
        { when: 'e6_junction.parley', at: 'knives', step: opsStep('heard', 'go', 'school', ['explorer'], 1, {}) },
        { when: 'e6_junction.assault', before: 'mother', step: opsStep('widows', 'give', 'school', ['colony'], 2, { items: [[OPS_BREAD, 16]] }) }
      ],
      split: [
        { when: 'catchers', at: 'border', step: opsStep('posts', 'build', 'e6_hill', ['builder'], 1, { block: 'lantern', count: 6 }) },
        { when: 'past.reserve', at: 'share', step: opsStep('spice', 'give', 'e6_hill', ['colony'], 1, { items: [[OPS_WATER, 12]] }) },
        { when: 'e6_junction.assault', at: 'line', step: opsStep('tired_line', 'hold', 'e6_hill', ['fighter'], 4, { sec: 180, waves: 2, guards: 5, troops: E5_MATRES }) }
      ]
    }
  },
  // One order now. The no-ship is ready to go: do the worms stay in the new desert, or do they scatter with it?
  e6_joined: {
    era: 6, house: 'atreides', solari: 260, rep: 9, hunt: true,
    win: { aim: { atreides: 5 }, pool: {} },
    lose: { aim: { atreides: -3 }, pool: {} },
    deeds: { home: 'worms_home', sail: 'worms_scattered' },
    ways: {
      home: [
        opsStep('station', 'build', 'e6_edge', ['builder'], 3, { block: '_slab', count: 16 }),
        opsStep('drums', 'use', 'e6_edge', ['builder', 'explorer'], 2, { caches: 4, item: OPS_COPPER, label: true, spread: 26 }),
        opsStep('signs', 'search', 'e6_edge', ['explorer'], 4, { caches: 7, need: 3, spread: 40 }),
        opsStep('matres', 'clear', 'e6_edge', ['fighter'], 3, { troops: E5_MATRES, guards: 9 }),
        opsStep('vigil', 'hold', 'e6_edge', ['fighter'], 5, { sec: 270, waves: 3, guards: 5, troops: E5_MATRES }),
        opsStep('towns', 'give', 'e6_hill', ['colony'], 2, { items: [[OPS_WATER, 24], [OPS_BREAD, 16]] })
      ],
      sail: [
        opsStep('hold_sand', 'carry', 'e6_hill', ['colony', 'explorer'], 4, { from: 'e6_edge', loads: 4, ambush: 3, troops: E5_FACES }),
        opsStep('locks', 'use', 'e6_hill', ['builder'], 2, { caches: 4, item: OPS_IRON, label: true, sneak: true, spread: 26 }),
        opsStep('travellers', 'escort', 'e6_hill', ['explorer', 'fighter'], 4, { from: 'school', people: 'atreides_trooper', radius: 18, wounded: 5, friends: 2, ambush: 4, troops: E5_FACES }),
        opsStep('farewell', 'give', 'e6_hill', ['colony'], 1, { items: [[OPS_WATER, 16], [OPS_WOOL, 12]] }),
        opsStep('ship', 'hold', 'stp_ship', ['fighter'], 5, { sec: 240, waves: 3, guards: 5, troops: E5_FACES, scene: 'e5_ship' })
      ]
    },
    turns: {
      home: [
        { when: 'worms', at: 'signs', step: opsStep('living', 'go', 'e6_edge', ['explorer'], 2, {}) },
        { when: 'frail', before: 'vigil', step: opsStep('trout', 'calm', 'e6_edge', ['colony'], 3, { item: OPS_WATER, troops: E6_SISTERS, guards: 6 }) },
        { when: 'past.rakis', at: 'drums', step: opsStep('rakis_drums', 'use', 'e6_edge', ['builder', 'explorer'], 1, { caches: 2, item: OPS_COPPER, label: true, spread: 20 }) },
        { when: 'e6_grove.sand', at: 'station', step: opsStep('old_masts', 'build', 'e6_hill', ['builder'], 1, { block: 'iron_bars', count: 6 }) },
        { when: 'e6_grove.seeds', at: 'towns', step: opsStep('young_trees', 'give', 'school', ['colony'], 1, { items: [[OPS_BREAD, 16]] }) }
      ],
      sail: [
        { when: 'old.trout', at: 'hold_sand', step: opsStep('tank', 'go', 'e6_edge', ['explorer'], 1, {}) },
        { when: 'e6_scytale.cells', before: 'ship', step: opsStep('master', 'clear', 'e6_hill', ['fighter'], 2, { troops: E5_FACES, guards: 5 }) },
        { when: 'e6_ring.open', at: 'locks', step: opsStep('open_locks', 'use', 'e6_hill', ['builder'], 1, { caches: 2, item: OPS_IRON, label: true, spread: 20 }) }
      ]
    }
  },
  // Two states on one world, and the worms between them. Our own branch, it is in no book
  e6_war: {
    era: 6, house: 'atreides', solari: 260, rep: 9, hunt: true,
    win: { aim: { atreides: 5 }, pool: {} },
    lose: { aim: { atreides: -3 }, pool: {} },
    deeds: { home: 'worms_home', sail: 'worms_scattered' },
    ways: {
      home: [
        opsStep('truce', 'go', 'e6_edge', ['explorer'], 2, {}),
        opsStep('marks', 'build', 'e6_edge', ['builder'], 3, { block: '_banner', count: 4 }),
        opsStep('wells', 'give', 'e6_edge', ['colony'], 2, { items: [[OPS_WATER, 32]] }),
        opsStep('raiders', 'clear', 'e6_edge', ['fighter'], 3, { troops: E5_MATRES, guards: 9 }),
        opsStep('sand', 'hold', 'e6_edge', ['fighter'], 5, { sec: 270, waves: 3, guards: 5, troops: E5_MATRES })
      ],
      sail: [
        opsStep('codes', 'search', 'school', ['explorer'], 4, { caches: 7, need: 3, spread: 30 }),
        opsStep('fuel', 'use', 'e6_hill', ['builder', 'explorer'], 3, { caches: 4, item: OPS_COPPER, label: true, sneak: true, spread: 26 }),
        opsStep('worm', 'carry', 'e6_hill', ['colony', 'fighter'], 4, { from: 'e6_edge', loads: 3, ambush: 4, troops: E5_MATRES }),
        opsStep('chase', 'clear', 'e6_hill', ['fighter'], 3, { troops: E5_MATRES, guards: 9 }),
        opsStep('lift_off', 'hold', 'stp_ship', ['fighter'], 5, { sec: 240, waves: 3, guards: 5, troops: E5_MATRES, scene: 'e5_ship' }),
        opsStep('letters', 'give', 'school', ['colony'], 1, { items: [[OPS_BREAD, 16]] })
      ]
    },
    turns: {
      home: [
        { when: 'worms', at: 'sand', step: opsStep('guarded_sand', 'hold', 'e6_edge', ['fighter'], 3, { sec: 150, waves: 2, guards: 5, troops: E5_MATRES }) },
        { when: 'canals', at: 'wells', step: opsStep('sluice', 'give', 'e6_edge', ['colony'], 1, { items: [[OPS_WATER, 12]] }) },
        { when: 'watch', at: 'truce', step: opsStep('post', 'go', 'e6_hill', ['explorer'], 1, {}) }
      ],
      sail: [
        { when: 'e6_ring.open', at: 'codes', step: opsStep('friend', 'go', 'school', ['explorer'], 1, {}) },
        { when: 'e6_scytale.price', at: 'chase', step: opsStep('short_chase', 'clear', 'e6_hill', ['fighter'], 2, { troops: E5_MATRES, guards: 6 }) },
        { when: 'moving', at: 'letters', step: null },
        { when: 'frail', at: 'worm', step: opsStep('trout_jars', 'carry', 'e6_hill', ['colony', 'fighter'], 3, { from: 'e6_edge', loads: 2, ambush: 4, troops: E5_MATRES }) }
      ]
    }
  },
  // A ring of ships that nothing can see hides Chapterhouse. Someone let a stranger through: close it, or leave a door
  e6_ring: {
    era: 6, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      close: [
        opsStep('logs', 'search', 'school', ['explorer'], 3, { caches: 6, need: 3, spread: 28 }),
        opsStep('relays', 'use', 'e6_hill', ['builder'], 3, { caches: 5, item: OPS_WIRE, label: true, spread: 28 }),
        opsStep('pilots', 'calm', 'e6_hill', ['colony'], 2, { item: OPS_BREAD, troops: E6_SISTERS, guards: 6 }),
        opsStep('strangers', 'clear', 'e6_hill', ['fighter'], 3, { troops: E5_FACES, guards: 8 }),
        opsStep('silence', 'hold', 'e6_hill', ['fighter'], 4, { sec: 180, waves: 2, guards: 4, troops: E5_FACES })
      ],
      open: [
        opsStep('gap', 'go', 'e6_hill', ['explorer'], 2, {}),
        opsStep('lamps', 'build', 'e6_hill', ['builder'], 2, { block: 'lantern', count: 8 }),
        opsStep('traders', 'escort', 'school', ['explorer', 'fighter'], 4, { from: 'e6_hill', people: 'smuggler_trooper', radius: 18, wounded: 3, friends: 2, ambush: 3, troops: E5_BANDITS }),
        opsStep('table', 'give', 'school', ['colony'], 1, { items: [[OPS_BREAD, 16], [OPS_WATER, 12]] }),
        opsStep('thieves', 'clear', 'e6_grove', ['fighter'], 2, { troops: E5_BANDITS, guards: 7 })
      ]
    }
  },
  // Those whom the Sisterhood punished live on the rock of Buzzell. Call them back to duty, or call them back
  e6_exiles: {
    era: 6, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      free: [
        opsStep('pardon', 'go', 'bz_keep', ['explorer'], 2, {}),
        opsStep('clothes', 'give', 'bz_keep', ['colony'], 2, { items: [[OPS_WOOL, 16], [OPS_BREAD, 12]] }),
        opsStep('boats', 'build', 'bz_strand', ['builder'], 3, { block: '_slab', count: 16 }),
        opsStep('column', 'escort', 'bz_strand', ['explorer', 'fighter'], 4, { from: 'bz_keep', people: 'atreides_trooper', radius: 18, wounded: 5, friends: 2, ambush: 3, troops: E5_MATRES }),
        opsStep('hunters', 'clear', 'bz_strand', ['fighter'], 2, { troops: E5_MATRES, guards: 7 })
      ],
      order: [
        opsStep('roll', 'calm', 'bz_keep', ['colony'], 2, { item: OPS_WATER, troops: E6_SISTERS, guards: 6 }),
        opsStep('coves', 'search', 'bz_strand', ['explorer'], 4, { caches: 7, need: 3, spread: 36 }),
        opsStep('wall', 'build', 'bz_keep', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('raid', 'hold', 'bz_keep', ['fighter'], 4, { sec: 180, waves: 2, guards: 4, troops: E5_MATRES }),
        opsStep('share', 'carry', 'bz_strand', ['colony', 'fighter'], 3, { from: 'bz_keep', loads: 3, ambush: 3, troops: E5_BANDITS })
      ]
    }
  },
  // A cage in the citadel of Junction: a Futar, half man and half cat, made to hunt the Honored Matres. Nobody says by whom
  e6_cage: {
    era: 6, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      free: [
        opsStep('voice', 'search', 'e6_citadel', ['explorer'], 4, { caches: 7, need: 3, spread: 30 }),
        opsStep('meat', 'give', 'e6_citadel', ['colony'], 1, { items: [[OPS_BREAD, 12], [OPS_WATER, 12]] }),
        opsStep('bars', 'use', 'e6_citadel', ['builder'], 3, { caches: 4, item: OPS_IRON, label: true, sneak: true, spread: 24 }),
        opsStep('jailers', 'clear', 'e6_citadel', ['fighter'], 3, { troops: E6_HUNTERS, guards: 8 }),
        opsStep('run', 'go', 'e6_flat', ['explorer'], 2, {})
      ],
      leave: [
        opsStep('notes', 'search', 'e6_citadel', ['explorer'], 4, { caches: 7, need: 3, spread: 30 }),
        opsStep('lamps', 'build', 'e6_flat', ['builder'], 2, { block: 'lantern', count: 8 }),
        opsStep('servants', 'calm', 'e6_citadel', ['colony'], 2, { item: OPS_BREAD, troops: ['harkonnen_trooper@matretrooper'], guards: 6 }),
        opsStep('patrol', 'clear', 'e6_flat', ['fighter'], 3, { troops: E6_HUNTERS, guards: 8 }),
        opsStep('dawn', 'hold', 'e6_flat', ['fighter'], 4, { sec: 180, waves: 2, guards: 4, troops: E6_HUNTERS })
      ]
    }
  },
  // The last Master of the Tleilaxu is a guest and a prisoner. He carries the cells of the dead: pay his price, or find them
  e6_scytale: {
    era: 6, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      price: [
        opsStep('demands', 'give', 'school', ['colony'], 2, { items: [[OPS_SOLARI, 40], [OPS_WATER, 16]] }),
        opsStep('tank', 'build', 'school', ['builder'], 3, { block: 'glass', count: 16 }),
        opsStep('walk', 'escort', 'e6_hill', ['explorer', 'fighter'], 4, { from: 'school', people: 'smuggler_trooper', radius: 18, wounded: 2, friends: 2, ambush: 3, troops: E5_FACES }),
        opsStep('guard', 'clear', 'e6_hill', ['fighter'], 2, { troops: E5_FACES, guards: 7 }),
        opsStep('answer', 'go', 'school', ['explorer'], 1, {})
      ],
      cells: [
        opsStep('habits', 'search', 'school', ['explorer'], 3, { caches: 7, need: 3, spread: 28 }),
        opsStep('eyes', 'use', 'school', ['builder', 'explorer'], 3, { caches: 4, item: OPS_WIRE, label: true, sneak: true, spread: 24 }),
        opsStep('false_guard', 'clear', 'school', ['fighter'], 2, { troops: E5_FACES, guards: 7 }),
        opsStep('sisters', 'calm', 'school', ['colony'], 2, { item: OPS_WATER, troops: E6_SISTERS, guards: 6 }),
        opsStep('door', 'hold', 'school', ['fighter'], 4, { sec: 180, waves: 2, guards: 4, troops: E5_FACES })
      ]
    }
  },
  // Miles Teg is a child again. To wake the general, show him a day of his life: Arbelough, the worst, or Andioyu, the best
  e6_memories: {
    era: 6, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      worst: [
        opsStep('trench', 'build', 'e6_hill', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('first_day', 'clear', 'e6_hill', ['fighter'], 3, { troops: E5_FACES, guards: 8 }),
        opsStep('second_day', 'search', 'e6_hill', ['explorer'], 3, { caches: 6, need: 3, spread: 32 }),
        opsStep('third_day', 'hold', 'e6_hill', ['fighter'], 5, { sec: 210, waves: 3, guards: 4, troops: E5_FACES }),
        opsStep('dead', 'give', 'e6_hill', ['colony'], 1, { items: [[OPS_WOOL, 16]] })
      ],
      best: [
        opsStep('tents', 'build', 'e6_grove', ['builder'], 3, { block: '_bed', count: 4 }),
        opsStep('envoy', 'go', 'e6_hill', ['explorer'], 2, {}),
        opsStep('two_armies', 'calm', 'e6_hill', ['colony'], 3, { item: OPS_BREAD, troops: E5_MEN, guards: 8 }),
        opsStep('hotheads', 'clear', 'e6_hill', ['fighter'], 2, { troops: E5_BANDITS, guards: 6 }),
        opsStep('feast', 'give', 'e6_grove', ['colony'], 2, { items: [[OPS_BREAD, 24], [OPS_WATER, 12]] })
      ]
    }
  }
})

CHAPTERS.push({
  id: 'c8', era: 6, parts: ['e6_grove', 'e6_stones', 'e6_gammu', 'e6_junction', 'e6_murbella'],
  voices: {
    e6_grove: { survey: 'e5_sheeana', masts: 'e6_bellonda', growers: 'e5_odrade', storm: 'e5_sheeana', trees: 'e5_odrade', saplings: 'e5_odrade', last_meal: 'e5_odrade', memory: 'e5_sheeana' },
    e6_stones: { landing: 'e6_dortujla', beds: 'e6_dortujla', sacks: 'e6_dortujla', watch: 'e6_bellonda', crew: 'e5_murbella', divers: 'e6_dortujla', patrol: 'e6_dortujla', drilled: 'e5_teg' },
    e6_gammu: { banners: 'e6_teg', gate: 'e6_teg', noise: 'e6_streggi', bank: 'e6_bellonda', hosts: 'e6_rebecca', families: 'e6_rebecca', old_guard: 'e6_teg', revenge: 'e6_streggi' },
    e6_junction: { sky: 'e6_teg', field: 'e6_streggi', trap: 'e6_teg', wounded: 'e5_murbella', gift: 'e5_odrade', halls: 'e5_odrade', servants: 'e6_dama', poison: 'e6_logno', retreat: 'e5_murbella', child: 'e6_streggi', short_trap: 'e6_teg' },
    e6_murbella: { robes: 'e5_murbella', quarrel: 'e5_murbella', rebels: 'e5_murbella', mother: 'e6_bellonda', council: 'e6_bellonda', border: 'e5_sheeana', archives: 'e6_bellonda', line: 'e5_duncan' }
  }
}, {
  id: 'c8joined', era: 6, after: 'c8', need: ['orders', 'joined'], parts: ['e6_joined'],
  voices: { e6_joined: { station: 'e5_sheeana', signs: 'e5_sheeana', matres: 'e5_murbella', vigil: 'e5_murbella', hold_sand: 'e5_sheeana', travellers: 'e5_duncan', farewell: 'e6_teg', ship: 'e5_duncan', living: 'e5_sheeana' } }
}, {
  id: 'c8war', era: 6, after: 'c8', need: ['orders', 'war'], parts: ['e6_war'],
  voices: { e6_war: { truce: 'e5_murbella', wells: 'e5_sheeana', sand: 'e5_sheeana', codes: 'e6_bellonda', worm: 'e5_sheeana', chase: 'e5_duncan', lift_off: 'e5_duncan', letters: 'e6_bellonda' } }
}, {
  id: 'd10', era: 6, free: true, parts: ['e6_ring', 'e6_exiles', 'e6_cage', 'e6_scytale', 'e6_memories'],
  voices: {
    e6_ring: { logs: 'e6_bellonda', silence: 'e6_bellonda', gap: 'e5_duncan', table: 'e5_odrade' },
    e6_exiles: { pardon: 'e6_dortujla', column: 'e6_dortujla', roll: 'e6_dortujla', raid: 'e6_dortujla' },
    e6_cage: { voice: 'e6_futar', run: 'e6_futar', notes: 'e5_odrade', dawn: 'e6_futar' },
    e6_scytale: { demands: 'e6_scytale', answer: 'e6_scytale', habits: 'e6_bellonda', door: 'e6_scytale' },
    e6_memories: { trench: 'e6_streggi', third_day: 'e6_teg', envoy: 'e6_teg', feast: 'e6_teg' }
  }
})
