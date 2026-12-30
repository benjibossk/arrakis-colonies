// The dead leave: the named people of the first eras after their last one. The era of the world decides who stands there;
// what each player has done is never touched. Past the last era of somebody:
//   memory  a player beside the place still has something to do with him: a memory stands there, named as such, and says
//           so first. Every line, button and fight of the living works with it.
//   gone    nobody near needs him: he is not there. He comes back for the next player who does.
//   heir    a seat that must stay held (reverend_mother, smuggler_boss): somebody else has it, under another name.
// A new cycle brings the first era back, and the living with it.
// last: wiki. The Baron, Rabban and Feyd-Rautha die at Arrakeen in 10193, Jamis two years before; Farok by the hand of
// Scytale and Mohiam at the end of Messiah; Gurney is last seen at the end of Children, Fenring dies in 10225 between
// Children and the God Emperor. The heirs are of our own making.
const MEM_DEAD = {
  jamis: { last: 1, need: p => getFaction(p) == 'fremen' && !storyWon(p, 'amtal') },
  rabban: { last: 1 },
  baron: { last: 1, need: p => getFaction(p) == 'harkonnen' && !actWon(p) },
  feyd: { last: 1 },   // his kanly is fought all the same (actFeyd)
  farok: { last: 2, seat: true, need: p => !p.persistentData.getBoolean('farok_gift') && (getFaction(p) == 'fremen' || getRep(p, 'fremen') >= 10) },
  reverend_mother: { last: 2, heir: true },
  // also the master of the swordmasters' school (dune_schools.js)
  gurney: { last: 3, need: p => (getFaction(p) == 'atreides' && !actWon(p)) || schoolOf(p) != 'swordmaster' },
  fenring: { last: 3, need: p => getFaction(p) == 'corrino' && !actWon(p) },
  smuggler_boss: { last: 3, heir: true }
}
const MEM_FAR = 48   // blocks: the players for whom somebody stays
const MEM_TAGS = { memory: 'dune_memory', heir: 'dune_heir' }

const memEra = s => typeof eraLoad == 'function' ? eraLoad(s).era : 1   // dune_eras.js
const memDead = (era, who) => !!MEM_DEAD[who] && era > MEM_DEAD[who].last
// 'living', 'memory', 'gone' or 'heir'. near: the players around the place
function memState(era, who, near) {
  if (!memDead(era, who)) return 'living'
  const one = MEM_DEAD[who]
  if (one.heir) return 'heir'
  return one.need && near.some(p => one.need(p)) ? 'memory' : 'gone'
}
// The key of the name shown in this era. dune-ui knows somebody who speaks by "entity.dune.npc_"
const memKey = (era, who) => 'entity.dune.npc_' + who + (!memDead(era, who) ? '' : MEM_DEAD[who].heir ? '_heir' : '_memory')
const memNear = (players, en) => players.filter(p => String(p.level.dimension) == String(en.level.dimension) && en.distanceToSqr(p) < MEM_FAR * MEM_FAR)

// The name and the mark that go with the state; nothing when they are already right
function memDress(s, en, who, era, state) {
  const mark = MEM_TAGS[state] || ''
  if (Object.keys(MEM_TAGS).every(k => (en.tags.contains(MEM_TAGS[k]) == true) == (MEM_TAGS[k] == mark))) return
  Object.keys(MEM_TAGS).forEach(k => { if (MEM_TAGS[k] == mark) en.addTag(mark); else en.removeTag(MEM_TAGS[k]) })
  // the insertion is the look (dune_npcs.js): it stays
  s.runCommandSilent(`data merge entity ${en.uuid} {CustomName:'{"translate":"${memKey(era, who)}","insertion":"dune:pnj/${who.replace(/_/g, '')}"}'}`)
}
// Called by actPeople (dune_acts.js) with the people around a player. Returns those who stay
function memPass(s, crowd, era) {
  return crowd.filter(en => {
    // the night of Arrakeen is played in its own time (dune_fall.js)
    if (String(en.level.dimension) == 'dune:arrakeen_war') return true
    const who = Object.keys(MEM_DEAD).find(w => en.tags.contains('dune_npc_' + w) == true)
    if (!who) return true
    const state = memState(era, who, memNear(s.players, en))
    if (state != 'gone') { memDress(s, en, who, era, state); return true }
    // placed once with his house: the place is kept for the day he is asked for again
    if (MEM_DEAD[who].seat) s.runCommandSilent(`execute in ${en.level.dimension} run summon minecraft:marker ${en.x} ${en.y} ${en.z} {Tags:["dune_seat_${who}"]}`)
    en.discard()
    return false
  })
}
// Those who had a seat come back to it, living or as a memory
function memSeats(s, p, era) {
  Object.keys(MEM_DEAD).filter(w => MEM_DEAD[w].seat).forEach(w => {
    p.level.getEntities().filter(m => String(m.type) == 'minecraft:marker' && m.tags.contains('dune_seat_' + w) == true && m.distanceToSqr(p) < MEM_FAR * MEM_FAR).forEach(m => {
      const state = memState(era, w, memNear(s.players, m))
      if (state == 'gone') return
      const at = `execute in ${m.level.dimension} positioned ${m.x} ${m.y} ${m.z} run `
      s.runCommandSilent(`${at}easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${w}.npc.snbt ~ ~ ~`)
      const made = p.level.getEntities().find(en => en.tags.contains('dune_npc_' + w) == true && en.distanceToSqr(m) < 9)
      if (!made) return   // the marker waits
      memDress(s, made, w, era, state)
      m.discard()
    })
  })
}

// First words, once for each player and each era: who this is, and that it is a memory. speaker: when another one tells it
function memFirst(p, who, speaker) {
  const st = typeof eraLoad == 'function' ? eraLoad(p.server) : null
  if (!st || !memDead(st.era, who)) return
  const now = st.cycle * 100 + st.era, flag = 'mem_' + who
  if (p.persistentData.getInt(flag) == now) return
  p.persistentData.putInt(flag, now)
  sietchSays(p, speaker || who, TR('mem.' + who))
}
