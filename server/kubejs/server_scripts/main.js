// i18n helpers shared by all server scripts (function declarations are visible across files).
// Texts live in kubejs/assets/dune/lang/<locale>.json under the "dune." prefix and are
// resolved on each player's client, so everyone reads their own language.

// Translatable chat component: TR('welcome.header') or TR('camp.signalled', 120, TR('dir.3'))
function TR(key) {
  const a = []
  for (let i = 1; i < arguments.length; i++) a.push(typeof arguments[i] === 'number' ? String(arguments[i]) : arguments[i])
  return Text.translate('dune.' + key, a)
}
// Plain-object form of a translation, usable inside JSON text for commands.
function TO(key) {
  const o = { translate: 'dune.' + key }
  if (arguments.length > 1) o.with = Array.prototype.slice.call(arguments, 1).map(a => typeof a === 'number' ? String(a) : a)
  return o
}
// JSON string for /title, /tellraw, CustomName: TJ('imperium.sardaukar_title', 'red', arg1, ...)
function TJ(key, color) {
  const o = TO.apply(null, [key].concat(Array.prototype.slice.call(arguments, 2)))
  if (color) o.color = color
  return JSON.stringify(o)
}
