// The companies of the colonies in the game: recruits of the barracks and the officer who changed sides.
// Rules: dune_company_engine.js. docs/LIVING_STORY.md, section 3.3. Colony guards are never touched.
// Nothing runs on a clock: a command, a squad that stands (dune_front.js) or an officer turned (dune_officers.js).

function companyGet(s) { return Object.assign(companyNew(), frontJson(s, 'dune_companies', {})) }
const companyPut = (s, d) => frontKeep(s, 'dune_companies', d)
const companyDay = s => warGet(s).day

// The barracks of the colonies this player manages: [{ id, x, z, level }], best first
function companyBarracks(s, p) {
  const out = []
  // MineColonies 1.1.1451. One colony that cannot be read does not hide the others
  FrontColonies.getInstance().getColonies(frontLevel(s)).forEach(c => {
    try {
      if (!c.getPermissions().getRank(p.uuid).isColonyManager()) return
      let level = 0
      c.getServerBuildingManager().getBuildings().values().forEach(b => {
        if (String(b.getBuildingType().getRegistryName().getPath()) == 'barracks') level = Math.max(level, b.getBuildingLevel())
      })
      out.push({ id: 'c' + c.getID(), x: c.getCenter().getX(), z: c.getCenter().getZ(), level: level })
    } catch (err) { console.warn('company: a colony was not read: ' + err) }
  })
  return out.sort((a, b) => b.level - a.level)
}

function companyCard(s, p) {
  const d = companyGet(s), day = companyDay(s), all = companyBarracks(s, p).filter(c => c.level > 0), o = d.officers[frontId(p)]
  if (!all.length) p.tell(TR('company.no_barracks').color('gray'))
  all.forEach(c => p.tell(TR('company.barracks', c.level, companyLeft(d, c.id, c.level, day), companyTotal(d, c.id, c.level)).color('gold')))
  if (all.length) p.tell(TR('company.price', COMPANY_FOOD.bread, COMPANY_FOOD.water).color('gray'))
  if (o && !companyFit(o, day)) p.tell(TR('company.officer.hurt', o.hurt - day).color('yellow'))
  else if (o) p.tell(TR('company.officer.ready', TR('house.' + o.house).color(WAR_TONES[o.house])).color('green'))
  else p.tell(TR('company.officer.none').color('gray'))
  if (all.length && (all.some(c => companyLeft(d, c.id, c.level, day) > 0) || (typeof slsFreedReady == 'function' && slsFreedReady(s, p, day)))) dvTellraw(s, p, [dvButton('company.button.levy', 'green', '/dune_company levy')])
}
function companyLevy(s, p) {
  const no = (key, a, b) => { p.tell(TR('company.' + key, a || 0, b || 0).color('red')) }
  let house = getFaction(p)
  if (!house) return no('sworn')
  const all = companyBarracks(s, p).filter(c => c.level > 0)
  if (!all.length) return no('no_barracks')
  if (String(p.level.dimension) != FRONT_DIM) return no('far')
  const here = all.filter(c => frontFar(p, c.x, c.z) <= COMPANY_AT)
  if (!here.length) return no('far')
  const d = companyGet(s), day = companyDay(s), c = here.filter(q => companyLeft(d, q.id, q.level, day) > 0)[0]
  // the freed prisoners of Salusa (dune_salusa_marks.js): one squad more a war day, fed like the others
  const freed = !c && typeof slsFreedReady == 'function' && slsFreedReady(s, p, day)
  if (!c && !freed) return no('tomorrow')
  if (Object.keys(COMPANY_FOOD).some(k => dvCount(p, FRONT_NEEDS[k].item) < COMPANY_FOOD[k])) return no('price', COMPANY_FOOD.bread, COMPANY_FOOD.water)
  if (freed) slsFreedTake(s, p, day)
  else companyRaise(d, c.id, c.level, day)
  companyPut(s, d) // counted before it is given
  Object.keys(COMPANY_FOOD).forEach(k => dvTake(p, FRONT_NEEDS[k].item, COMPANY_FOOD[k], 'company'))
  if (!FRONT_SQUADS[house]) house = 'mercenary' // the Sisterhood has no soldiers
  p.give(Item.of('dune:muster_' + house, 1))
  if (typeof pathNote == 'function') pathNote(s, p.uuid, 'squads', 1) // dune_paths.js
  if (!freed) p.tell(TR('company.raised', companyLeft(d, c.id, c.level, day)).color('green'))
}

// ---------- the officer ----------
// dune_officers.js: a captain or an officer of an enemy camp swore to the House of the player
function companyOfficer(s, p, house) {
  const d = companyGet(s)
  companyTurn(d, frontId(p), house)
  companyPut(s, d)
  p.tell(TR('company.officer.sworn').color('green'))
}
// dune_front.js: a squad stands. The soldiers appear in the same tick, two ticks later they are strengthened
function companyLead(s, f, q) {
  const d = companyGet(s)
  if (!d.officers[q.owner]) return
  const what = companyLeads(d, q.owner, f.id, f.house, q.id, companyDay(s))
  if (!what) return
  companyPut(s, d)
  s.scheduleInTicks(2, () => {
    const who = `execute in ${FRONT_DIM} as @e[tag=dfo${f.id},tag=dfq${q.id}] run`
    s.runCommandSilent(`${who} attribute @s minecraft:generic.max_health modifier add dune:officer 0.25 add_multiplied_base`)
    s.runCommandSilent(`${who} effect give @s minecraft:instant_health 1 3`)
  })
  const p = frontOnline(s, q.owner)
  if (what == 'new' && p) p.tell(TR('company.officer.leads', q.id).color('green'))
}
// dune_front.js: a soldier of this squad fell
function companyLoss(s, f, q) {
  if (q.men.length) return
  const d = companyGet(s)
  if (!d.officers[q.owner] || !companyFell(d, q.owner, f.id, q.id, companyDay(s))) return
  companyPut(s, d)
  const p = frontOnline(s, q.owner)
  if (p) p.tell(TR('company.officer.fell', COMPANY_HURT).color('red'))
}

ServerEvents.commandRegistry(e => {
  const C = e.commands, op = src => src.hasPermission(2)
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  e.register(C.literal('dune_company').executes(later(companyCard))
    .then(C.literal('levy').executes(later(companyLevy)))
    // tests: an officer at once; a new day for the barracks
    .then(C.literal('officer').requires(op).executes(later((s, p) => { if (getFaction(p)) companyOfficer(s, p, getFaction(p)) })))
    .then(C.literal('day').requires(op).executes(later((s, p) => {
      const d = companyGet(s)
      d.raised = {}
      Object.keys(d.officers).forEach(k => { d.officers[k].hurt = 0 })
      companyPut(s, d)
      companyCard(s, p)
    }))))
})
