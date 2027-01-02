"""Generates the assets of the dune_ships mod: helm and kit textures, models and language files.

Usage: python -X utf8 tools/ships_mod_assets.py
"""
import json
import os

from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'mods-src', 'dune-ships')
ASSETS = os.path.join(ROOT, 'src', 'main', 'resources', 'assets', 'dune_ships')

LOCALES = ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'ja_jp', 'ko_kr', 'pl_pl', 'pt_br', 'ru_ru', 'zh_cn']
# one line per key, in the order of LOCALES
TEXT = {
    'itemGroup.dune_ships': ['Arrakis Ships', 'Vaisseaux d’Arrakis', 'Schiffe von Arrakis', 'Naves de Arrakis', 'Navi di Arrakis', 'アラキスの船', '아라키스의 함선', 'Statki Arrakis', 'Naves de Arrakis', 'Корабли Арракиса', '厄拉科斯飞船'],
    'block.dune_ships.helm': ['Ship Helm', 'Poste de pilotage', 'Steuerstand', 'Puesto de pilotaje', 'Posto di pilotaggio', '操縦席', '조종대', 'Pulpit sterowniczy', 'Posto de pilotagem', 'Пульт управления', '驾驶台'],
    'item.dune_ships.ship_kit': ['Ship Kit', 'Kit de vaisseau', 'Schiffsbausatz', 'Kit de nave', 'Kit di nave', '船キット', '함선 키트', 'Zestaw statku', 'Kit de nave', 'Набор корабля', '飞船套件'],
    'item.dune_ships.ship_kit.of': ['Kit: %s', 'Kit : %s', 'Bausatz: %s', 'Kit: %s', 'Kit: %s', 'キット：%s', '키트: %s', 'Zestaw: %s', 'Kit: %s', 'Набор: %s', '套件：%s'],
    'ship.dune_ships.transport': ['Transport Ornithopter', 'Ornithoptère de transport', 'Transport-Ornithopter', 'Ornitóptero de transporte', 'Ornitottero da trasporto', '輸送オーニソプター', '수송 오니솝터', 'Ornitopter transportowy', 'Ornitóptero de transporte', 'Транспортный орнитоптер', '运输扑翼机'],
    'ship.dune_ships.scout': ['Scout Ornithopter', 'Ornithoptère éclaireur', 'Aufklärungs-Ornithopter', 'Ornitóptero explorador', 'Ornitottero da ricognizione', '偵察オーニソプター', '정찰 오니솝터', 'Ornitopter zwiadowczy', 'Ornitóptero batedor', 'Разведывательный орнитоптер', '侦察扑翼机'],
    'ship.dune_ships.assault': ['Assault Ornithopter', 'Ornithoptère d’assaut', 'Kampf-Ornithopter', 'Ornitóptero de asalto', 'Ornitottero d’assalto', '強襲オーニソプター', '강습 오니솝터', 'Ornitopter szturmowy', 'Ornitóptero de assalto', 'Штурмовой орнитоптер', '突击扑翼机'],
    'ship.dune_ships.assault_atreides': ['Atreides Assault Ornithopter', 'Ornithoptère d’assaut Atréides', 'Kampf-Ornithopter der Atreides', 'Ornitóptero de asalto Atreides', 'Ornitottero d’assalto Atreides', 'アトレイデス家の強襲オーニソプター', '아트레이데스 강습 오니솝터', 'Szturmowy ornitopter Atreidów', 'Ornitóptero de assalto Atreides', 'Штурмовой орнитоптер Атрейдесов', '阿崔迪突击扑翼机'],
    'ship.dune_ships.assault_harkonnen': ['Harkonnen Assault Ornithopter', 'Ornithoptère d’assaut Harkonnen', 'Kampf-Ornithopter der Harkonnen', 'Ornitóptero de asalto Harkonnen', 'Ornitottero d’assalto Harkonnen', 'ハルコンネン家の強襲オーニソプター', '하코넨 강습 오니솝터', 'Szturmowy ornitopter Harkonnenów', 'Ornitóptero de assalto Harkonnen', 'Штурмовой орнитоптер Харконненов', '哈克南突击扑翼机'],
    'ship.dune_ships.carryall': ['Carryall', 'Porteur', 'Carryall', 'Carryall', 'Carryall', 'キャリーオール', '캐리올', 'Carryall', 'Carryall', 'Транспортник', '运载机'],
    'ship.dune_ships.harvester': ['Spice Harvester', 'Moissonneuse d’épice', 'Spice-Erntemaschine', 'Cosechadora de especia', 'Raccoglitrice di spezia', 'スパイス・ハーベスター', '스파이스 수확기', 'Żniwiarka przyprawy', 'Colheitadeira de especiaria', 'Комбайн для сбора пряности', '香料收割机'],
    'ship.dune_ships.crawler': ['Sand Crawler', 'Chenille des sables', 'Sandkriecher', 'Oruga de arena', 'Cingolato delle sabbie', 'サンドクローラー', '샌드 크롤러', 'Pełzacz piaskowy', 'Rastejador de areia', 'Песчаный вездеход', '沙地履带车'],
    'tooltip.dune_ships.use': ['Use on flat, free ground: the ship unfolds in front of you', 'À utiliser sur un sol plat et dégagé : le vaisseau se déploie devant vous', 'Auf flachem, freiem Boden benutzen: Das Schiff entfaltet sich vor dir', 'Úsalo en suelo llano y despejado: la nave se despliega delante de ti', 'Usalo su terreno piano e libero: la nave si dispiega davanti a te', '平らで開けた地面で使うと、目の前に船が展開する', '평평하고 빈 땅에 사용하면 앞에 함선이 펼쳐집니다', 'Użyj na płaskim, wolnym terenie: statek rozłoży się przed tobą', 'Use em solo plano e livre: a nave se abre à sua frente', 'Используйте на ровной свободной земле: корабль развернётся перед вами', '在平坦空旷的地面使用：飞船会在你面前展开'],
    'tooltip.dune_ships.pack': ['Sneak + use the helm of a landed, empty ship to pack it', 'Accroupi + clic droit sur le poste de pilotage d’un vaisseau posé et vide : le replier', 'Schleichen + Steuerstand eines gelandeten, leeren Schiffs benutzen, um es einzupacken', 'Agáchate y usa el puesto de pilotaje de una nave posada y vacía para plegarla', 'Accovacciati e usa il posto di pilotaggio di una nave a terra e vuota per ripiegarla', '着陸した空の船の操縦席をスニークして使うと収納できる', '착륙한 빈 함선의 조종대를 웅크리고 사용하면 접힙니다', 'Skradaj się i użyj pulpitu pustego statku na ziemi, aby go złożyć', 'Agache-se e use o posto de pilotagem de uma nave pousada e vazia para dobrá-la', 'Крадясь, используйте пульт севшего пустого корабля, чтобы сложить его', '潜行并使用已降落空飞船的驾驶台即可收起'],
    'key.categories.dune_ships': ['Arrakis Ships', 'Vaisseaux d’Arrakis', 'Schiffe von Arrakis', 'Naves de Arrakis', 'Navi di Arrakis', 'アラキスの船', '아라키스의 함선', 'Statki Arrakis', 'Naves de Arrakis', 'Корабли Арракиса', '厄拉科斯飞船'],
    'key.dune_ships.hook': ['Hook or release cargo', 'Accrocher ou lâcher la charge', 'Last einhaken oder lösen', 'Enganchar o soltar la carga', 'Agganciare o sganciare il carico', '積荷を吊る・放す', '화물 걸기 또는 놓기', 'Zaczep lub zwolnij ładunek', 'Prender ou soltar a carga', 'Зацепить или отпустить груз', '挂上或放下货物'],
    'hud.dune_ships.hook': ['%s: hook the machine below', '%s : accrocher la machine en dessous', '%s: Maschine darunter einhaken', '%s: enganchar la máquina de abajo', '%s: aggancia la macchina sotto', '%s：下の機械を吊る', '%s: 아래 기계 걸기', '%s: zaczep maszynę poniżej', '%s: prender a máquina abaixo', '%s: зацепить машину внизу', '%s：挂上下方的机器'],
    'hud.dune_ships.laden': ['Cargo hooked. Hold %1$s: set it down. %2$s twice: drop it', 'Charge accrochée. Maintenez %1$s : la poser. %2$s deux fois : la lâcher', 'Last eingehakt. %1$s halten: absetzen. %2$s zweimal: fallen lassen', 'Carga enganchada. Mantén %1$s: posarla. %2$s dos veces: soltarla', 'Carico agganciato. Tieni %1$s: posarlo. %2$s due volte: sganciarlo', '積荷を吊り下げ中。%1$sを長押し：降ろす。%2$sを2回：落とす', '화물 연결됨. %1$s 길게: 내려놓기. %2$s 두 번: 떨어뜨리기', 'Ładunek zaczepiony. Przytrzymaj %1$s: postaw. %2$s dwa razy: zrzuć', 'Carga presa. Segure %1$s: pousar. %2$s duas vezes: soltar', 'Груз зацеплен. Удерживайте %1$s: поставить. %2$s дважды: сбросить', '货物已挂上。按住%1$s：放到地面。按两次%2$s：抛下'],
    'hud.dune_ships.winching': ['Winching up: the ship holds still', 'Treuil en marche : le vaisseau reste immobile', 'Winde läuft: Das Schiff steht still', 'Izando: la nave se mantiene quieta', 'Verricello in funzione: la nave resta ferma', '巻き上げ中：船は静止します', '인양 중: 함선이 정지합니다', 'Wciąganie: statek stoi w miejscu', 'Içando: a nave fica parada', 'Лебёдка работает: корабль неподвижен', '正在绞起：飞船保持静止'],
    'message.dune_ships.release': ['Press again to let the cargo go: it will be destroyed', 'Appuyez encore pour lâcher la charge : elle sera détruite', 'Noch einmal drücken, um die Last fallen zu lassen: Sie wird zerstört', 'Pulsa otra vez para soltar la carga: se destruirá', 'Premi ancora per sganciare il carico: andrà distrutto', 'もう一度押すと積荷を放します：積荷は壊れます', '다시 누르면 화물을 놓습니다: 화물은 파괴됩니다', 'Naciśnij ponownie, aby zwolnić ładunek: zostanie zniszczony', 'Pressione de novo para soltar a carga: ela será destruída', 'Нажмите ещё раз, чтобы отпустить груз: он будет уничтожен', '再按一次放下货物：货物会被毁'],
    'message.dune_ships.set_down': ['Load set down. Hover above it and press %1$s to take it again within %2$s minutes', 'Charge posée. Revenez au-dessus et appuyez sur %1$s pour la reprendre avant %2$s minutes', 'Last abgesetzt. Schwebe darüber und drücke %1$s, um sie binnen %2$s Minuten wieder aufzunehmen', 'Carga posada. Vuelve encima y pulsa %1$s para recogerla antes de %2$s minutos', 'Carico posato. Torna sopra e premi %1$s per riprenderlo entro %2$s minuti', '積荷を降ろしました。%2$s分以内に真上で%1$sを押すと再び吊れます', '화물을 내려놓았습니다. %2$s분 안에 바로 위에서 %1$s 키를 누르면 다시 걸 수 있습니다', 'Ładunek postawiony. Zawiśnij nad nim i naciśnij %1$s, aby zabrać go ponownie w ciągu %2$s minut', 'Carga pousada. Volte acima dela e pressione %1$s para retomá-la em até %2$s minutos', 'Груз поставлен. Зависните над ним и нажмите %1$s, чтобы забрать его в течение %2$s минут', '货物已放到地面。%2$s分钟内回到上方并按%1$s可再次吊起'],
    'message.dune_ships.nothing_to_lift': ['Nothing to lift here', 'Rien à soulever ici', 'Hier gibt es nichts zu heben', 'No hay nada que levantar aquí', 'Niente da sollevare qui', 'ここに吊り上げるものはありません', '여기에는 들어 올릴 것이 없습니다', 'Nie ma tu nic do podniesienia', 'Nada para levantar aqui', 'Здесь нечего поднимать', '这里没有可吊起的东西'],
    'message.dune_ships.lift_place': ['%s blocks off centre (max %s), %s above the roof (0 to %s)', 'Décalé de %s blocs (max %s), %s au-dessus du toit (0 à %s)', '%s Blöcke neben der Mitte (max. %s), %s über dem Dach (0 bis %s)', 'A %s bloques del centro (máx. %s), %s sobre el techo (0 a %s)', 'A %s blocchi dal centro (max %s), %s sopra il tetto (da 0 a %s)', '中心から%sブロック（最大%s）、屋根の上%s（0～%s）', '중심에서 %s블록(최대 %s), 지붕 위 %s(0~%s)', '%s bloków od środka (maks. %s), %s nad dachem (0 do %s)', 'A %s blocos do centro (máx. %s), %s acima do teto (0 a %s)', '%s блоков от центра (макс. %s), %s над крышей (от 0 до %s)', '偏离中心%s格（最多%s），高出顶部%s格（0到%s）'],
    'message.dune_ships.laden': ['Let the cargo go first', 'Lâchez d’abord la charge', 'Erst die Last lösen', 'Suelta antes la carga', 'Prima sgancia il carico', '先に積荷を放してください', '먼저 화물을 놓으세요', 'Najpierw zwolnij ładunek', 'Solte a carga primeiro', 'Сначала отпустите груз', '请先放下货物'],
    'key.dune_ships.descend': ['Descend', 'Descendre', 'Sinken', 'Descender', 'Scendi', '降下', '하강', 'Opadanie', 'Descer', 'Снижение', '下降'],
    'hud.dune_ships.gliding': ['Gliding: hardly any fuel, slowly down', 'Vol plané : presque sans carburant, descente lente', 'Gleitflug: kaum Treibstoff, langsam sinkend', 'Planeo: casi sin combustible, descenso lento', 'Planata: quasi senza carburante, discesa lenta', '滑空中：燃料はほぼ使わず、ゆっくり降下', '활공 중: 연료 소모가 거의 없고 천천히 하강', 'Lot szybowy: prawie bez paliwa, powolne opadanie', 'Planando: quase sem combustível, descida lenta', 'Планирование: почти без топлива, медленный спуск', '滑翔中：几乎不耗燃料，缓慢下降'],
    'hud.dune_ships.diving': ['Diving: let go to pull out', 'Piqué : relâchez pour redresser', 'Sturzflug: loslassen zum Abfangen', 'Picado: suelta para remontar', 'Picchiata: rilascia per riprendere quota', '急降下中：キーを離すと引き起こし', '급강하 중: 키를 놓으면 기수를 올립니다', 'Nurkowanie: puść, aby wyrównać', 'Mergulho: solte para recuperar', 'Пикирование: отпустите, чтобы выровнять', '俯冲中：松开按键即可拉起'],
    'message.dune_ships.wings': ['The blades of this ornithopter move. In fast flight, let go of every key to glide. High up, hold %s and %s to dive, and let go to pull out. %s brakes.', 'Les pales de cet ornithoptère sont mobiles. En vol rapide, relâchez toutes les touches pour planer. En altitude, maintenez %s et %s pour piquer, puis relâchez pour redresser. %s freine.', 'Die Flügel dieses Ornithopters sind beweglich. Lass im schnellen Flug alle Tasten los, um zu gleiten. Halte in der Höhe %s und %s für einen Sturzflug und lass los, um abzufangen. %s bremst.', 'Las palas de este ornitóptero se mueven. En vuelo rápido, suelta todas las teclas para planear. En altura, mantén %s y %s para caer en picado y suelta para remontar. %s frena.', 'Le pale di questo ornitottero si muovono. In volo veloce, rilascia tutti i tasti per planare. In quota, tieni premuti %s e %s per la picchiata e rilascia per riprendere. %s frena.', 'このオーニソプターの羽は動きます。高速飛行中にすべてのキーを離すと滑空します。高所で%sと%sを押し続けると急降下し、離すと引き起こします。%sでブレーキ。', '이 오니솝터의 날개는 움직입니다. 빠르게 날 때 모든 키를 놓으면 활공합니다. 높은 곳에서 %s와 %s를 누르고 있으면 급강하하고, 놓으면 기수를 올립니다. %s 키는 제동입니다.', 'Łopaty tego ornitoptera są ruchome. W szybkim locie puść wszystkie klawisze, aby szybować. Na wysokości przytrzymaj %s i %s, aby nurkować, i puść, aby wyrównać. %s hamuje.', 'As pás deste ornitóptero se movem. Em voo rápido, solte todas as teclas para planar. No alto, segure %s e %s para mergulhar e solte para recuperar. %s freia.', 'Крылья этого орнитоптера подвижны. В быстром полёте отпустите все клавиши, чтобы планировать. На высоте удерживайте %s и %s для пикирования, отпустите, чтобы выровнять. %s — тормоз.', '这架扑翼机的翼片可以活动。高速飞行时松开所有按键即可滑翔。在高处按住%s和%s俯冲，松开即可拉起。%s为刹车。'],
    'dune_ships.configuration.title': ['Arrakis Ships', 'Vaisseaux d’Arrakis', 'Schiffe von Arrakis', 'Naves de Arrakis', 'Navi di Arrakis', 'アラキスの船', '아라키스의 함선', 'Statki Arrakis', 'Naves de Arrakis', 'Корабли Арракиса', '厄拉科斯飞船'],
    'config.dune_ships.wing_motion': ['Beating of the blades', 'Battement des pales', 'Flügelschlag', 'Batido de las palas', 'Battito delle pale', '羽ばたき', '날갯짓', 'Ruch łopat', 'Batimento das pás', 'Взмахи крыльев', '翼片扇动'],
    'config.dune_ships.wing_motion.tooltip': ['FULL: as in the film. CALM: slow and shallow, if the flicker bothers you. STILL: no beating.', 'FULL : comme dans le film. CALM : lent et léger, si le scintillement vous gêne. STILL : aucun battement.', 'FULL: wie im Film. CALM: langsam und flach, falls dich das Flimmern stört. STILL: kein Schlag.', 'FULL: como en la película. CALM: lento y suave, si te molesta el parpadeo. STILL: sin batido.', 'FULL: come nel film. CALM: lento e leggero, se lo sfarfallio ti dà fastidio. STILL: nessun battito.', 'FULL：映画どおり。CALM：ちらつきが気になる場合に、ゆっくり小さく。STILL：羽ばたきなし。', 'FULL: 영화처럼. CALM: 깜빡임이 불편할 때 느리고 작게. STILL: 날갯짓 없음.', 'FULL: jak w filmie. CALM: wolno i płytko, jeśli migotanie przeszkadza. STILL: bez ruchu.', 'FULL: como no filme. CALM: lento e suave, se a cintilação incomodar. STILL: sem batimento.', 'FULL: как в фильме. CALM: медленно и слабо, если мешает мерцание. STILL: без взмахов.', 'FULL：如电影所示。CALM：缓慢而轻微，适合对闪烁感到不适的玩家。STILL：不扇动。'],
    'hud.dune_ships.fuel': ['Fuel %s%%', 'Carburant %s%%', 'Treibstoff %s%%', 'Combustible %s%%', 'Carburante %s%%', '燃料 %s%%', '연료 %s%%', 'Paliwo %s%%', 'Combustível %s%%', 'Топливо %s%%', '燃料 %s%%'],
    'hud.dune_ships.speed': ['%s km/h', '%s km/h', '%s km/h', '%s km/h', '%s km/h', '%s km/h', '%s km/h', '%s km/h', '%s km/h', '%s км/ч', '%s 公里/时'],
    'hud.dune_ships.height': ['Height %s m', 'Hauteur %s m', 'Höhe %s m', 'Altura %s m', 'Altezza %s m', '高度 %s m', '고도 %s m', 'Wysokość %s m', 'Altura %s m', 'Высота %s м', '高度 %s 米'],
    'hud.dune_ships.no_fuel': ['Out of fuel: put spice fuel on the helm', 'Plus de carburant : faites un clic droit sur le poste avec du carburant à l’épice', 'Kein Treibstoff: Spice-Treibstoff am Steuerstand benutzen', 'Sin combustible: usa combustible de especia en el puesto', 'Carburante finito: usa carburante di spezia sul posto di pilotaggio', '燃料切れ：スパイス燃料を操縦席に使う', '연료 없음: 스파이스 연료를 조종대에 사용하세요', 'Brak paliwa: użyj paliwa przyprawowego na pulpicie', 'Sem combustível: use combustível de especiaria no posto', 'Нет топлива: примените пряное топливо к пульту', '燃料耗尽：对驾驶台使用香料燃料'],
    'message.dune_ships.refined_only': ['A ship only runs on refined spice fuel', 'Un vaisseau ne vole qu’au carburant à l’épice raffiné', 'Ein Schiff läuft nur mit raffiniertem Spice-Treibstoff', 'Una nave solo funciona con combustible de especia refinado', 'Una nave va solo a carburante di spezia raffinato', '船は精製したスパイス燃料でしか動かない', '함선은 정제한 스파이스 연료로만 움직입니다', 'Statek leci tylko na rafinowanym paliwie przyprawowym', 'Uma nave só funciona com combustível de especiaria refinado', 'Корабль летает только на очищенном пряном топливе', '飞船只能用精炼的香料燃料'],
    'message.dune_ships.shuttle_fuel': ['The shuttle runs on seed oil or spice fuel', 'La navette vole à l’huile de graines ou au carburant à l’épice', 'Die Fähre läuft mit Samenöl oder Spice-Treibstoff', 'La lanzadera funciona con aceite de semillas o combustible de especia', 'La navetta va a olio di semi o carburante di spezia', 'シャトルは種油かスパイス燃料で動く', '셔틀은 씨앗 기름이나 스파이스 연료로 움직입니다', 'Prom lata na oleju z nasion lub paliwie przyprawowym', 'O ônibus espacial funciona com óleo de sementes ou combustível de especiaria', 'Челнок летает на семенном масле или пряном топливе', '穿梭机使用籽油或香料燃料'],
    'hud.dune_ships.take_off': ['%s: up, %s: down', '%s : monter, %s : descendre', '%s: steigen, %s: sinken', '%s: subir, %s: bajar', '%s: sali, %s: scendi', '%s：上昇、%s：降下', '%s: 상승, %s: 하강', '%s: w górę, %s: w dół', '%s: subir, %s: descer', '%s: вверх, %s: вниз', '%s：上升，%s：下降'],
    'hud.dune_ships.blocked': ['The way ahead is closed', 'Impossible d’aller plus loin par là', 'Hier geht es nicht weiter', 'No se puede seguir por ahí', 'Di qua non si può proseguire', 'この先へは進めない', '이쪽으로는 더 갈 수 없습니다', 'Tędy dalej się nie da', 'Não dá para seguir por aí', 'Дальше пути нет', '前方无法通行'],
    'ship.dune_ships.shuttle': ['Shuttle', 'Navette', 'Fähre', 'Lanzadera', 'Navetta', 'シャトル', '셔틀', 'Prom', 'Ônibus espacial', 'Челнок', '穿梭机'],
    'ship.dune_ships.frigate_atreides': ['Atreides Frigate', 'Frégate atréides', 'Atreides-Fregatte', 'Fragata Atreides', 'Fregata Atreides', 'アトレイデス家のフリゲート', '아트레이데스 호위함', 'Fregata Atreidów', 'Fragata Atreides', 'Фрегат Атрейдесов', '阿崔迪护卫舰'],
    'ship.dune_ships.frigate_harkonnen': ['Harkonnen Frigate', 'Frégate harkonnen', 'Harkonnen-Fregatte', 'Fragata Harkonnen', 'Fregata Harkonnen', 'ハルコンネン家のフリゲート', '하코넨 호위함', 'Fregata Harkonnenów', 'Fragata Harkonnen', 'Фрегат Харконненов', '哈克南护卫舰'],
    'ship.dune_ships.gunship_harkonnen': ['Harkonnen Gunship', 'Canonnière harkonnen', 'Harkonnen-Kanonenschiff', 'Cañonera Harkonnen', 'Cannoniera Harkonnen', 'ハルコンネン家の砲艦', '하코넨 포함', 'Kanonierka Harkonnenów', 'Canhoneira Harkonnen', 'Канонерка Харконненов', '哈克南炮艇'],
    'ship.dune_ships.frigate_corrino': ['Corrino Frigate', 'Frégate Corrino', 'Corrino-Fregatte', 'Fragata Corrino', 'Fregata Corrino', 'コリノ家のフリゲート', '코리노 호위함', 'Fregata Corrinów', 'Fragata Corrino', 'Фрегат Коррино', '科瑞诺护卫舰'],
    'ship.dune_ships.frigate_smugglers': ['Smugglers’ Freighter', 'Cargo des contrebandiers', 'Schmugglerfrachter', 'Carguero de los contrabandistas', 'Mercantile dei contrabbandieri', '密輸業者の貨物船', '밀수업자 화물선', 'Frachtowiec przemytników', 'Cargueiro dos contrabandistas', 'Грузовик контрабандистов', '走私者货船'],
    'ship.dune_ships.troop_transport': ['Troop Transport', 'Transport de troupes', 'Truppentransporter', 'Transporte de tropas', 'Trasporto truppe', '兵員輸送船', '병력 수송선', 'Transportowiec wojska', 'Transporte de tropas', 'Десантный корабль', '运兵船'],
    'ship.dune_ships.fremen_transport': ['Fremen Troop Transport', 'Transport de troupes fremen', 'Fremen-Truppentransporter', 'Transporte de tropas fremen', 'Trasporto truppe fremen', 'フレメンの兵員輸送船', '프레멘 병력 수송선', 'Fremeński transportowiec wojska', 'Transporte de tropas fremen', 'Десантный корабль фременов', '弗雷曼运兵船'],
    'ship.dune_ships.harkonnen_transport': ['Harkonnen Transport', 'Transport harkonnen', 'Harkonnen-Transporter', 'Transporte Harkonnen', 'Trasporto Harkonnen', 'ハルコンネン輸送船', '하코넨 수송선', 'Transportowiec Harkonnenów', 'Transporte Harkonnen', 'Транспорт Харконненов', '哈克南运输舰'],
    'ship.dune_ships.escape_pod': ['Escape Pod', 'Capsule de secours', 'Rettungskapsel', 'Cápsula de escape', 'Capsula di salvataggio', '脱出ポッド', '탈출 포드', 'Kapsuła ratunkowa', 'Cápsula de fuga', 'Спасательная капсула', '逃生舱'],
    'ship.dune_ships.worm_tractor': ['Worm Catcher', 'Attrape-ver', 'Wurmfänger', 'Capturador de gusanos', 'Cattura-vermi', 'ワーム捕獲船', '벌레 포획선', 'Łapacz czerwi', 'Captor de vermes', 'Ловец червей', '沙虫捕捉舰'],
    'ship.dune_ships.irulan_ship': ['Princess Irulan’s Ship', 'Vaisseau de la princesse Irulan', 'Schiff der Prinzessin Irulan', 'Nave de la princesa Irulan', 'Nave della principessa Irulan', 'イルーラン姫の船', '이룰란 공주의 함선', 'Statek księżniczki Irulany', 'Nave da princesa Irulan', 'Корабль принцессы Ирулан', '伊如兰公主座舰'],
    'ship.dune_ships.sisterhood_ship': ['Ship of the Sisterhood', 'Vaisseau de la Sororité', 'Schiff der Schwesternschaft', 'Nave de la Hermandad', 'Nave della Sorellanza', '教団の船', '교단의 함선', 'Statek Zgromadzenia', 'Nave da Irmandade', 'Корабль Ордена сестёр', '姐妹会座舰'],
    'ship.dune_ships.manta': ['Manta Ornithopter', 'Ornithoptère Manta', 'Manta-Ornithopter', 'Ornitóptero Manta', 'Ornitottero Manta', 'マンタ・オーニソプター', '만타 오니솝터', 'Ornitopter Manta', 'Ornitóptero Manta', 'Орнитоптер «Манта»', '蝠鲼扑翼机'],
    'tooltip.dune_ships.house': ['Crafted only by those sworn to: %s', 'Fabrication réservée aux fidèles de : %s', 'Nur für Vereidigte herstellbar: %s', 'Solo lo fabrican quienes juraron lealtad a: %s', 'Fabbricabile solo da chi ha giurato fedeltà a: %s', '製作できるのは誓いを立てた者のみ：%s', '충성을 맹세한 자만 제작 가능: %s', 'Wytwarzają tylko zaprzysiężeni: %s', 'Fabricado apenas por quem jurou lealdade a: %s', 'Создают только присягнувшие: %s', '仅宣誓效忠者可制作：%s'],
    'message.dune_ships.oath': ['This kit needs an oath: %s', 'Ce kit demande un serment : %s', 'Dieser Bausatz verlangt einen Eid: %s', 'Este kit exige un juramento: %s', 'Questo kit richiede un giuramento: %s', 'このキットには誓いが必要：%s', '이 키트에는 맹세가 필요합니다: %s', 'Ten zestaw wymaga przysięgi: %s', 'Este kit exige um juramento: %s', 'Для этого набора нужна присяга: %s', '此套件需要宣誓：%s'],
    'message.dune_ships.fuel': ['Fuel: %s%%', 'Carburant : %s%%', 'Treibstoff: %s%%', 'Combustible: %s%%', 'Carburante: %s%%', '燃料：%s%%', '연료: %s%%', 'Paliwo: %s%%', 'Combustível: %s%%', 'Топливо: %s%%', '燃料：%s%%'],
    'message.dune_ships.taken': ['Someone is already at the helm', 'Quelqu’un pilote déjà', 'Jemand sitzt schon am Steuer', 'Alguien ya está pilotando', 'Qualcuno sta già pilotando', 'すでに誰かが操縦している', '이미 누군가 조종 중입니다', 'Ktoś już steruje', 'Alguém já está pilotando', 'Кто-то уже за пультом', '已有人在驾驶'],
    'message.dune_ships.deployed': ['%s ready', '%s : prêt', '%s bereit', '%s: lista', '%s: pronta', '%s：準備完了', '%s: 준비 완료', '%s: gotowy', '%s: pronta', '%s: готов', '%s：准备就绪'],
    'message.dune_ships.packed': ['Packed: %s', 'Replié : %s', 'Eingepackt: %s', 'Plegada: %s', 'Ripiegata: %s', '収納：%s', '접음: %s', 'Złożono: %s', 'Dobrada: %s', 'Сложено: %s', '已收起：%s'],
    'message.dune_ships.ground': ['Use the kit on top of solid ground, not on a ship', 'Utilisez le kit sur le sol, pas sur un vaisseau', 'Den Bausatz auf dem Boden benutzen, nicht auf einem Schiff', 'Usa el kit sobre el suelo, no sobre una nave', 'Usa il kit sul terreno, non su una nave', 'キットは船の上ではなく地面で使う', '키트는 함선 위가 아닌 땅에 사용하세요', 'Użyj zestawu na ziemi, nie na statku', 'Use o kit no solo, não em uma nave', 'Используйте набор на земле, а не на корабле', '请在地面上使用套件，而不是在飞船上'],
    'message.dune_ships.unknown': ['Unknown ship: %s', 'Vaisseau inconnu : %s', 'Unbekanntes Schiff: %s', 'Nave desconocida: %s', 'Nave sconosciuta: %s', '不明な船：%s', '알 수 없는 함선: %s', 'Nieznany statek: %s', 'Nave desconhecida: %s', 'Неизвестный корабль: %s', '未知飞船：%s'],
    'message.dune_ships.no_room': ['Not enough free room: the ship needs %s x %s x %s blocks (width, height, depth) in front of you', 'Pas assez de place : il faut %s x %s x %s blocs libres (largeur, hauteur, profondeur) devant vous', 'Zu wenig Platz: Das Schiff braucht %s x %s x %s freie Blöcke (Breite, Höhe, Tiefe) vor dir', 'No hay sitio: la nave necesita %s x %s x %s bloques libres (ancho, alto, fondo) delante de ti', 'Spazio insufficiente: servono %s x %s x %s blocchi liberi (larghezza, altezza, profondità) davanti a te', '場所が足りない：目の前に %s x %s x %s ブロック（幅、高さ、奥行き）の空きが必要', '공간 부족: 앞에 빈 블록 %s x %s x %s(너비, 높이, 깊이)이 필요합니다', 'Za mało miejsca: statek potrzebuje %s x %s x %s wolnych bloków (szerokość, wysokość, głębokość) przed tobą', 'Falta espaço: a nave precisa de %s x %s x %s blocos livres (largura, altura, profundidade) à sua frente', 'Мало места: нужно %s x %s x %s свободных блоков (ширина, высота, глубина) перед вами', '空间不足：你面前需要 %s x %s x %s 的空闲方块（宽、高、深）'],
    'message.dune_ships.other_ship': ['Another ship is in the way', 'Un autre vaisseau gêne', 'Ein anderes Schiff ist im Weg', 'Otra nave estorba', 'Un’altra nave è d’intralcio', '別の船が邪魔になっている', '다른 함선이 가로막고 있습니다', 'Inny statek stoi na drodze', 'Outra nave está no caminho', 'Мешает другой корабль', '有其他飞船挡住了'],
    'message.dune_ships.someone': ['Someone stands where the ship would unfold', 'Quelqu’un se trouve à l’endroit du déploiement', 'Jemand steht dort, wo sich das Schiff entfalten würde', 'Hay alguien donde se desplegaría la nave', 'C’è qualcuno dove si dispiegherebbe la nave', '展開する場所に誰かがいる', '함선이 펼쳐질 곳에 누군가 있습니다', 'Ktoś stoi w miejscu rozkładania statku', 'Há alguém onde a nave se abriria', 'На месте развёртывания кто-то стоит', '飞船展开的位置有生物'],
    'message.dune_ships.height': ['Too close to the limits of the world', 'Trop près des limites de hauteur du monde', 'Zu nah an der Höhengrenze der Welt', 'Demasiado cerca del límite de altura del mundo', 'Troppo vicino ai limiti di altezza del mondo', '世界の高さ制限に近すぎる', '세계의 높이 한계에 너무 가깝습니다', 'Zbyt blisko granicy wysokości świata', 'Perto demais do limite de altura do mundo', 'Слишком близко к границе высоты мира', '离世界高度限制太近'],
    'message.dune_ships.spaceport': ['Not on the spaceport', 'Pas sur le spatioport', 'Nicht auf dem Raumhafen', 'En el puerto espacial no', 'Non sullo spazioporto', '宇宙港では使えない', '우주공항에서는 안 됩니다', 'Nie na kosmoporcie', 'No espaçoporto não', 'Не на космодроме', '不能在太空港使用'],
    'message.dune_ships.not_loaded': ['This place is too far, or outside the world border', 'Cet endroit est trop loin, ou hors des limites du monde', 'Dieser Ort ist zu weit weg oder außerhalb der Weltgrenze', 'Este lugar está demasiado lejos o fuera del borde del mundo', 'Questo posto è troppo lontano o fuori dai confini del mondo', 'この場所は遠すぎるか、ワールド境界の外にある', '이곳은 너무 멀거나 세계 경계 밖입니다', 'To miejsce jest za daleko lub poza granicą świata', 'Este lugar está longe demais ou fora da borda do mundo', 'Это место слишком далеко или за границей мира', '此处太远或在世界边界之外'],
    'message.dune_ships.colony': ['Not inside a colony', 'Pas dans une colonie', 'Nicht in einer Kolonie', 'Dentro de una colonia no', 'Non dentro una colonia', 'コロニーの中では使えない', '식민지 안에서는 안 됩니다', 'Nie na terenie kolonii', 'Dentro de uma colônia não', 'Не внутри колонии', '不能在殖民地内使用'],
    'message.dune_ships.claimed': ['You may not build here', 'Vous n’avez pas le droit de construire ici', 'Du darfst hier nicht bauen', 'No puedes construir aquí', 'Non puoi costruire qui', 'ここでは建築できない', '여기에는 건축할 수 없습니다', 'Nie możesz tu budować', 'Você não pode construir aqui', 'Здесь нельзя строить', '你不能在此建造'],
    'message.dune_ships.failed': ['Something went wrong; the server log says what', 'Un problème est survenu ; le journal du serveur en dit plus', 'Etwas ging schief; Näheres im Serverprotokoll', 'Algo salió mal; el registro del servidor dice qué', 'Qualcosa è andato storto; i dettagli sono nel log del server', '問題が発生した。詳細はサーバーログを参照', '문제가 발생했습니다. 서버 로그를 확인하세요', 'Coś poszło nie tak; szczegóły w dzienniku serwera', 'Algo deu errado; o log do servidor diz o quê', 'Что-то пошло не так; подробности в журнале сервера', '出现问题，详情见服务器日志'],
    'message.dune_ships.not_landed': ['Land the ship first', 'Posez d’abord le vaisseau', 'Lande das Schiff zuerst', 'Aterriza la nave primero', 'Fai prima atterrare la nave', '先に着陸させる', '먼저 함선을 착륙시키세요', 'Najpierw wyląduj', 'Pouse a nave primeiro', 'Сначала посадите корабль', '请先降落飞船'],
    'message.dune_ships.aboard': ['%s is still aboard', '%s est encore à bord', '%s ist noch an Bord', '%s sigue a bordo', '%s è ancora a bordo', '%sがまだ乗っている', '%s이(가) 아직 타고 있습니다', '%s jest wciąż na pokładzie', '%s ainda está a bordo', '%s ещё на борту', '%s 仍在船上'],
    'message.dune_ships.not_empty': ['Empty the ship first: %s', 'Videz d’abord le vaisseau : %s', 'Leere das Schiff zuerst: %s', 'Vacía la nave primero: %s', 'Svuota prima la nave: %s', '先に船を空にする：%s', '먼저 함선을 비우세요: %s', 'Najpierw opróżnij statek: %s', 'Esvazie a nave primeiro: %s', 'Сначала опустошите корабль: %s', '请先清空飞船：%s'],
    'message.dune_ships.changed': ['The ship is not as it was built: %s blocks missing, %s added', 'Le vaisseau a été modifié : %s blocs manquants, %s ajoutés', 'Das Schiff wurde verändert: %s Blöcke fehlen, %s hinzugefügt', 'La nave ha cambiado: faltan %s bloques, sobran %s', 'La nave è stata modificata: %s blocchi mancanti, %s aggiunti', '船が元の状態と違う：不足 %s ブロック、追加 %s ブロック', '함선이 변경되었습니다: 블록 %s개 부족, %s개 추가됨', 'Statek został zmieniony: brakuje %s bloków, dodano %s', 'A nave foi alterada: faltam %s blocos, %s a mais', 'Корабль изменён: не хватает блоков: %s, добавлено: %s', '飞船已被改动：缺少 %s 个方块，多出 %s 个'],
}


def write(path, data):
    path = os.path.join(ASSETS, path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write('\n')


def save(image, path):
    path = os.path.join(ASSETS, 'textures', path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    image.save(path)


def body():
    """Dark metal, with a lighter top edge and rivets."""
    im = Image.new('RGBA', (16, 16), (58, 56, 60, 255))
    d = ImageDraw.Draw(im)
    for y in range(16):
        for x in range(16):
            if (x * 7 + y * 13) % 5 == 0:
                d.point((x, y), (52, 50, 55, 255))
    d.line((0, 0, 15, 0), (92, 88, 90, 255))
    d.line((0, 15, 15, 15), (38, 36, 40, 255))
    for x in (2, 13):
        for y in (3, 12):
            d.point((x, y), (120, 112, 104, 255))
    d.rectangle((5, 6, 10, 9), (44, 42, 46, 255))
    return im


def screen():
    """Instrument panel: horizon, two gauges and a row of lit keys."""
    im = Image.new('RGBA', (16, 16), (44, 42, 46, 255))
    d = ImageDraw.Draw(im)
    d.rectangle((1, 1, 14, 9), (18, 26, 34, 255))
    d.line((2, 6, 13, 6), (228, 160, 72, 255))
    d.line((4, 4, 6, 6), (110, 190, 220, 255))
    d.line((9, 6, 11, 4), (110, 190, 220, 255))
    d.point((8, 3), (240, 230, 200, 255))
    for x in (2, 5, 8, 11):
        d.rectangle((x, 11, x + 1, 12), (214, 128, 48, 255) if x % 2 else (90, 150, 180, 255))
    d.line((1, 14, 14, 14), (74, 70, 74, 255))
    return im


def kit():
    """A strapped crate with a small winged craft stencilled on it."""
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle((1, 3, 14, 14), (112, 96, 76, 255), (48, 40, 34, 255))
    d.line((2, 4, 13, 4), (146, 126, 98, 255))
    d.line((2, 13, 13, 13), (84, 70, 56, 255))
    for x in (3, 12):
        d.line((x, 4, x, 13), (66, 60, 62, 255))
    d.rectangle((6, 1, 9, 2), (48, 40, 34, 255))
    d.line((7, 6, 7, 11), (236, 180, 88, 255))
    d.line((8, 6, 8, 11), (236, 180, 88, 255))
    d.line((5, 7, 10, 7), (236, 180, 88, 255))
    d.line((5, 9, 10, 9), (236, 180, 88, 255))
    return im


def box(start, end, up='#body', south='#body', rotation=None):
    faces = {side: {'texture': '#body'} for side in ('north', 'east', 'west', 'down')}
    faces['up'] = {'texture': up}
    faces['south'] = {'texture': south}
    if up == '#screen':
        faces['up']['uv'] = [0, 0, 16, 16]
    element = {'from': start, 'to': end, 'faces': faces}
    if rotation:
        element['rotation'] = rotation
    return element


def main():
    save(body(), 'block/helm_body.png')
    save(screen(), 'block/helm_screen.png')
    save(kit(), 'item/ship_kit.png')
    # front of the ship is north; the panel leans towards the pilot, who sits south of it
    write('models/block/helm.json', {
        'parent': 'minecraft:block/block',
        'textures': {'body': 'dune_ships:block/helm_body', 'screen': 'dune_ships:block/helm_screen',
                     'particle': 'dune_ships:block/helm_body'},
        'elements': [
            box([4, 0, 3], [12, 8, 9]),
            box([1, 8, 2], [15, 10, 13], up='#screen',
                rotation={'origin': [8, 9, 8], 'axis': 'x', 'angle': 22.5}),
            box([5, 9, 12], [6, 12, 13]),
            box([10, 9, 12], [11, 12, 13]),
        ]})
    write('blockstates/helm.json', {'variants': {
        'facing=' + side: {'model': 'dune_ships:block/helm', **({'y': y} if y else {})}
        for side, y in (('north', 0), ('east', 90), ('south', 180), ('west', 270))}})
    write('models/item/ship_kit.json', {'parent': 'minecraft:item/generated',
                                        'textures': {'layer0': 'dune_ships:item/ship_kit'}})
    for i, locale in enumerate(LOCALES):
        for key, values in TEXT.items():
            assert len(values) == len(LOCALES), key
            assert values[i].count('%s') == values[0].count('%s'), (key, locale)
        write('lang/%s.json' % locale, {key: values[i] for key, values in TEXT.items()})


if __name__ == '__main__':
    main()
