// Written battle plans, the rules only (tools/test_plan_orders.js). The game side is dune_plan_orders.js.
// A plan: three groups, each with up to three steps { when, order, where }. A group does its steps in order; a step
// waits for its own trigger. Places are relative (left, centre, right, rear), so one plan serves any ground.
const PORD_GROUPS = 3, PORD_STEPS = 3
const PORD_WHEN = ['start', 'signal', 'gun', 'post']
const PORD_ORDERS = ['hold', 'attack', 'follow']
const PORD_WHERE = ['left', 'centre', 'right', 'rear']
const PORD_LIMIT = 300                      // seconds of an exercise
// Eight situations. spots: [place, 'gun'|'post', enemies]; waves: [second after the launch, place they come from, enemies]
const PORD_DRILLS = [
  { spots: [['centre', 'post', 3]], waves: [] },
  { spots: [['left', 'gun', 2], ['centre', 'post', 3]], waves: [] },
  { spots: [['right', 'gun', 2], ['left', 'post', 3]], waves: [] },
  { spots: [['left', 'gun', 2], ['right', 'gun', 2], ['centre', 'post', 4]], waves: [] },
  { spots: [['left', 'post', 3], ['right', 'post', 3], ['centre', 'gun', 2]], waves: [] },
  { spots: [['centre', 'gun', 2], ['left', 'post', 2]], waves: [[40, 'right', 4]] },
  { spots: [['centre', 'post', 4], ['right', 'gun', 2]], waves: [[30, 'left', 3]] },
  { spots: [['left', 'gun', 2], ['right', 'gun', 2], ['centre', 'post', 4]], waves: [[30, 'left', 3], [75, 'right', 3]] }
]

const pordNew = () => ({ groups: [[], [], []] })
const pordEmpty = plan => plan.groups.every(g => g.length == 0)
// '' | 'bad' | 'full'
function pordAdd(plan, g, when, order, where) {
  if (g < 0 || g >= PORD_GROUPS || PORD_WHEN.indexOf(when) < 0 || PORD_ORDERS.indexOf(order) < 0 || PORD_WHERE.indexOf(where) < 0) return 'bad'
  if (plan.groups[g].length >= PORD_STEPS) return 'full'
  plan.groups[g].push({ when: when, order: order, where: where })
  return ''
}
function pordDrop(plan, g) {
  if (g >= 0 && g < PORD_GROUPS) plan.groups[g].pop()
}
// What was saved, whatever it holds, made a plan again: a step that says nothing known is left out
function pordRead(raw) {
  const plan = pordNew()
  if (!raw || !raw.groups) return plan
  for (let g = 0; g < PORD_GROUPS; g++) (raw.groups[g] || []).forEach(x => { if (x) pordAdd(plan, g, x.when, x.order, x.where) })
  return plan
}
const pordRun = () => ({ at: [0, 0, 0], heard: [false, false, false], gun: false, post: false })
const pordNext = (plan, run, g) => plan.groups[g][run.at[g]] || null
// A signal is heard by the groups that wait for one now, and by nobody else. Returns how many heard it.
function pordSignal(plan, run) {
  let n = 0
  for (let g = 0; g < PORD_GROUPS; g++) {
    let step = pordNext(plan, run, g)
    if (step && step.when == 'signal') { run.heard[g] = true; n++ }
  }
  return n
}
// One second: what happened on the ground { gun, post } stays true. At most one step of each group.
// Returns [[group, step], ...].
function pordStep(plan, run, facts) {
  run.gun = run.gun || !!facts.gun
  run.post = run.post || !!facts.post
  const fired = []
  for (let g = 0; g < PORD_GROUPS; g++) {
    let step = pordNext(plan, run, g)
    if (!step) continue
    let ready = step.when == 'start' || (step.when == 'signal' && run.heard[g]) || (step.when == 'gun' && run.gun) || (step.when == 'post' && run.post)
    if (!ready) continue
    run.heard[g] = false
    run.at[g]++
    fired.push([g, step])
  }
  return fired
}
const pordDone = (plan, run) => plan.groups.every((g, i) => run.at[i] >= g.length)

// ---------- places ----------
// yaw in degrees (0 looks toward +z); u blocks ahead, v blocks to the right
function pordAt(from, yaw, u, v) {
  const a = yaw * Math.PI / 180, fx = -Math.sin(a), fz = Math.cos(a)
  return { x: Math.round(from.x + fx * u - fz * v), z: Math.round(from.z + fz * u + fx * v) }
}
const PORD_PLACE = { left: [24, -16], centre: [26, 0], right: [24, 16], rear: [0, 0] }
// In an exercise the enemy stands further: a soldier sees 28 blocks and chases 12, so nobody fights before the launch
const PORD_DRILL_PLACE = { left: [50, -16], centre: [50, 0], right: [50, 16], rear: [0, 0] }
const pordPlace = (from, yaw, where, drill) => {
  const at = (drill ? PORD_DRILL_PLACE : PORD_PLACE)[where]
  return pordAt(from, yaw, at[0], at[1])
}
// won | lost | '' : spots: [{ kind, left, taken }]
function pordDrillEnd(spots, ours, t, pending) {
  if (!pending && spots.every(x => x.kind == 'gun' ? x.left == 0 : x.taken)) return 'won'
  if (ours <= 0 || t >= PORD_LIMIT) return 'lost'
  return ''
}
