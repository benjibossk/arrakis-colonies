// Which way somebody faces, in degrees. KubeJS renames getYRot and setYRot to yaw and setYaw, but the client half of
// Steam 'n' Rails (its mixin AccessorEntity) writes these two methods again without the new name. So a script finds
// `yaw` on a dedicated server, and only `getYRot` in single player, where the server runs inside the client. getXRot and
// setXRot (pitch) are in the same case. setYHeadRot and setBodyYaw are the same everywhere.
// The only place where these names may be written: tools/check_kubejs_names.py refuses them elsewhere.
function yawOf(en) {
  const yaw = en.yaw
  return Number(yaw === undefined || yaw === null ? en.getYRot() : yaw)
}
function yawTo(en, yaw) {
  if (typeof en.setYaw == 'function') en.setYaw(yaw)
  else en.setYRot(yaw)
}
