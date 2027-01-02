"""Writes the languages, recipes, loot, tags and small models of mods-src/dune-defenses, and its guide page.
Usage: python -X utf8 tools/defenses_mod_data.py"""
import json, os
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(REPO, 'mods-src', 'dune-defenses', 'src', 'main', 'resources')
BOOK = os.path.join(REPO, 'server', 'kubejs', 'assets', 'dune', 'patchouli_books', 'guide')
LANGS = ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']

TEXT = {
    'itemGroup.dune_defenses': [
        'Arrakis Defenses', "Défenses d'Arrakis", 'Verteidigung von Arrakis', 'Defensas de Arrakis', 'Difese di Arrakis',
        'Defesas de Arrakis', 'Obrona Arrakis', 'Оборона Арракиса', 'アラキスの防衛', '아라키스 방어 시설', '厄拉科斯防御'],
    'block.dune_defenses.turret_control': [
        'Turret Control', 'Commande de tourelle', 'Turmsteuerung', 'Control de torreta', 'Comando della torretta',
        'Controle da torre', 'Sterownik wieżyczki', 'Пульт турели', 'タレット制御盤', '포탑 제어 장치', '炮塔控制台'],
    'block.dune_defenses.turret_part': [
        'Turret', 'Tourelle', 'Geschützturm', 'Torreta', 'Torretta', 'Torre', 'Wieżyczka', 'Турель', 'タレット', '포탑', '炮塔'],
    'item.dune_defenses.turret_missile': [
        'Turret Missile', 'Missile de tourelle', 'Turmrakete', 'Misil de torreta', 'Missile da torretta', 'Míssil de torre',
        'Pocisk wieżyczki', 'Ракета турели', 'タレットミサイル', '포탑 미사일', '炮塔导弹'],
    'entity.dune_defenses.turret_missile': None,
    'house.dune_defenses.atreides': [
        'Atreides', 'Atréides', 'Atreides', 'Atreides', 'Atreides', 'Atreides', 'Atrydzi', 'Атрейдесы', 'アトレイデス', '아트레이데스', '厄崔迪'],
    'house.dune_defenses.harkonnen': [
        'Harkonnen', 'Harkonnen', 'Harkonnen', 'Harkonnen', 'Harkonnen', 'Harkonnen', 'Harkonnenowie', 'Харконнены', 'ハルコンネン', '하코넨', '哈克南'],
    'message.dune_defenses.plan': [
        'Plan shown: %s', 'Plan affiché : %s', 'Gezeigter Bauplan: %s', 'Plano mostrado: %s', 'Progetto mostrato: %s',
        'Planta exibida: %s', 'Pokazany plan: %s', 'Показан чертёж: %s', '表示中の設計図: %s', '표시된 설계도: %s', '显示的图纸：%s'],
    'message.dune_defenses.missing': [
        'Missing: %1$s at %2$s %3$s %4$s (layer %5$s)', 'Il manque : %1$s en %2$s %3$s %4$s (couche %5$s)',
        'Es fehlt: %1$s bei %2$s %3$s %4$s (Schicht %5$s)', 'Falta: %1$s en %2$s %3$s %4$s (capa %5$s)',
        'Manca: %1$s a %2$s %3$s %4$s (strato %5$s)', 'Falta: %1$s em %2$s %3$s %4$s (camada %5$s)',
        'Brakuje: %1$s na %2$s %3$s %4$s (warstwa %5$s)', 'Не хватает: %1$s на %2$s %3$s %4$s (слой %5$s)',
        '不足: %1$s（%2$s %3$s %4$s、%5$s段目）', '없음: %1$s, 위치 %2$s %3$s %4$s (%5$s층)', '缺少：%1$s，位于 %2$s %3$s %4$s（第 %5$s 层）'],
    'message.dune_defenses.turned': [
        'Turned the wrong way: %1$s at %2$s %3$s %4$s (layer %5$s)', 'Mal orienté : %1$s en %2$s %3$s %4$s (couche %5$s)',
        'Falsch gedreht: %1$s bei %2$s %3$s %4$s (Schicht %5$s)', 'Mal orientado: %1$s en %2$s %3$s %4$s (capa %5$s)',
        'Orientato male: %1$s a %2$s %3$s %4$s (strato %5$s)', 'Virado errado: %1$s em %2$s %3$s %4$s (camada %5$s)',
        'Źle obrócone: %1$s na %2$s %3$s %4$s (warstwa %5$s)', 'Неверно повёрнуто: %1$s на %2$s %3$s %4$s (слой %5$s)',
        '向きが違います: %1$s（%2$s %3$s %4$s、%5$s段目）', '방향이 틀림: %1$s, 위치 %2$s %3$s %4$s (%5$s층)', '方向错误：%1$s，位于 %2$s %3$s %4$s（第 %5$s 层）'],
    'message.dune_defenses.wrong': [
        '%6$s is in the way: %1$s is needed at %2$s %3$s %4$s (layer %5$s)',
        '%6$s est de trop : il faut %1$s en %2$s %3$s %4$s (couche %5$s)',
        '%6$s ist falsch: %1$s gehört nach %2$s %3$s %4$s (Schicht %5$s)',
        '%6$s sobra: hace falta %1$s en %2$s %3$s %4$s (capa %5$s)',
        '%6$s è di troppo: serve %1$s a %2$s %3$s %4$s (strato %5$s)',
        '%6$s está sobrando: é preciso %1$s em %2$s %3$s %4$s (camada %5$s)',
        '%6$s przeszkadza: potrzebne %1$s na %2$s %3$s %4$s (warstwa %5$s)',
        '%6$s мешает: нужно %1$s на %2$s %3$s %4$s (слой %5$s)',
        '%6$sではなく%1$sが必要です（%2$s %3$s %4$s、%5$s段目）',
        '%6$s 대신 %1$s 필요, 위치 %2$s %3$s %4$s (%5$s층)', '此处不应是%6$s，需要%1$s：%2$s %3$s %4$s（第 %5$s 层）'],
    'message.dune_defenses.left': [
        'Blocks to fix: %1$s (%2$s plan)', 'Blocs à corriger : %1$s (plan %2$s)', 'Zu korrigierende Blöcke: %1$s (Bauplan %2$s)',
        'Bloques por corregir: %1$s (plano %2$s)', 'Blocchi da correggere: %1$s (progetto %2$s)', 'Blocos a corrigir: %1$s (planta %2$s)',
        'Bloki do poprawy: %1$s (plan: %2$s)', 'Исправить блоков: %1$s (чертёж: %2$s)', '直すブロック: %1$s（設計図: %2$s）',
        '고칠 블록: %1$s개 (설계도: %2$s)', '待修正方块：%1$s（图纸：%2$s）'],
    'message.dune_defenses.covered': [
        'The head cannot rise: clear the block at %s %s %s', 'La tête ne peut pas sortir : dégagez le bloc en %s %s %s',
        'Der Kopf kann nicht ausfahren: Block bei %s %s %s entfernen', 'La cabeza no puede subir: quite el bloque en %s %s %s',
        'La testa non può salire: togliete il blocco a %s %s %s', 'A cabeça não pode subir: retire o bloco em %s %s %s',
        'Głowica nie może się wysunąć: usuń blok na %s %s %s', 'Башня не может подняться: уберите блок на %s %s %s',
        '砲塔が上がれません: %s %s %s のブロックを取り除いてください', '포탑이 올라올 수 없음: %s %s %s 블록을 치우세요', '炮头无法升起：请清除 %s %s %s 的方块'],
    'message.dune_defenses.assembled': [
        'Turret ready: %s', 'Tourelle prête : %s', 'Turm bereit: %s', 'Torreta lista: %s', 'Torretta pronta: %s', 'Torre pronta: %s',
        'Wieżyczka gotowa: %s', 'Турель готова: %s', 'タレット準備完了: %s', '포탑 준비 완료: %s', '炮塔就绪：%s'],
    'message.dune_defenses.stowing': [
        'The head goes down, then the blocks come back', 'La tête rentre, puis les blocs reviennent', 'Der Kopf fährt ein, dann kehren die Blöcke zurück',
        'La cabeza baja y luego vuelven los bloques', 'La testa rientra, poi tornano i blocchi', 'A cabeça desce e depois os blocos voltam',
        'Głowica się chowa, potem wrócą bloki', 'Башня опускается, затем вернутся блоки', '砲塔を格納し、ブロックを戻します', '포탑이 내려간 뒤 블록이 돌아옵니다', '炮头收回后方块会复原'],
    'message.dune_defenses.released': [
        'Turret dismantled, every block is back', 'Tourelle démontée, tous les blocs sont revenus', 'Turm zerlegt, alle Blöcke sind zurück',
        'Torreta desmontada, todos los bloques han vuelto', 'Torretta smontata, tutti i blocchi sono tornati', 'Torre desmontada, todos os blocos voltaram',
        'Wieżyczka rozłożona, wszystkie bloki wróciły', 'Турель разобрана, все блоки возвращены', 'タレットを分解し、全ブロックを戻しました', '포탑 해체 완료, 모든 블록이 돌아왔습니다', '炮塔已拆解，所有方块已复原'],
    'message.dune_defenses.status': [
        '%1$s turret: %2$s, missiles: %3$s', 'Tourelle %1$s : %2$s, missiles : %3$s', 'Turm %1$s: %2$s, Raketen: %3$s', 'Torreta %1$s: %2$s, misiles: %3$s',
        'Torretta %1$s: %2$s, missili: %3$s', 'Torre %1$s: %2$s, mísseis: %3$s', 'Wieżyczka (%1$s): %2$s, pociski: %3$s', 'Турель (%1$s): %2$s, ракеты: %3$s',
        'タレット（%1$s）: %2$s、ミサイル: %3$s', '포탑(%1$s): %2$s, 미사일: %3$s', '炮塔（%1$s）：%2$s，导弹：%3$s'],
    'status.dune_defenses.on_ship': [
        'idle on a ship', 'inactive sur un vaisseau', 'auf einem Schiff inaktiv', 'inactiva en una nave', 'inattiva su una nave', 'inativa em uma nave',
        'nieaktywna na statku', 'не работает на корабле', '船上では停止', '함선 위에서는 정지', '在飞船上停用'],
    'status.dune_defenses.slow': [
        'needs %s RPM', 'il faut %s tr/min', 'braucht %s U/min', 'necesita %s RPM', 'servono %s giri/min', 'precisa de %s RPM',
        'wymaga %s obr./min', 'нужно %s об/мин', '%s RPMが必要', '%s RPM 필요', '需要 %s RPM'],
    'status.dune_defenses.blocked': [
        'roof blocked', 'toit encombré', 'Dach versperrt', 'techo obstruido', 'tetto ostruito', 'teto obstruído', 'dach zablokowany', 'крыша перекрыта', '屋根がふさがっています', '지붕이 막힘', '顶部受阻'],
    'status.dune_defenses.empty': [
        'no missile', 'sans missile', 'keine Rakete', 'sin misiles', 'senza missili', 'sem mísseis', 'brak pocisków', 'нет ракет', 'ミサイルなし', '미사일 없음', '没有导弹'],
    'status.dune_defenses.firing': [
        'target in sight', 'cible en vue', 'Ziel in Sicht', 'objetivo a la vista', 'bersaglio in vista', 'alvo à vista', 'cel w zasięgu', 'цель обнаружена', '目標を捕捉', '목표 포착', '发现目标'],
    'status.dune_defenses.ready': [
        'on watch', 'en veille', 'wachsam', 'en guardia', 'di guardia', 'de vigia', 'czuwa', 'дежурит', '警戒中', '경계 중', '警戒中'],
    'tooltip.dune_defenses.raised': [
        'Held raised by redstone, it protects you.', 'Tenue sortie par la redstone, elle vous protège.', 'Von Redstone oben gehalten, schützt er Sie.', 'Mantenida fuera con redstone, te protege.', 'Tenuta fuori dalla redstone, ti protegge.', 'Mantida erguida por redstone, ela protege você.', 'Wysunięta na stałe sygnałem redstone, chroni cię.', 'Поднятая сигналом редстоуна, она защищает вас.', 'レッドストーン信号で出したままなら、守ってくれる。', '레드스톤 신호로 올려 두면 당신을 지켜 줍니다.', '用红石信号保持升起时，它能保护你。'],
    'tooltip.dune_defenses.stowed': [
        'Stowed, it may come out too late.', 'Rangée, elle peut arriver trop tard.', 'Eingefahren kommt er vielleicht zu spät.', 'Guardada, puede salir demasiado tarde.', 'Riposta, può uscire troppo tardi.', 'Recolhida, pode sair tarde demais.', 'Schowana, może wysunąć się za późno.', 'Убранная, она может подняться слишком поздно.', '格納中は、間に合わないことがある。', '내려 두면 너무 늦게 나올 수 있습니다.', '收起时，它可能来不及升起。'],
}
TEXT['entity.dune_defenses.turret_missile'] = TEXT['item.dune_defenses.turret_missile']

# name, then the first two pages
GUIDE = {
    'en_us': ('Roof Turret',
              'An anti-air turret that rises out of a roof. Set the turret control two blocks above the floor, then click it: the plan appears layer by layer, and a message names the next block. Rotation, 16 RPM or more, comes in by the low shaft, on the side you placed it from.$(br2)Sneak and click to change the plan: Atreides or Harkonnen.',
              'Plan complete: click to assemble. Put missiles in the two barrels of the base. The turret fires by itself at flying enemies, never at a player or their ship.$(br2)A redstone signal keeps it raised. Sneak and click to stow it and get every block back.'),
    'fr_fr': ('Tourelle de toit',
              "Une tourelle antiaérienne qui sort d'un toit. Posez la commande de tourelle deux blocs au-dessus du sol, puis cliquez : le plan apparaît couche par couche, et un message nomme le prochain bloc. La rotation, 16 tr/min ou plus, entre par l'arbre du bas, du côté où vous étiez.$(br2)Accroupi, un clic change le plan : Atréides ou Harkonnen.",
              'Plan complet : cliquez pour assembler. Mettez des missiles dans les deux tonneaux de la base. La tourelle tire seule sur les ennemis volants, jamais sur un joueur ni son vaisseau.$(br2)Un signal de redstone la garde sortie. Accroupi, un clic la range et vous rend tous les blocs.'),
    'de_de': ('Dachturm',
              'Ein Flugabwehrturm, der aus dem Dach fährt. Setzen Sie die Turmsteuerung zwei Blöcke über den Boden und klicken Sie: Der Bauplan erscheint Schicht für Schicht, eine Nachricht nennt den nächsten Block. Mindestens 16 U/min kommen durch die untere Welle auf Ihrer Seite.$(br2)Schleichen und klicken wechselt den Plan.',
              'Plan fertig: Klicken baut den Turm zusammen. Legen Sie Raketen in die zwei Fässer der Basis. Er schießt selbst auf fliegende Feinde, nie auf Spieler oder ihre Schiffe.$(br2)Ein Redstone-Signal hält ihn oben. Schleichen und klicken fährt ihn ein und gibt alle Blöcke zurück.'),
    'es_es': ('Torreta de tejado',
              'Una torreta antiaérea que sale del tejado. Ponga el control de torreta dos bloques sobre el suelo y haga clic: el plano aparece capa por capa y un mensaje nombra el siguiente bloque. La rotación, 16 RPM o más, entra por el eje de abajo, del lado donde estaba usted.$(br2)Agachado, un clic cambia el plano: Atreides o Harkonnen.',
              'Plano completo: haga clic para montarla. Ponga misiles en los dos barriles de la base. Dispara sola a los enemigos que vuelan, nunca a un jugador ni a su nave.$(br2)Una señal de redstone la mantiene fuera. Agachado, un clic la guarda y devuelve todos los bloques.'),
    'it_it': ('Torretta da tetto',
              "Una torretta antiaerea che esce dal tetto. Mettete il comando due blocchi sopra il suolo e cliccate: il progetto appare strato per strato, un messaggio indica il blocco successivo. La rotazione, 16 giri/min o più, entra dall'albero in basso, dal vostro lato.$(br2)Accovacciati, un clic cambia il progetto: Atreides o Harkonnen.",
              'Progetto completo: cliccate per assemblare. Mettete i missili nei due barili della base. Spara da sola ai nemici in volo, mai a un giocatore o alla sua nave.$(br2)Un segnale di redstone la tiene fuori. Accovacciati, un clic la ritira e restituisce tutti i blocchi.'),
    'pt_br': ('Torre de telhado',
              'Uma torre antiaérea que sai do telhado. Coloque o controle da torre dois blocos acima do chão e clique: a planta aparece camada por camada e uma mensagem diz o próximo bloco. A rotação, 16 RPM ou mais, entra pelo eixo de baixo, do lado em que você estava.$(br2)Agachado, um clique troca a planta: Atreides ou Harkonnen.',
              'Planta completa: clique para montar. Coloque mísseis nos dois barris da base. Ela atira sozinha nos inimigos voadores, nunca em um jogador nem em sua nave.$(br2)Um sinal de redstone a mantém erguida. Agachado, um clique a recolhe e devolve todos os blocos.'),
    'pl_pl': ('Wieżyczka dachowa',
              'Wieżyczka przeciwlotnicza wysuwana z dachu. Postaw sterownik dwa bloki nad podłogą i kliknij: plan pojawia się warstwa po warstwie, a komunikat podaje następny blok. Obroty, co najmniej 16 obr./min, wchodzą dolnym wałem od strony, z której go postawiono.$(br2)Kliknięcie w kucki zmienia plan: Atrydzi lub Harkonnenowie.',
              'Plan gotowy: kliknij, aby złożyć. Włóż pociski do dwóch beczek w podstawie. Sama strzela do latających wrogów, nigdy do gracza ani jego statku.$(br2)Sygnał redstone trzyma ją wysuniętą. Kliknięcie w kucki chowa ją i zwraca wszystkie bloki.'),
    'ru_ru': ('Турель на крыше',
              'Зенитная турель, которая выдвигается из крыши. Поставьте пульт турели на два блока выше пола и нажмите: чертёж появится слой за слоем, а сообщение назовёт следующий блок. Вращение, от 16 об/мин, подаётся через нижний вал с той стороны, где вы стояли.$(br2)Нажатие крадучись меняет чертёж: Атрейдесы или Харконнены.',
              'Чертёж готов: нажмите, чтобы собрать. Положите ракеты в две бочки основания. Турель сама стреляет по летающим врагам, но не по игрокам и их кораблям.$(br2)Сигнал редстоуна держит её поднятой. Нажатие крадучись убирает её и возвращает все блоки.'),
    'ja_jp': ('屋上タレット',
              '屋根からせり上がる対空タレットです。タレット制御盤を床から2ブロック上に置いてクリックすると、設計図が一段ずつ表示され、次に置くブロックが示されます。回転力（16 RPM以上）は置いたときに立っていた側の下の軸から入れます。$(br2)スニークしてクリックすると、設計図がアトレイデスとハルコンネンで切り替わります。',
              '設計図どおりに完成したらクリックで組み立てます。ミサイルは土台の2つの樽に入れます。飛ぶ敵だけを自動で撃ち、プレイヤーやその船は撃ちません。$(br2)レッドストーン信号で上がったままになります。スニークしてクリックすると格納し、全ブロックが戻ります。'),
    'ko_kr': ('지붕 포탑',
              '지붕에서 올라오는 대공 포탑입니다. 포탑 제어 장치를 바닥에서 두 블록 위에 놓고 클릭하면 설계도가 한 층씩 나타나고, 다음에 놓을 블록을 알려 줍니다. 회전력(16 RPM 이상)은 놓을 때 서 있던 쪽의 아래 축으로 들어갑니다.$(br2)웅크리고 클릭하면 설계도가 바뀝니다: 아트레이데스 또는 하코넨.',
              '설계도를 완성하면 클릭해 조립하세요. 미사일은 바닥의 통 두 개에 넣습니다. 날아다니는 적만 스스로 쏘며, 플레이어나 그 함선은 쏘지 않습니다.$(br2)레드스톤 신호가 있으면 올라온 채로 있습니다. 웅크리고 클릭하면 들어가고 모든 블록이 돌아옵니다.'),
    'zh_cn': ('屋顶炮塔',
              '从屋顶升起的防空炮塔。把炮塔控制台放在地面以上两格处，然后点击：图纸会逐层显示，消息会说明下一个方块。动力（不低于 16 RPM）从您放置时所站一侧底部的传动杆输入。$(br2)潜行点击可切换图纸：厄崔迪或哈克南。',
              '图纸完成后，点击即可组装。把导弹放进底座的两个木桶。炮塔会自动射击飞行的敌人，绝不射击玩家或其飞船。$(br2)红石信号会让它保持升起。潜行点击可收回炮塔，并取回所有方块。'),
}

# third page: when it protects, and when it may come too late
RAISED = {
    'en_us': 'Keep it raised when danger is near. A turret held raised by redstone is ready to fire. A stowed one must first come out, then aim: against a fast hunter-seeker, it may fire too late.$(br2)A lever or any steady redstone signal on the control is enough.',
    'fr_fr': "Gardez-la sortie quand le danger approche. Une tourelle tenue sortie par la redstone est prête à tirer. Rangée, elle doit d'abord sortir, puis viser : contre un chercheur-tueur, rapide, elle peut tirer trop tard.$(br2)Un levier ou tout signal de redstone continu sur la commande suffit.",
    'de_de': 'Halten Sie ihn oben, wenn Gefahr naht. Ein von Redstone oben gehaltener Turm ist schussbereit. Eingefahren muss er erst ausfahren und dann zielen: Gegen einen schnellen Jäger-Sucher schießt er vielleicht zu spät.$(br2)Ein Hebel oder ein anderes dauerhaftes Redstone-Signal an der Steuerung genügt.',
    'es_es': 'Mantenla fuera cuando se acerque el peligro. Una torreta que la redstone mantiene fuera está lista para disparar. Guardada, primero debe salir y luego apuntar: contra un cazador-buscador, rápido, puede disparar demasiado tarde.$(br2)Basta una palanca o cualquier señal de redstone continua en el control.',
    'it_it': 'Tienila fuori quando il pericolo è vicino. Una torretta tenuta fuori dalla redstone è pronta a sparare. Riposta, deve prima uscire e poi mirare: contro un veloce cercatore-assassino può sparare troppo tardi.$(br2)Basta una leva o un segnale di redstone continuo sul comando.',
    'pt_br': 'Mantenha-a erguida quando o perigo estiver perto. Uma torre mantida erguida por redstone está pronta para atirar. Recolhida, ela precisa primeiro sair e depois mirar: contra um caçador-buscador, rápido, pode atirar tarde demais.$(br2)Basta uma alavanca ou qualquer sinal de redstone contínuo no controle.',
    'pl_pl': 'Trzymaj ją wysuniętą, gdy zbliża się zagrożenie. Wieżyczka wysunięta na stałe sygnałem redstone jest gotowa do strzału. Schowana musi najpierw się wysunąć, a potem wycelować: wobec szybkiego łowcy-szukacza może strzelić za późno.$(br2)Wystarczy dźwignia lub inny stały sygnał redstone przy sterowniku.',
    'ru_ru': 'Держите её поднятой, когда опасность близко. Турель, поднятая сигналом редстоуна, готова стрелять. Убранная должна сначала подняться, затем прицелиться: против быстрого охотника-искателя она может выстрелить слишком поздно.$(br2)Достаточно рычага или любого постоянного сигнала редстоуна на блоке управления.',
    'ja_jp': '危険が近いときは出したままにしましょう。レッドストーン信号で出したままのタレットは、すぐに撃てます。格納中は、まず出て、それから狙うため、素早いハンター・シーカーには間に合わないことがあります。$(br2)制御ブロックにレバーなどで信号を送り続けるだけで十分です。',
    'ko_kr': '위험이 가까우면 올려 두세요. 레드스톤 신호로 올려 둔 포탑은 바로 쏠 수 있습니다. 내려 둔 포탑은 먼저 올라온 뒤 조준해야 하므로, 빠른 헌터 시커에게는 너무 늦게 쏠 수 있습니다.$(br2)제어 블록에 레버나 지속적인 레드스톤 신호만 있으면 됩니다.',
    'zh_cn': '危险临近时，请让它保持升起。用红石信号保持升起的炮塔随时可以开火。收起的炮塔要先升起再瞄准：面对快速的猎杀镖，可能来不及开火。$(br2)在控制方块上接一个拉杆或任何持续的红石信号即可。',
}

ICON = (  # the missile, upright: thick body and fins, lying down it reads as a sword
    '.......DD.......', '......DRRD......', '.....DRRRRD.....', '.....DRRRRD.....', '.....DSSSSD.....', '.....DLMMOD.....', '.....DLMMOD.....', '.....DLMMOD.....',
    '.....DSSSSD.....', '...DDDLMMODDD...', '..DSSDLMMODSSD..', '..DSTDLMMODSTD..', '..DSTDSSSSDSTD..', '..DTDDDAADDDTD..', '..DD..DYYD..DD..', '......DDDD......')
INK = {'D': (22, 25, 30), 'R': (178, 52, 40), 'L': (246, 240, 222), 'M': (208, 196, 168), 'O': (164, 150, 124), 'S': (80, 87, 92), 'T': (52, 58, 64), 'A': (232, 140, 40), 'Y': (252, 228, 156)}


def save(path, value):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(value, f, ensure_ascii=False, indent=1)
        f.write('\n')


def main():
    assets, data = os.path.join(RES, 'assets', 'dune_defenses'), os.path.join(RES, 'data')
    for i, lang in enumerate(LANGS):
        assert all(len(v) == len(LANGS) for v in TEXT.values())
        save(os.path.join(assets, 'lang', lang + '.json'), {key: value[i] for key, value in TEXT.items()})
        name, *pages = GUIDE[lang]
        save(os.path.join(BOOK, lang, 'entries', 'tourelle.json'), {
            'name': name, 'icon': 'dune_defenses:turret_control', 'category': 'dune:survie', 'sortnum': 6,
            'flag': 'mod:dune_defenses', 'pages': [{'type': 'patchouli:text', 'text': text} for text in (*pages, RAISED[lang])]})

    assert all(len(row) == 16 for row in ICON) and len(ICON) == 16
    icon = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for y, row in enumerate(ICON):
        for x, c in enumerate(row):
            if c != '.':
                icon.putpixel((x, y), INK[c] + (255,))
    os.makedirs(os.path.join(assets, 'textures', 'item'), exist_ok=True)
    icon.save(os.path.join(assets, 'textures', 'item', 'turret_missile.png'))
    save(os.path.join(assets, 'models', 'item', 'turret_missile.json'), {
        'parent': 'minecraft:item/generated', 'textures': {'layer0': 'dune_defenses:item/turret_missile'}})
    # drawn by the control block: only the dust of a broken part is seen
    save(os.path.join(assets, 'models', 'block', 'turret_part.json'), {'textures': {'particle': 'dune_defenses:block/control_side'}})
    save(os.path.join(assets, 'blockstates', 'turret_part.json'), {'variants': {'': {'model': 'dune_defenses:block/turret_part'}}})

    item = lambda i: {'item': i}
    save(os.path.join(data, 'dune_defenses', 'recipe', 'turret_control.json'), {
        'type': 'minecraft:crafting_shaped', 'category': 'misc', 'pattern': ['EPE', 'CBC', ' S '],
        'key': {'E': item('create:electron_tube'), 'P': item('create:precision_mechanism'), 'C': item('create:cogwheel'),
                'B': item('create:brass_casing'), 'S': item('create:shaft')},
        'result': {'id': 'dune_defenses:turret_control', 'count': 1}})
    save(os.path.join(data, 'dune_defenses', 'recipe', 'turret_missile.json'), {
        'type': 'minecraft:crafting_shaped', 'category': 'misc', 'pattern': [' I ', 'IGI', 'IEI'],
        'key': {'I': item('create:iron_sheet'), 'G': item('minecraft:gunpowder'), 'E': item('create:electron_tube')},
        'result': {'id': 'dune_defenses:turret_missile', 'count': 4}})
    save(os.path.join(data, 'dune_defenses', 'loot_table', 'blocks', 'turret_control.json'), {
        'type': 'minecraft:block', 'pools': [{'rolls': 1, 'bonus_rolls': 0, 'conditions': [{'condition': 'minecraft:survives_explosion'}],
                                              'entries': [{'type': 'minecraft:item', 'name': 'dune_defenses:turret_control'}]}]})
    both = {'replace': False, 'values': ['dune_defenses:turret_control', 'dune_defenses:turret_part']}
    save(os.path.join(data, 'minecraft', 'tags', 'block', 'mineable', 'pickaxe.json'), both)
    save(os.path.join(data, 'create', 'tags', 'block', 'non_movable.json'), both)
    save(os.path.join(data, 'dune_defenses', 'tags', 'entity_type', 'air_foes.json'), {
        'replace': False, 'values': ['minecraft:phantom', 'minecraft:ghast', 'minecraft:vex', 'minecraft:wither']})
    print('written:', len(LANGS), 'languages,', len(TEXT), 'keys')


if __name__ == '__main__':
    main()
