// The envoy of "Openly" (wx_embassy): one Sister has the name, and the escort is hers: node tools/test_embassy.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const kube = path.join(__dirname, '..', 'server', 'kubejs')
const src = (...p) => fs.readFileSync(path.join(kube, ...p), 'utf8').replace(/\r/g, '')
const ops = src('server_scripts', 'dune_ops.js')
const cut = head => { const i = ops.indexOf(head); assert(i >= 0, head); return ops.slice(i, ops.indexOf('\n}\n', i) + 3) }

// the data: every escort of the Sisters has the lead, and her name exists everywhere
const LEAD = 'era.who.e6_dortujla', NAME = 'dune.' + LEAD   // TO and TR put the prefix themselves
const story = src('server_scripts', 'dune_story_s3.js').split('\n').filter(l => l.includes('people: WX_SISTER'))
assert.strictEqual(story.length, 2)
story.forEach(l => assert(l.includes(`lead: '${LEAD}'`), l))
fs.readdirSync(path.join(kube, 'assets', 'dune', 'lang')).forEach(f => {
  const t = JSON.parse(src('assets', 'dune', 'lang', f))
  ;[NAME, 'dune.op.lead', 'dune.op.lead_down'].forEach(k => assert(t[k], f + ' ' + k))
})

// a small world: a keep to leave and one to reach
let mobs, told, lost, saved
const tagsOf = list => ({ contains: t => list.includes(t), list })
const step = { kind: 'escort', place: 'end', from: 'start', people: 'a_soldier@bene', lead: LEAD, wounded: 3, friends: 1, radius: 20 }
const run = { places: { start: { dim: 'w', x: 0, z: 0 }, end: { dim: 'w', x: 300, z: 0 } }, lost: 0, step: 0, n: 1 }
const level = { getEntities: () => mobs.slice() }
const s = { runCommandSilent() {}, getLevel: () => level, tell: t => told.push(t[0]) }
let death = null, now = step
const box = {
  Math, Object, JSON, String, console, OPS_SESSION: 'sess', OPS_SIZE: {}, OPS_WAKE: 64, opsMem: { ready: {} },
  TO: k => ({ translate: 'dune.' + k }), TR: function () { const a = Array.from(arguments); a.color = () => a; return a },
  opsLook: () => ',look', opsHands: () => '', opsHigh: () => 65, opsHunt: () => false, opsRunTag: () => 'run', opsLoaded: () => true, opsOrigin: st => st.from,
  opsCmd: (_, dim, c) => {
    const m = c.match(/^summon (\S+) (\S+) (\S+) (\S+) \{Tags:\[([^\]]*)\]/), named = c.match(/CustomName:'(.*?)'/)
    const list = m[5].replace(/"/g, '').split(','), e = { x: +m[2], z: +m[4], name: named ? JSON.parse(named[1]).translate : null, server: s }
    e.getTags = () => tagsOf(list); e.isAlive = () => mobs.includes(e); e.discard = () => { mobs = mobs.filter(o => o != e) }
    e.frontOrderName = () => 'follow'
    mobs.push(e)
  },
  opsNow: () => now, opsFar: () => 0, followIsFoe: () => false, followHelp() {}, followGap: () => 0, opsAmbushDue: () => false,
  EntityEvents: { death: f => { if (typeof f == 'function') death = f } }, opsLoad: () => ({ run }), opsLive: () => true, opsLeads: () => true,
  opsCalmLost: () => false, opsEscortLost: r => step.wounded - r.lost < 2, opsLose: () => { lost++ }, opsSave: () => { saved++ }
}
const i = ops.indexOf('EntityEvents.death(e => {')
vm.runInNewContext([cut('function opsDressed'), cut('function opsSummon'), cut('function opsSoldiers'), cut('function opsWounded'), cut('function opsEscort('), ops.slice(i, ops.indexOf('\n})\n', i) + 4)].join('\n') +
  '\nthis.wounded = opsWounded; this.escort = opsEscort', box)
const fresh = () => { mobs = []; told = []; lost = saved = 0; run.lost = 0; delete run.places.hurt; box.opsMem.leadGone = 0; now = step; box.wounded(s, run, now) }
const leads = () => mobs.filter(e => e.getTags().contains('dop_lead')), sisters = () => mobs.filter(e => e.getTags().contains('dop_hurt'))

// one name, once, and the others stay Sisters
fresh()
assert.strictEqual(sisters().length, 3)
assert.deepStrictEqual(sisters().map(e => e.name), [NAME, null, null])
assert.strictEqual(leads().length, 1)
// the others at the keep without her: nobody has arrived
sisters().slice(1).forEach(e => { e.x = 300 })
assert.strictEqual(box.escort(s, run, []), 0)
leads()[0].x = 300
assert.strictEqual(box.escort(s, run, []), 3)
// a Sister dies: the escort goes on, and she is still called again after a restart
death({ entity: sisters()[2], source: {} })
assert.deepStrictEqual([run.lost, lost, saved, told[0]], [1, 0, 1, 'op.people_down'])
mobs = []
box.wounded(s, run, step)
assert.deepStrictEqual(sisters().map(e => e.name), [NAME, null])
// she dies: lost, and said once
told = []
death({ entity: leads()[0], source: {} })
assert.deepStrictEqual([lost, told.join()], [1, 'op.lead_down'])
// she is nowhere (ground not loaded): called again after half a minute, never two of her
fresh()
const gone = leads()[0]
gone.discard()
for (let n = 0; n < 29; n++) assert.strictEqual(box.escort(s, run, []), 0)
assert.strictEqual(leads().length, 0)
box.escort(s, run, [])
assert.strictEqual(leads().length, 1)
mobs.push(gone)
box.escort(s, run, [])
assert.strictEqual(leads().length, 1)
// an escort without a lead is as before
now = Object.assign({}, step, { lead: undefined })
mobs = []; run.lost = 0; box.wounded(s, run, now)
assert.deepStrictEqual(sisters().map(e => e.name), [null, null, null])
sisters()[0].x = 300; sisters()[1].x = 0; sisters()[2].x = 0
assert.strictEqual(box.escort(s, run, []), 1)
console.log('embassy: one Dortujla, who must arrive, comes back after a restart and is never two; other escorts unchanged')
