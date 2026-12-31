#!/usr/bin/env python3
# Texts of the war table (server_scripts/dune_warmap.js and the screen of dune_ui), written into the eleven language files.
#   python -X utf8 tools/warmap_text.py      safe to run again
# One key a line: the key without "dune.map.", then the eleven texts in the order of LANGS, separated by '|'.
import json
from pathlib import Path

LANGS = ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']
T = r'''
title|War table|Table de guerre|Kriegstisch|Mesa de guerra|Tavolo di guerra|Mesa de guerra|Stół wojenny|Карта войны|戦況図|전쟁 지도|战争沙盘
table|The map of the war is laid out on the table.|La carte de la guerre est dépliée sur la table.|Die Kriegskarte liegt auf dem Tisch ausgebreitet.|El mapa de la guerra está extendido sobre la mesa.|La mappa della guerra è distesa sul tavolo.|O mapa da guerra está aberto sobre a mesa.|Mapa wojny leży rozłożona na stole.|На столе разложена карта войны.|机の上に戦況図が広げられている。|탁자 위에 전쟁 지도가 펼쳐져 있다.|战局地图已在桌上铺开。
button|Look at the war table|Regarder la table de guerre|Den Kriegstisch ansehen|Mirar la mesa de guerra|Guarda il tavolo di guerra|Olhar a mesa de guerra|Spójrz na stół wojenny|Взглянуть на карту войны|戦況図を見る|전쟁 지도 보기|查看战争沙盘
far|The war table is with the chief of your side. Come closer to them.|La table de guerre est auprès du chef de votre camp. Approchez-vous.|Der Kriegstisch steht beim Anführer deiner Seite. Tritt näher.|La mesa de guerra está junto al jefe de tu bando. Acércate.|Il tavolo di guerra è accanto al capo della tua fazione. Avvicinati.|A mesa de guerra fica com o chefe do seu lado. Chegue mais perto.|Stół wojenny stoi u wodza twojej strony. Podejdź bliżej.|Карта войны у вождя вашей стороны. Подойдите ближе.|戦況図は自陣の長のもとにある。近くへ。|전쟁 지도는 당신 편의 수장 곁에 있다. 가까이 가라.|战争沙盘在你方首领处。请走近些。
day|Day %1$s|Jour %1$s|Tag %1$s|Día %1$s|Giorno %1$s|Dia %1$s|Dzień %1$s|День %1$s|%1$s日目|%1$s일째|第%1$s天
news|News|Nouvelles|Lage|Noticias|Notizie|Notícias|Wieści|Вести|戦況|소식|战报
land.arrakeen|Arrakeen|Arrakeen|Arrakeen|Arrakeen|Arrakeen|Arrakeen|Arrakeen|Арракин|アラキーン|아라킨|阿拉肯
land.carthag|Carthag|Carthag|Carthag|Carthag|Carthag|Carthag|Carthag|Карфаг|カルタゴ|카르타그|迦太格
land.imperial_basin|Imperial Basin|Bassin impérial|Imperiales Becken|Cuenca Imperial|Bacino Imperiale|Bacia Imperial|Basen Imperialny|Имперская впадина|帝国盆地|제국 분지|帝国盆地
land.funeral_plain|Funeral Plain|Plaine funèbre|Totenebene|Llanura Funeral|Piana Funebre|Planície Funerária|Równina Pogrzebowa|Погребальная равнина|葬送平原|장례 평원|葬礼平原
land.habbanya|Habbanya Erg|Erg d'Habbanya|Habbanya-Erg|Erg de Habbanya|Erg di Habbanya|Erg Habbanya|Erg Habbanja|Эрг Хаббанья|ハバニヤ砂丘|하바니아 사구|哈班亚沙海
land.sietch_tabr|Sietch Tabr|Sietch Tabr|Sietch Tabr|Sietch Tabr|Sietch Tabr|Sietch Tabr|Sicz Tabr|Сиетч Табр|シーチ・タブル|시에치 타브르|塔布西奇
land.southern_ergs|Southern Ergs|Ergs du sud|Südliche Ergs|Ergs del sur|Erg del sud|Ergs do sul|Południowe ergi|Южные эрги|南の大砂丘|남부 대사구|南方沙海
land.polar_cap|Polar Cap|Calotte polaire|Polkappe|Casquete polar|Calotta polare|Calota polar|Czapa polarna|Полярная шапка|極冠|극관|极地冰冠
since|Held since day %1$s|Depuis le jour %1$s|Gehalten seit Tag %1$s|En su poder desde el día %1$s|Tenuta dal giorno %1$s|Mantida desde o dia %1$s|W tych rękach od dnia %1$s|Удерживается со дня %1$s|%1$s日目から支配|%1$s일째부터 점령|自第%1$s天起占据
since_start|Held since the war began|Depuis le début de la guerre|Gehalten seit Kriegsbeginn|En su poder desde el inicio de la guerra|Tenuta dall'inizio della guerra|Mantida desde o começo da guerra|W tych rękach od początku wojny|Удерживается с начала войны|開戦時から支配|개전부터 점령|开战以来一直占据
yield|Spice measures a day: %1$s|Mesures d'épice par jour : %1$s|Gewürzmaße pro Tag: %1$s|Medidas de especia al día: %1$s|Misure di spezia al giorno: %1$s|Medidas de especiaria por dia: %1$s|Miary przyprawy na dzień: %1$s|Мер пряности в день: %1$s|スパイス産出量（1日）：%1$s|하루 스파이스 생산량: %1$s|每日香料产量：%1$s
men|Garrison companies: %1$s|Compagnies en garnison : %1$s|Kompanien in Garnison: %1$s|Compañías de guarnición: %1$s|Compagnie di presidio: %1$s|Companhias na guarnição: %1$s|Kompanie w garnizonie: %1$s|Рот в гарнизоне: %1$s|駐屯中隊：%1$s|주둔 중대: %1$s|驻军连数：%1$s
taken|Taken today. Lost by: %1$s|Conquête du jour. Perdant : %1$s|Heute erobert. Verloren von: %1$s|Tomada hoy. La pierde: %1$s|Presa oggi. Persa da: %1$s|Tomada hoje. Perdida por: %1$s|Zdobyta dziś. Utracona przez: %1$s|Захвачена сегодня. Потеряла сторона: %1$s|本日陥落。失った側：%1$s|오늘 점령됨. 잃은 쪽: %1$s|今日易主。失守方：%1$s
held|Held today. Thrown back: %1$s|Défense réussie aujourd'hui. Repoussé : %1$s|Heute gehalten. Zurückgeschlagen: %1$s|Defendida hoy. Rechazado: %1$s|Difesa oggi. Respinto: %1$s|Defendida hoje. Repelido: %1$s|Obroniona dziś. Odparto: %1$s|Сегодня отстояли. Отбито нападение: %1$s|本日防衛。撃退した相手：%1$s|오늘 방어 성공. 격퇴: %1$s|今日守住。击退：%1$s
was.gain|Gained since your last visit.|Votre camp a gagné cette terre depuis votre dernière visite.|Seit deinem letzten Besuch gewonnen.|Ganada desde tu última visita.|Conquistata dalla tua ultima visita.|Conquistada desde sua última visita.|Zdobyta od twojej ostatniej wizyty.|Занята после вашего прошлого визита.|前回の訪問後に獲得。|지난 방문 이후 획득.|自你上次查看后夺得。
was.loss|Lost since your last visit.|Votre camp a perdu cette terre depuis votre dernière visite.|Seit deinem letzten Besuch verloren.|Perdida desde tu última visita.|Perduta dalla tua ultima visita.|Perdida desde sua última visita.|Utracona od twojej ostatniej wizyty.|Потеряна после вашего прошлого визита.|前回の訪問後に喪失。|지난 방문 이후 상실.|自你上次查看后失守。
was.other|Changed hands since your last visit. Before: %1$s|A changé de mains depuis votre dernière visite. Avant : %1$s|Seit deinem letzten Besuch den Besitzer gewechselt. Vorher: %1$s|Cambió de manos desde tu última visita. Antes: %1$s|Ha cambiato mano dalla tua ultima visita. Prima: %1$s|Mudou de mãos desde sua última visita. Antes: %1$s|Zmieniła właściciela od twojej ostatniej wizyty. Wcześniej: %1$s|Сменила хозяина после вашего визита. Прежде: %1$s|前回の訪問後に支配者が交代。以前：%1$s|지난 방문 이후 주인이 바뀜. 이전: %1$s|自你上次查看后易主。原主：%1$s
change.gain|Gained: %1$s (from: %2$s)|Terre gagnée : %1$s (prise à : %2$s)|Gewonnen: %1$s (vorher: %2$s)|Ganada: %1$s (antes: %2$s)|Conquistata: %1$s (prima: %2$s)|Conquistada: %1$s (antes: %2$s)|Zdobyta: %1$s (wcześniej: %2$s)|Взята: %1$s (прежде: %2$s)|獲得：%1$s（以前：%2$s）|획득: %1$s (이전: %2$s)|夺得：%1$s（原主：%2$s）
change.loss|Lost: %1$s (now: %3$s)|Terre perdue : %1$s (tenue par : %3$s)|Verloren: %1$s (jetzt: %3$s)|Perdida: %1$s (ahora: %3$s)|Perduta: %1$s (ora: %3$s)|Perdida: %1$s (agora: %3$s)|Utracona: %1$s (teraz: %3$s)|Потеряна: %1$s (теперь: %3$s)|喪失：%1$s（現在：%3$s）|상실: %1$s (현재: %3$s)|失守：%1$s（现主：%3$s）
change.other|Changed hands: %1$s, %2$s → %3$s|Changement : %1$s, %2$s → %3$s|Wechsel: %1$s, %2$s → %3$s|Cambio: %1$s, %2$s → %3$s|Passaggio: %1$s, %2$s → %3$s|Mudança: %1$s, %2$s → %3$s|Zmiana: %1$s, %2$s → %3$s|Смена: %1$s, %2$s → %3$s|交代：%1$s、%2$s → %3$s|교체: %1$s, %2$s → %3$s|易主：%1$s，%2$s → %3$s
front|Front: %1$s attacks %2$s, held by %3$s. Days left: %4$s.|Front : %1$s attaque %2$s, terre tenue par %3$s. Jours restants : %4$s.|Front: %1$s greift %2$s an, gehalten von %3$s. Verbleibende Tage: %4$s.|Frente: %1$s ataca %2$s, en manos de %3$s. Días restantes: %4$s.|Fronte: %1$s attacca %2$s, in mano a %3$s. Giorni rimasti: %4$s.|Frente: %1$s ataca %2$s, mantida por %3$s. Dias restantes: %4$s.|Front: %1$s atakuje: %2$s, broni: %3$s. Pozostało dni: %4$s.|Фронт: %1$s атакует: %2$s, защищает: %3$s. Осталось дней: %4$s.|戦線：%1$sが%2$sを攻撃（守り手：%3$s）。残り%4$s日。|전선: %1$s이(가) %2$s 공격 (수비: %3$s). 남은 날: %4$s.|战线：%1$s进攻%2$s（守方：%3$s）。剩余天数：%4$s。
front_line|Attack: %1$s. Defence: %2$s.|Attaque : %1$s. Défense : %2$s.|Angriff: %1$s. Verteidigung: %2$s.|Ataque: %1$s. Defensa: %2$s.|Attacco: %1$s. Difesa: %2$s.|Ataque: %1$s. Defesa: %2$s.|Atak: %1$s. Obrona: %2$s.|Нападают: %1$s. Защищают: %2$s.|攻撃：%1$s。防衛：%2$s。|공격: %1$s. 수비: %2$s.|进攻方：%1$s。防守方：%2$s。
days_left|Days left: %1$s|Jours restants : %1$s|Verbleibende Tage: %1$s|Días restantes: %1$s|Giorni rimasti: %1$s|Dias restantes: %1$s|Pozostało dni: %1$s|Осталось дней: %1$s|残り日数：%1$s|남은 날: %1$s|剩余天数：%1$s
battle|The battle is being fought now.|La bataille est engagée.|Die Schlacht tobt.|La batalla está en curso.|La battaglia è in corso.|A batalha está em curso.|Bitwa właśnie trwa.|Сражение уже идёт.|今、戦闘が行われている。|지금 전투가 벌어지고 있다.|战斗正在进行。
act.front|See the operation|Voir l'opération|Operation ansehen|Ver la operación|Vedi l'operazione|Ver a operação|Zobacz operację|К операции|作戦を見る|작전 보기|查看行动
act.lands_mine|Your operation|Votre opération|Deine Operation|Tu operación|La tua operazione|Sua operação|Twoja operacja|Ваша операция|自分の作戦|나의 작전|你的行动
act.lands_open|Plan an operation|Préparer une opération|Operation planen|Preparar operación|Prepara un'operazione|Planejar operação|Zaplanuj operację|Задумать операцию|作戦を立てる|작전 계획|筹划行动
act.order|Your order: strike this land. Target: %1$s|Votre ordre : frapper cette terre. Cible : %1$s|Dein Befehl: dieses Gebiet angreifen. Ziel: %1$s|Tu orden: golpear esta tierra. Objetivo: %1$s|Il tuo ordine: colpire questa terra. Bersaglio: %1$s|Sua ordem: atacar esta terra. Alvo: %1$s|Twój rozkaz: uderzyć w tę ziemię. Cel: %1$s|Ваш приказ: ударить по этой земле. Цель: %1$s|命令：この土地を攻撃せよ。標的：%1$s|명령: 이 땅을 타격하라. 목표: %1$s|命令：打击这片土地。目标：%1$s
nothing|Nothing for you to do here today.|Rien à faire ici pour vous aujourd'hui.|Hier gibt es heute nichts für dich zu tun.|Hoy no hay nada que hacer aquí.|Oggi qui non c'è nulla da fare.|Nada para você fazer aqui hoje.|Dziś nie masz tu nic do roboty.|Сегодня вам здесь нечего делать.|今日ここですることはない。|오늘 여기서 할 일은 없다.|今天这里没有你要做的事。
home|A home world. It cannot fall.|Monde d'origine. Il ne peut pas tomber.|Eine Heimatwelt. Sie kann nicht fallen.|Mundo natal. No puede caer.|Mondo natale. Non può cadere.|Mundo natal. Não pode cair.|Świat macierzysty. Nie może upaść.|Родной мир. Он не может пасть.|本拠惑星。陥落することはない。|본거지 행성. 함락되지 않는다.|母星，不会陷落。
here|You are here.|Vous y êtes.|Du bist hier.|Estás aquí.|Sei qui.|Você está aqui.|Jesteś tutaj.|Вы здесь.|現在地。|현재 위치.|你在此处。
first|Your first look at this table.|Votre premier regard sur cette table.|Dein erster Blick auf diesen Tisch.|Tu primera mirada a esta mesa.|Il tuo primo sguardo a questo tavolo.|Seu primeiro olhar sobre esta mesa.|Pierwszy raz patrzysz na ten stół.|Вы впервые видите эту карту.|この戦況図を見るのは初めて。|이 지도를 처음 본다.|这是你第一次查看沙盘。
since_visit|Since your last visit (day %1$s):|Depuis votre dernière visite (jour %1$s) :|Seit deinem letzten Besuch (Tag %1$s):|Desde tu última visita (día %1$s):|Dalla tua ultima visita (giorno %1$s):|Desde sua última visita (dia %1$s):|Od twojej ostatniej wizyty (dzień %1$s):|С прошлого визита (день %1$s):|前回の訪問（%1$s日目）以降|지난 방문(%1$s일째) 이후:|自上次查看（第%1$s天）以来：
same|No land has changed hands.|Aucune terre n'a changé de mains.|Kein Gebiet hat den Besitzer gewechselt.|Ninguna tierra ha cambiado de manos.|Nessuna terra ha cambiato mano.|Nenhuma terra mudou de mãos.|Żadna ziemia nie zmieniła właściciela.|Ни одна земля не сменила хозяина.|支配者の変わった土地はない。|주인이 바뀐 땅은 없다.|没有土地易主。
fronts|Active front|Front actif|Aktive Front|Frente activo|Fronte attivo|Frente ativa|Aktywny front|Действующий фронт|交戦中の戦線|진행 중인 전선|当前战线
nofront|No front is open.|Aucun front ouvert.|Keine Front ist offen.|No hay ningún frente abierto.|Nessun fronte aperto.|Nenhuma frente aberta.|Żaden front nie jest otwarty.|Открытых фронтов нет.|開いている戦線はない。|열린 전선이 없다.|目前没有战线。
pick|Choose a land or a world.|Choisissez une terre ou un monde.|Wähle ein Gebiet oder eine Welt.|Elige una tierra o un mundo.|Scegli una terra o un mondo.|Escolha uma terra ou um mundo.|Wybierz ziemię lub świat.|Выберите землю или мир.|土地か惑星を選ぶ。|땅이나 행성을 고르시오.|请选择一块土地或一颗星球。
mark.front|front|front|Front|frente|fronte|frente|front|фронт|戦線|전선|战线
mark.gain|gained|gagnée|gewonnen|ganada|presa|ganha|zdobyta|взята|獲得|획득|夺得
mark.loss|lost|perdue|verloren|perdida|persa|perdida|utracona|потеряна|喪失|상실|失守
mark.other|changed|changée|gewechselt|cambió|cambiata|mudou|zmiana|смена|交代|교체|易主
'''


def main():
    folder = Path(__file__).resolve().parent.parent / 'server/kubejs/assets/dune/lang'
    table = [line.split('|') for line in T.strip().split('\n')]
    for cells in table:
        assert len(cells) == len(LANGS) + 1, cells[0]
    for i, lang in enumerate(LANGS):
        path = folder / (lang + '.json')
        raw = path.read_bytes().decode('utf-8')
        nl = '\r\n' if '\r\n' in raw else '\n'
        lines = raw.rstrip().rstrip('}').rstrip().split(nl)
        lines = [l for l in lines if not l.lstrip().startswith('"dune.map.')]
        lines[-1] = lines[-1].rstrip(',')
        new = ['  %s: %s' % (json.dumps('dune.map.' + c[0]), json.dumps(c[i + 1], ensure_ascii=False)) for c in table]
        text = nl.join(lines) + ',' + nl + (',' + nl).join(new) + nl + '}' + (nl if raw.endswith('\n') else '')
        json.loads(text)
        path.write_bytes(text.encode('utf-8'))
    print('%d keys in %d languages' % (len(table), len(LANGS)))


if __name__ == '__main__':
    main()
