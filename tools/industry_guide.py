#!/usr/bin/env python3
"""The page of the three industries, last of the resources entry, in the eleven languages: python tools/industry_guide.py
The numbers come from dune_industry_engine.js; tools/test_industry.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHOR = 'industry'
TITLE = {
    'en_us': "Three industries",
    'fr_fr': "Trois industries",
    'de_de': "Drei Gewerbe",
    'es_es': "Tres industrias",
    'it_it': "Tre industrie",
    'pt_br': "Três indústrias",
    'pl_pl': "Trzy rzemiosła",
    'ru_ru': "Три промысла",
    'ja_jp': "三つの産業",
    'ko_kr': "세 산업",
    'zh_cn': "三项工业",
}
TEXT = {
    'en_us': "Your counsel knows where stravidium and creosote are found on Arrakis, and the shigawire vine on Salusa Secundus.$(br2)Drive off the scavengers, then take the $(l)6$() blocks. The vine needs shears. After that, the Guild sells you $(l)16$() at a time.$(br2)Create machines do the rest: each good names its next step. The first fine goods you show are paid $(l)30$() solari.",
    'fr_fr': "Votre conseiller sait où trouver le stravidium et la créosote sur Arrakis, et la liane à shigavrille sur Salusa Secundus.$(br2)Chassez les pillards, puis prenez les $(l)6$() blocs. La liane se coupe aux cisailles. Ensuite, la Guilde vous en vend $(l)16$() à la fois.$(br2)Vos machines Create font le reste : chaque produit dit l'étape suivante. Vos premières belles pièces rapportent $(l)30$() solaris.",
    'de_de': "Dein Berater weiß, wo es auf Arrakis Stravidium und Kreosot gibt und auf Salusa Secundus die Shigadraht-Ranke.$(br2)Vertreib die Plünderer, dann nimm die $(l)6$() Blöcke. Die Ranke braucht eine Schere. Danach verkauft dir die Gilde je $(l)16$() Stück.$(br2)Create-Maschinen tun den Rest: Jede Ware nennt den nächsten Schritt. Die ersten guten Stücke bringen $(l)30$() Solari.",
    'es_es': "Tu consejero sabe dónde hay stravidium y creosota en Arrakis, y enredadera de hilo shiga en Salusa Secundus.$(br2)Echa a los saqueadores y toma los $(l)6$() bloques. La enredadera pide tijeras. Después, la Cofradía te vende $(l)16$() cada vez.$(br2)Las máquinas de Create hacen el resto: cada producto dice el paso siguiente. Tus primeras piezas finas valen $(l)30$() solaris.",
    'it_it': "Il tuo consigliere sa dove trovare stravidio e creosoto su Arrakis, e il rampicante del filo shiga su Salusa Secundus.$(br2)Scaccia i predoni, poi prendi i $(l)6$() blocchi. Il rampicante vuole le cesoie. Poi la Gilda te ne vende $(l)16$() alla volta.$(br2)Le macchine Create fanno il resto: ogni prodotto dice il passo seguente. I primi pezzi pregiati valgono $(l)30$() solari.",
    'pt_br': "Seu conselheiro sabe onde há stravidium e creosoto em Arrakis, e a vinha de fio shiga em Salusa Secundus.$(br2)Expulse os saqueadores e pegue os $(l)6$() blocos. A vinha pede tesouras. Depois, a Guilda lhe vende $(l)16$() por vez.$(br2)As máquinas do Create fazem o resto: cada produto diz o próximo passo. Suas primeiras peças finas rendem $(l)30$() solaris.",
    'pl_pl': "Doradca wie, gdzie na Arrakis jest stravidium i kreozot, a na Salusie Secundus pnącze szigastruny.$(br2)Przepędź szabrowników i zabierz $(l)6$() bloków. Pnącze tnij nożycami. Potem Gildia sprzedaje po $(l)16$() sztuk.$(br2)Resztę robią maszyny Create: każdy wyrób podaje następny krok. Za pierwsze dobre wyroby dostaniesz $(l)30$() solari.",
    'ru_ru': "Советник знает, где на Арракисе есть стравидий и креозот, а на Салусе Секундус — лоза шигафибра.$(br2)Прогоните мародёров и заберите $(l)6$() блоков. Лозу режут ножницами. Потом Гильдия продаёт по $(l)16$() штук.$(br2)Остальное делают машины Create: каждый товар называет следующий шаг. За первые хорошие изделия платят $(l)30$() солари.",
    'ja_jp': "相談役は、アラキスのストラビジウムとクレオソート、サルーサ・セクンドゥスのシガワイヤーの蔓の場所を知っています。$(br2)略奪者を追い払い、$(l)6$()個のブロックを採りましょう。蔓にはハサミが必要です。その後はギルドが$(l)16$()個ずつ売ってくれます。$(br2)残りはCreateの機械の仕事です。次の工程は各品の説明にあります。最初の上等な品を見せると$(l)30$()ソラリもらえます。",
    'ko_kr': "조언자는 아라키스의 스트라비듐과 크레오소트, 살루사 세쿤두스의 시가와이어 덩굴이 어디 있는지 압니다.$(br2)약탈자를 몰아내고 블록 $(l)6$()개를 캐세요. 덩굴에는 가위가 필요합니다. 그 뒤에는 길드가 $(l)16$()개씩 팝니다.$(br2)나머지는 Create 기계가 합니다. 물건마다 다음 단계가 적혀 있습니다. 처음 만든 좋은 물건을 보이면 $(l)30$()솔라리를 받습니다.",
    'zh_cn': "顾问知道厄拉科斯上哪里有斯特拉维金和石炭酸灌木，也知道萨鲁撒·塞康达斯上哪里有志贺藤。$(br2)赶走拾荒者，采下$(l)6$()个方块。割藤要用剪刀。之后公会每次卖给你$(l)16$()个。$(br2)其余交给Create机器：每件货物都写着下一步。首次交出上等成品可得$(l)30$()索拉里。",
}


def main():
    for lang, text in TEXT.items():
        path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'ressources.json')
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
    print('industry guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
