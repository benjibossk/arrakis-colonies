// Double pay: with solaris in hand, a manager of the colony speaks to one of its builders.
// The first word gives the price, the second pays. For one day every builder of the colony lays blocks twice as fast.
// The window of the builder stays closed meanwhile: client_scripts/dune_wages.js
const WagesColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const WagesResearch = Java.loadClass('com.minecolonies.api.research.IGlobalResearchTree')
const WagesEffect = Java.loadClass('com.minecolonies.core.research.GlobalResearchEffect')
const WagesSpeed = Java.loadClass('com.minecolonies.api.research.util.ResearchConstants').BLOCK_PLACE_SPEED
const WAGES = {
  each: 20,      // solaris for each builder
  ticks: 24000,  // one day
  cut: 0.5,      // part of the wait between two blocks that the pay removes
  answer: 400    // ticks left to say yes
}
const wagesAsked = {} // player uuid -> { key, price, until }
let wagesError = ''

const wagesKey = c => 'dune_wages_' + c.getID() + '_' + String(c.getDimension().location()).replace(':', '_')
const wagesNow = s => Number(s.overworld().time)
const wagesIsBuilder = data => data && data.getJob() && String(data.getJob().getJobRegistryEntry().getKey().getPath()) == 'builder'
function wagesBuilders(c) {
  let n = 0
  c.getCitizenManager().getCitizens().forEach(d => { if (wagesIsBuilder(d)) n++ })
  return n
}
// What the research of the colony gives on its own
function wagesKnown(c, fn) {
  const world = WagesResearch.getInstance(), tree = c.getResearchManager().getResearchTree()
  tree.getCompletedList().forEach(id => { let list = world.getEffectsForResearch(id); if (list) list.forEach(fn) })
}
// The effects live in memory only, so this runs again after a restart. An effect never replaces a stronger one.
function wagesRaise(c) {
  let own = 0
  wagesKnown(c, f => { if (String(f.getId()) == String(WagesSpeed)) own = Math.max(own, Number(f.getEffect())) })
  const want = own + (1 - own) * WAGES.cut, effects = c.getResearchManager().getResearchEffects()
  if (own < 1 && Number(effects.getEffectStrength(WagesSpeed)) < want - 0.001) effects.applyEffect(new WagesEffect(WagesSpeed, '', '', want, want))
}
// MineColonies cannot take one effect back: like its own reset, drop them all and count the finished research again
function wagesLower(c) {
  const effects = c.getResearchManager().getResearchEffects()
  effects.removeAllEffects()
  wagesKnown(c, f => effects.applyEffect(f))
}

function wagesSpeak(s, p, c, name) {
  const key = wagesKey(c), now = wagesNow(s), id = String(p.uuid), say = (k, a, b) => p.tell(TR('wages.say', name, TR((k.indexOf('.') < 0 ? 'wages.' : '') + k, a, b)).color('yellow'))
  const left = s.persistentData.getLong(key) - now
  if (left > 0) { say('already', Math.ceil(left / 1200)); return }
  const skill = k => typeof commonSkill == 'function' && commonSkill(p, k) // the foreman and the architect, dune_common_skills.js
  const price = Math.ceil(WAGES.each * wagesBuilders(c) * (skill('wages') ? 0.75 : 1)), asked = wagesAsked[id]
  if (!asked || asked.key != key || asked.price != price || asked.until < now) {
    wagesAsked[id] = { key: key, price: price, until: now + WAGES.answer }
    say(skill('wages2') ? 'skill.common.wages_offer' : 'offer', price)
    return
  }
  if (dvCount(p, 'dune:solari') < price) { say('poor', price); return }
  delete wagesAsked[id]
  dvTake(p, 'dune:solari', price, 'wages')
  s.persistentData.putLong(key, now + WAGES.ticks * (skill('wages2') ? 2 : 1))
  wagesRaise(c)
  say(skill('wages2') ? 'skill.common.wages_paid' : 'paid')
}

ItemEvents.entityInteracted(e => {
  const p = e.player, t = e.target
  if (!p || !e.server || String(t.type) != 'minecolonies:citizen' || String(e.hand) != 'MAIN_HAND') return
  const data = t.getCitizenData()
  if (!wagesIsBuilder(data)) return
  const c = data.getColony()
  if (!c.getPermissions().getRank(p.uuid).isColonyManager()) return
  if (String(p.mainHandItem.id) != 'dune:solari') {
    if (p.persistentData.getBoolean('wages_told')) return
    p.persistentData.putBoolean('wages_told', true)
    p.tell(TR('wages.hint').color('gray'))
    return
  }
  e.server.scheduleInTicks(1, () => wagesSpeak(e.server, p, c, String(data.getName())))
  e.cancel()
})

ServerEvents.tick(e => {
  if (e.server.tickCount % 200 != 131) return
  const s = e.server, now = wagesNow(s)
  try {
    WagesColonies.getInstance().getAllColonies().forEach(c => {
      let key = wagesKey(c), end = s.persistentData.getLong(key)
      if (!end) return
      if (end > now) { wagesRaise(c); return }
      s.persistentData.remove(key)
      wagesLower(c)
      c.getMessagePlayerEntities().forEach(p => p.tell(TR('wages.over', c.getName()).color('gray')))
    })
  } catch (err) {
    if (String(err) != wagesError) console.error('[dune] wages: ' + err)
    wagesError = String(err)
  }
})
