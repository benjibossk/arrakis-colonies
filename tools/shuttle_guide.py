#!/usr/bin/env python3
"""The page of the early shuttle, in the sands entry, in the eleven languages: python tools/shuttle_guide.py
The numbers come from dune_shuttle_engine.js; tools/test_shuttle.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHOR = 'shuttle'
TITLE = {
    'en_us': "The shuttle", 'fr_fr': "La navette", 'de_de': "Die Fähre", 'es_es': "La lanzadera", 'it_it': "La navetta",
    'pt_br': "O ônibus espacial", 'pl_pl': "Prom", 'ru_ru': "Челнок", 'ja_jp': "シャトル", 'ko_kr': "셔틀", 'zh_cn': "穿梭机",
}
# $(l)25$(): reputation. Then the price for one, two, three, and four players or more
TEXT = {
    'en_us': "At $(l)25$() standing, the chief of the smugglers, at the spaceport of Arrakis, sells its plan: $(l)700$() solari alone, $(l)1033$() for two, $(l)1367$() for three, $(l)1700$() for four or more.$(br2)Pay in several times. The price holds from the first payment, and you can take your coins back until the plan is paid.$(br2)The kit needs no ornithopter, and the engine takes seed oil.",
    'fr_fr': "À $(l)25$() de réputation, le chef des contrebandiers, au spatioport d'Arrakis, vend son plan : $(l)700$() solaris seul, $(l)1033$() à deux, $(l)1367$() à trois, $(l)1700$() à quatre ou plus.$(br2)Payez en plusieurs fois. Le prix est fixé au premier versement, et vous pouvez reprendre vos pièces tant que le plan n'est pas payé.$(br2)Le kit se passe d'ornithoptère, et le moteur accepte l'huile de graines.",
    'de_de': "Ab Ruf $(l)25$() verkauft der Schmugglerchef am Raumhafen von Arrakis ihren Bauplan: $(l)700$() Solari allein, $(l)1033$() zu zweit, $(l)1367$() zu dritt, $(l)1700$() ab vier Spielern.$(br2)Zahlen Sie in Raten. Der Preis steht ab der ersten Zahlung fest, und bis zuletzt können Sie Ihre Münzen zurücknehmen.$(br2)Der Bausatz braucht keinen Ornithopter, der Motor läuft mit Samenöl.",
    'es_es': "Con $(l)25$() de reputación, el jefe de los contrabandistas, en el espaciopuerto de Arrakis, vende su plano: $(l)700$() solari a solas, $(l)1033$() entre dos, $(l)1367$() entre tres, $(l)1700$() si son cuatro o más.$(br2)Se paga en varias veces. El precio queda fijado con el primer pago, y puede recuperar sus monedas hasta completarlo.$(br2)El kit no pide ornitóptero, y el motor acepta aceite de semillas.",
    'it_it': "Con reputazione $(l)25$(), il capo dei contrabbandieri, allo spazioporto di Arrakis, vende il suo schema: $(l)700$() solari da soli, $(l)1033$() in due, $(l)1367$() in tre, $(l)1700$() in quattro o più.$(br2)Si paga in più volte. Il prezzo è fissato dal primo versamento, e potete riprendere le monete finché non è saldato.$(br2)Il kit non chiede ornitotteri, e il motore accetta olio di semi.",
    'pt_br': "Com $(l)25$() de reputação, o chefe dos contrabandistas, no espaçoporto de Arrakis, vende o esquema: $(l)700$() solari sozinho, $(l)1033$() em dois, $(l)1367$() em três, $(l)1700$() em quatro ou mais.$(br2)Pague em várias vezes. O preço fica fixo desde o primeiro pagamento, e você pode retomar suas moedas até quitá-lo.$(br2)O kit não pede ornitóptero, e o motor aceita óleo de sementes.",
    'pl_pl': "Przy reputacji $(l)25$() szef przemytników w porcie kosmicznym Arrakis sprzedaje jego schemat: $(l)700$() solari dla jednej osoby, $(l)1033$() dla dwóch, $(l)1367$() dla trzech, $(l)1700$() dla czterech i więcej.$(br2)Można płacić w ratach. Cena jest stała od pierwszej wpłaty, a monety można odebrać, dopóki schemat nie jest opłacony.$(br2)Zestaw nie wymaga ornitoptera, a silnik działa na olej z nasion.",
    'ru_ru': "При репутации $(l)25$() главарь контрабандистов в космопорту Арракиса продаёт его чертёж: $(l)700$() солари одному, $(l)1033$() двоим, $(l)1367$() троим, $(l)1700$() четверым и больше.$(br2)Платить можно частями. Цена закреплена с первого взноса, а монеты можно забрать, пока чертёж не оплачен.$(br2)Для набора не нужен орнитоптер, двигатель работает на масле из семян.",
    'ja_jp': "評判$(l)25$()で、アラキスの宇宙港にいる密輸業者の頭が設計図を売ってくれます。1人なら$(l)700$()ソラリ、2人で$(l)1033$()、3人で$(l)1367$()、4人以上で$(l)1700$()です。$(br2)分割で払えます。価格は最初の支払いで決まり、完済まではいつでも硬貨を取り戻せます。$(br2)キットにオーニソプターは不要で、エンジンは種油で動きます。",
    'ko_kr': "평판 $(l)25$()이면 아라키스 우주공항의 밀수꾼 두목이 설계도를 팝니다. 혼자면 $(l)700$() 솔라리, 둘이면 $(l)1033$(), 셋이면 $(l)1367$(), 넷 이상이면 $(l)1700$()입니다.$(br2)나누어 낼 수 있습니다. 가격은 첫 납부 때 정해지며, 다 내기 전까지는 동전을 되찾을 수 있습니다.$(br2)키트에는 오니솝터가 필요 없고, 엔진은 씨앗 기름으로 움직입니다.",
    'zh_cn': "声望达到$(l)25$()后，厄拉科斯太空港的走私者头目会出售它的设计图：单人$(l)700$()索拉里，两人$(l)1033$()，三人$(l)1367$()，四人及以上$(l)1700$()。$(br2)可以分多次付款。价格在首次付款时确定，付清之前随时可以取回自己的钱币。$(br2)套件不需要扑翼机，引擎可以使用种子油。",
}


def main():
    for lang, text in TEXT.items():
        path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'sables.json')
        with open(path, encoding='utf-8') as f:
            entry = json.load(f)
        body = '$(l)' + TITLE[lang] + '$()$(br2)' + text
        page = {'type': 'patchouli:text', 'anchor': ANCHOR, 'text': body}
        at = [i for i, p in enumerate(entry['pages']) if p.get('anchor') == ANCHOR]
        if at:
            entry['pages'][at[0]] = page
        else:
            entry['pages'].append(page)
        size = len(body.replace('$(l)', '').replace('$()', '').replace('$(br2)', ''))
        if size > 410:
            print('long:', lang, size)
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('shuttle guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
