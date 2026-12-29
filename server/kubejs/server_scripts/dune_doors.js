// Guards of camps, forts and domes leave the walls and doors of their own place alone.
// They are MineColonies camp raiders, and those break in two ways: a goal that smashes doors, and a pathfinder
// that digs through any block once its owner is stuck. Both are taken away when the guard enters the world.
// The raids on a colony use other types (minecolonies:barbarian ...): they still break in, as MineColonies intends.
const DOR_TYPES = ['campbarbarian', 'camparcherbarbarian', 'campchiefbarbarian', 'camppirate', 'camparcherpirate', 'campchiefpirate',
  'campmummy', 'camparchermummy', 'camppharao', 'campamazon', 'campamazonspearman', 'campamazonchief',
  'campshieldmaiden', 'campnorsemenarcher', 'campnorsemenchief']
const $DorBreak = Java.loadClass('net.minecraft.world.entity.ai.goal.BreakDoorGoal')
const $DorStuck = Java.loadClass('com.minecolonies.core.entity.pathfinding.navigation.PathingStuckHandler')
let dorWarned = false

function dorTame(en) {
  try {
    en.goalSelector.removeAllGoals(g => g instanceof $DorBreak)
    en.getNavigation().setStuckHandler($DorStuck.createStuckHandler())
  } catch (err) {
    if (!dorWarned) console.warn('[doors] a camp guard can still break doors: ' + err)
    dorWarned = true
  }
}
DOR_TYPES.forEach(type => { EntityEvents.spawned('minecolonies:' + type, e => dorTame(e.entity)) })
