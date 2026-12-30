// Free missions of eras 5 and 6 (chapters wx5, wx6, docs/LIVING_STORY.md 6.15). Only data, on the steps of the other
// stories. wx_bandalong is told as a memory. The probe on the old Bashar is never shown: only what comes before it.
const WX_MATRES = 'harkonnen_trooper@matretrooper', WX_SISTER = 'atreides_trooper@benegesserit/noble'

Object.assign(OPS_PLACES, {
  wx_probe: { planet: 'giedi', from: 'e5_keep', near: 150, far: 220 },
  wx_cellar: { planet: 'giedi', from: 'wx_probe', near: 150, far: 220 },
  wx_tabr: { planet: 'arrakis', from: 'sietch', near: 320, far: 420, rock: true },
  wx_deep: { planet: 'arrakis', from: 'wx_tabr', near: 120, far: 180, rock: true },
  wx_court: { planet: 'kaitain', from: 'e6_citadel', near: 200, far: 260 },
  wx_bandalong: { planet: 'giedi', from: 'e5_keep', near: 300, far: 380 },
  wx_tanks: { planet: 'giedi', from: 'wx_bandalong', near: 140, far: 200 }
})

Object.assign(OPS, {
  // On Gammu, the Honored Matres mean to take the old Bashar and put their probe on him. Get to them first
  wx_probe: {
    era: 5, house: 'atreides', solari: 260, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      rescue: [
        opsStep('shadow', 'tail', 'wx_probe', ['explorer', 'fighter'], 6, { from: 'e5_keep', people: 'smuggler_trooper', ambush: 3, troops: M3_THIEVES }),
        opsStep('three', 'trio', 'wx_probe', ['fighter', 'explorer'], 4, { troops: [WX_MATRES], rings: 2 }),
        opsStep('cart', 'drive', 'wx_cellar', ['explorer'], 5, { from: 'wx_probe', ambush: 3, troops: M3_THIEVES }),
        opsStep('rest', 'give', 'wx_cellar', ['colony'], 3, { items: [[OPS_WATER, 12], [OPS_BREAD, 8]] }),
        opsStep('cellar', 'build', 'wx_cellar', ['builder'], 3, { block: '_wall', count: 14 })
      ],
      inside: [
        opsStep('guard', 'bout', 'wx_probe', ['fighter'], 5, { troops: [WX_MATRES] }),
        opsStep('runner', 'chase', 'wx_probe', ['explorer'], 4, { runner: 'smuggler_trooper', ambush: 2, troops: M3_THIEVES }),
        opsStep('veterans', 'escort', 'wx_cellar', ['explorer', 'colony', 'fighter'], 6, { from: 'wx_probe', people: 'atreides_trooper@tegveteran', radius: 20, wounded: 4, friends: 1, ambush: 3, troops: M3_THIEVES }),
        opsStep('barricade', 'build', 'wx_cellar', ['builder'], 3, { block: '_stairs', count: 10 }),
        opsStep('rest', 'give', 'wx_cellar', ['colony'], 3, { items: [[OPS_WATER, 16]] })
      ]
    }
  },
  // Under Sietch Tabr the God Emperor left words and spice. Odrade reads them
  wx_tabr: {
    era: 5, house: 'atreides', solari: 260, rep: 8, hunt: true,
    win: { aim: { atreides: 3, fremen: 2 }, pool: {} },
    lose: { aim: { atreides: -1 }, pool: {} },
    ways: {
      spice: [
        opsStep('ground', 'survey', 'wx_tabr', ['explorer', 'fighter'], 5, { ambush: 3, troops: M3_THIEVES }),
        opsStep('storm', 'gale', 'wx_tabr', ['explorer', 'fighter'], 5, { ambush: 3, troops: M3_THIEVES }),
        opsStep('haul', 'carry', 'wx_deep', ['colony', 'fighter'], 5, { from: 'wx_tabr', loads: 3, ambush: 3, troops: ['fremen_rifleman@rakispriest'] }),
        opsStep('water', 'give', 'wx_deep', ['colony'], 3, { items: [[OPS_WATER, 12]] }),
        opsStep('arch', 'build', 'wx_deep', ['builder'], 3, { block: '_stairs', count: 12 })
      ],
      message: [
        opsStep('ground', 'survey', 'wx_tabr', ['explorer', 'fighter'], 5, { ambush: 3, troops: M3_THIEVES }),
        opsStep('priests', 'spy', 'wx_deep', ['explorer', 'fighter'], 5, { ambush: 3, troops: ['fremen_rifleman@rakispriest'] }),
        opsStep('hollow', 'sound', 'wx_deep', ['explorer'], 4, { spread: 44, ambush: 3, troops: M3_THIEVES }),
        opsStep('reseal', 'build', 'wx_deep', ['builder'], 3, { block: '_wall', count: 16 }),
        opsStep('water', 'give', 'wx_deep', ['colony'], 3, { items: [[OPS_WATER, 12], [OPS_BREAD, 8]] })
      ]
    },
    turns: {
      message: [
        { when: 'spy.guards', at: 'hollow', step: opsStep('hollow', 'sound', 'wx_deep', ['explorer'], 4, { spread: 44, ambush: 1, troops: M3_THIEVES }) },
        { when: 'spy.road', at: 'water', step: opsStep('water', 'give', 'wx_deep', ['colony'], 2, { items: [[OPS_WATER, 6], [OPS_BREAD, 4]] }) },
        { when: 'spy.stores', at: 'reseal', step: opsStep('reseal', 'build', 'wx_deep', ['builder'], 2, { block: '_wall', count: 8 }) }
      ]
    }
  },
  // Dortujla comes back to Chapterhouse's enemies with an offer. She must reach their court alive
  wx_embassy: {
    era: 6, house: 'atreides', solari: 260, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      openly: [
        opsStep('sister', 'escort', 'e6_citadel', ['explorer', 'fighter', 'colony'], 6, { from: 'wx_court', people: WX_SISTER, lead: 'dune.era.who.e6_dortujla', radius: 20, wounded: 3, friends: 1, ambush: 3, troops: [WX_MATRES] }),
        opsStep('dais', 'build', 'e6_citadel', ['builder'], 3, { block: '_slab', count: 12 }),
        opsStep('offer', 'terms', 'e6_citadel', ['colony'], 5, { people: WX_MATRES }),
        opsStep('knife', 'judge', 'e6_citadel', ['explorer', 'colony'], 5, { spread: 24, ambush: 3, troops: [WX_MATRES] })
      ],
      tail: [
        opsStep('officer', 'tail', 'wx_court', ['explorer', 'fighter'], 6, { from: 'e6_citadel', people: WX_MATRES, ambush: 3, troops: M3_THIEVES }),
        opsStep('sister', 'escort', 'e6_citadel', ['explorer', 'fighter', 'colony'], 6, { from: 'wx_court', people: WX_SISTER, lead: 'dune.era.who.e6_dortujla', radius: 20, wounded: 3, friends: 1, ambush: 3, troops: [WX_MATRES] }),
        opsStep('dais', 'build', 'e6_citadel', ['builder'], 3, { block: '_wall', count: 12 }),
        opsStep('offer', 'terms', 'e6_citadel', ['colony'], 5, { people: WX_MATRES })
      ]
    }
  },
  // A memory of Bandalong, on the ground of Giedi Prime which stands for Tleilax
  wx_bandalong: {
    era: 6, house: 'atreides', solari: 260, rep: 8, hunt: true,
    win: { aim: { atreides: 4 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      assault: [
        opsStep('street', 'press', 'wx_bandalong', ['fighter', 'explorer'], 6, { troops: [WX_MATRES], guards: 4, friends: 'atreides_trooper@tegveteran' }),
        opsStep('shield', 'dome', 'wx_bandalong', ['fighter'], 5, { troops: [WX_MATRES], guards: 5 }),
        opsStep('freed', 'give', 'wx_tanks', ['colony'], 4, { items: [[OPS_WATER, 16], [OPS_BREAD, 12]] }),
        opsStep('post', 'build', 'wx_tanks', ['builder'], 3, { block: '_wall', count: 14 })
      ],
      starve: [
        opsStep('convoy', 'ambush', 'wx_bandalong', ['fighter', 'explorer'], 6, { troops: [WX_MATRES], guards: 6, friends: 'atreides_trooper@tegveteran' }),
        opsStep('line', 'build', 'wx_bandalong', ['builder'], 3, { block: '_slab', count: 14 }),
        opsStep('surrender', 'terms', 'wx_bandalong', ['colony'], 5, { people: WX_MATRES }),
        opsStep('vaults', 'search', 'wx_tanks', ['explorer'], 4, { caches: 6, need: 3, spread: 28 }),
        opsStep('freed', 'give', 'wx_tanks', ['colony'], 3, { items: [[OPS_WATER, 12]] })
      ]
    }
  }
})

CHAPTERS.push(
  { id: 'wx5', era: 5, free: true, parts: ['wx_probe', 'wx_tabr'], voices: {
    wx_probe: { shadow: 'e5_lucilla', guard: 'e5_lucilla', veterans: 'e5_teg', cart: 'e5_teg' },
    wx_tabr: { ground: 'e5_odrade', priests: 'e5_odrade', haul: 'e5_odrade' }
  } },
  { id: 'wx6', era: 6, free: true, parts: ['wx_embassy', 'wx_bandalong'], voices: {
    wx_embassy: { sister: 'e6_dortujla', offer: 'e6_dortujla', officer: 'e6_dortujla' },
    wx_bandalong: { street: 'e5_murbella', convoy: 'e5_murbella', freed: 'e5_murbella' }
  } }
)
