// The long road of the Zensunni (five memories), a memory of Salusa and the worm pens of Shuloch (chapters d5x, d5xs,
// d5xw, docs/LIVING_STORY.md 6.17). Only data, on the steps of the other stories. The wiki names the stages of the
// wandering; what happens in each is made up, and other worlds of the pack stand for those it does not have.
// The switch, the Water of Life and what one memory leaves to the next: dune_d5x.js.
Object.assign(OPS_PLACES, {
  d5x_fields: { planet: 'caladan', from: 'hamlet', near: 140, far: 220 },
  d5x_river: { planet: 'caladan', from: 'd5x_fields', near: 160, far: 240 },
  d5x_lines: { planet: 'salusa', from: 'parade', near: 150, far: 230 },
  d5x_gate: { planet: 'salusa', from: 'd5x_lines', near: 130, far: 200 },
  d5x_dark: { planet: 'giedi', from: 'e5_keep', near: 260, far: 340 },
  d5x_berth: { planet: 'giedi', from: 'd5x_dark', near: 150, far: 220 },
  d5x_erg: { planet: 'arrakis', from: 'sietch', near: 300, far: 420 },
  d5x_well: { planet: 'arrakis', from: 'd5x_erg', near: 180, far: 260, rock: true },
  d5x_first: { planet: 'arrakis', from: 'sietch', near: 260, far: 340, rock: true },
  d5x_zimia: { planet: 'salusa', from: 'prison', near: 160, far: 240 },
  d5x_shelter: { planet: 'salusa', from: 'd5x_zimia', near: 130, far: 200 },
  d5x_pens: { planet: 'arrakis', from: 'n3_shuloch', near: 150, far: 220 },
  d5x_deep: { planet: 'arrakis', from: 'd5x_pens', near: 200, far: 280 }
})

Object.assign(OPS, {
  // ---------- the long road: told after the Water of Life ----------
  // Poritrin, the home of the songs: the raiders come for the people at harvest
  d5x_flight: {
    era: 1, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -1 }, pool: {} },
    ways: {
      night: [
        opsStep('boats', 'search', 'd5x_fields', ['explorer'], 4, { caches: 6, need: 3, spread: 28 }),
        opsStep('moorings', 'use', 'd5x_fields', ['builder', 'colony'], 3, { caches: 3, item: OPS_IRON, label: true, sneak: true, spread: 22 }),
        opsStep('families', 'escort', 'd5x_river', ['explorer', 'fighter', 'colony'], 6, { from: 'd5x_fields', people: 'fremen_rifleman', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: ['smuggler_trooper'] }),
        opsStep('raft', 'build', 'd5x_river', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('water', 'give', 'd5x_river', ['colony'], 3, { items: [[OPS_WATER, 12], [OPS_BREAD, 10]] })
      ],
      stand: [
        opsStep('field', 'hold', 'd5x_fields', ['fighter'], 6, { sec: 300, waves: 2, guards: 4, troops: ['smuggler_trooper'] }),
        opsStep('goods', 'carry', 'd5x_river', ['colony', 'explorer', 'fighter'], 5, { from: 'd5x_fields', loads: 2, ambush: 3, troops: ['smuggler_trooper'] }),
        opsStep('frightened', 'calm', 'd5x_river', ['colony'], 3, { item: OPS_WATER, troops: ['fremen_rifleman'], guards: 5 }),
        opsStep('families', 'escort', 'd5x_river', ['explorer', 'fighter'], 6, { from: 'd5x_fields', people: 'fremen_rifleman', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: ['smuggler_trooper'] }),
        opsStep('raft', 'build', 'd5x_river', ['builder'], 3, { block: '_slab', count: 14 })
      ]
    }
  },
  // Salusa Secundus: Fremen tradition counts nine generations in slavery there
  d5x_chains: {
    era: 1, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -1 }, pool: {} },
    ways: {
      rise: [
        opsStep('overseers', 'spy', 'd5x_lines', ['explorer', 'fighter'], 4, { ambush: 3, troops: M3_THIEVES }),
        opsStep('irons', 'use', 'd5x_lines', ['builder', 'colony'], 3, { caches: 4, item: OPS_IRON, label: true, sneak: false, spread: 22 }),
        opsStep('gatefight', 'hold', 'd5x_gate', ['fighter'], 6, { sec: 300, waves: 2, guards: 4, troops: M3_THIEVES }),
        opsStep('column', 'escort', 'd5x_gate', ['explorer', 'fighter', 'colony'], 6, { from: 'd5x_lines', people: 'fremen_rifleman', radius: 20, wounded: 5, friends: 1, ambush: 3, troops: M3_THIEVES }),
        opsStep('wall', 'build', 'd5x_gate', ['builder'], 3, { block: '_wall', count: 14 })
      ],
      wait: [
        opsStep('rations', 'share', 'd5x_lines', ['colony'], 4, { people: 'fremen_rifleman' }),
        opsStep('quarrel', 'judge', 'd5x_lines', ['explorer', 'colony'], 5, { spread: 26, ambush: 3, troops: ['fremen_rifleman', 'fremen_warrior'] }),
        opsStep('sign', 'tail', 'd5x_gate', ['explorer'], 6, { from: 'd5x_lines', people: 'fremen_warrior', ambush: 3, troops: M3_THIEVES }),
        opsStep('word', 'relay', 'd5x_gate', ['builder', 'explorer'], 5, { from: 'd5x_lines', ambush: 3, troops: M3_THIEVES }),
        opsStep('night', 'clear', 'd5x_gate', ['fighter'], 3, { troops: M3_THIEVES, guards: 6 }),
        opsStep('water', 'carry', 'd5x_gate', ['colony', 'explorer', 'fighter'], 4, { from: 'd5x_lines', loads: 2, ambush: 3, troops: M3_THIEVES }),
        opsStep('wall', 'build', 'd5x_gate', ['builder'], 3, { block: '_wall', count: 14 })
      ]
    },
    turns: {
      rise: [
        { when: 'spy.guards', at: 'gatefight', step: opsStep('gatefight', 'hold', 'd5x_gate', ['fighter'], 4, { sec: 180, waves: 1, guards: 3, troops: M3_THIEVES }) },
        { when: 'spy.road', at: 'column', step: opsStep('column', 'escort', 'd5x_gate', ['explorer', 'fighter', 'colony'], 4, { from: 'd5x_lines', people: 'fremen_rifleman', radius: 24, wounded: 3, friends: 1, ambush: 2, troops: M3_THIEVES }) },
        { when: 'spy.stores', at: 'wall', step: opsStep('wall', 'build', 'd5x_gate', ['builder'], 2, { block: '_wall', count: 6 }) },
        { when: 'd5x.flight.stand', at: 'irons', step: opsStep('irons', 'use', 'd5x_lines', ['builder', 'colony'], 2, { caches: 3, item: OPS_IRON, label: true, sneak: false, spread: 16 }) }
      ],
      wait: [
        { when: 'share.bearers', at: 'water', step: opsStep('water', 'carry', 'd5x_gate', ['colony', 'explorer', 'fighter'], 3, { from: 'd5x_lines', loads: 1, ambush: 3, troops: M3_THIEVES }) },
        { when: 'share.smiths', at: 'wall', step: opsStep('wall', 'build', 'd5x_gate', ['builder'], 2, { block: '_wall', count: 6 }) },
        { when: 'share.scouts', at: 'night', step: opsStep('night', 'clear', 'd5x_gate', ['fighter'], 2, { troops: M3_THIEVES, guards: 4 }) },
        { when: 'd5x.flight.night', at: 'sign', step: opsStep('sign', 'tail', 'd5x_gate', ['explorer'], 4, { from: 'd5x_lines', people: 'fremen_warrior', ambush: 2, troops: M3_THIEVES }) }
      ]
    }
  },
  // Bela Tegeuse, the third stop in the accounts (the dark ground of Giedi Prime stands for it)
  d5x_crossing: {
    era: 1, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -1 }, pool: {} },
    ways: {
      passage: [
        opsStep('price', 'terms', 'd5x_dark', ['colony'], 5, { people: 'smuggler_trooper' }),
        opsStep('cargo', 'carry', 'd5x_berth', ['colony', 'explorer', 'fighter'], 5, { from: 'd5x_dark', loads: 2, ambush: 3, troops: M3_THIEVES }),
        opsStep('beacons', 'cross', 'd5x_berth', ['explorer', 'fighter'], 5, { from: 'd5x_dark', ambush: 3, troops: M3_THIEVES, limit: 9 }),
        opsStep('berth', 'build', 'd5x_berth', ['builder'], 3, { block: '_stairs', count: 10 }),
        opsStep('water', 'give', 'd5x_berth', ['colony'], 3, { items: [[OPS_WATER, 16]] })
      ],
      stow: [
        opsStep('captain', 'tail', 'd5x_dark', ['explorer'], 6, { from: 'd5x_berth', people: 'smuggler_trooper', ambush: 3, troops: M3_THIEVES }),
        opsStep('dockers', 'clear', 'd5x_berth', ['fighter'], 3, { troops: M3_THIEVES, guards: 6 }),
        opsStep('keys', 'search', 'd5x_berth', ['explorer', 'colony'], 4, { caches: 6, need: 3, spread: 28 }),
        opsStep('aboard', 'escort', 'd5x_berth', ['explorer', 'fighter', 'colony'], 6, { from: 'd5x_dark', people: 'fremen_rifleman', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: M3_THIEVES }),
        opsStep('berth', 'build', 'd5x_berth', ['builder'], 3, { block: '_wall', count: 12 })
      ]
    },
    turns: {
      passage: [
        { when: 'd5x.chains.wait', at: 'water', step: opsStep('water', 'give', 'd5x_berth', ['colony'], 2, { items: [[OPS_WATER, 8]] }) },
        { when: 'd5x.chains.rise', before: 'berth', step: opsStep('hunters', 'clear', 'd5x_berth', ['fighter'], 3, { troops: M3_THIEVES, guards: 5 }) }
      ],
      stow: [
        { when: 'd5x.chains.rise', at: 'dockers', step: opsStep('dockers', 'clear', 'd5x_berth', ['fighter'], 2, { troops: M3_THIEVES, guards: 3 }) }
      ]
    }
  },
  // The last ship lands far from water
  d5x_thirst: {
    era: 1, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -1 }, pool: {} },
    ways: {
      dig: [
        opsStep('wreck', 'search', 'd5x_erg', ['explorer', 'colony'], 4, { caches: 7, need: 3, spread: 30 }),
        opsStep('drum', 'sound', 'd5x_well', ['explorer'], 4, { spread: 46, ambush: 3, troops: M3_THIEVES }),
        opsStep('cistern', 'build', 'd5x_well', ['builder'], 4, { block: '_slab', count: 18 }),
        opsStep('prowlers', 'lure', 'd5x_well', ['fighter'], 4, { troops: M3_THIEVES, guards: 5 }),
        opsStep('water', 'give', 'd5x_well', ['colony'], 3, { items: [[OPS_WATER, 20]] })
      ],
      walk: [
        opsStep('marks', 'relay', 'd5x_erg', ['builder', 'explorer'], 5, { from: 'sietch', ambush: 3, troops: M3_THIEVES }),
        opsStep('shade', 'cross', 'd5x_well', ['explorer', 'fighter'], 5, { from: 'd5x_erg', ambush: 3, troops: M3_THIEVES, limit: 9 }),
        opsStep('stragglers', 'escort', 'd5x_well', ['explorer', 'fighter', 'colony'], 6, { from: 'd5x_erg', people: 'fremen_rifleman', radius: 20, wounded: 5, friends: 1, ambush: 3, troops: M3_THIEVES }),
        opsStep('despair', 'calm', 'd5x_well', ['colony'], 3, { item: OPS_WATER, troops: ['fremen_rifleman'], guards: 5 })
      ]
    },
    turns: {
      dig: [
        { when: 'd5x.crossing.passage', at: 'water', step: opsStep('water', 'give', 'd5x_well', ['colony'], 2, { items: [[OPS_WATER, 12]] }) }
      ],
      walk: [
        { when: 'd5x.crossing.stow', at: 'stragglers', step: opsStep('stragglers', 'escort', 'd5x_well', ['explorer', 'fighter', 'colony'], 4, { from: 'd5x_erg', people: 'fremen_rifleman', radius: 24, wounded: 3, friends: 1, ambush: 2, troops: M3_THIEVES }) }
      ]
    }
  },
  // The first sietch: the wandering ends
  d5x_sietch: {
    era: 1, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -1 }, pool: {} },
    ways: {
      cave: [
        opsStep('echo', 'sound', 'd5x_first', ['explorer'], 4, { spread: 46, ambush: 3, troops: N1_CASTOUT }),
        opsStep('beasts', 'lure', 'd5x_first', ['fighter'], 5, { troops: M3_THIEVES, guards: 5 }),
        opsStep('rooms', 'clear', 'd5x_first', ['fighter', 'explorer'], 3, { troops: M3_THIEVES, guards: 6 }),
        opsStep('seal', 'build', 'd5x_first', ['builder'], 4, { block: '_wall', count: 18 }),
        opsStep('meal', 'give', 'd5x_first', ['colony'], 3, { items: [[OPS_WATER, 12], [OPS_BREAD, 12]] })
      ],
      neighbours: [
        opsStep('watchers', 'spy', 'd5x_first', ['explorer', 'fighter'], 4, { ambush: 3, troops: N1_CASTOUT }),
        opsStep('kin', 'escort', 'd5x_first', ['explorer', 'colony'], 6, { from: 'd5x_well', people: 'fremen_rifleman', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: N1_CASTOUT }),
        opsStep('claim', 'hold', 'd5x_first', ['fighter'], 6, { sec: 300, waves: 2, guards: 4, troops: N1_CASTOUT }),
        opsStep('seal', 'build', 'd5x_first', ['builder'], 4, { block: '_slab', count: 16 }),
        opsStep('meal', 'give', 'd5x_first', ['colony'], 3, { items: [[OPS_WATER, 14], [OPS_BREAD, 8]] })
      ]
    },
    turns: {
      cave: [
        { when: 'd5x.thirst.dig', at: 'seal', step: opsStep('seal', 'build', 'd5x_first', ['builder'], 2, { block: '_wall', count: 10 }) }
      ],
      neighbours: [
        { when: 'spy.guards', at: 'claim', step: opsStep('claim', 'hold', 'd5x_first', ['fighter'], 4, { sec: 180, waves: 1, guards: 3, troops: N1_CASTOUT }) },
        { when: 'spy.road', at: 'kin', step: opsStep('kin', 'escort', 'd5x_first', ['explorer', 'colony'], 4, { from: 'd5x_well', people: 'fremen_rifleman', radius: 24, wounded: 3, friends: 1, ambush: 2, troops: N1_CASTOUT }) },
        { when: 'spy.stores', at: 'seal', step: opsStep('seal', 'build', 'd5x_first', ['builder'], 2, { block: '_slab', count: 8 }) },
        { when: 'd5x.thirst.walk', at: 'meal', step: opsStep('meal', 'give', 'd5x_first', ['colony'], 2, { items: [[OPS_WATER, 8], [OPS_BREAD, 6]] }) }
      ]
    }
  },
  // ---------- era 2: a memory of Salusa Secundus. The thinking machines are heard and never seen ----------
  d5x_salusa: {
    era: 2, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -1 }, pool: {} },
    ways: {
      towers: [
        opsStep('towers', 'relay', 'd5x_zimia', ['builder', 'explorer'], 6, { from: 'd5x_shelter', ambush: 3, troops: M3_THIEVES }),
        opsStep('crowd', 'escort', 'd5x_shelter', ['explorer', 'fighter', 'colony'], 6, { from: 'd5x_zimia', people: 'fremen_rifleman', radius: 20, wounded: 5, friends: 1, ambush: 3, troops: M3_THIEVES }),
        opsStep('roof', 'build', 'd5x_shelter', ['builder'], 3, { block: '_slab', count: 16 }),
        opsStep('water', 'give', 'd5x_shelter', ['colony'], 3, { items: [[OPS_WATER, 14]] })
      ],
      streets: [
        opsStep('square', 'hold', 'd5x_zimia', ['fighter'], 6, { sec: 300, waves: 2, guards: 4, troops: M3_THIEVES }),
        opsStep('wounded', 'carry', 'd5x_shelter', ['colony', 'explorer', 'fighter'], 5, { from: 'd5x_zimia', loads: 2, ambush: 3, troops: M3_THIEVES }),
        opsStep('looters', 'clear', 'd5x_shelter', ['fighter'], 3, { troops: M3_THIEVES, guards: 7 }),
        opsStep('panic', 'calm', 'd5x_shelter', ['colony', 'builder'], 3, { item: OPS_WATER, troops: ['fremen_rifleman'], guards: 5 })
      ]
    },
    turns: {
      towers: [
        { when: 'd5x.chains.rise', at: 'crowd', step: opsStep('crowd', 'escort', 'd5x_shelter', ['explorer', 'fighter', 'colony'], 4, { from: 'd5x_zimia', people: 'fremen_rifleman', radius: 24, wounded: 3, friends: 1, ambush: 2, troops: M3_THIEVES }) }
      ],
      streets: [
        { when: 'd5x.chains.wait', at: 'panic', step: opsStep('panic', 'calm', 'd5x_shelter', ['colony', 'builder'], 2, { item: OPS_WATER, troops: ['fremen_rifleman'], guards: 3 }) }
      ]
    }
  },
  // ---------- era 3: the worm pens of the Cast Out, after the village of Shuloch ----------
  d5x_pens: {
    era: 3, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    ways: {
      open: [
        opsStep('keepers', 'spy', 'd5x_pens', ['explorer', 'fighter'], 4, { ambush: 3, troops: N1_CASTOUT }),
        opsStep('sluices', 'use', 'd5x_pens', ['builder', 'colony'], 3, { caches: 4, item: OPS_COPPER, label: true, sneak: true, spread: 24 }),
        opsStep('drumout', 'lure', 'd5x_pens', ['fighter'], 5, { troops: N1_CASTOUT, guards: 6 }),
        opsStep('deep', 'cross', 'd5x_deep', ['explorer', 'fighter'], 5, { from: 'd5x_pens', ambush: 3, troops: N1_CASTOUT, limit: 9 }),
        opsStep('village', 'build', 'd5x_pens', ['builder'], 3, { block: '_wall', count: 16 })
      ],
      farm: [
        opsStep('buyers', 'terms', 'd5x_pens', ['colony'], 5, { people: 'smuggler_trooper' }),
        opsStep('payer', 'tail', 'd5x_deep', ['explorer'], 6, { from: 'd5x_pens', people: 'smuggler_trooper', ambush: 3, troops: M3_THIEVES }),
        opsStep('ledger', 'search', 'd5x_deep', ['explorer', 'colony'], 4, { caches: 6, need: 3, spread: 28 }),
        opsStep('prisoners', 'clear', 'd5x_deep', ['fighter'], 3, { troops: M3_THIEVES, guards: 6 }),
        opsStep('ditch', 'build', 'd5x_pens', ['builder'], 4, { block: '_stairs', count: 14 }),
        opsStep('water', 'give', 'd5x_pens', ['colony'], 3, { items: [[OPS_WATER, 16]] })
      ]
    },
    turns: {
      open: [
        { when: 'spy.guards', at: 'drumout', step: opsStep('drumout', 'lure', 'd5x_pens', ['fighter'], 3, { troops: N1_CASTOUT, guards: 3 }) },
        { when: 'spy.road', at: 'deep', step: opsStep('deep', 'cross', 'd5x_deep', ['explorer', 'fighter'], 3, { from: 'd5x_pens', ambush: 2, troops: N1_CASTOUT, limit: 9 }) },
        { when: 'spy.stores', at: 'village', step: opsStep('village', 'build', 'd5x_pens', ['builder'], 2, { block: '_wall', count: 7 }) },
        { when: 'd5x.n3.word', at: 'sluices', step: opsStep('sluices', 'use', 'd5x_pens', ['builder', 'colony'], 2, { caches: 3, item: OPS_COPPER, label: true, sneak: false, spread: 16 }) }
      ],
      farm: [
        { when: 'd5x.n3.lights', at: 'prisoners', step: opsStep('prisoners', 'clear', 'd5x_deep', ['fighter'], 4, { troops: M3_THIEVES, guards: 8 }) },
        { when: 'd5x.n3.word', at: 'ditch', step: opsStep('ditch', 'build', 'd5x_pens', ['builder'], 2, { block: '_stairs', count: 8 }) }
      ]
    }
  }
})

CHAPTERS.push(
  { id: 'd5x', era: 1, free: false, parts: ['d5x_flight', 'd5x_chains', 'd5x_crossing', 'd5x_thirst', 'd5x_sietch'], voices: {
    d5x_flight: { boats: 'd5x_teller', field: 'd5x_teller', families: 'd5x_teller' },
    d5x_chains: { overseers: 'd5x_teller', rations: 'd5x_teller', column: 'd5x_teller' },
    d5x_crossing: { price: 'd5x_teller', captain: 'd5x_teller', berth: 'd5x_teller' },
    d5x_thirst: { wreck: 'd5x_teller', marks: 'd5x_teller' },
    d5x_sietch: { echo: 'd5x_teller', watchers: 'd5x_teller', meal: 'd5x_teller' }
  } },
  { id: 'd5xs', era: 2, free: true, parts: ['d5x_salusa'], voices: { d5x_salusa: { towers: 'd5x_teller', square: 'd5x_teller' } } },
  { id: 'd5xw', era: 3, free: true, parts: ['d5x_pens'], voices: { d5x_pens: { keepers: 'd5x_muriz', buyers: 'd5x_muriz', village: 'd5x_muriz', water: 'd5x_muriz' } } }
)
