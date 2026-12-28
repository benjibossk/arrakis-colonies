// priority: 4
// The shield lure: a crafted shield left humming under the sand. It draws one enraged worm to where it lies,
// onto an enemy column or away from a harvest. The worm knows no side: whoever stands there is in its way.
// The pull itself is in the worm mod (fr.dune.worms.decoy).

const DCY_DIM = 'dune:arrakis'
const DCY_BLOCK = 'dune:shield_decoy'
const DCY_PER_PLAYER = 2, DCY_TOTAL = 16
const DCY_ARM = 200            // ticks between covering it and the first hum: time to leave
const DCY_LIFE = 2400          // ticks of humming before it burns out
const DCY_HEARD = 100          // blocks: who is told that the sand hums

let DcyJava = null
try { DcyJava = Java.loadClass('fr.dune.worms.decoy.ShieldDecoy') } catch (err) { console.warn('Shield lure: the worm mod is too old, no worm will come. ' + err) }

let dcyTicks = 0
const dcyList = server => { const s = String(server.persistentData.getString('dcy_list') || ''); return s ? JSON.parse(s) : [] }
const dcySave = (server, l) => server.persistentData.putString('dcy_list', JSON.stringify(l))

const dcyTell = (server, q, key, color, everyone) => {
  server.players.forEach(p => {
    let near = String(p.level.dimension) == DCY_DIM && Math.hypot(p.x - q.x, p.z - q.z) <= DCY_HEARD
    if (String(p.username) == q.owner || (everyone && near)) p.tell(TR(key).color(color))
  })
}

// buried: sand under it and sand over it
const dcyCovered = (level, q) => SAND.indexOf(String(level.getBlock(q.x, q.y - 1, q.z).id)) >= 0 && SAND.indexOf(String(level.getBlock(q.x, q.y + 1, q.z).id)) >= 0

function dcyBeat(server) {
  let list = dcyList(server)
  if (!list.length) return
  let level = server.getLevel(DCY_DIM)
  let left = list.filter(q => {
    if (!level.hasChunk(q.x >> 4, q.z >> 4)) return true
    if (String(level.getBlock(q.x, q.y, q.z).id) != DCY_BLOCK) {
      if (q.hum > 0) dcyTell(server, q, 'dcy.gone', 'gray', false)
      return false
    }
    if (!dcyCovered(level, q)) { q.armed = 0; return true }
    if (!q.armed) dcyTell(server, q, 'dcy.armed', 'gold', false)
    q.armed += 20
    if (q.armed <= DCY_ARM || !DcyJava) return true
    if (!q.hum) dcyTell(server, q, 'dcy.humming', 'red', true)
    q.hum += 20
    DcyJava.beat(level, q.x, q.y, q.z)
    if (q.hum < DCY_LIFE) return true
    level.getBlock(q.x, q.y, q.z).set('minecraft:sand')
    dcyTell(server, q, 'dcy.burnt', 'gray', false)
    return false
  })
  dcySave(server, left)
}

// Does a lure hum between min and max blocks of x, z? (the harvester of dune_harvest.js)
function dcyBetween(level, x, z, min, max) {
  return !!DcyJava && DcyJava.runningBetween(level, x, z, min, max)
}

ServerEvents.tick(e => { if (++dcyTicks % 20 == 0) dcyBeat(e.server) })

const dcyUnder = b => String(b.level.getBlock(b.x, b.y - 1, b.z).id)

BlockEvents.placed(DCY_BLOCK, e => {
  let p = e.entity, b = e.block, server = e.server
  if (!p || !p.isPlayer()) { e.cancel(); return }
  let no = key => { p.tell(TR(key, String(DCY_PER_PLAYER)).color('red')); e.cancel() }
  if (String(b.level.dimension) != DCY_DIM || SAND.indexOf(dcyUnder(b)) < 0) { no('dcy.sand_only'); return }
  // never by a base, a colony or a claimed plot: the worm would come to it
  if (typeof immInBase == 'function' && immInBase({ level: b.level, x: b.x, y: b.y, z: b.z, blockPosition: () => b.pos })) { no('dcy.not_here'); return }
  let list = dcyList(server).filter(q => q.x != b.x || q.y != b.y || q.z != b.z)
  if (list.filter(q => q.owner == String(p.username)).length >= DCY_PER_PLAYER || list.length >= DCY_TOTAL) { no('dcy.too_many'); return }
  list.push({ x: b.x, y: b.y, z: b.z, owner: String(p.username), armed: 0, hum: 0 })
  dcySave(server, list)
  p.tell(TR('dcy.placed').color('yellow'))
})

ServerEvents.recipes(e => {
  e.shapeless(DCY_BLOCK, ['dune:holtzman_shield', 'minecraft:copper_ingot', 'minecraft:iron_ingot'])
})
