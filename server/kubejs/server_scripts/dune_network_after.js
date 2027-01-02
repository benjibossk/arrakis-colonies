// What the network of Kynes sets off (Addition 5): the two envoys after the group's choice, the men who hold some
// stations, and what the keepers need. Rules at the end of dune_network_engine.js, the stations in dune_network.js.
// In the saved state of the network: after { station, state, gift }, supplied, and on a station band and freed.

const netBandOut = (s, id) => {
  s.getLevel('dune:arrakis').getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.contains('net_band') == true && (id === undefined || tags.contains('net_s' + id) == true)) en.discard()
  })
}
function netEnvoysOut(s, who) {
  s.getLevel('dune:arrakis').getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.contains('net_envoy') == true && (!who || tags.contains('net_' + who) == true)) en.discard()
  })
}
function netAfterClear(s) { netBandOut(s); netEnvoysOut(s) }
function netAfter(st) {
  if (!st.after && st.choice) {
    let id = netThird(st)
    if (id) st.after = { station: id, state: 'open', gift: false }
  }
  return st.after || null
}
// told by netChoose
function netAfterStart(s, p, st, id) {
  st.after = { station: id, state: 'open', gift: false }
  addReps(p, NET_SEEN[st.choice].choice, 'net')   // dune_factions.js
}
function netAfterCard(p, st) {
  let a = netAfter(st)
  if (a && a.state == 'open') p.tell(TR('net.envoy.wait.' + NET_ANGRY[st.choice], String(a.station)).color('light_purple'))
}

// ---------- the envoys ----------
function netEnvoySummon(s, rec, who) {
  let at = NET_ENVOY_AT[who], x = rec.yard[0] + at[0], z = rec.yard[2] + at[1]
  let y = wormSand(s.getLevel('dune:arrakis'), x, z)
  if (y === undefined || y === null) y = rec.yard[1]
  opsCmd(s, 'dune:arrakis', `summon villager ${x + 0.5} ${y} ${z + 0.5} {NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,Offers:{Recipes:[]},CustomNameVisible:1b,CustomName:'{"translate":"dune.net.envoy.${who}","insertion":"dune:${NET_ENVOY_LOOK[who]}"}',Tags:["net_envoy","net_${who}"]}`)
}
// both of them stand at the station of the choice until it is settled; the pleased one until his gift is taken
function netEnvoys(s, st) {
  let a = netAfter(st)
  if (!a) return
  let rec = st.stations[a.station]
  if (!rec || !rec.yard) return
  let want = []
  if (a.state == 'open') want.push(NET_ANGRY[st.choice])
  if (!a.gift) want.push(NET_PLEASED[st.choice])
  let seen = {}
  s.getLevel('dune:arrakis').getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.contains('net_envoy') != true) return
    let who = tags.contains('net_naib') == true ? 'naib' : 'factor'
    if (want.indexOf(who) < 0 || seen[who]) en.discard()
    else seen[who] = true
  })
  want.forEach(who => { if (!seen[who] && opsLoaded(s, { dim: 'dune:arrakis', x: rec.yard[0], z: rec.yard[2] })) netEnvoySummon(s, rec, who) })
}
function netEnvoyNear(s, p, st, who) {
  let a = netAfter(st), rec = a ? st.stations[a.station] : null
  if (!rec || !rec.yard || !netInArrakis(p)) return null
  let at = NET_ENVOY_AT[who]
  return netFar(p, rec.yard[0] + at[0], rec.yard[2] + at[1]) <= NET_REACH ? rec : null
}
function netEnvoyTalk(s, p, who) {
  let st = netLoad(s), a = netAfter(st)
  if (!st.open) return netNo(p, 'closed')
  if (!netEnvoyNear(s, p, st, who)) return netNo(p, 'far')
  if (who == NET_PLEASED[st.choice]) {
    p.tell(TR('net.envoy.glad.' + who).color('yellow'))
    if (a.gift) return
    a.gift = true
    NET_GIFT[who].forEach(g => dvGive(s, p, g[0], g[1], 'network_after'))
    netSave(s, st)
    netEnvoysOut(s, who)
    return
  }
  if (a.state != 'open') return
  let ask = NET_ASK[st.choice]
  p.tell(TR('net.envoy.ask.' + who).color('yellow'))
  dvTellraw(s, p, [dvButton('net.envoy.pay.' + st.choice, 'green', '/dune_network answer pay', String(ask.pay[1])), '  ',
    dvButton('net.envoy.give.' + st.choice, 'aqua', '/dune_network answer give', String(ask.give[1])), '  ',
    dvButton('net.envoy.refuse', 'red', '/dune_network answer refuse')])
}
// A station stopped, as by the war: the yard is taken back and a new fault is drawn
function netStop(s, st, id) {
  netStrike(s, st, id)
  delete st.done[id]
  st.stations[id].seed += 1000
  delete st.stations[id].cutter
}
function netAnswer(s, p, how) {
  let st = netLoad(s), a = netAfter(st)
  if (!st.open) return netNo(p, 'closed')
  if (!a || a.state != 'open') return netNo(p, 'settled')
  let who = NET_ANGRY[st.choice]
  if (!netEnvoyNear(s, p, st, who)) return netNo(p, 'far')
  if (how != 'refuse') {
    let ask = NET_ASK[st.choice][how]
    if (dvCount(p, ask[0]) < ask[1]) return netNo(p, 'short')
    ledTakes(p, ask[0], ask[1], 'network_after')
    s.runCommandSilent(`clear ${p.username} ${ask[0]} ${ask[1]}`)
    a.state = 'done'
  } else a.state = st.choice == 'green' ? 'raid' : 'done'
  addReps(p, NET_SEEN[st.choice][how], 'net')
  s.tell(TR('net.envoy.answer.' + st.choice + '.' + (how == 'refuse' ? 'no' : 'yes'), String(p.username), String(a.station)).color(how == 'refuse' ? 'red' : 'green'))
  netEnvoysOut(s, who)
  if (how == 'refuse' && st.choice == 'spice' && st.done[a.station]) netStop(s, st, a.station)
  netSave(s, st)
}

// ---------- the men who hold a station ----------
function netBandIn(s, st, id, kind) {
  let rec = st.stations[id]
  netBandOut(s, id)
  for (let n = 0; n < NET_BAND[kind]; n++) {
    let x = rec.yard[0] + (n % 2 ? 6 : -6), z = rec.yard[2] + 3 + n
    let y = wormSand(s.getLevel('dune:arrakis'), x, z)
    if (y === undefined || y === null) y = rec.yard[1]
    let raid = kind == 'raid'
    netMan(s, x + 0.5, y, z + 0.5, 'dune.net.band.' + kind, raid ? 'harkonnen/knight' : 'contrebande/knight', raid ? 'harkonnen' : 'contrebande', ['net_band', 'net_s' + id, NET_SESSION])
  }
  rec.band = { kind: kind, session: NET_SESSION, seen: false }
}
// asked by netTrial: true when somebody still holds the station, who then stands up
function netHeld(s, p, st, id) {
  let rec = st.stations[id]
  if (NET_HELD.indexOf(id) < 0 || rec.freed) return false
  if (!rec.band || rec.band.session != NET_SESSION) { netBandIn(s, st, id, 'held'); netSave(s, st) }
  p.tell(TR('net.held.' + id).color('red'))
  dvTellraw(s, p, [dvButton('net.held.toll', 'gold', `/dune_network toll ${id}`, String(NET_TOLL))])
  return true
}
function netToll(s, p, id) {
  let st = netLoad(s), rec = st.stations[id]
  if (!st.open) return netNo(p, 'closed')
  if (!rec || !rec.yard || rec.freed || NET_HELD.indexOf(id) < 0 || st.done[id]) return netNo(p, 'settled')
  if (!netInArrakis(p) || netFar(p, rec.yard[0], rec.yard[2]) > 16) return netNo(p, 'far')
  if (dvCount(p, 'dune:solari') < NET_TOLL) return netNo(p, 'money')
  ledTakes(p, 'dune:solari', NET_TOLL, 'network_after')
  s.runCommandSilent(`clear ${p.username} dune:solari ${NET_TOLL}`)
  delete rec.band
  rec.freed = true
  netBandOut(s, id)
  netSave(s, st)
  p.tell(TR('net.held.gone').color('green'))
}
// Once a second, for the stations with a band only, and only with its yard loaded and somebody there
function netBands(s, st, here) {
  let changed = false
  let a = netAfter(st)
  if (a && a.state == 'raid') {
    let rec = st.stations[a.station]
    if (rec && rec.yard && (!rec.band || rec.band.session != NET_SESSION) && here.some(p => netFar(p, rec.yard[0], rec.yard[2]) <= 40)) {
      netBandIn(s, st, a.station, 'raid')
      s.tell(TR('net.raid.come', String(a.station)).color('red'))
      return true
    }
  }
  Object.keys(st.stations).forEach(id => {
    let rec = st.stations[id]
    if (!rec.band) return
    // the yard was taken back (war, or the Fremen): nothing left to hold
    if (!rec.yard) { delete rec.band; netBandOut(s, id); changed = true; return }
    if (rec.band.session != NET_SESSION) { delete rec.band; netBandOut(s, id); changed = true; return }
    if (!opsLoaded(s, { dim: 'dune:arrakis', x: rec.yard[0], z: rec.yard[2] }) || !here.some(p => netFar(p, rec.yard[0], rec.yard[2]) <= NET_NEAR)) return
    let left = 0
    s.getLevel('dune:arrakis').getEntities().forEach(en => {
      let tags = en.getTags()
      if (tags.contains('net_band') == true && tags.contains('net_s' + id) == true && tags.contains(NET_SESSION) == true && en.isAlive()) left++
    })
    if (left > 0) {
      if (!rec.band.seen) { rec.band.seen = true; changed = true }
      return
    }
    // never seen standing (peaceful, or the summon failed): they will stand up again
    if (rec.band.seen) {
      if (rec.band.kind == 'held') { rec.freed = true; s.tell(TR('net.held.beaten', String(id)).color('gold')) }
      else { a.state = 'done'; s.tell(TR('net.raid.beaten', String(id)).color('gold')) }
    }
    delete rec.band
    changed = true
  })
  return changed
}

// ---------- what the keepers need ----------
function netKeeperMore(s, p, st, id) {
  if ((st.supplied || {})[id]) { p.tell(TR('net.since.' + id).color('gray')); return }
  let need = NET_SUPPLY[id]
  p.tell(TR('net.need.' + id, String(need[1])).color('yellow'))
  dvTellraw(s, p, [dvButton('net.need.hand', 'green', `/dune_network supply ${id}`)])
}
function netSupply(s, p, id) {
  let st = netLoad(s), rec = st.stations[id]
  if (!st.open) return netNo(p, 'closed')
  if (!st.done[id] || !rec || !rec.yard) return netNo(p, 'silent')
  if (!netInArrakis(p) || netFar(p, rec.yard[0] + NET_KEEPER_AT[0], rec.yard[2] + NET_KEEPER_AT[1]) > NET_REACH) return netNo(p, 'far')
  st.supplied = st.supplied || {}
  if (st.supplied[id]) return netNo(p, 'settled')
  let need = NET_SUPPLY[id]
  if (dvCount(p, need[0]) < need[1]) return netNo(p, 'short')
  ledTakes(p, need[0], need[1], 'network_after')
  s.runCommandSilent(`clear ${p.username} ${need[0]} ${need[1]}`)
  st.supplied[id] = true
  dvGive(s, p, 'dune:solari', 16, 'network_after')
  addRep(p, 2, 'net', 'fremen')
  p.tell(TR('net.since.' + id).color('gold'))
  if (netAllSupplied(st.supplied)) s.tell(TR('net.need.all').color('aqua'))
  netSave(s, st)
}
// In the years after (era 5), the log of a station which works keeps the names
function netRecord(p, st, id, era) {
  if (era < 5 || !st.done[id]) return
  p.tell(TR('net.record.done', String(id), String(st.done[id])).color('gray'))
  if (st.choice) p.tell(TR('net.record.' + st.choice).color('gray'))
}

ServerEvents.tick(e => {
  let s = e.server
  if (s.tickCount % 20 != 17) return
  let peek = netPeek(s)
  if (!peek.open) return
  let here = []
  s.players.forEach(p => { if (netInArrakis(p) && !p.isSpectator()) here.push(p) })
  if (!here.length) return
  let st = netLoad(s), changed = netBands(s, st, here)
  if (s.tickCount % 200 == 17 && st.choice) {
    let a = netAfter(st), rec = a ? st.stations[a.station] : null
    if (rec && rec.yard && here.some(p => netFar(p, rec.yard[0], rec.yard[2]) <= NET_NEAR)) netEnvoys(s, st)
  }
  if (changed) netSave(s, st)
})

ItemEvents.entityInteracted(e => {
  if (String(e.hand) != 'MAIN_HAND') return
  let tags = e.target.getTags()
  if (tags.contains('net_envoy') != true) return
  netEnvoyTalk(e.player.server, e.player, tags.contains('net_naib') == true ? 'naib' : 'factor')
  e.cancel()
})
