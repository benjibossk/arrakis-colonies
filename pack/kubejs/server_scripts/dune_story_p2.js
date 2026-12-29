// Six free missions of eras 4 to 6 (chapters p4 to p6, docs/LIVING_STORY.md 6.11). Only data; same rules as dune_story_p1.js.
// Stand-in, said in the texts: Wallach IX for Chapterhouse and for the Keep of Lampadas. In era 4 no worm is left: nobody crosses.
Object.assign(OPS_PLACES, {
  p5_balat: { planet: 'arrakis', from: 'e5_dunes', near: 180, far: 260, find: 'rsd_dar_es_balat', within: 900 }
})
const P2_FISH = 'atreides_trooper@fishspeaker'

Object.assign(OPS, {
  // ---------- era 4 ----------
  // Every ten years the officers of the Fish Speakers come to Onn. For one night the whole army has a single head
  p4_onn: {
    era: 4, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      gates: [
        opsStep('gates', 'posts', 'e4_onn', ['fighter', 'explorer'], 7, { friends: P2_FISH, troops: E4_FACES, guards: 8 }),
        opsStep('stand', 'build', 'e4_onn', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('supper', 'give', 'e4_onn', ['colony'], 4, { items: [[OPS_BREAD, 24], [OPS_WATER, 16]] }),
        opsStep('officers', 'escort', 'n4_halt', ['fighter', 'explorer'], 5, { from: 'e4_onn', people: P2_FISH, radius: 20, wounded: 4, friends: 1, ambush: 3, troops: E4_FACES })
      ],
      ring: [
        opsStep('captain', 'bout', 'e4_onn', ['fighter'], 5, { troops: ['atreides_trooper@fishcommander'] }),
        opsStep('guests', 'judge', 'e4_onn', ['explorer', 'colony'], 5, { spread: 26, ambush: 3, troops: E4_FACES }),
        opsStep('copies', 'lure', 'e4_onn', ['fighter'], 5, { troops: E4_COPIES, guards: 6 }),
        opsStep('benches', 'build', 'e4_onn', ['builder'], 3, { block: '_slab', count: 14 })
      ]
    }
  },
  // Malky, once ambassador of Ix, is brought back to Arrakis without a word to anybody. Somebody knows, and waits in the Sareer
  p4_malky: {
    era: 4, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      hills: [
        { when: 'spy.guards', at: 'ambushers', step: opsStep('ambushers', 'clear', 'e4_sareer', ['fighter'], 2, { troops: E4_REBELS, guards: 4 }) },
        { when: 'spy.road', at: 'trunks', step: opsStep('trunks', 'carry', 'n4_leak', ['builder', 'fighter'], 3, { from: 'e4_sareer', loads: 1, ambush: 3, troops: E4_REBELS }) },
        { when: 'spy.stores', at: 'comforts', step: opsStep('comforts', 'give', 'n4_leak', ['colony'], 2, { items: [[OPS_BREAD, 8]] }) }
      ]
    },
    ways: {
      hills: [
        opsStep('killers', 'spy', 'e4_sareer', ['explorer'], 5, { ambush: 3, troops: E4_REBELS }),
        opsStep('ambushers', 'clear', 'e4_sareer', ['fighter'], 3, { troops: E4_REBELS, guards: 7 }),
        opsStep('trunks', 'carry', 'n4_leak', ['builder', 'fighter'], 5, { from: 'e4_sareer', loads: 2, ambush: 3, troops: E4_REBELS }),
        opsStep('comforts', 'give', 'n4_leak', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WOOL, 12]] })
      ],
      decoy: [
        opsStep('false_road', 'relay', 'n4_leak', ['builder', 'explorer'], 6, { from: 'e4_sareer', ambush: 3, troops: E4_REBELS }),
        opsStep('house', 'posts', 'n4_leak', ['fighter', 'explorer'], 7, { friends: P2_FISH, troops: E4_REBELS, guards: 7 }),
        opsStep('papers', 'search', 'n4_leak', ['explorer'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('table', 'give', 'n4_leak', ['colony'], 4, { items: [[OPS_BREAD, 24], [OPS_WATER, 16]] })
      ]
    }
  },
  // ---------- era 5 ----------
  // The Famine Times, as a story told: when the God Emperor died the ships stopped, and a town with grain became a fortress
  p5_famine: {
    era: 5, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      granary: [
        opsStep('granary', 'posts', 'e5_yard', ['fighter', 'explorer'], 7, { friends: 'fremen_rifleman', troops: E5_BANDITS, guards: 8 }),
        opsStep('bins', 'build', 'e5_yard', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('grain', 'drive', 'e5_ridge', ['explorer', 'fighter'], 5, { from: 'e5_yard', ambush: 3, troops: E5_BANDITS }),
        opsStep('bread', 'give', 'e5_ridge', ['colony'], 4, { items: [[OPS_BREAD, 24], [OPS_WATER, 16]] })
      ],
      chief: [
        opsStep('chief', 'bout', 'e5_ridge', ['fighter'], 5, { troops: ['smuggler_trooper'] }),
        opsStep('hoards', 'search', 'e5_ridge', ['explorer'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('sacks', 'carry', 'e5_yard', ['builder', 'fighter'], 5, { from: 'e5_ridge', loads: 2, ambush: 3, troops: E5_BANDITS }),
        opsStep('hungry', 'calm', 'e5_yard', ['colony'], 3, { item: OPS_BREAD, troops: E5_FOLK, guards: 6 })
      ]
    }
  },
  // Dar-es-Balat: the hidden room where the God Emperor left his journals. Scholars and priests both want to be the first inside
  p5_balat: {
    era: 5, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      priests: [
        { when: 'spy.road', at: 'sheets', step: opsStep('sheets', 'carry', 'e5_dunes', ['colony', 'fighter'], 3, { from: 'p5_balat', loads: 1, ambush: 3, troops: E5_PRIESTS }) },
        { when: 'spy.stores', at: 'chests', step: opsStep('chests', 'build', 'e5_dunes', ['builder'], 2, { block: '_slab', count: 6 }) },
        { when: 'spy.guards', at: 'zealots', step: opsStep('zealots', 'clear', 'e5_dunes', ['fighter'], 2, { troops: E5_PRIESTS, guards: 4 }) }
      ]
    },
    ways: {
      scholars: [
        opsStep('empty_sand', 'cross', 'p5_balat', ['explorer'], 6, { from: 'e5_dunes', ambush: 3, troops: E5_BANDITS }),
        opsStep('chamber', 'sound', 'p5_balat', ['explorer', 'builder'], 5, { spread: 60, ambush: 3, troops: E5_BANDITS }),
        opsStep('looters', 'clear', 'p5_balat', ['fighter'], 3, { troops: E5_BANDITS, guards: 7 }),
        opsStep('camp', 'give', 'p5_balat', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_WOOL, 12]] })
      ],
      priests: [
        opsStep('dig', 'spy', 'p5_balat', ['explorer'], 5, { ambush: 3, troops: E5_PRIESTS }),
        opsStep('sheets', 'carry', 'e5_dunes', ['colony', 'fighter'], 5, { from: 'p5_balat', loads: 2, ambush: 3, troops: E5_PRIESTS }),
        opsStep('chests', 'build', 'e5_dunes', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('zealots', 'clear', 'e5_dunes', ['fighter'], 3, { troops: E5_PRIESTS, guards: 7 })
      ]
    }
  },
  // ---------- era 6 ----------
  // Lampadas, as Rebecca carries it: millions of memories, one woman who left with them. What did the last hour look like?
  p6_lampadas: {
    era: 6, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      stand: [
        opsStep('keep', 'posts', 'e6_hill', ['fighter', 'explorer'], 7, { friends: 'atreides_trooper', troops: E6_HUNTERS, guards: 6 }),
        opsStep('archive', 'search', 'e6_hill', ['explorer'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('walls', 'build', 'e6_hill', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('students', 'calm', 'e6_hill', ['colony'], 3, { item: OPS_WATER, troops: E6_SISTERS, guards: 6 })
      ],
      minute: [
        opsStep('leaving', 'escort', 'e6_hill', ['explorer', 'fighter'], 5, { from: 'school', people: 'atreides_trooper', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: E6_HUNTERS }),
        opsStep('dama', 'bout', 'e6_hill', ['fighter'], 5, { troops: ['harkonnen_overseer@matre'] }),
        opsStep('books', 'carry', 'e6_hill', ['builder', 'colony'], 5, { from: 'school', loads: 2, ambush: 3, troops: E6_HUNTERS }),
        opsStep('rearguard', 'clear', 'e6_hill', ['fighter'], 3, { troops: E6_HUNTERS, guards: 6 })
      ]
    }
  },
  // The desert of Chapterhouse grows each week. The watch has to walk it, and it is no longer empty
  p6_desert: {
    era: 6, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      strangers: [
        { when: 'spy.road', at: 'supplies', step: opsStep('supplies', 'carry', 'e6_edge', ['colony', 'explorer', 'fighter'], 3, { from: 'e6_grove', loads: 1, ambush: 3, troops: E6_HUNTERS }) },
        { when: 'spy.guards', at: 'landing', step: opsStep('landing', 'clear', 'e6_edge', ['fighter'], 2, { troops: E6_HUNTERS, guards: 3 }) },
        { when: 'spy.stores', at: 'station', step: opsStep('station', 'build', 'e6_edge', ['builder'], 2, { block: '_wall', count: 6 }) }
      ]
    },
    ways: {
      watch: [
        opsStep('young_sand', 'cross', 'e6_edge', ['explorer'], 6, { from: 'e6_grove', ambush: 3, troops: E6_HUNTERS }),
        opsStep('gauges', 'use', 'e6_edge', ['builder', 'colony'], 3, { caches: 3, item: OPS_COPPER, label: true, sneak: false, spread: 20 }),
        opsStep('scouts', 'clear', 'e6_edge', ['fighter'], 3, { troops: E6_HUNTERS, guards: 6 }),
        opsStep('post', 'build', 'e6_edge', ['builder'], 3, { block: '_slab', count: 14 })
      ],
      strangers: [
        opsStep('strangers', 'spy', 'e6_edge', ['explorer'], 5, { ambush: 3, troops: E6_HUNTERS }),
        opsStep('landing', 'clear', 'e6_edge', ['fighter'], 3, { troops: E6_HUNTERS, guards: 6 }),
        opsStep('supplies', 'carry', 'e6_edge', ['colony', 'explorer', 'fighter'], 5, { from: 'e6_grove', loads: 3, ambush: 3, troops: E6_HUNTERS }),
        opsStep('station', 'build', 'e6_edge', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('watch_meal', 'give', 'e6_edge', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 16]] })
      ]
    }
  }
})

CHAPTERS.push({
  id: 'p4', era: 4, free: true, parts: ['p4_onn', 'p4_malky'],
  voices: {
    p4_onn: { gates: 'e4_nayla', captain: 'e4_nayla' },
    p4_malky: { killers: 'e4_hwi', false_road: 'e4_hwi' }
  }
}, {
  id: 'p5', era: 5, free: true, parts: ['p5_famine', 'p5_balat'],
  voices: {
    p5_famine: { granary: 'e5_lucilla', chief: 'e5_lucilla' },
    p5_balat: { empty_sand: 'e5_lucilla', dig: 'e5_tuek' }
  }
}, {
  id: 'p6', era: 6, free: true, parts: ['p6_lampadas', 'p6_desert'],
  voices: {
    p6_lampadas: { keep: 'e6_rebecca', leaving: 'e6_rebecca' },
    p6_desert: { young_sand: 'e6_streggi', strangers: 'e6_bellonda' }
  }
})
