// Free missions of eras 2 to 4 (chapters wx2, wx3, wx4, docs/LIVING_STORY.md 6.15). Only data, on the steps of the other
// stories. wx_selim is told as a memory; wx_room is a situation made up from the novel. wx_bronso is in
// dune_written_pages.js, with its one choice.
Object.assign(OPS_PLACES, {
  wx_selim: { planet: 'arrakis', from: 'sietch', near: 300, far: 400 },
  wx_ridge: { planet: 'arrakis', from: 'wx_selim', near: 180, far: 260, rock: true },
  wx_buer: { planet: 'arrakis', from: 'sietch', near: 260, far: 340, rock: true },
  wx_road: { planet: 'arrakis', from: 'wx_buer', near: 160, far: 240, rock: true },
  wx_room: { planet: 'giedi', from: 'e5_keep', near: 200, far: 280 },
  wx_vault: { planet: 'giedi', from: 'wx_room', near: 150, far: 220 }
})

Object.assign(OPS, {
  // A memory of Selim Wormrider, long before the Fremen had that name. The worm is called away, never ridden here
  wx_selim: {
    era: 2, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -1 }, pool: {} },
    ways: {
      tribe: [
        opsStep('drum', 'sound', 'wx_selim', ['explorer'], 4, { spread: 50, ambush: 3, troops: M3_THIEVES }),
        opsStep('stores', 'search', 'wx_selim', ['explorer', 'colony'], 4, { caches: 6, need: 3, spread: 28 }),
        opsStep('lure', 'cross', 'wx_ridge', ['explorer', 'fighter'], 5, { from: 'wx_selim', ambush: 3, troops: M3_THIEVES, limit: 9 }),
        opsStep('share', 'give', 'wx_ridge', ['colony'], 3, { items: [[OPS_WATER, 12], [OPS_BREAD, 10]] }),
        opsStep('camp', 'build', 'wx_ridge', ['builder'], 3, { block: '_slab', count: 14 })
      ],
      merchants: [
        opsStep('drum', 'sound', 'wx_selim', ['explorer'], 4, { spread: 50, ambush: 3, troops: M3_THIEVES }),
        opsStep('lure', 'cross', 'wx_ridge', ['explorer'], 5, { from: 'wx_selim', ambush: 3, troops: M3_THIEVES, limit: 9 }),
        opsStep('raid', 'ambush', 'wx_ridge', ['fighter', 'explorer'], 6, { troops: ['smuggler_trooper'], guards: 6, friends: 'fremen_warrior' }),
        opsStep('share', 'give', 'wx_ridge', ['colony'], 3, { items: [[OPS_WATER, 14]] }),
        opsStep('camp', 'build', 'wx_ridge', ['builder'], 3, { block: '_wall', count: 12 })
      ]
    }
  },
  // Stilgar's kinsman Buer Agarves carries what betrays them without knowing it
  wx_buer: {
    era: 3, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    ways: {
      find: [
        opsStep('baggage', 'search', 'wx_buer', ['explorer', 'colony'], 5, { caches: 7, need: 4, spread: 28 }),
        opsStep('families', 'escort', 'wx_road', ['explorer', 'fighter', 'colony'], 6, { from: 'wx_buer', people: 'fremen_warrior', radius: 20, wounded: 5, friends: 1, ambush: 3, troops: ['atreides_trooper'] }),
        opsStep('screen', 'build', 'wx_road', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('water', 'give', 'wx_road', ['colony'], 3, { items: [[OPS_WATER, 16]] })
      ],
      hold: [
        opsStep('stand', 'hold', 'wx_buer', ['fighter'], 6, { sec: 300, waves: 2, guards: 4, troops: ['atreides_trooper'] }),
        opsStep('families', 'escort', 'wx_road', ['explorer', 'fighter', 'colony'], 6, { from: 'wx_buer', people: 'fremen_warrior', radius: 20, wounded: 5, friends: 1, ambush: 3, troops: ['atreides_trooper'] }),
        opsStep('screen', 'build', 'wx_road', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('water', 'give', 'wx_road', ['colony'], 3, { items: [[OPS_WATER, 12], [OPS_BREAD, 8]] })
      ]
    }
  },
  // On Ix (the ground of Giedi Prime stands for it) a room is being built where a seer cannot look
  wx_room: {
    era: 4, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -1 }, pool: {} },
    ways: {
      records: [
        opsStep('hum', 'sound', 'wx_room', ['explorer'], 4, { spread: 46, ambush: 3, troops: M3_THIEVES }),
        opsStep('watch', 'spy', 'wx_room', ['explorer', 'fighter'], 4, { ambush: 3, troops: M3_THIEVES }),
        opsStep('dome', 'dome', 'wx_room', ['fighter'], 5, { troops: M3_THIEVES, guards: 5 }),
        opsStep('files', 'search', 'wx_vault', ['explorer'], 4, { caches: 6, need: 3, spread: 28 }),
        opsStep('frame', 'build', 'wx_vault', ['builder'], 3, { block: '_stairs', count: 10 }),
        opsStep('water', 'give', 'wx_vault', ['colony'], 3, { items: [[OPS_WATER, 12]] })
      ],
      workers: [
        opsStep('hum', 'sound', 'wx_room', ['explorer'], 4, { spread: 46, ambush: 3, troops: M3_THIEVES }),
        opsStep('draw', 'lure', 'wx_room', ['fighter'], 5, { troops: M3_THIEVES, guards: 5 }),
        opsStep('crew', 'escort', 'wx_vault', ['explorer', 'fighter', 'colony'], 6, { from: 'wx_room', people: 'smuggler_trooper', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: M3_THIEVES }),
        opsStep('seal', 'build', 'wx_vault', ['builder'], 3, { block: '_wall', count: 16 }),
        opsStep('water', 'give', 'wx_vault', ['colony'], 3, { items: [[OPS_WATER, 12], [OPS_BREAD, 8]] })
      ]
    },
    turns: {
      records: [
        { when: 'spy.guards', at: 'dome', step: opsStep('dome', 'dome', 'wx_room', ['fighter'], 4, { troops: M3_THIEVES, guards: 3 }) },
        { when: 'spy.road', at: 'files', step: opsStep('files', 'search', 'wx_vault', ['explorer'], 3, { caches: 4, need: 2, spread: 20 }) },
        { when: 'spy.stores', at: 'frame', step: opsStep('frame', 'build', 'wx_vault', ['builder'], 2, { block: '_stairs', count: 5 }) }
      ]
    }
  }
})

CHAPTERS.push(
  { id: 'wx2', era: 2, free: true, parts: ['wx_selim'], voices: { wx_selim: { drum: 'wx_teller', lure: 'wx_teller' } } },
  { id: 'wx3', era: 3, free: true, parts: ['wx_buer'], voices: { wx_buer: { baggage: 'stilgar', stand: 'stilgar', families: 'stilgar' } } },
  { id: 'wx4', era: 4, free: true, parts: ['wx_room'], voices: { wx_room: { hum: 'wx_ixian', crew: 'wx_ixian', files: 'wx_ixian' } } }
)
