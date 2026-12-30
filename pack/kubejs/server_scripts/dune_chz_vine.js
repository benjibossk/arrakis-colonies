// Chusuk and Ecaz: the envoy of Ecaz, the hufuf vine and the krimskell snare. Rules in dune_chz_engine.js.
const CHZ_PRICE_CUTTING = 6

// ---------- the envoy ----------
function chzEnvoy(server, p) {
  chzSay(p, 'chz_envoy', TR('chz.env.hello'))
  p.tell(TR('chz.env.cutting', String(CHZ_PRICE_CUTTING)).color('gray'))
  dvTellraw(server, p, ['  ', dvButton('chz.button.cutting', 'green', '/dune_chz buy cutting')])
  if (typeof chzFogMenu == 'function') chzFogMenu(server, p)   // dune_chz_fog.js
}
function chzBuy(p, id, price) {
  if (!chzAt(p, 'chz_envoy')) return
  if (dvCount(p, 'dune:solari') < price) { chzSay(p, 'chz_envoy', TR('chz.env.poor', String(price))); return }
  chzPay(p, 'dune:solari', price)
  p.give(Item.of(id))
  chzSay(p, 'chz_envoy', TR('chz.env.sold'))
}

// ---------- the vine: planted under a trellis, it grows with the hours of the world, loaded or not ----------
const chzBlockKey = (dim, x, y, z) => [dim, x, y, z].join('|')
function chzVinePlace(e) {
  const p = e.player, b = e.block
  if (!p) { e.cancel(); return }
  const server = p.server, dim = String(e.level.dimension), all = chzLoad(server, 'dune_chz_v'), me = String(p.uuid)
  let why = ''
  if (!chzOpen(server)) why = 'chz.closed'
  else if (String(e.level.getBlock(b.x, b.y + 1, b.z).id) != 'dune:chz_trellis') why = 'chz.vine.trellis'
  else if (Object.keys(all).filter(k => all[k][0] == me).length >= CHZ_VINES_EACH) why = 'chz.vine.each'
  else if (Object.keys(all).length >= CHZ_RECORDS) why = 'chz.vine.full'
  if (why) { p.tell(TR(why).color('gray')); e.cancel(); return }
  all[chzBlockKey(dim, b.x, b.y, b.z)] = [me, chzNow(server)]
  chzSave(server, 'dune_chz_v', all)
  p.tell(TR('chz.vine.planted').color('gray'))
}
BlockEvents.placed('dune:chz_vine', chzVinePlace)

function chzVineSet(server, dim, x, y, z, id) { server.runCommandSilent(`execute in ${dim} run setblock ${x} ${y} ${z} ${id}`) }
// Right click: the planter takes the stems of a ripe vine, anyone is told how far the other stages are
function chzVineTouch(e) {
  const p = e.player, b = e.block
  if (!p || String(e.hand) != 'MAIN_HAND') return
  const server = p.server, dim = String(e.level.dimension), all = chzLoad(server, 'dune_chz_v')
  const key = chzBlockKey(dim, b.x, b.y, b.z), rec = all[key]
  if (!rec) return
  if (!chzOpen(server)) { p.tell(TR('chz.closed').color('gray')); return }
  const stage = chzVineStage(rec[1], chzNow(server))
  if (stage < 2) { p.tell(TR(stage ? 'chz.vine.growing' : 'chz.vine.young').color('gray')); return }
  if (rec[0] != String(p.uuid)) p.tell(TR('chz.vine.notyours').color('gray'))
  else {
    rec[1] = chzNow(server)
    chzSave(server, 'dune_chz_v', all)
    chzVineSet(server, dim, b.x, b.y, b.z, 'dune:chz_vine')
    p.give(Item.of('dune:chz_stems', 3))
  }
  e.cancel()
}
CHZ_VINE_BLOCKS.forEach(id => BlockEvents.rightClicked(id, chzVineTouch))

// Nobody but the planter (or a creative operator) takes down a vine or the trellis that holds it
BlockEvents.broken(e => {
  const id = String(e.block.id), trellis = id == 'dune:chz_trellis'
  if (!trellis && CHZ_VINE_BLOCKS.indexOf(id) < 0) return
  const p = e.player, b = e.block
  if (!p) return
  const server = p.server, all = chzLoad(server, 'dune_chz_v')
  const key = chzBlockKey(String(e.level.dimension), b.x, trellis ? b.y - 1 : b.y, b.z), rec = all[key]
  if (!rec) return
  if (rec[0] != String(p.uuid) && !p.isCreative()) { p.tell(TR('chz.vine.notyours').color('gray')); e.cancel(); return }
  if (trellis) return   // the sweep takes the vine down and leaves its cutting
  delete all[key]
  chzSave(server, 'dune_chz_v', all)
  if (!p.isCreative()) b.popItem(Item.of('dune:chz_vine'))
})

// Every five seconds, the vines of loaded chunks only
function chzVineSweep(server) {
  const all = chzLoad(server, 'dune_chz_v'), now = chzNow(server)
  let changed = false
  Object.keys(all).forEach(key => {
    let at = key.split('|'), dim = at[0], x = Number(at[1]), y = Number(at[2]), z = Number(at[3])
    let level = server.getLevel(dim)
    if (!level || !(level.isLoaded(new ChzPos(x, y, z)) == true)) return
    let block = level.getBlock(x, y, z), id = String(block.id)
    if (CHZ_VINE_BLOCKS.indexOf(id) < 0) { delete all[key]; changed = true; return }
    if (String(level.getBlock(x, y + 1, z).id) != 'dune:chz_trellis') {
      chzVineSet(server, dim, x, y, z, 'minecraft:air')
      block.popItem(Item.of('dune:chz_vine'))
      delete all[key]
      changed = true
      return
    }
    let want = CHZ_VINE_BLOCKS[chzVineStage(all[key][1], now)]
    if (want != id) chzVineSet(server, dim, x, y, z, want)
  })
  if (changed) chzSave(server, 'dune_chz_v', all)
}

// ---------- the krimskell snare: it tightens while the prey pulls. Our own game rule ----------
const chzSnared = {}
function chzSnare(p, target) {
  if (!chzOpen(p.server) || !target || target.isPlayer() || !target.living || !target.monster) return false
  if (target.tags.contains('dune_duel') || chzBoss(String(target.type), Number(target.maxHealth))) { p.tell(TR('chz.snare.no').color('gray')); return false }
  const now = chzNow(p.server), d = p.persistentData
  if (now < d.getDouble('chz_snare_at') || chzSnared[String(target.uuid)]) { p.tell(TR('chz.snare.wait').color('gray')); return false }
  d.putDouble('chz_snare_at', now + CHZ_SNARE.rest)
  chzSnared[String(target.uuid)] = { en: target, until: now + CHZ_SNARE.time, amp: 0, x: target.x, z: target.z }
  target.potionEffects.add('minecraft:slowness', CHZ_SNARE.slow, 0, false, false)
  return true
}
ItemEvents.entityInteracted(e => {
  const p = e.player
  if (!p || !e.server || String(e.hand) != 'MAIN_HAND' || String(e.item.id) != 'dune:chz_snare') return
  if (!chzSnare(p, e.target)) return
  if (!p.isCreative()) e.item.count--
  e.cancel()
})
function chzSnareTick(server) {
  const now = chzNow(server)
  Object.keys(chzSnared).forEach(id => {
    let s = chzSnared[id]
    if (!s.en.alive || now >= s.until) { delete chzSnared[id]; return }
    s.amp = chzSnareAmp(s.amp, Math.hypot(s.en.x - s.x, s.en.z - s.z))
    s.x = s.en.x
    s.z = s.en.z
    s.en.potionEffects.add('minecraft:slowness', CHZ_SNARE.slow, s.amp, false, false)
  })
}

ServerEvents.tick(e => {
  const server = e.server
  if (server.tickCount % CHZ_SNARE.step == 0) chzSnareTick(server)
  if (server.tickCount % 100 == 0 && chzOpen(server)) chzVineSweep(server)
})

ServerEvents.commandRegistry(e => {
  const C = e.commands
  const buy = (id, price) => c => {
    const s = c.source.server, p = c.source.player
    if (!p) return 0
    s.scheduleInTicks(1, () => chzBuy(p, id, price))
    return 1
  }
  e.register(C.literal('dune_chz').then(C.literal('buy').then(C.literal('cutting').executes(buy('dune:chz_vine', CHZ_PRICE_CUTTING)))))
})

ServerEvents.recipes(e => {
  const step = (type, inId, out) => ({ type: 'create:' + type, ingredients: [{ item: inId }], results: [{ id: out }] })
  e.shapeless('2x dune:chz_trellis', ['minecraft:stick', 'minecraft:stick', 'minecraft:stick', 'minecraft:stick']).id('dune:chz_trellis')
  e.custom(step('splashing', 'dune:chz_stems', 'dune:chz_retted')).id('dune:chz_retted')
  e.custom(step('pressing', 'dune:chz_retted', 'dune:chz_fibre')).id('dune:chz_fibre')
  e.shapeless('dune:chz_rope', ['dune:chz_fibre', 'dune:chz_fibre', 'dune:chz_fibre']).id('dune:chz_rope')
  e.shapeless('dune:chz_snare', ['dune:chz_rope', 'dune:chz_rope', 'minecraft:iron_nugget']).id('dune:chz_snare')
  e.shapeless('dune:chz_strings', ['dune:chz_rope', 'create:copper_nugget']).id('dune:chz_strings_rope')
})
