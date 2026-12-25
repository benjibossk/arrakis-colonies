// Chapter C4, "The hidden face" (docs/BOOKS_COVERAGE.md, 5): era of the Emperor Paul, at Arrakeen.
// Only data, like dune_story_c1.js. The deeds answer the two hinges of the era (dune_eras_engine.js).

Object.assign(OPS_PLACES, {
  quarter: { planet: 'arrakis', find: 'veterans_district' },
  // the Keep is some 2000 blocks from the quarter: the witnesses walk to a machine outside the streets
  pickup: { planet: 'arrakis', from: 'quarter', near: 260, far: 380, rock: true },
  temple: { planet: 'arrakis', find: 'alia_temple' },
  keep: { planet: 'arrakis', find: 'imperial_keep' },
  landing: { planet: 'arrakis', find: 'thopter_landing' }
})

Object.assign(OPS, {
  // the veterans' quarter: treat the blinded and let the plot go, or bring the man who knows its names
  c4_veterans: {
    era: 2, house: 'fremen', solari: 200, rep: 7, hunt: true,
    win: { aim: { fremen: 4 }, pool: { fremen: 2 } },
    lose: { aim: { fremen: -2 }, pool: {} },
    deeds: { clinic: 'conspiracy_missed', names: 'conspiracy_found' },
    ways: {
      clinic: [
        opsStep('quarter', 'go', 'quarter', ['explorer'], 10),
        opsStep('blinded', 'search', 'quarter', ['explorer'], 20, { caches: 7, need: 3, spread: 35 }),
        opsStep('beds', 'build', 'quarter', ['builder'], 15, { block: '_bed', count: 6 }),
        opsStep('care', 'give', 'quarter', ['colony'], 15, { items: [[OPS_WOOL, 16], [OPS_WATER, 16]] }),
        opsStep('angry', 'clear', 'quarter', ['fighter'], 12, { troops: ['fremen_warrior'], guards: 6 })
      ],
      names: [
        opsStep('door', 'give', 'quarter', ['colony'], 15, { items: [[OPS_WATER, 12], [OPS_BREAD, 12]] }),
        opsStep('lamps', 'build', 'quarter', ['builder'], 10, { block: 'lantern', count: 6 }),
        opsStep('names', 'search', 'quarter', ['explorer'], 20, { caches: 6, need: 4, spread: 35 }),
        opsStep('witness', 'escort', 'pickup', ['fighter', 'explorer'], 30, { from: 'quarter', people: 'fremen_rifleman', radius: 20, wounded: 3, ambush: 5, troops: ['fremen_warrior', 'fremen_rifleman'] })
      ]
    }
  },
  // the feast of the temple and the gift of the Tleilaxu: trust the ghola, or watch him to the end
  c4_procession: {
    era: 2, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: { corrino: -3 } },
    lose: { aim: { corrino: 2 }, pool: {} },
    deeds: { trust: 'ghola_trusted', refuse: 'ghola_refused' },
    ways: {
      trust: [
        opsStep('banners', 'build', 'temple', ['builder'], 12, { block: '_banner', count: 6 }),
        opsStep('pilgrims', 'calm', 'temple', ['colony'], 15, { item: OPS_BREAD, troops: ['fremen_warrior'], guards: 6 }),
        opsStep('knives', 'search', 'temple', ['explorer'], 15, { caches: 6, need: 3, spread: 30 }),
        opsStep('altar', 'hold', 'temple', ['fighter'], 20, { sec: 360, waves: 3, guards: 4, troops: ['brigand', 'brigand_rifleman'] }),
        opsStep('answer', 'go', 'keep', ['explorer'], 10)
      ],
      refuse: [
        opsStep('gate', 'go', 'keep', ['explorer'], 10),
        opsStep('bars', 'build', 'keep', ['builder'], 15, { block: 'iron_bars', count: 12 }),
        opsStep('guard', 'give', 'keep', ['colony'], 15, { items: [[OPS_WATER, 8], [OPS_BREAD, 8], [OPS_IRON, 8]] }),
        opsStep('ship', 'go', 'landing', ['explorer'], 15),
        opsStep('agents', 'clear', 'landing', ['fighter'], 15, { troops: ['brigand', 'brigand_rifleman', 'sardaukar'], guards: 7 })
      ]
    }
  }
})

CHAPTERS.push({
  id: 'c4', era: 2, parts: ['c4_veterans', 'c4_procession'],
  voices: {
    c4_veterans: { quarter: 'farok', blinded: 'chani', care: 'paul', angry: 'stilgar', door: 'farok', names: 'otheym', witness: 'bijaz' },
    c4_procession: { banners: 'korba', pilgrims: 'alia', altar: 'hayt', answer: 'paul', gate: 'stilgar', guard: 'irulan', agents: 'stilgar' }
  }
})
