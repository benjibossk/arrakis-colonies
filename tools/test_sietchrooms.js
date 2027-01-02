// Common cistern and rooms under the sietch: rules (dune_sietchrooms_engine.js) and game side (dune_sietchrooms.js)
// on a small false world that does what it is told: /fill writes blocks, a tank holds water.
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const source = ['dune_sietchrooms_engine.js', 'dune_sietchrooms.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
let problems = 0
function check(ok, what) { if (!ok) { problems++; console.log('FAIL: ' + what) } }

const FLOOR = 64
// ground: sand and rock under the floor of the sietch, air above
function world(under) {
  const w = { blocks: new Map(), data: {}, tank: 0, said: [], changed: new Map(), time: 1000, on: {}, loaded: true, rep: 0 }
  w.natural = (x, y, z) => y < FLOOR ? (under ? under(x, y, z) : y % 3 ? 'minecraft:sandstone' : 'minecraft:sand') : y == FLOOR ? 'create:cut_ochrum' : 'minecraft:air'
  w.get = (x, y, z) => w.blocks.get(`${x},${y},${z}`) || w.natural(x, y, z)
  w.set = (x, y, z, id) => {
    const k = `${x},${y},${z}`
    if (!w.changed.has(k)) w.changed.set(k, w.get(x, y, z))
    w.blocks.set(k, id)
  }
  return w
}
function boot(w) {
  const water = { isSame: f => f == 'water' }
  const stack = n => ({ getAmount: () => n, getFluid: () => water, copyWithAmount: m => stack(m) })
  const level = {
    dimension: 'dune:arrakis',
    isLoaded: () => w.loaded,
    getBlock: (x, y, z) => ({ id: w.get(x, y, z).split('[')[0], x: x, y: y, z: z }),
    getCapability: (cap, pos) => w.get(pos.x, pos.y, pos.z) != 'create:fluid_tank' ? null : {
      getFluidInTank: () => stack(w.tank),
      drain: s => { const n = Math.min(s.getAmount(), w.tank); w.tank -= n; return stack(n) }
    }
  }
  const naib = { x: 0.5, y: FLOOR + 1, z: 0.5, tags: { contains: t => t == 'dune_npc_fremen_naib' }, distanceToSqr: p => (p.x - 0.5) * (p.x - 0.5) + (p.z - 0.5) * (p.z - 0.5) }
  level.getEntities = () => [naib]
  const player = {
    username: 'paul', level: level, x: 2.5, y: FLOOR + 1, z: 0.5, faction: 'fremen', buckets: 0, spice: 0,
    mainHandItem: { id: 'minecraft:air', shrink() { this.id = 'minecraft:air' } },
    tell: t => w.said.push(t.key), give(i) { if (i.id == 'minecraft:bucket') this.buckets++; else this.spice += i.n }
  }
  const server = {
    tickCount: 7, players: { size: () => 1, forEach: f => f(player) },
    persistentData: {
      getString: k => w.data[k] || '', putString: (k, v) => { w.data[k] = v }, getInt: k => w.data[k] || 0
    },
    overworld: () => ({ time: w.time }),
    runCommandSilent: c => {
      const m = c.match(/^execute in (\S+) run fill (-?\d+) (-?\d+) (-?\d+) (-?\d+) (-?\d+) (-?\d+) (\S+)( keep)?$/)
      if (!m) throw new Error('unknown command: ' + c)
      const [x1, y1, z1, x2, y2, z2] = m.slice(2, 8).map(Number)
      for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) {
        if (m[9] && w.get(x, y, z) != 'minecraft:air') continue
        // as in the game: the light of a new lamp comes later, and a crop planted in the dark falls off
        if (/glowstone/.test(m[8])) w.lamp = server.tickCount
        if (/wheat|potatoes|carrots/.test(m[8]) && !(server.tickCount - w.lamp >= 10)) { w.fallen = (w.fallen || 0) + 1; continue }
        w.set(x, y, z, m[8])
      }
    },
    scheduleInTicks: (n, f) => { w.later = (w.later || []).concat([[server.tickCount + n, f]]) }
  }
  player.server = server
  const classes = {
    'net.minecraft.core.BlockPos': function (x, y, z) { this.x = x; this.y = y; this.z = z },
    'net.neoforged.neoforge.capabilities.Capabilities$FluidHandler': { BLOCK: 'fluids' },
    'net.neoforged.neoforge.fluids.capability.IFluidHandler$FluidAction': { EXECUTE: 'run' },
    'net.minecraft.world.level.material.Fluids': { WATER: 'water' },
    'com.minecolonies.api.colony.IColonyManager': { getInstance: () => ({ getColonyByPosFromWorld: (l, p) => w.colony && w.colony(p) ? {} : null }) }
  }
  const text = key => ({ key: key, color() { return this } })
  const hook = name => (a, b) => { w.on[name] = b || a }
  const ctx = {
    console: console, Java: { loadClass: n => classes[n] },
    ServerEvents: { tick: hook('tick'), commandRegistry: hook('commands') },
    BlockEvents: { rightClicked: hook('click'), broken: hook('broken') },
    Item: { of: (id, n) => ({ id: id, n: n || 1 }) },
    TR: k => text(k), playerNamed: () => player, soundAt: () => {}, addRep: (p, n) => { w.rep += n },
    sietchGuest: p => p.faction != 'harkonnen' && p.faction != 'corrino',
    dvTellraw: () => {}, dvButton: () => ({})
  }
  vm.createContext(ctx)
  vm.runInContext(source + ';this.api = { SROOM, SROOM_TIERS, SROOM_DOORS, SROOM_INTAKE, sroomNew, sroomTiers, sroomPour, sroomBodies, sroomDecide, sroomReturn,' +
    ' sroomBoxes, sroomPlan, sroomGauge, sroomAt, sroomWorldBox, sroomState, sroomLoad, sroomDig, sroomTick, sroomChoose, sroomTankUse, sroomPerks }', ctx)
  const api = ctx.api
  const due = () => { const now = (w.later || []).filter(q => q[0] <= server.tickCount); w.later = (w.later || []).filter(q => q[0] > server.tickCount); now.forEach(q => q[1]()) }
  const seconds = n => { for (let i = 0; i < n; i++) { server.tickCount += 20; due(); api.sroomTick(server) } }
  // ticks one by one while a search runs
  const ticks = n => { for (let i = 0; i < n; i++) { server.tickCount++; due(); api.sroomTick(server) } }
  return { w, api, server, player, level, seconds, ticks, state: () => api.sroomLoad(server) }
}

// ---------- rules ----------
{
  const { api } = boot(world())
  const st = api.sroomNew()
  check(api.sroomPour(st, 23999) == 23999 && api.sroomTiers(st).length == 0, 'no room under 24 buckets')
  api.sroomPour(st, 1)
  check(api.sroomTiers(st).join() == 'workshop' && api.sroomTiers(st).length == 0, 'the workshop opens once at 24')
  check(api.sroomPour(st, 1000000) == 72000 && api.sroomPour(st, 1000) == 0, 'the cistern never takes more than it holds')
  check(api.sroomTiers(st).join() == 'garden,quarters', 'the other rooms follow')
  check(api.sroomBodies(st, 3) == 0 && st.still == 0, 'a body waits while the cistern is full')
  check(api.sroomDecide(st, 1, 'keep', 0).ok === false, 'an old button decides nothing')
  const r = api.sroomDecide(st, 0, 'lend', 100)
  check(r.ok && r.spice == api.SROOM.spice && st.level == 80000 && !api.sroomDecide(st, 0, 'lend', 100).ok, 'lending pays once')
  check(api.sroomBodies(st, 3) == 12 && api.sroomBodies(st, 3) == 0, 'the bodies are poured once')
  check(api.sroomReturn(st, 100 + api.SROOM.back - 1) == 0, 'the lent water is not back early')
  check(api.sroomReturn(st, 100 + api.SROOM.back) == 4 && st.loan == 12000, 'what does not fit is still owed')
  check(api.sroomTiers(st).length == 0 && st.opened == 3, 'no room closes nor reopens')
  check(api.sroomDecide(st, 1, 'keep', 0).ok && api.sroomDecide(st, 2, 'plant', 0).ok && !api.sroomDecide(st, 3, 'keep', 0).ok, 'one choice for each room')
}

// ---------- geometry ----------
{
  const { api } = boot(world())
  // cell by cell: a ladder runs through two measured boxes
  const inside = (b, c) => [0, 1, 2].every(i => c[i] >= b[i] && c[i] <= b[i + 3])
  api.SROOM.drops.forEach(drop => ['hall', 'workshop', 'garden', 'quarters'].forEach(name => {
    const allowed = api.sroomBoxes(name, drop).slice()
    if (name != 'hall') allowed.push(api.SROOM_DOORS[name])
    else allowed.push([0, 0, drop, 1, 0, drop])
    api.sroomPlan(name, drop).forEach(o => {
      let out = 0
      for (let u = o[0]; u <= o[3]; u++) for (let v = o[1]; v <= o[4]; v++) for (let h = o[2]; h <= o[5]; h++) if (!allowed.some(b => inside(b, [u, v, h]))) out++
      check(out == 0, `${name} builds outside what it measures: ${o}`)
    })
  }))
}

// ---------- in the world ----------
// every block the works replaced was sound ground, but the two blocks of floor under the hatch
function onlyGround(t, site, what) {
  const hatch = [0, 1].map(u => { const c = t.api.sroomAt(site, u, 0, site.drop); return `${c.x},${c.y},${c.z}` })
  let bad = 0
  t.w.changed.forEach((was, k) => {
    if (hatch.indexOf(k) >= 0 && was == 'create:cut_ochrum') return
    const y = Number(k.split(',')[1])
    const [x, , z] = k.split(',').map(Number)
    if (y >= FLOOR || was != t.w.natural(x, y, z) || was == 'minecraft:air') bad++
  })
  check(bad == 0, `${what}: ${bad} blocks replaced that were not ground`)
}
{
  const t = boot(world())
  t.api.sroomDig(t.server, t.player)
  t.ticks(400)
  let st = t.state()
  check(st.sites.length == 1, 'the way is dug at a sietch already made')
  const site = st.sites[0]
  onlyGround(t, site, 'hall')
  check([...t.w.changed.keys()].filter(k => k.split(',')[1] == FLOOR).length == 2, 'only the hatch opens the floor')
  t.api.sroomDig(t.server, t.player)
  t.ticks(100)
  check(t.state().sites.length == 1, 'one way for each sietch')
  const at = t.api.sroomAt(site, 1, 0, 1)
  const intake = { x: at.x, y: at.y, z: at.z }
  check(t.w.get(at.x, at.y, at.z) == 'create:fluid_tank', 'the intake tank stands at the foot of the ladder')

  // pipes: what the tank holds is counted once
  t.w.tank = 1500
  t.seconds(3)
  check(t.state().level == 1500 && t.w.tank == 0, 'the water of the tank is counted once')

  // hand
  t.player.mainHandItem.id = 'minecraft:water_bucket'
  check(t.api.sroomTankUse(t.server, t.player, intake) === true && t.state().level == 2500 && t.player.buckets == 1, 'a bucket pours by hand')
  t.player.mainHandItem.id = 'minecraft:water_bucket'
  t.player.faction = 'harkonnen'
  t.api.sroomTankUse(t.server, t.player, intake)
  check(t.state().level == 2500 && t.player.buckets == 1, 'no water from a Harkonnen')
  t.player.faction = 'fremen'
  check(t.api.sroomTankUse(t.server, t.player, { x: 500, y: 40, z: 500 }) === false, 'other tanks are left alone')

  // the death-stills
  t.w.data.still_water = 2
  t.seconds(3)
  check(t.state().level == 10500, 'two bodies are eight buckets, once')

  // a player built where the garden would go: nothing of theirs is replaced, the water is kept
  const g = t.api.sroomWorldBox(site, t.api.sroomBoxes('garden', site.drop)[0])
  const own = [Math.floor((g[0] + g[3]) / 2), g[1] + 2, Math.floor((g[2] + g[5]) / 2)]
  t.w.blocks.set(own.join(), 'minecraft:oak_planks')
  t.w.tank = 40000
  t.seconds(4)
  st = t.state()
  check(st.level == 50500 && st.opened == 2, 'two rooms reached')
  check(st.sites[0].built.join() == 'hall,workshop', 'the garden is not dug through a build: ' + st.sites[0].built)
  check(t.w.get(own[0], own[1], own[2]) == 'minecraft:oak_planks', 'the block of the player stays')
  check(t.w.said.filter(k => k == 'str.blocked').length == 1, 'the player is told, once')
  onlyGround(t, site, 'workshop')
  // the block gone, the room comes
  t.w.blocks.delete(own.join())
  t.seconds(2)
  check(t.state().sites[0].built.indexOf('garden') >= 0, 'the room is dug once the place is free')

  // full: the rest stays in the tank
  t.w.tank = 60000
  t.seconds(3)
  st = t.state()
  check(st.level == 96000 && t.w.tank == 14500, 'a full cistern leaves the rest in the pipes: ' + st.level + ' ' + t.w.tank)
  check(st.sites[0].built.length == 4, 'every room dug')
  t.seconds(7)
  const crops = Array.from(t.w.blocks.values()).filter(b => /wheat|potatoes|carrots/.test(b)).length
  check(crops == 20 && !t.w.fallen, 'the garden keeps its crops: ' + crops + ' planted, ' + (t.w.fallen || 0) + ' fallen')
  onlyGround(t, site, 'all rooms')
  t.player.mainHandItem.id = 'minecraft:water_bucket'
  t.api.sroomTankUse(t.server, t.player, intake)
  check(t.player.mainHandItem.id == 'minecraft:water_bucket' && t.player.buckets == 1, 'a full cistern keeps your bucket full')

  // choices
  t.w.tank = 0
  t.api.sroomChoose(t.server, t.player, 0, 'plant')
  t.api.sroomChoose(t.server, t.player, 0, 'plant')
  t.api.sroomChoose(t.server, t.player, 1, 'keep')
  t.api.sroomChoose(t.server, t.player, 2, 'lend')
  const perks = t.api.sroomPerks(t.server)
  check(t.state().level == 68000 && t.w.rep == 5, 'the chosen water leaves the cistern once')
  check(perks.mend == 10 && perks.water == 3 && perks.saplings == 2 && perks.apples == 8 && t.player.spice == 24, 'the choices and the workshop count')

  // the world closed and opened again
  const before = t.w.data.dune_cistern, again = boot(t.w), changes = t.w.changed.size
  again.seconds(3)
  check(again.state().level == 68000 && again.state().still == 2 && t.w.data.dune_cistern.length > 0 && before.length > 0, 'nothing counted twice after a restart')
  check(t.w.changed.size == changes, 'nothing built twice after a restart')
  t.w.time += 24000
  again.seconds(2)
  check(again.state().level == 84000 && again.state().loan == 0, 'the lent water returns')
}

// no rock under the floor: nothing dug, the water stays with the tribe
{
  const t = boot(world(() => 'minecraft:air'))
  t.w.data.still_water = 1
  t.api.sroomDig(t.server, t.player)
  t.ticks(3000)
  check(t.state().sites.length == 0 && t.w.changed.size == 0, 'nothing is dug over a cave')
  check(t.w.said.indexOf('str.no_rock') >= 0 && t.state().level == 4000, 'told, and the water is kept')
}
// a colony over the whole place
{
  const t = boot(world())
  t.w.colony = () => true
  t.api.sroomDig(t.server, t.player)
  t.ticks(3000)
  check(t.w.changed.size == 0, 'nothing is dug in a colony')
}

console.log(`${problems} problem(s)`)
process.exit(problems ? 1 : 0)
