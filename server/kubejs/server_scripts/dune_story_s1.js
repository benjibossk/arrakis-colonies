// Four free missions of era 1 (chapter wx1, docs/LIVING_STORY.md 6.15). Only data, on the steps of the other stories.
// Each mission stands beside a scene of the books and never decides it; wx_grumman is told as a memory.
Object.assign(OPS_PLACES, {
  wx_basin: { planet: 'arrakis', from: 'sietch', near: 220, far: 300 },
  wx_shelf: { planet: 'arrakis', from: 'wx_basin', near: 180, far: 260, rock: true },
  wx_hoard: { planet: 'arrakis', from: 'sietch', near: 240, far: 340, rock: true },
  wx_watch: { planet: 'arrakis', from: 'village', near: 180, far: 260, rock: true },
  wx_door: { planet: 'arrakis', from: 'wx_watch', near: 160, far: 240, rock: true },
  wx_grumman: { planet: 'salusa', from: 'parade', near: 250, far: 330 }
})

Object.assign(OPS, {
  // Kynes was left in the deep desert with nothing. He cannot be saved; what he wrote can
  wx_kynes: {
    era: 1, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -1 }, pool: {} },
    ways: {
      sietch: [
        opsStep('tracks', 'trail', 'wx_basin', ['explorer', 'fighter'], 6, { from: 'sietch', signs: 4, ambush: 3, troops: M3_BRAVOS }),
        opsStep('notes', 'search', 'wx_basin', ['explorer'], 4, { caches: 6, need: 3, spread: 28 }),
        opsStep('sand', 'cross', 'wx_shelf', ['explorer'], 5, { from: 'wx_basin', ambush: 3, troops: M3_BRAVOS, limit: 10 }),
        opsStep('keep', 'build', 'wx_shelf', ['builder'], 3, { block: '_slab', count: 12 }),
        opsStep('pupils', 'give', 'wx_shelf', ['colony'], 3, { items: [[OPS_WATER, 12], [OPS_BREAD, 8]] })
      ],
      empire: [
        opsStep('tracks', 'trail', 'wx_basin', ['explorer'], 6, { from: 'sietch', signs: 4, ambush: 3, troops: M3_BRAVOS }),
        opsStep('patrol', 'clear', 'wx_basin', ['fighter'], 3, { troops: M3_BRAVOS, guards: 5 }),
        opsStep('station', 'build', 'wx_basin', ['builder'], 3, { block: '_wall', count: 12 }),
        opsStep('straight', 'cross', 'wx_shelf', ['explorer'], 5, { from: 'wx_basin', ambush: 3, troops: M3_BRAVOS, limit: 8 }),
        opsStep('crew', 'give', 'wx_shelf', ['colony'], 3, { items: [[OPS_WATER, 16]] })
      ]
    }
  },
  // A hoard that does not exist, and smugglers who come for it. One of them must not die
  wx_cache: {
    era: 1, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 3, atreides: 2 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    ways: {
      strike: [
        opsStep('decoy', 'build', 'wx_hoard', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('wait', 'ambush', 'wx_hoard', ['fighter', 'explorer'], 6, { troops: ['smuggler_trooper'], guards: 6, friends: 'fremen_warrior' }),
        opsStep('face', 'judge', 'wx_hoard', ['explorer', 'colony'], 5, { spread: 24, ambush: 3, troops: ['smuggler_trooper'] }),
        opsStep('prisoners', 'give', 'wx_hoard', ['colony'], 3, { items: [[OPS_WATER, 12], [OPS_BREAD, 12]] })
      ],
      alive: [
        opsStep('decoy', 'build', 'wx_hoard', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('nets', 'posts', 'wx_hoard', ['fighter', 'explorer'], 7, { friends: 'fremen_warrior', troops: ['smuggler_trooper'], guards: 6 }),
        opsStep('face', 'judge', 'wx_hoard', ['explorer', 'colony'], 5, { spread: 24, ambush: 3, troops: ['smuggler_trooper'] }),
        opsStep('parley', 'terms', 'wx_hoard', ['colony'], 4, { people: 'smuggler_trooper' })
      ]
    }
  },
  // Duncan Idaho goes to Stilgar in the Duke's name. First the watchers, who do not wish to be found
  wx_envoy: {
    era: 1, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3, fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    ways: {
      water: [
        opsStep('watchers', 'trail', 'wx_watch', ['explorer', 'fighter'], 6, { from: 'village', signs: 4, ambush: 3, troops: M3_BRAVOS }),
        opsStep('gift', 'give', 'wx_watch', ['colony'], 4, { items: [[OPS_WATER, 16]] }),
        opsStep('shade', 'build', 'wx_watch', ['builder'], 3, { block: '_slab', count: 12 }),
        opsStep('clauses', 'terms', 'wx_watch', ['colony'], 5, { people: 'fremen_rifleman' })
      ],
      patrol: [
        opsStep('raiders', 'clear', 'wx_watch', ['fighter'], 4, { troops: M3_BRAVOS, guards: 6 }),
        opsStep('wounded', 'escort', 'wx_door', ['explorer', 'fighter', 'colony'], 6, { from: 'wx_watch', people: 'fremen_warrior', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: M3_BRAVOS }),
        opsStep('wall', 'build', 'wx_door', ['builder'], 3, { block: '_wall', count: 12 }),
        opsStep('clauses', 'terms', 'wx_door', ['colony'], 5, { people: 'fremen_rifleman' })
      ]
    }
  },
  // A memory of the war of assassins between Houses Ginaz and Moritani, on the ground of Salusa
  wx_grumman: {
    era: 1, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -1 }, pool: {} },
    ways: {
      front: [
        opsStep('yard', 'press', 'wx_grumman', ['fighter', 'explorer'], 6, { troops: M3_THIEVES, guards: 4, friends: 'atreides_trooper' }),
        opsStep('master', 'bout', 'wx_grumman', ['fighter'], 5, { troops: ['brigand'] }),
        opsStep('wounded', 'give', 'wx_grumman', ['colony'], 4, { items: [[OPS_WATER, 12], [OPS_BREAD, 12]] }),
        opsStep('gate', 'build', 'wx_grumman', ['builder'], 3, { block: '_wall', count: 14 })
      ],
      night: [
        opsStep('sentries', 'spy', 'wx_grumman', ['explorer', 'fighter'], 5, { ambush: 3, troops: M3_THIEVES }),
        opsStep('steps', 'build', 'wx_grumman', ['builder'], 3, { block: '_stairs', count: 10 }),
        opsStep('master', 'bout', 'wx_grumman', ['fighter'], 5, { troops: ['brigand'] }),
        opsStep('pupils', 'escort', 'parade', ['explorer', 'colony', 'fighter'], 5, { from: 'wx_grumman', people: 'atreides_trooper', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: M3_THIEVES })
      ]
    },
    turns: {
      night: [
        { when: 'spy.guards', at: 'pupils', step: opsStep('pupils', 'escort', 'parade', ['explorer', 'colony', 'fighter'], 5, { from: 'wx_grumman', people: 'atreides_trooper', radius: 20, wounded: 4, friends: 1, ambush: 1, troops: M3_THIEVES }) },
        { when: 'spy.road', at: 'pupils', step: opsStep('pupils', 'escort', 'parade', ['explorer', 'colony', 'fighter'], 5, { from: 'wx_grumman', people: 'atreides_trooper', radius: 20, wounded: 3, friends: 2, ambush: 2, troops: M3_THIEVES }) },
        { when: 'spy.stores', at: 'steps', step: opsStep('steps', 'build', 'wx_grumman', ['builder'], 2, { block: '_stairs', count: 5 }) }
      ]
    }
  }
})

CHAPTERS.push({
  id: 'wx1', era: 1, free: true, parts: ['wx_kynes', 'wx_cache', 'wx_envoy', 'wx_grumman'],
  voices: {
    wx_kynes: { tracks: 'stilgar', sand: 'stilgar', straight: 'stilgar' },
    wx_cache: { decoy: 'stilgar', face: 'stilgar' },
    wx_envoy: { watchers: 'idaho', raiders: 'idaho', clauses: 'stilgar' },
    wx_grumman: { yard: 'wx_ginaz', sentries: 'wx_ginaz' }
  }
})
