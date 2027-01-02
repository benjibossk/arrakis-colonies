// The stillsuit fit and filters, the paracompass and the baliset (rules: dune_wikidesert_engine.js).
const $WkdData = Java.loadClass('net.minecraft.core.component.DataComponents')
const $WkdCustom = Java.loadClass('net.minecraft.world.item.component.CustomData')
const $WkdNbt = Java.loadClass('net.minecraft.nbt.CompoundTag')

const wkdDay = server => Math.floor(Number(server.overworld().time) / 24000) + 1

// ---------- stillsuit ----------
// The state is written on the chest piece, so that it follows the suit and not its owner
function wkdSuitOf(p) {
  const s = p.getItemBySlot('chest')
  if (!isStillsuit(p, 'chest')) return null    // dune_survival.js
  const data = s.get($WkdData.CUSTOM_DATA), tag = data == null ? new $WkdNbt() : data.copyTag()
  // the Fremen dress is cut by the Fremen: it needs no fitting
  return { stack: s, tag: tag, fit: tag.getBoolean('dune_fit') == true || String(s.id).indexOf('dune:fremen_') == 0,
    filter: tag.getInt('dune_filter') }
}
function wkdSuitSave(suit) { suit.stack.set($WkdData.CUSTOM_DATA, $WkdCustom.of(suit.tag)) }

// Called by dune_survival.js for each player in a full stillsuit, every 20 s
function wkdSuitBonus(p) {
  const suit = wkdSuitOf(p)
  if (!suit || (!suit.fit && suit.filter <= 0)) return 0
  const n = p.persistentData.getInt('wkd_cycle') + 1
  p.persistentData.putInt('wkd_cycle', n)
  const extra = wkdBonus(suit.fit, suit.filter, n)
  if (suit.filter > 0) {
    suit.tag.putInt('dune_filter', suit.filter - 1)
    wkdSuitSave(suit)
    if (suit.filter == 1) p.tell(TR('wkd.suit.spent').color('gray'))
  }
  return extra
}

// New filters in the suit of q, put in by p (the same player, or a friend who reaches the seals better)
function wkdFilter(p, q, stack) {
  const suit = wkdSuitOf(q)
  if (!suit) { p.tell(TR('wkd.suit.none').color('gray')); return false }
  const friend = p !== q, cycles = friend ? WKD.friendFilter : WKD.filter
  if (suit.filter >= cycles) { p.tell(TR('wkd.suit.fresh').color('gray')); return false }
  suit.tag.putInt('dune_filter', cycles)
  wkdSuitSave(suit)
  if (!p.isCreative()) stack.count--
  soundAt(q.level, q.x, q.y, q.z, 'minecraft:item.armor.equip_leather', 'player', 1, 1.2)
  q.tell(TR(friend ? 'wkd.suit.friend_got' : 'wkd.suit.filtered', String(cycles / 3), String(p.username)).color('aqua'))
  if (friend) p.tell(TR('wkd.suit.friend_gave', String(q.username), String(cycles / 3)).color('aqua'))
  return true
}

ItemEvents.rightClicked('dune:wkd_filter', e => {
  wkdFilter(e.player, e.player, e.item)
  e.cancel()
})
ItemEvents.entityInteracted(e => {
  if (String(e.hand) != 'MAIN_HAND' || String(e.item.id) != 'dune:wkd_filter' || !e.target.isPlayer()) return
  wkdFilter(e.player, e.target, e.item)
  e.cancel()
})

// The fitting at the sietch: asked from the naib, like the other rooms (dune_sietch.js)
function wkdFitButton(server, p) {
  if (getRep(p, 'fremen') >= WKD.fitRep) dvTellraw(server, p, ['  ', dvButton('wkd.suit.button', 'yellow', '/dune_suit fit', WKD.fitPrice)])
}
function wkdFit(server, p) {
  if (!sietchGuest(p)) return
  if (!smugNear(p, 'fremen_naib')) { p.tell(TR('sietch.too_far').color('gray')); return }
  if (getRep(p, 'fremen') < WKD.fitRep) { p.tell(TR('wkd.suit.stranger', String(WKD.fitRep)).color('gray')); return }
  const suit = wkdSuitOf(p)
  if (!suit) { p.tell(TR('wkd.suit.none').color('gray')); return }
  if (suit.fit) { p.tell(TR('wkd.suit.already').color('gray')); return }
  if (dvCount(p, 'dune:solari') < WKD.fitPrice) { p.tell(TR('wkd.suit.poor', String(WKD.fitPrice)).color('gray')); return }
  dvTake(p, 'dune:solari', WKD.fitPrice, 'wikidesert')
  suit.tag.putBoolean('dune_fit', true)
  wkdSuitSave(suit)
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:item.armor.equip_leather', 'player', 1, 0.8)
  p.tell(TR('wkd.suit.fitted').color('green'))
}
function wkdSuitStatus(p) {
  const suit = wkdSuitOf(p)
  if (!suit) { p.tell(TR('wkd.suit.none').color('gray')); return }
  p.tell(TR(suit.fit ? 'wkd.suit.status_fit' : 'wkd.suit.status_town', String(Math.ceil(suit.filter / 3))).color('aqua'))
}

// ---------- paracompass ----------
function wkdSalt(server) {
  let s = server.persistentData.getInt('wkd_salt')
  if (!s) { s = 1 + Math.floor(Math.random() * 1000000); server.persistentData.putInt('wkd_salt', s) }
  return s
}
function wkdFound(server) {
  try { return JSON.parse(String(server.persistentData.getString('wkd_found')) || '{}') } catch (err) { return {} }
}
function wkdLine(p, key, x, z) {
  const d = Math.hypot(x - p.x, z - p.z)
  p.tell(TR(key, String(wkdFar(d)), TR('dir.' + wkdDir(x - p.x, z - p.z))).color('yellow'))
}
function wkdOpenCache(server, p, cache, found) {
  const day = wkdDay(server)
  Object.keys(found).forEach(k => { if (day - found[k] >= WKD.refill) delete found[k] })
  found[cache.key] = day
  server.persistentData.putString('wkd_found', JSON.stringify(found))
  p.give(Item.of('dune:solari', 4 + Math.floor(Math.random() * 7)))
  ledNote(p, 'wikidesert', 4 + Math.floor(Math.random() * 7))
  p.give(Item.of('dune:literjon', 1 + Math.floor(Math.random() * 2)))
  const more = [['dune:wkd_filter', 2], ['dune:wkd_grass', 4], ['dune:wkd_creosote', 2], ['dune:wkd_shoot', 1], ['dune:plasteel_sheet', 1]]
  const one = more[Math.floor(Math.random() * more.length)]
  p.give(Item.of(one[0], one[1]))
  ledItem(p, one[0], one[1], 'wikidesert')
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:item.brush.brushing.sand.complete', 'player', 1, 1)
  p.tell(TR('wkd.compass.found').color('gold'))
}
// Plain use: open the cache underfoot, or read the way. Crouched: mark this place, to find it again in any storm.
function wkdCompass(p) {
  if (typeof netCompass == 'function' && netCompass(p)) return   // dune_network.js
  const server = p.server
  if (String(p.level.dimension) != 'dune:arrakis') { p.tell(TR('wkd.compass.no_chart').color('gray')); return }
  if (p.isCrouching()) {
    p.persistentData.putString('wkd_mark', Math.floor(p.x) + ',' + Math.floor(p.z))
    p.tell(TR('wkd.compass.marked').color('green'))
    return
  }
  const found = wkdFound(server), cache = wkdNearest(p.x, p.z, wkdSalt(server), found, wkdDay(server))
  if (cache && cache.d <= WKD.reach) {
    if (!p.level.canSeeSky(p.blockPosition())) { p.tell(TR('wkd.compass.above').color('yellow')); return }
    wkdOpenCache(server, p, cache, found)
    return
  }
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:item.lodestone_compass.lock', 'player', 0.6, 1.4)
  if (server.persistentData.getInt('storm_left') > 0) p.tell(TR('wkd.compass.storm').color('gray'))
  if (cache) wkdLine(p, 'wkd.compass.anomaly', cache.x, cache.z)
  else p.tell(TR('wkd.compass.quiet').color('gray'))
  // the nearest wreck uncovered by a great storm (dune_storms.js)
  let wreck = null
  deepSites(server).forEach(s => {
    if (s.s != 'live' || s.x == null) return
    const b = deepBox(s), x = s.x + b.w / 2, z = s.z + b.l / 2, d = Math.hypot(x - p.x, z - p.z)
    if (!wreck || d < wreck.d) wreck = { x: x, z: z, d: d }
  })
  if (wreck) wkdLine(p, 'wkd.compass.wreck', wreck.x, wreck.z)
  const mark = String(p.persistentData.getString('wkd_mark'))
  if (mark) { let at = mark.split(','); wkdLine(p, 'wkd.compass.mark', Number(at[0]), Number(at[1])) }
  else p.tell(TR('wkd.compass.how').color('dark_gray'))
}
ItemEvents.rightClicked('dune:wkd_paracompass', e => {
  wkdCompass(e.player)
  e.cancel()
})

// ---------- baliset ----------
// Who is playing what, by uuid: {air, i, second: uuid or ''}. A restart only stops the music.
let wkdSongs = {}
const wkdId = p => String(p.uuid)
const wkdIsBaliset = id => id == 'dune:wkd_baliset' || id == 'dune:chz_baliset'   // the second: Chusuk (dune_chz.js)
const wkdHolds = p => wkdIsBaliset(String(p.mainHandItem.id)) || wkdIsBaliset(String(p.offHandItem.id))
function wkdByUuid(server, id) {
  let found = null
  server.players.forEach(q => { if (wkdId(q) == id) found = q })
  return found
}
const wkdNear = (p, q, d) => String(p.level.dimension) == String(q.level.dimension) && Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) <= d

function wkdNote(p, sound, note, volume) {
  soundAt(p.level, p.x, p.y + 1, p.z, sound, 'record', volume, wkdPitch(note))
}
function wkdStep(server, id, song) {
  if (wkdSongs[id] !== song) return
  const p = wkdByUuid(server, id)
  if (!p || !p.isAlive() || !wkdHolds(p)) { delete wkdSongs[id]; return }
  const air = WKD_TUNES[song.air], note = air[song.i]
  wkdNote(p, 'minecraft:block.note_block.guitar', note[0], 1)
  let q = song.second ? wkdByUuid(server, song.second) : null
  if (q && (!wkdHolds(q) || !wkdNear(p, q, WKD.duet * 2))) q = null
  if (q) wkdNote(q, 'minecraft:block.note_block.banjo', wkdUnder(note[0]), 0.7)
  song.i++
  if (song.i < air.length) server.scheduleInTicks(note[1], () => wkdStep(server, id, song))
  else server.scheduleInTicks(note[1], () => wkdEnd(server, id, song, q))
}
// The air is over: whoever heard it rests, once a day. Near the naib of a sietch, the tribe remembers it.
function wkdEnd(server, id, song, second) {
  if (wkdSongs[id] !== song) return
  delete wkdSongs[id]
  const p = wkdByUuid(server, id)
  if (!p) return
  const day = wkdDay(server)
  if (typeof chzHeard == 'function') chzHeard(server, p, second, day)   // dune_chz.js
  server.players.forEach(q => {
    if (!wkdNear(p, q, WKD.hear) || q.persistentData.getInt('wkd_song_day') == day) return
    q.persistentData.putInt('wkd_song_day', day)
    q.potionEffects.add('minecraft:regeneration', second ? WKD.duetSong : WKD.song, 0, false, false)
    q.setStatusMessage(TR(second ? 'wkd.song.rest_duet' : 'wkd.song.rest').color('aqua'))
  })
  const thank = q => {
    if (!q || !sietchGuest(q) || !smugNear(q, 'fremen_naib') || q.persistentData.getInt('wkd_naib_day') == day) return
    q.persistentData.putInt('wkd_naib_day', day)
    sietchSays(q, 'fremen_naib', TR('wkd.song.naib'))
    addRep(q, second ? 2 : 1, 'wkd', 'fremen')
  }
  thank(p)
  thank(second)
}
// Crouched: the next air. Otherwise join the air a neighbour is playing, or start the one chosen.
function wkdPlay(p) {
  const server = p.server, id = wkdId(p)
  const chosen = p.persistentData.getInt('wkd_air') % WKD_AIRS.length
  if (p.isCrouching()) {
    let next = (chosen + 1) % WKD_AIRS.length
    p.persistentData.putInt('wkd_air', next)
    p.setStatusMessage(TR('wkd.song.chosen', TR('wkd.song.' + WKD_AIRS[next])).color('gold'))
    return
  }
  if (wkdSongs[id]) return
  if (Object.keys(wkdSongs).some(k => wkdSongs[k].second == id)) return
  const lead = Object.keys(wkdSongs).find(k => {
    const q = wkdByUuid(server, k)
    return !!q && !wkdSongs[k].second && wkdNear(p, q, WKD.duet)
  })
  if (lead) {
    let other = wkdByUuid(server, lead)
    wkdSongs[lead].second = id
    p.setStatusMessage(TR('wkd.song.joined', String(other.username)).color('gold'))
    other.setStatusMessage(TR('wkd.song.tuned', String(p.username)).color('gold'))
    return
  }
  const song = { air: WKD_AIRS[chosen], i: 0, second: '' }
  wkdSongs[id] = song
  p.setStatusMessage(TR('wkd.song.playing', TR('wkd.song.' + song.air)).color('gold'))
  server.scheduleInTicks(1, () => wkdStep(server, id, song))
}
ItemEvents.rightClicked('dune:wkd_baliset', e => {
  wkdPlay(e.player)
  e.cancel()
})

// ---------- where they are found ----------
// Added to the offers of a caravan (dune_factions.js); r: the reputation with that faction
function wkdOffers(f, r, o, list) {
  if (f == 'fremen') {
    list.push(o(10, 'dune:wkd_grass', 4, 8), o(13, 'dune:wkd_creosote', 2, 8), o(20, 'dune:wkd_shoot', 1, 4), o(8, 'dune:wkd_filter', 2, 16))
    if (r >= 10) list.push(o(50, 'dune:wkd_paracompass', 1, 1))
  } else if (f == 'smugglers') {
    list.push(o(30, 'dune:wkd_baliset', 1, 1), o(60, 'dune:wkd_paracompass', 1, 1))
  }
}

ServerEvents.recipes(e => {
  e.shapeless('dune:wkd_filter', ['dunemm:plastic_fibers', 'dunemm:plastic_fibers', 'minecraft:charcoal']).id('dune:wkd_filter')
  e.shapeless('2x dune:wkd_filter', ['dunemm:plastic_fibers', 'dunemm:plastic_fibers', 'minecraft:charcoal', 'dune:wkd_creosote_leaf']).id('dune:wkd_filter_creosote')
  e.shapeless('dune:wkd_paracompass', ['minecraft:compass', 'minecraft:copper_ingot', 'minecraft:redstone', 'dunemm:plastic_fibers']).id('dune:wkd_paracompass')
  e.shaped('dune:wkd_baliset', [' TS', 'CPS', 'PC '], { T: 'minecraft:stick', S: 'minecraft:string', C: 'minecraft:copper_ingot', P: '#minecraft:planks' }).id('dune:wkd_baliset')
  e.shapeless('2x dune:wkd_grass', ['minecraft:wheat_seeds', 'minecraft:dead_bush']).id('dune:wkd_grass')
  e.shapeless('dune:wkd_creosote', ['minecraft:dead_bush', 'dune:wkd_grass', 'dune:wkd_grass']).id('dune:wkd_creosote')
})

ServerEvents.commandRegistry(e => {
  const C = e.commands
  const later = fn => c => {
    const s = c.source.server, p = c.source.player
    if (!p) return 0
    s.scheduleInTicks(1, () => fn(s, p))
    return 1
  }
  e.register(C.literal('dune_suit').executes(later((s, p) => wkdSuitStatus(p)))
    .then(C.literal('fit').executes(later(wkdFit))))
})
