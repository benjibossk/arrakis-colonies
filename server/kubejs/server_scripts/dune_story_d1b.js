// Operations D1, "Dune", second set (docs/BOOKS_COVERAGE.md, 6): the scenes dune_story_d1.js left out, in any order.
// Only data. The minutes are estimated from distances and counts (docs/BOOKS_COVERAGE.md, 9.2).

Object.assign(OPS_PLACES, {
  // an empty flat at the foot of the sietch, and the caves where nobody lives any more
  lure: { planet: 'arrakis', from: 'sietch', near: 120, far: 180 },
  overhang: { planet: 'arrakis', from: 'sietch', near: 320, far: 420, rock: true },
  // Caladan under Count Fenring: a fishing hamlet, the dead Duke's castle, and a cove between the two
  hamlet: { planet: 'caladan', find: 'caladan_hamlet' },
  castle: { planet: 'caladan', find: 'caladan_keep' },
  cove: { planet: 'caladan', from: 'hamlet', near: 90, far: 130 },
  // the Count's camp: in sight of the castle, outside its town (its far corner is 229 blocks from the middle of the castle), where nobody fights or builds
  count: { planet: 'caladan', from: 'castle', near: 245, far: 320 },
  // a memory: Ginaz and Grumman are not worlds of the pack, so it borrows the shore of Caladan and a pavilion of Kaitain
  boats: { planet: 'caladan', from: 'castle', near: 245, far: 320 },
  pavilion: { planet: 'kaitain', find: 'kaitain_pavilion' }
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
        opsStep('drum', 'use', 'lure', ['explorer', 'builder'], 3, { caches: 3, item: 'dune:thumper', label: true, sneak: true, spread: 24 }),
        opsStep('people', 'escort', 'overhang', ['fighter', 'explorer'], 3, { from: 'sietch', people: 'fremen_rifleman', radius: 20, wounded: 6, ambush: 5, troops: ['sardaukar', 'harkonnen_rifleman'] }),
        opsStep('water', 'carry', 'overhang', ['colony'], 10, { from: 'sietch', loads: 3, ambush: 4, troops: ['harkonnen_trooper', 'harkonnen_rifleman'] }),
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
        opsStep('ledgers', 'use', 'count', ['explorer', 'builder'], 3, { caches: 3, item: 'minecraft:paper', label: true, sneak: true, spread: 20 }),
        opsStep('nets', 'carry', 'hamlet', ['colony', 'fighter'], 5, { from: 'cove', loads: 4, ambush: 4, troops: ['corrino_trooper'] })
      ],
      banner: [
        opsStep('veterans', 'calm', 'hamlet', ['colony'], 6, { item: OPS_BREAD, troops: ['atreides_trooper'], guards: 6 }),
        opsStep('banner', 'build', 'count', ['builder'], 2, { block: '_banner', count: 8 }),
        opsStep('garrison', 'clear', 'count', ['fighter', 'explorer'], 2, { troops: ['corrino_trooper', 'corrino_trooper', 'sardaukar'], guards: 7 }),
        opsStep('night', 'hold', 'count', ['fighter'], 7, { sec: 420, waves: 3, guards: 5, troops: ['corrino_trooper', 'sardaukar'] }),
        opsStep('winter', 'give', 'hamlet', ['colony'], 5, { items: [[OPS_WATER, 16], [OPS_WOOL, 16]] })
      ]
    }
  },
  // the school of Ginaz against House Moritani, as Duncan Idaho told it: fight with the last pupils, or win before the Houses
  d1_ginaz: {
    era: 1, house: 'atreides', solari: 240, rep: 7, hunt: true,
    win: { aim: { atreides: 3 }, pool: { corrino: -2 } },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      blades: [
        opsStep('shore', 'go', 'castle', ['explorer'], 5, {}),
        opsStep('swords', 'give', 'castle', ['builder', 'colony'], 3, { items: [['minecraft:iron_sword', 6], [OPS_WATER, 12]] }),
        opsStep('duel', 'clear', 'castle', ['fighter'], 1, { troops: ['brigand'], guards: 3 }),
        opsStep('lesson', 'hold', 'castle', ['fighter'], 9, { sec: 480, waves: 4, guards: 4, troops: ['brigand', 'brigand_rifleman'] }),
        opsStep('pupils', 'escort', 'boats', ['fighter', 'explorer'], 2, { from: 'castle', people: 'atreides_trooper', radius: 18, wounded: 5, ambush: 5, troops: ['brigand', 'brigand_rifleman'] })
      ],
      law: [
        opsStep('court', 'go', 'pavilion', ['explorer'], 5, {}),
        opsStep('proofs', 'search', 'pavilion', ['explorer'], 2, { caches: 7, need: 4, spread: 40 }),
        opsStep('plates', 'use', 'pavilion', ['explorer', 'builder'], 3, { caches: 4, item: 'minecraft:paper', label: true, sneak: true, spread: 26, limit: 20 }),
        opsStep('sons', 'calm', 'pavilion', ['colony'], 1, { item: OPS_WATER, troops: ['atreides_trooper'], guards: 6 }),
        opsStep('answer', 'clear', 'pavilion', ['fighter'], 2, { troops: ['brigand', 'brigand', 'brigand_rifleman'], guards: 7 })
      ]
    }
  }
})

CHAPTERS.push({
  id: 'd1b', era: 1, free: true, parts: ['d1_sietch', 'd1_caladan', 'd1_ginaz'],
  voices: {
    d1_sietch: { elders: 'chani', galleries: 'jessica', raid: 'chani', child: 'jessica', drum: 'stilgar', people: 'chani', water: 'jessica', ship: 'stilgar' },
    d1_caladan: { hamlet: 'fisher', ledgers: 'margot', nets: 'fisher', veterans: 'fisher', banner: 'gurney', night: 'gurney', winter: 'fisher' },
    d1_ginaz: { shore: 'idaho', swords: 'idaho', duel: 'moritani', lesson: 'idaho', pupils: 'idaho', court: 'jessica', proofs: 'jessica', plates: 'jessica', sons: 'idaho', answer: 'moritani' }
  }
})
