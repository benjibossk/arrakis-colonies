// Six free missions of eras 4 to 6 (chapters q4 to q6, docs/LIVING_STORY.md 6.12). Only data; the four new kinds of step are in
// dune_story_q0.js (rules) and dune_ops_acts6.js (game). In each era the first is mainly for the explorer, the second mainly for the fighter.
Object.assign(OPS, {
  // Eleven went into the Forbidden Forest with Siona. Somebody has to walk their road again, with their chart
  q4_wood: {
    era: 4, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    turns: {
      eleven: [{ when: 'course.clean', at: 'stones', step: opsStep('stones', 'build', 'e4_wood', ['builder'], 2, { block: '_wall', count: 8 }) }],
      informer: [{ when: 'chase.quick', at: 'buyers', step: opsStep('buyers', 'clear', 'e4_river', ['fighter'], 2, { troops: E4_REBELS, guards: 4 }) }]
    },
    ways: {
      eleven: [
        opsStep('last_road', 'course', 'e4_wood', ['explorer', 'fighter'], 6, { ambush: 3, troops: E4_REBELS }),
        opsStep('packs', 'search', 'e4_wood', ['explorer'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('stones', 'build', 'e4_wood', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('kin', 'give', 'e4_wood', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WOOL, 12]] })
      ],
      informer: [
        opsStep('informer', 'chase', 'e4_river', ['explorer'], 4, { runner: 'smuggler_trooper', ambush: 2, troops: E4_REBELS }),
        opsStep('buyers', 'clear', 'e4_river', ['fighter'], 3, { troops: E4_REBELS, guards: 7 }),
        opsStep('witnesses', 'escort', 'e4_wood', ['explorer', 'fighter', 'colony'], 5, { from: 'e4_river', people: 'fremen_warrior', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: E4_REBELS }),
        opsStep('shelter', 'build', 'e4_wood', ['builder'], 3, { block: '_slab', count: 14 })
      ]
    }
  },
  // Spice of the quota disappears on the royal road. The thieves wear the faces of the guards
  q4_levy: {
    era: 4, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      road: [{ when: 'ambush.clean', at: 'sacks', step: opsStep('sacks', 'carry', 'n4_halt', ['colony', 'fighter'], 3, { from: 'e4_ford', loads: 1, ambush: 3, troops: E4_REBELS }) }]
    },
    ways: {
      road: [
        opsStep('false_guard', 'ambush', 'e4_ford', ['fighter', 'explorer'], 5, { troops: E4_COPIES, guards: 6, friends: 'atreides_trooper@fishspeaker' }),
        opsStep('sacks', 'carry', 'n4_halt', ['colony', 'fighter'], 5, { from: 'e4_ford', loads: 2, ambush: 3, troops: E4_REBELS }),
        opsStep('post', 'build', 'n4_halt', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('escort', 'give', 'n4_halt', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 16]] })
      ],
      faces: [
        opsStep('faces', 'trio', 'n4_halt', ['fighter', 'explorer'], 4, { troops: ['smuggler_trooper@facedancer'], rings: 2 }),
        opsStep('hands', 'clear', 'n4_halt', ['fighter'], 3, { troops: E4_REBELS, guards: 7 }),
        opsStep('drivers', 'calm', 'n4_halt', ['colony'], 3, { item: OPS_WATER, troops: ['smuggler_trooper'], guards: 6 }),
        opsStep('scales', 'build', 'n4_halt', ['builder'], 3, { block: '_slab', count: 14 })
      ]
    }
  },
  // The priests' charts leave a stretch of desert blank. Somebody else is drawing it
  q5_charts: {
    era: 5, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    turns: {
      blank: [{ when: 'course.clean', at: 'surveyors', step: opsStep('surveyors', 'clear', 'e5_ridge', ['fighter'], 2, { troops: E5_BANDITS, guards: 3 }) }],
      spy: [{ when: 'chase.quick', at: 'charts', step: opsStep('charts', 'carry', 'e5_ridge', ['colony', 'builder', 'fighter'], 3, { from: 'e5_yard', loads: 1, ambush: 3, troops: E5_BANDITS }) }]
    },
    ways: {
      blank: [
        opsStep('blank', 'course', 'e5_ridge', ['explorer', 'fighter'], 6, { ambush: 3, troops: E5_BANDITS }),
        opsStep('stakes', 'search', 'e5_ridge', ['explorer'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('surveyors', 'clear', 'e5_ridge', ['fighter'], 3, { troops: E5_BANDITS, guards: 6 }),
        opsStep('beacon', 'build', 'e5_ridge', ['builder', 'colony'], 3, { block: '_wall', count: 14 })
      ],
      spy: [
        opsStep('draughtsman', 'chase', 'e5_yard', ['explorer'], 4, { runner: 'smuggler_trooper', ambush: 2, troops: E5_BANDITS }),
        opsStep('villagers', 'calm', 'e5_yard', ['colony'], 3, { item: OPS_WATER, troops: E5_FOLK, guards: 6 }),
        opsStep('charts', 'carry', 'e5_ridge', ['colony', 'builder', 'fighter'], 5, { from: 'e5_yard', loads: 2, ambush: 3, troops: E5_BANDITS }),
        opsStep('supplies', 'give', 'e5_ridge', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 16]] })
      ]
    }
  },
  // Honored Matres hunt for sport on Gammu, and never alone
  q5_hunters: {
    era: 5, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      prey: [{ when: 'ambush.clean', at: 'hideout', step: opsStep('hideout', 'build', 'e5_field', ['builder'], 2, { block: '_slab', count: 8 }) }]
    },
    ways: {
      prey: [
        opsStep('hunt', 'ambush', 'e5_field', ['fighter', 'explorer'], 5, { troops: E5_MATRES, guards: 5, friends: 'atreides_trooper@tegveteran' }),
        opsStep('hunted', 'calm', 'e5_field', ['colony'], 3, { item: OPS_WATER, troops: ['atreides_trooper'], guards: 6 }),
        opsStep('hideout', 'build', 'e5_field', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('stores', 'give', 'e5_field', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 16]] })
      ],
      circle: [
        opsStep('circle', 'trio', 'e5_field', ['fighter', 'explorer'], 4, { troops: ['harkonnen_overseer@matre'], rings: 2 }),
        opsStep('beaters', 'clear', 'e5_field', ['fighter'], 3, { troops: N2_MATRES, guards: 4 }),
        opsStep('runaways', 'escort', 'e5_keep', ['explorer', 'fighter', 'colony'], 5, { from: 'e5_field', people: 'atreides_trooper', radius: 20, wounded: 4, friends: 1, ambush: 2, troops: N2_MATRES }),
        opsStep('gate', 'build', 'e5_keep', ['builder'], 3, { block: '_wall', count: 14 })
      ]
    }
  },
  // Refugees from Buzzell hid a handful of stones by the sea of Caladan. A smuggler has heard of it
  q6_stone: {
    era: 6, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      shore: [{ when: 'course.clean', at: 'wreckers', step: opsStep('wreckers', 'clear', 'e6_shore', ['fighter'], 2, { troops: M3_THIEVES, guards: 4 }) }],
      smuggler: [{ when: 'chase.quick', at: 'chest', step: opsStep('chest', 'carry', 'e6_keep', ['colony', 'fighter'], 3, { from: 'e6_shore', loads: 1, ambush: 3, troops: M3_THIEVES }) }]
    },
    ways: {
      shore: [
        opsStep('sea_chart', 'course', 'e6_shore', ['explorer', 'fighter'], 6, { ambush: 3, troops: M3_THIEVES }),
        opsStep('stones', 'search', 'e6_shore', ['explorer', 'builder'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('wreckers', 'clear', 'e6_shore', ['fighter'], 3, { troops: M3_THIEVES, guards: 7 }),
        opsStep('refugees', 'give', 'e6_shore', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WOOL, 12]] })
      ],
      smuggler: [
        opsStep('listener', 'chase', 'e6_shore', ['explorer'], 4, { runner: 'smuggler_trooper', ambush: 2, troops: M3_THIEVES }),
        opsStep('chest', 'carry', 'e6_keep', ['colony', 'fighter'], 5, { from: 'e6_shore', loads: 2, ambush: 3, troops: M3_THIEVES }),
        opsStep('vault', 'build', 'e6_keep', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('divers', 'calm', 'e6_shore', ['colony'], 3, { item: OPS_WATER, troops: ['atreides_trooper'], guards: 6 })
      ]
    }
  },
  // A column of Honored Matres goes to the last meeting. Not all of them want to arrive
  q6_web: {
    era: 6, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      column: [{ when: 'ambush.clean', at: 'lodge', step: opsStep('lodge', 'build', 'e6_flat', ['builder'], 2, { block: '_wall', count: 8 }) }]
    },
    ways: {
      column: [
        opsStep('envoys', 'ambush', 'e6_flat', ['fighter', 'explorer'], 5, { troops: E5_MATRES, guards: 5, friends: 'atreides_trooper' }),
        opsStep('deserters', 'calm', 'e6_flat', ['colony'], 3, { item: OPS_WATER, troops: ['harkonnen_trooper@matretrooper'], guards: 6 }),
        opsStep('lodge', 'build', 'e6_flat', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('table', 'give', 'e6_flat', ['colony'], 4, { items: [[OPS_BREAD, 24], [OPS_WATER, 16]] })
      ],
      elders: [
        opsStep('elders', 'trio', 'e6_flat', ['fighter', 'explorer'], 4, { troops: ['harkonnen_overseer@matre'], rings: 2 }),
        opsStep('followers', 'clear', 'e6_flat', ['fighter'], 3, { troops: N2_MATRES, guards: 4 }),
        opsStep('sisters', 'escort', 'e6_citadel', ['explorer', 'fighter', 'colony'], 5, { from: 'e6_flat', people: 'atreides_trooper', radius: 20, wounded: 4, friends: 1, ambush: 2, troops: N2_MATRES }),
        opsStep('hall', 'build', 'e6_citadel', ['builder'], 3, { block: '_slab', count: 14 })
      ]
    }
  }
})

CHAPTERS.push({
  id: 'q4', era: 4, free: true, parts: ['q4_wood', 'q4_levy'],
  voices: {
    q4_wood: { last_road: 'e4_nayla', informer: 'e4_nayla' },
    q4_levy: { false_guard: 'e4_nayla', faces: 'e4_hwi' }
  }
}, {
  id: 'q5', era: 5, free: true, parts: ['q5_charts', 'q5_hunters'],
  voices: {
    q5_charts: { blank: 'e5_tuek', draughtsman: 'e5_tuek' },
    q5_hunters: { hunt: 'e5_lucilla', circle: 'e5_lucilla' }
  }
}, {
  id: 'q6', era: 6, free: true, parts: ['q6_stone', 'q6_web'],
  voices: {
    q6_stone: { sea_chart: 'e6_rebecca', listener: 'e6_rebecca' },
    q6_web: { envoys: 'e6_bellonda', elders: 'e6_bellonda' }
  }
})
