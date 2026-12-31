// The storyteller, the rules only (tools/test_teller.js). The game side is dune_teller.js.
// A team asks for a tale, and its troubles follow it: the camps of the desert and the raids on its colony come in waves, with
// rests between them. After a heavy loss the tale stops for a while, then starts again. One rhythm for each team; only the time
// it plays counts, and what it owns is never looked at. The idea of waves chosen by a teller comes from RimWorld; the tales and
// their numbers are the pack's own.
const TLR = {
  wait: 20,         // minutes played before the team may ask for something else
  breath: 30,       // minutes of rest after a heavy loss
  again: 90,        // minutes played between two of these rests
  recent: 10,       // the deaths of the last minutes are counted together
  deaths: 2,        // this many, and one more for each of the team who is there
  lost: 3,          // citizens lost in one raid
  nights: 7,        // a wave may bring a raid when the last one is this old
  near: 8           // blocks from the storyteller
}
// how much each beat multiplies the camps. A rest also holds the raids back
const TLR_BEATS = { calm: 0.4, rise: 1.25, peak: 1.8, rest: 0.2 }
const TLR_MOST = Math.max.apply(null, Object.keys(TLR_BEATS).map(b => TLR_BEATS[b]))
// beats: [beat, minutes played], again and again. raid: chance that a wave brings a raid. told: the team hears each beat
const TLR_TALES = {
  saga: { color: 'red', told: true, raid: 1, beats: [['rise', 60], ['peak', 25], ['rest', 20]] },
  calm: { color: 'green', told: true, raid: 0, beats: [['calm', 80], ['peak', 15], ['rest', 20]] },
  wild: { color: 'light_purple', told: false, raid: 0.5, draw: ['calm', 'calm', 'calm', 'rise', 'rise', 'rise', 'peak', 'peak', 'rest'], last: [10, 45] }
}

const tlrNew = () => ({ open: false, teams: {} })
function tlrRead(raw) {
  let o = null
  try { o = JSON.parse(raw || 'null') } catch (x) { o = null }
  const st = tlrNew()
  if (o) { st.open = o.open === true; if (o.teams) st.teams = o.teams }
  return st
}
// the tale of a team, or null. played: seconds since it was asked; left: seconds of this beat
const tlrOf = (st, team) => (st.open && st.teams[team]) || null

// ---------- the beats ----------
function tlrTurn(t, rnd) {
  const tale = TLR_TALES[t.tale]
  if (tale.draw) {
    // never two waves in a row
    const list = tale.draw.filter(b => b != 'peak' || t.beat != 'peak')
    t.beat = list[Math.floor(rnd() * list.length)]
    t.left = Math.round((tale.last[0] + rnd() * (tale.last[1] - tale.last[0])) * 60)
  } else {
    t.step = (t.step + 1) % tale.beats.length
    t.beat = tale.beats[t.step][0]
    t.left = tale.beats[t.step][1] * 60
  }
  t.raid = t.beat == 'peak' && rnd() < tale.raid
  t.breath = false
}
// why the team cannot ask for this, or ''. 'none' ends the tale
function tlrRefuse(st, team, tale) {
  const t = tlrOf(st, team)
  if (!st.open) return 'closed'
  if (tale != 'none' && !TLR_TALES[tale]) return 'bad'
  if ((t ? t.tale : 'none') == tale) return 'same'
  return t && t.played < TLR.wait * 60 ? 'wait' : ''
}
const tlrWait = t => Math.max(1, Math.ceil((TLR.wait * 60 - t.played) / 60))
function tlrAsk(st, team, tale, rnd) {
  if (tale == 'none') { delete st.teams[team]; return null }
  const old = st.teams[team]
  const t = { tale: tale, step: -1, beat: '', left: 0, played: 0, raid: false, breath: false, dead: [], since: old ? old.since : TLR.again * 60 }
  st.teams[team] = t
  tlrTurn(t, rnd)
  return t
}
// the team played for some seconds: true when another beat begins
function tlrPlay(t, seconds, rnd) {
  t.played += seconds
  t.since += seconds
  t.left -= seconds
  t.dead = t.dead.filter(at => t.played - at < TLR.recent * 60)
  if (t.left > 0) return false
  if (t.breath) t.step = -1        // after a loss the tale starts from its beginning
  tlrTurn(t, rnd)
  return true
}

// ---------- the losses ----------
// the world lets the team breathe: false when it already did not long ago
function tlrLoss(t) {
  t.dead = []
  if (t.since < TLR.again * 60) return false
  t.since = 0
  t.beat = 'rest'
  t.left = TLR.breath * 60
  t.raid = false
  t.breath = true
  return true
}
// somebody of the team died, with so many of them there: true when it is a heavy loss
function tlrDeath(t, there) {
  t.dead.push(t.played)
  return t.dead.length >= TLR.deaths + there
}

// ---------- what the game asks ----------
const tlrFactor = t => (t ? TLR_BEATS[t.beat] : 1)
// what to do with the raids of the colony of this team: 'hold' the one that is planned, 'send' one, or ''
function tlrRaid(t, planned, nights) {
  if (!t) return ''
  if (t.beat == 'rest') return planned ? 'hold' : ''
  return t.raid && !planned && nights >= TLR.nights ? 'send' : ''
}
