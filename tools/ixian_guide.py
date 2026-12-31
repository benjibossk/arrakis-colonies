#!/usr/bin/env python3
"""The page of the Ixian machines, last of the goods entry, in the eleven languages: python tools/ixian_guide.py
The numbers come from dune_ixian_engine.js; tools/test_ixian.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHOR = 'ixian'
TITLE = {
    'en_us': "Ixian machines",
    'fr_fr': "Les machines ixiennes",
    'de_de': "Ixianische Maschinen",
    'es_es': "Máquinas ixianas",
    'it_it': "Macchine ixiane",
    'pt_br': "Máquinas ixianas",
    'pl_pl': "Maszyny ixiańskie",
    'ru_ru': "Иксианские машины",
    'ja_jp': "イックスの機械",
    'ko_kr': "익스 기계",
    'zh_cn': "伊克斯机器",
}
TEXT = {
    'en_us': "An Ixian dealer, called through your counsel, sells six thinking machines in parts. Set a brass casing and feed it a shaft, a literjon and redstone in the right order. Its plate says which never comes first.$(br2)A running machine draws suspicion each war day. At $(l)6$(), an inspector is announced.$(br2)Cut it off and wall it in, declare it, or pay him, $(l)2$() times at most. Found, it is sealed $(l)3$() war days.",
    'fr_fr': "Un marchand ixien, appelé par votre conseiller, vend six machines pensantes en pièces. Posez un caisson de laiton, donnez-lui arbre, jarre et redstone dans le bon ordre. Sa plaque dit laquelle n'est jamais la première.$(br2)En marche, elle éveille les soupçons. À $(l)6$(), un inspecteur est annoncé.$(br2)Coupez-la et murez-la, déclarez-la, ou payez, $(l)2$() fois au plus. Trouvée : scellée $(l)3$() jours de guerre.",
    'de_de': "Ein ixianischer Händler, gerufen über deinen Berater, verkauft sechs denkende Maschinen in Teilen. Setze ein Messinggehäuse, gib Welle, Literjon und Redstone in der richtigen Folge. Das Schild nennt, was nie zuerst kommt.$(br2)Läuft sie, wächst der Verdacht. Bei $(l)6$() kommt ein Inspektor.$(br2)Abschalten und einmauern, melden oder zahlen, höchstens $(l)2$() Mal. Gefunden: $(l)3$() Kriegstage versiegelt.",
    'es_es': "Un comerciante ixiano, llamado por tu consejero, vende seis máquinas pensantes en piezas. Pon una carcasa de latón y dale eje, literjon y redstone en el orden correcto. Su placa dice cuál nunca va primero.$(br2)En marcha, despierta sospechas. Con $(l)6$(), se anuncia un inspector.$(br2)Apágala y tápiala, declárala o paga, $(l)2$() veces como mucho. Si la halla, queda sellada $(l)3$() días de guerra.",
    'it_it': "Un mercante ixiano, chiamato dal tuo consigliere, vende sei macchine pensanti a pezzi. Posa un involucro d'ottone e dagli albero, literjon e redstone nell'ordine giusto. La targa dice quale non è mai il primo.$(br2)Accesa, desta sospetti. A $(l)6$(), arriva un ispettore.$(br2)Spegnila e murala, dichiarala o paga, al massimo $(l)2$() volte. Se trovata, è sigillata per $(l)3$() giorni di guerra.",
    'pt_br': "Um mercador ixiano, chamado pelo seu conselheiro, vende seis máquinas pensantes em peças. Ponha uma carcaça de latão e dê a ela eixo, literjon e redstone na ordem certa. A placa diz qual nunca vem primeiro.$(br2)Ligada, ela atrai suspeitas. Com $(l)6$(), um inspetor é anunciado.$(br2)Desligue e emparede, declare ou pague, no máximo $(l)2$() vezes. Achada, fica lacrada por $(l)3$() dias de guerra.",
    'pl_pl': "Ixiański handlarz, wezwany przez doradcę, sprzedaje sześć myślących maszyn w częściach. Postaw mosiężną obudowę i podaj wał, literjon i redstone we właściwej kolejności. Tabliczka mówi, co nigdy nie jest pierwsze.$(br2)Działająca budzi podejrzenia. Przy $(l)6$() zapowiada się inspektor.$(br2)Odłącz ją i zamuruj, zgłoś albo zapłać, najwyżej $(l)2$() razy. Znaleziona: zapieczętowana na $(l)3$() dni wojny.",
    'ru_ru': "Иксианский торговец, вызванный через советника, продаёт шесть мыслящих машин по частям. Поставьте латунный корпус и дайте вал, литеръон и редстоун в верном порядке. Табличка скажет, что не бывает первым.$(br2)Работая, машина вызывает подозрения. При $(l)6$() объявят инспектора.$(br2)Отключите и замуруйте, заявите или заплатите, не более $(l)2$() раз. Найденную опечатают на $(l)3$() дня войны.",
    'ja_jp': "相談役を通じて呼べるイックスの商人が、六種の考える機械を部品で売ります。真鍮ケーシングを置き、シャフト、リッタージョン、レッドストーンを正しい順に入れましょう。銘板は最初に来ないものを教えます。$(br2)動く機械は疑いを招き、$(l)6$()で査察が告げられます。$(br2)止めて壁で隠すか、申告するか、賄賂を最大$(l)2$()回。見つかると戦争日$(l)3$()日間封印されます。",
    'ko_kr': "조언자를 통해 부르는 익스 상인이 생각하는 기계 여섯 종을 부품으로 팝니다. 황동 케이싱을 놓고 축, 리터존, 레드스톤을 올바른 순서로 넣으세요. 명판은 결코 처음이 아닌 것을 알려 줍니다.$(br2)작동 중인 기계는 의심을 사며, $(l)6$()이 되면 검사가 예고됩니다.$(br2)끄고 벽으로 가리거나, 신고하거나, 최대 $(l)2$()번 돈을 주세요. 발각되면 전쟁일 $(l)3$()일간 봉인됩니다.",
    'zh_cn': "通过顾问召来的伊克斯商人出售六种思维机器的零件。放下黄铜机壳，按正确顺序放入传动杆、升水壶和红石。铭牌会说明哪一样绝不在最前。$(br2)运转的机器每个战争日都会引起怀疑，达到$(l)6$()时会宣布检查。$(br2)可以关掉并砌墙藏好、申报，或行贿，最多$(l)2$()次。被发现则封存$(l)3$()个战争日。",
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
    print('ixian guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
