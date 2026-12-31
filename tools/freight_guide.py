#!/usr/bin/env python3
"""The guide page of the goods of Caladan, in the eleven languages: python tools/freight_guide.py
The numbers come from server/kubejs/server_scripts/dune_freight_sites.js and dune_freight_engine.js."""
import json, os

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                    'server', 'kubejs', 'assets', 'dune', 'patchouli_books', 'guide')
# title, then the pages: road of a crate, rice, wine, fruit, fish, keeping, ports, uses
TEXT = {
    'en_us': ['Goods of Caladan', [
        "Caladan feeds the other worlds. Build a site there with your own blocks, stand in the middle and ask your $(l)counsellor$() or the $(l)Guild agent$() to read it.$(br2)Each site gives one harvest a day. Prepare the goods, pack $(l)eight and a barrel$() into a crate, load it at the port of Caladan, then deliver it on another world.",
        "$(l)Rice terraces$()$(br2)Three steps, one block above the other. On each: at least $(l)8 plots$() of farmland and some water. No plot may be dry.$(br2)Mill the paddy to get rice.",
        "$(l)Vineyard$()$(br2)$(l)24 sweet berry bushes$() under the open sky, on $(l)4 heights$() at least.$(br2)The slope makes the wine: facing south, south wine; facing east, east wine; any other way, shade wine.$(br2)Press two grapes in a basin, then mix the must with a glass bottle.",
        "$(l)Orchard$()$(br2)$(l)12 trees$() or saplings of $(l)3 kinds$(). Two trees of the same kind need two blocks between them.$(br2)Dry the melons in a smoker, or in the smoke of a fan.",
        "$(l)Fishery$()$(br2)$(l)6 barrels$() touching water, and $(l)8 packed ice$() under a roof.$(br2)Cut the catch with a saw, then mix the fillet with ice.",
        "$(l)On the road$()$(br2)Goods lose freshness, and stale ones pay less:$(br2)Rice: keep out of water and rain.$(br)Wine: do not run, keep out of the desert sun.$(br)Fruit: do not linger.$(br)Fish: carry ice, one block a minute.$(br2)If you die, the hold is lost.",
        "$(l)The ports$()$(br2)Arrakeen: pirates.$(br)Carthag: a quarter goes to the tax.$(br)Giedi Prime: likes shade wine; a rival halves one price a day.$(br)Salusa Secundus: one antidote for each kind.$(br)Wallach IX: likes east wine; bring a book and quill.$(br)Kaitain: pays best, but wants all four goods.",
        "$(l)Other uses$()$(br2)A crate can also go to your colony, for health and faith; to the Fremen, as a gift with a literjon of water; or to the banquet table of Kaitain, for a free CHOAM vote.$(br2)The first sale in a port signs a treaty: it pays more from then on."]],
    'fr_fr': ['Les denrées de Caladan', [
        "Caladan nourrit les autres mondes. Bâtissez-y une exploitation avec vos blocs, placez-vous au milieu et demandez à votre $(l)conseiller$() ou à l'$(l)agent de la Guilde$() de la lire.$(br2)Chacune donne une récolte par jour. Préparez les biens, mettez-en $(l)huit et un tonneau$() en caisse, chargez-la au port de Caladan, puis livrez-la sur un autre monde.",
        "$(l)Rizières$()$(br2)Trois marches, chacune un bloc plus haut. Sur chacune : au moins $(l)8 parcelles$() de terre labourée et de l'eau. Aucune parcelle ne doit être sèche.$(br2)Passez le paddy à la meule pour avoir du riz.",
        "$(l)Vignoble$()$(br2)$(l)24 buissons de baies sucrées$() à ciel ouvert, sur $(l)4 hauteurs$() au moins.$(br2)La pente fait le vin : tournée au sud, vin du sud ; à l'est, vin de l'est ; autrement, vin d'ombre.$(br2)Pressez deux raisins dans un bassin, puis mélangez le moût à une fiole.",
        "$(l)Verger$()$(br2)$(l)12 arbres$() ou pousses de $(l)3 essences$(). Deux arbres de même essence veulent deux blocs entre eux.$(br2)Séchez les melons au fumoir, ou dans la fumée d'un ventilateur.",
        "$(l)Pêcherie$()$(br2)$(l)6 tonneaux$() touchant l'eau, et $(l)8 blocs de glace compactée$() sous un toit.$(br2)Coupez la pêche à la scie, puis mélangez le filet à de la glace.",
        "$(l)En route$()$(br2)Les biens perdent leur fraîcheur et se vendent alors moins cher :$(br2)Riz : ni eau ni pluie.$(br)Vin : ne courez pas, évitez le soleil du désert.$(br)Fruits : ne traînez pas.$(br)Poisson : un bloc de glace par minute.$(br2)Si vous mourez, la cargaison est perdue.",
        "$(l)Les ports$()$(br2)Arrakeen : des pirates.$(br)Carthag : un quart part en taxe.$(br)Giedi Prime : aime le vin d'ombre ; un rival casse un prix par jour.$(br)Salusa Secundus : un antidote par sorte.$(br)Wallach IX : aime le vin de l'est ; apportez un livre et une plume.$(br)Kaitain : paie le mieux, mais veut les quatre biens.",
        "$(l)Autres usages$()$(br2)Une caisse peut aller à votre colonie, pour la santé et la foi ; aux Fremen, en cadeau avec un literjon d'eau ; ou à la table du banquet de Kaitain, pour une voix gratuite à la CHOM.$(br2)La première vente dans un port signe un traité : il paie mieux ensuite."]],
    'de_de': ['Güter von Caladan', [
        "Caladan ernährt die anderen Welten. Baue dort einen Betrieb aus eigenen Blöcken, stell dich in die Mitte und bitte deinen $(l)Berater$() oder den $(l)Gildenagenten$(), ihn zu prüfen.$(br2)Jeder gibt eine Ernte am Tag. Verarbeite die Güter, packe $(l)acht und ein Fass$() in eine Kiste, lade sie im Hafen von Caladan und liefere sie auf einer anderen Welt ab.",
        "$(l)Reisterrassen$()$(br2)Drei Stufen, jede einen Block höher. Auf jeder: mindestens $(l)8 Felder$() Ackerboden und Wasser. Kein Feld darf trocken sein.$(br2)Mahle den Paddy zu Reis.",
        "$(l)Weinberg$()$(br2)$(l)24 Süßbeerensträucher$() unter freiem Himmel, auf mindestens $(l)4 Höhen$().$(br2)Der Hang macht den Wein: nach Süden Südwein, nach Osten Ostwein, sonst Schattenwein.$(br2)Presse zwei Trauben in einem Becken, dann mische den Most mit einer Glasflasche.",
        "$(l)Obstgarten$()$(br2)$(l)12 Bäume$() oder Setzlinge aus $(l)3 Arten$(). Zwischen zwei Bäumen einer Art müssen zwei Blöcke liegen.$(br2)Trockne die Melonen im Räucherofen oder im Rauch eines Lüfters.",
        "$(l)Fischerei$()$(br2)$(l)6 Fässer$(), die Wasser berühren, und $(l)8 Packeis$() unter einem Dach.$(br2)Schneide den Fang mit einer Säge, dann mische das Filet mit Eis.",
        "$(l)Unterwegs$()$(br2)Güter verlieren Frische und bringen dann weniger ein:$(br2)Reis: kein Wasser, kein Regen.$(br)Wein: nicht rennen, Wüstensonne meiden.$(br)Obst: nicht trödeln.$(br)Fisch: ein Block Eis je Minute.$(br2)Stirbst du, ist die Ladung verloren.",
        "$(l)Die Häfen$()$(br2)Arrakeen: Piraten.$(br)Carthag: ein Viertel geht an die Steuer.$(br)Giedi Primus: mag Schattenwein; ein Rivale halbiert täglich einen Preis.$(br)Salusa Secundus: ein Gegengift je Sorte.$(br)Wallach IX: mag Ostwein; bring Buch und Feder mit.$(br)Kaitain: zahlt am besten, will aber alle vier Güter.",
        "$(l)Andere Wege$()$(br2)Eine Kiste kann auch an deine Kolonie gehen, für Gesundheit und Glauben; an die Fremen, als Geschenk mit einem Literjon Wasser; oder an die Banketttafel von Kaitain, für eine freie CHOAM-Stimme.$(br2)Der erste Verkauf in einem Hafen besiegelt einen Vertrag: Danach zahlt er mehr."]],
    'es_es': ['Bienes de Caladan', [
        "Caladan alimenta a los demás mundos. Construye allí una explotación con tus bloques, ponte en el centro y pide a tu $(l)consejero$() o al $(l)agente de la Cofradía$() que la revise.$(br2)Cada una da una cosecha al día. Prepara los bienes, mete $(l)ocho y un barril$() en una caja, cárgala en el puerto de Caladan y entrégala en otro mundo.",
        "$(l)Terrazas de arroz$()$(br2)Tres escalones, cada uno un bloque más alto. En cada uno: al menos $(l)8 parcelas$() de tierra de cultivo y agua. Ninguna puede estar seca.$(br2)Muele el arroz con cáscara.",
        "$(l)Viñedo$()$(br2)$(l)24 arbustos de bayas dulces$() a cielo abierto, en al menos $(l)4 alturas$().$(br2)La ladera hace el vino: hacia el sur, vino del sur; hacia el este, vino del este; si no, vino de sombra.$(br2)Prensa dos uvas en una cuenca y mezcla el mosto con un frasco.",
        "$(l)Huerto$()$(br2)$(l)12 árboles$() o brotes de $(l)3 tipos$(). Dos árboles del mismo tipo necesitan dos bloques entre ellos.$(br2)Seca los melones en un ahumador o en el humo de un ventilador.",
        "$(l)Pesquería$()$(br2)$(l)6 barriles$() que toquen agua y $(l)8 bloques de hielo compacto$() bajo techo.$(br2)Corta la pesca con una sierra y mezcla el filete con hielo.",
        "$(l)En camino$()$(br2)Los bienes pierden frescura y entonces valen menos:$(br2)Arroz: ni agua ni lluvia.$(br)Vino: no corras y evita el sol del desierto.$(br)Fruta: no te entretengas.$(br)Pescado: un bloque de hielo por minuto.$(br2)Si mueres, pierdes la carga.",
        "$(l)Los puertos$()$(br2)Arrakeen: piratas.$(br)Carthag: un cuarto se va en impuestos.$(br)Giedi Prime: le gusta el vino de sombra; un rival rebaja un precio al día.$(br)Salusa Secundus: un antídoto por tipo.$(br)Wallach IX: le gusta el vino del este; lleva libro y pluma.$(br)Kaitain: paga mejor, pero quiere los cuatro bienes.",
        "$(l)Otros usos$()$(br2)Una caja también puede ir a tu colonia, para la salud y la fe; a los Fremen, como regalo con un literjón de agua; o a la mesa del banquete de Kaitain, por un voto gratis en la CHOAM.$(br2)La primera venta en un puerto firma un tratado: desde entonces paga más."]],
    'it_it': ['Merci di Caladan', [
        "Caladan nutre gli altri mondi. Costruisci lì un sito con i tuoi blocchi, mettiti al centro e chiedi al tuo $(l)consigliere$() o all'$(l)agente della Gilda$() di esaminarlo.$(br2)Ognuno dà un raccolto al giorno. Prepara i beni, metti $(l)otto pezzi e un barile$() in una cassa, caricala al porto di Caladan e consegnala su un altro mondo.",
        "$(l)Terrazze di riso$()$(br2)Tre gradini, ognuno un blocco più in alto. Su ciascuno: almeno $(l)8 zolle$() coltivate e acqua. Nessuna zolla può essere secca.$(br2)Macina il risone per avere il riso.",
        "$(l)Vigneto$()$(br2)$(l)24 cespugli di bacche dolci$() a cielo aperto, su almeno $(l)4 altezze$().$(br2)Il pendio fa il vino: verso sud, vino del sud; verso est, vino dell'est; altrimenti vino d'ombra.$(br2)Pressa due grappoli in un bacino, poi mescola il mosto con un'ampolla.",
        "$(l)Frutteto$()$(br2)$(l)12 alberi$() o arboscelli di $(l)3 specie$(). Due alberi della stessa specie vogliono due blocchi in mezzo.$(br2)Essicca i meloni nell'affumicatore o nel fumo di una ventola.",
        "$(l)Peschiera$()$(br2)$(l)6 barili$() a contatto con l'acqua e $(l)8 blocchi di ghiaccio compatto$() sotto un tetto.$(br2)Taglia il pescato con una sega, poi mescola il filetto con il ghiaccio.",
        "$(l)In viaggio$()$(br2)I beni perdono freschezza e allora rendono meno:$(br2)Riso: niente acqua né pioggia.$(br)Vino: non correre, evita il sole del deserto.$(br)Frutta: non attardarti.$(br)Pesce: un blocco di ghiaccio al minuto.$(br2)Se muori, il carico è perso.",
        "$(l)I porti$()$(br2)Arrakeen: pirati.$(br)Carthag: un quarto va in tasse.$(br)Giedi Primo: ama il vino d'ombra; un rivale dimezza un prezzo al giorno.$(br)Salusa Secundus: un antidoto per tipo.$(br)Wallach IX: ama il vino dell'est; porta libro e penna.$(br)Kaitain: paga di più, ma vuole tutti e quattro i beni.",
        "$(l)Altri usi$()$(br2)Una cassa può andare anche alla tua colonia, per salute e fede; ai Fremen, in dono con un literjon d'acqua; o alla tavola del banchetto di Kaitain, per un voto CHOAM gratuito.$(br2)La prima vendita in un porto firma un trattato: da allora paga di più."]],
    'pt_br': ['Bens de Caladan', [
        "Caladan alimenta os outros mundos. Construa lá uma área com seus blocos, fique no meio e peça ao seu $(l)conselheiro$() ou ao $(l)agente da Guilda$() para avaliá-la.$(br2)Cada uma dá uma colheita por dia. Prepare os bens, coloque $(l)oito e um barril$() em uma caixa, carregue-a no porto de Caladan e entregue em outro mundo.",
        "$(l)Terraços de arroz$()$(br2)Três degraus, cada um um bloco acima. Em cada um: pelo menos $(l)8 canteiros$() de terra arada e água. Nenhum pode estar seco.$(br2)Moa o arroz em casca.",
        "$(l)Vinhedo$()$(br2)$(l)24 arbustos de bagas doces$() a céu aberto, em pelo menos $(l)4 alturas$().$(br2)A encosta faz o vinho: para o sul, vinho do sul; para o leste, vinho do leste; senão, vinho de sombra.$(br2)Prense duas uvas em uma bacia e misture o mosto com um frasco.",
        "$(l)Pomar$()$(br2)$(l)12 árvores$() ou mudas de $(l)3 tipos$(). Duas árvores do mesmo tipo precisam de dois blocos entre elas.$(br2)Seque os melões no defumador ou na fumaça de um ventilador.",
        "$(l)Pesqueiro$()$(br2)$(l)6 barris$() encostados na água e $(l)8 blocos de gelo compactado$() sob um teto.$(br2)Corte o pescado com uma serra e misture o filé com gelo.",
        "$(l)Na estrada$()$(br2)Os bens perdem frescor e então valem menos:$(br2)Arroz: nem água nem chuva.$(br)Vinho: não corra, evite o sol do deserto.$(br)Fruta: não demore.$(br)Peixe: um bloco de gelo por minuto.$(br2)Se você morrer, a carga se perde.",
        "$(l)Os portos$()$(br2)Arrakeen: piratas.$(br)Carthag: um quarto vai para o imposto.$(br)Giedi Prime: gosta de vinho de sombra; um rival corta um preço por dia.$(br)Salusa Secundus: um antídoto por tipo.$(br)Wallach IX: gosta de vinho do leste; leve livro e pena.$(br)Kaitain: paga melhor, mas quer os quatro bens.",
        "$(l)Outros usos$()$(br2)Uma caixa também pode ir para sua colônia, por saúde e fé; para os Fremen, como presente com um literjon de água; ou para a mesa do banquete de Kaitain, por um voto grátis na CHOAM.$(br2)A primeira venda em um porto assina um tratado: depois disso ele paga mais."]],
    'pl_pl': ['Dobra Kaladanu', [
        "Kaladan żywi inne światy. Zbuduj tam gospodarstwo z własnych bloków, stań pośrodku i poproś $(l)doradcę$() albo $(l)agenta Gildii$(), by je ocenił.$(br2)Każde daje jeden zbiór dziennie. Przygotuj dobra, spakuj $(l)osiem sztuk i beczkę$() w skrzynię, załaduj ją w porcie Kaladanu i dostarcz na inny świat.",
        "$(l)Tarasy ryżowe$()$(br2)Trzy stopnie, każdy o blok wyżej. Na każdym co najmniej $(l)8 pól$() ziemi uprawnej i woda. Żadne pole nie może być suche.$(br2)Zmiel ryż niełuskany.",
        "$(l)Winnica$()$(br2)$(l)24 krzewy słodkich jagód$() pod gołym niebem, na co najmniej $(l)4 wysokościach$().$(br2)Stok tworzy wino: na południe wino południowe, na wschód wschodnie, inaczej cieniste.$(br2)Sprasuj dwa winogrona w misie, a potem zmieszaj moszcz z butelką.",
        "$(l)Sad$()$(br2)$(l)12 drzew$() lub sadzonek $(l)3 gatunków$(). Między drzewami jednego gatunku muszą być dwa bloki.$(br2)Susz melony w wędzarce albo w dymie wentylatora.",
        "$(l)Rybołówstwo$()$(br2)$(l)6 beczek$() stykających się z wodą i $(l)8 bloków zbitego lodu$() pod dachem.$(br2)Potnij połów piłą, a potem zmieszaj filet z lodem.",
        "$(l)W drodze$()$(br2)Dobra tracą świeżość, a wtedy są tańsze:$(br2)Ryż: bez wody i deszczu.$(br)Wino: nie biegaj, unikaj pustynnego słońca.$(br)Owoce: nie zwlekaj.$(br)Ryby: jeden blok lodu na minutę.$(br2)Gdy zginiesz, ładunek przepada.",
        "$(l)Porty$()$(br2)Arrakin: piraci.$(br)Kartagina: ćwierć zabiera podatek.$(br)Giedi Prime: lubi wino cieniste; rywal codziennie zbija jedną cenę.$(br)Salusa Secundus: jedno antidotum na rodzaj.$(br)Wallach IX: lubi wino wschodnie; weź książkę i pióro.$(br)Kaitain: płaci najlepiej, ale chce wszystkich czterech dóbr.",
        "$(l)Inne użycie$()$(br2)Skrzynia może też trafić do twojej kolonii, dla zdrowia i wiary; do Fremenów, w darze z literjonem wody; albo na stół bankietowy na Kaitain, za darmowy głos w CHOAM.$(br2)Pierwsza sprzedaż w porcie pieczętuje traktat: odtąd płaci więcej."]],
    'ru_ru': ['Товары Каладана', [
        "Каладан кормит другие миры. Постройте там хозяйство из своих блоков, встаньте посередине и попросите $(l)советника$() или $(l)агента Гильдии$() осмотреть его.$(br2)Каждое даёт один урожай в день. Обработайте товар, сложите $(l)восемь штук и бочку$() в ящик, погрузите его в порту Каладана и доставьте в другой мир.",
        "$(l)Рисовые террасы$()$(br2)Три ступени, каждая на блок выше. На каждой не меньше $(l)8 грядок$() и вода. Сухих грядок быть не должно.$(br2)Смелите неочищенный рис.",
        "$(l)Виноградник$()$(br2)$(l)24 куста сладких ягод$() под открытым небом, не меньше чем на $(l)4 высотах$().$(br2)Вино зависит от склона: на юг — южное, на восток — восточное, иначе — теневое.$(br2)Отожмите две грозди в чаше, затем смешайте сусло с пузырьком.",
        "$(l)Сад$()$(br2)$(l)12 деревьев$() или саженцев $(l)3 видов$(). Между деревьями одного вида нужно два блока.$(br2)Сушите дыни в коптильне или в дыму вентилятора.",
        "$(l)Рыбный промысел$()$(br2)$(l)6 бочек$() у воды и $(l)8 блоков плотного льда$() под крышей.$(br2)Разрежьте улов пилой, затем смешайте филе со льдом.",
        "$(l)В пути$()$(br2)Товар теряет свежесть и стоит дешевле:$(br2)Рис: беречь от воды и дождя.$(br)Вино: не бегать, избегать солнца пустыни.$(br)Фрукты: не медлить.$(br)Рыба: блок льда в минуту.$(br2)Если вы погибнете, груз пропадёт.",
        "$(l)Порты$()$(br2)Арракин: пираты.$(br)Карфаг: четверть уходит на налог.$(br)Гьеди Прайм: любит теневое вино; соперник каждый день сбивает одну цену.$(br)Салуса Секундус: по противоядию на вид товара.$(br)Уаллах IX: любит восточное вино; возьмите книгу с пером.$(br)Кайтэйн: платит лучше всех, но хочет все четыре товара.",
        "$(l)Другое применение$()$(br2)Ящик можно отдать своей колонии ради здоровья и веры; фрименам — в дар вместе с литерджоном воды; или к пиршественному столу Кайтэйна — за бесплатный голос в ОСПЧТ.$(br2)Первая продажа в порту скрепляет договор: дальше там платят больше."]],
    'ja_jp': ['カラダンの産物', [
        "カラダンは他の星々を養う。自分のブロックで農場を作り、中央に立って$(l)相談役$()か$(l)ギルドの代理人$()に見てもらおう。$(br2)収穫はそれぞれ1日1回。加工した産物$(l)8個と樽1個$()を木箱にし、カラダンの港で積み、別の星で届ける。",
        "$(l)棚田$()$(br2)1ブロックずつ高くなる3段。各段に耕地$(l)8マス$()以上と水。乾いた耕地があってはならない。$(br2)籾を石臼で挽くと米になる。",
        "$(l)ぶどう園$()$(br2)空の下にスイートベリーの低木を$(l)24本$()、$(l)4段$()以上の高さに。$(br2)斜面の向きで酒が変わる。南向きは南の酒、東向きは東の酒、それ以外は日陰の酒。$(br2)ぶどう2つを鉢で搾り、果汁をガラス瓶と混ぜる。",
        "$(l)果樹園$()$(br2)$(l)3種類$()の木か苗木を$(l)12本$()。同じ種類の木は間を2ブロック空ける。$(br2)メロンは燻製器か、ファンの煙で乾かす。",
        "$(l)漁場$()$(br2)水に触れた樽$(l)6個$()と、屋根の下の氷塊$(l)8個$()。$(br2)獲物をのこぎりで切り、切り身を氷と混ぜる。",
        "$(l)道中$()$(br2)鮮度が落ちると値も下がる。$(br2)米：水と雨を避ける。$(br)酒：走らない。砂漠の日差しを避ける。$(br)果物：寄り道をしない。$(br)魚：1分に氷1個。$(br2)死ぬと積荷は失われる。",
        "$(l)港$()$(br2)アラキーン：海賊が出る。$(br)カルタグ：4分の1が税。$(br)ジエディ・プライム：日陰の酒を好む。競争相手が毎日1品の値を下げる。$(br)サルサ・セクンドゥス：1種類につき解毒剤1個。$(br)ウォラック9：東の酒を好む。本と羽根ペンが必要。$(br)カイテイン：最も高いが、4品すべてを求める。",
        "$(l)他の使い道$()$(br2)木箱は自分のコロニーに渡せば健康と信仰が上がる。フレメンには水のリッタージョンを添えて贈る。カイテインの宴の席に出せば、CHOAMの投票が1回無料になる。$(br2)港で初めて売ると条約が結ばれ、以後は高く売れる。"]],
    'ko_kr': ['칼라단의 산물', [
        "칼라단은 다른 세계들을 먹여 살립니다. 그곳에 직접 농장을 짓고 가운데 서서 $(l)조언자$()나 $(l)길드 대리인$()에게 살펴 달라고 하세요.$(br2)농장마다 하루 한 번 수확합니다. 산물을 가공해 $(l)8개와 통 1개$()로 상자를 만들고, 칼라단 항구에서 실어 다른 세계에 배달하세요.",
        "$(l)계단식 논$()$(br2)한 블록씩 높아지는 3단. 단마다 경작지 $(l)8칸$() 이상과 물이 필요합니다. 마른 칸이 있으면 안 됩니다.$(br2)벼를 맷돌로 갈면 쌀이 됩니다.",
        "$(l)포도밭$()$(br2)하늘이 트인 곳에 달콤한 열매 덤불 $(l)24개$(), 높이는 $(l)4단$() 이상.$(br2)비탈이 포도주를 정합니다. 남향은 남쪽 포도주, 동향은 동쪽 포도주, 그 밖은 그늘 포도주.$(br2)포도 2개를 대야에서 짜고, 즙을 유리병과 섞으세요.",
        "$(l)과수원$()$(br2)$(l)3종$()의 나무나 묘목 $(l)12그루$(). 같은 종 사이는 두 블록을 비우세요.$(br2)멜론은 훈연기나 선풍기 연기로 말립니다.",
        "$(l)어장$()$(br2)물에 닿은 통 $(l)6개$()와 지붕 아래 꽁꽁 언 얼음 $(l)8개$().$(br2)잡은 고기를 톱으로 자르고, 살코기를 얼음과 섞으세요.",
        "$(l)길 위에서$()$(br2)신선도가 떨어지면 값도 내려갑니다.$(br2)쌀: 물과 비를 피하세요.$(br)포도주: 뛰지 말고 사막의 해를 피하세요.$(br)과일: 지체하지 마세요.$(br)생선: 1분에 얼음 1개.$(br2)죽으면 화물을 잃습니다.",
        "$(l)항구$()$(br2)아라킨: 해적.$(br)카르타그: 4분의 1이 세금.$(br)기에디 프라임: 그늘 포도주을 좋아하고, 경쟁자가 매일 한 품목 값을 낮춥니다.$(br)살루사 세쿤두스: 종류마다 해독제 1개.$(br)월락 9: 동쪽 포도주을 좋아하고, 책과 깃펜이 필요합니다.$(br)카이테인: 값이 가장 좋지만 네 가지를 모두 원합니다.",
        "$(l)다른 쓰임$()$(br2)상자는 내 식민지에 주면 건강과 신앙이 오르고, 프레멘에게는 물 한 리터존과 함께 선물하며, 카이테인의 연회상에 올리면 초암 투표 한 번이 무료입니다.$(br2)항구에서 처음 팔면 조약을 맺어 이후 값을 더 받습니다."]],
    'zh_cn': ['卡拉丹特产', [
        "卡拉丹养活着其他世界。用自己的方块在那里建一处产地，站在中间，请你的$(l)顾问$()或$(l)公会代理人$()查看。$(br2)每处产地每天收获一次。加工后，将$(l)八份货物和一个木桶$()装成货箱，在卡拉丹港口装船，再送到另一个世界。",
        "$(l)稻田$()$(br2)三级梯田，每级高一格。每级至少$(l)8块$()耕地并有水，不能有干旱的耕地。$(br2)将稻谷磨成米。",
        "$(l)葡萄园$()$(br2)露天种植$(l)24丛甜浆果$()，至少分布在$(l)4个高度$()。$(br2)坡向决定酒：朝南为南坡酒，朝东为东坡酒，其他为阴坡酒。$(br2)在工作盆中压榨两份葡萄，再将葡萄汁与玻璃瓶混合。",
        "$(l)果园$()$(br2)$(l)3种$()树或树苗共$(l)12棵$()。同种的树之间要隔两格。$(br2)用烟熏炉或鼓风机的烟将瓜烘干。",
        "$(l)渔场$()$(br2)$(l)6个木桶$()接触水，屋顶下放$(l)8块浮冰$()。$(br2)用动力锯切开渔获，再将鱼片与冰混合。",
        "$(l)路上$()$(br2)货物会失去新鲜度，价格随之下降：$(br2)米：避开水和雨。$(br)酒：不要奔跑，避开沙漠的烈日。$(br)水果：不要耽搁。$(br)鱼：每分钟一块冰。$(br2)如果你死亡，货物就会丢失。",
        "$(l)各个港口$()$(br2)阿拉基恩：有海盗。$(br)迦太格：四分之一交税。$(br)羯地主星：喜欢阴坡酒；对手每天压低一种价格。$(br)萨鲁撒·塞康达斯：每种货物一份解毒剂。$(br)瓦拉赫九号星：喜欢东坡酒；请带书与笔。$(br)凯坦：出价最高，但四种货物都要。",
        "$(l)其他用途$()$(br2)货箱也可以送给你的殖民地，提升健康和信仰；配上一壶水赠给弗雷曼人；或摆上凯坦的宴席，换取一次免费的CHOAM投票。$(br2)在一个港口首次售出会签订条约，此后价格更高。"]],
}

def main():
    for lang, (name, pages) in TEXT.items():
        assert len(pages) == 8, lang
        entry = {'name': name, 'icon': 'dune:cld_crate_sun', 'category': 'dune:survie', 'sortnum': 8,
                 'pages': [{'type': 'patchouli:text', 'text': t} for t in pages]}
        with open(os.path.join(ROOT, lang, 'entries', 'caladan.json'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('freight guide: %d languages, 8 pages' % len(TEXT))

if __name__ == '__main__':
    main()
