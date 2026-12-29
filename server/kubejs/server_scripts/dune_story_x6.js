// Two rescues of docs/BOOKS_COVERAGE.md (6): the blinded company of Naraj (the Jihad) and the flight from Tleilax before
// the fire (the war of the Matres). Only data, like dune_story_c1.js. Naraj, Farok, Tarahell and Otheym's sickness are
// the wiki's; the company, the sound posts and the proof are ours. Salusa's ground stands for the moon of Naraj, unnamed, and
// Giedi Prime's for Tleilax.

const X6_RAIDERS = ['brigand', 'brigand_rifleman'], X6_HUNTERS = ['harkonnen_trooper@matretrooper'], X6_CLERKS = 'atreides_trooper@copyist'

Object.assign(OPS_PLACES, {
  d2n_camp: { planet: 'salusa', from: 'parade', near: 300, far: 380 },
  d2n_crater: { planet: 'salusa', from: 'd2n_camp', near: 110, far: 160 },
  d2n_wreck: { planet: 'salusa', from: 'd2n_crater', near: 90, far: 140 },
  d4t_lab: { planet: 'giedi', find: 'tleilax_lab' },
  d4t_field: { planet: 'giedi', from: 'd4t_lab', near: 150, far: 220 }
})

Object.assign(OPS, {
  // a company blinded on a moon of Naraj: bring the men down at once, or first take what is left of the burner
  d2_naraj: {
    era: 2, house: 'fremen', solari: 240, rep: 8, hunt: true,
    win: { aim: { fremen: 4 }, pool: { fremen: 1 } },
    lose: { aim: { fremen: -3 }, pool: {} },
    ways: {
      men: [
        opsStep('tarahell', 'give', 'post', ['colony'], 5, { items: [[OPS_WATER, 8]] }),
        opsStep('camp', 'go', 'd2n_camp', ['explorer'], 8),
        opsStep('company', 'search', 'd2n_crater', ['explorer'], 6, { caches: 6, need: 4, spread: 36 }),
        opsStep('line', 'build', 'd2n_crater', ['builder'], 4, { block: 'note_block', count: 8 }),
        opsStep('lead', 'escort', 'd2n_camp', ['explorer', 'fighter', 'colony'], 6, { from: 'd2n_crater', people: 'fremen_rifleman', radius: 14, wounded: 4, ambush: 3, troops: X6_RAIDERS }),
        opsStep('beds', 'give', 'd2n_camp', ['colony'], 4, { items: [[OPS_WOOL, 16], [OPS_BREAD, 12]] })
      ],
      proof: [
        opsStep('tarahell', 'give', 'post', ['colony'], 5, { items: [[OPS_WATER, 8]] }),
        opsStep('casing', 'use', 'd2n_wreck', ['explorer'], 5, { item: 'minecraft:paper', label: true, sneak: true, caches: 3, spread: 30, limit: 12 }),
        opsStep('holders', 'clear', 'd2n_wreck', ['fighter', 'builder'], 5, { troops: X6_RAIDERS, guards: 6 }),
        opsStep('company', 'search', 'd2n_crater', ['explorer'], 8, { caches: 7, need: 4, spread: 40 }),
        opsStep('late', 'escort', 'd2n_camp', ['explorer', 'fighter', 'colony'], 7, { from: 'd2n_crater', people: 'fremen_rifleman', radius: 14, wounded: 3, ambush: 5, troops: X6_RAIDERS })
      ]
    }
  },
  // Tleilax is about to burn: nothing to conquer here, only what can be taken off the planet in time
  d4_tleilax: {
    era: 5, house: 'atreides', solari: 260, rep: 8, hunt: true,
    win: { aim: { atreides: 4 }, pool: {} },
    lose: { aim: { atreides: -2 }, pool: {} },
    ways: {
      archive: [
        opsStep('wall', 'go', 'd4t_lab', ['explorer'], 8),
        opsStep('keys', 'search', 'd4t_lab', ['explorer'], 4, { caches: 6, need: 3, spread: 26 }),
        opsStep('records', 'use', 'd4t_lab', ['explorer', 'builder'], 4, { item: 'minecraft:paper', label: true, sneak: true, caches: 4, spread: 26, limit: 8 }),
        opsStep('crates', 'carry', 'd4t_field', ['colony', 'fighter'], 6, { from: 'd4t_lab', loads: 5, ambush: 4, troops: X6_HUNTERS }),
        opsStep('lifter', 'hold', 'd4t_field', ['fighter'], 5, { sec: 240, waves: 3, guards: 4, troops: X6_HUNTERS })
      ],
      people: [
        opsStep('wall', 'go', 'd4t_lab', ['explorer'], 8),
        opsStep('gate', 'clear', 'd4t_lab', ['fighter'], 5, { troops: X6_HUNTERS, guards: 6 }),
        opsStep('masks', 'give', 'd4t_lab', ['colony', 'builder'], 4, { items: [[OPS_WOOL, 12], [OPS_WATER, 16]] }),
        opsStep('column', 'escort', 'd4t_field', ['explorer', 'fighter', 'colony'], 6, { from: 'd4t_lab', people: X6_CLERKS, radius: 20, wounded: 4, ambush: 4, troops: X6_HUNTERS }),
        opsStep('lifter', 'hold', 'd4t_field', ['fighter'], 6, { sec: 300, waves: 3, guards: 4, troops: X6_HUNTERS })
      ]
    }
  }
})

CHAPTERS.push(
  { id: 'd2n', era: 2, free: true, parts: ['d2_naraj'], voices: {
    d2_naraj: { tarahell: 'otheym', camp: 'farok', company: 'farok', lead: 'farok', casing: 'irulan', holders: 'stilgar', late: 'farok' }
  } },
  { id: 'd4t', era: 5, free: true, parts: ['d4_tleilax'], voices: {
    d4_tleilax: { wall: 'e5_odrade', records: 'e5_odrade', gate: 'e5_teg', column: 'e5_teg', lifter: 'e5_teg' }
  } }
)
