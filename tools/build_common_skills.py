"""The common skill tree (Pufferfish's Skills), generated: edit this file, never the json.

    python -X utf8 tools/build_common_skills.py [--check]

One tree for everybody, beside the tree of each House (build_house_skills.py), which does not change.
Five branches of six skills: craft, explore, fight, trade, build. The whole tree costs 50 points and a player spends
25 at most (`spent_points_limit`, kept by the mod itself): two players side by side do not look alike.
Writes the category dune:common and the keys dune.skill.* of the 11 languages.
Effects: `attr` lines are attributes, `tag` lines are read by our scripts (commonSkill in dune_common_skills.js),
`raw` lines are tags older than this tree (dune_prana.js, dune_voix.js and the voice mod).
"""
import json, sys

from build_house_skills import CATS, LANG, LANGS, G, P, icon

CAP = 25        # levels to earn, and points to spend
LIMIT = 'min(40 + 30 * level ^ 1.1, 1200)'  # experience for the next level: about 12 800 in all

def attr(name, value, multiply=False):
    return {'type': 'puffish_skills:attribute', 'data': {'attribute': name, 'value': value, 'operation': 'multiply_base' if multiply else 'addition'}}


def raw(tag):
    return {'type': 'puffish_skills:tag', 'data': {'tag': tag}}


def tag(name):
    return raw('dune_cs_' + name)


TITLE = ['Skills', 'Compétences', 'Fertigkeiten', 'Habilidades', 'Abilità', 'Umiejętności', 'Habilidades', 'Навыки', 'スキル', '기술', '技能']
ABOUT = ['One tree for everyone. Playing earns 25 points, half of the tree: choose your branches.', 'Un seul arbre pour tous. Jouer rapporte 25 points, la moitié de l\'arbre : choisissez vos branches.', 'Ein Baum für alle. Spielen bringt 25 Punkte, die Hälfte des Baums: Wählt eure Zweige.', 'Un solo árbol para todos. Jugar da 25 puntos, la mitad del árbol: elige tus ramas.', 'Un solo albero per tutti. Giocando si ottengono 25 punti, metà dell\'albero: scegli i tuoi rami.', 'Jedno drzewo dla wszystkich. Gra daje 25 punktów, połowę drzewa: wybierz swoje gałęzie.', 'Uma só árvore para todos. Jogar rende 25 pontos, metade da árvore: escolha seus ramos.', 'Одно древо для всех. Игра приносит 25 очков, половину древа: выбирайте свои ветви.', '全員共通のツリー。遊んで得られるのは25ポイント、ツリーの半分。枝を選ぼう。', '모두가 함께 쓰는 나무. 플레이로 얻는 점수는 25점, 나무의 절반이다. 가지를 골라라.', '所有人共用一棵技能树。游玩可得25点，仅够半棵树：请选择分支。']

BACK = ['The common tree gives you back %s points from the old schools. Open the skills with %s. Your next levels first repay these points.', 'L\'arbre commun vous rend %s points des anciennes écoles. Ouvrez les compétences avec %s. Vos prochains niveaux remboursent d\'abord ces points.', 'Der gemeinsame Baum gibt dir %s Punkte der alten Schulen zurück. Fertigkeiten öffnen mit %s. Deine nächsten Stufen zahlen zuerst diese Punkte ab.', 'El árbol común te devuelve %s puntos de las antiguas escuelas. Abre las habilidades con %s. Tus próximos niveles pagan primero esos puntos.', 'L\'albero comune ti restituisce %s punti delle vecchie scuole. Apri le abilità con %s. I tuoi prossimi livelli ripagano prima questi punti.', 'Wspólne drzewo zwraca ci %s punktów z dawnych szkół. Otwórz umiejętności klawiszem %s. Następne poziomy najpierw spłacą te punkty.', 'A árvore comum devolve %s pontos das antigas escolas. Abra as habilidades com %s. Seus próximos níveis pagam primeiro esses pontos.', 'Общее древо возвращает вам очки прежних школ: %s. Откройте навыки клавишей %s. Следующие уровни сначала покроют эти очки.', '共通ツリーが旧流派の%sポイントを返した。%sでスキルを開こう。次のレベルはまずこのポイントの返済に充てられる。', '공용 나무가 옛 학파의 점수 %s점을 돌려주었다. %s 키로 기술을 열어라. 다음 레벨은 먼저 이 점수를 갚는 데 쓰인다.', '共用技能树归还了你旧学派的%s点。按%s打开技能。接下来的等级会先抵扣这些点数。']

# The builder's words when the double pay lasts two days (dune_wages.js)
OFFER = ['Double pay for every builder here: %s solaris for two days, and the walls go up faster. Speak to me again to agree.', "Double paie pour tous les bâtisseurs d'ici : %s solaris pour deux jours, et les murs montent plus vite. Reparlez-moi pour accepter.", 'Doppelter Lohn für alle Bauarbeiter hier: %s Solaris für zwei Tage, und die Mauern wachsen schneller. Sprecht mich noch einmal an, um zuzustimmen.', 'Paga doble para todos los constructores de aquí: %s solaris por dos días, y los muros suben más rápido. Háblame otra vez para aceptar.', 'Paga doppia per tutti i costruttori qui: %s solari per due giorni, e i muri salgono più in fretta. Parlami di nuovo per accettare.', 'Podwójna płaca dla wszystkich budowniczych: %s solari za dwa dni, a mury rosną szybciej. Porozmawiaj ze mną ponownie, aby się zgodzić.', 'Pagamento em dobro para todos os construtores daqui: %s solaris por dois dias, e as paredes sobem mais rápido. Fale comigo de novo para aceitar.', 'Двойная плата всем здешним строителям: %s солари за два дня, и стены растут быстрее. Поговорите со мной ещё раз, чтобы согласиться.', 'ここの建築士全員に倍の賃金を。2日間で%sソラリ、壁はもっと速く立つ。承知ならもう一度話しかけてくれ。', '이곳 건축가 모두에게 두 배 임금을. 이틀에 %s 솔라리, 벽이 더 빨리 올라간다. 동의하면 다시 말을 걸어라.', '给这里所有建筑工双倍工钱：两天%s索拉里，墙会砌得更快。同意就再跟我说一次。']
PAID = ['Agreed. We lay two blocks where we laid one, for two days.', "Entendu. Nous posons deux blocs au lieu d'un, pendant deux jours.", 'Abgemacht. Zwei Tage lang setzen wir zwei Blöcke statt einem.', 'De acuerdo. Durante dos días pondremos dos bloques en vez de uno.', 'Intesi. Per due giorni posiamo due blocchi invece di uno.', 'Zgoda. Przez dwa dni kładziemy dwa bloki zamiast jednego.', 'Combinado. Por dois dias colocamos dois blocos em vez de um.', 'Договорились. Два дня кладём два блока вместо одного.', '承知した。2日間、1個の代わりに2個のブロックを積もう。', '알겠다. 이틀 동안 한 블록 대신 두 블록을 쌓겠다.', '成交。两天之内，原来砌一块的工夫砌两块。']

# branch: colour, its name, six skills (id, icon, rewards, title, description), languages in the order of LANGS.
# Shape: the first, two ways of two, and the last one, reached by either way. Prices: COSTS.
BRANCHES = {
    'craft': ('gold', ['Craft', 'Fabriquer', 'Herstellen', 'Fabricar', 'Fabbricare', 'Wytwarzanie', 'Fabricar', 'Ремесло', '製作', '제작', '制作'], [
        ('prospection', 'minecraft:iron_pickaxe', [attr(P + 'block_break_speed', 0.1, True)],
         ['Prospecting', 'Prospection', 'Prospektion', 'Prospección', 'Prospezione', 'Poszukiwania', 'Prospecção', 'Разведка недр', '探鉱', '탐사', '勘探'],
         ['+10% mining speed.', '+10 % de vitesse de minage.', '+10 % Abbautempo.', '+10 % de velocidad de minado.', '+10% velocità di scavo.', '+10% szybkości kopania.', '+10% de velocidade de mineração.', '+10% к скорости добычи.', '採掘速度+10%。', '채굴 속도 +10%.', '挖掘速度 +10%。']),
        ('sharp', 'minecraft:diamond_pickaxe', [attr(P + 'mining_efficiency', 2)],
         ['Sharpened Tools', 'Outils affûtés', 'Geschärfte Werkzeuge', 'Herramientas afiladas', 'Attrezzi affilati', 'Naostrzone narzędzia', 'Ferramentas Afiadas', 'Заточенные инструменты', '研ぎ澄ました道具', '벼려진 도구', '磨利工具'],
         ['+2 mining efficiency.', '+2 efficacité de minage.', '+2 Abbaueffizienz.', '+2 de eficiencia de minado.', '+2 efficienza di scavo.', '+2 do efektywności kopania.', '+2 de eficiência de mineração.', '+2 к эффективности добычи.', '採掘効率+2。', '채굴 효율 +2.', '挖掘效率 +2。']),
        ('anvil', 'minecraft:anvil', [tag('anvil')],
         ['Patient hammer', 'Marteau patient', 'Geduldiger Hammer', 'Martillo paciente', 'Martello paziente', 'Cierpliwy młot', 'Martelo paciente', 'Терпеливый молот', '辛抱強い槌', '참을성 있는 망치', '耐心之锤'],
         ['Your anvils never wear out.', 'Vos enclumes ne s\'usent plus.', 'Deine Ambosse nutzen sich nicht mehr ab.', 'Tus yunques ya no se desgastan.', 'Le tue incudini non si consumano più.', 'Twoje kowadła już się nie zużywają.', 'Suas bigornas não se desgastam mais.', 'Ваши наковальни больше не изнашиваются.', 'あなたが使う金床は傷まなくなる。', '네가 쓰는 모루는 더 이상 닳지 않는다.', '你使用的铁砧不再磨损。']),
        ('extraction', 'minecraft:netherite_pickaxe', [attr(P + 'block_break_speed', 0.15, True)],
         ['Intensive Extraction', 'Extraction intensive', 'Intensive Förderung', 'Extracción intensiva', 'Estrazione intensiva', 'Intensywna eksploatacja', 'Extração Intensiva', 'Интенсивная добыча', '集中採掘', '집중 채굴', '强化开采'],
         ['+15% mining speed.', '+15 % de vitesse de minage.', '+15 % Abbautempo.', '+15 % de velocidad de minado.', '+15% velocità di scavo.', '+15% szybkości kopania.', '+15% de velocidade de mineração.', '+15% к скорости добычи.', '採掘速度+15%。', '채굴 속도 +15%.', '挖掘速度 +15%。']),
        ('care', 'minecraft:iron_ingot', [tag('care')],
         ['Tool care', 'Soin des outils', 'Werkzeugpflege', 'Cuidado de las herramientas', 'Cura degli attrezzi', 'Dbałość o narzędzia', 'Cuidado com as ferramentas', 'Уход за инструментом', '道具の手入れ', '도구 손질', '工具保养'],
         ['The digging tool in your hand repairs itself: 1 durability every 30 s.', 'L\'outil de minage en main se répare : 1 de durabilité toutes les 30 s.', 'Das Abbauwerkzeug in deiner Hand repariert sich: 1 Haltbarkeit alle 30 s.', 'La herramienta de excavar en tu mano se repara: 1 de durabilidad cada 30 s.', 'L\'attrezzo da scavo in mano si ripara: 1 di durabilità ogni 30 s.', 'Narzędzie do kopania w dłoni naprawia się: 1 wytrzymałości co 30 s.', 'A ferramenta de escavar na mão se repara: 1 de durabilidade a cada 30 s.', 'Инструмент для добычи в руке чинится сам: 1 прочности каждые 30 с.', '手に持った採掘道具が自然に直る。30秒ごとに耐久値1。', '손에 든 채굴 도구가 저절로 수리된다. 30초마다 내구도 1.', '手中的挖掘工具会自行修复：每30秒恢复1点耐久。']),
        ('maker', 'minecraft:smithing_table', [attr(P + 'block_break_speed', 0.2, True), tag('care2')],
         ['Master maker', 'Maître artisan', 'Meisterhandwerker', 'Maestro artesano', 'Mastro artigiano', 'Mistrz rzemiosła', 'Mestre artesão', 'Мастер-ремесленник', '名工', '장인', '工匠大师'],
         ['+20% mining speed. The digging tool in your hand repairs itself: 2 durability every 30 s.', '+20 % de vitesse de minage. L\'outil de minage en main se répare : 2 de durabilité toutes les 30 s.', '+20 % Abbautempo. Das Abbauwerkzeug in deiner Hand repariert sich: 2 Haltbarkeit alle 30 s.', '+20 % de velocidad de minado. La herramienta de excavar en tu mano se repara: 2 de durabilidad cada 30 s.', '+20% velocità di scavo. L\'attrezzo da scavo in mano si ripara: 2 di durabilità ogni 30 s.', '+20% szybkości kopania. Narzędzie do kopania w dłoni naprawia się: 2 wytrzymałości co 30 s.', '+20% de velocidade de mineração. A ferramenta de escavar na mão se repara: 2 de durabilidade a cada 30 s.', '+20% к скорости добычи. Инструмент для добычи в руке чинится сам: 2 прочности каждые 30 с.', '採掘速度+20%。手に持った採掘道具が自然に直る。30秒ごとに耐久値2。', '채굴 속도 +20%. 손에 든 채굴 도구가 저절로 수리된다. 30초마다 내구도 2.', '挖掘速度 +20%。手中的挖掘工具会自行修复：每30秒恢复2点耐久。'])]),
    'explore': ('aqua', ['Explore', 'Explorer', 'Erkunden', 'Explorar', 'Esplorare', 'Odkrywanie', 'Explorar', 'Исследование', '探索', '탐험', '探索'], [
        ('walker', 'minecraft:leather_boots', [attr(G + 'movement_speed', 0.05, True)],
         ['Sand Walker', 'Marcheur des sables', 'Sandwanderer', 'Caminante de la arena', 'Camminatore della sabbia', 'Wędrowiec piasków', 'Andarilho das Areias', 'Ходок по пескам', '砂の歩行者', '모래 보행자', '沙地行者'],
         ['+5% movement speed.', '+5 % de vitesse de déplacement.', '+5 % Bewegungstempo.', '+5 % de velocidad de movimiento.', '+5% velocità di movimento.', '+5% szybkości ruchu.', '+5% de velocidade de movimento.', '+5% к скорости движения.', '移動速度+5%。', '이동 속도 +5%.', '移动速度 +5%。']),
        ('silent', 'minecraft:white_wool', [attr(P + 'sneaking_speed', 0.3, True), raw('dune_still')],
         ['Silent Step', 'Pas silencieux', 'Lautloser Schritt', 'Paso silencioso', 'Passo silenzioso', 'Cichy krok', 'Passo Silencioso', 'Бесшумный шаг', '無音の歩み', '소리 없는 걸음', '无声之步'],
         ['Walking without rhythm. +30% sneaking speed. Sneak without moving for 3 s: the worm on its way loses you.', 'Marcher sans rythme. +30 % de vitesse accroupi. Restez accroupi 3 s sans bouger : le ver en approche vous perd.', 'Gehen ohne Rhythmus. +30 % Schleichtempo. 3 s reglos schleichen: Der nahende Wurm verliert dich.', 'Caminar sin ritmo. +30 % de velocidad al agacharse. Agáchate sin moverte 3 s: el gusano que viene te pierde.', 'Camminare senza ritmo. +30% velocità furtiva. Resta accovacciato immobile 3 s: il verme in arrivo ti perde.', 'Chód bez rytmu. +30% szybkości skradania. Skradaj się bez ruchu przez 3 s: nadciągający czerw cię gubi.', 'Andar sem ritmo. +30% de velocidade ao agachar. Fique agachado sem se mover por 3 s: o verme a caminho perde você.', 'Ходьба без ритма. +30% к скорости при подкрадывании. Замрите пригнувшись на 3 с: идущий червь вас потеряет.', 'リズムのない歩行。スニーク速度+30%。3秒間しゃがんで静止すると、迫る砂虫はあなたを見失う。', '리듬 없이 걷기. 웅크려 걷는 속도 +30%. 3초 동안 웅크린 채 멈추면 다가오던 모래벌레가 너를 놓친다.', '无节奏地行走。潜行速度 +30%。潜行静止3秒：正在逼近的沙虫会失去你的踪迹。']),
        ('dunes', 'minecraft:sandstone_stairs', [attr(G + 'step_height', 0.5)],
         ['Dune Stride', 'Pas des dunes', 'Dünenschritt', 'Zancada de duna', 'Passo delle dune', 'Krok po wydmach', 'Passada das Dunas', 'Поступь по дюнам', '砂丘の足取り', '사구 걸음', '沙丘步'],
         ['+0.5 block of step height.', '+0,5 bloc de hauteur de pas.', '+0,5 Block Stufenhöhe.', '+0,5 bloques de altura de paso.', '+0,5 blocchi di altezza del passo.', '+0,5 bloku wysokości kroku.', '+0,5 bloco de altura de passo.', '+0,5 блока к высоте шага.', '段差の高さ+0.5ブロック。', '오를 수 있는 높이 +0.5블록.', '台阶高度 +0.5 格。']),
        ('sun', 'minecraft:blaze_powder', [attr(G + 'burning_time', -0.25, True), attr('legendarysurvivaloverhaul:heat_resistance', 1)],
         ['Child of the Sun', 'Enfant du soleil', 'Kind der Sonne', 'Hijo del sol', 'Figlio del Sole', 'Dziecko Słońca', 'Filho do Sol', 'Дитя солнца', '太陽の子', '태양의 아이', '太阳之子'],
         ['You burn 25% less long. You bear the heat better.', 'Brûlures 25 % plus courtes. Supporte mieux la chaleur.', 'Du brennst 25 % kürzer. Du erträgst die Hitze besser.', 'Las quemaduras duran un 25 % menos. Soportas mejor el calor.', 'Bruci il 25% in meno. Sopporti meglio il caldo.', 'Płoniesz o 25% krócej. Lepiej znosisz upał.', 'Você queima 25% menos tempo. Suporta melhor o calor.', 'Горение на 25% короче. Вы лучше переносите жару.', '燃焼時間-25%。暑さに強くなる。', '불타는 시간 -25%. 더위를 더 잘 견딘다.', '燃烧时间 -25%。更耐炎热。']),
        ('leap', 'minecraft:rabbit_foot', [attr(G + 'jump_strength', 0.1, True), attr(G + 'fall_damage_multiplier', -0.3, True)],
         ['Sietch Leap', 'Bond du sietch', 'Sietch-Sprung', 'Salto del sietch', 'Balzo del Sietch', 'Skok w siczy', 'Salto do Sietch', 'Прыжок сиетча', 'シーチの跳躍', '시에치 도약', '穴地跃'],
         ['+10% jump strength. Falls hurt 30% less.', '+10 % de force de saut. Les chutes blessent 30 % de moins.', '+10 % Sprungkraft. Stürze schaden 30 % weniger.', '+10 % de fuerza de salto. Las caídas hieren un 30 % menos.', '+10% forza di salto. Le cadute feriscono il 30% in meno.', '+10% siły skoku. Upadki ranią o 30% mniej.', '+10% de força de salto. As quedas ferem 30% menos.', '+10% к силе прыжка. Падения ранят на 30% слабее.', 'ジャンプ力+10%。落下ダメージ-30%。', '점프력 +10%. 낙하 피해 -30%.', '跳跃力量 +10%。摔落伤害 -30%。']),
        ('kynes', 'minecraft:oak_sapling', [attr(G + 'movement_speed', 0.08, True), tag('water')],
         ['Kynes\' Vision', 'Vision de Kynes', 'Kynes\' Vision', 'Visión de Kynes', 'Visione di Kynes', 'Wizja Kynesa', 'Visão de Kynes', 'Видение Кайнса', 'カインズの幻視', '카인즈의 비전', '凯恩斯的愿景'],
         ['+8% movement speed. On Arrakis, gives back a little thirst every 10 minutes.', '+8 % de vitesse de déplacement. Sur Arrakis, rend un peu de soif toutes les 10 minutes.', '+8 % Lauftempo. Auf Arrakis stillt sich alle 10 Minuten etwas Durst.', '+8 % de velocidad de movimiento. En Arrakis, recupera algo de sed cada 10 minutos.', '+8% velocità di movimento. Su Arrakis, recupera un po\' di sete ogni 10 minuti.', '+8% szybkości ruchu. Na Arrakis co 10 minut gasi trochę pragnienia.', '+8% de velocidade de movimento. Em Arrakis, recupera um pouco da sede a cada 10 minutos.', '+8% к скорости движения. На Арракисе каждые 10 минут немного утоляет жажду.', '移動速度+8%。アラキスで10分ごとに渇きが少し癒える。', '이동 속도 +8%. 아라키스에서 10분마다 갈증이 조금 풀린다.', '移动速度 +8%。在厄拉科斯，每 10 分钟恢复少许口渴值。'])]),
    'fight': ('red', ['Fight', 'Se battre', 'Kämpfen', 'Combatir', 'Combattere', 'Walka', 'Lutar', 'Бой', '戦闘', '전투', '战斗'], [
        ('oath', 'minecraft:iron_sword', [attr(G + 'attack_damage', 1)],
         ['Ginaz Oath', 'Serment de Ginaz', 'Ginaz-Eid', 'Juramento Ginaz', 'Giuramento Ginaz', 'Przysięga Ginaz', 'Juramento Ginaz', 'Клятва Гиназа', 'ジナーズの誓い', '지나즈의 서약', '吉纳兹誓言'],
         ['+1 attack damage.', '+1 dégât d\'attaque.', '+1 Angriffsschaden.', '+1 de daño de ataque.', '+1 danni d\'attacco.', '+1 obrażeń ataku.', '+1 de dano de ataque.', '+1 к урону атаки.', '攻撃ダメージ+1。', '공격 피해 +1.', '攻击伤害 +1。']),
        ('guard', 'minecraft:shield', [attr(G + 'armor', 2)],
         ['High Guard', 'Garde haute', 'Hohe Deckung', 'Guardia alta', 'Guardia alta', 'Wysoka garda', 'Guarda Alta', 'Высокая стойка', '高い構え', '높은 방어 자세', '高位守势'],
         ['+2 armor points.', '+2 points d\'armure.', '+2 Rüstungspunkte.', '+2 puntos de armadura.', '+2 punti armatura.', '+2 punkty pancerza.', '+2 pontos de armadura.', '+2 к броне.', '防御力+2。', '방어도 +2.', '护甲值 +2。']),
        ('endurance', 'minecraft:cooked_beef', [attr(G + 'max_health', 4)],
         ['Gladiator\'s Endurance', 'Endurance du gladiateur', 'Ausdauer des Gladiators', 'Resistencia del gladiador', 'Resistenza del gladiatore', 'Wytrzymałość gladiatora', 'Resistência do Gladiador', 'Выносливость гладиатора', '剣闘士の持久力', '검투사의 지구력', '角斗士的耐力'],
         ['+4 max health.', '+4 PV max.', '+4 maximale Gesundheit.', '+4 de salud máxima.', '+4 salute massima.', '+4 maks. zdrowia.', '+4 de vida máxima.', '+4 к максимальному здоровью.', '最大体力+4。', '최대 체력 +4.', '最大生命值 +4。']),
        ('reflexes', 'minecraft:golden_sword', [attr(G + 'attack_speed', 0.1, True), raw('dune_sidestep')],
         ['Lightning Reflexes', 'Réflexes fulgurants', 'Blitzreflexe', 'Reflejos fulgurantes', 'Riflessi fulminei', 'Błyskawiczny refleks', 'Reflexos Relâmpago', 'Молниеносные рефлексы', '電光の反射', '번개 같은 반사신경', '闪电反射'],
         ['+10% attack speed. Tap sneak twice: a sudden sidestep.', '+10 % de vitesse d\'attaque. Appuyez deux fois sur s\'accroupir : un pas de côté soudain.', '+10 % Angriffstempo. Zweimal schleichen tippen: ein jäher Ausfallschritt.', '+10 % de velocidad de ataque. Pulsa agacharse dos veces: un quiebro repentino.', '+10% velocità d\'attacco. Premi due volte accovacciati: uno scarto improvviso.', '+10% szybkości ataku. Dwa razy naciśnij skradanie: nagły unik.', '+10% de velocidade de ataque. Toque duas vezes em agachar: uma esquiva súbita.', '+10% к скорости атаки. Дважды нажмите «красться»: внезапный уход в сторону.', '攻撃速度+10%。スニークを2回押すと瞬時に身をかわす。', '공격 속도 +10%. 웅크리기를 두 번 누르면 순식간에 옆으로 피한다.', '攻击速度 +10%。连按两次潜行：瞬间侧身闪避。']),
        ('voice', 'minecraft:bell', [raw('dune_voix')],
         ['The Voice', 'La Voix', 'Die Stimme', 'La Voz', 'La Voce', 'Głos', 'A Voz', 'Голос', 'ヴォイス', '목소리', '声音'],
         ['Unlocks the Voice: look at a target and say Halt, Drop, Come, Back or Sleep in chat. 60 s cooldown.', 'Débloque la Voix : regardez une cible et dites dans le chat Arrête, Lâche, Viens, Recule ou Dors. Recharge 60 s.', 'Schaltet die Stimme frei: Sieh ein Ziel an und sag im Chat Halt, Fallenlassen, Komm, Zurück oder Schlaf. 60 s Abklingzeit.', 'Desbloquea la Voz: mira a un objetivo y di Alto, Suelta, Ven, Retrocede o Duerme en el chat. Reutilización de 60 s.', 'Sblocca la Voce: guarda un bersaglio e scrivi in chat Fermo, Lascia, Vieni, Indietro o Dormi. Ricarica 60 s.', 'Odblokowuje Głos: spójrz na cel i wpisz na czacie Halt, Drop, Come, Back lub Sleep. Odnowienie: 60 s.', 'Libera a Voz: olhe para um alvo e diga Parar, Largar, Vir, Recuar ou Dormir no chat. Recarga de 60 s.', 'Открывает Голос: посмотрите на цель и скажите в чате «Стой», «Брось», «Иди ко мне», «Назад» или «Спи». Перезарядка 60 с.', 'ヴォイスを解放する。対象を見据え、チャットで「止まれ」「落とせ」「来い」「下がれ」「眠れ」のいずれかを唱える。クールダウン60秒。', '목소리를 해금합니다: 대상을 바라보고 채팅에 멈춰, 내려놔, 와, 물러서, 잠들어 중 하나를 말하십시오. 재사용 대기 60초.', '解锁“声音”：注视目标，并在聊天中说出 Halt（停下）、Drop（丢下）、Come（过来）、Back（后退）或 Sleep（入睡）。冷却 60 秒。']),
        ('sardaukar', 'minecraft:netherite_chestplate', [attr(G + 'attack_damage', 2), attr(G + 'max_health', 4)],
         ['Rival of the Sardaukar', 'Rival des Sardaukar', 'Rivale der Sardaukar', 'Rival de los Sardaukar', 'Rivale dei Sardaukar', 'Rywal Sardaukarów', 'Rival dos Sardaukar', 'Соперник сардаукаров', 'サルダウカーの好敵手', '사다우카의 호적수', '萨多卡的对手'],
         ['+2 damage, +4 max health.', '+2 dégâts, +4 PV max.', '+2 Schaden, +4 maximale Gesundheit.', '+2 de daño, +4 de salud máxima.', '+2 danni, +4 salute massima.', '+2 obrażeń, +4 maks. zdrowia.', '+2 de dano, +4 de vida máxima.', '+2 к урону, +4 к максимальному здоровью.', 'ダメージ+2、最大体力+4。', '피해 +2, 최대 체력 +4.', '伤害 +2，最大生命值 +4。'])]),
    'trade': ('green', ['Trade', 'Commercer', 'Handeln', 'Comerciar', 'Commerciare', 'Handel', 'Negociar', 'Торговля', '商売', '교역', '贸易'], [
        ('haggle', 'minecraft:emerald', [tag('price')],
         ['Haggler', 'Marchandage', 'Feilscher', 'Regateo', 'Contrattazione', 'Targowanie', 'Pechincha', 'Умение торговаться', '値切り上手', '흥정', '讨价还价'],
         ['Caravans ask 1 spice less when the price is 4 or more.', 'Les caravanes demandent 1 épice de moins quand le prix est de 4 ou plus.', 'Karawanen verlangen 1 Spice weniger, wenn der Preis 4 oder mehr beträgt.', 'Las caravanas piden 1 de especia menos si el precio es de 4 o más.', 'Le carovane chiedono 1 spezia in meno se il prezzo è di 4 o più.', 'Karawany żądają o 1 przyprawę mniej, gdy cena wynosi 4 lub więcej.', 'As caravanas pedem 1 especiaria a menos quando o preço é 4 ou mais.', 'Караваны просят на 1 специю меньше, если цена 4 или больше.', '価格が4以上のとき、隊商の求めるスパイスが1減る。', '가격이 4 이상이면 대상이 요구하는 스파이스가 1 줄어든다.', '价格为4或更高时，商队索要的香料减少1份。']),
        ('errand', 'minecraft:paper', [tag('errand')],
         ['Good messenger', 'Bon messager', 'Guter Bote', 'Buen mensajero', 'Buon messaggero', 'Dobry posłaniec', 'Bom mensageiro', 'Добрый вестник', '良き使者', '믿음직한 심부름꾼', '可靠信使'],
         ['The requests of the people pay 25% more.', 'Les demandes des habitants paient 25 % de plus.', 'Die Bitten der Bewohner bringen 25 % mehr Lohn.', 'Los encargos de la gente pagan un 25 % más.', 'Le richieste degli abitanti pagano il 25% in più.', 'Prośby mieszkańców są płatne o 25% lepiej.', 'Os pedidos dos moradores pagam 25% a mais.', 'За просьбы жителей платят на 25% больше.', '住民の依頼の報酬+25%。', '주민의 부탁 보수 +25%.', '居民请求的报酬 +25%。']),
        ('word', 'minecraft:writable_book', [tag('word')],
         ['Kept word', 'Parole tenue', 'Gehaltenes Wort', 'Palabra cumplida', 'Parola mantenuta', 'Dotrzymane słowo', 'Palavra cumprida', 'Верность слову', '守られた約束', '지킨 약속', '言而有信'],
         ['A request that brings reputation brings 1 more.', 'Une demande qui rapporte de la réputation en rapporte 1 de plus.', 'Eine Bitte, die Ansehen bringt, bringt 1 mehr.', 'Un encargo que da reputación da 1 más.', 'Una richiesta che dà reputazione ne dà 1 in più.', 'Prośba, która daje reputację, daje o 1 więcej.', 'Um pedido que dá reputação dá 1 a mais.', 'Просьба, приносящая репутацию, даёт на 1 больше.', '評判が上がる依頼は、さらに+1。', '평판을 주는 부탁은 평판을 1 더 준다.', '能带来声望的请求，声望额外 +1。']),
        ('freight', 'minecraft:barrel', [tag('freight')],
         ['Sealed cargo', 'Cargaison scellée', 'Versiegelte Fracht', 'Carga sellada', 'Carico sigillato', 'Zaplombowany ładunek', 'Carga lacrada', 'Опечатанный груз', '封印された積荷', '봉인된 화물', '封装货物'],
         ['Your freight deliveries pay 15% more.', 'Vos livraisons de fret paient 15 % de plus.', 'Deine Frachtlieferungen bringen 15 % mehr.', 'Tus entregas de flete pagan un 15 % más.', 'Le tue consegne di merci pagano il 15% in più.', 'Twoje dostawy frachtu są płatne o 15% lepiej.', 'Suas entregas de frete pagam 15% a mais.', 'Ваши доставки фрахта оплачиваются на 15% лучше.', '貨物輸送の報酬+15%。', '화물 운송 보수 +15%.', '货运交付的报酬 +15%。']),
        ('regular', 'minecraft:emerald_block', [tag('price2')],
         ['Regular customer', 'Client fidèle', 'Stammkunde', 'Cliente habitual', 'Cliente abituale', 'Stały klient', 'Cliente fiel', 'Постоянный клиент', '常連客', '단골손님', '老主顾'],
         ['Caravans ask 10% less spice.', 'Les caravanes demandent 10 % d\'épice en moins.', 'Karawanen verlangen 10 % weniger Spice.', 'Las caravanas piden un 10 % menos de especia.', 'Le carovane chiedono il 10% di spezia in meno.', 'Karawany żądają o 10% mniej przyprawy.', 'As caravanas pedem 10% menos especiaria.', 'Караваны просят на 10% меньше специи.', '隊商の求めるスパイスが10%減る。', '대상이 요구하는 스파이스가 10% 줄어든다.', '商队索要的香料减少 10%。']),
        ('choam', 'minecraft:gold_block', [tag('deal')],
         ['CHOAM partner', 'Associé de la CHOM', 'Teilhaber der CHOAM', 'Socio de la CHOAM', 'Socio della CHOAM', 'Wspólnik CHOAM', 'Sócio da CHOAM', 'Партнёр КАНИКТ', 'CHOAMの共同出資者', 'CHOAM 동업자', 'CHOAM合伙人'],
         ['Trade contracts and smuggler runs pay 20% more.', 'Les contrats de commerce et de contrebande paient 20 % de plus.', 'Handels- und Schmuggelaufträge bringen 20 % mehr.', 'Los contratos de comercio y de contrabando pagan un 20 % más.', 'I contratti di commercio e di contrabbando pagano il 20% in più.', 'Kontrakty handlowe i przemytnicze są płatne o 20% lepiej.', 'Os contratos de comércio e de contrabando pagam 20% a mais.', 'Торговые контракты и контрабанда оплачиваются на 20% лучше.', '交易契約と密輸の報酬+20%。', '교역 계약과 밀수 계약의 보수 +20%.', '贸易合约和走私合约的报酬 +20%。'])]),
    'build': ('yellow', ['Build', 'Construire', 'Bauen', 'Construir', 'Costruire', 'Budowanie', 'Construir', 'Строительство', '建築', '건축', '建造'], [
        ('arm', 'minecraft:stick', [attr(P + 'block_interaction_range', 1)],
         ['Long Arm', 'Bras long', 'Langer Arm', 'Brazo largo', 'Braccio lungo', 'Długie ramię', 'Braço Longo', 'Длинная рука', '長い腕', '긴 팔', '长臂'],
         ['+1 block of block reach.', '+1 bloc de portée sur les blocs.', '+1 Block Reichweite bei Blöcken.', '+1 bloque de alcance de bloques.', '+1 blocco di portata sui blocchi.', '+1 blok zasięgu sięgania.', '+1 bloco de alcance de blocos.', '+1 блок к дальности взаимодействия с блоками.', 'ブロックの到達距離+1ブロック。', '블록 도달 거리 +1블록.', '方块触及距离 +1 格。']),
        ('landing', 'minecraft:phantom_membrane', [attr(G + 'safe_fall_distance', 3)],
         ['Controlled Fall', 'Chute maîtrisée', 'Kontrollierter Fall', 'Caída controlada', 'Caduta controllata', 'Kontrolowany upadek', 'Queda Controlada', 'Контролируемое падение', '制御された落下', '통제된 낙하', '受控坠落'],
         ['+3 blocks of fall without damage.', '+3 blocs de chute sans dégâts.', '+3 Blöcke Fallhöhe ohne Schaden.', '+3 bloques de caída sin daño.', '+3 blocchi di caduta senza danni.', '+3 bloki upadku bez obrażeń.', '+3 blocos de queda sem dano.', '+3 блока падения без урона.', 'ダメージなしで落下できる高さ+3ブロック。', '피해 없이 떨어지는 높이 +3블록.', '无伤坠落高度 +3 格。']),
        ('foreman', 'minecraft:gold_nugget', [tag('wages')],
         ['Foreman', 'Chef de chantier', 'Vorarbeiter', 'Capataz', 'Capocantiere', 'Brygadzista', 'Mestre de obras', 'Прораб', '現場監督', '현장 감독', '工头'],
         ['The double pay of the colony\'s builders costs you 25% less.', 'La double paie des bâtisseurs de la colonie vous coûte 25 % de moins.', 'Der doppelte Lohn der Baumeister der Kolonie kostet dich 25 % weniger.', 'La paga doble de los constructores de la colonia te cuesta un 25 % menos.', 'La paga doppia dei costruttori della colonia ti costa il 25% in meno.', 'Podwójna płaca budowniczych kolonii kosztuje cię o 25% mniej.', 'O pagamento em dobro dos construtores da colônia custa 25% a menos.', 'Двойная плата строителям колонии обходится вам на 25% дешевле.', 'コロニーの建築士に払う倍の賃金が25%安くなる。', '정착지 건축가에게 주는 두 배 품삯이 25% 싸진다.', '殖民地建筑工的双倍工钱便宜25%。']),
        ('contractor', 'minecraft:map', [tag('commission')],
         ['Contractor', 'Entrepreneur', 'Bauunternehmer', 'Contratista', 'Appaltatore', 'Wykonawca', 'Empreiteiro', 'Подрядчик', '請負人', '도급업자', '承包商'],
         ['Your share of a building commission is 15% larger.', 'Votre part d\'une commande de construction augmente de 15 %.', 'Dein Anteil an einem Bauauftrag ist 15 % größer.', 'Tu parte de un encargo de construcción es un 15 % mayor.', 'La tua parte di una commissione edilizia è più grande del 15%.', 'Twój udział w zamówieniu budowlanym jest o 15% większy.', 'Sua parte de uma encomenda de construção é 15% maior.', 'Ваша доля за строительный заказ на 15% больше.', '建築の注文の取り分+15%。', '건축 의뢰에서 네 몫 +15%.', '建筑委托中你的份额 +15%。']),
        ('scaffold', 'minecraft:scaffolding', [attr(P + 'block_interaction_range', 1), attr(P + 'sneaking_speed', 0.3, True)],
         ['At home on scaffolding', 'À l\'aise sur l\'échafaudage', 'Gerüsterprobt', 'Como en casa en el andamio', 'A casa sull\'impalcatura', 'Jak w domu na rusztowaniu', 'À vontade no andaime', 'Как дома на лесах', '足場の達人', '비계 위가 편한 사람', '脚手架行家'],
         ['+1 block of block reach. +30% speed while sneaking.', '+1 bloc de portée sur les blocs. +30 % de vitesse accroupi.', '+1 Block Reichweite bei Blöcken. +30 % Tempo beim Schleichen.', '+1 bloque de alcance de bloques. +30 % de velocidad agachado.', '+1 blocco di portata sui blocchi. +30% velocità da accovacciato.', '+1 blok zasięgu sięgania. +30% szybkości skradania.', '+1 bloco de alcance de blocos. +30% de velocidade agachado.', '+1 блок к дальности взаимодействия с блоками. +30% к скорости крадучись.', 'ブロックの到達距離+1ブロック。しゃがみ移動速度+30%。', '블록 도달 거리 +1블록. 웅크린 채 이동 속도 +30%.', '方块触及距离 +1 格。潜行速度 +30%。']),
        ('architect', 'minecraft:chiseled_sandstone', [attr(P + 'block_interaction_range', 1), tag('wages2')],
         ['Architect', 'Architecte', 'Architekt', 'Arquitecto', 'Architetto', 'Architekt', 'Arquiteto', 'Архитектор', '建築家', '건축 대가', '建筑大师'],
         ['+1 block of block reach. The double pay of builders lasts two days.', '+1 bloc de portée sur les blocs. La double paie des bâtisseurs dure deux jours.', '+1 Block Reichweite bei Blöcken. Der doppelte Lohn der Baumeister gilt zwei Tage.', '+1 bloque de alcance de bloques. La paga doble de los constructores dura dos días.', '+1 blocco di portata sui blocchi. La paga doppia dei costruttori dura due giorni.', '+1 blok zasięgu sięgania. Podwójna płaca budowniczych działa dwa dni.', '+1 bloco de alcance de blocos. O pagamento em dobro dos construtores dura dois dias.', '+1 блок к дальности взаимодействия с блоками. Двойная плата строителям действует два дня.', 'ブロックの到達距離+1ブロック。建築士の倍の賃金が2日間続く。', '블록 도달 거리 +1블록. 건축가의 두 배 품삯이 이틀 동안 간다.', '方块触及距离 +1 格。建筑工的双倍工钱持续两天。'])]),
}
COSTS = [1, 1, 1, 2, 2, 3]
POS = [(-90, 0), (-30, -25), (-30, 25), (30, -25), (30, 25), (90, 0)]
LINKS = [(0, 1), (1, 3), (3, 5), (0, 2), (2, 4), (4, 5)]
ROW = 90  # between two branches

# Fights and ores pay by themselves, as they always did; the rest is paid by commonXp (dune_common_skills.js)
EXPERIENCE = {
    'level_limit': CAP,
    'experience_per_level': {'type': 'expression', 'data': {'expression': LIMIT}},
    'sources': [
        {'type': 'puffish_skills:kill_entity', 'data': {
            'variables': {'dropped_xp': {'operations': [{'type': 'get_dropped_experience'}]},
                          'max_health': {'operations': [{'type': 'get_killed_living_entity'}, {'type': 'get_max_health'}]}},
            'experience': [{'expression': 'dropped_xp + max_health / 20'}],
            'anti_farming': {'limit_per_chunk': 15, 'reset_after_seconds': 300}}},
        {'type': 'puffish_skills:mine_block', 'data': {
            'variables': {'is_ore': {'operations': [{'type': 'get_mined_block_state'}, {'type': 'puffish_skills:test', 'data': {'block': '#c:ores'}}]}},
            'experience': [{'condition': 'is_ore', 'expression': '3'}]}},
    ],
}


def build():
    """{path: json object} of the category, and {language: {key: text}}."""
    texts = {l: {} for l in LANGS}

    def say(key, values):
        assert len(values) == len(LANGS) and all(values), key
        for l, v in zip(LANGS, values):
            texts[l]['dune.skill.' + key] = v
        return {'translate': 'dune.skill.' + key}

    d = CATS / 'categories/common'
    defs, nodes, links = {}, {}, []
    title, about = say('common.title', TITLE), say('common.description', ABOUT)
    say('common.back', BACK)
    say('common.wages_offer', OFFER)
    say('common.wages_paid', PAID)
    for row, (branch, (colour, name, skills)) in enumerate(BRANCHES.items()):
        head = say('branch.' + branch, name) | {'color': colour}
        ids = [f'{branch}_{s[0]}' for s in skills]
        for i, (sid, item, rewards, name_, text) in enumerate(skills):
            defs[ids[i]] = {'title': say(f'common.{ids[i]}.title', name_),
                            # the branch first: the window of the mod has no heading of its own
                            'description': {'text': '', 'extra': [head, {'text': '\n'}, say(f'common.{ids[i]}.description', text)]},
                            'icon': icon(item), 'frame': {'type': 'advancement', 'data': {'frame': 'goal' if i == 0 else 'challenge' if i == 5 else 'task'}},
                            'rewards': rewards, 'cost': COSTS[i]}
            nodes[ids[i]] = {'x': POS[i][0], 'y': POS[i][1] + (row - 2) * ROW, 'definition': ids[i]} | ({'root': True} if i == 0 else {})
        links += [[ids[a], ids[b]] for a, b in LINKS]
    conf = json.loads((CATS / 'config.json').read_text(encoding='utf8'))
    conf['categories'] = [c for c in conf['categories'] if c.startswith('house_')] + ['common']
    return {
        d / 'category.json': {'title': title, 'description': about, 'icon': icon('minecraft:compass'),
                              'background': 'minecraft:textures/block/sandstone_bottom.png', 'unlocked_by_default': True,
                              'starting_points': 0, 'spent_points_limit': CAP},
        d / 'definitions.json': defs, d / 'skills.json': nodes,
        d / 'connections.json': {'normal': {'bidirectional': links}}, d / 'experience.json': EXPERIENCE,
        CATS / 'config.json': conf,
    }, texts


def main():
    check, stale = '--check' in sys.argv, []
    files, texts = build()
    out = {p: json.dumps(o, ensure_ascii=False, indent=2) + '\n' for p, o in files.items()}
    for l in LANGS:
        p = LANG / f'{l}.json'
        old = json.loads(p.read_text(encoding='utf8'))
        new = {k: v for k, v in old.items() if not k.startswith('dune.skill.')} | texts[l]
        if new != old:
            out[p] = json.dumps(new, ensure_ascii=False, indent=2) + '\n'
    for p, t in out.items():
        if p.exists() and p.read_text(encoding='utf8') == t:
            continue
        stale.append(p)
        if not check:
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(t, encoding='utf8', newline='\n')
    print(f'common tree: {sum(len(b[2]) for b in BRANCHES.values())} skills, {sum(COSTS) * len(BRANCHES)} points, {CAP} at most, '
          f'{len(stale)} file(s) {"stale" if check else "written"}')
    return 1 if check and stale else 0


if __name__ == '__main__':
    sys.exit(main())
