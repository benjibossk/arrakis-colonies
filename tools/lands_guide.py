"""Writes the pages of the lands of Arrakis and of the last fight for Rakis in the guide, in every language, at the end of the front. Run again after a change.

The numbers come from dune_lands_engine.js (LANDS_RULES, LANDS_IDLE, LANDS_REST), dune_fall_engine.js and dune_rakis_engine.js; tools/test_lands.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
PAGES = {
    'lands': {
        'en_us': ("The lands of Arrakis", "The war map has $(l)8$() lands, and each is won in its own way. Ask your counsellor to open an operation: your House leads one at a time.$(br2)Choose one of its $(l)3$() plans, bring what it costs, look for the hidden fact, then attack.$(br2)Left alone for $(l)6$() war days, it closes and what you paid comes back. A land you won rests for $(l)8$() war days."),
        'fr_fr': ("Les terres d'Arrakis", "La carte de guerre a $(l)8$() terres, et chacune se gagne à sa manière. Demandez une opération à votre conseiller : une seule à la fois par Maison.$(br2)Choisissez un des $(l)3$() plans, apportez son prix, cherchez le fait caché, puis attaquez.$(br2)Sans visite pendant $(l)6$() jours de guerre, elle ferme et rend ce qui fut payé. Une terre gagnée se repose $(l)8$() jours de guerre."),
        'de_de': ("Die Länder von Arrakis", "Die Kriegskarte hat $(l)8$() Länder, und jedes gewinnt man anders. Bittet euren Berater um eine Operation: nur eine zugleich je Haus.$(br2)Wählt einen der $(l)3$() Pläne, bringt seinen Preis, sucht die verborgene Tatsache, dann greift an.$(br2)Nach $(l)6$() Kriegstagen ohne Besuch endet sie, das Bezahlte kommt zurück. Ein gewonnenes Land ruht $(l)8$() Kriegstage."),
        'es_es': ("Las tierras de Arrakis", "El mapa de guerra tiene $(l)8$() tierras, y cada una se gana a su manera. Pedid una operación a vuestro consejero: solo una a la vez por Casa.$(br2)Elegid uno de los $(l)3$() planes, traed su precio, buscad el dato oculto y atacad.$(br2)Tras $(l)6$() días de guerra sin visita se cierra y devuelve lo pagado. Una tierra ganada descansa $(l)8$() días de guerra."),
        'it_it': ("Le terre di Arrakis", "La mappa di guerra ha $(l)8$() terre, e ognuna si vince a modo suo. Chiedete un'operazione al vostro consigliere: una sola alla volta per Casa.$(br2)Scegliete uno dei $(l)3$() piani, portate il suo prezzo, cercate il fatto nascosto, poi attaccate.$(br2)Dopo $(l)6$() giorni di guerra senza visite si chiude e rende quanto pagato. Una terra vinta riposa $(l)8$() giorni di guerra."),
        'pt_br': ("As terras de Arrakis", "O mapa de guerra tem $(l)8$() terras, e cada uma se vence de um jeito. Peça uma operação ao seu conselheiro: só uma por vez para cada Casa.$(br2)Escolha um dos $(l)3$() planos, traga o preço dele, procure o fato oculto e ataque.$(br2)Após $(l)6$() dias de guerra sem visita ela fecha e devolve o que foi pago. Uma terra vencida descansa $(l)8$() dias de guerra."),
        'pl_pl': ("Ziemie Arrakis", "Mapa wojny ma $(l)8$() ziem, a każdą zdobywa się inaczej. Poproście doradcę o operację: każdy Ród prowadzi tylko jedną naraz.$(br2)Wybierzcie jeden z $(l)3$() planów, przynieście jego cenę, znajdźcie ukryty fakt i atakujcie.$(br2)Po $(l)6$() dniach wojny bez odwiedzin operacja się kończy, a zapłata wraca. Zdobyta ziemia odpoczywa $(l)8$() dni wojny."),
        'ru_ru': ("Земли Арракиса", "На карте войны $(l)8$() земель, и каждую берут по-своему. Попросите советника об операции: у Дома только одна за раз.$(br2)Выберите один из $(l)3$() планов, принесите его цену, найдите скрытый факт и атакуйте.$(br2)Через $(l)6$() дней войны без посещений она закроется, а уплаченное вернётся. Взятая земля отдыхает $(l)8$() дней войны."),
        'ja_jp': ("アラキスの土地", "戦争の地図には$(l)8$()つの土地があり、勝ち方はそれぞれ違う。相談役に作戦を頼もう。一つの家が進められる作戦は一度に一つ。$(br2)$(l)3$()つの計画から一つを選び、代価を運び、隠された事実を探してから攻める。$(br2)$(l)6$()戦争日のあいだ誰も来なければ作戦は終わり、払った物は戻る。勝ち取った土地は$(l)8$()戦争日休む。"),
        'ko_kr': ("아라키스의 땅", "전쟁 지도에는 땅이 $(l)8$()곳 있고, 이기는 방법은 저마다 다릅니다. 고문에게 작전을 부탁하세요. 한 가문은 한 번에 하나만 이끕니다.$(br2)계획 $(l)3$()개 중 하나를 골라 대가를 가져오고, 숨은 사실을 찾은 뒤 공격하세요.$(br2)전쟁일 $(l)6$()일 동안 아무도 오지 않으면 끝나고 낸 것은 돌아옵니다. 얻은 땅은 전쟁일 $(l)8$()일 동안 쉽니다."),
        'zh_cn': ("厄拉科斯的土地", "战争地图上有$(l)8$()片土地，每片的取胜方法都不同。请顾问开启一次行动：每个家族同时只能进行一次。$(br2)从$(l)3$()个计划中选一个，带来所需物资，找出隐藏的事实，然后进攻。$(br2)$(l)6$()个战争日无人前来，行动就会结束，付出的物资会退还。赢得的土地要休整$(l)8$()个战争日。"),
    },
    'rakis': {
        'en_us': ("Rakis: the last fight", "If Rakis was lost in your story, your counsellor can call one more great battle, of $(l)22$() minutes.$(br2)Rakis falls whatever you do. Supply the posts so that the families of the $(l)3$() quarters arrive, haul a sandworm to its ship, and hold the fields until the ships lift off. The more you save, the better the pay."),
        'fr_fr': ("Rakis : le dernier combat", "Si Rakis a été perdue dans votre histoire, votre conseiller peut appeler une dernière grande bataille, de $(l)22$() minutes.$(br2)Rakis tombe quoi que vous fassiez. Ravitaillez les postes pour que les familles des $(l)3$() quartiers arrivent, tirez un ver jusqu'à son vaisseau, et tenez les terrains jusqu'au départ. Plus vous sauvez, mieux c'est payé."),
        'de_de': ("Rakis: der letzte Kampf", "Ging Rakis in eurer Geschichte verloren, kann euer Berater eine letzte große Schlacht ausrufen: $(l)22$() Minuten.$(br2)Rakis fällt, was ihr auch tut. Versorgt die Posten, damit die Familien der $(l)3$() Viertel ankommen, zieht einen Sandwurm zu seinem Schiff und haltet die Felder bis zum Start. Je mehr ihr rettet, desto besser der Lohn."),
        'es_es': ("Rakis: el último combate", "Si Rakis se perdió en vuestra historia, vuestro consejero puede convocar una última gran batalla, de $(l)22$() minutos.$(br2)Rakis cae hagáis lo que hagáis. Abasteced los puestos para que lleguen las familias de los $(l)3$() barrios, arrastrad un gusano hasta su nave y defended los campos hasta el despegue. Cuanto más salvéis, mejor será la paga."),
        'it_it': ("Rakis: l'ultima battaglia", "Se Rakis è andata perduta nella vostra storia, il vostro consigliere può chiamare un'ultima grande battaglia, di $(l)22$() minuti.$(br2)Rakis cade qualunque cosa facciate. Rifornite i posti perché arrivino le famiglie dei $(l)3$() quartieri, trainate un verme alla sua nave e tenete i campi fino al decollo. Più salvate, migliore è la paga."),
        'pt_br': ("Rakis: a última luta", "Se Rakis foi perdida na sua história, seu conselheiro pode chamar uma última grande batalha, de $(l)22$() minutos.$(br2)Rakis cai não importa o que você faça. Abasteça os postos para que cheguem as famílias dos $(l)3$() bairros, puxe um verme até a nave dele e segure os campos até a decolagem. Quanto mais salvar, melhor o pagamento."),
        'pl_pl': ("Rakis: ostatnia walka", "Jeśli Rakis przepadła w waszej historii, doradca może wezwać do ostatniej wielkiej bitwy: $(l)22$() minuty.$(br2)Rakis upadnie, cokolwiek zrobicie. Zaopatrujcie posterunki, by dotarły rodziny z $(l)3$() dzielnic, zaciągnijcie czerwia do jego statku i brońcie pól aż do startu. Im więcej ocalicie, tym lepsza zapłata."),
        'ru_ru': ("Ракис: последний бой", "Если в вашей истории Ракис потерян, советник может созвать последнюю великую битву на $(l)22$() минуты.$(br2)Ракис падёт, что бы вы ни делали. Снабжайте посты, чтобы дошли семьи $(l)3$() кварталов, тяните червя к его кораблю и держите поля до взлёта. Чем больше спасёте, тем выше плата."),
        'ja_jp': ("ラキス：最後の戦い", "物語の中でラキスが失われていれば、相談役がもう一度だけ大きな戦いを呼びかける。長さは$(l)22$()分。$(br2)何をしてもラキスは落ちる。持ち場に補給して$(l)3$()つの地区の家族を迎え、砂虫を船まで引き、船が飛び立つまで発着場を守る。多く救うほど報酬は良くなる。"),
        'ko_kr': ("라키스: 최후의 전투", "여러분의 이야기에서 라키스를 잃었다면, 고문이 마지막 큰 전투를 부를 수 있습니다. 길이는 $(l)22$()분입니다.$(br2)무엇을 해도 라키스는 무너집니다. 초소에 보급해 $(l)3$()개 구역의 가족들을 맞이하고, 모래벌레를 배까지 끌고, 배가 떠날 때까지 착륙장을 지키세요. 많이 구할수록 보수가 좋습니다."),
        'zh_cn': ("拉科斯：最后一战", "如果在你们的故事里拉科斯已经失守，顾问可以再召集一场大战，持续$(l)22$()分钟。$(br2)无论怎么做，拉科斯都会陷落。为据点运送补给，让$(l)3$()个街区的家庭抵达；把一条沙虫拖上飞船；守住起降场直到飞船升空。救出的越多，报酬越高。"),
    },
}


def main():
    for lang in PAGES['lands']:
        path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'front.json')
        with open(path, encoding='utf-8') as f:
            entry = json.load(f)
        entry['pages'] = [p for p in entry['pages'] if p.get('anchor') not in PAGES]
        for anchor, texts in PAGES.items():
            title, text = texts[lang]
            body = '$(l)' + title + '$()$(br2)' + text
            entry['pages'].append({'type': 'patchouli:text', 'anchor': anchor, 'text': body})
            size = len(body.replace('$(l)', '').replace('$()', '').replace('$(br2)', ''))
            if size > 410:
                print('long:', lang, anchor, size)
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('lands guide: %d languages' % len(PAGES['lands']))


if __name__ == '__main__':
    main()
