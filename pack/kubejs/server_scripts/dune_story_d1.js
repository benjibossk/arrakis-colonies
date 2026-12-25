// Operations D1, "Dune" (docs/BOOKS_COVERAGE.md, 6): scenes beside the first novel, in any order.
// Only data, like dune_story_c1.js.

Object.assign(OPS_PLACES, {
  // the rocks and the cave of the flight, within reach of the station
  refuge: { planet: 'arrakis', from: 'station_a', near: 300, far: 420, rock: true },
  arena: { planet: 'giedi', find: 'giedi_arena' }
})

Object.assign(OPS, {
  // the night of the ecological station: hold the door with Idaho, or bring the notes out by the tunnel
  d1_station: {
    era: 1, house: 'atreides', solari: 200, rep: 6, hunt: true,
    win: { aim: { atreides: 3 }, pool: { corrino: -3 } },
    lose: { aim: { corrino: 2 }, pool: {} },
    ways: {
      doors: [
        opsStep('station', 'go', 'station_a', ['explorer'], 10),
        opsStep('bars', 'build', 'station_a', ['builder'], 15, { block: '_wall', count: 16 }),
        opsStep('shield', 'give', 'station_a', ['colony'], 15, { items: [[OPS_COPPER, 12], [OPS_WIRE, 12]] }),
        opsStep('door', 'hold', 'station_a', ['fighter'], 25, { sec: 420, waves: 3, guards: 3, grip: 120, troops: ['sardaukar'] }),
        opsStep('leave', 'go', 'refuge', ['explorer'], 10, { limit: 10 })
      ],
      tunnel: [
        opsStep('notes', 'search', 'station_a', ['explorer'], 20, { caches: 6, need: 2, spread: 30 }),
        opsStep('lamps', 'build', 'station_a', ['builder'], 10, { block: 'lantern', count: 6 }),
        opsStep('cases', 'carry', 'refuge', ['colony', 'fighter'], 20, { from: 'station_a', loads: 3, ambush: 4, troops: ['sardaukar'] }),
        opsStep('hunters', 'clear', 'refuge', ['fighter'], 10, { troops: ['sardaukar'], guards: 3 }),
        opsStep('rest', 'give', 'refuge', ['colony'], 15, { items: [[OPS_BREAD, 16], [OPS_WATER, 12]] })
      ]
    }
  },
  // the arena of Giedi Prime: free the men of the Duke, or play the game of Hawat with the na-Baron
  d1_arena: {
    era: 1, house: 'atreides', solari: 220, rep: 7, hunt: true,
    win: { aim: { harkonnen: -4 }, pool: { atreides: 2, harkonnen: -2 } },
    lose: { aim: { harkonnen: 2 }, pool: {} },
    ways: {
      free: [
        opsStep('pass', 'give', 'post', ['colony'], 15, { items: [[OPS_SOLARI, 60], [OPS_WIRE, 8]] }),
        opsStep('arena', 'go', 'arena', ['explorer'], 15),
        opsStep('cells', 'search', 'arena', ['explorer'], 15, { caches: 6, need: 2, spread: 28 }),
        opsStep('locks', 'use', 'arena', ['builder'], 15, { caches: 3, item: OPS_WIRE, label: true, sneak: true, spread: 24 }),
        opsStep('guards', 'clear', 'arena', ['fighter'], 15, { troops: ['harkonnen_overseer', 'harkonnen_trooper'], guards: 8 })
      ],
      feyd: [
        opsStep('gift', 'give', 'post', ['colony'], 15, { items: [[OPS_SOLARI, 40], [OPS_BREAD, 16]] }),
        opsStep('arena', 'go', 'arena', ['explorer'], 15),
        opsStep('orders', 'use', 'arena', ['explorer'], 15, { caches: 3, item: 'minecraft:paper', label: true, sneak: true, spread: 28, limit: 15 }),
        opsStep('banners', 'build', 'arena', ['builder'], 10, { block: '_banner', count: 4 }),
        opsStep('witness', 'clear', 'arena', ['fighter'], 15, { troops: ['harkonnen_overseer', 'harkonnen_trooper'], guards: 4 }),
        opsStep('report', 'go', 'post', ['explorer'], 10)
      ]
    }
  }
})

CHAPTERS.push({
  id: 'd1', era: 1, free: true, parts: ['d1_station', 'd1_arena'],
  voices: {
    d1_station: { station: 'kynes', bars: 'idaho', door: 'idaho', leave: 'jessica', notes: 'kynes', cases: 'idaho' },
    d1_arena: { arena: 'hawat', cells: 'hawat', locks: 'gladiator', guards: 'gladiator', orders: 'hawat', banners: 'feyd', witness: 'feyd' }
  }
})
