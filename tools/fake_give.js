// dvGive of dune_voyages.js for the false worlds of the tests: an item given is a line `give <player> <item> <n>`
module.exports = (s, p, what, n) => s.runCommandSilent(`give ${p.username} ${what} ${n}`)
