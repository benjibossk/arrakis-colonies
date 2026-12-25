// The town council (docs/MORE_CONTENT.md, addition 11): the matters, as data. The council is the pack's own invention.
// One more matter is one more entry here, plus its lines in the lang files (council.m.<matter>.*).
//
// matter: see (building types, one of which must stand in the colony), first card, cards
// card:   see (walk to that building before answering; left out: answer at once), say (lines of citizens), answers
// answer: gauges, reps (first time only), law (adopted), next (card that follows), min (planned minutes of the work),
//         closedBy (laws that close it), helpedBy ({law: gauges}), needs ({building} standing), dim,
//         work: {type:'blocks', list:[[block, count, scales with players]]} | {type:'give', item, n}
//             | {type:'level', types:[]} | {type:'visit', building, n} | {type:'fight', men} ; no work: a decree
const COUNCIL_GAUGES = ['water', 'order', 'faith', 'trade', 'health']
const COUNCIL_LAWS = { water_first: 'water', open_account: 'order', shrines_stand: 'faith', no_weapon_hall: 'order' }
const COUNCIL_HOUSES = {
  water: { id: 'guild', item: 'dune:literjon', n: 4 },
  order: { id: 'watch', item: 'minecraft:shield', n: 1 },
  faith: { id: 'school', item: 'minecraft:book', n: 3 },
  trade: { id: 'market', item: 'dune:solari', n: 20 },
  health: { id: 'healing', item: 'dune:antidote', n: 2 }
}
const COUNCIL_WORKSHOPS = ['sawmill', 'stonemason', 'blacksmith', 'crusher', 'builder']

const COUNCIL_MATTERS = {
  water: {
    see: ['residence', 'townhall'], first: 'a',
    cards: {
      a: {
        see: ['residence', 'townhall'], say: 3,
        answers: {
          windtraps: { work: { type: 'blocks', list: [['dune:windtrap', 3, true]] }, min: 20, gauges: { water: 18, trade: -2 }, reps: { fremen: 2 }, next: 'well' },
          ration: { law: 'water_first', min: 0, gauges: { water: 8, order: 6, trade: -8, health: -6 }, reps: { atreides: 1 }, next: 'thirst' },
          account: { law: 'open_account', work: { type: 'visit', building: 'residence', n: 3 }, min: 8, needs: { building: ['residence'], count: 2 }, gauges: { water: 4, order: 10, trade: 4 }, reps: { bene_gesserit: 1 }, next: 'hidden' }
        }
      },
      well: {
        say: 1,
        answers: {
          common: { law: 'water_first', min: 0, gauges: { water: 4, faith: 8 }, reps: { fremen: 2 } },
          guild: { work: { type: 'give', item: 'dune:literjon', n: 4 }, min: 15, gauges: { trade: 12, water: 4, faith: -6 }, reps: { smugglers: 2 } }
        }
      },
      thirst: {
        say: 1,
        answers: {
          pardon: { work: { type: 'give', item: 'dune:literjon', n: 6 }, min: 20, gauges: { faith: 8, order: -4 }, reps: { fremen: 2 } },
          punish: { work: { type: 'blocks', list: [['minecraft:iron_bars', 16, true]] }, min: 10, gauges: { order: 10, faith: -8, health: -4 }, reps: { harkonnen: 1 } }
        }
      },
      hidden: {
        say: 1,
        answers: {
          open: { work: { type: 'level', types: ['warehouse', 'cook', 'residence'] }, min: 30, gauges: { water: 12, order: 4 }, reps: { atreides: 2 } },
          pardon: { min: 0, gauges: { faith: 6, trade: 4, order: -6 }, reps: { smugglers: 1 } }
        }
      }
    }
  },
  machines: {
    see: COUNCIL_WORKSHOPS, first: 'a',
    cards: {
      a: {
        see: COUNCIL_WORKSHOPS, say: 3,
        answers: {
          safe: { work: { type: 'level', types: COUNCIL_WORKSHOPS }, min: 30, gauges: { health: 14, order: 6, trade: -4 }, reps: { atreides: 2 }, next: 'repaired' },
          paid: { work: { type: 'fight', men: 3 }, min: 15, gauges: { order: 10 }, reps: { corrino: 2, smugglers: -2 }, next: 'judge' },
          order: { min: 0, gauges: { order: 8, trade: 6, health: -12 }, reps: { harkonnen: 2 }, next: 'again' }
        }
      },
      repaired: {
        say: 1,
        answers: {
          word: { min: 0, gauges: { faith: 4, order: 4, health: 4 } },
          bonus: { work: { type: 'give', item: 'minecraft:bread', n: 16 }, min: 10, gauges: { trade: 8, health: 4 }, reps: { smugglers: 1 } }
        }
      },
      judge: {
        say: 1,
        answers: {
          pardon: { min: 0, gauges: { faith: 8, order: -4 }, helpedBy: { open_account: { order: 4 } }, reps: { bene_gesserit: 2 } },
          banish: { min: 0, gauges: { order: 8, faith: -6 }, reps: { corrino: 1 } }
        }
      },
      again: {
        say: 1,
        answers: {
          infirmary: { work: { type: 'level', types: ['hospital', 'cook'] }, min: 30, gauges: { health: 14 }, reps: { atreides: 1 } },
          silence: { work: { type: 'give', item: 'minecraft:bread', n: 24 }, min: 10, gauges: { order: 4, health: -10, faith: -6 }, reps: { harkonnen: 1 } }
        }
      }
    }
  },
  shrine: {
    see: ['townhall'], first: 'a',
    cards: {
      a: {
        see: ['townhall'], say: 3,
        answers: {
          move: { work: { type: 'blocks', list: [['minecraft:chiseled_sandstone', 8, true], ['dune:glowglobe', 2, false]] }, min: 20, gauges: { faith: 4, trade: 10 }, reps: { corrino: 1 }, next: 'moved' },
          road: { law: 'shrines_stand', work: { type: 'blocks', list: [['minecraft:smooth_sandstone', 24, true]] }, min: 20, gauges: { faith: 12, trade: 4 }, reps: { fremen: 2 }, next: 'pilgrims' },
          grove: { dim: 'dune:arrakis', closedBy: ['water_first'], work: { type: 'blocks', list: [['dunemm:mesquite_sapling', 4, false]] }, min: 25, gauges: { faith: 8, water: -6, health: 8 }, reps: { fremen: 3 }, next: 'pilgrims' },
          clear: { needs: { building: ['guardtower'] }, closedBy: ['no_weapon_hall', 'shrines_stand'], min: 0, gauges: { order: 8, trade: 8, faith: -18 }, reps: { harkonnen: 2 }, next: 'anger' }
        }
      },
      moved: {
        say: 1,
        answers: {
          procession: { work: { type: 'give', item: 'dune:literjon', n: 6 }, min: 20, gauges: { faith: 10, water: -6 }, reps: { fremen: 2 } },
          leave: { min: 0, gauges: { faith: -6, order: 4 } }
        }
      },
      pilgrims: {
        say: 1,
        answers: {
          lodge: { work: { type: 'blocks', list: [['dune:stilltent', 3, true]] }, min: 25, gauges: { faith: 8, health: 6, trade: 4 }, reps: { fremen: 2 } },
          sellwater: { closedBy: ['water_first'], min: 0, gauges: { trade: 14, faith: -10 }, reps: { smugglers: 2, fremen: -1 } },
          hall: { law: 'no_weapon_hall', min: 0, gauges: { faith: 8, order: -4 }, reps: { bene_gesserit: 2 } }
        }
      },
      anger: {
        say: 1,
        answers: {
          watch: { work: { type: 'level', types: ['guardtower'] }, min: 30, gauges: { order: 8, faith: -4 }, reps: { harkonnen: 1 } },
          restore: { work: { type: 'blocks', list: [['minecraft:chiseled_sandstone', 8, true]] }, min: 15, gauges: { faith: 14, trade: -6 }, reps: { fremen: 1 } }
        }
      }
    }
  }
}
