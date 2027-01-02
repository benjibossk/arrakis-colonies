// Two small things of the wiki audit, closed until /dune_lwk on:
// - a training bout against the swordmaster of the school (dune_oldschools.js, /dune_osc on as well): sneak and right-click
//   him with a blade. Nobody dies: he yields at a quarter of his strength, and stops before the player falls;
// - the Ixian navigation machine of the landed no-ship of Wallach IX: it folds space without the Guild, in spice only,
//   once the mission e4_order is won.

const LWK_KEY = 'lwk_ginaz'
const LWK_FLOOR = 6        // half hearts: the master lowers his blade instead of striking the player down to this
const LWK_PAY = 40         // Solari, once per player, with the blade of the school
const LWK_NAV_RATE = 1.5   // times the Guild's fare in spice: the machine never undercuts the Guild
const LWK_NAV_REACH = 8
const LWK_MISSION = 'e4_order'
const LWK_MACHINE = ['create:flywheel', 'create:gearbox', 'create:mechanical_pump', 'create:encased_fan', 'create:andesite_casing']

DUELS[LWK_KEY] = { name: 'dune.osc.who.master', color: 'gold', look: 'errants/tegveteran', blade: 'dune:lame_atreides',
  hp: 60, hit: 5, armor: 6, bare: true, yields: 0.25, spar: true }  // spar: nobody dies here, so the line of a duel to the death is not said

const lwkAt = {}           // uuid -> { x, y, z, dim }: where the player last touched the machine

const lwkOpen = s => s.persistentData.getInt('lwk_open') == 1
// dune_oldschools.js does not wake the standing master while he is in a ring
function lwkSparring() {
  return Object.keys(duels).some(id => duels[id].key == LWK_KEY)
}

// ---------- the swordmaster ----------
function lwkBout(s, p) {
  if (duelOf(p) || boutOf(p)) return
  if (!duelStart(s, p, LWK_KEY, lwkWon, null)) return
  duelOf(p).end = (q, why) => { if (why != 'won') q.tell(TR('lwk.master.again').color('yellow')) }
  // the man at his post steps into the ring: a marker waits for him until the bout is over
  const there = `execute at ${p.username} as @e[tag=osc_who_master,distance=..32] at @s run `
  s.runCommandSilent(`${there}summon minecraft:marker ~ ~ ~ {Tags:["osc","osc_master"]}`)
  s.runCommandSilent(`${there}kill @s`)
  p.tell(TR('lwk.master.start').color('gold'))
}

function lwkWon(s, p) {
  const key = 'lwk_ginaz_' + String(p.uuid)
  if (s.persistentData.getInt(key) > 0) return p.tell(TR('lwk.master.well').color('green'))
  s.persistentData.putInt(key, 1)
  p.give(Item.of('dune:solari', LWK_PAY))
  ledNote(p, 'lwk', LWK_PAY)
  p.give(Item.of('dune:lame_atreides', 1))
  p.tell(TR('lwk.master.won', String(LWK_PAY)).color('gold'))
}

ItemEvents.entityInteracted(e => {
  const p = e.player, t = e.target
  if (!p || !e.server || String(e.hand) !== 'MAIN_HAND' || !lwkOpen(e.server) || !t.tags.contains('osc_who_master')) return
  if (p.isCrouching() && boutBlade(p.mainHandItem)) lwkBout(e.server, p)
  else p.tell(TR('lwk.master.hint').color('gray'))
  e.cancel()
})

// runs after the rules of dune_duel.js, which already let only the two fighters strike each other
EntityEvents.beforeHurt(e => {
  const v = e.entity, foe = e.source.actual
  if (duelIsFoe(v)) {
    let d = duels[duelOwner(v)]
    if (d && d.key == LWK_KEY) e.damage = Math.min(e.damage, Math.max(0, v.getHealth() - 1))
    return
  }
  if (!foe || !v.isPlayer() || !duelIsFoe(foe)) return
  const d = duelOf(v)
  if (!d || d.key != LWK_KEY || v.getHealth() - e.damage > LWK_FLOOR) return
  const s = v.server, id = String(v.uuid)
  // not from inside his own blow: ending the bout removes him
  s.scheduleInTicks(1, () => duelEnd(s, id, 'left'))
  e.cancel()
})

// ---------- the navigation machine ----------
// asks only the pieces that cover this block: no search over the map for every gearbox of a workshop
function lwkAboard(level, x, y, z) {
  const found = level.structureManager()['getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)'](new ArkPos(x, y, z), ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse('dune:no_ship')))
  return !!found && found.isValid() == true
}
// the mission about the machine comes first: it is what the players earn there
const lwkTrusted = s => !!opsLoad(s).done[LWK_MISSION]
const lwkPrice = key => Math.ceil(DV_PLANETS[key].spice * LWK_NAV_RATE)

function lwkMenu(s, p) {
  p.tell(TR('lwk.nav.intro').color('gold'))
  const buttons = []
  Object.keys(DV_PLANETS).forEach(key => {
    if (key == 'wallach' || dvShut(s, key)) return
    buttons.push(dvButton('lwk.nav.go', 'aqua', `/dune_lwk jump ${key}`, TO('voyage.dest.' + key), String(lwkPrice(key))), '  ')
  })
  dvTellraw(s, p, buttons)
}

function lwkJump(s, p, key) {
  if (!lwkOpen(s)) return p.tell(TR('lwk.closed').color('gray'))
  if (!lwkTrusted(s)) return p.tell(TR('lwk.nav.locked', TR('op.' + LWK_MISSION + '.name')).color('yellow'))
  const at = lwkAt[String(p.uuid)]
  if (!at || String(p.level.dimension) != at.dim || Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z) > LWK_NAV_REACH) {
    return p.tell(TR('lwk.nav.far').color('red'))
  }
  if (dvBusy(String(p.uuid)) || duelOf(p) || boutOf(p)) return p.tell(TR('voyage.busy').color('red'))
  const price = lwkPrice(key)
  // the Guild's refusals hold here too (fight, mount, worlds not yet open); only the fare differs
  if (dvCount(p, DV_MONEY.spice) < price) return p.tell(TR('voyage.funds', price, TR('voyage.money.spice')).color('red'))
  const why = dvRefusal(s, p, key, 'spice')
  if (why) return p.tell(why.color('red'))
  if (!dvSend(s, p, key)) return
  dvTake(p, DV_MONEY.spice, price, 'lwk')
  delete lwkAt[String(p.uuid)]
  p.tell(TR('voyage.paid', price, TR('voyage.money.spice')).color('gray'))
}

BlockEvents.rightClicked(e => {
  const p = e.player, s = e.server, b = e.block
  if (!p || !s || String(e.hand) !== 'MAIN_HAND' || LWK_MACHINE.indexOf(String(b.id)) < 0 || !lwkOpen(s)) return
  const dim = String(p.level.dimension)
  if (dvKeyOfDim(p.level.dimension) != 'wallach' || !lwkAboard(p.level, b.x, b.y, b.z)) return
  if (!lwkTrusted(s)) {
    p.tell(TR('lwk.nav.locked', TR('op.' + LWK_MISSION + '.name')).color('yellow'))
    e.cancel()
    return
  }
  lwkAt[String(p.uuid)] = { x: b.x, y: b.y, z: b.z, dim: dim }
  lwkMenu(s, p)
  e.cancel()
})

ServerEvents.commandRegistry(e => {
  const C = e.commands
  const set = (ctx, open) => {
    ctx.source.server.persistentData.putInt('lwk_open', open ? 1 : 0)
    ctx.source.sendSystemMessage(TR(open ? 'lwk.open' : 'lwk.closed').color(open ? 'green' : 'gray'))
    return 1
  }
  const jump = C.literal('jump')
  Object.keys(DV_PLANETS).forEach(key => {
    if (key == 'wallach') return
    jump.then(C.literal(key).executes(ctx => {
      const p = ctx.source.player, s = ctx.source.server
      // nested commands are delayed (dvSend)
      s.scheduleInTicks(1, () => lwkJump(s, p, key))
      return 1
    }))
  })
  e.register(C.literal('dune_lwk')
    .then(C.literal('on').requires(src => src.hasPermission(2)).executes(ctx => set(ctx, true)))
    .then(C.literal('off').requires(src => src.hasPermission(2)).executes(ctx => set(ctx, false)))
    .then(jump))
})
