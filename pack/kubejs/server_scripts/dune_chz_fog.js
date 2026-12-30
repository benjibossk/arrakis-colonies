// Chusuk and Ecaz: fogwood grown in a box. It takes the shape of what its keeper does nearby. Rules in dune_chz_engine.js.
const CHZ_PRICE_BOX = 8
const CHZ_BOX_BLOCKS = ['dune:chz_box', 'dune:chz_box_young'].concat(CHZ_KINDS.map(k => 'dune:chz_box_' + k))
const chzBoxBlock = (box, now) => {
  const stage = chzFogStage(box, now)
  return stage == 2 ? 'dune:chz_box_' + chzFogLead(box) : stage == 1 ? 'dune:chz_box_young' : 'dune:chz_box'
}

// ---------- the acts: what the keeper does within eight blocks of their own boxes ----------
function chzFogNear(p, dim, x, y, z, act) {
  const server = p.server
  if (!chzOpen(server)) return
  const all = chzLoad(server, 'dune_chz_b'), me = String(p.uuid), now = chzNow(server)
  let changed = false
  Object.keys(all).forEach(key => {
    let box = all[key], at = key.split('|')
    if (box.o != me || at[0] != dim || chzFogStage(box, now) == 2) return
    if (Math.hypot(Number(at[1]) - x, Number(at[2]) - y, Number(at[3]) - z) > CHZ_NEAR) return
    chzFogAct(box, act)
    changed = true
  })
  if (changed) chzSave(server, 'dune_chz_b', all)
}
const chzFogHere = (p, act) => chzFogNear(p, String(p.level.dimension), p.x, p.y, p.z, act)
// Called by chzHeard (dune_chz.js): an air played to the end, by one or by two
function chzFogPlayed(p, second) {
  chzFogHere(p, 'music')
  if (second) chzFogHere(second, 'music')
}
EntityEvents.death(e => {
  const p = e.source.player
  if (p && e.entity.monster) chzFogHere(p, 'fight')
})

// ---------- the box ----------
BlockEvents.placed(e => {
  const p = e.player, b = e.block, id = String(b.id)
  if (!p) { if (id == 'dune:chz_box') e.cancel(); return }
  const dim = String(e.level.dimension)
  if (id.indexOf('dune:chz_') != 0) { chzFogNear(p, dim, b.x, b.y, b.z, 'build'); return }
  if (id != 'dune:chz_box') return
  const server = p.server, all = chzLoad(server, 'dune_chz_b'), me = String(p.uuid)
  let why = ''
  if (!chzOpen(server)) why = 'chz.closed'
  else if (Object.keys(all).filter(k => all[k].o == me).length >= CHZ_BOXES_EACH) why = 'chz.fog.each'
  else if (Object.keys(all).length >= CHZ_RECORDS) why = 'chz.fog.full'
  if (why) { p.tell(TR(why).color('gray')); e.cancel(); return }
  all[chzBlockKey(dim, b.x, b.y, b.z)] = { o: me, since: chzNow(server), pts: {}, done: false }
  chzSave(server, 'dune_chz_b', all)
  p.tell(TR('chz.fog.planted').color('gray'))
})

// Right click: what stage it is at and what shape it leans to; its keeper lifts a grown one
function chzFogTouch(e) {
  const p = e.player, b = e.block
  if (!p || String(e.hand) != 'MAIN_HAND') return
  const server = p.server, dim = String(e.level.dimension), all = chzLoad(server, 'dune_chz_b')
  const key = chzBlockKey(dim, b.x, b.y, b.z), box = all[key]
  if (!box) return
  if (!chzOpen(server)) { p.tell(TR('chz.closed').color('gray')); return }
  const stage = chzFogStage(box, chzNow(server)), lead = chzFogLead(box)
  if (stage < 2) {
    p.tell(TR(stage ? 'chz.fog.young' : 'chz.fog.new').color('gray'))
    p.tell(lead ? TR('chz.fog.lean', TR('chz.shape.' + lead)).color('aqua') : TR('chz.fog.still').color('aqua'))
  } else if (box.o != String(p.uuid)) p.tell(TR('chz.fog.notyours').color('gray'))
  else {
    delete all[key]
    chzSave(server, 'dune_chz_b', all)
    chzVineSet(server, dim, b.x, b.y, b.z, 'minecraft:air')
    p.give(Item.of('dune:chz_sculpt_' + lead))
    p.tell(TR('chz.fog.lifted', TR('chz.shape.' + lead)).color('gold'))
  }
  e.cancel()
}
CHZ_BOX_BLOCKS.forEach(id => BlockEvents.rightClicked(id, chzFogTouch))

// Only its keeper (or a creative operator) breaks a box: a sapling gives itself back, a grown one its sculpture
BlockEvents.broken(e => {
  const p = e.player, b = e.block, id = String(b.id)
  if (!p) return
  const dim = String(e.level.dimension)
  if (CHZ_BOX_BLOCKS.indexOf(id) < 0) {
    if (id.indexOf('dune:chz_') != 0 && b.hasTag('minecraft:crops')) chzFogNear(p, dim, b.x, b.y, b.z, 'crop')
    return
  }
  const server = p.server, all = chzLoad(server, 'dune_chz_b'), key = chzBlockKey(dim, b.x, b.y, b.z), box = all[key]
  if (!box) return
  if (box.o != String(p.uuid) && !p.isCreative()) { p.tell(TR('chz.fog.notyours').color('gray')); e.cancel(); return }
  delete all[key]
  chzSave(server, 'dune_chz_b', all)
  if (p.isCreative()) return
  b.popItem(Item.of(chzFogStage(box, chzNow(server)) == 2 ? 'dune:chz_sculpt_' + chzFogLead(box) : 'dune:chz_box'))
})

// Every five seconds, the boxes of loaded chunks only; a grown shape is kept for good
function chzFogSweep(server) {
  const all = chzLoad(server, 'dune_chz_b'), now = chzNow(server)
  let changed = false
  Object.keys(all).forEach(key => {
    let at = key.split('|'), dim = at[0], x = Number(at[1]), y = Number(at[2]), z = Number(at[3])
    let level = server.getLevel(dim)
    if (!level || !(level.isLoaded(new ChzPos(x, y, z)) == true)) return
    let id = String(level.getBlock(x, y, z).id), box = all[key]
    if (CHZ_BOX_BLOCKS.indexOf(id) < 0) { delete all[key]; changed = true; return }
    if (!box.done && chzFogStage(box, now) == 2) { box.done = true; changed = true }
    let want = chzBoxBlock(box, now)
    if (want != id) chzVineSet(server, dim, x, y, z, want)
  })
  if (changed) chzSave(server, 'dune_chz_b', all)
}
ServerEvents.tick(e => {
  if (e.server.tickCount % 100 == 0 && chzOpen(e.server)) chzFogSweep(e.server)
})

// ---------- the envoy: a sapling to buy, a sculpture to offer to a great House ----------
function chzFogMenu(server, p) {
  p.tell(TR('chz.env.box', String(CHZ_PRICE_BOX)).color('gray'))
  dvTellraw(server, p, ['  ', dvButton('chz.button.box', 'green', '/dune_chz buy sapling')])
  if (!CHZ_KINDS.some(k => dvCount(p, 'dune:chz_sculpt_' + k) > 0)) return
  const row = ['  ', TO('chz.env.offer'), ' ']
  CHZ_FACTIONS.filter(f => p.persistentData.getInt('chz_offer_' + f) != 1)
    .forEach(f => row.push(dvButton('chz.button.' + f, 'gold', `/dune_chz offer ${f}`), ' '))
  if (row.length > 3) dvTellraw(server, p, row)
}
function chzOffer(server, p, f) {
  if (!chzAt(p, 'chz_envoy')) return
  const d = p.persistentData
  if (d.getInt('chz_offer_' + f) == 1) { chzSay(p, 'chz_envoy', TR('chz.env.already')); return }
  const kind = CHZ_KINDS.filter(k => dvCount(p, 'dune:chz_sculpt_' + k) > 0)[0]
  if (!kind) { chzSay(p, 'chz_envoy', TR('chz.env.nothing')); return }
  const first = !CHZ_FACTIONS.some(o => d.getInt('chz_offer_' + o) == 1)
  chzPay(p, 'dune:chz_sculpt_' + kind, 1)
  d.putInt('chz_offer_' + f, 1)
  addRep(p, 3, 'chz', f)
  chzSay(p, 'chz_envoy', TR('chz.env.offered'))
  if (first) ['helmet', 'chestplate', 'leggings', 'boots'].forEach(slot => p.give(Item.of('dune:chz_envoy_' + slot)))
}
ServerEvents.commandRegistry(e => {
  const C = e.commands
  const later = fn => c => {
    const s = c.source.server, p = c.source.player
    if (!p) return 0
    s.scheduleInTicks(1, () => fn(s, p))
    return 1
  }
  const offer = C.literal('offer')
  CHZ_FACTIONS.forEach(f => offer.then(C.literal(f).executes(later((s, p) => chzOffer(s, p, f)))))
  e.register(C.literal('dune_chz')
    .then(C.literal('buy').then(C.literal('sapling').executes(later((s, p) => chzBuy(p, 'dune:chz_box', CHZ_PRICE_BOX))))).then(offer))
})
