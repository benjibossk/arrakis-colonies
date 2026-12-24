// Spoken lines of the NPCs (issue #178). Not the Bene Gesserit "Voice" power, which is dune_voix.js.
// sietchSays and basharSays call npcVoice with the chat line: the sound of that line is played at the NPC,
// only for the player spoken to, on the "Voice/Speech" slider. The sound is chosen in the language of the
// player, else in English. A line with no file (not in VOICE_READY, dune_voice_ready.js) stays text only.
const VOICE_REPEAT = 600   // ticks before a player hears the same line again
const VOICE_RANGE = 16     // blocks between the player and the NPC who speaks
const voiceState = {}      // player uuid -> { sound, tick, heard: {sound: tick} }

function npcVoice(p, who, text) {
  if (!Object.keys(VOICE_READY).length) return
  // the voice is an extra: whatever goes wrong here must not stop the script that was talking
  try {
    npcVoicePlay(p, who, text)
  } catch (err) {
    console.warn(`[dune] voice of ${who}: ${err}`)
  }
}
function npcVoicePlay(p, who, text) {
  const key = String(text.getContents().getKey()).replace('dune.', '')
  const lang = String(p.clientInformation().language())
  const locale = VOICE_READY[`${lang}.${who}.${key}`] ? lang : 'en_us'
  const id = `${locale}.${who}.${key}`
  if (!VOICE_READY[id]) return

  const server = p.server, now = server.getTickCount(), uuid = String(p.uuid)
  const state = voiceState[uuid] || (voiceState[uuid] = { sound: '', tick: -1, heard: {} })
  if (state.heard[id] !== undefined && now - state.heard[id] < VOICE_REPEAT) return
  const npc = p.level.getEntities().find(en => en.tags.contains('dune_npc_' + who) && en.distanceToSqr(p) < VOICE_RANGE * VOICE_RANGE)
  if (!npc) return
  state.heard[id] = now

  const name = p.username, sound = 'dune_voice:' + id, x = npc.x, y = npc.y + 1.6, z = npc.z
  const play = () => {
    if (state.sound) server.runCommandSilent(`stopsound ${name} voice ${state.sound}`)
    state.sound = sound
    server.runCommandSilent(`playsound ${sound} voice ${name} ${x} ${y} ${z} 1 1`)
  }
  // Two lines on one click (the Bashar on Kaitain): the second waits for the first. Otherwise the last one wins.
  if (state.tick === now) {
    server.scheduleInTicks(VOICE_READY[state.sound.replace('dune_voice:', '')] + 10, () => {
      if (state.tick === now) play()
    })
    return
  }
  state.tick = now
  play()
}
