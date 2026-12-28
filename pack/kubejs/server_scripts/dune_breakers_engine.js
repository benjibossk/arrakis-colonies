// priority: 1
// Shield breakers and the enchantments against Dune foes: the settings and the rules. The game side is dune_breakers.js.

// ---------- settings ----------
const BRK = {
  range: 40,         // blocks: how far the launcher locks
  cone: 6,           // degrees around the crosshair
  near: 0.9,         // blocks: a target this close to the line of sight is locked too
  speed: 0.45,       // blocks per tick in flight
  slow: 0.07,        // blocks per tick while it works through a field
  reach: 2.5,        // blocks from the target where the field slows it
  breach: 35,        // ticks spent in the field before it gives way
  escape: 4,         // blocks: farther than this from the rocket, the field is free again
  life: 200,         // ticks, then the rocket is spent
  cooldown: 60,      // ticks between two shots
  cut: 160,          // ticks without a shield (a soldier, a champion, a player); the Warden keeps his own delay
  damage: 2,         // the rocket itself
  knockEvery: 5,     // ticks between two tries of the enemies to knock the rocket down
  knock: 0.05,       // chance of one try, per enemy close by (3 at most)
  knockRange: 3
}
// Enchantments of the game against Dune foes (the Java side is Durete.java in dune-pillards)
const BRK_ENCH = {
  share: 0.5,        // only this part of the enchantment protection counts
  max: 0.35          // and never more than this part of the blow (vanilla: up to 0.80)
}
const BRK_BOSS_HIT = 25   // the most one hit of a player takes from a boss, before armour
const BRK_BOSS_TAGS = ['dune_boss', 'dune_champion', 'dune_battle_boss', 'dune_capitaine']
const BRK_BLADE = 2       // damage the Slow Blade enchantment adds to a blow that goes through a shield

// ---------- rules ----------
const brkDist = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) + (a.z - b.z) * (a.z - b.z))

// The point the player aims at, among the ones in range; -1 when none. look is a unit vector.
function brkAim(eye, look, points) {
  let best = -1, bestOff = 9, i, p, d, along, off
  for (i = 0; i < points.length; i++) {
    p = points[i]
    d = brkDist(eye, p)
    if (d > BRK.range || d < 0.5) continue
    along = (p.x - eye.x) * look.x + (p.y - eye.y) * look.y + (p.z - eye.z) * look.z
    if (along <= 0) continue
    off = Math.acos(Math.min(1, along / d))
    if (off > BRK.cone * Math.PI / 180 && Math.sqrt(Math.max(0, d * d - along * along)) > BRK.near) continue
    if (off < bestOff) { best = i; bestOff = off }
  }
  return best
}

const brkCharge = (x, y, z) => ({ x: x, y: y, z: z, breach: false, age: 0, held: 0 })

// One tick of a rocket toward aim. 'fly', 'enter' (the field takes hold), 'breach', 'escape', 'hit' or 'spent'.
function brkStep(c, aim) {
  if (++c.age > BRK.life) return 'spent'
  let d = brkDist(c, aim), said = c.breach ? 'breach' : 'fly'
  if (c.breach && d > BRK.escape) { c.breach = false; c.held = 0; said = 'escape' }
  else if (!c.breach && d <= BRK.reach + 0.001) { c.breach = true; said = 'enter' }
  let step = c.breach ? Math.min(BRK.slow, d) : Math.min(BRK.speed, d - BRK.reach)
  if (d > 0.001 && step > 0) {
    c.x += (aim.x - c.x) / d * step
    c.y += (aim.y - c.y) / d * step
    c.z += (aim.z - c.z) / d * step
  }
  if (c.breach && ++c.held >= BRK.breach) return 'hit'
  return said
}

const brkKnock = (enemies, roll) => roll < BRK.knock * Math.min(3, enemies)

// What is left of the enchantment reduction against a Dune foe. damage: the blow before it, reduction: vanilla's
const brkEnchantCut = (damage, reduction) => Math.min(reduction * BRK_ENCH.share, damage * BRK_ENCH.max)

// The vanilla formulas, for the tables of the test
function brkArmor(damage, armor, tough) {
  let eff = Math.min(20, Math.max(armor * 0.2, armor - damage / (2 + tough / 4)))
  return damage * (1 - eff / 25)
}
const brkProtection = (damage, points) => damage * Math.min(20, points) / 25

const brkBossCap = (damage, tags) => BRK_BOSS_TAGS.some(t => tags.indexOf(t) >= 0) ? Math.min(damage, BRK_BOSS_HIT) : damage
