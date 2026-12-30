// Wensicia, sister of Irulan, in the third era (wiki, page Wensicia Corrino): in exile on Salusa Secundus with her House, she
// has two tigers trained on two cloaks to kill the twins of Arrakis. Her son Farad'n learns of it afterwards and has her
// banished to an isolated place of Salusa. That place is the shigawire workshop (dune_salusafolk.js, opened by an operator):
// before the mission e3_faradn is won she visits the gardener of the court there; afterwards she may not leave it.
// Made up, plausible: the visits, that the workshop is the place of her banishment, and her words. She has the look of
// her sister Irulan (preset wensicia).
const WNS = { era: 3, tag: 'dune_npc_wensicia', free: 3, banished: 2 }   // lines dune.wensicia.free.1 to 3, .banished.1 to 2

const wnsBanished = s => !!opsLoad(s).done.e3_faradn
function wnsWake(s, p, open) {
  let marks = {}, there = []
  p.level.getEntitiesWithin(p.boundingBox.inflate(SLH_WAKE)).forEach(en => {
    if (en.tags.contains(WNS.tag) == true) there.push(en)
    else if (String(en.type) == 'minecraft:marker') ['convict', 'gardener'].forEach(j => { if (en.tags.contains('slh_at_' + j) == true) marks[j] = en })
  })
  there.slice(open ? 1 : 0).forEach(en => { en.discard() })
  if (!open || there.length || !marks.convict || !marks.gardener) return
  // halfway between the two, at the edge of the plot, whatever the turn of the building
  const a = marks.convict, b = marks.gardener
  opsCmd(s, SLH_DIM, `easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/wensicia.npc.snbt ${(a.x + b.x) / 2} ${b.y} ${(a.z + b.z) / 2}`)
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 40 != 35) return
  const here = joueurs(s).filter(slhOn)
  if (!here.length) return
  const open = slhLoad(s).open && eraLoad(s).era == WNS.era
  here.forEach(p => wnsWake(s, p, open))
})

ItemEvents.entityInteracted(e => {
  const p = e.player
  if (!p || !e.server || String(e.hand) != 'MAIN_HAND' || e.target.tags.contains(WNS.tag) != true) return
  const way = wnsBanished(e.server) ? 'banished' : 'free', d = p.persistentData, n = Number(d.wnsTold || 0)
  d.wnsTold = n + 1
  sietchSays(p, 'wensicia', TR('wensicia.' + way + '.' + (n % WNS[way] + 1)))
  e.cancel()
})
