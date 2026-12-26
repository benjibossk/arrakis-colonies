// Nine free missions of eras 1 to 3 (chapters m1 to m3, docs/LIVING_STORY.md 6.9): moments of the books no other mission plays.
// Only data. They use the four later kinds of step (dune_story_m0.js). What the later novels tell is given as a memory.
Object.assign(OPS_PLACES, {
  m1_sink: { planet: 'arrakis', from: 'sietch', near: 200, far: 280, rock: true },
  m1_hollow: { planet: 'arrakis', from: 'sietch', near: 160, far: 240, rock: true },
  m1_gully: { planet: 'arrakis', from: 'band', near: 180, far: 260, rock: true },
  m1_burrow: { planet: 'arrakis', from: 'm1_gully', near: 160, far: 240, rock: true },
  // where the desert keeps what was hidden in it
  m2_dune: { planet: 'arrakis', from: 'quarter', near: 200, far: 300 },
  m2_hearth: { planet: 'arrakis', from: 'keep', near: 140, far: 220, rock: true },
  m2_gate: { planet: 'arrakis', from: 'temple', near: 180, far: 260, rock: true },
  m3_pass: { planet: 'arrakis', from: 'e3_south', near: 180, far: 260, rock: true }
})
const M3_BRAVOS = ['harkonnen_trooper', 'harkonnen_rifleman'], M3_THIEVES = ['brigand', 'brigand_rifleman'], M3_TRIBE = ['fremen_warrior', 'fremen_rifleman']

Object.assign(OPS, {
  // ---------- era 1 ----------
  // A memory of the first planetologist: three youths against six bravos, then a sietch that debates his death
  m1_windsack: {
    era: 1, house: 'fremen', solari: 200, rep: 7, hunt: true,
    win: { aim: { fremen: 4, harkonnen: -3 }, pool: {} },
    lose: { aim: { harkonnen: 2 }, pool: {} },
    ways: {
      fight: [
        opsStep('tracks', 'trail', 'm1_sink', ['explorer'], 6, { from: 'sietch', signs: 4, ambush: 3, troops: M3_BRAVOS }),
        opsStep('bravos', 'clear', 'm1_sink', ['fighter'], 3, { troops: ['harkonnen_trooper'], guards: 6 }),
        opsStep('youths', 'escort', 'sietch', ['explorer', 'fighter'], 5, { from: 'm1_sink', people: 'fremen_warrior', radius: 20, wounded: 3, friends: 1, ambush: 3, troops: M3_BRAVOS }),
        opsStep('tools', 'give', 'sietch', ['colony', 'builder'], 5, { items: [[OPS_IRON, 12], [OPS_COPPER, 12]] }),
        opsStep('council', 'calm', 'sietch', ['colony'], 3, { item: OPS_WATER, troops: M3_TRIBE, guards: 6 })
      ],
      prove: [
        opsStep('water', 'drive', 'm1_sink', ['explorer'], 5, { from: 'sietch', ambush: 3, troops: M3_BRAVOS }),
        opsStep('basins', 'build', 'm1_sink', ['builder'], 4, { block: 'cauldron', count: 6 }),
        opsStep('grass', 'give', 'm1_sink', ['colony'], 4, { items: [['minecraft:wheat_seeds', 24], ['minecraft:bone_meal', 16]] }),
        opsStep('basins_held', 'guard', 'm1_sink', ['fighter', 'builder'], 5, { block: 'cauldron', count: 6, sec: 240, waves: 2, guards: 4, troops: M3_BRAVOS }),
        opsStep('council', 'calm', 'sietch', ['colony'], 3, { item: OPS_WATER, troops: M3_TRIBE, guards: 6 })
      ]
    }
  },
  // The first hidden garden: its glass is taken from the Empire's stations, or its water is asked of the tribe
  m1_garden: {
    era: 1, house: 'fremen', solari: 200, rep: 7, hunt: true,
    win: { aim: { fremen: 4 }, pool: { fremen: 1 } },
    lose: { aim: { fremen: -1 }, pool: {} },
    ways: {
      take: [
        opsStep('stores', 'search', 'station_a', ['explorer'], 5, { caches: 7, need: 3, spread: 30 }),
        opsStep('haul', 'carry', 'refuge', ['colony', 'fighter'], 7, { from: 'station_a', loads: 3, ambush: 3, troops: M3_BRAVOS }),
        opsStep('panes', 'build', 'refuge', ['builder'], 4, { block: 'glass', count: 12 }),
        opsStep('panes_held', 'guard', 'refuge', ['fighter', 'builder'], 5, { block: 'glass', count: 12, sec: 240, waves: 2, guards: 4, troops: M3_BRAVOS })
      ],
      ask: [
        opsStep('share', 'give', 'sietch', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WOOL, 12]] }),
        opsStep('thief', 'trail', 'm1_hollow', ['explorer'], 6, { from: 'sietch', signs: 4, ambush: 3, troops: M3_THIEVES }),
        opsStep('buyers', 'clear', 'm1_hollow', ['fighter'], 3, { troops: M3_THIEVES, guards: 6 }),
        opsStep('jars', 'drive', 'm1_hollow', ['explorer', 'builder'], 5, { from: 'sietch', ambush: 3, troops: M3_THIEVES }),
        opsStep('pools', 'build', 'm1_hollow', ['builder'], 3, { block: '_slab', count: 14 })
      ]
    }
  },
  // Among the smugglers of Gurney, some men stand too straight: the Emperor's soldiers under borrowed clothes
  m1_spies: {
    era: 1, house: 'atreides', solari: 220, rep: 7, hunt: true,
    win: { aim: { atreides: 4, corrino: -4 }, pool: {} },
    lose: { aim: { corrino: 2 }, pool: {} },
    ways: {
      table: [
        opsStep('round', 'give', 'band', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 12]] }),
        opsStep('faces', 'judge', 'band', ['explorer'], 5, { spread: 28, ambush: 3, troops: ['smuggler_trooper', 'sardaukar'] }),
        opsStep('comrades', 'clear', 'band', ['fighter'], 3, { troops: ['sardaukar'], guards: 5 }),
        opsStep('cargo', 'drive', 'm1_gully', ['explorer', 'fighter'], 5, { from: 'band', ambush: 3, troops: ['sardaukar'] }),
        opsStep('cache', 'build', 'm1_gully', ['builder'], 3, { block: 'chest', count: 6 })
      ],
      bait: [
        opsStep('papers', 'search', 'band', ['explorer'], 5, { caches: 7, need: 3, spread: 30 }),
        opsStep('crates', 'carry', 'm1_gully', ['colony'], 6, { from: 'band', loads: 3, ambush: 3, troops: M3_THIEVES }),
        opsStep('bars', 'build', 'm1_gully', ['builder'], 3, { block: 'iron_bars', count: 12 }),
        opsStep('bait', 'hold', 'm1_gully', ['fighter'], 5, { sec: 240, waves: 2, guards: 4, troops: ['sardaukar'] }),
        opsStep('runaway', 'trail', 'm1_burrow', ['explorer', 'fighter'], 6, { from: 'm1_gully', signs: 3, ambush: 3, troops: ['sardaukar'] })
      ]
    }
  },
  // ---------- era 2 ----------
  // The daughter of Otheym came home, and the dogs of the street no longer know her
  m2_lichna: {
    era: 2, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    ways: {
      mask: [
        opsStep('meal', 'give', 'quarter', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 12]] }),
        opsStep('guests', 'judge', 'quarter', ['explorer', 'colony'], 5, { spread: 28, ambush: 3, troops: ['fremen_warrior', 'brigand'] }),
        opsStep('bones', 'trail', 'm2_dune', ['explorer'], 7, { from: 'quarter', signs: 5, ambush: 3, troops: M3_THIEVES }),
        opsStep('watchers', 'clear', 'm2_dune', ['fighter'], 3, { troops: M3_THIEVES, guards: 7 }),
        opsStep('cairn', 'build', 'm2_dune', ['builder'], 3, { block: '_wall', count: 12 })
      ],
      father: [
        opsStep('street', 'calm', 'quarter', ['colony'], 3, { item: OPS_WATER, troops: M3_TRIBE, guards: 6 }),
        opsStep('family', 'escort', 'pickup', ['explorer', 'fighter'], 6, { from: 'quarter', people: 'fremen_warrior', radius: 20, wounded: 3, friends: 2, ambush: 3, troops: M3_THIEVES }),
        opsStep('fence', 'build', 'pickup', ['builder'], 4, { block: '_fence', count: 16 }),
        opsStep('fence_held', 'guard', 'pickup', ['fighter', 'builder'], 5, { block: '_fence', count: 16, sec: 240, waves: 2, guards: 5, troops: M3_THIEVES }),
        opsStep('mourning', 'give', 'pickup', ['colony'], 3, { items: [[OPS_WATER, 16]] })
      ]
    }
  },
  // Something in the food of Chani keeps the Emperor without an heir. Find the hand, or give her a kitchen of her own
  m2_kitchen: {
    era: 2, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 4 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      hand: [
        opsStep('larder', 'search', 'keep', ['explorer'], 5, { caches: 7, need: 3, spread: 30 }),
        opsStep('staff', 'judge', 'keep', ['explorer', 'colony'], 5, { spread: 26, ambush: 3, troops: ['atreides_trooper', 'brigand'] }),
        opsStep('servants', 'calm', 'keep', ['colony'], 3, { item: OPS_BREAD, troops: ['atreides_trooper'], guards: 6 }),
        opsStep('plates', 'carry', 'm2_hearth', ['builder', 'colony'], 6, { from: 'keep', loads: 3, ambush: 3, troops: M3_THIEVES }),
        opsStep('paid', 'clear', 'm2_hearth', ['fighter'], 3, { troops: M3_THIEVES, guards: 7 })
      ],
      apart: [
        opsStep('walls', 'build', 'm2_hearth', ['builder'], 4, { block: '_wall', count: 16 }),
        opsStep('pantry', 'give', 'm2_hearth', ['colony'], 5, { items: [[OPS_BREAD, 16], [OPS_WATER, 16]] }),
        opsStep('well', 'drive', 'm2_hearth', ['explorer'], 5, { from: 'keep', ambush: 3, troops: M3_THIEVES }),
        opsStep('cooks', 'escort', 'm2_hearth', ['explorer', 'fighter'], 5, { from: 'keep', people: 'fremen_warrior', radius: 20, wounded: 3, friends: 1, ambush: 3, troops: M3_THIEVES }),
        opsStep('walls_held', 'guard', 'm2_hearth', ['fighter', 'builder'], 5, { block: '_wall', count: 16, sec: 240, waves: 2, guards: 5, troops: M3_THIEVES })
      ]
    }
  },
  // Korba is accused of the stone burner. The naibs want to hear him, others want him silent
  m2_trial: {
    era: 2, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 3, atreides: 2 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      open: [
        opsStep('casing', 'drive', 'quarter', ['explorer', 'builder'], 6, { from: 'pickup', ambush: 3, troops: M3_THIEVES }),
        opsStep('porters', 'judge', 'quarter', ['explorer', 'colony'], 5, { spread: 28, ambush: 3, troops: ['fremen_warrior', 'brigand'] }),
        opsStep('bench', 'build', 'temple', ['builder'], 4, { block: '_slab', count: 14 }),
        opsStep('naibs', 'calm', 'temple', ['colony'], 3, { item: OPS_WATER, troops: M3_TRIBE, guards: 7 }),
        opsStep('verdict', 'hold', 'temple', ['fighter'], 5, { sec: 240, waves: 2, guards: 5, troops: M3_THIEVES })
      ],
      silent: [
        opsStep('courier', 'trail', 'm2_gate', ['explorer'], 6, { from: 'temple', signs: 4, ambush: 3, troops: M3_THIEVES }),
        opsStep('escort', 'clear', 'm2_gate', ['fighter'], 3, { troops: M3_THIEVES, guards: 7 }),
        opsStep('letters', 'carry', 'temple', ['colony', 'fighter'], 6, { from: 'm2_gate', loads: 3, ambush: 3, troops: M3_THIEVES }),
        opsStep('cell', 'build', 'temple', ['builder'], 3, { block: 'iron_bars', count: 12 }),
        opsStep('naibs', 'calm', 'temple', ['colony'], 3, { item: OPS_WATER, troops: M3_TRIBE, guards: 7 })
      ]
    }
  },
  // ---------- era 3 ----------
  // The Lady Jessica is to be abducted, and the exiled house blamed. She would rather vanish at an hour of her own
  m3_abduction: {
    era: 3, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      decoy: [
        opsStep('maids', 'judge', 'temple', ['explorer', 'colony'], 5, { spread: 28, ambush: 3, troops: ['atreides_trooper', 'brigand'] }),
        opsStep('empty_car', 'drive', 'e3_rest', ['explorer'], 6, { from: 'temple', ambush: 4, troops: M3_THIEVES }),
        opsStep('snatchers', 'clear', 'e3_rest', ['fighter'], 3, { troops: M3_THIEVES, guards: 7 }),
        opsStep('lamps', 'build', 'e3_rest', ['builder'], 3, { block: 'lantern', count: 10 }),
        opsStep('night', 'hold', 'e3_rest', ['fighter'], 5, { sec: 240, waves: 2, guards: 5, troops: M3_THIEVES })
      ],
      vanish: [
        opsStep('robes', 'give', 'temple', ['colony'], 4, { items: [[OPS_WOOL, 16], [OPS_WATER, 12]] }),
        opsStep('orders', 'search', 'temple', ['explorer'], 5, { caches: 7, need: 3, spread: 30 }),
        opsStep('household', 'escort', 'e3_rest', ['explorer', 'fighter'], 6, { from: 'temple', people: 'atreides_trooper', radius: 20, wounded: 3, friends: 2, ambush: 3, troops: M3_THIEVES }),
        opsStep('camp', 'build', 'e3_rest', ['builder'], 4, { block: '_fence', count: 16 }),
        opsStep('camp_held', 'guard', 'e3_rest', ['fighter', 'builder'], 5, { block: '_fence', count: 16, sec: 240, waves: 2, guards: 5, troops: M3_THIEVES })
      ]
    }
  },
  // The naib who wanted to serve no side has killed a friend: he must leave with those he shelters, or hold his own people
  m3_stilgar: {
    era: 3, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    ways: {
      leave: [
        opsStep('last_water', 'drive', 'e3_south', ['explorer'], 6, { from: 'sietch', ambush: 3, troops: M3_TRIBE }),
        opsStep('old_path', 'trail', 'm3_pass', ['explorer'], 6, { from: 'e3_south', signs: 4, ambush: 3, troops: M3_TRIBE }),
        opsStep('bread', 'give', 'm3_pass', ['colony'], 4, { items: [[OPS_BREAD, 24], [OPS_WOOL, 12]] }),
        opsStep('shelter', 'build', 'm3_pass', ['builder'], 4, { block: '_wall', count: 16 }),
        opsStep('shelter_held', 'guard', 'm3_pass', ['fighter', 'builder'], 5, { block: '_wall', count: 16, sec: 240, waves: 2, guards: 5, troops: M3_TRIBE })
      ],
      stay: [
        opsStep('elders', 'calm', 'sietch', ['colony'], 3, { item: OPS_WATER, troops: M3_TRIBE, guards: 7 }),
        opsStep('informer', 'judge', 'sietch', ['explorer', 'colony'], 5, { spread: 28, ambush: 3, troops: ['fremen_warrior', 'fremen_rifleman'] }),
        opsStep('knives', 'clear', 'sietch', ['fighter'], 3, { troops: M3_TRIBE, guards: 7 }),
        opsStep('reserve', 'carry', 'e3_south', ['colony', 'explorer'], 6, { from: 'sietch', loads: 3, ambush: 3, troops: M3_TRIBE }),
        opsStep('cistern', 'build', 'e3_south', ['builder'], 3, { block: 'cauldron', count: 6 })
      ]
    }
  },
  // On Salusa an old Bashar was ordered to believe. Some of his men now do, and somebody writes their names down
  m3_tyekanik: {
    era: 3, house: 'corrino', solari: 230, rep: 8, hunt: true,
    win: { aim: { corrino: 3 }, pool: {} },
    lose: { aim: { corrino: -2 }, pool: {} },
    ways: {
      believe: [
        opsStep('leaflets', 'search', 'parade', ['explorer'], 5, { caches: 7, need: 3, spread: 30 }),
        opsStep('shelves', 'build', 'parade', ['builder'], 4, { block: 'bookshelf', count: 8 }),
        opsStep('ranks', 'calm', 'parade', ['colony'], 3, { item: OPS_WATER, troops: ['sardaukar'], guards: 6 }),
        opsStep('list', 'judge', 'parade', ['explorer', 'fighter'], 5, { spread: 28, ambush: 4, troops: ['sardaukar', 'brigand'] })
      ],
      obey: [
        opsStep('preacher', 'trail', 'ravine', ['explorer'], 6, { from: 'parade', signs: 4, ambush: 3, troops: M3_THIEVES }),
        opsStep('sellers', 'clear', 'ravine', ['fighter'], 3, { troops: M3_THIEVES, guards: 7 }),
        opsStep('rations', 'give', 'ravine', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 16]] }),
        opsStep('banners', 'build', 'ravine', ['builder'], 3, { block: '_banner', count: 8 }),
        opsStep('banners_held', 'guard', 'ravine', ['fighter', 'builder'], 5, { block: '_banner', count: 8, sec: 240, waves: 2, guards: 5, troops: M3_THIEVES })
      ]
    }
  }
})

CHAPTERS.push({
  id: 'm1', era: 1, free: true, parts: ['m1_windsack', 'm1_garden', 'm1_spies'],
  voices: {
    m1_windsack: { tracks: 'kynes', council: 'stilgar' },
    m1_garden: { panes: 'kynes', pools: 'kynes' },
    m1_spies: { faces: 'gurney', bait: 'gurney' }
  }
}, {
  id: 'm2', era: 2, free: true, parts: ['m2_lichna', 'm2_kitchen', 'm2_trial'],
  voices: {
    m2_lichna: { guests: 'bijaz', family: 'otheym' },
    m2_kitchen: { staff: 'chani', walls: 'chani' },
    m2_trial: { casing: 'alia', naibs: 'korba' }
  }
}, {
  id: 'm3', era: 3, free: true, parts: ['m3_abduction', 'm3_stilgar', 'm3_tyekanik'],
  voices: {
    m3_abduction: { empty_car: 'jessica', robes: 'idaho' },
    m3_stilgar: { last_water: 'stilgar', elders: 'stilgar' },
    m3_tyekanik: { ranks: 'e3_tyekanik', preacher: 'e3_tyekanik' }
  }
})
