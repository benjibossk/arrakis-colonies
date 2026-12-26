// Six free missions of eras 1 to 3 (chapters p1 to p3, docs/LIVING_STORY.md 6.11). Only data; the four new kinds of step are in
// dune_story_p0.js (rules) and dune_ops_acts5.js (game). In each era one is mainly for the explorer, one mainly for the fighter.
Object.assign(OPS_PLACES, {
  p1_shelf: { planet: 'arrakis', from: 'm1_hollow', near: 180, far: 260, rock: true },
  p2_ledge: { planet: 'arrakis', from: 'drop', near: 180, far: 260, rock: true }
})
const P1_CREWS = ['harkonnen_rifleman', 'harkonnen_trooper'], P1_IMPERIAL = ['sardaukar']

Object.assign(OPS, {
  // ---------- era 1 ----------
  // The old guns of the Baron close the caves on the Duke's last soldiers: silence them, or hold the mouth until the men are out
  p1_guns: {
    era: 1, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 4, harkonnen: -3 }, pool: {} },
    lose: { aim: { harkonnen: 2 }, pool: {} },
    turns: {
      battery: [
        { when: 'spy.guards', at: 'crews', step: opsStep('crews', 'clear', 'm1_gully', ['fighter'], 2, { troops: P1_CREWS, guards: 4 }) },
        { when: 'spy.road', at: 'powder', step: opsStep('powder', 'carry', 'm1_burrow', ['colony', 'fighter'], 3, { from: 'm1_gully', loads: 1, ambush: 3, troops: P1_CREWS }) },
        { when: 'spy.stores', at: 'props', step: opsStep('props', 'build', 'm1_burrow', ['builder'], 2, { block: '_slab', count: 6 }) }
      ]
    },
    ways: {
      battery: [
        opsStep('gunners', 'spy', 'm1_gully', ['explorer', 'fighter'], 5, { ambush: 3, troops: P1_CREWS }),
        opsStep('crews', 'clear', 'm1_gully', ['fighter'], 3, { troops: P1_CREWS, guards: 7 }),
        opsStep('powder', 'carry', 'm1_burrow', ['colony', 'fighter'], 5, { from: 'm1_gully', loads: 2, ambush: 3, troops: P1_CREWS }),
        opsStep('props', 'build', 'm1_burrow', ['builder'], 3, { block: '_slab', count: 14 })
      ],
      caves: [
        opsStep('mouth', 'posts', 'm1_burrow', ['fighter', 'explorer'], 7, { friends: 'atreides_trooper', troops: P1_CREWS, guards: 7 }),
        opsStep('buried', 'calm', 'm1_burrow', ['colony'], 3, { item: OPS_WATER, troops: ['atreides_trooper'], guards: 6 }),
        opsStep('breach', 'build', 'm1_burrow', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('march', 'escort', 'm1_gully', ['fighter', 'explorer'], 5, { from: 'm1_burrow', people: 'atreides_trooper', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: P1_CREWS })
      ]
    }
  },
  // Servants of the fallen Residency have never walked on sand. Somebody has to find a way that does not call the worm
  p1_rhythm: {
    era: 1, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: {} },
    lose: { aim: { fremen: -1 }, pool: {} },
    turns: {
      patrol: [
        { when: 'spy.road', at: 'servants', step: opsStep('servants', 'escort', 'p1_shelf', ['explorer', 'fighter'], 4, { from: 'm1_hollow', people: 'atreides_trooper', radius: 20, wounded: 4, friends: 2, ambush: 1, troops: M3_BRAVOS }) },
        { when: 'spy.guards', at: 'riders', step: opsStep('riders', 'clear', 'p1_shelf', ['fighter'], 2, { troops: M3_BRAVOS, guards: 4 }) },
        { when: 'spy.stores', at: 'supper', step: opsStep('supper', 'give', 'p1_shelf', ['colony'], 2, { items: [[OPS_BREAD, 8]] }) }
      ]
    },
    ways: {
      sand: [
        opsStep('skins', 'give', 'm1_hollow', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_WOOL, 12]] }),
        opsStep('open_sand', 'cross', 'p1_shelf', ['explorer'], 6, { from: 'm1_hollow', ambush: 3, troops: M3_THIEVES }),
        opsStep('robbers', 'clear', 'p1_shelf', ['fighter'], 3, { troops: M3_THIEVES, guards: 6 }),
        opsStep('windbreak', 'build', 'p1_shelf', ['builder'], 3, { block: '_wall', count: 14 })
      ],
      patrol: [
        opsStep('watchers', 'spy', 'p1_shelf', ['explorer'], 5, { ambush: 3, troops: M3_BRAVOS }),
        opsStep('servants', 'escort', 'p1_shelf', ['explorer', 'fighter'], 5, { from: 'm1_hollow', people: 'atreides_trooper', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: M3_BRAVOS }),
        opsStep('riders', 'clear', 'p1_shelf', ['fighter'], 3, { troops: M3_BRAVOS, guards: 7 }),
        opsStep('shade', 'build', 'p1_shelf', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('supper', 'give', 'p1_shelf', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 12]] })
      ]
    }
  },
  // ---------- era 2 ----------
  // Farok led the Ninth Legion on Enfeil. He went to war to see a sea. This is his memory of it
  p2_ninth: {
    era: 2, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    turns: {
      sea: [
        { when: 'spy.guards', at: 'beach', step: opsStep('beach', 'clear', 'strand', ['fighter'], 2, { troops: P1_IMPERIAL, guards: 3 }) },
        { when: 'spy.road', at: 'column', step: opsStep('column', 'escort', 'battery', ['fighter', 'explorer'], 4, { from: 'strand', people: 'fremen_warrior', radius: 20, wounded: 3, friends: 2, ambush: 1, troops: P1_IMPERIAL }) },
        { when: 'spy.stores', at: 'graves', step: opsStep('graves', 'build', 'battery', ['builder'], 2, { block: '_wall', count: 6 }) }
      ]
    },
    ways: {
      flanks: [
        opsStep('legion', 'posts', 'spring', ['fighter', 'explorer'], 7, { friends: 'fremen_warrior', troops: P1_IMPERIAL, guards: 6 }),
        opsStep('litters', 'carry', 'spring', ['colony', 'fighter'], 5, { from: 'plain', loads: 2, ambush: 2, troops: P1_IMPERIAL }),
        opsStep('basin', 'build', 'spring', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('fever', 'calm', 'spring', ['colony'], 3, { item: OPS_WATER, troops: M3_TRIBE, guards: 6 })
      ],
      sea: [
        opsStep('shore', 'spy', 'strand', ['explorer', 'fighter'], 5, { ambush: 2, troops: P1_IMPERIAL }),
        opsStep('beach', 'clear', 'strand', ['fighter'], 3, { troops: P1_IMPERIAL, guards: 5 }),
        opsStep('column', 'escort', 'battery', ['fighter', 'explorer'], 5, { from: 'strand', people: 'fremen_warrior', radius: 20, wounded: 4, friends: 1, ambush: 2, troops: P1_IMPERIAL }),
        opsStep('coffee', 'give', 'battery', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 16]] }),
        opsStep('graves', 'build', 'battery', ['builder'], 3, { block: '_wall', count: 14 })
      ]
    }
  },
  // A Guild steersman hides a plot from every oracle. Those who carry his letters cannot hide from two good eyes
  p2_guild: {
    era: 2, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 4 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      eyes: [
        { when: 'spy.road', at: 'spice', step: opsStep('spice', 'carry', 'p2_ledge', ['colony', 'fighter'], 3, { from: 'drop', loads: 1, ambush: 3, troops: M3_THIEVES }) },
        { when: 'spy.guards', at: 'hired', step: opsStep('hired', 'clear', 'p2_ledge', ['fighter'], 2, { troops: M3_THIEVES, guards: 4 }) },
        { when: 'spy.stores', at: 'blind', step: opsStep('blind', 'build', 'p2_ledge', ['builder'], 2, { block: '_fence', count: 6 }) }
      ]
    },
    ways: {
      eyes: [
        opsStep('meeting', 'spy', 'drop', ['explorer'], 5, { ambush: 3, troops: M3_THIEVES }),
        opsStep('spice', 'carry', 'p2_ledge', ['colony', 'fighter'], 5, { from: 'drop', loads: 2, ambush: 3, troops: M3_THIEVES }),
        opsStep('hired', 'clear', 'p2_ledge', ['fighter'], 3, { troops: M3_THIEVES, guards: 7 }),
        opsStep('blind', 'build', 'p2_ledge', ['builder'], 3, { block: '_fence', count: 14 })
      ],
      letter: [
        opsStep('night_sand', 'cross', 'p2_ledge', ['explorer'], 6, { from: 'drop', ambush: 3, troops: M3_THIEVES }),
        opsStep('envoys', 'judge', 'p2_ledge', ['explorer', 'colony'], 5, { spread: 26, ambush: 3, troops: ['fremen_warrior', 'brigand'] }),
        opsStep('couriers', 'lure', 'p2_ledge', ['fighter'], 5, { troops: ['fremen_warrior'], guards: 6 }),
        opsStep('cell', 'build', 'p2_ledge', ['builder'], 3, { block: '_wall', count: 14 })
      ]
    }
  },
  // ---------- era 3 ----------
  // Javid, Master of Appointments of Alia, speaks with the accent of a sietch that is said to be dead
  p3_javid: {
    era: 3, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      audience: [
        { when: 'spy.road', at: 'ledgers', step: opsStep('ledgers', 'carry', 'n3_drum', ['builder', 'fighter'], 3, { from: 'e3_rest', loads: 1, ambush: 3, troops: N1_CASTOUT }) },
        { when: 'spy.guards', at: 'blades', step: opsStep('blades', 'clear', 'n3_drum', ['fighter'], 2, { troops: N1_CASTOUT, guards: 4 }) },
        { when: 'spy.stores', at: 'witnesses', step: opsStep('witnesses', 'give', 'n3_drum', ['colony'], 2, { items: [[OPS_WATER, 8]] }) }
      ]
    },
    ways: {
      audience: [
        opsStep('callers', 'spy', 'e3_rest', ['explorer'], 5, { ambush: 3, troops: N1_CASTOUT }),
        opsStep('ledgers', 'carry', 'n3_drum', ['builder', 'fighter'], 5, { from: 'e3_rest', loads: 2, ambush: 3, troops: N1_CASTOUT }),
        opsStep('blades', 'clear', 'n3_drum', ['fighter'], 3, { troops: N1_CASTOUT, guards: 7 }),
        opsStep('witnesses', 'give', 'n3_drum', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 16]] })
      ],
      accent: [
        opsStep('priest', 'tail', 'e3_rest', ['explorer'], 6, { from: 'temple', people: 'fremen_rifleman', ambush: 3, troops: N1_CASTOUT }),
        opsStep('pilgrims', 'calm', 'e3_rest', ['colony'], 3, { item: OPS_WATER, troops: ['fremen_warrior'], guards: 6 }),
        opsStep('warning', 'cross', 'n3_drum', ['explorer'], 6, { from: 'e3_rest', ambush: 3, troops: N1_CASTOUT }),
        opsStep('hideout', 'build', 'n3_drum', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('pursuers', 'clear', 'n3_drum', ['fighter'], 3, { troops: N1_CASTOUT, guards: 7 })
      ]
    }
  },
  // Two tribes, one well. The old law gives it to the tribe of the champion who is left standing
  p3_well: {
    era: 3, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    ways: {
      champion: [
        opsStep('challenge', 'bout', 'e3_qanat', ['fighter'], 5, { troops: ['fremen_warrior'] }),
        opsStep('kin', 'calm', 'e3_qanat', ['colony'], 3, { item: OPS_WATER, troops: M3_TRIBE, guards: 6 }),
        opsStep('rim', 'build', 'e3_qanat', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('raiders', 'posts', 'e3_qanat', ['fighter', 'explorer'], 7, { friends: 'fremen_warrior', troops: M3_THIEVES, guards: 8 })
      ],
      elders: [
        opsStep('council', 'terms', 'e3_qanat', ['colony', 'explorer'], 5, { people: 'fremen_rifleman' }),
        opsStep('proud', 'bout', 'e3_qanat', ['fighter'], 5, { troops: ['fremen_warrior'] }),
        opsStep('jars', 'carry', 'e3_qanat', ['builder', 'fighter'], 5, { from: 'e3_sand', loads: 2, ambush: 3, troops: M3_THIEVES }),
        opsStep('water_thieves', 'clear', 'e3_qanat', ['fighter'], 3, { troops: M3_THIEVES, guards: 7 })
      ]
    }
  }
})

CHAPTERS.push({
  id: 'p1', era: 1, free: true, parts: ['p1_guns', 'p1_rhythm'],
  voices: {
    p1_guns: { gunners: 'gurney', mouth: 'gurney' },
    p1_rhythm: { open_sand: 'stilgar', watchers: 'chani' }
  }
}, {
  id: 'p2', era: 2, free: true, parts: ['p2_ninth', 'p2_guild'],
  voices: {
    p2_ninth: { legion: 'farok', shore: 'farok' },
    p2_guild: { meeting: 'bijaz', night_sand: 'stilgar' }
  }
}, {
  id: 'p3', era: 3, free: true, parts: ['p3_javid', 'p3_well'],
  voices: {
    p3_javid: { callers: 'gurney', warning: 'gurney' },
    p3_well: { challenge: 'stilgar', council: 'stilgar' }
  }
})
