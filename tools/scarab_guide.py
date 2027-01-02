#!/usr/bin/env python3
"""The page of the suspensor scarab, last of the sands entry, in the eleven languages: python tools/scarab_guide.py
The numbers come from dune_scarab.js and the vehicle mod; tools/test_scarab.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHOR = 'scarab'
TITLE = {
    'en_us': "The suspensor scarab",
    'fr_fr': "Le scarabée à suspenseurs",
    'de_de': "Der Suspensorkäfer",
    'es_es': "El escarabajo de suspensores",
    'it_it': "Lo scarabeo a sospensori",
    'pt_br': "O escaravelho de suspensores",
    'pl_pl': "Skarabeusz na dryfach",
    'ru_ru': "Суспензорный скарабей",
    'ja_jp': "サスペンサー・スカラベ",
    'ko_kr': "서스펜서 스카라베",
    'zh_cn': "悬浮器圣甲虫",
}
TEXT = {
    'en_us': "A closed car of the noble Houses, held up by suspensors. At $(l)35$() standing with the smugglers, the caravan they send you sells its plan for $(l)160$() solari.$(br2)It seats $(l)4$(), carries $(l)18$() slots, and is quicker on rock and road than on sand. It burns more fuel than a suspensor van, stops before deep water, and the worm hears it on the sand.",
    'fr_fr': "Une voiture fermée des Maisons nobles, portée par des suspenseurs. À $(l)35$() de réputation chez les contrebandiers, la caravane qu'ils vous envoient vend son schéma $(l)160$() solaris.$(br2)$(l)4$() places, $(l)18$() cases de coffre, plus rapide sur roche et route que sur sable. Elle brûle plus qu'un fourgon à suspenseurs, s'arrête devant l'eau profonde, et le ver l'entend.",
    'de_de': "Ein geschlossener Wagen der Adelshäuser, von Suspensoren getragen. Ab $(l)35$() Ansehen bei den Schmugglern verkauft ihre Karawane dir den Bauplan für $(l)160$() Solari.$(br2)$(l)4$() Sitze, $(l)18$() Fächer, auf Fels und Straße schneller als auf Sand. Er braucht mehr Brennstoff als ein Suspensor-Transporter, hält vor tiefem Wasser, und der Wurm hört ihn.",
    'es_es': "Un coche cerrado de las Casas nobles, sostenido por suspensores. Con $(l)35$() de reputación entre los contrabandistas, la caravana que te envían vende su esquema por $(l)160$() solaris.$(br2)$(l)4$() plazas, $(l)18$() huecos, más rápido en roca y camino que en arena. Gasta más que una furgoneta de suspensores, se detiene ante el agua profunda y el gusano lo oye.",
    'it_it': "Un'auto chiusa delle Case nobili, retta da sospensori. Con $(l)35$() di reputazione presso i contrabbandieri, la carovana che ti mandano ne vende lo schema per $(l)160$() solari.$(br2)$(l)4$() posti, $(l)18$() caselle, più veloce su roccia e strada che sulla sabbia. Consuma più di un furgone a sospensori, si ferma davanti all'acqua profonda e il verme la sente.",
    'pt_br': "Um carro fechado das Casas nobres, erguido por suspensores. Com $(l)35$() de reputação entre os contrabandistas, a caravana que eles enviam vende o esquema por $(l)160$() solaris.$(br2)$(l)4$() lugares, $(l)18$() espaços, mais rápido na rocha e na estrada que na areia. Gasta mais que um furgão de suspensores, para diante de água funda, e o verme o ouve.",
    'pl_pl': "Zamknięty wóz szlachetnych Rodów, unoszony przez dryfy. Przy $(l)35$() reputacji u przemytników ich karawana sprzeda ci schemat za $(l)160$() solari.$(br2)$(l)4$() miejsca, $(l)18$() pól bagażnika, szybszy na skale i drodze niż na piasku. Pali więcej niż furgon na dryfach, staje przed głęboką wodą, a czerw go słyszy.",
    'ru_ru': "Закрытая машина благородных Домов на суспензорах. При репутации $(l)35$() у контрабандистов их караван продаст вам чертёж за $(l)160$() соляри.$(br2)Мест: $(l)4$(), ячеек багажника: $(l)18$(). По скале и дороге быстрее, чем по песку. Топлива ест больше, чем суспензорный фургон, встаёт перед глубокой водой, и червь её слышит.",
    'ja_jp': "サスペンサーで浮く、大公家の密閉車。密輸業者の評判が$(l)35$()になると、送られてくる隊商が設計図を$(l)160$()ソラリで売る。$(br2)定員$(l)4$()人、荷室$(l)18$()枠。砂より岩や道の上で速い。サスペンサー・バンより燃料を使い、深い水の前で止まる。砂の上では砂虫に聞こえる。",
    'ko_kr': "서스펜서로 떠 있는 귀족 가문의 밀폐 차량. 밀수업자 평판이 $(l)35$()이 되면 그들이 보내는 대상이 설계도를 $(l)160$() 솔라리에 판다.$(br2)좌석 $(l)4$()개, 짐칸 $(l)18$()칸. 모래보다 바위와 길에서 빠르다. 서스펜서 밴보다 연료를 더 쓰고, 깊은 물 앞에서 멈추며, 모래 위에서는 모래벌레가 듣는다.",
    'zh_cn': "贵族世家的封闭座车，由悬浮器托起。在走私者中的声望达到$(l)35$()后，他们派来的商队以$(l)160$()索拉里出售设计图。$(br2)可坐$(l)4$()人，货箱$(l)18$()格，在岩石和道路上比在沙上快。它比悬浮器厢车更耗燃料，遇深水会停下，在沙上会被沙虫听见。",
}


def main():
    for lang, text in TEXT.items():
        path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'sables.json')
        with open(path, encoding='utf-8') as f:
            entry = json.load(f)
        body = '$(l)' + TITLE[lang] + '$()$(br2)' + text
        entry['pages'] = [p for p in entry['pages'] if p.get('anchor') != ANCHOR]
        entry['pages'].append({'type': 'patchouli:text', 'anchor': ANCHOR, 'text': body})
        size = len(body.replace('$(l)', '').replace('$()', '').replace('$(br2)', ''))
        if size > 410:
            print('long:', lang, size)
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('suspensor scarab guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
