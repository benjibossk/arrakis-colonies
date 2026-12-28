// The six written operations. Each has two approaches, one puzzle of its own (dune_written_engine.js) and an end
// that depends on the choice made at the puzzle: the flag replaces the last step (turns) and moves the war (choices).
Object.assign(OPS_PLACES, {
  wr_nursery: { planet: 'arrakis', near: 200, far: 300, rock: true },
  wr_weigh: { planet: 'arrakis', near: 180, far: 280, rock: true },
  wr_line: { planet: 'arrakis', near: 220, far: 320 },
  wr_dinner: { planet: 'arrakis', near: 180, far: 280, rock: true },
  wr_market: { planet: 'arrakis', near: 220, far: 320, rock: true },
  wr_pad: { planet: 'arrakis', near: 240, far: 340 }
})

// the same turn for both ways: at the last step, by the flag
const wrTurns = (ways, turns) => { const out = {}; ways.forEach(w => { out[w] = turns }); return out }
const wrAfter = (place, id, kind, more) => opsStep(id, kind, place, ['colony', 'explorer'], 3, more)

Object.assign(OPS, {
  wr_nursery: {
    era: 1, house: 'fremen', solari: 200, rep: 6, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: {}, pool: {} },
    choices: { tribe: { aim: { fremen: 2 } }, duke: { aim: { atreides: 2 } } },
    turns: wrTurns(['scrap', 'keeper'], [{ when: 'tribe', at: 'report', step: wrAfter('wr_nursery', 'seeds', 'give', { items: [[OPS_BREAD, 8], [OPS_WATER, 4]] }) }]),
    ways: {
      scrap: [
        opsStep('salvagers', 'clear', 'wr_nursery', ['fighter'], 4, { troops: ['brigand', 'brigand_rifleman'], guards: 4 }),
        opsStep('beds', 'wr_valves', 'wr_nursery', ['builder', 'colony'], 6),
        wrAfter('post', 'report', 'go', { radius: 16 })
      ],
      keeper: [
        opsStep('keeper', 'give', 'wr_nursery', ['colony'], 3, { items: [[OPS_WATER, 8]] }),
        opsStep('beds', 'wr_valves', 'wr_nursery', ['builder', 'explorer'], 6),
        wrAfter('post', 'report', 'go', { radius: 16 })
      ]
    }
  },
  wr_weights: {
    era: 1, house: 'harkonnen', solari: 200, rep: 6, hunt: true,
    win: { aim: { harkonnen: 3 }, pool: {} },
    lose: { aim: { harkonnen: -2 }, pool: {} },
    choices: { denounce: { aim: { harkonnen: 1 } }, cover: { aim: { fremen: 2 } } },
    turns: wrTurns(['clerk', 'escort'], [
      { when: 'denounce', at: 'report', step: opsStep('ring', 'clear', 'wr_weigh', ['fighter'], 3, { troops: ['brigand'], guards: 4 }) },
      { when: 'cover', at: 'report', step: wrAfter('wr_weigh', 'refill', 'give', { items: [[OPS_BREAD, 12]] }) }
    ]),
    ways: {
      clerk: [
        opsStep('clerk', 'give', 'wr_weigh', ['colony'], 3, { items: [[OPS_SOLARI, 8]] }),
        opsStep('sacks', 'wr_scales', 'wr_weigh', ['builder', 'explorer'], 6),
        wrAfter('post', 'report', 'go', { radius: 16 })
      ],
      escort: [
        opsStep('yard', 'clear', 'wr_weigh', ['fighter'], 4, { troops: ['harkonnen_trooper'], guards: 3 }),
        opsStep('sacks', 'wr_scales', 'wr_weigh', ['builder', 'colony'], 6),
        wrAfter('post', 'report', 'go', { radius: 16 })
      ]
    }
  },
  wr_truce: {
    era: 2, house: 'atreides', solari: 220, rep: 7, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    choices: { faith: { aim: { corrino: 2 } }, hidden: { aim: { atreides: 2 } } },
    turns: wrTurns(['parley', 'sweep'], [{ when: 'hidden', at: 'report', step: opsStep('found', 'clear', 'wr_line', ['fighter'], 4, { troops: ['corrino_trooper'], guards: 4 }) }]),
    ways: {
      parley: [
        opsStep('water', 'give', 'wr_line', ['colony'], 3, { items: [[OPS_WATER, 8]] }),
        opsStep('line', 'wr_truce', 'wr_line', ['explorer', 'fighter'], 6),
        wrAfter('post', 'report', 'go', { radius: 16 })
      ],
      sweep: [
        opsStep('deserters', 'clear', 'wr_line', ['fighter'], 4, { troops: ['brigand', 'brigand_rifleman'], guards: 4 }),
        opsStep('line', 'wr_truce', 'wr_line', ['explorer', 'builder'], 6),
        wrAfter('post', 'report', 'go', { radius: 16 })
      ]
    }
  },
  wr_supper: {
    era: 3, house: 'corrino', solari: 220, rep: 7, hunt: true,
    win: { aim: { corrino: 3 }, pool: {} },
    lose: { aim: { corrino: -2 }, pool: {} },
    choices: { heir: { aim: { atreides: 2 } }, guard: { aim: { corrino: 2 } } },
    turns: wrTurns(['larder', 'hall'], [{ when: 'guard', at: 'report', step: opsStep('spies', 'clear', 'wr_dinner', ['fighter'], 3, { troops: ['smuggler_trooper'], guards: 4 }) }]),
    ways: {
      larder: [
        opsStep('larder', 'give', 'wr_dinner', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 8]] }),
        opsStep('table', 'wr_table', 'wr_dinner', ['colony', 'explorer'], 6),
        wrAfter('post', 'report', 'go', { radius: 16 })
      ],
      hall: [
        opsStep('boards', 'build', 'wr_dinner', ['builder'], 3, { block: '_slab', count: 10 }),
        opsStep('table', 'wr_table', 'wr_dinner', ['builder', 'colony'], 6),
        wrAfter('post', 'report', 'go', { radius: 16 })
      ]
    }
  },
  wr_bazaar: {
    era: 4, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 2 }, pool: {} },
    lose: { aim: {}, pool: {} },
    choices: { healers: { aim: { fremen: 2 } }, sell: { aim: { harkonnen: 1 } } },
    turns: wrTurns(['toll', 'force'], [{ when: 'healers', at: 'report', step: wrAfter('wr_market', 'sick', 'give', { items: [[OPS_WATER, 12]] }) }]),
    ways: {
      toll: [
        opsStep('toll', 'give', 'wr_market', ['colony'], 3, { items: [[OPS_SOLARI, 12]] }),
        opsStep('lots', 'wr_auction', 'wr_market', ['explorer', 'colony'], 7),
        wrAfter('post', 'report', 'go', { radius: 16 })
      ],
      force: [
        opsStep('doors', 'clear', 'wr_market', ['fighter'], 4, { troops: ['smuggler_trooper'], guards: 4 }),
        opsStep('lots', 'wr_auction', 'wr_market', ['explorer', 'fighter'], 7),
        wrAfter('post', 'report', 'go', { radius: 16 })
      ]
    }
  },
  wr_liftoff: {
    era: 5, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    choices: { cask: { aim: { fremen: 2 } }, crystals: { aim: { atreides: 2 } } },
    turns: wrTurns(['pad', 'fuel'], [
      { when: 'cask', at: 'report', step: opsStep('cache', 'build', 'wr_pad', ['builder'], 3, { block: '_wall', count: 8 }) },
      { when: 'crystals', at: 'report', step: wrAfter('wr_pad', 'trout', 'give', { items: [[OPS_WATER, 12]] }) }
    ]),
    ways: {
      pad: [
        opsStep('raiders', 'clear', 'wr_pad', ['fighter'], 4, { troops: ['brigand', 'brigand_rifleman'], guards: 5 }),
        opsStep('load', 'wr_lighter', 'wr_pad', ['builder', 'colony'], 6),
        wrAfter('post', 'report', 'go', { radius: 16 })
      ],
      fuel: [
        opsStep('fuel', 'give', 'wr_pad', ['colony', 'builder'], 4, { items: [[OPS_IRON, 8], [OPS_COPPER, 8]] }),
        opsStep('load', 'wr_lighter', 'wr_pad', ['explorer', 'colony'], 6),
        wrAfter('post', 'report', 'go', { radius: 16 })
      ]
    }
  }
})

CHAPTERS.push(
  { id: 'wr1', era: 1, free: true, parts: ['wr_nursery', 'wr_weights'], voices: {} },
  { id: 'wr2', era: 2, free: true, parts: ['wr_truce'], voices: {} },
  { id: 'wr3', era: 3, free: true, parts: ['wr_supper'], voices: {} },
  { id: 'wr4', era: 4, free: true, parts: ['wr_bazaar'], voices: {} },
  { id: 'wr5', era: 5, free: true, parts: ['wr_liftoff'], voices: {} })
