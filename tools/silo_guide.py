#!/usr/bin/env python3
"""The page of the spice silo, last of the spice entry, in the eleven languages: python tools/silo_guide.py
The numbers come from SiloRules.java; tools/test_silo.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHOR = 'silo'
ROOM = '$(l)300$(), $(l)600$(), $(l)1200$(), $(l)2000$(), $(l)3000$()'
TITLE = {
    'en_us': 'The spice silo', 'fr_fr': 'Le silo à épice', 'de_de': 'Das Spice-Silo', 'es_es': 'El silo de especia',
    'it_it': 'Il silo di spezia', 'pt_br': 'O silo de especiaria', 'pl_pl': 'Silos na przyprawę', 'ru_ru': 'Силос для пряности',
    'ja_jp': 'スパイスサイロ', 'ko_kr': '스파이스 저장고', 'zh_cn': '香料筒仓',
}
TEXT = {
    'en_us': 'A hut that keeps the spice of the colony. Craft it from $(l)7$() planks, a build tool and a block of spice, place it with the build tool, then let your builder work.$(br2)Room by level: {room}.$(br2)Open the hut to bring or take spice. Whoever opens the huts may bring some; only those who run the colony may take it.',
    'fr_fr': "Une hutte qui garde l'épice de la colonie. Fabriquez-la avec $(l)7$() planches, un outil de construction et un bloc d'épice, posez-la avec l'outil, puis laissez faire votre ouvrier.$(br2)Contenance par niveau : {room}.$(br2)Ouvrez la hutte pour déposer ou retirer. Qui ouvre les huttes peut déposer ; seuls les dirigeants retirent.",
    'de_de': 'Eine Hütte für das Spice der Kolonie. Stelle sie aus $(l)7$() Brettern, einem Bauwerkzeug und einem Spice-Block her, setze sie mit dem Werkzeug und lass deinen Baumeister arbeiten.$(br2)Platz je Stufe: {room}.$(br2)Öffne die Hütte zum Einlagern oder Entnehmen. Wer Hütten öffnen darf, lagert ein; nur die Leitung entnimmt.',
    'es_es': 'Una cabaña que guarda la especia de la colonia. Fabrícala con $(l)7$() tablones, una herramienta de construcción y un bloque de especia, colócala con la herramienta y deja trabajar a tu constructor.$(br2)Capacidad por nivel: {room}.$(br2)Abre la cabaña para depositar o retirar. Solo quien dirige la colonia retira.',
    'it_it': "Una capanna che conserva la spezia della colonia. Creala con $(l)7$() assi, uno strumento da costruzione e un blocco di spezia, piazzala con lo strumento e lascia lavorare il costruttore.$(br2)Capienza per livello: {room}.$(br2)Apri la capanna per depositare o prelevare. Solo chi dirige la colonia preleva.",
    'pt_br': 'Uma cabana que guarda a especiaria da colônia. Fabrique-a com $(l)7$() tábuas, uma ferramenta de construção e um bloco de especiaria, coloque-a com a ferramenta e deixe seu construtor trabalhar.$(br2)Capacidade por nível: {room}.$(br2)Abra a cabana para depositar ou retirar. Só quem dirige a colônia retira.',
    'pl_pl': 'Chata, która przechowuje przyprawę kolonii. Zrób ją z $(l)7$() desek, narzędzia budowy i bloku przyprawy, postaw ją narzędziem i zostaw pracę budowniczemu.$(br2)Pojemność według poziomu: {room}.$(br2)Otwórz chatę, aby złożyć lub zabrać przyprawę. Zabierać może tylko kierownictwo kolonii.',
    'ru_ru': 'Хижина, где хранится пряность колонии. Сделайте её из $(l)7$() досок, строительного инструмента и блока пряности, поставьте инструментом и доверьте работу строителю.$(br2)Вместимость по уровням: {room}.$(br2)Откройте хижину, чтобы сдать или забрать пряность. Забирает только руководство колонии.',
    'ja_jp': 'コロニーのスパイスを保管する小屋。板材$(l)7$()個、建築ツール、スパイスブロックで作り、建築ツールで置いたら、あとは建築士に任せる。$(br2)レベルごとの容量：{room}。$(br2)小屋を開いて預け入れや引き出しをする。引き出せるのはコロニーを管理する者だけ。',
    'ko_kr': '식민지의 스파이스를 보관하는 오두막. 판자 $(l)7$()개, 건축 도구, 스파이스 블록으로 만들고, 건축 도구로 놓은 뒤 건축가에게 맡긴다.$(br2)레벨별 용량: {room}.$(br2)오두막을 열어 맡기거나 꺼낸다. 꺼내는 일은 식민지를 관리하는 사람만 할 수 있다.',
    'zh_cn': '保管殖民地香料的小屋。用$(l)7$()块木板、建筑工具和一块香料块制作，用建筑工具放置，再交给建筑工。$(br2)各级容量：{room}。$(br2)打开小屋即可存取香料。只有管理殖民地的人才能取出。',
}


def main():
    for lang, text in TEXT.items():
        path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'epice.json')
        with open(path, encoding='utf-8') as f:
            entry = json.load(f)
        body = '$(l)' + TITLE[lang] + '$()$(br2)' + text.replace('{room}', ROOM)
        entry['pages'] = [p for p in entry['pages'] if p.get('anchor') != ANCHOR]
        entry['pages'].append({'type': 'patchouli:text', 'anchor': ANCHOR, 'text': body})
        size = len(body.replace('$(l)', '').replace('$()', '').replace('$(br2)', ''))
        if size > 410:
            print('long:', lang, size)
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('silo guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
