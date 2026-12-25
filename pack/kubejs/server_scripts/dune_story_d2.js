// Operations D2, the Jihad (docs/BOOKS_COVERAGE.md, 6): far worlds, in any order. Only data, like dune_story_c1.js.

Object.assign(OPS_PLACES, {
  plain: { planet: 'enfeil', find: 'enfeil_battlefield' },
  spring: { planet: 'enfeil', from: 'plain', near: 150, far: 220 },
  court: { planet: 'kaitain', find: 'kaitain_theatre' }
})

Object.assign(OPS, {
  // a town of Enfeil that will not open: win it with water, or with an assault
  d2_siege: {
    era: 2, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: { corrino: -2 } },
    lose: { aim: { fremen: -2 }, pool: {} },
    ways: {
      wells: [
        opsStep('plain', 'go', 'plain', ['explorer'], 15),
        opsStep('seep', 'search', 'spring', ['explorer'], 15, { caches: 5, need: 2, spread: 40 }),
        opsStep('basins', 'build', 'spring', ['builder'], 15, { block: 'cauldron', count: 6 }),
        opsStep('water', 'carry', 'plain', ['colony', 'fighter'], 25, { from: 'spring', loads: 5, ambush: 4, troops: ['brigand', 'brigand_rifleman'] }),
        opsStep('town', 'calm', 'plain', ['colony'], 10, { item: OPS_WATER, troops: ['brigand'], guards: 6 })
      ],
      storm: [
        opsStep('stores', 'give', 'post', ['colony'], 15, { items: [[OPS_BREAD, 24], [OPS_IRON, 12]] }),
        opsStep('plain', 'go', 'plain', ['explorer'], 15),
        opsStep('works', 'build', 'plain', ['builder'], 15, { block: '_wall', count: 16 }),
        opsStep('sortie', 'hold', 'plain', ['fighter'], 25, { sec: 420, waves: 3, guards: 5, troops: ['brigand', 'brigand_rifleman'] }),
        opsStep('gate', 'clear', 'plain', ['fighter'], 10, { troops: ['brigand', 'brigand_rifleman'], guards: 6 })
      ]
    }
  },
  // Kaitain is taken, and our own soldiers plunder it: feed them, or stand between them and the town
  d2_city: {
    era: 2, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: { corrino: 2 } },
    lose: { aim: { corrino: 2 }, pool: {} },
    ways: {
      bread: [
        opsStep('court', 'go', 'court', ['explorer'], 15),
        opsStep('kitchen', 'give', 'court', ['colony'], 15, { items: [[OPS_BREAD, 32]] }),
        opsStep('soldiers', 'calm', 'court', ['colony'], 15, { item: OPS_BREAD, troops: ['fremen_warrior'], guards: 8 }),
        opsStep('books', 'build', 'court', ['builder'], 15, { block: 'bookshelf', count: 8 }),
        opsStep('looters', 'clear', 'court', ['fighter'], 12, { troops: ['brigand', 'brigand_rifleman'], guards: 6 })
      ],
      law: [
        opsStep('proof', 'search', 'court', ['explorer'], 25, { caches: 7, need: 4, spread: 35 }),
        opsStep('fence', 'build', 'court', ['builder'], 15, { block: '_fence', count: 16 }),
        opsStep('pay', 'give', 'court', ['colony'], 15, { items: [[OPS_SOLARI, 60], [OPS_WATER, 12]] }),
        opsStep('night', 'hold', 'court', ['fighter'], 25, { sec: 360, waves: 3, guards: 4, troops: ['fremen_warrior'] })
      ]
    }
  }
})

CHAPTERS.push({
  id: 'd2', era: 2, free: true, parts: ['d2_siege', 'd2_city'],
  voices: {
    d2_siege: { plain: 'stilgar', seep: 'farok', water: 'farok', town: 'elder', sortie: 'stilgar', gate: 'elder' },
    d2_city: { court: 'irulan', soldiers: 'stilgar', books: 'irulan', proof: 'irulan', pay: 'korba', night: 'stilgar' }
  }
})
