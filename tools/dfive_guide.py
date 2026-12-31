#!/usr/bin/env python3
"""The page of the old memories and of the evening program, last of the quests entry, in the eleven languages:
python tools/dfive_guide.py. The numbers come from dune_d5x.js; tools/test_dfive.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHOR = 'memories'
TITLE = {
    'en_us': "Memories and evenings",
    'fr_fr': "Souvenirs et soirées",
    'de_de': "Erinnerungen und Abende",
    'es_es': "Recuerdos y veladas",
    'it_it': "Ricordi e serate",
    'pt_br': "Lembranças e noites",
    'pl_pl': "Wspomnienia i wieczory",
    'ru_ru': "Воспоминания и вечера",
    'ja_jp': "記憶と今夜の予定",
    'ko_kr': "기억과 저녁 일정",
    'zh_cn': "记忆与今晚安排",
}
TEXT = {
    'en_us': "Once one of you has drunk the Water of Life, the $(l)5$() memories of the long road join the missions of your counsel. The way you take in one changes a step of the next.$(br2)Short of time? Ask your counsel for the evening program: $(l)30$(), $(l)60$() or $(l)90$() minutes. It lists missions that should fit. Travel is not counted.",
    'fr_fr': "Dès que l'un de vous a bu l'Eau de Vie, les $(l)5$() souvenirs de la longue route rejoignent les missions de votre conseiller. La voie prise dans l'un change une étape du suivant.$(br2)Peu de temps ? Demandez-lui le programme de la soirée : $(l)30$(), $(l)60$() ou $(l)90$() minutes. Il liste des missions qui devraient tenir, voyages non comptés.",
    'de_de': "Hat jemand von euch das Wasser des Lebens getrunken, kommen die $(l)5$() Erinnerungen des langen Weges zu den Missionen eures Beraters. Der Weg in der einen ändert einen Schritt der nächsten.$(br2)Wenig Zeit? Fragt ihn nach dem Abendprogramm: $(l)30$(), $(l)60$() oder $(l)90$() Minuten. Es nennt passende Missionen, Reisen nicht mitgezählt.",
    'es_es': "Cuando uno de vosotros ha bebido el Agua de Vida, los $(l)5$() recuerdos del largo camino se unen a las misiones de vuestro consejero. La vía elegida en uno cambia un paso del siguiente.$(br2)¿Poco tiempo? Pedidle el programa de la noche: $(l)30$(), $(l)60$() o $(l)90$() minutos. Da misiones que deberían caber, sin contar los viajes.",
    'it_it': "Quando uno di voi ha bevuto l'Acqua della Vita, i $(l)5$() ricordi della lunga strada si uniscono alle missioni del vostro consigliere. La via presa in uno cambia un passo del successivo.$(br2)Poco tempo? Chiedetegli il programma della serata: $(l)30$(), $(l)60$() o $(l)90$() minuti. Elenca missioni che dovrebbero starci, viaggi esclusi.",
    'pt_br': "Quando um de vocês tiver bebido a Água da Vida, as $(l)5$() lembranças do longo caminho se juntam às missões do seu conselheiro. A via escolhida em uma muda um passo da seguinte.$(br2)Pouco tempo? Peça a ele o programa da noite: $(l)30$(), $(l)60$() ou $(l)90$() minutos. Ele lista missões que devem caber, sem contar as viagens.",
    'pl_pl': "Gdy ktoś z was wypije Wodę Życia, $(l)5$() wspomnień długiej drogi dołącza do misji waszego doradcy. Droga wybrana w jednym zmienia krok następnego.$(br2)Mało czasu? Poproście go o program wieczoru: $(l)30$(), $(l)60$() lub $(l)90$() minut. Poda misje, które powinny się zmieścić, bez czasu podróży.",
    'ru_ru': "Когда кто-то из вас выпьет Воду Жизни, $(l)5$() воспоминаний долгого пути появятся среди заданий советника. Путь, выбранный в одном, меняет шаг следующего.$(br2)Мало времени? Спросите у него программу вечера: $(l)30$(), $(l)60$() или $(l)90$() минут. Он назовёт задания, которые должны уместиться, без учёта перелётов.",
    'ja_jp': "仲間の誰かが命の水を飲むと、長い旅路の$(l)5$()つの記憶が相談役の任務に加わる。一つの記憶で選んだ道は、次の記憶の一場面を変える。$(br2)時間が少ない時は、相談役に今夜の予定を頼もう。$(l)30$()分、$(l)60$()分、$(l)90$()分から選ぶと、収まりそうな任務が並ぶ。移動時間は含まない。",
    'ko_kr': "일행 중 누군가 생명의 물을 마시면 긴 여정의 기억 $(l)5$()개가 조언자의 임무에 더해집니다. 한 기억에서 고른 길은 다음 기억의 한 단계를 바꿉니다.$(br2)시간이 부족한가요? 조언자에게 저녁 일정을 부탁하세요. $(l)30$()분, $(l)60$()분, $(l)90$()분 안에 끝낼 만한 임무를 알려 줍니다. 이동 시간은 빠집니다.",
    'zh_cn': "你们中有人喝过生命之水后，长路的$(l)5$()段记忆会加入顾问的任务。在一段记忆中选的路，会改变下一段的一个步骤。$(br2)时间不多？向顾问要今晚安排：$(l)30$()、$(l)60$()或$(l)90$()分钟。他会列出应能完成的任务，不计旅途时间。",
}


def main():
    for lang, text in TEXT.items():
        path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'quetes.json')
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
    print('dfive guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
