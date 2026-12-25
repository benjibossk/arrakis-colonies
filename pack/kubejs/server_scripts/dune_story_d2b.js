// Operations D2, "Dune Messiah", second set (docs/BOOKS_COVERAGE.md, 6): the scenes dune_story_d2.js left out, in any order.
// Only data. The minutes are estimated from distances and counts (docs/BOOKS_COVERAGE.md, 9.2).

Object.assign(OPS_PLACES, {
  // Salusa Secundus, where Shaddam lives in exile: the parade ground, the prison and a ravine to leave by
  parade: { planet: 'salusa', find: 'salusa_parade' },
  prison: { planet: 'salusa', find: 'salusa_prison' },
  ravine: { planet: 'salusa', from: 'parade', near: 220, far: 300 },
  // Enfeil seen from the sea: a strand, the shallows where the barges sank, and the battery above the landing
  strand: { planet: 'enfeil', from: 'plain', near: 150, far: 900, rock: 'dune:enfeil_shore' },
  surf: { planet: 'enfeil', from: 'strand', near: 50, far: 200, rock: 'dune:enfeil_sea' },
  battery: { planet: 'enfeil', from: 'strand', near: 90, far: 160, rock: 'dune:enfeil_shore' },
  // the legions come home: a night halt in the rock, a Fremen village, and its old cistern
  halt: { planet: 'arrakis', from: 'landing', near: 320, far: 420, rock: true },
  village: { planet: 'arrakis', find: 'fremen_village' },
  cistern: { planet: 'arrakis', from: 'village', near: 100, far: 140 },
  // Ix has no world to land on: its blockade is played at the door of the Guild, on Arrakis
  yard: { planet: 'arrakis', find: 'guild_house' },
  drop: { planet: 'arrakis', from: 'yard', near: 260, far: 360, rock: true },
  // Tupile stays hidden, as it must: only its trail is played, from the Guild house to the school of Wallach IX
  school: { planet: 'wallach', find: 'wallach_places' }
})

Object.assign(OPS, {
  // the last officers of Shaddam drill a legion that the treaty forbids: burn it, or take its recruits away
  d2_salusa: {
    era: 2, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: { corrino: -4 } },
    lose: { aim: { fremen: -2 }, pool: { corrino: 2 } },
    ways: {
      raid: [
        opsStep('ground', 'go', 'parade', ['explorer'], 5, {}),
        opsStep('stores', 'use', 'parade', ['explorer', 'builder'], 2, { caches: 4, item: OPS_CHARGE, label: true, spread: 30, limit: 20 }),
        opsStep('officers', 'clear', 'parade', ['fighter'], 2, { troops: ['sardaukar'], guards: 8 }),
        opsStep('orders', 'search', 'parade', ['explorer', 'colony'], 2, { caches: 7, need: 3, spread: 40 }),
        opsStep('leave', 'go', 'ravine', ['explorer', 'fighter'], 1, { limit: 10 })
      ],
      recruits: [
        opsStep('roll', 'search', 'prison', ['explorer'], 7, { caches: 7, need: 3, spread: 36 }),
        opsStep('recruits', 'calm', 'prison', ['colony'], 1, { item: OPS_BREAD, troops: ['corrino_trooper'], guards: 7 }),
        opsStep('barrack', 'build', 'prison', ['builder'], 1, { block: '_bed', count: 8 }),
        opsStep('rations', 'give', 'prison', ['colony'], 5, { items: [[OPS_WOOL, 12], [OPS_WATER, 20]] }),
        opsStep('return', 'hold', 'prison', ['fighter'], 9, { sec: 480, waves: 3, guards: 4, troops: ['sardaukar'] })
      ]
    }
  },
  // the landing on Enfeil, by men who have never seen a sea: with the tide, or behind the guns
  d2_landing: {
    era: 2, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: { corrino: -2 } },
    lose: { aim: { fremen: -3 }, pool: {} },
    ways: {
      tide: [
        opsStep('strand', 'go', 'strand', ['explorer'], 6, {}),
        opsStep('fires', 'build', 'strand', ['builder'], 1, { block: 'campfire', count: 6 }),
        opsStep('barges', 'carry', 'strand', ['colony', 'fighter'], 6, { from: 'surf', loads: 5, ambush: 4, troops: ['brigand_rifleman'] }),
        opsStep('beach', 'hold', 'strand', ['fighter'], 9, { sec: 480, waves: 4, guards: 4, troops: ['brigand', 'brigand_rifleman'] }),
        opsStep('dunes', 'clear', 'battery', ['fighter'], 2, { troops: ['brigand', 'brigand_rifleman'], guards: 6 })
      ],
      cape: [
        opsStep('guns', 'use', 'battery', ['explorer'], 6, { caches: 3, item: OPS_CHARGE, label: true, sneak: true, spread: 26 }),
        opsStep('gunners', 'clear', 'battery', ['fighter'], 2, { troops: ['brigand_rifleman', 'brigand'], guards: 7 }),
        opsStep('beacons', 'build', 'battery', ['builder'], 1, { block: '_rod', count: 4 }),
        opsStep('first', 'escort', 'battery', ['fighter', 'explorer'], 2, { from: 'strand', people: 'fremen_warrior', radius: 18, wounded: 6, friends: 3, ambush: 6, troops: ['brigand', 'brigand_rifleman'] }),
        opsStep('camp', 'give', 'battery', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_BREAD, 16]] })
      ]
    }
  },
  // after twelve years a legion is sent home with nothing: walk with it through the night, or make room for it in a village
  d2_legions: {
    era: 2, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: {} },
    lose: { aim: { fremen: -3 }, pool: { corrino: 1 } },
    ways: {
      walk: [
        opsStep('port', 'give', 'landing', ['colony'], 7, { items: [[OPS_WATER, 24], [OPS_BREAD, 24]] }),
        opsStep('march', 'escort', 'halt', ['fighter', 'explorer'], 3, { from: 'landing', people: 'fremen_warrior', radius: 20, wounded: 7, friends: 3, ambush: 6, troops: ['brigand', 'brigand_rifleman'] }),
        opsStep('fires', 'build', 'halt', ['builder'], 1, { block: 'campfire', count: 5 }),
        opsStep('dreams', 'calm', 'halt', ['colony'], 1, { item: OPS_WATER, troops: ['fremen_rifleman', 'fremen_warrior'], guards: 6 })
      ],
      roofs: [
        opsStep('village', 'go', 'village', ['explorer'], 1, {}),
        opsStep('beds', 'build', 'village', ['builder'], 1, { block: '_bed', count: 10 }),
        opsStep('water', 'carry', 'village', ['colony', 'fighter'], 5, { from: 'cistern', loads: 4, ambush: 4, troops: ['brigand', 'brigand_rifleman'] }),
        opsStep('names', 'search', 'village', ['explorer'], 3, { caches: 7, need: 4, spread: 40 }),
        opsStep('pay', 'give', 'village', ['colony'], 3, { items: [[OPS_SOLARI, 60], [OPS_WOOL, 20]] })
      ]
    }
  },
  // the blockade of Ix: nothing leaves the Guild house for the Confederacy, or its machines pass anyway
  d2_ix: {
    era: 2, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: { corrino: -1 } },
    lose: { aim: { fremen: -2 }, pool: { corrino: 1 } },
    ways: {
      enforce: [
        opsStep('yard', 'go', 'yard', ['explorer'], 2, {}),
        opsStep('crates', 'search', 'yard', ['explorer', 'builder'], 3, { caches: 8, need: 4, spread: 40 }),
        opsStep('buyers', 'clear', 'yard', ['fighter'], 2, { troops: ['smuggler_trooper'], guards: 7 }),
        opsStep('gate', 'hold', 'yard', ['fighter'], 8, { sec: 420, waves: 3, guards: 5, troops: ['smuggler_trooper'] }),
        opsStep('terms', 'go', 'post', ['colony'], 2, {})
      ],
      run: [
        opsStep('machines', 'give', 'post', ['builder', 'colony'], 9, { items: [[OPS_IRON, 24], ['create:brass_ingot', 12], ['create:precision_mechanism', 2]] }),
        opsStep('cargo', 'carry', 'drop', ['colony', 'fighter'], 12, { from: 'yard', loads: 4, ambush: 4, troops: ['fremen_rifleman'] }),
        opsStep('cradle', 'build', 'drop', ['builder', 'explorer'], 1, { block: 'brass_casing', count: 6 }),
        opsStep('patrol', 'clear', 'drop', ['fighter'], 1, { troops: ['fremen_warrior', 'fremen_rifleman'], guards: 6 })
      ]
    }
  },
  // the sanctuary of the fallen Houses, known to the Guild alone: find who lives there, then make peace with them
  d2_tupile: {
    era: 2, house: 'fremen', solari: 250, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: { corrino: -2 } },
    lose: { aim: { corrino: 2 }, pool: {} },
    ways: {
      trail: [
        opsStep('freight', 'search', 'yard', ['explorer', 'builder'], 4, { caches: 7, need: 3, spread: 40 }),
        opsStep('silence', 'give', 'yard', ['colony'], 2, { items: [[OPS_SOLARI, 80], [OPS_WATER, 12]] }),
        opsStep('school', 'go', 'school', ['explorer'], 5, {}),
        opsStep('registers', 'use', 'school', ['explorer'], 2, { caches: 4, item: 'minecraft:paper', label: true, sneak: true, spread: 26, limit: 15 }),
        opsStep('hunters', 'clear', 'pavilion', ['fighter'], 7, { troops: ['brigand', 'brigand_rifleman'], guards: 7 }),
        opsStep('exiles', 'calm', 'pavilion', ['colony'], 1, { item: OPS_BREAD, troops: ['corrino_trooper'], guards: 6 })
      ],
      treaty: [
        opsStep('colours', 'build', 'pavilion', ['builder'], 6, { block: '_banner', count: 8 }),
        opsStep('table', 'give', 'pavilion', ['colony'], 6, { items: [[OPS_BREAD, 24], [OPS_WATER, 20]] }),
        opsStep('talks', 'hold', 'pavilion', ['fighter'], 9, { sec: 480, waves: 3, guards: 5, troops: ['brigand', 'brigand_rifleman'] }),
        opsStep('seal', 'go', 'keep', ['explorer'], 10, {})
      ]
    }
  }
})

CHAPTERS.push({
  id: 'd2b', era: 2, free: true, parts: ['d2_salusa', 'd2_landing', 'd2_legions', 'd2_ix', 'd2_tupile'],
  voices: {
    d2_salusa: { ground: 'irulan', stores: 'stilgar', officers: 'bashar', orders: 'irulan', roll: 'irulan', recruits: 'bashar', rations: 'stilgar', return: 'bashar' },
    d2_landing: { strand: 'farok', fires: 'farok', barges: 'stilgar', beach: 'stilgar', dunes: 'elder', guns: 'stilgar', gunners: 'farok', beacons: 'stilgar', first: 'farok', camp: 'elder' },
    d2_legions: { port: 'farok', march: 'stilgar', fires: 'farok', dreams: 'farok', village: 'chani', beds: 'chani', water: 'stilgar', names: 'chani', pay: 'stilgar' },
    d2_ix: { yard: 'korba', crates: 'korba', buyers: 'staban', gate: 'korba', terms: 'stilgar', machines: 'envoy', cargo: 'staban', cradle: 'envoy', patrol: 'stilgar' },
    d2_tupile: { freight: 'irulan', silence: 'edric', school: 'irulan', registers: 'irulan', hunters: 'stilgar', exiles: 'irulan', colours: 'irulan', table: 'edric', talks: 'stilgar', seal: 'edric' }
  }
})
