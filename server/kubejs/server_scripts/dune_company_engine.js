// Companies of the colonies: rules only, no game call (tested by tools/test_company.js).
// docs/LIVING_STORY.md, section 3.3. The barracks decides how many recruits come, food pays them;
// a captured officer who changed sides leads one squad of the player who turned him.
// The state: { day, raised: { colony: count of the day }, officers: { player: { house, lead: { op, squad } or null, hurt } } }

const COMPANY_FOOD = { bread: 24, water: 8 } // FRONT_NEEDS names, for one muster order
const COMPANY_HURT = 5                       // war days an officer needs after losing his squad
const COMPANY_AT = 128                       // blocks from the centre of the colony

const companyNew = () => ({ day: 0, raised: {}, officers: {} })
// muster orders a war day for a level of barracks
const companyRate = level => level <= 0 ? 0 : level < 3 ? 1 : level < 5 ? 2 : 3
// teach: colonies where a named soldier trains the recruits (dune_veteran.js): one more squad a day
const companyTotal = (d, colony, level) => companyRate(level) + (level > 0 && d.teach && d.teach[colony] ? 1 : 0)
function companyLeft(d, colony, level, day) {
  return Math.max(0, companyTotal(d, colony, level) - (d.day == day ? d.raised[colony] || 0 : 0))
}
function companyRaise(d, colony, level, day) {
  if (!companyLeft(d, colony, level, day)) return false
  if (d.day != day) { d.day = day; d.raised = {} }
  d.raised[colony] = (d.raised[colony] || 0) + 1
  return true
}
// One officer a player: a new one takes the place of the one before
function companyTurn(d, who, house) { d.officers[who] = { house: house, lead: null, hurt: 0 } }
const companyFit = (o, day) => !!o && !(o.hurt > day)
// Does this squad have an officer? He takes the first one of his player, and keeps it for the whole operation.
// 'new' the first time, 'yes' after, '' without one. After a restart the squad he lost may stand again: so does he.
function companyLeads(d, who, op, house, squad, day) {
  const o = d.officers[who]
  if (!o || o.house != house) return ''
  if (o.lead && o.lead.op == op) {
    if (o.lead.squad != squad) return ''
    o.hurt = 0
    return 'yes'
  }
  if (!companyFit(o, day)) return ''
  o.lead = { op: op, squad: squad }
  return 'new'
}
// The last soldier of a squad fell: true if an officer was with them
function companyFell(d, who, op, squad, day) {
  const o = d.officers[who]
  if (!o || !o.lead || o.lead.op != op || o.lead.squad != squad || o.hurt > day) return false
  o.hurt = day + COMPANY_HURT
  return true
}
