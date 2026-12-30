// The audience with the Emperor (chapter emp, era of the war for Arrakis): one mission, two roads to the throne of the
// camp. Only data, on the steps of the other stories. The wiki says the Emperor comes down on Arrakis with his court and
// his Sardaukar; what is asked of the players on the way is made up. The switch, the court and the reward:
// dune_emperor.js. Named to load after dune_story_m1.js (M3_THIEVES).
Object.assign(OPS_PLACES, {
  emp_camp: { planet: 'arrakis', find: 'imperial_hutment' },
  emp_field: { planet: 'arrakis', from: 'emp_camp', near: 110, far: 160 },
  emp_post: { planet: 'arrakis', from: 'emp_camp', near: 220, far: 290 }
})

const EMP_BEARERS = 'smuggler_trooper@pnj/waterseller'

Object.assign(OPS, {
  emp_audience: {
    era: 1, house: 'corrino', solari: 260, rep: 8, hunt: true,
    win: { aim: { atreides: 3, harkonnen: -3 }, pool: {} },
    lose: { aim: { harkonnen: 3 }, pool: {} },
    ways: {
      // the tribute, brought under guard
      tribute: [
        opsStep('muster', 'give', 'emp_post', ['colony', 'builder'], 4, { items: [['dunemm:spice', 16], [OPS_WATER, 8]] }),
        opsStep('roads', 'spy', 'emp_field', ['explorer', 'fighter'], 4, { ambush: 2, troops: M3_THIEVES }),
        opsStep('nest', 'clear', 'emp_field', ['fighter'], 4, { troops: M3_THIEVES, guards: 6 }),
        opsStep('crates', 'carry', 'emp_camp', ['colony', 'explorer', 'fighter'], 5, { from: 'emp_field', loads: 2, ambush: 3, troops: M3_THIEVES }),
        opsStep('column', 'escort', 'emp_camp', ['explorer', 'fighter', 'colony'], 5, { from: 'emp_post', people: EMP_BEARERS, radius: 20, wounded: 3, friends: 2, ambush: 3, troops: M3_THIEVES }),
        opsStep('audience', 'go', 'emp_camp', ['explorer'], 4, { radius: 10 })
      ],
      // the cause, pleaded with what was gathered
      plea: [
        opsStep('witness', 'share', 'emp_field', ['colony'], 4, { people: EMP_BEARERS }),
        opsStep('proofs', 'search', 'emp_field', ['explorer', 'colony'], 4, { caches: 6, need: 3, spread: 30 }),
        opsStep('shelter', 'build', 'emp_field', ['builder'], 3, { block: '_wall', count: 14 }),
        opsStep('archive', 'carry', 'emp_post', ['colony', 'explorer', 'fighter'], 5, { from: 'emp_field', loads: 2, ambush: 3, troops: M3_THIEVES }),
        opsStep('hunters', 'clear', 'emp_post', ['fighter'], 3, { troops: M3_THIEVES, guards: 6 }),
        opsStep('factor', 'terms', 'emp_field', ['colony'], 4, { people: 'smuggler_trooper@pnj/choamfactor' }),
        opsStep('audience', 'go', 'emp_camp', ['explorer'], 4, { radius: 10 })
      ]
    },
    turns: {
      // what the watch of the road finds decides which danger is already dealt with
      tribute: [
        { when: 'spy.guards', at: 'nest', step: opsStep('nest', 'clear', 'emp_field', ['fighter'], 2, { troops: M3_THIEVES, guards: 3 }) },
        { when: 'spy.road', at: 'column', step: opsStep('column', 'escort', 'emp_camp', ['explorer', 'fighter', 'colony'], 4, { from: 'emp_post', people: EMP_BEARERS, radius: 24, wounded: 2, friends: 2, ambush: 1, troops: M3_THIEVES }) },
        { when: 'spy.stores', at: 'crates', step: opsStep('crates', 'carry', 'emp_camp', ['colony', 'explorer', 'fighter'], 3, { from: 'emp_field', loads: 1, ambush: 2, troops: M3_THIEVES }) }
      ],
      // whoever was given water in full gives a hand later
      plea: [
        { when: 'share.smiths', at: 'shelter', step: opsStep('shelter', 'build', 'emp_field', ['builder'], 2, { block: '_wall', count: 6 }) },
        { when: 'share.bearers', at: 'archive', step: opsStep('archive', 'carry', 'emp_post', ['colony', 'explorer', 'fighter'], 3, { from: 'emp_field', loads: 1, ambush: 2, troops: M3_THIEVES }) },
        { when: 'share.scouts', at: 'hunters', step: opsStep('hunters', 'clear', 'emp_post', ['fighter'], 2, { troops: M3_THIEVES, guards: 3 }) }
      ]
    }
  }
})

CHAPTERS.push({ id: 'emp', era: 1, free: true, parts: ['emp_audience'], voices: {
  emp_audience: { muster: 'emp_herald', roads: 'emp_herald', witness: 'emp_irulan', factor: 'emp_irulan', audience: 'emp_bashar' }
} })
