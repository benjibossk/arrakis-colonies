// The blade that has a history (lot "heirloom", closed until /dune_heirloom on). Everything is carried by the item
// itself (custom data, name, lore): chest, gift, death and restart keep it, and nothing is ever copied, the stack in
// hand is rewritten. Right click the armsmaster of a city (a krys: a Fremen naib) with the blade in hand.
// Rules: dune_hlm_engine.js, docs/HEIRLOOM.md.

const $HlmData = Java.loadClass('net.minecraft.core.component.DataComponents')
const $HlmCustom = Java.loadClass('net.minecraft.world.item.component.CustomData')
const $HlmTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
const $HlmLore = Java.loadClass('net.minecraft.world.item.component.ItemLore')

const hlmOn = s => s.persistentData.getBoolean('hlm_on')
const hlmKind = stack => stack && !stack.isEmpty() ? HLM.blades[String(stack.id)] || '' : ''
const hlmTag = stack => {
  const c = stack.get($HlmData.CUSTOM_DATA)
  return c ? c.copyTag() : new $HlmTag()
}
const hlmOf = stack => hlmRead(hlmTag(stack).getString('dune_hlm'))

// name and lore are rebuilt from the data every time
function hlmWrite(stack, d) {
  const tag = hlmTag(stack)          // other marks of the stack are kept
  tag.putString('dune_hlm', JSON.stringify(d))
  stack.set($HlmData.CUSTOM_DATA, $HlmCustom.of(tag))
  if (d.n > 0) stack.set($HlmData.CUSTOM_NAME, TR('hlm.name.' + d.n).color('gold').italic(false))
  const line = (c, color) => c.color(color).italic(false)
  const lines = [line(TR('hlm.lore.count', String(d.ids.length)), 'yellow')]
  d.v.forEach(v => lines.push(line(TR('hlm.lore.' + v.k, v.w ? Text.translate(v.w) : ''), 'gray')))
  if (d.b) lines.push(line(TR('hlm.lore.bearer', d.b), 'aqua'))
  if (d.p.length) lines.push(line(TR('hlm.lore.past', d.p.join(', ')), 'dark_aqua'))
  if (d.t > 0) {
    lines.push(line(TR('hlm.lore.step' + d.t), 'green'))
  }
  stack.set($HlmData.LORE, new $HlmLore(lines))
}

// the blade that was there: the one in hand, else one at the side (hotbar), for who finished a siege rifle in hand
function hlmWorn(p) {
  if (hlmKind(p.mainHandItem)) return p.mainHandItem
  const inv = p.getInventory()
  let i
  for (i = 0; i < 9; i++) if (hlmKind(inv.getItem(i))) return inv.getItem(i)
  return null
}
// A notable victory, told by the script that judged it (duel, champion, chief, battle, siege). The blade keeps it.
function hlmWin(p, kind, what, label) {
  const stack = hlmWorn(p)
  if (!hlmOn(p.server) || !stack) return false
  const d = hlmOf(stack)
  if (!hlmVictory(d, kind, what, label, String(p.username))) return false
  hlmWrite(stack, d)
  p.tell(TR('hlm.remembers', String(d.ids.length)).color('gold'))
  return true
}

// ---------- the masters ----------
// who keeps which blades: the armsmasters for the Houses, the naib for a krys (the Fremen show it to no outsider)
const HLM_MASTERS = [
  { who: 'armsmaster', kind: 'house', side: 'atreides', foe: 'harkonnen' },
  { who: 'armsmaster_hk', kind: 'house', side: 'harkonnen', foe: 'atreides' },
  { who: 'fremen_naib', kind: 'krys' }
]
const hlmWelcome = (p, m) => m.kind == 'krys' ? sietchGuest(p) && (String(getFaction(p)) == 'fremen' || getRep(p, 'fremen') >= TRIAL_REP)
  : String(getFaction(p)) != m.foe && getRep(p, m.side) >= 0

// The window of a master. Returns true when something was said about the blade.
function hlmTalk(p, who) {
  const m = HLM_MASTERS.find(x => x.who == who), stack = p.mainHandItem, kind = hlmKind(stack)
  if (!m || !kind || !hlmOn(p.server)) return false
  if (kind != m.kind) {
    if (kind != 'krys') return false
    sietchSays(p, who, TR('hlm.fremen'))
    return true
  }
  if (!hlmWelcome(p, m)) { sietchSays(p, who, TR('hlm.refuse')); return true }
  const d = hlmOf(stack), s = p.server
  if (d.b != String(p.username) && (hlmNamed(d) || d.ids.length)) { hlmBearer(d, String(p.username)); hlmWrite(stack, d) }
  if (!hlmNamed(d)) {
    let fee = HLM.fee[kind], price = TR('hlm.cost.' + (kind == 'krys' ? 'spice' : 'solari'), String(fee[1]))
    sietchSays(p, who, TR('hlm.' + kind + '.name', price))
    let day = Math.floor(Number(s.overworld().dayTime()) / 24000)
    hlmOffer(day).forEach(n => dvTellraw(s, p, [dvButton('hlm.button.name', 'gold', '/dune_heirloom name ' + n, TO('hlm.name.' + n))]))
    if (stack.get($HlmData.CUSTOM_NAME)) dvTellraw(s, p, [dvButton('hlm.button.own', 'yellow', '/dune_heirloom name 0', stack.hoverName.getString())])
    return true
  }
  const step = HLM.steps[d.t]
  if (!step) { sietchSays(p, who, TR('hlm.done')); return true }
  if (d.ids.length < step.need) { sietchSays(p, who, TR('hlm.young', String(step.need - d.ids.length))); return true }
  sietchSays(p, who, TR('hlm.ready', TR('hlm.lore.step' + (d.t + 1))))
  hlmCost(d, kind).forEach(c => p.tell(Text.of(' ' + c[1] + ' x ').color('gray').append(Item.of(c[0]).hoverName.copy().color('gray'))))
  dvTellraw(s, p, [dvButton('hlm.button.work', 'green', '/dune_heirloom work')])
  return true
}

// the master the player stands before, for the blade in hand
function hlmNear(p, kind) {
  let found = null
  p.level.getEntities().forEach(en => {
    if (found || en.distanceToSqr(p) > 36) return
    found = HLM_MASTERS.find(m => m.kind == kind && !!en.tags.contains('dune_npc_' + m.who) && hlmWelcome(p, m)) || null
  })
  return found
}
function hlmHeld(p) {
  const stack = p.mainHandItem, kind = hlmKind(stack)
  if (!hlmOn(p.server)) { p.tell(TR('hlm.closed').color('gray')); return null }
  if (!kind) { p.tell(TR('hlm.hold').color('gray')); return null }
  const m = hlmNear(p, kind)
  if (!m) { p.tell(TR('hlm.far').color('gray')); return null }
  return { stack: stack, kind: kind, m: m }
}
function hlmName(p, n) {
  const at = hlmHeld(p)
  if (!at) return
  const d = hlmOf(at.stack), fee = HLM.fee[at.kind], custom = at.stack.get($HlmData.CUSTOM_NAME)
  if (hlmNamed(d) || n < 0 || n > HLM.names || n == 0 && !custom) return
  if (dvCount(p, fee[0]) < fee[1]) { sietchSays(p, at.m.who, TR('hlm.poor')); return }
  dvTake(p, fee[0], fee[1])
  if (n == 0) d.own = at.stack.hoverName.getString()
  else d.n = n
  hlmBearer(d, String(p.username))
  hlmWrite(at.stack, d)
  sietchSays(p, at.m.who, TR('hlm.' + at.kind + '.named', at.stack.hoverName))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.anvil.use', 'player', 0.8, 1.2)
}
function hlmWork(p) {
  const at = hlmHeld(p)
  if (!at) return
  const d = hlmOf(at.stack), why = hlmStepRefuse(d, at.kind, id => dvCount(p, id))
  if (why) { sietchSays(p, at.m.who, why == 'young' ? TR('hlm.young', String(HLM.steps[d.t].need - d.ids.length)) : TR('hlm.' + why)); return }
  // all is there: taken and written in the same tick
  hlmCost(d, at.kind).forEach(c => dvTake(p, c[0], c[1]))
  d.t++
  hlmBearer(d, String(p.username))
  hlmWrite(at.stack, d)
  at.stack.damageValue = 0
  sietchSays(p, at.m.who, TR('hlm.worked'))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.smithing_table.use', 'player', 1, 0.9)
}

// the bettered edge: a little more damage, on a blow struck by hand
EntityEvents.beforeHurt(e => {
  const a = e.source.actual
  if (!a || !a.isPlayer() || !e.source.immediate || e.source.immediate.id != a.id) return
  const stack = a.mainHandItem
  if (!hlmKind(stack)) return
  const more = hlmBonus(hlmOf(stack))
  if (more > 0) e.damage = e.damage + more
})

ServerEvents.commandRegistry(e => {
  const { commands: Commands, arguments: A } = e
  const self = fn => c => {
    const p = c.source.player
    if (!p) return 0
    fn(p, c)
    return 1
  }
  const say = (c, text) => c.source.sendSystemMessage(Text.of(text))
  const turn = on => c => {
    c.source.server.persistentData.putBoolean('hlm_on', on)
    // the console and RCON cannot read a language key
    say(c, 'Blades with a history: ' + (on ? 'open.' : 'closed.'))
    return 1
  }
  // the buttons of the masters
  e.register(Commands.literal('dune_heirloom')
    .then(Commands.literal('name').then(Commands.argument('n', A.INTEGER.create(e)).executes(self((p, c) => hlmName(p, A.INTEGER.getResult(c, 'n'))))))
    .then(Commands.literal('work').executes(self(p => hlmWork(p))))
    .then(Commands.literal('on').requires(src => src.hasPermission(2)).executes(turn(true)))
    .then(Commands.literal('off').requires(src => src.hasPermission(2)).executes(turn(false)))
    .then(Commands.literal('status').requires(src => src.hasPermission(2)).executes(c => {
      const s = c.source.server
      say(c, 'Blades with a history: ' + (hlmOn(s) ? 'open' : 'closed'))
      joueurs(s).forEach(p => say(c, `  ${p.username}: ${hlmKind(p.mainHandItem) ? hlmTag(p.mainHandItem).getString('dune_hlm') || 'blade without history' : 'no blade in hand'}`))
      return 1
    })))
})
