# The texts of the goods of each land (server_scripts/dune_resources.js): names of the regions of Arrakis, the words
# of the CHOAM factor and the page of the guide, in the 11 languages of the pack. Run it again after a change.
import json
import os

from industry_text import LANGS

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server', 'kubejs', 'assets', 'dune')
T = {}


# one line: the 11 languages separated by |, in the order of LANGS
def t(key, line):
    values = line.split('|')
    assert len(values) == len(LANGS), (key, len(values))
    T[key] = values


t('biome.dune.erg', 'Erg|Erg|Erg|Erg|Erg|Erg|Erg|Эрг|エルグ|에르그|沙海')
t('biome.dune.deep_desert', 'Deep Desert|Désert profond|Tiefe Wüste|Desierto profundo|Deserto profondo|Deserto profundo|Głęboka pustynia|Глубокая пустыня|深砂漠|깊은 사막|深漠')
t('biome.dune.shield_wall', 'Shield Wall|Bouclier|Schildwall|Muralla Escudo|Muro Scudo|Muralha Escudo|Mur Tarczowy|Защитная стена|遮蔽壁|방벽산맥|屏蔽场城墙')
t('biome.dune.salt_flats', 'Salt Flats|Plaines de sel|Salzebenen|Salinas|Distese di sale|Salinas|Solniska|Солончаки|塩原|소금 평원|盐沼')
t('biome.dune.polar_cap', 'Polar Cap|Calotte polaire|Polkappe|Casquete polar|Calotta polare|Calota polar|Czapa polarna|Полярная шапка|極冠|극관|极冠')

t('dune.res.factor.arrakis',
  'Arrakis does not give the same everywhere. Great deposits lie under the ground: iron under the Shield Wall, copper under the erg, redstone and lapis under the salt flats, zinc in the deep desert, coal under the polar cap. A Create miner can draw from them.|'
  "Arrakis ne donne pas la même chose partout. De grands gisements dorment sous le sol : le fer sous le Bouclier, le cuivre sous l'erg, la redstone et le lapis sous les plaines de sel, le zinc dans le désert profond, le charbon sous la calotte polaire. Une foreuse Create sait les exploiter.|"
  'Arrakis gibt nicht überall dasselbe. Unter dem Boden liegen große Vorkommen: Eisen unter dem Schildwall, Kupfer unter dem Erg, Redstone und Lapis unter den Salzebenen, Zink in der tiefen Wüste, Kohle unter der Polkappe. Ein Create-Bergbauer kann sie abbauen.|'
  'Arrakis no da lo mismo en todas partes. Bajo tierra duermen grandes yacimientos: hierro bajo la Muralla Escudo, cobre bajo el erg, redstone y lapislázuli bajo las salinas, zinc en el desierto profundo, carbón bajo el casquete polar. Una perforadora de Create puede explotarlos.|'
  "Arrakis non dà ovunque le stesse cose. Sottoterra giacciono grandi depositi: ferro sotto il Muro Scudo, rame sotto l'erg, redstone e lapislazzuli sotto le distese di sale, zinco nel deserto profondo, carbone sotto la calotta polare. Una trivella di Create può sfruttarli.|"
  'Arrakis não dá o mesmo em toda parte. Sob o solo há grandes jazidas: ferro sob a Muralha Escudo, cobre sob o erg, redstone e lápis-lazúli sob as salinas, zinco no deserto profundo, carvão sob a calota polar. Uma perfuratriz do Create pode explorá-las.|'
  'Arrakis nie wszędzie daje to samo. Pod ziemią leżą wielkie złoża: żelazo pod Murem Tarczowym, miedź pod ergiem, czerwony pył i lazuryt pod solniskami, cynk w głębokiej pustyni, węgiel pod czapą polarną. Wiertnica z Create potrafi je wydobywać.|'
  'Арракис не везде даёт одно и то же. Под землёй лежат большие месторождения: железо под Защитной стеной, медь под эргом, редстоун и лазурит под солончаками, цинк в глубокой пустыне, уголь под полярной шапкой. Буровая установка Create умеет их разрабатывать.|'
  'アラキスはどこでも同じものをくれるわけではない。地下には大きな鉱床が眠っている。遮蔽壁の下には鉄、エルグの下には銅、塩原の下にはレッドストーンとラピスラズリ、深砂漠には亜鉛、極冠の下には石炭。Createの採掘機なら掘り出せる。|'
  '아라키스는 어디서나 같은 것을 주지 않는다. 땅속에는 큰 광상이 잠들어 있다. 방벽산맥 아래에는 철, 에르그 아래에는 구리, 소금 평원 아래에는 레드스톤과 청금석, 깊은 사막에는 아연, 극관 아래에는 석탄. Create 채굴기로 캐낼 수 있다.|'
  '厄拉科斯并非处处出产相同。地下沉睡着大型矿床：屏蔽场城墙下是铁，沙海下是铜，盐沼下是红石和青金石，深漠里是锌，极冠下是煤。用机械动力的采矿机就能开采。')
t('dune.res.factor.worlds',
  'And some things come from one world only: diamonds from Giedi Prime, gold in quantity from Kaitain, crystals from Wallach IX, shigawire from Salusa Secundus, rice and wine from Caladan.|'
  'Et certaines choses ne viennent que d\'un monde : les diamants de Giedi Prime, l\'or en quantité de Kaitain, les cristaux de Wallach IX, le shigavrille de Salusa Secundus, le riz et le vin de Caladan.|'
  'Und manches kommt nur von einer Welt: Diamanten von Giedi Prime, Gold in Mengen von Kaitain, Kristalle von Wallach IX, Shigadraht von Salusa Secundus, Reis und Wein von Caladan.|'
  'Y algunas cosas vienen de un solo mundo: diamantes de Giedi Prime, oro en cantidad de Kaitain, cristales de Wallach IX, hilo shiga de Salusa Secundus, arroz y vino de Caladan.|'
  'E certe cose vengono da un solo mondo: i diamanti da Giedi Prime, l\'oro in quantità da Kaitain, i cristalli da Wallach IX, il filo shiga da Salusa Secundus, riso e vino da Caladan.|'
  'E há coisas que só vêm de um mundo: diamantes de Giedi Prime, ouro em quantidade de Kaitain, cristais de Wallach IX, fio shiga de Salusa Secundus, arroz e vinho de Caladan.|'
  'A niektóre rzeczy pochodzą tylko z jednego świata: diamenty z Giedi Prime, złoto w dużej ilości z Kaitainu, kryształy z Wallach IX, shigastruna z Salusy Secundus, ryż i wino z Kaladanu.|'
  'А кое-что есть лишь в одном мире: алмазы на Гиеди Прайм, много золота на Кайтэйне, кристаллы на Уаллахе IX, шигаструна на Салусе Секундус, рис и вино на Каладане.|'
  'そして一つの世界でしか手に入らないものもある。ダイヤモンドはジエディ・プライム、大量の金はカイテイン、結晶はウォラック9、シガワイヤーはサルーサ・セクンドゥス、米とワインはカラダンだ。|'
  '어떤 것은 한 세계에서만 난다. 다이아몬드는 지에디 프라임, 많은 금은 카이테인, 수정은 월락 9, 시가와이어는 살루사 세쿤두스, 쌀과 포도주는 칼라단이다.|'
  '还有些东西只产自一个世界：钻石产自羯地主星，大量黄金产自凯坦，晶体产自瓦拉赫九号星，志贺藤线产自萨鲁撒·塞康达斯，稻米和美酒产自卡拉丹。')

t('name', 'Goods of each land|Richesses des régions|Güter jeder Gegend|Riquezas de cada tierra|Ricchezze di ogni terra|Riquezas de cada terra|Dobra każdej krainy|Богатства земель|土地ごとの産物|지역별 자원|各地物产')
t('page1',
  'Arrakis keeps a little iron, copper and coal everywhere. The great deposits are deep under one region each:$(br2)Shield Wall: $(l)iron$()$(br)Erg: $(l)copper$()$(br)Salt flats: $(l)redstone, lapis$()$(br)Deep desert: $(l)zinc$()$(br)Polar cap: $(l)coal$()|'
  'Arrakis garde un peu de fer, de cuivre et de charbon partout. Les grands gisements sont en profondeur, chacun sous une région :$(br2)Bouclier : $(l)fer$()$(br)Erg : $(l)cuivre$()$(br)Plaines de sel : $(l)redstone, lapis$()$(br)Désert profond : $(l)zinc$()$(br)Calotte polaire : $(l)charbon$()|'
  'Ein wenig Eisen, Kupfer und Kohle gibt es überall auf Arrakis. Die großen Vorkommen liegen tief, jedes unter einer Gegend:$(br2)Schildwall: $(l)Eisen$()$(br)Erg: $(l)Kupfer$()$(br)Salzebenen: $(l)Redstone, Lapis$()$(br)Tiefe Wüste: $(l)Zink$()$(br)Polkappe: $(l)Kohle$()|'
  'Arrakis guarda un poco de hierro, cobre y carbón en todas partes. Los grandes yacimientos están en lo profundo, cada uno bajo una región:$(br2)Muralla Escudo: $(l)hierro$()$(br)Erg: $(l)cobre$()$(br)Salinas: $(l)redstone, lapislázuli$()$(br)Desierto profundo: $(l)zinc$()$(br)Casquete polar: $(l)carbón$()|'
  "Arrakis conserva ovunque un po' di ferro, rame e carbone. I grandi depositi stanno in profondità, ciascuno sotto una regione:$(br2)Muro Scudo: $(l)ferro$()$(br)Erg: $(l)rame$()$(br)Distese di sale: $(l)redstone, lapislazzuli$()$(br)Deserto profondo: $(l)zinco$()$(br)Calotta polare: $(l)carbone$()|"
  'Arrakis tem um pouco de ferro, cobre e carvão em toda parte. As grandes jazidas ficam no fundo, cada uma sob uma região:$(br2)Muralha Escudo: $(l)ferro$()$(br)Erg: $(l)cobre$()$(br)Salinas: $(l)redstone, lápis-lazúli$()$(br)Deserto profundo: $(l)zinco$()$(br)Calota polar: $(l)carvão$()|'
  'Na Arrakis wszędzie jest trochę żelaza, miedzi i węgla. Wielkie złoża leżą głęboko, każde pod jedną krainą:$(br2)Mur Tarczowy: $(l)żelazo$()$(br)Erg: $(l)miedź$()$(br)Solniska: $(l)czerwony pył, lazuryt$()$(br)Głęboka pustynia: $(l)cynk$()$(br)Czapa polarna: $(l)węgiel$()|'
  'На Арракисе везде есть немного железа, меди и угля. Большие месторождения лежат глубоко, каждое под своим краем:$(br2)Защитная стена: $(l)железо$()$(br)Эрг: $(l)медь$()$(br)Солончаки: $(l)редстоун, лазурит$()$(br)Глубокая пустыня: $(l)цинк$()$(br)Полярная шапка: $(l)уголь$()|'
  'アラキスではどこでも鉄、銅、石炭が少し採れる。大きな鉱床は地下深くにあり、地域ごとに違う。$(br2)遮蔽壁：$(l)鉄$()$(br)エルグ：$(l)銅$()$(br)塩原：$(l)レッドストーン、ラピスラズリ$()$(br)深砂漠：$(l)亜鉛$()$(br)極冠：$(l)石炭$()|'
  '아라키스 어디서나 철, 구리, 석탄이 조금씩 난다. 큰 광상은 깊은 곳에, 지역마다 하나씩 있다.$(br2)방벽산맥: $(l)철$()$(br)에르그: $(l)구리$()$(br)소금 평원: $(l)레드스톤, 청금석$()$(br)깊은 사막: $(l)아연$()$(br)극관: $(l)석탄$()|'
  '厄拉科斯处处都有少量铁、铜和煤。大型矿床深埋地下，每个地区各有所产：$(br2)屏蔽场城墙：$(l)铁$()$(br)沙海：$(l)铜$()$(br)盐沼：$(l)红石、青金石$()$(br)深漠：$(l)锌$()$(br)极冠：$(l)煤$()')
t('page2',
  'Each world keeps something of its own:$(br2)Caladan: $(l)rice, wine, fruit, fish$()$(br)Giedi Prime: $(l)diamonds$()$(br)Salusa Secundus: $(l)shigawire$()$(br)Kaitain: $(l)gold$()$(br)Wallach IX: $(l)amethyst$()$(br2)Only land nobody has visited yet holds these goods.|'
  'Chaque monde garde un bien à lui :$(br2)Caladan : $(l)riz, vin, fruits, poisson$()$(br)Giedi Prime : $(l)diamants$()$(br)Salusa Secundus : $(l)shigavrille$()$(br)Kaitain : $(l)or$()$(br)Wallach IX : $(l)améthyste$()$(br2)Seules les terres jamais visitées portent ces richesses.|'
  'Jede Welt hat ein eigenes Gut:$(br2)Caladan: $(l)Reis, Wein, Obst, Fisch$()$(br)Giedi Prime: $(l)Diamanten$()$(br)Salusa Secundus: $(l)Shigadraht$()$(br)Kaitain: $(l)Gold$()$(br)Wallach IX: $(l)Amethyst$()$(br2)Nur nie besuchtes Land birgt diese Güter.|'
  'Cada mundo guarda algo propio:$(br2)Caladan: $(l)arroz, vino, fruta, pescado$()$(br)Giedi Prime: $(l)diamantes$()$(br)Salusa Secundus: $(l)hilo shiga$()$(br)Kaitain: $(l)oro$()$(br)Wallach IX: $(l)amatista$()$(br2)Solo las tierras nunca visitadas tienen estas riquezas.|'
  'Ogni mondo ha un bene tutto suo:$(br2)Caladan: $(l)riso, vino, frutta, pesce$()$(br)Giedi Prime: $(l)diamanti$()$(br)Salusa Secundus: $(l)filo shiga$()$(br)Kaitain: $(l)oro$()$(br)Wallach IX: $(l)ametista$()$(br2)Solo le terre mai visitate hanno queste ricchezze.|'
  'Cada mundo guarda algo seu:$(br2)Caladan: $(l)arroz, vinho, frutas, peixe$()$(br)Giedi Prime: $(l)diamantes$()$(br)Salusa Secundus: $(l)fio shiga$()$(br)Kaitain: $(l)ouro$()$(br)Wallach IX: $(l)ametista$()$(br2)Só as terras nunca visitadas têm essas riquezas.|'
  'Każdy świat ma coś własnego:$(br2)Kaladan: $(l)ryż, wino, owoce, ryby$()$(br)Giedi Prime: $(l)diamenty$()$(br)Salusa Secundus: $(l)shigadrut$()$(br)Kaitain: $(l)złoto$()$(br)Wallach IX: $(l)ametyst$()$(br2)Tylko nigdy nieodwiedzone ziemie kryją te dobra.|'
  'У каждого мира есть своё добро:$(br2)Каладан: $(l)рис, вино, фрукты, рыба$()$(br)Гиеди Прайм: $(l)алмазы$()$(br)Салуса Секундус: $(l)шигаструна$()$(br)Кайтэйн: $(l)золото$()$(br)Уоллах IX: $(l)аметист$()$(br2)Эти богатства есть только там, где никто ещё не бывал.|'
  '星ごとに固有の産物がある。$(br2)カラダン：$(l)米、ワイン、果物、魚$()$(br)ジエディ・プライム：$(l)ダイヤモンド$()$(br)サルーサ・セクンドゥス：$(l)シガワイヤー$()$(br)カイテイン：$(l)金$()$(br)ワラックIX：$(l)アメジスト$()$(br2)まだ誰も訪れていない土地にだけある。|'
  '세계마다 고유한 산물이 있다.$(br2)칼라단: $(l)쌀, 포도주, 과일, 생선$()$(br)지에디 프라임: $(l)다이아몬드$()$(br)살루사 세쿤두스: $(l)시가와이어$()$(br)카이테인: $(l)금$()$(br)월락 IX: $(l)자수정$()$(br2)아직 아무도 가 보지 않은 땅에만 있다.|'
  '每个世界各有特产：$(br2)卡拉丹：$(l)稻米、葡萄酒、水果、鱼$()$(br)杰第主星：$(l)钻石$()$(br)萨鲁撒·塞康达斯：$(l)志贺藤丝$()$(br)凯坦：$(l)黄金$()$(br)瓦拉赫九号：$(l)紫水晶$()$(br2)只有从未踏足的土地才有这些。')
t('page3',
  'A $(l)Deposit Scanner$() points to the nearest deposit. Dig down to it, set a $(l)Miner Bearing$() just above with a $(l)Mine Head$() directly under it, and give it rotation: it never runs dry.$(br2)The bearing asks for an amethyst shard: mix two quartz and spice in a heated basin.|'
  "Le $(l)Deposit Scanner$() indique le gisement le plus proche. Creusez jusqu'à lui, posez un $(l)Miner Bearing$() juste au-dessus avec une $(l)Mine Head$() collée dessous, et faites-le tourner : il ne s'épuise pas.$(br2)Le Miner Bearing demande un éclat d'améthyste : deux quartz et de l'épice dans un bassin chauffé.|"
  'Der $(l)Deposit Scanner$() zeigt zum nächsten Vorkommen. Grabt euch hinab, setzt knapp darüber ein $(l)Miner Bearing$() mit einem $(l)Mine Head$() direkt darunter und dreht es: Es versiegt nicht.$(br2)Das Lager braucht eine Amethystscherbe: zwei Quarz und Gewürz in einem beheizten Becken mischen.|'
  'El $(l)Deposit Scanner$() señala el yacimiento más cercano. Cava hasta él, coloca justo encima un $(l)Miner Bearing$() con una $(l)Mine Head$() debajo y hazlo girar: no se agota.$(br2)El Miner Bearing pide un fragmento de amatista: mezcla dos cuarzos y especia en una cuenca caliente.|'
  'Il $(l)Deposit Scanner$() indica il deposito più vicino. Scava fino a raggiungerlo, metti appena sopra un $(l)Miner Bearing$() con una $(l)Mine Head$() sotto e fallo girare: non si esaurisce.$(br2)Il Miner Bearing richiede un frammento di ametista: mescola due quarzi e spezia in un bacile riscaldato.|'
  'O $(l)Deposit Scanner$() aponta para a jazida mais próxima. Cave até ela, coloque logo acima um $(l)Miner Bearing$() com uma $(l)Mine Head$() por baixo e faça-o girar: não se esgota.$(br2)O Miner Bearing pede um fragmento de ametista: misture dois quartzos e especiaria numa bacia aquecida.|'
  '$(l)Deposit Scanner$() wskazuje najbliższe złoże. Dokop się do niego, ustaw tuż nad nim $(l)Miner Bearing$() z $(l)Mine Head$() pod spodem i wpraw go w obroty: nie wyczerpie się.$(br2)Miner Bearing wymaga odłamka ametystu: zmieszaj dwa kwarce i przyprawę w ogrzewanej misie.|'
  '$(l)Сканер месторождений$() указывает на ближайшее месторождение. Прокопайтесь к нему, поставьте чуть выше $(l)Шахтёрный механизм$(), прямо под ним $(l)Шахтёрный бур$() и дайте вращение: оно не иссякнет.$(br2)Механизму нужен осколок аметиста: смешайте два кварца и пряность в нагретой чаше.|'
  '$(l)Deposit Scanner$()は一番近い鉱床を指す。そこまで掘り下げ、すぐ上に$(l)Miner Bearing$()、その真下に$(l)Mine Head$()を置いて回せば、尽きることなく掘れる。$(br2)Miner Bearingにはアメジストの欠片が要る。加熱した鉢でクォーツ2つとスパイスを混ぜて作る。|'
  '$(l)Deposit Scanner$()는 가장 가까운 광상을 가리킨다. 거기까지 파 내려가 바로 위에 $(l)Miner Bearing$()을, 그 바로 아래에 $(l)Mine Head$()를 놓고 돌리면 마르지 않는다.$(br2)Miner Bearing에는 자수정 조각이 필요하다. 가열한 대야에 석영 두 개와 스파이스를 섞어 만든다.|'
  '$(l)矿藏扫描仪$()指向最近的矿床。向下挖到它，在正上方放置$(l)开采轴承$()，紧贴其下装上$(l)采矿钻头$()并让它转动：矿床永不枯竭。$(br2)开采轴承需要紫水晶碎片：在加热的工作盆里用两份石英和香料混合即可。')

for i, lang in enumerate(LANGS):
    path = os.path.join(ASSETS, 'lang', lang + '.json')
    with open(path, encoding='utf-8', newline='') as f:
        text = f.read()
    have = json.loads(text)
    new = {k: v[i] for k, v in T.items() if '.' in k}
    for k in [k for k in new if k in have]:
        assert have[k] == new[k], (lang, k, 'change it by hand or remove it first')
        del new[k]
    if new:
        end = text.rstrip()
        assert end.endswith('}')
        add = ''.join(',\n  %s: %s' % (json.dumps(k), json.dumps(v, ensure_ascii=False)) for k, v in new.items())
        with open(path, 'w', encoding='utf-8', newline='') as f:
            f.write(end[:-1].rstrip() + add + '\n}' + text[len(end):])
    entry = {'name': T['name'][i], 'icon': 'minecraft:raw_iron', 'category': 'dune:survie', 'sortnum': 7,
             'pages': [{'type': 'patchouli:text', 'text': T[p][i]} for p in ('page1', 'page2', 'page3')]}
    folder = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries')
    with open(os.path.join(folder, 'ressources.json'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
print('ok')
