#!/usr/bin/env python3
"""The three pages of the rock line in the Resources chapter of the guide, in the eleven languages: python tools/rockline_guide.py
The numbers come from server/kubejs/server_scripts/dune_rockline_engine.js (RL, RL_STEPS); tools/test_rockline.js compares them."""
import json, os

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                    'server', 'kubejs', 'assets', 'dune', 'patchouli_books', 'guide')
ANCHORS = ('rockline', 'rockorders', 'rockraid')
TEXT = {
    'en_us': ["$(l)The rock line$()$(br2)Smugglers buy freight that nobody can carry. Build two train stations on the rock of Arrakis, at least $(l)160 blocks$() apart, with open sand between them. Next to each one, tell your $(l)counsellor$() which is the departure and which the arrival.$(br2)Load the train at the departure: only that cargo counts.",
              "$(l)Orders and raids$()$(br2)An order is $(l)2560$() of one raw good, one order a day. Your counsellor shows which.$(br2)Raiders may come when you wait at the arrival. Stay within 64 blocks and defeat them in 3 minutes, or a quarter of the cargo is lost. The train is never harmed.$(br2)Presents come after 3, 7 and 14 orders."],
    'fr_fr': ["$(l)La ligne des rochers$()$(br2)Les contrebandiers achètent un fret que personne ne peut porter. Bâtissez deux gares sur la roche d'Arrakis, à au moins $(l)160 blocs$() l'une de l'autre, avec du sable entre elles. Près de chacune, dites à votre $(l)conseiller$() laquelle est le départ et laquelle l'arrivée.$(br2)Chargez le train au départ : seul ce chargement compte.",
              "$(l)Commandes et attaques$()$(br2)Une commande, c'est $(l)2560$() d'une matière brute, une commande par jour. Votre conseiller dit laquelle.$(br2)Des pillards peuvent venir si vous attendez à l'arrivée. Restez à moins de 64 blocs et battez-les en 3 minutes, sinon un quart du chargement est perdu. Le train n'est jamais abîmé.$(br2)Des cadeaux viennent après 3, 7 et 14 commandes."],
    'de_de': ["$(l)Die Felsenlinie$()$(br2)Schmuggler kaufen Fracht, die niemand tragen kann. Baue zwei Bahnhöfe auf den Fels von Arrakis, mindestens $(l)160 Blöcke$() voneinander entfernt, mit offenem Sand dazwischen. Sag deinem $(l)Berater$() neben jedem, welcher der Start und welcher das Ziel ist.$(br2)Belade den Zug am Start: Nur diese Ladung zählt.",
              "$(l)Aufträge und Überfälle$()$(br2)Ein Auftrag sind $(l)2560$() Stück eines Rohstoffs, ein Auftrag am Tag. Dein Berater zeigt, welcher.$(br2)Wartest du am Ziel, können Plünderer kommen. Bleib innerhalb von 64 Blöcken und besiege sie in 3 Minuten, sonst ist ein Viertel der Ladung verloren. Der Zug bleibt immer heil.$(br2)Geschenke gibt es nach 3, 7 und 14 Aufträgen."],
    'es_es': ["$(l)La línea de las rocas$()$(br2)Los contrabandistas compran una carga que nadie puede llevar. Construye dos estaciones sobre la roca de Arrakis, a $(l)160 bloques$() o más una de otra, con arena abierta entre ellas. Junto a cada una, di a tu $(l)consejero$() cuál es la salida y cuál la llegada.$(br2)Carga el tren en la salida: solo cuenta esa carga.",
              "$(l)Pedidos y ataques$()$(br2)Un pedido son $(l)2560$() de una materia prima, un pedido al día. Tu consejero dice cuál.$(br2)Pueden venir saqueadores si esperas en la llegada. Quédate a menos de 64 bloques y véncelos en 3 minutos, o se pierde un cuarto de la carga. El tren nunca sufre daños.$(br2)Hay regalos tras 3, 7 y 14 pedidos."],
    'it_it': ["$(l)La linea delle rocce$()$(br2)I contrabbandieri comprano un carico che nessuno può portare. Costruisci due stazioni sulla roccia di Arrakis, ad almeno $(l)160 blocchi$() l'una dall'altra, con sabbia aperta in mezzo. Accanto a ognuna, di' al tuo $(l)consigliere$() quale è la partenza e quale l'arrivo.$(br2)Carica il treno alla partenza: conta solo quel carico.",
              "$(l)Ordini e assalti$()$(br2)Un ordine è di $(l)2560$() pezzi di una materia grezza, un ordine al giorno. Il tuo consigliere dice quale.$(br2)Se aspetti all'arrivo possono venire dei predoni. Resta entro 64 blocchi e sconfiggili in 3 minuti, o un quarto del carico è perso. Il treno non subisce mai danni.$(br2)I doni arrivano dopo 3, 7 e 14 ordini."],
    'pt_br': ["$(l)A linha das rochas$()$(br2)Os contrabandistas compram uma carga que ninguém consegue carregar. Construa duas estações sobre a rocha de Arrakis, a pelo menos $(l)160 blocos$() uma da outra, com areia aberta entre elas. Ao lado de cada uma, diga ao seu $(l)conselheiro$() qual é a partida e qual é a chegada.$(br2)Carregue o trem na partida: só essa carga conta.",
              "$(l)Pedidos e ataques$()$(br2)Um pedido são $(l)2560$() de uma matéria bruta, um pedido por dia. Seu conselheiro diz qual.$(br2)Saqueadores podem vir se você esperar na chegada. Fique a até 64 blocos e vença-os em 3 minutos, ou um quarto da carga se perde. O trem nunca é danificado.$(br2)Os presentes vêm após 3, 7 e 14 pedidos."],
    'pl_pl': ["$(l)Linia skał$()$(br2)Przemytnicy kupują ładunek, którego nikt nie uniesie. Zbuduj dwie stacje na skałach Arrakis, co najmniej $(l)160 bloków$() od siebie, z otwartym piaskiem pomiędzy. Przy każdej powiedz swojemu $(l)doradcy$(), która jest początkowa, a która końcowa.$(br2)Załaduj pociąg na stacji początkowej: liczy się tylko ten ładunek.",
              "$(l)Zamówienia i napady$()$(br2)Zamówienie to $(l)2560$() sztuk jednego surowca, jedno zamówienie dziennie. Doradca powie, którego.$(br2)Gdy czekasz na stacji końcowej, mogą przyjść rabusie. Zostań w promieniu 64 bloków i pokonaj ich w 3 minuty, inaczej przepadnie ćwierć ładunku. Pociąg nigdy nie ucierpi.$(br2)Prezenty są po 3, 7 i 14 zamówieniach."],
    'ru_ru': ["$(l)Линия скал$()$(br2)Контрабандисты покупают груз, который никому не унести. Построй две станции на скалах Арракиса, не ближе $(l)160 блоков$() друг к другу, с открытым песком между ними. Возле каждой скажи своему $(l)советнику$(), где отправление, а где прибытие.$(br2)Загружай поезд на станции отправления: считается только этот груз.",
              "$(l)Заказы и налёты$()$(br2)Заказ — это $(l)2560$() единиц одного сырья, один заказ в день. Какого, скажет советник.$(br2)Если ждать на станции прибытия, могут прийти налётчики. Держись в пределах 64 блоков и победи их за 3 минуты, иначе пропадёт четверть груза. Поезд не пострадает никогда.$(br2)Подарки дают после 3, 7 и 14 заказов."],
    'ja_jp': ["$(l)岩の路線$()$(br2)密輸業者は、人の手では運べない貨物を買い取る。アラキスの岩の上に駅を二つ建てよう。駅は$(l)160ブロック$()以上離し、間に砂地をはさむこと。それぞれの駅のそばで、どちらが出発でどちらが到着かを$(l)相談役$()に伝える。$(br2)列車には出発駅で積む。数えられるのはその荷だけだ。",
              "$(l)注文と襲撃$()$(br2)注文は原料一種を$(l)2560$()個、1日に1件まで。品は相談役が教えてくれる。$(br2)到着駅で待っていると、襲撃者が来ることがある。64ブロック以内にとどまり、3分以内に倒すこと。失敗すると荷の4分の1を失う。列車が傷つくことはない。$(br2)3件、7件、14件の注文で贈り物がもらえる。"],
    'ko_kr': ["$(l)바위 노선$()$(br2)밀수꾼들은 아무도 나를 수 없는 화물을 삽니다. 아라키스의 바위 위에 역 두 곳을 지으세요. 서로 $(l)160블록$() 이상 떨어지고 그 사이에 모래벌판이 있어야 합니다. 각 역 옆에서 $(l)조언자$()에게 어느 쪽이 출발역이고 도착역인지 알려 주세요.$(br2)열차는 출발역에서 실으세요. 그 화물만 인정됩니다.",
              "$(l)주문과 습격$()$(br2)주문 하나는 원자재 한 가지 $(l)2560$()개이며, 하루에 하나입니다. 무엇인지는 조언자가 알려 줍니다.$(br2)도착역에서 기다리면 약탈자가 올 수 있습니다. 64블록 안에 머물며 3분 안에 물리치지 못하면 화물의 4분의 1을 잃습니다. 열차는 절대 망가지지 않습니다.$(br2)주문 3, 7, 14건을 채우면 선물을 받습니다."],
    'zh_cn': ["$(l)岩石铁路$()$(br2)走私者收购人力搬不动的货物。在厄拉科斯的岩石上建两座车站，相距至少 $(l)160 格$()，中间要有开阔的沙地。站在每座车站旁，告诉你的$(l)顾问$()哪座是始发站，哪座是到达站。$(br2)在始发站给列车装货：只有这批货才算数。",
              "$(l)订单与袭击$()$(br2)每份订单要 $(l)2560$() 个同一种原料，每天一份。顾问会告诉你是哪种。$(br2)你在到达站等候时，可能会有劫掠者来袭。留在 64 格以内，并在 3 分钟内击败他们，否则会损失四分之一的货物。列车绝不会受损。$(br2)完成 3、7、14 份订单后可领取礼物。"],
}

def main():
    for lang, pages in TEXT.items():
        assert len(pages) == 2, lang
        path = os.path.join(ROOT, lang, 'entries', 'ressources.json')
        with open(path, encoding='utf-8') as f:
            entry = json.load(f)
        # the raid has a page of its own: the whole text is too long for one
        title, order, raid, gifts = pages[1].split('$(br2)')
        parts = [pages[0], '$(br2)'.join([title, order, gifts]), raid]
        # the pages of this file are the last ones: written again, never twice
        entry['pages'] = [p for p in entry['pages'] if p.get('anchor') not in ANCHORS]
        for anchor, text in zip(ANCHORS, parts):
            entry['pages'].append({'type': 'patchouli:text', 'anchor': anchor, 'text': text})
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('rock line guide: %d languages, 3 pages' % len(TEXT))

if __name__ == '__main__':
    main()
