#!/usr/bin/env python3
"""The page of the trophy hall, after the pages about teams, in the eleven languages: python tools/trophyhall_guide.py
The numbers come from dune_trophyhall_engine.js (THR); tools/test_trophyhall.js compares them."""
import json, os

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                    'server', 'kubejs', 'assets', 'dune', 'patchouli_books', 'guide')
ANCHOR = 'trophies'
TEXT = {
    'en_us': "$(l)Trophy hall$()$(br2)Set a $(l)Trophy Hall Stand$() in your colony, under a roof: a keeper comes to it. Hang the trophies of beaten champions in item frames within $(l)12$() blocks.$(br2)Before leaving, the keeper gives one help to all the team standing there, for $(l)40$() minutes of play. The next choice comes $(l)20$() minutes later.",
    'fr_fr': "$(l)Salle des trophées$()$(br2)Posez l'$(l)estrade$() dans votre colonie, sous un toit : un gardien vient s'y tenir. Accrochez les trophées des champions vaincus dans des cadres, à moins de $(l)12$() blocs.$(br2)Avant de partir, le gardien donne une aide à toute l'équipe présente, pour $(l)40$() minutes de jeu. Choix suivant $(l)20$() minutes plus tard.",
    'de_de': "$(l)Trophäenhalle$()$(br2)Stell das $(l)Podest$() in deiner Kolonie unter ein Dach: Ein Hüter kommt dazu. Häng die Trophäen besiegter Champions in Rahmen, höchstens $(l)12$() Blöcke entfernt.$(br2)Vor dem Aufbruch gibt der Hüter dem ganzen anwesenden Team eine Hilfe für $(l)40$() Spielminuten. Die nächste Wahl folgt $(l)20$() Minuten später.",
    'es_es': "$(l)Sala de trofeos$()$(br2)Coloca el $(l)estrado$() en tu colonia, bajo techo: acude un guardián. Cuelga los trofeos de los campeones vencidos en marcos, a menos de $(l)12$() bloques.$(br2)Antes de partir, el guardián da una ayuda a todo el equipo presente, durante $(l)40$() minutos de juego. La siguiente elección llega $(l)20$() minutos después.",
    'it_it': "$(l)Sala dei trofei$()$(br2)Posa la $(l)pedana$() nella tua colonia, sotto un tetto: arriva un custode. Appendi i trofei dei campioni battuti in cornici, entro $(l)12$() blocchi.$(br2)Prima di partire, il custode dà un aiuto a tutta la squadra presente, per $(l)40$() minuti di gioco. La scelta successiva arriva $(l)20$() minuti dopo.",
    'pt_br': "$(l)Sala dos troféus$()$(br2)Coloque o $(l)estrado$() na sua colônia, sob um teto: um guardião aparece. Pendure os troféus dos campeões vencidos em molduras, a até $(l)12$() blocos.$(br2)Antes de partir, o guardião dá uma ajuda a toda a equipe presente, por $(l)40$() minutos de jogo. A próxima escolha vem $(l)20$() minutos depois.",
    'pl_pl': "$(l)Sala trofeów$()$(br2)Postaw $(l)podest$() w swojej kolonii, pod dachem: przyjdzie strażnik. Powieś trofea pokonanych czempionów w ramkach, do $(l)12$() bloków.$(br2)Przed wyprawą strażnik daje jedną pomoc całej obecnej drużynie, na $(l)40$() minut gry. Następny wybór po $(l)20$() minutach.",
    'ru_ru': "$(l)Зал трофеев$()$(br2)Поставьте $(l)помост$() в своей колонии под крышей: к нему придёт хранитель. Повесьте трофеи побеждённых чемпионов в рамки не дальше $(l)12$() блоков.$(br2)Перед походом хранитель даёт одну помощь всей команде рядом на $(l)40$() минут игры. Следующий выбор через $(l)20$() минут.",
    'ja_jp': "$(l)戦利品の間$()$(br2)コロニーの屋根の下に$(l)戦利品の間の壇$()を置くと、番人が来ます。倒した勇士の戦利品を$(l)12$()ブロック以内の額縁に飾りましょう。$(br2)出発前、番人はその場のチーム全員に助けを一つ、プレイ時間$(l)40$()分間与えます。次に選べるのは$(l)20$()分後です。",
    'ko_kr': "$(l)전리품 전당$()$(br2)콜로니의 지붕 아래에 $(l)전리품 전당의 단$()을 놓으면 관리인이 옵니다. 쓰러뜨린 용사의 전리품을 $(l)12$()블록 안의 액자에 거세요.$(br2)떠나기 전, 관리인은 그 자리의 팀 전원에게 도움 하나를 플레이 시간 $(l)40$()분 동안 줍니다. 다음 선택은 $(l)20$()분 뒤입니다.",
    'zh_cn': "$(l)战利品厅$()$(br2)把$(l)战利品厅的台座$()放在殖民地的屋顶下，看守人就会前来。把击败的勇士的战利品挂在$(l)12$()格内的物品展示框里。$(br2)出发前，看守人会给在场的全队一项助力，持续$(l)40$()分钟游戏时间。$(l)20$()分钟后才能再次选择。",
}


def main():
    for lang, text in TEXT.items():
        path = os.path.join(ROOT, lang, 'entries', 'equipe.json')
        with open(path, encoding='utf-8') as f:
            entry = json.load(f)
        entry['pages'] = [p for p in entry['pages'] if p.get('anchor') != ANCHOR]
        entry['pages'].append({'type': 'patchouli:text', 'anchor': ANCHOR, 'text': text})
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('trophy hall guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
