// The money of the quests is a shared pot (dune_pot.js): the sum, the rounding, the friend who is away.
const fs = require('fs'), path = require('path'), vm = require('vm')
const root = path.join(__dirname, '..')
const fail = []
const ok = (cond, what) => { if (!cond) fail.push(what) }

const paid = {}, told = [], login = [], saved = {}
const compound = () => { const m = {}; return { getInt: k => m[k] || 0, putInt: (k, v) => { m[k] = v }, remove: k => { delete m[k] } } }
const store = { getCompound: k => saved[k] || compound(), put: (k, v) => { saved[k] = v } }
let team = []
const player = id => ({ uuid: id, tell: t => told.push(id + ' ' + t.key) })
const ctx = {
  FactionTeams: { api: () => ({ isManagerLoaded: () => true, getManager: () => ({ getTeamForPlayerID: () => ({ isPresent: () => team.length > 0, get: () => ({ getMembers: () => team }) }) }) }) },
  TR: key => ({ key, color: () => ({ key }) }),
  dvGive: (s, p, what, n) => { ok(what === 'dune:solari', 'gives solari'); paid[p.uuid] = (paid[p.uuid] || 0) + n },
  PlayerEvents: { loggedIn: f => login.push(f) },
  ServerEvents: { commandRegistry: () => {} }
}
Object.assign(ctx, require('./fake_ledger.js'))
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(path.join(root, 'server/kubejs/server_scripts/dune_pot.js'), 'utf8'), ctx)
const reset = () => { Object.keys(paid).forEach(k => delete paid[k]); told.length = 0 }

// the sum: ten coins are 10 alone and 20 among five, and nobody alone ever loses
ok(ctx.potShare(10, 1) === 10 && ctx.potShare(10, 5) === 4, 'ten coins: ' + ctx.potShare(10, 1) + ', ' + ctx.potShare(10, 5))
for (let n = 1; n <= 512; n++) for (let k = 1; k <= 12; k++) {
  const share = ctx.potShare(n, k), pot = n * (k + 3) / 4
  ok(k > 1 || share === n, 'alone gets the base ' + n)
  ok(share * k >= pot && share * k < pot + k, 'pot of ' + n + ' among ' + k + ': ' + share * k)
  ok(share >= 1, 'a share is never empty')
}

const server = ids => ({ persistentData: store, players: ids.map(player) })

// a quest claimed by each member: only the claimer is paid, their share
reset(); team = ['a', 'b', 'c', 'd', 'e']
team.forEach(id => ctx.potClaim(server(team), player(id), 10))
ok(team.every(id => paid[id] === 4), 'five claims of four: ' + JSON.stringify(paid))

// alone: the base, and no message about a team
reset(); team = []
ctx.potClaim(server(['a']), player('a'), 32)
ok(paid.a === 32 && !told.length, 'alone: ' + paid.a + ' ' + told)

// a contract is claimed once: every share goes out, the absent friend's waits for them
reset(); team = ['a', 'b', 'c']
ctx.potSplit(server(['a', 'b']), player('a'), 16)
ctx.potSplit(server(['a']), player('a'), 16)
ok(paid.a === 16 && paid.b === 8 && !paid.c, 'contract: ' + JSON.stringify(paid))
reset()
login.forEach(f => f({ server: server(['a', 'c']), player: player('c') }))
login.forEach(f => f({ server: server(['a', 'c']), player: player('c') }))
ok(paid.c === 16, 'collected once: ' + paid.c)
login.forEach(f => f({ server: server(['b']), player: player('b') }))
ok(paid.b === 8, 'what was due to b while away: ' + paid.b)

// no quest pays money past the pot: every solari reward of the book is a pot command, in both copies
for (const dir of ['server/config', 'pack/config']) {
  const at = path.join(root, dir, 'ftbquests/quests/chapters')
  let shared = 0, once = 0
  for (const f of fs.readdirSync(at)) {
    const text = fs.readFileSync(path.join(at, f), 'utf8')
    const rewards = (text.match(/rewards: \[[^\n]*\n[\s\S]*?\n\t\t\t\]/g) || []).join('\n')
    ok(!/item: \{[^}]*"dune:solari" \}/.test(rewards), dir + '/' + f + ': money handed out past the pot')
    shared += (text.match(/command: "\/dune_pot \{p\} \d+"[^}]*\}, id: "\w+", permission_level: 2, silent: true, type/g) || []).length
    for (const m of text.matchAll(/command: "\/dune_pot_team .*/g)) {
      once++
      ok(/team_reward: true/.test(m[0]), dir + '/' + f + ': a contract claimed by each member would pay twice')
    }
  }
  ok(shared > 0 && once > 0, dir + ': ' + shared + ' shared, ' + once + ' contracts')
  console.log(dir + ': ' + shared + ' quest rewards, ' + once + ' contracts through the pot')
}

if (fail.length) { console.log(fail.slice(0, 10).join('\n') + '\n' + fail.length + ' failures'); process.exit(1) }
console.log('pot: ok')
