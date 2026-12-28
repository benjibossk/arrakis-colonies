// Chapter C6, "The God Emperor", and two free missions, d4 (docs/BOOKS_COVERAGE.md, C6 and D3): the long reign of Leto II.
// Only data. The fourth operation settles his fate and opens one of two ends: c6falls as in the book, c6stands is our
// own branch. Either end settles the hidden spice. What the group did before changes the steps: `turns` (opsSteps),
// read with the flags of dune_quota_engine.js. `watch` is what a way costs or gives back in the eyes of the Fish Speakers.
// Dress of the late eras: tools/errants_dune.py ("<soldier>@<job>"), the wolves of the Sareer: tools/creatures_dune.py. A Face Dancer
// still wears a stolen face in one soldier out of two.

Object.assign(OPS_PLACES, {
  // the edge of the Forbidden Forest, the river behind it, and the last desert it guards
  e4_wood: { planet: 'arrakis', from: 'sietch', near: 260, far: 360, rock: true },
  e4_river: { planet: 'arrakis', from: 'e4_wood', near: 200, far: 280, rock: true },
  e4_sareer: { planet: 'arrakis', find: 'bks_citadel', within: 1200, from: 'e4_wood', near: 220, far: 320, rock: true },
  // the road to Onn, the festival city, where Arrakeen stood
  e4_onn: { planet: 'arrakis', from: 'temple', near: 160, far: 240, rock: true },
  e4_ford: { planet: 'arrakis', from: 'e4_onn', near: 180, far: 260, rock: true },
  // Goygoa, a village of black stone where the outcasts of Shuloch lived, and its terraces
  e4_goygoa: { planet: 'arrakis', find: 'bks_goygoa', or: 'fremen_ruins', within: 2500, near: 500, far: 700, rock: true },
  e4_orchard: { planet: 'arrakis', from: 'e4_goygoa', near: 90, far: 140 },
  // Tuono, a village of Museum Fremen, and the bridge on the way to it
  e4_tuono: { planet: 'arrakis', from: 'village', near: 240, far: 340, rock: true },
  e4_bridge: { planet: 'arrakis', from: 'e4_tuono', near: 160, far: 240, rock: true }
})

// The Royal Cart, suggested with plain blocks: a closed litter that floats above the ground. [dx, dy, dz, block]
const OPS_SCENES = {
  e4_cart: (() => {
    const list = []
    for (let x = 0; x < 3; x++) for (let z = 0; z < 5; z++) {
      list.push([x, 1, z, 'minecraft:smooth_stone_slab[type=top]'])
      list.push([x, 4, z, 'minecraft:gray_stained_glass'])
      if (x == 1 && z > 0 && z < 4) list.push([x, 2, z, 'minecraft:light_gray_wool'])
      else if (x != 1 || z == 0 || z == 4) [2, 3].forEach(y => list.push([x, y, z, (x != 1 && (z == 0 || z == 4)) ? 'minecraft:polished_blackstone_wall' : 'minecraft:gray_stained_glass']))
    }
    return list
  })()
}

const E4_GUARDS = ['atreides_trooper@fishspeaker', 'atreides_trooper@fishspeaker', 'atreides_trooper@fishcommander'], E4_WOLVES = ['d_wolf']
const E4_FACES = ['fremen_warrior', 'fremen_rifleman@facedancer'], E4_COPIES = ['smuggler_trooper', 'brigand_rifleman@facedancer'], E4_REBELS = ['smuggler_trooper', 'brigand_rifleman']
const E4_PAPER = 'minecraft:paper'

Object.assign(OPS, {
  // Siona has stolen his journals and the plans of his Citadel: bring her out, or bring them back
  e4_journals: {
    era: 4, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    watch: { run: 2, report: -2 },
    ways: {
      run: [
        opsStep('pages', 'search', 'e4_wood', ['explorer'], 4, { caches: 7, need: 3, spread: 40 }),
        opsStep('wolves', 'clear', 'e4_wood', ['fighter'], 2, { troops: E4_WOLVES, guards: 5 }),
        opsStep('friends', 'escort', 'e4_river', ['explorer', 'fighter'], 3, { from: 'e4_wood', people: 'fremen_rifleman', radius: 18, wounded: 4, friends: 2, ambush: 3, troops: E4_WOLVES }),
        opsStep('ladders', 'build', 'e4_river', ['builder'], 1, { block: '_fence', count: 8 }),
        opsStep('wounds', 'give', 'e4_river', ['colony'], 1, { items: [[OPS_WATER, 12], [OPS_WOOL, 8]] })
      ],
      report: [
        opsStep('trail', 'go', 'e4_sareer', ['explorer'], 3, {}),
        opsStep('lights', 'use', 'e4_sareer', ['builder'], 2, { caches: 4, item: OPS_WIRE, label: true, spread: 28 }),
        opsStep('hunters', 'clear', 'e4_wood', ['fighter'], 3, { troops: E4_REBELS, guards: 6 }),
        opsStep('copies', 'carry', 'e4_sareer', ['colony', 'fighter'], 3, { from: 'e4_wood', loads: 4, ambush: 3, troops: E4_REBELS }),
        opsStep('ink', 'give', 'e4_sareer', ['colony'], 1, { items: [[E4_PAPER, 24], [OPS_SOLARI, 20]] })
      ]
    },
    turns: { run: [{ when: 'watched', before: 'ladders', step: opsStep('patrol', 'calm', 'e4_river', ['colony'], 2, { item: OPS_WATER, troops: E4_GUARDS, guards: 4 }) }] }
  },
  // Ix has sold him a machine that writes what he thinks. Build it as ordered, or build a second room he cannot see
  e4_order: {
    era: 4, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    watch: { deliver: -2, copy: 2 },
    ways: {
      deliver: [
        opsStep('parts', 'give', 'quarter', ['builder', 'colony'], 3, { items: [[OPS_IRON, 24], [OPS_COPPER, 16], ['create:mechanical_pump', 2]] }),
        opsStep('load', 'carry', 'e4_onn', ['explorer', 'fighter'], 3, { from: 'temple', loads: 4, ambush: 4, troops: E4_REBELS }),
        opsStep('thieves', 'clear', 'e4_onn', ['fighter'], 2, { troops: E4_REBELS, guards: 6 }),
        opsStep('frame', 'build', 'e4_onn', ['builder'], 1, { block: 'fluid_pipe', count: 10 }),
        opsStep('audience', 'go', 'e4_onn', ['explorer', 'colony'], 1, { scene: 'e4_cart' })
      ],
      copy: [
        opsStep('drawings', 'search', 'quarter', ['explorer'], 3, { caches: 6, need: 3, spread: 28 }),
        opsStep('parts', 'give', 'quarter', ['builder', 'colony'], 3, { items: [[OPS_IRON, 32], [OPS_COPPER, 24]] }),
        opsStep('room', 'build', 'e4_sareer', ['builder'], 4, { block: '_wall', count: 14 }),
        opsStep('wires', 'use', 'e4_sareer', ['builder', 'explorer'], 2, { caches: 4, item: OPS_WIRE, label: true, sneak: true, spread: 26 }),
        opsStep('patrol', 'clear', 'e4_sareer', ['fighter'], 2, { troops: E4_GUARDS, guards: 6 })
      ]
    },
    turns: {
      // who holds the journals already has the drawings; who gave them back is trusted with the parts
      copy: [
        { when: 'e4_journals.run', at: 'drawings', step: opsStep('buyers', 'give', 'quarter', ['colony'], 2, { items: [[E4_PAPER, 12]] }) },
        { when: 'hunted', before: 'patrol', step: opsStep('search', 'hold', 'e4_sareer', ['fighter'], 4, { sec: 180, waves: 2, guards: 3, troops: E4_GUARDS }) }
      ],
      deliver: [{ when: 'e4_journals.report', at: 'thieves', step: null }]
    }
  },
  // Face Dancers wait at the river, dressed as Museum Fremen: stand by the cart, or find out who they are first
  e4_crossing: {
    era: 4, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 4 }, pool: {} },
    lose: { aim: { atreides: -3 }, pool: {} },
    watch: { guard: -2, faces: -1 },
    ways: {
      guard: [
        opsStep('road', 'go', 'e4_onn', ['explorer'], 3, { scene: 'e4_cart' }),
        opsStep('rails', 'build', 'e4_ford', ['builder'], 2, { block: '_wall', count: 10 }),
        opsStep('dancers', 'clear', 'e4_ford', ['fighter'], 2, { troops: E4_FACES, guards: 8 }),
        opsStep('cart', 'hold', 'e4_ford', ['fighter'], 5, { sec: 240, waves: 3, guards: 4, troops: E4_FACES, scene: 'e4_cart' }),
        opsStep('wounded', 'give', 'e4_ford', ['colony'], 1, { items: [[OPS_WATER, 16], [OPS_WOOL, 12]] })
      ],
      faces: [
        opsStep('museum', 'calm', 'e4_onn', ['colony'], 3, { item: OPS_BREAD, troops: ['fremen_rifleman'], guards: 6 }),
        opsStep('robes', 'search', 'e4_onn', ['explorer'], 4, { caches: 7, need: 3, spread: 36 }),
        opsStep('lamps', 'use', 'e4_ford', ['builder', 'explorer'], 3, { caches: 4, item: OPS_WIRE, label: true, sneak: true, spread: 26 }),
        opsStep('dancers', 'clear', 'e4_ford', ['fighter'], 2, { troops: E4_FACES, guards: 6 }),
        opsStep('duncan', 'escort', 'e4_onn', ['explorer', 'fighter'], 3, { from: 'e4_ford', people: 'atreides_trooper@fishspeaker', radius: 18, wounded: 3, friends: 2, ambush: 3, troops: E4_FACES })
      ]
    },
    turns: {
      // the machine stands in Onn: its Ixians warn you. The second room is known to somebody: he sells it to the Tleilaxu
      guard: [
        { when: 'e4_order.deliver', at: 'rails', step: opsStep('posts', 'use', 'e4_ford', ['builder'], 1, { caches: 3, item: OPS_COPPER, label: true, spread: 22 }) },
        { when: 'e4_order.copy', before: 'wounded', step: opsStep('spy', 'search', 'e4_ford', ['explorer'], 3, { caches: 6, need: 2, spread: 30 }) }
      ],
      faces: [{ when: 'e4_order.deliver', at: 'robes', step: opsStep('list', 'go', 'quarter', ['explorer'], 2, {}) }]
    }
  },
  // Siona's friends ask for a roof, in a village the Fish Speakers inspect: hide them, or bring them to swear. Settles Leto's fate.
  e4_friends: {
    era: 4, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -3 }, pool: {} },
    deeds: { hide: 'emperor_falls', oath: 'emperor_stands' },
    watch: { hide: 3, oath: -3 },
    ways: {
      hide: [
        opsStep('beds', 'build', 'village', ['builder', 'colony'], 3, { block: '_bed', count: 6 }),
        opsStep('food', 'give', 'village', ['colony'], 2, { items: [[OPS_BREAD, 24], [OPS_WATER, 12]] }),
        opsStep('papers', 'use', 'village', ['explorer'], 2, { caches: 4, item: E4_PAPER, label: true, spread: 26 }),
        opsStep('inspectors', 'calm', 'village', ['colony'], 3, { item: OPS_BREAD, troops: E4_GUARDS, guards: 6 }),
        opsStep('informer', 'clear', 'e4_tuono', ['fighter'], 3, { troops: ['brigand', 'brigand_rifleman'], guards: 7 }),
        opsStep('rope', 'go', 'e4_bridge', ['explorer'], 2, {})
      ],
      oath: [
        opsStep('names', 'search', 'village', ['explorer'], 3, { caches: 6, need: 3, spread: 30 }),
        opsStep('friends', 'calm', 'e4_tuono', ['colony'], 3, { item: OPS_WATER, troops: ['fremen_rifleman'], guards: 6 }),
        opsStep('hardened', 'clear', 'e4_tuono', ['fighter'], 2, { troops: E4_REBELS, guards: 6 }),
        opsStep('banners', 'build', 'e4_onn', ['builder'], 3, { block: '_banner', count: 4 }),
        opsStep('sworn', 'give', 'e4_onn', ['colony'], 1, { items: [[OPS_WOOL, 16], [OPS_SOLARI, 30]] }),
        opsStep('audience', 'go', 'e4_onn', ['explorer'], 1, { scene: 'e4_cart' })
      ]
    },
    turns: {
      // the room of Ix hides them better than any bed; hidden spice feeds them; a watched village is searched first
      hide: [
        { when: 'e4_order.copy', at: 'beds', step: opsStep('room', 'build', 'e4_sareer', ['builder', 'explorer'], 3, { block: 'lantern', count: 6 }) },
        { when: 'reserve', at: 'food', step: null },
        { when: 'hunted', before: 'informer', step: opsStep('doors', 'hold', 'village', ['fighter'], 4, { sec: 180, waves: 2, guards: 3, troops: E4_GUARDS }) }
      ],
      oath: [
        { when: 'e4_crossing.guard', at: 'names', step: opsStep('moneo', 'go', 'e4_onn', ['explorer'], 2, {}) },
        { when: 'watched', before: 'audience', step: opsStep('pledge', 'give', 'e4_onn', ['colony'], 1, { items: [[OPS_SOLARI, 40]] }) }
      ]
    }
  },
  // the end of the book: the wedding goes to Tuono, over a bridge
  e4_bridge: {
    era: 4, house: 'fremen', solari: 260, rep: 9, hunt: true,
    win: { aim: { fremen: 5 }, pool: { fremen: 2 } },
    lose: { aim: { fremen: -3 }, pool: {} },
    deeds: { seal: 'reserve_sealed', share: 'reserve_shared' },
    ways: {
      seal: [
        opsStep('cliff', 'go', 'e4_tuono', ['explorer'], 3, {}),
        opsStep('ropes', 'build', 'e4_bridge', ['builder', 'explorer'], 2, { block: 'ladder', count: 10 }),
        opsStep('beams', 'use', 'e4_bridge', ['builder', 'explorer'], 2, { caches: 4, item: OPS_CHARGE, label: true, sneak: true, spread: 26 }),
        opsStep('escort', 'clear', 'e4_bridge', ['fighter'], 3, { troops: E4_GUARDS, guards: 9, scene: 'e4_cart' }),
        opsStep('words', 'search', 'sietch', ['explorer'], 5, { caches: 7, need: 3, spread: 30 }),
        opsStep('door', 'give', 'sietch', ['colony', 'builder'], 1, { items: [[OPS_IRON, 24], [OPS_WOOL, 8]] })
      ],
      share: [
        opsStep('museum', 'calm', 'e4_tuono', ['colony'], 3, { item: OPS_WATER, troops: ['fremen_rifleman'], guards: 6 }),
        opsStep('beams', 'use', 'e4_bridge', ['builder', 'explorer'], 2, { caches: 4, item: OPS_CHARGE, label: true, sneak: true, spread: 26 }),
        opsStep('escort', 'clear', 'e4_bridge', ['fighter'], 3, { troops: E4_GUARDS, guards: 9, scene: 'e4_cart' }),
        opsStep('spice', 'carry', 'village', ['colony', 'fighter'], 4, { from: 'e4_tuono', loads: 5, ambush: 4, troops: ['brigand', 'brigand_rifleman'] }),
        opsStep('crowd', 'hold', 'village', ['fighter', 'colony'], 5, { sec: 240, waves: 3, guards: 4, troops: ['brigand', 'brigand_rifleman'] })
      ]
    },
    turns: {
      seal: [{ when: 'watched', before: 'beams', step: opsStep('patrol', 'clear', 'e4_bridge', ['fighter'], 2, { troops: E4_GUARDS, guards: 5 }) }],
      share: [
        { when: 'e4_crossing.faces', at: 'museum', step: null },
        { when: 'watched', before: 'beams', step: opsStep('patrol', 'clear', 'e4_bridge', ['fighter'], 2, { troops: E4_GUARDS, guards: 5 }) }
      ]
    }
  },
  // our branch: the Fish Speakers follow you, and the wedding reaches Tuono
  e4_guard: {
    era: 4, house: 'atreides', solari: 260, rep: 9, hunt: true,
    win: { aim: { atreides: 5 }, pool: { atreides: 2 } },
    lose: { aim: { atreides: -3 }, pool: {} },
    deeds: { seal: 'reserve_sealed', share: 'reserve_shared' },
    ways: {
      seal: [
        opsStep('lasgun', 'search', 'e4_tuono', ['explorer'], 4, { caches: 7, need: 3, spread: 36 }),
        opsStep('rebels', 'clear', 'e4_tuono', ['fighter'], 3, { troops: E4_REBELS, guards: 9 }),
        opsStep('beams', 'build', 'e4_bridge', ['builder'], 2, { block: '_wall', count: 12 }),
        opsStep('procession', 'hold', 'e4_bridge', ['fighter'], 6, { sec: 300, waves: 3, guards: 5, troops: E4_REBELS, scene: 'e4_cart' }),
        opsStep('store', 'carry', 'e4_sareer', ['colony', 'fighter'], 4, { from: 'e4_wood', loads: 4, ambush: 4, troops: E4_REBELS })
      ],
      share: [
        opsStep('nayla', 'go', 'e4_bridge', ['explorer'], 4, {}),
        opsStep('rebels', 'clear', 'e4_bridge', ['fighter'], 3, { troops: E4_REBELS, guards: 9, scene: 'e4_cart' }),
        opsStep('siona', 'calm', 'e4_tuono', ['colony'], 3, { item: OPS_WATER, troops: ['fremen_rifleman'], guards: 6 }),
        opsStep('lanterns', 'build', 'e4_tuono', ['builder', 'colony'], 1, { block: 'lantern', count: 8 }),
        opsStep('gift', 'give', 'village', ['colony'], 2, { items: [[OPS_BREAD, 24], [OPS_WATER, 16]] }),
        opsStep('audience', 'go', 'e4_onn', ['explorer'], 3, { scene: 'e4_cart' })
      ]
    },
    turns: {
      // the room you built is where the last rebels hide; the friends of the river stand with you
      seal: [{ when: 'e4_order.copy', before: 'procession', step: opsStep('room', 'clear', 'e4_bridge', ['fighter'], 3, { troops: E4_REBELS, guards: 6 }) }],
      share: [
        { when: 'e4_journals.run', at: 'siona', step: opsStep('debt', 'go', 'e4_tuono', ['explorer'], 2, {}) },
        { when: 'reserve', at: 'gift', step: null }
      ]
    }
  },
  // the embassy of Ix is full of faces that are not its own: unmask it with a Truthsayer, or break in with the Fish Speakers
  e4_embassy: {
    era: 4, house: 'corrino', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    watch: { truth: -1, doors: -2 },
    ways: {
      truth: [
        opsStep('gift', 'give', 'temple', ['colony'], 2, { items: [[OPS_SOLARI, 40]] }),
        opsStep('answers', 'search', 'quarter', ['explorer'], 3, { caches: 7, need: 3, spread: 30 }),
        opsStep('servants', 'calm', 'quarter', ['colony'], 2, { item: OPS_BREAD, troops: ['smuggler_trooper'], guards: 5 }),
        opsStep('bars', 'build', 'quarter', ['builder'], 1, { block: 'iron_bars', count: 8 }),
        opsStep('faces', 'clear', 'quarter', ['fighter'], 2, { troops: E4_COPIES, guards: 7 })
      ],
      doors: [
        opsStep('watch', 'go', 'quarter', ['explorer'], 2, {}),
        opsStep('locks', 'use', 'quarter', ['builder', 'explorer'], 2, { caches: 3, item: OPS_CHARGE, label: true, spread: 24 }),
        opsStep('faces', 'clear', 'quarter', ['fighter'], 3, { troops: E4_COPIES, guards: 9 }),
        opsStep('hostages', 'escort', 'e4_onn', ['explorer', 'fighter'], 3, { from: 'quarter', people: 'atreides_trooper', radius: 18, wounded: 4, friends: 2, ambush: 3, troops: E4_REBELS }),
        opsStep('care', 'give', 'e4_onn', ['colony'], 1, { items: [[OPS_WATER, 12], [OPS_BREAD, 12]] })
      ]
    }
  },
  // the new Duncan Idaho has seen Goygoa: help its people live, or look for what it was
  e4_goygoa: {
    era: 4, house: 'fremen', solari: 230, rep: 8, hunt: true,
    win: { aim: { fremen: 3 }, pool: {} },
    lose: { aim: { fremen: -2 }, pool: {} },
    watch: { terraces: -1, stones: 1 },
    ways: {
      terraces: [
        opsStep('road', 'go', 'e4_goygoa', ['explorer'], 5, {}),
        opsStep('basins', 'build', 'e4_orchard', ['builder', 'colony'], 2, { block: 'cauldron', count: 5, face: 'fremen_rifleman@nursery' }),
        opsStep('seeds', 'give', 'e4_goygoa', ['colony'], 2, { items: [[OPS_WATER, 12], ['minecraft:bone_meal', 16]] }),
        opsStep('thieves', 'clear', 'e4_orchard', ['fighter'], 3, { troops: ['brigand', 'brigand_rifleman'], guards: 7 }),
        opsStep('baskets', 'carry', 'e4_goygoa', ['colony', 'fighter'], 3, { from: 'e4_orchard', loads: 5, ambush: 3, troops: ['brigand'] })
      ],
      stones: [
        opsStep('stones', 'search', 'e4_goygoa', ['explorer'], 6, { caches: 7, need: 3, spread: 36 }),
        opsStep('elders', 'calm', 'e4_goygoa', ['colony'], 2, { item: OPS_WATER, troops: ['fremen_warrior'], guards: 5 }),
        opsStep('shelf', 'build', 'e4_goygoa', ['builder'], 2, { block: 'bookshelf', count: 4 }),
        opsStep('night', 'hold', 'e4_goygoa', ['fighter'], 5, { sec: 240, waves: 2, guards: 5, troops: ['brigand', 'brigand_rifleman'] }),
        opsStep('grave', 'go', 'e4_orchard', ['explorer'], 1, {})
      ]
    }
  }
})

CHAPTERS.push({
  id: 'c6', era: 4, parts: ['e4_journals', 'e4_order', 'e4_crossing', 'e4_friends'],
  voices: {
    e4_journals: { pages: 'e4_siona', wolves: 'e4_siona', friends: 'e4_siona', wounds: 'e4_nayla', patrol: 'e4_nayla', trail: 'e4_moneo', hunters: 'e4_moneo', ink: 'e4_leto' },
    e4_order: { parts: 'e4_hwi', thieves: 'e4_moneo', audience: 'e4_leto', drawings: 'e4_siona', room: 'e4_siona', patrol: 'e4_nayla', buyers: 'e4_siona', search: 'e4_nayla' },
    e4_crossing: { road: 'e4_moneo', dancers: 'e4_duncan', cart: 'e4_leto', museum: 'e4_duncan', duncan: 'e4_duncan', spy: 'e4_moneo', list: 'e4_hwi' },
    e4_friends: { beds: 'e4_siona', inspectors: 'e4_nayla', informer: 'e4_siona', rope: 'e4_siona', names: 'e4_moneo', friends: 'e4_moneo', audience: 'e4_leto', room: 'e4_siona', doors: 'e4_nayla', moneo: 'e4_moneo' }
  }
}, {
  id: 'c6falls', era: 4, after: 'c6', need: ['emperor', 'falls'], parts: ['e4_bridge'],
  voices: { e4_bridge: { cliff: 'e4_siona', museum: 'e4_siona', escort: 'e4_nayla', words: 'e4_leto', spice: 'e4_duncan', crowd: 'e4_siona' } }
}, {
  id: 'c6stands', era: 4, after: 'c6', need: ['emperor', 'stands'], parts: ['e4_guard'],
  voices: { e4_guard: { lasgun: 'e4_moneo', procession: 'e4_hwi', store: 'e4_leto', nayla: 'e4_nayla', siona: 'e4_siona', audience: 'e4_leto', room: 'e4_duncan', debt: 'e4_siona' } }
}, {
  id: 'd4', era: 4, free: true, parts: ['e4_embassy', 'e4_goygoa'],
  voices: {
    e4_embassy: { gift: 'e4_anteac', answers: 'e4_anteac', faces: 'e4_anteac', watch: 'e4_duncan', hostages: 'e4_duncan' },
    e4_goygoa: { road: 'e4_duncan', baskets: 'e4_duncan', stones: 'e4_duncan', elders: 'e4_duncan', grave: 'e4_duncan' }
  }
})
