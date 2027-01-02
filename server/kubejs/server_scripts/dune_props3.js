// The arbiter's medallion, the court dagger, the bodkin and the armsmaster of the two cities.
// Items: startup_scripts/dune_props3.js; dress of the armsmaster: dune_armures.js and tools/pnj_dune.py.

ServerEvents.recipes(e => {
  e.shapeless('dune:bodkin', ['minecraft:iron_ingot', 'minecraft:leather'])
})

// ---------- the medallion: given to one who judges, worn in the Curios necklace slot (never on the head:
// the stillsuit hood stays on). Without that slot it is simply carried. ----------
function p3Necklace(p) {
  try {
    let inv = Java.loadClass('top.theillusivec4.curios.api.CuriosApi').getCuriosInventory(p).orElse(null)
    let h = inv == null ? null : inv.getStacksHandler('necklace').orElse(null)
    return h == null || h.getSlots() < 1 ? null : h.getStacks()
  } catch (err) {
    console.warn('[dune] necklace slot: ' + err)
    return null
  }
}
ItemEvents.rightClicked('dune:arbiter_medallion', e => {
  const p = e.player
  const slot = p3Necklace(p)
  if (slot == null) p.tell(TR('props3.medal.held').color('gray'))
  else if (slot.getStackInSlot(0).isEmpty()) {
    slot.setStackInSlot(0, Item.of('dune:arbiter_medallion'))
    e.item.count--
    p.tell(TR('props3.medal.worn').color('gold'))
  } else p.tell(TR('props3.medal.taken').color('gray'))
  e.cancel()
})

// called by arbGo (dune_arbiter.js) when a case is opened: once per player
function arbBadge(p) {
  if (p.persistentData.getBoolean('p3_medal')) return
  p.persistentData.putBoolean('p3_medal', true)
  p.give(Item.of('dune:arbiter_medallion'))
  p.tell(TR('props3.medal.given').color('gold'))
}
// called by arbVerdict when the ruling of the judge is right: the third one is rewarded, once
function arbHonour(p) {
  const n = p.persistentData.getInt('p3_right') + 1
  p.persistentData.putInt('p3_right', n)
  if (n != 3) return
  p.give(Item.of('dune:emperors_blade'))
  p.tell(TR('props3.honour').color('light_purple'))
}

// ---------- the armsmaster: beside the officer of Arrakeen and of Carthag, one lesson a day ----------
const P3_MASTERS = [
  { who: 'armsmaster', side: 'atreides', foe: 'harkonnen', officer: 'atreides_officer', outfit: 'swordmaster' },
  { who: 'armsmaster_hk', side: 'harkonnen', foe: 'atreides', officer: 'harkonnen_officer', outfit: 'swordmaster_hk' }
]
const P3 = { lessons: 5, base: 60, perGuard: 20, tips: 4 }
const P3_SPOTS = [[3, 0], [-3, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [3, 1], [-3, -1], [1, 3], [-1, -3]]

// a free place with ground under it, next to the officer
function p3Spot(level, en) {
  const x = Math.floor(en.x), y = Math.floor(en.y), z = Math.floor(en.z)
  const free = (a, b, c) => String(level.getBlock(a, b, c).id) == 'minecraft:air'
  const s = P3_SPOTS.find(o => free(x + o[0], y, z + o[1]) && free(x + o[0], y + 1, z + o[1]) && !free(x + o[0], y - 1, z + o[1]))
  return s ? [x + s[0] + 0.5, y, z + s[1] + 0.5] : null
}
function p3Staff(server, p) {
  const all = []
  p.level.getEntities().forEach(en => all.push(en))
  P3_MASTERS.forEach(m => {
    let officer = all.find(en => en.tags.contains('dune_npc_' + m.officer) && !en.tags.contains('dune_has_armsmaster'))
    if (!officer) return
    if (all.some(en => en.tags.contains('dune_npc_' + m.who) && en.distanceToSqr(officer) < 48 * 48)) return
    let at = p3Spot(p.level, officer)
    if (!at) return
    server.runCommandSilent(`execute in ${p.level.dimension} run easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${m.who}.npc.snbt ${at[0]} ${at[1]} ${at[2]}`)
    officer.addTag('dune_has_armsmaster')
  })
}
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 200 != 77) return
  s.players.forEach(p => p3Staff(s, p))
})

function p3Lesson(p, m) {
  const s = p.server
  const blade = typeof hlmTalk == 'function' && hlmTalk(p, m.who)   // dune_hlm.js: a blade in hand is looked at first
  if (String(getFaction(p)) == m.foe || getRep(p, m.side) < 0) { if (!blade) sietchSays(p, m.who, TR('props3.arms.refuse')); return }
  const day = Math.floor(Number(s.overworld().dayTime()) / 24000) + 1
  if (p.persistentData.getInt('p3_day') == day) { if (!blade) sietchSays(p, m.who, TR('props3.arms.tomorrow')); return }
  p.persistentData.putInt('p3_day', day)
  const n = p.persistentData.getInt('p3_lessons') + 1
  p.persistentData.putInt('p3_lessons', n)
  // the more guards learnt on the ladder of blades (/dune_blade), the longer the lesson holds
  let guards = 0, open = false
  if (typeof bladeLoad == 'function') {
    open = !!bladeLoad(s).open
    if (open) guards = BLADE_ORDER.filter(g => !!bladeOf(s, p).guards[g]).length
  }
  const ticks = (P3.base + P3.perGuard * guards) * 20
  p.potionEffects.add('minecraft:strength', ticks, 0)
  p.potionEffects.add('minecraft:speed', ticks, 0)
  sietchSays(p, m.who, TR('props3.arms.tip' + ((n - 1) % P3.tips + 1)))
  if (open && !guards) {
    sietchSays(p, m.who, TR('props3.arms.ladder'))
    dvPick(s, p, [['csl.do.blade', '/dune_blade']], 'gold')
  }
  if (n < P3.lessons) p.tell(TR('props3.arms.count', String(n), String(P3.lessons)).color('gray'))
  if (n >= P3.lessons && !p.persistentData.getBoolean('p3_dress')) {
    p.persistentData.putBoolean('p3_dress', true)
    ;['helmet', 'chestplate', 'leggings', 'boots'].forEach(q => p.give(Item.of('dune:' + m.outfit + '_' + q)))
    sietchSays(p, m.who, TR('props3.arms.gift'))
  }
}
ItemEvents.entityInteracted(e => {
  if (String(e.hand) != 'MAIN_HAND') return
  const m = P3_MASTERS.find(x => !!e.target.tags.contains('dune_npc_' + x.who))
  if (!m) return
  p3Lesson(e.entity, m)
  e.cancel()
})
