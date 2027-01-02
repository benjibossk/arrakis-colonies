// Chusuk and Ecaz: the gate, the two envoys at the spaceports, and the luthier's workshop. Rules in dune_chz_engine.js.
// Closed until an operator opens it: /dune_chz open|status|close.
const ChzPos = Java.loadClass('net.minecraft.core.BlockPos')
const chzOpen = server => server.persistentData.getBoolean('dune_chz_open') == true
const chzNow = server => Number(server.overworld().time)
const chzDay = server => Math.floor(chzNow(server) / CHZ_DAY) + 1
function chzLoad(server, key) {
  try { return JSON.parse(String(server.persistentData.getString(key)) || '{}') } catch (err) { return {} }
}
const chzSave = (server, key, all) => { server.persistentData.putString(key, JSON.stringify(all)) }
const chzPay = (p, id, n) => { ledTakes(p, id, n, 'chz_vine'); p.server.runCommandSilent(`clear ${p.username} ${id} ${n}`) }

// ---------- the two people, at the Caladan and Kaitain spaceports: called by dvStaff (dune_voyages.js) ----------
const CHZ_POSTS = { caladan: ['chz_luthier', 9, -4], kaitain: ['chz_envoy', 9, -4] }
function chzPost(server, key, port) {
  const post = CHZ_POSTS[key]
  if (!post) return
  const staff = {}
  staff[post[0]] = [post[1], post[2], 0]
  if (chzOpen(server)) { dvPlaceStaff(server, key, port, staff, 'chz'); return }
  const flag = `dune_port_${key}_chz`
  if (!server.persistentData.getBoolean(flag)) return
  server.runCommandSilent(`execute in ${DV_PLANETS[key].dim} run kill @e[type=easy_npc:humanoid,tag=dune_npc_${post[0]},x=${port.x + post[1]},y=${port.y + 1},z=${port.z + post[2]},distance=..16]`)
  server.persistentData.putBoolean(flag, false)
}

// ---------- the workshop ----------
const CHZ_PIECES = ['dune:chz_billet', 'dune:chz_shell', 'dune:chz_unfinished', 'dune:chz_untuned']
const chzStringsOf = p => String(p.persistentData.getString('chz_s')).split(',').map(Number)
function chzSay(p, who, message) {
  p.tell(Text.translate('entity.dune.npc_' + who).color('gold').append(Text.of(': ').color('gold')).append(message))
}
// The player stands by the person, and the content is open; says why not
function chzAt(p, who) {
  if (!chzOpen(p.server)) { p.tell(TR('chz.closed').color('gray')); return false }
  if (!smugNear(p, who)) { p.tell(TR('chz.far', Text.translate('entity.dune.npc_' + who)).color('gray')); return false }
  return true
}
// The three strings, then the hand-over: ten answers, so each one has its digit
function chzPegButtons(server, p) {
  for (let i = 1; i <= 3; i++) {
    dvTellraw(server, p, ['  ', dvButton('chz.button.hear', 'aqua', `/dune_chz tune ${i} hear`, String(i)), ' ',
      dvButton('chz.button.up', 'yellow', `/dune_chz tune ${i} up`, String(i)), ' ', dvButton('chz.button.down', 'yellow', `/dune_chz tune ${i} down`, String(i))])
  }
  dvTellraw(server, p, ['  ', dvButton('chz.button.deliver', 'green', '/dune_chz deliver')])
}
function chzLuthier(server, p) {
  const d = p.persistentData, done = d.getInt('chz_done'), active = d.getInt('chz_order') == 1
  const order = chzOrderOf(done)
  if (!active) {
    if (done >= CHZ_ORDERS.length && d.getInt('chz_repeat_day') == chzDay(server)) chzSay(p, 'chz_luthier', TR('chz.lut.tomorrow'))
    else {
      chzSay(p, 'chz_luthier', TR(done ? 'chz.lut.again' : 'chz.lut.hello'))
      p.tell(TR('chz.lut.order', String(CHZ_PLANKS), Text.translate('block.minecraft.' + order.wood + '_planks'), String(chzWage(done))).color('gray'))
      dvTellraw(server, p, ['  ', dvButton('chz.button.order', 'green', '/dune_chz order')])
    }
  } else {
    chzSay(p, 'chz_luthier', TR('chz.lut.busy'))
    // the order is offered again only to somebody who lost the work: it asks for the wood again
    if (!CHZ_PIECES.some(id => dvCount(p, id) > 0)) dvTellraw(server, p, ['  ', dvButton('chz.button.order', 'gray', '/dune_chz order')])
    if (dvCount(p, 'dune:chz_untuned') > 0) chzPegButtons(server, p)
  }
  const known = chzKnows(done)
  if (known.length) {
    let row = ['  ', TO('chz.air.choose'), ' ']
    known.concat(['none']).forEach(a => row.push(dvButton('chz.air.' + a, String(d.getString('chz_air')) == a ? 'gold' : 'gray', `/dune_chz air ${a}`), ' '))
    dvTellraw(server, p, row)
  }
}
// A new order, or a new billet for an order whose work was lost: the wood is asked again
function chzOrder(server, p) {
  if (!chzAt(p, 'chz_luthier')) return
  const d = p.persistentData, done = d.getInt('chz_done'), order = chzOrderOf(done)
  const active = d.getInt('chz_order') == 1
  if (active && CHZ_PIECES.some(id => dvCount(p, id) > 0)) { chzSay(p, 'chz_luthier', TR('chz.lut.busy')); return }
  if (!active && done >= CHZ_ORDERS.length && d.getInt('chz_repeat_day') == chzDay(server)) { chzSay(p, 'chz_luthier', TR('chz.lut.tomorrow')); return }
  const planks = 'minecraft:' + order.wood + '_planks'
  if (dvCount(p, planks) < CHZ_PLANKS) { chzSay(p, 'chz_luthier', TR('chz.lut.wood', String(CHZ_PLANKS), Text.translate('block.minecraft.' + order.wood + '_planks'))); return }
  chzPay(p, planks, CHZ_PLANKS)
  if (!active) {
    d.putInt('chz_order', 1)
    d.putString('chz_s', chzStrings(order.notes, Math.random).join(','))
  }
  p.give(Item.of('dune:chz_billet'))
  chzSay(p, 'chz_luthier', TR('chz.lut.billet'))
}
function chzTune(server, p, i, what) {
  if (!chzAt(p, 'chz_luthier')) return
  const d = p.persistentData
  if (d.getInt('chz_order') != 1 || dvCount(p, 'dune:chz_untuned') < 1) { chzSay(p, 'chz_luthier', TR('chz.lut.nothing')); return }
  const notes = chzOrderOf(d.getInt('chz_done')).notes, strings = chzStringsOf(p), note = notes[i]
  if (what == 'up') strings[i] = chzTurn(strings[i], note, 1)
  if (what == 'down') strings[i] = chzTurn(strings[i], note, -1)
  d.putString('chz_s', strings.join(','))
  const pos = strings[i]
  soundAt(p.level, p.x, p.y + 1, p.z, 'minecraft:block.note_block.guitar', 'record', 1, wkdPitch(pos))
  // the luthier's own string, for those who tune by ear; the words say it for the others
  if (what == 'hear') server.scheduleInTicks(14, () => soundAt(p.level, p.x, p.y + 1, p.z, 'minecraft:block.note_block.harp', 'record', 1, wkdPitch(note)))
  const hint = chzHint(pos, note)
  // said by the luthier with the same answers under it: the window comes back after each turn of a peg
  chzSay(p, 'chz_luthier', TR('chz.tune.' + hint, String(i + 1)).color(hint == 'right' ? 'green' : 'yellow'))
  if (chzTuned(strings, notes)) p.tell(TR('chz.tune.done').color('green'))
  chzPegButtons(server, p)
}
function chzDeliver(server, p) {
  if (!chzAt(p, 'chz_luthier')) return
  const d = p.persistentData, done = d.getInt('chz_done')
  if (d.getInt('chz_order') != 1 || dvCount(p, 'dune:chz_untuned') < 1) { chzSay(p, 'chz_luthier', TR('chz.lut.nothing')); return }
  if (!chzTuned(chzStringsOf(p), chzOrderOf(done).notes)) { chzSay(p, 'chz_luthier', TR('chz.lut.false')); return }
  chzPay(p, 'dune:chz_untuned', 1)
  d.putInt('chz_order', 0)
  d.putInt('chz_done', done + 1)
  p.give(Item.of('dune:solari', chzWage(done)))
  ledNote(p, 'chz', chzWage(done))
  addRep(p, 1, 'chz', 'atreides')
  chzSay(p, 'chz_luthier', TR('chz.lut.thanks'))
  if (done >= CHZ_ORDERS.length) d.putInt('chz_repeat_day', chzDay(server))
  const air = done < CHZ_ORDERS.length ? CHZ_ORDERS[done].air : ''
  if (air) {
    d.putString('chz_air', air)
    p.tell(TR('chz.air.learned', TR('chz.air.' + air)).color('aqua'))
  }
  if (done == CHZ_ORDERS.length - 1) {
    p.give(Item.of('dune:chz_baliset'))
    ;['helmet', 'chestplate', 'leggings', 'boots'].forEach(slot => p.give(Item.of('dune:chz_luthier_' + slot)))
    chzSay(p, 'chz_luthier', TR('chz.lut.master'))
  }
}
function chzAir(server, p, air) {
  if (air != 'none' && chzKnows(p.persistentData.getInt('chz_done')).indexOf(air) < 0) { p.tell(TR('chz.air.unknown').color('gray')); return }
  p.persistentData.putString('chz_air', air)
  p.tell(TR('chz.air.chosen', TR('chz.air.' + air)).color('gold'))
}
// Called by wkdEnd (dune_wikidesert.js) before the usual rest: a learned air takes its place for those who have not
// rested yet today, so that nothing is added up.
function chzHeard(server, p, second, day) {
  if (typeof chzFogPlayed == 'function' && chzOpen(server)) chzFogPlayed(p, second)   // dune_chz_fog.js
  const air = String(p.persistentData.getString('chz_air')), effect = CHZ_EFFECTS[air]
  if (!effect || !chzOpen(server) || chzKnows(p.persistentData.getInt('chz_done')).indexOf(air) < 0) return
  server.players.forEach(q => {
    if (!wkdNear(p, q, WKD.hear) || q.persistentData.getInt('wkd_song_day') == day) return
    q.persistentData.putInt('wkd_song_day', day)
    q.potionEffects.add(effect[0], second ? effect[2] : effect[1], 0, false, false)
    q.setStatusMessage(TR('chz.air.heard', TR('chz.air.' + air)).color('aqua'))
  })
}

ItemEvents.entityInteracted(e => {
  const p = e.player
  if (!p || !e.server || String(e.target.type) !== 'easy_npc:humanoid' || String(e.hand) !== 'MAIN_HAND' || !chzOpen(e.server)) return
  if (e.target.tags.contains('dune_npc_chz_luthier')) chzLuthier(e.server, p)
  else if (e.target.tags.contains('dune_npc_chz_envoy') && typeof chzEnvoy == 'function') chzEnvoy(e.server, p)   // dune_chz_vine.js
})

function chzStatus(server, p) {
  p.tell(TR(chzOpen(server) ? 'chz.status.open' : 'chz.status.closed', String(Object.keys(chzLoad(server, 'dune_chz_v')).length),
    String(Object.keys(chzLoad(server, 'dune_chz_b')).length)).color('gold'))
}
function chzGate(server, p, open) {
  server.persistentData.putBoolean('dune_chz_open', open)
  if (!open) Object.keys(CHZ_POSTS).forEach(k => server.runCommandSilent(`execute in ${DV_PLANETS[k].dim} run kill @e[type=easy_npc:humanoid,tag=dune_npc_${CHZ_POSTS[k][0]}]`))
  p.tell(TR(open ? 'chz.opened' : 'chz.shut').color(open ? 'green' : 'gray'))
}

ServerEvents.commandRegistry(e => {
  const C = e.commands
  // the work runs a tick later: inside a command, the commands it sends are delayed
  const later = fn => c => {
    const s = c.source.server, p = c.source.player
    if (!p) return 0
    s.scheduleInTicks(1, () => fn(s, p))
    return 1
  }
  const op = (name, fn) => C.literal(name).requires(src => src.hasPermission(2)).executes(later(fn))
  const tune = C.literal('tune')
  // an array, not a counting loop: Rhino gives every closure of a loop the same variable
  ;[1, 2, 3].forEach(i => {
    let n = C.literal(String(i))
    ;['hear', 'up', 'down'].forEach(w => n.then(C.literal(w).executes(later((s, p) => chzTune(s, p, i - 1, w)))))
    tune.then(n)
  })
  const air = C.literal('air')
  ;CHZ_AIRS.concat(['none']).forEach(a => air.then(C.literal(a).executes(later((s, p) => chzAir(s, p, a)))))
  e.register(C.literal('dune_chz')
    .then(op('open', (s, p) => chzGate(s, p, true))).then(op('close', (s, p) => chzGate(s, p, false))).then(op('status', chzStatus))
    .then(C.literal('order').executes(later(chzOrder))).then(tune).then(C.literal('deliver').executes(later(chzDeliver))).then(air))
})

// ---------- the chain: cut the billet, press the pegs, fit them on a deployer line. All with vanilla and Create blocks ----------
ServerEvents.recipes(e => {
  const item = id => ({ item: id })
  const step = (type, ingredients, out) => ({ type: 'create:' + type, ingredients: ingredients.map(item), results: [{ id: out }] })
  e.custom(step('cutting', ['dune:chz_billet'], 'dune:chz_shell')).id('dune:chz_shell')
  e.shapeless('dune:chz_pegstock', ['minecraft:stick', 'minecraft:stick', 'create:copper_nugget']).id('dune:chz_pegstock')
  e.custom(step('pressing', ['dune:chz_pegstock'], 'dune:chz_pegs')).id('dune:chz_pegs')
  e.shapeless('dune:chz_strings', ['minecraft:string', 'minecraft:string', 'create:copper_nugget']).id('dune:chz_strings')
  e.custom({
    type: 'create:sequenced_assembly', ingredient: item('dune:chz_shell'), transitional_item: { id: 'dune:chz_unfinished' }, loops: 1,
    sequence: [
      step('deploying', ['dune:chz_unfinished', 'dune:chz_pegs'], 'dune:chz_unfinished'),
      step('deploying', ['dune:chz_unfinished', 'dune:chz_strings'], 'dune:chz_unfinished'),
      step('pressing', ['dune:chz_unfinished'], 'dune:chz_unfinished')
    ],
    results: [{ id: 'dune:chz_untuned' }]
  }).id('dune:chz_untuned')
})

ItemEvents.rightClicked('dune:chz_baliset', e => {
  wkdPlay(e.player)
  e.cancel()
})
