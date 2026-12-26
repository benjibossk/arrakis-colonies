// Six free missions of eras 1 to 3 (chapters r1 to r3, docs/LIVING_STORY.md 6.13). Only data; the four new kinds of step are in
// dune_story_r0.js (rules) and dune_ops_acts7.js (game). In each era the first is mainly for the explorer, the second mainly for the fighter.
Object.assign(OPS, {
  // A desert kit saved Paul and his mother. Smugglers buried twenty more of them: dig in the storm, or read the ground
  r1_fremkit: {
    era: 1, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: {} },
    lose: { aim: { fremen: -1 }, pool: {} },
    turns: {
      storm: [{ when: 'gale.clean', at: 'diggers', step: opsStep('diggers', 'clear', 'm1_hollow', ['fighter'], 2, { troops: M3_THIEVES, guards: 3 }) }],
      chart: [{ when: 'survey.clean', at: 'cache', step: opsStep('cache', 'search', 'm1_hollow', ['explorer'], 2, { caches: 5, need: 2, spread: 20 }) }]
    },
    ways: {
      storm: [
        opsStep('kits', 'gale', 'm1_hollow', ['explorer', 'fighter'], 6, { ambush: 3, troops: M3_THIEVES }),
        opsStep('diggers', 'clear', 'm1_hollow', ['fighter'], 3, { troops: M3_THIEVES, guards: 6 }),
        opsStep('crew', 'give', 'm1_hollow', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_BREAD, 12]] }),
        opsStep('store', 'build', 'm1_hollow', ['builder'], 3, { block: '_slab', count: 14 })
      ],
      chart: [
        opsStep('ground', 'survey', 'm1_hollow', ['explorer', 'fighter'], 5, { ambush: 3, troops: M3_THIEVES }),
        opsStep('cache', 'search', 'm1_hollow', ['explorer'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('walk', 'cross', 'p1_shelf', ['explorer'], 6, { from: 'm1_hollow', ambush: 3, troops: M3_THIEVES }),
        opsStep('halt', 'build', 'p1_shelf', ['builder', 'colony'], 3, { block: '_wall', count: 14 })
      ]
    }
  },
  // Harkonnen officers sleep under a shield in the open rock. Every worm of the region hears it
  r1_shield: {
    era: 1, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3, fremen: 2, harkonnen: -3 }, pool: {} },
    lose: { aim: { harkonnen: 2 }, pool: {} },
    turns: {
      shield: [{ when: 'dome.quick', at: 'relief', step: opsStep('relief', 'clear', 'm1_burrow', ['fighter'], 2, { troops: M3_BRAVOS, guards: 4 }) }],
      lines: [{ when: 'press.clean', at: 'rider', step: opsStep('rider', 'chase', 'm1_gully', ['explorer'], 3, { runner: 'harkonnen_trooper', ambush: 1, troops: M3_BRAVOS }) }]
    },
    ways: {
      shield: [
        opsStep('sleepers', 'dome', 'm1_burrow', ['fighter', 'explorer'], 5, { troops: M3_BRAVOS, guards: 5 }),
        opsStep('relief', 'clear', 'm1_burrow', ['fighter'], 3, { troops: M3_BRAVOS, guards: 7 }),
        opsStep('prisoners', 'escort', 'm1_burrow', ['explorer', 'fighter', 'colony'], 5, { from: 'm1_gully', people: 'atreides_trooper', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: M3_BRAVOS }),
        opsStep('burial', 'build', 'm1_burrow', ['builder'], 3, { block: '_wall', count: 14 })
      ],
      lines: [
        opsStep('trenches', 'press', 'm1_gully', ['fighter', 'explorer'], 6, { troops: P1_CREWS, guards: 4, friends: 'fremen_rifleman' }),
        opsStep('rider', 'chase', 'm1_gully', ['explorer'], 4, { runner: 'harkonnen_trooper', ambush: 2, troops: M3_BRAVOS }),
        opsStep('thirst', 'give', 'm1_gully', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_BREAD, 12]] }),
        opsStep('rampart', 'build', 'm1_gully', ['builder'], 3, { block: '_slab', count: 14 })
      ]
    }
  },
  // Sembou bought its peace with a treaty. Its envoys come to have it sealed on Arrakis: find them level ground, or light them down
  r2_treaty: {
    era: 2, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      field: [{ when: 'survey.clean', at: 'pad', step: opsStep('pad', 'build', 'drop', ['builder'], 2, { block: '_slab', count: 8 }) }],
      beacon: [{ when: 'gale.clean', at: 'wreckers', step: opsStep('wreckers', 'clear', 'p2_ledge', ['fighter'], 2, { troops: M3_THIEVES, guards: 3 }) }]
    },
    ways: {
      field: [
        opsStep('level', 'survey', 'drop', ['explorer', 'builder'], 5, { ambush: 3, troops: M3_THIEVES }),
        opsStep('pad', 'build', 'drop', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('envoys', 'escort', 'p2_ledge', ['explorer', 'fighter'], 5, { from: 'drop', people: 'corrino_trooper', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: M3_THIEVES }),
        opsStep('clauses', 'terms', 'p2_ledge', ['colony'], 5, { people: 'fremen_rifleman' })
      ],
      beacon: [
        opsStep('masts', 'gale', 'p2_ledge', ['explorer', 'builder'], 6, { ambush: 3, troops: M3_THIEVES }),
        opsStep('wreckers', 'clear', 'p2_ledge', ['fighter'], 3, { troops: M3_THIEVES, guards: 6 }),
        opsStep('fires', 'relay', 'p2_ledge', ['builder', 'explorer'], 6, { from: 'drop', ambush: 3, troops: M3_THIEVES }),
        opsStep('table', 'give', 'p2_ledge', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_BREAD, 16]] })
      ]
    }
  },
  // Molitor, one of the named battles of the Jihad. The ground of Salusa stands in for it
  r2_molitor: {
    era: 2, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 4, corrino: -2 }, pool: {} },
    lose: { aim: { corrino: 2 }, pool: {} },
    turns: {
      ridge: [{ when: 'press.clean', at: 'fallen', step: opsStep('fallen', 'escort', 'ravine', ['explorer', 'fighter', 'colony'], 3, { from: 'parade', people: 'fremen_warrior', radius: 20, wounded: 2, friends: 1, ambush: 2, troops: P1_IMPERIAL }) }],
      staff: [
        { when: 'spy.guards', at: 'staff', step: opsStep('staff', 'dome', 'parade', ['fighter', 'builder'], 4, { troops: ['corrino_trooper'], guards: 3 }) },
        { when: 'spy.stores', at: 'conscripts', step: opsStep('conscripts', 'calm', 'parade', ['colony'], 2, { item: OPS_WATER, troops: ['corrino_trooper'], guards: 4 }) },
        { when: 'dome.quick', at: 'orders', step: opsStep('orders', 'search', 'parade', ['explorer'], 2, { caches: 4, need: 1, spread: 20 }) },
        { when: 'spy.road', at: 'orders', step: opsStep('orders', 'search', 'parade', ['explorer'], 3, { caches: 5, need: 2, spread: 20 }) }
      ]
    },
    ways: {
      ridge: [
        opsStep('ridge', 'press', 'ravine', ['fighter', 'explorer'], 6, { troops: ['corrino_trooper', 'sardaukar'], guards: 4, friends: 'fremen_rifleman' }),
        opsStep('fallen', 'escort', 'ravine', ['explorer', 'fighter', 'colony'], 5, { from: 'parade', people: 'fremen_warrior', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: P1_IMPERIAL }),
        opsStep('drink', 'give', 'ravine', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_BREAD, 16]] }),
        opsStep('names', 'build', 'ravine', ['builder'], 3, { block: '_wall', count: 14 })
      ],
      staff: [
        opsStep('watch', 'spy', 'parade', ['explorer', 'fighter'], 5, { ambush: 3, troops: P1_IMPERIAL }),
        opsStep('staff', 'dome', 'parade', ['fighter', 'builder'], 5, { troops: ['corrino_trooper', 'sardaukar'], guards: 5 }),
        opsStep('orders', 'search', 'parade', ['explorer'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('conscripts', 'calm', 'parade', ['colony'], 3, { item: OPS_WATER, troops: ['corrino_trooper'], guards: 6 })
      ]
    }
  },
  // The cast out of Jacurutu poisoned a cistern. Find where clean water could be kept, or cap the wells before the sand is in them
  r3_cistern: {
    era: 3, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    turns: {
      basin: [{ when: 'survey.clean', at: 'poison', step: opsStep('poison', 'search', 'e3_den', ['explorer'], 2, { caches: 5, need: 2, spread: 20 }) }],
      wells: [{ when: 'gale.clean', at: 'watchers', step: opsStep('watchers', 'clear', 'n3_shuloch', ['fighter'], 2, { troops: N1_CASTOUT, guards: 3 }) }]
    },
    ways: {
      basin: [
        opsStep('basin', 'survey', 'e3_den', ['explorer', 'fighter'], 5, { ambush: 3, troops: N1_CASTOUT }),
        opsStep('poison', 'search', 'e3_den', ['explorer'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('drinkers', 'calm', 'e3_den', ['colony'], 3, { item: OPS_WATER, troops: ['fremen_warrior'], guards: 6 }),
        opsStep('cover', 'build', 'e3_den', ['builder'], 3, { block: '_slab', count: 14 })
      ],
      wells: [
        opsStep('caps', 'gale', 'e3_south', ['explorer', 'builder'], 6, { ambush: 3, troops: N1_CASTOUT }),
        opsStep('bearer', 'tail', 'n3_shuloch', ['explorer', 'fighter'], 6, { from: 'e3_south', people: 'fremen_warrior', ambush: 3, troops: N1_CASTOUT }),
        opsStep('watchers', 'clear', 'n3_shuloch', ['fighter'], 3, { troops: N1_CASTOUT, guards: 6 }),
        opsStep('clean_water', 'give', 'n3_shuloch', ['colony'], 4, { items: [[OPS_WATER, 24]] })
      ]
    }
  },
  // The priests of the Regent keep a relic under a shield, and tax those who come to see it
  r3_shrine: {
    era: 3, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3, fremen: 2 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      relic: [{ when: 'dome.quick', at: 'keepers', step: opsStep('keepers', 'lure', 'm3_pass', ['fighter'], 3, { troops: ['fremen_warrior'], guards: 3 }) }],
      toll: [{ when: 'press.clean', at: 'collector', step: opsStep('collector', 'chase', 'e3_south', ['explorer'], 3, { runner: 'fremen_rifleman@rakispriest', ambush: 1, troops: N1_CASTOUT }) }]
    },
    ways: {
      relic: [
        opsStep('relic', 'dome', 'm3_pass', ['fighter', 'explorer'], 5, { troops: ['fremen_rifleman@rakispriest', 'fremen_warrior'], guards: 5 }),
        opsStep('keepers', 'lure', 'm3_pass', ['fighter'], 5, { troops: ['fremen_warrior'], guards: 6 }),
        opsStep('faithful', 'give', 'm3_pass', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_BREAD, 16]] }),
        opsStep('open_shrine', 'build', 'm3_pass', ['builder'], 3, { block: '_stairs', count: 14 })
      ],
      toll: [
        opsStep('toll', 'press', 'e3_south', ['fighter', 'explorer'], 6, { troops: ['fremen_rifleman@rakispriest', 'fremen_warrior'], guards: 4, friends: 'atreides_trooper' }),
        opsStep('collector', 'chase', 'e3_south', ['explorer'], 4, { runner: 'fremen_rifleman@rakispriest', ambush: 2, troops: N1_CASTOUT }),
        opsStep('offerings', 'carry', 'm3_pass', ['builder', 'fighter'], 5, { from: 'e3_south', loads: 2, ambush: 3, troops: N1_CASTOUT }),
        opsStep('pilgrims', 'give', 'm3_pass', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 16]] })
      ]
    }
  }
})
CHAPTERS.push({
  id: 'r1', era: 1, free: true, parts: ['r1_fremkit', 'r1_shield'],
  voices: {
    r1_fremkit: { kits: 'stilgar', ground: 'stilgar' },
    r1_shield: { sleepers: 'stilgar', trenches: 'gurney' }
  }
}, {
  id: 'r2', era: 2, free: true, parts: ['r2_treaty', 'r2_molitor'],
  voices: {
    r2_treaty: { level: 'stilgar', masts: 'stilgar' },
    r2_molitor: { ridge: 'farok', watch: 'farok' }
  }
}, {
  id: 'r3', era: 3, free: true, parts: ['r3_cistern', 'r3_shrine'],
  voices: {
    r3_cistern: { basin: 'e3_namri', caps: 'stilgar' },
    r3_shrine: { relic: 'stilgar', toll: 'stilgar' }
  }
})
