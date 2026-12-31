// The people who stand still look at the player who comes close (server_scripts/dune_look.js).
const fs = require('fs'), path = require('path')
const src = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_look.js'), 'utf8')
let players = [], people = [], bad = 0, tick = null
const ok = (c, what) => { if (!c) { bad++; console.log('  FAIL ' + what) } }
const world = { getEntitiesWithin: b => people.filter(q => Math.abs(q.x - b.x) <= b.r && Math.abs(q.y - b.y) <= b.h && Math.abs(q.z - b.z) <= b.r) }
const env = {
  joueurs: () => players, yawOf: en => en.yaw, ServerEvents: { tick: f => { tick = f } },
  AABB: { of: (a, b, c, d, e, f) => ({ x: (a + d) / 2, y: (b + e) / 2, z: (c + f) / 2, r: (d - a) / 2, h: (e - b) / 2 }) },
}
const api = new Function(...Object.keys(env), src + ';return {lokYaw,lokPairs,lokStep}')(...Object.values(env))
const person = (id, x, z, o) => Object.assign({ uuid: id, type: 'minecraft:villager', x, y: 64, z, yaw: 90, head: 90, noAi: true, tags: [], gone: false,
  isAlive() { return !this.gone }, isRemoved() { return this.gone }, isNoAi() { return this.noAi }, getTags() { return { contains: t => this.tags.includes(t) } }, setYHeadRot(y) { this.head = y } }, o)
const player = (x, z, o) => Object.assign({ x, y: 64, z, level: world, isSpectator: () => false, isInvisible: () => false }, o)
const near = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180) < 0.01

// the four ways: south 0, west 90, north 180, east -90
;[[0, 5, 0], [-5, 0, 90], [0, -5, 180], [5, 0, -90]].forEach(([x, z, yaw]) => ok(near(api.lokYaw({ x: 0, z: 0 }, { x, z }), yaw), 'yaw towards ' + x + ',' + z))

const chief = person('a', 0, 0), walker = person('b', 1, 0, { noAi: false }), body = person('c', 0, 1, { tags: ['dune_blade_body'] }), cow = person('d', 1, 1, { type: 'minecraft:cow' })
people = [chief, walker, body, cow]
players = [player(0, 4)]
api.lokStep({})
ok(near(chief.head, 0), 'the chief looks at the player')
ok(chief.yaw == 90, 'their own yaw is not touched')
ok([walker, body, cow].every(q => q.head == 90), 'nobody else is turned')
players = [player(0, 4), player(2, 0)]
api.lokStep({})
ok(near(chief.head, -90), 'the nearest player is the one looked at')
players = [player(0, 30)]
api.lokStep({})
ok(chief.head == 90, 'left alone, they look ahead again')
players = [player(5, 5)]
api.lokStep({})
ok(chief.head == 90, 'the corner of the box is too far')
players = [player(0, 4, { isSpectator: () => true })]
api.lokStep({})
ok(chief.head == 90, 'a spectator is not seen')
players = [player(0, 4)]
api.lokStep({})
chief.gone = true; chief.head = 12
api.lokStep({})
ok(chief.head == 12, 'somebody removed is left alone')
let runs = 0
players = { forEach: () => { runs++ } }
for (let t = 0; t < 40; t++) tick({ server: { tickCount: t } })
ok(runs == 4, 'twice a second, not more')
console.log(bad ? bad + ' failure(s)' : 'people look at the player: ok')
process.exit(bad ? 1 : 0)
