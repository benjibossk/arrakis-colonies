// Operations D1, "Dune", second set (docs/BOOKS_COVERAGE.md, 6): the scenes dune_story_d1.js left out, in any order.
// Only data. The minutes are estimated from distances and counts (docs/BOOKS_COVERAGE.md, 9.2).

Object.assign(OPS_PLACES, {
  // an empty flat at the foot of the sietch, and the caves where nobody lives any more
  lure: { planet: 'arrakis', from: 'sietch', near: 120, far: 180 },
  refuge: { planet: 'arrakis', from: 'sietch', near: 320, far: 420, rock: true },
  // Caladan under Count Fenring: a fishing hamlet, the dead Duke's castle, and a cove between the two
  hamlet: { planet: 'caladan', find: 'caladan_hamlet' },
  castle: { planet: 'caladan', find: 'caladan_keep' },
  cove: { planet: 'caladan', from: 'hamlet', near: 90, far: 130 }
})

Object.assign(OPS, {
  // the fighters are gone with Muad'Dib and the Sardaukar come: close the galleries, or empty them behind a false drum
  d1_sietch: {
    era: 1, house: 'fremen', solari: 220, rep: 7, hunt: true,
    win: { aim: { fremen: 4 }, pool: { corrino: -3 } },
    lose: { aim: { fremen: -2 }, pool: {} },
    ways: {
      stay: [
        opsStep('elders', 'calm', 'sietch', ['colony'], 2, { item: OPS_WATER, troops: ['fremen_warrior', 'fremen_rifleman'], guards: 5 }),
        opsStep('galleries', 'build', 'sietch', ['builder'], 2, { block: 'iron_bars', count: 14 }),
        opsStep('infirmary', 'give', 'sietch', ['colony'], 5, { items: [[OPS_WOOL, 16], [OPS_WATER, 16]] }),
        opsStep('raid', 'hold', 'sietch', ['fighter'], 10, { sec: 540, waves: 4, guards: 4, troops: ['sardaukar', 'harkonnen_trooper'] }),
        opsStep('child', 'search', 'sietch', ['explorer'], 2, { caches: 6, need: 2, spread: 36 })
      ],
      leave: [
        opsStep('drum', 'use', 'lure', ['explorer'], 3, { caches: 3, item: 'dune:thumper', label: true, sneak: true, spread: 24 }),
        opsStep('people', 'escort', 'refuge', ['fighter', 'explorer'], 3, { from: 'sietch', people: 'fremen_rifleman', radius: 20, wounded: 6, ambush: 5, troops: ['sardaukar', 'harkonnen_rifleman'] }),
        opsStep('water', 'carry', 'refuge', ['colony'], 10, { from: 'sietch', loads: 3, ambush: 4, troops: ['harkonnen_trooper', 'harkonnen_rifleman'] }),
        opsStep('ship', 'clear', 'lure', ['fighter'], 3, { troops: ['sardaukar'], guards: 6 })
      ]
    }
  },
  // Fenring governs Caladan from far away, and his collectors take the fish: cheat the count, or raise the old banner
  d1_caladan: {
    era: 1, house: 'atreides', solari: 240, rep: 7, hunt: true,
    win: { aim: { atreides: 4 }, pool: { corrino: -2 } },
    lose: { aim: { atreides: -2 }, pool: { corrino: 2 } },
    ways: {
      quota: [
        opsStep('hamlet', 'go', 'hamlet', ['explorer'], 5, {}),
        opsStep('table', 'give', 'hamlet', ['colony'], 7, { items: [['minecraft:cooked_cod', 32], [OPS_BREAD, 16]] }),
        opsStep('ledgers', 'use', 'castle', ['explorer'], 3, { caches: 3, item: 'minecraft:paper', label: true, sneak: true, spread: 20, limit: 20 }),
        opsStep('nets', 'carry', 'hamlet', ['colony', 'fighter'], 5, { from: 'cove', loads: 4, ambush: 4, troops: ['corrino_trooper'] })
      ],
      banner: [
        opsStep('veterans', 'calm', 'hamlet', ['colony'], 6, { item: OPS_BREAD, troops: ['atreides_trooper'], guards: 6 }),
        opsStep('banner', 'build', 'castle', ['builder'], 2, { block: '_banner', count: 8 }),
        opsStep('garrison', 'clear', 'castle', ['fighter'], 2, { troops: ['corrino_trooper', 'corrino_trooper', 'sardaukar'], guards: 7 }),
        opsStep('night', 'hold', 'castle', ['fighter'], 7, { sec: 420, waves: 3, guards: 5, troops: ['corrino_trooper', 'sardaukar'] }),
        opsStep('winter', 'give', 'hamlet', ['colony'], 5, { items: [[OPS_WATER, 16], [OPS_WOOL, 16]] })
      ]
    },
    d1_caladan: { hamlet: 'fisher', ledgers: 'margot', nets: 'fisher', veterans: 'fisher', banner: 'gurney', night: 'gurney', winter: 'fisher' }
  }
})

CHAPTERS.push({
  id: 'd1b', era: 1, free: true, parts: ['d1_sietch', 'd1_caladan'],
  voices: {
    d1_sietch: { elders: 'chani', galleries: 'jessica', raid: 'chani', child: 'jessica', drum: 'stilgar', people: 'chani', water: 'jessica', ship: 'stilgar' }
  }
})
