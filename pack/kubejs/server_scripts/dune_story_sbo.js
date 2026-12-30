// The Suboid rising on Ix, told as two memories (chapter sbo). Only data, on the steps of the other stories. The wiki
// gives the frame (the vat people rise against House Vernius, the Tleilaxu are behind it, the old House flees); what
// happens in each mission is made up, and Kaitain stands for Ix, which the pack does not have.
// The switch, the halt and its people: dune_sbo.js.
Object.assign(OPS_PLACES, {
  sbo_halt: { planet: 'kaitain', find: 'sbo_halt', within: 2500 },
  sbo_works: { planet: 'kaitain', from: 'sbo_halt', near: 90, far: 130 },
  sbo_vents: { planet: 'kaitain', from: 'sbo_halt', near: 160, far: 220 }
})

const SBO_PEOPLE = 'smuggler_trooper@suboid', SBO_WATCH = ['sardaukar']

Object.assign(OPS, {
  // the rising: take the works back by force, or keep its people fed
  sbo_pillar: {
    era: 2, house: 'atreides', solari: 260, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      hands: [
        opsStep('floor', 'spy', 'sbo_works', ['explorer', 'fighter'], 4, { ambush: 2, troops: M3_THIEVES }),
        opsStep('gate', 'build', 'sbo_halt', ['builder'], 3, { block: '_wall', count: 16 }),
        opsStep('nest', 'clear', 'sbo_works', ['fighter'], 4, { troops: M3_THIEVES, guards: 7 }),
        opsStep('charges', 'use', 'sbo_vents', ['builder', 'explorer'], 4, { caches: 4, item: OPS_WIRE, label: true, sneak: true, spread: 24 }),
        opsStep('wounded', 'escort', 'sbo_halt', ['explorer', 'fighter', 'colony'], 5, { from: 'sbo_vents', people: SBO_PEOPLE, radius: 20, wounded: 4, friends: 1, ambush: 3, troops: M3_THIEVES })
      ],
      bread: [
        opsStep('ration', 'share', 'sbo_works', ['colony'], 4, { people: SBO_PEOPLE }),
        opsStep('lamps', 'relay', 'sbo_vents', ['builder', 'explorer'], 5, { from: 'sbo_works', ambush: 3, troops: M3_THIEVES }),
        opsStep('loaves', 'carry', 'sbo_halt', ['colony', 'explorer', 'fighter'], 5, { from: 'sbo_works', loads: 2, ambush: 3, troops: M3_THIEVES }),
        opsStep('preacher', 'judge', 'sbo_works', ['explorer', 'colony'], 5, { spread: 28, troops: [SBO_PEOPLE] }),
        opsStep('crowd', 'calm', 'sbo_works', ['colony', 'builder'], 3, { item: OPS_BREAD, troops: [SBO_PEOPLE], guards: 6 }),
        opsStep('shelter', 'build', 'sbo_halt', ['builder'], 3, { block: '_slab', count: 12 })
      ]
    },
    turns: {
      hands: [
        { when: 'spy.guards', at: 'nest', step: opsStep('nest', 'clear', 'sbo_works', ['fighter'], 3, { troops: M3_THIEVES, guards: 4 }) },
        { when: 'spy.road', at: 'wounded', step: opsStep('wounded', 'escort', 'sbo_halt', ['explorer', 'fighter', 'colony'], 4, { from: 'sbo_vents', people: SBO_PEOPLE, radius: 24, wounded: 3, friends: 1, ambush: 2, troops: M3_THIEVES }) },
        { when: 'spy.stores', at: 'gate', step: opsStep('gate', 'build', 'sbo_halt', ['builder'], 2, { block: '_wall', count: 7 }) }
      ],
      bread: [
        { when: 'share.smiths', at: 'shelter', step: opsStep('shelter', 'build', 'sbo_halt', ['builder'], 2, { block: '_slab', count: 6 }) },
        { when: 'share.bearers', at: 'loaves', step: opsStep('loaves', 'carry', 'sbo_halt', ['colony', 'explorer', 'fighter'], 3, { from: 'sbo_works', loads: 1, ambush: 2, troops: M3_THIEVES }) },
        { when: 'share.scouts', at: 'crowd', step: opsStep('crowd', 'calm', 'sbo_works', ['colony', 'builder'], 2, { item: OPS_BREAD, troops: [SBO_PEOPLE], guards: 3 }) }
      ]
    }
  },
  // the way out: run the old mine line, or slip through the drifts on foot
  sbo_rail: {
    era: 2, house: 'atreides', solari: 260, rep: 8, hunt: true,
    win: { aim: { atreides: 3 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      line: [
        opsStep('pump', 'power', 'sbo_halt', ['builder'], 6, { block: 'create:mechanical_pump', gap: 24, sec: 60, ambush: 3, troops: M3_THIEVES }),
        opsStep('floorboards', 'build', 'sbo_halt', ['builder'], 3, { block: '_slab', count: 12 }),
        opsStep('family', 'escort', 'sbo_halt', ['explorer', 'fighter', 'colony'], 5, { from: 'sbo_works', people: SBO_PEOPLE, radius: 20, wounded: 3, friends: 1, ambush: 3, troops: M3_THIEVES, limit: 9 }),
        opsStep('decoy', 'lure', 'sbo_works', ['fighter'], 4, { troops: SBO_WATCH, guards: 4 }),
        opsStep('platform', 'hold', 'sbo_halt', ['fighter'], 6, { sec: 240, waves: 2, guards: 3, troops: M3_THIEVES })
      ],
      drift: [
        opsStep('pass', 'terms', 'sbo_works', ['colony'], 4, { people: SBO_PEOPLE }),
        opsStep('marks', 'trail', 'sbo_works', ['explorer'], 5, { from: 'sbo_halt', signs: 4, ambush: 3, troops: M3_THIEVES }),
        opsStep('plans', 'search', 'sbo_vents', ['builder', 'explorer'], 4, { caches: 6, need: 3, spread: 30 }),
        opsStep('watch', 'clear', 'sbo_vents', ['fighter'], 4, { troops: SBO_WATCH, guards: 3 }),
        opsStep('stragglers', 'escort', 'sbo_halt', ['explorer', 'colony'], 5, { from: 'sbo_vents', people: SBO_PEOPLE, radius: 20, wounded: 2, friends: 1, ambush: 2, troops: M3_THIEVES }),
        opsStep('stores', 'give', 'sbo_halt', ['colony'], 3, { items: [[OPS_WATER, 10], [OPS_BREAD, 10]] })
      ]
    }
  }
})

CHAPTERS.push({ id: 'sbo', era: 2, free: true, parts: ['sbo_pillar', 'sbo_rail'], voices: {
  sbo_pillar: { floor: 'sbo_foreman', gate: 'sbo_captain', ration: 'sbo_foreman', preacher: 'sbo_captain' },
  sbo_rail: { pump: 'sbo_foreman', pass: 'sbo_captain' }
} })
