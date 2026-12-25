// The town council, second part (docs/MORE_CONTENT.md, addition 11): 27 more matters, their laws and their foes, as data.
// Same form as dune_council_cards.js; the texts are under tr_m.<matter>.* because this file has its own keys.
//
// Also here, all optional:
// matter: era (heard from that age on), only (heard only once an answer elsewhere opened it)
// answer: open (the matter this answer brings back later)
// blocks: rule {near: [types], r} | {apart: blocks} | {high: blocks above the Town Hall}
// work:   {type:'trail', mark:'deep'|'light'} three signs to follow outside the town, each with a false lead
//         {type:'inquiry'} four citizens, one of them lies; {type:'fight', men, foe, flee} foe: a line of COUNCIL_FOES
const COUNCIL_FIRST_MATTERS = ['water', 'machines', 'shrine']
const COUNCIL_FIRST_WORDS = {
  building: ['townhall', 'residence', 'sawmill', 'stonemason', 'blacksmith', 'crusher', 'builder', 'warehouse', 'cook', 'hospital', 'guardtower'],
  law: ['water_first', 'open_account', 'shrines_stand', 'no_weapon_hall']
}
// other buildings with a name in tr_building.*
const COUNCIL_MORE_BUILDINGS = ['deliveryman', 'farmer', 'graveyard', 'tavern', 'barracks', 'mysticalsite', 'school', 'library']
Object.assign(COUNCIL_LAWS, { open_gates: 'faith', fair_wage: 'trade', quarantine: 'health', night_watch: 'order' })
const COUNCIL_FOES = {
  paymaster: { troops: ['brigand'] },
  prowlers: { troops: ['brigand', 'brigand_rifleman'] },
  press: { troops: ['harkonnen_trooper', 'harkonnen_overseer'] },
  runners: { troops: ['smuggler_trooper'] },
  recruiters: { troops: ['corrino_trooper', 'brigand'] }
}
const COUNCIL_CLEAN = 'legendarysurvivaloverhaul:purified_water_bottle'
const COUNCIL_HOMES = ['residence', 'townhall']

Object.assign(COUNCIL_MATTERS, {
  prowler: {
    see: ['warehouse', 'townhall'], first: 'a',
    cards: {
      a: {
        see: ['warehouse', 'townhall'], say: 2,
        answers: {
          inquiry: { work: { type: 'inquiry' }, min: 5, gauges: { order: 12, faith: -4 }, reps: { bene_gesserit: 2 }, open: 'secret' },
          lamps: { work: { type: 'blocks', list: [['dune:glowglobe', 6, true, { apart: 8 }]] }, min: 8, gauges: { order: 6, trade: 4, water: -2 }, reps: { atreides: 1 } },
          curfew: { law: 'night_watch', min: 0, gauges: { order: 10, trade: -8, faith: -4 }, reps: { harkonnen: 1 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          posts: { work: { type: 'blocks', list: [['minecraft:iron_bars', 12, true, { near: COUNCIL_HOMES, r: 12 }]] }, min: 6, gauges: { order: 8, faith: -6 }, reps: { corrino: 1 } },
          meals: { work: { type: 'give', item: 'minecraft:bread', n: 16 }, min: 6, gauges: { faith: 8, order: -4 }, reps: { fremen: 1 } }
        }
      }
    }
  },
  refugees: {
    see: COUNCIL_HOMES, first: 'a',
    cards: {
      a: {
        see: COUNCIL_HOMES, say: 3,
        answers: {
          house: { law: 'open_gates', work: { type: 'level', types: ['residence', 'cook', 'tavern'] }, min: 18, gauges: { faith: 12, water: -10, trade: 4 }, reps: { fremen: 2, harkonnen: -1 }, open: 'fever' },
          guide: { work: { type: 'trail', mark: 'light' }, min: 5, gauges: { faith: 4, order: 4, health: 2 }, reps: { fremen: 1 } },
          shut: { closedBy: ['open_gates'], min: 0, gauges: { water: 8, order: 4, faith: -14 }, reps: { harkonnen: 1 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          ride: { work: { type: 'fight', men: 4, foe: 'prowlers' }, min: 6, gauges: { faith: 10, order: 4 }, reps: { atreides: 2 } },
          bread: { work: { type: 'give', item: 'minecraft:bread', n: 24 }, min: 8, gauges: { faith: 6, trade: -4 }, reps: { smugglers: 1 } }
        }
      }
    }
  },
  carriers: {
    see: ['deliveryman', 'warehouse', 'townhall'], first: 'a',
    cards: {
      a: {
        see: ['deliveryman', 'warehouse', 'townhall'], say: 2,
        answers: {
          carts: { work: { type: 'give', item: 'create:cogwheel', n: 24 }, min: 12, gauges: { trade: 12, health: 4, faith: -4 }, reps: { smugglers: 2 } },
          wage: { law: 'fair_wage', work: { type: 'give', item: 'dune:solari', n: 40 }, min: 10, gauges: { faith: 6, health: 6, trade: -6 }, reps: { atreides: 2, harkonnen: -1 } },
          replace: { closedBy: ['fair_wage'], min: 0, gauges: { trade: 6, faith: -8, order: -4 }, reps: { harkonnen: 2 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          escort: { work: { type: 'fight', men: 3, foe: 'prowlers' }, min: 6, gauges: { trade: 8, order: 4 }, reps: { corrino: 1 } },
          settle: { work: { type: 'level', types: ['deliveryman', 'warehouse', 'cook'] }, min: 18, gauges: { faith: 10, trade: 4 }, reps: { atreides: 1 } }
        }
      }
    }
  },
  bitter: {
    see: COUNCIL_HOMES, first: 'a',
    cards: {
      a: {
        see: COUNCIL_HOMES, say: 3,
        answers: {
          culprit: { work: { type: 'inquiry' }, min: 5, gauges: { order: 10, water: -4, health: 4 }, reps: { bene_gesserit: 2 } },
          pipes: { work: { type: 'give', item: 'create:fluid_pipe', n: 24 }, min: 12, gauges: { water: 14, health: 6, order: -4 }, reps: { atreides: 1 } },
          source: { work: { type: 'trail', mark: 'deep' }, min: 5, gauges: { water: 8, trade: -4 }, reps: { fremen: 2 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          chase: { work: { type: 'fight', men: 4, foe: 'runners', flee: true }, min: 9, gauges: { order: 8, water: 4, trade: -6 }, reps: { corrino: 1, smugglers: -2 } },
          seal: { work: { type: 'blocks', list: [['minecraft:cauldron', 4, true, { near: COUNCIL_HOMES, r: 10 }]] }, min: 8, gauges: { water: 8, health: 4 }, reps: { smugglers: 1 } }
        }
      }
    }
  },
  field: {
    see: ['farmer', 'cook', 'townhall'], first: 'a',
    cards: {
      a: {
        see: ['farmer', 'cook', 'townhall'], say: 2,
        answers: {
          terraces: { work: { type: 'blocks', list: [['dunemm:farmsand', 24, true, { near: ['farmer', 'cook', 'townhall'], r: 24 }]] }, min: 15, gauges: { health: 10, trade: 4, water: -8 }, reps: { fremen: 2 } },
          graze: { work: { type: 'trail', mark: 'light' }, min: 5, gauges: { faith: 6, health: 4, order: -2 }, reps: { fremen: 1 } },
          lots: { min: 0, gauges: { order: 6, faith: -4 }, reps: { corrino: 1 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          tools: { work: { type: 'give', item: 'create:iron_sheet', n: 24 }, min: 10, gauges: { trade: 6, faith: 4 }, reps: { smugglers: 1 } },
          fence: { work: { type: 'blocks', list: [['minecraft:cobblestone_wall', 24, true]] }, min: 6, gauges: { order: 8, faith: -6 }, reps: { harkonnen: 1 } }
        }
      }
    }
  },
  thirstytrees: {
    see: COUNCIL_HOMES, first: 'a',
    cards: {
      a: {
        see: COUNCIL_HOMES, say: 3,
        answers: {
          seeds: { work: { type: 'trail', mark: 'light' }, min: 5, gauges: { faith: 8, water: 2, trade: -4 }, reps: { fremen: 2 } },
          pumps: { work: { type: 'give', item: 'create:mechanical_pump', n: 6 }, min: 12, gauges: { water: 10, trade: -4 }, reps: { atreides: 1 } },
          uproot: { min: 0, gauges: { water: 10, faith: -14, health: -4 }, reps: { harkonnen: 1, fremen: -2 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          garden: { work: { type: 'blocks', list: [['minecraft:flower_pot', 8, true, { near: COUNCIL_HOMES, r: 10 }]] }, min: 6, gauges: { faith: 10, water: -4 }, reps: { fremen: 1 } },
          planks: { work: { type: 'level', types: COUNCIL_WORKSHOPS }, min: 18, gauges: { trade: 10, faith: -4 }, reps: { smugglers: 1 } }
        }
      }
    }
  },
  stormbell: {
    see: ['guardtower', 'townhall'], first: 'a',
    cards: {
      a: {
        see: ['guardtower', 'townhall'], say: 2,
        answers: {
          mast: { work: { type: 'blocks', list: [['minecraft:bell', 1, false, { high: 14 }], ['minecraft:lightning_rod', 2, false, { high: 18 }]] }, min: 12, gauges: { health: 8, order: 6, trade: -4 }, reps: { atreides: 2 } },
          sensor: { work: { type: 'give', item: 'create:electron_tube', n: 8 }, min: 14, gauges: { health: 10, faith: -6 }, reps: { corrino: 1 } },
          watchers: { work: { type: 'trail', mark: 'deep' }, min: 5, gauges: { faith: 10, order: -4, health: 4 }, reps: { fremen: 2 } }
        }
      }
    }
  },
  weights: {
    see: ['tavern', 'warehouse', 'townhall'], first: 'a',
    cards: {
      a: {
        see: ['tavern', 'warehouse', 'townhall'], say: 2,
        answers: {
          testimony: { work: { type: 'inquiry' }, min: 5, gauges: { order: 8, trade: 6, faith: -4 }, reps: { bene_gesserit: 1 } },
          standard: { law: 'open_account', work: { type: 'give', item: 'create:brass_ingot', n: 16 }, min: 14, gauges: { trade: 12, order: 4 }, reps: { corrino: 2 } },
          close: { min: 0, gauges: { order: 6, trade: -14 }, reps: { harkonnen: 1 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          stalls: { work: { type: 'blocks', list: [['minecraft:barrel', 8, true, { near: ['tavern', 'warehouse', 'townhall'], r: 20 }]] }, min: 7, gauges: { trade: 12, order: -4 }, reps: { smugglers: 2 } },
          loan: { work: { type: 'give', item: 'dune:solari', n: 30 }, min: 8, gauges: { trade: 14, order: -2 }, reps: { smugglers: 1 }, open: 'debt' }
        }
      }
    }
  },
  deadwater: {
    see: ['graveyard', 'townhall'], first: 'a',
    cards: {
      a: {
        see: ['graveyard', 'townhall'], say: 3,
        answers: {
          still: { law: 'water_first', work: { type: 'blocks', list: [['dune:death_still', 1, false, { near: ['graveyard', 'townhall'], r: 24 }]] }, min: 10, gauges: { water: 12, faith: -4 }, reps: { fremen: 3 } },
          grave: { closedBy: ['water_first'], work: { type: 'blocks', list: [['minecraft:stone_bricks', 24, true]] }, min: 7, gauges: { faith: 10, water: -8 }, reps: { corrino: 1 } },
          home: { work: { type: 'trail', mark: 'deep' }, min: 5, gauges: { faith: 6, health: -6 }, reps: { atreides: 1 }, open: 'fever' }
        }
      }
    }
  },
  press: {
    see: COUNCIL_HOMES, first: 'a',
    cards: {
      a: {
        see: COUNCIL_HOMES, say: 3,
        answers: {
          ambush: { work: { type: 'fight', men: 5, foe: 'press', flee: true }, min: 10, gauges: { faith: 10, order: 4, trade: -6 }, reps: { atreides: 2, harkonnen: -4 } },
          ransom: { work: { type: 'give', item: 'dune:plasteel_sheet', n: 6 }, min: 14, gauges: { health: 4, trade: -8, order: 4 }, reps: { harkonnen: 2 } },
          hide: { work: { type: 'blocks', list: [['dune:stilltent', 4, true, { apart: 12 }]] }, min: 12, gauges: { faith: 6, order: -6 }, reps: { fremen: 2, harkonnen: -1 }, open: 'secret' }
        }
      }
    }
  },
  hoard: {
    see: ['warehouse', 'townhall'], first: 'a',
    cards: {
      a: {
        see: ['warehouse', 'townhall'], say: 2,
        answers: {
          show: { law: 'open_account', work: { type: 'visit', building: 'residence', n: 3 }, min: 4, needs: { building: ['residence'], count: 2 }, gauges: { order: 6, faith: 6, trade: -4 }, reps: { bene_gesserit: 1 }, next: 'b' },
          feed: { work: { type: 'give', item: 'minecraft:bread', n: 48 }, min: 12, gauges: { faith: 10, health: 6, trade: -8 }, reps: { fremen: 1 } },
          guard: { min: 0, gauges: { order: 8, faith: -12 }, reps: { harkonnen: 1 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          rumour: { work: { type: 'inquiry' }, min: 5, gauges: { order: 8, faith: 2 }, reps: { bene_gesserit: 2 } },
          granary: { work: { type: 'level', types: ['warehouse', 'cook', 'farmer'] }, min: 18, gauges: { health: 12, trade: 4 }, reps: { atreides: 2 } }
        }
      }
    }
  },
  children: {
    see: COUNCIL_WORKSHOPS.concat(['residence']), first: 'a',
    cards: {
      a: {
        see: COUNCIL_WORKSHOPS.concat(['residence']), say: 3,
        answers: {
          school: { work: { type: 'level', types: ['school', 'library', 'residence'] }, min: 18, gauges: { faith: 8, health: 8, trade: -10 }, reps: { atreides: 2, harkonnen: -1 } },
          engine: { work: { type: 'give', item: 'create:shaft', n: 32 }, min: 9, gauges: { health: 8, trade: 4, faith: -4 }, reps: { corrino: 1 } },
          allow: { closedBy: ['fair_wage'], min: 0, gauges: { trade: 10, health: -12, faith: -4 }, reps: { harkonnen: 2 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          lost: { work: { type: 'trail', mark: 'light' }, min: 5, gauges: { faith: 10, health: 4 }, reps: { fremen: 1 } },
          doctor: { work: { type: 'give', item: 'dune:antidote', n: 2 }, min: 10, gauges: { health: 12, trade: -2 }, reps: { bene_gesserit: 1 } }
        }
      }
    }
  },
  crate: {
    see: ['warehouse', 'townhall'], first: 'a',
    cards: {
      a: {
        see: ['warehouse', 'townhall'], say: 2,
        answers: {
          giveback: { work: { type: 'trail', mark: 'deep' }, min: 5, gauges: { trade: 8, order: -6 }, reps: { smugglers: 3, corrino: -1 } },
          trap: { work: { type: 'fight', men: 4, foe: 'runners' }, min: 6, gauges: { order: 12, trade: -8 }, reps: { corrino: 2, smugglers: -3 } },
          keep: { min: 0, gauges: { trade: 14, order: -6 }, reps: { smugglers: -1 }, next: 'b', open: 'semuta' }
        }
      },
      b: {
        say: 1,
        answers: {
          share: { work: { type: 'give', item: 'dune:solari', n: 30 }, min: 8, gauges: { trade: -4, order: 6 }, reps: { smugglers: 2 } },
          vault: { work: { type: 'blocks', list: [['minecraft:iron_block', 4, true, { near: ['warehouse', 'townhall'], r: 12 }]] }, min: 10, gauges: { order: 8, trade: 4, faith: -4 }, reps: { harkonnen: 1 } }
        }
      }
    }
  },
  noise: {
    see: COUNCIL_WORKSHOPS, first: 'a',
    cards: {
      a: {
        see: COUNCIL_WORKSHOPS, say: 2,
        answers: {
          muffle: { work: { type: 'blocks', list: [['minecraft:white_wool', 24, true, { near: COUNCIL_WORKSHOPS, r: 14 }]] }, min: 8, gauges: { health: 10, trade: 2, order: -2 }, reps: { fremen: 1 } },
          gears: { work: { type: 'give', item: 'create:precision_mechanism', n: 2 }, min: 18, gauges: { trade: 14, health: 4, faith: -4 }, reps: { corrino: 1 } },
          daywork: { law: 'fair_wage', min: 0, gauges: { health: 6, faith: 4, trade: -10 }, reps: { atreides: 1 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          stock: { work: { type: 'give', item: 'create:andesite_alloy', n: 32 }, min: 9, gauges: { trade: 10, health: -2 }, reps: { smugglers: 1 } },
          second: { work: { type: 'level', types: COUNCIL_WORKSHOPS }, min: 18, gauges: { trade: 12 }, reps: { corrino: 1 } }
        }
      }
    }
  },
  caravan: {
    see: ['guardtower', 'townhall'], first: 'a',
    cards: {
      a: {
        see: ['guardtower', 'townhall'], say: 2,
        answers: {
          search: { work: { type: 'trail', mark: 'deep' }, min: 5, gauges: { faith: 8, trade: 4 }, reps: { smugglers: 2 }, next: 'b' },
          beacon: { work: { type: 'blocks', list: [['dune:glowglobe', 4, false, { high: 16 }]] }, min: 9, gauges: { trade: 8, faith: 4, water: -2 }, reps: { atreides: 1 } },
          mourn: { min: 0, gauges: { order: 4, faith: -10 }, reps: { harkonnen: 1 }, next: 'c' }
        }
      },
      b: {
        say: 1,
        answers: {
          rescue: { work: { type: 'fight', men: 5, foe: 'prowlers' }, min: 7, gauges: { faith: 8, trade: 6 }, reps: { atreides: 2 } },
          pay: { work: { type: 'give', item: 'dune:literjon', n: 4 }, min: 10, gauges: { trade: 8, order: -8, water: -4 }, reps: { smugglers: 1 } }
        }
      },
      c: {
        say: 1,
        answers: {
          widows: { work: { type: 'give', item: 'minecraft:bread', n: 24 }, min: 8, gauges: { faith: 10 }, reps: { fremen: 1 } },
          tower: { work: { type: 'level', types: ['guardtower', 'townhall'] }, min: 18, gauges: { order: 12, trade: 4 }, reps: { corrino: 1 } }
        }
      }
    }
  },
  fever: {
    only: true, see: ['hospital', 'residence'], first: 'a',
    cards: {
      a: {
        see: ['hospital', 'residence'], say: 3,
        answers: {
          ward: { work: { type: 'level', types: ['hospital', 'cook', 'residence'] }, min: 18, gauges: { health: 16, trade: -4 }, reps: { atreides: 2 } },
          clean: { work: { type: 'give', item: COUNCIL_CLEAN, n: 24 }, min: 12, gauges: { health: 12, water: -8 }, reps: { fremen: 1 } },
          lock: { law: 'quarantine', closedBy: ['open_gates'], min: 0, gauges: { health: 8, faith: -10, trade: -6 }, reps: { corrino: 1 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          marks: { work: { type: 'blocks', list: [['minecraft:lantern', 8, true, { near: ['residence'], r: 8 }]] }, needs: { building: ['residence'] }, min: 6, gauges: { health: 8, order: 4, faith: -2 }, reps: { bene_gesserit: 1 } },
          runaway: { work: { type: 'trail', mark: 'light' }, min: 5, gauges: { health: 6, faith: 4 }, reps: { fremen: 1 } }
        }
      }
    }
  },
  secret: {
    only: true, see: COUNCIL_HOMES, first: 'a',
    cards: {
      a: {
        see: COUNCIL_HOMES, say: 2,
        answers: {
          away: { work: { type: 'trail', mark: 'light' }, min: 5, gauges: { faith: 8, order: -6 }, reps: { fremen: 2, corrino: -1 } },
          uniform: { work: { type: 'level', types: ['guardtower', 'barracks', 'townhall'] }, min: 18, gauges: { order: 10, faith: 4, trade: -4 }, reps: { atreides: 1 } },
          handover: { min: 0, gauges: { order: 8, faith: -14 }, reps: { corrino: 3, fremen: -2 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          regret: { work: { type: 'fight', men: 5, foe: 'recruiters', flee: true }, min: 10, gauges: { faith: 14, order: -4 }, reps: { atreides: 2, corrino: -3 } },
          reward: { work: { type: 'blocks', list: [['minecraft:gold_block', 1, false, { near: ['townhall'], r: 12 }]] }, min: 8, gauges: { order: 6, trade: 8, faith: -6 }, reps: { corrino: 1 } }
        }
      }
    }
  },
  debt: {
    only: true, see: ['tavern', 'warehouse', 'townhall'], first: 'a',
    cards: {
      a: {
        see: ['tavern', 'warehouse', 'townhall'], say: 2,
        answers: {
          goods: { work: { type: 'give', item: 'create:copper_sheet', n: 48 }, min: 14, gauges: { trade: 8, order: 4, health: -2 }, reps: { smugglers: 2 } },
          drive: { work: { type: 'fight', men: 5, foe: 'runners', flee: true }, min: 10, gauges: { order: 6, trade: -10, faith: 4 }, reps: { corrino: 1, smugglers: -3 } },
          books: { work: { type: 'inquiry' }, min: 5, gauges: { trade: 4, order: 6, faith: -4 }, reps: { bene_gesserit: 1 } }
        }
      }
    }
  },
  tithe: {
    era: 2, see: ['mysticalsite', 'townhall'], first: 'a',
    cards: {
      a: {
        see: ['mysticalsite', 'townhall'], say: 3,
        answers: {
          temple: { work: { type: 'blocks', list: [['minecraft:chiseled_sandstone', 12, true], ['dune:glowglobe', 2, false, { high: 10 }]] }, min: 15, gauges: { faith: 16, trade: -6, order: -2 }, reps: { fremen: 2 } },
          measured: { law: 'open_account', work: { type: 'give', item: 'dune:solari', n: 40 }, min: 10, gauges: { faith: 6, order: 6, trade: -6 }, reps: { bene_gesserit: 1 } },
          refuse: { min: 0, gauges: { trade: 8, faith: -14 }, reps: { smugglers: 1, fremen: -2 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          debate: { work: { type: 'inquiry' }, min: 5, gauges: { faith: 6, order: 6 }, reps: { bene_gesserit: 2 } },
          turnout: { work: { type: 'fight', men: 5, foe: 'recruiters' }, min: 7, gauges: { order: 10, faith: -8 }, reps: { corrino: 2, fremen: -1 } }
        }
      }
    }
  },
  names: {
    era: 2, see: ['townhall'], first: 'a',
    cards: {
      a: {
        see: ['townhall'], say: 3,
        answers: {
          falselist: { work: { type: 'visit', building: 'residence', n: 4 }, needs: { building: ['residence'], count: 2 }, min: 4, gauges: { faith: 8, order: -6 }, reps: { bene_gesserit: 2, fremen: -1 }, open: 'oath' },
          redeem: { work: { type: 'give', item: 'create:precision_mechanism', n: 3 }, min: 22, gauges: { trade: -8, faith: 8, order: 2 }, reps: { atreides: 2 } },
          handlist: { min: 0, gauges: { order: 10, faith: -16 }, reps: { fremen: 2 }, next: 'b', open: 'oath' }
        }
      },
      b: {
        say: 1,
        answers: {
          overtake: { work: { type: 'trail', mark: 'deep' }, min: 5, gauges: { faith: 12, order: -4 }, reps: { smugglers: 1 } },
          pension: { work: { type: 'level', types: ['residence', 'cook', 'hospital'] }, min: 18, gauges: { faith: 8, health: 6 }, reps: { atreides: 1 } }
        }
      }
    }
  },
  veterans: {
    era: 2, see: ['barracks', 'guardtower', 'townhall'], first: 'a',
    cards: {
      a: {
        see: ['barracks', 'guardtower', 'townhall'], say: 2,
        answers: {
          land: { closedBy: ['no_weapon_hall'], work: { type: 'blocks', list: [['dunemm:farmsand', 16, true], ['minecraft:cobblestone_wall', 12, true]] }, min: 14, gauges: { faith: 6, order: 6, water: -8 }, reps: { fremen: 2 } },
          enlist: { law: 'night_watch', work: { type: 'level', types: ['barracks', 'guardtower', 'townhall'] }, min: 18, gauges: { order: 14, faith: -4, trade: -4 }, reps: { corrino: 1 } },
          campfire: { work: { type: 'trail', mark: 'light' }, min: 5, gauges: { faith: 10, order: -4 }, reps: { atreides: 1 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          oldwar: { work: { type: 'fight', men: 6, foe: 'recruiters' }, min: 8, gauges: { order: 10, health: -4 }, reps: { atreides: 2 } },
          crafts: { work: { type: 'give', item: 'create:iron_sheet', n: 32 }, min: 10, gauges: { trade: 10, faith: 2 }, reps: { smugglers: 1 } }
        }
      }
    }
  },
  metaleyes: {
    era: 2, see: ['hospital', 'residence', 'townhall'], first: 'a',
    cards: {
      a: {
        see: ['hospital', 'residence', 'townhall'], say: 3,
        answers: {
          eyes: { work: { type: 'give', item: 'create:electron_tube', n: 8 }, min: 14, gauges: { health: 10, trade: 4, faith: -10 }, reps: { corrino: 1, fremen: -1 } },
          walk: { work: { type: 'trail', mark: 'light' }, min: 5, gauges: { faith: 12, health: -8 }, reps: { fremen: 3 } },
          care: { law: 'open_gates', work: { type: 'level', types: ['hospital', 'cook', 'residence'] }, min: 18, gauges: { health: 10, faith: 2, order: -4 }, reps: { atreides: 2 } }
        }
      }
    }
  },
  tarot: {
    era: 2, see: ['tavern', 'residence', 'townhall'], first: 'a',
    cards: {
      a: {
        see: ['tavern', 'residence', 'townhall'], say: 2,
        answers: {
          printer: { work: { type: 'inquiry' }, min: 5, gauges: { order: 10, faith: -4 }, reps: { bene_gesserit: 2 } },
          readinghall: { work: { type: 'blocks', list: [['minecraft:bookshelf', 9, true, { near: ['tavern', 'residence', 'townhall'], r: 12 }]] }, min: 9, gauges: { faith: 8, order: 4, trade: -2 }, reps: { atreides: 1 } },
          ban: { min: 0, gauges: { order: 8, faith: -10 }, reps: { corrino: 1 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          cellar: { work: { type: 'fight', men: 4, foe: 'runners' }, min: 6, gauges: { order: 8, trade: -4 }, reps: { corrino: 1, smugglers: -2 } },
          almanac: { work: { type: 'give', item: 'minecraft:book', n: 12 }, min: 9, gauges: { faith: 6, trade: 6 }, reps: { smugglers: 1 } }
        }
      }
    }
  },
  waterfat: {
    era: 2, see: COUNCIL_HOMES, first: 'a',
    cards: {
      a: {
        see: COUNCIL_HOMES, say: 3,
        answers: {
          basin: { closedBy: ['water_first'], work: { type: 'give', item: 'create:fluid_tank', n: 6 }, min: 12, gauges: { water: 6, health: 6, faith: -8 }, reps: { corrino: 1 } },
          discipline: { law: 'water_first', work: { type: 'trail', mark: 'deep' }, min: 5, gauges: { faith: 10, water: 6, trade: -6 }, reps: { fremen: 3 } },
          fountain: { closedBy: ['water_first'], min: 0, gauges: { trade: 8, water: -12, faith: -4 }, reps: { corrino: 2 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          catchall: { work: { type: 'blocks', list: [['dune:windtrap', 3, true, { high: 8 }]] }, min: 14, gauges: { water: 14, trade: -2 }, reps: { atreides: 1 } },
          cups: { work: { type: 'give', item: 'dune:literjon', n: 6 }, min: 14, gauges: { water: 8, faith: 4 }, reps: { fremen: 1 } }
        }
      }
    }
  },
  statue: {
    era: 2, see: ['townhall'], first: 'a',
    cards: {
      a: {
        see: ['townhall'], say: 3,
        answers: {
          colossus: { work: { type: 'blocks', list: [['minecraft:smooth_sandstone', 32, true], ['minecraft:gold_block', 1, false, { high: 9 }]] }, min: 18, gauges: { faith: 14, order: 4, trade: -8 }, reps: { fremen: 2, bene_gesserit: -1 } },
          wall: { work: { type: 'blocks', list: [['minecraft:polished_blackstone', 16, true, { near: ['townhall'], r: 16 }]] }, min: 9, gauges: { faith: 6, health: 6, order: -4 }, reps: { atreides: 2 } },
          nothing: { min: 0, gauges: { trade: 6, faith: -8 }, reps: { smugglers: 1 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          painters: { work: { type: 'inquiry' }, min: 5, gauges: { order: 8 }, reps: { corrino: 1 } },
          paving: { work: { type: 'blocks', list: [['minecraft:cut_sandstone', 32, true, { near: ['townhall'], r: 16 }]] }, min: 9, gauges: { trade: 8, faith: 4 }, reps: { atreides: 1 } }
        }
      }
    }
  },
  semuta: {
    only: true, see: ['tavern', 'hospital', 'residence', 'townhall'], first: 'a',
    cards: {
      a: {
        see: ['tavern', 'hospital', 'residence', 'townhall'], say: 2,
        answers: {
          cure: { work: { type: 'give', item: 'dune:antidote', n: 3 }, min: 14, gauges: { health: 14, trade: -4 }, reps: { bene_gesserit: 2 } },
          supplier: { work: { type: 'fight', men: 5, foe: 'runners', flee: true }, min: 10, gauges: { order: 10, health: 6, trade: -8 }, reps: { corrino: 1, smugglers: -3 } },
          tax: { min: 0, gauges: { trade: 14, health: -14 }, reps: { smugglers: 2 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          lostone: { work: { type: 'trail', mark: 'light' }, min: 5, gauges: { health: 8, faith: 8 }, reps: { fremen: 1 } },
          refuge: { work: { type: 'level', types: ['hospital', 'tavern', 'residence'] }, min: 18, gauges: { health: 16, trade: -4 }, reps: { atreides: 2 } }
        }
      }
    }
  },
  oath: {
    era: 2, only: true, see: ['townhall'], first: 'a',
    cards: {
      a: {
        see: ['townhall'], say: 3,
        answers: {
          hearing: { law: 'no_weapon_hall', work: { type: 'inquiry' }, min: 5, gauges: { order: 10, faith: 2 }, reps: { bene_gesserit: 2 } },
          works: { work: { type: 'blocks', list: [['minecraft:stone_bricks', 24, true, { near: ['townhall'], r: 20 }], ['minecraft:lantern', 4, false, { near: ['townhall'], r: 20 }]] }, min: 10, gauges: { faith: 8, trade: 4, order: -2 }, reps: { atreides: 2 } },
          expel: { min: 0, gauges: { order: 6, faith: -10 }, reps: { harkonnen: 2 }, next: 'b' }
        }
      },
      b: {
        say: 1,
        answers: {
          followers: { work: { type: 'fight', men: 5, foe: 'recruiters' }, min: 7, gauges: { order: 12, faith: -4 }, reps: { corrino: 2 } },
          recall: { work: { type: 'trail', mark: 'deep' }, min: 5, gauges: { faith: 12, order: -2 }, reps: { atreides: 2 } }
        }
      }
    }
  }
})
