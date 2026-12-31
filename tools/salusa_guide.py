#!/usr/bin/env python3
"""The page of the trial of Salusa, last of the oath entry, in the eleven languages: python tools/salusa_guide.py
The numbers come from dune_salusa_engine.js; tools/test_salusa.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHOR = 'salusa'
TITLE = {'en_us': 'The trial of Salusa Secundus',
         'fr_fr': "L'épreuve de Salusa Secundus",
         'de_de': 'Die Prüfung von Salusa Secundus',
         'es_es': 'La prueba de Salusa Secundus',
         'it_it': 'La prova di Salusa Secundus',
         'pt_br': 'A provação de Salusa Secundus',
         'pl_pl': 'Próba Salusa Secundus',
         'ru_ru': 'Испытание Салусы Секундус',
         'ja_jp': 'サルーサ・セクンドゥスの試練',
         'ko_kr': '살루사 세쿤두스의 시련',
         'zh_cn': '萨鲁撒·塞康达斯试炼'}
TEXT = {
    'en_us': "The gate stands in the old Corrino prison, on Salusa Secundus. A convict there sells the way. Come alone or with friends, up to $(l)8$(): no shield, no gun, no food.$(br2)Walk $(l)6$() legs, choosing a road each time, then face a guardian. Whoever falls wakes at the gate with all his things.$(br2)A win pays $(l)40$() solari, and $(l)60$() more for each new guardian, with a part of a sealed uniform.",
    'fr_fr': "La porte est dans la vieille prison Corrino, sur Salusa Secundus. Un forçat y vend le chemin. Venez seul ou entre amis, $(l)8$() au plus : ni bouclier, ni arme à feu, ni nourriture.$(br2)Passez $(l)6$() étapes, une route à choisir à chaque fois, puis un gardien. Qui tombe se réveille à la porte avec ses affaires.$(br2)Gain : $(l)40$() solaris, plus $(l)60$() par nouveau gardien, et une pièce d'uniforme.",
    'de_de': "Das Tor steht im alten Corrino-Gefängnis auf Salusa Secundus. Ein Sträfling verkauft den Weg. Komm allein oder mit Freunden, höchstens $(l)8$(): kein Schild, keine Schusswaffe, kein Essen.$(br2)Geh $(l)6$() Etappen, wähle jedes Mal den Weg, dann wartet ein Wächter. Wer fällt, erwacht mit allem am Tor.$(br2)Lohn: $(l)40$() Solari, dazu $(l)60$() je neuem Wächter und ein Uniformteil.",
    'es_es': "La puerta está en la vieja prisión Corrino, en Salusa Secundus. Un convicto vende el camino. Ve solo o con amigos, $(l)8$() como mucho: sin escudo, arma de fuego ni comida.$(br2)Recorre $(l)6$() etapas, eligiendo ruta cada vez, y luego un guardián. Quien cae despierta en la puerta con todo.$(br2)Ganas $(l)40$() solaris, $(l)60$() más por cada guardián nuevo y una pieza de uniforme.",
    'it_it': "La porta è nella vecchia prigione Corrino, su Salusa Secundus. Un forzato vende la strada. Vieni da solo o con amici, al massimo $(l)8$(): niente scudo, armi da fuoco o cibo.$(br2)Percorri $(l)6$() tappe, scegliendo ogni volta la via, poi un guardiano. Chi cade si risveglia alla porta con tutto.$(br2)Vinci $(l)40$() solari, altri $(l)60$() per ogni nuovo guardiano e un pezzo di uniforme.",
    'pt_br': "O portão fica na velha prisão Corrino, em Salusa Secundus. Um condenado vende o caminho. Vá só ou com amigos, no máximo $(l)8$(): sem escudo, arma de fogo ou comida.$(br2)Percorra $(l)6$() etapas, escolhendo a rota a cada vez, e depois um guardião. Quem cai acorda no portão com tudo.$(br2)Você ganha $(l)40$() solaris, mais $(l)60$() por guardião novo e uma peça de uniforme.",
    'pl_pl': "Brama stoi w starym więzieniu Corrino na Salusa Secundus. Skazaniec sprzedaje drogę. Idź sam lub z przyjaciółmi, najwyżej $(l)8$(): bez tarczy, broni palnej i jedzenia.$(br2)Przejdź $(l)6$() etapów, za każdym razem wybierając drogę, potem czeka strażnik. Kto padnie, budzi się przy bramie ze wszystkim.$(br2)Nagroda: $(l)40$() solari, $(l)60$() więcej za nowego strażnika i część munduru.",
    'ru_ru': "Врата стоят в старой тюрьме Коррино на Салусе Секундус. Каторжник продаёт дорогу. Идите в одиночку или с друзьями, не больше $(l)8$(): без щита, стрелкового оружия и еды.$(br2)Пройдите $(l)6$() этапов, каждый раз выбирая путь, затем ждёт страж. Павший очнётся у врат со всеми вещами.$(br2)Награда: $(l)40$() солари, ещё $(l)60$() за нового стража и часть формы.",
    'ja_jp': "門はサルーサ・セクンドゥスの古いコリノ監獄にある。道は囚人が売ってくれる。一人でも仲間とでもよい（最大$(l)8$()人）。シールド、銃、食料は持ち込めない。$(br2)毎回道を選んで$(l)6$()区間を進み、最後に番人と戦う。倒れた者は持ち物ごと門で目覚める。$(br2)報酬は$(l)40$()ソラリ。初めての番人ならさらに$(l)60$()と制服の一部。",
    'ko_kr': "문은 살루사 세쿤두스의 옛 코리노 감옥에 있다. 죄수가 길을 판다. 혼자 또는 친구와 최대 $(l)8$()명까지. 방어막, 총, 음식은 안 된다.$(br2)매번 길을 골라 $(l)6$()구간을 지나면 수호자가 기다린다. 쓰러지면 소지품을 모두 지닌 채 문에서 깨어난다.$(br2)보상은 $(l)40$() 솔라리, 새 수호자마다 $(l)60$() 추가와 제복 한 부분.",
    'zh_cn': "大门在萨鲁撒·塞康达斯的旧科瑞诺监狱里。那里的囚犯出售去路。可独行或与朋友同行，最多$(l)8$()人：不得带护盾、枪械和食物。$(br2)走完$(l)6$()段路，每次自选方向，最后面对守卫者。倒下的人带着全部物品在门口醒来。$(br2)获胜得$(l)40$()索拉里，每个新守卫者再加$(l)60$()和一件制服部件。",
}


def main():
    for lang, text in TEXT.items():
        path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'serment.json')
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
    print('salusa guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
