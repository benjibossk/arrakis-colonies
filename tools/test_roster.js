// The lists of a team in tenders and proving trials: who leaves the FTB party leaves the record.
// node tools/test_roster.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const read = f => fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', f), 'utf8')

// the two team readers alone, with a party that can change
function game(file, name) {
  const party = {}, src = read(file), from = src.indexOf('function ' + name + '(')
  const ctx = {
    planParty: id => party[id] || null,
    planTeam: p => Object.keys(party).filter(id => party[id] == party[p.uuid])
  }
  vm.createContext(ctx)
  vm.runInContext(read('dune_roster.js') + '\n' + src.slice(from, src.indexOf('\n}', from) + 2), ctx)
  return { party: party, team: (st, id) => ctx[name](st, { uuid: id }), prune: st => ctx.rosterPrune(st) }
}
const list = x => Array.from(x)

for (const [file, name, done, has] of [
  ['dune_tender.js', 'tenderTeam', { 1: ['plate'] }, d => d[1].indexOf('plate') >= 0],
  ['dune_trials.js', 'flyTeam', { kite: 1 }, d => d.kite === 1]]) {
  const G = game(file, name), st = { teams: [], used: [] }
  Object.assign(G.party, { a: 'P', b: 'P', c: 'P' })
  const team = G.team(st, 'a')
  assert.deepStrictEqual(list(team.m), ['a', 'b', 'c'])
  team.done = done
  st.used = [['craft-1', 'a']]
  G.team(st, 'b')

  // the founder leaves: the party keeps the record, the founder gets a new one that remembers what was done
  G.party.a = 'a'
  assert.strictEqual(G.team(st, 'b'), team, name)
  assert.deepStrictEqual(list(team.m), ['b', 'c'], name + ' still lists the one who left')
  assert.strictEqual(st.used[0][1], 'b')
  const own = G.team(st, 'a')
  assert.notStrictEqual(own, team, name + ': the one who left still works on the team record')
  assert.deepStrictEqual(list(own.m), ['a'])
  assert.ok(has(own.done), name + ': leaving must not let the same work be paid again')

  // nobody can say which party an offline system gives: nothing moves
  delete G.party.c
  G.prune(st)
  assert.deepStrictEqual(list(team.m), ['b', 'c'])
  console.log('ok   ' + name + ' drops who has left the party')
}
