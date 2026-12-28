// Chapter C5, "The lion's prison", and operations D3 (docs/BOOKS_COVERAGE.md, 5 and 6): the age of the regency.
// Only data. The third operation settles the desert, the fourth settles Alia, and her answer opens one of two ends:
// c5fall as in the book, c5saved is our own branch. The minutes come from distances and counts (docs/LIVING_STORY.md, 6.5).

Object.assign(OPS_PLACES, {
  // the cleft where the twins hide from the tigers, and the one where their guards wait
  e3_cleft: { planet: 'arrakis', near: 260, far: 360, rock: true },
  e3_den: { planet: 'arrakis', from: 'e3_cleft', near: 180, far: 260, rock: true },
  // Jacurutu, the sietch nobody names, and the basin its outcasts guard (ruins where the world has no Jacurutu in reach)
  e3_fondak: { planet: 'arrakis', find: 'sietch_jacurutu', or: 'fremen_ruins', within: 2500, near: 500, far: 700, rock: true },
  e3_basin: { planet: 'arrakis', from: 'e3_fondak', near: 90, far: 140 },
  // the qanat of a village, and the open sand behind it
  e3_qanat: { planet: 'arrakis', from: 'village', near: 160, far: 240 },
  e3_sand: { planet: 'arrakis', from: 'e3_qanat', near: 200, far: 300 },
  // away from Tabr, and away from the temple
  e3_south: { planet: 'arrakis', from: 'sietch', near: 240, far: 340, rock: true },
  e3_rest: { planet: 'arrakis', from: 'temple', near: 260, far: 340, rock: true }
})

Object.assign(OPS, {
  // two tigers trained on Salusa to kill two children: meet them on Arrakis, or go to the prison that made them
  e3_tigers: {
    era: 3, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 4 }, pool: { corrino: -2 } },
    lose: { aim: { corrino: 3 }, pool: {} },
    ways: {
      hunt: [
        opsStep('tracks', 'search', 'e3_cleft', ['explorer'], 4, { caches: 7, need: 3, spread: 40 }),
        opsStep('beasts', 'clear', 'e3_cleft', ['fighter'], 2, { troops: ['laza_tiger'], guards: 4 }),
        opsStep('wall', 'build', 'e3_cleft', ['builder'], 1, { block: '_wall', count: 8 }),
        opsStep('wounded', 'escort', 'e3_den', ['explorer', 'fighter'], 3, { from: 'e3_cleft', people: 'fremen_rifleman', radius: 18, wounded: 4, friends: 2, ambush: 3, troops: ['laza_tiger'] }),
        opsStep('water', 'give', 'e3_den', ['colony'], 1, { items: [[OPS_WATER, 12], [OPS_WOOL, 8]] }),
        opsStep('trainer', 'clear', 'e3_den', ['fighter'], 2, { troops: ['sardaukar'], guards: 5 })
      ],
      prison: [
        opsStep('pens', 'go', 'prison', ['explorer'], 4, {}),
        opsStep('keepers', 'calm', 'prison', ['colony'], 3, { item: OPS_BREAD, troops: ['corrino_trooper'], guards: 5 }),
        opsStep('collars', 'use', 'prison', ['explorer', 'builder'], 2, { caches: 4, item: OPS_WIRE, label: true, sneak: true, spread: 26 }),
        opsStep('beasts', 'clear', 'prison', ['fighter'], 2, { troops: ['laza_tiger'], guards: 5 }),
        opsStep('bars', 'build', 'prison', ['builder'], 1, { block: 'iron_bars', count: 10 }),
        opsStep('trainer', 'clear', 'parade', ['fighter'], 3, { troops: ['sardaukar'], guards: 6 }),
        opsStep('leave', 'go', 'ravine', ['explorer'], 2, { limit: 10 })
      ]
    }
  },
  // the outcasts hold a boy who must take the spice: sit at their water, or break their camp
  e3_jacurutu: {
    era: 3, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: {} },
    lose: { aim: { fremen: -3 }, pool: {} },
    ways: {
      guest: [
        opsStep('name', 'search', 'sietch', ['explorer'], 4, { caches: 6, need: 3, spread: 30 }),
        opsStep('gift', 'give', 'e3_fondak', ['colony'], 6, { items: [[OPS_WATER, 16], [OPS_SOLARI, 60]] }),
        opsStep('basin', 'carry', 'e3_fondak', ['colony', 'fighter'], 3, { from: 'e3_basin', loads: 4, ambush: 4, troops: ['brigand', 'brigand_rifleman'] }),
        opsStep('cistern', 'build', 'e3_fondak', ['builder'], 1, { block: 'cauldron', count: 6 }),
        opsStep('blades', 'calm', 'e3_fondak', ['colony'], 4, { item: OPS_WATER, troops: ['smuggler_trooper'], guards: 6 })
      ],
      raid: [
        opsStep('camp', 'go', 'e3_fondak', ['explorer'], 3, {}),
        opsStep('fuel', 'use', 'e3_fondak', ['explorer', 'builder'], 2, { caches: 4, item: OPS_CHARGE, label: true, sneak: true, spread: 28 }),
        opsStep('outcasts', 'clear', 'e3_fondak', ['fighter'], 3, { troops: ['smuggler_trooper', 'brigand_rifleman'], guards: 8 }),
        opsStep('orders', 'search', 'e3_fondak', ['explorer', 'colony'], 3, { caches: 7, need: 3, spread: 36 }),
        opsStep('return', 'hold', 'e3_fondak', ['fighter'], 7, { sec: 360, waves: 3, guards: 4, troops: ['smuggler_trooper'] })
      ]
    }
  },
  // water kills the worms, and the worms make the spice: mend the qanats, or break them. Settles the desert.
  e3_qanats: {
    era: 3, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: {} },
    lose: { aim: { fremen: -3 }, pool: {} },
    deeds: { green: 'desert_green', kept: 'desert_kept' },
    ways: {
      green: [
        opsStep('parts', 'give', 'village', ['builder', 'colony'], 3, { items: [['create:fluid_pipe', 16], ['create:mechanical_pump', 2]] }),
        opsStep('breach', 'go', 'e3_qanat', ['explorer'], 2, {}),
        opsStep('pipes', 'build', 'e3_qanat', ['builder'], 2, { block: 'fluid_pipe', count: 16 }),
        opsStep('water', 'carry', 'e3_qanat', ['colony', 'fighter'], 3, { from: 'cistern', loads: 4, ambush: 4, troops: ['fremen_rifleman'] }),
        opsStep('night', 'hold', 'e3_qanat', ['fighter'], 8, { sec: 420, waves: 3, guards: 5, troops: ['fremen_warrior', 'fremen_rifleman'] })
      ],
      kept: [
        opsStep('jars', 'build', 'village', ['builder'], 2, { block: 'cauldron', count: 6 }),
        opsStep('share', 'give', 'village', ['colony'], 2, { items: [[OPS_WATER, 24], [OPS_BREAD, 12]] }),
        opsStep('gates', 'search', 'e3_qanat', ['explorer'], 4, { caches: 8, need: 4, spread: 40 }),
        opsStep('guards', 'clear', 'e3_qanat', ['fighter'], 2, { troops: ['fremen_warrior', 'fremen_rifleman'], guards: 7 }),
        opsStep('charges', 'use', 'e3_qanat', ['explorer', 'builder'], 2, { caches: 5, item: OPS_CHARGE, label: true, spread: 34, limit: 15 }),
        opsStep('maker', 'go', 'e3_sand', ['explorer'], 2, {})
      ]
    }
  },
  // a man of the Regent has come to Tabr, which is neutral: leave with the Naib, or keep the peace. Settles Alia.
  e3_tabr: {
    era: 3, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: {} },
    lose: { aim: { fremen: -3 }, pool: {} },
    deeds: { leave: 'alia_falls', peace: 'alia_saved' },
    ways: {
      leave: [
        opsStep('council', 'go', 'sietch', ['explorer'], 3, {}),
        opsStep('guards', 'clear', 'sietch', ['fighter'], 2, { troops: ['fremen_warrior', 'fremen_rifleman'], guards: 7 }),
        opsStep('packs', 'give', 'sietch', ['colony'], 2, { items: [[OPS_WATER, 20], [OPS_BREAD, 16]] }),
        opsStep('flight', 'escort', 'e3_south', ['fighter', 'explorer'], 3, { from: 'sietch', people: 'fremen_warrior', radius: 20, wounded: 6, friends: 3, ambush: 6, troops: ['fremen_rifleman'] }),
        opsStep('camp', 'build', 'e3_south', ['builder'], 1, { block: '_bed', count: 8 })
      ],
      peace: [
        opsStep('blades', 'calm', 'sietch', ['colony'], 6, { item: OPS_WATER, troops: ['fremen_warrior'], guards: 7 }),
        opsStep('letters', 'search', 'sietch', ['explorer'], 3, { caches: 7, need: 4, spread: 34 }),
        opsStep('lamps', 'build', 'sietch', ['builder'], 1, { block: 'lantern', count: 8 }),
        opsStep('killers', 'hold', 'sietch', ['fighter'], 7, { sec: 360, waves: 3, guards: 5, troops: ['brigand', 'brigand_rifleman'] }),
        opsStep('regent', 'go', 'temple', ['explorer'], 2, {})
      ]
    }
  },
  // the end of the book: the tribes come to the temple of the Regent
  e3_stairs: {
    era: 3, house: 'fremen', solari: 260, rep: 9, hunt: true,
    win: { aim: { fremen: 5 }, pool: { fremen: 2 } },
    lose: { aim: { fremen: -3 }, pool: {} },
    ways: {
      storm: [
        opsStep('ladders', 'build', 'temple', ['builder'], 3, { block: 'ladder', count: 12 }),
        opsStep('stairs', 'clear', 'temple', ['fighter'], 3, { troops: ['fremen_warrior', 'fremen_rifleman'], guards: 9 }),
        opsStep('doors', 'use', 'temple', ['explorer', 'builder'], 2, { caches: 4, item: OPS_CHARGE, label: true, spread: 26 }),
        opsStep('hall', 'hold', 'temple', ['fighter'], 8, { sec: 420, waves: 4, guards: 5, troops: ['fremen_warrior', 'fremen_rifleman'] }),
        opsStep('crowd', 'give', 'temple', ['colony'], 2, { items: [[OPS_WATER, 20], [OPS_WOOL, 12]] })
      ],
      crowd: [
        opsStep('quarter', 'go', 'quarter', ['explorer'], 2, {}),
        opsStep('bread', 'give', 'quarter', ['colony'], 2, { items: [[OPS_BREAD, 24], [OPS_WATER, 16]] }),
        opsStep('march', 'escort', 'pickup', ['fighter', 'explorer'], 3, { from: 'quarter', people: 'fremen_warrior', radius: 20, wounded: 6, friends: 3, ambush: 6, troops: ['fremen_rifleman'] }),
        opsStep('signs', 'build', 'temple', ['builder'], 2, { block: '_banner', count: 8 }),
        opsStep('priests', 'calm', 'temple', ['colony'], 4, { item: OPS_WATER, troops: ['fremen_rifleman'], guards: 7 }),
        opsStep('loyal', 'clear', 'temple', ['fighter'], 2, { troops: ['fremen_warrior'], guards: 6 })
      ]
    }
  },
  // our branch: she asks for the trial of the possessed before it is asked of her
  e3_trial: {
    era: 3, house: 'atreides', solari: 260, rep: 9, hunt: true,
    win: { aim: { atreides: 5 }, pool: { atreides: 2 } },
    lose: { aim: { atreides: -3 }, pool: {} },
    ways: {
      vigil: [
        opsStep('circle', 'build', 'temple', ['builder'], 3, { block: 'lantern', count: 12 }),
        opsStep('relics', 'search', 'temple', ['explorer'], 3, { caches: 8, need: 4, spread: 36 }),
        opsStep('night', 'hold', 'temple', ['fighter'], 9, { sec: 480, waves: 4, guards: 5, troops: ['brigand', 'brigand_rifleman'] }),
        opsStep('water', 'give', 'temple', ['colony'], 2, { items: [[OPS_WATER, 20], [OPS_BREAD, 16]] })
      ],
      desert: [
        opsStep('doors', 'use', 'temple', ['explorer'], 3, { caches: 4, item: 'minecraft:paper', label: true, sneak: true, spread: 26 }),
        opsStep('walk', 'escort', 'e3_rest', ['fighter', 'explorer'], 3, { from: 'temple', people: 'fremen_warrior', radius: 18, wounded: 4, friends: 3, ambush: 6, troops: ['brigand', 'brigand_rifleman'] }),
        opsStep('tents', 'build', 'e3_rest', ['builder'], 1, { block: '_bed', count: 6 }),
        opsStep('voice', 'calm', 'e3_rest', ['colony'], 4, { item: OPS_WATER, troops: ['fremen_warrior', 'fremen_rifleman'], guards: 6 }),
        opsStep('hunters', 'clear', 'e3_rest', ['fighter'], 2, { troops: ['sardaukar'], guards: 6 })
      ]
    }
  },
  // the heir of the exiled Corrino would rather read: teach him, or show him what his mother has done
  e3_faradn: {
    era: 3, house: 'corrino', solari: 240, rep: 8, hunt: true,
    win: { aim: { corrino: 3 }, pool: { atreides: 1 } },
    lose: { aim: { corrino: -2 }, pool: {} },
    ways: {
      lessons: [
        opsStep('shelves', 'build', 'prison', ['builder'], 4, { block: 'bookshelf', count: 8 }),
        opsStep('lesson', 'give', 'prison', ['colony'], 2, { items: [['minecraft:paper', 24], [OPS_WATER, 12]] }),
        opsStep('walk', 'go', 'ravine', ['explorer'], 2, {}),
        opsStep('spies', 'clear', 'ravine', ['fighter'], 2, { troops: ['brigand', 'brigand_rifleman'], guards: 7 }),
        opsStep('soldiers', 'calm', 'parade', ['colony'], 5, { item: OPS_BREAD, troops: ['corrino_trooper'], guards: 6 })
      ],
      proof: [
        opsStep('cloaks', 'search', 'prison', ['explorer'], 6, { caches: 8, need: 4, spread: 36 }),
        opsStep('keepers', 'clear', 'prison', ['fighter'], 2, { troops: ['corrino_trooper', 'sardaukar'], guards: 7 }),
        opsStep('table', 'build', 'parade', ['builder'], 2, { block: '_banner', count: 6 }),
        opsStep('witness', 'give', 'parade', ['colony'], 3, { items: [[OPS_SOLARI, 60], [OPS_BREAD, 12]] }),
        opsStep('plotters', 'hold', 'parade', ['fighter'], 7, { sec: 360, waves: 3, guards: 4, troops: ['sardaukar'] })
      ]
    }
  },
  // a blind man speaks against the priests, in front of their own door: guard him, or carry his words further
  e3_preacher: {
    era: 3, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    ways: {
      guard: [
        opsStep('steps', 'go', 'temple', ['explorer'], 2, {}),
        opsStep('rail', 'build', 'temple', ['builder'], 1, { block: '_fence', count: 8 }),
        opsStep('sermon', 'hold', 'temple', ['fighter'], 6, { sec: 300, waves: 2, guards: 5, troops: ['brigand'] }),
        opsStep('alms', 'give', 'temple', ['colony'], 2, { items: [[OPS_BREAD, 20], [OPS_WATER, 12]] }),
        opsStep('guide', 'escort', 'e3_rest', ['explorer', 'fighter'], 3, { from: 'temple', people: 'fremen_warrior', radius: 18, wounded: 3, friends: 2, ambush: 5, troops: ['brigand', 'brigand_rifleman'] })
      ],
      words: [
        opsStep('listeners', 'search', 'quarter', ['explorer'], 4, { caches: 7, need: 4, spread: 40 }),
        opsStep('sheets', 'use', 'quarter', ['explorer', 'colony'], 2, { caches: 6, item: 'minecraft:paper', label: true, sneak: true, spread: 36 }),
        opsStep('lamps', 'build', 'quarter', ['builder'], 1, { block: 'lantern', count: 6 }),
        opsStep('spies', 'clear', 'quarter', ['fighter'], 2, { troops: ['brigand', 'brigand_rifleman'], guards: 7 }),
        opsStep('widows', 'give', 'quarter', ['colony'], 2, { items: [[OPS_BREAD, 16], [OPS_WOOL, 8]] })
      ]
    }
  }
})

// need: [hinge, answer] keeps a chapter for one answer (eraGate)
CHAPTERS.push({
  id: 'c5', era: 3, parts: ['e3_tigers', 'e3_jacurutu', 'e3_qanats', 'e3_tabr'],
  voices: {
    e3_tigers: { tracks: 'e3_ghanima', beasts: 'stilgar', wounded: 'e3_ghanima', trainer: 'e3_tyekanik', pens: 'irulan', keepers: 'irulan', leave: 'e3_ghanima' },
    e3_jacurutu: { name: 'stilgar', gift: 'e3_namri', cistern: 'gurney', blades: 'e3_namri', camp: 'gurney', orders: 'gurney', return: 'e3_namri' },
    e3_qanats: { parts: 'alia', pipes: 'irulan', night: 'alia', jars: 'stilgar', gates: 'e3_preacher', maker: 'e3_preacher' },
    e3_tabr: { council: 'idaho', guards: 'idaho', flight: 'stilgar', camp: 'e3_ghanima', blades: 'stilgar', letters: 'idaho', killers: 'e3_javid', regent: 'idaho' }
  }
}, {
  id: 'c5fall', era: 3, after: 'c5', need: ['alia', 'falls'], parts: ['e3_stairs'],
  voices: { e3_stairs: { ladders: 'stilgar', stairs: 'alia', hall: 'alia', crowd: 'e3_ghanima', quarter: 'jessica', priests: 'jessica', loyal: 'stilgar' } }
}, {
  id: 'c5saved', era: 3, after: 'c5', need: ['alia', 'saved'], parts: ['e3_trial'],
  voices: { e3_trial: { circle: 'jessica', relics: 'irulan', night: 'alia', water: 'idaho', doors: 'idaho', walk: 'alia', voice: 'jessica', hunters: 'stilgar' } }
}, {
  id: 'd3', era: 3, free: true, parts: ['e3_faradn', 'e3_preacher'],
  voices: {
    e3_faradn: { shelves: 'e3_faradn', lesson: 'jessica', spies: 'jessica', soldiers: 'e3_faradn', cloaks: 'irulan', keepers: 'e3_tyekanik', witness: 'e3_faradn', plotters: 'e3_faradn' },
    e3_preacher: { steps: 'e3_preacher', sermon: 'e3_preacher', guide: 'gurney', listeners: 'gurney', sheets: 'e3_preacher', widows: 'e3_preacher' }
  }
})
