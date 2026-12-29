// wx_bronso (docs/LIVING_STORY.md 6.15): the historian of Ix waits in a death cell and nobody opens it. What he wrote can
// leave, and whoever holds it chooses what becomes of it. One station, a choice of two ends, in the way of the written
// missions. Kept apart from the dune_story_*.js files, whose test knows only their own kinds of steps.
WR.wr_pages = {
  count: 1,
  init: () => ({ solved: true }),
  view: st => ({ lines: [['wr.pages.lines']], buttons: st.done ? [] : wrChoice(st, ['wx_publish', 'wx_lock']) }),
  act: (st, i, verb, arg) => verb == 'choose' && i == 0 ? wrChoose(st, arg, ['wx_publish', 'wx_lock']) : []
}

Object.assign(OPS_PLACES, {
  wx_jail: { planet: 'arrakis', from: 'village', near: 200, far: 280 },
  wx_hole: { planet: 'arrakis', from: 'wx_jail', near: 160, far: 240, rock: true }
})

Object.assign(OPS, {
  wx_bronso: {
    era: 2, house: 'atreides', solari: 240, rep: 8, hunt: true,
    win: { aim: { atreides: 1 }, pool: {} },
    lose: { aim: { atreides: -1 }, pool: {} },
    choices: { wx_publish: { aim: { fremen: 2 } }, wx_lock: { aim: { atreides: 2 } } },
    ways: {
      bribe: [
        opsStep('jailer', 'give', 'wx_jail', ['colony'], 4, { items: [[OPS_SOLARI, 24], [OPS_WATER, 8]] }),
        opsStep('carrier', 'judge', 'wx_jail', ['explorer', 'colony'], 5, { spread: 24, ambush: 3, troops: ['smuggler_trooper'] }),
        opsStep('follow', 'tail', 'wx_hole', ['explorer', 'fighter'], 6, { from: 'wx_jail', people: 'smuggler_trooper', ambush: 3, troops: M3_THIEVES }),
        opsStep('niche', 'build', 'wx_hole', ['builder'], 3, { block: '_slab', count: 12 }),
        opsStep('pages', 'wr_pages', 'wx_hole', ['colony', 'explorer'], 2)
      ],
      archive: [
        opsStep('decoy', 'lure', 'wx_jail', ['fighter'], 5, { troops: ['fremen_warrior'], guards: 5 }),
        opsStep('shelves', 'search', 'wx_jail', ['explorer'], 4, { caches: 7, need: 4, spread: 26 }),
        opsStep('crowd', 'give', 'wx_hole', ['colony'], 4, { items: [[OPS_BREAD, 16], [OPS_WATER, 8]] }),
        opsStep('niche', 'build', 'wx_hole', ['builder'], 3, { block: '_wall', count: 12 }),
        opsStep('pages', 'wr_pages', 'wx_hole', ['colony', 'explorer'], 2)
      ]
    }
  }
})

CHAPTERS.push({ id: 'wx2b', era: 2, free: true, parts: ['wx_bronso'], voices: { wx_bronso: { jailer: 'wx_bronso', follow: 'wx_bronso', shelves: 'wx_bronso', pages: 'wx_bronso' } } })
