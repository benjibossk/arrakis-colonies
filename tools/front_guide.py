#!/usr/bin/env python3
"""The entry of the guide about the front, in the eleven languages: python tools/front_guide.py
The numbers come from dune_front_engine.js (FRONT_DAYS, FRONT_HIRE) and dune_supply_engine.js (SUP); tools/test_supply.js compares them."""
import json, os

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                    'server', 'kubejs', 'assets', 'dune', 'patchouli_books', 'guide')
ANCHORS = ('front', 'supply')
# name of the entry, page of the front, page of the parcels
TEXT = {
    'en_us': ["The front",
              "When a House prepares an attack, it opens a $(l)war depot$() for $(l)4$() days. Click its barrel to see the plan.$(br2)Fill the depot with bread, water, gunpowder and iron sheets, and man every post: your House, or mercenaries for $(l)24 solari$() a squad.$(br2)Then attack: $(l)3$() waves and a captain await you.",
              "$(l)Parcels for the front$()$(br2)Goods in Create parcels, address $(l)front$(), bring two relief waves into the battle: rations, then arms. The depot tells what is missing.$(br2)By hand, by train or belt into the barrel, or dropped beside it from the air.$(br2)On foot, an ambush may wait $(l)60$() to $(l)170$() blocks from the depot."],
    'fr_fr': ["Le front",
              "Quand une Maison prépare une attaque, elle ouvre un $(l)dépôt de guerre$() pour $(l)4$() jours. Cliquez sur son tonneau pour voir le plan.$(br2)Remplissez-le de pain, d'eau, de poudre et de tôles de fer, et tenez chaque poste : votre Maison, ou des mercenaires à $(l)24 solaris$() l'escouade.$(br2)Puis attaquez : $(l)3$() vagues et un capitaine vous attendent.",
              "$(l)Colis pour le front$()$(br2)Des colis Create à l'adresse $(l)front$() amènent deux relèves dans la bataille : les vivres, puis les armes. Le dépôt dit ce qui manque.$(br2)À la main, par train ou tapis dans le tonneau, ou jetés à côté depuis les airs.$(br2)À pied, une embuscade peut attendre entre $(l)60$() et $(l)170$() blocs du dépôt."],
    'de_de': ["Die Front",
              "Bereitet ein Haus einen Angriff vor, öffnet es für $(l)4$() Tage ein $(l)Kriegsdepot$(). Klickt auf das Fass, um den Plan zu sehen.$(br2)Füllt es mit Brot, Wasser, Schwarzpulver und Eisenblechen und besetzt jeden Posten: euer Haus oder Söldner für $(l)24 Solari$() je Trupp.$(br2)Dann greift an: $(l)3$() Wellen und ein Hauptmann warten.",
              "$(l)Pakete für die Front$()$(br2)Create-Pakete mit der Adresse $(l)front$() bringen zwei Ablösungen in die Schlacht: Rationen, dann Waffen. Das Depot sagt, was fehlt.$(br2)Von Hand, per Zug oder Band ins Fass, oder aus der Luft daneben abgeworfen.$(br2)Zu Fuß droht $(l)60$() bis $(l)170$() Blöcke vor dem Depot ein Hinterhalt."],
    'es_es': ["El frente",
              "Cuando una Casa prepara un ataque, abre un $(l)depósito de guerra$() durante $(l)4$() días. Haz clic en su barril para ver el plan.$(br2)Llénalo de pan, agua, pólvora y láminas de hierro, y cubre cada puesto: tu Casa, o mercenarios por $(l)24 solari$() la escuadra.$(br2)Luego ataca: te esperan $(l)3$() oleadas y un capitán.",
              "$(l)Paquetes para el frente$()$(br2)Los paquetes de Create con la dirección $(l)front$() traen dos relevos a la batalla: raciones y luego armas. El depósito dice qué falta.$(br2)A mano, en tren o cinta hasta el barril, o lanzados al lado desde el aire.$(br2)A pie, puede haber una emboscada entre $(l)60$() y $(l)170$() bloques del depósito."],
    'it_it': ["Il fronte",
              "Quando una Casa prepara un attacco, apre un $(l)deposito di guerra$() per $(l)4$() giorni. Clicca sul barile per vedere il piano.$(br2)Riempilo di pane, acqua, polvere da sparo e lamiere di ferro, e copri ogni posto: la tua Casa, o mercenari a $(l)24 solari$() la squadra.$(br2)Poi attacca: ti aspettano $(l)3$() ondate e un capitano.",
              "$(l)Pacchi per il fronte$()$(br2)I pacchi di Create con l'indirizzo $(l)front$() portano due rinforzi in battaglia: razioni, poi armi. Il deposito dice che cosa manca.$(br2)A mano, con un treno o un nastro nel barile, o lanciati accanto dall'aria.$(br2)A piedi, può esserci un'imboscata tra $(l)60$() e $(l)170$() blocchi dal deposito."],
    'ja_jp': ["前線",
              "大家が攻撃を準備すると、$(l)戦時補給所$()が$(l)4$()日間開かれます。樽をクリックすると作戦が見られます。$(br2)パン、水、火薬、鉄板で満たし、すべての持ち場に兵を置きましょう。自分の大家の兵か、一隊$(l)24ソラリ$()の傭兵です。$(br2)そして攻撃。$(l)3$()つの波と隊長が待っています。",
              "$(l)前線への小包$()$(br2)宛先を$(l)front$()にしたCreateの小包で、戦いに交代の兵が二度来ます。まず糧食、次に武器。足りない物は補給所で分かります。$(br2)手渡し、列車やベルトで樽へ、または空からそばに落とします。$(br2)徒歩では、補給所から$(l)60$()～$(l)170$()ブロックで待ち伏せに遭うことがあります。"],
    'ko_kr': ["전선",
              "가문이 공격을 준비하면 $(l)전쟁 보급소$()가 $(l)4$()일 동안 열립니다. 통을 클릭하면 작전이 보입니다.$(br2)빵, 물, 화약, 철판으로 채우고 모든 초소에 병사를 두세요. 자기 가문의 병사나 한 분대에 $(l)24 솔라리$()인 용병입니다.$(br2)그리고 공격하세요. $(l)3$()번의 공세와 대장이 기다립니다.",
              "$(l)전선으로 보내는 소포$()$(br2)주소가 $(l)front$()인 Create 소포는 전투에 교대 병력을 두 번 부릅니다. 먼저 식량, 다음은 무기입니다. 부족한 물건은 보급소가 알려 줍니다.$(br2)손으로, 기차나 벨트로 통에, 또는 하늘에서 옆에 떨어뜨리세요.$(br2)걸어가면 보급소에서 $(l)60$()~$(l)170$()블록 거리에 매복이 있을 수 있습니다."],
    'pl_pl': ["Front",
              "Gdy Ród szykuje atak, otwiera $(l)skład wojenny$() na $(l)4$() dni. Kliknij beczkę, aby zobaczyć plan.$(br2)Napełnij go chlebem, wodą, prochem i blachami żelaznymi i obsadź każdy posterunek: twój Ród albo najemnicy za $(l)24 solari$() za oddział.$(br2)Potem atakuj: czekają $(l)3$() fale i kapitan.",
              "$(l)Paczki na front$()$(br2)Paczki z Create z adresem $(l)front$() sprowadzają do bitwy dwie zmiany: najpierw racje, potem broń. Skład mówi, czego brakuje.$(br2)Ręcznie, pociągiem lub taśmą do beczki albo zrzucone obok z powietrza.$(br2)Pieszo możesz trafić na zasadzkę od $(l)60$() do $(l)170$() bloków od składu."],
    'pt_br': ["A frente",
              "Quando uma Casa prepara um ataque, ela abre um $(l)depósito de guerra$() por $(l)4$() dias. Clique no barril para ver o plano.$(br2)Encha-o de pão, água, pólvora e chapas de ferro e ocupe cada posto: sua Casa, ou mercenários por $(l)24 solari$() o esquadrão.$(br2)Depois ataque: $(l)3$() ondas e um capitão esperam você.",
              "$(l)Pacotes para a frente$()$(br2)Pacotes do Create com o endereço $(l)front$() trazem dois reforços à batalha: rações, depois armas. O depósito diz o que falta.$(br2)À mão, por trem ou esteira até o barril, ou largados ao lado pelo ar.$(br2)A pé, pode haver uma emboscada entre $(l)60$() e $(l)170$() blocos do depósito."],
    'ru_ru': ["Фронт",
              "Когда Дом готовит нападение, он открывает $(l)военный склад$() на $(l)4$() дня. Нажмите на бочку, чтобы увидеть план.$(br2)Наполните его хлебом, водой, порохом и железными листами и займите каждый пост: ваш Дом или наёмники за $(l)24 солари$() за отряд.$(br2)Затем атакуйте: вас ждут $(l)3$() волны и капитан.",
              "$(l)Посылки на фронт$()$(br2)Посылки Create с адресом $(l)front$() приводят в бой две смены: сначала пайки, потом оружие. Склад скажет, чего не хватает.$(br2)Вручную, поездом или лентой в бочку либо сбросив рядом с воздуха.$(br2)Пешком можно попасть в засаду в $(l)60$()-$(l)170$() блоках от склада."],
    'zh_cn': ["前线",
              "当一个家族准备进攻时，会开设$(l)战时补给站$()，持续$(l)4$()天。点击木桶查看计划。$(br2)用面包、水、火药和铁板填满它，并让每个岗位都有人：你家族的士兵，或每队$(l)24索拉里$()的佣兵。$(br2)然后进攻：$(l)3$()波敌人和一名队长在等着你。",
              "$(l)送往前线的包裹$()$(br2)地址为$(l)front$()的机械动力包裹会为战斗带来两批援兵：先是口粮，然后是武器。补给站会告诉你还缺什么。$(br2)可以亲手送、用列车或传送带送进木桶，或从空中投在旁边。$(br2)步行时，距补给站$(l)60$()到$(l)170$()格可能有伏兵。"],
}


def main():
    for lang, (name, *pages) in TEXT.items():
        assert len(pages) == len(ANCHORS), lang
        entry = {'name': name, 'icon': 'minecraft:shield', 'category': 'dune:coop', 'sortnum': 8,
                 'pages': [{'type': 'patchouli:text', 'anchor': a, 'text': t} for a, t in zip(ANCHORS, pages)]}
        with open(os.path.join(ROOT, lang, 'entries', 'front.json'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('front guide: %d languages, 2 pages' % len(TEXT))


if __name__ == '__main__':
    main()
