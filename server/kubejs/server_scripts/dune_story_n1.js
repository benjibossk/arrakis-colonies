// Six free missions of eras 3 and 4 (chapters n3 and n4, docs/LIVING_STORY.md 6.10). Only data; same rules as dune_story_m1.js.
// Seven kinds of step of their own: dune_story_n0.js. `turns`: what a `share` step changes in the steps after it.
Object.assign(OPS_PLACES, {
  n3_shuloch: { planet: 'arrakis', find: 'bks_shuloch', within: 900, from: 'e3_south', near: 180, far: 260, rock: true },
  n3_drum: { planet: 'arrakis', from: 'e3_rest', near: 160, far: 240 },
  n4_halt: { planet: 'arrakis', from: 'e4_onn', near: 180, far: 260, rock: true },
  n4_leak: { planet: 'arrakis', from: 'e4_sareer', near: 140, far: 220 }
})
const N1_CASTOUT = ['fremen_warrior', 'fremen_rifleman']

Object.assign(OPS, {
  // ---------- era 3 ----------
  // Shuloch, the village of the Cast Out: whoever finds it is not supposed to walk home. Muriz leads them
  n3_shuloch: {
    era: 3, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 2, fremen: 2 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      word: [
        opsStep('seller', 'tail', 'n3_shuloch', ['explorer', 'fighter'], 6, { from: 'e3_south', people: 'fremen_warrior', ambush: 3, troops: N1_CASTOUT }),
        opsStep('price', 'terms', 'n3_shuloch', ['colony'], 5, { people: 'fremen_rifleman' }),
        opsStep('cloth', 'give', 'n3_shuloch', ['colony', 'builder'], 4, { items: [[OPS_WOOL, 16], [OPS_WATER, 16]] }),
        opsStep('wall', 'build', 'n3_shuloch', ['builder'], 3, { block: '_wall', count: 14 })
      ],
      lights: [
        opsStep('lamps', 'relay', 'n3_shuloch', ['builder', 'explorer'], 6, { from: 'e3_south', ambush: 3, troops: N1_CASTOUT }),
        opsStep('sentries', 'lure', 'n3_shuloch', ['fighter'], 5, { troops: ['fremen_warrior'], guards: 6 }),
        opsStep('pens', 'search', 'n3_shuloch', ['explorer'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('families', 'calm', 'n3_shuloch', ['colony'], 3, { item: OPS_WATER, troops: ['fremen_rifleman'], guards: 6 })
      ]
    }
  },
  // Assan Tariq, the boy who leads the blind Preacher, is the son of Muriz. Something under the sand calls the worms
  n3_assan: {
    era: 3, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      listen: [
        opsStep('drum', 'sound', 'n3_drum', ['explorer', 'builder'], 5, { spread: 60, ambush: 3, troops: N1_CASTOUT }),
        opsStep('smother', 'use', 'n3_drum', ['builder', 'colony'], 3, { caches: 3, item: OPS_COPPER, label: true, sneak: false, spread: 20 }),
        opsStep('listeners', 'escort', 'e3_rest', ['explorer', 'fighter'], 5, { from: 'n3_drum', people: 'fremen_rifleman', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: N1_CASTOUT }),
        opsStep('watchers', 'clear', 'e3_rest', ['fighter'], 3, { troops: N1_CASTOUT, guards: 7 })
      ],
      guide: [
        opsStep('boy', 'tail', 'n3_drum', ['explorer'], 6, { from: 'e3_rest', people: 'fremen_warrior', ambush: 3, troops: N1_CASTOUT }),
        opsStep('maker', 'judge', 'n3_drum', ['explorer', 'colony'], 5, { spread: 26, ambush: 3, troops: ['fremen_rifleman', 'fremen_warrior'] }),
        opsStep('shelter', 'build', 'n3_drum', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('elders', 'lure', 'n3_drum', ['fighter'], 5, { troops: ['fremen_warrior'], guards: 6 })
      ]
    }
  },
  // The regent likes her pilgrims many and tired. The road from the temple has neither light nor water
  n3_pilgrims: {
    era: 3, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      bread: [
        { when: 'share.bearers', at: 'jars', step: opsStep('jars', 'carry', 'e3_rest', ['colony', 'fighter', 'explorer'], 3, { from: 'temple', loads: 1, ambush: 3, troops: E5_BANDITS }) },
        { when: 'share.smiths', at: 'roofs', step: opsStep('roofs', 'build', 'e3_rest', ['builder'], 2, { block: '_slab', count: 6 }) },
        { when: 'share.scouts', at: 'robbers', step: opsStep('robbers', 'clear', 'e3_rest', ['fighter'], 2, { troops: E5_BANDITS, guards: 4 }) }
      ]
    },
    ways: {
      lights: [
        opsStep('lamps', 'relay', 'e3_rest', ['builder', 'explorer'], 6, { from: 'temple', ambush: 3, troops: E5_BANDITS }),
        opsStep('column', 'escort', 'e3_rest', ['explorer', 'fighter'], 6, { from: 'temple', people: 'fremen_rifleman', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: E5_BANDITS }),
        opsStep('thieves', 'clear', 'e3_rest', ['fighter'], 3, { troops: E5_BANDITS, guards: 7 }),
        opsStep('halt', 'build', 'e3_rest', ['builder', 'colony'], 3, { block: '_slab', count: 14 })
      ],
      bread: [
        opsStep('crates', 'share', 'e3_rest', ['colony'], 4, { people: 'fremen_rifleman' }),
        opsStep('jars', 'carry', 'e3_rest', ['colony', 'fighter', 'explorer'], 6, { from: 'temple', loads: 2, ambush: 3, troops: E5_BANDITS }),
        opsStep('roofs', 'build', 'e3_rest', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('robbers', 'clear', 'e3_rest', ['fighter'], 3, { troops: E5_BANDITS, guards: 7 })
      ]
    }
  },
  // ---------- era 4 ----------
  // Iyo Kobat, ambassador of Ix, is sent home. His household packs, and one of his people walks at night
  n4_kobat: {
    era: 4, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      shadow: [
        opsStep('servant', 'tail', 'n4_halt', ['explorer'], 6, { from: 'e4_onn', people: 'smuggler_trooper', ambush: 3, troops: E4_REBELS }),
        opsStep('box', 'sound', 'n4_halt', ['explorer', 'builder'], 5, { spread: 50, ambush: 3, troops: E4_REBELS }),
        opsStep('buyers', 'clear', 'n4_halt', ['fighter'], 3, { troops: E4_REBELS, guards: 7 }),
        opsStep('letters', 'carry', 'e4_onn', ['colony', 'fighter'], 5, { from: 'n4_halt', loads: 2, ambush: 3, troops: E4_REBELS })
      ],
      household: [
        opsStep('staff', 'judge', 'e4_onn', ['explorer', 'colony'], 5, { spread: 28, ambush: 3, troops: ['smuggler_trooper', 'brigand'] }),
        opsStep('couriers', 'lure', 'n4_halt', ['fighter'], 5, { troops: ['smuggler_trooper'], guards: 6 }),
        opsStep('trunks', 'search', 'n4_halt', ['explorer'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('grille', 'build', 'n4_halt', ['builder'], 3, { block: 'iron_bars', count: 14 })
      ]
    }
  },
  // The Museum Fremen of Tuono: two families, one road, and an Emperor who walks to a wedding
  n4_museum: {
    era: 4, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 2, fremen: 2 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      road: [
        { when: 'share.bearers', at: 'bales', step: opsStep('bales', 'carry', 'e4_bridge', ['colony', 'fighter'], 3, { from: 'e4_tuono', loads: 1, ambush: 3, troops: E4_REBELS }) },
        { when: 'share.smiths', at: 'rail', step: opsStep('rail', 'build', 'e4_bridge', ['builder'], 2, { block: '_wall', count: 6 }) },
        { when: 'share.scouts', at: 'cutters', step: opsStep('cutters', 'clear', 'e4_bridge', ['fighter'], 2, { troops: E4_REBELS, guards: 4 }) }
      ]
    },
    ways: {
      families: [
        opsStep('stalls', 'terms', 'e4_tuono', ['colony'], 5, { people: 'fremen_rifleman' }),
        opsStep('booths', 'build', 'e4_tuono', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('booths_held', 'guard', 'e4_tuono', ['fighter', 'builder'], 5, { block: '_slab', count: 14, sec: 240, waves: 2, guards: 5, troops: E4_REBELS }),
        opsStep('visitors', 'calm', 'e4_tuono', ['colony', 'explorer'], 3, { item: OPS_WATER, troops: ['fremen_rifleman'], guards: 6 })
      ],
      road: [
        opsStep('stores', 'share', 'e4_tuono', ['colony'], 4, { people: 'fremen_rifleman' }),
        opsStep('torches', 'relay', 'e4_bridge', ['builder', 'explorer'], 5, { from: 'e4_tuono', ambush: 3, troops: E4_REBELS }),
        opsStep('bales', 'carry', 'e4_bridge', ['colony', 'fighter'], 5, { from: 'e4_tuono', loads: 2, ambush: 3, troops: E4_REBELS }),
        opsStep('rail', 'build', 'e4_bridge', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('cutters', 'clear', 'e4_bridge', ['fighter'], 3, { troops: E4_REBELS, guards: 7 })
      ]
    }
  },
  // Water creeps under the wall into the Sareer, the last desert. For the Worm, it is poison
  n4_seep: {
    era: 4, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      spring: [
        opsStep('vein', 'sound', 'n4_leak', ['explorer', 'builder'], 5, { spread: 60, ambush: 3, troops: E4_REBELS }),
        opsStep('dam', 'build', 'n4_leak', ['builder'], 4, { block: '_wall', count: 16 }),
        opsStep('dam_held', 'guard', 'n4_leak', ['fighter', 'builder'], 5, { block: '_wall', count: 16, sec: 240, waves: 2, guards: 5, troops: E4_REBELS }),
        opsStep('plates', 'give', 'n4_leak', ['colony'], 4, { items: [[OPS_COPPER, 16], [OPS_BREAD, 16]] })
      ],
      pump: [
        opsStep('pump', 'power', 'n4_leak', ['builder'], 7, { block: 'create:mechanical_pump', gap: 24, sec: 60, ambush: 3, troops: E4_REBELS }),
        opsStep('wolves', 'clear', 'n4_leak', ['fighter'], 3, { troops: E4_WOLVES, guards: 6 }),
        opsStep('cuts', 'search', 'n4_leak', ['explorer'], 4, { caches: 7, need: 3, spread: 30 }),
        opsStep('wardens', 'give', 'n4_leak', ['colony'], 3, { items: [[OPS_BREAD, 16], [OPS_WATER, 12]] })
      ]
    }
  }
})

CHAPTERS.push({
  id: 'n3', era: 3, free: true, parts: ['n3_shuloch', 'n3_assan', 'n3_pilgrims'],
  voices: {
    n3_shuloch: { price: 'e3_namri', lamps: 'stilgar' },
    n3_assan: { drum: 'e3_preacher', boy: 'e3_preacher' },
    n3_pilgrims: { crates: 'jessica', lamps: 'jessica' }
  }
}, {
  id: 'n4', era: 4, free: true, parts: ['n4_kobat', 'n4_museum', 'n4_seep'],
  voices: {
    n4_kobat: { servant: 'e4_moneo', staff: 'e4_hwi' },
    n4_museum: { stalls: 'e4_siona', stores: 'e4_moneo' },
    n4_seep: { vein: 'e4_leto', pump: 'e4_leto' }
  }
})
