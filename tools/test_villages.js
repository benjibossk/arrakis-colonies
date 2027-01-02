// Living villages: the rules (dune_villages_engine.js) and the game side (dune_villages.js) on a small false server,
// with the real duels (dune_duel.js) and the real words of the naib (dune_sietch.js). Ends with injected defects.
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path'), zlib = require('zlib'), threads = require('worker_threads')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
const LANGS = path.join(__dirname, '../server/kubejs/assets/dune/lang')
// each script is read once and compiled once by text: a new false server only runs it again
const texts = {}, compiled = new Map()
const read = f => texts[f] || (texts[f] = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r/g, ''))
const runIn = (text, ctx, name) => {
  const k = name + '\n' + text
  if (!compiled.has(k)) compiled.set(k, new vm.Script(text, name ? { filename: name } : {}))
  return compiled.get(k).runInContext(ctx)
}
const EN = JSON.parse(fs.readFileSync(path.join(LANGS, 'en_us.json'), 'utf8'))
const OPS = 'dune:arrakis'
// one top level function of a shared script, as it is written there
const cut = (file, name) => {
  const m = new RegExp('^function ' + name + '\\([\\s\\S]*?^}', 'm').exec(read(file))
  assert(m, name + ' is no longer in ' + file)
  return m[0]
}

class Comp {
  constructor(key, args, raw) { this.key = key; this.args = args || []; this.raw = raw; this.more = [] }
  color(c) { this.tint = c; return this }
  append(o) { this.more.push(o); return this }
  toString() {
    let i = 0
    const body = this.key ? (EN[this.key] || this.key).replace(/%s/g, () => String(this.args[i++])) : this.raw
    return body + this.more.join('')
  }
}

// change: { file: [from, to] }, a defect put in a script
function boot(change) {
  const src = f => {
    let t = read(f)
    if (change && change[f]) {
      assert(t.includes(change[f][0]), 'the injected defect no longer finds its line: ' + change[f][0])
      t = t.replace(change[f][0], change[f][1])
    }
    return t
  }
  const on = { touch: [], tick: [], fall: [], login: [], back: [], death: [], hurt: [], out: [], commands: [], loaded: [], spawned: {} }
  const w = { time: 1000, era: 1, entities: [], players: [], later: [], ran: [], places: [], built: [], next: 0, saves: 0, cols: {}, ground: () => 64, sea: () => 0, looks: 0, notes: [], info: [], made: {}, far: [], lived: () => false }
  const store = () => { const d = {}; return { d, getString: k => d[k] || '', putString: (k, v) => { d[k] = String(v); if (k == 'dune_villages') w.saves++ }, getInt: k => Number(d[k] || 0), putInt: (k, v) => { d[k] = v }, getBoolean: k => !!d[k], putBoolean: (k, v) => { d[k] = v ? 1 : '' } } }
  const tags = list => { const set = new Set(list); return { contains: t => set.has(t) } }
  const entity = over => {
    const en = Object.assign({ uuid: 'e' + (w.next++), x: 0, y: 64, z: 0, hp: 20, max: 20, level: null, tags: tags([]), persistentData: store(),
      isAlive() { return this.hp > 0 && !this.gone }, isPlayer: () => false, setHealth(n) { this.hp = n }, getTags() { return this.tags }, getHealth() { return this.hp }, getMaxHealth() { return this.max },
      distanceToSqr(o) { return (this.x - o.x) ** 2 + (this.y - o.y) ** 2 + (this.z - o.z) ** 2 }, onGround: () => true,
      isCreative: () => false, isSpectator: () => false, marks: new Set(), addTag(k) { this.marks.add(k) }, removeTag(k) { this.marks.delete(k) }, teleportTo(x, y, z) { this.x = x; this.y = y; this.z = z }, setTarget() {}, discard() { this.gone = true; w.entities = w.entities.filter(e => e !== this) } }, over)
    en.potionEffects = { add(k, n, more) { en.lit = k; en.litFor = [n, more] } }
    return en
  }
  // a world and who stands in it. built: { tag, x, z, r }, the structures the scripts look for by their tag
  const land = dim => {
    const here = () => w.entities.filter(e => (e.level || level) === l)
    const l = { dimension: dim, getChunk() {}, getChunkSource: () => ({ getGeneratorState: () => ({ possibleStructureSets: () => ['dune:works', 'minecraft:mineshafts'].map(k => ({ getRegisteredName: () => k })), hasStructureChunkInRange: (o, x, z, far) => { assert(far >= 4); return o.getRegisteredName() != 'dune:works' || !!(w.works && w.works(x, z)) } }), addRegionTicket: (kind, at) => { const k = at.x + ',' + at.z; if (!(k in w.made)) w.made[k] = 2 }, getChunkNow: (x, z) => { const k = x + ',' + z; return !(k in w.made) || w.never || --w.made[k] > 0 ? null : { getAllReferences: () => ({ isEmpty: () => true, forEach() {} }) } }, randomState: () => 'seed',
      // the noise: a sea everywhere, unless a test says otherwise
      getGenerator: () => ({ getSeaLevel: () => 63, getBaseHeight: (x, z, kind) => { w.looks++; const top = w.noise ? w.noise(x, z) : 64; return kind == 'floor' && !w.noise ? top - 9 : top } }) }), registryAccess: () => null, hutAt: {}, setBlockAndUpdate(pos, b) { this.hutAt[[pos.x, pos.y, pos.z]] = { pos, setRotationMirror() {}, setPackName(n) { this.pack = n }, setBlueprintPath(f) { this.file = f } } }, getBlockEntity(pos) { return this.hutAt[[pos.x, pos.y, pos.z]] },
      getHeight: (kind, x, z) => w.ground(x, z) - (kind == 'ocean_floor' ? w.sea(x, z) : 0), getEntities: here, getAllEntities: here, getEntitiesWithin: a => here().filter(e => e.x >= a[0] && e.y >= a[1] && e.z >= a[2] && e.x <= a[3] && e.y <= a[4] && e.z <= a[5]), getBlock: (x, y) => ({ blockState: { blocksMotion: () => y < (w.cliff || 64) } }),
      structureManager: () => ({ 'getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)': (at, tag) => {
        const b = w.built.find(o => 'dune:' + o.tag == tag && Math.abs(o.x - at.x) <= o.r && Math.abs(o.z - at.z) <= o.r)
        if (!b) return null
        // like the game: a structure which shapes the ground gives a box 12 blocks larger than its piece
        const box = more => ({ minX: () => b.x - b.r - more, maxX: () => b.x + b.r + more, minY: () => 63 - more, minZ: () => b.z - b.r - more, maxZ: () => b.z + b.r + more })
        return { isValid: () => true, getPieces: () => ({ get: () => ({ getRotation: () => b.turn || 'NONE', getBoundingBox: () => box(0) }) }), getChunkPos: () => ({ x: b.x >> 4, z: b.z >> 4 }), getBoundingBox: () => box(12) }
      } }) }
    return l
  }
  const level = land(OPS), lands = { [OPS]: level }
  const world = dim => { if (!lands[dim]) { lands[dim] = land(dim); lands[dim].server = s } return lands[dim] }
  const s = { persistentData: store(), players: w.players, tickCount: 0, getTickCount() { return this.tickCount }, overworld: () => ({ time: w.time }), getLevel: dim => world(dim), getAllLevels: () => Object.values(lands),
    tell: m => w.ran.push('all ' + m), scheduleInTicks: (n, f) => w.later.push(f), getWorldData: () => ({ getDifficulty: () => ({ getId: () => w.hard || 0 }) }),
    runCommandSilent: cmd => {
      w.ran.push(cmd)
      const gone = /run minecolonies colony delete (\d+) /.exec(cmd)
      if (gone) delete w.cols[gone[1]]
      let m = /summon (\S+) (\S+) (\S+) (\S+) \{.*Tags:\[([^\]]*)\].*Health:(\d+)f/.exec(cmd)
      if (m) w.entities.push(Object.assign(entity({ type: m[1], x: +m[2], y: +m[3], z: +m[4], hp: +m[6], max: +m[6], tags: tags(m[5].replace(/"/g, '').split(',')) }), { level: world((/^execute in (\S+) /.exec(cmd) || [])[1] || OPS) }))
      m = /^execute in (\S+) run summon (\S+) (\S+) (\S+) (\S+) \{.*Tags:\[("vil_guest"[^\]]*)\]/.exec(cmd)
      if (m) w.entities.push(entity({ type: m[2], x: +m[3], y: +m[4], z: +m[5], tags: tags(m[6].replace(/"/g, '').split(',')), level: world(m[1]) }))
      m = /^execute in (\S+) run summon (dune_creatures:\S+) (\S+) (\S+) (\S+) \{Tags:\[("vrd"[^\]]*)\],DuneSide:"(\w+)".*DuneOrder:"(\w+)",DunePost:\[I;(\S+?)\]/.exec(cmd)
      if (m) {
        const en = entity({ type: m[2], x: +m[3], y: +m[4], z: +m[5], tags: tags(m[6].replace(/"/g, '').split(',')), side: m[7], order: m[8], post: m[9], level: world(m[1]) })
        let shut = false
        ;(on.spawned[m[2]] || assert.fail('nobody looks at ' + m[2])).forEach(f => f({ entity: en, cancel() { shut = true } }))
        if (!shut) w.entities.push(en)
      }
      m = /^execute in (\S+) run easy_npc preset import data dune_peuples:(\S+) (\S+) (\S+) (\S+)$/.exec(cmd)
      if (m) {
        const preset = fs.readFileSync(path.join(DIR, '../data/dune_peuples', m[2]), 'utf8'), tag = /"(dune_npc_[a-z_]+)"/.exec(preset)
        assert(tag, m[2] + ' has no tag')
        w.entities.push(entity({ type: 'easy_npc:humanoid', x: +m[3], y: +m[4], z: +m[5], tags: tags([tag[1]]), level: world(m[1]) }))
      }
      m = /^execute as (\S+) at @s run summon (\S+) .*Tags:\[([^\]]*)\]/.exec(cmd)
      if (m) {
        const at = w.entities.find(e => e.uuid == m[1])
        assert(cmd.includes('"insertion":"dune:'), 'a flat villager')
        w.entities.push(entity({ type: m[2], x: at.x, y: at.y, z: at.z, tags: tags(m[3].replace(/"/g, '').split(',')), level: at.level }))
      }
      m = /^data merge entity (\S+) \{CustomName:'(.*)'\}$/.exec(cmd)
      if (m) {
        const en = w.entities.find(e => e.uuid == m[1]), o = JSON.parse(m[2])
        assert(!m[2].includes("'"), 'an apostrophe would break the command')
        en.customName = { json: o, style: { insertion: o.insertion } }
      }
      m = /^tellraw (\S+) (.*)$/.exec(cmd)
      if (m) w.players.find(p => p.username == m[1]).shown.push(...JSON.parse(m[2]).filter(o => o.clickEvent))
    } }
  level.server = s
  // a small MineColonies: what dune_villages_town.js asks of it
  const colony = (id, name, centre) => {
    const ranks = {}, subs = [], huts = [], ppl = []
    const perm = { ranks, off: [], raids: true, getOwner: () => Object.keys(ranks).find(u => ranks[u] == 'owner'), getRankOwner: () => 'owner', getRankOfficer: () => Object.assign(new String('officer'), { setColonyManager(v) { perm.manager = v } }), getRankNeutral: () => 'neutral', getPlayers: () => ({ containsKey: u => u in ranks }),
      setPlayerRank(u, r) { ranks[u] = String(r) }, addPlayer(u, n, r) { ranks[u] = String(r) }, 'addPlayer(java.util.UUID,java.lang.String,com.minecolonies.api.colony.permissions.Rank)'(u, n, r) { ranks[u] = String(r) }, setPermission(r, a, v) { if (!v) this.off.push(r + ' ' + a) } }
    return { id, name, centre, perm, subs, huts, ppl, state: 'ACTIVE', getID: () => id, getState() { return this.state }, setStructurePack(n) { this.pack = n }, setName(n) { this.name = n }, getCenter: () => centre, getPermissions: () => perm,
      getRaiderManager: () => ({ setCanHaveRaiderEvents(v) { perm.raids = v } }), getPackageManager: () => ({ getCloseSubscribers: () => ({ contains: p => subs.includes(p) }), addCloseSubscriber: p => subs.push(p) }),
      getCitizenManager: () => ({ getCitizens: () => ({ size: () => ppl.length }), getMaxCitizens: () => 14, spawnOrCreateCivilian: () => ppl.push(1) }),
      getServerBuildingManager: () => ({ getTownHall: () => ({ getID: () => 0 }), getBuildings: () => ({ forEach: f => huts.forEach((b, i) => f(i, b)) }),   // a Java map: key, then value
        addNewBuilding(hut) {
          if (w.broken == huts.length) return null
          const box = {}, b = { hut, box, asked: [], setStructurePack() {}, setBlueprintPath() {}, setRotationMirror() {}, setBuildingLevel(n) { this.level = n }, onUpgradeComplete() {}, getSchematicName: () => hut.file.split('/').pop().replace(/\d.*/, ''), overruleNextOpenRequestWithStack(i) { this.asked.push(i.id) },
            getItemHandlerCap: () => ({ box, getSlots: () => Object.keys(box).length, getStackInSlot: i => ({ id: Object.keys(box)[i], count: Object.values(box)[i] }) }) }
          huts.push(b)
          return b
        } }) }
  }
  const none = { NONE: 'none' }, mc = {
    'com.minecolonies.api.colony.IColonyManager': { getInstance: () => ({ getColonyByWorld: id => w.cols[id] || null, getColonies: () => ({ forEach: f => (w.centres || []).concat(Object.values(w.cols).filter(c => c.centre && c.centre.x !== undefined).map(c => [c.centre.x, c.centre.z])).forEach(q => f({ getCenter: () => ({ getX: () => q[0], getZ: () => q[1] }) })) }), isFarEnoughFromColonies: (l, at) => { w.far.push((at.x >> 4) + ',' + (at.z >> 4)); return !w.close }, getColonyByPosFromWorld: () => Object.values(w.cols)[0] || null }) },
    'com.minecolonies.api.colony.savedata.IServerColonySaveData': { getOrComputeSaveData: () => ({ createColony: (l, name, at) => { const id = 5 + Object.keys(w.cols).length; w.founded = (w.founded || 0) + 1; return (w.cols[id] = colony(id, name, at)) } }) },
    'com.ldtteam.structurize.storage.StructurePacks': { 'getBlueprint(java.lang.String,java.lang.String,boolean,net.minecraft.core.HolderLookup$Provider)': (pack, f) => (w.plans = (w.plans || 0) + 1, w.noPlan ? null : { getBlockState: () => f, getPrimaryBlockOffset: () => 0 }) },
    'com.ldtteam.structurize.api.RotationMirror': none, 'com.minecolonies.api.colony.permissions.Action': { BREAK_HUTS: 'BREAK_HUTS' }, 'com.minecolonies.core.util.ChunkDataHelper': { claimColonyChunks() {} },
    // as the real one: the shortcut looks for the plan before it has opened it, so it queues nothing and says nothing
    'com.minecolonies.api.util.CreativeBuildingStructureHandler': Object.assign(function (l, at, plan) { this.plan = plan }, { loadAndPlaceStructureWithRotation() {} }), 'java.util.concurrent.CompletableFuture': { completedFuture: o => o },
    'com.ldtteam.structurize.placement.StructurePlacer': function (handler) { this.handler = handler }, 'com.ldtteam.structurize.operations.PlaceStructureOperation': function (placer) { this.placer = placer },
    'com.ldtteam.structurize.management.Manager': { addToQueue: op => { if (op.placer.handler.plan) w.laid = (w.laid || 0) + 1 } },
    'java.util.UUID': { fromString: u => u }, 'java.util.Collections': { singletonList: o => [o] },
    'net.neoforged.neoforge.items.ItemHandlerHelper': { insertItemStacked(inv, i) { inv.box[i.id] = (inv.box[i.id] || 0) + i.count } }
  }
  const ctx = vm.createContext({ ...require('./fake_ledger.js'),
    Java: { loadClass: n => mc[n] || assert.fail('no class ' + n) }, BlockPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, duneHabiller: (c, h) => { c.dressed = h },
    DEEP_TICKET: 'deep', $DeepChunk: function (x, z) { this.x = x; this.z = z }, $Hauteur: { WORLD_SURFACE_WG: 'top', OCEAN_FLOOR_WG: 'floor' }, landFree: (l, x, z, own) => { w.scenery = own; return !w.lived(x, z) }, playNote: (sv, words) => w.notes.push(words), opsWhere: (p, at, key, name) => { w.where = at; w.named = name; return new Comp('dune.' + (key || 'op.where'), ['1', '2']) },
    console: { log() {}, info: m => w.info.push(m), warn: m => { throw Error(m) }, error: m => { throw Error(m) } },
    Text: { translate: (k, a) => new Comp(k, a), of: t => new Comp(null, null, String(t)) },
    Item: { of: (id, n) => ({ id, count: n || 1, getDescriptionId: () => 'item.' + id.replace(':', '.') }) },
    ServerEvents: { tick: f => on.tick.push(f), commandRegistry: f => on.commands.push(f), loaded: f => on.loaded.push(f) },
    EntityEvents: { spawned: (type, f) => { (on.spawned[type] = on.spawned[type] || []).push(f) },
      death: (f, g) => (!g ? on.death.push(f) : f.startsWith('dune_creatures:') ? on.death.push(e => { if (e.entity.type == f) g(e) }) : on.fall.push(g)), beforeHurt: f => on.hurt.push(f) },
    // a Create parcel: { address, box: [[id, n]] }
    ClPackage: { isPackage: i => !!i.box, getAddress: i => i.address, getContents: i => ({ getSlots: () => 9, getStackInSlot: n => (i.box[n] ? { id: i.box[n][0], isEmpty: () => false, getCount: () => i.box[n][1] } : { isEmpty: () => true }) }) },
    ItemEvents: { entityInteracted: f => on.touch.push(f) },
    ArkPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, ArkRL: { parse: k => k }, ArkTagKey: { create: (reg, k) => k }, ArkRegistries: {}, directionKey: (dx, dz) => 'dir.' + ((Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) + 8) % 8), AABB: { of: (...a) => a },
    CAMP_PECHEUR: /^const CAMP_PECHEUR = ([\s\S]*?\n)(?=\S)/m.exec(read('dune_camps.js')) ? vm.runInNewContext(/^const CAMP_PECHEUR = ([\s\S]*?\n)(?=\S)/m.exec(read('dune_camps.js'))[1]) : assert.fail('CAMP_PECHEUR'),
    PlayerEvents: { loggedOut: f => on.out.push(f), loggedIn: f => on.login.push(f), respawned: f => on.back.push(f) },
    BOUCLIER: { isOn: p => !!p.shield }, boutOf: () => null, shieldIsShot: () => false, attribut: (id, v) => `{id:"${id}",base:${v}d}`,
    musicTell() {}, musicMoment() {}, npcVoice() {}, templeTold() {}, agonyOffer() {}, sroomTalk() {}, actStray: () => false, champStray: () => false,
    joueurs: () => w.players.slice(), getFaction: p => p.house, getRep: p => p.rep, addRep: (p, n, why, f) => { p.rep += n; p.why = why; p.repTo = f },
    opsFar: (p, at) => String(p.level.dimension) == at.dim ? Math.hypot(p.x - at.x, p.z - at.z) : 1e9, landsBusy: () => !!w.war, cmpRaidLive: () => !!w.war, cmpSiegeLive: () => !!w.siege, opsCmd: (sv, dim, cmd) => sv.runCommandSilent(`execute in ${dim} run ${cmd}`),
    opsLoaded: () => !w.unloaded, opsHigh: (sv, at, x, z) => w.ground(x, z), opsBlockId: () => w.top || 'minecraft:sand', opsRoom: (sv, dim, n) => Math.min(n, w.room || 99),
    opsSoldiers: (sv, dim, tag) => w.entities.filter(e => e.level === world(dim) && e.tags.contains(tag) && e.isAlive()),
    TRIAL_REP: 15, SIETCH_ROOMS: { workshop: 9999 }, isStillsuit: (p, slot) => p.suit == slot,
    tentSet: (p, text, forced) => { p.bed = text.split(' ').map((n, i) => (i ? Number(n) : n)).concat([forced]) },   // dune_landing.js
    planTeam: p => p.team.map(q => q.uuid), eraLoad: () => ({ era: w.era }),
    mprPlaceAt: (l, x, y, z) => w.places.find(q => Math.hypot(q.x - x, q.z - z) < q.r) || null,
    dvCount: (p, id) => p.bag[id] || 0, dvTake: (p, id, n) => { p.bag[id] -= n },
    playerNamed: (sv, name) => w.players.find(p => p.username == name) || null, landsForced: src => src == 'genericKill',
    HARKONNEN: ['dune_creatures:harkonnen_trooper'], SARDAUKAR: ['dune_creatures:sardaukar'], BRIGANDS: ['dune_creatures:brigand']
  })
  const shared = [cut('main.js', 'TR'), cut('main.js', 'TO'), cut('main.js', 'TJ'), cut('main.js', 'soundAt'), cut('dune_voyages.js', 'dvButton'), cut('dune_voyages.js', 'dvTellraw'),
    cut('dune_createlife.js', 'clParcel'), cut('dune_createlife.js', 'clParcelTake'), read('dune_createlife_engine.js')]
  shared.concat([/^const sietchGuest = .*$/m.exec(read('dune_sietch.js'))[0]])
    .concat([cut('dune_storyplaces.js', 'stpAt')])
    .concat(['sietchSays', 'naibTalk'].map(n => cut('dune_sietch.js', n))).forEach(t => runIn(t, ctx, ''))
  ctx.vroList = () => []   // no roads here: tools/test_village_escort.js has them
  ctx.ladMore = p => p.more || 0   // one village more for a region master: tools/test_ladder.js
  // in the order KubeJS reads them
  ;['dune_villages_engine.js', 'dune_villages_escort.js', 'dune_villages_houses.js', 'dune_villages_mercy.js', 'dune_duel.js', 'dune_long.js', 'dune_villages.js', 'dune_villages_town.js', 'dune_villages_harkonnen.js', 'dune_villages_people.js', 'dune_villages_colonies.js', 'dune_villages_others.js', 'dune_villages_raids.js', 'dune_villages_rumours.js', 'dune_villages_friends.js'].forEach(f => runIn(src(f), ctx, f))
  // the places of the world: w.sites, by set, [square x, square z, x, z]
  ctx.vruSpan = () => 1024; ctx.vruSite = (l, set, rx, rz) => { w.asked = (w.asked || 0) + 1; if (w.sites == 'broken') throw new Error('no world'); const o = ((w.sites || {})[set] || []).find(o => o[0] == rx && o[1] == rz); return o ? [o[2], o[3]] : null }
  const x = vm.runInContext(`({ VIL, VIL_LOOK, vilRead, vilAdd, vilGet, vilNear, vilSietch, vilSeat, vilRing, vilNaib, vilGive, vilKill, vilRefuse, vilWin, vilShare, vilLeave, vilMan, vilOwn, vilNeed, vilRumour, vilTier, vilTeam,
    vilRules, vilWait, vilTell, vilTold, vilLoad, vilFace, vilNpc, vilFights, naibTalk, duels, duelStart, VIL_HOUSES, vilHouse, vilSize, vilCase, vilOpen, vilThief, vilHear, vilLedger, vilSave, TOWN, TSK, tskSpot, VIL_TOWNS, TOWN_STOCK, TOWN_GUESTS, townSite, townGrows, townChief, townGround, townLoad, VRD, VRD_SIDES, VRD_TROOPS, vrdMem, vrdFoe, vrdCount, vrdDue, vilRaided, VRU, VRU_WORLDS, vruMem, VFR, vfrGuide, vruPick, vruHear, vruFind, vruFar, peoples: Object.keys(VCO_PEOPLES) })`, ctx)
  // the commands, by their words
  const tree = {}
  const node = name => ({ name, kids: [], executes(f) { this.run = f; return this }, then(k) { this.kids.push(k); return this }, requires(f) { this.need = f; return this } })
  on.commands.forEach(f => f({ commands: { literal: node, argument: n => Object.assign(node(n), { arg: true }) }, arguments: { INTEGER: { create: () => 0, getResult: c => c.number } }, register: n => { tree[n.name] = n } }))
  const drain = () => { let n = 0; while (w.later.length) { assert(++n < 1e5, 'it never ends'); w.later.shift()() } }
  const run = (p, line, op) => {
    const words = line.split(' ')
    let n = tree[words[0]], number = null
    for (const word of [null].concat(words.slice(1))) {
      if (word !== null) { n = n.kids.find(k => k.name == word) || n.kids.find(k => k.arg); if (n && n.arg) number = Number(word) }
      assert(n, 'no command ' + line)
      if (n.need && !n.need({ hasPermission: () => !!op })) return false
    }
    p.said.length = 0; p.shown.length = 0
    n.run({ source: { player: p, server: s }, number })
    drain()
    return true
  }
  const player = (name, over) => {
    const p = entity(Object.assign({ username: name, uuid: 'u-' + name, house: 'atreides', rep: 60, level, server: s, isPlayer: () => true, isPassenger: () => false, isCrouching: () => false, said: [], shown: [], bag: {}, got: {}, bed: null, blockPosition() { return { getX: () => Math.floor(this.x), getY: () => Math.floor(this.y), getZ: () => Math.floor(this.z) } },
      getRespawnPosition() { return this.bed && { getX: () => this.bed[1], getZ: () => this.bed[3] } }, getRespawnDimension() { return { location: () => this.bed[0] } },
      tell(m) { this.said.push(m) }, setStatusMessage(m) { this.status = m }, give(i) { this.got[i.id] = (this.got[i.id] || 0) + i.count } }, over))
    p.team = [p]
    w.players.push(p)
    return p
  }
  const naib = (at, dim) => { const en = Object.assign(entity({ x: at, type: 'easy_npc:humanoid', tags: tags(['dune_npc_fremen_naib']) }), { level }); w.entities.push(en); return en }
  const tick = n => { for (let i = 0; i < (n || 10); i++) { s.tickCount++; on.tick.forEach(f => f({ server: s })); drain() } }
  // a click on somebody. true when the game's own answer (the stall of a villager) was refused
  const touch = (p, en) => {
    let shut = false
    p.said.length = 0; p.shown.length = 0
    on.touch.forEach(f => f({ player: p, target: en, server: s, hand: 'MAIN_HAND', cancel() { shut = true } }))
    drain()
    return shut
  }
  const put = (type, list, x, z, dim) => { const en = entity({ type, x, z, tags: tags(list), level: world(dim) }); w.entities.push(en); return en }
  const slay = (en, by) => { en.hp = 0; on.death.forEach(f => f({ entity: en, source: { player: by } })) }
  // a deadly blow: true when the player is really dead, and their items on the ground
  const fell = (p, src) => {
    p.hp = 0
    let spared = false
    on.fall.forEach(f => { if (!spared) f({ entity: p, server: s, source: src || {}, cancel() { spared = true } }) })
    drain()
    if (!spared) p.bag = {}
    return !spared
  }
  const foe = p => x.duels[p.uuid] && x.duels[p.uuid].ents[0]
  const heard = (p, key) => p.said.some(m => m.key == 'dune.' + key || m.more.some(o => o.key == 'dune.' + key))   // after the name of who speaks
  // what the scripts complain about, when a test breaks something on purpose
  const quiet = () => { const said = []; ctx.console.warn = ctx.console.error = m => said.push(m); return said }
  const edit = f => { const st = x.vilLoad(s); f(st); x.vilSave(s, st) }
  return Object.assign(x, { w, s, on, quiet, edit, touch, put, world, run, player, naib, tick, slay, fell, foe, entity, heard, drain,
    tagset: tags, open: () => s.persistentData.putString('vil_on', '1'), list: () => x.vilLoad(s).list,
    button: (p, key) => p.shown.some(o => o.translate == 'dune.' + key),
    join: p => { w.players.push(p); p.said.length = 0; on.login.forEach(f => f({ server: s, player: p })); drain() },
    quit: p => { on.out.forEach(f => f({ server: s, player: p })); w.players.splice(w.players.indexOf(p), 1); drain() },
    talk: p => { p.said.length = 0; p.shown.length = 0; x.naibTalk(p); drain() },
    known: (p, n) => run(p, 'dune_villages set ' + n, true) })
}
const tests = []
const test = (name, f) => tests.push([name, f])

// ---------- rules ----------
test('places and names', b => {
  const t = boot(b), st = t.vilRead('not json')
  assert.deepEqual(JSON.parse(JSON.stringify(st)), { list: [] })
  const a = t.vilAdd(st, 'fremen_village:1,2', OPS, 10.7, 64, -3.2), c = t.vilAdd(st, 'fremen_village:9,9', OPS, 900, 64, 0)
  assert.notStrictEqual(t.vilSietch(a), t.vilSietch(c), 'two sietches share a name')
  assert.strictEqual(t.vilAdd(st, 'fremen_village:1,2', OPS, 0, 0, 0), a, 'the same place is written twice')
  assert.strictEqual(t.vilNear(st, OPS, 20, 0, 48), a)
  assert.strictEqual(t.vilNear(st, OPS, 300, 0, 48), null)
  assert.strictEqual(t.vilNear(st, 'dune:caladan', 20, 0, 48), null, 'another world')
  const seen = new Set()
  for (let i = 0; i < 40; i++) seen.add(t.vilSietch(t.vilAdd(st, 'fremen_village:' + i + ',77', OPS, i * 500, 64, 9000)))
  assert.strictEqual(seen.size, 40, 'names repeat')
  assert.strictEqual(t.vilNaib({ k: 'sietch_tabr:0,0', n: 3 }), 'Stilgar')
})
test('standing', b => {
  const t = boot(b), v = t.vilAdd(t.vilRead(''), 'fremen_village:1,1', OPS, 0, 64, 0)
  assert.strictEqual(t.vilGive(v, 'a', 1), true)
  assert.strictEqual(t.vilGive(v, 'a', 1), false, 'two gifts in one day')
  assert.strictEqual(t.vilGive(v, 'a', 2), true)
  let won = 0
  for (let i = 0; i < 9; i++) won += t.vilKill(v, 'a', 2)
  assert.strictEqual(won, t.VIL.kills, 'kills of the day are not capped')
  assert.strictEqual(t.vilTeam(v, ['a', 'nobody']), 2 * t.VIL.give + t.VIL.kills)
  t.vilMan(v, 'a').p = 99; t.vilGive(v, 'a', 3)
  assert.strictEqual(v.folk.a.p, 100, 'past 100')
  assert.deepEqual([0, 14, 15, 40, 70, 100].map(t.vilTier), [0, 0, 1, 2, 3, 3])
  const days = new Set(), talk = new Set()
  for (let d = 0; d < 7; d++) days.add(t.vilNeed(v, d)[0])
  for (let d = 0; d < 6; d++) talk.add(t.vilRumour(v, d))
  assert.strictEqual(days.size, 7); assert.strictEqual([...talk].sort().join(''), '123456')
})
test('claim refusals', b => {
  const t = boot(b), v = t.vilAdd(t.vilRead(''), 'fremen_village:1,1', OPS, 0, 64, 0)
  const who = o => Object.assign({ id: 'a', team: ['a', 'b'], era: 1, guest: true, day: 5, busy: false, suit: false, led: 0 }, o)
  const no = (o, way) => t.vilRefuse(v, who(o), way || 'fight')
  assert.strictEqual(no(), 'own')
  t.vilMan(v, 'a').p = 40
  assert.strictEqual(no(), 'team')
  t.vilMan(v, 'b').p = 30
  assert.strictEqual(no(), '')
  assert.strictEqual(no({ team: ['a'] }), 'team')
  assert.strictEqual(no({ id: 'b' }), 'own', 'a team mate alone is not known enough')
  assert.strictEqual(no({ guest: false }), 'side'); assert.strictEqual(no({ busy: true }), 'busy')
  assert.strictEqual(no({ suit: true }), 'suit'); assert.strictEqual(no({ era: 4 }), 'era')
  assert.strictEqual(no({}, 'oath'), 'era', 'no oath in the first era')
  assert.strictEqual(no({ era: 2 }, 'oath'), 'team'); v.folk.b.p = 50
  assert.strictEqual(no({ era: 2 }, 'oath'), '')
  v.folk.a.t = 5
  assert.strictEqual(no(), 'rest'); assert.strictEqual(no({ day: 7 }), 'rest'); assert.strictEqual(no({ day: 8 }), '')
  assert.strictEqual(no({ day: 2 }), '', 'a clock set back blocks for ever')
  assert.strictEqual(no({ day: 8, led: 2 }), ''); assert.strictEqual(no({ day: 8, led: 3 }), 'many')
  assert.strictEqual(t.vilRefuse({ k: 'sietch_tabr:0,0', folk: {} }, who(), 'fight'), 'place')
  assert.strictEqual(t.vilRefuse({ k: 'sietch_jacurutu:0,0', folk: {} }, who(), 'oath'), 'place')
  assert.strictEqual(t.vilWin(v, 'a', 'A', false, 8), true); assert.strictEqual(no({ day: 99 }), 'held')
  // another team: after the week of protection, once a week, never by the oath
  t.vilMan(v, 'x').p = 90
  const them = (day, way) => no({ id: 'x', team: ['x'], day, era: 2 }, way)
  assert.strictEqual(them(14), 'safe'); assert.strictEqual(them(15), ''); assert.strictEqual(them(99, 'oath'), 'held')
  v.tried = 15; assert.strictEqual(them(21), 'week'); assert.strictEqual(them(22), '')
  assert.strictEqual(t.vilWin(v, 'b', 'B', false, 9), false); assert.strictEqual(v.chief, 'a', 'a chief is replaced behind their back')
  assert.strictEqual(t.vilWin(v, 'x', 'X', true, 22, 'b'), false, 'a challenge made against somebody else'); assert.strictEqual(t.vilWin(v, 'x', 'X', true, 22, 'a'), false)
  assert.strictEqual(v.chief, 'x'); assert.strictEqual(v.lives, false, 'a dead naib is back'); assert.strictEqual(v.took, 22); assert.strictEqual(v.tried, undefined)
})
test('the numbers of an operator', b => {
  const t = boot(b), p = t.player('Ann'); t.naib(3); t.open()
  assert.strictEqual(t.run(p, 'dune_villages rule lose 5', false), false)
  t.run(p, 'dune_villages rule lose 5', true); t.run(p, 'dune_villages rule led 500', true)
  assert.strictEqual(t.VIL.lose, 5); assert.strictEqual(t.VIL.led, 20, 'past the limit'); assert.strictEqual(t.VIL.rest, 3)
  const again = boot(b); again.s.persistentData.putString('vil_rules', t.s.persistentData.d.vil_rules); again.open(); again.naib(3); again.run(again.player('Bob'), 'dune_village')
  assert.strictEqual(again.VIL.lose, 5, 'the numbers are forgotten at a restart')
  const st = { list: [] }; t.vilTell(st, 'a', 'B', 'k'); t.vilTell(st, 'a', 'C', 'k'); t.vilTell(st, 'b', 'C', 'k')
  assert.strictEqual(t.vilTold(st, 'a').length, 1); assert.strictEqual(t.vilTold(st, 'a').length, 0); assert.strictEqual(st.tell.length, 1)
})
test('chief, share and step down', b => {
  const t = boot(b), v = t.vilAdd(t.vilRead(''), 'fremen_village:1,1', OPS, 0, 64, 0), first = t.vilNaib(v)
  assert.strictEqual(t.vilShare(v, ['a'], 1), 'not_chief')
  t.vilWin(v, 'a', 'A', false)
  assert.strictEqual(t.vilShare(v, ['a', 'b'], 1), 'share_first')
  t.vilGive(v, 'b', 1)
  assert.strictEqual(t.vilShare(v, ['c'], 1), 'not_chief')
  assert.strictEqual(t.vilShare(v, ['b', 'a'], 1), ''); assert.strictEqual(t.vilShare(v, ['a', 'b'], 1), 'share_done')
  t.vilLeave(v)
  assert.notStrictEqual(t.vilNaib(v), first, 'the dead naib leads again')
  assert.strictEqual(t.vilWin(v, 'a', 'A', true), false, 'the prize is paid twice')
  const now = t.vilNaib(v); t.vilLeave(v)
  assert.strictEqual(t.vilNaib(v), now, 'a naib who swore is lost')
})
test('bounded register', b => {
  const t = boot(b), st = t.vilRead('')
  const led = t.vilAdd(st, 'fremen_village:led', OPS, 0, 64, 0); t.vilWin(led, 'chief', 'C', false)
  t.vilMan(led, 'chief').p = 0
  for (let i = 0; i < t.VIL.most + 20; i++) t.vilAdd(st, 'fremen_village:' + i, OPS, i * 400, 64, 0)
  assert.strictEqual(st.list.length, t.VIL.most); assert(st.list.includes(led), 'a village with a chief is forgotten')
  for (let i = 0; i < 90; i++) t.vilMan(led, 'u' + i).p = i + 1
  assert.strictEqual(Object.keys(led.folk).length, t.VIL.folk); assert(led.folk.chief, 'the chief is forgotten')
  st.list.forEach(v => { v.paid = true })
  assert.strictEqual(t.vilAdd(st, 'fremen_village:more', OPS, 0, 64, 9999), null)
})

// ---------- game ----------
test('open by default, closed by an operator', b => {
  const t = boot(b), p = t.player('Ann'), n = t.naib(3)
  t.talk(p); assert(t.button(p, 'vil.button'), 'closed by default')
  t.run(p, 'dune_villages off', true); n.customName = undefined; t.w.saves = 0
  t.talk(p)
  assert.strictEqual(p.said[0].key, 'entity.dune.npc_fremen_naib'); assert.strictEqual(p.shown.length, 0)
  t.run(p, 'dune_village'); assert(t.heard(p, 'vil.off'))
  t.slay(t.entity({ type: 'dune_creatures:brigand' }), p)
  assert.strictEqual(t.w.saves, 0); assert.strictEqual(n.customName, undefined)
  assert.strictEqual(t.run(p, 'dune_villages on', false), false, 'anyone may open the villages')
  t.run(p, 'dune_villages on', true); t.talk(p)
  assert(t.button(p, 'vil.button')); assert.strictEqual(p.said[0].key, 'dune.vil.naib_of')
  assert.strictEqual(n.customName.style.insertion, t.VIL_LOOK.naib)
  t.run(p, 'dune_villages off', true); t.talk(p)
  assert.strictEqual(n.customName.json.translate, 'entity.dune.npc_fremen_naib', 'the usual naib is not back')
})
test('card and gift', b => {
  const t = boot(b), p = t.player('Ann'), h = t.player('Vlad', { house: 'harkonnen' }); t.naib(3); t.open()
  t.run(p, 'dune_village')
  assert(t.heard(p, 'vil.card') && t.heard(p, 'vil.need') && t.heard(p, 'vil.goal')); assert(t.button(p, 'vil.give_button')); assert(!t.button(p, 'vil.claim_button'))
  const need = t.vilNeed(t.list()[0], 1)
  t.run(p, 'dune_village give'); assert(t.heard(p, 'vil.short'))
  p.bag[need[0]] = need[1] * 2
  t.run(p, 'dune_village give'); assert.strictEqual(p.bag[need[0]], need[1]); assert(t.heard(p, 'vil.thanks'))
  t.run(p, 'dune_village give'); assert.strictEqual(p.bag[need[0]], need[1], 'the items are taken twice'); assert(t.heard(p, 'vil.gave'))
  t.run(h, 'dune_village'); assert(t.heard(h, 'vil.side')); t.run(h, 'dune_village give'); assert(t.heard(h, 'vil.side'))
  p.x = 500; t.run(p, 'dune_village'); assert(t.heard(p, 'vil.far'))
})
test('defence', b => {
  const t = boot(b), p = t.player('Ann'); t.naib(3); t.open(); t.run(p, 'dune_village')
  for (let i = 0; i < 6; i++) t.slay(t.entity({ type: 'dune_creatures:sardaukar', x: 60 }), p)
  assert.strictEqual(t.list()[0].folk[p.uuid].p, 4)
  t.w.time += 24000
  t.slay(t.entity({ type: 'dune_creatures:sardaukar', x: 400 }), p); t.slay(t.entity({ type: 'minecraft:cow' }), p)
  assert.strictEqual(t.list()[0].folk[p.uuid].p, 4, 'a kill far away or of a beast counts')
})
test('the naib falls', b => {
  const t = boot(b), p = t.player('Ann'), q = t.player('Bob', { x: 5 }), far = t.player('Cid', { x: 3000 }), n = t.naib(3); t.open(); p.team = [p, q]; q.team = [p, q]
  t.known(q, 40); t.known(p, 40); assert(t.button(p, 'vil.claim_button')); assert(t.heard(p, 'vil.rules'))
  q.said.length = 0; far.said.length = 0
  p.suit = 'legs'; t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.no.suit')); p.suit = null
  p.shield = true; t.run(p, 'dune_village claim'); assert(!t.foe(p)); assert.strictEqual(t.list()[0].folk[p.uuid].t, undefined, 'a duel that did not start uses the day')
  p.shield = false; t.run(p, 'dune_village claim')
  assert(t.foe(p)); assert(t.heard(q, 'vil.witness')); assert(!t.heard(far, 'vil.witness'))
  assert.strictEqual(n.customName.style.insertion, t.VIL_LOOK.keeper, 'the naib stands beside their own duel')
  t.run(q, 'dune_village claim'); assert(t.heard(q, 'vil.no.busy'), 'two challenges at once')
  t.tick(); assert(t.foe(p)); const old = t.vilNaib(t.list()[0])
  q.said.length = 0; p.said.length = 0; far.said.length = 0; t.slay(t.foe(p), p); t.tick()
  const v = t.list()[0]
  assert.strictEqual(v.chief, p.uuid); assert(!v.lives)
  assert(t.heard(p, 'vil.won.death')); assert(!t.heard(p, 'vil.lost')); assert(t.heard(far, 'vil.news'))
  assert(p.said.find(m => m.key == 'dune.vil.won.death').args[0] == old)
  assert.strictEqual(p.got['dune:literjon'], 8); assert.strictEqual(p.rep, 70); assert.strictEqual(p.repTo, 'fremen')
  assert.strictEqual(n.customName.style.insertion, t.VIL_LOOK.keeper)
  t.talk(p); assert.strictEqual(p.said[0].key, 'dune.vil.keeper', 'the dead naib speaks')
  // the team feeds, the team is served once
  t.run(q, 'dune_village share'); assert(t.heard(q, 'vil.share_first'))
  const need = t.vilNeed(v, 1); q.bag[need[0]] = 99; t.run(q, 'dune_village give'); t.run(q, 'dune_village share'); assert.strictEqual(q.got['dunemm:spice'], 12)
  t.run(p, 'dune_village share'); assert(t.heard(p, 'vil.share_done')); assert.strictEqual(p.got['dunemm:spice'], undefined)
  t.run(far, 'dune_village share'); assert(t.heard(far, 'vil.far'))
  // step down, in two words, by the chief only
  t.run(q, 'dune_village leave yes'); assert(t.heard(q, 'vil.not_chief')); t.run(p, 'dune_village leave'); assert.strictEqual(t.list()[0].chief, p.uuid)
  t.run(p, 'dune_village leave yes'); assert.strictEqual(t.list()[0].chief, undefined); assert.strictEqual(n.customName.style.insertion, t.VIL_LOOK.naib)
  t.w.time += 72000; t.run(p, 'dune_village claim'); t.slay(t.foe(p), p); t.tick()
  assert.strictEqual(t.list()[0].chief, p.uuid); assert.strictEqual(p.got['dune:literjon'], 8, 'the prize is paid twice')
})
test('the claimant falls or leaves', b => {
  const t = boot(b), p = t.player('Ann'), n = t.naib(3); t.open(); t.known(p, 90); assert(t.heard(p, 'vil.price')); p.bag.water = 3
  t.run(p, 'dune_village claim'); const naib = t.foe(p); assert.strictEqual(t.fell(p), false, 'the claimant is killed'); assert.strictEqual(p.bag.water, 3); assert.strictEqual(p.hp, 20)
  assert(!t.foe(p)); assert(naib.gone, 'the naib of the duel stays'); t.tick()
  assert(t.heard(p, 'vil.lost')); assert.strictEqual(t.list()[0].chief, undefined); assert.strictEqual(t.list()[0].folk[p.uuid].p, 80, 'the price of a defeat')
  assert.strictEqual(n.customName.style.insertion, t.VIL_LOOK.naib)
  t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.no.rest')); t.w.time += 48000; t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.no.rest')); t.w.time += 24000
  t.run(p, 'dune_village claim'); t.quit(p); assert.strictEqual(Object.keys(t.duels).length, 0); assert.strictEqual(t.list()[0].folk[p.uuid].p, 70, 'leaving costs nothing')
  const q = t.player('Bob'); t.known(q, 80); t.run(q, 'dune_village claim'); assert(t.foe(q), 'a claimant who left blocks the sietch')
  // gone without a word: the duel ends by itself, nobody is told
  t.w.players.splice(t.w.players.indexOf(q), 1); t.tick(); assert(!t.foe(q))
  const r = t.player('Cid'); t.known(r, 80); t.run(r, 'dune_village claim'); assert(t.foe(r), 'a claimant who vanished blocks the sietch')
})
test('the rule is read before the fight', b => {
  const t = boot(b), p = t.player('Ann'); t.naib(3); t.open(); t.known(p, 90); p.said.length = 0; t.run(p, 'dune_village')
  const at = key => p.said.findIndex(m => m.key == 'dune.vil.' + key)
  assert(t.button(p, 'vil.claim_button')); assert(at('rules') > 0 && at('price') == at('rules') + 1 && at('price') < at('need'), 'the rule is not at the head of the card')
  assert(!p.said.some(m => m.tint == 'red'), 'a red line leaves the window of dune_ui')
})
test('one word for a defeat', b => {
  const t = boot(b), p = t.player('Ann'); t.naib(3); t.open(); t.known(p, 90)
  t.run(p, 'dune_village claim'); t.fell(p); t.tick(); assert(t.heard(p, 'vil.lost')); assert(!t.heard(p, 'duel.lost'), 'told to ask again at once')
  assert(t.duelStart(t.s, p, 'jamis', () => {})); t.fell(p); t.tick(); assert(t.heard(p, 'duel.lost'), 'the other duels lost their word')
})
test('only the duels of a village spare', b => {
  const t = boot(b), p = t.player('Ann'); t.naib(3); t.open(); t.known(p, 80); p.bag.water = 3
  assert.strictEqual(t.fell(p), true, 'an ordinary death is spared'); p.hp = 20; p.bag.water = 3
  assert(t.duelStart(t.s, p, 'jamis', () => {})); assert.strictEqual(t.fell(p), true, 'the duel with Jamis no longer kills'); t.tick(); p.hp = 20
  t.run(p, 'dune_village claim'); assert(t.foe(p)); assert.strictEqual(t.fell(p, 'genericKill'), true, 'the command kill is refused')
})
test('a sietch is taken from its chief', b => {
  const t = boot(b), p = t.player('Ann'), q = t.player('Bob', { x: 5 }); t.naib(3); t.open(); t.known(p, 80); t.known(q, 80)
  t.run(p, 'dune_village claim'); t.slay(t.foe(p), p); t.tick(); assert.strictEqual(t.list()[0].chief, p.uuid)
  t.run(q, 'dune_village'); assert(t.heard(q, 'vil.no.safe')); assert(!t.button(q, 'vil.retake_button')); t.run(q, 'dune_village claim'); assert(!t.foe(q))
  t.w.time += 7 * 24000; t.run(q, 'dune_village'); assert(t.button(q, 'vil.retake_button')); assert(t.heard(q, 'vil.rules_champ')); assert(!t.button(q, 'vil.share_button'))
  t.quit(p); p.said.length = 0
  t.run(q, 'dune_village claim'); assert.strictEqual(t.duels[q.uuid].key, 'sietch_champ')
  t.foe(q).hp = 9; t.tick(); const v = t.list()[0]
  assert.strictEqual(v.chief, q.uuid); assert(t.heard(q, 'vil.won.champ')); assert.strictEqual(q.got['dune:literjon'], undefined, 'a retaken sietch pays the welcome gift')
  assert.strictEqual(v.folk[p.uuid].p, 80, 'the old chief loses their name')
  t.join(p); assert(t.heard(p, 'vil.taken')); t.quit(p); t.join(p); assert(!t.heard(p, 'vil.taken'), 'told twice')
  // the first chief comes back a week later and fails: nobody may try again that week
  t.w.time += 7 * 24000; t.run(p, 'dune_village claim'); assert(t.foe(p)); t.fell(p); assert.strictEqual(t.list()[0].chief, q.uuid)
  t.w.time += 3 * 24000; t.known(p, 90); t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.no.week'))
  t.w.time += 4 * 24000; q.said.length = 0; t.run(p, 'dune_village claim'); t.foe(p).hp = 9; t.tick(); assert(t.heard(q, 'vil.taken'), 'a chief who is there is not told')
})
test('three villages for a team', b => {
  const t = boot(b), p = t.player('Ann'), q = t.player('Bob'); p.team = q.team = [p, q]; t.open()
  for (let i = 0; i < 4; i++) {
    p.x = i * 600; t.naib(p.x + 3); t.known(p, 80)
    // the third is won by a team mate while the first claimant fights for the fourth
    t.run(p, 'dune_village claim')
    if (i < 2) { t.slay(t.foe(p), p); t.tick() }
    if (i == 2) { assert(t.foe(p)); q.x = 1800; t.naib(1803); t.known(q, 80); t.run(q, 'dune_village claim'); assert(t.heard(q, 'vil.no.many'), 'a running challenge is not counted'); t.slay(t.foe(p), p); t.tick() }
  }
  assert(t.heard(p, 'vil.no.many')); assert(!t.foe(p)); assert.strictEqual(t.list().filter(v => v.chief).length, 3)
  p.more = 1; t.run(p, 'dune_village claim'); assert(t.foe(p), 'a region master may lead a fourth')
})
test('later eras', b => {
  let t = boot(b), p = t.player('Ann'), n = t.naib(3); t.w.era = 2; t.open(); t.known(p, 80)
  assert(t.heard(p, 'vil.rules_yield')); t.run(p, 'dune_village oath'); assert(t.heard(p, 'vil.no.team'))
  t.run(p, 'dune_village claim'); t.foe(p).hp = 9; t.tick()
  assert(t.heard(p, 'vil.won.yield')); assert.strictEqual(t.list()[0].lives, true); assert.strictEqual(n.customName.style.insertion, t.VIL_LOOK.naib, 'a naib who lives is replaced')
  t = boot(b); p = t.player('Ann'); t.naib(3); t.w.era = 3; t.open(); t.known(p, 95); t.run(p, 'dune_village oath')
  assert(t.heard(p, 'vil.won.oath')); assert(!t.foe(p)); t.run(p, 'dune_village'); assert(t.heard(p, 'vil.sworn_to'))
  t = boot(b); p = t.player('Ann'); t.naib(3); t.w.era = 4; t.open(); t.known(p, 95); assert(!t.button(p, 'vil.claim_button'))
  t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.no.era')); assert(!t.foe(p))
})
test('Tabr belongs to Stilgar', b => {
  const t = boot(b), p = t.player('Ann'), n = t.naib(3); t.w.places.push({ k: 'sietch_tabr:0,0', x: 0, z: 0, r: 60 }); t.open(); t.known(p, 100)
  assert.strictEqual(t.list()[0].k, 'sietch_tabr:0,0'); assert(!t.button(p, 'vil.claim_button'))
  t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.no.place')); assert(!t.foe(p))
  t.talk(p); assert.strictEqual(p.said[0].key, 'entity.dune.npc_fremen_naib'); assert.strictEqual(n.customName.json.translate, 'entity.dune.npc_fremen_naib')
})
test('a Create parcel', b => {
  const t = boot(b), p = t.player('Ann'); t.naib(3); t.open(); t.run(p, 'dune_village'); assert(t.heard(p, 'vil.parcel'))
  const v = t.list()[0], own = () => (t.list()[0].folk[p.uuid] || { p: 0 }).p, [id, n] = t.vilNeed(v, 1)
  const give = (address, box) => { p.mainHandItem = { address, box, n: 1, isEmpty() { return this.n < 1 }, shrink(k) { this.n -= k } }; t.run(p, 'dune_village give'); return p.mainHandItem.n }
  p.bag[id] = 64
  assert.strictEqual(give('elsewhere', [[id, n * 2]]), 1); assert(t.heard(p, 'cl.no.address'))
  assert.strictEqual(give('UMBU ', [[id, n]]), 1); assert(t.heard(p, 'vil.short'))
  assert.strictEqual(give('umbu', [[id, n * 2], ['minecraft:dirt', 1]]), 1); assert(t.heard(p, 'cl.no.goods'))
  assert.strictEqual(give('umbu', [[id, n * 2 + 1]]), 1); assert.strictEqual(own(), 0); assert.strictEqual(p.bag[id], 64, 'the bag was emptied')
  assert.strictEqual(give('umbu', [[id, n], [id, n]]), 0); assert.strictEqual(own(), 12)
  assert.strictEqual(give('umbu', [[id, n * 2]]), 1, 'a second parcel the same day'); assert(t.heard(p, 'vil.gave')); assert.strictEqual(own(), 12)
  t.w.time += 24000; const next = t.vilNeed(v, 2); assert.strictEqual(give('umbu', [[next[0], next[1] * 2]]), 0); assert.strictEqual(own(), 24)
})
test('no tick and a bounded save', b => {
  const t = boot(b), p = t.player('Ann'); t.naib(3); t.open(); t.known(p, 10)
  const saves = t.w.saves; t.w.ran.length = 0; t.tick(400)
  assert.strictEqual(t.w.saves, saves); assert.strictEqual(t.w.ran.length, 0, 'something works at each tick')
  assert(!/ServerEvents\.tick|LevelEvents/.test(read('dune_villages.js')))
})

// ---------- Caladan ----------
const SEA = 'dune:caladan'
// a hamlet: the player beside a fisher, the steward put back by the second look
function hamlet(b, over) {
  const t = boot(b), p = t.player('Ann', Object.assign({ level: t.world(SEA), x: 10 }, over)); t.open()
  t.w.built.push({ tag: 'caladan_hamlet', x: 8, z: 8, r: 20 }); t.fish = [t.put('minecraft:villager', ['caladan'], 12, 0, SEA), t.put('minecraft:villager', ['caladan'], 16, 0, SEA)]
  t.fish.forEach((en, i) => { en.uuid = 'fisher-000' + i }); t.tick(400)
  t.steward = () => t.w.entities.filter(e => e.tags.contains('dune_npc_caladan_steward'))
  return Object.assign(t, { p, v: () => t.list().find(v => t.vilHouse(v) == 'atreides') })
}
const solve = t => { t.run(t.p, 'dune_village claim'); t.fish.forEach(en => t.touch(t.p, en)); return t.vilThief(t.vilCase(t.v(), String(t.p.uuid))) }
test('the steward of Caladan', b => {
  const t = hamlet(b), { p } = t
  assert.strictEqual(t.steward().length, 1); t.tick(1200); assert.strictEqual(t.steward().length, 1, 'a steward too many')
  t.steward()[0].discard(); t.tick(200); assert.strictEqual(t.steward().length, 0, 'the entities may still be loading'); t.tick(200); assert.strictEqual(t.steward().length, 1); assert.strictEqual(t.list().length, 1)
  t.touch(p, t.steward()[0]); assert(t.heard(p, 'vil.atreides.greet.0')); assert(t.button(p, 'vil.v.button'))
  assert.strictEqual(t.steward()[0].customName.style.insertion, 'dune:atreides/aristocrat')
  assert(!t.touch(p, t.fish[0]), 'without an affair the fisher keeps their stall')
  p.house = 'harkonnen'; t.touch(p, t.steward()[0]); assert(t.heard(p, 'vil.v.side')); assert(!t.run(p, 'dune_village claim') || !t.vilCase(t.v(), p.uuid))
})
test('the affair of Caladan', b => {
  const t = hamlet(b), { p } = t
  t.known(p, 30); t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.no.own'))
  t.known(p, 80); assert(t.button(p, 'vil.atreides.claim_button')); t.run(p, 'dune_village name 1'); assert(t.heard(p, 'vil.v.no.case'))
  t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.atreides.open')); assert(!t.foe(p), 'nobody fights on Caladan')
  t.run(p, 'dune_village name 1'); assert(t.heard(p, 'vil.atreides.no.clues'))
  assert(t.touch(p, t.fish[0])); assert(!t.touch(p, t.fish[0]), 'one fisher, one clue'); assert(t.touch(p, t.fish[1]))
  const n = t.vilThief(t.vilCase(t.v(), p.uuid))
  t.run(p, 'dune_village name ' + (n + 1)); assert(t.heard(p, 'vil.atreides.letter')); assert(!t.v().chief, 'the Duke has not spoken')
  t.run(p, 'dune_village claim'); assert(!t.v().chief)
  const officer = t.put('easy_npc:humanoid', ['dune_npc_atreides_officer'], 30, 0, SEA)
  t.touch(p, officer); assert(t.heard(p, 'vil.atreides.duke')); t.touch(p, officer); assert.strictEqual(p.said.length, 0)
  t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.atreides.won.trust')); assert.strictEqual(t.v().chief, p.uuid); assert.strictEqual(t.v().lives, true)
  assert.strictEqual(p.got['dune:solari'], 40); assert.strictEqual(p.repTo, 'atreides')
  // another team: a new affair, once the protection is over
  const q = t.player('Bob', { level: t.world(SEA), x: 10 }); t.known(q, 80); t.run(q, 'dune_village claim'); assert(t.heard(q, 'vil.no.safe'))
  t.w.time += 7 * 24000; t.run(q, 'dune_village claim'); t.fish.forEach(en => t.touch(q, en))
  t.run(q, 'dune_village name ' + (t.vilThief(t.vilCase(t.v(), q.uuid)) + 1)); t.touch(q, officer); t.run(q, 'dune_village claim')
  assert(t.heard(q, 'vil.atreides.won.retrust')); assert.strictEqual(t.v().chief, q.uuid); assert(!q.got['dune:solari'], 'the prize twice')
})
test('a wrong name on Caladan', b => {
  const t = hamlet(b), { p } = t; t.known(p, 80)
  const n = solve(t); t.run(p, 'dune_village name ' + ((n + 1) % 3 + 1)); assert(t.heard(p, 'vil.v.cost'))
  assert.strictEqual(t.v().folk[p.uuid].p, 70); t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.atreides.no.rest'))
  t.w.time += 3 * 24000; t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.atreides.open'))
})
test('who answers the letter', b => {
  [[1, true, 'orders'], [2, true, 'gurney'], [3, false, 'gurney']].forEach(([era, fell, who]) => {
    const t = hamlet(b), { p } = t; t.known(p, 80); t.w.era = era; if (fell) p.persistentData.putString('story_atreides_betrayal', '1')
    t.run(p, 'dune_village name ' + (solve(t) + 1)); t.touch(p, t.put('easy_npc:humanoid', ['dune_npc_atreides_officer'], 30, 0, SEA)); assert(t.heard(p, 'vil.atreides.' + who))
  })
  const t = hamlet(b); t.w.era = 4; t.known(t.p, 80); t.run(t.p, 'dune_village claim'); assert(t.heard(t.p, 'vil.no.era'))
})
test('two claimants on Caladan', b => {
  const t = hamlet(b), { p } = t, q = t.player('Bob', { level: t.world(SEA), x: 10 }), officer = t.put('easy_npc:humanoid', ['dune_npc_atreides_officer'], 30, 0, SEA)
  t.known(p, 80); t.known(q, 80)
  ;[p, q].forEach(o => { t.run(o, 'dune_village claim'); t.fish.forEach(en => t.touch(o, en)); t.run(o, 'dune_village name ' + (t.vilThief(t.vilCase(t.v(), o.uuid)) + 1)); t.touch(o, officer) })
  t.run(p, 'dune_village claim'); t.run(q, 'dune_village claim'); assert.strictEqual(t.v().chief, p.uuid, 'the seal of an older affair took the village')
})
test('nobody left to ask', b => {
  const t = hamlet(b), { p } = t; t.known(p, 80); t.fish.forEach(en => en.discard()); t.run(p, 'dune_village claim'); t.run(p, 'dune_village')
  assert.strictEqual(t.vilCase(t.v(), p.uuid).by.length, 2, 'the affair is stuck without fishers')
})
test('a seat and its people', b => {
  const t = boot(b), p = t.player('Ann', { level: t.world(SEA) }); t.open()
  t.w.built.push({ tag: 'seat_atreides_caladan_3', x: 0, z: 0, r: 23 })
  const mark = (kind, x, z) => t.put('minecraft:marker', ['dune_seat', kind], x, z, SEA)
  t.tick(600); assert.strictEqual(t.list().length, 0, 'the hall was not loaded')
  mark('seat_chief', 1, -9); mark('seat_guard', -3, -9); mark('seat_guard', 5, -9); mark('seat_folk', 8, 4); mark('seat_duel', 0, 0); t.tick(400)
  const all = () => t.w.entities.filter(e => e.type != 'minecraft:marker' && e.tags.contains), st = all().find(e => e.tags.contains('dune_npc_caladan_steward'))
  assert(st); assert.deepEqual([st.x, st.z], [1, -9], 'the steward is not at their place')
  const count = tag => all().filter(e => e.tags.contains(tag)).length
  assert.strictEqual(count('dune_seat_guard'), 2); assert.strictEqual(count('caladan'), 1)
  st.discard(); t.tick(400); assert.strictEqual(count('dune_npc_caladan_steward'), 1); assert.strictEqual(count('dune_seat_guard'), 2, 'guards without end')
  const v = t.list()[0]; assert.strictEqual(t.vilSize(v), 3)
  p.z = -7; t.known(p, 80); assert(t.heard(p, 'vil.size.3')); v.folk = t.list()[0].folk; v.chief = p.uuid; v.name = 'Ann'; v.folk[p.uuid].g = 1; t.s.persistentData.putString('dune_villages', JSON.stringify({ list: [v] }))
  t.run(p, 'dune_village share'); assert.strictEqual(p.got['minecraft:cooked_cod'], 24, 'a capital gives three times the share')
})

// ---------- Giedi Prime ----------
const SOOT = 'dune:giedi_prime'
// a seat of the House: its overseer, its worker, and the clear floor of the duels
function works(b, over) {
  const t = boot(b), p = t.player('Ann', Object.assign({ level: t.world(SOOT), house: 'harkonnen', z: -7 }, over)); t.open()
  t.w.built.push({ tag: 'seat_harkonnen_giedi_prime_1', x: 0, z: 0, r: 23 })
  ;[['seat_chief', 1, -9], ['seat_folk', 8, 4], ['seat_duel', 0, 14]].forEach(([kind, x, z]) => t.put('minecraft:marker', ['dune_seat', kind], x, z, SOOT))
  t.tick(400)
  t.boss = () => t.w.entities.find(e => e.tags.contains('dune_npc_giedi_overseer'))
  return Object.assign(t, { p, v: () => t.list().find(v => t.vilHouse(v) == 'harkonnen') })
}
const odd = (t, p) => t.vilLedger(t.vilCase(t.v(), p.uuid)).findIndex(l => l.made != l.sent + l.lost) + 1
const prove = (t, p) => { t.run(p, 'dune_village claim'); t.run(p, 'dune_village name ' + odd(t, p)) }
test('the ledger', () => {
  const t = boot(), at = new Set()
  for (let n = 0; n < 5000; n++) {
    const lines = t.vilLedger({ n }), bad = lines.filter(l => l.made != l.sent + l.lost)
    assert.strictEqual(lines.length, 4); assert.strictEqual(bad.length, 1, 'false lines for ' + n); assert(lines.every(l => l.sent > 0 && l.lost > 0 && l.sent < l.made))
    at.add(lines.indexOf(bad[0]))
  }
  assert.strictEqual(at.size, 4)
})
test('the overseer of Giedi Prime', b => {
  const t = works(b), { p } = t
  assert(t.boss()); assert.strictEqual(t.w.entities.filter(e => e.tags.contains('dune_seat_folk')).length, 1, 'no worker')
  t.touch(p, t.boss()); assert(t.heard(p, 'vil.harkonnen.greet.0')); assert.strictEqual(t.boss().customName.style.insertion, 'dune:harkonnen/aristocrat')
  p.z = -7; t.run(p, 'dune_village'); assert(t.heard(p, 'vil.harkonnen.need'))
  ;['atreides', 'fremen'].forEach(h => { p.house = h; t.touch(p, t.boss()); assert(t.heard(p, 'vil.v.side'), h) })
})
test('only brigands count on Giedi Prime', b => {
  const t = works(b), { p } = t; t.known(p, 20)
  t.slay(t.entity({ type: 'dune_creatures:harkonnen_trooper', level: t.world(SOOT) }), p); assert.strictEqual(t.v().folk[p.uuid].p, 20)
  t.slay(t.entity({ type: 'dune_creatures:brigand', level: t.world(SOOT) }), p); assert(t.v().folk[p.uuid].p > 20)
})
test('the knife', b => {
  const t = works(b), { p } = t, q = t.player('Bob', { level: t.world(SOOT), house: 'harkonnen', x: 5, z: -7 })
  t.known(p, 30); t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.no.own'))
  t.known(p, 80); assert(t.button(p, 'vil.harkonnen.claim_button')); t.run(p, 'dune_village claim')
  assert(t.heard(p, 'vil.harkonnen.open')); assert(t.heard(p, 'vil.harkonnen.line')); assert(!t.foe(p), 'the knife before the ledger')
  const old = t.vilNaib(t.v()); t.run(p, 'dune_village name ' + odd(t, p)); assert(t.heard(p, 'vil.harkonnen.right')); assert(t.button(p, 'vil.harkonnen.knife_button')); assert(!t.foe(p))
  p.z = -7; q.said.length = 0; t.run(p, 'dune_village claim')
  const d = t.duels[p.uuid]; assert.strictEqual(d.key, 'overseer_yield'); assert(t.heard(q, 'vil.harkonnen.witness'))
  assert.deepEqual([d.x, d.z], [0, 14], 'not on the floor of the duels'); assert.deepEqual(Array.from(d.last), [0, 64, 14])
  // a defeat: spared, and the proof is still worth something after the rest
  t.fell(p); t.tick(); assert(p.hp > 0); assert.strictEqual(t.v().folk[p.uuid].p, 70); p.x = 0; p.z = -7
  t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.harkonnen.no.rest')); assert(!t.foe(p))
  t.w.time += 3 * 24000; t.run(p, 'dune_village claim'); assert.strictEqual(t.duels[p.uuid].key, 'overseer_yield', 'the proof was lost'); p.z = 14
  t.foe(p).hp = 9; t.tick(); assert(t.heard(p, 'vil.harkonnen.won.yield')); assert.strictEqual(t.v().chief, p.uuid); assert.strictEqual(t.v().lives, true); assert.strictEqual(t.vilNaib(t.v()), old)
  assert.strictEqual(p.got['dune:solari'], 40); assert.strictEqual(p.repTo, 'harkonnen')
  // the next one meets the hired blade, not a ledger
  q.z = -7; t.known(q, 80); t.w.time += 7 * 24000; t.run(q, 'dune_village'); assert(t.button(q, 'vil.harkonnen.retake_button')); assert(t.heard(q, 'vil.harkonnen.rules_champ')); assert(t.heard(q, 'vil.price'))
  t.run(q, 'dune_village claim'); assert.strictEqual(t.duels[q.uuid].key, 'overseer_champ'); q.z = 14; t.foe(q).hp = 9; t.tick()
  assert(t.heard(q, 'vil.harkonnen.won.champ')); assert.strictEqual(t.v().chief, q.uuid); assert(!q.got['dune:solari'], 'the prize twice')
})
test('the overseer of a factory stands inside its gate', b => {
  ;[['NONE', 0, 4], ['CLOCKWISE_90', -4, 0], ['CLOCKWISE_180', 0, -4], ['COUNTERCLOCKWISE_90', 4, 0]].forEach(([turn, x, z]) => {
    const t = boot(b); t.player('Ann', { level: t.world(SOOT), house: 'harkonnen', x: 20, z: -20 }); t.open()
    t.w.built.push({ tag: 'giedi_factory', x: 0, z: 0, r: 31, turn }); t.tick(400)
    const boss = t.w.entities.find(e => e.tags.contains('dune_npc_giedi_overseer'))
    assert(boss, 'nobody'); assert.deepEqual([boss.x, boss.y, boss.z], [x + 0.5, 64, z + 0.5], turn)
  })
})
test('a proof is worth nothing against the next overseer', b => {
  const t = works(b), { p } = t, q = t.player('Bob', { level: t.world(SOOT), house: 'harkonnen', x: 500 }); t.known(p, 80); prove(t, p)
  const v = JSON.parse(JSON.stringify(t.v())), same = JSON.parse(JSON.stringify(v))
  assert(t.vilCase(v, p.uuid)); t.vilWin(v, q.uuid, 'Bob', false, 3); assert(!t.vilCase(v, p.uuid)); t.vilLeave(v); assert(!t.vilCase(v, p.uuid), 'an old proof against the heir')
  t.vilOpen(v, p.uuid, 9); assert(t.vilCase(v, p.uuid))
  t.vilWin(same, q.uuid, 'Bob', true, 3); t.vilOpen(same, p.uuid, 4); assert(t.vilCase(same, p.uuid)); t.vilLeave(same); assert(!t.vilCase(same, p.uuid))
  t.vilWin(same, q.uuid, 'Bob', true, 20); assert(!t.vilCase(same, p.uuid), 'the same chief back in the chair')
})
test('a wrong shift', b => {
  const t = works(b), { p } = t; t.known(p, 80); t.run(p, 'dune_village claim')
  t.run(p, 'dune_village name 9'); assert(t.vilCase(t.v(), p.uuid), 'a shift that does not exist')
  t.run(p, 'dune_village name ' + (odd(t, p) % 4 + 1)); assert(t.heard(p, 'vil.harkonnen.wrong')); assert(t.heard(p, 'vil.v.cost'))
  assert.strictEqual(t.v().folk[p.uuid].p, 70); t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.harkonnen.no.rest'))
})
test('the word of the Baron', b => {
  const t = works(b), { p } = t, officer = t.put('easy_npc:humanoid', ['dune_npc_harkonnen_officer'], 600, 0, SOOT); t.known(p, 80)
  t.touch(p, officer); assert(!t.heard(p, 'vil.harkonnen.offer'), 'an offer without a ledger')
  prove(t, p); t.run(p, 'dune_village sell'); assert(t.heard(p, 'vil.harkonnen.no.officer')); assert.strictEqual(t.vilCase(t.v(), p.uuid).s, 'proof')
  p.x = 602; t.touch(p, officer); assert(t.heard(p, 'vil.harkonnen.offer')); assert(t.button(p, 'vil.harkonnen.sell_button'))
  t.w.era = 2; t.touch(p, officer); assert(!t.heard(p, 'vil.harkonnen.offer')); t.w.era = 1
  t.run(p, 'dune_village sell'); assert(t.heard(p, 'vil.harkonnen.sold')); t.touch(p, officer); assert(!t.heard(p, 'vil.harkonnen.offer'), 'the ledger is sold twice')
  p.x = 0; p.z = -7; t.run(p, 'dune_village'); assert(t.button(p, 'vil.harkonnen.end_button')); t.run(p, 'dune_village claim'); assert.strictEqual(t.duels[p.uuid].key, 'overseer')
  p.z = 14; t.slay(t.foe(p), p); t.tick(); assert(t.heard(p, 'vil.harkonnen.won.death')); assert(!t.v().lives)
  p.z = -7; t.touch(p, t.boss()); assert(p.said[0].toString().startsWith(EN['dune.vil.harkonnen.keeper']), 'the dead overseer speaks')
})
test('the House has fallen', b => {
  const t = works(b), { p } = t; t.known(p, 80); t.w.era = 2; t.run(p, 'dune_village claim'); assert(!t.vilCase(t.v(), p.uuid)); assert(!t.foe(p))
})

// ---------- a town with a real colony ----------
function town(b, over) {
  const t = boot(b), p = t.player('Ann', Object.assign({ level: t.world(SEA), x: 32, z: 13, blockPosition: () => 0 }, over))
  t.found = () => { t.open(); t.run(p, 'dune_villages town', true); return Object.values(t.w.cols)[0] }
  t.v = () => t.list().find(v => v.k == 'town_atreides_caladan_2:0,0')
  t.crown = u => t.edit(st => { t.vilGet(st, 'town_atreides_caladan_2:0,0').chief = u })
  return Object.assign(t, { p })
}
test('a town is founded by an operator only, on a good site', b => {
  let t = town(b); const none = why => { assert(t.heard(t.p, 'vil.' + why), why); assert.strictEqual(Object.keys(t.w.cols).length, 0); assert(!t.w.ran.some(c => / run fill /.test(c)), why + ': the ground was touched') }
  t.run(t.p, 'dune_villages off', true); t.run(t.p, 'dune_villages town', true); none('off')
  t.open(); assert.strictEqual(t.run(t.p, 'dune_villages town', false), false, 'a player founds a town'); t.tick(400); assert.strictEqual(Object.keys(t.w.cols).length, 0, 'a town in the sea')
  t = town(b); t.w.sea = x => (x > 50 ? 3 : 0); t.found(); none('town.wet')
  t = town(b); t.w.ground = x => 64 + Math.floor(x / 4); t.found(); none('town.steep')
  t = town(b); t.w.close = true; t.found(); none('town.near')
  t = town(b, { level: undefined }); t.p.level = t.world('minecraft:overworld'); t.found(); none('town.world')
  // a pond is not the sea, and a few trees are not a slope
  t = town(b); t.w.sea = (x, z) => (x == 0 && z < 10 ? 3 : 0); assert(t.found())
  t = town(b); t.w.ground = (x, z) => (x == 0 && z == 13 - 13 ? 75 : 64); assert(t.found())
})
const forced = t => { const on = new Set(); t.w.ran.forEach(c => {   // chunks still held by the town or its search
  const m = /run forceload (add|remove) (-?\d+) (-?\d+)(?: (-?\d+) (-?\d+))?$/.exec(c)
  if (m) for (let x = m[2] >> 4; x <= (m[4] || m[2]) >> 4; x++) for (let z = m[3] >> 4; z <= (m[5] || m[3]) >> 4; z++) on[m[1] == 'add' ? 'add' : 'delete'](x + ',' + z)
}); return on.size }
const seek = t => JSON.parse(t.s.persistentData.getString('vil_town_seek') || '{}').atreides || {}
const wild = b => { const t = town(b); t.w.noise = () => 64; t.open(); return t }
const cols = t => Object.values(t.w.cols)
test('a town is born alone, once, far from everybody', b => {
  let t = wild(b); t.tick(200)
  assert.strictEqual(cols(t).length, 1, 'no town by itself'); assert.strictEqual(cols(t)[0].huts.length, 10); assert(t.v(), 'not in the register')
  assert(Math.hypot(t.v().x - t.p.x, t.v().z - t.p.z) > 300, 'it falls on the head of the player'); assert.deepEqual(t.w.notes, ['town|founded|atreides']); assert.strictEqual(forced(t), 0, 'chunks forced for ever')
  assert(!t.w.ran.some(c => /forceload add (\S+ ){3}/.test(c)) || t.w.ran.findIndex(c => /forceload add \S+ \S+$/.test(c)) < t.w.ran.findIndex(c => /forceload add (\S+ ){3}/.test(c)), 'the whole ground is made at once')
  t.tick(2000); assert.strictEqual(t.w.founded, 1, 'a second town'); assert.strictEqual(seek(t).end, 1)
  // deleted by an operator: it does not come back
  t.w.cols = {}; t.s.persistentData.putString('vil_towns', ''); t.tick(2000); assert.strictEqual(t.w.founded, 1, 'a deleted town comes back')
  // founded before the search existed: nothing is looked for
  t = town(b); t.found(); t.s.persistentData.putString('vil_town_seek', ''); t.w.noise = () => 64; t.w.looks = 0; t.tick(600); assert.strictEqual(t.w.looks, 0); assert.strictEqual(t.w.founded, 1)
  // nobody on Caladan, or the villages shut: no search
  t = wild(b); t.p.level = t.world('minecraft:overworld'); t.tick(600); assert.strictEqual(t.w.looks, 0, 'it looks for nobody')
  t = town(b); t.w.noise = () => 64; t.s.persistentData.putString('vil_on', '0'); t.tick(600); assert.strictEqual(t.w.looks, 0, 'it looks behind a shut gate')
})
test('the ground of a town: dry, level, wild, away from players', b => {
  const none = (t, why) => { t.tick(1000); assert.strictEqual(cols(t).length, 0, why); assert.strictEqual(forced(t), 0, why + ': chunks forced for ever'); assert(!t.w.ran.some(c => / run fill /.test(c)), why + ': the ground was touched') }
  let t = wild(b); t.w.noise = null; none(t, 'in the sea'); assert.strictEqual(t.w.ran.length, 0, 'a chunk is made for the sea'); assert.strictEqual(seek(t).n, 5 * t.TSK.spots)
  t = wild(b); t.w.noise = x => 64 + Math.floor(x / 4); none(t, 'on a slope'); assert.strictEqual(t.w.ran.length, 0, 'a chunk is made for a slope')
  t = wild(b); t.w.close = true; none(t, 'near a colony')
  // a colony whose centre is on the first spot: known from its centre, and no chunk is made for it
  t = wild(b); const f = t.tskSpot(1, t.p.x, t.p.z); t.w.centres = [[f.x + 100, f.z + 24]]; t.tick(200); assert.strictEqual(cols(t).length, 1); assert(Math.hypot(t.v().x - f.x - 100, t.v().z - f.z - 24) > 200, 'a town in a colony'); assert(!(((f.x + 23) >> 4) + ',' + ((f.z + 24) >> 4) in t.w.made), 'a chunk is made beside a colony')
  t = wild(b); t.w.lived = () => true; none(t, 'where people live'); assert.strictEqual(t.w.ran.filter(c => /forceload add/.test(c)).length, 5, 'one chunk is enough to know')
  t = wild(b); t.w.ground = x => 64 + Math.floor(x / 4); none(t, 'where the real ground is steep')
  // a second player stands on the first spot
  t = wild(b); const c = t.tskSpot(1, 32, 13), q = t.player('Bob', { level: t.world(SEA), x: c.x + 32, z: c.z + 13, blockPosition: () => 0 }); t.tick(200)
  assert.strictEqual(cols(t).length, 1); assert(Math.hypot(t.v().x - q.x, t.v().z - q.z) > 150, 'it falls on the head of the other player')
  // somebody comes while the ground is made
  t = wild(b); t.w.lived = () => { const at = seek(t).at; if (at) Object.assign(t.p, { x: at.x + 32, z: at.z + 13 }); return false }; none(t, 'under the feet of a traveller')
  // the search ends some day
  t = wild(b); t.w.noise = null; const said = t.quiet(); t.s.persistentData.putString('vil_town_seek', JSON.stringify({ atreides: { n: t.TSK.tries - 1 } })); t.tick(200); assert.strictEqual(said.length, 1); t.w.looks = 0; t.tick(1000); assert.strictEqual(t.w.looks, 0, 'it looks for ever')
})
test('the server never waits for a chunk', b => {
  // MineColonies and /forceload make the chunk they are asked about: only for one which came in the background
  const t = wild(b), run = t.s.runCommandSilent, bad = []
  t.s.runCommandSilent = c => { const m = /forceload add (-?\d+) (-?\d+)$/.exec(c); if (m && !(t.w.made[(m[1] >> 4) + ',' + (m[2] >> 4)] <= 0)) bad.push(c); return run(c) }
  t.w.far.push = q => { if (!(t.w.made[q] <= 0)) bad.push('far ' + q) }
  t.tick(200); assert.strictEqual(cols(t).length, 1); assert.deepEqual(bad, [], 'the server waits for a chunk')
})
test('the land is read little by little', b => {
  let t = wild(b)
  const step = () => { const l = t.w.later.splice(0); t.w.looks = 0; l.forEach(f => f()); return t.w.looks }
  t.s.tickCount = 256; t.w.looks = 0; t.s.tickCount++; t.on.tick.forEach(f => f({ server: t.s })); assert(t.w.looks > 0 && t.w.looks <= 2, 'the server waits for the land')
  for (let i = 0; i < 20; i++) assert(step() <= 2, 'the server waits for the land')
  // an operator founds a town while the search reads
  const c = { x: 32, z: 13 }; Object.assign(t.p, c); t.found(); t.tick(600); assert.strictEqual(t.w.founded, 1, 'two towns')
})
test('a search cut short leaves no chunk forced, and goes on', b => {
  let t = wild(b); t.s.persistentData.putString('vil_town_seek', JSON.stringify({ atreides: { n: 4, at: { x: 800, y: 0, z: 800 } } }))
  t.on.loaded.forEach(f => f({ server: t.s })); assert(t.w.ran.some(c => /forceload remove 792 773 872 853$/.test(c)), 'chunks forced after a restart'); assert.strictEqual(seek(t).n, 4); assert(!seek(t).at)
  t.tick(200); assert.strictEqual(cols(t).length, 1, 'the search is stuck')
  // the ground which never comes: given back, and the search goes on elsewhere
  t = wild(b); t.w.never = true; t.tick(200); assert.strictEqual(cols(t).length, 0); assert.strictEqual(forced(t), 0); assert.strictEqual(seek(t).n, 1); assert(!seek(t).at); t.w.never = false; t.tick(200); assert.strictEqual(cols(t).length, 1, 'stuck behind a ground which did not come')
  // a founding which breaks: no half town, and another place later
  t = wild(b); t.w.broken = 4; const said = t.quiet(); t.tick(200); assert(said.length); assert.strictEqual(cols(t).length, 0); assert.strictEqual(forced(t), 0); assert(!seek(t).end); assert.deepEqual(t.w.notes, [])
  t.w.broken = null; t.tick(200); assert.strictEqual(cols(t).length, 1, 'one failure stops the search')
})
test('the town is spoken of once in a session, until it is seen', b => {
  const t = wild(b), told = p => p.said.filter(m => m.key == 'dune.vil.town.heard.atreides').length
  t.tick(1000); assert.strictEqual(told(t.p), 1); assert(Math.hypot(t.w.where.x - t.v().x, t.w.where.z - t.v().z) < 40, 'the way to somewhere else'); assert.strictEqual(t.w.where.dim, SEA); assert.strictEqual(t.w.named, t.vilSietch(t.v()), 'the town under another name')
  const q = t.player('Bob', { level: t.world(OPS) }); t.tick(400); assert.strictEqual(told(q), 0, 'told on another world')
  // seen, and a new session
  const at = t.v(); Object.assign(t.p, { x: at.x, z: at.z }); t.tick(400); Object.assign(t.p, { x: 5000, z: 5000 }); t.p.uuid = 'u-again'; t.p.said.length = 0; t.tick(400); assert.strictEqual(told(t.p), 0, 'told to who knows it')
})
test('the town: ten huts, the House owns it, the steward speaks for it', b => {
  const t = town(b), col = t.found()
  assert(t.heard(t.p, 'vil.town.done')); assert.strictEqual(col.huts.length, 10); assert.strictEqual(t.w.laid, 10); assert.strictEqual(col.dressed, 'atreides'); assert.strictEqual(col.perm.raids, false)
  assert.deepEqual(col.perm.ranks, { [t.VIL_TOWNS.atreides.owner]: 'owner' }); assert.deepEqual(col.perm.off, ['officer BREAK_HUTS']); assert.strictEqual(col.perm.manager, false, 'an officer may type setowner')
  assert.strictEqual(t.vilSize(t.v()), 2); assert.strictEqual(t.vilHouse(t.v()), 'atreides')
  const forced = t.w.ran.filter(c => /forceload/.test(c)); assert(/ add /.test(forced[0]) && / remove /.test(forced[forced.length - 1]), 'chunks forced for ever')
  t.run(t.p, 'dune_villages town', true); assert(t.heard(t.p, 'vil.town.had')); assert.strictEqual(t.w.founded, 1)
  // a crowd of new villages does not push it out of the register
  t.edit(st => { for (let i = 0; i < t.VIL.most + 20; i++) t.vilAdd(st, 'sietch:' + i + ',9', OPS, i * 900, 64, 0) }); assert(t.v(), 'the town was forgotten')
})
test('the chief of the town is an officer, never the owner', b => {
  const t = town(b), col = t.found(), r = () => col.perm.ranks, house = t.VIL_TOWNS.atreides.owner
  t.crown('u-Ann'); assert.strictEqual(r()['u-Ann'], 'officer'); t.crown('u-Bob'); assert.strictEqual(r()['u-Ann'], 'neutral'); assert.strictEqual(r()['u-Bob'], 'officer')
  t.run(t.p, 'dune_villages off', true); assert.strictEqual(r()['u-Bob'], 'neutral', 'the gate is shut'); t.run(t.p, 'dune_villages on', true); assert.strictEqual(r()['u-Bob'], 'officer')
  t.crown(''); assert.strictEqual(r()['u-Bob'], 'neutral'); assert.strictEqual(r()[house], 'owner')
  // the real way: the affair of Caladan
  t.fish = [t.put('minecraft:villager', ['caladan'], 20, 0, SEA), t.put('minecraft:villager', ['caladan'], 24, 0, SEA)]; t.fish.forEach((en, i) => { en.uuid = 'fisher-000' + i })
  Object.assign(t.p, { x: 17, z: -1 }); t.tick(600); t.known(t.p, 80); solve(t)
  t.run(t.p, 'dune_village name ' + (t.vilThief(t.vilCase(t.v(), 'u-Ann')) + 1)); t.touch(t.p, t.put('easy_npc:humanoid', ['dune_npc_atreides_officer'], 30, 0, SEA)); t.run(t.p, 'dune_village claim')
  assert.strictEqual(t.v().chief, 'u-Ann'); assert.strictEqual(r()['u-Ann'], 'officer')
  t.run(t.p, 'dune_village'); assert(t.heard(t.p, 'vil.town.officer'))
  t.run(t.p, 'dune_village leave yes'); assert.strictEqual(r()['u-Ann'], 'neutral')
})
test('a trader from another world, one day long', b => {
  const t = town(b), G = t.TOWN_GUESTS, tag = k => t.w.entities.filter(e => e.tags.contains(k)), day = () => Math.floor(t.w.time / 24000) + 1
  const told = p => p.said.filter(m => m.key == 'dune.vil.guest.here').length, sells = () => t.w.ran.filter(c => /summon minecraft:villager .*vil_guest/.test(c))
  Object.keys(t.VIL_TOWNS).forEach(h => { const l = t.VIL_TOWNS[h]; assert(l.from.length > 1, h); l.from.forEach(o => { assert(G[o], o); assert.notStrictEqual(t.VIL_HOUSES[o].dim, t.VIL_HOUSES[h].dim, h + ': a trader from here') }) })
  const skins = path.join(DIR, '../../../pack/kubejs/assets/minecolonies/textures/entity/citizen')
  Object.keys(G).forEach(o => { const [house, job] = G[o][0].split('/'); 'abdw'.split('').forEach(v => assert(fs.existsSync(path.join(skins, house, job + 'male1_' + v + '.png')), G[o][0])); G[o][2].forEach(q => assert(q[1] <= 64 && q[2] > 0 && q[2] <= 64 && q[3] > 0, q[0])) })
  t.found(); t.tick(200); assert.strictEqual(tag('vil_guest').length, 0, 'the people of these chunks may still be loading')
  t.tick(400); assert.strictEqual(tag('vil_guest').length, 3); assert.strictEqual(tag('vil_guest_' + day()).length, 3); assert.strictEqual(told(t.p), 1)
  const law = t.VIL_TOWNS.atreides, man = () => tag('vil_guest').filter(e => e.type == 'minecraft:villager'), first = man()[0], from = law.from[day() % law.from.length]
  assert.deepEqual([first.x, first.y, first.z], [law.guest[0] + 0.5, t.v().y, law.guest[1] + 0.5]); const c = sells()[0]
  assert(c.includes('"insertion":"dune:' + G[from][0] + '"') && c.includes('"translate":"dune.vil.guest.' + from + '"') && c.includes('NoAI:1b') && c.includes('Invulnerable:1b') && c.includes('level:5'))
  assert.strictEqual((c.match(/buy:\{id:"dune:solari"/g) || []).length, G[from][2].length); G[from][2].forEach(o => assert(c.includes(`{buy:{id:"dune:solari",count:${o[2]}},sell:{id:"${o[0]}",count:${o[1]}},maxUses:${o[3]},`), o[0]))
  // the same one all day, or the stock would fill up again
  t.tick(3000); assert.strictEqual(man()[0], first); assert.strictEqual(sells().length, 1, 'the stock fills up again'); assert.strictEqual(told(t.p), 1)
  const q = t.player('Bob', { level: t.world(SEA), x: 30, z: 10, blockPosition: () => 0 }); t.tick(200); assert.strictEqual(told(q), 1); assert.strictEqual(told(t.p), 1)
  // one too many leaves; a villager of somebody else stays
  const other = t.put('minecraft:villager', ['caladan'], 25, -3, SEA), twice = t.put('minecraft:villager', ['vil_guest', 'vil_guest_' + day()], 24, -3, SEA)
  t.tick(200); assert.strictEqual(man().length, 1); assert(twice.gone || first.gone)
  // tomorrow: another one, from elsewhere
  t.w.time += 24000; t.tick(200); assert.strictEqual(tag('vil_guest').length, 3); assert.strictEqual(tag('vil_guest_' + day()).length, 3); assert(!other.gone, 'a villager of somebody else is taken away')
  assert.strictEqual(sells().length, 2); assert(!sells()[1].includes('dune.vil.guest.' + from + '"'), 'the same trader twice'); assert.strictEqual(told(t.p), 2)
  // a raid lost: no trade for a day
  const was = other.gone; t.edit(st => { st.list[0].rl = t.w.time }); t.tick(200); assert.strictEqual(tag('vil_guest').length, 0, 'trade after a raid lost'); assert.strictEqual(other.gone, was)
  t.tick(2000); assert.strictEqual(sells().length, 2); t.w.time += 24000; t.tick(200); assert.strictEqual(tag('vil_guest').length, 3, 'never trade again')
})
test('the town lives when somebody is there, and only then', b => {
  const t = town(b), col = t.found(), tools = () => col.huts.find(h => h.getSchematicName() == 'lumberjack').box
  t.p.x = 900; t.w.ran.length = 0; t.tick(1000); assert.strictEqual(col.ppl.length, 0); assert.strictEqual(col.subs.length, 0); assert.strictEqual(t.w.ran.length, 0, 'it works for nobody')
  t.p.x = 32; t.tick(200); assert.strictEqual(col.subs.length, 1); assert.strictEqual(col.ppl.length, 1, 'one arrives at a time')
  t.tick(200); assert.strictEqual(t.w.entities.filter(e => e.tags.contains('dune_npc_caladan_steward')).length, 1); t.tick(5000)
  assert.strictEqual(col.ppl.length, 14); assert.strictEqual(col.subs.length, 1); assert.strictEqual(t.w.entities.filter(e => e.tags.contains('dune_npc_caladan_steward')).length, 1, 'two stewards')
  assert.strictEqual(tools()['minecraft:stone_axe'], 2); assert(col.huts.find(h => h.getSchematicName() == 'lumberjack').asked.includes('minecraft:stone_hoe'))
  // the dead: one replaced a day. The stores: filled up again, once a day, never above the mark
  col.ppl.length = 10; tools()['minecraft:stone_axe'] = 0; t.tick(1000); assert.strictEqual(col.ppl.length, 10); assert.strictEqual(tools()['minecraft:stone_axe'], 0)
  t.w.time += 24000; t.tick(1000); assert.strictEqual(col.ppl.length, 11); assert.strictEqual(tools()['minecraft:stone_axe'], 2); assert.strictEqual(tools()['minecraft:oak_sapling'], 16)
  // deleted by an operator: forgotten, and the place is free. The colony of a player may have taken its number
  const warn = t.quiet(); col.perm.getOwner = () => 'u-Bob'; col.ppl.length = 5; t.w.time += 24000; t.crown('u-Ann'); t.tick(200); assert.strictEqual(col.ppl.length, 5, 'the colony of a player is taken for the town')
  assert(warn.length); assert.deepEqual(Object.keys(t.townLoad(t.s)), [])
})
test('a founding that breaks leaves nothing behind', b => {
  for (const how of [{ noPlan: true }, { broken: 4 }]) {
    const t = town(b); Object.assign(t.w, how); const said = t.quiet(); t.found()
    assert(t.heard(t.p, 'vil.town.failed')); assert(said.length); assert.deepEqual(Object.keys(t.w.cols), []); assert.deepEqual(Object.keys(t.townLoad(t.s)), []); assert(!t.v(), 'a village without a town')
    assert(/forceload remove/.test(t.w.ran.filter(c => /forceload/.test(c)).pop()))
    // and it can be tried again
    delete t.w.noPlan; delete t.w.broken; assert(t.found())
  }
  // a stop of the server in the middle: the chunks are let go at the next start
  const t = town(b); t.found(); const all = t.townLoad(t.s); all.atreides.hold = 1; t.s.persistentData.putString('vil_towns', JSON.stringify(all)); t.w.ran.length = 0
  t.on.loaded.forEach(f => f({ server: t.s })); assert(/forceload remove/.test(t.w.ran[0])); assert(!t.townLoad(t.s).atreides.hold)
})
test('a town is founded one hut at a time, and half a town does not outlive a stop', b => {
  for (const stop of [0, 4]) {
    const t = wild(b), huts = () => { const c = Object.values(t.w.cols)[0]; return c ? c.huts.length : 0 }
    let n = 0, turns = 0
    t.s.tickCount = 257; t.on.tick.forEach(f => f({ server: t.s }))
    while (t.w.later.length && !(stop && huts() == stop)) {
      assert(++turns < 1e5, 'it never ends')
      const plans = t.w.plans || 0; t.w.later.splice(0).forEach(f => f())
      assert(huts() - n <= 1, 'the huts are founded together'); n = huts(); assert((t.w.plans || 0) - plans <= 1, 'the plans are read together')
    }
    if (!stop) { assert.strictEqual(n, 10); assert(!t.townLoad(t.s).atreides.half, 'never whole'); assert(t.v()); continue }
    t.w.later.length = 0   // the server stops here
    const at = t.townLoad(t.s).atreides; Object.assign(t.p, { x: at.x + 32, z: at.z + 13 })
    t.s.tickCount = 331; t.w.time += 24000; t.on.tick.forEach(f => f({ server: t.s })); assert.strictEqual(Object.values(t.w.cols)[0].ppl.length, 0, 'people in half a town')
    t.on.loaded.forEach(f => f({ server: t.s }))
    assert.deepEqual(Object.keys(t.w.cols), [], 'half a town is kept'); assert.deepEqual(Object.keys(t.townLoad(t.s)), []); assert(!t.v(), 'a village without a town'); assert.strictEqual(forced(t), 0); assert(!seek(t).end, 'the search is over')
  }
})
test('the ground of the town: inside its bounds, small enough for one command', b => {
  const t = town(b), law = t.VIL_TOWNS.atreides, cmds = t.townGround(law, { x: 0, y: 64, z: 0 })
  cmds.filter(c => c.startsWith('fill')).forEach(c => { const n = c.split(' ').slice(1, 7).map(Number); assert((n[3] - n[0] + 1) * (n[4] - n[1] + 1) * (n[5] - n[2] + 1) <= 32768, c) })
  assert(cmds.filter(c => c.startsWith('fill')).every(c => { const n = c.split(' ').slice(1, 7).map(Number); return n[0] >= t.TOWN.x[0] && n[3] <= t.TOWN.x[1] && n[2] >= t.TOWN.z[0] && n[5] <= t.TOWN.z[1] }))
  // the great spruces of Caladan are over 30 blocks high: a lower cut left their tops in the air
  const cut = {}; cmds.filter(c => /minecraft:air( |$)/.test(c)).forEach(c => { const n = c.split(' ').slice(1, 7).map(Number); for (let y = n[1]; y <= n[4]; y++) cut[y] = true })
  for (let y = 65; y <= 64 + 48; y++) assert(cut[y], 'the tops of the trees stay in the air: ' + y)
  // the fisher finds water in every town: 5 by 5 and 2 deep, under no street
  const w = cmds.find(c => c.endsWith('minecraft:water')).split(' ').slice(1, 7).map(Number); assert(w[3] - w[0] >= 4 && w[5] - w[2] >= 4 && w[4] - w[1] >= 1 && w[1] > 60 && w[4] == 64)
  law.streets.forEach(r => assert(r[2] < w[0] || r[0] > w[3] || r[3] < w[2] || r[1] > w[5], 'a street in the pond'))
  law.huts.forEach(h => assert(Object.keys(t.TOWN_STOCK).concat('townhall', 'residence', 'tavern').includes(h[0]) && h[1].split('/').pop().startsWith(h[0]), h[0]))
})
test('the search: a place known from the seed is left alone before any chunk is made', b => {
  const t = boot(b); t.player('Ann', { level: t.world(SOOT), x: 32, z: 13, house: 'harkonnen', blockPosition: () => 0 }); t.w.noise = () => 64; t.w.works = () => true; t.open(); t.tick(1000)
  assert.deepEqual(Object.keys(t.w.made), [], 'chunks made for a place already taken'); assert(!t.w.founded)
  t.w.works = (x, z) => x < 0; t.tick(3000); assert.strictEqual(t.w.founded, 1, 'the free side is never found'); assert(t.list().find(o => o.k == t.VIL_TOWNS.harkonnen.k).x > 0)
})
// the two real lines of dune_landing.js which tell a camp from the scenery
test('a natural vent is not a camp, a barrel is', () => {
  const src = read('dune_landing.js'), box = { LandBlockPos: function () {}, ImmChunkPos: function () {}, ImmColonies: { getInstance: () => ({ getColonyByPosFromWorld: () => null }) }, ImmClaims: { api: () => ({ isManagerLoaded: () => false }) } }
  const free = vm.runInNewContext('(' + /function landFree[\s\S]*?\n}/.exec(src.replace(/\r/g, ''))[0] + ')', box)
  const at = (ids, own, more) => free({ getBlock: x => ({ id: ids[x] }), getChunk: () => Object.assign({ hasAnyStructureReferences: () => false, getInhabitedTime: () => 0, getBlockEntitiesPos: () => ids.map((k, i) => ({ getX: () => i, getY: () => 0, getZ: () => 0 })) }, more) }, 0, 0, own)
  const F = 'minecraft:campfire', B = 'minecraft:barrel'
  assert.deepEqual([at([]), at([F]), at([F], [F]), at([F, B], [F]), at([B]), at([], [F], { hasAnyStructureReferences: () => true }), at([], [F], { getInhabitedTime: () => 80000 })], [true, false, true, false, false, false, false])
})
// the size of a plan, read from its file
function planSize(pack, plan) {
  const root = path.join(__dirname, '..', 'mods-src', 'dune-pillards', 'src', 'main', 'resources', 'blueprints', 'dune_pillards'), raw = zlib.gunzipSync(fs.readFileSync(path.join(root, pack, plan + '.blueprint')))
  const num = k => raw.readInt16BE(raw.indexOf(k, 0, 'latin1') + k.length)
  return [num('size_x'), num('size_z')]
}
// the size of a plant, read from its structure file: a list of three numbers
function plantSize(name) {
  const raw = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'data', 'dune', 'structure', 'scenery', name + '.nbt')))
  const at = raw.indexOf(Buffer.from([9, 0, 4, 115, 105, 122, 101, 3, 0, 0, 0, 3])) + 12; assert(at > 11, name)
  return [raw.readInt32BE(at), raw.readInt32BE(at + 8)]
}
test('the plots of every town: no hut on another, on a street, on a lamp or out of bounds', b => {
  const t = town(b), packs = { atreides: 'atreides_caladan', harkonnen: 'harkonnen_giedi_prime', corrino: 'corrino_kaitain', bene_gesserit: 'bene_gesserit_wallach', salusa: 'corrino_kaitain', fremen: 'fremen_sietch', smugglers: 'smugglers_canyon' }, owners = {}
  assert.deepEqual(Object.keys(t.VIL_TOWNS), Object.keys(packs))
  Object.keys(packs).forEach(h => {
    const law = t.VIL_TOWNS[h], boxes = law.huts.map(e => { const q = planSize(packs[h], e[1]); assert(e[4] < q[0] && e[5] < q[1]); return [e[2], e[3], e[2] + q[0] - 1, e[3] + q[1] - 1, e[0]] })
    const hit = (p, q) => p[0] <= q[2] && q[0] <= p[2] && p[1] <= q[3] && q[1] <= p[3], lamps = law.lamps.map(l => [l[0], l[1], l[0], l[1], 'lamp']), stacks = (law.stacks || []).map(k => [k[0], k[1], k[0] + 2, k[1] + 2, 'stack'])
    const all = boxes.concat(lamps, stacks, law.pond ? [law.pond] : [], law.pad ? [law.pad] : [], law.slabs || [], law.cloister ? [[law.cloister[0] - 9, law.cloister[1] - 9, law.cloister[0] + 9, law.cloister[1] + 9, 'cloister']] : [], law.ring ? [[law.ring[0] - 8, law.ring[1] - 8, law.ring[0] + 8, law.ring[1] + 8, 'ring']] : [], (law.plants || []).map(q => { const d = plantSize(q[0]); return [q[1], q[2], q[1] + d[0] - 1, q[2] + d[1] - 1, q[0]] }))
    all.forEach((p, i) => {
      assert(p[0] >= t.TOWN.x[0] && p[2] <= t.TOWN.x[1] && p[1] >= t.TOWN.z[0] && p[3] <= t.TOWN.z[1], h + ': out of bounds: ' + p)
      all.slice(i + 1).forEach(q => assert(!hit(p, q), h + ': ' + p + ' on ' + q)); law.streets.forEach(q => assert(!hit(p, q), h + ': ' + p + ' on the street ' + q))
    })
    assert(!boxes.concat(lamps).some(p => hit(p, [law.steward[0], law.steward[1], law.steward[0], law.steward[1]])), h + ': the steward in a wall')
    const g = [law.guest[0], law.guest[1], law.guest[0] + 1, law.guest[1]]   // the trader and their barrels
    assert(!all.some(p => hit(p, g)), h + ': the trader in a wall'); assert(law.streets.some(q => q[0] <= g[0] && q[2] >= g[2] && q[1] <= g[1] && q[3] >= g[3]), h + ': the trader is not in a street')
    const far = Math.hypot(law.guest[0] - law.steward[0], law.guest[1] - law.steward[1]); assert(far > 4 && far < 12, h + ': the trader is not near the steward')
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'mods-src', 'dune-pillards', 'src', 'main', 'resources', 'blueprints', 'dune_pillards', packs[h], 'pack.json'), 'utf8')).name, law.pack)
    assert(law.k.startsWith(t.VIL_HOUSES[h].town + ':')); assert(!owners[law.owner], 'two Houses, one owner'); owners[law.owner] = 1
    law.huts.forEach(e => assert(+e[1].slice(-1) >= 3, h + ': an empty hall: ' + e[1]))   // the furniture comes with the levels
    const beds = { tavern: 4, guardtower: 1 }, room = law.huts.reduce((n, e) => n + (e[0] == 'residence' ? +e[1].slice(-1) : beds[e[0]] || 0), 0); assert(room >= t.TOWN.people - 3, h + ': no beds: ' + room)
  })
})
test('the works of Giedi Prime: born by itself, its own ground, its own overseer', b => {
  const t = boot(b), p = t.player('Ann', { level: t.world(SOOT), x: 32, z: 13, house: 'harkonnen', blockPosition: () => 0 }), law = t.VIL_TOWNS.harkonnen; t.w.noise = () => 64; t.open(); t.tick(400)
  const col = Object.values(t.w.cols)[0], v = t.list().find(o => o.k == law.k); assert(col && v, 'no town on Giedi Prime'); assert.strictEqual(t.w.founded, 1)
  assert.deepEqual([...t.w.scenery], ['minecraft:campfire'], 'a natural vent taken for a camp')
  assert.strictEqual(col.huts.length, 13); assert.strictEqual(col.dressed, 'harkonnen'); assert.deepEqual(col.perm.ranks, { [law.owner]: 'owner' }); assert.strictEqual(v.dim, SOOT); assert.strictEqual(t.vilHouse(v), 'harkonnen'); assert.strictEqual(t.vilSize(v), 2)
  assert(t.w.ran.filter(c => / (fill|setblock|forceload) /.test(c)).every(c => c.includes('in ' + SOOT)), 'the ground of another world'); assert.deepEqual(t.w.notes, ['town|founded|harkonnen'])
  const cmds = t.townGround(law, { x: 0, y: 64, z: 0 }); assert(!cmds.some(c => /water|grass|dirt|undefined/.test(c)), 'a garden on Giedi Prime')
  assert.strictEqual(cmds.filter(c => c.includes('signal_fire=true')).length, 3); law.stacks.forEach(k => assert(cmds.includes(`setblock ${k[0] + 1} ${65 + k[2]} ${k[1] + 1} minecraft:campfire[lit=true,signal_fire=true]`), 'a fire beside its stack'))
  t.tick(1000); assert.strictEqual(p.said.filter(m => m.key == 'dune.vil.town.heard.harkonnen').length, 1); assert.strictEqual(t.w.named, t.vilSietch(v))
  // and who knows both worlds hears of both towns
  p.level = t.world(SEA); t.tick(1400); assert.strictEqual(p.said.filter(m => m.key == 'dune.vil.town.heard.atreides').length, 1, 'the second town is never spoken of')
  p.level = t.world(SOOT); Object.assign(p, { x: v.x, z: v.z }); t.tick(4000); const tools = n => col.huts.find(h => h.getSchematicName() == n).box
  assert.strictEqual(col.ppl.length, 14); assert.strictEqual(tools('miner')['minecraft:stone_pickaxe'], 2); assert.strictEqual(tools('smeltery')['minecraft:raw_iron'], 16); assert.strictEqual(t.w.entities.filter(e => e.tags.contains('dune_npc_giedi_overseer')).length, 1)
})
test('the port of the smugglers: the second town of Arrakis, far from the first, a ship on its pad', b => {
  const t = boot(b), p = t.player('Ann', { level: t.world(OPS), x: 32, z: 13, house: 'smugglers', blockPosition: () => 0 }), law = t.VIL_TOWNS.smugglers; t.w.noise = () => 64; t.open(); t.tick(1200)
  const find = h => t.list().find(o => o.k == t.VIL_TOWNS[h].k), v = find('smugglers'), other = find('fremen'), col = Object.values(t.w.cols).find(c => c.perm.ranks[law.owner]); assert(col && v && other, 'one town only on Arrakis'); assert.strictEqual(t.w.founded, 2)
  const at = JSON.parse(t.s.persistentData.getString('vil_towns')); assert(Math.hypot(at.smugglers.x - at.fremen.x, at.smugglers.z - at.fremen.z) >= 200, 'two towns in one place: ' + JSON.stringify(at))
  assert.strictEqual(col.huts.length, 12); assert.strictEqual(col.dressed, 'smugglers'); assert.deepEqual(col.perm.ranks, { [law.owner]: 'owner' }); assert.strictEqual(v.dim, OPS); assert.strictEqual(t.vilHouse(v), 'smugglers'); assert.strictEqual(t.vilSize(v), 2)
  const cmds = t.townGround(law, { x: 0, y: 64, z: 0 }), nth = re => cmds.findIndex(c => re.test(c)); assert(!cmds.some(c => /undefined|NaN|water|grass|dirt|_toile/.test(c)), 'open water, a lawn or a colour in a port of smugglers')
  // the ship: inside its pad, on its feet, after the ground was cleared
  const q = plantSize('../' + law.ship[0]), pad = law.pad; assert(law.ship[1] >= pad[0] && law.ship[2] >= pad[1] && law.ship[1] + q[0] - 1 <= pad[2] && law.ship[2] + q[1] - 1 <= pad[3], 'the ship beside its pad')
  assert(cmds.includes(`fill ${pad[0]} 64 ${pad[1]} ${pad[2]} 64 ${pad[3]} minecraft:polished_tuff`), 'no pad'); assert(nth(/place template dune:block_frigate_smugglers 20 65 -27/) > cmds.map(c => /air$/.test(c)).lastIndexOf(true), 'no ship, or cut again')
  assert.strictEqual(cmds.filter(c => c.includes('waxed_exposed_cut_copper')).length, law.slabs.length, 'no boxes')
  t.tick(1400); assert.strictEqual(p.said.filter(m => m.key == 'dune.vil.town.heard.smugglers').length, 1); assert.strictEqual(p.said.filter(m => m.key == 'dune.vil.town.heard.fremen').length, 1)
  Object.assign(p, { x: v.x, z: v.z }); t.tick(4000); assert.strictEqual(col.ppl.length, 14); assert.strictEqual(t.w.entities.filter(e => e.tags.contains('dune_npc_smuggler_captain')).length, 1, 'no captain')
  // an operator founds the one which is missing, then is told that both are there
  const u = boot(b), o = u.player('Ben', { level: u.world(OPS), x: 0, z: 0, blockPosition: () => 0 }); u.open(); const mine = () => Object.keys(JSON.parse(u.s.persistentData.getString('vil_towns') || '{}'))
  u.run(o, 'dune_villages town', true); u.tick(400); assert(mine().includes('fremen')); Object.assign(o, { x: 5000, z: 5000 })
  if (!mine().includes('smugglers')) { u.run(o, 'dune_villages town', true); u.tick(400) }
  assert(mine().includes('smugglers'), 'the second town of a world cannot be asked for'); u.run(o, 'dune_villages town', true); assert(u.heard(o, 'vil.town.had'))
})
test('the garden town of Kaitain: born by itself, on one axis, with its bailiff', b => {
  const KAI = 'dune:kaitain', t = boot(b), p = t.player('Ann', { level: t.world(KAI), x: 32, z: 13, house: 'corrino', blockPosition: () => 0 }), law = t.VIL_TOWNS.corrino; t.w.noise = () => 64; t.open(); t.tick(400)
  const col = Object.values(t.w.cols)[0], v = t.list().find(o => o.k == law.k); assert(col && v, 'no town on Kaitain'); assert.strictEqual(t.w.founded, 1)
  assert.strictEqual(col.huts.length, 12); assert.strictEqual(col.dressed, 'corrino'); assert.deepEqual(col.perm.ranks, { [law.owner]: 'owner' }); assert.strictEqual(v.dim, KAI); assert.strictEqual(t.vilHouse(v), 'corrino'); assert.strictEqual(t.vilSize(v), 2)
  assert(t.w.ran.filter(c => / (fill|setblock|forceload|place) /.test(c)).every(c => c.includes('in ' + KAI)), 'the ground of another world'); assert.strictEqual(t.w.ran.filter(c => c.includes('place template')).length, law.plants.length)
  const cmds = t.townGround(law, { x: 0, y: 64, z: 0 }); assert(!cmds.some(c => /undefined|NaN/.test(c)))
  // what is left of the axis is also right of it: slabs, water, walks, the trees along them
  const twin = list => list.forEach(r => assert(list.some(q => q[0] == 64 - r[2] && q[2] == 64 - r[0] && q[1] == r[1] && q[3] == r[3]), 'off the axis: ' + r))
  twin(law.slabs); twin(law.streets); twin([law.pond]); twin(law.plants.filter(q => q[2] < 0).map(q => [q[1], q[2], q[1] + 2, q[2] + 2])); twin(law.lamps.map(l => [l[0], l[1], l[0], l[1]]))
  // a tree stands on the ground, a planter is let into it
  law.plants.forEach(q => { assert.strictEqual(q[3], q[0].startsWith('cypress') ? 1 : 0, q[0]); assert(cmds.includes(`place template dune:scenery/${q[0]} ${q[1]} ${64 + q[3]} ${q[2]}`), q[0]) })
  assert(cmds.findIndex(c => c.startsWith('place')) > cmds.map(c => /air$/.test(c)).lastIndexOf(true), 'the trees are cut again')
  t.tick(1000); assert.strictEqual(p.said.filter(m => m.key == 'dune.vil.town.heard.corrino').length, 1)
  Object.assign(p, { x: v.x, z: v.z }); t.tick(4000); const box = n => col.huts.find(h => h.getSchematicName() == n).box
  assert.strictEqual(col.ppl.length, 14); assert.strictEqual(box('florist')['minecolonies:compost'], 32); assert.strictEqual(box('library')['minecraft:paper'], 32); assert.strictEqual(t.w.entities.filter(e => e.tags.contains('dune_npc_corrino_bailiff')).length, 1)
})
test('the garrison of Salusa Secundus: born by itself, a dry court between two walls, the clothes of Corrino', b => {
  const SAL = 'dune:salusa_secundus', t = boot(b), p = t.player('Ann', { level: t.world(SAL), x: 32, z: 13, house: 'corrino', blockPosition: () => 0 }), law = t.VIL_TOWNS.salusa; t.w.noise = () => 64; t.open(); t.tick(400)
  const col = Object.values(t.w.cols)[0], v = t.list().find(o => o.k == law.k); assert(col && v, 'no town on Salusa Secundus'); assert.strictEqual(t.w.founded, 1)
  assert.strictEqual(col.huts.length, 12); assert.strictEqual(col.dressed, 'corrino', 'the clothes of no House'); assert.deepEqual(col.perm.ranks, { [law.owner]: 'owner' }); assert.strictEqual(v.dim, SAL); assert.strictEqual(t.vilHouse(v), 'salusa')
  assert(t.w.ran.filter(c => / (fill|setblock|forceload|place) /.test(c)).every(c => c.includes('in ' + SAL)), 'the ground of another world')
  const cmds = t.townGround(law, { x: 0, y: 64, z: 0 }); assert(!cmds.some(c => /water|grass|white_concrete|gold|undefined|NaN/.test(c)), 'a garden in the prison world')
  // everything of the court has its twin on the other side of the axis; each colour looks at the middle, on its post
  law.slabs.concat(law.standards.map(k => [k[0], k[1], k[0], k[1], 0])).forEach((q, i, all) => assert(all.some(o => o[0] == 64 - q[2] && o[2] == 64 - q[0] && o[1] == q[1] && o[4] == q[4]), 'off the axis: ' + q))
  const flags = cmds.filter(c => c.includes('dune:maison_corrino_toile')); assert.strictEqual(flags.length, 6)
  law.standards.forEach(k => { assert.strictEqual(k[2], k[0] < 32 ? 12 : 4, 'a colour turned to the wall'); assert(cmds.includes(`setblock ${k[0]} 65 ${k[1]} ${law.lamp[0]}`), 'a colour in the air') })
  t.tick(1000); assert.strictEqual(p.said.filter(m => m.key == 'dune.vil.town.heard.salusa').length, 1)
  Object.assign(p, { x: v.x, z: v.z }); t.tick(4000); const box = n => col.huts.find(h => h.getSchematicName() == n).box
  assert.strictEqual(col.ppl.length, 14); assert.strictEqual(box('combatacademy')['minecraft:shield'], 1); assert.strictEqual(box('archery')['minecraft:bow'], 1); assert.strictEqual(t.w.entities.filter(e => e.tags.contains('dune_npc_salusa_warden')).length, 1)
})
test('the school town of Wallach IX: born by itself, a round cloister between two needles', b => {
  const WAL = 'dune:wallach_ix', t = boot(b), p = t.player('Ann', { level: t.world(WAL), x: 32, z: 13, house: 'bene_gesserit', blockPosition: () => 0 }), law = t.VIL_TOWNS.bene_gesserit; t.w.noise = () => 64; t.open(); t.tick(400)
  const col = Object.values(t.w.cols)[0], v = t.list().find(o => o.k == law.k); assert(col && v, 'no town on Wallach IX'); assert.strictEqual(t.w.founded, 1)
  assert.strictEqual(col.huts.length, 10); assert.strictEqual(col.dressed, 'bene_gesserit'); assert.deepEqual(col.perm.ranks, { [law.owner]: 'owner' }); assert.strictEqual(v.dim, WAL); assert.strictEqual(t.vilHouse(v), 'bene_gesserit')
  assert(t.w.ran.filter(c => / (fill|setblock|forceload|place) /.test(c)).every(c => c.includes('in ' + WAL)), 'the ground of another world')
  // the ground, block by block, round the cloister
  const cmds = t.townGround(law, { x: 0, y: 64, z: 0 }), at = {}; assert(!cmds.some(c => /undefined|NaN/.test(c)))
  cmds.slice(cmds.findIndex(c => /^fill \d+ 63 .*minecraft:stone$/.test(c))).forEach(c => {
    const q = c.split(' ')
    if (q[0] == 'setblock') at[q.slice(1, 4)] = q[4]
    if (q[0] == 'fill') for (let x = +q[1]; x <= +q[4]; x++) for (let y = +q[2]; y <= +q[5]; y++) for (let z = +q[3]; z <= +q[6]; z++) at[[x, y, z]] = q[7]
  })
  const is = (x, y, z) => at[[x, y, z]] || ''
  Object.keys(at).forEach(k => { const [x, y, z] = k.split(',').map(Number); assert.strictEqual(is(64 - x, y, z), at[k], 'off the axis: ' + k); assert(x >= 23 && x <= 41 && z >= -22 && z <= -4, 'out of its court: ' + k)
    if (at[k] == 'minecraft:water') [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => assert(/water|andesite/.test(is(x + d[0], y, z + d[1])), 'the water runs out')), assert(/stone/.test(is(x, y - 1, z)), 'no bottom')
    if (y == 65) { assert(/stone_bricks/.test(is(x, 64, z)), 'a post in the grass: ' + k); assert(/smooth_stone/.test(is(x, 69, z)), 'a post which holds nothing: ' + k) }
    if (/lantern/.test(at[k])) assert(/smooth_stone/.test(is(x, y + 1, z)), 'a lantern in the air') })
  for (let z = -4; z > -13; z--) assert(!is(32, 65, z), 'the way in is closed')
  assert.strictEqual(Object.values(at).filter(o => /lantern/.test(o)).length, 4); assert(is(32, 64, -13).includes('water'))
  const twins = law.plants.map(q => [q[1], q[2], plantSize(q[0])[0]]); twins.forEach(q => assert(twins.some(o => o[0] == 64 - q[0] - q[2] + 1 && o[1] == q[1]), 'off the axis: ' + q))
  law.plants.forEach(q => assert.strictEqual(q[3], q[0].startsWith('flared') ? -2 : 1, q[0]))
  t.tick(1000); assert.strictEqual(p.said.filter(m => m.key == 'dune.vil.town.heard.bene_gesserit').length, 1)
  Object.assign(p, { x: v.x, z: v.z }); t.tick(4000); const box = n => col.huts.find(h => h.getSchematicName() == n).box
  assert.strictEqual(col.ppl.length, 14); assert.strictEqual(box('school')['minecraft:paper'], 32); assert.strictEqual(t.w.entities.filter(e => e.tags.contains('dune_npc_wallach_proctor')).length, 1)
})
test('the great sietch of the Fremen: born by itself, a bowl between rocks, and the ring of the challenge', b => {
  const t = boot(b), p = t.player('Ann', { level: t.world(OPS), x: 32, z: 13, house: 'fremen', blockPosition: () => 0 }), law = t.VIL_TOWNS.fremen; t.w.noise = () => 64; t.open(); t.tick(400)
  const col = Object.values(t.w.cols)[0], v = t.list().find(o => o.k == law.k); assert(col && v, 'no town on Arrakis')   // the smugglers come second
  assert.strictEqual(col.huts.length, 12); assert.strictEqual(col.dressed, 'fremen'); assert.deepEqual(col.perm.ranks, { [law.owner]: 'owner' }); assert.strictEqual(v.dim, OPS); assert.strictEqual(t.vilHouse(v), 'fremen'); assert(t.vilSeat(v), 'its ring is never read')
  assert(t.w.ran.filter(c => / (fill|setblock|forceload|place|summon|kill) /.test(c)).every(c => c.includes('in ' + OPS)), 'the ground of another world')
  const cmds = t.townGround(law, { x: 0, y: 64, z: 0 }), at = {}; assert(!cmds.some(c => /undefined|NaN|water|grass|dirt|_toile/.test(c)), 'open water, a lawn or a colour in a sietch')
  // the ring, block by block: whole, hard, with a bench, and open in the north and in the south
  const own = cmds.slice(cmds.findIndex(c => c.includes('minecraft:packed_mud') && c.startsWith('fill ' + (law.ring[0] - 1) + ' 64 ') || c.includes(' 64 ' + (law.ring[1] - 5) + ' ')))
  own.filter(c => c.startsWith('fill')).forEach(c => { const q = c.split(' '); for (let x = +q[1]; x <= +q[4]; x++) for (let y = +q[2]; y <= +q[5]; y++) for (let z = +q[3]; z <= +q[6]; z++) at[[x, y, z]] = q[7] })
  const [cx, cz] = law.ring, is = (x, y, z) => at[[cx + x, y, cz + z]] || ''
  for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) if (Math.hypot(x, z) <= 5.5) { assert(is(x, 64, z).includes('packed_mud'), 'a hole in the ring: ' + x + ' ' + z); assert(!/sandstone/.test(is(x, 65, z)), 'a stone in the ring') }
  assert(is(8, 65, 0).includes('cut_sandstone') && is(-8, 65, 0).includes('cut_sandstone'), 'no bench'); for (let z = -8; z <= 8; z++) assert(!/sandstone/.test(is(0, 65, z)), 'the way in is closed')
  const marks = cmds.filter(c => c.includes('seat_duel') && c.startsWith('summon')); assert.strictEqual(marks.length, 1, 'no mark for the duel'); assert(marks[0].includes(`${cx + 0.5} 65 ${cz + 0.5}`)); assert(Math.hypot(cx - law.steward[0], cz - law.steward[1]) < 48)
  law.plants.forEach(q => assert(cmds.includes(`place template dune:scenery/${q[0]} ${q[1]} ${64 + q[3]} ${q[2]}`), q[0]))
  t.tick(1000); assert.strictEqual(p.said.filter(m => m.key == 'dune.vil.town.heard.fremen').length, 1)
  Object.assign(p, { x: v.x, z: v.z }); t.tick(4000); assert.strictEqual(col.ppl.length, 14); assert.strictEqual(t.w.entities.filter(e => e.tags.contains('dune_npc_fremen_naib')).length, 1, 'no naib')
})
// ---------- the colony villages of the other peoples (dune_villages_others.js) ----------
// a village which is already a colony: its place in the register and its chief, in its own world
function hold(b, house, dim, tag, over) {
  const t = boot(b); t.open()
  const p = t.player('Ann', Object.assign({ level: t.world(dim), house, z: -7 }, over)), st = t.vilRead('')
  t.vilAdd(st, 'colony_' + house + '_2:0,0', dim, 0, 64, 0); t.s.persistentData.putString('dune_villages', JSON.stringify(st))
  t.put('easy_npc:humanoid', [tag], 1, -9, dim)
  return Object.assign(t, { p, v: () => t.list()[0] })
}
test('the patent of an Imperial village', b => {
  [['corrino', 'dune:kaitain', 'dune_npc_corrino_bailiff'], ['salusa', 'dune:salusa_secundus', 'dune_npc_salusa_warden']].forEach(([h, dim, tag]) => {
    const t = hold(b, h, dim, tag, { rep: 4 }), { p } = t
    t.known(p, 80); assert(t.button(p, 'vil.corrino.claim_button'), h); assert(t.heard(p, 'vil.corrino.rules'))
    t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.corrino.favour')); assert(!t.foe(p), 'a stranger is tried')
    p.rep = 10; t.run(p, 'dune_village claim'); assert.strictEqual(t.duels[p.uuid].key, 'patent_trial'); assert(t.foe(p))
    t.foe(p).hp = 9; t.tick(); assert(t.heard(p, 'vil.corrino.won.yield')); assert.strictEqual(t.v().chief, p.uuid); assert.strictEqual(t.v().lives, true, 'the bailiff is dead')
    assert.strictEqual(p.got['dune:solari'], 40); assert.strictEqual(p.repTo, 'corrino')
    const q = t.player('Bob', { level: p.level, house: 'corrino', rep: 40, x: 0, z: -7 }); t.w.time += 8 * 24000
    t.known(q, 80); assert(t.button(q, 'vil.corrino.retake_button')); assert(t.heard(q, 'vil.corrino.rules_champ')); t.run(q, 'dune_village claim')
    t.foe(q).hp = 9; t.tick(); assert(t.heard(q, 'vil.corrino.won.champ')); assert.strictEqual(t.v().chief, q.uuid); assert(!q.got['dune:solari'], 'the prize twice')
  })
})
test('the fallen Emperor', b => {
  const t = hold(b, 'corrino', 'dune:kaitain', 'dune_npc_corrino_bailiff'), { p } = t
  t.w.era = 2; t.known(p, 80); assert(t.heard(p, 'vil.no.era')); assert(!t.button(p, 'vil.corrino.claim_button')); t.run(p, 'dune_village claim'); assert(!t.foe(p))
})
test('the shares of a cave', b => {
  const t = hold(b, 'smugglers', OPS, 'dune_npc_smuggler_captain'), { p } = t
  p.bag['dune:solari'] = 199; t.known(p, 30); t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.no.own'))
  t.known(p, 80); assert(t.button(p, 'vil.smugglers.claim_button')); assert(t.heard(p, 'vil.smugglers.price')); assert(String(t.heard(p, 'vil.smugglers.price') && p.said.map(String).join()).includes('200'))
  t.run(p, 'dune_village claim'); assert(t.heard(p, 'vil.short')); assert.strictEqual(p.bag['dune:solari'], 199); assert(!t.v().chief)
  p.bag['dune:solari'] = 210; t.run(p, 'dune_village claim'); assert.strictEqual(p.bag['dune:solari'], 10); assert.strictEqual(t.v().chief, p.uuid); assert.strictEqual(t.v().lives, true)
  assert(!t.foe(p), 'a fight for a cave'); assert(t.heard(p, 'vil.smugglers.won.trust')); assert.strictEqual(p.got['dunemm:spice'], 16)
  const q = t.player('Bob', { level: p.level, house: 'smugglers', x: 0, z: -7 }); q.bag['dune:solari'] = 340; t.w.time += 8 * 24000
  t.known(q, 80); t.run(q, 'dune_village claim'); assert.strictEqual(t.v().chief, p.uuid, 'the price of the first'); q.bag['dune:solari'] = 350; t.run(q, 'dune_village claim')
  assert.strictEqual(t.v().chief, q.uuid); assert.strictEqual(q.bag['dune:solari'], 0); assert(t.heard(q, 'vil.smugglers.won.retrust')); assert(!q.got['dunemm:spice'], 'the prize twice')
})
test('a village of the Sisterhood', b => {
  [1, 2, 3, 4].forEach(era => {
    const t = hold(b, 'bene_gesserit', 'dune:wallach_ix', 'dune_npc_wallach_proctor'), { p } = t
    t.w.era = era; t.known(p, 100); assert(t.heard(p, 'vil.bene_gesserit.never')); t.run(p, 'dune_village claim'); assert(!t.foe(p)); assert(!t.v().chief, 'taken')
    const need = t.vilNeed(t.v(), Math.floor(t.w.time / 24000) + 1); p.bag[need[0]] = need[1]; t.run(p, 'dune_village give')
    assert.strictEqual(p.got['minecraft:experience_bottle'], 4); assert(t.heard(p, 'vil.bene_gesserit.gift')); p.bag[need[0]] = need[1]; t.run(p, 'dune_village give'); assert.strictEqual(p.got['minecraft:experience_bottle'], 4, 'lessons without end')
  })
})
// ---------- rumours, memory ----------
function told(b, sites, over) {
  const t = raid(b, 'atreides', over); t.VIL.raid = 0; t.w.sites = sites
  return Object.assign(t, { look: n => { t.p.said.length = 0; t.tick(100 * (n || 1)) }, folk: () => t.put('minecolonies:citizen', [], 4, -7, 'dune:caladan') })
}
const RUMOUR_SITES = { caladan_village: [[-1, -1, -8, -8], [0, 0, 300, 400]], caladan_hamlet: [[0, 0, 40, 30], [-1, 0, -800, 900]] }
test('a rumour names a real place, and who goes there is thanked', b => {
  const t = told(b, RUMOUR_SITES), { p } = t
  t.look(3)
  assert.deepEqual(JSON.parse(JSON.stringify(t.vruMem.places[t.v().k])), [[300, 400, 'village']], 'itself, too near or too far')
  t.run(p, 'dune_village'); assert(t.heard(p, 'vil.heard')); assert(!p.said.some(m => /rumour/.test(m.key)))
  const line = p.said.find(m => m.key == 'dune.vil.heard')
  assert.deepEqual([line.args[0].key, line.args[1].key, line.args[2]], ['dune.vil.place.village', 'dune.dir.1', 500])
  const was = t.vilOwn(t.v(), p.uuid)
  t.look(2); assert(!t.heard(p, 'vil.found'), 'found from the village')
  p.x = 350; p.z = 420; p.level = t.world(OPS); t.look(); assert(!t.heard(p, 'vil.found'), 'in another world')
  p.level = t.world('dune:caladan'); t.look(); assert(t.heard(p, 'vil.found'))
  assert.strictEqual(t.vilOwn(t.v(), p.uuid), was + 4)
  t.look(2); assert(!t.heard(p, 'vil.found'), 'thanked twice')
  p.x = 0; p.z = -7; t.run(p, 'dune_village'); assert(p.said.some(m => /rumour/.test(m.key)), 'a place found is still a rumour')
})
test('the castle of Caladan is no rumour: there is one, and the story leads there', b => {
  assert(!boot(b).VRU_WORLDS['dune:caladan'].some(o => o[0] == 'caladan_keep'))
})
test('a place nobody spoke of is not thanked', b => {
  const t = told(b, RUMOUR_SITES), { p } = t
  p.x = 300; p.z = 400; t.look(2); assert(!t.heard(p, 'vil.found'))
})
test('rumours: one place a day, three in mind, all found', b => {
  const t = boot(b), v = t.vilAdd(t.vilRead(''), 'colony_atreides_1:0,0', 'dune:caladan', 0, 64, 0), all = [[200, 0, 'keep'], [0, 300, 'village'], [400, 0, 'hamlet'], [0, 500, 'keep']]
  assert.strictEqual(t.vruPick(v, [], 1), null)
  assert.strictEqual(new Set([1, 2, 3, 4].map(d => t.vruPick(v, all, d)[2] + t.vruPick(v, all, d)[0])).size, 4)
  all.forEach(o => assert.strictEqual(t.vruHear(v, 'a', o), true)); assert.strictEqual(t.vruHear(v, 'a', all[3]), false)
  assert.strictEqual(v.folk.a.h.length, 3, 'a memory without end')
  assert.strictEqual(t.vruFind(v, 'a', 200, 0), null, 'the oldest is forgotten'); assert.strictEqual(t.vruFind(v, 'b', 0, 300), null)
  assert(t.vruFind(v, 'a', 0, 300)); assert(t.vruFind(v, 'a', 400, 20)); assert(t.vruFind(v, 'a', 0, 500)); assert.strictEqual(v.folk.a.h, undefined)
  assert.strictEqual(t.vruPick(v, all, 1)[0], 200); assert.strictEqual(t.vruPick(v, all.slice(1), 1), null)
  assert.strictEqual(t.vruFar(v, [10, 0]), 50); assert.strictEqual(t.vruFar(v, [0, 333]), 350)
  for (let i = 0; i < 40; i++) { t.vruHear(v, 'a', [i * 1000 + 5000, 0, 'keep']); t.vruFind(v, 'a', i * 1000 + 5000, 0) }
  assert.strictEqual(v.seen.length, 24)
})
test('the search is asked once, a square a tick, and a world which fails is left alone', b => {
  const t = told(b, RUMOUR_SITES); t.player('Bob', { level: t.p.level, x: t.p.x, z: t.p.z, house: 'atreides' }); t.edit(st => { Object.keys(st.list[0].folk).forEach(k => { st.list[0].folk['u-Bob'] = JSON.parse(JSON.stringify(st.list[0].folk[k])) }) }); t.look(4); const n = t.w.asked
  assert.strictEqual(n, 4 * t.VRU_WORLDS['dune:caladan'].length, 'squares'); t.look(5); assert.strictEqual(t.w.asked, n, 'asked again')
  const o = told(b, 'broken'), said = o.quiet(); o.look(5); assert.strictEqual(said.length, 1); assert.strictEqual(o.w.asked, 1)
  o.run(o.p, 'dune_village'); assert(o.p.said.some(m => /rumour/.test(m.key)))
  const far = told(b, RUMOUR_SITES, { x: 400 }); far.look(4); assert(!far.w.asked, 'nobody is near')
})
// ---------- what a village does for a friend ----------
const friend = (b, n, sites, over) => { const t = told(b, sites || RUMOUR_SITES, over); t.edit(st => { t.vilMan(st.list[0], t.p.uuid).p = n }); t.look(3); return t }
const button = (p, k) => p.shown.some(o => o.translate == 'dune.vil.' + k)
test('a bed for a friend', b => {
  const s = friend(b, 39); s.run(s.p, 'dune_village'); assert(!button(s.p, 'bed_button') && !button(s.p, 'guide_button'), 'a guest is a friend')
  s.run(s.p, 'dune_village bed'); assert(s.heard(s.p, 'vil.friend_no')); assert.strictEqual(s.p.bed, null, 'a bed for a guest')
  s.run(s.p, 'dune_village guide'); assert(s.heard(s.p, 'vil.friend_no')); assert.strictEqual(s.vfrGuide(s.p), null)
  const t = friend(b, 40), { p } = t
  t.run(p, 'dune_village'); assert(button(p, 'bed_button')); p.onGround = () => false; t.run(p, 'dune_village bed'); assert.strictEqual(p.bed, null, 'a bed in the air')
  p.onGround = () => true; t.run(p, 'dune_village bed'); assert(t.heard(p, 'vil.bed')); assert.deepEqual(p.bed, ['dune:caladan', 0, 64, -7, true])
  t.run(p, 'dune_village'); assert(!button(p, 'bed_button'), 'the same bed again')
  p.bed = [OPS, 0, 64, -7, true]; t.run(p, 'dune_village'); assert(button(p, 'bed_button'), 'a bed of another world'); p.bed = ['dune:caladan', 90, 64, -7, true]; t.run(p, 'dune_village'); assert(button(p, 'bed_button'), 'a bed far away')
  p.bed = null; t.edit(st => { st.list[0].rl = t.w.time }); t.run(p, 'dune_village'); assert(!button(p, 'bed_button'), 'a bed after a raid lost')
  t.run(p, 'dune_village bed'); assert(t.heard(p, 'vil.raid.shut')); assert.strictEqual(p.bed, null)
})
test('a guide to the rumour', b => {
  const t = friend(b, 40), { p } = t
  t.run(p, 'dune_village guide'); assert(t.heard(p, 'vil.guide_none'), 'nothing was heard yet')
  t.run(p, 'dune_village'); assert(button(p, 'guide_button')); t.tick(40); assert(!p.status, 'nobody was asked')
  t.run(p, 'dune_village guide'); assert(t.heard(p, 'vil.guide')); t.tick(20)
  assert.strictEqual(p.status.key, 'dune.vil.guide_bar'); assert.deepEqual([p.status.args[0].key, p.status.args[1].key, p.status.args[2]], ['dune.vil.place.village', 'dune.dir.1', 510])
  t.run(p, 'dune_village'); assert(button(p, 'guide_stop_button') && !button(p, 'guide_button'))
  p.status = null; p.level = t.world(OPS); t.tick(40); assert(!p.status, 'a way in another world'); p.level = t.world('dune:caladan')
  p.x = 300; p.z = 200; t.tick(20); assert.deepEqual([p.status.args[1].key, p.status.args[2]], ['dune.dir.2', 200])
  p.z = 330; t.tick(20); assert.strictEqual(p.status.key, 'dune.vil.guide_there'); assert.strictEqual(t.vfrGuide(p), null); t.look(2); assert(t.heard(p, 'vil.found'), 'led to a place which is not found')
  // sent away from anywhere; gone by themselves after the next day; lost without a noise
  const o = friend(b, 40), q = o.p, ask = () => { q.x = 0; q.z = -7; o.run(q, 'dune_village'); o.run(q, 'dune_village guide'); assert(o.vfrGuide(q)) }
  ask(); q.x = 5000; o.run(q, 'dune_village guide'); assert(o.heard(q, 'vil.guide_left')); assert.strictEqual(o.vfrGuide(q), null)
  ask(); o.w.time += 24000; o.tick(20); assert(o.vfrGuide(q), 'gone too early'); o.w.time += 24000; q.said.length = 0; o.tick(20); assert(o.heard(q, 'vil.guide_left')); assert.strictEqual(o.vfrGuide(q), null)
  q.persistentData.putString('dune_guide', '{'); const said = o.quiet(); o.tick(60); assert.strictEqual(said.length, 1, 'an error every second')
})
test('the price of a friend', b => {
  const t = town(b); t.found(); t.tick(600); const k = t.v().k, hero = 'minecraft:hero_of_the_village', man = t.w.entities.find(e => e.type == 'minecraft:villager' && e.tags.contains('vil_guest'))
  const click = en => { t.p.lit = null; assert(!t.touch(t.p, en), 'the stall is closed'); return t.p.lit }, know = n => t.edit(st => { t.vilMan(t.vilGet(st, k), t.p.uuid).p = n })
  assert(man); know(39); assert.strictEqual(click(man), null, 'for a guest'); know(40); assert.strictEqual(click(man), hero); assert.deepEqual(t.p.litFor, [20, 0], 'it lasts')
  assert.strictEqual(click(t.put('minecraft:villager', ['caladan'], man.x, man.z, SEA)), null, 'for every villager')
  t.p.house = 'harkonnen'; assert.strictEqual(click(man), null, 'for an enemy'); t.p.house = 'atreides'
  t.edit(st => { t.vilGet(st, k).rl = t.w.time }); assert.strictEqual(click(man), null, 'after a raid lost'); t.edit(st => { delete t.vilGet(st, k).rl })
  t.p.said.length = 0; t.w.time += 24000; t.tick(200); assert(t.heard(t.p, 'vil.guest.friend')); know(39); t.p.said.length = 0; t.w.time += 24000; t.tick(200); assert(t.heard(t.p, 'vil.guest.here') && !t.heard(t.p, 'vil.guest.friend'))
  // the discount of the game: three tenths, one at least. Nobody buys a crate of it here to send it there
  const code = read('dune_freight_engine.js'), crates = vm.runInNewContext('(' + /^const CLD_CRATES = ([\s\S]*?\n\})/m.exec(code)[1] + ')')
  Object.values(t.TOWN_GUESTS).forEach(g => g[2].forEach(o => { const low = o[2] - Math.max(1, Math.floor(o[2] * 0.3)), c = Object.values(crates).find(q => q.from == o[0]); assert(low > 0); if (c) assert(low / o[1] * 8 >= c.pay, o[0] + ': bought here, sold there') }))
})
test('the worlds of the rumours', b => {
  const t = boot(b), sets = fs.readdirSync(path.join(DIR, '../data/dune/worldgen/structure_set'))
  Object.keys(RAID_AT).forEach(h => assert(t.VRU_WORLDS[RAID_AT[h]], h))
  Object.keys(t.VRU_WORLDS).forEach(d => t.VRU_WORLDS[d].forEach(o => assert(sets.includes(o[0] + '.json'), o[0])))
})
test('a passer-by says the need, once a day', b => {
  const t = told(b, {}), { p } = t
  t.look(3); assert(!t.heard(p, 'vil.passer.need'), 'nobody is there')
  const who = t.folk(); who.name = { string: 'Olive' }
  t.look(); assert(t.heard(p, 'vil.passer.need')); assert(String(p.said[0]).startsWith('Olive: '))
  t.look(3); assert(!t.heard(p, 'vil.passer.need'), 'again and again')
  t.w.time += 24000; t.look(2); assert(t.heard(p, 'vil.passer.need'))
  t.w.time += 24000; t.edit(st => { st.list[0].folk[p.uuid].g = 3 }); t.look(3); assert.strictEqual(p.said.length, 0, 'the need is met')
  const f = told(b, {}, { house: 'harkonnen' }); f.folk().name = { string: 'Olive' }; f.look(3); assert.strictEqual(f.p.said.length, 0, 'to an enemy')
  const r = told(b, {}); r.folk().name = { string: 'Olive' }; r.look(1); assert.strictEqual(r.p.said.length, 0, 'to somebody who only passes')
})
test('the people remember who led before', b => {
  const t = told(b, {}), { p } = t, all = () => { const l = []; for (let i = 0; i < 4; i++) { t.w.time += 24000; t.look(2); p.said.forEach(m => m.more.forEach(o => { if (/past/.test(o.key)) l.push(o.key + ':' + o.args.slice(0, o.key == 'dune.vil.past.left' ? 1 : 2)) })) } return [...new Set(l)] }
  t.folk().name = { string: 'Olive' }
  assert.deepEqual(all(), [], 'nobody came before')
  const old = t.vilNaib(t.v())
  t.edit(st => t.vilWin(st.list[0], 'u-Ann', 'Ann', true, 1)); assert.deepEqual(all(), ['dune.vil.past.sworn:' + old + ',Ann'])
  t.edit(st => t.vilWin(st.list[0], 'u-Bob', 'Bob', true, 2, 'u-Ann')); assert.deepEqual(all(), ['dune.vil.past.chief:Ann,Bob'])
  t.edit(st => t.vilLeave(st.list[0])); assert.deepEqual(all(), ['dune.vil.past.left:Bob'])
  t.edit(st => t.vilWin(st.list[0], 'u-Ann', 'Ann', false, 3)); assert.deepEqual(all(), ['dune.vil.past.dead:' + old + ',Ann'])
})
// ---------- texts ----------
// ---------- raids ----------
const RAID_AT = { fremen: OPS, atreides: 'dune:caladan', harkonnen: 'dune:giedi_prime', corrino: 'dune:kaitain', salusa: 'dune:salusa_secundus', smugglers: OPS, bene_gesserit: 'dune:wallach_ix' }
function raid(b, house, over) {
  const t = boot(b), dim = RAID_AT[house]; t.open(); t.w.hard = 2; t.VIL.raid = 1
  const p = t.player('Ann', Object.assign({ level: t.world(dim), house, z: -7, suit: 'head' }, over)), st = t.vilRead('')
  const v = t.vilAdd(st, house == 'fremen' ? 'fremen_village:0,0' : 'colony_' + house + '_2:0,0', dim, 0, 64, 0)
  t.vilMan(v, p.uuid).p = 20; t.s.persistentData.putString('dune_villages', JSON.stringify(st))
  t.put('easy_npc:humanoid', [t.VIL_HOUSES[house].npc], 1, -9, dim)
  const of = role => t.w.entities.filter(e => e.tags.contains('vrd_' + role) && e.isAlive())
  return Object.assign(t, { p, v: () => t.list()[0], foes: () => of('foe'), mates: () => of('mate'), sec: n => t.tick(20 * n), kill: n => of('foe').slice(0, n || 99).forEach(e => t.slay(e, p)),
    come: () => { t.tick(700); assert(t.vrdMem.run, 'no raid'); t.sec(25); assert(t.foes().length, 'nobody attacks') } })
}
test('a raid comes, in every people', b => {
  Object.keys(RAID_AT).forEach(h => {
    const t = raid(b, h), { p } = t
    t.tick(360); assert(!t.vrdMem.run, 'no time to arrive')
    t.tick(340); assert(t.vrdMem.run, h); assert(t.heard(p, 'vil.raid.warn')); assert(t.heard(p, 'vil.raid.hold')); assert(t.heard(p, 'op.where')); assert(!t.foes().length, 'no alarm')
    assert.strictEqual(t.v().rd, 1); assert(t.w.ran.some(c => c.includes('block.bell.use')))
    t.sec(25)
    assert.strictEqual(t.foes().length, 3 + t.vilSize(t.v()), h); assert.strictEqual(t.mates().length, h == 'bene_gesserit' ? 0 : 2, h)
    t.foes().forEach(e => { assert.strictEqual(e.side, 'theirs'); assert.strictEqual(e.order, 'attack'); assert.strictEqual(e.post, '0,64,0'); assert(Math.hypot(e.x, e.z) > 20, 'on the players') })
    t.mates().forEach(e => { assert.strictEqual(e.side, 'ours'); assert.strictEqual(e.order, 'hold') })
    assert(p.marks.has('dune_front_fighter'), 'nobody aims at the players'); assert(p.status)
    const run = t.vrdMem.run; assert(run.foe != h, 'their own House')
  })
})
test('a raid won', b => {
  const t = raid(b, 'atreides'), { p } = t; t.come(); const before = t.v().folk[p.uuid].p
  t.kill(1); t.sec(2); assert(t.vrdMem.run, 'over too early'); t.kill(); t.sec(2)
  assert(!t.vrdMem.run); assert(t.heard(p, 'vil.raid.won')); assert(t.v().folk[p.uuid].p >= before + 8); assert.strictEqual(p.got['dune:solari'], 10)
  assert(!p.marks.has('dune_front_fighter')); assert(!t.mates().length, 'the guards stay'); assert(t.w.notes.includes('raid|won|atreides'))
  t.run(p, 'dune_village'); assert(t.heard(p, 'vil.raid.word')); assert(!t.heard(p, 'vil.raid.shut')); assert(t.button(p, 'vil.give_button'))
  t.tick(2000); assert(!t.vrdMem.run, 'two raids in a day')
  t.w.time += 11 * 24000; t.run(p, 'dune_village'); assert(!t.heard(p, 'vil.raid.word'), 'they speak of it for ever')
  t.tick(900); assert(t.vrdMem.run, 'never again')
})
test('a raid lost closes the trade for a day', b => {
  const t = raid(b, 'atreides'), { p } = t; t.come(); t.foes().forEach(e => { e.x = 3; e.z = 3 })
  t.sec(116); assert(t.foes().every(e => e.lit == 'minecraft:glowing'), 'the last ones hide'); t.sec(130)
  assert(!t.vrdMem.run); assert(t.heard(p, 'vil.raid.lost')); assert(!t.foes().length, 'they stay'); assert(!p.got['dune:solari']); assert(t.w.notes.includes('raid|lost|atreides'))
  const need = t.vilNeed(t.v(), 1); p.bag[need[0]] = 99; t.edit(st => { st.list[0].chief = p.uuid; st.list[0].name = 'Ann' })
  t.run(p, 'dune_village'); assert(t.heard(p, 'vil.raid.shut')); assert(!t.button(p, 'vil.give_button')); assert(!t.button(p, 'vil.share_button'))
  t.run(p, 'dune_village give'); assert(t.heard(p, 'vil.raid.shut')); assert.strictEqual(p.bag[need[0]], 99)
  t.run(p, 'dune_village share'); assert(t.heard(p, 'vil.raid.shut'))
  t.w.time += 24000; t.run(p, 'dune_village'); assert(!t.heard(p, 'vil.raid.shut')); assert(t.button(p, 'vil.give_button')); assert(t.button(p, 'vil.share_button'))
  // the clock runs out and they never came near: held
  const u = raid(b, 'atreides'); u.come(); u.sec(250); assert(!u.vrdMem.run); assert(u.heard(u.p, 'vil.raid.won'))
})
test('who leaves, falls or stops', b => {
  let t = raid(b, 'atreides'); t.come(); t.p.x = 500; t.sec(20); assert(t.vrdMem.run); t.sec(15); assert(!t.vrdMem.run); assert(t.v().rl !== undefined, 'left, not lost')
  t = raid(b, 'atreides'); t.come(); t.p.hp = 0; t.sec(10); t.p.hp = 20; t.sec(25); assert(t.vrdMem.run, 'one death ends it')
  t = raid(b, 'atreides'); t.come(); t.quit(t.p); t.sec(2); assert(!t.vrdMem.run); assert(t.v().rl === undefined, 'a server without players loses'); assert(!t.foes().length)
  t = raid(b, 'atreides'); t.tick(700); t.p.x = 500; t.sec(40); assert(!t.vrdMem.run); assert(t.v().rl === undefined, 'lost before it began')
  t = raid(b, 'atreides'); t.come(); t.w.entities = t.w.entities.filter(e => !e.tags.contains('vrd_foe')); t.w.unloaded = true; t.sec(10); assert(t.vrdMem.run, 'far is not dead'); t.w.unloaded = false; t.sec(7); assert(!t.vrdMem.run, 'a raid without enemies')
  // a soldier of a raid which is over comes back with its chunk
  t = raid(b, 'atreides'); let shut = false; t.on.spawned['dune_creatures:brigand'].forEach(f => f({ entity: t.entity({ tags: t.tagset(['vrd']) , getTags() { return this.tags } }), cancel() { shut = true } })); assert(shut, 'a lost soldier')
})
test('who falls in a raid is carried back, once', b => {
  const fall = (t, home) => { t.p.hp = 0; t.sec(3); t.p.hp = 20; Object.assign(t.p, { x: 600, z: 0, lit: undefined }, home); back(t, t.p) }
  const back = (t, p) => t.on.back.forEach(f => f({ player: p, server: t.s }))
  const carried = t => t.w.ran.filter(c => c.includes(' run tp ' + t.p.username + ' ')).length
  let t = raid(b, 'atreides'); t.come(); fall(t); t.tick(5); assert(!carried(t), 'before the spaceport'); t.sec(2)
  const v = t.v(); assert(t.w.ran.includes(`execute in ${v.dim} run tp ${t.p.username} ${v.x + 0.5} ${v.y} ${v.z + 0.5}`), 'not carried')
  assert(t.heard(t.p, 'vil.raid.carried')); assert.strictEqual(t.p.lit, 'minecraft:resistance'); assert(t.p.litFor[0] <= 200)
  t.p.x = 1; t.sec(40); assert(t.vrdMem.run, 'carried and still lost')
  fall(t); t.sec(10); assert.strictEqual(carried(t), 1, 'carried twice'); t.sec(25); assert(!t.vrdMem.run); assert(t.v().rl !== undefined, 'nobody can lose')
  t = raid(b, 'atreides'); t.come(); fall(t, { x: 20 }); t.sec(5); assert(!carried(t), 'a bed in the village')
  t = raid(b, 'atreides'); t.come(); fall(t, { isSpectator: () => true }); t.sec(5); assert(!carried(t), 'a spectator')
  t = raid(b, 'atreides'); t.come(); t.p.x = 500; t.sec(5); assert(!carried(t), 'who walks away is fetched')
  t = raid(b, 'atreides'); t.come(); const q = t.player('Far', { x: 900, hp: 0 }); t.sec(2); q.hp = 20; back(t, q); t.sec(5); assert(!t.heard(q, 'vil.raid.carried'), 'a stranger to the fight')
})
test('no raid', b => {
  const never = (why, f, over) => { const t = raid(b, 'atreides', over); f(t); t.tick(1300); assert(!t.vrdMem.run, why) }
  never('peaceful', t => { t.w.hard = 0 }); never('closed', t => t.run(t.p, 'dune_villages off', true)); never('rule 0', t => { t.VIL.raid = 0 }); never('war', t => { t.w.war = true }); never('siege', t => { t.w.siege = true })
  never('creative', () => {}, { isCreative: () => true }); never('spectator', () => {}, { isSpectator: () => true }); never('far', () => {}, { z: -60 }); never('a stranger', t => t.edit(st => { st.list[0].folk = {} }))
  never('a fighter', () => {}, { tags: { contains: k => k == 'dune_front_fighter' } }); never('an enemy', () => {}, { house: 'harkonnen' }); never('water', t => { t.w.top = 'minecraft:water' }); never('slopes', t => { t.w.ground = (x, z) => 64 + Math.abs(x) })
  never('a roof', t => { t.w.cliff = 62 }); never('a duel', t => { t.vilFights.x = t.v().k; Object.defineProperty(t.duels, 'x', { value: { key: 'naib', ents: [] } }) })
  const t = raid(b, 'harkonnen'); t.w.era = 2; t.tick(1300); assert(!t.vrdMem.run, 'asleep')
  const u = raid(b, 'atreides'); u.w.top = 'minecraft:water'; u.tick(700); assert.strictEqual(u.v().rd, 1, 'the ground is searched all day')
  const m = raid(b, 'atreides'); m.VIL.raid = 3; let n = 0; for (let d = 0; d < 9; d++) n += m.vrdDue({ k: 'x:0,0' }, d); assert.strictEqual(n, 3)
})
test('how many, and who', b => {
  const t = boot(b), v = { k: 'colony_atreides_1:0,0' }
  assert.deepEqual([1, 2, 9].map(n => t.vrdCount(v, n, false)), [3 + t.vilSize(v), 5 + t.vilSize(v), 8]); assert.strictEqual(t.vrdCount(v, 1, true), 2 + t.vilSize(v))
  assert.deepEqual([499, 500, 24499, 24500].map(n => t.vilRaided({ rl: 500 }, n)), [false, true, true, false]); assert(!t.vilRaided({}, 9))
  const who = (era, houses) => [1, 2, 3, 4].map(d => t.vrdFoe(v, d, era, houses)).filter((f, i, l) => l.indexOf(f) == i).sort().join()
  assert.strictEqual(who(1, []), 'brigands,harkonnen'); assert.strictEqual(who(1, ['harkonnen']), 'brigands'); assert.strictEqual(who(2, []), 'brigands', 'a fallen House')
  Object.keys(t.VIL_HOUSES).forEach(h => { assert(t.VRD_SIDES[h], h); t.VRD_SIDES[h][0].forEach(f => assert(t.VRD_TROOPS[f] && f != h, f)) })
})
test('a raid on a cave waits outside', b => {
  const t = raid(b, 'fremen'); t.w.ground = () => 90; t.w.cliff = 90; t.tick(700); assert(t.heard(t.p, 'vil.raid.out')); t.sec(25)
  assert(t.foes().length); assert(t.foes().every(e => e.order == 'hold' && e.y == 90 && e.post != '0,64,0')); assert(!t.mates().length)
  t.sec(250); assert(t.v().rl !== undefined, 'who hides wins')
})
test('the operator calls a raid', b => {
  const t = raid(b, 'atreides'); t.VIL.raid = 0; assert.strictEqual(t.run(t.p, 'dune_villages raid', false), false)
  t.run(t.p, 'dune_villages raid', true); assert(t.vrdMem.run); t.run(t.p, 'dune_villages raid', true); assert(t.heard(t.p, 'vil.raid.none'))
})

function checkTexts() {
  const code = read('dune_villages.js') + read('dune_villages_escort.js') + read('dune_villages_raids.js') + read('dune_villages_rumours.js') + read('dune_villages_friends.js') + read('dune_villages_town.js') + read('dune_villages_people.js') + read('dune_villages_harkonnen.js') + read('dune_villages_colonies.js') + read('dune_villages_others.js') + read('dune_duel.js').split('\n').filter(l => l.includes('dune.vil.')).join('\n')
  const keys = Object.keys(EN).filter(k => k.startsWith('dune.vil.')).concat('dune.why.village')
  const seen = new Set(['dune.why.village']), add = k => seen.add('dune.vil.' + k), t = boot()
  for (const m of code.matchAll(/["'](?:dune\.)?(vil\.[a-z0-9_.]+)["']/g)) if (!m[1].endsWith('.')) seen.add('dune.' + m[1])
  for (const m of code.matchAll(/vil(?:No\(p,|Say\(v,|Say\(h\.v,|Word\(v,|Word\(h\.v,) '([a-z._]+)'/g)) if (!m[1].endsWith('.')) add(m[1])
  for (const m of code.matchAll(/atrTell\(p, (?:h\.)?v, '([a-z]+)'/g)) add('atreides.' + m[1])
  for (const m of code.matchAll(/hakTell\(p, v, '([a-z]+)'/g)) add('harkonnen.' + m[1])
  ;['naib_of', 'share_first', 'share_done', 'not_chief', 'retake_button', 'claim_button', 'leave_button', 'rules_champ', 'rules_yield', 'rules'].forEach(add)
  ;['place', 'era', 'busy', 'rest', 'safe', 'week', 'suit', 'held'].forEach(k => add('no.' + k))
  ;['death', 'yield', 'oath', 'champ'].forEach(k => add('won.' + k))
  for (let i = 0; i < 4; i++) add('tier.' + i)
  for (let i = 1; i <= 6; i++) add('rumour.' + i)
  for (let i = 1; i <= 3; i++) ['size.', 'atreides.face.', 'atreides.who.'].forEach(k => add(k + i))
  ;['night', 'day', 'boat', 'foot'].forEach(k => add('atreides.clue.' + k))
  ;['steward', 'duke', 'orders', 'gurney'].forEach(k => add('atreides.' + k))
  Object.keys(t.VIL_HOUSES).forEach(h => (t.VIL_HOUSES[h].own || []).forEach(k => add((t.VIL_HOUSES[h].words || h) + '.' + k)))
  vm.runInNewContext(/^const VIL_COMMON = .*$/m.exec(read('dune_villages_houses.js'))[0].replace('const VIL_COMMON =', '')).forEach(k => add('v.' + k))
  ;['wet', 'steep', 'failed'].forEach(k => add('town.' + k)); Object.keys(t.VIL_TOWNS).forEach(k => add('town.heard.' + k)); Object.keys(t.TOWN_GUESTS).forEach(k => add('guest.' + k))
  t.peoples.forEach(h => add('folk.' + h)); Object.keys(t.VRD_TROOPS).forEach(k => add('raid.foe.' + k))
  ;['chief', 'sworn', 'dead', 'left'].forEach(k => add('past.' + k)); Object.values(t.VRU_WORLDS).forEach(l => l.forEach(o => add('place.' + o[1]))); add('place.keep')   // the castle, still in the minds of players of an older world
  ;['corrino.bailiff', 'smugglers.captain', 'bene_gesserit.proctor'].forEach(add)   // the presets of their chiefs
  ;['vil_on', 'vil_towns', 'vil_town_seek', 'vil.never', 'vil.gift'].forEach(k => seen.delete('dune.' + k)); seen.delete('dune.vil.town.heard.')
  assert.deepEqual([keys.filter(k => !seen.has(k)), [...seen].filter(k => !keys.includes(k))], [[], []], 'texts nobody says, words without text')
  const files = fs.readdirSync(LANGS).filter(f => f.endsWith('.json'))
  assert.strictEqual(files.length, 11)
  files.forEach(f => {
    const t = JSON.parse(fs.readFileSync(path.join(LANGS, f), 'utf8'))
    keys.forEach(k => {
      assert(t[k], f + ' misses ' + k)
      assert.strictEqual(t[k].split('%s').length, EN[k].split('%s').length, f + ' ' + k + ': arguments'); ['%1$s', '%2$s'].forEach(a => assert.strictEqual(t[k].includes(a), EN[k].includes(a), f + ' ' + k + ': ' + a))
      if (f != 'en_us.json' && EN[k].length > 24) assert.notStrictEqual(t[k], EN[k], f + ' ' + k + ' is not translated')
    })
  })
}

if (threads.isMainThread) tests.forEach(([name, f]) => { try { f() } catch (err) { err.message = name + ': ' + err.message; throw err } })
checkTexts()

// ---------- defects: each one must be seen ----------
const G = 'dune_villages.js', R = 'dune_villages_engine.js', M = 'dune_villages_mercy.js', H = 'dune_villages_houses.js', P = 'dune_villages_people.js', K = 'dune_villages_harkonnen.js', T = 'dune_villages_town.js', O = 'dune_villages_others.js', V = 'dune_villages_raids.js'
const defects = [
  [T, "if (vilRaided(v, vrdTime(s)))", "if (false)", 'a trader after a raid lost'],
  [G, "if (vilRaided(h.v, vrdTime(s))) return vilNo(p, 'raid.shut')\n", "\n", 'gifts after a raid lost'],
  [G, "shut = vilRaided(v, vrdTime(s))", "shut = false", 'the card hides the closed trade'],
  [V, "  if (run.fight) vrdCarry(s, run)\n", "", "who falls is left far away"],
  [V, "run.fell[id] >= VRD.up || ", "", "carried back every time"],
  [V, "++run.fell[id] < VRD.up", "++run.fell[id] < 0", "carried before the spaceport"],
  [V, "run.men[id] && run.fell[id] === undefined", "run.fell[id] === undefined", "a stranger is carried"],
  [V, "p.isSpectator() || opsFar(p, v) <= VRD.field", "p.isSpectator()", "carried out of a bed in the village"],
  [V, "p.isSpectator() || opsFar(p, v) <= VRD.field", "opsFar(p, v) <= VRD.field", "a spectator is carried"],
  [V, "run.fell[id] === undefined || run.fell[id] >=", "run.fell[id] >=", "who walks away is carried"],
  [V, "  p.potionEffects.add('minecraft:resistance', VRD.guard, 2, false, true)\n", "", "carried back to die"],
  [V, "v.rd !== day && ", "", "two raids in a day"],
  [V, "v.rl !== undefined && time >= v.rl && ", "v.rl !== undefined && ", "a clock set back keeps the trade closed"],
  [V, "time - v.rl < VRD.shut", "true", "the trade closed for ever"],
  [V, "houses.indexOf(foe) >= 0 || ", "", "players fight their own House"],
  [V, "(law && law.sleeps && era > law.eras[1])", "false", "a fallen House attacks"],
  [V, "- (cave ? 1 : 0)", "", "a cave has as many enemies"],
  [V, "Math.min(VRD.most, 3 + vilSize(v) + 2 * (players - 1))", "(3 + vilSize(v) + 2 * (players - 1))", "soldiers without a limit"],
  [V, "if (/water|lava|leaves|(^|[:_])ice$/.test(opsBlockId(s, at.dim, x, y - 1, z))) return null", "", "enemies in the water"],
  [V, "h !== null && Math.abs(h - y) <= 2", "true", "enemies on a slope"],
  [V, "if (!vrdMem.summoning && ", "if (false && ", "a lost soldier comes back"],
  [V, "run.dead++", "run.dead += 0", "the dead are not counted"],
  [V, "if (!vrdEdit(s, v.k, o => { o.rd = day })) return false", "", "the day is not written"],
  [V, "  opsSoldiers(s, run.dim, run.tag).forEach(en => en.discard())\n  vrdFree", "  vrdFree", "soldiers stay after the raid"],
  [V, ".forEach(p => p.removeTag('dune_front_fighter'))", "", "a player stays a target"],
  [V, "delete o.rw })", "}) && null", "nobody is told of the loss"],
  [V, "Math.floor(prize[1] / 4)", "prize[1]", "the whole prize"],
  [V, "VRD.raise); names", "0); names", "no standing for a raid won"],
  [V, "if (!joueurs(s).length || !vilOn(s)) return vrdEnd(s, run, 'off')", "", "a server without players loses"],
  [V, "run.cave ? 'hold' : 'attack'", "'attack'", "enemies walk over the roof of a cave"],
  [V, "foes.some(en => run.cave || ", "foes.some(en => ", "who hides in a cave wins"],
  [V, "<= VRD.hold)", "<= 999)", "an enemy far away takes the stores"],
  [V, "if (run.away >= VRD.gone) return vrdEnd(s, run, 'lost')", "", "who leaves wins"],
  [V, "opsLoaded(s, run.spot) ? run.gone + 1 : 0", "run.gone + 1", "far is taken for dead"],
  [V, "'minecraft:glowing'", "'minecraft:luck'", "the last enemies stay hidden"],
  [V, "getId()) > 0", "getId()) >= 0", "raids in peaceful"],
  [V, " && !vrdBusy(s)", "", "a raid during a war"],
  [V, "p.isCreative() || ", "", "a raid for a builder"],
  [V, " || p.getTags().contains('dune_front_fighter') == true) return", ") return", "a raid for a fighter"],
  [V, " || vilFighting(v.k)) return", ") return", "a raid during a duel"],
  [V, "!vilAwake(v, era) || ", "", "a raid on a sleeping village"],
  [V, "if (vilOwn(v, id) >= VIL.tiers[1] || v.chief == id) ", "", "a raid for a stranger"],
  [V, "vrdMem.looks[v.k] || 0) + 1", "vrdMem.looks[v.k] || 0) + 9", "no time to arrive"],
  [V, "|| vrdMem.run || ", "|| ", "two raids at once"],
  [T, "if (en.tags.contains(tag) != true) old.push(en)", "if (en.tags.contains(tag) != true) return", 'the trader of yesterday stays'],
  [T, "{ if (here) old.push(en); here = true }", "here = true", 'two traders on one spot'],
  [T, "if (!here) {\n    let tags", "if (true) {\n    let tags", 'the stock of the trader fills up again'],
  [T, "en.tags.contains('vil_guest') != true || ", "", 'a villager of somebody else is taken away'],
  [T, "p.persistentData.putInt('dune_guest_' + h, day)", "", 'the trader is announced without end'],
  [T, "guest: [24, -3], from: ['bene_gesserit', 'fremen', 'smugglers']", "guest: [24, 2], from: ['bene_gesserit', 'fremen', 'smugglers']", 'the trader in a wall'],
  [T, "guest: [38, -3], from: ['atreides', 'bene_gesserit']", "guest: [38, -3], from: ['smugglers', 'bene_gesserit']", 'a trader of the same world'],
  [G, "vilNo(p, vilWord(v, 'no.' + why), left)", "vilNo(p, 'no.' + why, left)", 'a wrong name is called a challenge'],
  [G, "getString('vil_on')) != '0'", "getString('vil_on')) == '1'", 'closed by default'],
  [R, 'if (vilGave(v, id, day)) return false', '', 'gifts without end'],
  [R, 'if (m.kn >= VIL.kills) return 0', '', 'kills without end'],
  [R, "if (VIL.held[vilKind(v)]) return 'place'", '', 'Tabr can be taken'],
  [R, "if (who.era < law.eras[0] || who.era > law.eras[1] || (way == 'oath' && (who.era < 2 || vilHouse(v) != 'fremen'))) return 'era'", '', 'no era'],
  [R, "if (who.busy) return 'busy'", '', 'two challenges at once'],
  [R, 'const due = !v.paid', 'const due = true', 'prize paid again'],
  [R, "if (v.s == day) return 'share_done'", '', 'share without end'],
  [R, 'if (!v.lives) v.turn++', '', 'the dead lead again'],
  [G, "how != 'death', how", "false, how", 'a naib who yields is dead'],
  [G, "  vilTry(v, id, vilDay(s))\n", '', 'a challenge at any time'],
  [G, "'rules_yield' : 'rules').color('yellow')", "'rules_yield' : 'rules').color('red')", 'the rule leaves the window'],
  [G, "  if (ready) {\n", "  if (false) {\n", 'the rule is not told'],
  [G, "  duels[id].told = true", '', 'a village lost says two things'],
  ['dune_duel.js', "if (!d.told) p.tell", 'if (false) p.tell', 'the other duels lost their word'],
  [G, "if (h.v.chief != String(p.uuid)) return vilNo(p, vilWord(h.v, 'not_chief'))", '', 'anyone gives the sietch back'],
  [G, "!!duels[id] && ", '', 'a claimant who left blocks the sietch'],
  [G, "  dvTake(p, need[0], need[1], 'villages')\n", '', 'free gifts'],
  [G, "requires(src => src.hasPermission(2))", 'requires(src => true)', 'a command for everybody'],
  [M, "|| !DUELS[d.key].mercy ", '', 'every duel spares'],
  [M, "|| landsForced(e.source)", '', 'the command kill is refused'],
  [M, "  e.cancel()\n", '', 'the claimant dies and loses their items'],
  [M, "  duelEnd(s, String(p.uuid), 'dead')\n", '', 'the fight goes on after a defeat'],
  [G, "if (end != 'won') vilBeaten(s, q, k)", '', 'a defeat is free'],
  [R, "if (v.chief && vilWait(v.took, VIL.safe, who.day)) return 'safe'", '', 'no protection after a taking'],
  [R, "  if (v.chief) v.tried = day\n", '', 'attempts without end against a chief'],
  [R, "if (vilNum(who.led) >= VIL.led) return 'many'", '', 'villages without end'],
  [G, " + now.length", '', 'a running challenge is not counted'],
  [R, "v.chief ? vilLaw(v).champ", "false ? vilLaw(v).champ", 'the naib dies again'],
  [G, "  if (gone && !there) vilTell(st, gone, String(p.username), k)\n", '', 'an absent chief is not told'],
  [G, "vilRuled = true; vilRules(s.persistentData.getString(VIL_OWN))", 'vilRuled = true', 'the numbers are forgotten'],
  [G, " && box.goods[need[0]] < n) return", ' && false) return', 'one shaft in a parcel is enough'],
  [G, "if (box.address != clAddress(vilSietch(v)))", 'if (false)', 'any address'],
  [G, 'vilDay(s), VIL.crate)', 'vilDay(s))', 'a parcel is worth a handful'],
  [H, "|| by.indexOf(who) >= 0) return null", ") return null", 'one fisher tells everything'],
  [H, "  m.t = day\n  return vilLose", "  return vilLose", 'a guess every minute'],
  [H, "  delete m.q\n", '', 'the affair goes on after a wrong name'],
  [H, "return q && q.o == vilHead(v) ? q : null", 'return q || null', 'an old affair is worth a village'],
  [H, "v.turn ? '#' + v.turn : ''", "''", 'an old proof against the heir'],
  [H, "v.chief + '@' + v.took", 'v.chief', 'an old proof against a chief who came back'],
  [H, 'spots: { giedi_factory: [31, 1, 35] },', '', 'the overseer beside the first visitor'],
  [P, "if (n - 1 != vilThief(q)) {", 'if (false) {', 'any name is right'],
  [P, "if (q.s != 'seal') return atrCard(s, p, h, q)", '', 'a village without the word of the Duke'],
  [P, "  if (vilMissed[at.k] < 2) return\n", '', 'a second steward while the chunk loads'],
  [P, "  if (!chair) return\n  const on", '  const on', 'a hamlet without chair breaks'],
  [P, "  if (had) return\n  marks", '  marks', 'guards without end'],
  [P, "if (vilSeat(at) && !chair) return", '', 'the steward in the street'],
  [P, "if (!v || !vilGuest(p, v)) return\n", '', 'the officer speaks to everybody'],
  [G, "let big = Math.max(1, vilSize(h.v))", 'let big = 1', 'a capital is worth a village'],
  [H, "(i == bad ? 6 + q.n % 9 : 0)", '0', 'a ledger without a false line'],
  [K, "    let cost = vilWrong(v, String(p.uuid), vilDay(s))\n", '    let cost = 0\n', 'a wrong shift costs nothing'],
  [K, "q.s = 'proof'", "q.s = 'seal'", 'the overseer drugged without the Baron'],
  [K, "vilFight(s, p, h, 'overseer_yield', 'yield')", "vilFight(s, p, h, 'overseer_yield', 'death')", 'the overseer who yields is dead'],
  [K, "vilFight(s, p, h, 'overseer', 'death')", "vilFight(s, p, h, 'overseer', 'yield')", 'the dead overseer keeps the books'],
  [K, "  if (!by) return vilNo(p, 'harkonnen.no.officer')\n", '', 'the ledger is sold from anywhere'],
  [K, " || !vilAwake({ k: 'overseer:' }, vilEra(s))", '', 'the officer still writes to a dead Baron'],
  [G, "(vilLaw(v).prey == 'brigands' && !BRIGANDS.includes(id)) || ", '', 'praised for killing the soldiers of the House'],
  [G, "  if (ring) duels[id].last = [ring.x, ring.y, ring.z]", '', 'the claimant is brought back outside the ring'],
  [R, "vilLaw(v).champ || 'sietch_champ'", "'sietch_champ'", 'a Fremen fights for the Harkonnens'],
  [T, "if (!vilOn(s)) return vilNo(p, 'off')", '', 'a town while the villages are closed'],
  [T, '&& String(col.getPermissions().getOwner()) == VIL_TOWNS[h].owner', '', 'the colony of a player is taken for the town'],
  [T, '${c.y - 2} ${c.z + law.pond[1]}', '${c.y} ${c.z + law.pond[1]}', 'a puddle for the fisher'],
  [T, 'if (wet > all.length / 10)', 'if (wet > 99)', 'a town in the sea'],
  [T, 'wet > all.length / 10', 'wet > 0', 'a pond stops a town'],
  [T, 'at(0.9) - at(0.1) > TOWN.steep', 'false', 'a town on a cliff'],
  [T, "if (all[h] && townCol(s, h, all[h])) return vilNo(p, 'town.had')", '', 'two towns'],
  [T, "return v.name || id, perm.getRankOfficer()".slice(7), "v.name || id, perm.getRankOwner()", 'the chief owns the colony'],
  [T, "if (old) perm.setPlayerRank(UUID.fromString(old), perm.getRankNeutral(), level)", '', 'an old chief keeps the rank'],
  [T, 'const townChief = (on, v) => (on && v', 'const townChief = (on, v) => (v', 'an officer behind a closed gate'],
  [T, "perm.getRankOfficer().setColonyManager(false)", '', 'an officer takes the colony with a command'],
  [T, "perm.setPermission(perm.getRankOfficer()", "perm.setPermission(perm.getRankNeutral()", 'the officer takes down the huts'],
  [T, 'if (!near.length) return', '', 'the town works for nobody'],
  [T, '(!t.full || fresh)', 'true', 'the dead come back at once'],
  [T, 'if (had < g[1]) H', 'H', 'the stores overflow'],
  [T, "      townUndo(s, h)\n", '', 'half a colony left behind'],
  [T, "if (half) townUndo(s, h)", '', 'half a town kept after a stop'],
  [T, "hold: 1, half: 1 }", 'hold: 1 }', 'half a town nobody knows'],
  [T, "  delete all[h].half\n", '', 'a town never whole'],
  [T, "|| all[h].half) return", ') return', 'people in half a town'],
  [T, "townForce(s, h, c, 'remove'); return say(", 'return say(', 'chunks forced after a failure'],
  [T, "    townForce(s, h, c, 'remove')\n    delete one.at", '    delete one.at', 'chunks of a refused ground forced for ever'],
  [T, "tskSave(s, h, { end: 1 })   // once in a world", '// once in a world', 'a deleted town comes back'],
  [T, "if (townLoad(s)[h]) return tskSave", 'if (false) return tskSave', 'a search beside a town of before'],
  [T, "if (!men.length) return", '', 'a search for nobody'],
  [T, "if (!tskAlone(s, h, c) || !tskWild", 'if (!tskWild', 'a town on the head of a player'],
  [T, "|| !tskAlone(s, h, c)) return leave", ') return leave', 'a town under a traveller'],
  [T, "if (site.why) return next()", '', 'chunks made in the sea'],
  [T, "|| !tskWild(level, c) ||", '||', 'a town in a colony'],
  [T, "|| !tskWild(level, c) ||", '|| !townMgr().isFarEnoughFromColonies(level, new BlockPos(c.x + 23, 64, c.z + 24)) ||', 'the server waits for MineColonies'],
  [T, "if (!townMgr().isFarEnoughFromColonies(level, new BlockPos(c.x + 23, 64, c.z + 24))) return leave('a colony is close')", '', 'a town in a colony after all'],
  [T, "if (src.getChunkNow(q[0], q[1]) == null) return", 'if (false) return', 'the server waits for the chunks'],
  [T, "++waited > TSK.wait ?", 'false ?', 'a ground waited for ever'],
  [T, "if (!landFree(level, q[0], q[1], VIL_TOWNS[h].scenery)) return leave('not wild')", '', 'a town on a village'],
  [T, "if (site.why) return leave(site.why)", '', 'the real ground is not looked at'],
  [T, 's.scheduleInTicks(1, next)', 'next()', 'the land read in one go'],
  [T, "if (townBusy || townLoad(s)[h]) return   //", '//', 'a second town beside the one of an operator'],
  [T, "if (one.n >= TSK.tries)", 'if (false)', 'a search for ever'],
  [T, "if (!townLoad(s)[h]) townForce(s, h, all[h].at, 'remove')", '', 'chunks forced after a restart'],
  [T, "    delete all[h].at\n", '', 'a search stuck after a restart'],
  [T, "tskTold[h + id] = 1", '', 'the town is spoken of all the time'],
  [T, "  tskTold[h + id] = 1", '  Object.keys(VIL_TOWNS).forEach(o => { tskTold[o + id] = 1 })', 'the second town is never spoken of'],
  [T, ", vilSietch(v)))   // dune_ops.js", ", 'Orsa'))", 'the town under another name'],
  [T, "['mechanic', 'craftsmanship/metallurgy/mechanic3'", "['mechanic', 'craftsmanship/metallurgy/mechanic1'", 'a hut without its furniture'],
  [T, "'fundamentals/miner3', 17,", "'fundamentals/miner3', 13,", 'a hut on a street'],
  [T, ' || tskHomes(level, c)', '', 'chunks made for a place already taken'],
  [T, ".startsWith('dune:') &&", ".startsWith('') &&", 'the free side is never found'],
  [T, "q[1], VIL_TOWNS[h].scenery)", 'q[1])', 'a natural vent taken for a camp'],
  [T, '[63, -8, 19]', '[60, -8, 19]', 'a stack in another'],
  [T, '${top + 1} ${z + 1} minecraft:campfire', '${top + 2} ${z + 1} minecraft:campfire', 'a fire in the air'],
  [T, "'minecraft:blackstone', 'minecraft:gray_concrete_powder'", "'minecraft:blackstone', 'minecraft:grass_block'", 'a lawn on Giedi Prime'],
  [H, "town: 'town_harkonnen_giedi_2',", '', 'the town of the Harkonnens belongs to nobody'],
  [H, "town: 'town_bene_gesserit_wallach_2',", '', 'the town of the Sisterhood belongs to nobody'],
  [T, 'if (law.cloister) townCloister', 'if (false) townCloister', 'no cloister'],
  [T, 'band(3.5, 4.5, 0,', 'band(3.9, 4.5, 0,', 'the water of the cloister runs out'],
  [T, 'band(5.5, 9.5, 5,', 'band(6.5, 9.5, 5,', 'posts which hold nothing'],
  [T, "['flared_needle_2', 56, -22, -2]", "['flared_needle_2', 55, -22, -2]", 'a needle off the axis'],
  [T, "  school: [['minecraft:paper', 32]],\n", '', 'nothing for the school'],
  [H, "town: 'town_corrino_salusa_2',", '', 'the garrison of Salusa belongs to nobody'],
  [T, 'VIL_TOWNS[h].dress || h', 'h', 'the garrison wears the clothes of no House'],
  [T, "[44, -14, 4]", '[44, -14, 12]', 'a colour turned to the wall'],
  [T, "law.wall || ['minecraft", "['minecraft", 'white walls in the prison world'],
  [H, "town: 'town_smugglers_arrakis_2',", '', 'the port belongs to nobody'],
  [T, 'if (law.ship) out', 'if (false) out', 'no ship'],
  [T, 'if (law.pad) out', 'if (false) out', 'no pad'],
  [T, "['block_frigate_smugglers', 20, -27]", "['block_frigate_smugglers', 20, -26]", 'the ship beside its pad'],
  [T, '< TSK.colony) free = false', '< 1) free = false', 'two towns in one place'],
  [T, 'here.find(o => !all[o] || !townCol(s, o, all[o])) || here[0]', 'here[0]', 'the second town of a world is never asked for'],
  [H, "town: 'town_fremen_arrakis_2',", '', 'the town of the Fremen belongs to nobody'],
  [T, 'if (law.ring) townRing', 'if (false) townRing', 'no ring'],
  [T, 'b.band(-1, 5.5, 0,', 'b.band(-1, 4.5, 0,', 'a hole in the ring'],
  [T, '${y + 1} ${z - 8} ${x + 1}', '${y + 1} ${z - 6} ${x + 1}', 'the way into the ring is closed'],
  [T, 'Tags:["seat_duel"]}`)', 'Tags:["seat"]}`)', 'the duel has no mark'],
  [T, "['rock_boulder_3', 9, -20, 0]", "['rock_boulder_3', 7, -20, 0]", 'a rock on the street'],
  [H, "town: 'town_corrino_kaitain_2',", '', 'the town of the Emperor belongs to nobody'],
  [T, '[42, -21, 44, -20, 16]', '[41, -21, 43, -20, 16]', 'a gate off the axis'],
  [T, "['topiary_1', 4, 19, 0]", "['topiary_1', 4, 15, 0]", 'a bush in the kitchen'],
  [T, "['cypress_1', 23, -18, 1]", "['cypress_1', 23, -18, 0]", 'a tree sunk in the ground'],
  [T, 'if (law.plants) law.plants', 'if (false) law.plants', 'a garden without trees'],
  [T, "  florist: [['minecolonies:compost', 32], ['minecraft:shears', 1]],\n", '', 'nothing for the florist'],
  [T, "if (tskTold[h + id] || p.persistentData.getBoolean('dune_town_' + h)", 'if (tskTold[h + id]', 'the town is spoken of to who knows it'],
  [T, 'up: 48', 'up: 24', 'the tops of the trees stay in the air'],
  [T, "playNote(s, 'town|founded|' + h)", '', 'the log does not know the town'],
  [T, '    townRelease(s, h)\n    if (half)', '    if (half)', 'chunks forced after a stop'],
  [T, '&& !seen.contains(p)', '', 'the player is counted again at each look'],
  [T, '|| 0) + 1) >= 2)', '|| 0) + 1) >= 1e9)', 'a town without its steward'],
  [R, " && vilKind(v).indexOf('town_') != 0", '', 'the town falls out of the register'],
  [G, '    vilRanks(s, vilLoad(s))\n', '', 'the gate leaves the rank'],
  [O, "if (rep < PAT_FAVOUR)", 'if (false)', 'a stranger gets the patent'],
  [O, "if (have < price)", 'if (false)', 'shares without money'],
  [O, "  dvTake(p, 'dune:solari', price, 'villages_others')\n", '', 'free shares'],
  [O, 'shares[v.chief ? 1 : 0]', 'shares[0]', 'one price for all'],
  [O, "  p.give(Item.of(gift[0], gift[1]))\n", '', 'the Sisters teach nothing'],
  [H, 'eras: [0, 0], never', 'eras: [1, 4], never', 'the Sisterhood can be taken'],
  [H, "VIL_HOUSES[h].words || h) + '.' + key", "h) + '.' + key", 'the warden has no words'],
  [G, "if (vilLaw(h.v).shares) return smgClaim(s, p, h)", '', 'a duel for a cave'],
  ['dune_villages_friends.js', "&& vilTier(vilTeam(v, planTeam(p))) >= VFR.tier", "", "a stranger has a bed"],
  ['dune_villages_friends.js', "=> vilGuest(p, v) && ", "=> ", "an enemy has a better price"],
  ['dune_villages_friends.js', " && !vilRaided(v, vrdTime(s))\n", "\n", "a better price after a raid lost"],
  ['dune_villages_friends.js', "m.h[m.h.length - 1]", "null", "nobody knows the way"],
  ['dune_villages_friends.js', "String(p.getRespawnDimension().location()) == v.dim && ", "", "a bed of another world is this one"],
  ['dune_villages_friends.js', " && Math.hypot(at.getX() - v.x, at.getZ() - v.z) <= VFR.home", "", "a bed far away is this one"],
  ['dune_villages_friends.js', "if (!vfrSleeps(p, v)) row", "if (true) row", "the bed is offered again"],
  ['dune_villages_friends.js', "if (vilRaided(h.v, vrdTime(s))) return vilNo(p, 'raid.shut') || null\n", "\n", "the raid is not the reason told"],
  ['dune_villages_friends.js', "return vfrFriend(s, p, h.v) ? h.v", "return true ? h.v", "the command forgets the standing"],
  ['dune_villages_friends.js', "if (!p.onGround()) return vilNo(p, 'bed_ground')", "", "a bed in the air"],
  ['dune_villages_friends.js', "if (day > g.d + 1)", "if (false)", "a guide for ever"],
  ['dune_villages_friends.js', "if (day > g.d + 1)", "if (day > g.d)", "a guide for an evening"],
  ['dune_villages_friends.js', "if (String(p.level.dimension) != g.dim) return", "", "a way in another world"],
  ['dune_villages_friends.js', "if (far > VFR.near) return", "return", "the guide never stops"],
  ['dune_villages_friends.js', "directionKey(dx, dz)", "directionKey(dz, dx)", "the wrong way"],
  ['dune_villages_friends.js', "      p.persistentData.putString(VFR_KEY, '')\n    }\n  })", "    }\n  })", "an error every second"],
  ['dune_villages_friends.js', "en.tags.contains('vil_guest') != true || ", "", "every villager is cheap"],
  ['dune_villages_friends.js', "VFR.deal, 0, true", "VFR.deal, 1, true", "a larger discount"],
  ['dune_villages_friends.js', "if (v && vfrFriend(s, p, v)) p.potion", "if (v) p.potion", "a discount for everybody"],
  [T, "if (vfrFriend(s, p, v)) p.tell(", "if (true) p.tell(", 'a guest is told of a lower price'],
  ['dune_villages_rumours.js', "left.length ? left[", "places.length ? places[", "a place found is spoken of again"],
  ['dune_villages_rumours.js', "+ day) % left.length", ") % left.length", "the same rumour every day"],
  ['dune_villages_rumours.js', ".slice(-VRU.heard)", "", "rumours kept without end"],
  ['dune_villages_rumours.js', ".slice(-VRU.seen)", "", "places kept without end"],
  ['dune_villages_rumours.js', "if (had.some(q => vruKey(q) == vruKey(o))) return false", "", "a rumour heard twice is written twice"],
  ['dune_villages_rumours.js', "<= VRU.there", "<= 9999", "found without going there"],
  ['dune_villages_rumours.js', "m.h = m.h.filter(q => q !== o)", "", "thanked again and again"],
  ['dune_villages_rumours.js', "vilRaise(m, VRU.give)", "", "no thanks"],
  ['dune_villages_rumours.js', "if (v.dim != dim) return", "", "found in another world"],
  ['dune_villages_rumours.js', "d >= VRU.close && ", "", "the village speaks of itself"],
  ['dune_villages_rumours.js', " && d <= VRU.far", "", "a place at the end of the world"],
  ['dune_villages_rumours.js', "if (vruMem.places[v.k] || ", "if (", "the search starts again"],
  ['dune_villages_rumours.js', " || vruMem.work.some(w => w.k == v.k)", "", "the search is asked at every look"],
  ['dune_villages_rumours.js', "if (w) vruMem.places[w.k] = []", "", "a broken world is asked for ever"],
  ['dune_villages_rumours.js', "if (!v || !vilGuest(p, v)) return", "if (!v) return", "an enemy is spoken to"],
  ['dune_villages_rumours.js', "if (vruMem.told[k] == day) return", "", "a passer-by never stops"],
  ['dune_villages_rumours.js', "if (!vruMem.near[k] || ", "if (", "no time to arrive"],
  ['dune_villages_rumours.js', "!shut && !vilGave(v, id, day)", "!shut", "a need already met"],
  ['dune_villages_rumours.js', "if (v.past) says", "if (false) says", "no memory"],
  [R, "v.past = [v.chief ? v.name : vilNaib(v), ", "v.past = [vilNaib(v), ", "the wrong name is remembered"],
  [R, "if (v.chief) v.past = [v.name, 'left']", "", "nobody remembers a chief who left"],
]
// every defect is its own world, so they are shared between four threads, in order: defects of one part stand together
const SHARE = 4
if (threads.isMainThread) {
  const parts = Array.from({ length: SHARE }, (_, n) => new Promise((done, fail) => {
    let got = null
    new threads.Worker(__filename, { workerData: n }).on('message', m => { got = m }).on('error', fail)
      .on('exit', code => (got ? done(got) : fail(new Error('a thread of defects ended without an answer: ' + code))))
  }))
  Promise.all(parts).then(all => {
    const missed = [].concat(...all.map(a => a.missed))
    assert(!missed.length, 'defects nobody sees: ' + missed.join('; '))
    assert.strictEqual(all.reduce((n, a) => n + a.seen, 0), defects.length, 'defects nobody tried')
    console.log(`villages: ${tests.length} tests, texts in 11 languages, ${defects.length} injected defects seen`)
  }).catch(err => { console.error(err); process.exit(1) })
} else {
  const cut = n => Math.round(defects.length * n / SHARE), mine = defects.slice(cut(threads.workerData), cut(threads.workerData + 1))
  const missed = [], order = tests.slice()
  mine.forEach(([file, from, to, name]) => {
    const change = { [file]: [from, to] }
    boot(change)   // the line must still exist, and the script still load
    // the test which saw the last defect is asked first
    const i = order.findIndex(([, f]) => { try { f(change); return false } catch (err) { return true } })
    if (i < 0) missed.push(name)
    else order.unshift(order.splice(i, 1)[0])
  })
  threads.parentPort.postMessage({ missed, seen: mine.length - missed.length })
}
