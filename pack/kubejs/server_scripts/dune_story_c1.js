// Chapter C1, "The poisoned gift" (docs/BOOKS_COVERAGE.md, 9): three operations in order, about four hours.
// Only data: the operations run with dune_ops.js, the order and the voices with dune_eras.js.
// Loads after dune_ops_engine.js and dune_eras_engine.js (name order). The sabotage itself is ours.

Object.assign(OPS, {
  // the palace and the town the Harkonnens left behind: traps in the house, workers without a roof
  c1_house: {
    era: 1, house: 'atreides', solari: 140, rep: 5, hunt: true,
    win: { aim: { atreides: 3 }, pool: { atreides: 2 } },
    lose: { aim: { harkonnen: 2 }, pool: {} },
    ways: {
      palace: [
        opsStep('lamps', 'build', 'post', ['builder'], 10, { block: 'lantern', count: 8 }),
        opsStep('roof', 'build', 'post', ['builder', 'colony'], 15, { block: '_bed', count: 4 }),
        opsStep('table', 'give', 'post', ['colony'], 20, { items: [[OPS_BREAD, 24], [OPS_WATER, 12]] }),
        opsStep('signal', 'go', 'cave', ['explorer'], 15, { radius: 32 }),
        opsStep('cell', 'clear', 'cave', ['fighter'], 15, { troops: ['harkonnen_trooper', 'harkonnen_rifleman'], guards: 5 })
      ],
      servants: [
        opsStep('sietch', 'go', 'sietch', ['explorer'], 20, { radius: 40 }),
        opsStep('water', 'give', 'sietch', ['colony'], 20, { items: [[OPS_WATER, 20]] }),
        opsStep('signal', 'go', 'cave', ['explorer'], 15, { radius: 32 }),
        opsStep('cell', 'clear', 'cave', ['fighter'], 10, { troops: ['harkonnen_trooper'], guards: 4 }),
        opsStep('roof', 'build', 'post', ['builder', 'colony'], 15, { block: '_bed', count: 4 })
      ]
    }
  },
  // the harvesters of the Duke break down one after another: find the part that was changed
  c1_harvester: {
    era: 1, house: 'atreides', solari: 160, rep: 5, hunt: true,
    win: { aim: { atreides: 4, harkonnen: -3 }, pool: { atreides: 2 } },
    lose: { aim: { harkonnen: 3 }, pool: {} },
    ways: {
      workshop: [
        opsStep('wreck', 'go', 'station_a', ['explorer'], 15, { radius: 40 }),
        opsStep('parts', 'give', 'station_a', ['builder', 'colony'], 25, { items: [[OPS_IRON, 24], [OPS_COPPER, 16], [OPS_WIRE, 12]] }),
        opsStep('ambush', 'clear', 'station_a', ['fighter'], 15, { troops: ['harkonnen_trooper', 'harkonnen_rifleman'], guards: 7 }),
        opsStep('mast', 'build', 'station_a', ['builder'], 10, { block: '_rod', count: 4 }),
        opsStep('report', 'go', 'post', ['explorer'], 15, { radius: 16 })
      ],
      smugglers: [
        opsStep('camp', 'go', 'cave', ['explorer'], 15, { radius: 32 }),
        opsStep('price', 'give', 'cave', ['colony'], 15, { items: [[OPS_SOLARI, 48], [OPS_WATER, 8]] }),
        opsStep('wreck', 'go', 'station_a', ['explorer'], 15, { radius: 40 }),
        opsStep('ambush', 'clear', 'station_a', ['fighter'], 10, { troops: ['harkonnen_trooper'], guards: 5 }),
        opsStep('parts', 'give', 'station_a', ['builder'], 20, { items: [[OPS_IRON, 16], [OPS_COPPER, 8]] })
      ]
    }
  },
  // the officer who laid the traps waits in a testing station: the night he is found
  c1_officer: {
    era: 1, house: 'atreides', solari: 160, rep: 6, hunt: true,
    win: { aim: { atreides: 5, harkonnen: -5 }, pool: { harkonnen: -3 } },
    lose: { aim: { harkonnen: 3 }, pool: { atreides: -2 } },
    ways: {
      storm: [
        opsStep('kit', 'give', 'post', ['colony', 'builder'], 20, { items: [[OPS_BREAD, 16], [OPS_WOOL, 8], [OPS_IRON, 12]] }),
        opsStep('station', 'go', 'station_b', ['explorer'], 20, { radius: 40 }),
        opsStep('officer', 'clear', 'station_b', ['fighter'], 20, { troops: ['harkonnen_overseer', 'harkonnen_trooper', 'harkonnen_rifleman'], guards: 7 }),
        opsStep('mast', 'build', 'station_b', ['builder'], 10, { block: '_rod', count: 3 }),
        opsStep('home', 'go', 'post', ['explorer'], 15, { radius: 16 })
      ],
      patience: [
        opsStep('sietch', 'go', 'sietch', ['explorer'], 15, { radius: 40 }),
        opsStep('gift', 'give', 'sietch', ['colony', 'builder'], 20, { items: [[OPS_WATER, 16]] }),
        opsStep('station', 'go', 'station_b', ['explorer'], 20, { radius: 40 }),
        opsStep('officer', 'clear', 'station_b', ['fighter'], 15, { troops: ['harkonnen_overseer', 'harkonnen_trooper'], guards: 4 }),
        opsStep('home', 'go', 'post', ['explorer'], 15, { radius: 16 })
      ]
    }
  }
})

// who speaks when a step begins (docs/VOICES_LATER_ERAS.md): dune.era.line.<operation>.<step>
CHAPTERS.push({
  id: 'c1', era: 1, parts: ['c1_house', 'c1_harvester', 'c1_officer'],
  voices: {
    c1_house: { lamps: 'hawat', roof: 'gurney', table: 'mapes', sietch: 'mapes', water: 'mapes', signal: 'margot', cell: 'gurney' },
    c1_harvester: { wreck: 'kynes', camp: 'tuek', price: 'tuek', parts: 'hawat', ambush: 'gurney', mast: 'kynes', report: 'yueh' },
    c1_officer: { kit: 'yueh', sietch: 'mapes', gift: 'mapes', station: 'kynes', officer: 'gurney', mast: 'hawat', home: 'yueh' }
  }
})
