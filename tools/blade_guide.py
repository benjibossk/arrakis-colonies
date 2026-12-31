#!/usr/bin/env python3
"""The two pages of the ladder of blades, after the House ranks, in the eleven languages: python tools/blade_guide.py
The numbers come from dune_blade_engine.js, the six guards from the language files; tools/test_blade.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHORS = ('blade', 'blade_guards')
ORDER = ('roof', 'heel', 'slow', 'cut', 'still', 'measure')
TEXT = {
    'en_us': "Six masters teach the blade, each in one place: Caladan, Giedi Prime, a sietch of Arrakis, Wallach IX, Kaitain, Salusa Secundus.$(br2)Greet a master, watch a bout, then fight, blade in hand and shield off. $(l)12$() steps and $(l)3$() tournaments make a $(l)Swordmaster$(), who trains squads. Each first win pays $(l)40$() to $(l)80$() solari, a tournament $(l)150$().",
    'fr_fr': "Six maîtres enseignent la lame, chacun chez lui : Caladan, Giedi Prime, un sietch d'Arrakis, Wallach IX, Kaitain, Salusa Secundus.$(br2)Saluez un maître, observez un combat, puis battez-vous, lame en main et bouclier éteint. $(l)12$() échelons et $(l)3$() tournois font un $(l)maître d'armes$(), qui forme des escouades. Première victoire : $(l)40$() à $(l)80$() solari ; tournoi : $(l)150$().",
    'de_de': "Sechs Meister lehren die Klinge, jeder an seinem Ort: Caladan, Giedi Prime, ein Sietch auf Arrakis, Wallach IX, Kaitain, Salusa Secundus.$(br2)Grüße einen Meister, sieh einem Kampf zu, dann kämpfe, Klinge in der Hand, Schild aus. $(l)12$() Stufen und $(l)3$() Turniere machen den $(l)Schwertmeister$(), der Trupps schult. Erster Sieg: $(l)40$() bis $(l)80$() Solari, Turnier: $(l)150$().",
    'es_es': "Seis maestros enseñan la hoja, cada uno en su lugar: Caladan, Giedi Prime, un sietch de Arrakis, Wallach IX, Kaitain, Salusa Secundus.$(br2)Saluda a un maestro, observa un combate y lucha, hoja en mano y escudo apagado. $(l)12$() peldaños y $(l)3$() torneos hacen un $(l)Maestro de Armas$(), que forma escuadras. Primera victoria: $(l)40$() a $(l)80$() solari; torneo: $(l)150$().",
    'it_it': "Sei maestri insegnano la lama, ognuno nel suo luogo: Caladan, Giedi Prime, un sietch di Arrakis, Wallach IX, Kaitain, Salusa Secundus.$(br2)Saluta un maestro, osserva un incontro, poi combatti, lama in mano e scudo spento. $(l)12$() gradini e $(l)3$() tornei fanno un $(l)Maestro di Spada$(), che addestra squadre. Prima vittoria: da $(l)40$() a $(l)80$() solari; torneo: $(l)150$().",
    'pt_br': "Seis mestres ensinam a lâmina, cada um em seu lugar: Caladan, Giedi Prime, um sietch de Arrakis, Wallach IX, Kaitain, Salusa Secundus.$(br2)Saúde um mestre, assista a um combate e lute, lâmina na mão e escudo desligado. $(l)12$() degraus e $(l)3$() torneios fazem um $(l)Mestre Espadachim$(), que treina esquadrões. Primeira vitória: $(l)40$() a $(l)80$() solari; torneio: $(l)150$().",
    'pl_pl': "Sześciu mistrzów uczy ostrza, każdy u siebie: Kaladan, Giedi Prime, sicz na Arrakis, Wallach IX, Kaitain, Salusa Secundus.$(br2)Pozdrów mistrza, obejrzyj walkę, potem walcz z ostrzem w dłoni i wyłączoną tarczą. $(l)12$() stopni i $(l)3$() turnieje dają rangę $(l)Mistrza Miecza$(), który szkoli oddziały. Pierwsza wygrana: $(l)40$() do $(l)80$() solari, turniej: $(l)150$().",
    'ru_ru': "Шесть мастеров учат клинку, каждый у себя: Каладан, Гиеди Прайм, сиетч Арракиса, Валлах IX, Кайтэйн, Салуса Секундус.$(br2)Поприветствуйте мастера, посмотрите бой, затем сражайтесь с клинком в руке и без щита. $(l)12$() ступеней и $(l)3$() турнира дают звание $(l)мастера клинка$(), он учит отряды. Первая победа: от $(l)40$() до $(l)80$() солари, турнир: $(l)150$().",
    'ja_jp': "六人の師がそれぞれの地で刃を教えます。カラダン、ジェディ・プライム、アラキスのシーチ、ウォラック第九惑星、カイテイン、サルーサ・セカンダス。$(br2)師に挨拶し、試合を見てから、刃を手に、シールドを切って戦います。$(l)12$()段と$(l)3$()大会で$(l)剣匠$()となり、分隊を鍛えられます。初勝利は$(l)40$()から$(l)80$()ソラリ、大会は$(l)150$()。",
    'ko_kr': "여섯 스승이 저마다의 땅에서 칼을 가르칩니다. 칼라단, 지에디 프라임, 아라키스의 시에치, 월락 IX, 카이테인, 살루사 세쿤두스.$(br2)스승에게 인사하고 대련을 본 뒤, 칼을 들고 방어막을 끄고 싸우세요. $(l)12$()단과 $(l)3$()개 대회를 이기면 $(l)검술 대가$()가 되어 분대를 훈련합니다. 첫 승리는 $(l)40$()~$(l)80$() 솔라리, 대회는 $(l)150$().",
    'zh_cn': "六位大师各在一地传授剑术：卡拉丹、杰第主星、厄拉科斯的穴地、瓦拉赫九号、凯坦、萨鲁撒·塞康达斯。$(br2)先向大师致意，观看比试，然后手持刀剑、关闭护盾上场。$(l)12$()级与$(l)3$()场大赛可成为$(l)剑术大师$()，能训练小队。首胜得$(l)40$()至$(l)80$()索拉里，大赛$(l)150$()。",
}


def main():
    for lang, text in TEXT.items():
        path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'serment.json')
        with open(path, encoding='utf-8') as f:
            entry = json.load(f)
        with open(os.path.join(ASSETS, 'lang', lang + '.json'), encoding='utf-8') as f:
            words = json.load(f)
        guards = ''.join('$(li)' + words['dune.blade.guard.' + g] for g in ORDER)
        entry['pages'] = [p for p in entry['pages'] if p.get('anchor') not in ANCHORS]
        for anchor, body in zip(ANCHORS, ('$(l)' + words['dune.blade.title'] + '$()$(br2)' + text, guards)):
            entry['pages'].append({'type': 'patchouli:text', 'anchor': anchor, 'text': body})
            if len(body.replace('$(l)', '').replace('$()', '').replace('$(br2)', '').replace('$(li)', '')) > 400:
                print('long:', lang, anchor, len(body))
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('blade guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
