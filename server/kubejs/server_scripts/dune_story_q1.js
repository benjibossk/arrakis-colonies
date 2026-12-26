// Six free missions of eras 1 to 3 (chapters q1 to q3, docs/LIVING_STORY.md 6.12). Only data; the four new kinds of step are in
// dune_story_q0.js (rules) and dune_ops_acts6.js (game). In each era the first is mainly for the explorer, the second mainly for the fighter.
Object.assign(OPS, {
  // A patrol of the Duke trusted its needles over ground that bends them. Find its road again, or the man who sold the charts
  q1_needle: {
    era: 1, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: {} },
    lose: { aim: { fremen: -1 }, pool: {} },
    turns: {
      chart: [{ when: 'course.clean', at: 'robbers', step: opsStep('robbers', 'clear', 'm1_hollow', ['fighter'], 2, { troops: M3_THIEVES, guards: 3 }) }],
      seller: [{ when: 'chase.quick', at: 'partners', step: opsStep('partners', 'clear', 'p1_shelf', ['fighter'], 2, { troops: M3_THIEVES, guards: 4 }) }]
    },
    ways: {
      chart: [
        opsStep('false_north', 'course', 'm1_hollow', ['explorer', 'fighter'], 6, { ambush: 3, troops: M3_THIEVES }),
        opsStep('robbers', 'clear', 'm1_hollow', ['fighter'], 3, { troops: M3_THIEVES, guards: 6 }),
        opsStep('patrol', 'give', 'm1_hollow', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_BREAD, 12]] }),
        opsStep('cairn', 'build', 'm1_hollow', ['builder'], 3, { block: '_wall', count: 14 })
      ],
      seller: [
        opsStep('seller', 'chase', 'p1_shelf', ['explorer'], 4, { runner: 'smuggler_trooper', ambush: 2, troops: M3_THIEVES }),
        opsStep('strays', 'escort', 'p1_shelf', ['explorer', 'fighter', 'colony'], 5, { from: 'm1_hollow', people: 'atreides_trooper', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: M3_THIEVES }),
        opsStep('partners', 'clear', 'p1_shelf', ['fighter'], 3, { troops: M3_THIEVES, guards: 7 }),
        opsStep('shade', 'build', 'p1_shelf', ['builder'], 3, { block: '_slab', count: 14 })
      ]
    }
  },
  // Under the sand with a tube to breathe through: Stilgar shows the old trick. Or the men in borrowed livery
  q1_tube: {
    era: 1, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3, fremen: 2, harkonnen: -3 }, pool: {} },
    lose: { aim: { harkonnen: 2 }, pool: {} },
    turns: {
      sand: [{ when: 'ambush.clean', at: 'crates', step: opsStep('crates', 'carry', 'm1_burrow', ['colony', 'fighter'], 3, { from: 'm1_gully', loads: 1, ambush: 3, troops: M3_BRAVOS }) }]
    },
    ways: {
      sand: [
        opsStep('column', 'ambush', 'm1_gully', ['fighter', 'explorer'], 5, { troops: M3_BRAVOS, guards: 6, friends: 'fremen_warrior' }),
        opsStep('crates', 'carry', 'm1_burrow', ['colony', 'fighter'], 5, { from: 'm1_gully', loads: 2, ambush: 3, troops: M3_BRAVOS }),
        opsStep('store', 'build', 'm1_burrow', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('captives', 'calm', 'm1_burrow', ['colony'], 3, { item: OPS_WATER, troops: ['atreides_trooper'], guards: 6 })
      ],
      livery: [
        opsStep('livery', 'trio', 'm1_burrow', ['fighter', 'explorer'], 4, { troops: ['harkonnen_trooper'], rings: 2 }),
        opsStep('escort', 'clear', 'm1_gully', ['fighter'], 3, { troops: M3_BRAVOS, guards: 7 }),
        opsStep('stair', 'build', 'm1_gully', ['builder'], 3, { block: '_stairs', count: 14 }),
        opsStep('caves', 'give', 'm1_burrow', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_BREAD, 16]] })
      ]
    }
  },
  // The stone burner that blinded Muad'Dib was fed by somebody. Where did the fuel come from?
  q2_fuel: {
    era: 2, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    turns: {
      courier: [{ when: 'chase.quick', at: 'buyers', step: opsStep('buyers', 'clear', 'm2_gate', ['fighter'], 2, { troops: M3_THIEVES, guards: 4 }) }],
      road: [{ when: 'course.clean', at: 'lead', step: opsStep('lead', 'carry', 'drop', ['colony', 'fighter'], 3, { from: 'p2_ledge', loads: 1, ambush: 3, troops: M3_THIEVES }) }]
    },
    ways: {
      courier: [
        opsStep('courier', 'chase', 'm2_gate', ['explorer'], 4, { runner: 'smuggler_trooper', ambush: 2, troops: M3_THIEVES }),
        opsStep('buyers', 'clear', 'm2_gate', ['fighter'], 3, { troops: M3_THIEVES, guards: 7 }),
        opsStep('pit', 'build', 'm2_gate', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('blind', 'give', 'm2_gate', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_WOOL, 12]] })
      ],
      road: [
        opsStep('no_road', 'course', 'p2_ledge', ['explorer', 'fighter'], 6, { ambush: 3, troops: M3_THIEVES }),
        opsStep('traces', 'search', 'p2_ledge', ['explorer'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('lead', 'carry', 'drop', ['colony', 'fighter'], 5, { from: 'p2_ledge', loads: 2, ambush: 3, troops: M3_THIEVES }),
        opsStep('seal', 'build', 'drop', ['builder'], 3, { block: '_slab', count: 14 })
      ]
    }
  },
  // On Salusa some Sardaukar never laid down their arms. They still fight three by three, back to back
  q2_threes: {
    era: 2, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 4, corrino: -2 }, pool: {} },
    lose: { aim: { corrino: 2 }, pool: {} },
    turns: {
      pass: [{ when: 'ambush.clean', at: 'hostages', step: opsStep('hostages', 'escort', 'ravine', ['explorer', 'fighter', 'colony'], 4, { from: 'parade', people: 'fremen_warrior', radius: 20, wounded: 4, friends: 1, ambush: 1, troops: ['corrino_trooper'] }) }]
    },
    ways: {
      square: [
        opsStep('threes', 'trio', 'ravine', ['fighter', 'explorer'], 4, { troops: P1_IMPERIAL, rings: 2 }),
        opsStep('rearguard', 'clear', 'ravine', ['fighter'], 3, { troops: P1_IMPERIAL, guards: 3 }),
        opsStep('levies', 'calm', 'ravine', ['colony'], 3, { item: OPS_WATER, troops: ['corrino_trooper'], guards: 6 }),
        opsStep('camp', 'build', 'ravine', ['builder'], 3, { block: '_wall', count: 14 })
      ],
      pass: [
        opsStep('march', 'ambush', 'parade', ['fighter', 'explorer'], 5, { troops: ['corrino_trooper', 'sardaukar'], guards: 5, friends: 'fremen_warrior' }),
        opsStep('hostages', 'escort', 'ravine', ['explorer', 'fighter', 'colony'], 5, { from: 'parade', people: 'fremen_warrior', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: ['corrino_trooper'] }),
        opsStep('thirst', 'give', 'ravine', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_BREAD, 16]] }),
        opsStep('barrier', 'build', 'ravine', ['builder'], 3, { block: '_fence', count: 14 })
      ]
    }
  },
  // The water thieves of the south have marks of their own, and a man who sells places that do not exist
  q3_marks: {
    era: 3, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    turns: {
      marks: [{ when: 'course.clean', at: 'thieves', step: opsStep('thieves', 'clear', 'e3_den', ['fighter'], 2, { troops: N1_CASTOUT, guards: 3 }) }],
      nothing: [{ when: 'chase.quick', at: 'sellers', step: opsStep('sellers', 'clear', 'n3_shuloch', ['fighter'], 2, { troops: N1_CASTOUT, guards: 4 }) }]
    },
    ways: {
      marks: [
        opsStep('thieves_marks', 'course', 'e3_den', ['explorer', 'fighter'], 6, { ambush: 3, troops: N1_CASTOUT }),
        opsStep('jars', 'search', 'e3_den', ['explorer', 'builder'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('thieves', 'clear', 'e3_den', ['fighter'], 3, { troops: N1_CASTOUT, guards: 6 }),
        opsStep('clan', 'give', 'e3_den', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_WOOL, 12]] })
      ],
      nothing: [
        opsStep('go_between', 'chase', 'n3_shuloch', ['explorer'], 4, { runner: 'fremen_warrior', ambush: 2, troops: N1_CASTOUT }),
        opsStep('buyers', 'calm', 'n3_shuloch', ['colony'], 3, { item: OPS_WATER, troops: ['fremen_warrior'], guards: 6 }),
        opsStep('basin', 'build', 'n3_shuloch', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('sellers', 'clear', 'n3_shuloch', ['fighter'], 3, { troops: N1_CASTOUT, guards: 7 })
      ]
    }
  },
  // The Regent's priests move their prisoners by night: those who stayed faithful to the Lady Jessica
  q3_column: {
    era: 3, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3, fremen: 2 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      night: [{ when: 'ambush.clean', at: 'faithful', step: opsStep('faithful', 'escort', 'e3_south', ['explorer', 'fighter', 'colony'], 4, { from: 'm3_pass', people: 'atreides_trooper', radius: 20, wounded: 4, friends: 1, ambush: 1, troops: M3_TRIBE }) }]
    },
    ways: {
      night: [
        opsStep('priests', 'ambush', 'm3_pass', ['fighter', 'explorer'], 5, { troops: ['fremen_rifleman@rakispriest', 'fremen_warrior'], guards: 6, friends: 'atreides_trooper' }),
        opsStep('hide', 'build', 'e3_south', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('faithful', 'escort', 'e3_south', ['explorer', 'fighter', 'colony'], 5, { from: 'm3_pass', people: 'atreides_trooper', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: M3_TRIBE }),
        opsStep('welcome', 'give', 'e3_south', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 16]] })
      ],
      gate: [
        opsStep('wardens', 'trio', 'e3_south', ['fighter', 'explorer'], 4, { troops: ['fremen_warrior'], rings: 2 }),
        opsStep('shut_in', 'calm', 'e3_south', ['colony'], 3, { item: OPS_WATER, troops: ['atreides_trooper'], guards: 6 }),
        opsStep('watch', 'clear', 'e3_south', ['fighter'], 3, { troops: M3_TRIBE, guards: 6 }),
        opsStep('door', 'build', 'e3_south', ['builder'], 3, { block: '_fence', count: 14 })
      ]
    }
  }
})

CHAPTERS.push({
  id: 'q1', era: 1, free: true, parts: ['q1_needle', 'q1_tube'],
  voices: {
    q1_needle: { false_north: 'stilgar', seller: 'stilgar' },
    q1_tube: { column: 'stilgar', livery: 'gurney' }
  }
}, {
  id: 'q2', era: 2, free: true, parts: ['q2_fuel', 'q2_threes'],
  voices: {
    q2_fuel: { courier: 'farok', no_road: 'farok' },
    q2_threes: { threes: 'stilgar', march: 'stilgar' }
  }
}, {
  id: 'q3', era: 3, free: true, parts: ['q3_marks', 'q3_column'],
  voices: {
    q3_marks: { thieves_marks: 'e3_namri', go_between: 'e3_namri' },
    q3_column: { priests: 'stilgar', wardens: 'stilgar' }
  }
})
