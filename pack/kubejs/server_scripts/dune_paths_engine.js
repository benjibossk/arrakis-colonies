// The path of each House to its ending: three acts, each with a town, a force and machines of Create at work.
// Rules only, no game call: docs/HOUSE_PATHS.md, tools/test_house_paths.js. In the game: dune_paths.js.
// town: town hall level, citizens, one building of the House and its level (nothing before act II needs a research)
// force: who carries the arms or the work of the House (PATH_FORCE); squads raised at the barracks, operations won,
//   runs of contraband, sisters sent to a court: deeds of the whole team
// make: blocks of Create that must turn at the same time in the colony; train: one stands at a station of the colony
const PATHS = {
  fremen: [
    { town: { hall: 2, folk: 8, hut: ['farmer', 1] }, force: { men: 2 }, make: { mechanical_pump: 2 } },
    { town: { hall: 3, folk: 16, hut: ['farmer', 3] }, force: { men: 5, barracks: 1, squads: 1 }, make: { encased_fan: 2, mechanical_bearing: 1 } },
    { town: { hall: 4, folk: 24, hut: ['plantation', 1] }, force: { men: 9, barracks: 1, squads: 3, ops: 2 }, make: { hose_pulley: 1, mechanical_pump: 4 } }
  ],
  atreides: [
    { town: { hall: 2, folk: 8, hut: ['cook', 2] }, force: { men: 2 }, make: { millstone: 1, encased_fan: 1 } },
    { town: { hall: 3, folk: 16, hut: ['hospital', 1] }, force: { men: 5, barracks: 1, squads: 1 }, make: { mechanical_saw: 2, mechanical_press: 1 } },
    { town: { hall: 4, folk: 24, hut: ['school', 1] }, force: { men: 9, barracks: 1, squads: 3, ops: 2 }, make: { mechanical_crafter: 9, mechanical_arm: 1 } }
  ],
  harkonnen: [
    { town: { hall: 2, folk: 8, hut: ['miner', 1] }, force: { men: 2 }, make: { mechanical_press: 2 } },
    { town: { hall: 3, folk: 16, hut: ['smeltery', 1] }, force: { men: 6, barracks: 1, squads: 1 }, make: { crushing_wheel: 2, mechanical_drill: 2 } },
    { town: { hall: 4, folk: 24, hut: ['blacksmith', 2] }, force: { men: 10, barracks: 1, squads: 3, ops: 2 }, make: { crushing_wheel: 4, 'createbigcannons:cannon_mount': 2 } }
  ],
  corrino: [
    { town: { hall: 2, folk: 8, hut: ['residence', 2] }, force: { men: 2 }, make: { mechanical_press: 1, deployer: 1 } },
    { town: { hall: 3, folk: 16, hut: ['university', 1] }, force: { men: 5, barracks: 1, squads: 2 }, make: { mechanical_press: 2, mechanical_mixer: 2 } },
    { town: { hall: 4, folk: 24, hut: ['residence', 4] }, force: { men: 9, barracks: 2, squads: 4, ops: 2 }, make: { mechanical_crafter: 9, deployer: 3 } }
  ],
  smugglers: [
    { town: { hall: 2, folk: 8, hut: ['warehouse', 1] }, force: { men: 2 }, make: { mechanical_mixer: 1 } },
    { town: { hall: 3, folk: 16, hut: ['tavern', 2] }, force: { men: 5, runs: 2 }, make: { weighted_ejector: 2, encased_fan: 1 } },
    { town: { hall: 4, folk: 24, hut: ['warehouse', 3] }, force: { men: 9, barracks: 1, squads: 2, ops: 1, runs: 4 }, make: { elevator_pulley: 1, train: 1 } }
  ],
  bene_gesserit: [
    { town: { hall: 2, folk: 8, hut: ['university', 1] }, force: { men: 2 }, make: { millstone: 1, mechanical_mixer: 1 } },
    { town: { hall: 3, folk: 16, hut: ['library', 1] }, force: { men: 5, sisters: 1 }, make: { deployer: 2, encased_fan: 1 } },
    { town: { hall: 4, folk: 24, hut: ['school', 2] }, force: { men: 9, barracks: 1, squads: 2, sisters: 3 }, make: { cuckoo_clock: 1, mechanical_mixer: 2, deployer: 4 } }
  ]
}
// Who counts in the force of a House beside the guards: couriers for a crew, the women of the school for the Sisterhood
const PATH_FORCE = { smugglers: ['deliveryman'], bene_gesserit: ['researcher', 'student', 'teacher'] }
// What each House still has to be when it has triumphed and its last act is won. growers: citizens who work the land;
// happy: mean happiness; rep: with that House; friends: Houses that trust the player (PATH_TRUST); sides: two enemies at once
const PATH_ENDS = {
  fremen: { growers: 4 },
  atreides: { happy: 6, rep: ['fremen', 25] },
  harkonnen: { men: 12, barracks: 2 },
  corrino: { friends: 2 },
  smugglers: { couriers: 3, sides: 1 },
  bene_gesserit: { courts: 3 }
}
const PATH_GROWERS = ['farmer', 'planter', 'composter', 'florist', 'druid']
const PATH_TRUST = 10
const PATH_SPEED = 8         // turns a minute; a network that asks too much stands at 0
const PATH_LOOKS = 3         // looks in a row at machines that turn
const PATH_PARTS = ['town', 'army', 'make']
const pathKey = (act, part) => 'p' + (act + 1) + '_' + part

// The act a player is in (0 to 2), 3 once all is done. has: key => boolean
function pathAct(has) {
  for (let i = 0; i < 3; i++) if (!PATH_PARTS.every(part => has(pathKey(i, part)))) return i
  return 3
}
// A colony as the rules see it: { hall, folk, huts: { type: level }, jobs: { job: n }, guards, happy }
const pathMen = (h, c) => (PATH_FORCE[h] || []).reduce((n, job) => n + (c.jobs[job] || 0), c.guards)
const pathGrowers = c => PATH_GROWERS.reduce((n, job) => n + (c.jobs[job] || 0), 0)
// Each function gives what is missing: [[name, have, want, detail]]; an empty list is a step done
function pathLack(list, name, have, want, detail) { if (have < want) list.push([name, have, want, detail || '']) }
function pathTown(want, c) {
  const out = []
  pathLack(out, 'hut', c.huts.townhall || 0, want.hall, 'townhall')
  pathLack(out, 'folk', c.folk, want.folk)
  pathLack(out, 'hut', c.huts[want.hut[0]] || 0, want.hut[1], want.hut[0])
  return out
}
// deeds: { squads, ops, runs, sisters }; noFront: the operator closed the front, nobody can win an operation
function pathForce(h, want, c, deeds, noFront) {
  const out = []
  pathLack(out, 'men', pathMen(h, c), want.men, h)
  if (want.barracks) pathLack(out, 'hut', c.huts.barracks || 0, want.barracks, 'barracks')
  ;['squads', 'ops', 'runs', 'sisters'].forEach(k => {
    if (want[k] && !(k == 'ops' && noFront)) pathLack(out, k, deeds[k] || 0, want[k])
  })
  return out
}
// seen: { block: how many turn }
function pathMake(want, seen) {
  const out = []
  Object.keys(want).forEach(k => pathLack(out, k == 'train' ? 'train' : 'turn', seen[k] || 0, want[k], k))
  return out
}
// me: { rep: { house: n }, courts, sides }
function pathEnd(h, c, me) {
  const want = PATH_ENDS[h], out = []
  if (want.growers) pathLack(out, 'growers', pathGrowers(c), want.growers)
  if (want.happy) pathLack(out, 'happy', Math.floor(c.happy), want.happy)
  if (want.men) pathLack(out, 'men', pathMen(h, c), want.men, h)
  if (want.barracks) pathLack(out, 'hut', c.huts.barracks || 0, want.barracks, 'barracks')
  if (want.couriers) pathLack(out, 'couriers', c.jobs.deliveryman || 0, want.couriers)
  if (want.rep) pathLack(out, 'rep', me.rep[want.rep[0]] || 0, want.rep[1], want.rep[0])
  if (want.friends) pathLack(out, 'friends', Object.keys(me.rep).filter(k => k != h && me.rep[k] >= PATH_TRUST).length, want.friends)
  if (want.sides) pathLack(out, 'sides', me.sides, want.sides)
  if (want.courts) pathLack(out, 'courts', me.courts, want.courts)
  return out
}
// Of several colonies of a team the nearest to the goal counts: they are never added together
function pathBest(colonies, lacks) {
  let best = null
  colonies.forEach(c => { const l = lacks(c); if (best == null || l.length < best.length) best = l })
  return best || [['colony', 0, 1, '']]
}

// ---------- deeds, kept for each player, counted for the team ----------
// { squads, runs, sisters: numbers; ops: [the numbers of the operations]; made: [house_act, the machines seen turning] }
// two friends in one operation won it once
const PATH_OPS = 12
function pathDeed(all, id, what, n) {
  const d = all[id] || (all[id] = {})
  if (what == 'ops' || what == 'made') {
    d[what] = d[what] || []
    if (d[what].indexOf(n) < 0) d[what].push(n)
    while (d[what].length > PATH_OPS) d[what].shift()
  } else d[what] = (d[what] || 0) + n
}
function pathDeeds(all, ids) {
  const out = { squads: 0, runs: 0, sisters: 0, ops: 0 }, ops = []
  ids.forEach(id => {
    const d = all[id]
    if (!d) return
    out.squads += d.squads || 0
    out.runs += d.runs || 0
    out.sisters += d.sisters || 0
    ;(d.ops || []).forEach(n => { if (ops.indexOf(n) < 0) ops.push(n) })
  })
  out.ops = ops.length
  return out
}
// The machines a friend started count for whoever joins the act later
const pathMade = (all, ids, what) => ids.some(id => !!all[id] && (all[id].made || []).indexOf(what) >= 0)
