// The kulon: the desert ass of the smugglers, a pack beast that drinks. Its own animal (dune_creatures:kulon, a donkey
// underneath: the ones bought as donkeys are swapped by the mod, which keeps their tags), with a chest: lead it on a rope like any caravan, it does not call the worm as a machine does. Once a day it needs a
// literjon, or it drags its feet. A green baradye mark calls your beasts. persistentData 'wkp_kulons' { uuid: [ids] }
const WKP_KULON = { open: true, price: 150, max: 4, thirst: 24000, rally: 64 }

function wkpKulonBuy(s, p) {
  if (!['smuggler_boss', 'smuggler_contact'].some(w => smugNear(p, w)) || getRep(p, 'smugglers') < 0) { p.tell(TR('wkp.kulon.far').color('red')); return }
  const all = wkpJson(s, 'wkp_kulons'), id = String(p.uuid), mine = all[id] || []
  if (mine.length >= WKP_KULON.max) { p.tell(TR('wkp.kulon.full', String(WKP_KULON.max)).color('gray')); return }
  if (dvCount(p, 'dune:solari') < WKP_KULON.price) { p.tell(TR('wkp.kulon.poor', String(WKP_KULON.price)).color('red')); return }
  dvTake(p, 'dune:solari', WKP_KULON.price, 'wikipeople_kulon')
  const n = wkpNow(s) + '_' + Math.floor(Math.random() * 1e6)
  mine.push(n)
  all[id] = mine
  wkpKeep(s, 'wkp_kulons', all)
  s.runCommandSilent(`execute in ${p.level.dimension} run summon dune_creatures:kulon ${p.x} ${p.y} ${p.z} {Tame:1b,ChestedHorse:1b,PersistenceRequired:1b,` +
    `CustomName:'${JSON.stringify(TO('wkp.kulon.name'))}',Tags:["dune_wkp_kulon","wkp_${id}","wkpk${n}"]}`)
  p.give('minecraft:lead')
  p.tell(TR('wkp.kulon.bought').color('green'))
  if (typeof duneQuestMark == 'function') duneQuestMark(s, p, 'kulon')   // dune_quest_marks.js
}

const wkpThirsty = (s, en) => wkpNow(s) - Number(en.persistentData.getDouble('wkp_drank')) > WKP_KULON.thirst

function wkpKulonTick(s) {
  const level = s.getLevel('dune:arrakis')
  level.getEntities().forEach(en => {
    if (!en.tags.contains('dune_wkp_kulon')) return
    if (!en.persistentData.getDouble('wkp_drank')) { en.persistentData.putDouble('wkp_drank', wkpNow(s)); return }
    if (!wkpThirsty(s, en)) return
    en.potionEffects.add('minecraft:slowness', 300, 3)
    if (en.persistentData.getBoolean('wkp_told')) return
    s.players.forEach(p => {
      if (!en.tags.contains('wkp_' + p.uuid)) return
      en.persistentData.putBoolean('wkp_told', true)
      p.tell(TR('wkp.kulon.thirsty').color('yellow'))
    })
  })
}

function wkpKulonRally(level, m) {
  level.getEntities().forEach(en => {
    if (!en.tags.contains('dune_wkp_kulon') || !en.tags.contains('wkp_' + m.by) || en.isLeashed() || wkpThirsty(level.server, en)) return
    if (Math.hypot(en.x - m.x, en.z - m.z) <= WKP_KULON.rally) en.getNavigation().moveTo(m.x + 0.5, m.y, m.z + 0.5, 1.2)
  })
}

ItemEvents.entityInteracted(e => {
  const p = e.player, t = e.target
  if (!p || !e.server) return
  const hand = String(e.hand)
  if (t.tags.contains('dune_wkp_kulon')) {
    if (String(p.getItemInHand(e.hand).id) !== 'dune:literjon') return
    if (hand === 'MAIN_HAND' || hand === 'OFF_HAND') {
      p.getItemInHand(e.hand).shrink(1)
      t.persistentData.putDouble('wkp_drank', wkpNow(e.server))
      t.persistentData.putBoolean('wkp_told', false)
      e.server.runCommandSilent(`effect clear ${t.uuid} minecraft:slowness`)
      p.tell(TR('wkp.kulon.drank').color('aqua'))
    }
    e.cancel()
    return
  }
  // the smugglers have beasts to sell: said once a day, their other talk goes on
  if (!WKP_KULON.open || hand !== 'MAIN_HAND' || String(t.type) !== 'easy_npc:humanoid') return
  if (!['smuggler_boss', 'smuggler_contact'].some(w => t.tags.contains('dune_npc_' + w)) || getRep(p, 'smugglers') < 0) return
  const day = Math.floor(wkpNow(e.server) / 24000) + 1
  if (p.persistentData.getInt('wkp_kulon_told') === day) return
  p.persistentData.putInt('wkp_kulon_told', day)
  dvTellraw(e.server, p, [dvButton('wkp.kulon.offer', 'gold', '/dune_kulon buy', String(WKP_KULON.price))])
})

EntityEvents.death(e => {
  const en = e.entity
  if (!en.tags.contains('dune_wkp_kulon')) return
  const all = wkpJson(en.server, 'wkp_kulons')
  Object.keys(all).forEach(id => { all[id] = all[id].filter(n => !en.tags.contains('wkpk' + n)) })
  wkpKeep(en.server, 'wkp_kulons', all)
})
ServerEvents.tick(e => { if (e.server.tickCount % 200 == 90) wkpKulonTick(e.server) })
ServerEvents.commandRegistry(e => {
  const C = e.commands
  e.register(C.literal('dune_kulon').then(C.literal('buy').executes(c => {
    if (!WKP_KULON.open) return 0
    const p = c.source.player, s = c.source.server
    s.scheduleInTicks(1, () => wkpKulonBuy(s, p))
    return 1
  })))
})
