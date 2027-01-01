// Outposts: rules only, no game call (tested by tools/test_outpost.js). docs/LIVING_STORY.md, section 3.8.
// A flag on open ground with a garrison that eats. Fed, it gives its House spice every war day. It can be raided, one
// war day after a warning. Losing it costs the post, its men and its store: never a base, a colony nor a claim.
// data: { seq, posts: [post], raid: null or raid, rubble: [[x, y, z]], done, lost: the last raid held or lost by each House }

const OUTPOST_MAX = 3                 // posts of one House
const OUTPOST_SHEETS = 32             // iron sheets of a new post; free on the ground of an operation just won
const OUTPOST_MEN = 9
const OUTPOST_EATS = { bread: 2, water: 1 } // one man, one war day
const OUTPOST_DAYS = 6                // war days of food the store holds, for a full garrison
const OUTPOST_SPICE_MAX = 15          // spice waiting at the post
const OUTPOST_WARN = 7, OUTPOST_HUNGER = 10 // war days without food: the warning, the end
const OUTPOST_RAID = 0.35             // chance of a new raid on a war day
const OUTPOST_AWAY = 5                // war days raiders wait for a House that is away, then they leave
const OUTPOST_YOUNG = 2               // war days before a new post is raided
const OUTPOST_FLAG = 100              // seconds of one enemy alone at the flag
const OUTPOST_GRAB = 4                // no more enemies than this pull at the flag
const OUTPOST_FIGHT = 300             // the raiders give up after this

const outpostNew = () => ({ seq: 0, posts: [], raid: null, rubble: [] })
const outpostOf = (data, id) => data.posts.filter(o => o.id == id)[0] || null
const outpostsOf = (data, house) => data.posts.filter(o => o.house == house)
function outpostAdd(data, house, at, owner, day) {
  data.seq++
  const o = { id: data.seq, house: house, x: at.x, z: at.z, owner: owner, day: day, men: [], food: { bread: 0, water: 0 }, hunger: 0, spice: 0, blocks: [] }
  data.posts.push(o)
  return o
}
// What is left of a post is taken away when its ground is loaded
function outpostRemove(data, id) {
  const o = outpostOf(data, id)
  if (!o) return
  data.rubble = data.rubble.concat(o.blocks)
  data.posts = data.posts.filter(q => q.id != id)
  if (data.raid && data.raid.id == id) data.raid = null
}
// How the raid on a post ended, how: 'done' (held) or 'lost'. The play log reads it: without it a raid closes without a word
function outpostEnded(data, o, raid, how) {
  if (!data[how]) data[how] = {}
  data[how][o.house + '|raid'] = o.id + ':' + raid.day
}
const outpostRoom = o => {
  const room = { powder: 0, sheet: 0 }
  Object.keys(OUTPOST_EATS).forEach(k => { room[k] = Math.max(0, OUTPOST_EATS[k] * OUTPOST_MEN * OUTPOST_DAYS - o.food[k]) })
  return room
}
function outpostFill(o, k, n) {
  const take = Math.max(0, Math.min(n, outpostRoom(o)[k] || 0))
  if (take) o.food[k] += take
  return take
}
// Food of a convoy: the House has paid the road, so this part is never given back
function outpostSold(o, k, n) {
  const take = outpostFill(o, k, n)
  o.sold = o.sold || {}
  o.sold[k] = (o.sold[k] || 0) + take
  return take
}
const outpostBack = (o, k) => Math.max(0, o.food[k] - (o.sold && o.sold[k] || 0))
// Whole squads only: a squad that does not fit stays out
function outpostEnlist(o, men) {
  if (!men.length || o.men.length + men.length > OUTPOST_MEN) return 0
  o.men = o.men.concat(men)
  return men.length
}
function outpostFall(o, troop) {
  const i = o.men.indexOf(troop)
  if (i < 0) return false
  o.men.splice(i, 1)
  return true
}
// War days the store still lasts
const outpostLasts = o => !o.men.length ? 0 : Math.min.apply(null, Object.keys(OUTPOST_EATS).map(k => Math.floor(o.food[k] / (OUTPOST_EATS[k] * o.men.length))))
const outpostYield = o => o.men.length ? 1 + Math.ceil(o.men.length / 3) : 0
const outpostFoes = (n, diff) => Math.round(8 * frontScale(n).waves * FRONT_DIFFICULTY[diff])
// Men with whom a post holds a raid nobody came to see
const outpostEnough = foes => Math.min(OUTPOST_MEN, Math.ceil(foes / 2))

// One war day. see: { houses: Houses with a player online, busy: id of the post where players fight now, n, diff }
// foeOf(house): who raids it, or ''. Returns what happened: [{ what, post, ... }]
function outpostTurn(data, day, see, foeOf, rnd) {
  const out = [], here = o => see.houses.indexOf(o.house) >= 0
  const raid = data.raid, target = raid ? outpostOf(data, raid.id) : null
  if (raid && !target) data.raid = null
  // the House is away: the attack is put off, so that it has a whole war day when it is back; after a time it is given up,
  // because there is one raid at a time for everybody
  else if (raid && !here(target)) {
    raid.away = (raid.away || 0) + 1
    if (raid.away >= OUTPOST_AWAY) data.raid = null
    else if (raid.state == 'told') raid.day = Math.max(raid.day, day + 1)
  }
  // a raid that waited a whole war day for its defenders is settled by the figures
  else if (raid && day > raid.day && see.busy != raid.id) {
    let held = target.men.length >= outpostEnough(raid.foes)
    data.raid = null
    outpostEnded(data, target, raid, held ? 'done' : 'lost')
    if (held) {
      target.men = target.men.slice(0, Math.max(1, Math.ceil(target.men.length / 2)))
      out.push({ what: 'held_alone', post: target, foe: raid.foe })
    } else {
      outpostRemove(data, target.id)
      out.push({ what: 'fell', post: target, foe: raid.foe })
    }
  } else if (raid && day == raid.day) out.push({ what: 'raid_now', post: target, foe: raid.foe, foes: raid.foes })
  data.posts.slice().filter(here).forEach(o => {
    if (outpostLasts(o) >= 1) {
      Object.keys(OUTPOST_EATS).forEach(k => {
        let eaten = OUTPOST_EATS[k] * o.men.length
        o.food[k] -= eaten
        if (o.sold && o.sold[k]) o.sold[k] = Math.max(0, o.sold[k] - eaten)
      })
      o.hunger = 0
      o.spice = Math.min(OUTPOST_SPICE_MAX, o.spice + outpostYield(o))
      if (outpostLasts(o) < 1) out.push({ what: 'last_food', post: o })
      return
    }
    // the men under attack do not leave their flag
    if (data.raid && data.raid.id == o.id && see.busy == o.id) return
    o.hunger++
    if (o.hunger >= OUTPOST_HUNGER) {
      outpostRemove(data, o.id)
      out.push({ what: 'starved', post: o })
    } else if (o.hunger == 1 || o.hunger >= OUTPOST_WARN) out.push({ what: 'hungry', post: o, left: OUTPOST_HUNGER - o.hunger })
  })
  if (!data.raid && rnd() < OUTPOST_RAID) {
    let open = data.posts.filter(o => here(o) && o.men.length && day - o.day >= OUTPOST_YOUNG && foeOf(o.house))
    if (open.length) out.push(outpostAnnounce(data, open[Math.floor(rnd() * open.length)], foeOf, day + 1, see))
  }
  return out
}
function outpostAnnounce(data, o, foeOf, day, see) {
  const foes = outpostFoes(see.n, see.diff)
  data.raid = { id: o.id, foe: foeOf(o.house), day: day, state: 'told', foes: foes, flag: OUTPOST_FLAG, t: 0 }
  return { what: 'raid_told', post: o, foe: data.raid.foe, foes: foes }
}
// One second of a raid. see: { near: defenders close enough, on: enemies at the flag that nobody faces }
function outpostStep(raid, see) {
  if (!see.near) return '' // a fight nobody sees does not go on
  raid.t++
  if (see.on > 0) raid.flag = Math.max(0, raid.flag - Math.min(OUTPOST_GRAB, see.on))
  else raid.flag = Math.min(OUTPOST_FLAG, raid.flag + 0.5)
  if (raid.flag <= 0) return 'lost'
  return raid.foes <= 0 || raid.t >= OUTPOST_FIGHT ? 'held' : ''
}
