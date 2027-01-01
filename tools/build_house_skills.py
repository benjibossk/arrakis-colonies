"""Skill tree of each House (Pufferfish's Skills), generated: edit this file, never the json.

    python -X utf8 tools/build_house_skills.py [--check]

Writes the categories house_<house> next to the common tree (build_common_skills.py), and the keys dune.hskill.* of the 11 languages.
A tree is locked until the oath; its points come from the story and the war (server_scripts/dune_house_skills.js).
Effects: `attr` lines are attributes, `tag` lines are read by our scripts (houseSkill in dune_house_skills.js).
"""
import json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'server/kubejs'
CATS = ROOT / 'data/dune/puffish_skills'
LANG = ROOT / 'assets/dune/lang'
LANGS = ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pl_pl', 'pt_br', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']

G, P = 'minecraft:generic.', 'minecraft:player.'
# effect: reward, then its text in the order of LANGS
EFFECTS = {
    'hp4': (('attr', G + 'max_health', 4, 'addition'), ['+2 hearts.', '+2 cœurs.', '+2 Herzen.', '+2 corazones.', '+2 cuori.', '+2 serca.', '+2 corações.', '+2 сердца.', '最大体力がハート2個分増える。', '최대 체력 하트 +2.', '+2 颗心。']),
    'dmg1': (('attr', G + 'attack_damage', 1, 'addition'), ['+1 attack damage.', '+1 dégât d\'attaque.', '+1 Angriffsschaden.', '+1 de daño de ataque.', '+1 danno d\'attacco.', '+1 do obrażeń.', '+1 de dano de ataque.', '+1 к урону.', '攻撃ダメージ+1。', '공격 피해 +1.', '攻击伤害 +1。']),
    'aspd': (('attr', G + 'attack_speed', 0.1, 'multiply_base'), ['+10% attack speed.', '+10 % de vitesse d\'attaque.', '+10 % Angriffstempo.', '+10 % de velocidad de ataque.', '+10% velocità d\'attacco.', '+10% szybkości ataku.', '+10% de velocidade de ataque.', '+10% к скорости атаки.', '攻撃速度+10%。', '공격 속도 +10%.', '攻击速度 +10%。']),
    'spd': (('attr', G + 'movement_speed', 0.05, 'multiply_base'), ['+5% movement speed.', '+5 % de vitesse de déplacement.', '+5 % Lauftempo.', '+5 % de velocidad de movimiento.', '+5% velocità di movimento.', '+5% szybkości ruchu.', '+5% de velocidade de movimento.', '+5% к скорости движения.', '移動速度+5%。', '이동 속도 +5%.', '移动速度 +5%。']),
    'arm2': (('attr', G + 'armor', 2, 'addition'), ['+2 armor.', '+2 d\'armure.', '+2 Rüstung.', '+2 de armadura.', '+2 armatura.', '+2 pancerza.', '+2 de armadura.', '+2 к броне.', '防御力+2。', '방어력 +2.', '护甲 +2。']),
    'kb': (('attr', G + 'knockback_resistance', 0.2, 'addition'), ['Knocked back 20% less.', 'Recul subi réduit de 20 %.', '20 % weniger Rückstoß.', '20 % menos de retroceso.', 'Contraccolpo subito -20%.', 'Odrzut mniejszy o 20%.', '20% menos de repulsão.', 'Отбрасывание меньше на 20%.', '受けるノックバック-20%。', '받는 밀치기 -20%.', '受到的击退 -20%。']),
    'mine': (('attr', P + 'block_break_speed', 0.15, 'multiply_base'), ['+15% mining speed.', '+15 % de vitesse de minage.', '+15 % Abbautempo.', '+15 % de velocidad de minado.', '+15% velocità di scavo.', '+15% szybkości kopania.', '+15% de velocidade de mineração.', '+15% к скорости добычи.', '採掘速度+15%。', '채굴 속도 +15%.', '挖掘速度 +15%。']),
    'fall': (('attr', G + 'safe_fall_distance', 3, 'addition'), ['Falls hurt from 3 blocks higher.', 'Les chutes blessent 3 blocs plus haut.', 'Stürze verletzen erst 3 Blöcke höher.', 'Las caídas dañan 3 bloques más arriba.', 'Le cadute feriscono da 3 blocchi più in alto.', 'Upadek rani dopiero od 3 bloków wyżej.', 'Quedas só ferem 3 blocos mais acima.', 'Падение ранит с высоты на 3 блока больше.', '落下ダメージを受ける高さが3ブロック伸びる。', '낙하 피해를 받는 높이가 3블록 늘어난다.', '安全坠落高度 +3 格。']),
    'sneak': (('attr', P + 'sneaking_speed', 0.3, 'multiply_base'), ['+30% speed while sneaking.', '+30 % de vitesse accroupi.', '+30 % Tempo beim Schleichen.', '+30 % de velocidad agachado.', '+30% velocità da accovacciato.', '+30% szybkości skradania.', '+30% de velocidade agachado.', '+30% к скорости крадучись.', 'しゃがみ移動速度+30%。', '웅크린 채 이동 속도 +30%.', '潜行速度 +30%。']),
    'reach': (('attr', P + 'block_interaction_range', 1, 'addition'), ['Reach blocks 1 block further.', 'Atteint les blocs 1 bloc plus loin.', 'Blöcke 1 Block weiter erreichbar.', 'Alcanza bloques 1 bloque más lejos.', 'Raggiunge i blocchi 1 blocco più lontano.', 'Zasięg do bloków większy o 1.', 'Alcança blocos 1 bloco mais longe.', 'Досягаемость блоков больше на 1.', 'ブロックに届く距離+1。', '블록 도달 거리 +1.', '方块触及距离 +1 格。']),
    'heat': (('attr', 'legendarysurvivaloverhaul:heat_resistance', 1, 'addition'), ['Stands the heat better.', 'Supporte mieux la chaleur.', 'Verträgt Hitze besser.', 'Soporta mejor el calor.', 'Sopporta meglio il caldo.', 'Lepiej znosi upał.', 'Suporta melhor o calor.', 'Лучше переносит жару.', '暑さに強くなる。', '더위를 더 잘 견딘다.', '更耐炎热。']),
    'water': (('tag', 'water'), ['On Arrakis, gives back a little thirst every 10 minutes.', 'Sur Arrakis, rend un peu de soif toutes les 10 minutes.', 'Auf Arrakis stillt sich alle 10 Minuten etwas Durst.', 'En Arrakis, recupera algo de sed cada 10 minutos.', 'Su Arrakis, recupera un po\' di sete ogni 10 minuti.', 'Na Arrakis co 10 minut gasi trochę pragnienia.', 'Em Arrakis, recupera um pouco da sede a cada 10 minutos.', 'На Арракисе каждые 10 минут немного утоляет жажду.', 'アラキスで10分ごとに渇きが少し癒える。', '아라키스에서 10분마다 갈증이 조금 풀린다.', '在厄拉科斯，每 10 分钟恢复少许口渴值。']),
    'noise': (('tag', 'noise'), ['Your steps on the sand make 25% less noise.', 'Vos pas sur le sable font 25 % de bruit en moins.', 'Deine Schritte im Sand sind 25 % leiser.', 'Tus pasos en la arena hacen un 25 % menos de ruido.', 'I tuoi passi sulla sabbia fanno il 25% di rumore in meno.', 'Twoje kroki na piasku są o 25% cichsze.', 'Seus passos na areia fazem 25% menos barulho.', 'Шаги по песку тише на 25%.', '砂の上の足音が25%小さくなる。', '모래 위 발소리가 25% 줄어든다.', '沙地上的脚步声减少 25%。']),
    'camp': (('tag', 'camp'), ['Enemy camps settle near you less often.', 'Les camps ennemis s\'installent moins souvent près de vous.', 'Feindliche Lager entstehen seltener in deiner Nähe.', 'Los campamentos enemigos se instalan menos cerca de ti.', 'Gli accampamenti nemici sorgono meno spesso vicino a te.', 'Wrogie obozy rzadziej powstają w pobliżu.', 'Acampamentos inimigos surgem menos perto de você.', 'Вражеские лагеря реже появляются рядом.', '敵の野営地が近くにできにくくなる。', '적 야영지가 근처에 덜 생긴다.', '敌方营地更少出现在你附近。']),
    'price': (('tag', 'price'), ['Caravans ask 10% less spice.', 'Les caravanes demandent 10 % d\'épice en moins.', 'Karawanen verlangen 10 % weniger Spice.', 'Las caravanas piden un 10 % menos de especia.', 'Le carovane chiedono il 10% di spezia in meno.', 'Karawany żądają o 10% mniej przyprawy.', 'As caravanas pedem 10% menos especiaria.', 'Караваны просят на 10% меньше специи.', '隊商の求めるスパイスが10%減る。', '대상이 요구하는 스파이스가 10% 줄어든다.', '商队索要的香料减少 10%。']),
}

# House: icon of the tree, background, six skills (id, icon, effects, title in the order of LANGS).
# Shape: root, two branches of two, and the last one, which costs 2 points and hangs from both branches.
TREES = {
    'atreides': ('minecraft:green_banner', 'dark_prismarine', [
        ('honour', 'minecraft:shield', ['hp4'], ['Honour of the Duke', 'Honneur du Duc', 'Ehre des Herzogs', 'Honor del Duque', 'Onore del Duca', 'Honor Księcia', 'Honra do Duque', 'Честь герцога', '公爵の名誉', '공작의 명예', '公爵的荣誉']),
        ('drill', 'minecraft:iron_sword', ['aspd'], ['Halleck\'s drill', 'Leçons de Halleck', 'Hallecks Drill', 'Lecciones de Halleck', 'Lezioni di Halleck', 'Musztra Hallecka', 'Lições de Halleck', 'Выучка Халлека', 'ハレックの稽古', '할렉의 훈련', '哈莱克的操练']),
        ('guard', 'minecraft:iron_chestplate', ['arm2'], ['House guard', 'Garde de la Maison', 'Hauswache', 'Guardia de la Casa', 'Guardia della Casata', 'Straż Rodu', 'Guarda da Casa', 'Гвардия Дома', '家の衛兵', '가문의 근위', '家族卫队']),
        ('alliances', 'minecraft:writable_book', ['price'], ['Fair dealings', 'Parole tenue', 'Ehrlicher Handel', 'Trato justo', 'Patti onesti', 'Uczciwy handel', 'Trato justo', 'Честная сделка', '誠実な取引', '정직한 거래', '公平交易']),
        ('desert', 'dune:literjon', ['water'], ['Desert power', 'Puissance du désert', 'Wüstenmacht', 'Poder del desierto', 'Potere del deserto', 'Potęga pustyni', 'Poder do deserto', 'Сила пустыни', '砂漠の力', '사막의 힘', '沙漠之力']),
        ('muaddib', 'minecraft:rabbit_foot', ['noise', 'spd'], ['Muad\'Dib', 'Muad\'Dib', 'Muad\'Dib', 'Muad\'Dib', 'Muad\'Dib', 'Muad\'Dib', 'Muad\'Dib', 'Муад\'Диб', 'ムアディブ', '무앗딥', '穆阿迪布'])]),
    'harkonnen': ('minecraft:black_banner', 'blackstone', [
        ('fear', 'minecraft:iron_axe', ['dmg1'], ['Rule by fear', 'Régner par la peur', 'Herrschaft der Furcht', 'Gobernar por el miedo', 'Regnare con la paura', 'Rządy strachu', 'Reinar pelo medo', 'Власть страха', '恐怖による支配', '공포의 지배', '恐惧统治']),
        ('arena', 'minecraft:netherite_sword', ['aspd'], ['Arena of Giedi Prime', 'Arène de Giedi Prime', 'Arena von Giedi Primus', 'Arena de Giedi Prime', 'Arena di Giedi Primo', 'Arena Giedi Prime', 'Arena de Giedi Prime', 'Арена Гьеди Прайм', 'ジエディ・プライムの闘技場', '지에디 프라임의 투기장', '羯地主星竞技场']),
        ('brute', 'minecraft:iron_boots', ['kb'], ['Beast', 'La Bête', 'Bestie', 'La Bestia', 'La Bestia', 'Bestia', 'A Fera', 'Зверь', '野獣', '야수', '野兽']),
        ('quota', 'minecraft:iron_pickaxe', ['mine'], ['Above the quota', 'Au-delà du quota', 'Über dem Soll', 'Más que la cuota', 'Oltre la quota', 'Ponad normę', 'Acima da cota', 'Сверх нормы', 'ノルマ超え', '할당량 초과', '超额完成']),
        ('suspensors', 'minecraft:feather', ['fall'], ['Suspensors', 'Suspenseurs', 'Suspensoren', 'Suspensores', 'Sospensori', 'Suspensory', 'Suspensores', 'Силовая подвеска', 'サスペンサー', '서스펜서', '悬浮器']),
        ('heir', 'minecraft:wither_skeleton_skull', ['dmg1', 'hp4'], ['Heir of the Baron', 'Héritier du Baron', 'Erbe des Barons', 'Heredero del Barón', 'Erede del Barone', 'Dziedzic Barona', 'Herdeiro do Barão', 'Наследник барона', '男爵の後継者', '남작의 후계자', '男爵的继承人'])]),
    'corrino': ('minecraft:yellow_banner', 'cut_copper', [
        ('throne', 'minecraft:golden_helmet', ['arm2'], ['Golden Lion Throne', 'Trône du Lion d\'or', 'Thron des Goldenen Löwen', 'Trono del León Dorado', 'Trono del Leone d\'Oro', 'Tron Złotego Lwa', 'Trono do Leão Dourado', 'Трон Золотого Льва', '黄金獅子の玉座', '황금 사자 옥좌', '金狮宝座']),
        ('salusa', 'minecraft:blaze_powder', ['heat'], ['Hell of Salusa', 'Enfer de Salusa', 'Hölle von Salusa', 'Infierno de Salusa', 'Inferno di Salusa', 'Piekło Salusy', 'Inferno de Salusa', 'Ад Салузы', 'サルサの地獄', '살루사의 지옥', '萨鲁撒地狱']),
        ('blade', 'minecraft:diamond_sword', ['dmg1'], ['Blade of the legion', 'Lame de la légion', 'Klinge der Legion', 'Hoja de la legión', 'Lama della legione', 'Ostrze legionu', 'Lâmina da legião', 'Клинок легиона', '軍団の刃', '군단의 칼날', '军团之刃']),
        ('choam', 'dune:solari', ['price'], ['CHOAM shares', 'Parts de la CHOM', 'MAFEA-Anteile', 'Acciones de la CHOAM', 'Quote della CHOAM', 'Udziały w KHOAM', 'Ações da CHOAM', 'Доли КАНИКТ', 'CHOAMの株', '초암 지분', '宇联商会股份']),
        ('decree', 'minecraft:paper', ['camp'], ['Imperial safe-conduct', 'Sauf-conduit impérial', 'Kaiserlicher Geleitbrief', 'Salvoconducto imperial', 'Salvacondotto imperiale', 'Cesarski glejt', 'Salvo-conduto imperial', 'Императорская грамота', '皇帝の通行証', '황제의 통행증', '皇家通行令']),
        ('sardaukar', 'minecraft:netherite_chestplate', ['dmg1', 'arm2'], ['Sardaukar', 'Sardaukar', 'Sardaukar', 'Sardaukar', 'Sardaukar', 'Sardaukarzy', 'Sardaukar', 'Сардаукар', 'サルダウカー', '사다우카', '萨多卡'])]),
    'fremen': ('minecraft:orange_banner', 'sandstone', [
        ('sandwalk', 'minecraft:sand', ['noise'], ['Sandwalk', 'Marche des sables', 'Sandgang', 'Paso de arena', 'Passo della sabbia', 'Piaskowy krok', 'Passo da areia', 'Песчаный шаг', '砂歩き', '모래 걸음', '沙行步']),
        ('crysknife', 'dune:lame_kindjal', ['dmg1'], ['Knife fighter', 'Combat au couteau', 'Messerkämpfer', 'Luchador de cuchillo', 'Lotta col coltello', 'Walka na noże', 'Luta de faca', 'Ножевой бой', 'ナイフ使い', '칼잡이', '刀斗']),
        ('raid', 'minecraft:leather_boots', ['spd'], ['Razzia', 'Razzia', 'Razzia', 'Razia', 'Razzia', 'Razzia', 'Razia', 'Набег', '襲撃', '기습', '突袭']),
        ('water', 'dune:literjon', ['water'], ['Water discipline', 'Discipline de l\'eau', 'Wasserdisziplin', 'Disciplina del agua', 'Disciplina dell\'acqua', 'Dyscyplina wody', 'Disciplina da água', 'Дисциплина воды', '水の規律', '물의 규율', '用水之律']),
        ('sun', 'minecraft:leather_chestplate', ['heat'], ['Child of the sun', 'Enfant du soleil', 'Kind der Sonne', 'Hijo del sol', 'Figlio del sole', 'Dziecko słońca', 'Filho do sol', 'Дитя солнца', '太陽の子', '태양의 아이', '太阳之子']),
        ('naib', 'dunemm:spice', ['noise2', 'hp4'], ['Naib', 'Naib', 'Naib', 'Naib', 'Naib', 'Naib', 'Naib', 'Наиб', 'ナイブ', '나이브', '耐布'])]),
    'smugglers': ('minecraft:cyan_banner', 'deepslate_bricks', [
        ('deal', 'dune:solari', ['price'], ['Eye for a deal', 'Le sens des affaires', 'Nase fürs Geschäft', 'Ojo para el trato', 'Fiuto per gli affari', 'Smykałka do interesów', 'Faro para negócios', 'Нюх на сделку', '商才', '거래의 눈', '生意眼光']),
        ('shadow', 'minecraft:ink_sac', ['sneak'], ['In the shadows', 'Dans l\'ombre', 'Im Schatten', 'En la sombra', 'Nell\'ombra', 'W cieniu', 'Nas sombras', 'В тени', '影の中', '그림자 속', '隐入阴影']),
        ('getaway', 'minecraft:sugar', ['spd'], ['Quick getaway', 'Fuite rapide', 'Schnelle Flucht', 'Huida rápida', 'Fuga rapida', 'Szybka ucieczka', 'Fuga rápida', 'Быстрый отход', '素早い逃走', '빠른 도주', '迅速脱身']),
        ('hideout', 'minecraft:spyglass', ['camp'], ['Unlisted hideout', 'Repaire inconnu', 'Geheimes Versteck', 'Guarida secreta', 'Covo segreto', 'Tajna kryjówka', 'Esconderijo secreto', 'Тайное убежище', '秘密の隠れ家', '비밀 은신처', '秘密藏身处']),
        ('hands', 'minecraft:tripwire_hook', ['reach'], ['Long hands', 'Le bras long', 'Lange Finger', 'Manos largas', 'Mani lunghe', 'Długie ręce', 'Mãos compridas', 'Длинные руки', '長い手', '긴 손', '长手']),
        ('king', 'minecraft:chest', ['noise', 'hp4'], ['King of the canyon', 'Roi du canyon', 'König der Schlucht', 'Rey del cañón', 'Re del canyon', 'Król kanionu', 'Rei do cânion', 'Король каньона', '峡谷の王', '협곡의 왕', '峡谷之王'])]),
    'bene_gesserit': ('minecraft:purple_banner', 'obsidian', [
        ('bindu', 'minecraft:string', ['fall'], ['Balance of the body', 'Équilibre du corps', 'Gleichgewicht des Körpers', 'Equilibrio del cuerpo', 'Equilibrio del corpo', 'Równowaga ciała', 'Equilíbrio do corpo', 'Равновесие тела', '身体の均衡', '몸의 균형', '身体平衡']),
        ('weirding', 'minecraft:golden_sword', ['aspd'], ['Weirding way', 'Art étrange', 'Zauberkampf', 'Arte extraño', 'Arte magica', 'Dziwna sztuka', 'Arte estranha', 'Колдовской бой', '異様な戦い方', '기이한 전투술', '诡异之道']),
        ('unheard', 'minecraft:white_wool', ['noise'], ['Unheard', 'Sans bruit', 'Ungehört', 'Sin ser oída', 'Non udita', 'Niesłyszana', 'Sem ser ouvida', 'Неслышная', '聞こえぬ者', '들리지 않는 자', '无声']),
        ('missionaria', 'minecraft:book', ['camp'], ['Missionaria Protectiva', 'Missionaria Protectiva', 'Missionaria Protectiva', 'Missionaria Protectiva', 'Missionaria Protectiva', 'Missionaria Protectiva', 'Missionaria Protectiva', 'Миссионария Протектива', 'ミッショナリア・プロテクティヴァ', '미셔나리아 프로텍티바', '护使团']),
        ('truth', 'minecraft:ender_eye', ['price'], ['Truthsense', 'Sens de la vérité', 'Wahrsinn', 'Sentido de la verdad', 'Senso della verità', 'Zmysł prawdy', 'Senso da verdade', 'Чувство правды', '真実の感覚', '진실 감각', '真言感知']),
        ('mother', 'minecraft:potion', ['hp4', 'water'], ['Reverend Mother', 'Révérende Mère', 'Ehrwürdige Mutter', 'Reverenda Madre', 'Reverenda Madre', 'Matka Wielebna', 'Reverenda Madre', 'Преподобная Мать', '教母', '대모', '圣母'])]),
}
# The Naib already walks softly: a second tag, same text, so that both skills count
EFFECTS['noise2'] = (('tag', 'noise2'), EFFECTS['noise'][1])

TEXTS = {
    'description': ['The way of your House. Points come from its story and from the orders you carry out in the war.', 'La voie de votre Maison. Les points viennent de son histoire et des ordres accomplis dans la guerre.', 'Der Weg deines Hauses. Punkte bringen seine Geschichte und ausgeführte Kriegsbefehle.', 'El camino de tu Casa. Los puntos vienen de su historia y de las órdenes cumplidas en la guerra.', 'La via della tua Casata. I punti vengono dalla sua storia e dagli ordini eseguiti in guerra.', 'Droga twojego Rodu. Punkty daje jego historia i rozkazy wykonane na wojnie.', 'O caminho da sua Casa. Os pontos vêm da história dela e das ordens cumpridas na guerra.', 'Путь вашего Дома. Очки дают его история и выполненные приказы войны.', '家の道。ポイントは家の物語と、戦争で果たした命令から得られる。', '가문의 길. 포인트는 가문의 이야기와 전쟁에서 수행한 명령으로 얻는다.', '你家族之道。点数来自家族故事和战争中完成的命令。'],
    'point': ['New House skill point. Open the skills with %s. (gamepad: D-pad right)', 'Nouveau point de compétence de la Maison. Ouvrez les compétences avec %s. (manette : croix droite)', 'Neuer Fertigkeitspunkt des Hauses. Fertigkeiten öffnen mit %s. (Gamepad: Steuerkreuz rechts)', 'Nuevo punto de habilidad de la Casa. Abre las habilidades con %s. (mando: cruceta derecha)', 'Nuovo punto abilità della Casata. Apri le abilità con %s. (gamepad: croce destra)', 'Nowy punkt umiejętności Rodu. Otwórz umiejętności klawiszem %s. (pad: krzyżak w prawo)', 'Novo ponto de habilidade da Casa. Abra as habilidades com %s. (controle: direcional direito)', 'Новое очко навыка Дома. Навыки открываются клавишей %s. (геймпад: крестовина вправо)', '家のスキルポイントを獲得。%sでスキルを開く。 (パッド: 十字キー右)', '가문 기술 포인트를 얻었다. %s 키로 기술을 연다. (패드: 십자 키 오른쪽)', '获得新的家族技能点。按 %s 打开技能。 (手柄: 十字键右)'],
}
POS = [(-90, 0), (-30, -30), (30, -30), (-30, 30), (30, 30), (90, 0)]
LINKS = [(0, 1), (1, 2), (0, 3), (3, 4), (2, 5), (4, 5)]


def reward(spec):
    if spec[0] == 'tag':
        return {'type': 'puffish_skills:tag', 'data': {'tag': 'dune_sk_' + spec[1]}}
    return {'type': 'puffish_skills:attribute', 'data': {'attribute': spec[1], 'value': spec[2], 'operation': spec[3]}}


def icon(item):
    return {'type': 'item', 'data': {'item': item}}


def build():
    """{path: json object} of every generated category, and {language: {key: text}}."""
    files, texts = {}, {l: {} for l in LANGS}

    def say(key, values):
        assert len(values) == len(LANGS), key
        for l, v in zip(LANGS, values):
            texts[l]['dune.hskill.' + key] = v

    for k, v in TEXTS.items():
        say(k, v)
    for k, (_, v) in EFFECTS.items():
        if k != 'noise2':
            say('fx.' + k, v)
    for house, (flag, back, skills) in TREES.items():
        d = CATS / 'categories' / ('house_' + house)
        defs = {}
        for i, (sid, item, fx, title) in enumerate(skills):
            say(f'{house}.{sid}', title)
            parts = [{'translate': 'dune.hskill.fx.' + ('noise' if f == 'noise2' else f)} for f in fx]
            desc = parts[0] if len(parts) == 1 else {'text': '', 'extra': [parts[0], {'text': '\n'}, parts[1]]}
            defs[sid] = {'title': {'translate': f'dune.hskill.{house}.{sid}'}, 'description': desc, 'icon': icon(item),
                         'frame': {'type': 'advancement', 'data': {'frame': 'challenge' if i == 5 else 'task'}},
                         'rewards': [reward(EFFECTS[f][0]) for f in fx], 'cost': 2 if i == 5 else 1}
        ids = [s[0] for s in skills]
        nodes = {s: {'x': POS[i][0], 'y': POS[i][1], 'definition': s} for i, s in enumerate(ids)}
        nodes[ids[0]]['root'] = True
        files[d / 'category.json'] = {'title': {'translate': 'dune.house.' + house}, 'description': {'translate': 'dune.hskill.description'},
                                      'icon': icon(flag), 'background': f'minecraft:textures/block/{back}.png',
                                      'unlocked_by_default': False, 'starting_points': 0}
        files[d / 'definitions.json'] = defs
        files[d / 'skills.json'] = nodes
        files[d / 'connections.json'] = {'normal': {'bidirectional': [[ids[a], ids[b]] for a, b in LINKS]}}
    conf = json.loads((CATS / 'config.json').read_text(encoding='utf8'))
    conf['categories'] = ['house_' + h for h in TREES] + [c for c in conf['categories'] if not c.startswith('house_')]
    files[CATS / 'config.json'] = conf
    return files, texts


def main():
    check, stale = '--check' in sys.argv, []
    files, texts = build()
    out = {p: json.dumps(o, ensure_ascii=False, indent=2) + '\n' for p, o in files.items()}
    for l in LANGS:
        p = LANG / f'{l}.json'
        old = json.loads(p.read_text(encoding='utf8'))
        new = {k: v for k, v in old.items() if not k.startswith('dune.hskill.')} | texts[l]
        if new != old:
            out[p] = json.dumps(new, ensure_ascii=False, indent=2) + '\n'
    for p, t in out.items():
        if p.exists() and p.read_text(encoding='utf8') == t:
            continue
        stale.append(p)
        if not check:
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(t, encoding='utf8', newline='\n')
    print(f'{len(TREES)} trees, {sum(len(t[2]) for t in TREES.values())} skills, {len(stale)} file(s) {"stale" if check else "written"}')
    return 1 if check and stale else 0


if __name__ == '__main__':
    sys.exit(main())
