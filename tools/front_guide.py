#!/usr/bin/env python3
"""The entry of the guide about the front, in the eleven languages: python tools/front_guide.py
The numbers come from dune_front_engine.js (FRONT_DAYS, FRONT_HIRE), dune_supply_engine.js (SUP)
dune_appuis_engine.js (APU) and dune_standard_engine.js (BNR); tools/test_supply.js,
tools/test_appuis.js and tools/test_standard.js compare them."""
import json, os

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                    'server', 'kubejs', 'assets', 'dune', 'patchouli_books', 'guide')
ANCHORS = ('front', 'supply', 'supports', 'banner')
# name of the entry, page of the front, page of the parcels, page of the supports called in battle, page of the banner
TEXT = {
    'en_us': ["The front",
              "When a House prepares an attack, it opens a $(l)war depot$() for $(l)4$() days. Click its barrel to see the plan.$(br2)Fill the depot with bread, water, gunpowder and iron sheets, and man every post: your House, or mercenaries for $(l)24 solari$() a squad.$(br2)Then attack: $(l)3$() waves and a captain await you.",
              "$(l)Parcels for the front$()$(br2)Goods in Create parcels, address $(l)front$(), bring two relief waves into the battle: rations, then arms. The depot tells what is missing.$(br2)By hand, by train or belt into the barrel, or dropped beside it from the air.$(br2)On foot, an ambush may wait $(l)60$() to $(l)170$() blocks from the depot.",
              "$(l)Supports in battle$()$(br2)Give field mortars, purified water, smoke or flares to the $(l)quartermaster$() of the depot: he keeps up to $(l)4$() supports of each kind, for everyone.$(br2)In battle, mark a place with the $(l)command baton$() and choose the support in its window, within $(l)200$() blocks of the depot, one every $(l)10$() seconds.$(br2)Mortar shells hurt your own men too.",
              "$(l)The banner in the field$()$(br2)Plant your House's flagpole in your colony: a $(l)standard-bearer$() comes to its foot. Raise the banner with them, then leave with the war standard in your hand.$(br2)Deeds for your House call an ambush. Beat it to win a grade, up to $(l)5$(), and a higher bounty. Companions within $(l)64$() blocks share the work.$(br2)Come back to be paid. If you fall alone, only the bounty is lost."],
    'fr_fr': ["Le front",
              "Quand une Maison prépare une attaque, elle ouvre un $(l)dépôt de guerre$() pour $(l)4$() jours. Cliquez sur son tonneau pour voir le plan.$(br2)Remplissez-le de pain, d'eau, de poudre et de tôles de fer, et tenez chaque poste : votre Maison, ou des mercenaires à $(l)24 solaris$() l'escouade.$(br2)Puis attaquez : $(l)3$() vagues et un capitaine vous attendent.",
              "$(l)Colis pour le front$()$(br2)Des colis Create à l'adresse $(l)front$() amènent deux relèves dans la bataille : les vivres, puis les armes. Le dépôt dit ce qui manque.$(br2)À la main, par train ou tapis dans le tonneau, ou jetés à côté depuis les airs.$(br2)À pied, une embuscade peut attendre entre $(l)60$() et $(l)170$() blocs du dépôt.",
              "$(l)Appuis en bataille$()$(br2)Donnez mortiers, eau purifiée, fumigènes ou fusées au $(l)quartier-maître$() du dépôt : il garde jusqu'à $(l)4$() appuis de chaque sorte, pour tous.$(br2)En bataille, marquez un lieu avec le $(l)bâton de commandement$() et choisissez l'appui dans sa fenêtre, à $(l)200$() blocs du dépôt au plus, un toutes les $(l)10$() secondes.$(br2)Le mortier blesse aussi vos hommes.",
              "$(l)La bannière portée$()$(br2)Plantez le grand mât de votre Maison dans votre colonie : un $(l)porte-étendard$() vient à son pied. Levez la bannière avec lui, puis partez l'étendard en main.$(br2)Vos exploits attirent une embuscade. Battez-la pour gagner un grade, jusqu'à $(l)5$(), et une prime plus forte. Vos compagnons à moins de $(l)64$() blocs y participent.$(br2)Revenez pour être payé. Si vous tombez seul, seule la prime est perdue."],
    'de_de': ["Die Front",
              "Bereitet ein Haus einen Angriff vor, öffnet es für $(l)4$() Tage ein $(l)Kriegsdepot$(). Klickt auf das Fass, um den Plan zu sehen.$(br2)Füllt es mit Brot, Wasser, Schwarzpulver und Eisenblechen und besetzt jeden Posten: euer Haus oder Söldner für $(l)24 Solari$() je Trupp.$(br2)Dann greift an: $(l)3$() Wellen und ein Hauptmann warten.",
              "$(l)Pakete für die Front$()$(br2)Create-Pakete mit der Adresse $(l)front$() bringen zwei Ablösungen in die Schlacht: Rationen, dann Waffen. Das Depot sagt, was fehlt.$(br2)Von Hand, per Zug oder Band ins Fass, oder aus der Luft daneben abgeworfen.$(br2)Zu Fuß droht $(l)60$() bis $(l)170$() Blöcke vor dem Depot ein Hinterhalt.",
              "$(l)Unterstützung im Kampf$()$(br2)Gebt Mörser, gereinigtes Wasser, Rauch oder Leuchtraketen dem $(l)Quartiermeister$() am Depot: Er hält je Art bis zu $(l)4$() bereit, für alle.$(br2)Markiert im Kampf mit dem $(l)Kommandostab$() einen Ort und wählt die Hilfe im Fenster, höchstens $(l)200$() Blöcke vom Depot, eine alle $(l)10$() Sekunden.$(br2)Mörser treffen auch eigene Männer.",
              "$(l)Das Banner im Feld$()$(br2)Pflanzt den Fahnenmast eures Hauses in eurer Kolonie auf: Ein $(l)Bannerträger$() kommt. Hisst bei ihm das Banner und zieht mit der Kriegsstandarte in der Hand los.$(br2)Taten für euer Haus locken einen Hinterhalt an. Schlagt ihn für einen Rang, bis zu $(l)5$(), und mehr Prämie. Gefährten im Umkreis von $(l)64$() Blöcken zählen mit.$(br2)Kehrt zurück für den Lohn. Wer allein fällt, verliert nur die Prämie."],
    'es_es': ["El frente",
              "Cuando una Casa prepara un ataque, abre un $(l)depósito de guerra$() durante $(l)4$() días. Haz clic en su barril para ver el plan.$(br2)Llénalo de pan, agua, pólvora y láminas de hierro, y cubre cada puesto: tu Casa, o mercenarios por $(l)24 solari$() la escuadra.$(br2)Luego ataca: te esperan $(l)3$() oleadas y un capitán.",
              "$(l)Paquetes para el frente$()$(br2)Los paquetes de Create con la dirección $(l)front$() traen dos relevos a la batalla: raciones y luego armas. El depósito dice qué falta.$(br2)A mano, en tren o cinta hasta el barril, o lanzados al lado desde el aire.$(br2)A pie, puede haber una emboscada entre $(l)60$() y $(l)170$() bloques del depósito.",
              "$(l)Apoyos en batalla$()$(br2)Entrega morteros, agua purificada, humo o bengalas al $(l)intendente$() del depósito: guarda hasta $(l)4$() apoyos de cada tipo, para todos.$(br2)En batalla, marca un lugar con el $(l)bastón de mando$() y elige el apoyo en su ventana, a $(l)200$() bloques del depósito como máximo, uno cada $(l)10$() segundos.$(br2)El mortero también hiere a tus hombres.",
              "$(l)El estandarte en campaña$()$(br2)Planta el asta de tu Casa en tu colonia: un $(l)portaestandarte$() acudirá a su pie. Alza con él el estandarte y parte llevándolo en la mano.$(br2)Tus hazañas atraen una emboscada. Véncela para ganar un grado, hasta $(l)5$(), y más recompensa. Los compañeros a menos de $(l)64$() bloques participan.$(br2)Vuelve para cobrar. Si caes a solas, solo pierdes la recompensa."],
    'it_it': ["Il fronte",
              "Quando una Casa prepara un attacco, apre un $(l)deposito di guerra$() per $(l)4$() giorni. Clicca sul barile per vedere il piano.$(br2)Riempilo di pane, acqua, polvere da sparo e lamiere di ferro, e copri ogni posto: la tua Casa, o mercenari a $(l)24 solari$() la squadra.$(br2)Poi attacca: ti aspettano $(l)3$() ondate e un capitano.",
              "$(l)Pacchi per il fronte$()$(br2)I pacchi di Create con l'indirizzo $(l)front$() portano due rinforzi in battaglia: razioni, poi armi. Il deposito dice che cosa manca.$(br2)A mano, con un treno o un nastro nel barile, o lanciati accanto dall'aria.$(br2)A piedi, può esserci un'imboscata tra $(l)60$() e $(l)170$() blocchi dal deposito.",
              "$(l)Supporti in battaglia$()$(br2)Consegna mortai, acqua purificata, fumogeni o razzi al $(l)quartiermastro$() del deposito: conserva fino a $(l)4$() supporti per tipo, per tutti.$(br2)In battaglia, segna un punto con il $(l)bastone del comando$() e scegli il supporto nella finestra, entro $(l)200$() blocchi dal deposito, uno ogni $(l)10$() secondi.$(br2)Il mortaio ferisce anche i tuoi uomini.",
              "$(l)Lo stendardo in campo$()$(br2)Pianta l'asta della tua Casata nella tua colonia: un $(l)portastendardo$() verrà ai suoi piedi. Alza con lui lo stendardo e parti tenendolo in mano.$(br2)Le tue imprese attirano un'imboscata. Vincila per salire di grado, fino a $(l)5$(), e avere una taglia più alta. I compagni entro $(l)64$() blocchi partecipano.$(br2)Torna per essere pagato. Se cadi da solo, perdi solo la taglia."],
    'ja_jp': ["前線",
              "大家が攻撃を準備すると、$(l)戦時補給所$()が$(l)4$()日間開かれます。樽をクリックすると作戦が見られます。$(br2)パン、水、火薬、鉄板で満たし、すべての持ち場に兵を置きましょう。自分の大家の兵か、一隊$(l)24ソラリ$()の傭兵です。$(br2)そして攻撃。$(l)3$()つの波と隊長が待っています。",
              "$(l)前線への小包$()$(br2)宛先を$(l)front$()にしたCreateの小包で、戦いに交代の兵が二度来ます。まず糧食、次に武器。足りない物は補給所で分かります。$(br2)手渡し、列車やベルトで樽へ、または空からそばに落とします。$(br2)徒歩では、補給所から$(l)60$()～$(l)170$()ブロックで待ち伏せに遭うことがあります。",
              "$(l)戦闘中の支援$()$(br2)迫撃砲、浄化水、煙幕、照明弾を補給所の$(l)補給係$()に渡しましょう。種類ごとに$(l)4$()回分まで預かり、全員で使えます。$(br2)戦闘中は$(l)指揮棒$()で場所を示し、その画面で支援を選びます。補給所から$(l)200$()ブロック以内、$(l)10$()秒に一度です。$(br2)迫撃砲は味方の兵も傷つけます。",
              "$(l)戦場の旗$()$(br2)コロニーに自分の家の旗竿を立てると、その足元に$(l)旗手$()が来ます。旗手のもとで旗を掲げ、軍旗を手に持って出発しましょう。$(br2)家のための働きは伏兵を呼び寄せます。倒せば位が上がり（最高$(l)5$()）、報奨金も増えます。$(l)64$()ブロック以内の仲間も参加できます。$(br2)戻れば支払われます。一人で倒れても、失うのは報奨金だけです。"],
    'ko_kr': ["전선",
              "가문이 공격을 준비하면 $(l)전쟁 보급소$()가 $(l)4$()일 동안 열립니다. 통을 클릭하면 작전이 보입니다.$(br2)빵, 물, 화약, 철판으로 채우고 모든 초소에 병사를 두세요. 자기 가문의 병사나 한 분대에 $(l)24 솔라리$()인 용병입니다.$(br2)그리고 공격하세요. $(l)3$()번의 공세와 대장이 기다립니다.",
              "$(l)전선으로 보내는 소포$()$(br2)주소가 $(l)front$()인 Create 소포는 전투에 교대 병력을 두 번 부릅니다. 먼저 식량, 다음은 무기입니다. 부족한 물건은 보급소가 알려 줍니다.$(br2)손으로, 기차나 벨트로 통에, 또는 하늘에서 옆에 떨어뜨리세요.$(br2)걸어가면 보급소에서 $(l)60$()~$(l)170$()블록 거리에 매복이 있을 수 있습니다.",
              "$(l)전투 지원$()$(br2)박격포, 정수된 물, 연막, 조명탄을 보급소의 $(l)병참 담당$()에게 주세요. 종류마다 $(l)4$()번분까지 맡아 두며 모두가 함께 씁니다.$(br2)전투 중에는 $(l)지휘봉$()으로 장소를 표시하고 창에서 지원을 고르세요. 보급소에서 $(l)200$()블록 안, $(l)10$()초에 한 번입니다.$(br2)박격포는 아군 병사도 다치게 합니다.",
              "$(l)전장의 깃발$()$(br2)식민지에 가문의 깃대를 세우면 $(l)기수$()가 그 아래로 옵니다. 기수에게서 깃발을 올리고 전쟁 깃발을 손에 든 채 떠나십시오.$(br2)가문을 위한 공은 매복을 부릅니다. 물리치면 등급이 최대 $(l)5$()까지 오르고 포상금도 커집니다. $(l)64$()블록 안의 동료도 함께합니다.$(br2)돌아오면 지급됩니다. 홀로 쓰러지면 포상금만 잃습니다."],
    'pl_pl': ["Front",
              "Gdy Ród szykuje atak, otwiera $(l)skład wojenny$() na $(l)4$() dni. Kliknij beczkę, aby zobaczyć plan.$(br2)Napełnij go chlebem, wodą, prochem i blachami żelaznymi i obsadź każdy posterunek: twój Ród albo najemnicy za $(l)24 solari$() za oddział.$(br2)Potem atakuj: czekają $(l)3$() fale i kapitan.",
              "$(l)Paczki na front$()$(br2)Paczki z Create z adresem $(l)front$() sprowadzają do bitwy dwie zmiany: najpierw racje, potem broń. Skład mówi, czego brakuje.$(br2)Ręcznie, pociągiem lub taśmą do beczki albo zrzucone obok z powietrza.$(br2)Pieszo możesz trafić na zasadzkę od $(l)60$() do $(l)170$() bloków od składu.",
              "$(l)Wsparcie w bitwie$()$(br2)Oddaj moździerze, oczyszczoną wodę, dym lub race $(l)kwatermistrzowi$() przy składzie: trzyma do $(l)4$() wsparć każdego rodzaju, dla wszystkich.$(br2)W bitwie wskaż miejsce $(l)buławą dowódcy$() i wybierz wsparcie w jej oknie, do $(l)200$() bloków od składu, jedno co $(l)10$() sekund.$(br2)Moździerz rani też twoich ludzi.",
              "$(l)Sztandar w polu$()$(br2)Postaw maszt swojego Rodu w kolonii: przyjdzie do niego $(l)chorąży$(). Wznieś u niego sztandar i rusz z nim w dłoni.$(br2)Czyny dla Rodu ściągają zasadzkę. Pokonaj ją, by zdobyć stopień, najwyżej $(l)5$(), i większą nagrodę. Towarzysze w promieniu $(l)64$() bloków też biorą udział.$(br2)Wróć po zapłatę. Jeśli padniesz w samotności, przepada tylko nagroda."],
    'pt_br': ["A frente",
              "Quando uma Casa prepara um ataque, ela abre um $(l)depósito de guerra$() por $(l)4$() dias. Clique no barril para ver o plano.$(br2)Encha-o de pão, água, pólvora e chapas de ferro e ocupe cada posto: sua Casa, ou mercenários por $(l)24 solari$() o esquadrão.$(br2)Depois ataque: $(l)3$() ondas e um capitão esperam você.",
              "$(l)Pacotes para a frente$()$(br2)Pacotes do Create com o endereço $(l)front$() trazem dois reforços à batalha: rações, depois armas. O depósito diz o que falta.$(br2)À mão, por trem ou esteira até o barril, ou largados ao lado pelo ar.$(br2)A pé, pode haver uma emboscada entre $(l)60$() e $(l)170$() blocos do depósito.",
              "$(l)Apoios em batalha$()$(br2)Entregue morteiros, água purificada, fumaça ou foguetes ao $(l)intendente$() do depósito: ele guarda até $(l)4$() apoios de cada tipo, para todos.$(br2)Na batalha, marque um lugar com o $(l)bastão de comando$() e escolha o apoio na janela, a até $(l)200$() blocos do depósito, um a cada $(l)10$() segundos.$(br2)O morteiro também fere seus homens.",
              "$(l)O estandarte em campanha$()$(br2)Finque o mastro da sua Casa na sua colônia: um $(l)porta-estandarte$() virá até ele. Erga com ele o estandarte e parta com ele na mão.$(br2)Seus feitos atraem uma emboscada. Vença-a para ganhar um grau, até $(l)5$(), e uma recompensa maior. Companheiros a até $(l)64$() blocos participam.$(br2)Volte para receber. Se cair sem ninguém por perto, só perde a recompensa."],
    'ru_ru': ["Фронт",
              "Когда Дом готовит нападение, он открывает $(l)военный склад$() на $(l)4$() дня. Нажмите на бочку, чтобы увидеть план.$(br2)Наполните его хлебом, водой, порохом и железными листами и займите каждый пост: ваш Дом или наёмники за $(l)24 солари$() за отряд.$(br2)Затем атакуйте: вас ждут $(l)3$() волны и капитан.",
              "$(l)Посылки на фронт$()$(br2)Посылки Create с адресом $(l)front$() приводят в бой две смены: сначала пайки, потом оружие. Склад скажет, чего не хватает.$(br2)Вручную, поездом или лентой в бочку либо сбросив рядом с воздуха.$(br2)Пешком можно попасть в засаду в $(l)60$()-$(l)170$() блоках от склада.",
              "$(l)Поддержка в бою$()$(br2)Отдайте миномёты, очищенную воду, дым или ракеты $(l)квартирмейстеру$() у склада: он хранит до $(l)4$() вызовов каждого вида, для всех.$(br2)В бою отметьте место $(l)командирским жезлом$() и выберите поддержку в его окне, не дальше $(l)200$() блоков от склада, одну в $(l)10$() секунд.$(br2)Миномёт ранит и ваших бойцов.",
              "$(l)Знамя в походе$()$(br2)Установите флагшток своего Дома в колонии: к нему придёт $(l)знаменосец$(). Поднимите у него знамя и отправляйтесь в путь, держа его в руке.$(br2)Подвиги привлекают засаду. Разбейте её, чтобы получить ступень, не выше $(l)5$(), и большую награду. Спутники в пределах $(l)64$() блоков тоже участвуют.$(br2)Вернитесь за платой. Если падёте в одиночку, пропадёт только награда."],
    'zh_cn': ["前线",
              "当一个家族准备进攻时，会开设$(l)战时补给站$()，持续$(l)4$()天。点击木桶查看计划。$(br2)用面包、水、火药和铁板填满它，并让每个岗位都有人：你家族的士兵，或每队$(l)24索拉里$()的佣兵。$(br2)然后进攻：$(l)3$()波敌人和一名队长在等着你。",
              "$(l)送往前线的包裹$()$(br2)地址为$(l)front$()的机械动力包裹会为战斗带来两批援兵：先是口粮，然后是武器。补给站会告诉你还缺什么。$(br2)可以亲手送、用列车或传送带送进木桶，或从空中投在旁边。$(br2)步行时，距补给站$(l)60$()到$(l)170$()格可能有伏兵。",
              "$(l)战斗支援$()$(br2)把野战迫击炮、净化水、烟幕或照明弹交给补给站的$(l)军需官$()：每种最多保留$(l)4$()次支援，供所有人使用。$(br2)战斗中，用$(l)指挥棒$()标记地点，并在它的窗口中选择支援，距补给站不超过$(l)200$()格，每$(l)10$()秒一次。$(br2)迫击炮也会伤到自己人。",
              "$(l)出征战旗$()$(br2)在你的殖民地竖起家族旗杆，$(l)旗手$()便会来到旗杆下。在他那里升起旗帜，然后手持战旗出发。$(br2)为家族立功会引来伏兵。击败他们即可晋升一级，最高$(l)5$()级，赏金也更高。$(l)64$()格以内的同伴同样参与。$(br2)回来领赏。若独自倒下，只会失去赏金。"],
}


def main():
    for lang, (name, *pages) in TEXT.items():
        assert len(pages) == len(ANCHORS), lang
        entry = {'name': name, 'icon': 'minecraft:shield', 'category': 'dune:coop', 'sortnum': 8,
                 'pages': [{'type': 'patchouli:text', 'anchor': a, 'text': t} for a, t in zip(ANCHORS, pages)]}
        with open(os.path.join(ROOT, lang, 'entries', 'front.json'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('front guide: %d languages, %d pages' % (len(TEXT), len(ANCHORS)))


if __name__ == '__main__':
    main()
