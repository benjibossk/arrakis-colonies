#!/usr/bin/env python3
"""The page of the network of Kynes, last of the sands entry, in the eleven languages: python tools/network_guide.py
The numbers come from dune_network_engine.js; tools/test_network.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHOR = 'network'
TITLE = {
    'en_us': "The network of Kynes",
    'fr_fr': "Le réseau de Kynes",
    'de_de': "Das Netz von Kynes",
    'es_es': "La red de Kynes",
    'it_it': "La rete di Kynes",
    'pt_br': "A rede de Kynes",
    'pl_pl': "Sieć Kynesa",
    'ru_ru': "Сеть Кайнса",
    'ja_jp': "カインズの観測網",
    'ko_kr': "카인즈의 관측망",
    'zh_cn': "凯恩斯的观测网",
}
TEXT = {
    'en_us': "Kynes left a chain of stations on Arrakis, and all are broken. Your counsel gives the bearing: 0 is north, 90 is east.$(br2)Read the log and the instruments, set the missing piece, then try it at the smithing table: $(l)2$() copper ingots and $(l)1$() redstone each time.$(br2)A station that works pays $(l)24$() solari and adds to the common map. After $(l)3$(), choose: greener land or more spice.",
    'fr_fr': "Kynes a laissé des stations sur Arrakis, toutes en panne. Votre conseiller donne le cap : 0 au nord, 90 à l'est.$(br2)Lisez le journal et les instruments, posez la pièce qui manque, puis essayez à la table de forgeron : $(l)2$() lingots de cuivre et $(l)1$() redstone à chaque fois.$(br2)Une station réparée paie $(l)24$() solaris et complète la carte commune. Après $(l)3$(), choisissez : terre plus verte ou plus d'épice.",
    'de_de': "Kynes hinterließ auf Arrakis Stationen, alle defekt. Dein Berater nennt den Kurs: 0 ist Norden, 90 Osten.$(br2)Lies Logbuch und Instrumente, setze das fehlende Teil und prüfe es am Schmiedetisch: je $(l)2$() Kupferbarren und $(l)1$() Redstone.$(br2)Eine reparierte Station zahlt $(l)24$() Solari und ergänzt die gemeinsame Karte. Nach $(l)3$() wählt ihr: grüneres Land oder mehr Spice.",
    'es_es': "Kynes dejó estaciones en Arrakis, todas averiadas. Tu consejero da el rumbo: 0 es norte, 90 es este.$(br2)Lee el diario y los instrumentos, pon la pieza que falta y pruébala en la mesa de herrería: $(l)2$() lingotes de cobre y $(l)1$() de redstone cada vez.$(br2)Una estación reparada paga $(l)24$() solaris y completa el mapa común. Tras $(l)3$(), elegid: tierra más verde o más especia.",
    'it_it': "Kynes lasciò stazioni su Arrakis, tutte guaste. Il tuo consigliere dà la rotta: 0 è nord, 90 è est.$(br2)Leggi il diario e gli strumenti, metti il pezzo mancante e provalo al banco da fabbro: $(l)2$() lingotti di rame e $(l)1$() redstone ogni volta.$(br2)Una stazione riparata paga $(l)24$() solari e completa la mappa comune. Dopo $(l)3$() scegliete: terra più verde o più spezia.",
    'pt_br': "Kynes deixou estações em Arrakis, todas quebradas. Seu conselheiro dá o rumo: 0 é norte, 90 é leste.$(br2)Leia o diário e os instrumentos, ponha a peça que falta e teste na bancada de ferraria: $(l)2$() barras de cobre e $(l)1$() redstone por vez.$(br2)Uma estação consertada paga $(l)24$() solaris e completa o mapa comum. Depois de $(l)3$(), escolham: terra mais verde ou mais especiaria.",
    'pl_pl': "Kynes zostawił na Arrakis stacje, wszystkie zepsute. Doradca podaje kurs: 0 to północ, 90 to wschód.$(br2)Przeczytaj dziennik i przyrządy, postaw brakującą część i sprawdź ją przy stole kowalskim: za każdym razem $(l)2$() sztabki miedzi i $(l)1$() redstone.$(br2)Naprawiona stacja płaci $(l)24$() solari i uzupełnia wspólną mapę. Po $(l)3$() wybierzcie: więcej zieleni albo więcej przyprawy.",
    'ru_ru': "Кайнс оставил на Арракисе станции, и все сломаны. Советник называет курс: 0 — север, 90 — восток.$(br2)Прочтите журнал и приборы, поставьте недостающую часть и проверьте её на столе кузнеца: каждый раз $(l)2$() медных слитка и $(l)1$() редстоун.$(br2)Починенная станция даёт $(l)24$() солари и дополняет общую карту. После $(l)3$() выберите: больше зелени или больше пряности.",
    'ja_jp': "カインズはアラキスに観測所を残しましたが、すべて壊れています。相談役が方位を教えます。0が北、90が東です。$(br2)記録と計器を読み、足りない部品を置き、鍛冶台で試しましょう。毎回、銅インゴット$(l)2$()個とレッドストーン$(l)1$()個が必要です。$(br2)直った観測所は$(l)24$()ソラリを払い、共同地図を広げます。$(l)3$()か所直したら、緑の大地か、より多くのスパイスかを選びます。",
    'ko_kr': "카인즈는 아라키스에 관측소들을 남겼지만 모두 고장 났습니다. 조언자가 방위를 알려 줍니다. 0은 북쪽, 90은 동쪽입니다.$(br2)일지와 계기를 읽고 빠진 부품을 놓은 뒤 대장장이 작업대에서 시험하세요. 매번 구리 주괴 $(l)2$()개와 레드스톤 $(l)1$()개가 듭니다.$(br2)고친 관측소는 $(l)24$() 솔라리를 주고 공동 지도를 넓힙니다. $(l)3$()곳을 고치면 더 푸른 땅과 더 많은 스파이스 중에서 고릅니다.",
    'zh_cn': "凯恩斯在厄拉科斯留下一串观测站，如今全都坏了。顾问会给出方位：0为北，90为东。$(br2)读日志和仪器，放上缺少的部件，再到锻造台试验：每次需$(l)2$()个铜锭和$(l)1$()个红石。$(br2)修好一座可得$(l)24$()索拉里，并补全共用地图。修好$(l)3$()座后要选择：更绿的土地，还是更多香料。",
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
    print('network guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
