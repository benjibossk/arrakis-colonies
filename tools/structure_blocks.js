// Reads a structure file (.nbt) for the tests: { size, at(x, y, z) } gives the block name, or null where nothing is saved.
const fs = require('fs'), path = require('path'), zlib = require('zlib')
function nbt(buf) {
  let i = 0
  const str = () => { const n = buf.readUInt16BE(i); i += 2 + n; return buf.toString('utf8', i - n, i) }
  const list = read => { const n = buf.readInt32BE(i); i += 4; return Array.from({ length: n }, read) }
  const value = type => {
    switch (type) {
      case 1: return buf.readInt8(i++)
      case 2: i += 2; return buf.readInt16BE(i - 2)
      case 3: i += 4; return buf.readInt32BE(i - 4)
      case 4: i += 8; return Number(buf.readBigInt64BE(i - 8))
      case 5: i += 4; return buf.readFloatBE(i - 4)
      case 6: i += 8; return buf.readDoubleBE(i - 8)
      case 7: return list(() => buf.readInt8(i++))
      case 8: return str()
      case 9: { const of = buf[i++]; return list(() => value(of)) }
      case 10: { const o = {}; for (let t; (t = buf[i++]) != 0;) { const k = str(); o[k] = value(t) } return o }
      case 11: return list(() => value(3))
      case 12: return list(() => value(4))
    }
    throw new Error('nbt type ' + type)
  }
  const type = buf[i++]
  str()
  return value(type)
}
module.exports = function structure(name) {
  let buf = fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'data', 'dune', 'structure', name.replace('dune:', '') + '.nbt'))
  if (buf[0] == 0x1f && buf[1] == 0x8b) buf = zlib.gunzipSync(buf)
  const d = nbt(buf), map = new Map(), states = new Map()
  d.blocks.forEach(b => { map.set(b.pos.join(), d.palette[b.state].Name); states.set(b.pos.join(), d.palette[b.state]) })
  return { size: d.size, at: (x, y, z) => map.get([x, y, z].join()) || null, props: (x, y, z) => (d.palette[(d.blocks.find(k => k.pos.join() == [x, y, z].join()) || {}).state] || {}).Properties || {}, entities: d.entities || [], state: (x, y, z) => states.get([x, y, z].join()) || null }
}
// what a man can stand in
module.exports.open = name => !name || /^minecraft:(air|cave_air|structure_void|ladder|light|torch|wall_torch|.*carpet|.*banner|.*button|.*_door|.*pressure_plate|chain)$/.test(name)
