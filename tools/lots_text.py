#!/usr/bin/env python3
# Texts of the register of the lots (server_scripts/dune_lots.js), written into the eleven language files.
#   python -X utf8 tools/lots_text.py      safe to run again
# One key a line: the key without "dune.", then the eleven texts in the order of LANGS, separated by '|'.
# CLOSED: what a player reads at the door of a lot that is not open; no word of an operator nor of a command.
import json, re
from pathlib import Path

LANGS = ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']
T = r'''
lots.news.smugglers|Rumour of the markets: the smugglers have something new for those who pay. Go and see them.|Rumeur des marchés : les contrebandiers ont du nouveau pour qui sait payer. Allez les voir.|Gerücht vom Markt: Die Schmuggler haben etwas Neues für zahlende Kunden. Besucht sie.|Rumor de los mercados: los contrabandistas tienen algo nuevo para quien pague. Id a verlos.|Voce dei mercati: i contrabbandieri hanno qualcosa di nuovo per chi paga. Andate a trovarli.|Rumor dos mercados: os contrabandistas têm algo novo para quem paga. Vão vê-los.|Plotka z targów: przemytnicy mają coś nowego dla tych, którzy płacą. Odwiedźcie ich.|Слух с рынков: у контрабандистов появилось кое-что новое для тех, кто платит. Загляните к ним.|市場の噂:密輸業者が、金を払う者に新しい品を用意した。会いに行こう。|시장의 소문: 밀수꾼들이 돈을 낼 사람을 위해 새 물건을 들여왔다. 찾아가 보자.|市场传闻:走私者为肯付钱的人备下了新东西。去见见他们吧。
lots.news.war|The war changes: the officers speak of new orders. Ask at the front.|La guerre change : les officiers parlent de nouveaux ordres. Renseignez-vous au front.|Der Krieg wandelt sich: Die Offiziere sprechen von neuen Befehlen. Fragt an der Front nach.|La guerra cambia: los oficiales hablan de nuevas órdenes. Preguntad en el frente.|La guerra cambia: gli ufficiali parlano di nuovi ordini. Chiedete al fronte.|A guerra muda: os oficiais falam de novas ordens. Perguntem na frente de batalha.|Wojna się zmienia: oficerowie mówią o nowych rozkazach. Zapytajcie na froncie.|Война меняется: офицеры говорят о новых приказах. Расспросите на фронте.|戦況が変わった。士官たちが新しい命令の話をしている。前線で尋ねよう。|전쟁이 달라지고 있다. 장교들이 새로운 명령을 이야기한다. 전선에서 물어보자.|战局有变:军官们在谈论新的命令。去前线打听吧。
lots.news.house|Word goes round the great Houses: your name is spoken there now. Your House has something for you.|On parle de vous dans les Grandes Maisons. La vôtre a quelque chose à vous confier.|In den Hohen Häusern fällt euer Name. Euer Haus hat etwas für euch.|En las Grandes Casas ya se habla de vosotros. La vuestra tiene algo que confiaros.|Nelle Grandi Case si parla di voi. La vostra ha qualcosa da affidarvi.|Nas Grandes Casas já se fala de vocês. A de vocês tem algo a lhes confiar.|W Wielkich Rodach mówi się o was. Wasz ród ma coś dla was.|В Великих Домах заговорили о вас. У вашего Дома есть для вас дело.|大公家の間であなたたちの名がささやかれている。あなたの公家が何かを託したいようだ。|대가문들 사이에서 당신들의 이름이 오르내린다. 당신의 가문이 맡길 일이 있다.|各大家族都在谈论你们。你们的家族有事相托。
lots.news.colony|Your colony has grown: its people can take on new work.|Votre colonie a grandi : ses habitants peuvent se charger de nouveaux travaux.|Eure Kolonie ist gewachsen: Ihre Leute können neue Arbeiten übernehmen.|Vuestra colonia ha crecido: su gente puede encargarse de nuevos trabajos.|La vostra colonia è cresciuta: la sua gente può svolgere nuovi lavori.|A colônia de vocês cresceu: seu povo pode assumir novos trabalhos.|Wasza kolonia urosła: jej mieszkańcy mogą podjąć się nowych prac.|Ваша колония выросла: её жители могут взяться за новую работу.|コロニーが大きくなった。住民は新しい仕事を引き受けられる。|식민지가 성장했다. 주민들이 새로운 일을 맡을 수 있다.|你们的殖民地壮大了:居民可以承担新的工作。
lots.news.desert|The sietches talk: something new is told in the desert. Listen to the Fremen.|On parle dans les sietchs : le désert a une nouvelle histoire. Écoutez les Fremen.|In den Sietches wird geredet: Die Wüste hat eine neue Geschichte. Hört den Fremen zu.|Se habla en los sietches: el desierto tiene una nueva historia. Escuchad a los Fremen.|Nei sietch si parla: il deserto ha una nuova storia. Ascoltate i Fremen.|Fala-se nos sietches: o deserto tem uma nova história. Ouçam os Fremen.|W sietchach krążą wieści: pustynia ma nową opowieść. Posłuchajcie Fremenów.|В сиетчах говорят: у пустыни новая история. Послушайте фрименов.|シーチで噂が流れている。砂漠に新しい話が生まれた。フレメンの声に耳を傾けよう。|시에치에 이야기가 돈다. 사막에 새로운 소식이 있다. 프레멘의 말을 들어 보자.|穴地里流传着消息:沙漠有了新的故事。听听弗雷曼人怎么说。
lots.news.space|The pilots of the spaceport speak of other worlds: there is something new to do out there.|Les pilotes du spatioport parlent d'autres mondes : il y a du nouveau à faire là-bas.|Die Piloten am Raumhafen erzählen von anderen Welten: Dort gibt es Neues zu tun.|Los pilotos del puerto espacial hablan de otros mundos: allí hay algo nuevo que hacer.|I piloti dello spazioporto parlano di altri mondi: laggiù c'è qualcosa di nuovo da fare.|Os pilotos do porto espacial falam de outros mundos: há algo novo a fazer por lá.|Piloci z kosmoportu mówią o innych światach: jest tam coś nowego do zrobienia.|Пилоты космопорта говорят о других мирах: там появилось новое дело.|宇宙港の操縦士たちが別の世界の話をしている。そこには新しい仕事がある。|우주항 조종사들이 다른 세계를 이야기한다. 그곳에 새로운 할 일이 있다.|太空港的飞行员在谈论别的世界:那里有新的事可做。
'''
CLOSED = 'Nothing to do on that side for now.|Rien à faire de ce côté pour l\'instant.|Hier gibt es im Moment nichts zu tun.|Por ahora no hay nada que hacer aquí.|Per ora qui non c\'è niente da fare.|Por enquanto não há nada a fazer aqui.|Na razie nie ma tu nic do zrobienia.|Пока здесь нечего делать.|今はここですることはない。|지금은 여기서 할 일이 없다.|目前这里没有事可做。'
DOORS = ['salusa.no.closed', 'ind.no.closed', 'gdi.no.closed', 'gue.closed', 'd5x.closed', 'd5x.eve.closed',
         'cl.no.closed', 'sf.no.closed', 'rl.no.closed', 'brg.no.closed']


def rows():
    for line in T.strip('\n').split('\n') + [k + '|' + CLOSED for k in DOORS]:
        key, *texts = line.split('|')
        assert len(texts) == len(LANGS), '%s: %d texts' % (key, len(texts))
        yield 'dune.' + key, texts


def main():
    folder = Path(__file__).resolve().parent.parent / 'server/kubejs/assets/dune/lang'
    table = list(rows())
    for n, lang in enumerate(LANGS):
        path = folder / (lang + '.json')
        text = path.read_bytes().decode('utf-8')
        eol = '\r\n' if '\r\n' in text else '\n'
        for key, texts in table:
            line = '%s: %s' % (json.dumps(key), json.dumps(texts[n], ensure_ascii=False))
            old = re.compile(r'%s\s*:\s*"(?:[^"\\]|\\.)*"' % re.escape(json.dumps(key)))
            if old.search(text):
                text = old.sub(lambda m: line, text, count=1)
            else:
                body = text.rstrip().rstrip('}').rstrip()
                text = body + ',' + eol + '  ' + line + eol + '}' + eol
        json.loads(text)
        path.write_bytes(text.encode('utf-8'))
    print('%d keys in %d languages' % (len(table), len(LANGS)))


if __name__ == '__main__':
    main()
