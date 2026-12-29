// Nine free missions of eras 4 to 6 (chapters m4 to m6, docs/LIVING_STORY.md 6.9). Only data; same rules as dune_story_m1.js.
// Stand-ins, said in the texts: Giedi Prime for Ix, and those of eras 5 and 6 (dune_story_c7.js, dune_story_c8.js).
Object.assign(OPS_PLACES, {
  m4_dump: { planet: 'arrakis', from: 'e4_ford', near: 160, far: 240, rock: true },
  m4_crypt: { planet: 'giedi', from: 'store', near: 140, far: 220 }
})
const M3_GUARDS = ['harkonnen_trooper', 'harkonnen_rifleman']

Object.assign(OPS, {
  // ---------- era 4 ----------
  // The God Emperor closes the hand that gave spice to the Tleilaxu, for ten years. The envoy still has chests to hide
  m4_nunepi: {
    era: 4, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      open: [
        opsStep('crowd', 'calm', 'e4_onn', ['colony'], 3, { item: OPS_BREAD, troops: ['fremen_warrior'], guards: 7 }),
        opsStep('ledger', 'judge', 'e4_onn', ['explorer', 'colony'], 5, { spread: 28, ambush: 3, troops: ['smuggler_trooper', 'brigand'] }),
        opsStep('chests', 'carry', 'e4_ford', ['colony', 'fighter'], 6, { from: 'e4_onn', loads: 3, ambush: 3, troops: E5_BANDITS }),
        opsStep('scales', 'build', 'e4_ford', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('hired', 'clear', 'e4_ford', ['fighter'], 3, { troops: E5_BANDITS, guards: 7 })
      ],
      quiet: [
        opsStep('accounts', 'search', 'e4_onn', ['explorer'], 5, { caches: 7, need: 3, spread: 30 }),
        opsStep('last_share', 'drive', 'e4_ford', ['explorer'], 6, { from: 'e4_onn', ambush: 3, troops: E5_BANDITS }),
        opsStep('seals', 'give', 'e4_ford', ['builder', 'colony'], 5, { items: [[OPS_IRON, 16], [OPS_COPPER, 12]] }),
        opsStep('second_cart', 'trail', 'm4_dump', ['explorer'], 6, { from: 'e4_ford', signs: 4, ambush: 3, troops: E5_BANDITS }),
        opsStep('hoarders', 'clear', 'm4_dump', ['fighter'], 3, { troops: E5_BANDITS, guards: 7 })
      ]
    }
  },
  // A Truthsayer who is a Mentat in secret leads the Fish Speakers against Ix, where a man was raised out of sight
  m4_anteac: {
    era: 4, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      storm: [
        opsStep('powder', 'drive', 'e5_keep', ['explorer', 'builder'], 6, { from: 'e5_field', ambush: 3, troops: M3_GUARDS }),
        opsStep('doors', 'use', 'e5_keep', ['builder'], 4, { caches: 3, item: OPS_CHARGE, label: true, sneak: false, spread: 24 }),
        opsStep('halls', 'clear', 'e5_keep', ['fighter'], 3, { troops: M3_GUARDS, guards: 8 }),
        opsStep('chamber', 'search', 'e5_keep', ['explorer'], 4, { caches: 7, need: 3, spread: 30 }),
        opsStep('workers', 'calm', 'e5_keep', ['colony'], 3, { item: OPS_WATER, troops: ['harkonnen_overseer'], guards: 6 })
      ],
      reckon: [
        opsStep('engineers', 'judge', 'e5_keep', ['explorer', 'colony'], 5, { spread: 26, ambush: 3, troops: ['harkonnen_overseer', 'harkonnen_trooper'] }),
        opsStep('plans', 'carry', 'e5_field', ['colony', 'fighter'], 5, { from: 'e5_keep', loads: 3, ambush: 3, troops: M3_GUARDS }),
        opsStep('screens', 'build', 'e5_field', ['builder'], 4, { block: '_wall', count: 16 }),
        opsStep('screens_held', 'guard', 'e5_field', ['fighter', 'builder'], 5, { block: '_wall', count: 16, sec: 240, waves: 2, guards: 5, troops: M3_GUARDS }),
        opsStep('sisters', 'give', 'e5_field', ['colony'], 3, { items: [[OPS_WATER, 16], [OPS_WOOL, 12]] })
      ]
    }
  },
  // On Giedi Prime people still pray to Alia behind closed doors. The God Emperor knows. Does he want it stopped?
  m4_cult: {
    era: 4, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 2, fremen: 2 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      report: [
        opsStep('candles', 'trail', 'm4_crypt', ['explorer'], 6, { from: 'store', signs: 4, ambush: 3, troops: M3_GUARDS }),
        opsStep('voice', 'judge', 'm4_crypt', ['explorer', 'colony'], 5, { spread: 26, ambush: 3, troops: ['harkonnen_overseer', 'brigand'] }),
        opsStep('alms', 'give', 'm4_crypt', ['colony'], 4, { items: [[OPS_BREAD, 24]] }),
        opsStep('grille', 'build', 'm4_crypt', ['builder'], 3, { block: 'iron_bars', count: 14 }),
        opsStep('collectors', 'clear', 'm4_crypt', ['fighter'], 3, { troops: E5_BANDITS, guards: 7 })
      ],
      shelter: [
        opsStep('door', 'go', 'm4_crypt', ['explorer'], 3, { radius: 16 }),
        opsStep('lights', 'build', 'm4_crypt', ['builder'], 4, { block: 'lantern', count: 12 }),
        opsStep('lights_held', 'guard', 'm4_crypt', ['fighter', 'builder'], 5, { block: 'lantern', count: 12, sec: 240, waves: 2, guards: 5, troops: M3_GUARDS }),
        opsStep('faithful', 'escort', 'store', ['explorer', 'fighter'], 5, { from: 'm4_crypt', people: 'harkonnen_overseer', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: M3_GUARDS }),
        opsStep('foremen', 'calm', 'store', ['colony'], 3, { item: OPS_BREAD, troops: ['harkonnen_overseer'], guards: 6 })
      ]
    }
  },
  // ---------- era 5 ----------
  // A text without a signature is read everywhere, and burnt everywhere. Its author is a Reverend Mother
  m5_manifesto: {
    era: 5, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      spread: [
        opsStep('press', 'build', 'e5_keen', ['builder'], 5, { block: 'brass_casing', count: 6 }),
        opsStep('paper', 'give', 'e5_keen', ['colony'], 5, { items: [['minecraft:paper', 32], ['minecraft:black_dye', 8]] }),
        opsStep('bales', 'drive', 'temple', ['explorer'], 5, { from: 'e5_keen', ambush: 3, troops: E5_FACES }),
        opsStep('readers', 'calm', 'temple', ['colony'], 3, { item: OPS_WATER, troops: ['fremen_warrior'], guards: 7 }),
        opsStep('burners', 'clear', 'temple', ['fighter'], 3, { troops: E5_PRIESTS, guards: 7 })
      ],
      author: [
        opsStep('copies', 'search', 'temple', ['explorer'], 5, { caches: 7, need: 3, spread: 30 }),
        opsStep('copyist', 'judge', 'temple', ['explorer', 'colony'], 5, { spread: 28, ambush: 3, troops: ['fremen_warrior', 'smuggler_trooper'] }),
        opsStep('ink', 'trail', 'e5_keen', ['explorer'], 5, { from: 'temple', signs: 3, ambush: 3, troops: E5_FACES }),
        opsStep('archive', 'build', 'e5_keen', ['builder'], 4, { block: 'bookshelf', count: 8 }),
        opsStep('fire', 'hold', 'e5_keen', ['fighter'], 5, { sec: 240, waves: 2, guards: 5, troops: E5_FACES })
      ]
    }
  },
  // A Master of the Tleilaxu hides his faith behind his trade, and a Reverend Mother speaks to him in the words of that faith
  m5_waff: {
    era: 5, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 2, fremen: 1 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      faith: [
        opsStep('salt', 'give', 'village', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 16]] }),
        opsStep('master', 'trail', 'e5_camp', ['explorer'], 5, { from: 'village', signs: 4, ambush: 3, troops: E5_FACES }),
        opsStep('circle', 'build', 'e5_camp', ['builder'], 4, { block: '_wall', count: 14 }),
        opsStep('circle_held', 'guard', 'e5_camp', ['fighter', 'builder'], 5, { block: '_wall', count: 14, sec: 240, waves: 2, guards: 5, troops: E5_MATRES }),
        opsStep('retinue', 'calm', 'e5_camp', ['colony'], 3, { item: OPS_WATER, troops: ['smuggler_trooper@tleilaxu'], guards: 6 })
      ],
      doubt: [
        opsStep('masters', 'judge', 'e5_camp', ['explorer', 'colony'], 5, { spread: 28, ambush: 3, troops: ['smuggler_trooper', 'fremen_warrior'] }),
        opsStep('ears', 'use', 'e5_camp', ['builder'], 4, { caches: 4, item: OPS_COPPER, label: true, sneak: true, spread: 26 }),
        opsStep('guest', 'escort', 'village', ['explorer', 'fighter'], 5, { from: 'e5_camp', people: 'smuggler_trooper@tleilaxu', radius: 20, wounded: 3, friends: 2, ambush: 3, troops: E5_FACES }),
        opsStep('doubles', 'clear', 'village', ['fighter'], 3, { troops: E5_FACES, guards: 7 }),
        opsStep('terms', 'give', 'village', ['colony'], 4, { items: [[OPS_COPPER, 16], [OPS_WATER, 12]] })
      ]
    }
  },
  // The Reverend Mother who guards the ghola child would rather he did not live. Prove it to the Sisterhood, or stand in between
  m5_schwangyu: {
    era: 5, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      prove: [
        opsStep('reports', 'search', 'e5_keep', ['explorer'], 5, { caches: 7, need: 3, spread: 30 }),
        opsStep('household', 'judge', 'e5_keep', ['explorer', 'colony'], 5, { spread: 26, ambush: 3, troops: ['atreides_trooper', 'smuggler_trooper'] }),
        opsStep('acolytes', 'calm', 'e5_keep', ['colony'], 3, { item: OPS_WATER, troops: E5_GUARDS, guards: 6 }),
        opsStep('rampart', 'build', 'e5_field', ['builder'], 4, { block: '_wall', count: 16 }),
        opsStep('rampart_held', 'guard', 'e5_field', ['fighter', 'builder'], 5, { block: '_wall', count: 16, sec: 240, waves: 2, guards: 5, troops: E5_FACES })
      ],
      between: [
        opsStep('probe', 'clear', 'e5_field', ['fighter'], 3, { troops: E5_FACES, guards: 7 }),
        opsStep('way_in', 'trail', 'e5_keep', ['explorer'], 5, { from: 'e5_field', signs: 4, ambush: 3, troops: E5_FACES }),
        opsStep('bolts', 'build', 'e5_keep', ['builder'], 3, { block: 'iron_bars', count: 14 }),
        opsStep('own_stores', 'drive', 'e5_keep', ['explorer'], 5, { from: 'e5_field', ambush: 3, troops: E5_FACES }),
        opsStep('nursery', 'give', 'e5_keep', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WOOL, 16]] })
      ]
    }
  },
  // ---------- era 6 ----------
  // Three Futars have broken out on Junction. The Honored Matres pay for their skins
  m6_futars: {
    era: 6, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      follow: [
        opsStep('claws', 'trail', 'e6_flat', ['explorer'], 5, { from: 'e6_citadel', signs: 4, ambush: 3, troops: E6_HUNTERS }),
        opsStep('meat', 'give', 'e6_flat', ['colony'], 4, { items: [['minecraft:cooked_beef', 16], [OPS_WATER, 12]] }),
        opsStep('pen', 'build', 'e6_flat', ['builder'], 4, { block: '_fence', count: 18 }),
        opsStep('pen_held', 'guard', 'e6_flat', ['fighter', 'builder'], 5, { block: '_fence', count: 18, sec: 240, waves: 2, guards: 5, troops: E6_HUNTERS })
      ],
      mislead: [
        opsStep('watchmen', 'calm', 'e6_citadel', ['colony'], 3, { item: OPS_BREAD, troops: ['harkonnen_trooper@matretrooper'], guards: 6 }),
        opsStep('false_scent', 'drive', 'e6_flat', ['explorer'], 5, { from: 'e6_citadel', ambush: 3, troops: E6_HUNTERS }),
        opsStep('snares', 'use', 'e6_flat', ['builder'], 4, { caches: 4, item: OPS_IRON, label: true, sneak: true, spread: 28 }),
        opsStep('hunters', 'clear', 'e6_flat', ['fighter'], 3, { troops: E6_HUNTERS, guards: 8 })
      ]
    }
  },
  // The desert of Chapterhouse moves faster than its maps, and one of those who draw them draws it slower than it is
  m6_streggi: {
    era: 6, house: 'atreides', solari: 230, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      survey: [
        opsStep('instruments', 'drive', 'e6_grove', ['explorer'], 5, { from: 'school', ambush: 3, troops: E5_BANDITS }),
        opsStep('masts', 'build', 'e6_grove', ['builder'], 3, { block: '_rod', count: 6 }),
        opsStep('sand_line', 'trail', 'e6_edge', ['explorer'], 5, { from: 'e6_grove', signs: 4, ambush: 3, troops: E5_BANDITS }),
        opsStep('looters', 'clear', 'e6_edge', ['fighter'], 3, { troops: E5_BANDITS, guards: 7 }),
        opsStep('growers', 'give', 'e6_edge', ['colony'], 3, { items: [[OPS_BREAD, 16], [OPS_WATER, 16]] })
      ],
      compare: [
        opsStep('growers_anger', 'calm', 'school', ['colony'], 3, { item: OPS_WATER, troops: E6_SISTERS, guards: 6 }),
        opsStep('old_maps', 'search', 'school', ['explorer'], 4, { caches: 7, need: 3, spread: 30 }),
        opsStep('map_hand', 'judge', 'school', ['explorer', 'colony'], 5, { spread: 26, ambush: 3, troops: ['atreides_trooper', 'brigand'] }),
        opsStep('beacons', 'build', 'e6_hill', ['builder'], 3, { block: 'lantern', count: 10 }),
        opsStep('beacon_night', 'hold', 'e6_hill', ['fighter'], 5, { sec: 240, waves: 2, guards: 5, troops: E5_BANDITS })
      ]
    }
  },
  // The Handlers come to Buzzell with an alliance in their hands. Dortujla thinks that they breed more than Futars
  m6_handlers: {
    era: 6, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      refuse: [
        opsStep('table', 'give', 'bz_keep', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 12]] }),
        opsStep('envoys', 'judge', 'bz_keep', ['explorer', 'colony'], 5, { spread: 26, ambush: 3, troops: ['smuggler_trooper', 'brigand'] }),
        opsStep('sea_wall', 'build', 'bz_strand', ['builder'], 4, { block: '_wall', count: 16 }),
        opsStep('sea_wall_held', 'guard', 'bz_strand', ['fighter', 'builder'], 5, { block: '_wall', count: 16, sec: 240, waves: 2, guards: 5, troops: E5_BANDITS })
      ],
      listen: [
        opsStep('landing', 'trail', 'bz_keep', ['explorer'], 5, { from: 'bz_strand', signs: 3, ambush: 3, troops: E5_BANDITS }),
        opsStep('guests', 'calm', 'bz_keep', ['colony'], 3, { item: OPS_BREAD, troops: ['smuggler_trooper'], guards: 6 }),
        opsStep('hold_below', 'search', 'bz_strand', ['explorer'], 4, { caches: 7, need: 3, spread: 34 }),
        opsStep('kennels', 'build', 'bz_strand', ['builder'], 3, { block: 'iron_bars', count: 14 }),
        opsStep('matres', 'clear', 'bz_strand', ['fighter'], 3, { troops: E5_MATRES, guards: 8 })
      ]
    }
  }
})

CHAPTERS.push({
  id: 'm4', era: 4, free: true, parts: ['m4_nunepi', 'm4_anteac', 'm4_cult'],
  voices: {
    m4_nunepi: { crowd: 'e4_moneo', last_share: 'e4_moneo' },
    m4_anteac: { chamber: 'e4_anteac', engineers: 'e4_anteac' },
    m4_cult: { candles: 'e4_moneo', door: 'e4_leto' }
  }
}, {
  id: 'm5', era: 5, free: true, parts: ['m5_manifesto', 'm5_waff', 'm5_schwangyu'],
  voices: {
    m5_manifesto: { press: 'e5_odrade', ink: 'e5_tuek' },
    m5_waff: { circle: 'e5_waff', masters: 'e5_odrade' },
    m5_schwangyu: { reports: 'e5_lucilla', way_in: 'e5_teg' }
  }
}, {
  id: 'm6', era: 6, free: true, parts: ['m6_futars', 'm6_streggi', 'm6_handlers'],
  voices: {
    m6_futars: { claws: 'e6_futar', false_scent: 'e6_futar' },
    m6_streggi: { sand_line: 'e6_streggi', map_hand: 'e6_streggi' },
    m6_handlers: { envoys: 'e6_dortujla', landing: 'e6_dortujla' }
  }
})
