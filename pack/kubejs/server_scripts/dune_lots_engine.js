// priority: 1
// The register of the lots: every part of the game that has a closed state, when it opens by itself, and in which
// wave the others are tried. Rules without a single game call; tested by tools/test_lots.js. The game: dune_lots.js.
//   open   true: opens by itself, once, when the group is there (when). false: waits for its trial, wave by wave
//   when   oath, colony, travel: 1 = somebody online has it; mission, era: at least this many
//   quiet  the place or the mission shows itself: no word, and it does not hold up the next lot
//   need   a lot that must be open before
//   says   the rumour told once at the opening (dune.lots.news.<says>)
//   key    the switch in the save: b boolean, i whole number, s text. doc: the switch is a field of a saved document
// To open a tried lot for everybody: open: true here, and the expected list of tools/test_lots.js.
const LOTS = [
  // seen in the game, open by themselves. The order is the order of the openings
  { id: 'front', cmd: 'dune_front', wave: 0, open: true, always: true, key: 'dune_front_off', t: 'not' },
  { id: 'sbo', cmd: 'dune_sbo', wave: 0, open: true, quiet: true, when: { oath: 1 }, key: 'sbo_open', t: 'i' },
  { id: 'emperor', cmd: 'dune_emperor', wave: 0, open: true, quiet: true, when: { oath: 1 }, key: 'emp_open', t: 'i' },
  { id: 'oldschools', cmd: 'dune_osc', wave: 0, open: true, quiet: true, when: { oath: 1 }, key: 'osc_open', t: 'i' },
  { id: 'chk', cmd: 'dune_chk', wave: 0, open: true, quiet: true, when: { oath: 1 }, key: 'chk_open', t: 'i' },
  { id: 'trains', cmd: 'dune_trains', wave: 0, open: true, quiet: true, when: { travel: 1 }, key: 'trn_open', t: 'i' },
  { id: 'salusafolk', cmd: 'dune_salusafolk', wave: 0, open: true, quiet: true, when: { travel: 1 }, doc: 'dune_slh', f: 'open' },
  { id: 'rbr', cmd: 'dune_rbr', wave: 0, open: true, quiet: true, when: { era: 4 }, key: 'rbr_open', t: 'i' },
  { id: 'lwk', cmd: 'dune_lwk', wave: 0, open: true, quiet: true, when: { era: 4 }, need: 'oldschools', key: 'lwk_open', t: 'i' },
  { id: 'signet', cmd: 'dune_signet', wave: 0, open: true, when: { oath: 1 }, says: 'house', key: 'sgn_on', t: 's' },
  { id: 'trail', cmd: 'dune_trail', wave: 0, open: true, when: { oath: 1, mission: 1 }, says: 'desert', doc: 'dune_trail', f: 'on' },
  { id: 'sled', cmd: 'dune_sled', wave: 0, open: true, when: { oath: 1, mission: 1 }, says: 'smugglers', key: 'dune_sled', t: 'b' },
  { id: 'belt', cmd: 'dune_belt', wave: 0, open: true, when: { colony: 1 }, says: 'colony', doc: 'dune_belt', f: 'open' },
  { id: 'ambush', cmd: 'dune_guerrilla', wave: 0, open: true, when: { oath: 1, mission: 2 }, says: 'war', key: 'dune_guerrilla_on', t: 'b' },
  { id: 'handarms', cmd: 'dune_handarms', wave: 0, open: true, when: { oath: 1, mission: 2 }, says: 'smugglers', key: 'dune_handarms', t: 'b' },
  { id: 'missionaria', cmd: 'dune_legend', wave: 0, open: true, when: { oath: 1, mission: 2 }, says: 'desert', doc: 'dune_mpr', f: 'open' },
  { id: 'plan_orders', cmd: 'dune_tactics', wave: 0, open: true, when: { oath: 1, mission: 3 }, says: 'war', key: 'dune_tactics_on', t: 'b' },
  { id: 'groundcars', cmd: 'dune_groundcars', wave: 0, open: true, when: { colony: 1, mission: 2 }, says: 'smugglers', key: 'dune_groundcars', t: 'b' },
  { id: 'line', cmd: 'dune_line', wave: 0, open: true, when: { oath: 1, mission: 3 }, says: 'smugglers', key: 'dune_lne_on', t: 'b' },
  { id: 'case', cmd: 'dune_case', wave: 0, open: true, when: { oath: 1, mission: 3 }, says: 'house', doc: 'dune_case', f: 'open' },
  { id: 'lct', cmd: 'dune_landsraad', wave: 0, open: true, when: { colony: 1, mission: 3 }, says: 'house', key: 'dune_lct_open', t: 'b' },
  { id: 'breakers', cmd: 'dune_breakers', wave: 0, open: true, when: { colony: 1, mission: 4 }, says: 'war', key: 'dune_breakers', t: 'b' },
  { id: 'chz', cmd: 'dune_chz', wave: 0, open: true, when: { travel: 1, mission: 3 }, says: 'space', key: 'dune_chz_open', t: 'b' },
  { id: 'sea', cmd: 'dune_sea', wave: 0, open: true, when: { travel: 1, mission: 4 }, says: 'space', doc: 'dune_sea', f: 'open' },
  { id: 'campaign', cmd: 'dune_campaign', wave: 0, open: true, when: { colony: 1, mission: 5 }, says: 'war', key: 'dune_campaign_on', t: 'b' },
  { id: 'flm', cmd: 'dune_flm', wave: 0, open: true, when: { colony: 1, mission: 5 }, says: 'smugglers', key: 'dune_flm', t: 'b' },
  { id: 'betrayal', cmd: 'dune_betrayal', wave: 0, open: true, when: { colony: 1, mission: 6 }, says: 'house', key: 'dune_betrayal_on', t: 'b' },
  { id: 'fall', cmd: 'dune_fall', wave: 0, open: true, when: { colony: 1, mission: 6 }, says: 'war', doc: 'dune_fall', f: 'on', soft: true },
  { id: 'lands', cmd: 'dune_lands', wave: 0, open: true, when: { colony: 1, mission: 7 }, need: 'fall', says: 'war', key: 'dune_lands_on', t: 'b' },
  { id: 'crusade', cmd: 'dune_crusade', wave: 0, open: true, when: { travel: 1, era: 2 }, says: 'war', key: 'dune_crus_on', t: 'b' },

  // wave 1: the colony and the villages
  // the war table only shows the war, which is open from the first day: one trial with the new dune_ui, early, so that
  // the other lots of the war are tried with the map in hand
  { id: 'warmap', cmd: 'dune_warmap', wave: 0, open: true, when: { oath: 1 }, says: 'war', key: 'dune_warmap_on', t: 'b' },
  { id: 'villages', cmd: 'dune_villages', wave: 0, open: true, when: { oath: 1 }, says: 'desert', key: 'vil_on', t: 's' },
  { id: 'sietchfarm', cmd: 'dune_sietchfarm', wave: 0, open: true, when: { colony: 1, mission: 1 }, says: 'desert', doc: 'dune_sietchfarm', f: 'open' },
  { id: 'rockline', cmd: 'dune_rockline', wave: 0, open: true, when: { colony: 1, mission: 3 }, says: 'colony', doc: 'dune_rockline', f: 'open' },
  { id: 'supply', cmd: 'dune_supply', wave: 0, open: true, when: { colony: 1, mission: 3 }, need: 'front', says: 'war', key: 'dune_supply', t: 'b' },
  { id: 'appuis', cmd: 'dune_appuis', wave: 0, open: true, when: { colony: 1, mission: 3 }, need: 'front', says: 'war', key: 'dune_appuis', t: 'b' },
  { id: 'banners', cmd: 'dune_banners', wave: 0, open: true, when: { colony: 1, mission: 5 }, need: 'villages', says: 'war', key: 'dune_banners_on', t: 'b' },
  { id: 'errands', cmd: 'dune_errands', wave: 0, open: true, quiet: true, when: { oath: 1 }, key: 'dune_errands', t: 'b' },
  { id: 'titles', cmd: 'dune_titles', wave: 0, open: true, when: { oath: 1 }, need: 'errands', says: 'folk', key: 'dune_titles_on', t: 'b' },
  { id: 'surplus', cmd: 'dune_surplus', wave: 0, open: true, when: { colony: 1, mission: 3 }, says: 'colony', key: 'dune_surplus_on', t: 'b' },
  { id: 'silo', cmd: 'dune_silo', wave: 0, open: true, when: { colony: 1 }, says: 'colony', key: 'dune_silo', t: 'b' },
  // wave 2: work and danger in the desert
  { id: 'createlife', cmd: 'dune_works', wave: 0, open: true, when: { colony: 1, mission: 2 }, says: 'colony', doc: 'dune_works', f: 'open' },
  { id: 'buriedrig', cmd: 'dune_buriedrig', wave: 0, open: true, when: { oath: 1, mission: 3 }, says: 'desert', doc: 'dune_buriedrig', f: 'open' },
  { id: 'smugbase', cmd: 'dune_smugbase', wave: 0, open: true, when: { oath: 1, mission: 3 }, says: 'smugglers', key: 'dune_smb_open', t: 'b' },
  { id: 'sortie', cmd: 'dune_sortie', wave: 0, open: true, when: { oath: 1, mission: 3 }, says: 'smugglers', key: 'srt_on', t: 'b' },
  { id: 'prisoner', cmd: 'dune_prisoner', wave: 0, open: true, when: { oath: 1, mission: 3 }, says: 'war', key: 'pri_on', t: 'b' },
  { id: 'scarab', cmd: 'dune_scarab', wave: 0, open: true, when: { oath: 1, mission: 4 }, says: 'smugglers', key: 'dune_scarab', t: 'b' },
  { id: 'floaters', cmd: 'dune_floaters', wave: 0, open: true, when: { oath: 1, mission: 5 }, says: 'smugglers', key: 'dune_floaters', t: 'b' },
  { id: 'spicerun', cmd: 'dune_spicerun', wave: 0, open: true, when: { colony: 1, mission: 5 }, says: 'colony', key: 'spr_on', t: 'b' },
  { id: 'pilots', cmd: 'dune_hop', wave: 0, open: true, when: { oath: 1, mission: 3 }, says: 'desert', key: 'hop_on', t: 'b' },
  // the sisters use the Voice on who fights them (dune_voix_school.js); learning it does not wait for this
  { id: 'voice', cmd: 'dune_voice', wave: 0, open: true, quiet: true, when: { oath: 1, mission: 1 }, key: 'dune_voice_on', t: 'b' },
  // wave 3: trials and war
  { id: 'ranks', cmd: 'dune_ranks', wave: 0, open: true, when: { oath: 1, mission: 2 }, says: 'house', key: 'rnk_on', t: 's' },
  { id: 'blade', cmd: 'dune_blade', wave: 0, open: true, when: { oath: 1, mission: 3 }, says: 'house', doc: 'dune_blade', f: 'open' },
  { id: 'heirloom', cmd: 'dune_heirloom', wave: 0, open: true, when: { oath: 1, mission: 3 }, says: 'house', key: 'hlm_on', t: 'b' },
  { id: 'lostsietch', cmd: 'dune_lostsietch', wave: 0, open: true, when: { oath: 1, mission: 4 }, says: 'desert', doc: 'dune_lsi', f: 'open' },
  { id: 'banner', cmd: 'dune_banner', wave: 0, open: true, when: { oath: 1, mission: 4 }, says: 'war', key: 'dune_banner_on', t: 'b' },
  { id: 'trophies', cmd: 'dune_trophies', wave: 0, open: true, when: { colony: 1, mission: 4 }, says: 'house', key: 'dune_trophies_on', t: 'b' },
  { id: 'siege', cmd: 'dune_siege', wave: 0, open: true, when: { colony: 1, mission: 6 }, says: 'war', key: 'dune_siege_on', t: 'b' },
  { id: 'provoke', cmd: 'dune_provoke', wave: 0, open: true, when: { colony: 1, mission: 6 }, need: 'siege', says: 'war', key: 'dune_provoke_on', t: 'b' },
  { id: 'tribute_debt', cmd: 'dune_tribute_debt', wave: 1, open: false, when: { colony: 1, mission: 4 }, says: 'house', key: 'dune_tbt_on', t: 'b' },
  { id: 'salusa', cmd: 'dune_salusa', wave: 0, open: true, when: { travel: 1, mission: 6 }, says: 'space', doc: 'dune_salusa', f: 'open' },
  // wave 4: the industries and the works of other worlds
  { id: 'industry', cmd: 'dune_industry', wave: 0, open: true, when: { colony: 1, mission: 4 }, says: 'colony', doc: 'dune_industry', f: 'open' },
  { id: 'freight', cmd: 'dune_freight', wave: 0, open: true, when: { travel: 1, mission: 4 }, says: 'space', doc: 'dune_freight', f: 'open' },
  { id: 'network', cmd: 'dune_network', wave: 0, open: true, when: { colony: 1, mission: 5 }, says: 'desert', doc: 'dune_network', f: 'open' },
  { id: 'ixian', cmd: 'dune_ixian', wave: 0, open: true, when: { travel: 1, mission: 6 }, says: 'space', doc: 'dune_ixian', f: 'open' },
  { id: 'giedi', cmd: 'dune_giedi', wave: 0, open: true, when: { travel: 1, era: 2 }, says: 'space', doc: 'dune_giedi', f: 'open' },
  // wave 5: chapters seen by jumps only, to be played from end to end
  { id: 'dfive', cmd: 'dune_dfive', wave: 0, open: true, quiet: true, when: { oath: 1 }, doc: 'dune_d5x', f: 'open', soft: true },
  { id: 'evening', cmd: 'dune_evening', wave: 0, open: true, when: { oath: 1, mission: 3 }, says: 'desert', doc: 'dune_d5x', f: 'evenings', soft: true },
  { id: 'rakis', cmd: 'dune_rakis', wave: 0, open: true, when: { colony: 1, era: 5 }, need: 'fall', says: 'war', doc: 'dune_fall', f: 'ron' },
  { id: 'rally', cmd: 'dune_rally', wave: 0, open: true, when: { oath: 1, mission: 4 }, need: 'villages', says: 'desert', doc: 'dune_rally', f: 'open' },
  { id: 'intrigue', cmd: 'dune_intrigue', wave: 0, open: true, when: { colony: 1, mission: 3 }, need: 'front', says: 'war', doc: 'dune_intrigue', f: 'open' },
  { id: 'teller', cmd: 'dune_teller', wave: 0, open: true, when: { oath: 1, mission: 2 }, says: 'desert', doc: 'dune_teller', f: 'open' },
  { id: 'greatbattle', cmd: 'dune_great', wave: 0, open: true, when: { oath: 1, mission: 4 }, says: 'war', key: 'dune_gb_on', t: 'b' }
]
const LOTS_LOOK = 60        // seconds between two looks
const LOTS_REST = 12        // looks with somebody online between two openings that are told

const lotsFind = id => LOTS.filter(l => l.id == id || l.cmd == id)[0] || null
// a lot by its name or its command, a wave by its number, or all of them
function lotsPick(what) {
  const w = String(what)
  if (w == 'all') return LOTS.slice()
  if (/^\d+$/.test(w)) return LOTS.filter(l => l.wave == Number(w))
  const one = lotsFind(w)
  return one ? [one] : []
}
// did: the register is done with this lot, it opened it or an operator chose. free: an operator gave the choice back
function lotsRead(raw) {
  let st = null
  try { st = JSON.parse(String(raw || '') || 'null') } catch (err) { st = null }
  if (!st || typeof st != 'object') st = {}
  return { did: st.did || {}, free: st.free || {}, rest: Number(st.rest) || 0 }
}
// has: name => the best of the group, asked only when a lot waits for it
const lotsReady = (lot, has) => Object.keys(lot.when || {}).every(k => has(k) >= lot.when[k])
// said: lot => true open, false closed by somebody, null never touched, undefined broken: left alone. Returns the lots to open now, at most one told
function lotsLook(st, said, has) {
  const out = []
  let told = st.rest > 0
  if (st.rest > 0) st.rest--
  LOTS.forEach(lot => {
    if (lot.always || st.did[lot.id]) return
    const now = said(lot)
    if (now === undefined) return
    if (now === true || now === false && !lot.soft && !st.free[lot.id]) { st.did[lot.id] = 1; return }
    if (!lot.open || told && !lot.quiet) return
    if (lot.need && said(lotsFind(lot.need)) !== true || !lotsReady(lot, has)) return
    out.push(lot)
    if (!lot.quiet) { told = true; st.rest = LOTS_REST }
  })
  return out
}
// an operator chose: the register never touches this lot again
function lotsChose(st, id) { st.did[id] = 1; delete st.free[id] }
function lotsFree(st, id) { delete st.did[id]; st.free[id] = 1 }
