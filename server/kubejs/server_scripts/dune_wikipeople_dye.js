// The baradye pistol: a dust gun that stains a wide patch of sand. The dye in the other hand picks the meaning:
// green "come here" (your kulons walk to it), red "danger", blue "drop here". Everybody sees the mark, and hears of it:
// idle enemies walk over to look. Three marks per player, ten minutes each. persistentData 'wkp_marks' { list: [...] }
const WKP_DYE = {
  'minecraft:green_dye': { k: 'pickup', c: '0.2,0.9,0.3', chat: 'green' },
  'minecraft:red_dye': { k: 'danger', c: '0.95,0.15,0.1', chat: 'red' },
  'minecraft:blue_dye': { k: 'drop', c: '0.2,0.5,1.0', chat: 'aqua' }
}
const WKP_MARK = { time: 12000, max: 3, range: 48, heard: 600, seen: 192, lure: 32, wait: 100 }

function wkpMarks(server) { return wkpJson(server, 'wkp_marks').list || [] }
const wkpSandId = id => id.indexOf('sand') >= 0 && id.indexOf('sandstone') < 0

function wkpShoot(p, gun) {
  const server = p.server, dye = p.offHandItem, kind = WKP_DYE[String(dye.id)]
  if (p.getCooldowns().isOnCooldown(gun.item)) return
  if (!kind) { p.tell(TR('wkp.dye.need').color('gray')); return }
  const hit = p.rayTrace(WKP_MARK.range)
  if (!hit || !hit.block || !wkpSandId(String(hit.block.id))) { p.tell(TR('wkp.dye.nothing').color('gray')); return }
  const mark = { dim: String(p.level.dimension), x: hit.block.x, y: hit.block.y + 1, z: hit.block.z, k: String(dye.id), by: String(p.uuid), until: wkpNow(server) + WKP_MARK.time }
  const list = wkpMarks(server)
  const mine = list.filter(m => m.by === mark.by)
  if (mine.length >= WKP_MARK.max) list.splice(list.indexOf(mine[0]), 1)
  list.push(mark)
  wkpKeep(server, 'wkp_marks', { list: list })
  if (!p.isCreative()) dye.shrink(1)
  p.getCooldowns().addCooldown(gun.item, WKP_MARK.wait)
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.firework_rocket.launch', 'player', 1, 0.7)
  server.players.forEach(q => {
    if (String(q.level.dimension) !== mark.dim) return
    const far = Math.hypot(mark.x - q.x, mark.z - q.z)
    if (far > WKP_MARK.heard) return
    q.tell(TR('wkp.dye.seen.' + kind.k, String(p.username), TR(directionKey(mark.x - q.x, mark.z - q.z)), String(Math.round(far))).color(kind.chat))
  })
  wkpDraw(server, mark)
}

function wkpDraw(server, m) {
  const c = WKP_DYE[m.k].c
  server.players.forEach(p => {
    if (String(p.level.dimension) !== m.dim || Math.hypot(m.x - p.x, m.z - p.z) > WKP_MARK.seen) return
    const at = `execute in ${m.dim} run particle dust{color:[${c}],scale:4}`, who = ` force ${p.username}`
    server.runCommandSilent(`${at} ${m.x} ${m.y} ${m.z} 2.5 0.1 2.5 0 40${who}`)
    server.runCommandSilent(`${at} ${m.x} ${m.y + 6} ${m.z} 0.2 3 0.2 0 20${who}`)
  })
}

function wkpMarkTick(server) {
  const all = wkpMarks(server), now = wkpNow(server), list = all.filter(m => m.until > now)
  if (list.length != all.length) wkpKeep(server, 'wkp_marks', { list: list })
  list.forEach(m => wkpDraw(server, m))
  if (server.tickCount % 100 != 0) return
  list.forEach(m => {
    const level = server.getLevel(m.dim)
    level.getEntities().forEach(en => {
      if (!en.monster || en.target != null || Math.hypot(en.x - m.x, en.z - m.z) > WKP_MARK.lure) return
      en.getNavigation().moveTo(m.x + 0.5, m.y, m.z + 0.5, 1.0)
    })
    if (m.k === 'minecraft:green_dye' && typeof wkpKulonRally == 'function') wkpKulonRally(level, m)   // dune_wikipeople_kulon.js
  })
}

ItemEvents.rightClicked('dune:baradye_pistol', e => wkpShoot(e.player, e.item))
ServerEvents.tick(e => { if (e.server.tickCount % 10 == 0) wkpMarkTick(e.server) })
ServerEvents.recipes(e => {
  e.shaped('dune:baradye_pistol', ['II ', ' RC', ' L '], { I: 'minecraft:iron_ingot', R: 'minecraft:redstone', C: 'minecraft:copper_ingot', L: 'minecraft:leather' })
})
