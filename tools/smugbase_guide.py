#!/usr/bin/env python3
"""The page of the Cold Hollow, last of the sands entry, in the eleven languages: python tools/smugbase_guide.py
The numbers come from dune_smugbase_engine.js; tools/test_smugbase.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHOR = 'smugbase'
TITLE = {
    'en_us': "The Cold Hollow",
    'fr_fr': "Le Creux Froid",
    'de_de': "Die Kalte Senke",
    'es_es': "La Hondonada Fría",
    'it_it': "La Conca Fredda",
    'pt_br': "A Grota Fria",
    'pl_pl': "Zimna Kotlina",
    'ru_ru': "Холодная Ложбина",
    'ja_jp': "冷たい窪地",
    'ko_kr': "차가운 골짜기",
    'zh_cn': "寒凹",
}
TEXT = {
    'en_us': "The smugglers hide a base in the rock of Arrakis. Once they trust you, at $(l)10$() standing, their boss at the Arrakis spaceport sells you the way for $(l)20$() solari.$(br2)In the office, the chief pays $(l)20$() solari for each smuggled crate you deliver, and a gift at $(l)3$(), $(l)8$() and $(l)15$() deliveries. His forged papers, $(l)40$() solari, turn one patrol away.",
    'fr_fr': "Les contrebandiers cachent une base dans la roche d'Arrakis. Dès $(l)10$() de réputation chez eux, leur chef au spatioport d'Arrakis vous vend le chemin pour $(l)20$() solaris.$(br2)Au bureau, le chef paie $(l)20$() solaris par caisse de contrebande livrée, et un cadeau à $(l)3$(), $(l)8$() et $(l)15$() livraisons. Ses faux papiers, $(l)40$() solaris, écartent une patrouille.",
    'de_de': "Die Schmuggler verstecken eine Basis im Fels von Arrakis. Ab $(l)10$() Ansehen bei ihnen verkauft dir ihr Anführer am Raumhafen von Arrakis den Weg für $(l)20$() Solari.$(br2)Im Büro zahlt der Anführer $(l)20$() Solari je gelieferter Schmuggelkiste und ein Geschenk bei $(l)3$(), $(l)8$() und $(l)15$() Lieferungen. Seine falschen Papiere, $(l)40$() Solari, wehren eine Patrouille ab.",
    'es_es': "Los contrabandistas esconden una base en la roca de Arrakis. Con $(l)10$() de reputación entre ellos, su jefe en el puerto espacial de Arrakis te vende el camino por $(l)20$() solaris.$(br2)En el despacho, el jefe paga $(l)20$() solaris por cada caja de contrabando entregada, y un regalo a las $(l)3$(), $(l)8$() y $(l)15$() entregas. Sus papeles falsos, $(l)40$() solaris, alejan a una patrulla.",
    'it_it': "I contrabbandieri nascondono una base nella roccia di Arrakis. Con $(l)10$() di reputazione presso di loro, il capo allo spazioporto di Arrakis ti vende la via per $(l)20$() solari.$(br2)Nell'ufficio, il capo paga $(l)20$() solari per ogni cassa di contrabbando consegnata, e un dono a $(l)3$(), $(l)8$() e $(l)15$() consegne. I suoi documenti falsi, $(l)40$() solari, allontanano una pattuglia.",
    'pt_br': "Os contrabandistas escondem uma base na rocha de Arrakis. Com $(l)10$() de reputação entre eles, o chefe no espaçoporto de Arrakis vende o caminho por $(l)20$() solaris.$(br2)No escritório, o chefe paga $(l)20$() solaris por caixa de contrabando entregue, e um presente com $(l)3$(), $(l)8$() e $(l)15$() entregas. Seus documentos falsos, $(l)40$() solaris, afastam uma patrulha.",
    'pl_pl': "Przemytnicy ukrywają bazę w skałach Arrakis. Od $(l)10$() reputacji u nich ich szef w porcie kosmicznym Arrakis sprzeda ci drogę za $(l)20$() solari.$(br2)W biurze szef płaci $(l)20$() solari za każdą dostarczoną skrzynię z przemytem, a dar daje po $(l)3$(), $(l)8$() i $(l)15$() dostawach. Jego fałszywe papiery, $(l)40$() solari, odprawią jeden patrol.",
    'ru_ru': "Контрабандисты прячут базу в скалах Арракиса. При репутации $(l)10$() у них главарь в космопорте Арракиса продаст вам путь за $(l)20$() соляри.$(br2)В конторе главарь платит $(l)20$() соляри за каждый доставленный ящик контрабанды и делает подарок после $(l)3$(), $(l)8$() и $(l)15$() доставок. Его поддельные бумаги, $(l)40$() соляри, отведут один патруль.",
    'ja_jp': "密輸人はアラキスの岩場に基地を隠している。彼らの評判が$(l)10$()になると、アラキスの宇宙港にいる頭が道を$(l)20$()ソラリで売ってくれる。$(br2)事務所の首領は、届けた密輸品の箱ひとつにつき$(l)20$()ソラリを払い、$(l)3$()回、$(l)8$()回、$(l)15$()回の配達で贈り物をくれる。偽造書類は$(l)40$()ソラリで、巡察隊を一度かわせる。",
    'ko_kr': "밀수꾼들은 아라키스의 바위 속에 기지를 숨겨 두었다. 그들에게서 평판 $(l)10$()을 얻으면 아라키스 우주항의 두목이 길을 $(l)20$() 솔라리에 판다.$(br2)사무실의 두목은 배달한 밀수 상자 하나마다 $(l)20$() 솔라리를 주고, 배달 $(l)3$()번, $(l)8$()번, $(l)15$()번에 선물을 준다. 위조 서류는 $(l)40$() 솔라리이며 순찰대를 한 번 따돌린다.",
    'zh_cn': "走私者在厄拉科斯的岩石中藏着一处基地。在他们那里声望达到$(l)10$()后，厄拉科斯太空港的头领会以$(l)20$()索拉里卖给你路线。$(br2)在办公室里，首领为每箱送达的走私货付$(l)20$()索拉里，并在第$(l)3$()、$(l)8$()和$(l)15$()次送达时送上礼物。他的伪造文书售$(l)40$()索拉里，可以打发一支巡逻队。",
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
    print('Cold Hollow guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
