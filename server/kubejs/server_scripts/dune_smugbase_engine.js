// The Cold Hollow, the smugglers' hideout: the rules alone, no game object (tools/test_smugbase.js).
// Nothing waits on a clock: what the chief owes grows with the crates really delivered (dune_smugglers.js).

// share: solari per delivery since the last collection; gifts: [deliveries in all, item, count], once each
const SMB = {
  share: 20, papers: 40, chart: 20, chartRep: 10,
  gifts: [[3, 'dune:literjon', 4], [8, 'dune:snooper', 1], [15, 'dunemm:spice', 16]]
}

// a first meeting: the crates of before are not paid again, the gifts still count them
const smbFresh = done => ({ base: done, gifts: 0 })

function smbDue(st, done) {
  const n = Math.max(0, done - st.base)
  return { n: n, pay: n * SMB.share, gifts: SMB.gifts.slice(st.gifts).filter(g => done >= g[0]) }
}
function smbCollect(st, done) {
  const due = smbDue(st, done)
  st.base = done
  st.gifts += due.gifts.length
  return due
}
const smbNextGift = (st, done) => SMB.gifts.slice(st.gifts).filter(g => done < g[0])[0] || null

// each returns the reason of a refusal, or null
const smbDoorNo = c => !c.open ? 'closed' : !c.near ? 'far' : c.rep < 0 ? 'rep' : null
function smbShareNo(c, st, done) {
  const due = smbDue(st, done)
  return smbDoorNo(c) || (due.pay == 0 && due.gifts.length == 0 ? 'nothing' : null)
}
function smbPapersNo(c) {
  return smbDoorNo(c) || (!c.contract ? 'nocontract' : !c.search ? 'nosearch' : c.held ? 'held' : c.money < SMB.papers ? 'poor' : null)
}
function smbChartNo(c) {
  return !c.open ? 'closed' : !c.near ? 'far_boss' : c.rep < SMB.chartRep ? 'unknown' : c.money < SMB.chart ? 'poor' : null
}
