// Easter egg: Stilgar sees the prophecy in everything. Craft, kill, drop or pick up something next to him and he
// shouts "Lisan al-Gaib!". Deny it, or just say the name in the chat, and he is even more certain.
// Everyone around hears him (dune_npc_voice.js plays a line for one player only, and not twice in 30 seconds).
const LISAN_NEAR = 10      // blocks between the player and the naib
const LISAN_HEARD = 32     // blocks around Stilgar where the shout is heard and read
const LISAN_WRITTEN = 5    // one shout in five is "As it was written!"
const lisanState = { until: 0, count: 0, last: 0 }   // one Stilgar, one shout at a time
const lisanFar = {}        // player uuid -> tick before which Stilgar is not looked for again

function lisanShout(p, written) {
  if (!p || !p.isPlayer() || p.isSpectator() || String(p.level.dimension) !== 'dune:arrakis') return
  const server = p.server, now = server.getTickCount(), uuid = String(p.uuid)
  if (now < lisanState.until || now < (lisanFar[uuid] || 0)) return
  const npc = p.level.getEntities().find(en => en.tags.contains('dune_npc_fremen_naib') && en.distanceToSqr(p) < LISAN_NEAR * LISAN_NEAR)
  if (!npc) {
    lisanFar[uuid] = now + 40   // a farm that fills a chest must not search the world at every item
    return
  }
  lisanState.count++
  let n = 4
  if (!written && lisanState.count % LISAN_WRITTEN) {
    // never the same shout twice in a row
    n = 1 + Math.floor(Math.random() * 3)
    if (n === lisanState.last) n = n % 3 + 1
  }
  lisanState.last = n
  const id = `en_us.fremen_naib.sietch.lisan_${n}`   // the name is the same in every language
  lisanState.until = now + (VOICE_READY[id] || 60) + 10
  const at = `${npc.x} ${npc.y + 1.6} ${npc.z}`
  if (VOICE_READY[id])
    server.runCommandSilent(`execute in dune:arrakis positioned ${at} run playsound dune_voice:${id} voice @a[distance=..${LISAN_HEARD}] ${at} 2 1`)
  // above the hotbar, not in the chat: he can do this all day
  p.level.players.forEach(o => {
    if (o.distanceToSqr(npc) < LISAN_HEARD * LISAN_HEARD)
      o.setStatusMessage((vilSpeaker(p, 'fremen_naib', npc) || Text.translate('entity.dune.npc_fremen_naib')).color('gold').append(Text.of(': ').color('gold')).append(TR(`sietch.lisan_${n}`).color('yellow')))
  })
}

ItemEvents.crafted(e => lisanShout(e.player, false))
ItemEvents.dropped(e => lisanShout(e.player, false))
ItemEvents.pickedUp(e => lisanShout(e.player, false))
EntityEvents.death(e => { if (e.source.player) lisanShout(e.source.player, false) })
PlayerEvents.chat(e => { if (/lisan|gaib|mahdi|messiah|messie/i.test(String(e.message))) lisanShout(e.player, true) })
