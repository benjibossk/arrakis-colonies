// Living villages: the Imperial villages, the caves of the smugglers and the villages of the Sisterhood.
// Rules and people: dune_villages_houses.js. The card and the fight: dune_villages.js. Texts: vil.corrino, vil.smugglers, vil.bene_gesserit.
const PAT_FAVOUR = 10   // standing with House Corrino asked before the trial of the patent

// Kaitain and Salusa Secundus: a patent is not asked by a stranger. A Sardaukar tries whoever does, and yields in the end
function patClaim(s, p, h) {
  const v = h.v, who = vilWho(s, p, h.st, v), why = vilRefuse(v, who, 'fight'), rep = getRep(p, 'corrino')
  if (why) return vilSayNo(p, v, why, who)
  if (rep < PAT_FAVOUR) return vilNo(p, 'corrino.favour', PAT_FAVOUR, rep)
  vilFight(s, p, h, 'patent_trial', v.chief ? 'champ' : 'yield')
}

// Arrakis: the shares of a cave are bought, dearer from a player who holds them. No fight, nothing given back
const smgPrice = v => vilLaw(v).shares[v.chief ? 1 : 0]
function smgClaim(s, p, h) {
  const v = h.v, who = vilWho(s, p, h.st, v), why = vilRefuse(v, who, 'fight'), price = smgPrice(v), have = dvCount(p, 'dune:solari')
  if (why) return vilSayNo(p, v, why, who)
  if (have < price) return vilNo(p, 'short', have, price)
  dvTake(p, 'dune:solari', price, 'villages_others')
  vilCrown(s, p, v.k, true, v.chief ? 'retrust' : 'trust', v.chief)
  musicMoment(p, 'victory')
}

// Wallach IX: the thanks for the need of the day, once a day like the need itself
function sisLesson(p, v) {
  const gift = vilLaw(v).gift
  if (!gift) return
  p.give(Item.of(gift[0], gift[1]))
  ledItem(p, gift[0], gift[1], 'villages_others')
  p.tell(vilSay(v, 'gift', gift[1], vilThing(gift[0])).color('aqua'))
}
