// Long texts in the saved state. The game writes a text over 65535 bytes as an EMPTY one (UTFDataFormatException in the log), and all
// of it is lost at the next restart: a state that may grow goes through these two. Over 20000 characters it is cut in pieces
// `<key>_0`, `<key>_1`..., and `<key>` itself says how many: "+3".
const LONG_PIECE = 20000
function longPieces(raw) { let more = /^\+(\d+)$/.exec(raw); return more ? Number(more[1]) : 0 }
function longLoad(data, key) {
  let raw = String(data.getString(key) || ''), n = longPieces(raw)
  if (!n) return raw
  raw = ''
  for (let i = 0; i < n; i++) raw += String(data.getString(key + '_' + i))
  return raw
}
function longSave(data, key, raw) {
  let old = longPieces(String(data.getString(key) || '')), n = raw.length > LONG_PIECE ? Math.ceil(raw.length / LONG_PIECE) : 0
  for (let i = 0; i < n; i++) data.putString(key + '_' + i, raw.substring(i * LONG_PIECE, (i + 1) * LONG_PIECE))
  data.putString(key, n ? '+' + n : raw)
  for (let i = n; i < old; i++) data.putString(key + '_' + i, '')
}
