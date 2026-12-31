#!/usr/bin/env python3
"""The two pages of the small requests and of the titles, after the pages about teams, in the eleven languages: python tools/titles_guide.py
The numbers come from dune_errands_engine.js (ERR) and dune_titles_engine.js (TTL); tools/test_errands.js compares them."""
import json, os

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                    'server', 'kubejs', 'assets', 'dune', 'patchouli_books', 'guide')
ANCHORS = ('requests', 'titles')
TEXT = {
    'en_us': ["$(l)Small requests$()$(br2)An $(l)orange mark$() over an inhabitant means they need something: an object, a person to find, an escort, a word to carry. Click, listen, accept or refuse.$(br2)You may hold $(l)3$() at once. They never expire. They pay up to $(l)40 solari$() a day.",
              "$(l)Titles$()$(br2)Requests, missions, duels, worms ridden and sieges held earn you $(l)titles$(). They give no bonus, but the others read yours next to your name, and some inhabitants greet you by it.$(br2)Choose one at the $(l)Guild agent$() of a spaceport or at your $(l)counsellor$()."],
    'fr_fr': ["$(l)Petites demandes$()$(br2)Une $(l)marque orange$() au-dessus d'un habitant : il a besoin de quelque chose. Un objet, une personne à retrouver, une escorte, un mot à porter. Cliquez, écoutez, acceptez ou refusez.$(br2)Vous pouvez en garder $(l)3$() à la fois. Elles n'expirent jamais. Elles rapportent jusqu'à $(l)40 solari$() par jour.",
              "$(l)Titres$()$(br2)Demandes, missions, duels, vers chevauchés et sièges tenus vous valent des $(l)titres$(). Ils ne donnent aucun bonus, mais les autres lisent le vôtre à côté de votre nom, et certains habitants vous saluent ainsi.$(br2)Choisissez-en un auprès de l'$(l)agent de la Guilde$() d'un astroport ou de votre $(l)conseiller$()."],
    'de_de': ["$(l)Kleine Bitten$()$(br2)Ein $(l)orangefarbenes Zeichen$() über einem Bewohner heißt: Er braucht etwas. Einen Gegenstand, eine vermisste Person, Geleit, eine Nachricht. Klicke, höre zu, nimm an oder lehne ab.$(br2)Du kannst $(l)3$() zugleich haben. Sie verfallen nie. Sie bringen bis zu $(l)40 Solari$() am Tag.",
              "$(l)Titel$()$(br2)Bitten, Missionen, Duelle, Wurmritte und gehaltene Belagerungen bringen dir $(l)Titel$(). Sie geben keinen Vorteil, aber die anderen lesen deinen neben deinem Namen, und manche Bewohner grüßen dich damit.$(br2)Wähle einen beim $(l)Gildenagenten$() eines Raumhafens oder bei deinem $(l)Berater$()."],
    'es_es': ["$(l)Pequeñas peticiones$()$(br2)Una $(l)marca naranja$() sobre un habitante indica que necesita algo: un objeto, una persona perdida, una escolta, un recado. Haz clic, escucha, acepta o rechaza.$(br2)Puedes tener $(l)3$() a la vez. Nunca caducan. Dan hasta $(l)40 solari$() al día.",
              "$(l)Títulos$()$(br2)Peticiones, misiones, duelos, gusanos montados y asedios resistidos te dan $(l)títulos$(). No dan ventaja, pero los demás leen el tuyo junto a tu nombre y algunos habitantes te saludan con él.$(br2)Elige uno con el $(l)agente de la Cofradía$() de un astropuerto o con tu $(l)consejero$()."],
    'it_it': ["$(l)Piccole richieste$()$(br2)Un $(l)segno arancione$() sopra un abitante indica che ha bisogno di qualcosa: un oggetto, una persona da ritrovare, una scorta, un messaggio. Clicca, ascolta, accetta o rifiuta.$(br2)Puoi averne $(l)3$() insieme. Non scadono mai. Rendono fino a $(l)40 solari$() al giorno.",
              "$(l)Titoli$()$(br2)Richieste, missioni, duelli, vermi cavalcati e assedi respinti ti danno dei $(l)titoli$(). Non danno vantaggi, ma gli altri leggono il tuo accanto al nome e alcuni abitanti ti salutano così.$(br2)Scegline uno dall'$(l)agente della Gilda$() di uno spazioporto o dal tuo $(l)consigliere$()."],
    'ja_jp': ["$(l)小さな頼みごと$()$(br2)住民の頭上の$(l)オレンジの印$()は、困りごとの合図です。品物、人探し、護衛、伝言など。クリックして話を聞き、引き受けるか断るかを選びます。$(br2)同時に$(l)3$()件まで。期限はありません。報酬は1日$(l)40ソラリ$()までです。",
              "$(l)称号$()$(br2)頼みごと、任務、決闘、砂虫乗り、籠城の成功で$(l)称号$()を得ます。能力は上がりませんが、名前の横に表示され、住民がその名で挨拶することもあります。$(br2)宇宙港の$(l)ギルドの代理人$()か、$(l)相談役$()のところで選びます。"],
    'ko_kr': ["$(l)작은 부탁$()$(br2)주민 위의 $(l)주황색 표시$()는 도움이 필요하다는 뜻입니다. 물건, 사람 찾기, 호위, 전갈 등입니다. 클릭해 이야기를 듣고 수락하거나 거절하세요.$(br2)한 번에 $(l)3$()개까지 맡을 수 있고 기한은 없습니다. 하루 최대 $(l)40 솔라리$()를 받습니다.",
              "$(l)칭호$()$(br2)부탁, 임무, 결투, 모래벌레 타기, 공성 방어로 $(l)칭호$()를 얻습니다. 능력 보너스는 없지만 이름 옆에 표시되고, 일부 주민은 그 칭호로 인사합니다.$(br2)우주항의 $(l)조합 대리인$()이나 $(l)조언자$()에게서 고르세요."],
    'pl_pl': ["$(l)Drobne prośby$()$(br2)$(l)Pomarańczowy znak$() nad mieszkańcem oznacza, że czegoś potrzebuje: przedmiotu, odnalezienia kogoś, eskorty, przekazania słowa. Kliknij, wysłuchaj, przyjmij albo odmów.$(br2)Możesz mieć $(l)3$() naraz. Nigdy nie wygasają. Dają do $(l)40 solari$() dziennie.",
              "$(l)Tytuły$()$(br2)Prośby, misje, pojedynki, jazda na czerwiach i odparte oblężenia dają ci $(l)tytuły$(). Nie dają premii, ale inni widzą twój obok imienia, a niektórzy mieszkańcy tak cię witają.$(br2)Wybierz tytuł u $(l)agenta Gildii$() w porcie kosmicznym albo u swojego $(l)doradcy$()."],
    'pt_br': ["$(l)Pequenos pedidos$()$(br2)Uma $(l)marca laranja$() sobre um habitante indica que ele precisa de algo: um objeto, uma pessoa perdida, uma escolta, um recado. Clique, ouça, aceite ou recuse.$(br2)Você pode ter $(l)3$() ao mesmo tempo. Eles nunca expiram. Rendem até $(l)40 solari$() por dia.",
              "$(l)Títulos$()$(br2)Pedidos, missões, duelos, vermes montados e cercos resistidos rendem $(l)títulos$(). Não dão bônus, mas os outros leem o seu ao lado do nome, e alguns habitantes saúdam você assim.$(br2)Escolha um com o $(l)agente da Guilda$() de um espaçoporto ou com seu $(l)conselheiro$()."],
    'ru_ru': ["$(l)Мелкие просьбы$()$(br2)$(l)Оранжевый знак$() над жителем значит, что ему что-то нужно: предмет, пропавший человек, охрана, передать весть. Нажмите, выслушайте, согласитесь или откажитесь.$(br2)Можно держать $(l)3$() сразу. Срока у них нет. Они приносят до $(l)40 солари$() в день.",
              "$(l)Титулы$()$(br2)Просьбы, задания, дуэли, езда на червях и отбитые осады приносят $(l)титулы$(). Бонусов нет, но другие видят ваш титул рядом с именем, а некоторые жители так вас приветствуют.$(br2)Выберите титул у $(l)агента Гильдии$() в космопорте или у своего $(l)советника$()."],
    'zh_cn': ["$(l)小请求$()$(br2)居民头顶的$(l)橙色标记$()表示他需要帮助：一件物品、寻人、护送或传话。点击并聆听，然后接受或拒绝。$(br2)最多同时持有$(l)3$()个，永不过期。每天最多赚取$(l)40 索拉里$()。",
              "$(l)称号$()$(br2)完成请求、任务、决斗、骑乘沙虫和守住围城可获得$(l)称号$()。称号没有加成，但会显示在你的名字旁，有些居民也会以此称呼你。$(br2)可在太空港的$(l)宇航公会代理人$()或你的$(l)顾问$()处选择。"],
}

def main():
    for lang, pages in TEXT.items():
        assert len(pages) == len(ANCHORS), lang
        path = os.path.join(ROOT, lang, 'entries', 'equipe.json')
        with open(path, encoding='utf-8') as f:
            entry = json.load(f)
        # the pages of this file are the last ones: written again, never twice
        entry['pages'] = [p for p in entry['pages'] if p.get('anchor') not in ANCHORS]
        for anchor, text in zip(ANCHORS, pages):
            entry['pages'].append({'type': 'patchouli:text', 'anchor': anchor, 'text': text})
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('titles guide: %d languages, 2 pages' % len(TEXT))

if __name__ == '__main__':
    main()
