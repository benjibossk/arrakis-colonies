// Poison and snooper. A vial poisons food or drink (held in the other hand); a snooper in the inventory stops the holder from
// eating it and finds it in the bags; the antidote cures and protects for a while. The smugglers sell all three and give
// contracts against a House officer. The bowl of the Kaitain banquet can be poisoned too (dune_banquet.js).
const POISON = { price: { poison_vial: 25, antidote: 10, snooper: 40 }, pay: 80, caught: 0.3, immune: 6000, seconds: 15 }
const POISON_TARGETS = ['atreides', 'harkonnen']
const $PoisonData = Java.loadClass('net.minecraft.core.component.DataComponents')
const $PoisonTag = Java.loadClass('net.minecraft.world.item.component.CustomData')

const poisonFood = stack => !stack.isEmpty() && stack.get($PoisonData.FOOD) != null
const poisonIn = stack => {
  const data = stack.isEmpty() ? null : stack.get($PoisonData.CUSTOM_DATA)
  return data != null && data.copyTag().getBoolean('dune_poison') == true
}
const poisonNow = s => Number(s.overworld().time)
const poisonLater = fn => c => { const p = c.source.player, s = c.source.server; s.scheduleInTicks(1, () => fn(s, p, c)); return 1 }
function poisonDay(s) { return Math.floor(Number(s.overworld().time) / 24000) + 1 }
// cseHolds: the card of the taster, won in the War of Assassins (dune_assassins.js)
function poisonSnoops(p) { return dvCount(p, 'dune:snooper') > 0 || (typeof cseHolds == 'function' && cseHolds(p, 'taster')) }

function poisonStrike(p) {
  if (p.persistentData.getBoolean('dune_agony') || p.persistentData.getDouble('poison_immune') > poisonNow(p.server)) { p.tell(TR('poison.immune').color('green')); return }
  if (schoolPurge(p)) return
  p.potionEffects.add('minecraft:wither', POISON.seconds * 20, 1)
  p.potionEffects.add('minecraft:nausea', POISON.seconds * 20, 0)
  p.tell(TR('poison.struck').color('dark_red'))
}

// ---------- food ----------
ItemEvents.rightClicked(e => {
  const p = e.player, held = e.item
  if (!p || !e.server) return
  if (String(held.id) == 'dune:poison_vial') {
    let other = p.getItemInHand('off_hand')
    if (String(e.hand) != 'MAIN_HAND') return
    if (!poisonFood(other) || poisonIn(other)) { p.tell(TR('poison.how').color('gray')); return }
    let one = other.copy()
    one.setCount(1)
    let tag = one.get($PoisonData.CUSTOM_DATA) == null ? new $CompoundTag() : one.get($PoisonData.CUSTOM_DATA).copyTag()
    tag.putBoolean('dune_poison', true)
    one.set($PoisonData.CUSTOM_DATA, $PoisonTag.of(tag))
    other.shrink(1)
    held.shrink(1)
    p.give(one)
    p.tell(TR('poison.done').color('dark_green'))
    e.cancel()
  }
  if (poisonIn(held) && poisonSnoops(p)) {
    p.tell(TR('poison.snooped', held.getHoverName()).color('red'))
    soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.note_block.bit', 'player', 1, 2)
    e.cancel()
  }
})

ItemEvents.foodEaten(e => {
  if (!e.player || !poisonIn(e.item)) return
  if (typeof hnaAte == 'function' && hnaAte(e.player, e.item)) return   // dune_handarms.js
  poisonStrike(e.player)
})

ItemEvents.rightClicked('dune:snooper', e => {
  const p = e.player, inv = p.getInventory()
  var i, found = 0
  for (i = 0; i < inv.getContainerSize(); i++) {
    let st = inv.getItem(i)
    if (poisonIn(st)) { found++; p.tell(TR('poison.found', st.getHoverName(), String(st.getCount())).color('red')) }
  }
  if (!found) p.tell(TR('poison.clean').color('green'))
})

ItemEvents.rightClicked('dune:antidote', e => {
  const p = e.player
  p.persistentData.putDouble('poison_immune', poisonNow(e.server) + POISON.immune)
  p.persistentData.putInt('hna_chaumas', 0)
  ;['wither', 'poison', 'nausea'].forEach(n => e.server.runCommandSilent(`effect clear ${p.username} minecraft:${n}`))
  e.item.shrink(1)
  p.give('minecraft:glass_bottle')
  p.tell(TR('poison.cured', String(POISON.immune / 1200)).color('green'))
})

// ---------- the banquet ----------
// true when the meal must not be served: a guest's snooper found the poison (the bowl is emptied and clean again)
function poisonBowlCaught(s, guests) {
  if (!s.persistentData.getBoolean('dune_bowl')) return false
  const nose = guests.find(q => poisonSnoops(q))
  if (!nose) return false
  s.persistentData.remove('dune_bowl')
  guests.forEach(q => q.tell(TR('poison.bowl_caught', String(nose.username)).color('red')))
  return true
}
// after the meal: whoever ate from a poisoned bowl
function poisonBowlServed(s, guests) {
  if (!s.persistentData.getBoolean('dune_bowl')) return
  s.persistentData.remove('dune_bowl')
  guests.forEach(q => poisonStrike(q))
}
// called by dune_banquet.js when the bowl is used with a vial in hand
function poisonBowl(p) {
  if (p.server.persistentData.getBoolean('dune_bowl')) { p.tell(TR('poison.bowl_already').color('gray')); return }
  p.server.persistentData.putBoolean('dune_bowl', true)
  p.mainHandItem.shrink(1)
  p.tell(TR('poison.bowl_done').color('dark_green'))
}

// ---------- the smugglers: goods and contracts ----------
const poisonSeller = p => ['smuggler_boss', 'smuggler_contact'].find(w => smugNear(p, w))

function poisonShop(s, p, who) {
  if (getRep(p, 'smugglers') < 0) { sietchSays(p, who, TR('poison.no_trust')); return }
  sietchSays(p, who, TR('poison.shop'))
  Object.keys(POISON.price).forEach(id => dvTellraw(s, p, [dvButton('poison.buy', 'gold', '/dune_poison buy ' + id, { translate: 'item.dune.' + id }, String(POISON.price[id]))]))
  if (typeof hnaShop == 'function') hnaShop(s, p)   // dune_handarms.js
  if (typeof flmShop == 'function') flmShop(s, p)   // dune_flm.js
  const mark = String(p.persistentData.getString('poison_mark'))
  if (mark) p.tell(TR('poison.contract_open', TR('faction.' + mark)).color('gray'))
  else if (p.persistentData.getInt('poison_day') != poisonDay(s)) dvTellraw(s, p, [dvButton('poison.contract', 'red', '/dune_poison contract', String(POISON.pay))])
}
function poisonBuy(s, p, id) {
  const price = POISON.price[id]
  if (!price) return
  if (!poisonSeller(p) || getRep(p, 'smugglers') < 0) { p.tell(TR('poison.far').color('red')); return }
  if (dvCount(p, 'dune:solari') < price) { p.tell(TR('poison.poor', String(price)).color('red')); return }
  dvTake(p, 'dune:solari', price, 'poison')
  p.give(Item.of('dune:' + id))
}
function poisonContract(s, p) {
  if (!poisonSeller(p) || getRep(p, 'smugglers') < 0) { p.tell(TR('poison.far').color('red')); return }
  const d = p.persistentData
  if (String(d.getString('poison_mark')) || d.getInt('poison_day') == poisonDay(s)) return
  const free = POISON_TARGETS.filter(h => h != getFaction(p))
  const mark = free[Math.floor(Math.random() * free.length)]
  d.putString('poison_mark', mark)
  d.putInt('poison_day', poisonDay(s))
  p.give(Item.of('dune:poison_vial'))
  p.tell(TR('poison.contract_taken', TR('faction.' + mark)).color('gold'))
}
// right-click the officer of the marked House with the vial
function poisonOfficer(s, p, house) {
  const d = p.persistentData
  if (String(d.getString('poison_mark')) != house) { p.tell(TR('poison.not_mark').color('gray')); return }
  d.putString('poison_mark', '')   // first, so that two clicks pay once
  p.mainHandItem.shrink(1)
  if (Math.random() < POISON.caught) {
    p.tell(TR('poison.officer_caught', TR('faction.' + house)).color('red'))
    addRep(p, -8, 'poison', house)
    return
  }
  p.give(Item.of('dune:solari', POISON.pay))
  ledNote(p, 'poison', POISON.pay)
  p.tell(TR('poison.officer_done', String(POISON.pay)).color('gold'))
  addRep(p, -4, 'poison', house)
  addRep(p, 3, 'poison', 'smugglers')
}

ItemEvents.entityInteracted(e => {
  const p = e.player, t = e.target
  if (!p || !e.server || String(t.type) !== 'easy_npc:humanoid' || String(e.hand) !== 'MAIN_HAND') return
  if (String(p.mainHandItem.id) == 'dune:poison_vial') {
    let house = POISON_TARGETS.find(h => t.tags.contains('dune_npc_' + h + '_officer'))
    if (!house) return
    poisonOfficer(e.server, p, house)
    e.cancel()
  }
  const who = ['smuggler_boss', 'smuggler_contact'].find(w => t.tags.contains('dune_npc_' + w))
  if (!who) return
  if (p.isCrouching()) { poisonShop(e.server, p, who); e.cancel() }
  const day = poisonDay(e.server)
  if (p.persistentData.getInt('poison_told') == day) return
  p.persistentData.putInt('poison_told', day)
  p.tell(TR('poison.hint').color('gray'))
})

ServerEvents.commandRegistry(e => {
  const C = e.commands, A = e.arguments
  const cmd = C.literal('dune_poison')
  cmd.then(C.literal('buy').then(C.argument('item', A.STRING.create(e))
    .executes(poisonLater((s, p, c) => poisonBuy(s, p, String(A.STRING.getResult(c, 'item')))))))
  cmd.then(C.literal('contract').executes(poisonLater((s, p) => poisonContract(s, p))))
  e.register(cmd)
})

ServerEvents.recipes(e => {
  e.shaped('dune:snooper', [' G ', 'PRP', ' I '], { G: 'minecraft:glass_pane', P: 'dune:plasteel_sheet', R: 'minecraft:redstone', I: 'minecraft:iron_ingot' })
  e.shapeless('dune:antidote', ['minecraft:glass_bottle', 'dunemm:spice', 'minecraft:sugar'])
})
