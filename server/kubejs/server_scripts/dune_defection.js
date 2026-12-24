// Defection (docs/HOUSE_WAR_DESIGN.md, "Obey or betray"): a House that bought enough orders offers a new oath.
// Once per player, and never back. Everything said before the last step is told to the traitor alone.
const DEFECT_SALES = 5   // orders sold to the same House
const DEFECT_AIM = 3     // points of the war aim that change hands
const DEFECT_HATE = -60  // reputation left with the House that was betrayed, at best
const DEFECT_TRUST = 10  // reputation with the new one, at least

const defectSales = (p, h) => p.persistentData.getInt('war_leaks_' + h)
const defected = p => String(p.persistentData.getString('dune_defected')) != ''
function defectMayJoin(p, h) {
  return getFaction(p) != '' && getFaction(p) != h && !defected(p) && defectSales(p, h) >= DEFECT_SALES
}
// Called by dune_war.js: at login, after a sale and with the state of the war
function defectOffers(s, p) {
  WAR_KEYS.filter(h => defectMayJoin(p, h)).forEach(h => {
    dvTellraw(s, p, [Object.assign(TO('defect.offer', warHouseO(h)), { color: 'gold' }), ' ',
      dvButton('defect.button', 'aqua', '/dune_war defect ' + h)])
  })
}
function defectAsk(s, p, h) {
  if (!defectMayJoin(p, h)) { defectRefuse(p, h); return }
  const old = getFaction(p)
  dvTellraw(s, p, [Object.assign(TO('defect.ask', warHouseO(old), warHouseO(h)), { color: 'gold' })])
  dvTellraw(s, p, [dvButton('defect.confirm', 'red', '/dune_war defect ' + h + ' swear')])
}
function defectRefuse(p, h) {
  if (defected(p)) p.tell(TR('oath.already', TR('house.' + getFaction(p))).color('red'))
  else if (getFaction(p) != h) p.tell(TR('defect.early', warHouse(h), Math.min(defectSales(p, h), DEFECT_SALES), DEFECT_SALES).color('gray'))
}
function defectSwear(s, p, h) {
  if (!defectMayJoin(p, h)) { defectRefuse(p, h); return }
  const old = getFaction(p), d = p.persistentData, name = p.username
  d.putString('dune_defected', old)
  d.putString('faction', h)
  p.tags.remove('faction_' + old)
  p.tags.add('faction_' + h)
  noteOath(p)
  d.putInt('rep_' + old, Math.min(getRep(p, old), DEFECT_HATE))
  d.putInt('rep_' + h, Math.max(getRep(p, h), DEFECT_TRUST))
  houseBody(s, p)
  // The quest book: the new story opens, the old one closes unless a teammate is still loyal to it
  s.runCommandSilent(`ftbquests change_progress ${name} complete ${QUEST_IDS[h]}`)
  if (!teammateSwore(p, old)) s.runCommandSilent(`ftbquests change_progress ${name} reset ${QUEST_IDS[old]}`)
  const st = warGet(s)
  warToday(p, st)
  d.putString('war_state', 'sold') // first order of the new House tomorrow
  warAim(st, old, -DEFECT_AIM)
  warAim(st, h, DEFECT_AIM)
  warPut(s, st)
  s.runCommandSilent(`title ${name} title ${TJ('house.' + h, WAR_TONES[h])}`)
  s.runCommandSilent(`title ${name} subtitle ${TJ('oath.subtitle')}`)
  p.tell(TR('oath.' + h).color(WAR_TONES[h]))
  s.tell(TR('war.traitor.' + old, name).color('dark_red'))
  s.tell(TR('oath.announce', name, TR('house.' + h)).color('gray'))
}
