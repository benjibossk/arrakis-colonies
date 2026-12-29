// The standard of the Spacing Guild next to its agent in every spaceport. Called by dvStaff (dune_voyages.js).
// Planted once per spaceport, on free ground only: if players have built there, or took it away, nothing happens.
// [dx, dz] from the centre of the port: beside the agent and behind him, then a little further.
const FLG_SPOTS = [[3, -5], [4, -5], [3, -6], [4, -6], [5, -5], [5, -4]]

function flgFree(level, x, y, z) {
  return level.getBlock(x, y - 1, z).blockState.blocksMotion() &&
    String(level.getBlock(x, y, z).id) == 'minecraft:air' && String(level.getBlock(x, y + 1, z).id) == 'minecraft:air'
}

function flgPost(server, key, port, dim) {
  let flag = 'dune_port_' + key + '_flag', d = server.persistentData
  if (d.getBoolean(flag)) return
  let level = server.getLevel(dim), y = port.y + 1
  let spot = FLG_SPOTS.find(s => flgFree(level, port.x + s[0], y, port.z + s[1]) === true)
  if (spot) {
    duneMat(level, 'etendard', 'guild', port.x + spot[0], y, port.z + spot[1], 180)
    if (String(level.getBlock(port.x + spot[0], y, port.z + spot[1]).id) != 'minecraft:white_banner') {
      console.error('[dune] the Guild standard of the ' + key + ' spaceport could not be planted')
      return
    }
  }
  d.putBoolean(flag, true)
}
