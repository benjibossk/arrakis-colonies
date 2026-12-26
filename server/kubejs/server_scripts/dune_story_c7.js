// Chapter C7, "Heretics", and four free missions, d9 (docs/BOOKS_COVERAGE.md, C7 and D9): the Honored Matres come back
// from the Scattering. Only data. The fourth operation settles what the group is to them, the fifth the fate of Rakis and
// opens one of two ends: c7lost as in the book, c7saved is our own branch. In neither is a block of the world of the
// players touched. What the group did before, the works it finished and what the ships carry change the steps: `turns`
// (opsSteps), read with the flags of dune_exodus_engine.js. `leaves`: the ships go when this mission is won.
// Dress of the late eras: tools/errants_dune.py ("<soldier>@<job>"). Among the Face Dancers one soldier out of two still wears
// a stolen face, and a Tleilaxu Master walks with the larger groups. Plain Fremen stand for the crowds and the families of Rakis,
// the guards of the Atreides for those of the Bene Gesserit.

Object.assign(OPS_PLACES, {
  // Gammu, that was Giedi Prime: the streets around the Keep, and a landing field in the country
  e5_keep: { planet: 'giedi', find: 'giedi_places' },
  e5_field: { planet: 'giedi', from: 'e5_keep', near: 120, far: 180 },
  // where those who flee land, near the village
  e5_camp: { planet: 'arrakis', from: 'village', near: 140, far: 220, rock: true },
  // open sand, where the girl calls the worms
  e5_dunes: { planet: 'arrakis', from: 'sietch', near: 200, far: 300 },
  // Keen, the city of the priests, around the temple
  e5_keen: { planet: 'arrakis', from: 'temple', near: 120, far: 200, rock: true },
  // the yard of the ships and the ridge above it
  e5_yard: { planet: 'arrakis', near: 160, far: 240, rock: true },
  e5_ridge: { planet: 'arrakis', from: 'e5_yard', near: 160, far: 240, rock: true },
  // a village at the edge of the sand, eaten by a worm
  e5_hamlet: { planet: 'arrakis', find: 'fremen_ruins', near: 500, far: 700, rock: true }
})

// The no-ship, suggested with plain blocks: a smooth dark shell on four legs, open below. [dx, dy, dz, block]
Object.assign(OPS_SCENES, {
  e5_ship: (() => {
    const list = []
    for (let x = 0; x < 7; x++) for (let z = 0; z < 7; z++) {
      let d = (x - 3) * (x - 3) + (z - 3) * (z - 3)
      if (d <= 10) list.push([x, 4, z, d > 5 ? 'minecraft:polished_deepslate' : 'minecraft:black_stained_glass'])
    }
    ;[[1, 1], [1, 5], [5, 1], [5, 5]].forEach(l => { for (let y = 1; y < 4; y++) list.push([l[0], y, l[1], 'minecraft:polished_blackstone_wall']) })
    return list
  })()
})

const E5_MATRES = ['harkonnen_overseer@matre', 'harkonnen_trooper@matretrooper']
const E5_FACES = ['fremen_warrior', 'smuggler_trooper@facedancer', 'fremen_warrior', 'smuggler_trooper@facedancer', 'smuggler_trooper@tleilaxu']
const E5_BANDITS = ['brigand', 'brigand_rifleman']
const E5_PRIESTS = ['fremen_rifleman@rakispriest'], E5_FOLK = ['fremen_rifleman'], E5_MEN = ['atreides_trooper@tegveteran'], E5_GUARDS = ['atreides_trooper']

Object.assign(OPS, {
  // The Honored Matres are taking Gammu, where the Sisterhood raises a twelfth Duncan Idaho: go and bring him out,
  // or make ready the place on Rakis where the old soldiers of Teg will land with him
  e5_keep: {
    era: 5, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      gammu: [
        opsStep('tunnels', 'search', 'e5_keep', ['explorer'], 4, { caches: 7, need: 3, spread: 36 }),
        opsStep('pipes', 'use', 'e5_keep', ['builder'], 2, { caches: 4, item: OPS_IRON, label: true, sneak: true, spread: 26 }),
        opsStep('keep', 'clear', 'e5_keep', ['fighter'], 3, { troops: E5_MATRES, guards: 7 }),
        opsStep('friends', 'give', 'e5_field', ['colony', 'builder'], 2, { items: [[OPS_BREAD, 16], [OPS_IRON, 16]] }),
        opsStep('duncan', 'escort', 'e5_field', ['explorer', 'fighter'], 4, { from: 'e5_keep', people: 'atreides_trooper', radius: 18, wounded: 3, friends: 2, ambush: 3, troops: E5_MATRES })
      ],
      refugees: [
        opsStep('tents', 'build', 'e5_camp', ['builder', 'colony'], 3, { block: '_bed', count: 6 }),
        opsStep('crowd', 'calm', 'e5_camp', ['colony'], 3, { item: OPS_BREAD, troops: E5_FOLK, guards: 6 }),
        opsStep('papers', 'search', 'e5_camp', ['explorer'], 3, { caches: 6, need: 3, spread: 30 }),
        opsStep('spies', 'clear', 'e5_camp', ['fighter'], 3, { troops: E5_FACES, guards: 7 }),
        opsStep('supplies', 'carry', 'e5_camp', ['colony', 'fighter'], 3, { from: 'village', loads: 4, ambush: 3, troops: E5_BANDITS })
      ]
    },
    turns: {
      gammu: [
        { when: 'escort', at: 'pipes', step: opsStep('lift', 'go', 'e5_keep', ['explorer'], 1, {}) }
      ],
      refugees: [
        { when: 'camp', at: 'tents', step: opsStep('lamps', 'build', 'e5_camp', ['builder'], 1, { block: 'lantern', count: 8 }) },
        { when: 'stores', at: 'papers', step: opsStep('list', 'go', 'e5_camp', ['explorer'], 2, {}) }
      ]
    }
  },
  // The boy has the body of Duncan and none of his memories: teach him for the life he has, or wake the lives he had
  e5_ghola: {
    era: 5, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      teach: [
        opsStep('targets', 'build', 'e5_yard', ['builder'], 2, { block: '_fence', count: 10 }),
        opsStep('maps', 'search', 'quarter', ['explorer'], 3, { caches: 6, need: 3, spread: 28 }),
        opsStep('bouts', 'clear', 'e5_ridge', ['fighter'], 3, { troops: E5_BANDITS, guards: 8 }),
        opsStep('meals', 'give', 'e5_yard', ['colony'], 2, { items: [[OPS_BREAD, 20], [OPS_WATER, 12]] }),
        opsStep('walk', 'escort', 'e5_ridge', ['explorer', 'fighter'], 3, { from: 'e5_yard', people: 'atreides_trooper', radius: 18, wounded: 3, friends: 2, ambush: 3, troops: E5_BANDITS })
      ],
      wake: [
        opsStep('room', 'build', 'e5_yard', ['builder'], 3, { block: '_wall', count: 12 }),
        opsStep('record', 'search', 'e5_ridge', ['explorer'], 4, { caches: 7, need: 3, spread: 36 }),
        opsStep('sisters', 'calm', 'e5_yard', ['colony'], 3, { item: OPS_WATER, troops: E5_GUARDS, guards: 6 }),
        opsStep('pain', 'hold', 'e5_yard', ['fighter'], 5, { sec: 180, waves: 2, guards: 4, troops: E5_FACES }),
        opsStep('dawn', 'go', 'e5_ridge', ['explorer'], 2, {})
      ]
    },
    turns: {
      teach: [
        { when: 'thin', before: 'walk', step: opsStep('prowlers', 'clear', 'e5_yard', ['fighter'], 2, { troops: E5_FACES, guards: 5 }) }
      ],
      wake: [
        { when: 'e5_keep.gammu', before: 'pain', step: opsStep('pursuit', 'clear', 'e5_ridge', ['fighter'], 3, { troops: E5_MATRES, guards: 5 }) },
        { when: 'e5_keep.refugees', at: 'record', step: opsStep('witness', 'go', 'quarter', ['explorer'], 2, {}) }
      ]
    }
  },
  // A girl speaks to the worms and they obey. Show her to Waff of the Tleilaxu to win his alliance, or hide what she can do
  e5_sheeana: {
    era: 5, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    ways: {
      share: [
        opsStep('terms', 'give', 'temple', ['colony'], 2, { items: [[OPS_SOLARI, 40]] }),
        opsStep('dune', 'go', 'e5_dunes', ['explorer'], 3, {}),
        opsStep('rods', 'use', 'e5_dunes', ['builder', 'explorer'], 2, { caches: 4, item: OPS_COPPER, label: true, spread: 26 }),
        opsStep('guests', 'calm', 'e5_keen', ['colony'], 3, { item: OPS_WATER, troops: ['smuggler_trooper'], guards: 5 }),
        opsStep('dancers', 'clear', 'e5_keen', ['fighter'], 3, { troops: E5_FACES, guards: 8 })
      ],
      keep: [
        opsStep('village', 'search', 'e5_hamlet', ['explorer'], 5, { caches: 7, need: 3, spread: 36 }),
        opsStep('hides', 'build', 'e5_dunes', ['builder'], 2, { block: '_fence', count: 10 }),
        opsStep('watchers', 'clear', 'e5_dunes', ['fighter'], 3, { troops: E5_FACES, guards: 8 }),
        opsStep('sheeana', 'escort', 'sietch', ['explorer', 'fighter'], 4, { from: 'e5_dunes', people: 'fremen_rifleman', radius: 18, wounded: 4, friends: 2, ambush: 3, troops: E5_FACES }),
        opsStep('welcome', 'give', 'sietch', ['colony'], 1, { items: [[OPS_WATER, 16], [OPS_BREAD, 16]] })
      ]
    },
    turns: {
      share: [
        { when: 'charter', at: 'terms', step: null },
        { when: 'e5_priest.expose', at: 'dancers', step: opsStep('last_faces', 'clear', 'e5_keen', ['fighter'], 2, { troops: E5_FACES, guards: 5 }) }
      ],
      keep: [
        { when: 'e5_village.priests', at: 'village', step: opsStep('priests', 'go', 'e5_keen', ['explorer'], 2, {}) },
        { when: 'e5_ghola.wake', at: 'watchers', step: opsStep('sword', 'clear', 'e5_dunes', ['fighter'], 2, { troops: E5_FACES, guards: 5 }) }
      ]
    }
  },
  // Miles Teg wants one of their ships, that no eye and no machine can find, and the Matre who is on board. Or the envoys of the
  // Great Honored Matre are received on Rakis, and a word is given. Settles what the group is to them
  e5_captive: {
    era: 5, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -3 }, pool: {} },
    deeds: { seize: 'matres_refused', treaty: 'matres_treaty' },
    ways: {
      seize: [
        opsStep('veterans', 'give', 'e5_field', ['colony', 'builder'], 3, { items: [[OPS_BREAD, 16], [OPS_IRON, 24]] }),
        opsStep('field', 'search', 'e5_field', ['explorer'], 4, { caches: 7, need: 3, spread: 36 }),
        opsStep('guards', 'clear', 'e5_field', ['fighter'], 3, { troops: E5_MATRES, guards: 8 }),
        opsStep('fuel', 'use', 'e5_field', ['builder'], 2, { caches: 4, item: OPS_COPPER, label: true, spread: 26 }),
        opsStep('ramp', 'hold', 'e5_field', ['fighter'], 5, { sec: 240, waves: 3, guards: 4, troops: E5_MATRES, scene: 'e5_ship' })
      ],
      treaty: [
        opsStep('envoys', 'go', 'e5_keen', ['explorer'], 3, {}),
        opsStep('banners', 'build', 'e5_keen', ['builder'], 2, { block: '_banner', count: 4 }),
        opsStep('gift', 'give', 'e5_keen', ['colony'], 2, { items: [[OPS_SOLARI, 40], [OPS_WATER, 16]] }),
        opsStep('breakers', 'clear', 'e5_ridge', ['fighter'], 3, { troops: E5_FACES, guards: 8 }),
        opsStep('envoy', 'escort', 'e5_ridge', ['explorer', 'fighter', 'colony'], 4, { from: 'e5_keen', people: 'harkonnen_overseer@matre', radius: 18, wounded: 3, friends: 2, ambush: 3, troops: E5_FACES })
      ]
    },
    turns: {
      seize: [
        { when: 'hull', at: 'fuel', step: null },
        { when: 'e5_ghola.wake', at: 'guards', step: opsStep('speed', 'clear', 'e5_field', ['fighter'], 2, { troops: E5_MATRES, guards: 5 }) },
        { when: 'e5_ghola.teach', at: 'field', step: opsStep('way', 'go', 'e5_field', ['explorer'], 2, {}) },
        { when: 'e5_soldiers.willing', at: 'veterans', step: opsStep('old_guard', 'give', 'e5_field', ['colony', 'builder'], 2, { items: [[OPS_IRON, 12]] }) },
        { when: 'e5_soldiers.all', before: 'ramp', step: opsStep('informer', 'clear', 'e5_field', ['fighter'], 2, { troops: ['harkonnen_trooper'], guards: 5 }) }
      ],
      treaty: [
        { when: 'charter', at: 'gift', step: null },
        { when: 'e5_sheeana.share', before: 'envoy', step: opsStep('waff', 'calm', 'e5_ridge', ['colony'], 2, { item: OPS_WATER, troops: ['smuggler_trooper'], guards: 5 }) },
        { when: 'e5_sheeana.keep', at: 'envoys', step: opsStep('questions', 'search', 'e5_keen', ['explorer'], 3, { caches: 6, need: 2, spread: 30 }) }
      ]
    }
  },
  // The fleet is in the sky. Bring away what can be carried, or stay behind the wall of the shields. Settles the fate of Rakis
  e5_council: {
    era: 5, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -3 }, pool: {} },
    deeds: { leave: 'rakis_lost', stand: 'rakis_saved' },
    ways: {
      leave: [
        opsStep('stores', 'carry', 'e5_camp', ['colony', 'fighter'], 4, { from: 'village', loads: 4, ambush: 3, troops: E5_BANDITS }),
        opsStep('lights', 'build', 'e5_yard', ['builder'], 2, { block: 'lantern', count: 10 }),
        opsStep('crowd', 'calm', 'e5_yard', ['colony'], 3, { item: OPS_BREAD, troops: E5_FOLK, guards: 7 }),
        opsStep('letters', 'search', 'quarter', ['explorer'], 3, { caches: 6, need: 3, spread: 28 }),
        opsStep('raid', 'clear', 'e5_ridge', ['fighter'], 3, { troops: E5_MATRES, guards: 8 }),
        opsStep('road', 'go', 'e5_ridge', ['explorer'], 2, {})
      ],
      stand: [
        opsStep('barricade', 'build', 'village', ['builder'], 4, { block: '_wall', count: 16 }),
        opsStep('mines', 'use', 'e5_ridge', ['builder', 'explorer'], 3, { caches: 4, item: OPS_CHARGE, label: true, sneak: true, spread: 26 }),
        opsStep('outposts', 'search', 'e5_ridge', ['explorer'], 3, { caches: 6, need: 3, spread: 34 }),
        opsStep('kitchen', 'give', 'village', ['colony'], 2, { items: [[OPS_BREAD, 24], [OPS_WATER, 16]] }),
        opsStep('probe', 'hold', 'village', ['fighter'], 5, { sec: 240, waves: 3, guards: 4, troops: E5_MATRES })
      ]
    },
    turns: {
      leave: [
        { when: 'charter', at: 'lights', step: opsStep('signal', 'use', 'e5_yard', ['builder'], 1, { caches: 3, item: OPS_WIRE, label: true, spread: 22 }) },
        { when: 'camp', at: 'crowd', step: null },
        { when: 'stores', at: 'letters', step: null },
        { when: 'few', before: 'raid', step: opsStep('trips', 'carry', 'e5_yard', ['colony', 'fighter'], 3, { from: 'e5_camp', loads: 3, ambush: 3, troops: E5_BANDITS }) }
      ],
      stand: [
        { when: 'line', at: 'barricade', step: opsStep('gaps', 'build', 'village', ['builder'], 1, { block: '_wall', count: 6 }) },
        { when: 'shields', at: 'probe', step: opsStep('storm', 'hold', 'village', ['fighter'], 3, { sec: 120, waves: 2, guards: 4, troops: E5_MATRES }) },
        { when: 'refuge', at: 'kitchen', step: opsStep('hands', 'calm', 'village', ['colony'], 2, { item: OPS_BREAD, troops: E5_FOLK, guards: 5 }) },
        { when: 'e5_captive.treaty', at: 'outposts', step: opsStep('promise', 'go', 'e5_ridge', ['explorer'], 2, {}) },
        { when: 'thin', before: 'probe', step: opsStep('breach', 'clear', 'village', ['fighter'], 3, { troops: E5_MATRES, guards: 6 }) }
      ]
    }
  },
  // The end of the book: a worm must leave with the ship while Miles Teg holds every eye on himself
  e5_last: {
    era: 5, house: 'atreides', solari: 260, rep: 9, hunt: true, leaves: true,
    win: { aim: { atreides: 5 }, pool: {} },
    lose: { aim: { atreides: -3 }, pool: {} },
    ways: {
      worm: [
        opsStep('sheeana', 'go', 'e5_dunes', ['explorer'], 3, {}),
        opsStep('cables', 'use', 'e5_dunes', ['builder', 'explorer'], 2, { caches: 4, item: OPS_IRON, label: true, spread: 26 }),
        opsStep('sand', 'search', 'e5_dunes', ['explorer'], 4, { caches: 7, need: 3, spread: 40 }),
        opsStep('landing', 'hold', 'e5_dunes', ['fighter'], 6, { sec: 300, waves: 3, guards: 5, troops: E5_MATRES }),
        opsStep('water', 'give', 'e5_yard', ['colony'], 2, { items: [[OPS_WATER, 24], [OPS_WOOL, 8]] }),
        opsStep('hold', 'go', 'e5_yard', ['explorer'], 2, { scene: 'e5_ship' })
      ],
      whirl: [
        opsStep('lines', 'build', 'e5_ridge', ['builder'], 3, { block: '_wall', count: 12 }),
        opsStep('charges', 'use', 'e5_keen', ['builder', 'explorer'], 3, { caches: 4, item: OPS_CHARGE, label: true, sneak: true, spread: 26 }),
        opsStep('matres', 'clear', 'e5_keen', ['fighter'], 3, { troops: E5_MATRES, guards: 9 }),
        opsStep('wounded', 'escort', 'e5_yard', ['explorer', 'fighter', 'colony'], 4, { from: 'e5_ridge', people: 'atreides_trooper@tegveteran', radius: 18, wounded: 5, friends: 2, ambush: 4, troops: E5_MATRES }),
        opsStep('gate', 'hold', 'e5_yard', ['fighter'], 6, { sec: 300, waves: 3, guards: 5, troops: E5_MATRES, scene: 'e5_ship' }),
        opsStep('names', 'give', 'e5_yard', ['colony'], 1, { items: [[OPS_WATER, 16], [OPS_WOOL, 12]] })
      ]
    },
    turns: {
      worm: [
        { when: 'trout', at: 'sand', step: opsStep('tank', 'go', 'e5_dunes', ['explorer'], 1, {}) },
        { when: 'thin', before: 'landing', step: opsStep('breach', 'clear', 'e5_dunes', ['fighter'], 3, { troops: E5_MATRES, guards: 6 }) },
        { when: 'few', before: 'hold', step: opsStep('trips', 'carry', 'e5_yard', ['colony', 'fighter'], 4, { from: 'e5_camp', loads: 4, ambush: 4, troops: E5_MATRES }) },
        { when: 'e5_sheeana.keep', at: 'sheeana', step: opsStep('girl', 'go', 'sietch', ['explorer'], 2, {}) }
      ],
      whirl: [
        { when: 'veterans', at: 'matres', step: opsStep('old_guard', 'clear', 'e5_keen', ['fighter'], 2, { troops: E5_MATRES, guards: 6 }) },
        { when: 'tanks', at: 'names', step: null },
        { when: 'e5_captive.treaty', before: 'gate', step: opsStep('traitors', 'clear', 'e5_yard', ['fighter'], 3, { troops: E5_MATRES, guards: 5 }) },
        { when: 'few', before: 'gate', step: opsStep('trips', 'carry', 'e5_yard', ['colony', 'fighter'], 4, { from: 'e5_camp', loads: 4, ambush: 4, troops: E5_MATRES }) }
      ]
    }
  },
  // Our own branch, it is in no book: the shields hold, and Rakis is not burnt
  e5_saved: {
    era: 5, house: 'fremen', solari: 260, rep: 9, hunt: true, leaves: true,
    win: { aim: { fremen: 5 }, pool: {} },
    lose: { aim: { fremen: -3 }, pool: {} },
    ways: {
      worms: [
        opsStep('names', 'search', 'sietch', ['explorer'], 4, { caches: 7, need: 3, spread: 30 }),
        opsStep('drums', 'use', 'e5_dunes', ['builder', 'explorer'], 2, { caches: 4, item: OPS_COPPER, label: true, spread: 26 }),
        opsStep('bait', 'clear', 'e5_dunes', ['fighter'], 3, { troops: E5_MATRES, guards: 9 }),
        opsStep('sand', 'hold', 'e5_dunes', ['fighter'], 6, { sec: 300, waves: 3, guards: 5, troops: E5_MATRES }),
        opsStep('thanks', 'give', 'sietch', ['colony'], 2, { items: [[OPS_WATER, 24], [OPS_BREAD, 16]] })
      ],
      doors: [
        opsStep('gates', 'build', 'sietch', ['builder'], 3, { block: 'iron_bars', count: 12 }),
        opsStep('families', 'escort', 'sietch', ['explorer', 'fighter'], 4, { from: 'village', people: 'fremen_rifleman', radius: 18, wounded: 5, friends: 2, ambush: 3, troops: E5_MATRES }),
        opsStep('tunnels', 'search', 'sietch', ['explorer'], 4, { caches: 7, need: 3, spread: 30 }),
        opsStep('siege', 'hold', 'sietch', ['fighter'], 6, { sec: 300, waves: 3, guards: 5, troops: E5_MATRES }),
        opsStep('children', 'give', 'sietch', ['colony'], 1, { items: [[OPS_BREAD, 24], [OPS_WATER, 16]] }),
        opsStep('sky', 'go', 'e5_ridge', ['explorer'], 2, {})
      ]
    },
    turns: {
      worms: [
        { when: 'e5_sheeana.keep', at: 'names', step: opsStep('girl', 'go', 'sietch', ['explorer'], 2, {}) },
        { when: 'e5_sheeana.share', before: 'sand', step: opsStep('dancers', 'clear', 'e5_dunes', ['fighter'], 2, { troops: E5_FACES, guards: 5 }) },
        { when: 'veterans', at: 'bait', step: opsStep('old_guard', 'clear', 'e5_dunes', ['fighter'], 2, { troops: E5_MATRES, guards: 6 }) },
        { when: 'thin', before: 'sand', step: opsStep('breach', 'clear', 'e5_dunes', ['fighter'], 3, { troops: E5_MATRES, guards: 6 }) }
      ],
      doors: [
        { when: 'refuge', at: 'gates', step: opsStep('lamps', 'build', 'sietch', ['builder'], 1, { block: 'lantern', count: 6 }) },
        { when: 'families', at: 'families', step: null },
        { when: 'library', at: 'tunnels', step: opsStep('plans', 'go', 'sietch', ['explorer'], 1, {}) },
        { when: 'thin', before: 'siege', step: opsStep('breach', 'clear', 'e5_ridge', ['fighter'], 3, { troops: E5_MATRES, guards: 6 }) }
      ]
    }
  },
  // A worm has eaten a village that worked too near the sand. The priests claim those who are left
  e5_village: {
    era: 5, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    ways: {
      priests: [
        opsStep('survivors', 'search', 'e5_hamlet', ['explorer'], 5, { caches: 7, need: 3, spread: 36 }),
        opsStep('bandits', 'clear', 'e5_hamlet', ['fighter'], 2, { troops: E5_BANDITS, guards: 7 }),
        opsStep('litters', 'build', 'e5_hamlet', ['builder', 'colony'], 2, { block: '_bed', count: 4 }),
        opsStep('road', 'escort', 'e5_keen', ['explorer', 'fighter'], 4, { from: 'e5_hamlet', people: 'fremen_rifleman', radius: 18, wounded: 5, friends: 2, ambush: 3, troops: E5_BANDITS }),
        opsStep('offering', 'give', 'temple', ['colony'], 1, { items: [[OPS_WATER, 16], [OPS_SOLARI, 20]] })
      ],
      hide: [
        opsStep('tracks', 'use', 'e5_hamlet', ['builder', 'explorer'], 5, { caches: 4, item: OPS_WOOL, label: true, spread: 26 }),
        opsStep('priests', 'calm', 'e5_hamlet', ['colony'], 2, { item: OPS_WATER, troops: E5_PRIESTS, guards: 6 }),
        opsStep('bandits', 'clear', 'e5_hamlet', ['fighter'], 2, { troops: E5_BANDITS, guards: 7 }),
        opsStep('goods', 'carry', 'sietch', ['colony', 'fighter'], 4, { from: 'e5_dunes', loads: 4, ambush: 3, troops: E5_BANDITS }),
        opsStep('lamps', 'build', 'sietch', ['builder'], 1, { block: 'lantern', count: 6 })
      ]
    }
  },
  // No soldier is as fast as an Honored Matre. Teg drills the group: see them coming, or break their rhythm (exodusFoe)
  e5_drill: {
    era: 5, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 2 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      see: [
        opsStep('lamps', 'use', 'e5_ridge', ['builder'], 2, { caches: 4, item: OPS_COPPER, label: true, spread: 26, face: 'atreides_trooper@skywatcher' }),
        opsStep('signs', 'search', 'e5_ridge', ['explorer'], 3, { caches: 7, need: 3, spread: 34 }),
        opsStep('shadows', 'clear', 'e5_ridge', ['fighter'], 2, { troops: E5_FACES, guards: 7 }),
        opsStep('dark', 'hold', 'e5_yard', ['fighter'], 4, { sec: 180, waves: 2, guards: 4, troops: E5_FACES }),
        opsStep('water', 'give', 'e5_yard', ['colony'], 1, { items: [[OPS_WATER, 20]] })
      ],
      pace: [
        opsStep('course', 'build', 'e5_yard', ['builder'], 2, { block: '_fence', count: 10, face: 'atreides_trooper@signaller' }),
        opsStep('run', 'go', 'e5_ridge', ['explorer'], 2, {}),
        opsStep('bouts', 'clear', 'e5_ridge', ['fighter'], 2, { troops: E5_BANDITS, guards: 8 }),
        opsStep('loads', 'carry', 'e5_yard', ['explorer', 'fighter'], 3, { from: 'e5_ridge', loads: 4, ambush: 3, troops: E5_BANDITS }),
        opsStep('meals', 'give', 'e5_yard', ['colony'], 1, { items: [[OPS_BREAD, 20], [OPS_WATER, 12]] })
      ]
    }
  },
  // The men who fought under Teg have grown old on Gammu: call those who wish to come, or call them all
  e5_soldiers: {
    era: 5, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      willing: [
        opsStep('old', 'calm', 'e5_keep', ['colony'], 3, { item: OPS_BREAD, troops: E5_MEN, guards: 6 }),
        opsStep('addresses', 'search', 'e5_keep', ['explorer'], 3, { caches: 6, need: 3, spread: 34 }),
        opsStep('patrol', 'clear', 'e5_keep', ['fighter'], 3, { troops: ['harkonnen_trooper', 'harkonnen_rifleman'], guards: 8 }),
        opsStep('beds', 'build', 'e5_field', ['builder'], 3, { block: '_bed', count: 4 }),
        opsStep('arms', 'give', 'e5_field', ['colony', 'builder'], 1, { items: [[OPS_IRON, 24]] })
      ],
      all: [
        opsStep('banner', 'build', 'e5_keep', ['builder'], 2, { block: '_banner', count: 3 }),
        opsStep('names', 'search', 'e5_keep', ['explorer'], 3, { caches: 6, need: 3, spread: 34 }),
        opsStep('purse', 'give', 'e5_keep', ['colony'], 1, { items: [[OPS_SOLARI, 60]] }),
        opsStep('informers', 'clear', 'e5_keep', ['fighter'], 3, { troops: ['harkonnen_trooper', 'harkonnen_rifleman'], guards: 8 }),
        opsStep('column', 'escort', 'e5_field', ['explorer', 'fighter'], 4, { from: 'e5_keep', people: 'atreides_trooper@tegveteran', radius: 18, wounded: 5, friends: 2, ambush: 4, troops: E5_MATRES })
      ]
    }
  },
  // The High Priest Tuek is dead and a Face Dancer wears his face. It begins to believe that it is Tuek
  e5_priest: {
    era: 5, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    ways: {
      expose: [
        opsStep('habits', 'search', 'temple', ['explorer'], 3, { caches: 6, need: 3, spread: 28 }),
        opsStep('questions', 'calm', 'e5_keen', ['colony'], 2, { item: OPS_WATER, troops: E5_PRIESTS, guards: 6 }),
        opsStep('mirrors', 'use', 'e5_keen', ['builder'], 2, { caches: 4, item: OPS_WIRE, label: true, sneak: true, spread: 26 }),
        opsStep('dancers', 'clear', 'e5_keen', ['fighter'], 2, { troops: E5_FACES, guards: 8 }),
        opsStep('steps', 'hold', 'e5_keen', ['fighter'], 4, { sec: 180, waves: 2, guards: 4, troops: E5_FACES })
      ],
      keep: [
        opsStep('robes', 'give', 'temple', ['colony'], 2, { items: [[OPS_WOOL, 16], [OPS_SOLARI, 20]] }),
        opsStep('lights', 'build', 'e5_keen', ['builder'], 2, { block: 'lantern', count: 8 }),
        opsStep('sermon', 'go', 'e5_keen', ['explorer'], 1, {}),
        opsStep('doubters', 'calm', 'e5_keen', ['colony'], 2, { item: OPS_BREAD, troops: E5_FOLK, guards: 6 }),
        opsStep('masters', 'clear', 'e5_ridge', ['fighter'], 3, { troops: E5_FACES, guards: 8 })
      ]
    }
  }
})

CHAPTERS.push({
  id: 'c7', era: 5, parts: ['e5_keep', 'e5_ghola', 'e5_sheeana', 'e5_captive', 'e5_council'],
  voices: {
    e5_keep: { tunnels: 'e5_lucilla', keep: 'e5_lucilla', duncan: 'e5_duncan', friends: 'e5_teg', crowd: 'e5_teg', spies: 'e5_odrade' },
    e5_ghola: { targets: 'e5_teg', bouts: 'e5_duncan', walk: 'e5_duncan', sisters: 'e5_lucilla', pain: 'e5_teg', dawn: 'e5_duncan', pursuit: 'e5_teg', prowlers: 'e5_teg' },
    e5_sheeana: { terms: 'e5_waff', dune: 'e5_sheeana', guests: 'e5_waff', dancers: 'e5_odrade', village: 'e5_sheeana', watchers: 'e5_odrade', sheeana: 'e5_sheeana', sword: 'e5_duncan' },
    e5_captive: { veterans: 'e5_teg', guards: 'e5_teg', ramp: 'e5_murbella', envoys: 'e5_murbella', gift: 'e5_odrade', breakers: 'e5_waff', envoy: 'e5_murbella', speed: 'e5_duncan', informer: 'e5_teg' },
    e5_council: { crowd: 'e5_sheeana', letters: 'e5_odrade', raid: 'e5_teg', road: 'e5_odrade', barricade: 'e5_teg', mines: 'e5_duncan', probe: 'e5_teg', trips: 'e5_odrade', breach: 'e5_duncan', promise: 'e5_murbella' }
  }
}, {
  id: 'c7lost', era: 5, after: 'c7', need: ['rakis', 'lost'], parts: ['e5_last'],
  voices: { e5_last: { sheeana: 'e5_sheeana', landing: 'e5_teg', hold: 'e5_odrade', lines: 'e5_teg', matres: 'e5_teg', gate: 'e5_teg', names: 'e5_duncan', traitors: 'e5_murbella', trips: 'e5_odrade', girl: 'e5_sheeana' } }
}, {
  id: 'c7saved', era: 5, after: 'c7', need: ['rakis', 'saved'], parts: ['e5_saved'],
  voices: { e5_saved: { names: 'e5_sheeana', bait: 'e5_duncan', sand: 'e5_sheeana', thanks: 'e5_sheeana', gates: 'e5_teg', siege: 'e5_teg', sky: 'e5_odrade', girl: 'e5_sheeana', breach: 'e5_duncan' } }
}, {
  id: 'd9', era: 5, free: true, parts: ['e5_village', 'e5_drill', 'e5_soldiers', 'e5_priest'],
  voices: {
    e5_village: { survivors: 'e5_sheeana', road: 'e5_tuek', priests: 'e5_tuek', goods: 'e5_sheeana' },
    e5_drill: { signs: 'e5_teg', dark: 'e5_teg', run: 'e5_duncan', bouts: 'e5_teg' },
    e5_soldiers: { old: 'e5_teg', patrol: 'e5_teg', purse: 'e5_teg', column: 'e5_teg' },
    e5_priest: { habits: 'e5_odrade', steps: 'e5_odrade', robes: 'e5_tuek', sermon: 'e5_tuek', masters: 'e5_waff' }
  }
})
