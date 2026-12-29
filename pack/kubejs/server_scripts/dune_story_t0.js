// Three side missions of the fifth era (chapter wx5b, docs/LIVING_STORY.md 6.16). Only data, on the steps of the other
// stories. All three are our own situations: they stand beside the books and decide nothing of them.
// Stand-ins, said in the texts: Giedi Prime for Gammu, and the ground under the Guild ship for its hold.
const LTW_MATRES = ['harkonnen_trooper@matretrooper'], LTW_MEN = ['smuggler_trooper']

Object.assign(OPS_PLACES, {
  wx_ysai: { planet: 'giedi', from: 'e5_keep', near: 260, far: 330 },
  wx_cellars: { planet: 'giedi', from: 'wx_ysai', near: 130, far: 190 },
  wx_field: { planet: 'giedi', from: 'e5_keep', near: 340, far: 420 },
  wx_sheds: { planet: 'giedi', from: 'wx_field', near: 110, far: 170 },
  wx_citadel: { planet: 'arrakis', find: 'bks_citadel', or: 'sietch', within: 2500 },
  wx_dumps: { planet: 'arrakis', from: 'wx_citadel', near: 110, far: 170 }
})

Object.assign(OPS, {
  // A curfew falls on the town of Ysai, and the families who fed the old Bashar's men are on a list
  wx_ysai: {
    era: 5, house: 'atreides', solari: 250, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      quiet: [
        opsStep('watch', 'spy', 'wx_ysai', ['explorer', 'fighter'], 5, { ambush: 2, troops: LTW_MATRES }),
        opsStep('lists', 'search', 'wx_ysai', ['explorer'], 4, { caches: 6, need: 3, spread: 30 }),
        opsStep('bread', 'give', 'wx_ysai', ['colony'], 2, { items: [[OPS_BREAD, 16]] }),
        opsStep('families', 'escort', 'wx_cellars', ['explorer', 'colony', 'fighter'], 6, { from: 'wx_ysai', people: 'smuggler_trooper@nursery', radius: 20, wounded: 3, friends: 1, ambush: 3, troops: LTW_MATRES }),
        opsStep('goods', 'carry', 'wx_cellars', ['colony', 'fighter', 'builder'], 4, { from: 'wx_ysai', loads: 3, ambush: 2, troops: LTW_MATRES })
      ],
      loud: [
        opsStep('informer', 'chase', 'wx_ysai', ['explorer'], 4, { runner: 'smuggler_trooper', ambush: 2, troops: LTW_MATRES }),
        opsStep('crowd', 'calm', 'wx_ysai', ['colony'], 3, { item: OPS_BREAD, troops: LTW_MEN, guards: 5 }),
        opsStep('cart', 'drive', 'wx_cellars', ['explorer'], 5, { from: 'wx_ysai', ambush: 3, troops: LTW_MATRES }),
        opsStep('door', 'build', 'wx_cellars', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('patrol', 'clear', 'wx_cellars', ['fighter'], 4, { troops: LTW_MATRES, guards: 7 })
      ]
    },
    turns: {
      quiet: [
        { when: 'spy.guards', at: 'families', step: opsStep('families', 'escort', 'wx_cellars', ['explorer', 'colony', 'fighter'], 5, { from: 'wx_ysai', people: 'smuggler_trooper@nursery', radius: 20, wounded: 3, friends: 1, ambush: 1, troops: LTW_MATRES }) },
        { when: 'spy.road', at: 'goods', step: opsStep('goods', 'carry', 'wx_cellars', ['colony', 'fighter', 'builder'], 3, { from: 'wx_ysai', loads: 2, ambush: 1, troops: LTW_MATRES }) },
        { when: 'spy.stores', at: 'bread', step: opsStep('bread', 'give', 'wx_ysai', ['colony'], 1, { items: [[OPS_BREAD, 8]] }) }
      ]
    }
  },
  // Mother Superior's party is held aboard a Guild ship. The old Bashar wants her out without a shot
  wx_field: {
    era: 5, house: 'atreides', solari: 250, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      fault: [
        opsStep('manifest', 'search', 'wx_field', ['explorer', 'colony'], 4, { caches: 6, need: 3, spread: 28 }),
        opsStep('coupling', 'use', 'wx_field', ['builder', 'explorer', 'fighter'], 4, { caches: 4, item: OPS_WIRE, label: true, sneak: true, spread: 24, limit: 15 }),
        opsStep('parts', 'carry', 'wx_field', ['colony', 'builder'], 4, { from: 'wx_sheds', loads: 3 }),
        opsStep('mounting', 'build', 'wx_field', ['builder'], 3, { block: '_slab', count: 10 }),
        opsStep('crew', 'give', 'wx_field', ['colony'], 2, { items: [[OPS_WATER, 12], [OPS_BREAD, 8]] })
      ],
      papers: [
        opsStep('factor', 'tail', 'wx_field', ['explorer', 'fighter'], 5, { from: 'wx_sheds', people: 'smuggler_trooper@weigher', ambush: 2, troops: LTW_MEN }),
        opsStep('forger', 'judge', 'wx_sheds', ['explorer', 'colony'], 4, { spread: 24, ambush: 2, troops: LTW_MEN }),
        opsStep('fees', 'give', 'wx_field', ['colony', 'builder'], 3, { items: [[OPS_SOLARI, 40]] }),
        opsStep('captain', 'terms', 'wx_field', ['colony'], 5, { people: 'smuggler_trooper@weigher' }),
        opsStep('gate', 'go', 'wx_sheds', ['explorer'], 2, {})
      ]
    }
  },
  // The Famine Times. Hoard hunters are pulling the Citadel of the God Emperor down. Nothing of it is removed by the game
  wx_citadel: {
    era: 5, house: 'atreides', solari: 250, rep: 8, hunt: true,
    win: { aim: { atreides: 2, fremen: 2 }, pool: {} },
    lose: { aim: { atreides: -1 }, pool: {} },
    ways: {
      ahead: [
        opsStep('walls', 'survey', 'wx_citadel', ['explorer', 'fighter'], 5, { ambush: 2, troops: M3_THIEVES }),
        opsStep('hollow', 'sound', 'wx_citadel', ['explorer'], 4, { spread: 42, ambush: 2, troops: M3_THIEVES }),
        opsStep('prop', 'build', 'wx_citadel', ['builder'], 3, { block: '_wall', count: 12 }),
        opsStep('plans', 'search', 'wx_citadel', ['explorer'], 4, { caches: 7, need: 3, spread: 28 }),
        opsStep('out', 'carry', 'wx_dumps', ['colony', 'fighter'], 5, { from: 'wx_citadel', loads: 4, ambush: 3, troops: M3_THIEVES })
      ],
      crowd: [
        opsStep('hunters', 'calm', 'wx_citadel', ['colony'], 4, { item: OPS_BREAD, troops: ['brigand'], guards: 7 }),
        opsStep('meals', 'give', 'wx_dumps', ['colony'], 3, { items: [[OPS_BREAD, 20], [OPS_WATER, 12]] }),
        opsStep('bands', 'hold', 'wx_citadel', ['fighter', 'explorer'], 5, { sec: 240, waves: 3, guards: 4, troops: M3_THIEVES }),
        opsStep('share', 'terms', 'wx_citadel', ['colony'], 4, { people: 'brigand' }),
        opsStep('yard', 'build', 'wx_dumps', ['builder'], 3, { block: '_stairs', count: 12 })
      ]
    }
  }
})

CHAPTERS.push({ id: 'wx5b', era: 5, free: true, parts: ['wx_ysai', 'wx_field', 'wx_citadel'], voices: {
  wx_ysai: { watch: 'e5_lucilla', families: 'e5_lucilla', informer: 'e5_teg', cart: 'e5_teg' },
  wx_field: { manifest: 'e5_teg', coupling: 'e5_teg', factor: 'e5_odrade', captain: 'e5_odrade' },
  wx_citadel: { walls: 'e5_odrade', plans: 'e5_odrade', hunters: 'e5_sheeana', bands: 'e5_sheeana' }
} })
