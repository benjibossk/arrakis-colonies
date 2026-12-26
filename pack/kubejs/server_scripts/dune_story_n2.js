// Six free missions of eras 5 and 6 (chapters n5 and n6, docs/LIVING_STORY.md 6.10). Only data; same rules as dune_story_n1.js.
// Stand-ins, said in the texts: Giedi Prime for Gammu, Wallach IX for Chapterhouse, Kaitain for Junction.
Object.assign(OPS_PLACES, {
  n5_room: { planet: 'arrakis', from: 'sietch', near: 160, far: 240 }
})
const N2_MATRES = ['harkonnen_overseer@matre', 'harkonnen_trooper@matretrooper'] // none of them shoots

Object.assign(OPS, {
  // ---------- era 5 ----------
  // Odrade has read the words of the Tyrant in his store of spice. Since then everybody digs around Sietch Tabr
  n5_hoard: {
    era: 5, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      rods: [
        opsStep('hollow', 'sound', 'n5_room', ['explorer', 'builder'], 5, { spread: 60, ambush: 3, troops: E5_BANDITS }),
        opsStep('props', 'build', 'n5_room', ['builder', 'colony'], 3, { block: '_slab', count: 14 }),
        opsStep('words', 'search', 'n5_room', ['explorer'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('diggers', 'clear', 'n5_room', ['fighter'], 3, { troops: E5_BANDITS, guards: 7 })
      ],
      drill: [
        opsStep('drill', 'power', 'n5_room', ['builder'], 7, { block: 'create:mechanical_drill', gap: 24, sec: 60, ambush: 3, troops: E5_BANDITS }),
        opsStep('shaft', 'hold', 'n5_room', ['fighter'], 5, { sec: 240, waves: 2, guards: 5, troops: E5_BANDITS }),
        opsStep('casts', 'drive', 'sietch', ['explorer'], 5, { from: 'n5_room', ambush: 3, troops: E5_BANDITS }),
        opsStep('priests', 'calm', 'sietch', ['colony'], 3, { item: OPS_BREAD, troops: E5_PRIESTS, guards: 6 })
      ]
    }
  },
  // In Keen water has a price, and the priests hold the scales
  n5_keen: {
    era: 5, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      queue: [
        { when: 'share.smiths', at: 'basin', step: opsStep('basin', 'build', 'e5_keen', ['builder'], 2, { block: '_wall', count: 6 }) },
        { when: 'share.bearers', at: 'skins', step: opsStep('skins', 'carry', 'e5_keen', ['colony', 'fighter', 'explorer'], 3, { from: 'temple', loads: 1, ambush: 3, troops: E5_BANDITS }) },
        { when: 'share.scouts', at: 'square', step: opsStep('square', 'hold', 'e5_keen', ['fighter'], 5, { sec: 240, waves: 2, guards: 3, troops: E5_BANDITS }) }
      ]
    },
    ways: {
      queue: [
        opsStep('rations', 'share', 'e5_keen', ['colony'], 4, { people: 'fremen_rifleman@rakispriest' }),
        opsStep('basin', 'build', 'e5_keen', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('skins', 'carry', 'e5_keen', ['colony', 'fighter', 'explorer'], 5, { from: 'temple', loads: 2, ambush: 3, troops: E5_BANDITS }),
        opsStep('square', 'hold', 'e5_keen', ['fighter'], 5, { sec: 240, waves: 2, guards: 5, troops: E5_BANDITS })
      ],
      trap: [
        opsStep('fan', 'power', 'e5_keen', ['builder'], 7, { block: 'create:encased_fan', gap: 24, sec: 60, ambush: 3, troops: E5_BANDITS }),
        opsStep('seller', 'judge', 'e5_keen', ['explorer', 'colony'], 5, { spread: 26, ambush: 3, troops: ['fremen_rifleman@rakispriest', 'brigand'] }),
        opsStep('cover', 'build', 'e5_keen', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('gang', 'clear', 'e5_keen', ['fighter'], 3, { troops: E5_BANDITS, guards: 7 })
      ]
    }
  },
  // Teg does not want corpses. He wants somebody who can tell him where they come from
  n5_alive: {
    era: 5, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      ring: [
        opsStep('net', 'lure', 'e5_field', ['fighter', 'explorer'], 5, { troops: N2_MATRES, guards: 6 }),
        opsStep('cells', 'build', 'e5_field', ['builder'], 3, { block: 'iron_bars', count: 14 }),
        opsStep('cells_held', 'guard', 'e5_field', ['fighter', 'builder'], 5, { block: 'iron_bars', count: 14, sec: 240, waves: 2, guards: 5, troops: E5_MATRES }),
        opsStep('answers', 'give', 'e5_field', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 16]] })
      ],
      courier: [
        opsStep('courier', 'tail', 'e5_field', ['explorer'], 5, { from: 'e5_keep', people: 'harkonnen_trooper@matretrooper', ambush: 3, troops: E5_MATRES }),
        opsStep('ears', 'use', 'e5_field', ['explorer', 'builder'], 4, { caches: 3, item: OPS_COPPER, label: true, sneak: true, spread: 24 }),
        opsStep('escort', 'lure', 'e5_field', ['fighter'], 5, { troops: N2_MATRES, guards: 6 }),
        opsStep('captives', 'escort', 'e5_keep', ['explorer', 'fighter', 'colony'], 5, { from: 'e5_field', people: 'atreides_trooper', radius: 24, wounded: 4, friends: 1, ambush: 3, troops: E5_MATRES })
      ]
    }
  },
  // ---------- era 6 ----------
  // On Chapterhouse, Weather Control gives up one sector after another to the desert
  n6_weather: {
    era: 6, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      station: [
        opsStep('mixer', 'power', 'e6_hill', ['builder'], 7, { block: 'create:mechanical_mixer', gap: 24, sec: 60, ambush: 3, troops: E6_HUNTERS }),
        opsStep('station', 'hold', 'e6_hill', ['fighter'], 5, { sec: 240, waves: 2, guards: 5, troops: E6_HUNTERS }),
        opsStep('charts', 'carry', 'school', ['colony', 'fighter', 'explorer'], 5, { from: 'e6_hill', loads: 2, ambush: 3, troops: E6_HUNTERS }),
        opsStep('watch', 'give', 'school', ['colony'], 3, { items: [[OPS_BREAD, 16], [OPS_COPPER, 12]] })
      ],
      edge: [
        opsStep('lamps', 'relay', 'e6_edge', ['builder', 'explorer'], 5, { from: 'e6_grove', ambush: 3, troops: E6_HUNTERS }),
        opsStep('growers', 'escort', 'e6_grove', ['explorer', 'fighter', 'colony'], 5, { from: 'e6_edge', people: 'atreides_trooper', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: E6_HUNTERS }),
        opsStep('screen', 'build', 'e6_grove', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('prowlers', 'clear', 'e6_grove', ['fighter'], 3, { troops: E6_HUNTERS, guards: 7 })
      ]
    }
  },
  // The Rabbi and his people have crossed space with the Sisters. Here nobody knows their law, and winter is near
  n6_rabbi: {
    era: 6, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    turns: {
      houses: [
        { when: 'share.smiths', at: 'roofs', step: opsStep('roofs', 'build', 'e6_hill', ['builder'], 2, { block: '_slab', count: 8 }) },
        { when: 'share.scouts', at: 'roofs_held', step: opsStep('roofs_held', 'guard', 'e6_hill', ['fighter', 'builder'], 5, { block: '_slab', count: 8, sec: 240, waves: 2, guards: 3, troops: E6_HUNTERS }) },
        { when: 'share.bearers', at: 'books', step: opsStep('books', 'carry', 'e6_hill', ['colony', 'fighter', 'explorer'], 3, { from: 'school', loads: 1, ambush: 3, troops: E6_HUNTERS }) }
      ]
    },
    ways: {
      houses: [
        opsStep('stores', 'share', 'e6_hill', ['colony'], 4, { people: 'atreides_trooper' }),
        opsStep('roofs', 'build', 'e6_hill', ['builder'], 4, { block: '_slab', count: 16 }),
        opsStep('roofs_held', 'guard', 'e6_hill', ['fighter', 'builder'], 5, { block: '_slab', count: 8, sec: 240, waves: 2, guards: 5, troops: E6_HUNTERS }),
        opsStep('books', 'carry', 'e6_hill', ['colony', 'fighter', 'explorer'], 5, { from: 'school', loads: 2, ambush: 3, troops: E6_HUNTERS })
      ],
      pact: [
        opsStep('table', 'terms', 'e6_hill', ['colony'], 5, { people: 'atreides_trooper' }),
        opsStep('scrolls', 'search', 'e6_hill', ['explorer', 'builder'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('acolytes', 'calm', 'e6_hill', ['colony'], 3, { item: OPS_BREAD, troops: E6_SISTERS, guards: 6 }),
        opsStep('listeners', 'clear', 'e6_hill', ['fighter'], 3, { troops: E6_HUNTERS, guards: 7 })
      ]
    }
  },
  // Two orders under one robe. Some of the Honored Matres have not bowed to Murbella
  n6_orders: {
    era: 6, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      oath: [
        opsStep('clauses', 'terms', 'e6_flat', ['colony', 'explorer'], 5, { people: ['harkonnen_overseer@matre', 'atreides_trooper@benegesserit/noble'] }),
        opsStep('ring', 'build', 'e6_flat', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('oath', 'hold', 'e6_flat', ['fighter'], 5, { sec: 240, waves: 2, guards: 5, troops: E6_HUNTERS }),
        opsStep('meal', 'give', 'e6_flat', ['colony'], 4, { items: [[OPS_BREAD, 24], [OPS_WATER, 16]] })
      ],
      rebels: [
        opsStep('messenger', 'tail', 'e6_flat', ['explorer'], 5, { from: 'e6_citadel', people: 'harkonnen_trooper@matretrooper', ambush: 3, troops: E6_HUNTERS }),
        opsStep('rebels', 'lure', 'e6_flat', ['fighter'], 5, { troops: N2_MATRES, guards: 6 }),
        opsStep('orders', 'search', 'e6_flat', ['explorer'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('table', 'give', 'e6_flat', ['colony', 'builder'], 4, { items: [[OPS_BREAD, 24], [OPS_WATER, 16]] })
      ]
    }
  }
})

CHAPTERS.push({
  id: 'n5', era: 5, free: true, parts: ['n5_hoard', 'n5_keen', 'n5_alive'],
  voices: {
    n5_hoard: { hollow: 'e5_odrade', drill: 'e5_tuek' },
    n5_keen: { rations: 'e5_tuek', fan: 'e5_odrade' },
    n5_alive: { net: 'e5_teg', courier: 'e5_teg' }
  }
}, {
  id: 'n6', era: 6, free: true, parts: ['n6_weather', 'n6_rabbi', 'n6_orders'],
  voices: {
    n6_weather: { mixer: 'e6_bellonda', lamps: 'e6_streggi' },
    n6_rabbi: { stores: 'e6_rebecca', table: 'e6_rebecca' },
    n6_orders: { clauses: 'e5_murbella', messenger: 'e5_murbella' }
  }
})
