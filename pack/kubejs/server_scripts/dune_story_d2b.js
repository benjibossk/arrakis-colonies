// Operations D2, "Dune Messiah", second set (docs/BOOKS_COVERAGE.md, 6): the scenes dune_story_d2.js left out, in any order.
// Only data. The minutes are estimated from distances and counts (docs/BOOKS_COVERAGE.md, 9.2).

Object.assign(OPS_PLACES, {
  // Salusa Secundus, where Shaddam lives in exile: the parade ground, the prison and a ravine to leave by
  parade: { planet: 'salusa', find: 'salusa_parade' },
  prison: { planet: 'salusa', find: 'salusa_prison' },
  ravine: { planet: 'salusa', from: 'parade', near: 220, far: 300 }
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
        opsStep('orders', 'search', 'parade', ['explorer'], 2, { caches: 7, need: 3, spread: 40 }),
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
  }
})

CHAPTERS.push({
  id: 'd2b', era: 2, free: true, parts: ['d2_salusa'],
  voices: {
    d2_salusa: { ground: 'irulan', stores: 'stilgar', officers: 'bashar', orders: 'irulan', roll: 'irulan', recruits: 'bashar', rations: 'stilgar', return: 'bashar' }
  }
})
