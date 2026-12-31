#!/usr/bin/env python3
"""The page of the House ranks, after the pages about the oath, in the eleven languages: python tools/ranks_guide.py
The numbers come from dune_ranks_engine.js (RNK_GUARD); tools/test_ranks.js compares them."""
import json, os

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                    'server', 'kubejs', 'assets', 'dune', 'patchouli_books', 'guide')
ANCHOR = 'ranks'
TEXT = {
    'en_us': "$(l)Ranks of your House$()$(br2)Your House gives you a rank for your standing and your victories: enemy camps broken, battles won for it, sieges held.$(br2)Each rank opens a service, once a day: a guard of $(l)2$() to $(l)4$() men for $(l)5$() minutes, a spy report on enemy camps, then a war order. Ask your counsellor for your rank. The Bene Gesserit follow their own path.",
    'fr_fr': "$(l)Les rangs de votre Maison$()$(br2)Votre Maison vous donne un rang selon votre réputation et vos victoires : camps ennemis détruits, batailles gagnées pour elle, sièges tenus.$(br2)Chaque rang ouvre un service, une fois par jour : une garde de $(l)2$() à $(l)4$() hommes pendant $(l)5$() minutes, un rapport d'espions, puis un ordre de guerre. Demandez à votre conseiller. Le Bene Gesserit suit sa propre voie.",
    'de_de': "$(l)Ränge deines Hauses$()$(br2)Dein Haus gibt dir einen Rang nach Ansehen und Siegen: zerstörte Feindlager, für das Haus gewonnene Schlachten, gehaltene Belagerungen.$(br2)Jeder Rang öffnet einen Dienst, einmal am Tag: eine Garde von $(l)2$() bis $(l)4$() Mann für $(l)5$() Minuten, einen Spähbericht, dann einen Kriegsbefehl. Frag deinen Berater. Die Bene Gesserit gehen ihren eigenen Weg.",
    'es_es': "$(l)Rangos de tu Casa$()$(br2)Tu Casa te da un rango según tu reputación y tus victorias: campamentos enemigos destruidos, batallas ganadas por ella, asedios resistidos.$(br2)Cada rango abre un servicio, una vez al día: una guardia de $(l)2$() a $(l)4$() hombres durante $(l)5$() minutos, un informe de espías y una orden de guerra. Pregunta a tu consejero. Las Bene Gesserit siguen su propio camino.",
    'it_it': "$(l)Gradi della tua Casa$()$(br2)La tua Casa ti dà un grado secondo reputazione e vittorie: accampamenti nemici distrutti, battaglie vinte per lei, assedi respinti.$(br2)Ogni grado apre un servizio, una volta al giorno: una guardia da $(l)2$() a $(l)4$() uomini per $(l)5$() minuti, un rapporto di spie, poi un ordine di guerra. Chiedi al tuo consigliere. Le Bene Gesserit seguono la loro via.",
    'pt_br': "$(l)Patentes da sua Casa$()$(br2)Sua Casa lhe dá uma patente pela reputação e pelas vitórias: acampamentos inimigos destruídos, batalhas vencidas por ela, cercos resistidos.$(br2)Cada patente abre um serviço, uma vez por dia: uma guarda de $(l)2$() a $(l)4$() homens por $(l)5$() minutos, um relatório de espiões e uma ordem de guerra. Pergunte ao seu conselheiro. As Bene Gesserit seguem seu próprio caminho.",
    'pl_pl': "$(l)Rangi twojego Rodu$()$(br2)Ród daje ci rangę za reputację i zwycięstwa: rozbite obozy wroga, bitwy wygrane dla niego, odparte oblężenia.$(br2)Każda ranga otwiera jedną usługę, raz dziennie: straż od $(l)2$() do $(l)4$() ludzi na $(l)5$() minut, raport szpiegów, potem rozkaz wojenny. Zapytaj doradcę. Bene Gesserit idą własną drogą.",
    'ru_ru': "$(l)Звания вашего Дома$()$(br2)Дом даёт звание за репутацию и победы: разгромленные лагеря врага, выигранные для него битвы, выдержанные осады.$(br2)Каждое звание открывает одну услугу раз в день: стража от $(l)2$() до $(l)4$() бойцов на $(l)5$() минут, донесение шпионов, затем военный приказ. Спросите советника. У Бене Гессерит свой путь.",
    'ja_jp': "$(l)家の階級$()$(br2)家は評価と勝利に応じて階級を授けます。敵の野営地の破壊、家のために勝った戦い、守り抜いた攻囲が勝利です。$(br2)階級ごとに一日一度の務めが開きます。$(l)2$()～$(l)4$()人の護衛を$(l)5$()分間、密偵の報告、そして戦の命令。階級は相談役に尋ねましょう。ベネ・ゲセリットには独自の道があります。",
    'ko_kr': "$(l)가문의 계급$()$(br2)가문은 평판과 승리에 따라 계급을 줍니다. 적 야영지 격파, 가문을 위해 이긴 전투, 지켜 낸 공성이 승리입니다.$(br2)계급마다 하루 한 번 쓰는 권한이 열립니다. $(l)2$()~$(l)4$()명의 호위대 $(l)5$()분, 첩자의 보고, 그리고 전쟁 명령. 계급은 조언자에게 물어보세요. 베네 게세리트는 자신만의 길을 갑니다.",
    'zh_cn': "$(l)家族军衔$()$(br2)家族按声望和胜利授予军衔：摧毁敌营、为家族赢得战斗、守住围攻，都算胜利。$(br2)每级军衔开放一项职权，每天一次：$(l)2$()到$(l)4$()名卫兵护卫$(l)5$()分钟、密探报告，然后是战争命令。向你的顾问询问军衔。贝尼·杰瑟里特另有自己的道路。",
}


def main():
    for lang, text in TEXT.items():
        path = os.path.join(ROOT, lang, 'entries', 'serment.json')
        with open(path, encoding='utf-8') as f:
            entry = json.load(f)
        entry['pages'] = [p for p in entry['pages'] if p.get('anchor') != ANCHOR]
        entry['pages'].append({'type': 'patchouli:text', 'anchor': ANCHOR, 'text': text})
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('ranks guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
