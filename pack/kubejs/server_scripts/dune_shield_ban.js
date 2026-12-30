// Under the God Emperor personal shields are forbidden (wiki, page Leto Atreides II: he said that lasgun fire makes them
// explode, in truth his sandworm body cannot bear a Holtzman field). A Fish Speaker who sees one lit gives a warning
// first. Whoever keeps it lit in front of her is noted: the suspicion of the quota goes up a little, once a day for the
// whole group and never as far as the hunt. The shield itself is never taken, and nothing changes in the other eras.
const SHB = { sight: 14, calm: 300, day: 24000 }   // blocks; ticks to put it out; one warning and one note a day

// warned, noted: hours of the last ones (0: never). An hour that is still to come belongs to a world set back.
function shbStep(now, warned, noted, watch, mission) {
  const today = t => t > 0 && now >= t && now - t < SHB.day
  if (!today(warned)) return 'warn'
  if (mission || now - warned < SHB.calm || today(noted) || watch >= QUOTA.hunted - 1) return ''
  return 'note'
}
function shbSpeaker(p) {
  let found = null
  p.level.getEntitiesWithin(p.boundingBox.inflate(SHB.sight)).forEach(en => {
    if (found || String(en.type) != 'dune_creatures:atreides_trooper' || !en.alive) return
    const name = en.getCustomName()
    if (name != null && /^dune:errants\/fish(speaker|commander)$/.test(String(name.getStyle().getInsertion() || ''))) found = en
  })
  return found
}
function shbLook(s, p) {
  if (p.isCreative() || p.isSpectator() || !BOUCLIER.isOn(p) || !shbSpeaker(p)) return
  const now = Number(s.overworld().time), q = quotaLoad(s)
  const step = shbStep(now, Number(p.persistentData.shbWarned || 0), Number(q.shield || 0), q.watch, !!opsLoad(s).run)
  if (!step) return
  const say = key => dvTellraw(s, p, [Object.assign(TO('errant.fishspeaker'), { color: 'gold' }), ': ', Object.assign(TO('shield_ban.' + key), { color: 'white' })])
  if (step == 'warn') {
    p.persistentData.shbWarned = now
    say('warn')
    dvTellraw(s, p, [{ translate: 'dune.shield_ban.key', color: 'gray', with: [{ keybind: 'key.dune_pillards.shield' }] }])
    return
  }
  q.shield = now
  quotaMove(q, 1)
  quotaSave(s, q)
  say('note')
  s.tell(TR('shield_ban.noted', p.username, String(q.watch), String(QUOTA.most)).color('red'))
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 100 != 71 || s.players.size() == 0 || !quotaIn(quotaEra(s))) return
  s.players.forEach(p => shbLook(s, p))
})
