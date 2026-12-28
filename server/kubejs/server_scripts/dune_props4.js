// The pain box, the Suk medical kit and the wall water-measure.
// Items: startup_scripts/dune_props4.js. Hooks: dune_acts.js (Mohiam), dune_wikipeople_suk.js (the doctor).

ServerEvents.recipes(e => {
  e.shaped('dune:water_measure_wall', ['CGC', 'CWC', 'III'], {
    C: 'minecraft:copper_ingot', G: 'minecraft:glass', W: 'dune:water_gauge', I: 'minecraft:iron_ingot' })
  const coat = { W: 'minecraft:gray_wool', L: 'minecraft:leather' }
  e.shaped('dune:suk_doctor_helmet', ['LWL', 'W W'], coat)
  e.shaped('dune:suk_doctor_chestplate', ['W W', 'WLW', 'WWW'], coat)
  e.shaped('dune:suk_doctor_leggings', ['WLW', 'W W', 'W W'], coat)
  e.shaped('dune:suk_doctor_boots', ['W W', 'L L'], coat)
})

// ---------- the gom jabbar: the hand in the box. Sneak within three seconds, hold for ten. Letting go brings
// the needle: it wounds and never kills. One trial a day; nothing is lost by not starting. ----------
const P4_ARM = 60, P4_HOLD = 200, P4_NEEDLE = 6, P4_STEP = 2
const p4Trials = {}              // player uuid -> { wait, held } (a reload ends the trials in progress)
let p4Ticks = 0

const p4Now = server => Number(server.overworld().time)
const p4Day = server => Math.floor(Number(server.overworld().dayTime()) / 24000) + 1   // 0 = never tried

function p4Box(p) {
  const id = String(p.uuid)
  if (p4Trials[id]) { p.tell(TR('props4.box.busy').color('gray')); return }
  if (p.persistentData.getInt('p4_box_day') === p4Day(p.server)) { p.tell(TR('props4.box.today').color('gray')); return }
  p4Trials[id] = { wait: 0, held: 0 }
  p.tell(TR('props4.box.start', String(P4_ARM / 20)).color('gold'))
}

function p4BoxStep(s, id) {
  const t = p4Trials[id], p = s.players.find(q => String(q.uuid) === id)
  if (!p || !p.isAlive()) { delete p4Trials[id]; return }
  if (t.held === 0 && !p.isCrouching()) {
    t.wait += P4_STEP
    if (t.wait >= P4_ARM) { delete p4Trials[id]; p.tell(TR('props4.box.withdrawn').color('gray')) }
    return
  }
  if (!p.isCrouching()) {
    delete p4Trials[id]
    p.setHealth(Math.max(Math.min(2, p.getHealth()), p.getHealth() - P4_NEEDLE))
    p.tell(TR('props4.box.needle').color('red'))
    soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.player.hurt_sweet_berry_bush', 'player', 1, 0.7)
    return
  }
  if (t.held === 0) p.persistentData.putInt('p4_box_day', p4Day(s))
  t.held += P4_STEP
  if (t.held >= P4_HOLD) {
    delete p4Trials[id]
    s.runCommandSilent(`effect give ${p.username} minecraft:resistance 120 0 true`)
    p.tell(TR('props4.box.passed').color('green'))
    return
  }
  if (t.held % 40 === 0) p.tell(TR('props4.box.pain' + Math.min(3, Math.floor(t.held / 50)), String((P4_HOLD - t.held) / 20)).color('red'))
}

ServerEvents.tick(e => {
  if (++p4Ticks % P4_STEP) return
  Object.keys(p4Trials).forEach(id => p4BoxStep(e.server, id))
})
ItemEvents.rightClicked('dune:pain_box', e => { p4Box(e.player); e.cancel() })

// called by dune_acts.js when a Bene Gesserit speaks to the Reverend Mother: the box is lent once
function p4Mohiam(p) {
  if (p.persistentData.getBoolean('p4_box')) return
  p.persistentData.putBoolean('p4_box', true)
  p.give(Item.of('dune:pain_box'))
  p.tell(TR('props4.box.given').color('light_purple'))
}

// ---------- the medical kit: three doses against wounds and poison, refilled by the Suk doctor ----------
const P4_DOSES = 3, P4_REST = 600, P4_HEAL = 8

function p4Kit(p) {
  const d = p.persistentData, now = p4Now(p.server)
  const left = P4_DOSES - d.getInt('p4_kit_used')
  if (left <= 0) { p.tell(TR('props4.kit.empty').color('red')); return }
  const sick = p.potionEffects.isActive('minecraft:poison') || p.potionEffects.isActive('minecraft:wither')
  if (!sick && p.getHealth() >= p.getMaxHealth()) { p.tell(TR('props4.kit.well', String(left)).color('gray')); return }
  if (Number(d.getDouble('p4_kit_rest')) > now) { p.tell(TR('props4.kit.rest').color('gray')); return }
  d.putDouble('p4_kit_rest', now + P4_REST)
  d.putInt('p4_kit_used', P4_DOSES - left + 1)
  ;['poison', 'wither'].forEach(n => p.server.runCommandSilent(`effect clear ${p.username} minecraft:${n}`))
  p.setHealth(Math.min(p.getMaxHealth(), p.getHealth() + P4_HEAL))
  p.tell(TR('props4.kit.used', String(left - 1)).color('green'))
}
ItemEvents.rightClicked('dune:suk_medical_kit', e => { p4Kit(e.player); e.cancel() })

// called by wkpSukVisit for the doctor's own patient. true: the click was about the kit, no treatment.
function p4SukKit(p) {
  if (String(p.getMainHandItem().id) === 'dune:suk_medical_kit') {
    p.persistentData.putInt('p4_kit_used', 0)
    p.tell(TR('props4.kit.filled').color('green'))
    return true
  }
  if (dvCount(p, 'dune:suk_medical_kit') === 0) p4KitGive(p)
  return false
}
// also called when the doctor is hired
function p4KitGive(p) {
  p.persistentData.putInt('p4_kit_used', 0)
  p.give(Item.of('dune:suk_medical_kit'))
  p.tell(TR('props4.kit.given').color('aqua'))
}

// ---------- the wall panel: the water the player answers for, canals of the water gauge and literjons ----------
function p4Panel(server, p) {
  const mine = wtlLines(server).filter(q => q.owner === String(p.username))
  p.tell(TR('props4.wall.title').color('aqua'))
  if (!mine.length) p.tell(TR('props4.wall.none').color('gray'))
  mine.forEach(q => {
    const m = wtlMem[q.id], at = `${q.x} ${q.z}`
    if (!m || m.status === 'unknown') p.tell(TR('props4.wall.unknown', at).color('gray'))
    else if (m.status === 'held') p.tell(TR('props4.wall.held', at, String(m.inside)).color('green'))
    else p.tell(TR('props4.wall.down', at).color('red'))
  })
  p.tell(TR('props4.wall.jons', String(dvCount(p, 'dune:literjon'))).color('gray'))
}
// sneaking is left alone, so that a block can still be placed against the panel
BlockEvents.rightClicked('dune:water_measure_wall', e => {
  if (String(e.hand) !== 'MAIN_HAND' || e.player.isCrouching()) return
  p4Panel(e.server, e.player)
  e.cancel()
})
