// The two written operations. Each has two approaches, one puzzle of its own (dune_written_engine.js) and an end
// that depends on the choice made at the puzzle: the flag replaces the last step (turns) and moves the war (choices).
Object.assign(OPS_PLACES, {
  wr_nursery: { planet: 'arrakis', near: 200, far: 300, rock: true },
  wr_weigh: { planet: 'arrakis', near: 180, far: 280, rock: true }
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
  }
})

CHAPTERS.push(
  { id: 'wr1', era: 1, free: true, parts: ['wr_nursery', 'wr_weights'], voices: {} })
