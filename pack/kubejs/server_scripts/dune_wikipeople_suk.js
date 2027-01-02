// The Suk doctor of the player. Once the Suk infirmary commission is paid, the school sends a doctor who treats
// poisons and wounds. Now and then somebody threatens the doctor's family: the signs can be seen, and the family can
// be bought back. Ignored for three days, the doctor turns at the next visit (a snooper still catches the dose).
// persistentData 'wkp_suk' { player uuid: { state: 'ok'|'threat', next, until, gen } }. Our own rules.
const WKP_SUK = { fee: 200, ransom: 150, rest: 6000, first: 72000, chance: 0.34, grace: 72000, immune: 6000, bed: 6 }

const wkpSukTrained = (s, p) => { const got = cmsLoad(s).got[String(p.uuid)]; return !!(got && got.infirmary) || p.persistentData.getBoolean('wkp_suk_grant') }

function wkpBedNear(p) {
  const r = WKP_SUK.bed, at = p.blockPosition()
  for (let x = -r; x <= r; x++) for (let y = -2; y <= 2; y++) for (let z = -r; z <= r; z++) {
    if (String(p.level.getBlock(at.x + x, at.y + y, at.z + z).id).slice(-4) === '_bed') return true
  }
  return false
}

function wkpSukHire(s, p) {
  const all = wkpJson(s, 'wkp_suk'), id = String(p.uuid)
  if (!wkpSukTrained(s, p)) { p.tell(TR('wkp.suk.no_infirmary').color('red')); return }
  if (all[id]) { p.tell(TR('wkp.suk.already').color('gray')); return }
  if (!wkpBedNear(p)) { p.tell(TR('wkp.suk.no_bed').color('red')); return }
  if (dvCount(p, 'dune:solari') < WKP_SUK.fee) { p.tell(TR('wkp.suk.poor', String(WKP_SUK.fee)).color('red')); return }
  dvTake(p, 'dune:solari', WKP_SUK.fee, 'wikipeople_suk')
  const gen = wkpNow(s)
  all[id] = { state: 'ok', next: gen + WKP_SUK.first, until: 0, gen: gen }
  wkpKeep(s, 'wkp_suk', all)
  const sukName = TO('wkp.suk.name')
  sukName.insertion = 'dune:pnj/sukdoctor'   // the dress of the School, whatever the House that pays
  s.runCommandSilent(`execute in ${p.level.dimension} run summon minecraft:villager ${p.x} ${p.y} ${p.z} {NoAI:1b,Invulnerable:1b,PersistenceRequired:1b,Silent:1b,` +
    `VillagerData:{profession:"minecraft:nitwit",level:5,type:"minecraft:desert"},CustomName:'${JSON.stringify(sukName)}',CustomNameVisible:1b,Tags:["dune_wkp_suk","wkp_${id}","wkpg${gen}"]}`)
  p.tell(TR('wkp.suk.hired').color('green'))
  if (typeof duneQuestMark == 'function') duneQuestMark(s, p, 'suk')   // dune_quest_marks.js
  p4KitGive(p)   // dune_props4.js
}

function wkpSukLeave(s, id, en) {
  const all = wkpJson(s, 'wkp_suk')
  delete all[id]
  wkpKeep(s, 'wkp_suk', all)
  if (en) en.discard()
}

function wkpSukHelp(s, p) {
  const all = wkpJson(s, 'wkp_suk'), d = all[String(p.uuid)]
  if (!d || d.state !== 'threat') { p.tell(TR('wkp.suk.no_need').color('gray')); return }
  if (wkpNow(s) > d.until) { p.tell(TR('wkp.suk.too_late').color('red')); return }
  if (dvCount(p, 'dune:solari') < WKP_SUK.ransom) { p.tell(TR('wkp.suk.poor', String(WKP_SUK.ransom)).color('red')); return }
  dvTake(p, 'dune:solari', WKP_SUK.ransom, 'wikipeople_suk')
  d.state = 'ok'
  d.next = wkpNow(s) + WKP_SUK.first
  wkpKeep(s, 'wkp_suk', all)
  p.tell(TR('wkp.suk.freed').color('green'))
}

function wkpSukDismiss(s, p) {
  const id = String(p.uuid), d = wkpJson(s, 'wkp_suk')[id]
  if (!d) return
  wkpSukLeave(s, id, null)
  p.tell(TR('wkp.suk.dismissed').color('gray'))   // the figure goes at the next look (wkpSukVisit)
}

// For the tests in game (operators only): grant stands for the paid commission, threat brings the letter now
function wkpSukTest(s, p, what) {
  if (what === 'grant') { p.persistentData.putBoolean('wkp_suk_grant', true); return }
  const all = wkpJson(s, 'wkp_suk'), d = all[String(p.uuid)]
  if (!d) return
  d.state = 'threat'
  d.until = wkpNow(s) + (what === 'late' ? -1 : WKP_SUK.grace)
  wkpKeep(s, 'wkp_suk', all)
  p.tell(TR('wkp.suk.letter').color('yellow'))
}

// A click on the doctor: sneaking examines the conditioning, else the doctor treats
function wkpSukVisit(p, en) {
  const s = p.server, now = wkpNow(s)
  let owner = null
  en.tags.forEach(t => { if (String(t).indexOf('wkp_') === 0) owner = String(t).slice(4) })
  const all = wkpJson(s, 'wkp_suk'), d = all[owner]
  if (!d || !en.tags.contains('wkpg' + d.gen)) { en.discard(); return }
  const mine = owner === String(p.uuid)
  if (p.isCrouching()) {
    if (d.state !== 'threat') { p.tell(TR('wkp.suk.sound').color('green')); return }
    p.tell(TR('wkp.suk.clue' + Math.floor(Math.random() * 3)).color('yellow'))
    // the Bene Gesserit read a face: they know how long is left
    if (getFaction(p) === 'bene_gesserit') p.tell(TR('wkp.suk.days', String(Math.max(0, Math.ceil((d.until - now) / 24000)))).color('light_purple'))
    if (mine) dvTellraw(s, p, [dvButton('wkp.suk.help', 'gold', '/dune_suk help', String(WKP_SUK.ransom))])
    return
  }
  if (d.state === 'threat' && now > d.until) {
    if (poisonSnoops(p)) p.tell(TR('wkp.suk.caught').color('gold'))
    else { p.tell(TR('wkp.suk.betrayed').color('dark_red')); poisonStrike(p) }
    wkpSukLeave(s, owner, en)
    return
  }
  if (mine && p4SukKit(p)) return   // dune_props4.js: the medical kit
  if (Number(p.persistentData.getDouble('wkp_suk_rest')) > now) { p.tell(TR('wkp.suk.rest').color('gray')); return }
  p.persistentData.putDouble('wkp_suk_rest', now + WKP_SUK.rest)
  ;['wither', 'poison', 'nausea', 'weakness', 'blindness', 'hunger', 'slowness'].forEach(n => s.runCommandSilent(`effect clear ${p.username} minecraft:${n}`))
  p.setHealth(p.getMaxHealth())
  p.persistentData.putDouble('poison_immune', now + WKP_SUK.immune)
  p.tell(TR('wkp.suk.treated').color('green'))
  if (d.state === 'threat') p.tell(TR('wkp.suk.shaky').color('yellow'))
}

function wkpSukTick(s) {
  const all = wkpJson(s, 'wkp_suk'), now = wkpNow(s)
  let changed = false
  s.players.forEach(p => {
    const d = all[String(p.uuid)]
    if (!d) {
      if (p.persistentData.getBoolean('wkp_suk_told') || !wkpSukTrained(s, p)) return
      p.persistentData.putBoolean('wkp_suk_told', true)
      p.tell(TR('wkp.suk.offer', String(WKP_SUK.fee)).color('gold'))
      dvTellraw(s, p, [dvButton('wkp.suk.hire', 'green', '/dune_suk hire', String(WKP_SUK.fee))])
      return
    }
    if (d.state !== 'ok' || now < d.next) return
    changed = true
    if (Math.random() < WKP_SUK.chance) {
      d.state = 'threat'
      d.until = now + WKP_SUK.grace
      p.tell(TR('wkp.suk.letter').color('yellow'))
    } else d.next = now + 24000
  })
  if (changed) wkpKeep(s, 'wkp_suk', all)
}

ItemEvents.entityInteracted(e => {
  const p = e.player, t = e.target
  if (!p || !e.server || !t.tags.contains('dune_wkp_suk')) return
  if (String(e.hand) === 'MAIN_HAND') wkpSukVisit(p, t)
  e.cancel()
})
ServerEvents.tick(e => { if (e.server.tickCount % 200 == 40) wkpSukTick(e.server) })
ServerEvents.commandRegistry(e => {
  const C = e.commands
  const run = fn => c => { const p = c.source.player, s = c.source.server; s.scheduleInTicks(1, () => fn(s, p)); return 1 }
  e.register(C.literal('dune_suk')
    .then(C.literal('hire').executes(run(wkpSukHire)))
    .then(C.literal('help').executes(run(wkpSukHelp)))
    .then(C.literal('dismiss').executes(run(wkpSukDismiss)))
    .then(C.literal('grant').requires(src => src.hasPermission(2)).executes(run((s, p) => wkpSukTest(s, p, 'grant'))))
    .then(C.literal('threat').requires(src => src.hasPermission(2)).executes(run((s, p) => wkpSukTest(s, p, 'threat'))))
    .then(C.literal('late').requires(src => src.hasPermission(2)).executes(run((s, p) => wkpSukTest(s, p, 'late')))))
})
