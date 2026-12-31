#!/usr/bin/env python3
"""The page of the lost sietch, last of the Fremen entry, in the eleven languages: python tools/lostsietch_guide.py
The numbers come from dune_lostsietch_engine.js; tools/test_lostsietch.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHOR = 'lostsietch'
TITLE = {'en_us': 'The lost sietch', 'fr_fr': 'Le sietch perdu', 'de_de': 'Der verlorene Sietch', 'es_es': 'El sietch perdido',
         'it_it': 'Il sietch perduto', 'pt_br': 'O sietch perdido', 'pl_pl': 'Zaginiona sicz', 'ru_ru': 'Затерянный сиетч',
         'ja_jp': '失われたシーチ', 'ko_kr': '잃어버린 시에치', 'zh_cn': '失落的穴地'}
TEXT = {
    'en_us': "On Arrakis, your counsellor knows of silent sietches under the sand, a new one each time. Leave with your friends, up to $(l)8$().$(br2)Click the $(l)4$() lit candles: each trace rules out one answer. In the council hall, say what emptied the place, in $(l)2$() tries. Smugglers may still live there. A fate named for the first time pays $(l)60$() solari, then $(l)20$().",
    'fr_fr': "Sur Arrakis, votre conseiller connaît des sietchs muets sous le sable, un nouveau à chaque fois. Partez avec vos amis, $(l)8$() au plus.$(br2)Cliquez les $(l)4$() bougies allumées : chaque trace écarte une réponse. Dans la salle du conseil, dites ce qui a vidé le lieu, en $(l)2$() essais. Des contrebandiers y vivent peut-être. Un sort trouvé la première fois paie $(l)60$() solaris, puis $(l)20$().",
    'de_de': "Auf Arrakis kennt dein Berater stumme Sietche unter dem Sand, jedes Mal einen neuen. Brich mit Freunden auf, höchstens $(l)8$().$(br2)Klicke die $(l)4$() brennenden Kerzen an: Jede Spur schließt eine Antwort aus. Sage in der Ratshalle, was den Ort geleert hat, in $(l)2$() Versuchen. Vielleicht leben dort Schmuggler. Ein erstmals erkanntes Schicksal zahlt $(l)60$() Solari, dann $(l)20$().",
    'es_es': "En Arrakis, tu consejero conoce sietches mudos bajo la arena, uno nuevo cada vez. Sal con tus amigos, $(l)8$() como máximo.$(br2)Haz clic en las $(l)4$() velas encendidas: cada huella descarta una respuesta. En la sala del consejo, di qué vació el lugar, en $(l)2$() intentos. Quizá vivan contrabandistas. Un destino hallado por primera vez paga $(l)60$() solari, luego $(l)20$().",
    'it_it': "Su Arrakis il tuo consigliere conosce sietch muti sotto la sabbia, ogni volta uno nuovo. Parti con gli amici, al massimo $(l)8$().$(br2)Clicca le $(l)4$() candele accese: ogni traccia esclude una risposta. Nella sala del consiglio di' che cosa ha svuotato il luogo, in $(l)2$() tentativi. Forse ci vivono contrabbandieri. Un destino trovato la prima volta paga $(l)60$() solari, poi $(l)20$().",
    'pt_br': "Em Arrakis, seu conselheiro conhece sietches mudos sob a areia, um novo a cada vez. Parta com seus amigos, no máximo $(l)8$().$(br2)Clique nas $(l)4$() velas acesas: cada vestígio descarta uma resposta. Na sala do conselho, diga o que esvaziou o lugar, em $(l)2$() tentativas. Talvez haja contrabandistas. Um destino achado pela primeira vez paga $(l)60$() solari, depois $(l)20$().",
    'pl_pl': "Na Arrakis twój doradca zna milczące sicze pod piaskiem, za każdym razem nową. Rusz z przyjaciółmi, najwyżej $(l)8$() osób.$(br2)Kliknij $(l)4$() zapalone świece: każdy ślad wyklucza jedną odpowiedź. W sali rady powiedz, co opróżniło to miejsce, w $(l)2$() próbach. Mogą tam mieszkać przemytnicy. Los odgadnięty pierwszy raz daje $(l)60$() solari, potem $(l)20$().",
    'ru_ru': "На Арракисе ваш советник знает безмолвные сиетчи под песком, каждый раз новый. Идите с друзьями, не больше $(l)8$().$(br2)Нажмите на $(l)4$() зажжённые свечи: каждый след исключает один ответ. В зале совета скажите, что опустошило это место, за $(l)2$() попытки. Там могут жить контрабандисты. Судьба, найденная впервые, даёт $(l)60$() соляри, затем $(l)20$().",
    'ja_jp': "アラキスでは、相談役が砂の下の沈黙したシーチを知っています。場所は毎回変わります。仲間と、最大$(l)8$()人で出発します。$(br2)灯った$(l)4$()本のろうそくをクリックすると、痕跡が答えを一つずつ消します。評議の間で、何がここを空にしたのかを$(l)2$()回以内に答えます。密輸業者がいることもあります。初めて当てた運命は$(l)60$()ソラリ、次からは$(l)20$()ソラリです。",
    'ko_kr': "아라키스에서 고문은 모래 아래 침묵한 시에치를 알고 있습니다. 매번 새로운 곳입니다. 친구들과 최대 $(l)8$()명이 떠나세요.$(br2)켜진 촛불 $(l)4$()개를 클릭하면 흔적마다 답 하나가 지워집니다. 평의회 방에서 무엇이 이곳을 비웠는지 $(l)2$()번 안에 말하세요. 밀수꾼이 살 수도 있습니다. 처음 밝힌 운명은 $(l)60$() 솔라리, 그다음은 $(l)20$() 솔라리입니다.",
    'zh_cn': "在厄拉科斯，你的顾问知道沙下沉寂的穴地，每次都是新的一处。与朋友同行，最多$(l)8$()人。$(br2)点击$(l)4$()支点燃的蜡烛：每条痕迹排除一个答案。在议事厅说出这里为何空无一人，共有$(l)2$()次机会。走私者可能还住在里面。首次查明一种命运得$(l)60$()索拉里，之后得$(l)20$()。",
}


def main():
    for lang, text in TEXT.items():
        path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'fremen.json')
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
    print('lost sietch guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
