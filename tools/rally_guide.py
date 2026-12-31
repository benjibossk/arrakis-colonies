"""Writes the page of the great rally in the guide, in every language, at the end of the Fremen. Run again after a change.

The numbers come from dune_rally_engine.js (RLY); tools/test_rally.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
PAGES = {
    'rally': {
        'en_us': ("The great rally", "A village where your team stands at $(l)40$() can take one role: speak to its chief.$(br2)Spice gives goods but fewer soldiers. War gives soldiers and no goods. A green desert gives water, and the spice villages nearby give less. Other worlds have fields.$(br2)A role lasts $(l)3$() days at least. Steps at $(l)3$(), $(l)6$() and $(l)9$() villages bring more of everything."),
        'fr_fr': ("Le grand ralliement", "Un village où votre équipe compte $(l)40$() peut prendre un rôle : parlez à son chef.$(br2)L'épice donne des biens mais moins de soldats. La guerre, des soldats sans biens. Le désert vert, de l'eau, et l'épice proche baisse. Ailleurs, il y a les champs.$(br2)Un rôle dure au moins $(l)3$() jours. Les paliers de $(l)3$(), $(l)6$() et $(l)9$() villages augmentent tout."),
        'de_de': ("Der große Zusammenschluss", "Ein Dorf, in dem euer Team $(l)40$() zählt, übernimmt eine Aufgabe: sprecht mit dem Oberhaupt.$(br2)Spice bringt Waren, aber weniger Soldaten. Krieg bringt Soldaten, keine Waren. Grüne Wüste bringt Wasser, doch weniger Spice nahebei. Andere Welten haben Felder.$(br2)Eine Aufgabe gilt mindestens $(l)3$() Tage. Bei $(l)3$(), $(l)6$() und $(l)9$() Dörfern wächst alles."),
        'es_es': ("La gran alianza", "Una aldea donde vuestro equipo vale $(l)40$() puede tomar un papel: hablad con su jefe.$(br2)La especia da bienes, pero menos soldados. La guerra, soldados sin bienes. El desierto verde, agua, y la especia cercana baja. Otros mundos tienen campos.$(br2)Un papel dura al menos $(l)3$() días. Con $(l)3$(), $(l)6$() y $(l)9$() aldeas todo aumenta."),
        'it_it': ("La grande adunata", "Un villaggio dove la vostra squadra vale $(l)40$() può prendere un ruolo: parlate al capo.$(br2)La spezia dà beni ma meno soldati. La guerra, soldati senza beni. Il deserto verde, acqua, e la spezia vicina cala. Gli altri mondi hanno i campi.$(br2)Un ruolo dura almeno $(l)3$() giorni. Con $(l)3$(), $(l)6$() e $(l)9$() villaggi tutto aumenta."),
        'pt_br': ("A grande aliança", "Uma aldeia onde sua equipe vale $(l)40$() pode assumir um papel: fale com o chefe.$(br2)A especiaria dá bens, mas menos soldados. A guerra, soldados sem bens. O deserto verde, água, e a especiaria próxima cai. Outros mundos têm campos.$(br2)Um papel dura ao menos $(l)3$() dias. Com $(l)3$(), $(l)6$() e $(l)9$() aldeias tudo aumenta."),
        'pl_pl': ("Wielkie zjednoczenie", "Wioska, w której wasza drużyna ma $(l)40$(), może przyjąć rolę: porozmawiajcie z wodzem.$(br2)Przyprawa daje towary, ale mniej żołnierzy. Wojna daje żołnierzy bez towarów. Zielona pustynia daje wodę, lecz mniej przyprawy w okolicy. Inne światy mają pola.$(br2)Minimalny czas roli w dniach: $(l)3$(). Progi $(l)3$(), $(l)6$() i $(l)9$() wiosek zwiększają wszystko."),
        'ru_ru': ("Великое единение", "Селение, где у вашей команды $(l)40$(), может взять роль: поговорите с главой.$(br2)Пряность даёт припасы, но меньше солдат. Война даёт солдат без припасов. Зелёная пустыня даёт воду, но пряности рядом меньше. В других мирах есть поля.$(br2)Роль держится не меньше $(l)3$() дней. Ступени в $(l)3$(), $(l)6$() и $(l)9$() селений увеличивают всё."),
        'ja_jp': ("大いなる結集", "チームの信用が$(l)40$()に達した村は、役目を一つ引き受ける。村の長に話そう。$(br2)スパイスは品物をくれるが兵が減る。戦争は兵が増えるが品物はない。緑の砂漠は水をくれるが、近くのスパイスが減る。ほかの星には畑がある。$(br2)役目は少なくとも$(l)3$()日続く。$(l)3$()、$(l)6$()、$(l)9$()の村を結集するたび、すべてが増える。"),
        'ko_kr': ("대결집", "팀의 신뢰가 $(l)40$()에 이른 마을은 역할을 하나 맡습니다. 촌장과 이야기하세요.$(br2)스파이스는 물품을 주지만 병사가 줄어듭니다. 전쟁은 병사를 주고 물품은 없습니다. 푸른 사막은 물을 주지만 근처 스파이스가 줄어듭니다. 다른 행성에는 농지가 있습니다.$(br2)역할은 적어도 $(l)3$()일 이어집니다. 마을 $(l)3$(), $(l)6$(), $(l)9$()곳마다 모든 것이 늘어납니다."),
        'zh_cn': ("大集结", "队伍声望达到$(l)40$()的村庄可以承担一项职责：去找村长谈谈。$(br2)香料带来物资，但士兵更少。战争带来士兵，没有物资。绿色沙漠带来水，但附近的香料减少。其他星球有田地。$(br2)职责至少持续$(l)3$()天。集结$(l)3$()、$(l)6$()、$(l)9$()个村庄时，一切都会增加。"),
    },
}


def main():
    guide = os.path.join(ASSETS, 'patchouli_books', 'guide')
    for lang in sorted(PAGES['rally']):
        path = os.path.join(guide, lang, 'entries', 'fremen.json')
        with open(path, encoding='utf-8') as f:
            entry = json.load(f)
        entry['pages'] = [p for p in entry['pages'] if p.get('anchor') not in PAGES]
        for anchor, texts in PAGES.items():
            title, text = texts[lang]
            body = '$(l)' + title + '$()$(br2)' + text
            entry['pages'].append({'type': 'patchouli:text', 'anchor': anchor, 'text': body})
            size = len(body.replace('$(l)', '').replace('$()', '').replace('$(br2)', ''))
            if size > 410:
                print('long:', lang, anchor, size)
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('rally guide: %d languages' % len(PAGES['rally']))


if __name__ == '__main__':
    main()
