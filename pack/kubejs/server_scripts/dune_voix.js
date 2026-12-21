// The Voice (Bene Gesserit): Pufferfish skill "The Voice" -> dune_voix tag.
// The player looks at a target (player or creature, 12 blocks) and speaks the order in chat.
// Voice chat (Simple Voice Chat) is for roleplay; the chat triggers the effect.
const VOIX_PORTEE = 12, VOIX_RECHARGE = 1200 // ticks
const VOIX_ORDRES = [
  { mots: ['arrete', 'stop', 'immobile', 'halte', 'freeze', 'halt'], id: 'stop', fn: (c, t) => {
    t.potionEffects.add('minecraft:slowness', 100, 9, false, false)
    t.potionEffects.add('minecraft:jump_boost', 100, 128, false, false)
    t.potionEffects.add('minecraft:mining_fatigue', 100, 4, false, false)
  } },
  { mots: ['lache', 'jette', 'pose', 'drop', 'release'], id: 'drop', fn: (c, t) => {
    const it = t.mainHandItem
    if (it && !it.isEmpty()) {
      t.block.popItem(it.copy())
      t.mainHandItem = 'minecraft:air'
    }
  } },
  { mots: ['viens', 'approche', 'ici', 'come', 'approach', 'here'], id: 'come', fn: (c, t) => pousse(t, c, 1.2) },
  { mots: ['recule', 'fuis', 'va-t-en', 'arriere', 'back', 'flee', 'retreat', 'away'], id: 'back', fn: (c, t) => pousse(t, c, -1.6) },
  { mots: ['dors', 'sommeil', 'tombe', 'sleep', 'faint'], id: 'sleep', fn: (c, t) => {
    t.potionEffects.add('minecraft:blindness', 120, 0, false, false)
    t.potionEffects.add('minecraft:slowness', 120, 4, false, false)
    t.potionEffects.add('minecraft:nausea', 160, 0, false, false)
  } },
]

function pousse(t, c, force) {
  const dx = c.x - t.x, dz = c.z - t.z, d = Math.max(0.1, Math.sqrt(dx * dx + dz * dz))
  t.setDeltaMovement(new Vec3d(dx / d * force, 0.35, dz / d * force))
  t.hurtMarked = true
}

function normalise(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[!?.,;:]/g, ' ')
}

function cibleVisee(p) {
  const look = p.lookAngle, ex = p.x, ey = p.eyeY, ez = p.z
  let best = null, bestD = 999
  p.level.getEntitiesWithin(p.boundingBox.inflate(VOIX_PORTEE)).forEach(t => {
    if (t == p || !t.living || !t.alive) return
    const vx = t.x - ex, vy = (t.y + t.eyeHeight * 0.6) - ey, vz = t.z - ez
    const d = Math.sqrt(vx * vx + vy * vy + vz * vz)
    if (d > VOIX_PORTEE || d < 0.5) return
    const dot = (vx * look.x() + vy * look.y() + vz * look.z()) / d
    if (dot > 0.96 && d < bestD) { best = t; bestD = d }
  })
  return best
}

PlayerEvents.chat(e => {
  const p = e.player
  if (!p.tags.contains('dune_voix')) return
  const msg = ' ' + normalise(e.message) + ' '
  const ordre = VOIX_ORDRES.find(o => o.mots.some(m => msg.includes(' ' + m + ' ')))
  if (!ordre) return
  const data = p.persistentData, now = p.level.time
  if (now - (data.getLong('voix_t') || 0) < VOIX_RECHARGE) {
    p.tell(TR('voice.not_ready', Math.ceil((VOIX_RECHARGE - (now - data.getLong('voix_t'))) / 20)).color('gray'))
    return
  }
  const t = cibleVisee(p)
  if (!t) return
  data.putLong('voix_t', now)
  p.level.playSound(null, p.x, p.y, p.z, 'minecraft:entity.warden.sonic_charge', 'players', 0.6, 1.6)
  if (t.player && t.tags.contains('dune_voix')) {
    t.tell(TR('voice.resisted_target', p.username).color('gold'))
    p.tell(TR('voice.resists', t.username).color('red'))
    return
  }
  ordre.fn(p, t)
  t.level.spawnParticles('minecraft:enchant', true, t.x, t.y + 1, t.z, 0.4, 0.8, 0.4, 40, 0.5)
  if (t.player) t.tell(TR('voice.command', TR('voice.' + ordre.id)).color('dark_purple'))
  p.tell(TR('voice.cast', TR('voice.' + ordre.id), t.displayName).color('light_purple'))
})
